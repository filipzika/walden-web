"""Stáhne obsazenost z iCal kalendářů (Booking, Airbnb…), přidá ruční blokace
a zapíše data/obsazenost.json, ze kterého čte kalendář na webu.

Odkazy na kalendáře Bookingu a Airbnb se zadávají v administraci a jsou uložené zašifrovaně
(booking_ical, airbnb_ical), protože obsahují přístupový klíč. Další odkazy jdou dát do tajného údaje ICAL_URLS (jeden na řádek).
"""
import base64
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VYSTUP = ROOT / "data" / "obsazenost.json"
RUCNI = ROOT / "data" / "rucni-blokace.json"
ZIVA_DATA = "https://glampingwalden.cz/data/obsazenost.json"


def ical_datum(radek):
    # DTSTART;VALUE=DATE:20261219  nebo  DTSTART:20261219T140000Z
    m = re.search(r":(\d{4})(\d{2})(\d{2})", radek)
    return f"{m[1]}-{m[2]}-{m[3]}" if m else None


def nacti_ical(url):
    req = urllib.request.Request(url, headers={"User-Agent": "GlampingWalden-Kalendar/1.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        ics = r.read().decode("utf-8", "replace")
    if "BEGIN:VCALENDAR" not in ics:
        raise ValueError("není to kalendář")  # např. přihlašovací stránka, nesmí se tvářit jako „vše volno“
    ics = re.sub(r"\r?\n[ \t]", "", ics)  # spojení zalomených řádků
    vysledek = []
    for blok in ics.split("BEGIN:VEVENT")[1:]:
        od = do = None
        for radek in blok.splitlines():
            if radek.startswith("DTSTART"):
                od = ical_datum(radek)
            elif radek.startswith("DTEND"):
                do = ical_datum(radek)
        if od and not do:
            do = (dt.date.fromisoformat(od) + dt.timedelta(days=1)).isoformat()
        if od and do:
            vysledek.append({"od": od, "do": do})
    return vysledek


def budouci(terminy):
    dnes = dt.date.today().isoformat()
    return [{"od": od, "do": do} for od, do in sorted({(r["od"], r["do"]) for r in terminy if r["do"] > dnes})]


def desifruj(sifra):
    """Odkaz z administrace je zašifrovaný veřejným klíčem v admin/kalendar-pole.js."""
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import padding

    klic = serialization.load_pem_private_key(os.environ["KALENDAR_KLIC"].encode(), password=None)
    sha = hashes.SHA256()
    data = base64.b64decode(sifra.removeprefix("sifra1:"))
    return klic.decrypt(data, padding.OAEP(mgf=padding.MGF1(sha), algorithm=sha, label=None)).decode()


def nacti_z_webu():
    """Poslední úspěšně stažená obsazenost, použije se při výpadku Bookingu nebo Airbnb."""
    try:
        with urllib.request.urlopen(f"{ZIVA_DATA}?t={time.time():.0f}", timeout=20) as r:
            data = json.load(r)
        return data if "externi" in data else None
    except Exception:  # noqa: BLE001
        return None


def main():
    rucni = json.loads(RUCNI.read_text(encoding="utf-8")) if RUCNI.exists() else {}
    zdroje = [("z ICAL_URLS", lambda u=u.strip(): u) for u in os.environ.get("ICAL_URLS", "").splitlines() if u.strip()]
    for nazev, pole in (("Booking.com", "booking_ical"), ("Airbnb", "airbnb_ical")):
        if rucni.get(pole):
            zdroje.append((nazev, lambda pole=pole: desifruj(rucni[pole])))

    ted = dt.datetime.now(dt.timezone.utc)
    data = {"aktualizovano": ted.isoformat(timespec="seconds")}
    obsazeno, vypadek = [], False
    for nazev, zdroj in zdroje:
        try:
            obsazeno += nacti_ical(zdroj())
        except Exception as e:  # noqa: BLE001
            # Text chyby může obsahovat odkaz s klíčem a záznamy běhů jsou veřejné, proto jen druh chyby
            print(f"::warning::Kalendář {nazev} se nepodařilo načíst ({type(e).__name__} {getattr(e, 'code', '')}). Zkontrolujte odkaz v administraci.")
            vypadek = True

    if vypadek:
        # Poslední známé termíny přidáme, ať se obsazený termín nezačne tvářit jako volný
        posledni = nacti_z_webu()
        if posledni:
            obsazeno += posledni["externi"]
            data["aktualizovano"] = posledni["aktualizovano"]
        if not posledni or ted - dt.datetime.fromisoformat(posledni["aktualizovano"]) > dt.timedelta(days=1):
            data["chyba"] = True  # web upozorní, že termín potvrdíme e-mailem
        if posledni:
            data["externi"] = obsazeno[:]
    elif zdroje:
        data["externi"] = obsazeno[:]

    for r in rucni.get("obsazeno") or []:
        if r.get("od") and r.get("do"):
            # Překlep v administraci nesmí nechat termín volný: prohozená data otočíme, stejná data = jedna noc
            od, do = sorted((r["od"], r["do"]))
            if od == do:
                do = (dt.date.fromisoformat(od) + dt.timedelta(days=1)).isoformat()
            obsazeno.append({"od": od, "do": do})

    data["obsazeno"] = budouci(obsazeno)
    if "externi" in data:
        data["externi"] = budouci(data["externi"])
    VYSTUP.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Zapsáno {len(data['obsazeno'])} obsazených termínů.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

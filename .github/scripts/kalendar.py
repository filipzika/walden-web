"""Stáhne obsazenost z iCal kalendářů (Booking, Airbnb…), přidá ruční blokace
a zapíše data/obsazenost.json, ze kterého čte kalendář na webu.

Odkazy na iCal se berou z proměnné prostředí ICAL_URLS (jeden na řádek).
Na GitHubu jsou uložené jako tajný údaj repozitáře, protože obsahují přístupový klíč.
"""
import datetime as dt
import json
import os
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VYSTUP = ROOT / "data" / "obsazenost.json"
RUCNI = ROOT / "data" / "rucni-blokace.json"


def ical_datum(radek):
    # DTSTART;VALUE=DATE:20261219  nebo  DTSTART:20261219T140000Z
    m = re.search(r":(\d{4})(\d{2})(\d{2})", radek)
    return f"{m[1]}-{m[2]}-{m[3]}" if m else None


def nacti_ical(url):
    req = urllib.request.Request(url, headers={"User-Agent": "GlampingWalden-Kalendar/1.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        ics = r.read().decode("utf-8", "replace")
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


def main():
    urls = [u.strip() for u in os.environ.get("ICAL_URLS", "").splitlines() if u.strip()]
    obsazeno = []
    for i, url in enumerate(urls, 1):
        try:
            obsazeno += nacti_ical(url)
        except Exception as e:  # noqa: BLE001
            # Při výpadku Bookingu necháme na webu poslední známá data
            print(f"Kalendář č. {i} se nepodařilo stáhnout: {e}", file=sys.stderr)
            return 1

    if RUCNI.exists():
        for r in json.loads(RUCNI.read_text(encoding="utf-8")).get("obsazeno", []):
            if r.get("od") and r.get("do"):
                # Překlep v administraci nesmí nechat termín volný: prohozená data otočíme, stejná data = jedna noc
                od, do = sorted((r["od"], r["do"]))
                if od == do:
                    do = (dt.date.fromisoformat(od) + dt.timedelta(days=1)).isoformat()
                obsazeno.append({"od": od, "do": do})

    dnes = dt.date.today().isoformat()
    obsazeno = sorted({(r["od"], r["do"]) for r in obsazeno if r["do"] > dnes})
    obsazeno = [{"od": od, "do": do} for od, do in obsazeno]

    data = {
        "aktualizovano": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "obsazeno": obsazeno,
    }
    VYSTUP.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Zapsáno {len(obsazeno)} obsazených termínů.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

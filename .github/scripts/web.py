"""Sestaví web do složky _site: šablony ze sablony/ naplní obsahem z obsah/*.json.

Obsah se upravuje v administraci na /admin/ (Sveltia CMS), která ukládá do těchto JSON souborů.

    python .github/scripts/web.py            sestaví web
    python .github/scripts/web.py --nahled   sestaví web a spustí náhled na http://localhost:8123
"""
import json
import re
import shutil
import sys
from pathlib import Path
from urllib.parse import quote

from jinja2 import Environment, FileSystemLoader, StrictUndefined
from markupsafe import Markup, escape
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / "_site"
NAHLED_PX = 1024  # delší strana zmenšené fotky na stránce, po kliknutí se otevře původní

# Ikony, které jdou vybrat u vybavení. Stejný seznam je v admin/config.yml.
IKONY = {
    "sauna": "M4 20c2-1 2-3 4-3s2 2 4 2 2-2 4-2 2 2 4 3M7 14c-1-2 1-3 0-5M12 14c-1-2 1-3 0-5M17 14c-1-2 1-3 0-5",
    "kuchyn": "M5 3v8a2 2 0 0 0 4 0V3M7 13v8M17 21V3c-2 1-3 4-3 7v4h3",
    "koupelna": "M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM6 12V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2",
    "hory": "M3 20l6-11 4 6 3-4 5 9zM17 7a2 2 0 1 0 0-.01",
    "auto": "M5 17h14M6 17V9l2-4h8l2 4v8M6 13h12M8 17v2M16 17v2",
    "zakaz": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.6 5.6l12.8 12.8",
    "wifi": "M3 9.5a13 13 0 0 1 18 0M6 13a8.5 8.5 0 0 1 12 0M9 16.3a4.3 4.3 0 0 1 6 0M12 20v-.01",
    "postel": "M3 19v-13M3 16h18M21 19v-5a3 3 0 0 0-3-3h-8v5M6.5 13a1.75 1.75 0 1 0 0-3.5 1.75 1.75 0 0 0 0 3.5z",
    "hvezda": "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z",
    "srdce": "M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.3 12 20 12 20z",
}


def varovani(text):
    print(f"::warning::{text}")  # zobrazí se u běhu v záložce Actions


def cz(text):
    """Text pro stránku: jednopísmenné předložky a spojky nezůstanou na konci řádku."""
    return Markup(re.sub(r"(?<!\w)([kosuvzaiKOSUVZAI]) (?=\S)", "\\1\u00a0", str(escape(text))))


def radky(text):
    """Každý řádek z administrace = nový řádek nadpisu."""
    return Markup("<br>").join(cz(r.strip()) for r in text.strip().splitlines() if r.strip())


def odstavce(text):
    """Prázdný řádek odděluje odstavce."""
    return [cz(" ".join(o.split())) for o in re.split(r"\n\s*\n", text) if o.strip()]


def foto(cesta):
    """Údaje o fotce, nebo None, když fotka chybí (na webu se pak vynechá)."""
    rel = (cesta or "").lstrip("/")
    soubor = (ROOT / rel).resolve()
    try:
        if not soubor.is_relative_to(ROOT / "img"):
            raise ValueError("není ve složce img")
        with Image.open(soubor) as original:
            obr = ImageOps.exif_transpose(original)
            nahled = rel
            if max(obr.size) > NAHLED_PX:
                obr.thumbnail((NAHLED_PX, NAHLED_PX))
                nahled = f"img/nahledy/{soubor.stem}.webp"
                (SITE / "img" / "nahledy").mkdir(parents=True, exist_ok=True)
                if obr.mode not in ("RGB", "RGBA"):
                    obr = obr.convert("RGB")
                obr.save(SITE / nahled, "WEBP", quality=82)
            return {"src": quote(rel), "nahled": quote(nahled), "w": obr.width, "h": obr.height}
    except (OSError, ValueError) as e:
        varovani(f"Fotka „{cesta}“ se na webu vynechá: {e}")
        return None


def sestav():
    if SITE.exists():
        shutil.rmtree(SITE)
    SITE.mkdir()
    # Na web jde jen to, co tam patří. Skripty, šablony, obsah ani api/ ne.
    for slozka in ("css", "js", "img", "admin"):
        shutil.copytree(ROOT / slozka, SITE / slozka)
    (SITE / "data").mkdir()
    shutil.copy(ROOT / "data" / "obsazenost.json", SITE / "data")
    (SITE / ".nojekyll").touch()

    obsah = {f.stem: json.loads(f.read_text(encoding="utf-8")) for f in (ROOT / "obsah").glob("*.json")}

    # StrictUndefined: když v obsahu chybí pole, sestavení skončí chybou a na webu zůstane poslední verze
    env = Environment(loader=FileSystemLoader(ROOT / "sablony"), autoescape=True, undefined=StrictUndefined,
                      trim_blocks=True, lstrip_blocks=True, keep_trailing_newline=True)
    env.filters.update(cz=cz, radky=radky, odstavce=odstavce, foto=foto,
                       tel=lambda t: re.sub(r"[^\d+]", "", t),
                       pevne=lambda t: t.replace(" ", "\u00a0"),
                       ikona=lambda n: IKONY.get(n, IKONY["hvezda"]))
    for sablona in (ROOT / "sablony").glob("*.html"):
        (SITE / sablona.name).write_text(env.get_template(sablona.name).render(**obsah), encoding="utf-8")
    print("Web je sestavený ve složce _site.")


def nahled():
    import functools
    import http.server

    class BezCache(http.server.SimpleHTTPRequestHandler):
        def end_headers(self):
            self.send_header("Cache-Control", "no-store")
            super().end_headers()

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 8123), functools.partial(BezCache, directory=SITE))
    print("Náhled: http://localhost:8123", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if "--nahled" in sys.argv:
        import kalendar
        if kalendar.main():
            sys.exit(1)
        sestav()
        nahled()
    else:
        sestav()

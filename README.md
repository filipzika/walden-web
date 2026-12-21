# Glamping Walden – web

Jednostránkový web s kalendářem obsazenosti a poptávkovým formulářem.

## Struktura

| Soubor | Účel |
|---|---|
| `index.html` | Stránka |
| `css/style.css` | Vzhled |
| `js/app.js` | Kalendář a odesílání formuláře |
| `img/` | Fotky (úvodní je `890549052.jpg`, galerie v `index.html` v sekci `#galerie`) |
| `data/obsazenost.json` | Ručně blokované termíny (teď ukázková data – smazat/přepsat) |
| `api/config.example.php` | Vzor nastavení – zkopírovat jako `api/config.php` (ten se do gitu nenahrává) |
| `api/kalendar.php` | Stáhne iCal z Bookingu, spojí s ručními blokacemi, vrátí JSON |
| `api/poptavka.php` | Pošle poptávku e-mailem + uloží zálohu do `api/data/poptavky.csv` |
| `ochrana-osobnich-udaju.html` | Zásady zpracování osobních údajů (odkaz pod formulářem a v patičce) |

## Co doplnit před spuštěním

1. Fotky jsou zapojené; další stačí přidat do `img/` a do sekce `#galerie` v `index.html`.
2. Telefon je v `index.html` (sekce Poptávka) a `KONTAKT_TELEFON` v `js/app.js`. E-mail se na stránce záměrně nezobrazuje.
3. **`api/config.php`** – zkopírujte `api/config.example.php` jako `api/config.php` a vyplňte:
   - `prijemce_email` – kam chodí poptávky (na stránce ani v gitu není vidět),
   - `odesilatel_email` – **doplnit** adresu na doméně webu, jinak může poptávka skončit ve spamu,
   - `ical_urls` – odkaz na export kalendáře z Booking.com extranetu:
     *Ceny a dostupnost → Synchronizace kalendářů → Exportovat kalendář*.
4. **`ochrana-osobnich-udaju.html`** – doplnit jméno provozovatele a IČO (oddíl 1). Poptávky starší 12 měsíců ze souboru `api/data/poptavky.csv` průběžně mazat, jak slibují zásady.
5. **`data/obsazenost.json`** – vymazat ukázkové termíny (`"obsazeno": []`) nebo zapsat vlastní.

## Hosting

Stačí běžný webhosting s PHP 7.4+ a funkcí `mail()` (např. Wedos, Forpsi, Active24).
Celou složku nahrajte přes FTP. Složka `api/data/` musí být zapisovatelná a je chráněná `.htaccess`.

Kalendář se z Bookingu obnovuje každých 15 minut. Obsazenost na webu je orientační –
termín je vždy potřeba potvrdit hostovi e-mailem.

## Lokální náhled

```powershell
python -m http.server 8123
```

Pak otevřít http://localhost:8123. Bez PHP se kalendář načte z `data/obsazenost.json`
a odeslání formuláře zobrazí chybu s telefonním kontaktem (to je v pořádku).

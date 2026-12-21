# Glamping Walden – web

Jednostránkový web s kalendářem obsazenosti a poptávkovým formulářem.
Běží zdarma na GitHub Pages na adrese **https://glampingwalden.cz**.

## Struktura

| Soubor | Účel |
|---|---|
| `index.html` | Stránka |
| `css/style.css` | Vzhled |
| `js/app.js` | Kalendář a odesílání formuláře (nahoře nastavení `WEB3FORMS_KEY`, `KONTAKT_TELEFON`) |
| `img/` | Fotky (úvodní je `890549052.jpg`, galerie v `index.html` v sekci `#galerie`) |
| `data/rucni-blokace.json` | **Ručně blokované termíny** mimo Booking – sem zapisujte vlastní rezervace |
| `data/obsazenost.json` | Vygenerovaná obsazenost (Booking + ruční blokace), ze které čte kalendář – ručně neupravovat |
| `.github/workflows/web.yml` | Nasazení na GitHub Pages při každé změně a každých 30 minut (obnoví kalendář) |
| `.github/scripts/kalendar.py` | Stáhne iCal z Bookingu a spojí ho s ručními blokacemi |
| `ochrana-osobnich-udaju.html` | Zásady zpracování osobních údajů (odkaz pod formulářem a v patičce) |
| `api/` | Varianta pro PHP webhosting (na GitHub Pages se nenasazuje) |

## Jak web funguje na GitHub Pages

- **Kalendář:** úloha *Web* v záložce Actions každých 30 minut stáhne obsazenost z Bookingu
  a web znovu nasadí. Odkaz na kalendář je uložený jako tajný údaj repozitáře `ICAL_URLS`
  (*Settings → Secrets and variables → Actions*). Odkaz získáte v extranetu Booking.com:
  *Ceny a dostupnost → Synchronizace kalendářů → Exportovat kalendář*.
  Víc kalendářů (např. Airbnb) = každý odkaz na nový řádek.
- **Formulář:** poptávky odesílá služba [Web3Forms](https://web3forms.com) na e-mail zadaný
  při vytvoření klíče. Klíč se vkládá do `WEB3FORMS_KEY` v `js/app.js` – je veřejný
  a e-mailovou adresu neprozradí. Bez klíče formulář ukáže chybu s telefonem.
- **Doména:** v DNS u Českého hostingu míří `glampingwalden.cz` na GitHub Pages
  (A záznamy `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`,
  AAAA `2606:50c0:8000::153` až `2606:50c0:8003::153`, `www` jako CNAME na `filipzika.github.io`).

## Co doplnit

1. **`ochrana-osobnich-udaju.html`** – jméno provozovatele a IČO (oddíl 1).
2. **Web3Forms** – v nastavení formuláře zkraťte dobu uchování poptávek (zásady slibují nejvýše 3 roky).
3. Fotky – další stačí přidat do `img/` a do sekce `#galerie` v `index.html`.

## Varianta pro PHP webhosting

Složka `api/` umí totéž na běžném hostingu s PHP 7.4+ a funkcí `mail()`.
Zkopírujte `api/config.example.php` jako `api/config.php` a vyplňte ho, v `js/app.js` nechte
`WEB3FORMS_KEY` prázdný a do `KALENDAR_ZDROJE` přidejte na první místo `'api/kalendar.php'`.

## Lokální náhled

```powershell
python -m http.server 8123
```

Pak otevřít http://localhost:8123.

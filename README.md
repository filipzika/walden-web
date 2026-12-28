# Glamping Walden – web

Jednostránkový web s kalendářem obsazenosti a poptávkovým formulářem.
Běží zdarma na GitHub Pages na adrese **https://glampingwalden.cz**.

## Struktura

| Soubor | Účel |
|---|---|
| `admin/` | **Administrace** na https://glampingwalden.cz/admin/ ([Sveltia CMS](https://sveltiacms.app)), pole se nastavují v `admin/config.yml` |
| `obsah/` | Texty, fotogalerie, kontakt a nastavení. Zapisuje sem administrace |
| `sablony/` | Šablony stránek (HTML s [Jinja](https://jinja.palletsprojects.com)), do kterých se obsah doplní |
| `css/style.css` | Vzhled |
| `js/app.js` | Kalendář a odesílání formuláře (nahoře nastavení `WEB3FORMS_KEY`) |
| `img/` | Fotky, nahrávají se v administraci |
| `data/rucni-blokace.json` | **Ručně blokované termíny** mimo Booking, v administraci *Kalendář a obsazené termíny*. Jsou tu i zašifrované odkazy na kalendáře Bookingu a Airbnb |
| `data/obsazenost.json` | Vygenerovaná obsazenost (Booking + ruční blokace), ze které čte kalendář. Není v repozitáři |
| `.github/scripts/web.py` | Sestaví web ze šablon a obsahu do `_site/` |
| `.github/workflows/web.yml` | Nasazení na GitHub Pages při každé změně a každých 30 minut (obnoví kalendář) |
| `.github/scripts/kalendar.py` | Stáhne iCal z Bookingu a spojí ho s ručními blokacemi |
| `sablony/ochrana-osobnich-udaju.html` | Zásady zpracování osobních údajů (odkaz pod formulářem a v patičce) |
| `api/` | Varianta pro PHP webhosting (na GitHub Pages se nenasazuje) |

## Administrace

Na https://glampingwalden.cz/admin/ se dají měnit texty, fotky, kontakt, obsazené termíny
i vypnout zkušební provoz. Uložení vytvoří commit a web se do pár minut sám přestaví.

**Přihlášení:** jménem a heslem. Ověřuje je služba [Sveltia CMS Additions](https://sveltiacms.app/en/docs/additions)
na Cloudflare (Workers & Pages → `sveltia-cms-additions`), její nastavení je v soukromém repozitáři `sveltia-cms-additions`.
Další lidi přidáte v administraci v části *Administration*.

**Zapomenuté heslo:** na přihlašovací stránce administrace zvolte „Použít tajný klíč správce“, zadejte `ADMIN_SECRET`
a heslo si nastavte znovu. Když se `ADMIN_SECRET` ztratí, zadejte v Cloudflare nový a připojte GitHub znovu.
`ADMIN_SECRET` nikdy neukládejte do repozitáře ani nikomu neposílejte.

**Když se změna neprojeví:** podívejte se do záložky *Actions*. Když sestavení skončí chybou,
na webu zůstane předchozí verze. Každou změnu jde vrátit v historii commitů.

## Jak web funguje na GitHub Pages

- **Kalendář:** úloha *Web* v záložce Actions každých 30 minut stáhne obsazenost z Bookingu
  a web znovu nasadí. Odkaz získáte v extranetu Booking.com:
  *Ceny a dostupnost → Synchronizace kalendářů → Exportovat kalendář* a vložíte ho v administraci
  do *Kalendář a obsazené termíny*. Odkaz obsahuje přístupový klíč, proto ho prohlížeč zašifruje
  (veřejný klíč je v `admin/kalendar-pole.js`) a rozšifruje ho jen úloha *Web* tajným údajem `KALENDAR_KLIC`.
  Když se `KALENDAR_KLIC` ztratí, vytvoří se nová dvojice klíčů a odkaz se zadá znovu.
  Stejně funguje pole pro Airbnb. Další kalendáře jdou přidat do tajného údaje `ICAL_URLS`, každý odkaz na nový řádek.
  Při výpadku Bookingu nebo Airbnb zůstanou na webu poslední známé termíny.
- **Formulář:** poptávky odesílá služba [Web3Forms](https://web3forms.com) na e-mail zadaný
  při vytvoření klíče. Klíč se vkládá do `WEB3FORMS_KEY` v `js/app.js` – je veřejný
  a e-mailovou adresu neprozradí. Bez klíče formulář ukáže chybu s telefonem.
- **Doména:** v DNS u Českého hostingu míří `glampingwalden.cz` na GitHub Pages
  (A záznamy `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`,
  AAAA `2606:50c0:8000::153` až `2606:50c0:8003::153`, `www` jako CNAME na `filipzika.github.io`).

## Co doplnit

1. **Administrace → Kontakt a nastavení** – jméno provozovatele a případně IČO.
2. **Web3Forms** – v nastavení formuláře zkraťte dobu uchování poptávek (zásady slibují nejvýše 3 roky).
3. **Administrace → Kontakt a nastavení** – před spuštěním vypnout *Zkušební provoz*.

## Varianta pro PHP webhosting

Složka `api/` umí totéž na běžném hostingu s PHP 7.4+ a funkcí `mail()`.
Nahrajte obsah sestavené složky `_site/` a k němu `api/`.
Zkopírujte `api/config.example.php` jako `api/config.php` a vyplňte ho, v `js/app.js` nechte
`WEB3FORMS_KEY` prázdný a do `KALENDAR_ZDROJE` přidejte na první místo `'api/kalendar.php'`.

## Lokální náhled

```powershell
pip install -r .github/scripts/requirements.txt
python .github/scripts/web.py --nahled
```

Pak otevřít http://localhost:8123. Po změně šablony nebo obsahu příkaz spusťte znovu.

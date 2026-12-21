<?php
/* =========================================================
   Nastavení webu Glamping Walden – VZOR
   Zkopírujte tento soubor jako api/config.php a vyplňte skutečné hodnoty.
   Soubor config.php se do gitu nenahrává (je v .gitignore).
   ========================================================= */

return [
    // Odkazy na export kalendáře (iCal) – Booking.com extranet:
    // Ceny a dostupnost → Synchronizace kalendářů → Exportovat kalendář → zkopírovat odkaz.
    // Můžete přidat i další portály (Airbnb apod.).
    'ical_urls' => [
        // 'https://admin.booking.com/hotel/hoteladmin/ical.html?t=VAS-TOKEN',
    ],

    // Kam chodí poptávky
    'prijemce_email' => 'poptavky@example.com',

    // Odesílatel e-mailu (ideálně adresa na stejné doméně jako web, jinak může končit ve spamu)
    'odesilatel_email' => 'web@vasedomena.cz',
    'odesilatel_jmeno' => 'Glamping Walden – web',

    // Jak dlouho (v sekundách) držet stažený kalendář v mezipaměti
    'cache_sekund' => 900,
];

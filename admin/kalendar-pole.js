/* Pole „ical“ pro administraci: odkaz na export kalendáře z Bookingu nebo Airbnb (volba „sluzba“ v config.yml).
   Odkaz obsahuje přístupový klíč a repozitář je veřejný, proto se zašifruje už v prohlížeči.
   Rozšifruje ho jen .github/scripts/kalendar.py soukromým klíčem z tajného údaje KALENDAR_KLIC. */
(function () {
  'use strict';

  var VEREJNY_KLIC = 'MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEA0sjc0bq2V9jUNKrRpTqT1D1HlOUDbqXqh4gDiRSJpt8KtHFOc4wenjMArOzE9KJEJkMB6WMerrm+b7q01gUIKmHI0mnj4/jOrwr4RaWjYipEOwZgAQOzjnfJMYibckF4J6/+rl7PCeYlgoFXel+QlBNxhDucIr+9Evpl/aE9436keufvlo8CfsbxT8Q4mUWgpiLhFZwczhk9SePkxsNRwg/peJP+NAjstPM6L4TAP3dm3zgF8HXNoL/y0Dst5Q/986i1yfqbM5++ACaQLsUHFIUSqEMIEuz8iKwH107va0VT0tmpMAWBOLklD+g+kRJwAtszgpCSas1970VQCo5WzvZmB2iUZUKum8jWsgYZGDc/sw40cOovsZhq3oVrLe4+79jKrSBkK/Nt3qnK2xlwZCSJyT9V0AFzeTgt7lDbOIZXf64jT/XlSGauitQGj68pj0T3TBu6LrCYqAtAiyHi1lXDqrUJDUmwWA6r1quVyNyOKSncQrO0GhUEuAMcD5ArAgMBAAE=';
  var PREFIX = 'sifra1:';

  var React = CMS.React;
  var h = React.createElement;

  var SLUZBY = {
    booking: {
      nazev: 'Booking.com', domena: /(^|\.)booking\.com$/, spatnaCesta: /^\/hotel\//,
      priklad: 'https://ical.booking.com/…'
    },
    airbnb: {
      nazev: 'Airbnb', domena: /(^|\.)airbnb\.[a-z]{2,3}(\.[a-z]{2})?$/, spatnaCesta: /^\/(rooms|h|hosting|users)?(\/|$)/,
      priklad: 'https://www.airbnb.cz/calendar/ical/…'
    }
  };

  function chybaOdkazu(text, sluzba) {
    var url;
    try { url = new URL(text); } catch (e) { return 'Vložte celý odkaz, začíná na https://'; }
    if (url.protocol !== 'https:') return 'Odkaz musí začínat na https://';
    if (!sluzba.domena.test(url.hostname)) return 'Tohle není odkaz z ' + sluzba.nazev + '.';
    if (sluzba.spatnaCesta.test(url.pathname)) return 'Tohle není odkaz na kalendář. Potřebný je odkaz na export kalendáře z ' + sluzba.nazev + '.';
    if (text.length > 300) return 'Odkaz je příliš dlouhý.';
    return null;
  }

  function zasifruj(text) {
    var der = Uint8Array.from(atob(VEREJNY_KLIC), function (c) { return c.charCodeAt(0); });
    return crypto.subtle.importKey('spki', der, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt'])
      .then(function (klic) { return crypto.subtle.encrypt({ name: 'RSA-OAEP' }, klic, new TextEncoder().encode(text)); })
      .then(function (data) { return PREFIX + btoa(String.fromCharCode.apply(null, new Uint8Array(data))); });
  }

  function Pole(props) {
    var sluzba = SLUZBY[props.field.get('sluzba')];
    var puvodni = React.useRef(props.value || ''); // uložená hodnota, ke které se vrací „Zpět“
    var posledni = React.useRef(0);                // pořadí psaní, ať starší šifrování nepřepíše novější
    var stavUprav = React.useState(!props.value), upravuje = stavUprav[0], setUpravuje = stavUprav[1];
    var stavTextu = React.useState(''), text = stavTextu[0], setText = stavTextu[1];
    var chyba = text ? chybaOdkazu(text, sluzba) : null;

    React.useImperativeHandle(props.ref, function () {
      return { isValid: function () { return chyba ? { error: { message: chyba } } : true; } };
    }, [chyba]);

    function zmena(e) {
      var novy = e.target.value.trim();
      var poradi = ++posledni.current;
      setText(novy);
      if (!novy || chybaOdkazu(novy, sluzba)) { props.onChange(''); return; }
      zasifruj(novy).then(function (sifra) { if (poradi === posledni.current) props.onChange(sifra); });
    }
    function zpet() { posledni.current++; setText(''); setUpravuje(false); props.onChange(puvodni.current); }

    var radek = { display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' };
    var tlacitko = { padding: '6px 12px', border: '1px solid currentColor', borderRadius: '4px', background: 'transparent', color: 'inherit', font: 'inherit', cursor: 'pointer', height: 'auto', whiteSpace: 'nowrap' };

    if (!upravuje) {
      return h('div', { style: radek },
        h('span', { style: { marginRight: '8px' } }, '✓ Odkaz je uložený (zašifrovaně)'),
        h('button', { type: 'button', id: props.forID, style: tlacitko, onClick: function () { setUpravuje(true); } }, 'Změnit nebo odebrat'));
    }
    return h('div', null,
      h('div', { style: radek },
        h('input', {
          id: props.forID, className: props.classNameWrapper, type: 'url', value: text, onChange: zmena,
          placeholder: sluzba.priklad, autoComplete: 'off', spellCheck: false,
          'aria-invalid': !!chyba, style: { flex: '1 1 280px', minWidth: 0, padding: '8px', font: 'inherit' }
        }),
        puvodni.current && h('button', { type: 'button', style: tlacitko, onClick: zpet }, 'Zpět')),
      h('p', { role: 'status', style: { margin: '6px 0 0' } },
        chyba || (text ? '✓ Odkaz vypadá správně, teď klikněte na Uložit.'
          : (puvodni.current ? 'Vložte nový odkaz, nebo pole nechte prázdné a uložte. Tím se propojení zruší.' : ''))));
  }

  CMS.registerFieldType({ name: 'ical', controlComponent: Pole, default: '',
    schema: { properties: { sluzba: { type: 'string', enum: Object.keys(SLUZBY) } } } });
})();

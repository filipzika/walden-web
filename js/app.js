/* Glamping Walden – kalendář obsazenosti a poptávkový formulář */
(function () {
  'use strict';

  var KONTAKT_TELEFON = document.querySelector('.contact .tel').textContent; // záložní kontakt při chybě odeslání, mění se v administraci
  var MESICU_DOPREDU = 18;                   // jak daleko dopředu lze listovat

  // Odesílání poptávek na statickém hostingu (GitHub Pages) přes Web3Forms.
  // Klíč získáte zdarma na https://web3forms.com (zadáte e-mail, kam mají poptávky chodit).
  // Klíč je veřejný a e-mailovou adresu neprozradí. Prázdný klíč = odesílání přes api/poptavka.php (PHP hosting).
  var WEB3FORMS_KEY = '65521ddc-6f75-46e9-9ddc-dc4b51e88718';

  // Odkud se načítá obsazenost. Na GitHub Pages soubor průběžně aktualizuje
  // automatická úloha .github/workflows/web.yml. Na PHP hostingu dejte na první místo 'api/kalendar.php'.
  var KALENDAR_ZDROJE = ['data/obsazenost.json'];

  var MESICE = ['leden', 'únor', 'březen', 'duben', 'květen', 'červen', 'červenec', 'srpen', 'září', 'říjen', 'listopad', 'prosinec'];
  var DNY = ['po', 'út', 'st', 'čt', 'pá', 'so', 'ne'];
  var DNY_KRATCE = ['ne', 'po', 'út', 'st', 'čt', 'pá', 'so'];

  /* ---------- Pomocné funkce pro data (lokální čas, bez posunu časové zóny) ---------- */
  function iso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function parse(s) {
    var p = String(s).split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function nights(a, b) { return Math.round((parse(b) - parse(a)) / 86400000); }
  function nice(s) { var d = parse(s); return DNY_KRATCE[d.getDay()] + ' ' + d.getDate() + '. ' + (d.getMonth() + 1) + '. ' + d.getFullYear(); }
  function nocLabel(n) { return n === 1 ? 'noc' : (n >= 2 && n <= 4 ? 'noci' : 'nocí'); }

  var today = new Date(); today.setHours(0, 0, 0, 0);
  var todayIso = iso(today);

  /* ---------- Stav ---------- */
  var booked = new Set();         // obsazené NOCI (datum = noc začínající tímto dnem)
  var start = null, end = null;   // vybraný příjezd / odjezd (YYYY-MM-DD)
  var viewYear = today.getFullYear(), viewMonth = today.getMonth();

  var $months = document.getElementById('calMonths');
  var $prev = document.getElementById('calPrev');
  var $next = document.getElementById('calNext');
  var $summary = document.getElementById('calSummary');
  var $updated = document.getElementById('calUpdated');
  var $form = document.getElementById('form');
  var $prijezd = document.getElementById('fPrijezd');
  var $odjezd = document.getElementById('fOdjezd');
  var $msg = document.getElementById('fMsg');
  var $submit = document.getElementById('fSubmit');

  /* ---------- Načtení obsazenosti ---------- */
  function loadJson(url) {
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (data) {
      if (!data || !Array.isArray(data.obsazeno)) throw new Error('Neplatná data');
      return data;
    });
  }

  function applyData(data) {
    booked.clear();
    data.obsazeno.forEach(function (r) {
      if (!r.od || !r.do) return;
      for (var d = parse(r.od), konec = parse(r.do); d < konec; d = addDays(d, 1)) booked.add(iso(d));
    });
    if (data.chyba) {
      $updated.textContent = 'Obsazenost se teď nedaří ověřit, termín vám potvrdíme e-mailem.';
    } else if (data.aktualizovano) {
      var u = new Date(data.aktualizovano);
      $updated.textContent = isNaN(u) ? '' : 'Aktualizováno ' + u.toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
    }
  }

  // Kalendář vykreslíme hned (bez poskočení stránky), obsazenost doplníme po načtení
  setTimeout(render, 0);
  KALENDAR_ZDROJE.reduce(function (p, url) {
    return p.catch(function () { return loadJson(url); });
  }, Promise.reject())
    .then(applyData)
    .catch(function () { $updated.textContent = 'Obsazenost se nepodařilo načíst, termín vám potvrdíme e-mailem.'; })
    .then(render);

  /* ---------- Výpočty nad výběrem ---------- */
  function rangeFree(a, b) { // jsou volné všechny noci a .. b-1?
    for (var d = parse(a), konec = parse(b); d < konec; d = addDays(d, 1)) if (booked.has(iso(d))) return false;
    return true;
  }

  /* ---------- Vykreslení ---------- */
  function renderMonth(y, m) {
    var first = new Date(y, m, 1);
    var offset = (first.getDay() + 6) % 7; // pondělí = 0
    var daysIn = new Date(y, m + 1, 0).getDate();

    var html = '<div class="month"><h3 class="month__title">' + MESICE[m] + ' ' + y + '</h3><div class="month__grid">';
    DNY.forEach(function (d) { html += '<div class="month__dow">' + d + '</div>'; });
    for (var i = 0; i < offset; i++) html += '<span class="day day--empty"></span>';

    for (var day = 1; day <= daysIn; day++) {
      var s = iso(new Date(y, m, day));
      var cls = ['day'];
      var past = s < todayIso;
      var isBooked = booked.has(s);
      var label = day + '. ' + MESICE[m];

      if (past) cls.push('day--past');
      else if (isBooked) { cls.push('day--booked'); label += ', obsazeno'; }
      else label += ', volno';
      if (s === todayIso) cls.push('day--today');
      // obsazený den může být dnem odjezdu, pokud předchozí noci jsou volné
      if (isBooked && start && !end && s > start && rangeFree(start, s)) cls.push('day--checkout');

      if (start && s === start) cls.push('day--start');
      if (start && !end && s === start) cls.push('day--end');
      if (end && s === end) cls.push('day--end');
      if (start && end && s > start && s < end) cls.push('day--range');

      html += '<button type="button" class="' + cls.join(' ') + '" data-date="' + s + '" aria-label="' + label + '"' + (past ? ' disabled' : '') + '>' + day + '</button>';
    }
    return html + '</div></div>';
  }

  function render() {
    var y2 = viewMonth === 11 ? viewYear + 1 : viewYear;
    var m2 = (viewMonth + 1) % 12;
    $months.innerHTML = renderMonth(viewYear, viewMonth) + renderMonth(y2, m2);

    var monthsAhead = (viewYear - today.getFullYear()) * 12 + viewMonth - today.getMonth();
    $prev.disabled = monthsAhead <= 0;
    $next.disabled = monthsAhead >= MESICU_DOPREDU;
    renderSummary();
  }

  function renderSummary(error) {
    $summary.classList.toggle('is-error', !!error);
    if (error) { $summary.textContent = error; return; }
    if (!start) { $summary.textContent = 'Vyberte den příjezdu.'; return; }
    if (!end) { $summary.textContent = 'Příjezd ' + nice(start) + '. Teď vyberte den odjezdu.'; return; }
    var n = nights(start, end);
    $summary.innerHTML = '<span><strong>' + nice(start) + ' – ' + nice(end) + '</strong> · ' + n + ' ' + nocLabel(n) + '</span>' +
      '<a href="#poptavka" class="btn btn--small">Poptat tento termín</a>';
  }

  function syncForm() {
    $prijezd.value = start || '';
    $odjezd.value = end || '';
  }

  /* ---------- Ovládání kalendáře ---------- */
  $months.addEventListener('click', function (e) {
    var btn = e.target.closest('.day[data-date]');
    if (!btn || btn.disabled) return;
    var s = btn.dataset.date;
    var err = null;

    if (!start || end || s <= start) {
      // nový výběr příjezdu
      if (booked.has(s)) { err = 'Tento den je obsazený, vyberte prosím jiný den příjezdu.'; }
      else { start = s; end = null; }
    } else if (rangeFree(start, s)) {
      end = s;
    } else if (!booked.has(s)) {
      // mezi příjezdem a tímto dnem je obsazeno -> začneme nový výběr od tohoto dne
      start = s; end = null;
    } else {
      err = 'Ve vybraném období je už obsazeno. Zkuste prosím kratší pobyt nebo jiný termín.';
      start = null;
    }
    syncForm();
    render();
    if (err) renderSummary(err);
  });

  $prev.addEventListener('click', function () { if (--viewMonth < 0) { viewMonth = 11; viewYear--; } render(); });
  $next.addEventListener('click', function () { if (++viewMonth > 11) { viewMonth = 0; viewYear++; } render(); });

  // Ruční změna dat ve formuláři -> promítne se do kalendáře
  $prijezd.min = todayIso;
  $odjezd.min = iso(addDays(today, 1));
  function fromInputs() {
    start = $prijezd.value || null;
    end = $odjezd.value && start && $odjezd.value > start ? $odjezd.value : null;
    if (start) {
      var d = parse(start);
      viewYear = d.getFullYear(); viewMonth = d.getMonth();
      $odjezd.min = iso(addDays(d, 1));
    }
    render();
  }
  $prijezd.addEventListener('change', fromInputs);
  $odjezd.addEventListener('change', fromInputs);

  /* ---------- Formulář ---------- */
  function showMsg(text, type) {
    $msg.className = 'form__msg' + (type ? ' is-' + type : '');
    $msg.innerHTML = text;
  }

  // Chyba přímo u pole: text pod polem + aria-invalid + aria-describedby
  function setFieldError(el, text) {
    var label = el.closest('label');
    var err = label.querySelector('.field-err');
    if (!text) {
      el.classList.remove('is-invalid');
      el.removeAttribute('aria-invalid');
      el.removeAttribute('aria-describedby');
      if (err) err.remove();
      return;
    }
    if (!err) {
      err = document.createElement('span');
      err.className = 'field-err';
      err.id = 'err-' + el.name;
      label.appendChild(err);
    }
    err.textContent = text;
    el.classList.add('is-invalid');
    el.setAttribute('aria-invalid', 'true');
    el.setAttribute('aria-describedby', err.id);
  }

  function validate() {
    var errors = [];
    function check(el, text) { setFieldError(el, text); if (text) errors.push(el); }
    var f = $form.elements;
    var email = f.email.value.trim();
    check(f.jmeno, f.jmeno.value.trim() ? null : 'Vyplňte prosím jméno.');
    check(f.email, !email ? 'Vyplňte prosím e-mail, ať vám můžeme odpovědět.'
      : (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? null : 'E-mail nevypadá správně, zkontrolujte prosím zavináč a doménu.'));
    check($prijezd, !$prijezd.value ? 'Vyberte den příjezdu.' : ($prijezd.value < todayIso ? 'Příjezd nemůže být v minulosti.' : null));
    check($odjezd, !$odjezd.value ? 'Vyberte den odjezdu.'
      : ($prijezd.value && $odjezd.value <= $prijezd.value ? 'Odjezd musí být alespoň den po příjezdu.'
      : ($prijezd.value && !rangeFree($prijezd.value, $odjezd.value) ? 'V tomto termínu je podle kalendáře obsazeno, zkuste prosím jiný.' : null)));
    if (errors.length) {
      errors[0].focus();
      return errors.length === 1 ? 'Opravte prosím zvýrazněné pole.' : 'Opravte prosím ' + errors.length + ' zvýrazněná pole.';
    }
    return null;
  }

  function readJson(r) {
    return r.json().catch(function () { return {}; });
  }

  // Odeslání poptávky: Web3Forms (statický hosting), jinak vlastní PHP skript
  function sendInquiry() {
    var f = $form.elements;
    if (f.web.value) return Promise.resolve(); // vyplněná past na roboty: tváříme se, že je odesláno

    if (!WEB3FORMS_KEY) {
      return fetch('api/poptavka.php', { method: 'POST', body: new FormData($form), headers: { 'Accept': 'application/json' } })
        .then(function (r) {
          return readJson(r).then(function (j) {
            if (!r.ok || !j.ok) throw new Error(j.chyba || 'server neodpovídá');
          });
        });
    }

    var n = nights($prijezd.value, $odjezd.value);
    var data = {
      access_key: WEB3FORMS_KEY,
      subject: 'Poptávka Walden: ' + nice($prijezd.value) + ' – ' + nice($odjezd.value) + ' (' + n + ' ' + nocLabel(n) + ')',
      from_name: 'Glamping Walden – web',
      replyto: f.email.value.trim(),
      botcheck: false,
      'Jméno': f.jmeno.value.trim(),
      'E-mail': f.email.value.trim(),
      'Telefon': f.telefon.value.trim() || '–',
      'Příjezd': nice($prijezd.value),
      'Odjezd': nice($odjezd.value),
      'Počet nocí': n,
      'Počet hostů': f.hoste.value,
      'Zpráva': f.zprava.value.trim() || '–'
    };
    return fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(data)
    }).then(function (r) {
      return readJson(r).then(function (j) {
        if (!r.ok || !j.success) throw new Error('služba neodpovídá');
      });
    });
  }

  $form.addEventListener('submit', function (e) {
    e.preventDefault();
    var err = validate();
    if (err) { showMsg(err, 'error'); return; }

    $submit.disabled = true;
    $submit.textContent = 'Odesílám…';
    showMsg('');

    sendInquiry()
      .then(function () {
        $form.reset();
        start = end = null;
        render();
        showMsg('Děkujeme! Poptávka byla odeslána, brzy se vám ozveme.', 'ok');
      })
      .catch(function (ex) {
        showMsg('Poptávku se nepodařilo odeslat (' + ex.message + '). Zavolejte nám prosím na <a href="tel:' + KONTAKT_TELEFON.replace(/\s/g, '') + '">' + KONTAKT_TELEFON + '</a>.', 'error');
      })
      .then(function () {
        $submit.disabled = false;
        $submit.textContent = 'Odeslat poptávku';
      });
  });

  // Jakmile host chybu opraví, hláška zmizí
  $form.addEventListener('input', function (e) { if (e.target.getAttribute('aria-invalid')) setFieldError(e.target, null); });
  $form.addEventListener('change', function (e) { if (e.target.getAttribute('aria-invalid')) setFieldError(e.target, null); });

  /* ---------- Drobnosti ---------- */
  var nav = document.getElementById('nav');
  function onScroll() { nav.classList.toggle('nav--solid', window.scrollY > 40); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Zvýraznění aktuální sekce v menu. Sledujeme všechny sekce, aby v sekci bez
  // položky v menu (hodnocení, úvod) nezůstala svítit předchozí položka.
  var navAnchors = Array.prototype.slice.call(document.querySelectorAll('.nav a[href^="#"]:not(.logo)'));
  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        navAnchors.forEach(function (a) {
          var on = !!en.target.id && a.getAttribute('href') === '#' + en.target.id;
          a.classList.toggle('is-active', on);
          if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('main > section').forEach(function (sec) { spy.observe(sec); });
  }

  // Mobilní menu
  var navToggle = document.getElementById('navToggle');
  function setMenu(open) {
    nav.classList.toggle('nav--open', open);
    navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  navToggle.addEventListener('click', function () { setMenu(!nav.classList.contains('nav--open')); });
  document.getElementById('navLinks').addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('nav--open')) { setMenu(false); navToggle.focus(); }
  });

  // Chybějící fotky -> ponechat náhradní barevné pozadí
  document.querySelectorAll('.gallery__item img').forEach(function (img) {
    function miss() { img.parentElement.classList.add('is-missing'); }
    if (img.complete && !img.naturalWidth) miss();
    img.addEventListener('error', miss);
  });

  // Fotogalerie – zvětšení fotky, šipky a Esc
  var lb = document.getElementById('lightbox');
  var lbImg = lb.querySelector('img');
  var fotky = Array.prototype.slice.call(document.querySelectorAll('.photos__item'));
  var lbIndex = 0;
  function lbShow(i) {
    lbIndex = (i + fotky.length) % fotky.length;
    var f = fotky[lbIndex];
    lbImg.src = f.dataset.full;
    lbImg.alt = f.querySelector('img').alt;
  }
  function lbClose() { lb.hidden = true; document.body.style.overflow = ''; fotky[lbIndex].focus(); }
  fotky.forEach(function (f, i) {
    f.addEventListener('click', function () { lbShow(i); lb.hidden = false; document.body.style.overflow = 'hidden'; lb.querySelector('.lightbox__close').focus(); });
  });
  lb.querySelector('.lightbox__close').addEventListener('click', lbClose);
  lb.querySelector('.lightbox__nav--prev').addEventListener('click', function () { lbShow(lbIndex - 1); });
  lb.querySelector('.lightbox__nav--next').addEventListener('click', function () { lbShow(lbIndex + 1); });
  lb.addEventListener('click', function (e) { if (e.target === lb) lbClose(); });
  document.addEventListener('keydown', function (e) {
    if (lb.hidden) return;
    if (e.key === 'Tab') { // fokus zůstává uvnitř okna
      var btns = lb.querySelectorAll('button');
      var first = btns[0], last = btns[btns.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    if (e.key === 'Escape') lbClose();
    if (e.key === 'ArrowLeft') lbShow(lbIndex - 1);
    if (e.key === 'ArrowRight') lbShow(lbIndex + 1);
  });

  document.getElementById('year').textContent = today.getFullYear();

  /* ---------- Upozornění na zkušební provoz (jednou za návštěvu) ---------- */
  var notice = document.getElementById('testNotice');
  if (notice && typeof notice.showModal === 'function') {
    var seen = false;
    try { seen = sessionStorage.getItem('walden-test-notice') === '1'; } catch (e) {}
    if (!seen) notice.showModal();
    notice.addEventListener('close', function () {
      try { sessionStorage.setItem('walden-test-notice', '1'); } catch (e) {}
    });
    document.getElementById('testNoticeClose').addEventListener('click', function () { notice.close(); });
    notice.addEventListener('click', function (e) { if (e.target === notice) notice.close(); }); // klik vedle okna
  }
})();

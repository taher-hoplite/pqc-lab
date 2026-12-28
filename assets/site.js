/* PQC Lab : comportement partagé (en-tête, thème, sommaire, glossaire, onglets). */
(function () {
  'use strict';
  var root = document.documentElement;
  var body = document.body;
  var page = body.getAttribute('data-page') || '';

  /* Trois univers (cryptographie, spécialité OT, ECW), plus l'accueil et la révision.
     Chaque page appartient à une section : l'en-tête met en évidence la section courante
     et une barre secondaire liste les pages de cet univers. */
  var PAGES = [
    { id: 'home',   sec: 'home',   href: 'index.html',         label: 'Accueil',        sub: 'Vue d’ensemble du site' },
    { id: 'crypto', sec: 'crypto', href: 'crypto.html',        label: 'Cryptographie', sub: 'Entrée de l’univers cryptographie' },
    { id: 'actu',   sec: 'crypto', href: 'actuelle.html',      label: 'Cryptographie actuelle', sub: 'Symétrique, asymétrique, RSA, signature' },
    { id: 'comp',   sec: 'crypto', href: 'comprendre.html',    label: 'Comprendre la PQC', sub: 'LWE, hybride, temps de calcul, chronologie' },
    { id: 'cours',  sec: 'crypto', href: 'cours.html',         label: 'Cours ML-KEM', sub: 'Sept chapitres, avec exercices corrigés' },
    { id: 'mlkem',  sec: 'crypto', href: 'ml-kem.html',        label: 'ML-KEM expliqué', sub: 'L’échange de clés, étape par étape' },
    { id: 'demarche', sec: 'crypto', href: 'demarche.html', label: 'De la norme à la librairie', sub: 'Démarche et choix de conception' },
    { id: 'impl',   sec: 'crypto', href: 'implementer.html',   label: 'Implémenter ML-KEM', sub: 'La norme FIPS 203 traduite en Rust' },
    { id: 'verif',  sec: 'crypto', href: 'verifier.html',      label: 'Vérifier avec les vecteurs du NIST', sub: 'Les 240 cas ACVP de FIPS 203' },
    { id: 'tester', sec: 'crypto', href: 'tester.html',        label: 'Tester la librairie', sub: 'Vérification humaine, partie par partie' },
    { id: 'gloss',  sec: 'crypto', href: 'glossaire.html',     label: 'Glossaire', sub: 'Les termes techniques, par thème' },
    { id: 'otspec', sec: 'ot',     href: 'specialite-ot.html', label: 'Spécialité OT', sub: 'Entrée de la spécialité OT et IoT' },
    { id: 'iot',    sec: 'ot',     href: 'iot.html',           label: 'Objets contraints', sub: 'Objets contraints : tailles, radio, énergie' },
    { id: 'ot',     sec: 'ot',     href: 'ot-it.html',         label: 'OT vs IT',       sub: 'Durée de vie, protocoles, Purdue' },
    { id: 'iec',    sec: 'ot',     href: 'iec62443.html',      label: 'IEC 62443',      sub: 'La norme, partie par partie' },
    { id: 'inv',    sec: 'ot',     href: 'inventaire.html',    label: 'Inventaire cryptographique', sub: 'Inventaire cryptographique (CBOM)' },
    { id: 'fw',     sec: 'ot',     href: 'firmware.html',      label: 'Firmware',       sub: 'Signer, démarrer, mettre à jour' },
    { id: 'ecw',    sec: 'ecw',    href: 'ecw.html',           label: 'ECW 2026',      sub: 'Workshop PQC, Rennes, 18 et 19 novembre 2026' },
    { id: 'more',   sec: 'more',   href: 'autres.html',        label: 'Autres sujets',  sub: 'Spécialité OT, ECW 2026, révision' },
    { id: 'rev',    sec: 'rev',    href: 'reviser.html',       label: 'Réviser',        sub: 'Fiches, chiffres, glossaire' }
  ];
  var SECTIONS = [
    { id: 'home',   href: 'index.html',         label: 'Accueil',       short: 'Accueil', icon: 'home' },
    { id: 'crypto', href: 'crypto.html',        label: 'Cryptographie', short: 'Crypto',  icon: 'crypto' },
    { id: 'more',   href: 'autres.html',        label: 'Autres sujets', short: 'Autres',  icon: 'more' },
    { id: 'ot',     href: 'specialite-ot.html', label: 'Spécialité OT', short: 'OT',      icon: 'ot' },
    { id: 'ecw',    href: 'ecw.html',           label: 'ECW',           short: 'ECW',     icon: 'ecw' },
    { id: 'rev',    href: 'reviser.html',       label: 'Réviser',       short: 'Réviser', icon: 'rev' }
  ];
  var TABS = ['home', 'crypto', 'more'];
  var HDR = ['home', 'crypto', 'more'];
  var OTHERS = ['ot', 'ecw', 'rev', 'more'];
  function isCur(id) { return id === curSec || (id === 'more' && OTHERS.indexOf(curSec) > -1); }
  var curPage = PAGES.filter(function (p) { return p.id === page; })[0];
  var curSec = curPage ? curPage.sec : '';

  var I = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
    crypto: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/>',
    ecw: '<rect x="4" y="5" width="16" height="15"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    iot: '<rect x="7" y="7" width="10" height="10" rx="1"/><path d="M9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    ot: '<path d="M3 20V9l6 4V9l6 4V5h6v15z"/>',
    iec: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    rev: '<rect x="4" y="5" width="16" height="14" rx="1"/><path d="M8 10h8M8 14h5"/>',
    comp: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5V16h8v-2.5A6 6 0 0 0 12 3z"/>',
    inv: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    fw: '<rect x="5" y="5" width="14" height="14"/><path d="M9 9h6v6H9zM9 2v3M15 2v3M9 19v3M15 19v3"/>',
    more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    up: '<path d="M12 19V5M5 12l7-7 7 7"/>'
  };
  function svg(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">' + (I[name] || '') + '</svg>';
  }

  /* Marque : une grille de points dont l'un est décalé (le « bruit » du LWE) */
  var LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x=".75" y=".75" width="30.5" height="30.5" fill="none" stroke="var(--accent)" stroke-width="1.5"/>' +
    '<g fill="var(--accent)"><circle cx="9" cy="9" r="1.7"/><circle cx="16" cy="9" r="1.7"/><circle cx="23" cy="9" r="1.7"/>' +
    '<circle cx="9" cy="16" r="1.7"/><circle cx="17.4" cy="14.8" r="2.7"/><circle cx="23" cy="16" r="1.7"/>' +
    '<circle cx="9" cy="23" r="1.7"/><circle cx="16" cy="23" r="1.7"/><circle cx="23" cy="23" r="1.7"/></g></svg>';

  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function save(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }

  /* ---------- Thème : sombre par défaut ; auto suit le système ---------- */
  function themeNow() { var t = root.getAttribute('data-theme'); return t === 'light' || t === 'dark' ? t : 'auto'; }
  function setTheme(t) {
    if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t); else root.removeAttribute('data-theme');
    save('pqc-theme', t);
    paintControls();
  }
  /* ---------- Niveau de lecture ---------- */
  function levelNow() { return body.getAttribute('data-level') || '2'; }
  function setLevel(l) { body.setAttribute('data-level', l); save('pqc-level', l); paintControls(); buildToc(); }
  var savedLevel = load('pqc-level');
  body.setAttribute('data-level', '3'); /* tout le contenu est affiché */

  /* ---------- Mouvement : menus qui naissent de leur bouton, repère qui glisse ---------- */
  var EASE = 'cubic-bezier(.2,.7,.2,1)';
  var scrim = null;
  function scrimOn(on) {
    if (!scrim) { scrim = document.createElement('div'); scrim.className = 'scrim'; scrim.setAttribute('aria-hidden', 'true'); body.appendChild(scrim); }
    scrim.getBoundingClientRect(); scrim.classList.toggle('on', on);
  }
  function morphOpen(el, btn, dim) {
    clearTimeout(el._t); clearTimeout(el._f);
    el.style.transition = 'none'; el.style.opacity = '';
    var br = btn.getBoundingClientRect();
    el.classList.remove('shown', 'flash'); el.classList.add('open', 'morph');
    var pr = el.getBoundingClientRect();
    var t = Math.max(0, br.top - pr.top), l = Math.max(0, br.left - pr.left), r = Math.max(0, pr.right - br.right), b = Math.max(0, pr.bottom - br.bottom);
    el.style.clipPath = 'inset(' + t + 'px ' + r + 'px ' + b + 'px ' + l + 'px)';
    el.getBoundingClientRect();
    el.style.transition = 'clip-path .38s ' + EASE; el.style.clipPath = 'inset(0px 0px 0px 0px)';
    el.classList.add('shown'); if (dim) scrimOn(true);
    el._f = setTimeout(function () { el.style.clipPath = ''; el.style.transition = ''; if (dim) el.classList.add('flash'); }, 400);
  }
  function morphClose(el, dim) {
    if (!el || !el.classList.contains('open')) return;
    clearTimeout(el._t); clearTimeout(el._f);
    el.style.transition = 'opacity .14s ease-out'; el.style.opacity = '0'; if (dim) scrimOn(false);
    el._t = setTimeout(function () { el.classList.remove('open', 'shown', 'flash', 'morph'); el.style.cssText = ''; }, 150);
  }
  function glideWire(g) {
    if (g.getAttribute('data-glide')) return;
    var btns = g.querySelectorAll('button'); if (btns.length < 2) return;
    g.setAttribute('data-glide', '1'); g.classList.add('glide');
    var ind = document.createElement('span'); ind.className = 'gl-ind'; ind.setAttribute('aria-hidden', 'true');
    var last = null, tm = 0;
    function act() { return g.querySelectorAll('[aria-pressed="true"],[aria-selected="true"]'); }
    function place(anim) {
      if (ind.parentNode !== g) g.insertBefore(ind, g.firstChild);
      var a = act();
      if (a.length !== 1 || !a[0].offsetWidth) { g.classList.remove('gl-on'); last = null; return; }
      g.classList.add('gl-on');
      var to = { l: a[0].offsetLeft, w: a[0].offsetWidth };
      clearTimeout(tm);
      if (!anim || !last) { ind.style.transition = 'none'; ind.style.left = to.l + 'px'; ind.style.width = to.w + 'px'; ind.getBoundingClientRect(); }
      else {
        var l = Math.min(last.l, to.l), r = Math.max(last.l + last.w, to.l + to.w);
        ind.style.transition = 'left .13s ' + EASE + ',width .13s ' + EASE; ind.style.left = l + 'px'; ind.style.width = (r - l) + 'px';
        tm = setTimeout(function () { ind.style.transition = 'left .2s ' + EASE + ',width .2s ' + EASE; ind.style.left = to.l + 'px'; ind.style.width = to.w + 'px'; }, 130);
      }
      last = to;
    }
    place(false);
    if ('MutationObserver' in window) {
      new MutationObserver(function (ms) {
        var inner = ms.every(function (m) { return m.type === 'childList' && ((m.addedNodes.length === 1 && m.addedNodes[0] === ind) || (m.removedNodes.length === 1 && m.removedNodes[0] === ind)); });
        if (!inner) place(true);
      }).observe(g, { attributes: true, attributeFilter: ['aria-pressed', 'aria-selected'], subtree: true, childList: true });
    }
    if ('ResizeObserver' in window) new ResizeObserver(function () { place(false); }).observe(g);
  }
  function glideAll() { document.querySelectorAll('.seg, .tabs').forEach(glideWire); }
  function glideWatch() {
    glideAll();
    if (!('MutationObserver' in window)) return;
    var q = 0;
    new MutationObserver(function () { if (q) return; q = requestAnimationFrame(function () { q = 0; glideAll(); }); }).observe(body, { childList: true, subtree: true });
  }

  function buildChrome() {
    var hdr = document.getElementById('site-header');
    if (hdr) {
      var links = SECTIONS.filter(function (x) { return HDR.indexOf(x.id) > -1; }).map(function (x) { return '<a href="' + x.href + '"' + (isCur(x.id) ? ' aria-current="page"' : '') + '>' + x.label + '</a>'; }).join('');
      hdr.className = 'hdr';
      hdr.innerHTML =
        '<div class="hdr-in">' +
        '<a class="brand" href="index.html" aria-label="PQC Lab, accueil">' + LOGO + '<span>PQC<span style="color:var(--accent)">·</span>LAB<span class="cur" aria-hidden="true"></span></span></a>' +
        '<nav class="nav-d" aria-label="Navigation principale">' + links + '</nav>' +
        '<div class="hdr-actions">' +
        '<button class="thm" id="btn-theme" type="button" aria-label="Passer au thème clair"><span class="thm-g" aria-hidden="true">' + new Array(82).join('<i></i>') + '</span></button>' +
        '<button class="ibtn menu-btn" id="btn-menu" type="button" aria-expanded="false" aria-controls="sheet" aria-label="Menu">' + svg('menu') + '</button>' +
        '</div></div>';
    }
    var sh = document.getElementById('site-sheet');
    if (sh) {
      sh.className = 'sheet'; sh.id = 'sheet';
      sh.innerHTML = SECTIONS.map(function (x) {
        var group = PAGES.filter(function (p) { return p.sec === x.id; });
        var links = group.map(function (p) { return '<a href="' + p.href + '"' + (p.id === page ? ' aria-current="page"' : '') + '>' + (group.length > 1 ? p.label : x.label) + '<span>' + p.sub + '</span></a>'; }).join('');
        return group.length > 1 ? '<h5>' + x.label + '</h5>' + links : links;
      }).join('');
    }
    var tb = document.getElementById('site-tabbar');
    if (tb) {
      tb.className = 'tabbar'; tb.setAttribute('aria-label', 'Navigation');
      tb.innerHTML = SECTIONS.filter(function (x) { return TABS.indexOf(x.id) > -1; }).map(function (x) {
        return '<a href="' + x.href + '"' + (isCur(x.id) ? ' aria-current="page"' : '') + '>' + svg(x.icon) + '<span>' + x.short + '</span></a>';
      }).join('');
    }
    var ft = document.getElementById('site-footer');
    if (ft) {
      ft.className = 'ftr';
      ft.innerHTML = '<div class="ftr-in"><div><strong style="color:var(--fg);font-family:var(--mono)">PQC·LAB</strong><p style="margin:8px 0 0;max-width:46ch">' +
        'Documentation technique sur la cryptographie post-quantique, de l’algorithme jusqu’aux objets connectés et aux systèmes industriels. ' +
        'Site indépendant et non officiel.</p><p id="offline-state" class="ftr-off"></p>' +
        '<a class="vault" href="espace.html" aria-label="Espace privé" rel="nofollow">◇</a></div>' +
        '<div><h5>Univers</h5>' + SECTIONS.slice(1).map(function (x) { return '<a href="' + x.href + '">' + x.label + '</a>'; }).join('') + '</div>' +
        '<div><h5>Aussi</h5><a href="glossaire.html">Glossaire</a><a href="https://github.com/taher-hoplite/pqc-lab">Code source</a></div></div>';
    }
    var prog = document.createElement('div'); prog.className = 'progress'; prog.id = 'progress'; body.appendChild(prog);
    var up = document.createElement('button'); up.type = 'button'; up.className = 'totop'; up.id = 'totop'; up.setAttribute('aria-label', 'Retour en haut'); up.innerHTML = svg('up'); body.appendChild(up);
  }

  /* Barre secondaire : les pages de l'univers courant (uniquement s'il en a plusieurs). */
  /* ---------- Colonne latérale : arbre du site, « vous êtes ici » ---------- */
  var SOON = [];
  function buildRail() {
    if (!curPage || curSec === 'home') return;
    var pg = document.querySelector('.page'); if (!pg) return;
    var art = pg.querySelector('article'); if (!art) return;
    function a(p, ind) { return '<a href="' + p.href + '"' + (p.id === page ? ' class="cur" aria-current="page"' : '') + '>' + (ind || p.label) + '</a>'; }
    function inSec(s) { return PAGES.filter(function (p) { return p.sec === s; }); }
    function det(title, open, inner) { return '<details' + (open ? ' open' : '') + '><summary>' + title + '</summary><div class="ind">' + inner + '</div></details>'; }
    var crypto = inSec('crypto').filter(function (p) { return p.id !== 'crypto'; }).map(function (p) { return a(p); }).join('') +
      SOON.map(function (s) { return '<span class="soon2">' + s[0] + ' · à venir</span>'; }).join('');
    var ot = inSec('ot').filter(function (p) { return p.id !== 'otspec'; }).map(function (p) { return a(p); }).join('');
    function gl(id, txt) { var p = PAGES.filter(function (q) { return q.id === id; })[0]; return '<a class="gl' + (p.id === page ? ' cur' : '') + '" href="' + p.href + '"' + (p.id === page ? ' aria-current="page"' : '') + '>' + txt + '</a>'; }
    var rail = document.createElement('aside');
    rail.className = 'rail'; rail.setAttribute('aria-label', 'Où suis-je ?');
    var toc = document.getElementById('toc');
    rail.innerHTML = '<nav class="rl">' + (curSec === 'crypto'
      ? gl('crypto', 'Cryptographie') + '<div class="ind">' + crypto + '</div>'
      : gl('otspec', 'Spécialité OT') + '<div class="ind">' + ot + '</div>' +
        a(PAGES.filter(function (p) { return p.id === 'ecw'; })[0], 'ECW 2026') +
        a(PAGES.filter(function (p) { return p.id === 'rev'; })[0], 'Réviser')) + '</nav>';
    /* Chaque page a une petite flèche : elle déplie ses sections sur place, sans quitter la page. */
    var lvl = +body.getAttribute('data-level') || 2, OPEN = {};
    try { OPEN = JSON.parse(sessionStorage.getItem('pqc-tree') || '{}'); } catch (e) {}
    function okH(h) { return !((lvl < 2 && h.closest('.lv2')) || (lvl < 3 && h.closest('.lv3'))); }
    var usedToc = false;
    Array.prototype.forEach.call(rail.querySelectorAll('.rl a:not(.gl)'), function (lk) {
      var href = lk.getAttribute('href'), isCur = lk.classList.contains('cur');
      var nd = document.createElement('div'); nd.className = 'nd';
      var row = document.createElement('div'); row.className = 'row';
      var tw = document.createElement('button'); tw.type = 'button'; tw.className = 'tw';
      tw.setAttribute('aria-label', 'Sections de ' + lk.textContent);
      var sub = document.createElement('div'); sub.className = 'sub';
      var inner = document.createElement('div'); inner.className = 'subi'; sub.appendChild(inner);
      lk.parentNode.insertBefore(nd, lk); row.appendChild(tw); row.appendChild(lk); nd.appendChild(row); nd.appendChild(sub);
      function done() { if (!inner.children.length) nd.classList.add('leaf'); }
      if (isCur && toc) { inner.appendChild(toc); usedToc = true; }
      else fetch(href).then(function (r) { return r.text(); }).then(function (t) {
        var d = new DOMParser().parseFromString(t, 'text/html');
        inner.innerHTML = Array.prototype.filter.call(d.querySelectorAll('article h2[id]'), okH).map(function (h) {
          return '<a href="' + href + '#' + h.id + '">' + h.textContent.replace(/^\/\/\s*/, '').trim() + '</a>';
        }).join('');
        done();
      }).catch(function () { done(); });
      var open = isCur ? OPEN[href] !== false : OPEN[href] === true;
      nd.classList.toggle('open', open); tw.setAttribute('aria-expanded', String(open));
      tw.addEventListener('click', function () {
        var o = !nd.classList.contains('open');
        nd.classList.toggle('open', o); tw.setAttribute('aria-expanded', String(o));
        OPEN[href] = o; try { sessionStorage.setItem('pqc-tree', JSON.stringify(OPEN)); } catch (e) {}
      });
    });
    if (toc && !usedToc) toc.remove();
    if (toc && usedToc) setTimeout(function () { var n = toc.closest('.nd'); if (n && !toc.querySelector('a')) n.classList.add('leaf'); }, 0);
    body.classList.add('with-rail');
    pg.classList.remove('has-toc'); pg.classList.add('has-rail');
    pg.insertBefore(rail, art.parentNode === pg ? art : pg.firstChild);
    var ph = document.querySelector('header.pagehead');
    if (ph && art.parentNode === pg) {
      var old = ph.parentNode; art.insertBefore(ph, art.firstChild);
      if (old && old !== pg && !old.children.length) old.remove();
    }
  }

  function buildSubnav() {
    var group = PAGES.filter(function (p) { return p.sec === curSec && ['crypto', 'more', 'otspec'].indexOf(p.id) < 0; });
    var main = document.getElementById('main');
    if (!main || group.length < 2) return;
    var sec = SECTIONS.filter(function (x) { return x.id === curSec; })[0];
    var bar = document.createElement('nav');
    bar.className = 'subnav';
    bar.setAttribute('aria-label', 'Pages de l’univers ' + sec.label);
    bar.innerHTML = '<div class="subnav-in"><span class="subnav-t">' + sec.label + '</span>' + group.map(function (p) {
      return '<a href="' + p.href + '"' + (p.id === page ? ' aria-current="page"' : '') + '>' + p.label + '</a>';
    }).join('') + '</div>';
    main.insertBefore(bar, main.firstChild);
  }

  function paintControls() {
    document.querySelectorAll('[data-seg="theme"] button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === themeNow())); });
    document.querySelectorAll('[data-seg="level"] button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === levelNow())); });
    var dark = isDark();
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', dark ? '#060b0e' : '#eef1ea');
    paintMatrix(dark, false);
  }
  function isDark() { return themeNow() === 'dark' || (themeNow() === 'auto' && !!window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); }

  /* ---------- Bouton de thème : matrice 9×9, soleil en clair, croissant en sombre ---------- */
  function sunDot(x, y) { var ax = Math.abs(x), ay = Math.abs(y); return (ax <= 1 && ay <= 1) || (x === 0 && ay === 3) || (y === 0 && ax === 3) || (ax === 3 && ay === 3); }
  function moonDot(x, y) { return Math.hypot(x, y) <= 3.8 && Math.hypot(x - 2, y + 1) > 3.2; }
  function paintMatrix(dark, anim) {
    var b = document.getElementById('btn-theme'); if (!b) return;
    b.setAttribute('aria-label', dark ? 'Passer au thème clair' : 'Passer au thème sombre');
    var ox = dark ? 4 : -4, oy = dark ? -4 : 4;
    b.querySelectorAll('i').forEach(function (d, i) {
      var x = i % 9 - 4, y = Math.floor(i / 9) - 4;
      d.style.transitionDelay = anim ? Math.round(Math.hypot(x - ox, y - oy) * 30) + 'ms' : '0ms';
      d.classList.toggle('on', dark ? moonDot(x, y) : sunDot(x, y));
    });
  }
  function toggleTheme(btn) {
    var dark = !isDark();
    paintMatrix(dark, true);
    function go() { setTheme(dark ? 'dark' : 'light'); paintMatrix(dark, true); }
    var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || RM) { go(); return; }
    var r = btn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    var R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    setTimeout(function () {
      document.startViewTransition(go).ready.then(function () {
        root.animate({ clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + R + 'px at ' + x + 'px ' + y + 'px)'] },
          { duration: 650, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' });
      });
    }, 220);
  }

  function wireChrome() {
    var panel = document.getElementById('panel-display'), bd = document.getElementById('btn-display');
    var sheet = document.getElementById('sheet'), bm = document.getElementById('btn-menu');
    function closeAll() {
      morphClose(panel, true); if (bd) bd.setAttribute('aria-expanded', 'false');
      morphClose(sheet, false); if (bm) bm.setAttribute('aria-expanded', 'false');
    }
    var bt = document.getElementById('btn-theme');
    if (bt) bt.addEventListener('click', function () { closeAll(); toggleTheme(bt); });
    if (bd) bd.addEventListener('click', function (e) { e.stopPropagation(); var o = !panel.classList.contains('open'); closeAll(); if (o) { morphOpen(panel, bd, true); bd.setAttribute('aria-expanded', 'true'); } });
    var more = document.getElementById('tab-more');
    if (more) more.addEventListener('click', function (e) { e.stopPropagation(); var o = !sheet.classList.contains('open'); closeAll(); if (o) { morphOpen(sheet, bm || more, false); if (bm) bm.setAttribute('aria-expanded', 'true'); } });
    if (bm) bm.addEventListener('click', function (e) { e.stopPropagation(); var o = !sheet.classList.contains('open'); closeAll(); if (o) { morphOpen(sheet, bm, false); bm.setAttribute('aria-expanded', 'true'); } });
    document.addEventListener('click', function (e) { if (panel && panel.classList.contains('open') && !panel.contains(e.target)) closeAll(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
    document.querySelectorAll('[data-seg="theme"] button').forEach(function (b) { b.addEventListener('click', function () { setTheme(b.getAttribute('data-v')); }); });
    document.querySelectorAll('[data-seg="level"] button').forEach(function (b) { b.addEventListener('click', function () { setLevel(b.getAttribute('data-v')); }); });
    if (window.matchMedia) { var mq = matchMedia('(prefers-color-scheme: dark)'); (mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))(paintControls); }
    var up = document.getElementById('totop'), prog = document.getElementById('progress');
    function onScroll() {
      var h = document.documentElement, max = h.scrollHeight - h.clientHeight;
      if (prog) prog.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, window.scrollY / max) : 0) + ')';
      if (up) up.classList.toggle('show', window.scrollY > 700);
    }
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    if (up) up.addEventListener('click', function () { window.scrollTo({ top: 0 }); });
    paintControls();
  }

  /* ---------- Titres : ancres et sommaire ---------- */
  function slug(s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
  function anchors() {
    document.querySelectorAll('article h2, article h3').forEach(function (h) {
      if (!h.id) h.id = slug(h.textContent);
      if (!h.querySelector('.anchor')) { var a = document.createElement('a'); a.className = 'anchor'; a.href = '#' + h.id; a.setAttribute('aria-label', 'Lien vers cette section'); a.textContent = '#'; h.insertBefore(a, h.firstChild); }
    });
  }
  /* Section courante : dernier titre passé au-dessus de la ligne de lecture (30 %). Un repère glisse derrière son lien. */
  var rep = document.createElement('span'); rep.className = 'toc-rep';
  function placeRep(anim) {
    var a = rep.parentNode && rep.parentNode.querySelector('a[aria-current="true"]');
    if (!a || !a.offsetHeight) { rep.classList.remove('on'); return; }
    var fixe = !anim || !rep.classList.contains('on');
    rep.classList.add('on');
    if (fixe) rep.style.transition = 'none';
    rep.style.height = a.offsetHeight + 'px'; rep.style.transform = 'translateY(' + a.offsetTop + 'px)';
    if (fixe) { rep.getBoundingClientRect(); rep.style.transition = ''; }
  }
  function courant() {
    var side = document.getElementById('toc'); if (!side) return;
    var cur = null, prev = side.querySelector('a[aria-current="true"]');
    side.querySelectorAll('a[href^="#"]').forEach(function (a) {
      var h = document.getElementById(a.getAttribute('href').slice(1));
      if (h && h.getBoundingClientRect().top <= innerHeight * .3) cur = a;
    });
    if (cur === prev) return;
    if (prev) prev.removeAttribute('aria-current');
    if (cur) cur.setAttribute('aria-current', 'true');
    placeRep(true);
  }
  function watchToc() {
    var side = document.getElementById('toc'); if (!side) return;
    addEventListener('scroll', courant, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(function () { placeRep(false); }).observe(side);
  }

  /* ---------- Glossaire : les termes gardés rejoignent leur nouvelle place ---------- */
  function glossMove() {
    var box = document.getElementById('glossary');
    if (!box || !box.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var old = null;
    var snap = function () {
      var m = { s: {}, r: {} };
      box.querySelectorAll('.gl-th').forEach(function (s) { m.s[s.dataset.t] = s.getBoundingClientRect().top; });
      box.querySelectorAll('.gl-row').forEach(function (r) {
        var s = r.closest('.gl-th'); if (s && !s.classList.contains('on')) return;
        m.r[r.querySelector('b').textContent] = r.getBoundingClientRect().top;
      });
      return m;
    };
    var hit = function (e) { return e.type === 'input' ? e.target.matches('.gl-q input') : !!e.target.closest('.gl-sort button'); };
    var before = function (e) { if (hit(e)) old = snap(); };
    var after = function () {
      if (!old) return;
      var o = old, n = snap(), sd = {}; old = null;
      function seen(a, b) { return (a > -100 && a < innerHeight + 100) || (b > -100 && b < innerHeight + 100); }
      box.querySelectorAll('.gl-th').forEach(function (s) {
        var t = s.dataset.t, d = o.s[t] == null ? 0 : o.s[t] - n.s[t]; sd[t] = d;
        if (d && seen(o.s[t], n.s[t])) s.animate([{ transform: 'translateY(' + d + 'px)' }, { transform: 'none' }], { duration: 320, easing: EASE });
      });
      box.querySelectorAll('.gl-row').forEach(function (r) {
        var k = r.querySelector('b').textContent, s = r.closest('.gl-th'), y = n.r[k];
        if (y == null) return;
        if (o.r[k] == null) { if (seen(y, y)) r.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }); return; }
        var d = o.r[k] - y - (s ? sd[s.dataset.t] : 0);
        if (d && seen(o.r[k], y)) r.animate([{ transform: 'translateY(' + d + 'px)' }, { transform: 'none' }], { duration: 320, easing: EASE });
      });
    };
    ['input', 'click'].forEach(function (t) { document.addEventListener(t, before, true); document.addEventListener(t, after); });
  }

  function visible(el) { return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); }
  function buildToc() {
    var side = document.getElementById('toc'), mob = document.getElementById('toc-m');
    if (!side && !mob) return;
    var hs = Array.prototype.filter.call(document.querySelectorAll('article h2[id]'), visible);
    var html = hs.map(function (h) { return '<a href="#' + h.id + '">' + h.textContent.replace(/^#/, '').replace(/^\/\/\s*/, '') + '</a>'; }).join('');
    if (side) side.innerHTML = '<h4>Sur cette page</h4>' + html;
    if (mob) mob.innerHTML = '<details class="toc-m"><summary>Sur cette page</summary>' + html + '</details>';
    if (side) { side.appendChild(rep); courant(); placeRep(false); }
    gauges(side, hs);
  }

  /* Barre de lecture segmentée : en haut de l'écran, un segment par section,
     rempli à mesure que la section défile sous la ligne de lecture (30 %). */
  var gaugeOn = false;
  function gauges(side, hs) {
    var old = document.querySelector('.pseg'); if (old) old.remove();
    document.body.classList.remove('has-pseg');
    if (hs.length < 2) { window.PQC_gauges = null; return; }
    var art = document.querySelector('article'), bar = document.createElement('div');
    bar.className = 'pseg'; bar.setAttribute('aria-hidden', 'true');
    var segs = hs.map(function () { var sp = document.createElement('span'); bar.appendChild(sp); return sp; });
    document.body.appendChild(bar); document.body.classList.add('has-pseg');
    function update() {
      var hd = document.querySelector('.hdr'); bar.style.top = (hd && getComputedStyle(hd).display !== 'none' ? Math.max(0, hd.getBoundingClientRect().bottom) : 0) + 'px';
      var line = window.innerHeight * 0.3, end = art.getBoundingClientRect().bottom;
      var atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      hs.forEach(function (h, i) {
        var top = h.getBoundingClientRect().top, bottom = i + 1 < hs.length ? hs[i + 1].getBoundingClientRect().top : end;
        var p = atEnd ? 1 : Math.max(0, Math.min(1, (line - top) / Math.max(1, bottom - top)));
        segs[i].style.setProperty('--p', p.toFixed(3));
        segs[i].classList.toggle('on', p > 0 && p < 1);
      });
    }
    window.PQC_gauges = update;
    update();
    if (gaugeOn) return; gaugeOn = true;
    var tick = false;
    function onScroll() { if (tick) return; tick = true; requestAnimationFrame(function () { tick = false; if (window.PQC_gauges) window.PQC_gauges(); }); }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
  }

  /* ---------- Info-bulles du glossaire ---------- */
  function tooltips() {
    var G = window.PQC_GLOSSARY || {};
    var tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('role', 'tooltip'); body.appendChild(tip);
    function prep() { document.querySelectorAll('abbr.g:not([tabindex])').forEach(function (a) { a.tabIndex = 0; a.setAttribute('role', 'button'); }); }
    prep(); window.PQC_prepTips = prep;
    function show(el) {
      var g = G[el.getAttribute('data-g')]; if (!g) return;
      tip.innerHTML = '<b>' + g[0] + '</b>' + g[1]; tip.style.display = 'block';
      var r = el.getBoundingClientRect(), w = tip.offsetWidth, hgt = tip.offsetHeight;
      var x = Math.max(12, Math.min(window.innerWidth - w - 12, r.left + r.width / 2 - w / 2));
      var y = r.top - hgt - 10; if (y < 70) y = r.bottom + 10;
      tip.style.left = x + 'px'; tip.style.top = y + 'px';
    }
    function hide() { tip.style.display = 'none'; }
    document.addEventListener('mouseover', function (e) { var a = e.target.closest && e.target.closest('abbr.g'); if (a) show(a); });
    document.addEventListener('mouseout', function (e) { if (e.target.closest && e.target.closest('abbr.g')) hide(); });
    document.addEventListener('focusin', function (e) { var a = e.target.closest && e.target.closest('abbr.g'); if (a) show(a); });
    document.addEventListener('focusout', hide);
    document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('abbr.g'); if (a) { e.preventDefault(); show(a); } else hide(); });
    window.addEventListener('scroll', hide, { passive: true });
  }

  /* ---------- Accordéons qui se déroulent, panneaux d'onglets qui glissent ---------- */
  function motion() {
    var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (RM || !Element.prototype.animate) return;
    function wrap(d) {
      var w = d.querySelector(':scope > .acc'); if (w) return w;
      w = document.createElement('div'); w.className = 'acc';
      Array.prototype.slice.call(d.childNodes).forEach(function (n) { if (!(n.nodeType === 1 && n.tagName === 'SUMMARY')) w.appendChild(n); });
      d.appendChild(w); return w;
    }
    document.addEventListener('click', function (e) {
      var s = e.target.closest('summary'); if (!s) return;
      var d = s.parentNode; if (d.tagName !== 'DETAILS' || !d.closest('main') || d.classList.contains('toc-m')) return;
      e.preventDefault(); if (d._anim) return;
      var w = wrap(d);
      if (d.open) {
        d._anim = 1;
        w.animate([{ height: w.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 260, easing: EASE, fill: 'forwards' });
        setTimeout(function () { d.open = false; d._anim = 0; w.getAnimations().forEach(function (a) { a.cancel(); }); }, 260);
      } else {
        d.open = true; d._anim = 1; d.classList.add('opening');
        w.animate([{ height: '0px' }, { height: w.offsetHeight + 'px' }], { duration: 380, easing: EASE });
        var kids = w.querySelectorAll('li, tr, p'); if (!kids.length) kids = w.children;
        Array.prototype.slice.call(kids, 0, 24).forEach(function (k, i) {
          k.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 60 + i * 35, easing: EASE, fill: 'backwards' });
        });
        setTimeout(function () { d._anim = 0; d.classList.remove('opening'); }, 400);
      }
    }, true);
    document.addEventListener('click', function (e) {
      var b = e.target.closest('.tabs [role="tab"]'); if (!b) return;
      var list = b.parentNode, all = list.querySelectorAll('[role="tab"]'), idx = Array.prototype.indexOf.call(all, b);
      var last = list._last == null ? 0 : list._last; list._last = idx;
      if (idx === last) return;
      var p = document.getElementById(b.getAttribute('aria-controls')); if (!p || p.hidden) return;
      p.style.setProperty('--tp-dx', (idx > last ? 28 : -28) + 'px');
      p.classList.remove('tp-in'); void p.offsetWidth; p.classList.add('tp-in');
    });
  }

  /* ---------- Ouverture de l'app installée : animation et vitesse réglables dans le menu ---------- */
  function ouverture() {
    var installee = navigator.standalone === true || (!!window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    if (!installee || window.name === 'voisine' || !root.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var STYLES = [['vague', 'Vague'], ['colonnes', 'Colonnes'], ['chiffre', 'Chiffré'], ['logo', 'Logo'], ['non', 'Aucune']], TEMPS = [['rapide', 'Rapide'], ['normale', 'Normale'], ['lente', 'Lente']];
    var DUREE = { vague: 900, colonnes: 950, chiffre: 1100, logo: 740 }, FACTEUR = { rapide: .78, normale: 1, lente: 1.25 };
    function lu(k, l, d) { var v = load(k); return l.some(function (x) { return x[0] === v; }) ? v : d; }
    function style() { return lu('pqc-ouv', STYLES, 'vague'); }
    function temps() { return lu('pqc-ouv-t', TEMPS, 'normale'); }

    function joue() {
      var quoi = style(); if (quoi === 'non' || document.querySelector('.ouv')) return;
      var D = DUREE[quoi] * FACTEUR[temps()], W = innerWidth, Hh = innerHeight, L = 132, cx = W / 2, cy = Hh / 2, FOND = '6,11,14', VERT = '#3ddc97', marque = document.querySelector('.brand svg');
      var o = document.createElement('div'); o.className = 'ouv'; o.setAttribute('aria-hidden', 'true'); o.innerHTML = '<canvas></canvas><div class="ouv-l">' + LOGO + '</div>'; body.appendChild(o);
      var cv = o.firstChild, lg = o.lastChild, g = cv.getContext('2d'), R = Math.min(2, window.devicePixelRatio || 1), fini = false;
      cv.width = W * R; cv.height = Hh * R; g.scale(R, R); g.fillStyle = 'rgb(' + FOND + ')'; g.fillRect(0, 0, W, Hh);
      function pose(x, y, s) { return 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')'; }
      var depart = pose(cx - L / 2, cy - L / 2, 1); lg.style.transform = depart;
      function fin() { if (fini) return; fini = true; marque.style.visibility = ''; o.remove(); }
      o.addEventListener('click', function (e) { e.stopPropagation(); fin(); }); setTimeout(fin, D + 1500);

      function borne(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
      function entre(p, a, z) { return borne((p - a) / (z - a)); }
      function film(image) {
        var t0 = performance.now();
        (function trace(n) {
          if (fini) return; var p = borne((n - t0) / D); if (p === 1) { fin(); return; }
          g.clearRect(0, 0, W, Hh); image(p, n - t0); g.globalAlpha = 1; requestAnimationFrame(trace);
        })(t0);
      }
      function fondLogo(a) { lg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D * a, fill: 'both' }); }

      /* Une vague de points part du logo, la page apparaît en fondu derrière elle */
      function vague() {
        var M = Math.hypot(cx, cy), F = .34, PAS = 15; fondLogo(.3);
        film(function (p) {
          var r = (1 - Math.pow(1 - p, 1.6)) * (1 + F) * M, v = g.createRadialGradient(cx, cy, Math.max(0, r - F * M), cx, cy, Math.max(1, r));
          v.addColorStop(0, 'rgba(' + FOND + ',0)'); v.addColorStop(1, 'rgb(' + FOND + ')');
          g.fillStyle = v; g.fillRect(0, 0, W, Hh); g.fillStyle = VERT;
          for (var y = PAS / 2; y < Hh; y += PAS) for (var x = (W % PAS) / 2; x < W; x += PAS) {
            var q = (r - Math.hypot(x - cx, y - cy)) / (F * M); if (q <= 0 || q >= 1) continue;
            var h = Math.sin(Math.PI * q), c = 5 * h; g.globalAlpha = h * .85; g.fillRect(x - c / 2, y - c / 2, c, c);
          }
        });
      }
      /* L'écran se découpe en colonnes de points, une vers le haut, une vers le bas, des bords vers le centre */
      function colonnes() {
        var n = 2 * Math.floor(W / 60) + 1, C = W / n, m = (n - 1) / 2, u = L / 32; lg.style.visibility = 'hidden';
        function rond(x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
        film(function (p) {
          for (var i = 0; i < n; i++) {
            var d = 1 - Math.abs(i - m) / m, q = entre(p, .1 + d * .22, .72 + d * .28); q = q < .5 ? 4 * q * q * q : 1 - Math.pow(2 - 2 * q, 3) / 2; if (q === 1) continue;
            var dy = (i % 2 ? 1 : -1) * q * (Hh + 30), x = i * C, a = 1 - entre(p, .3, .7);
            g.save(); g.beginPath(); g.rect(x, dy, C + .5, Hh); g.clip(); g.translate(0, dy); g.globalAlpha = 1; g.fillStyle = 'rgb(' + FOND + ')'; g.fillRect(x, 0, C + .5, Hh);
            g.fillStyle = g.strokeStyle = VERT; g.globalAlpha = entre(p, 0, .16) * .5;
            for (var y = 15; y < Hh; y += 30) if (Math.abs(y - cy) > L / 2 + 4 || Math.abs(x + C / 2 - cx) > L / 2 + 4) rond(x + C / 2, y, 2.4);
            if (a && Math.abs(x + C / 2 - cx) < L / 2 + C) {
              g.globalAlpha = a; g.lineWidth = 1.5 * u; g.strokeRect(cx - 15.25 * u, cy - 15.25 * u, 30.5 * u, 30.5 * u);
              [[9, 9], [16, 9], [23, 9], [9, 16], [17.4, 14.8], [23, 16], [9, 23], [16, 23], [23, 23]].forEach(function (o, k) { rond(cx + (o[0] - 16) * u, cy + (o[1] - 16) * u, (k === 4 ? 2.7 : 1.7) * u); });
            }
            g.restore(); if (q) { g.globalAlpha = .8; g.fillStyle = VERT; g.fillRect(x, dy > 0 ? dy - 2 : dy + Hh, C, 2); }
          }
        });
      }
      /* L'écran se couvre de texte chiffré, qui se déchiffre du centre vers les bords */
      function chiffre() {
        var X = 15, Y = 20, S = '0123456789abcdef+/=<>', M = Math.hypot(cx, cy); fondLogo(.3);
        function hasard(i) { var h = Math.sin(i * 127.1 + 11.7) * 43758.5453; return h - Math.floor(h); }
        g.font = '600 14px ' + getComputedStyle(root).getPropertyValue('--mono'); g.textAlign = 'center'; g.textBaseline = 'middle';
        film(function (p, ms) {
          var t = Math.floor(ms / 55), n = 0;
          for (var y = 0; y < Hh; y += Y) for (var x = 0; x < W; x += X) {
            n++; var d = Math.hypot(x + X / 2 - cx, y + Y / 2 - cy) / M, z = .34 + d * .42 + hasard(n) * .1, ote = entre(p, z, z + .14), vu = entre(p, d * .3, d * .3 + .08);
            if (ote === 1) continue;
            g.globalAlpha = 1 - ote; g.fillStyle = 'rgb(' + FOND + ')'; g.fillRect(x, y, X, Y); if (!vu) continue;
            g.globalAlpha = vu * (1 - ote) * (ote ? 1 : .22 + .5 * hasard(n + t)); g.fillStyle = VERT; g.fillText(S[Math.floor(hasard(n * 3 + t * 7) * S.length)], x + X / 2, y + Y / 2);
          }
        });
      }
      /* Le point central bouge, puis le logo rejoint sa place dans l'en-tête */
      function logo() {
        var b = marque.getBoundingClientRect(), d1 = D * .4, d2 = D * .6; marque.style.visibility = 'hidden';
        lg.querySelectorAll('circle')[4].animate([{ transform: 'none' }, { transform: 'translate(-1.4px,1.2px)' }, { transform: 'none' }], { duration: d1, easing: 'ease-in-out' });
        cv.animate([{ opacity: 1 }, { opacity: 0 }], { duration: d2 * .75, delay: d1 + d2 * .2, fill: 'both' });
        lg.animate([{ transform: depart }, { transform: pose(b.left, b.top, b.width / L) }], { duration: d2, delay: d1, easing: EASE, fill: 'both' }).onfinish = fin;
      }
      requestAnimationFrame(function () { requestAnimationFrame(function () { if (!fini) ({ vague: vague, colonnes: colonnes, chiffre: chiffre, logo: logo })[quoi](); }); });
    }

    /* Au lancement seulement, pas d'une page à l'autre */
    try { if (!sessionStorage.getItem('pqc-ouvert')) { sessionStorage.setItem('pqc-ouvert', '1'); if (style() !== 'non') { window.PQC_titre = true; joue(); } } } catch (e) {}

    var sh = document.getElementById('sheet'); if (!sh) return;
    function choix(nom, titre, l) { return '<div class="ouv-r" data-r="' + nom + '"><span id="ouv-' + nom + '">' + titre + '</span><div class="' + (nom === 'style' ? 'ouv-c' : 'seg') + '" role="group" aria-labelledby="ouv-' + nom + '">' + l.map(function (x) { return '<button type="button" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div></div>'; }
    var z = document.createElement('div'); z.className = 'ouv-p';
    z.innerHTML = '<h5>Ouverture de l’app</h5>' + choix('style', 'Animation', STYLES) + choix('temps', 'Vitesse', TEMPS) + '<button type="button" class="btn sec ouv-e">Revoir l’animation</button>';
    sh.appendChild(z);
    function peint() {
      z.querySelectorAll('[data-r] button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === (b.closest('[data-r]').getAttribute('data-r') === 'style' ? style() : temps()))); });
      z.querySelector('[data-r="temps"]').hidden = z.querySelector('.ouv-e').hidden = style() === 'non';
    }
    z.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('ouv-e')) { joue(); return; }
      save(b.closest('[data-r]').getAttribute('data-r') === 'style' ? 'pqc-ouv' : 'pqc-ouv-t', b.getAttribute('data-v')); peint();
    });
    peint();
  }

  /* ---------- Balayage au doigt : onglets du bas et jours de l'ECW ---------- */
  function swipe() {
    var H = document.documentElement, bar = document.querySelector('.tabbar'); if (!bar || !window.PointerEvent || window.name === 'voisine') return;
    var RM = matchMedia('(prefers-reduced-motion: reduce)').matches, T = RM ? 0 : 240, TR = 'transform ' + T + 'ms ' + EASE;
    function nom(h) { return (h.split('/').pop() || 'index').replace(/\.html$/, ''); }
    var liens = Array.prototype.slice.call(bar.querySelectorAll('a')), rang = liens.map(function (a) { return nom(a.getAttribute('href')); }).indexOf(nom(location.pathname));
    var geste = null, avaler = false, larg = innerWidth;
    function mobile() { return getComputedStyle(bar).display !== 'none'; }
    function sensDe(d) { return d < 0 ? 1 : -1; }
    function glisse(e, x) { if (e) e.style.transform = 'translateX(' + x + 'px)'; }

    /* Pages : la voisine est préparée hors de l'écran, puis suit le doigt */
    var cadres = {}, trait = document.createElement('i'); trait.className = 'bal-rep';
    function prepare() {
      [-1, 1].forEach(function (s) { if (cadres[s]) cadres[s].remove(); delete cadres[s]; });
      if (rang < 0 || !mobile()) return;
      [-1, 1].forEach(function (s) {
        var l = liens[rang + s]; if (!l) return;
        var f = document.createElement('iframe'); f.className = f.name = 'voisine'; f.src = l.getAttribute('href'); f.tabIndex = -1; f.inert = true; f.setAttribute('aria-hidden', 'true');
        document.body.appendChild(f); cadres[s] = f;
      });
    }
    function corps() { return Array.prototype.slice.call(document.querySelectorAll('main,#site-footer,.subnav')); }
    function repere(p) {
      var a = liens[rang]; trait.style.width = a.offsetWidth + 'px'; glisse(trait, a.offsetLeft + p * a.offsetWidth);
      liens.forEach(function (x, i) { x.classList.toggle('vers', i !== rang && i === rang + Math.round(p)); });
    }
    function range() {
      H.classList.remove('bal-on'); liens.forEach(function (x) { x.classList.remove('vers'); });
      corps().concat([trait, cadres[-1], cadres[1]]).forEach(function (e) { if (e) e.style.transition = e.style.transform = e.style.visibility = ''; });
    }
    var pages = {
      bouge: function (dx) {
        var W = innerWidth, s = sensDe(dx), ok = !!liens[rang + s]; H.classList.add('bal-on');
        corps().forEach(function (e) { glisse(e, ok ? dx : dx * .22); }); repere(ok ? -dx / W : -dx / W * .15);
        [-1, 1].forEach(function (k) { if (!cadres[k]) return; cadres[k].style.visibility = ok && k === s ? 'visible' : 'hidden'; glisse(cadres[k], dx + k * W); });
      },
      fin: function (dx, va) {
        var W = innerWidth, s = sensDe(dx), l = liens[rang + s]; va = va && !!l;
        corps().concat([trait, cadres[s]]).forEach(function (e) { if (e) e.style.transition = TR; });
        corps().forEach(function (e) { glisse(e, va ? -s * W : 0); }); glisse(cadres[s], va ? 0 : s * W); repere(va ? s : 0);
        setTimeout(function () {
          if (!va) { range(); return; }
          window.PQC_direct = true; try { sessionStorage.setItem('pqc-direct', '1'); } catch (e) {}
          location.href = l.href;
        }, T + 20);
      }
    };

    /* Jours de l'ECW : les deux programmes sont déjà dans la page */
    var prog = document.getElementById('ecw-prog'), jours = null;
    if (prog) (function () {
      var js = Array.prototype.slice.call(prog.querySelectorAll('.day')), cur, vois = null, W;
      prog.classList.add('jours');
      function net(e) { ['position', 'left', 'right', 'top', 'transform', 'transition'].forEach(function (p) { e.style[p] = ''; }); }
      jours = {
        bouge: function (dx) {
          cur = js.filter(function (d) { return !d.hidden && d !== vois; })[0]; W = prog.clientWidth + 16;
          var s = sensDe(dx), v = js[js.indexOf(cur) + s];
          if (vois && vois !== v) { net(vois); vois.hidden = true; vois = null; }
          if (!v) { glisse(cur, dx * .22); return; }
          if (!vois) { vois = v; v.hidden = false; v.style.position = 'absolute'; v.style.left = v.style.right = 0; v.style.top = cur.offsetTop + 'px'; }
          glisse(cur, dx); glisse(v, dx + s * W);
        },
        fin: function (dx, va) {
          var s = sensDe(dx), v = vois, c = cur; va = va && !!v;
          c.style.transition = TR; glisse(c, va ? -s * W : 0); if (v) { v.style.transition = TR; glisse(v, va ? 0 : s * W); }
          setTimeout(function () {
            net(c); vois = null; if (!v) return; net(v); v.hidden = true;
            if (va) { avaler = false; prog.querySelector('[role="tab"][aria-controls="' + v.id + '"]').click(); v.classList.remove('tp-in'); }
          }, T + 20);
        }
      };
    })();
    if (rang < 0 && !jours) return;
    if (rang > -1) { bar.appendChild(trait); H.classList.add('bal'); }

    /* Le geste ne part ni du bord (retour du téléphone), ni d'un champ, ni d'une zone qui défile de côté */
    function exclu(t, x) {
      if (x < 24 || x > innerWidth - 24 || (window.visualViewport && visualViewport.scale > 1.01)) return true;
      for (var e = t; e && e !== document.body; e = e.parentElement) {
        if (e.matches('input,textarea,select,.sheet,.tabbar,.hdr')) return true;
        if (e.scrollWidth > e.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(e).overflowX)) return true;
      }
      return false;
    }
    document.addEventListener('pointerdown', function (e) {
      avaler = false; if (e.pointerType !== 'touch') return;
      if (!e.isPrimary) { if (geste && geste.pris && !geste.fini) lache({ pointerId: geste.id }, true); else if (geste && !geste.fini) geste = null; return; }
      if (geste || !mobile() || exclu(e.target, e.clientX)) return;
      var c = jours && prog.contains(e.target) ? jours : rang > -1 ? pages : null;
      if (c) geste = { c: c, x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, h: [[e.timeStamp, e.clientX]] };
    });
    document.addEventListener('pointermove', function (e) {
      var g = geste; if (!g || e.pointerId !== g.id || g.fini) return;
      var dx = e.clientX - g.x, dy = e.clientY - g.y;
      if (!g.pris) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { geste = null; return; }
        if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
        g.pris = true; g.x = e.clientX; dx = dx < 0 ? -1 : 1;
      }
      g.dx = dx; g.h.push([e.timeStamp, e.clientX]); if (g.h.length > 6) g.h.shift(); if (dx) g.c.bouge(dx);
    });
    function lache(e, annule) {
      var g = geste; if (!g || e.pointerId !== g.id || g.fini) return; if (!g.pris) { geste = null; return; }
      g.fini = avaler = true; var a = g.h[0], b = g.h[g.h.length - 1], v = (b[1] - a[1]) / Math.max(1, b[0] - a[0]);
      g.c.fin(g.dx || 1, !annule && (Math.abs(g.dx) > innerWidth * .28 || (Math.abs(v) > .45 && v * g.dx > 0 && Math.abs(g.dx) > 30)));
      setTimeout(function () { avaler = false; }, 60); setTimeout(function () { geste = null; }, T + 40);
    }
    document.addEventListener('pointerup', function (e) { lache(e, false); });
    document.addEventListener('pointercancel', function (e) { lache(e, true); });
    document.addEventListener('click', function (e) { if (avaler) { avaler = false; e.preventDefault(); e.stopPropagation(); } }, true);

    /* Les voisines se chargent après la page, et suivent le changement de thème */
    if (document.readyState === 'complete') prepare(); else addEventListener('load', function () { setTimeout(prepare, 200); });
    addEventListener('resize', function () { if (innerWidth !== larg) { larg = innerWidth; prepare(); } });
    addEventListener('pageshow', function (e) { if (e.persisted) { window.PQC_direct = false; geste = null; if (rang > -1) range(); } });
    new MutationObserver(function () {
      [-1, 1].forEach(function (s) { try { cadres[s].contentDocument.documentElement.setAttribute('data-theme', H.getAttribute('data-theme')); } catch (e) {} });
    }).observe(H, { attributes: true, attributeFilter: ['data-theme'] });
  }

  /* ---------- Onglets : seuls les onglets enfants directs du conteneur lui appartiennent ---------- */
  function tabs(scope) {
    (scope || document).querySelectorAll('[data-tabs]').forEach(function (box) {
      if (box.getAttribute('data-wired')) return;
      box.setAttribute('data-wired', '1');
      var btns = box.querySelectorAll(':scope > .tabs > [role="tab"]');
      function select(b) {
        btns.forEach(function (x) { var on = x === b; x.setAttribute('aria-selected', String(on)); var p = document.getElementById(x.getAttribute('aria-controls')); if (p) p.hidden = !on; });
        buildToc();
      }
      btns.forEach(function (b) {
        b.addEventListener('click', function () { select(b); });
        b.addEventListener('keydown', function (e) {
          var i = Array.prototype.indexOf.call(btns, b);
          if (e.key === 'ArrowRight' && btns[i + 1]) { btns[i + 1].focus(); select(btns[i + 1]); }
          if (e.key === 'ArrowLeft' && btns[i - 1]) { btns[i - 1].focus(); select(btns[i - 1]); }
        });
      });
    });
  }

  /* ---------- Titres : effet de déchiffrement à l'arrivée ---------- */
  function decode(el) {
    if (!el || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var final = el.textContent, chars = '01<>/\\|#$%&*+=?', n = final.length, t0 = performance.now(), dur = 620;
    el.setAttribute('aria-label', final);
    function frame(t) {
      if (window.PQC_titre) { el.textContent = final; return; }
      var p = Math.min(1, (t - t0) / dur), k = Math.floor(p * n), out = '';
      for (var i = 0; i < n; i++) { var c = final.charAt(i); out += (i < k || c === ' ') ? c : chars.charAt(Math.floor(Math.random() * chars.length)); }
      el.textContent = p < 1 ? out : final;
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Mode hors ligne ---------- */
  function offline() {
    var el = document.getElementById('offline-state');
    function say(t) { if (el) el.textContent = t; }
    if (!('serviceWorker' in navigator) || !(location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) { say('Non disponible sur ce navigateur.'); return; }
    navigator.serviceWorker.register('sw.js').then(function () { return navigator.serviceWorker.ready; }).then(function () {
      say('Prêt : le site fonctionne sans réseau. Sur téléphone, « Ajouter à l’écran d’accueil » l’installe comme une application.');
    }).catch(function () { say('Non activé sur cet appareil.'); });
  }

  function badgeTips() {
    var T = { 'b-prim': 'Source primaire : texte officiel ou mesure originale, lus', 'b-sec': 'Source secondaire : résumé, article ou extrait, à recouper', 'b-ver': 'À vérifier : non confirmé' };
    Object.keys(T).forEach(function (k) { document.querySelectorAll('.badge.' + k + ':not([title])').forEach(function (e) { e.title = T[k]; }); });
  }
  /* Liens dans le texte vers une autre page ou un site externe : nouvel onglet,
     pour ne pas perdre la position de lecture. Les cartes de navigation et
     les ancres de la même page restent dans l’onglet courant. */
  function newTabLinks() {
    document.querySelectorAll('article a[href]').forEach(function (a) {
      var h = a.getAttribute('href');
      if (!h || h.charAt(0) === '#' || a.classList.contains('card') || a.closest('.toc, #toc-m, .tool')) return;
      a.target = '_blank';
      a.rel = 'noopener';
    });
  }
  /* Bulles des sources : a.s[data-t] (titre), data-w (auteur, date),
     data-c (ce que dit la source). */
  function sourceTips() {
    var links = document.querySelectorAll('a.s[data-t]'); if (!links.length) return;
    var tip = document.createElement('div'); tip.className = 'stip'; tip.setAttribute('role', 'tooltip'); body.appendChild(tip);
    var cur = null, tIn = 0, tOut = 0, touched = false;
    function esc(t) { return (t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
    function place(a, glide) {
      var r = a.getClientRects()[0] || a.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
      var cx = r.left + Math.min(r.width, 160) / 2;
      var x = Math.min(Math.max(12, cx - w / 2), innerWidth - w - 12);
      var below = r.bottom + 10 + h < innerHeight - 12;
      tip.classList.toggle('below', below); tip.classList.toggle('above', !below); tip.classList.toggle('glide', !!glide);
      tip.style.transformOrigin = (cx - x) + 'px ' + (below ? '0' : '100%');
      tip.style.left = x + 'px'; tip.style.top = (below ? r.bottom + 10 : r.top - h - 10) + 'px';
      tip.querySelector('.cr').style.left = Math.max(10, Math.min(w - 19, cx - x - 4.5)) + 'px';
    }
    function show(a) {
      var glide = tip.classList.contains('show') && cur && cur !== a;
      if (cur && cur !== a) cur.classList.remove('on');
      cur = a; a.classList.add('on');
      tip.className = 'stip' + (glide ? ' show' : '');
      tip.innerHTML = '<div class="t">' + esc(a.dataset.t) + '</div>' + (a.dataset.w ? '<div class="w">' + esc(a.dataset.w) + '</div>' : '') +
        (a.dataset.c ? '<p class="c">' + esc(a.dataset.c) + '</p>' : '') + '<div class="u">' + esc(a.hostname.replace(/^www\./, '')) + '</div><span class="cr"></span>';
      place(a, glide);
      if (!glide) requestAnimationFrame(function () { tip.classList.add('show'); });
    }
    function hide() { tip.classList.remove('show'); if (cur) cur.classList.remove('on'); cur = null; }
    links.forEach(function (a) {
      a.target = '_blank'; a.rel = 'noopener';
      a.addEventListener('mouseenter', function () { clearTimeout(tOut); clearTimeout(tIn); tIn = setTimeout(function () { show(a); }, tip.classList.contains('show') ? 40 : 160); });
      a.addEventListener('mouseleave', function () { clearTimeout(tIn); tOut = setTimeout(hide, 90); });
      a.addEventListener('focus', function () { show(a); });
      a.addEventListener('blur', hide);
      a.addEventListener('touchstart', function () { touched = true; }, { passive: true });
      a.addEventListener('click', function (e) { if (touched && cur !== a) { e.preventDefault(); show(a); } touched = false; });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
    window.addEventListener('scroll', function () { if (cur) place(cur, false); }, { passive: true });
  }

  buildChrome(); ouverture(); buildSubnav(); buildRail(); badgeTips(); newTabLinks(); wireChrome(); glideWatch(); motion(); anchors(); buildToc(); watchToc(); glossMove(); tooltips(); sourceTips(); tabs(); offline(); swipe();
  document.querySelectorAll('.sheet>*').forEach(function (e, i) { e.style.setProperty('--i', i); });
  decode(document.querySelector('.hero h1, .pagehead h1'));
  window.PQC = {
    load: load, save: save, levelNow: levelNow, rebuildToc: buildToc,
    /* À appeler après avoir injecté du contenu dynamiquement (espace privé). */
    refresh: function (scope) { anchors(); buildToc(); tabs(scope); if (window.PQC_prepTips) window.PQC_prepTips(); }
  };
})();

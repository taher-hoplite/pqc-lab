/* Chargé dans <head> : fondu d'une page à l'autre, titre de carte qui devient titre de page.
   Sans prise en charge par le navigateur, la page change normalement. */
(function () {
  var H = document.documentElement, KEY = 'pqc-carte';
  /* Page voisine préparée pour le balayage : ni en-tête, ni déchiffrement du titre */
  if (window.name === 'voisine') { H.classList.add('apercu'); window.PQC_titre = true; return; }
  try { if (sessionStorage.getItem('pqc-direct')) { window.PQC_titre = true; sessionStorage.removeItem('pqc-direct'); } } catch (e) {}
  function path(u) { return new URL(u, location.href).pathname.replace(/\.html$/, '').replace(/\/index$/, '/'); }
  function clean() {
    H.classList.remove('vt');
    document.querySelectorAll('.vt-titre').forEach(function (e) { e.classList.remove('vt-titre'); });
  }
  /* L'autre page a une carte ici : c'est le titre de la carte qui bouge.
     Sinon, le titre de la page, seulement s'il répond à une carte de l'autre page. */
  function mark(other, arrive) {
    clean(); H.classList.add('vt');
    var venu = null;
    try { if (arrive) { venu = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } } catch (e) {}
    if (!other) return;
    var p = path(other), card = null;
    document.querySelectorAll('main a.card[href]').forEach(function (a) { if (!card && path(a.href) === p) card = a.querySelector('h3,h4'); });
    var page = arrive ? venu === p : /\/(crypto|autres|specialite-ot)$/.test(p);
    var el = card || (page ? document.querySelector('main h1, .pagehead h1') : null);
    if (!el) return;
    var r = el.getBoundingClientRect();
    if (r.bottom <= 0 || r.top >= innerHeight) return;
    el.classList.add('vt-titre');
    if (card && !arrive) try { sessionStorage.setItem(KEY, path(location.href)); } catch (e) {}
    if (!card && arrive) window.PQC_titre = true; /* le titre bouge déjà : pas de déchiffrement */
  }
  addEventListener('pageswap', function (e) {
    if (!e.viewTransition) return;
    if (window.PQC_direct) { e.viewTransition.ready.catch(function () {}); e.viewTransition.skipTransition(); return; } /* le balayage a déjà amené la page */
    mark(e.activation && e.activation.entry && e.activation.entry.url);
  });
  addEventListener('pagereveal', function (e) {
    clean();
    if (!e.viewTransition) return;
    var a = window.navigation && navigation.activation;
    mark(a && a.from && a.from.url, true);
    e.viewTransition.finished.then(clean, clean);
  });
})();

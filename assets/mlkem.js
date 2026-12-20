/* Page ML-KEM : démonstration d'un chiffrement jouet à base d'équations bruitées (LWE).
   Quatre inconnues, huit équations, calculs modulo 97. Aucune sécurité : c'est un outil pédagogique,
   très loin des paramètres réels de ML-KEM (voir la section « Ce que le vrai ML-KEM change »). */
(function () {
  'use strict';
  var box = document.getElementById('tool-mlkem');
  if (!box) return;

  var q = 97, n = 4, m = 8, HALF = 48;
  var SUB = ['₁', '₂', '₃', '₄'];
  var s, A, e, b;

  function $(id) { return document.getElementById(id); }
  function rnd(k) { return crypto.getRandomValues(new Uint32Array(1))[0] % k; }
  function noise() { return rnd(3) - 1; }
  function mod(x) { return ((x % q) + q) % q; }
  function dot(u, v) { var t = 0; for (var i = 0; i < u.length; i++) t += u[i] * v[i]; return mod(t); }
  function signed(x) { return x > 0 ? '+' + x : String(x); }
  function pad(x) { return (x < 10 ? ' ' : '') + x; }

  function newKeys() {
    s = []; for (var i = 0; i < n; i++) s.push(rnd(q));
    A = []; e = []; b = [];
    for (var r = 0; r < m; r++) {
      var row = []; for (var c = 0; c < n; c++) row.push(rnd(q));
      A.push(row);
      e.push(noise());
      b.push(mod(dot(row, s) + e[r]));
    }
    $('mk-secret').textContent = 'x' + SUB[0] + ' … x' + SUB[3] + ' = [' + s.join(', ') + ']';
    $('mk-noise').textContent = 'Bruits ajoutés, secrets eux aussi : [' + e.map(signed).join(', ') + ']';
    $('mk-public').textContent = A.map(function (row, i) {
      return row.map(function (a, j) { return pad(a) + '·x' + SUB[j]; }).join(' + ') + '  ≈ ' + pad(b[i]);
    }).join('\n') + '\n(modulo ' + q + ')';
    $('mk-result').innerHTML = '<p class="small" style="color:var(--fg-3)">Choisissez un bit pour Bob : il le chiffre avec la clé publique, puis Alice le déchiffre avec sa clé privée.</p>';
  }

  function encrypt(bit) {
    var r = [], i, j;
    for (i = 0; i < m; i++) r.push(rnd(2));
    var u = [];
    for (j = 0; j < n; j++) { var t = 0; for (i = 0; i < m; i++) t += r[i] * A[i][j]; u.push(mod(t)); }
    var v = 0; for (i = 0; i < m; i++) v += r[i] * b[i];
    v = mod(v + bit * HALF);

    var d = mod(v - dot(u, s));
    var found = (d > q / 4 && d < 3 * q / 4) ? 1 : 0;
    var total = 0; for (i = 0; i < m; i++) total += r[i] * e[i];
    var good = found === bit;

    $('mk-result').innerHTML =
      '<p><strong>Bob</strong> choisit au hasard les équations <code>r = [' + r.join(', ') + ']</code> et les additionne' +
      (bit ? ', puis ajoute ' + HALF + ' (la moitié de ' + q + ') pour cacher un 1.' : ', sans rien ajouter pour cacher un 0.') + '</p>' +
      '<p>Un espion voit seulement <code>u = [' + u.join(', ') + ']</code> et <code>v = ' + v + '</code> : des nombres sans signification.</p>' +
      '<p><strong>Alice</strong> calcule <code>v − u·s = ' + d + '</code> (modulo ' + q + '). Ce nombre vaut le bit × ' + HALF + ' plus le bruit accumulé. ' +
      'Proche de 0, c\'est un 0 ; proche de ' + HALF + ', c\'est un 1.</p>' +
      '<div class="out">' +
      '<div class="cell"><b>' + bit + '</b><span>bit envoyé par Bob</span></div>' +
      '<div class="cell"><b>' + d + '</b><span>valeur lue par Alice</span></div>' +
      '<div class="cell"><b>' + signed(total) + '</b><span>bruit accumulé</span></div>' +
      '<div class="cell"><b>' + found + '</b><span>bit lu par Alice</span></div></div>' +
      '<div class="verdict ' + (good ? 'ok' : 'bad') + '">' +
      (good ? 'Alice retrouve le bon bit : le bruit (' + signed(total) + ') reste bien plus petit que ' + Math.floor(q / 4) + ', le quart de l\'horloge.'
            : 'Erreur : le bruit a dépassé la marge. Ce cas ne se produit pas avec ces paramètres.') + '</div>';
  }

  $('mk-new').addEventListener('click', newKeys);
  $('mk-b0').addEventListener('click', function () { encrypt(0); });
  $('mk-b1').addEventListener('click', function () { encrypt(1); });
  newKeys();
})();

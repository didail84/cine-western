/*
 * Ciné Western — cas de référence du contrôle qualité
 *  A. Catalogue : chaque fiche complète et plausible (titre, année, liens, thèmes, sagas).
 *  B. Sauvegardes : les anciennes sauvegardes (v1, v2, v3) s'ouvrent sans rien perdre.
 *  C. Non-régression : le catalogue livré correspond à la référence figée.
 * Garde-fou pendant l'utilisation : chaque sauvegarde importée est contrôlée.
 */
(function () {
  'use strict';
  var Q = window.Qualite;
  if (!Q) return;
  var ANNEE = new Date().getFullYear();

  Q.config({
    logiciel: 'Ciné Western',
    version: '1.1.0',
    depot: 'didail84/cine-western',
    couleur: '#2C5DA8',
    sources: [
      {nom: 'Catalogue des westerns (titres, années, réalisateurs, résumés)', type: 'source', origine: 'Wikipédia (listes de westerns, base « wikipedia-movie-data », CC BY-SA), MovieTweetings', verifieLe: '2026-11-24', revoirApres: 365},
      {nom: 'Affiches, résumés en français, plateformes', type: 'source', origine: 'TMDB (en direct, appli installée seulement)', verifieLe: '2026-12-02', revoirApres: 365},
      {nom: 'Thèmes, sagas et sélection « Top 100 »', type: 'verifie', origine: 'Classement de l’appli, contrôlé par le banc d’essai (codes et liens)', verifieLe: '2026-12-02', revoirApres: 365}
    ],
    journal: window.QUALITE_JOURNAL || [],
    exempleErreur: 'Ex. : « Rio Bravo » est daté de 1958 alors que le film est sorti en 1959…'
  });

  /* ---------------- A. Catalogue ---------------- */
  var G = 'A. Catalogue';
  Q.cas('Structure du catalogue', function (t) {
    t.vrai(Array.isArray(window.CW_CATALOG) && window.CW_CATALOG.length > 1000, 'catalogue absent ou trop court');
    t.vrai(window.CW_CATALOG.every(function (r) { return Array.isArray(r) && r.length <= window.CW_FIELDS.length; }), 'une ligne a plus de colonnes que prévu');
    t.egal(CAT.length, window.CW_CATALOG.length, 'fiches chargées');
    t.note(CAT.length + ' fiches');
  }, {groupe: G});

  Q.cas('Identifiants uniques, pas de doublon titre + année', function (t) {
    var ids = {}, cles = {}, dId = [], dTitre = [];
    CAT.forEach(function (f) {
      if (ids[f.id]) dId.push(f.id); ids[f.id] = 1;
      var k = (f.title + '|' + f.year + '|' + f.type).toLowerCase();
      if (cles[k]) dTitre.push(f.title + ' (' + f.year + ')'); cles[k] = 1;
    });
    t.vrai(!dId.length, 'identifiants en double : ' + dId.slice(0, 5).join(', '));
    t.vrai(!dTitre.length, 'fiches en double : ' + dTitre.slice(0, 5).join(', '));
  }, {groupe: G});

  Q.cas('Titres et années plausibles', function (t) {
    var pb = [];
    CAT.forEach(function (f) {
      if (!String(f.title || '').trim()) pb.push(f.id + ' sans titre');
      if (!/^\d{4}$/.test(f.year) || +f.year < 1895 || +f.year > ANNEE + 2) pb.push(f.title + ' : année « ' + f.year + ' »');
      if (f.endYear && (!/^\d{4}$/.test(f.endYear) || +f.endYear < +f.year)) pb.push(f.title + ' : fin ' + f.endYear + ' avant début ' + f.year);
    });
    t.vrai(!pb.length, pb.length + ' anomalie(s) : ' + pb.slice(0, 5).join(' ; '));
  }, {groupe: G});

  Q.cas('Liens Wikipédia et IMDb bien formés', function (t) {
    var pb = [];
    CAT.forEach(function (f) {
      if (f.wiki && !/^https:\/\/[a-z]{2,3}\.wikipedia\.org\/wiki\/\S+$/.test(f.wiki)) pb.push(f.title + ' : ' + f.wiki);
      if (f.imdb && !/^tt\d{7,8}$/.test(f.imdb)) pb.push(f.title + ' : IMDb ' + f.imdb);
    });
    t.vrai(!pb.length, pb.slice(0, 5).join(' ; '));
    t.note(CAT.filter(function (f) { return f.wiki; }).length + ' fiches avec source Wikipédia');
  }, {groupe: G});

  Q.cas('Thèmes, sagas et Top 100 renvoient à des éléments existants', function (t) {
    var themes = {}, sagas = {}, pb = [];
    (window.CW_THEMES || []).forEach(function (x) { themes[x[0]] = 1; });
    (window.CW_SAGAS || []).forEach(function (x) { sagas[x] = 1; });
    CAT.forEach(function (f) {
      String(f.th || '').split(',').filter(Boolean).forEach(function (c) { if (!themes[c]) pb.push(f.title + ' : thème « ' + c + ' »'); });
      if (f.saga && !sagas[String(f.saga).replace(/#\d+$/, '')]) pb.push(f.title + ' : saga « ' + f.saga + ' »');
    });
    (window.CW_TOP100 || []).forEach(function (id) { if (!CAT_BY_ID.has(id)) pb.push('Top 100 : fiche ' + id + ' introuvable'); });
    t.vrai(!pb.length, pb.slice(0, 5).join(' ; '));
    t.egal((window.CW_TOP100 || []).length, 100, 'taille du Top 100');
  }, {groupe: G});

  /* ---------------- Faits vérifiés à la main (cas-reels.js) ---------------- */
  Q.cas('Faits vérifiés à la main (titre, année, réalisateur)', function (t) {
    var faits = window.QUALITE_FAITS || [], pb = [];
    faits.forEach(function (x) {
      var f = CAT_BY_ID.get(x.id);
      if (!f) { pb.push(x.titre + ' : fiche absente'); return; }
      if (f.title !== x.titre) pb.push(x.id + ' : titre « ' + f.title + ' » au lieu de « ' + x.titre + ' »');
      if (x.annee && f.year !== x.annee) pb.push(x.titre + ' : année ' + f.year + ' au lieu de ' + x.annee);
      if (x.realisateur && f.director !== x.realisateur) pb.push(x.titre + ' : « ' + f.director + ' » au lieu de « ' + x.realisateur + ' »');
    });
    t.vrai(!pb.length, pb.join(' ; '));
    t.note(faits.length + ' fiches contrôlées une à une');
  }, {groupe: G});

  /* ---------------- B. Sauvegardes et migrations ---------------- */
  var GB = 'B. Sauvegardes (anciennes versions)';
  function avecEtatSauve(fn) {
    var dd = DEL, ll = LDEL;
    try { return fn(); } finally { DEL = dd; LDEL = ll; }
  }
  var lire = function (d) { return (window.stateFrom.origine || window.stateFrom)(d); };   // sans le garde-fou
  var catB = function () { return CAT.filter(function (c) { return /^b\d+$/.test(c.id); }); };

  Q.cas('Sauvegarde v1 (liste complète) : rien n’est perdu', function (t) {
    avecEtatSauve(function () {
      var b = catB(); t.vrai(b.length >= 2, 'fiches de base introuvables');
      var f0 = Object.assign({}, b[0], {status: 'vu', watchedDate: '2020-05-01', myNote: 4, notes: 'Revu en famille'});
      var films = CAT.filter(function (c) { return c.id !== b[1].id; }).map(function (c) { return c.id === f0.id ? f0 : c; });
      var st = lire({films: films, lists: [{id: 'l1', name: 'Mes préférés', ids: [f0.id]}]});
      t.vrai(st, 'la sauvegarde v1 ne s’ouvre pas');
      var f = st.films.find(function (x) { return x.id === f0.id; });
      t.vrai(f && f.status === 'vu' && f.myNote === 4 && f.notes === 'Revu en famille', 'avis et note perdus');
      t.vrai(f.views.length === 1 && f.views[0].d === '2020-05-01', 'la date « vu le » n’est pas devenue une séance du journal');
      t.vrai(!st.films.some(function (x) { return x.id === b[1].id; }), 'une fiche supprimée réapparaît');
      t.egal(st.lists.length, 1, 'listes'); t.egal(st.lists[0].ids, [f0.id], 'contenu de la liste');
    });
  }, {groupe: GB, etat: true});

  Q.cas('Sauvegarde v2 (fiches modifiées + supprimées)', function (t) {
    avecEtatSauve(function () {
      var a = CAT[0].id, b = CAT[1].id;
      var st = lire({over: {}, deleted: [b], lists: []});
      t.egal(st.films.length, CAT.length - 1, 'nombre de fiches');
      st = lire({over: (function () { var o = {}; o[a] = {id: a, status: 'avoir', owned: true}; return o; })(), deleted: [], lists: []});
      var f = st.films.find(function (x) { return x.id === a; });
      t.vrai(f.status === 'avoir' && f.owned === true, 'statut / possession perdus');
      t.egal(f.title, CAT[0].title, 'le titre du catalogue doit être conservé');
    });
  }, {groupe: GB, etat: true});

  Q.cas('Sauvegarde v3 (suppressions datées, synchronisation)', function (t) {
    avecEtatSauve(function () {
      var a = CAT[2].id, b = CAT[3].id, over = {}, del = {};
      over[a] = {id: a, status: 'vu', upd: 2000}; del[a] = 1000;   // modifiée APRÈS la suppression : doit revenir
      del[b] = 5000;                                                 // supprimée : doit disparaître
      var st = lire({v: 3, over: over, del: del, lists: [], ldel: {}});
      t.vrai(st.films.some(function (x) { return x.id === a && x.status === 'vu'; }), 'une fiche modifiée après suppression doit être gardée');
      t.vrai(!st.films.some(function (x) { return x.id === b; }), 'une fiche supprimée doit disparaître');
    });
  }, {groupe: GB, etat: true});

  Q.cas('Fichier illisible refusé sans plantage', function (t) {
    avecEtatSauve(function () {
      t.egal(lire(null), null, 'sauvegarde vide');
      t.egal(lire({truc: 1}), null, 'sauvegarde d’un autre logiciel');
    });
  }, {groupe: GB, etat: true});

  /* ---------------- C. Non-régression ---------------- */
  function empreinte() {
    var n = {}, ty = {};
    CAT.forEach(function (f) { ty[f.type] = (ty[f.type] || 0) + 1; var d = decadeOf(f.year); n[d] = (n[d] || 0) + 1; });
    return {total: CAT.length, parType: ty, parDecennie: n, avecResume: CAT.filter(function (f) { return f.synopsis; }).length};
  }
  window.QUALITE_FIGER = function () { return {variable: 'CW_REFERENCE_FIGEE', valeur: empreinte()}; };
  Q.cas('Catalogue identique à la référence figée', function (t) {
    var ref = window.CW_REFERENCE_FIGEE;
    if (!ref || !ref.total) { t.note('pas encore de référence figée'); return; }
    var e = empreinte();
    t.vrai(e.total >= ref.total, 'des fiches ont disparu : ' + e.total + ' au lieu de ' + ref.total);
    t.egal(e.parType, ref.parType, 'répartition par type');
    t.vrai(e.avecResume >= ref.avecResume, 'des résumés ont disparu');
  }, {groupe: 'C. Non-régression'});

  /* ---------------- Garde-fou : contrôle de chaque sauvegarde ouverte ---------------- */
  Q.surveiller('stateFrom', function (st, args) {
    if (!args[0]) return;
    if (!st) { Q.alerte('Sauvegarde non reconnue : rien n’a été importé.'); return; }
    var ids = {}, dbl = 0, vide = 0;
    st.films.forEach(function (f) { if (ids[f.id]) dbl++; ids[f.id] = 1; if (!String(f.title || '').trim()) vide++; });
    if (dbl) Q.alerte(dbl + ' fiche(s) en double dans la sauvegarde importée.');
    if (vide) Q.alerte(vide + ' fiche(s) sans titre dans la sauvegarde importée.');
  });
})();

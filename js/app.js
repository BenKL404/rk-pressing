/* RK GROUP Pressing — application de comptoir (PWA, données locales IndexedDB).
   Structure : calculs → données → photos → rendu des écrans → actions → démarrage. */
import { openStore } from './store.js';
import { DEFAULT_CONFIG } from './defaults.js';
import { donneesDemo } from './demo.js';

const $ = (s) => document.querySelector(s);
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const num = (v) => {
  const n = parseFloat(String(v).replace(',', '.'));
  return isFinite(n) ? n : 0;
};
const fmt = (n) =>
  Math.round(+n || 0)
    .toLocaleString('fr-FR')
    .replace(/[  ]/g, ' ') + ' F';
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const today = () => iso(new Date());
const addDays = (s, n) => {
  const d = new Date(s + 'T12:00');
  d.setDate(d.getDate() + n);
  return iso(d);
};
const diff = (a, b) => Math.round((new Date(a + 'T12:00') - new Date(b + 'T12:00')) / 864e5);
const frDate = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '—');
const dLong = (s) =>
  new Date(s + 'T12:00').toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
const dShort = (s) =>
  new Date(s + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const norm = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
const digits = (s) => String(s || '').replace(/\D/g, '');
const clone = (o) => JSON.parse(JSON.stringify(o));
const sum = (a, f) => a.reduce((s, x) => s + (+f(x) || 0), 0);
const plur = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
const ETATS = ['RAS', 'Tache', 'Col jauni', 'Bouton manquant', 'Déchirure', 'Décoloration'];
const CATS = [
  'Produits (lessive, détachant, solvant)',
  'Électricité (CEET)',
  'Eau (TdE)',
  'Salaires',
  'Loyer',
  'Carburant / moto livraison',
  'Entretien machines & fers',
  'Emballages & cintres',
  'Publicité',
  'Autre',
];
const DEF = {
  nom: 'RK GROUP',
  slogan: '',
  adresse: '',
  tel: '',
  tarifs: [],
  dNorm: 3,
  dExp: 1,
  pExp: 50,
  fRam: 0,
  fLiv: 0,
  jab: 30,
  start: 1000,
  equipe: [{ nom: 'Gérant', role: 'gerant', salt: '', hash: '' }],
  modes: ['Espèces', 'T-Money', 'Flooz'],
};
const HANGER = 'M12 6.5a2 2 0 1 1 2 2c-1 0-2 .6-2 1.6v.4l-8.6 5.8c-.9.6-.5 1.7.5 1.7h16.2c1 0 1.4-1.1.5-1.7L12 10.5';
const BAG = 'M5 9h14l-1.5 11h-11zM9 9V7a3 3 0 0 1 6 0v2M9.5 14.5l2 2 3.5-4';
const NAV = [
  ['accueil', 'Accueil', 'M4 11l8-7 8 7M6 9.5V20h12V9.5'],
  ['depot', 'Dépôt', HANGER],
  ['retrait', 'Retrait', BAG],
  ['tickets', 'Tickets', 'M4 5h11l5 5v9H4zM8 10h.01'],
  ['clients', 'Clients', 'M15.5 9a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5'],
  ['caisse', 'Caisse', 'M3 7h18v12H3zM3 11h18M7 15h4'],
  ['reglages', 'Réglages', 'M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1M15 5v4M9 10v4M17 15v4'],
];
const ico = (p, w = 2) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${p}"/></svg>`;
const CAM = ico('M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z');
const LOCK = 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3';
const USER = 'M15.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5';
const CHECK = `<svg viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="44" fill="var(--ok)"/><path d="M28 50l13 13 27-29" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ttl = (a, b) => `<h1 class="ttl">${a}${b ? ` <span>${b}</span>` : ''}</h1>`;
const STEPS = ['Client', 'Vêtements', 'Options', 'Paiement', 'Vérifier'];
let DB = null,
  DL = null,
  AS = null,
  STORE = null,
  LOGO_DATA = '';
const S = {
  tickets: [],
  clients: [],
  deps: [],
  caisse: {},
  cfg: null,
  loaded: false,
  offline: false,
  slow: false,
  dberr: '',
  view: 'accueil',
  filter: 'actifs',
  q: '',
  cq: '',
  day: today(),
  draft: null,
  modal: null,
  saving: false,
  ed: null,
  cx: null,
  nd: null,
  pending: false,
  up: 0,
  purl: {},
  ret: { id: null, q: '', amt: 0, mode: '' },
  user: null, // la personne connectée : { nom, role }
  login: null, // connexion en cours : { sel, err, busy, why, need, next, back }
  pin: '',
  menu: null, // liste déroulante ouverte (son identifiant)
  cal: null, // calendrier ouvert, sur le mois 'AAAA-MM'
  showMonth: false,
};
const cfg = () => Object.assign({}, DEF, S.cfg || {});
const lsGet = (k) => {
  try {
    return localStorage.getItem(k);
  } catch (e) {
    return null;
  }
};
const lsSet = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch (e) {}
};

/* ---------- comptes et accès ----------
   Chaque personne de l'équipe a un nom, un rôle et, si on le souhaite, un code
   à 4 chiffres. Deux rôles seulement :
     employé : dépôts, retraits, tickets, clients, caisse du jour ;
     gérant  : tout cela, plus les réglages, les remises, les suppressions,
               l'annulation d'une étape ou d'un paiement et les chiffres du mois.
   Le code n'est pas enregistré tel quel : la tablette ne garde qu'une empreinte. */
const member = (m) =>
  typeof m === 'string'
    ? { nom: m, role: 'employe', salt: '', hash: '' }
    : {
        nom: String(m?.nom || '').trim(),
        role: m?.role === 'gerant' ? 'gerant' : 'employe',
        salt: m?.salt || '',
        hash: m?.hash || '',
      };
const team = () => (cfg().equipe || []).map(member).filter((m) => m.nom);
const ROLE = { gerant: 'Gérant', employe: 'Employé' };
const who = () => (S.user && S.user.nom) || '';
/* Un compte n'est utilisable que s'il a un code : sans code, on ne se connecte pas.
   Au tout premier démarrage, aucun compte n'en a : on passe alors par la mise en route. */
const besoinSetup = () => !team().some((m) => m.hash);
/* Tant qu'aucun gérant n'a de code, la personne connectée garde tous les droits :
   sans cela, plus personne ne pourrait ouvrir Réglages pour réparer la situation. */
const aucunGerant = () => !team().some((m) => m.role === 'gerant' && m.hash);
const isGerant = () => !!S.user && (S.user.role === 'gerant' || aucunGerant());
const src = (id) => S.purl[id] || (AS && AS.url(id)) || '';
/* « verrouillé » veut dire : la personne connectée n'est pas gérante. */
const locked = () => !isGerant();

const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
const canHash = () => !!(globalThis.crypto && crypto.subtle && crypto.subtle.deriveBits);
const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(12)));
async function hashCode(code, salt) {
  if (!canHash()) return 'clair:' + salt + ':' + code; // page ouverte sans https
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(code)), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 120000, hash: 'SHA-256' },
    k,
    256,
  );
  return hex(bits);
}
/* comparaison à durée constante : ne laisse pas deviner le code chiffre par chiffre */
function sameHash(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
/* après plusieurs codes faux, il faut attendre : essayer les 10 000 combinaisons
   devient impossible à la main */
const PENALITE = [0, 0, 0, 0, 20e3, 45e3, 90e3, 180e3, 600e3];
let attenteJusqua = 0;
const attente = () => Math.max(0, Math.ceil((attenteJusqua - Date.now()) / 1000));
function codeFaux() {
  const n = (parseInt(lsGet('rk-faux'), 10) || 0) + 1;
  lsSet('rk-faux', String(n));
  const p = PENALITE[Math.min(n, PENALITE.length - 1)];
  if (p) attenteJusqua = Date.now() + p;
}
function codeBon() {
  attenteJusqua = 0;
  lsSet('rk-faux', '0');
}

/* Le gérant ne reste pas connecté indéfiniment sur une tablette posée sur le comptoir. */
const GERANT_INACTIF = 10 * 60e3;
let dernierGeste = Date.now();
function veilleGerant() {
  if (isGerant() && Date.now() - dernierGeste > GERANT_INACTIF) {
    S.user = null;
    S.showMonth = false;
    S.modal = { k: 'login' };
    S.login = { sel: null, why: 'La session du gérant s’est fermée toute seule.' };
    render(true);
  }
}
setInterval(veilleGerant, 30e3);

/* ---------- calculs ---------- */
function calc(o) {
  const c = cfg();
  const sous = sum(o.lines || [], (l) => l.q * l.p);
  const exp = o.express ? Math.round((sous * (+c.pExp || 0)) / 100) : 0;
  const frais = (o.ram ? +c.fRam || 0 : 0) + (o.liv ? +c.fLiv || 0 : 0);
  const total = Math.round((sous + exp + frais) * (1 - (+o.remise || 0) / 100));
  return { sous, exp, frais, total, pieces: sum(o.lines || [], (l) => l.q) };
}
const paid = (t) => sum(t.pay || [], (p) => p.m);
const reste = (t) => (+t.total || 0) - paid(t);
const pieces = (t) => sum(t.lines || [], (l) => l.q);
const nph = (t) => sum(t.lines || [], (l) => (l.ph || []).length);
function flag(t) {
  const td = today(),
    c = cfg();
  if (t.statut === 'livre') return reste(t) > 0 ? ['impaye', 'Doit payer'] : ['ok', 'Terminé'];
  if (t.statut === 'pret') {
    if (diff(td, t.dPret || t.prevu) >= +c.jab) return ['nonret', 'Oublié'];
    return t.liv ? ['livrer', 'Prêt · à livrer'] : ['appeler', 'Prêt · appeler'];
  }
  if (t.prevu < td) return ['retard', 'En retard'];
  return t.express ? ['express', 'Express'] : ['encours', 'En cours'];
}
const nextNum = () => Math.max(+cfg().start || 1000, ...S.tickets.map((t) => +t.num || 0)) + 1;
const nextCode = () =>
  'CL' + String(Math.max(0, ...S.clients.map((k) => parseInt(digits(k.code)) || 0)) + 1).padStart(3, '0');
const waLink = (tel, msg) => {
  let d = digits(tel);
  if (d.length === 8) d = '228' + d;
  return 'https://wa.me/' + (d.length >= 11 ? d : '') + '?text=' + encodeURIComponent(msg);
};
function receipt(t) {
  const c = cfg();
  const L = [`*${c.nom}* — Bon de dépôt N° ${t.num}`, `Client : ${t.client.nom}`, `Déposé le ${frDate(t.date)}`, ''];
  t.lines.forEach((l) => L.push(`• ${l.q} × ${l.a}${l.c ? ' (' + l.c + ')' : ''} — ${fmt(l.q * l.p)}`));
  if (t.exp) L.push(`Supplément express — ${fmt(t.exp)}`);
  if (t.frais) L.push(`Ramassage / livraison — ${fmt(t.frais)}`);
  if (t.remise) L.push(`Remise ${t.remise} %`);
  L.push(
    '',
    `*Total : ${fmt(t.total)}*`,
    `Déjà payé : ${fmt(paid(t))}`,
    `Reste à payer : ${fmt(reste(t))}`,
    `Retrait prévu : ${frDate(t.prevu)}`,
    '',
  );
  [c.adresse, c.tel && 'Tél. ' + c.tel, c.slogan].filter(Boolean).forEach((x) => L.push(x));
  return L.join('\n');
}
function readyMsg(t) {
  const c = cfg(),
    r = reste(t),
    p = (t.client.nom || '').split(' ')[0];
  return `Bonjour ${p}, vos vêtements (ticket N° ${t.num}) sont prêts chez ${c.nom}. ${t.liv ? 'Nous vous appelons pour la livraison.' : 'Vous pouvez passer les récupérer.'}${r > 0 ? ' Reste à payer : ' + fmt(r) + '.' : ''} Merci de votre confiance !`;
}

/* ---------- données ---------- */
const COL = { tickets: 'tickets', clients: 'clients', depenses: 'deps' };
function upsert(col, o) {
  const a = S[COL[col]];
  const i = a.findIndex((x) => x.id === o.id);
  if (i >= 0) a[i] = o;
  else a.unshift(o);
}
async function put(col, o) {
  if (DB) await DB.collection(col).doc(o.id).set(o);
  upsert(col, o);
}
async function del(col, id) {
  if (DB) await DB.collection(col).doc(id).delete();
  S[COL[col]] = S[COL[col]].filter((x) => x.id !== id);
}
const isQuota = (e) => !!e && (e.name === 'QuotaExceededError' || e.code === 'quota_exceeded' || e.code === 22);
const errMsg = (e) =>
  isQuota(e)
    ? 'Espace de stockage plein : exportez puis supprimez d’anciens tickets.'
    : 'Enregistrement impossible. Réessayez.';
let tt = null;
function toast(m, bad) {
  const el = $('#toast');
  el.setAttribute('aria-live', bad ? 'assertive' : 'polite');
  el.innerHTML = `<div class="toast${bad ? ' err' : ''}">${esc(m)}</div>`;
  clearTimeout(tt);
  tt = setTimeout(() => (el.innerHTML = ''), 4500);
}

/* ---------- photos ---------- */
async function shrink(file) {
  const u = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = u;
    });
    const r = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)),
      c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * r);
    c.height = Math.round(img.naturalHeight * r);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('blob'))), 'image/jpeg', 0.8));
  } finally {
    URL.revokeObjectURL(u);
  }
}
async function addPhotos(where, li, files) {
  if (!AS || !files.length) return;
  S.up++;
  render(true);
  const ids = [];
  for (const f of files) {
    try {
      const b = await shrink(f);
      const r = await AS.upload(b, { type: 'image/jpeg' });
      S.purl[r.id] = r.url;
      ids.push(r.id);
    } catch (e) {
      toast(
        isQuota(e) ? 'Plus de place pour les photos : faites une sauvegarde puis supprimez d’anciens tickets.' : 'Photo non enregistrée. Réessayez.',
        true,
      );
    }
  }
  S.up--;
  if (where === 'd') {
    const l = S.draft && S.draft.lines[li];
    if (l) l.ph = [...(l.ph || []), ...ids];
    else dropAssets(ids);
    render(true);
  } else {
    const t = tk(where);
    if (t && t.lines[li]) {
      const c = clone(t);
      c.lines[li].ph = [...(c.lines[li].ph || []), ...ids];
      await saveT(c);
    } else {
      dropAssets(ids);
      render(true);
    }
  }
}
function dropAssets(ids) {
  if (AS) ids.forEach((id) => AS.delete(id).catch(() => {}));
}
/* Le bouton Photo ouvre directement l'appareil photo, caméra arrière, au lieu
   de proposer d'abord « galerie ou appareil ? ». Au comptoir, le vêtement est
   là, devant l'employé : c'est toujours une photo à prendre, jamais une photo
   à retrouver.
   « capture » rend l'attribut « multiple » sans effet — on prend une photo à
   la fois, ce qui est de toute façon le geste réel. Sur un ordinateur sans
   caméra, le navigateur ignore « capture » et ouvre le sélecteur de fichiers,
   donc rien n'est perdu pour les tests. */
const phBtn = (where, li) =>
  AS
    ? `<label class="phbtn ${S.up ? 'busy' : ''}" title="Prendre une photo du vêtement">${CAM}${S.up ? 'Envoi…' : 'Photo'}<input type="file" accept="image/*" capture="environment" hidden data-ph="${where}:${li}"></label>`
    : '';
const thumbs = (where, li, ph) =>
  (ph || [])
    .map(
      (id, k) =>
        `<button class="th" data-a="view" data-v="${where}:${li}:${k}" aria-label="Voir la photo"><img src="${esc(src(id))}" alt="" loading="lazy"></button>`,
    )
    .join('');
const tk = (id) => S.tickets.find((x) => x.id === id);
function phList(where, li) {
  if (where === 'd') return (S.draft && S.draft.lines[li] && S.draft.lines[li].ph) || [];
  const t = tk(where);
  return (t && t.lines[li] && t.lines[li].ph) || [];
}

/* ---------- liste déroulante et calendrier, dessinés par l'application ----------
   Les contrôles du navigateur ouvraient des panneaux qui ne ressemblaient à rien
   du reste. Ceux-ci sont de vrais boutons : on garde donc le clavier (flèches,
   Entrée, Échap) et les rôles ARIA que le système fournissait. */
function dropdown(id, opts, cur, action, prefix = '') {
  const open = S.menu === id;
  const lab = (opts.find((o) => o[0] === cur) || opts[0] || ['', ''])[1];
  return `<div class="sel${open ? ' open' : ''}" data-sel="${esc(id)}">
    <button type="button" class="f selbtn" data-a="sel" data-v="${esc(id)}" aria-haspopup="listbox" aria-expanded="${open}"><span>${esc(lab)}</span><i class="chev"></i></button>
    ${
      open
        ? `<div class="selmenu" role="listbox">${opts
            .map(
              ([v, l]) =>
                `<button type="button" role="option" aria-selected="${v === cur}" class="${v === cur ? 'on' : ''}" data-a="${action}" data-v="${esc(prefix + v)}">${esc(l)}</button>`,
            )
            .join('')}</div>`
        : ''
    }
  </div>`;
}

const JOURS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
function calPanel() {
  const td = today(),
    ym = S.cal,
    [y, m] = ym.split('-').map(Number);
  const nb = new Date(y, m, 0).getDate();
  const decal = (new Date(y, m - 1, 1).getDay() + 6) % 7; // la semaine commence le lundi
  const nom = new Date(y, m - 1, 15).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const cases = [];
  for (let i = 0; i < decal; i++) cases.push('<span></span>');
  for (let d = 1; d <= nb; d++) {
    const j = ym + '-' + String(d).padStart(2, '0');
    cases.push(
      `<button type="button" class="${j === S.day ? 'on' : ''}${j === td ? ' td' : ''}" data-a="cal-pick" data-v="${j}" ${j > td ? 'disabled' : ''} ${j === S.day ? 'aria-current="date"' : ''} aria-label="${dLong(j)}">${d}</button>`,
    );
  }
  return `<div class="calmenu" role="dialog" aria-label="Choisir une date">
    <div class="calhead"><button type="button" data-a="cal-m" data-v="-1" aria-label="Mois précédent">‹</button><b>${esc(nom)}</b><button type="button" data-a="cal-m" data-v="1" aria-label="Mois suivant" ${ym >= td.slice(0, 7) ? 'disabled' : ''}>›</button></div>
    <div class="calgrid">${JOURS.map((j) => `<span>${j}</span>`).join('')}${cases.join('')}</div>
    <div class="calfoot"><button type="button" class="link" data-a="cal-today">Aujourd’hui</button></div>
  </div>`;
}

/* ---------- rendu ---------- */
function typing() {
  const a = document.activeElement;
  return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'file';
}
function render(force) {
  if (!force && typing()) {
    S.pending = true;
    return;
  }
  S.pending = false;
  const c = cfg();
  $('#nav').innerHTML = NAV.map(
    ([k, l, p]) =>
      `<button data-a="go" data-v="${k}" class="${S.view === k ? 'on' : ''}" ${S.view === k ? 'aria-current="page"' : ''}>${ico(k === 'reglages' && locked() ? LOCK : p)}<span>${l}</span></button>`,
  ).join('');
  $('#hdr').innerHTML =
    (isGerant() && !aucunGerant()
      ? `<button class="whob lk" data-a="logout" aria-label="Fermer la session du gérant">${ico(LOCK)}<span>Fermer</span></button>`
      : '') +
    `<button class="whob" data-a="switch">${ico(USER)}<span>${esc(who() || 'Connexion')}</span></button>`;
  const V = {
    accueil: vAccueil,
    depot: vDepot,
    retrait: vRetrait,
    tickets: vTickets,
    clients: vClients,
    caisse: vCaisse,
    reglages: vReglages,
  }[S.view];
  const m = $('#main');
  m.className = 'gut' + (S.view === 'depot' ? ' wz' : '') + (m.classList.contains('enter') && S.view === lastView ? ' enter' : '');
  m.innerHTML = banner() + (S.loaded ? V() : `<p class="mute">Chargement…</p>`);
  $('#wbar').innerHTML = S.view === 'depot' && S.loaded ? wbarHtml() : '';
  /* Le pied de page ne sert plus à afficher le téléphone du pressing : l'équipe
     le connaît. Il ne reste que l'adresse, le slogan, et la vague en bas d'écran. */
  $('#foot').innerHTML =
    c.adresse || c.slogan
      ? `<p class="adr">${esc(c.adresse)}${c.slogan ? `<br><em>${esc(c.slogan)}</em>` : ''}</p>`
      : '';
  const ov = $('#ov');
  const was = !ov.hidden;
  const key = S.modal ? S.modal.k + (S.modal.id || '') : '';
  ov.innerHTML = S.modal ? modal() : '';
  ov.hidden = !S.modal;
  ov.classList.toggle('opening', !!S.modal && (!was || key !== lastModal));
  $('#main').inert = !!S.modal;
  if (S.modal && (!was || key !== lastModal)) {
    if (!was) lastFocus = document.activeElement;
    const f = ov.querySelector('[role=dialog],[role=alertdialog]');
    const t = f && f.querySelector('h2');
    if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); }
  } else if (!S.modal && was && lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  else if (!S.modal && was) $('#main').focus({ preventScroll: true });
  if (S.view !== lastView) {
    m.classList.remove('enter');
    void m.offsetWidth;
    m.classList.add('enter');
    clearTimeout(enterT);
    enterT = setTimeout(() => m.classList.remove('enter'), 900); if (lastView && !S.modal) $('#main').focus({ preventScroll: true }); document.title = (NAV.find((n) => n[0] === S.view) || [, ''])[1] + ' · RK GROUP Pressing'; lastView = S.view; }
  lastModal = key;

  /* À l'ouverture d'un panneau, on place le focus sur le choix courant, comme le
     faisaient les contrôles du navigateur. Changer de mois ne le redéplace pas. */
  const ouvert = S.menu || (S.cal ? 'cal' : '');
  if (ouvert && ouvert !== lastOpen) {
    const el = $('.sel.open .selmenu .on') || $('.sel.open .calgrid .on') || $('.sel.open .selmenu button') || $('.sel.open .calgrid button:not(:disabled)');
    if (el) el.focus({ preventScroll: true });
  }
  lastOpen = ouvert;
}
let enterT = 0;
let lastFocus = null, lastModal = '', lastView = '', lastOpen = '';
function banner() {
  const b = [];
  if (S.dberr) b.push('Les données de cette tablette sont inaccessibles. Rechargez la page.');
  if (S.loaded && !S.offline && !cfg().tarifs.length && S.view !== 'reglages')
    b.push('Grille tarifaire vide : ajoutez vos articles dans Réglages.');
  return b.map((x) => `<div class="banner">${esc(x)}</div>`).join('');
}
function tag(t, a = 'open') {
  const [k, l] = flag(t),
    r = reste(t);
  return `<button class="tag f-${k}" data-a="${a}" data-v="${esc(t.id)}" aria-label="Ticket ${esc(t.num)}, ${l}, ${esc(t.client?.nom || '')}, ${r > 0 ? 'reste ' + fmt(r) : 'payé'}"><span class="n">N° ${esc(t.num)}</span><span class="fl">${l}</span><span class="nm">${esc(t.client?.nom || '—')}</span><span class="mt">${t.statut === 'livre' ? 'Remis le ' + frDate(t.dLivre) : 'Pour le ' + frDate(t.prevu)}${t.liv && t.statut !== 'livre' ? ' · livraison' : ''}</span><span class="am">${r > 0 ? 'Reste ' + fmt(r) : 'Payé'}</span></button>`;
}
function match(t, q) {
  const n = norm(q),
    d = digits(q);
  return (
    String(t.num) === q.trim() ||
    norm(t.client?.nom).includes(n) ||
    (d.length >= 3 && digits(t.client?.tel).includes(d))
  );
}
const ILL_DONE = `<svg class="ill" viewBox="0 0 160 120" aria-hidden="true"><path class="dr" pathLength="1" d="M48 34l18-12h28l18 12 14 22-16 8-6-10v44H56V54l-6 10-16-8z" fill="var(--tint)" stroke="var(--ink)" stroke-width="4" stroke-linejoin="round"/><path class="dr" pathLength="1" d="M66 22c4 8 24 8 28 0" fill="none" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/><circle cx="118" cy="86" r="22" fill="var(--ok)"/><path class="ck" d="M107 86l8 8 15-16" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path class="sp" d="M30 30l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM134 20l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill="var(--cyan)"/></svg>`;
const ILL_SEARCH = `<svg class="ill sm" viewBox="0 0 160 110" aria-hidden="true"><rect x="22" y="26" width="70" height="54" rx="4" fill="var(--tint)" stroke="var(--ink)" stroke-width="4"/><path d="M22 40h70M34 54h30M34 66h20" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/><circle cx="34" cy="33" r="3" fill="var(--ink)"/><g class="lens"><circle cx="110" cy="58" r="20" fill="var(--paper)" stroke="var(--cyan)" stroke-width="6"/><path d="M124 72l16 16" stroke="var(--cyan)" stroke-width="8" stroke-linecap="round"/></g></svg>`;
const ILL_PEOPLE = `<svg class="ill sm" viewBox="0 0 160 110" aria-hidden="true"><circle cx="62" cy="38" r="16" fill="var(--tint)" stroke="var(--ink)" stroke-width="4"/><path d="M32 96c4-20 16-30 30-30s26 10 30 30" fill="var(--tint)" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/><circle cx="110" cy="44" r="12" fill="none" stroke="var(--cyan)" stroke-width="4"/><path d="M90 96c3-15 10-22 20-22s17 7 20 22" fill="none" stroke="var(--cyan)" stroke-width="4" stroke-linecap="round"/></svg>`;
const EMPTY = `<svg viewBox="0 0 200 170" aria-hidden="true"><path d="M100 30a12 12 0 1 1 12 12c-6 0-12 3.5-12 9.5V55L22 104c-6 4-3 10 4 10h148c7 0 10-6 4-10L100 55" fill="none" stroke="var(--ink)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="164" cy="40" r="9" fill="none" stroke="var(--cyan)" stroke-width="5"/><circle cx="182" cy="62" r="5" fill="none" stroke="var(--cyan)" stroke-width="4"/><path d="M150 72l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="var(--cyan)"/></svg>`;

/* Le tableau de tickets, partagé par l'accueil, l'écran Tickets et le retrait.
   Une seule façon de lire un ticket dans toute l'application : mêmes colonnes,
   même ordre, même façon d'écrire l'état. */
function tableauTickets(liste, action = 'open', max = 200) {
  const lignes = liste
    .slice(0, max)
    .map((t) => {
      const [k, l] = flag(t),
        r = reste(t);
      return `<tr class="f-${k}" data-a="${action}" data-v="${esc(t.id)}" tabindex="0" role="button" aria-label="Ticket ${esc(
        t.num,
      )}, ${esc(t.client?.nom || '')}, ${l}, ${r > 0 ? 'reste ' + fmt(r) : 'payé'}">
      <td class="num">N° ${esc(t.num)}</td>
      <td class="nom">${esc(t.client?.nom || '—')}</td>
      <td><span class="fl">${l}</span></td>
      <td class="qd">${t.statut === 'livre' ? 'Remis le ' + frDate(t.dLivre) : frDate(t.prevu)}${
        t.liv && t.statut !== 'livre' ? ' <span class="mute">· livraison</span>' : ''
      }</td>
      <td class="r ${r > 0 ? 'du' : ''}">${r > 0 ? fmt(r) : 'Payé'}</td></tr>`;
    })
    .join('');
  return `<div class="scroll"><table class="tbl tickets"><thead><tr><th>N°</th><th>Client</th><th>État</th><th>Pour le</th><th class="r">Reste</th></tr></thead><tbody>${lignes}</tbody></table></div>`;
}

/* L'ordre d'urgence du comptoir : ce qui fâche un client d'abord. */
const URGENCE = { retard: 0, nonret: 1, livrer: 2, appeler: 3, express: 4, encours: 5, impaye: 6, ok: 7 };

function vAccueil() {
  const td = today(),
    T = S.tickets;
  const enc = sum(T, (t) =>
    sum(
      (t.pay || []).filter((p) => p.d === td),
      (p) => p.m,
    ),
  );
  /* tout ce qui n'est pas terminé, du plus urgent au moins pressé */
  const actifs = T.filter((t) => t.statut !== 'livre' || reste(t) > 0).sort((a, b) => {
    const ua = URGENCE[flag(a)[0]] ?? 9,
      ub = URGENCE[flag(b)[0]] ?? 9;
    if (ua !== ub) return ua - ub;
    return (a.prevu || '') < (b.prevu || '') ? -1 : 1;
  });
  const combien = (k) => actifs.filter((t) => flag(t)[0] === k).length;
  const compteur = (ks, l) => {
    const n = ks.reduce((s2, k) => s2 + combien(k), 0);
    return n ? `<span class="cnt f-${ks[0]}">${l} <b>${n}</b></span>` : '';
  };

  return `<div class="head"><div>${ttl('Bonjour', esc(who()))}<p class="cap">${dLong(td)}</p></div></div>
  <div class="acts"><button class="act" data-a="go" data-v="depot">${ico(HANGER, 1.6)}<div><b>Le client dépose</b><span>Enregistrer des vêtements</span></div></button><button class="act r" data-a="go-ret">${ico(BAG, 1.6)}<div><b>Le client récupère</b><span>Rendre les vêtements et encaisser</span></div></button></div>
  <div class="band"><div><span>Encaissé aujourd’hui</span><b>${fmt(enc)}</b></div><div><span>Dépôts aujourd’hui</span><b>${T.filter((t) => t.date === td).length}</b></div></div>
  ${
    actifs.length
      ? `<section class="carte large tableau"><h2 class="sh">À suivre<small>${plur(actifs.length, 'ticket')} pas terminé${actifs.length > 1 ? 's' : ''}</small></h2>
    <div class="cnts">${compteur(['retard'], 'En retard')}${compteur(['nonret'], 'Oubliés')}${compteur(['appeler', 'livrer'], 'Prêts')}${compteur(['encours', 'express'], 'En cours')}${compteur(['impaye'], 'Doivent payer')}</div>
    ${tableauTickets(actifs, 'open', 60)}
    ${actifs.length > 60 ? `<button class="link mt-s" data-a="go" data-v="tickets">Voir les ${actifs.length} tickets</button>` : ''}</section>`
      : `<div class="empty">${EMPTY}<div><h2 style="font-weight:700;font-size:20px;margin-bottom:6px">Aucun dépôt pour l’instant</h2><p class="mute">Touchez « Le client dépose » quand un client arrive avec ses vêtements.</p></div></div>`
  }`;
}

function listHtml() {
  const q = S.q.trim();
  const F = {
    actifs: (t) => t.statut !== 'livre' || reste(t) > 0,
    encours: (t) => t.statut === 'encours',
    pret: (t) => t.statut === 'pret',
    retard: (t) => flag(t)[0] === 'retard',
    nonret: (t) => flag(t)[0] === 'nonret',
    impaye: (t) => reste(t) > 0,
    livre: (t) => t.statut === 'livre',
    tous: () => true,
  }[S.filter];
  const m = S.tickets.filter((t) => F(t) && (!q || match(t, q))).sort((a, b) => b.num - a.num);
  return m.length
    ? tableauTickets(m)
    : `<div class="nores">${ILL_SEARCH}<p class="mute">Aucun ticket dans cette liste.</p></div>`;
}
function vTickets() {
  const fs = [
    ['actifs', 'Pas terminés'],
    ['encours', 'En cours'],
    ['pret', 'Prêts'],
    ['retard', 'En retard'],
    ['nonret', 'Oubliés'],
    ['impaye', 'Doivent payer'],
    ['livre', 'Remis'],
    ['tous', 'Tous'],
  ];
  return `<div class="head">${ttl('Les', 'tickets')}</div>
  <div class="chips" style="margin-bottom:14px">${fs.map(([k, l]) => `<button class="chip ${S.filter === k ? 'on' : ''}" aria-pressed="${S.filter === k ? 'true' : 'false'}" data-a="filter" data-v="${k}">${l}</button>`).join('')}</div>
  <input class="f" data-x="q" type="search" aria-label="Chercher un ticket" placeholder="Tapez le numéro du ticket, le nom ou le téléphone du client" value="${esc(S.q)}" autocomplete="off">
  <section class="carte large tableau mt"><div id="list">${listHtml()}</div></section>`;
}

/* ---------- dépôt en étapes ---------- */
const newDraft = () => ({
  step: 0,
  client: null,
  newc: null,
  cq: '',
  lines: [],
  express: false,
  ram: false,
  liv: false,
  remise: 0,
  avance: 0,
  mode: cfg().modes[0] || 'Espèces',
  obs: '',
  payk: '',
});
function stepWhy(i) {
  const D = S.draft,
    k = calc(D);
  if (i === 0 && !D.client && !(D.newc && D.newc.nom.trim())) return 'Choisissez le client ou écrivez son nom';
  if (i === 1 && !D.lines.length) return 'Touchez au moins un vêtement';
  if (i === 1 && S.up) return 'Envoi des photos…';
  if (i === 3 && !D.payk) return 'Choisissez combien le client paie';
  if (i === 3 && +D.avance > k.total) return 'Le montant dépasse le total';
  return '';
}
const stepOk = (i) => !stepWhy(i);
const reach = (i) => {
  for (let j = 0; j < i; j++) if (!stepOk(j)) return false;
  return true;
};
function cresHtml() {
  const D = S.draft,
    q = D.cq.trim(),
    n = norm(q),
    d = digits(q);
  const m = q
    ? S.clients.filter((k) => norm(k.nom).includes(n) || (d.length >= 2 && digits(k.tel).includes(d))).slice(0, 9)
    : S.clients
        .slice()
        .sort((a, b) => (b.ts || 0) - (a.ts || 0))
        .slice(0, 6);
  const pk = m
    .map(
      (k) =>
        `<button class="pick" data-a="cl-pick" data-v="${esc(k.id)}"><b>${esc(k.nom)}</b><span>${esc([k.tel, k.quartier].filter(Boolean).join(' · ') || '—')}</span></button>`,
    )
    .join('');
  if (m.length) return `${q ? '' : '<p class="l">Clients récents</p>'}<div class="picks">${pk}</div>`;
  return q
    ? `<p style="margin-top:14px">Personne ne s’appelle comme ça. <button class="link" data-a="cl-new">Créer le client « ${esc(q)} »</button></p>`
    : '';
}
function sClient() {
  const D = S.draft;
  if (D.client) {
    const k = D.client;
    return `<p class="q">Le client</p><div class="selc"><div><b>${esc(k.nom)}</b><span class="mute">${esc([k.tel, k.quartier].filter(Boolean).join(' · '))}</span></div><button class="chip" data-a="cl-clear">Changer</button></div>`;
  }
  if (D.newc) {
    const f = (k, l, a = '') =>
      `<div><label class="l" for="nc-${k}">${l}</label><input class="f" id="nc-${k}" data-d="newc.${k}" value="${esc(D.newc[k])}" autocomplete="off" ${a}></div>`;
    return `<p class="q">Nouveau client</p><p class="qs">Seul le nom est obligatoire. Le numéro sert pour WhatsApp.</p><div class="grid">${f('nom', 'Nom et prénom *')}${f('tel', 'Téléphone', 'inputmode="tel"')}${f('quartier', 'Quartier')}${f('repere', 'Repère (pour la livraison)')}</div><button class="link" style="margin-top:16px" data-a="cl-cancel">← Chercher plutôt un client déjà enregistré</button>`;
  }
  return `<p class="q">Qui est le client ?</p><p class="qs">Tapez son nom ou son numéro. S’il vient pour la première fois, touchez « Nouveau client ».</p><div class="csearch"><input class="f" data-x="cq" type="search" aria-label="Chercher un client" placeholder="Tapez le nom ou le numéro du client" value="${esc(D.cq)}" autocomplete="off"><button class="btn alt" data-a="cl-new">+ Nouveau client</button></div><div id="cres">${cresHtml()}</div>`;
}
function sVet() {
  const D = S.draft,
    c = cfg();
  const arts = c.tarifs
    .map((t, i) => {
      const n = sum(
        D.lines.filter((l) => l.a === t.a),
        (l) => l.q,
      );
      return `<button class="art ${n ? 'on' : ''}" aria-pressed="${n ? 'true' : 'false'}" data-a="add" data-v="${i}" aria-label="Ajouter : ${esc(t.a)}"><i>${n || '+'}</i><b>${esc(t.a)}</b><s></s><span>${fmt(t.p)}</span></button>`;
    })
    .join('');
  const lines = D.lines
    .map(
      (
        l,
        i,
      ) => `<div class="pc"><div class="pc-h"><div><b>${esc(l.a)}</b></div><div class="step"><button data-a="q-" data-v="${i}" aria-label="Une pièce de moins">−</button><b aria-live="polite">${l.q}</b><button data-a="q+" data-v="${i}" aria-label="Une pièce de plus">+</button></div><b class="nowrap lt">${fmt(l.q * l.p)}</b><button class="xbtn" data-a="rm" data-v="${i}" aria-label="Enlever ${esc(l.a)}">×</button></div>
    <div class="pc-d"><input class="f sm" data-li="${i}" data-lk="c" placeholder="Décrivez la couleur ou la marque, si c’est utile" aria-label="Couleur ou marque : ${esc(l.a)}" value="${esc(l.c)}" autocomplete="off"><div class="chips">${ETATS.map((e) => `<button class="chip mini ${l.e === e ? 'on' : ''}" aria-pressed="${l.e === e ? 'true' : 'false'}" data-a="etat" data-v="${i}|${esc(e)}">${e === 'RAS' ? 'Rien à signaler' : e}</button>`).join('')}</div>${AS || (l.ph || []).length ? `<div class="phs">${thumbs('d', i, l.ph)}${phBtn('d', i)}</div>` : ''}</div></div>`,
    )
    .join('');
  return `<p class="q">Quels vêtements ?</p><p class="qs">Touchez un vêtement une fois par pièce. 3 chemises = touchez 3 fois « Chemise ».</p><div class="tarif blk">${arts || '<p class="mute">Aucun article : ajoutez votre grille dans Réglages.</p>'}</div>
  ${lines ? `<h2 class="sh">Vérifiez chaque vêtement <small>état et photo${AS ? ' : prenez une photo s’il y a une tache' : ''}</small></h2>${lines}` : ''}`;
}
function sOpt() {
  const D = S.draft,
    c = cfg();
  const o = (f, b, s) =>
    `<button class="opt ${D[f] ? 'on' : ''}" aria-pressed="${D[f] ? 'true' : 'false'}" data-a="tog" data-v="${f}"><i>${D[f] ? '✓' : ''}</i><div><b>${b}</b><span>${s}</span></div></button>`;
  return `<p class="q">Le client a-t-il besoin d’autre chose ?</p><p class="qs">Si non, touchez simplement « Suivant ».</p>
  ${o('express', 'Express', `Prêt en ${plur(+c.dExp, 'jour')} au lieu de ${+c.dNorm} · +${c.pExp} % sur le prix`)}${o('ram', 'Ramassage à domicile', +c.fRam ? `+${fmt(c.fRam)}` : 'On va chercher les vêtements chez le client')}${o('liv', 'Livraison à domicile', +c.fLiv ? `+${fmt(c.fLiv)}` : 'On rapporte les vêtements chez le client')}
  <label class="l">Remise ${locked() ? '(code gérant)' : ''}</label><div class="chips">${[0, 5, 10, 15, 20].map((r) => `<button class="chip ${+D.remise === r ? 'on' : ''}" aria-pressed="${+D.remise === r ? 'true' : 'false'}" data-a="remise" data-v="${r}">${r ? r + ' %' : 'Aucune'}</button>`).join('')}</div>
  <label class="l" for="obs">Note pour l’atelier (facultatif)</label><textarea class="f" id="obs" data-d="obs" rows="2" placeholder="Écrivez ici ce que l’atelier doit savoir sur ces vêtements">${esc(D.obs)}</textarea>`;
}
function sPay() {
  const D = S.draft,
    c = cfg(),
    t = calc(D).total,
    h = Math.ceil(t / 2 / 50) * 50;
  const o = (k, b, s) =>
    `<button class="opt ${D.payk === k ? 'on' : ''}" aria-pressed="${D.payk === k ? 'true' : 'false'}" data-a="payk" data-v="${k}"><i>${D.payk === k ? '✓' : ''}</i><div><b>${b}</b><span>${s}</span></div></button>`;
  return `<p class="q">Combien le client paie maintenant ?</p><p class="qs">Total à payer : <b>${fmt(t)}</b>. Le reste se paiera au retrait.</p>
  <div class="paybig">${o('all', 'Tout', fmt(t))}${o('half', 'La moitié', fmt(h))}${o('none', 'Rien', 'Il paiera au retrait')}</div>
  <button class="link" style="margin-top:14px" data-a="payk" data-v="other">Un autre montant</button>
  ${D.payk === 'other' ? `<div style="max-width:320px"><label class="l" for="av">Montant payé maintenant</label><input class="f" id="av" type="number" inputmode="numeric" min="0" step="50" data-d="avance" value="${D.avance || ''}" placeholder="Montant payé, en F CFA"></div>` : ''}
  ${D.payk && D.payk !== 'none' ? `<label class="l">Comment il paie ?</label><div class="chips">${c.modes.map((m) => `<button class="chip ${D.mode === m ? 'on' : ''}" aria-pressed="${D.mode === m ? 'true' : 'false'}" data-a="mode" data-v="${esc(m)}">${esc(m)}</button>`).join('')}</div>` : ''}`;
}
function sSum() {
  const D = S.draft,
    c = cfg(),
    k = calc(D),
    av = Math.min(+D.avance || 0, k.total),
    pv = addDays(today(), D.express ? +c.dExp : +c.dNorm),
    cl = D.client || D.newc;
  return `<p class="q">Vérifiez avec le client</p><p class="qs">Si tout est juste, touchez « Enregistrer ».</p>
  <div class="rcpt"><p style="font-weight:900;font-size:22px">${esc(cl.nom)}</p><p class="mute" style="margin-bottom:14px">${esc([cl.tel, cl.quartier].filter(Boolean).join(' · '))}</p>
  <div class="tot">${D.lines.map((l) => `<span>${l.q} × ${esc(l.a)}${l.e && l.e !== 'RAS' ? ` <span class="mute">(${esc(l.e)})</span>` : ''}${(l.ph || []).length ? ` <span class="mute">· ${plur(l.ph.length, 'photo')}</span>` : ''}</span><b>${fmt(l.q * l.p)}</b>`).join('')}
  ${k.exp ? `<span>Express</span><b>${fmt(k.exp)}</b>` : ''}${k.frais ? `<span>Ramassage / livraison</span><b>${fmt(k.frais)}</b>` : ''}${D.remise ? `<span>Remise ${D.remise} %</span><b>− ${fmt(k.sous + k.exp + k.frais - k.total)}</b>` : ''}
  <span class="gt">TOTAL</span><b class="gt">${fmt(k.total)}</b><span>Payé maintenant${av ? ' (' + esc(D.mode) + ')' : ''}</span><b>${fmt(av)}</b><span style="font-weight:800">Reste à payer au retrait</span><b style="color:${k.total - av > 0 ? 'var(--bad)' : 'var(--ok)'}">${fmt(k.total - av)}</b></div>
  <p style="margin-top:16px;font-weight:700">Vêtements prêts le <span style="color:var(--cyandk)">${dShort(pv)}</span>${D.ram ? ' · ramassage' : ''}${D.liv ? ' · livraison' : ''}</p>${D.obs ? `<p class="mute" style="margin-top:6px">Note : ${esc(D.obs)}</p>` : ''}</div>`;
}
function vDepot() {
  const D = S.draft || (S.draft = newDraft());
  const st = D.step;
  const wiz = STEPS.map(
    (s, i) =>
      `<button class="${i < st ? 'done' : i === st ? 'cur' : ''}" ${i === st ? 'aria-current="step"' : ''} data-a="step" data-v="${i}" ${i !== st && reach(i) ? '' : 'disabled'}><i></i><span>${i + 1}. ${s}</span></button>`,
  ).join('');
  return `<div class="head">${ttl('Nouveau', 'dépôt')}${D.lines.length || D.client || D.newc ? `<button class="btn ghost" data-a="ask-reset">Annuler ce dépôt</button>` : ''}</div>
  <nav class="wiz" aria-label="Étapes du dépôt">${wiz}</nav>${[sClient, sVet, sOpt, sPay, sSum][st]()}`;
}
function wbarHtml() {
  const D = S.draft;
  if (!D) return '';
  const st = D.step,
    why = stepWhy(st),
    last = st === 4;
  return `<div class="wbar gut"><div class="in"><div>${st > 0 ? `<button class="btn ghost" data-a="step" data-v="${st - 1}">← Retour</button>` : ''}</div><div class="tt"><span>${st === 0 ? 'Étape 1 sur 5' : 'Total · ' + plur(calc(D).pieces, 'pièce')}</span><b>${st === 0 ? 'Le client' : fmt(calc(D).total)}</b>${why ? `<span class="why" role="status">${why}</span>` : ''}</div>
  <div>${last ? `<button class="btn big save" data-a="save-dep" ${S.saving ? 'disabled' : ''}>Enregistrer</button>` : `<button class="btn big" data-a="step" data-v="${st + 1}" ${why ? 'disabled' : ''}>Suivant →</button>`}</div></div></div>`;
}
function updDraftUi() {
  const w = $('#wbar');
  if (w && S.view === 'depot') w.innerHTML = wbarHtml();
}
async function saveDep() {
  const D = S.draft,
    c = cfg();
  if (!reach(4) || S.saving) return;
  S.saving = true;
  updDraftUi();
  try {
    let k = D.client;
    if (!k) {
      k = {
        id: uid(),
        code: nextCode(),
        nom: D.newc.nom.trim(),
        tel: (D.newc.tel || '').trim(),
        quartier: (D.newc.quartier || '').trim(),
        repere: (D.newc.repere || '').trim(),
        type: 'Particulier',
        ts: Date.now(),
      };
      await put('clients', k);
    }
    const x = calc(D),
      td = today(),
      av = Math.min(+D.avance || 0, x.total);
    const t = {
      id: uid(),
      num: nextNum(),
      date: td,
      prevu: addDays(td, D.express ? +c.dExp : +c.dNorm),
      client: {
        id: k.id,
        code: k.code || '',
        nom: k.nom,
        tel: k.tel || '',
        quartier: k.quartier || '',
        repere: k.repere || '',
      },
      lines: D.lines.map((l) => ({ a: l.a, p: +l.p, q: +l.q, c: l.c || '', e: l.e || '', ph: l.ph || [] })),
      express: !!D.express,
      ram: !!D.ram,
      liv: !!D.liv,
      remise: +D.remise || 0,
      sous: x.sous,
      exp: x.exp,
      frais: x.frais,
      total: x.total,
      pay: av > 0 ? [{ d: td, m: av, mode: D.mode, k: 'avance' }] : [],
      statut: 'encours',
      dPret: '',
      dLivre: '',
      par: who(),
      obs: D.obs || '',
      ts: Date.now(),
    };
    await put('tickets', t);
    S.draft = null;
    S.view = 'accueil';
    S.modal = { k: 'done', kind: 'depot', id: t.id };
  } catch (e) {
    toast(errMsg(e), true);
  }
  S.saving = false;
  render(true);
}

/* ---------- retrait guidé ---------- */
const retCands = () => S.tickets.filter((t) => t.statut !== 'livre' || reste(t) > 0);
function rlist() {
  const q = S.ret.q.trim();
  if (q) {
    const m = retCands()
      .filter((t) => match(t, q))
      .sort((a, b) => b.num - a.num)
      .slice(0, 20);
    return m.length
      ? tableauTickets(m, 'ret-pick', 20)
      : `<div class="nores">${ILL_SEARCH}<p>Aucun ticket trouvé. Vérifiez le numéro, ou cherchez avec le nom du client.</p></div>`;
  }
  const pr = S.tickets.filter((t) => t.statut === 'pret').sort((a, b) => b.num - a.num);
  return `<section class="carte large tableau"><h2 class="sh">Prêts à retirer <small>${plur(pr.length, 'ticket')}</small></h2>${
    pr.length
      ? tableauTickets(pr, 'ret-pick', 40)
      : '<p class="mute">Aucun ticket prêt. Cherchez quand même avec le numéro ou le nom.</p>'
  }</section>`;
}
function retBtn(t) {
  const r = reste(t),
    a = Math.min(num(S.ret.amt), r),
    gone = t.statut === 'livre';
  if (gone)
    return `<button class="btn big alt full" data-a="ret-ok" ${a > 0 ? '' : 'disabled'}>Encaisser ${fmt(a)}</button>`;
  const lab =
    r <= 0
      ? 'Le client repart avec ses vêtements'
      : a >= r
        ? `Le client paie ${fmt(a)} et repart avec ses vêtements`
        : a > 0
          ? `Le client paie ${fmt(a)} et repart (il devra encore ${fmt(r - a)})`
          : `Le client repart sans payer (il devra ${fmt(r)})`;
  return `<button class="btn big alt full" data-a="ret-ok" style="min-height:76px;font-size:19px">${lab}</button>`;
}
function vRetrait() {
  const t = S.ret.id && tk(S.ret.id),
    c = cfg();
  if (!t)
    return `<div class="head">${ttl('Le client', 'récupère')}</div><p class="q">Quel est le numéro du ticket ?</p><p class="qs">Le numéro est sur le reçu WhatsApp du client. Vous pouvez aussi taper son nom ou son téléphone.</p>
    <input class="f" data-x="rq" type="search" aria-label="Numéro du ticket, nom ou téléphone" inputmode="search" placeholder="Tapez le numéro du ticket, le nom ou le téléphone du client" value="${esc(S.ret.q)}" autocomplete="off" style="font-size:22px;min-height:64px"><div id="rlist" style="margin-top:20px">${rlist()}</div>`;
  const r = reste(t),
    k = t.client || {};
  const rows = t.lines
    .map(
      (l, i) =>
        `<div class="pc"><div class="pc-h" style="grid-template-columns:minmax(0,1fr) auto"><div><b>${l.q} × ${esc(l.a)}</b>${l.c || (l.e && l.e !== 'RAS') ? `<br><span class="mute">${esc([l.c, l.e && l.e !== 'RAS' ? l.e : ''].filter(Boolean).join(' · '))}</span>` : ''}</div><b class="nowrap">${fmt(l.q * l.p)}</b></div>${(l.ph || []).length ? `<div class="phs" style="margin-top:10px">${thumbs(t.id, i, l.ph)}</div>` : ''}</div>`,
    )
    .join('');
  return `<div class="head"><div>${ttl('Ticket', 'N° ' + esc(t.num))}<p class="cap">${esc(k.nom)}${k.tel ? ' · ' + esc(k.tel) : ''}</p></div><button class="btn ghost" data-a="ret-back">← Autre ticket</button></div>
  ${t.statut === 'encours' ? `<div class="bigwarn">Attention : ce ticket n’est pas encore marqué « prêt ». Vérifiez que les vêtements sont vraiment terminés avant de les rendre.</div>` : ''}
  ${t.statut === 'livre' ? `<div class="bigwarn">Les vêtements ont déjà été rendus le ${frDate(t.dLivre)}. Le client vient payer ce qu’il doit.</div>` : ''}
  <div class="two"><section><h2 class="sh">1. Vérifiez les vêtements <small>${plur(pieces(t), 'pièce')}</small></h2>${rows}${t.obs ? `<p class="mute" style="margin-top:10px">Note : ${esc(t.obs)}</p>` : ''}</section>
  <section><h2 class="sh">2. Le paiement</h2><p class="mute" style="font-weight:700">Reste à payer</p><p class="reste" style="color:${r > 0 ? 'var(--bad)' : 'var(--ok)'}">${r > 0 ? fmt(r) : 'Déjà tout payé'}</p><p class="mute" style="margin:4px 0 6px">Total ${fmt(t.total)} · déjà payé ${fmt(paid(t))}</p>
   ${r > 0 ? `<label class="l" for="ramt">Montant reçu</label><input class="f" id="ramt" type="number" inputmode="numeric" min="0" step="50" data-x="ramt" value="${S.ret.amt || ''}" placeholder="Montant remis par le client, en F CFA" style="font-size:24px;min-height:64px"><label class="l">Comment il paie ?</label><div class="chips">${c.modes.map((m) => `<button class="chip ${S.ret.mode === m ? 'on' : ''}" aria-pressed="${S.ret.mode === m ? 'true' : 'false'}" data-a="ret-mode" data-v="${esc(m)}">${esc(m)}</button>`).join('')}</div>` : ''}
   <div id="retbtn" style="margin-top:22px">${retBtn(t)}</div></section></div>`;
}

/* ---------- fenêtres ---------- */
function openTicket(id) {
  S.modal = { k: 'ticket', id };
}
function modal() {
  const m = S.modal;
  if (m.k === 'ticket') return mTicket();
  if (m.k === 'client') return mClient();
  if (m.k === 'photo') return mPhoto();
  if (m.k === 'done') return mDone();
  if (m.k === 'login') return mLogin();
  if (m.k === 'confirm')
    return `<div class="sheet sm" role="alertdialog" aria-modal="true" aria-labelledby="mttl"><div class="mh"><h2 id="mttl">${esc(m.title)}</h2></div><div class="bd"><p>${esc(m.text)}</p><div class="macts"><button class="btn ghost" data-a="unconfirm">Non, annuler</button><button class="btn red commit" data-a="${m.ok}" data-v="${esc(m.v)}">${esc(m.okl)}</button></div></div></div>`;
  return '';
}
function mDone() {
  const m = S.modal,
    t = tk(m.id);
  if (!t)
    return `<div class="sheet sm"><div class="done">${CHECK}<h2>C’est fait</h2><div class="btns"><button class="btn big" data-a="done-ok">OK</button></div></div></div>`;
  if (m.kind === 'depot')
    return `<div class="sheet sm" role="dialog" aria-modal="true"><div class="done">${ILL_DONE}<h2>Dépôt enregistré</h2><p class="mute" style="margin-top:14px">Numéro du ticket</p><p class="num">${esc(t.num)}</p><p>Écrivez <b>${esc(t.num)}</b> sur l’étiquette de chaque vêtement.</p>
    <div class="btns"><a class="btn wa big" href="${esc(waLink(t.client.tel, receipt(t)))}" target="_blank" rel="noopener">Envoyer le reçu WhatsApp</a><button class="btn big" data-a="done-ok">OK, terminé</button></div></div></div>`;
  return `<div class="sheet sm" role="dialog" aria-modal="true"><div class="done">${ILL_DONE}<h2>${m.kind === 'paye' ? 'Paiement encaissé' : 'Vêtements rendus'}</h2><p class="num" style="font-size:40px">N° ${esc(t.num)}</p><p>${esc(t.client.nom)}${m.paid ? ` a payé <b>${fmt(m.paid)}</b>` : ''}.</p>${reste(t) > 0 ? `<p style="color:var(--bad);font-weight:800">Il doit encore ${fmt(reste(t))}.</p>` : '<p style="color:var(--ok);font-weight:800">Tout est payé.</p>'}<div class="btns"><button class="btn big" data-a="done-ok">OK, terminé</button></div></div></div>`;
}
function padHtml(retour) {
  const n = S.pin.length,
    w = attente();
  const t = (d) => `<button data-a="pin" data-v="${d}" ${w ? 'disabled' : ''}>${d}</button>`;
  return `<div class="dots" role="img" aria-label="${n} chiffre${n > 1 ? 's' : ''} sur 4">${[0, 1, 2, 3]
    .map((i) => `<i class="${i < n ? 'on' : ''}"></i>`)
    .join('')}</div>
  <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(t).join('')}<button class="s" data-a="pin" data-v="c" aria-label="Effacer">Effacer</button>${t(
    0,
  )}<button class="s" data-a="${retour}">Retour</button></div>`;
}

function msgLogin(L) {
  const w = attente();
  if (w) return `<p role="alert" class="lmsg bad">Trop de codes faux. Attendez ${w} seconde${w > 1 ? 's' : ''}.</p>`;
  if (L.err) return `<p role="alert" class="lmsg bad">${esc(typeof L.err === 'string' ? L.err : 'Code incorrect')}</p>`;
  if (L.busy) return `<p role="status" class="lmsg mute">Vérification…</p>`;
  return '';
}

/* Première mise en route : on crée le compte du gérant et son code. */
function mSetup(L) {
  const etape = L.etape || 'nom';
  const head = (t, p) => `<div class="mh"><div><h2>${t}</h2><p>${p}</p></div></div>`;
  if (etape === 'nom')
    return `<div class="sheet sm" role="dialog" aria-modal="true">${head(
      'Première mise en route',
      'Créons le compte du gérant. Personne ne pourra ouvrir l’application sans code.',
    )}<div class="bd">
    <div class="fw"><label class="l l0" for="su-nom">Nom du gérant</label><input class="f" id="su-nom" data-x="setup-nom" value="${esc(
      L.nom || '',
    )}" placeholder="Écrivez le nom de la personne qui dirige le pressing" autocomplete="off"></div>
    <div class="macts"><button class="btn" data-a="setup-next" ${String(L.nom || '').trim() ? '' : 'disabled'}>Continuer</button></div></div></div>`;

  const premier = etape === 'code1';
  return `<div class="sheet sm" role="dialog" aria-modal="true">${head(
    premier ? 'Choisissez votre code' : 'Retapez votre code',
    premier
      ? 'Un code à 4 chiffres. Il vous sera demandé à chaque ouverture.'
      : 'Tapez le même code une deuxième fois, pour éviter une faute de frappe.',
  )}<div class="bd">
  ${canHash() ? '' : `<p role="alert" class="lmsg bad">Ouvrez l’application par son adresse https pour que le code soit protégé.</p>`}
  ${msgLogin(L)}${padHtml('setup-back')}</div></div>`;
}

function mLogin() {
  const L = S.login || (S.login = { sel: null });
  if (besoinSetup()) {
    if (L.nom == null) L.nom = (team().find((m) => m.role === 'gerant') || team()[0] || {}).nom || 'Gérant';
    return mSetup(L);
  }

  const list = listeConnexion(L);
  const sel = L.sel != null ? list[L.sel] : null;
  const fermable = !!S.user;
  const titre = sel ? 'Votre code' : L.need === 'gerant' ? 'Accès gérant' : 'Connexion';
  const sous = sel
    ? esc(sel.nom) + ' · ' + ROLE[sel.role]
    : esc(L.why || (L.need === 'gerant' ? 'Cette action est réservée au gérant.' : 'Touchez votre nom, puis tapez votre code.'));
  const head = `<div class="mh"><div><h2>${titre}</h2><p>${sous}</p></div>${
    fermable ? '<button class="xbtn" data-a="login-cancel" aria-label="Annuler">×</button>' : ''
  }</div>`;

  if (!list.length)
    return `<div class="sheet sm" role="dialog" aria-modal="true">${head}<div class="bd"><p>${
      L.need === 'gerant'
        ? 'Aucun gérant n’est enregistré. Demandez au responsable d’en ajouter un dans Réglages.'
        : 'Aucune personne n’est enregistrée. Ajoutez l’équipe dans Réglages.'
    }</p>${fermable ? '<div class="macts"><button class="btn" data-a="login-cancel">Retour</button></div>' : ''}</div></div>`;

  if (!sel) {
    const dernier = lsGet('rk-qui');
    const b = list
      .map(
        (m, i) =>
          `<button class="pick who${m.nom === dernier && m.hash ? ' on' : ''}" data-a="login-pick" data-v="${i}" ${
            m.hash ? '' : 'disabled'
          }><b>${esc(m.nom)}</b><span>${ROLE[m.role]}${m.hash ? '' : ' · code à définir par le gérant'}</span></button>`,
      )
      .join('');
    const bloques = list.every((m) => !m.hash);
    return `<div class="sheet sm" role="dialog" aria-modal="true">${head}<div class="bd"><div class="picks">${b}</div>${
      bloques ? '<p class="lmsg mute">Ces personnes n’ont pas encore de code. Le gérant leur en donne un dans Réglages.</p>' : ''
    }</div></div>`;
  }

  return `<div class="sheet sm" role="dialog" aria-modal="true">${head}<div class="bd">
  ${canHash() ? '' : `<p role="alert" class="lmsg bad">Ouvrez l’application par son adresse https pour que le code soit protégé.</p>`}
  ${msgLogin(L)}${padHtml('login-back')}</div></div>`;
}

function mPhoto() {
  const m = S.modal,
    ph = phList(m.where, m.li);
  if (!ph.length)
    return `<div class="sheet sm"><div class="bd"><p>Photo introuvable.</p><button class="btn" data-a="unconfirm">Retour</button></div></div>`;
  const k = Math.min(m.k2, ph.length - 1);
  return `<div class="sheet" role="dialog" aria-modal="true" aria-label="Photo"><div class="mh"><div><h2>Photo ${k + 1} sur ${ph.length}</h2><p>${esc(m.label)}</p></div><button class="xbtn" data-a="unconfirm" aria-label="Fermer">×</button></div>
  <div class="viewer"><img src="${esc(src(ph[k]))}" alt="Photo du vêtement"></div>
  <div class="bd btns">${ph.length > 1 ? `<button class="btn ghost" data-a="ph-nav" data-v="-1">← Précédente</button><button class="btn ghost" data-a="ph-nav" data-v="1">Suivante →</button>` : ''}<button class="btn" data-a="unconfirm">Fermer</button>${AS ? `<button class="btn red" data-a="ask-del-ph">Supprimer la photo</button>` : ''}</div></div>`;
}
function mTicket() {
  const t = tk(S.modal.id);
  if (!t)
    return `<div class="sheet sm"><div class="bd"><p>Ticket introuvable.</p><button class="btn" data-a="close">Fermer</button></div></div>`;
  const r = reste(t),
    [fk, fl] = flag(t),
    k = t.client || {};
  const si = ['encours', 'pret', 'livre'].indexOf(t.statut);
  const prog = ['1. En cours', '2. Prêt', '3. Rendu']
    .map((l, i) => `<div class="${i < si ? 'done' : i === si ? 'cur' : ''}">${i < si ? '✓ ' : ''}${l}</div>`)
    .join('');
  const rows = t.lines
    .map(
      (l, i) =>
        `<tr><td><b>${esc(l.a)}</b>${l.c || (l.e && l.e !== 'RAS') ? `<br><span class="mute">${esc([l.c, l.e && l.e !== 'RAS' ? l.e : ''].filter(Boolean).join(' · '))}</span>` : ''}</td><td class="r">${l.q}</td><td class="r">${fmt(l.q * l.p)}</td></tr>${(l.ph || []).length || AS ? `<tr class="phrow"><td colspan="3"><div class="phs">${thumbs(t.id, i, l.ph)}${phBtn(t.id, i)}</div></td></tr>` : ''}`,
    )
    .join('');
  const foot =
    [
      t.exp && ['Express', t.exp],
      t.frais && ['Ramassage / livraison', t.frais],
      t.remise && [`Remise ${t.remise} %`, -(t.sous + t.exp + t.frais - t.total)],
    ]
      .filter(Boolean)
      .map(([a, b]) => `<tr><td colspan="2">${a}</td><td class="r">${fmt(b)}</td></tr>`)
      .join('') +
    `<tr class="gt"><td colspan="2">Total</td><td class="r">${fmt(t.total)}</td></tr><tr><td colspan="2">Déjà payé</td><td class="r">${fmt(paid(t))}</td></tr><tr><td colspan="2">Reste à payer</td><td class="r" style="color:${r > 0 ? 'var(--bad)' : 'var(--ok)'}">${fmt(r)}</td></tr>`;
  const pays = (t.pay || [])
    .map(
      (p, i) =>
        `<tr><td>${frDate(p.d)}</td><td>${p.k === 'avance' ? 'Avance' : 'Paiement'} · ${esc(p.mode)}</td><td class="r">${fmt(p.m)}</td><td class="r"><button class="link" data-a="del-pay" data-v="${i}">Annuler</button></td></tr>`,
    )
    .join('');
  let main = '';
  if (t.statut === 'encours')
    main = `<button class="btn big full" data-a="pret">Les vêtements sont prêts ✓</button><p class="mute" style="margin-top:8px;font-size:15px">Touchez ce bouton quand le lavage et le repassage sont terminés.</p>`;
  if (t.statut === 'pret')
    main = `<a class="btn wa big full" href="${esc(waLink(k.tel, readyMsg(t)))}" target="_blank" rel="noopener">Prévenir le client sur WhatsApp</a><div style="height:10px"></div><button class="btn big alt full" data-a="ret-from">Le client est là : rendre les vêtements →</button>`;
  if (t.statut === 'livre' && r > 0)
    main = `<button class="btn big alt full" data-a="ret-from">Le client paie ce qu’il doit →</button>`;
  return `<div class="sheet" role="dialog" aria-modal="true" aria-label="Ticket ${esc(t.num)}">
  <div class="mh"><div><h2>Ticket N° ${esc(t.num)}</h2><p>Déposé le ${frDate(t.date)} · reçu par ${esc(t.par || '—')} · pour le ${frDate(t.prevu)}</p></div><button class="xbtn" data-a="close" aria-label="Fermer">×</button></div><div class="bd">
  <div class="selc"><div><b>${esc(k.nom)}</b><span class="mute">${esc([k.tel, k.quartier, k.repere].filter(Boolean).join(' · '))}</span><div class="badges"><span class="badge f-${fk}">${fl}</span>${t.express ? '<span class="badge">Express</span>' : ''}${t.ram ? '<span class="badge">Ramassage</span>' : ''}${t.liv ? '<span class="badge">Livraison</span>' : ''}</div></div></div>
  <div class="prog">${prog}</div>${main}
  <div class="scroll" style="margin-top:20px"><table class="tbl"><thead><tr><th>Vêtement</th><th class="r">Qté</th><th class="r">Montant</th></tr></thead><tbody>${rows}</tbody><tfoot>${foot}</tfoot></table></div>
  ${t.obs ? `<p style="margin-top:12px"><b>Note :</b> ${esc(t.obs)}</p>` : ''}
  ${pays ? `<h3 class="sh" style="margin-top:22px">Paiements</h3><div class="scroll"><table class="tbl"><tbody>${pays}</tbody></table></div>` : ''}
  <div class="macts"><button class="btn red danger" data-a="ask-del-t">Supprimer le ticket</button><a class="btn wa" href="${esc(waLink(k.tel, receipt(t)))}" target="_blank" rel="noopener">Renvoyer le reçu</a>${DL ? `<button class="btn ghost" data-a="bon">Télécharger le bon</button>` : ''}${t.statut !== 'encours' ? `<button class="btn ghost" data-a="back">Annuler la dernière étape</button>` : ''}</div></div></div>`;
}
function bonHtml(t) {
  const c = cfg(),
    k = t.client;
  const L = t.lines
    .map(
      (l) =>
        `<tr><td>${esc(l.a)}</td><td>${esc([l.c, l.e].filter(Boolean).join(' · '))}</td><td style="text-align:center">${l.q}</td><td style="text-align:right">${fmt(l.q * l.p)}</td></tr>`,
    )
    .join('');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Bon ${esc(t.num)}</title><style>body{font:14px Arial,sans-serif;color:#0a2a51;max-width:720px;margin:24px auto;padding:0 16px}header{display:flex;gap:16px;align-items:center;border-bottom:3px solid #1e9bd7;padding-bottom:12px}img{width:90px}h1{margin:0;font-size:26px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #c9d6e3;padding:7px}th{background:#0a2a51;color:#fff;text-align:left}.t td{border:0;text-align:right;padding:3px 7px}.sig{display:flex;justify-content:space-between;margin-top:48px}.sig div{width:40%;border-top:1px solid #888;padding-top:6px}</style></head><body>
  <header><img src="${LOGO_DATA}" alt=""><div><h1>${esc(c.nom)}</h1><div style="color:#1e9bd7;font-style:italic">${esc(c.slogan)}</div><div>${esc(c.adresse)}</div><div><b>Tél. ${esc(c.tel)}</b></div></div></header>
  <h2>Bon de dépôt N° ${esc(t.num)}</h2><p>Client : <b>${esc(k.nom)}</b> ${esc(k.tel)} ${esc(k.quartier)}<br>Déposé le ${frDate(t.date)} · Retrait prévu le <b>${frDate(t.prevu)}</b>${t.express ? ' · EXPRESS' : ''}${t.liv ? ' · Livraison' : ''}</p>
  <table><tr><th>Article</th><th>Détail / état</th><th>Qté</th><th>Montant</th></tr>${L}</table>
  <table class="t">${t.exp ? `<tr><td>Supplément express</td><td>${fmt(t.exp)}</td></tr>` : ''}${t.frais ? `<tr><td>Ramassage / livraison</td><td>${fmt(t.frais)}</td></tr>` : ''}${t.remise ? `<tr><td>Remise</td><td>${t.remise} %</td></tr>` : ''}<tr><td><b>TOTAL</b></td><td><b>${fmt(t.total)}</b></td></tr><tr><td>Déjà payé</td><td>${fmt(paid(t))}</td></tr><tr><td><b>Reste à payer</b></td><td><b>${fmt(reste(t))}</b></td></tr></table>
  <div class="sig"><div>Signature du client</div><div>Pour ${esc(c.nom)}</div></div></body></html>`;
}

/* ---------- clients ---------- */
function cstats(id) {
  const T = S.tickets.filter((t) => t.client?.id === id);
  return { T, n: T.length, tot: sum(T, (t) => t.total), due: sum(T, (t) => Math.max(0, reste(t))) };
}
const cfilter = () => {
  const q = S.cq.trim(),
    n = norm(q),
    g = digits(q);
  return S.clients
    .filter((k) => !q || norm(k.nom).includes(n) || (g.length >= 2 && digits(k.tel).includes(g)))
    .sort((a, b) => (norm(a.nom) < norm(b.nom) ? -1 : 1));
};
function vClients() {
  return `<div class="head"><div>${ttl('Nos', 'clients')}<p class="cap">${plur(S.clients.length, 'client')}</p></div><button class="btn" data-a="cl-open" data-v="">+ Nouveau client</button></div>
  <input class="f" data-x="cq" type="search" aria-label="Chercher un client" placeholder="Tapez le nom ou le numéro du client" value="${esc(S.cq)}" autocomplete="off"><section class="carte large tableau mt"><div id="clist">${clist(cfilter())}</div></section>`;
}
function clist(m) {
  if (!m.length)
    return `<div class="nores">${S.cq ? ILL_SEARCH : ILL_PEOPLE}<p class="mute">Aucun client${
      S.cq ? ' ne correspond' : ' pour l’instant'
    }.</p></div>`;
  const lignes = m
    .slice(0, 300)
    .map((k) => {
      const st = cstats(k.id);
      return `<tr data-a="cl-open" data-v="${esc(k.id)}" tabindex="0" role="button" aria-label="${esc(k.nom)}${
        st.due > 0 ? ', doit ' + fmt(st.due) : ''
      }">
      <td class="nom">${esc(k.nom)}</td>
      <td class="qd">${esc(k.tel || '—')}</td>
      <td class="qd">${esc(k.quartier || '—')}</td>
      <td class="r">${st.n || '—'}</td>
      <td class="r ${st.due > 0 ? 'du' : ''}">${st.due > 0 ? fmt(st.due) : fmt(st.tot)}</td></tr>`;
    })
    .join('');
  return `<div class="scroll"><table class="tbl tickets clients"><thead><tr><th>Client</th><th>Téléphone</th><th>Quartier</th><th class="r">Dépôts</th><th class="r">Doit / total</th></tr></thead><tbody>${lignes}</tbody></table></div>`;
}

function mClient() {
  const e = S.modal.e,
    k = S.clients.find((x) => x.id === e.id),
    s = k ? cstats(k.id) : { T: [], n: 0, tot: 0, due: 0 };
  const f = (key, l, a = '') =>
    `<div><label class="l" for="ce-${key}">${l}</label><input class="f" id="ce-${key}" data-ce="${key}" value="${esc(e[key])}" autocomplete="off" ${a}></div>`;
  return `<div class="sheet" role="dialog" aria-modal="true"><div class="mh"><div><h2>${k ? esc(k.nom) : 'Nouveau client'}</h2>${k ? `<p>${esc(k.code)} · ${plur(s.n, 'dépôt')} · ${fmt(s.tot)}${s.due > 0 ? ' · doit ' + fmt(s.due) : ''}</p>` : ''}</div><button class="xbtn" data-a="close" aria-label="Fermer">×</button></div><div class="bd">
  ${k ? `<div class="btns tools"><button class="btn alt" data-a="cl-depot">+ Nouveau dépôt pour ce client</button>${k.tel ? `<a class="btn wa" href="${esc(waLink(k.tel, 'Bonjour ' + k.nom.split(' ')[0] + ', '))}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</div>` : ''}
  <div class="grid">${f('nom', 'Nom et prénom *')}${f('tel', 'Téléphone', 'inputmode="tel"')}${f('quartier', 'Quartier')}${f('repere', 'Repère (pour la livraison)')}</div>
  <label class="l">Type de client</label><div class="chips">${['Particulier', 'Entreprise', 'Hôtel / Restaurant', 'Église / Association'].map((x) => `<button class="chip ${e.type === x ? 'on' : ''}" aria-pressed="${e.type === x ? 'true' : 'false'}" data-a="cl-type" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>
  <div class="macts">${k && !s.n ? `<button class="btn red danger" data-a="ask-del-c">Supprimer ce client</button>` : ''}<button class="btn ghost" data-a="close">Annuler</button><button class="btn save" data-a="cl-save">Enregistrer</button></div>
  ${
    s.T.length
      ? `<h3 class="sh" style="margin-top:24px">Ses dépôts</h3><div class="tags">${s.T.slice()
          .sort((a, b) => b.num - a.num)
          .slice(0, 30)
          .map((x) => tag(x))
          .join('')}</div>`
      : ''
  }</div></div>`;
}

/* ---------- caisse ---------- */
function dayPays(day) {
  const a = [];
  S.tickets.forEach((t) =>
    (t.pay || []).forEach((p) => {
      if (p.d === day) a.push({ ...p, t });
    }),
  );
  return a;
}
function vCaisse() {
  const c = cfg(),
    day = S.day,
    ym = day.slice(0, 7);
  const pays = dayPays(day),
    deps = S.deps.filter((d) => d.date === day);
  const modes = [...new Set([...c.modes, ...pays.map((p) => p.mode), ...deps.map((d) => d.mode)])];
  const rows = modes.map((m) => {
    const a = sum(
        pays.filter((p) => p.mode === m),
        (p) => p.m,
      ),
      d = sum(
        deps.filter((x) => x.mode === m),
        (x) => x.m,
      );
    return { m, a, d, n: a - d };
  });
  const T = (k) => sum(rows, (r) => r[k]);
  if (!S.cx || S.cx.day !== day) {
    const s = S.caisse[day] || {};
    S.cx = { day, fond: s.fond ?? '', compte: s.compte ?? '' };
  }
  if (!S.nd) S.nd = { cat: CATS[0], desc: '', m: '', mode: c.modes[0] || 'Espèces' };
  const estAujourdhui = day >= today();
  return `<div class="head"><div>${ttl('La', 'caisse')}<p class="cap">${dLong(day)}</p></div>
  <div class="dayp"><button class="daynav" data-a="day-prev" aria-label="Jour précédent">‹</button>
  <div class="sel cal${S.cal ? ' open' : ''}"><button type="button" class="f selbtn" data-a="cal" aria-haspopup="dialog" aria-expanded="${!!S.cal}"><span>${frDate(day)}</span><i class="cali"></i></button>${S.cal ? calPanel() : ''}</div>
  <button class="daynav" data-a="day-next" aria-label="Jour suivant" ${estAujourdhui ? 'disabled' : ''}>›</button>${estAujourdhui ? '' : `<button class="chip mini" data-a="day-today">Aujourd’hui</button>`}</div></div>
  <div class="band"><div><span>Argent reçu</span><b>${fmt(T('a'))}</b></div><div><span>Dépenses</span><b>${fmt(T('d'))}</b></div><div><span>Différence</span><b>${fmt(T('n'))}</b></div></div>
  <div class="cartes"><section class="carte"><h2 class="sh">Argent reçu par mode</h2><div class="scroll"><table class="tbl"><thead><tr><th>Mode</th><th class="r">Reçu</th><th class="r">Dépensé</th><th class="r">Reste</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(r.m)}</td><td class="r">${fmt(r.a)}</td><td class="r">${fmt(r.d)}</td><td class="r"><b>${fmt(r.n)}</b></td></tr>`).join('')}</tbody></table></div>
   ${pays.length ? `<h3 class="sh" style="margin-top:22px">Détail <small>${plur(pays.length, 'paiement')}</small></h3><div class="scroll"><table class="tbl"><tbody>${pays.map((p) => `<tr><td>N° ${esc(p.t.num)}</td><td>${esc(p.t.client?.nom)}</td><td>${esc(p.mode)}</td><td class="r">${fmt(p.m)}</td></tr>`).join('')}</tbody></table></div>` : ''}</section>
  <section class="carte"><h2 class="sh">Compter les espèces le soir</h2><div class="grid"><div><label class="l" for="fond" style="margin-top:0">Argent dans la caisse ce matin</label><input class="f" id="fond" type="number" inputmode="numeric" data-x="fond" value="${esc(S.cx.fond)}" placeholder="Montant trouvé le matin, en F CFA"></div><div><label class="l" for="cpt" style="margin-top:0">Espèces comptées ce soir</label><input class="f" id="cpt" type="number" inputmode="numeric" data-x="compte" value="${esc(S.cx.compte)}" placeholder="Montant compté le soir, en F CFA"></div></div><div id="ctl" style="margin-top:16px">${ctlHtml()}</div><button class="btn big save" style="margin-top:16px" data-a="save-cx">Enregistrer la caisse</button></section></div>
  <section class="carte large"><h2 class="sh">Dépenses du jour</h2>${deps.length ? `<div class="scroll"><table class="tbl"><tbody>${deps.map((d) => `<tr><td>${esc(d.cat)}</td><td>${esc(d.desc)}</td><td>${esc(d.mode)}</td><td class="r">${fmt(d.m)}</td><td class="r"><button class="link" data-a="ask-del-d" data-v="${esc(d.id)}">Supprimer</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="mute">Aucune dépense ce jour.</p>'}
   <div class="grid" style="margin-top:6px"><div><label class="l" id="lcat">C’est pour quoi ?</label>${dropdown('ncat', CATS.map((x) => [x, x]), S.nd.cat, 'nd-cat')}</div><div><label class="l" for="ndesc">Détail</label><input class="f" id="ndesc" data-x="nd" data-k="desc" value="${esc(S.nd.desc)}" placeholder="Dites ce qui a été acheté ou payé"></div><div><label class="l" for="nm">Montant</label><input class="f" id="nm" type="number" inputmode="numeric" data-x="nd" data-k="m" value="${esc(S.nd.m)}" placeholder="Montant dépensé, en F CFA"></div></div>
   <label class="l">Payé en</label><div class="chips">${c.modes.map((x) => `<button class="chip ${S.nd.mode === x ? 'on' : ''}" aria-pressed="${S.nd.mode === x ? 'true' : 'false'}" data-a="nd-mode" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div><button class="btn alt big" style="margin-top:14px" data-a="add-dep">Ajouter la dépense</button></section>
  ${S.showMonth && !locked() ? month(day, ym) : `<section class="carte"><h2 class="sh">Chiffres du mois</h2><p class="mute sep">Encaissé, dépenses et résultat du mois, vêtements les plus déposés, facturé par personne.</p><button class="btn ghost full" data-a="month">${ico(LOCK)} Voir les chiffres du mois (gérant)</button></section>`}</div>`;
}
function month(day, ym) {
  const tk_ = S.tickets.filter((t) => t.date.startsWith(ym));
  const encM = sum(S.tickets, (t) =>
    sum(
      (t.pay || []).filter((p) => p.d.startsWith(ym)),
      (p) => p.m,
    ),
  );
  const depM = sum(
    S.deps.filter((d) => d.date.startsWith(ym)),
    (d) => d.m,
  );
  const [y, mo] = ym.split('-').map(Number);
  const nd = new Date(y, mo, 0).getDate();
  const per = Array.from({ length: nd }, (_, i) => sum(dayPays(ym + '-' + String(i + 1).padStart(2, '0')), (p) => p.m));
  const mx = Math.max(1, ...per);
  const art = {};
  tk_.forEach((t) =>
    t.lines.forEach((l) => {
      art[l.a] = (art[l.a] || 0) + l.q;
    }),
  );
  const top = Object.entries(art)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const tmx = Math.max(1, ...top.map((x) => x[1]));
  const emp = {};
  tk_.forEach((t) => {
    emp[t.par || '—'] = (emp[t.par || '—'] || 0) + t.total;
  });
  const mname = new Date(y, mo - 1, 15).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return `<section class="carte large"><h2 class="sh">${esc(mname)}<small>${plur(tk_.length, 'dépôt')} · facturé ${fmt(sum(tk_, (t) => t.total))}</small></h2>
   <div class="band"><div><span>Encaissé</span><b>${fmt(encM)}</b></div><div><span>Dépenses</span><b>${fmt(depM)}</b></div><div><span>Résultat</span><b>${fmt(encM - depM)}</b></div></div>
   <div class="three"><div><h3 class="sh">Encaissé par jour</h3><div class="bars">${per.map((v, i) => `<div class="${ym + '-' + String(i + 1).padStart(2, '0') === day ? 'td' : ''}" style="height:${((v / mx) * 100).toFixed(1)}%" title="${i + 1} : ${fmt(v)}"></div>`).join('')}</div><div class="bx"><span>1</span><span>${Math.ceil(nd / 2)}</span><span>${nd}</span></div></div>
   <div><h3 class="sh">Vêtements les plus déposés</h3>${top.length ? top.map(([a, q]) => `<div class="hb"><span>${esc(a)}</span><i style="width:${((q / tmx) * 100).toFixed(0)}%"></i><b>${q}</b></div>`).join('') : '<p class="mute">Pas encore de dépôt ce mois-ci.</p>'}</div>
   <div><h3 class="sh">Facturé par personne</h3>${
     Object.keys(emp).length
       ? Object.entries(emp)
           .sort((a, b) => b[1] - a[1])
           .map(
             ([e, v]) =>
               `<div class="tot" style="padding:8px 0;border-bottom:1px solid var(--line)"><span>${esc(e)}</span><b>${fmt(v)}</b></div>`,
           )
           .join('')
       : '<p class="mute">—</p>'
   }</div></div></section>`;
}
function ctlHtml() {
  const day = S.day,
    esp =
      sum(
        dayPays(day).filter((p) => p.mode === 'Espèces'),
        (p) => p.m,
      ) -
      sum(
        S.deps.filter((d) => d.date === day && d.mode === 'Espèces'),
        (d) => d.m,
      );
  const att = num(S.cx.fond) + esp;
  const has = S.cx.compte !== '';
  const e = num(S.cx.compte) - att;
  return `<div class="tot"><span>Ce matin</span><b>${fmt(num(S.cx.fond))}</b><span>+ espèces reçues − espèces dépensées</span><b>${fmt(esp)}</b><span style="font-weight:800">Il doit y avoir</span><b style="font-size:22px">${fmt(att)}</b></div>${has ? `<p style="margin-top:14px">Écart : <span class="ecart" style="color:${e < 0 ? 'var(--bad)' : e > 0 ? 'var(--warn)' : 'var(--ok)'}">${e > 0 ? '+' : ''}${fmt(e)}</span><br><b style="color:${e < 0 ? 'var(--bad)' : e > 0 ? 'var(--warn)' : 'var(--ok)'}">${e === 0 ? '✓ La caisse est juste.' : e < 0 ? 'Il manque de l’argent : recomptez.' : 'Il y a trop d’argent : vérifiez.'}</b></p>` : ''}`;
}

/* ---------- réglages ---------- */
function vReglages() {
  if (!S.ed) {
    S.ed = clone(cfg());
    S.ed.equipe = team().map((m) => ({ ...m, code: '', off: false }));
    S.ed.modesTxt = S.ed.modes.join(', ');
    delete S.ed.pin;
  }
  const e = S.ed;
  const f = (k, l, t = 'text', x = '') =>
    `<div><label class="l" for="s-${k}">${l}</label><input class="f" id="s-${k}" data-s="${k}" type="${t}" ${t === 'number' ? 'inputmode="numeric"' : ''} value="${esc(e[k])}" ${x}></div>`;

  /* Chaque réglage vit dans sa propre carte. Les cartes se rangent toutes
     seules côte à côte selon la place : plus de longue colonne de gauche qui
     s'arrête à mi-hauteur en laissant du blanc. */
  return `<div class="head">${ttl('Nos', 'réglages')}<button class="btn big save" data-a="save-cfg">Enregistrer</button></div>
  ${aucunGerant() ? `<div class="banner">Aucun gérant n’a de code pour l’instant, donc tout le monde peut changer les prix et supprimer des tickets. Donnez un code au gérant dans « Équipe et accès », plus bas.</div>` : ''}
  ${!aucunGerant() && S.ed.equipe.some((m) => !m.hash && !digits(m.code || '')) ? `<div class="banner">Certaines personnes n’ont pas encore de code : elles ne peuvent pas ouvrir l’application. Donnez-leur un code ci-dessous.</div>` : ''}

  <div class="cartes">
    <section class="carte tarifs"><h2 class="sh">Grille tarifaire <small>prix en F CFA</small></h2>
      <div id="tar" class="tars">${tarHtml()}</div><button class="btn ghost" data-a="t-add">+ Ajouter un article</button></section>

    <section class="carte"><h2 class="sh">Le pressing</h2>
      <div class="grid">${f('nom', 'Nom')}${f('tel', 'Téléphones')}</div>${f('adresse', 'Adresse')}${f('slogan', 'Slogan')}</section>

    <section class="carte"><h2 class="sh">Délais et suppléments</h2>
      <div class="grid">${f('dNorm', 'Délai normal (jours)', 'number')}${f('dExp', 'Délai express (jours)', 'number')}${f('pExp', 'Supplément express (%)', 'number')}${f('fRam', 'Frais de ramassage (F)', 'number')}${f('fLiv', 'Frais de livraison (F)', 'number')}${f('jab', '« Oublié » après (jours)', 'number')}</div></section>

    <section class="carte"><h2 class="sh">Paiements et numérotation</h2>
      <div class="grid">${f('modesTxt', 'Modes de paiement (séparés par des virgules)')}${f('start', 'Numéroter les tickets à partir de', 'number')}</div></section>

    <section class="carte large"><h2 class="sh">Équipe et accès <small>qui peut faire quoi</small></h2>
      <p class="mute sep">Chaque personne ouvre l’application avec <b>son code à 4 chiffres</b> : sans code, elle ne peut pas se connecter. Un <b>employé</b> fait les dépôts, les retraits et la caisse du jour. Un <b>gérant</b> fait tout cela, et peut en plus ouvrir les réglages, accorder une remise, supprimer un ticket, annuler un paiement ou une étape, et voir les chiffres du mois. Le code sert à ouvrir la session : il n’est pas enregistré tel quel, la tablette n’en garde qu’une empreinte.</p>
      <div id="eq">${eqHtml()}</div><button class="btn ghost" data-a="e-add">+ Ajouter une personne</button></section>

    <section class="carte"><h2 class="sh">Sauvegarde complète</h2>
      <p class="mute sep">Les données et les photos sont enregistrées <b>sur cette tablette uniquement</b>. Téléchargez une sauvegarde chaque semaine et gardez-la ailleurs (clé USB, e-mail, Google Drive).</p>
      <div class="btns">${DL ? `<button class="btn save" data-a="backup">Télécharger la sauvegarde</button>` : ''}<label class="btn ghost">Restaurer une sauvegarde<input type="file" accept=".json,application/json" hidden data-restore="1"></label></div></section>

    <section class="carte"><h2 class="sh">Export pour Excel</h2>
      <p class="mute sep">Fichiers CSV qui s’ouvrent dans Excel.</p>
      <div class="btns">${['tickets', 'articles', 'clients', 'depenses'].map((k) => `<button class="btn ghost" data-a="exp" data-v="${k}">${{ tickets: 'Tickets', articles: 'Vêtements', clients: 'Clients', depenses: 'Dépenses' }[k]}</button>`).join('')}</div></section>

    <section class="carte"><h2 class="sh">Essayer l’application <small>données inventées</small></h2>
      <p class="mute sep">Remplit l’application avec des clients, des tickets et des dépenses inventés, pour se faire la main avant de travailler pour de vrai. Chaque élément ajouté est marqué : le bouton « Retirer » les enlève tous, et ne touche à rien d’autre.</p>
      <div class="btns">${nbDemo() ? `<button class="btn ghost" data-a="ask-demo-rm">Retirer les données d’essai (${nbDemo()} éléments)</button>` : `<button class="btn alt" data-a="ask-demo-add">Ajouter des données d’essai</button>`}</div></section>
  </div>`;
}

/* Combien d'éléments d'essai sont présents ? */
const nbDemo = () =>
  S.tickets.filter((x) => x.demo).length +
  S.clients.filter((x) => x.demo).length +
  S.deps.filter((x) => x.demo).length;

function eqHtml() {
  return (
    S.ed.equipe
      .map(
        (m, i) => `<div class="erow">
      <input class="f" data-ei="${i}" data-ek="nom" value="${esc(m.nom)}" aria-label="Nom de la personne" placeholder="Écrivez le prénom de la personne" autocomplete="off">
      ${dropdown('role' + i, [['employe', 'Employé'], ['gerant', 'Gérant']], m.role, 'e-role', i + '|')}
      <input class="f" data-ei="${i}" data-ek="code" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password" value="${esc(m.code)}" aria-label="Code de ${esc(m.nom || 'cette personne')}" placeholder="${m.hash ? 'Laissez vide pour garder son code' : 'Choisissez un code à 4 chiffres'}">
      <button class="xbtn" data-a="e-rm" data-v="${i}" aria-label="Retirer ${esc(m.nom || 'cette personne')} de l’équipe">×</button>
      ${m.hash ? `<button class="chip mini erow-off ${m.off ? 'on' : ''}" data-a="e-off" data-v="${i}" aria-pressed="${m.off ? 'true' : 'false'}">${m.off ? '✓ Son code sera retiré' : 'Retirer son code'}</button>` : ''}
    </div>`,
      )
      .join('') || '<p class="mute">Personne dans l’équipe pour l’instant.</p>'
  );
}
function tarHtml() {
  return (
    S.ed.tarifs
      .map(
        (t, i) =>
          `<div class="trow"><input class="f" data-ti="${i}" data-tk="a" value="${esc(t.a)}" aria-label="Article"><input class="f" data-ti="${i}" data-tk="p" type="number" inputmode="numeric" value="${esc(t.p)}" aria-label="Prix"><button class="xbtn" data-a="t-rm" data-v="${i}" aria-label="Retirer">×</button></div>`,
      )
      .join('') || '<p class="mute">Aucun article.</p>'
  );
}
function csv(rows) {
  return (
    '﻿' +
    rows
      .map((r) =>
        r
          .map((v) => {
            const s = String(v ?? '');
            return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
          })
          .join(';'),
      )
      .join('\r\n')
  );
}
async function exportCsv(k) {
  let rows;
  const T = S.tickets.slice().sort((a, b) => a.num - b.num);
  if (k === 'tickets')
    rows = [
      [
        'N° ticket',
        'Date dépôt',
        'Code client',
        'Client',
        'Téléphone',
        'Quartier',
        'Pièces',
        'Photos',
        'Express',
        'Ramassage',
        'Livraison',
        'Montant articles',
        'Supplément express',
        'Frais',
        'Remise %',
        'Total',
        'Payé',
        'Reste',
        'Retrait prévu',
        'Statut',
        'Date prêt',
        'Date remise',
        'Reçu par',
        'Note',
      ],
      ...T.map((t) => [
        t.num,
        t.date,
        t.client?.code,
        t.client?.nom,
        t.client?.tel,
        t.client?.quartier,
        pieces(t),
        nph(t),
        t.express ? 'Oui' : 'Non',
        t.ram ? 'Oui' : 'Non',
        t.liv ? 'Oui' : 'Non',
        t.sous,
        t.exp,
        t.frais,
        t.remise,
        t.total,
        paid(t),
        reste(t),
        t.prevu,
        { encours: 'En cours', pret: 'Prêt', livre: 'Rendu' }[t.statut],
        t.dPret,
        t.dLivre,
        t.par,
        t.obs,
      ]),
    ];
  if (k === 'articles') {
    rows = [
      ['N° ticket', 'Date dépôt', 'Client', 'Article', 'Détail', 'État', 'Qté', 'Prix unitaire', 'Montant', 'Photos'],
    ];
    T.forEach((t) =>
      t.lines.forEach((l) =>
        rows.push([t.num, t.date, t.client?.nom, l.a, l.c, l.e, l.q, l.p, l.q * l.p, (l.ph || []).length]),
      ),
    );
  }
  if (k === 'clients')
    rows = [
      ['Code', 'Nom', 'Téléphone', 'Quartier', 'Repère', 'Type', 'Nb dépôts', 'Total facturé', 'Reste dû'],
    ].concat(
      S.clients.map((c) => {
        const s = cstats(c.id);
        return [c.code, c.nom, c.tel, c.quartier, c.repere, c.type, s.n, s.tot, s.due];
      }),
    );
  if (k === 'depenses')
    rows = [['Date', 'Catégorie', 'Description', 'Montant', 'Mode']].concat(
      S.deps
        .slice()
        .sort((a, b) => (a.date < b.date ? -1 : 1))
        .map((d) => [d.date, d.cat, d.desc, d.m, d.mode]),
    );
  try {
    await DL.save({ filename: `RK-${k}-${today()}.csv`, data: csv(rows) });
    toast('Fichier enregistré');
  } catch (e) {
    if (e && e.code !== 'declined') toast('Téléchargement impossible ici.', true);
  }
}

/* ---------- actions ---------- */
async function saveT(t) {
  try {
    await put('tickets', t);
  } catch (e) {
    toast(errMsg(e), true);
  }
  render(true);
}
const curT = () => {
  const t = S.modal && tk(S.modal.id);
  return t ? clone(t) : null;
};
const draftPhotos = () => (S.draft ? S.draft.lines.flatMap((l) => l.ph || []) : []);
const PROT = {
  'go:reglages': 'Ouvrir les réglages',
  'ask-del-t': 'Supprimer un ticket',
  'del-pay': 'Annuler un paiement',
  'ask-del-c': 'Supprimer un client',
  'ask-del-d': 'Supprimer une dépense',
  month: 'Voir les chiffres du mois',
  back: 'Annuler une étape',
  remise: 'Accorder une remise',
};
function guard(a, v) {
  const key = a === 'go' ? 'go:' + v : a;
  if (!PROT[key] || (a === 'remise' && +v === 0) || !locked()) return true;
  S.pin = '';
  S.login = { sel: null, need: 'gerant', why: PROT[key] + ' : il faut une session gérant.', next: { a, v }, back: S.modal };
  S.modal = { k: 'login', back: S.modal };
  render(true);
  return false;
}

/* Première mise en route : crée (ou complète) le compte gérant avec son code. */
async function faireSetup(nom, code) {
  const liste = team();
  const salt = newSalt();
  const hash = await hashCode(code, salt);
  let i = liste.findIndex((m) => m.role === 'gerant');
  if (i < 0) {
    liste.unshift({ nom: '', role: 'gerant', salt: '', hash: '' });
    i = 0;
  }
  liste[i] = { nom: String(nom || '').trim() || liste[i].nom || 'Gérant', role: 'gerant', salt, hash };
  const o = { ...cfg(), equipe: liste };
  delete o.pin;
  S.cfg = o;
  if (DB) await DB.doc('config/main').set(o);
  return liste[i];
}

/* Ouvre la session de la personne choisie, et reprend l'action interrompue s'il y en avait une. */
function connecte(m) {
  const L = S.login || {};
  S.user = { nom: m.nom, role: m.role };
  lsSet('rk-qui', m.nom);
  dernierGeste = Date.now();
  S.pin = '';
  S.login = null;
  S.modal = L.back || null;
  const nx = L.next;
  if (nx && (m.role === 'gerant' || aucunGerant())) return act(nx.a, nx.v);
  render(true);
}
const listeConnexion = (L) =>
  team().filter((m) => (L && L.need === 'gerant' && !aucunGerant() ? m.role === 'gerant' : true));
function startRet(id) {
  const t = tk(id);
  S.ret = { id, q: '', amt: t ? Math.max(0, reste(t)) : 0, mode: cfg().modes[0] || 'Espèces' };
  S.view = 'retrait';
  S.modal = null;
  window.scrollTo(0, 0);
}
async function act(a, v) {
  if (!guard(a, v)) return;
  const c = cfg(),
    D = S.draft;
  switch (a) {
    case 'go':
      S.view = v;
      S.modal = null;
      S.menu = null;
      S.cal = null;
      S.q = '';
      if (v === 'reglages') S.ed = null;
      if (v === 'retrait') S.ret = { id: null, q: '', amt: 0, mode: '' };
      if (v !== 'caisse') S.showMonth = false;
      window.scrollTo(0, 0);
      break;
    case 'go-ret':
      S.view = 'retrait';
      S.ret = { id: null, q: '', amt: 0, mode: '' };
      window.scrollTo(0, 0);
      break;
    case 'filter':
      S.filter = v;
      break;
    case 'open':
      openTicket(v);
      break;
    case 'close':
      S.modal = null;
      break;
    case 'unconfirm':
      S.modal = S.modal.back || null;
      break;
    case 'logout':
      S.user = null;
      S.showMonth = false;
      S.ed = null;
      S.pin = '';
      if (S.view === 'reglages') S.view = 'accueil';
      S.login = { sel: null };
      S.modal = { k: 'login' };
      break;
    case 'switch':
      S.pin = '';
      S.login = { sel: null, back: S.modal };
      S.modal = { k: 'login', back: S.modal };
      break;
    case 'login-cancel':
      if (!S.user) break;
      S.pin = '';
      S.modal = (S.login && S.login.back) || null;
      S.login = null;
      break;
    case 'login-back':
      S.pin = '';
      S.login.sel = null;
      S.login.err = false;
      break;
    case 'setup-next':
      if (!String(S.login.nom || '').trim()) break;
      S.pin = '';
      S.login.etape = 'code1';
      S.login.err = false;
      break;
    case 'setup-back':
      S.pin = '';
      S.login.err = false;
      S.login.premier = '';
      S.login.etape = S.login.etape === 'code2' ? 'code1' : 'nom';
      break;
    case 'login-pick': {
      const L = S.login;
      const m = listeConnexion(L)[+v];
      /* Sans code, aucun compte ne s'ouvre : c'est au gérant d'en donner un. */
      if (!m || !m.hash) break;
      L.sel = +v;
      L.err = false;
      S.pin = '';
      break;
    }
    case 'pin': {
      const L = S.login;
      if (!L) break;
      if (v === 'c') {
        S.pin = '';
        L.err = false;
        break;
      }
      if (attente() > 0 || L.busy) break;
      if (S.pin.length < 4) S.pin += v;
      L.err = false;
      if (S.pin.length < 4) break;
      const code = S.pin;
      S.pin = '';

      /* mise en route : on tape le code deux fois */
      if (besoinSetup()) {
        if (L.etape !== 'code2') {
          L.premier = code;
          L.etape = 'code2';
          break;
        }
        if (code !== L.premier) {
          L.premier = '';
          L.etape = 'code1';
          L.err = 'Les deux codes ne sont pas les mêmes. Recommencez.';
          break;
        }
        if (!canHash()) {
          L.err = 'Le code demande une adresse https.';
          break;
        }
        L.busy = true;
        render(true);
        try {
          const moi = await faireSetup(L.nom, code);
          L.busy = false;
          toast('Compte gérant créé');
          return connecte(moi);
        } catch (e) {
          L.busy = false;
          L.err = 'Enregistrement impossible. Réessayez.';
          break;
        }
      }

      /* connexion normale */
      const m = listeConnexion(L)[L.sel];
      if (!m || !m.hash) break;
      L.busy = true;
      render(true);
      let ok = false;
      try {
        ok = sameHash(await hashCode(code, m.salt), m.hash);
      } catch (e) {
        ok = false;
      }
      L.busy = false;
      if (!ok) {
        codeFaux();
        L.err = true;
        break;
      }
      codeBon();
      return connecte(m);
    }
    case 'done-ok':
      S.modal = null;
      S.view = 'accueil';
      window.scrollTo(0, 0);
      break;
    case 'step': {
      const i = +v;
      if (i > D.step && !reach(i)) break;
      D.step = i;
      window.scrollTo(0, 0);
      break;
    }
    case 'ask-reset':
      S.modal = {
        k: 'confirm',
        title: 'Annuler ce dépôt ?',
        text: 'Tout ce qui a été saisi pour ce dépôt sera effacé.',
        ok: 'reset',
        okl: 'Oui, tout effacer',
        v: '',
      };
      break;
    case 'reset':
      dropAssets(draftPhotos());
      S.draft = newDraft();
      S.modal = null;
      break;
    case 'cl-pick':
      D.client = S.clients.find((k) => k.id === v) || null;
      D.newc = null;
      if (D.client) D.step = 1;
      window.scrollTo(0, 0);
      break;
    case 'cl-new': {
      const q = D.cq.trim(),
        isTel = digits(q).length >= 6;
      D.newc = { nom: isTel ? '' : q, tel: isTel ? q : '', quartier: '', repere: '' };
      break;
    }
    case 'cl-cancel':
      D.newc = null;
      break;
    case 'cl-clear':
      D.client = null;
      D.cq = '';
      break;
    case 'add': {
      const t = c.tarifs[+v];
      if (!t) break;
      const l = D.lines.find((x) => x.a === t.a && !x.c && !x.e && !(x.ph || []).length);
      if (l) l.q++;
      else D.lines.push({ a: t.a, p: +t.p, q: 1, c: '', e: '', ph: [] });
      break;
    }
    case 'q+':
      D.lines[+v].q++;
      break;
    case 'q-':
      if (D.lines[+v].q > 1) {
        D.lines[+v].q--;
        break;
      }
    case 'rm':
      dropAssets(D.lines[+v].ph || []);
      D.lines.splice(+v, 1);
      break;
    case 'etat': {
      const [i, e] = v.split('|');
      const l = D.lines[+i];
      l.e = l.e === e ? '' : e;
      break;
    }
    case 'tog':
      D[v] = !D[v];
      break;
    case 'remise':
      D.remise = +v;
      break;
    case 'payk': {
      const t = calc(D).total;
      D.payk = v;
      if (v === 'all') D.avance = t;
      if (v === 'half') D.avance = Math.ceil(t / 2 / 50) * 50;
      if (v === 'none') D.avance = 0;
      if (v === 'other') D.avance = D.avance || 0;
      break;
    }
    case 'mode':
      D.mode = v;
      break;
    case 'save-dep':
      return saveDep();
    case 'ret-pick':
      startRet(v);
      break;
    case 'ret-from':
      startRet(S.modal.id);
      break;
    case 'ret-back':
      S.ret = { id: null, q: '', amt: 0, mode: '' };
      break;
    case 'ret-mode':
      S.ret.mode = v;
      break;
    case 'ret-ok': {
      const o = tk(S.ret.id);
      if (!o) break;
      const t = clone(o),
        r = reste(t),
        m = Math.max(0, Math.min(num(S.ret.amt), r)),
        wasGone = t.statut === 'livre';
      if (m > 0) t.pay = [...(t.pay || []), { d: today(), m, mode: S.ret.mode || c.modes[0], k: 'solde' }];
      if (!wasGone) {
        t.statut = 'livre';
        t.dLivre = today();
        if (!t.dPret) t.dPret = today();
      }
      try {
        await put('tickets', t);
        S.modal = { k: 'done', kind: wasGone ? 'paye' : 'retrait', id: t.id, paid: m };
        S.ret = { id: null, q: '', amt: 0, mode: '' };
      } catch (e) {
        toast(errMsg(e), true);
      }
      break;
    }
    case 'view': {
      const [w, li, k] = v.split(':');
      const lab = w === 'd' ? D.lines[+li].a : (tk(w) || { lines: [] }).lines[+li]?.a;
      S.modal = { k: 'photo', where: w, li: +li, k2: +k, label: lab || '', back: S.modal };
      break;
    }
    case 'ph-nav': {
      const n = phList(S.modal.where, S.modal.li).length;
      S.modal.k2 = (S.modal.k2 + +v + n) % n;
      break;
    }
    case 'ask-del-ph':
      S.modal = {
        k: 'confirm',
        title: 'Supprimer cette photo ?',
        text: 'La photo sera effacée définitivement.',
        ok: 'del-ph',
        okl: 'Oui, supprimer',
        v: '',
        back: S.modal,
      };
      break;
    case 'del-ph': {
      const pm = S.modal.back,
        ph = phList(pm.where, pm.li),
        id = ph[Math.min(pm.k2, ph.length - 1)];
      S.modal = pm.back || null;
      dropAssets([id]);
      if (pm.where === 'd') {
        D.lines[pm.li].ph = ph.filter((x) => x !== id);
        break;
      }
      const t = tk(pm.where);
      if (!t) break;
      const tc = clone(t);
      tc.lines[pm.li].ph = ph.filter((x) => x !== id);
      return saveT(tc);
    }
    case 'pret': {
      const t = curT();
      t.statut = 'pret';
      t.dPret = today();
      toast('Ticket N° ' + t.num + ' prêt. Prévenez le client.');
      return saveT(t);
    }
    case 'back': {
      const t = curT();
      if (t.statut === 'livre') {
        t.statut = 'pret';
        t.dLivre = '';
      } else {
        t.statut = 'encours';
        t.dPret = '';
      }
      return saveT(t);
    }
    case 'del-pay': {
      const t = tk(S.modal.id);
      S.modal = {
        k: 'confirm',
        title: 'Annuler ce paiement ?',
        text: `${fmt(t.pay[+v].m)} du ${frDate(t.pay[+v].d)} sera retiré du ticket N° ${t.num}.`,
        ok: 'del-pay-ok',
        okl: 'Oui, annuler le paiement',
        v,
        back: S.modal,
      };
      break;
    }
    case 'del-pay-ok': {
      S.modal = S.modal.back;
      const t = curT();
      t.pay.splice(+v, 1);
      return saveT(t);
    }
    case 'ask-del-t': {
      const t = tk(S.modal.id);
      S.modal = {
        k: 'confirm',
        title: `Supprimer le ticket N° ${t.num} ?`,
        text: 'Le ticket, ses vêtements, ses photos et ses paiements seront effacés pour toujours.',
        ok: 'del-t',
        okl: 'Oui, supprimer',
        v: t.id,
        back: S.modal,
      };
      break;
    }
    case 'del-t': {
      S.modal = null;
      const t = tk(v);
      try {
        await del('tickets', v);
        if (t) dropAssets(t.lines.flatMap((l) => l.ph || []));
        toast('Ticket supprimé');
      } catch (e) {
        toast(errMsg(e), true);
      }
      break;
    }
    case 'bon': {
      const t = tk(S.modal.id);
      try {
        await DL.save({ filename: `Bon-depot-${t.num}.html`, data: bonHtml(t) });
        toast('Bon enregistré : ouvrez-le pour l’imprimer');
      } catch (e) {
        if (e && e.code !== 'declined') toast('Téléchargement impossible ici.', true);
      }
      return;
    }
    case 'cl-open': {
      const k = S.clients.find((x) => x.id === v);
      S.modal = {
        k: 'client',
        e: k ? clone(k) : { id: '', nom: '', tel: '', quartier: '', repere: '', type: 'Particulier' },
      };
      break;
    }
    case 'cl-type':
      S.modal.e.type = v;
      break;
    case 'cl-save': {
      const e = S.modal.e;
      if (!e.nom.trim()) {
        toast('Écrivez le nom du client.', true);
        return;
      }
      const k = Object.assign({ ts: Date.now() }, e, {
        id: e.id || uid(),
        code: e.code || nextCode(),
        nom: e.nom.trim(),
      });
      try {
        await put('clients', k);
        const snapC = (x) => ({ id: k.id, code: k.code || '', nom: k.nom, tel: k.tel || '', quartier: k.quartier || '', repere: k.repere || '' });
        for (const t of S.tickets.filter((x) => x.client?.id === k.id)) {
          const n = snapC(k);
          if (JSON.stringify(n) !== JSON.stringify(t.client)) await put('tickets', { ...t, client: n });
        }
        S.modal = null;
        toast('Client enregistré');
      } catch (er) {
        toast(errMsg(er), true);
      }
      break;
    }
    case 'cl-depot': {
      const k = S.clients.find((x) => x.id === S.modal.e.id);
      S.draft = newDraft();
      S.draft.client = k;
      S.draft.step = 1;
      S.modal = null;
      S.view = 'depot';
      break;
    }
    case 'ask-del-c':
      S.modal = {
        k: 'confirm',
        title: 'Supprimer ce client ?',
        text: `${S.modal.e.nom} sera retiré de la liste.`,
        ok: 'del-c',
        okl: 'Oui, supprimer',
        v: S.modal.e.id,
        back: S.modal,
      };
      break;
    case 'del-c':
      S.modal = null;
      try {
        await del('clients', v);
      } catch (e) {
        toast(errMsg(e), true);
      }
      break;
    case 'nd-mode':
      S.nd.mode = v;
      break;
    case 'add-dep': {
      const m = num(S.nd.m);
      if (m <= 0) {
        toast('Écrivez le montant de la dépense.', true);
        return;
      }
      const d = {
        id: uid(),
        date: S.day,
        cat: S.nd.cat,
        desc: S.nd.desc.trim(),
        m,
        mode: S.nd.mode,
        par: who(),
        ts: Date.now(),
      };
      try {
        await put('depenses', d);
        S.nd = { cat: S.nd.cat, desc: '', m: '', mode: S.nd.mode };
        toast('Dépense ajoutée');
      } catch (e) {
        toast(errMsg(e), true);
      }
      break;
    }
    case 'ask-del-d': {
      const d = S.deps.find((x) => x.id === v);
      S.modal = {
        k: 'confirm',
        title: 'Supprimer cette dépense ?',
        text: `${d.cat} · ${fmt(d.m)}`,
        ok: 'del-d',
        okl: 'Oui, supprimer',
        v,
      };
      break;
    }
    case 'del-d':
      S.modal = null;
      try {
        await del('depenses', v);
      } catch (e) {
        toast(errMsg(e), true);
      }
      break;
    case 'sel':
      S.menu = S.menu === v ? null : v;
      S.cal = null;
      break;
    case 'nd-cat':
      S.nd.cat = v;
      S.menu = null;
      break;
    case 'e-role': {
      const [i, r] = v.split('|');
      S.ed.equipe[+i].role = r === 'gerant' ? 'gerant' : 'employe';
      S.menu = null;
      $('#eq').innerHTML = eqHtml();
      return;
    }
    case 'cal':
      S.cal = S.cal ? null : S.day.slice(0, 7);
      S.menu = null;
      break;
    case 'cal-m': {
      const [y, m] = S.cal.split('-').map(Number);
      const ym = iso(new Date(y, m - 1 + +v, 15)).slice(0, 7);
      if (ym <= today().slice(0, 7)) S.cal = ym;
      break;
    }
    case 'cal-pick':
      if (v > today()) break;
      S.day = v;
      S.cx = null;
      S.cal = null;
      break;
    case 'cal-today':
      S.day = today();
      S.cx = null;
      S.cal = null;
      break;
    case 'day-prev':
    case 'day-next': {
      const d = addDays(S.day, a === 'day-next' ? 1 : -1);
      if (d > today()) break;
      S.day = d;
      S.cx = null;
      break;
    }
    case 'day-today':
      S.day = today();
      S.cx = null;
      break;
    case 'month':
      S.showMonth = true;
      break;
    case 'save-cx': {
      const o = {
        date: S.day,
        fond: S.cx.fond === '' ? '' : num(S.cx.fond),
        compte: S.cx.compte === '' ? '' : num(S.cx.compte),
        par: who(),
      };
      S.caisse[S.day] = o;
      try {
        if (DB) await DB.collection('caisse').doc(S.day).set(o);
        toast('Caisse enregistrée');
      } catch (e) {
        toast(errMsg(e), true);
      }
      break;
    }
    case 'e-add':
      S.ed.equipe.push({ nom: '', role: 'employe', salt: '', hash: '', code: '', off: false });
      $('#eq').innerHTML = eqHtml();
      return;
    case 'e-rm':
      S.ed.equipe.splice(+v, 1);
      $('#eq').innerHTML = eqHtml();
      return;
    case 'e-off':
      S.ed.equipe[+v].off = !S.ed.equipe[+v].off;
      $('#eq').innerHTML = eqHtml();
      return;
    case 't-add':
      S.ed.tarifs.push({ a: '', p: 0 });
      $('#tar').innerHTML = tarHtml();
      return;
    case 't-rm':
      S.ed.tarifs.splice(+v, 1);
      $('#tar').innerHTML = tarHtml();
      return;
    case 'save-cfg': {
      const e = S.ed,
        split = (x) =>
          String(x || '')
            .split(',')
            .map((y) => y.trim())
            .filter(Boolean);

      /* L'équipe d'abord : un nom, un rôle, et un code transformé en empreinte. */
      const equipe = [];
      for (const m of e.equipe) {
        const nom = String(m.nom || '').trim();
        if (!nom) continue;
        const code = digits(m.code || '');
        if (code && code.length !== 4) {
          toast('Le code de ' + nom + ' doit avoir 4 chiffres.', true);
          return;
        }
        if (code && !canHash()) {
          toast('Ouvrez l’application par son adresse https pour enregistrer un code.', true);
          return;
        }
        let salt = m.salt || '',
          hash = m.hash || '';
        if (m.off && !code) {
          salt = '';
          hash = '';
        }
        if (code) {
          salt = newSalt();
          hash = await hashCode(code, salt);
        }
        equipe.push({ nom, role: m.role === 'gerant' ? 'gerant' : 'employe', salt, hash });
      }
      if (!equipe.length) equipe.push({ nom: 'Gérant', role: 'gerant', salt: '', hash: '' });

      const o = {
        nom: e.nom || 'RK GROUP',
        slogan: e.slogan || '',
        adresse: e.adresse || '',
        tel: e.tel || '',
        tarifs: e.tarifs.filter((t) => String(t.a).trim()).map((t) => ({ a: String(t.a).trim(), p: num(t.p) })),
        dNorm: num(e.dNorm),
        dExp: num(e.dExp),
        pExp: num(e.pExp),
        fRam: num(e.fRam),
        fLiv: num(e.fLiv),
        jab: num(e.jab) || 30,
        start: num(e.start) || 1000,
        equipe,
        modes: split(e.modesTxt).length ? split(e.modesTxt) : ['Espèces'],
      };
      S.cfg = o;
      S.ed = null;

      /* La session suit : si la personne connectée a été retirée ou a changé de rôle,
         on recale, et on redemande la connexion si elle n'existe plus. */
      const moi = equipe.find((m) => m.nom === who());
      S.user = moi ? { nom: moi.nom, role: moi.role } : null;
      if (!S.user) {
        S.login = { sel: null, why: 'Votre nom n’est plus dans l’équipe. Reconnectez-vous.' };
        S.modal = { k: 'login' };
        S.view = 'accueil';
      }
      try {
        if (DB) await DB.doc('config/main').set(o);
        toast('Réglages enregistrés');
      } catch (er) {
        toast(errMsg(er), true);
      }
      break;
    }
    /* données d'essai */
    case 'ask-demo-add':
      S.modal = {
        k: 'confirm',
        title: 'Ajouter des données d’essai ?',
        text: 'Des clients, des tickets et des dépenses inventés seront ajoutés pour vous entraîner. Ils sont marqués et pourront être retirés d’un seul bouton.',
        ok: 'demo-add',
        okl: 'Oui, ajouter',
        v: '',
      };
      break;
    case 'demo-add': {
      S.modal = null;
      try {
        toast('Création des données d’essai…');
        const d = donneesDemo({
          cfg,
          today,
          addDays,
          uid,
          premierNum: nextNum(),
          premierCode: Math.max(0, ...S.clients.map((k) => parseInt(digits(k.code), 10) || 0)) + 1,
        });
        for (const k of d.clients) await put('clients', k);
        for (const t of d.tickets) await put('tickets', t);
        for (const x of d.depenses) await put('depenses', x);
        for (const c0 of d.caisse) {
          S.caisse[c0.date] = c0;
          if (DB) await DB.collection('caisse').doc(c0.date).set(c0);
        }
        S.cx = null;
        toast(d.tickets.length + ' tickets et ' + d.clients.length + ' clients d’essai ajoutés');
      } catch (e) {
        toast(errMsg(e), true);
      }
      break;
    }
    case 'ask-demo-rm':
      S.modal = {
        k: 'confirm',
        title: 'Retirer les données d’essai ?',
        text: 'Seuls les clients, tickets et dépenses inventés seront effacés. Vos vraies données ne sont pas touchées.',
        ok: 'demo-rm',
        okl: 'Oui, retirer',
        v: '',
      };
      break;
    case 'demo-rm': {
      S.modal = null;
      try {
        for (const t of S.tickets.filter((x) => x.demo)) await del('tickets', t.id);
        for (const k of S.clients.filter((x) => x.demo)) await del('clients', k.id);
        for (const x of S.deps.filter((y) => y.demo)) await del('depenses', x.id);
        for (const [jour, o] of Object.entries(S.caisse)) {
          if (!o || !o.demo) continue;
          delete S.caisse[jour];
          if (DB) await DB.collection('caisse').doc(jour).delete();
        }
        S.cx = null;
        toast('Données d’essai retirées');
      } catch (e) {
        toast(errMsg(e), true);
      }
      break;
    }
    case 'exp':
      return exportCsv(v);
    case 'backup': {
      try {
        toast('Préparation de la sauvegarde…');
        const data = await STORE.backup();
        await DL.save({ filename: `RK-sauvegarde-${today()}.json`, data });
        toast('Sauvegarde téléchargée');
      } catch (e) {
        toast('Sauvegarde impossible.', true);
      }
      return;
    }
    case 'restore-ok': {
      const d = S.pendingRestore;
      S.pendingRestore = null;
      S.modal = null;
      try {
        await STORE.restore(d);
        S.purl = {};
        S.draft = null;
        S.ed = null;
        toast('Sauvegarde restaurée');
      } catch (e) {
        toast('Fichier de sauvegarde invalide.', true);
      }
      break;
    }
  }
  render(true);
}
document.addEventListener('click', (e) => {
  dernierGeste = Date.now();
  /* Un clic en dehors d'un panneau le referme, comme le faisaient les
     contrôles du navigateur. */
  if ((S.menu || S.cal) && !e.target.closest('.sel')) {
    S.menu = null;
    S.cal = null;
    if (!e.target.closest('[data-a]')) render(true);
  }
  if (e.target.id === 'ov') {
    if (['done', 'login'].includes(S.modal?.k)) return;
    S.modal = S.modal?.back || null;
    render(true);
    return;
  }
  const el = e.target.closest('[data-a]');
  if (!el) return;
  e.preventDefault();
  act(el.dataset.a, el.dataset.v);
});
document.addEventListener('keydown', (e) => {
  /* Une ligne de tableau cliquable doit aussi s'activer au clavier. */
  if ((e.key === 'Enter' || e.key === ' ') && !S.modal) {
    const el = e.target.closest && e.target.closest('tr[data-a]');
    if (el) {
      e.preventDefault();
      act(el.dataset.a, el.dataset.v);
      return;
    }
  }
  if (e.key === 'Tab' && S.modal) {
    const els = [...$('#ov').querySelectorAll('button:not([disabled]),a[href],input,select,textarea,[tabindex="0"]')];
    if (els.length) {
      const f = els[0], l = els[els.length - 1];
      if (e.shiftKey && document.activeElement === f) { e.preventDefault(); l.focus(); }
      else if (!e.shiftKey && document.activeElement === l) { e.preventDefault(); f.focus(); }
    }
  }
  const surClavier = S.modal && S.modal.k === 'login' && S.login && (S.login.sel != null || /^code/.test(S.login.etape || ''));
  if (surClavier && /^[0-9]$/.test(e.key)) { act('pin', e.key); return; }
  if (surClavier && e.key === 'Backspace') { act('pin', 'c'); return; }
  if ((S.menu || S.cal) && !S.modal && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    const items = [...document.querySelectorAll('.sel.open .selmenu button, .sel.open .calgrid button:not(:disabled)')];
    if (items.length) {
      e.preventDefault();
      const i = items.indexOf(document.activeElement);
      const pas = e.key === 'ArrowDown' ? 1 : -1;
      items[i < 0 ? (pas > 0 ? 0 : items.length - 1) : (i + pas + items.length) % items.length].focus();
      return;
    }
  }
  if (e.key === 'Escape' && (S.menu || S.cal) && !S.modal) {
    S.menu = null;
    S.cal = null;
    render(true);
    return;
  }
  if (e.key === 'Escape' && S.modal && !['done', 'login'].includes(S.modal.k)) {
    S.modal = S.modal.back || null;
    render(true);
  }
});
document.addEventListener('input', (e) => {
  dernierGeste = Date.now();
  const t = e.target,
    d = t.dataset;
  if (d.d) {
    const [p, k] = d.d.split('.');
    if (k) S.draft[p][k] = t.value;
    else S.draft[p] = t.type === 'number' ? num(t.value) : t.value;
    updDraftUi();
    return;
  }
  if (d.li != null) {
    S.draft.lines[+d.li][d.lk] = t.value;
    return;
  }
  if (d.s) {
    S.ed[d.s] = t.value;
    return;
  }
  if (d.ti != null) {
    S.ed.tarifs[+d.ti][d.tk] = d.tk === 'p' ? num(t.value) : t.value;
    return;
  }
  if (d.ei != null) {
    S.ed.equipe[+d.ei][d.ek] = d.ek === 'code' ? digits(t.value).slice(0, 4) : t.value;
    return;
  }
  if (d.ce) {
    S.modal.e[d.ce] = t.value;
    return;
  }
  if (d.x === 'setup-nom') {
    S.login.nom = t.value;
    const b = document.querySelector('[data-a="setup-next"]');
    if (b) b.disabled = !t.value.trim();
    return;
  }
  if (d.x === 'q') {
    S.q = t.value;
    $('#list').innerHTML = listHtml();
    return;
  }
  if (d.x === 'rq') {
    S.ret.q = t.value;
    $('#rlist').innerHTML = rlist();
    return;
  }
  if (d.x === 'ramt') {
    S.ret.amt = num(t.value);
    const o = tk(S.ret.id);
    if (o) $('#retbtn').innerHTML = retBtn(o);
    return;
  }
  if (d.x === 'cq') {
    if (S.view === 'depot') {
      S.draft.cq = t.value;
      $('#cres').innerHTML = cresHtml();
    } else {
      S.cq = t.value;
      $('#clist').innerHTML = clist(cfilter());
    }
    return;
  }
  if (d.x === 'fond' || d.x === 'compte') {
    S.cx[d.x] = t.value;
    $('#ctl').innerHTML = ctlHtml();
    return;
  }
  if (d.x === 'nd') {
    S.nd[d.k] = t.value;
    return;
  }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.restore) {
    const f = t.files && t.files[0];
    t.value = '';
    if (f)
      f.text().then((txt) => {
        let d;
        try {
          d = JSON.parse(txt);
          if (d.app !== 'rk-pressing') throw 0;
        } catch (er) {
          toast('Ce fichier n’est pas une sauvegarde RK GROUP.', true);
          return;
        }
        S.pendingRestore = d;
        S.modal = {
          k: 'confirm',
          title: 'Restaurer cette sauvegarde ?',
          text: `Sauvegarde du ${frDate(String(d.exportedAt || '').slice(0, 10))}. Toutes les données actuelles de cette tablette seront remplacées.`,
          ok: 'restore-ok',
          okl: 'Oui, remplacer',
          v: '',
        };
        render(true);
      });
    return;
  }
  if (t.dataset.ph) {
    const [w, li] = t.dataset.ph.split(':');
    const files = [...(t.files || [])];
    t.value = '';
    addPhotos(w, +li, files);
    return;
  }
  if (t.dataset.x === 'nd') S.nd[t.dataset.k] = t.value;
});
document.addEventListener('focusout', () =>
  setTimeout(() => {
    if (S.pending) render();
  }, 50),
);

/* ---------- démarrage ---------- */
let connexionDemandee = false;
function demandeConnexion() {
  if (connexionDemandee || !S.loaded || S.user) return;
  connexionDemandee = true;
  S.login = { sel: null };
  S.modal = { k: 'login' };
}

/* Ancienne version : l'équipe était une simple liste de prénoms et le code gérant
   était enregistré en clair. On convertit une fois pour toutes : la première
   personne devient gérante et reçoit l'ancien code, sous forme d'empreinte. */
let migre = false;
async function migreEquipe() {
  if (migre || !S.cfg) return;
  const brut = S.cfg.equipe || [];
  const vieuxCode = typeof S.cfg.pin === 'string' ? S.cfg.pin.replace(/\D/g, '') : '';
  if (!brut.some((m) => typeof m === 'string') && !('pin' in S.cfg)) return;
  migre = true;
  try {
    const liste = brut.map(member).filter((m) => m.nom);
    if (liste.length && !liste.some((m) => m.role === 'gerant')) liste[0].role = 'gerant';
    if (vieuxCode.length === 4) {
      const g = liste.find((m) => m.role === 'gerant');
      if (g && !g.hash) {
        g.salt = newSalt();
        g.hash = await hashCode(vieuxCode, g.salt);
      }
    }
    const next = { ...S.cfg, equipe: liste };
    delete next.pin;
    S.cfg = next;
    if (DB) await DB.doc('config/main').set(next);
  } catch (e) {
    migre = false;
  }
}
async function boot() {
  render(true);
  try {
    STORE = await openStore();
  } catch (e) {
    S.dberr = 'idb';
    S.loaded = true;
    render(true);
    return;
  }
  DB = STORE.db;
  AS = STORE.assets;
  DL = STORE.downloads;
  try {
    const b = await (await fetch('assets/logo.png')).blob();
    LOGO_DATA = await new Promise((r) => {
      const f = new FileReader();
      f.onload = () => r(f.result);
      f.readAsDataURL(b);
    });
  } catch (e) {}
  try {
    navigator.storage && navigator.storage.persist && navigator.storage.persist();
  } catch (e) {}
  const cur = await DB.doc('config/main').get();
  if (!cur.exists) await DB.doc('config/main').set(DEFAULT_CONFIG);
  let ready = { c: 0, t: 0 };
  const mark = (k) => {
    if (k) {
      ready[k] = 1;
      if (ready.c && ready.t) S.loaded = true;
    }
    if (ready.c) demandeConnexion();
    render();
  };
  const fail = (e) => {
    S.dberr = (e && e.code) || 'x';
    S.loaded = true;
    render();
  };
  DB.doc('config/main').onSnapshot((s) => {
    S.cfg = s.exists ? s.data() : null;
    migreEquipe();
    mark('c');
  }, fail);
  DB.collection('tickets')
    .orderBy('ts', 'desc')
    .onSnapshot((s) => {
      S.tickets = s.docs.map((d) => ({ ...d.data(), id: d.id }));
      mark('t');
    }, fail);
  DB.collection('clients').onSnapshot((s) => {
    S.clients = s.docs.map((d) => ({ ...d.data(), id: d.id }));
    mark();
  }, fail);
  DB.collection('depenses')
    .orderBy('date', 'desc')
    .onSnapshot((s) => {
      S.deps = s.docs.map((d) => ({ ...d.data(), id: d.id }));
      mark();
    }, fail);
  DB.collection('caisse')
    .orderBy('date', 'desc')
    .limit(400)
    .onSnapshot((s) => {
      S.caisse = {};
      s.docs.forEach((d) => (S.caisse[d.id] = d.data()));
      mark();
    }, fail);
}
/* Mise à jour de l'application.
   On demande au navigateur de vérifier s'il existe une nouvelle version au
   démarrage, puis chaque fois qu'on revient sur l'application. Quand une
   nouvelle version prend la main, on recharge l'écran — sauf si un dépôt est
   en cours de saisie : on ne fait pas disparaître le travail d'un employé. */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const avaitDeja = !!navigator.serviceWorker.controller;
  let rechargement = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!avaitDeja || rechargement) return;
    const saisieEnCours = S.draft && (S.draft.lines.length || S.draft.client || S.draft.newc);
    if (saisieEnCours) {
      toast('Nouvelle version prête : elle s’installera à la prochaine ouverture.');
      return;
    }
    rechargement = true;
    location.reload();
  });
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('sw.js');
      reg.update();
      setInterval(() => reg.update(), 30 * 60e3);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update();
      });
    } catch (e) {}
  });
}
boot();

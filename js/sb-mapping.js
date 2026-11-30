/*
 * Traduction entre les documents de l'application et les lignes de la base.
 *
 * L'application manipule des documents repérés par un chemin, par exemple
 * « tickets/k3m9x1 » ou « caisse/2026-11-30 ». Supabase, lui, a des tables et
 * des colonnes. Ce fichier ne fait que passer de l'un à l'autre.
 *
 * Il ne contient aucun appel réseau, aucune écriture : c'est volontaire, cela
 * permet de le vérifier tout seul, sans base de données (voir les tests).
 *
 * Deux pièges traités ici :
 *   - PostgreSQL refuse '' dans une colonne de type date : l'application écrit
 *     dPret: '' quand le ticket n'est pas prêt, il faut traduire par NULL ;
 *   - « desc » est un mot réservé en SQL : la colonne s'appelle « descr ».
 */

/** Les collections connues, et la colonne qui sert de clef. */
export const TABLES = {
  clients: { table: 'clients', clef: 'id' },
  tickets: { table: 'tickets', clef: 'id' },
  depenses: { table: 'depenses', clef: 'id' },
  caisse: { table: 'caisse', clef: 'date' },
  config: { table: 'reglages', clef: null }, // une seule ligne par boutique
};

/** « tickets/abc » → { collection: 'tickets', id: 'abc' } */
export function decoupe(chemin) {
  const bouts = String(chemin || '').split('/');
  if (bouts.length !== 2 || !bouts[0] || !bouts[1]) return null;
  if (!TABLES[bouts[0]]) return null;
  return { collection: bouts[0], id: bouts[1] };
}

const vide = (v) => v === '' || v === undefined || v === null;
const dateOuNull = (v) => (vide(v) ? null : v);
const nombreOuNull = (v) => (vide(v) ? null : Number(v));
const texte = (v) => (v === null || v === undefined ? '' : v);

/* ------------------------------------------------------------------ aller ---
   Du document de l'application vers la ligne de la base. */
const VERS_BASE = {
  clients: (d) => ({
    id: d.id,
    code: texte(d.code),
    nom: texte(d.nom),
    tel: texte(d.tel),
    quartier: texte(d.quartier),
    repere: texte(d.repere),
    type: texte(d.type),
    ts: d.ts ?? null,
    demo: !!d.demo,
  }),
  tickets: (d) => ({
    id: d.id,
    num: Number(d.num) || 0,
    date: dateOuNull(d.date),
    prevu: dateOuNull(d.prevu),
    client: d.client || {},
    lines: d.lines || [],
    pay: d.pay || [],
    express: !!d.express,
    ram: !!d.ram,
    liv: !!d.liv,
    remise: Number(d.remise) || 0,
    sous: Number(d.sous) || 0,
    exp: Number(d.exp) || 0,
    frais: Number(d.frais) || 0,
    total: Number(d.total) || 0,
    statut: d.statut || 'encours',
    d_pret: dateOuNull(d.dPret),
    d_livre: dateOuNull(d.dLivre),
    par: texte(d.par),
    obs: texte(d.obs),
    ts: d.ts ?? null,
    demo: !!d.demo,
  }),
  depenses: (d) => ({
    id: d.id,
    date: dateOuNull(d.date),
    cat: texte(d.cat),
    descr: texte(d.desc),
    m: Number(d.m) || 0,
    mode: texte(d.mode),
    par: texte(d.par),
    ts: d.ts ?? null,
    demo: !!d.demo,
  }),
  caisse: (d) => ({
    date: dateOuNull(d.date),
    fond: nombreOuNull(d.fond),
    compte: nombreOuNull(d.compte),
    par: texte(d.par),
    demo: !!d.demo,
  }),
  config: (d) => ({ data: d }),
};

/* ------------------------------------------------------------------ retour ---
   De la ligne de la base vers le document de l'application. */
const VERS_APP = {
  clients: (r) => ({
    id: r.id,
    code: texte(r.code),
    nom: texte(r.nom),
    tel: texte(r.tel),
    quartier: texte(r.quartier),
    repere: texte(r.repere),
    type: texte(r.type),
    ts: r.ts ?? 0,
    ...(r.demo ? { demo: true } : {}),
  }),
  tickets: (r) => ({
    id: r.id,
    num: r.num,
    date: texte(r.date),
    prevu: texte(r.prevu),
    client: r.client || {},
    lines: r.lines || [],
    pay: r.pay || [],
    express: !!r.express,
    ram: !!r.ram,
    liv: !!r.liv,
    remise: r.remise ?? 0,
    sous: r.sous ?? 0,
    exp: r.exp ?? 0,
    frais: r.frais ?? 0,
    total: r.total ?? 0,
    statut: r.statut || 'encours',
    dPret: texte(r.d_pret),
    dLivre: texte(r.d_livre),
    par: texte(r.par),
    obs: texte(r.obs),
    ts: r.ts ?? 0,
    ...(r.demo ? { demo: true } : {}),
  }),
  depenses: (r) => ({
    id: r.id,
    date: texte(r.date),
    cat: texte(r.cat),
    desc: texte(r.descr),
    m: r.m ?? 0,
    mode: texte(r.mode),
    par: texte(r.par),
    ts: r.ts ?? 0,
    ...(r.demo ? { demo: true } : {}),
  }),
  caisse: (r) => ({
    date: texte(r.date),
    fond: r.fond === null || r.fond === undefined ? '' : r.fond,
    compte: r.compte === null || r.compte === undefined ? '' : r.compte,
    par: texte(r.par),
    ...(r.demo ? { demo: true } : {}),
  }),
  config: (r) => r.data || {},
};

/** Document de l'application → ligne prête à être envoyée. */
export function versBase(collection, doc) {
  const f = VERS_BASE[collection];
  if (!f) throw new Error('collection inconnue : ' + collection);
  return f(doc || {});
}

/** Ligne reçue de la base → document de l'application. */
export function versApp(collection, ligne) {
  const f = VERS_APP[collection];
  if (!f) throw new Error('collection inconnue : ' + collection);
  return f(ligne || {});
}

/** Le chemin d'une ligne reçue, pour la ranger dans le cache local. */
export function cheminDe(collection, ligne) {
  if (collection === 'config') return 'config/main';
  const clef = TABLES[collection].clef;
  return collection + '/' + ligne[clef];
}

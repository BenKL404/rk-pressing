/* Vérifie la traduction entre les documents de l'application et les lignes de
   la base, dans les deux sens, sans toucher à Supabase. */
import { decoupe, versApp, versBase, cheminDe, TABLES } from '../../js/sb-mapping.js';

let mauvais = 0;
const essai = (nom, ok, detail = '') => {
  if (!ok) mauvais++;
  console.log((ok ? 'OK    ' : 'ECHEC ') + nom + (detail ? ' — ' + detail : ''));
};
const pareil = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ---------------------------------------------------------------- chemins */
essai('chemin ticket', pareil(decoupe('tickets/k3m9'), { collection: 'tickets', id: 'k3m9' }));
essai('chemin caisse (la clef est la date)', pareil(decoupe('caisse/2026-11-30'), { collection: 'caisse', id: '2026-11-30' }));
essai('chemin reglages', pareil(decoupe('config/main'), { collection: 'config', id: 'main' }));
essai('collection inconnue refusee', decoupe('secrets/42') === null);
essai('chemin mal forme refuse', decoupe('tickets') === null && decoupe('') === null);

/* ------------------------------------------------- aller-retour d'un ticket */
const ticket = {
  id: 'k3m9x1',
  num: 1007,
  date: '2026-11-30',
  prevu: '2026-12-03',
  client: { id: 'c1', code: 'CL001', nom: 'Kossi Adjovi', tel: '90112233', quartier: 'Be', repere: '' },
  lines: [{ a: 'Chemise', p: 500, q: 3, c: 'blanches', e: 'Tache', ph: ['p1'] }],
  pay: [{ d: '2026-11-30', m: 750, mode: 'Especes', k: 'avance' }],
  express: false,
  ram: false,
  liv: true,
  remise: 0,
  sous: 1500,
  exp: 0,
  frais: 0,
  total: 1500,
  statut: 'encours',
  dPret: '',
  dLivre: '',
  par: 'Ama',
  obs: 'mariage samedi',
  ts: 1764500000000,
};
const ligne = versBase('tickets', ticket);
essai('ticket : dPret vide devient NULL', ligne.d_pret === null, 'PostgreSQL refuse la chaine vide dans une colonne date');
essai('ticket : dLivre vide devient NULL', ligne.d_livre === null);
essai('ticket : colonnes SQL en minuscules_souligne', 'd_pret' in ligne && !('dPret' in ligne));
essai('ticket : aller-retour sans perte', pareil(versApp('tickets', ligne), ticket),
  pareil(versApp('tickets', ligne), ticket) ? '' : JSON.stringify(versApp('tickets', ligne)));

const rendu = { ...ticket, statut: 'livre', dPret: '2026-12-02', dLivre: '2026-12-03' };
const ligneRendue = versBase('tickets', rendu);
essai('ticket rendu : les dates passent telles quelles', ligneRendue.d_pret === '2026-12-02' && ligneRendue.d_livre === '2026-12-03');
essai('ticket rendu : aller-retour sans perte', pareil(versApp('tickets', ligneRendue), rendu));

/* --------------------------------------------------------------- depenses */
const depense = { id: 'd1', date: '2026-11-30', cat: 'Produits', desc: 'Lessive 10 kg', m: 1200, mode: 'Especes', par: 'Ama', ts: 1764500000000 };
const ligneDep = versBase('depenses', depense);
essai('depense : desc devient descr', ligneDep.descr === 'Lessive 10 kg' && !('desc' in ligneDep), 'desc est un mot reserve en SQL');
essai('depense : aller-retour sans perte', pareil(versApp('depenses', ligneDep), depense));

/* ----------------------------------------------------------------- caisse */
const caisseVide = { date: '2026-11-30', fond: '', compte: '', par: 'Bernard' };
const ligneCaisse = versBase('caisse', caisseVide);
essai('caisse : montant non saisi devient NULL', ligneCaisse.fond === null && ligneCaisse.compte === null);
essai('caisse : NULL redevient une case vide', pareil(versApp('caisse', ligneCaisse), caisseVide));
const caissePleine = { date: '2026-11-30', fond: 5000, compte: 7250, par: 'Bernard' };
essai('caisse : aller-retour avec montants', pareil(versApp('caisse', versBase('caisse', caissePleine)), caissePleine));

/* ---------------------------------------------------------------- clients */
const client = { id: 'c1', code: 'CL001', nom: 'Ama Dossou', tel: '91445566', quartier: 'Be', repere: '', type: 'Particulier', ts: 1764500000000 };
essai('client : aller-retour sans perte', pareil(versApp('clients', versBase('clients', client)), client));

const clientDemo = { ...client, demo: true };
essai('client d essai : la marque demo est conservee', versApp('clients', versBase('clients', clientDemo)).demo === true);
essai('client normal : pas de marque demo ajoutee', !('demo' in versApp('clients', versBase('clients', client))));

/* --------------------------------------------------------------- reglages */
const reglages = { nom: 'RK GROUP', tarifs: [{ a: 'Chemise', p: 500 }], equipe: [{ nom: 'Bernard', role: 'gerant', salt: 'ab', hash: 'cd' }] };
essai('reglages : ranges tels quels en JSON', pareil(versBase('config', reglages).data, reglages));
essai('reglages : aller-retour sans perte', pareil(versApp('config', versBase('config', reglages)), reglages));

/* ------------------------------------------------------- chemin d'une ligne */
essai('chemin deduit d un ticket', cheminDe('tickets', ligne) === 'tickets/k3m9x1');
essai('chemin deduit d une caisse', cheminDe('caisse', ligneCaisse) === 'caisse/2026-11-30');
essai('chemin deduit des reglages', cheminDe('config', { data: {} }) === 'config/main');

/* ------------------------------------------------------------ robustesse */
essai('document vide accepte', typeof versBase('tickets', {}) === 'object');
essai('ligne vide acceptee', typeof versApp('tickets', {}) === 'object');
try {
  versBase('inconnue', {});
  essai('collection inconnue signalee', false);
} catch (e) {
  essai('collection inconnue signalee', /inconnue/.test(e.message));
}
essai('toutes les collections sont couvertes', ['clients', 'tickets', 'depenses', 'caisse', 'config'].every((c) => TABLES[c]));

console.log('\n' + (mauvais ? mauvais + ' probleme(s)' : 'traduction verifiee dans les deux sens'));
process.exit(mauvais ? 1 : 0);

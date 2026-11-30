/* Fait passer de vrais documents de l'application par la vraie base, puis les
   relit. C'est la seule façon de prouver que la traduction (js/sb-mapping.js)
   et le schéma (supabase/01-schema.sql) s'accordent : noms de colonnes, types,
   valeurs nulles. Les deux ont été écrits séparément, rien ne garantit a
   priori qu'ils se comprennent. */
import { execFileSync } from 'node:child_process';
import { versApp, versBase, TABLES } from '../../js/sb-mapping.js';

const GERANT = '11111111-1111-1111-1111-111111111111';

function sql(requete) {
  return execFileSync('docker', ['exec', '-i', process.env.RK_CONTENEUR || 'rk-pg', 'psql', '-U', 'postgres', '-d', 'rk', '-tA', '-q', '-v', 'ON_ERROR_STOP=1', '-c', requete], {
    encoding: 'utf8',
  }).trim();
}

const litteral = (v) => {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'object') return "'" + JSON.stringify(v).replace(/'/g, "''") + "'::jsonb";
  return "'" + String(v).replace(/'/g, "''") + "'";
};

let mauvais = 0;
const essai = (nom, ok, detail = '') => {
  if (!ok) mauvais++;
  console.log((ok ? 'OK    ' : 'ECHEC ') + nom + (detail ? '\n        ' + detail : ''));
};

function allerRetour(collection, doc) {
  const { table, clef } = TABLES[collection];
  const ligne = versBase(collection, doc);
  const colonnes = Object.keys(ligne);
  const valeurs = colonnes.map((c) => litteral(ligne[c]));
  const maj = colonnes.filter((c) => c !== clef).map((c) => `${c} = excluded.${c}`).join(', ');
  const conflit = collection === 'config' ? 'pressing_id' : `pressing_id, ${clef}`;

  sql(
    `set role authenticated; set "test.utilisateur" = '${GERANT}';
     insert into public.${table} (${colonnes.join(', ')}) values (${valeurs.join(', ')})
     on conflict (${conflit}) do update set ${maj};`,
  );

  const brut = sql(
    `set role authenticated; set "test.utilisateur" = '${GERANT}';
     select to_jsonb(t) from public.${table} t where ${
       collection === 'config' ? 'true' : `t.${clef} = ${litteral(ligne[clef])}`
     } limit 1;`,
  );
  /* psql peut faire précéder le résultat de lignes de service : on ne garde
     que la dernière, celle du select. */
  const derniere = brut.split('\n').filter((l) => l.trim().startsWith('{')).pop();
  return versApp(collection, JSON.parse(derniere));
}

/* PostgreSQL range les clefs d'un jsonb dans son propre ordre : comparer deux
   JSON.stringify ne vaut rien ici. On compare donc le contenu, pas l'ordre. */
const range = (v) =>
  Array.isArray(v) ? v.map(range)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, range(v[k])]))
  : v;
const pareil = (a, b) => JSON.stringify(range(a)) === JSON.stringify(range(b));
const diff = (a, b) => {
  const out = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (JSON.stringify(range(a[k])) !== JSON.stringify(range(b[k]))) out.push(`${k}: ${JSON.stringify(a[k])} ≠ ${JSON.stringify(b[k])}`);
  }
  return out.join(' | ');
};

/* --------------------------------------------------------------- documents */
const ticket = {
  id: 'bout-1',
  num: 7001,
  date: '2026-11-30',
  prevu: '2026-12-03',
  client: { id: 'c1', code: 'CL001', nom: "Kossi d'Adjovi", tel: '90112233', quartier: 'Bè', repere: '' },
  lines: [{ a: 'Chemise', p: 500, q: 3, c: "l'été", e: 'Tache', ph: ['p1', 'p2'] }],
  pay: [{ d: '2026-11-30', m: 750, mode: 'Espèces', k: 'avance' }],
  express: false, ram: false, liv: true, remise: 0,
  sous: 1500, exp: 0, frais: 0, total: 1500,
  statut: 'encours', dPret: '', dLivre: '', par: 'Ama', obs: "mariage samedi, ne pas amidonner", ts: 1764500000000,
};
const ticketRendu = { ...ticket, id: 'bout-2', num: 7002, statut: 'livre', dPret: '2026-12-02', dLivre: '2026-12-03' };
const client = { id: 'bout-c', code: 'CL099', nom: 'Afi Agbéko', tel: '93102030', quartier: 'Nyékonakpoè', repere: "en face de l'école", type: 'Particulier', ts: 1764500000000 };
const depense = { id: 'bout-d', date: '2026-11-30', cat: 'Produits (lessive, détachant, solvant)', desc: "Lessive 10 kg", m: 1200, mode: 'Espèces', par: 'Ama', ts: 1764500000000 };
const caisseVide = { date: '2026-11-29', fond: '', compte: '', par: 'Bernard' };
const caissePleine = { date: '2026-11-28', fond: 5000, compte: 7250, par: 'Bernard' };
const reglages = { nom: 'RK GROUP', tarifs: [{ a: 'Chemise', p: 500 }], equipe: [{ nom: 'Bernard', role: 'gerant', salt: 'ab12', hash: 'cd34' }], pExp: 50 };

for (const [nom, collection, doc] of [
  ['ticket en cours', 'tickets', ticket],
  ['ticket rendu', 'tickets', ticketRendu],
  ['client', 'clients', client],
  ['dépense', 'depenses', depense],
  ['caisse non comptée', 'caisse', caisseVide],
  ['caisse comptée', 'caisse', caissePleine],
  ['réglages', 'config', reglages],
]) {
  try {
    const retour = allerRetour(collection, doc);
    essai(`${nom} : écrit puis relu dans PostgreSQL, à l'identique`, pareil(retour, doc), pareil(retour, doc) ? '' : diff(doc, retour));
  } catch (e) {
    essai(`${nom} : écrit puis relu dans PostgreSQL, à l'identique`, false, String(e.message).split('\n').slice(0, 3).join(' '));
  }
}

/* Les apostrophes et les accents doivent survivre au voyage. */
const retour = allerRetour('tickets', ticket);
essai("les apostrophes et accents sont intacts", retour.client.nom === "Kossi d'Adjovi" && retour.lines[0].c === "l'été",
  `relu : ${retour.client.nom} / ${retour.lines[0].c}`);

console.log('\n' + (mauvais ? mauvais + ' problème(s)' : 'la traduction et le schéma s’accordent'));
process.exit(mauvais ? 1 : 0);

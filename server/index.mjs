/*
 * RK GROUP Pressing — petit service Node.
 *
 * Les tablettes parlent directement à Supabase. Ce service ne sert qu'à ce
 * qu'un navigateur ne doit pas faire, parce que cela demande la clef
 * « service_role », qui ouvre toute la base :
 *
 *   - créer, renommer ou désactiver un compte d'employé ;
 *   - mettre en route une nouvelle boutique ;
 *   - fabriquer la sauvegarde de nuit.
 *
 * Il n'est pas sur le chemin du comptoir : s'il est arrêté, les dépôts et les
 * retraits continuent. C'est voulu — un serveur de moins à surveiller.
 *
 * Démarrage :  cd server && npm install && npm start
 * Réglages  :  copier .env.exemple en .env et le remplir
 */
import http from 'node:http';
import { createClient } from '@supabase/supabase-js';

const PORT = Number(process.env.PORT || 8787);
const URL_SUPABASE = process.env.SUPABASE_URL;
const CLEF_SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const JETON_ADMIN = process.env.ADMIN_TOKEN;

for (const [nom, v] of Object.entries({ SUPABASE_URL: URL_SUPABASE, SUPABASE_SERVICE_ROLE_KEY: CLEF_SERVICE, ADMIN_TOKEN: JETON_ADMIN })) {
  if (!v) {
    console.error(`Réglage manquant : ${nom}. Voir server/.env.exemple`);
    process.exit(1);
  }
}

const sb = createClient(URL_SUPABASE, CLEF_SERVICE, { auth: { persistSession: false } });

/* ---------------------------------------------------------------- utilitaires */
const json = (res, code, corps) => {
  const texte = JSON.stringify(corps);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(texte) });
  res.end(texte);
};

const lireCorps = (req) =>
  new Promise((resolve, reject) => {
    let t = '';
    req.on('data', (c) => {
      t += c;
      if (t.length > 1e6) reject(new Error('corps trop gros'));
    });
    req.on('end', () => {
      try {
        resolve(t ? JSON.parse(t) : {});
      } catch (e) {
        reject(new Error('JSON invalide'));
      }
    });
    req.on('error', reject);
  });

/* Comparaison à durée constante, pour ne pas laisser deviner le jeton. */
function memeJeton(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

const motDePasse = () =>
  [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(36)).join('').slice(0, 28);

/* -------------------------------------------------------------------- routes */
const routes = {
  /* Mise en route d'une boutique, avec son premier gérant. */
  'POST /pressing': async (corps) => {
    const { nom_pressing, email, nom_gerant } = corps;
    if (!nom_pressing || !email || !nom_gerant) throw erreur(400, 'nom_pressing, email et nom_gerant sont obligatoires');
    const mdp = motDePasse();
    const { data: u, error: e1 } = await sb.auth.admin.createUser({ email, password: mdp, email_confirm: true });
    if (e1) throw erreur(400, e1.message);
    const { data: p, error: e2 } = await sb.rpc('creer_pressing', {
      nom_pressing,
      utilisateur: u.user.id,
      nom_gerant,
    });
    if (e2) {
      await sb.auth.admin.deleteUser(u.user.id); // on ne laisse pas de compte orphelin
      throw erreur(400, e2.message);
    }
    return { pressing_id: p, email, mot_de_passe: mdp, a_noter: 'Ce mot de passe ne sera plus affiché.' };
  },

  /* Ajouter un employé à une boutique existante. */
  'POST /employes': async (corps) => {
    const { pressing_id, email, nom, role = 'employe' } = corps;
    if (!pressing_id || !email || !nom) throw erreur(400, 'pressing_id, email et nom sont obligatoires');
    if (!['gerant', 'employe'].includes(role)) throw erreur(400, 'role doit valoir gerant ou employe');
    const mdp = motDePasse();
    const { data: u, error: e1 } = await sb.auth.admin.createUser({ email, password: mdp, email_confirm: true });
    if (e1) throw erreur(400, e1.message);
    const { error: e2 } = await sb.from('profils').insert({ id: u.user.id, pressing_id, nom, role });
    if (e2) {
      await sb.auth.admin.deleteUser(u.user.id);
      throw erreur(400, e2.message);
    }
    return { id: u.user.id, email, nom, role, mot_de_passe: mdp, a_noter: 'Ce mot de passe ne sera plus affiché.' };
  },

  /* Désactiver un employé : il ne peut plus rien lire ni écrire, mais tout ce
     qu'il a enregistré reste en place et reste à son nom. */
  'POST /employes/desactiver': async (corps) => {
    const { id } = corps;
    if (!id) throw erreur(400, 'id obligatoire');
    const { error } = await sb.from('profils').update({ actif: false }).eq('id', id);
    if (error) throw erreur(400, error.message);
    await sb.auth.admin.updateUserById(id, { ban_duration: '876000h' });
    return { id, actif: false };
  },

  /* Sauvegarde : tout le contenu d'une boutique en un seul JSON. */
  'POST /sauvegarde': async (corps) => {
    const { pressing_id } = corps;
    if (!pressing_id) throw erreur(400, 'pressing_id obligatoire');
    const sortie = { app: 'rk-pressing', version: 2, exportedAt: new Date().toISOString(), pressing_id };
    for (const table of ['reglages', 'clients', 'tickets', 'depenses', 'caisse', 'profils']) {
      const { data, error } = await sb.from(table).select('*').eq('pressing_id', pressing_id);
      if (error) throw erreur(500, `${table} : ${error.message}`);
      sortie[table] = data;
    }
    return sortie;
  },
};

function erreur(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

/* -------------------------------------------------------------------- serveur */
const serveur = http.createServer(async (req, res) => {
  const chemin = new URL(req.url, 'http://x').pathname.replace(/\/+$/, '') || '/';

  if (chemin === '/sante') return json(res, 200, { etat: 'ok', heure: new Date().toISOString() });

  const route = routes[`${req.method} ${chemin}`];
  if (!route) return json(res, 404, { erreur: 'route inconnue' });

  const entete = req.headers.authorization || '';
  if (!memeJeton(entete.replace(/^Bearer /, ''), JETON_ADMIN)) {
    return json(res, 401, { erreur: 'jeton administrateur invalide' });
  }

  try {
    const corps = await lireCorps(req);
    const resultat = await route(corps);
    json(res, 200, resultat);
  } catch (e) {
    const code = e.code && e.code >= 400 && e.code < 600 ? e.code : 500;
    if (code === 500) console.error(e);
    json(res, code, { erreur: e.message });
  }
});

serveur.listen(PORT, () => {
  console.log(`Service RK Pressing à l'écoute sur http://127.0.0.1:${PORT}`);
  console.log('Routes : POST /pressing, /employes, /employes/desactiver, /sauvegarde — GET /sante');
});

export { serveur, routes, memeJeton };

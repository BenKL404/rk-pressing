/* Service worker : permet d'ouvrir l'application sans internet.
 *
 * Règle de mise à jour : le code de l'application (la page, les scripts, les
 * styles) est demandé au RÉSEAU EN PREMIER, et on ne retombe sur la copie
 * gardée en mémoire que si le réseau ne répond pas en 3 secondes. Sans cela,
 * une tablette qui a déjà l'application installée continue de servir
 * indéfiniment son ancienne copie : les corrections mises en ligne ne lui
 * arrivent jamais, et on croit à tort que la mise à jour n'a pas été faite.
 *
 * Les images et les polices ne changent pas : on les sert depuis la mémoire,
 * c'est plus rapide, et on les rafraîchit en arrière-plan.
 *
 * À chaque mise à jour des fichiers, changez le numéro de VERSION.
 */
const VERSION = 'rk-pressing-v18';
const FILES = [
  './', './index.html', './manifest.webmanifest',
  './css/styles.css', './js/app.js', './js/store.js', './js/defaults.js', './js/demo.js',
  './assets/logo.png', './assets/logo-clair.png', './assets/icon-192.png', './assets/icon-512.png',
];

const DELAI = 3000; // au-delà, on sert la copie gardée : le comptoir ne doit jamais attendre

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* le code de l'application : le réseau d'abord.
   « cache: reload » court-circuite la copie que le navigateur garde pour son
   propre compte : sans cela, un hébergeur qui annonce « garde ce fichier dix
   minutes » (c'est le cas de GitHub Pages) nous renvoie l'ancien fichier même
   quand on demande le réseau. */
async function reseauDabord(req, cache) {
  const reseau = fetch(req.url, { cache: 'reload', credentials: 'same-origin' })
    .then((res) => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    })
    .catch(() => null);
  const res = await Promise.race([reseau, new Promise((r) => setTimeout(() => r(null), DELAI))]);
  if (res && res.ok) return res;
  const garde = await cache.match(req, { ignoreSearch: true });
  if (garde) return garde;
  const tardif = await reseau;
  return tardif || new Response('Hors ligne', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

/* les images et les polices : la mémoire d'abord, mise à jour en arrière-plan */
async function cacheDabord(req, cache) {
  const garde = await cache.match(req, { ignoreSearch: true });
  if (garde) {
    fetch(req).then((res) => { if (res && res.ok) cache.put(req, res.clone()); }).catch(() => {});
    return garde;
  }
  const res = await fetch(req).catch(() => null);
  if (res && res.ok) cache.put(req, res.clone());
  return res || new Response('', { status: 503 });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // WhatsApp, etc. : on laisse passer
  const estCode = req.mode === 'navigate' || /\.(?:js|css|webmanifest)$/.test(url.pathname);
  e.respondWith(caches.open(VERSION).then((cache) => (estCode ? reseauDabord(req, cache) : cacheDabord(req, cache))));
});

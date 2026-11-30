/*
 * Stockage local de l'application (IndexedDB, dans le navigateur de la tablette).
 *
 * Ce fichier expose la même petite API que celle utilisée par app.js :
 *   db.doc('collection/id')            -> get(), set(data), update(data), delete(), onSnapshot(cb)
 *   db.collection('collection')        -> orderBy(champ, 'asc'|'desc'), limit(n), doc(id), add(data), get(), onSnapshot(cb)
 *   assets.upload(blob) / delete(id) / url(id)   -> photos
 *   downloads.save({filename, data})             -> téléchargement d'un fichier
 *   backup() / restore(obj)                      -> sauvegarde complète en JSON
 *
 * Pour passer plus tard à une base en ligne (Firebase, Supabase, votre serveur…),
 * il suffit de réécrire ce fichier en gardant ces mêmes fonctions : app.js n'a pas à changer.
 */

const DB_NAME = 'rk-pressing';
const DB_VERSION = 1;

function openIdb() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB_NAME, DB_VERSION);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('docs')) d.createObjectStore('docs');
      if (!d.objectStoreNames.contains('blobs')) d.createObjectStore('blobs');
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function readAll(idb, storeName) {
  return new Promise((resolve, reject) => {
    const out = new Map();
    const req = idb.transaction(storeName).objectStore(storeName).openCursor();
    req.onsuccess = () => {
      const c = req.result;
      if (c) { out.set(c.key, c.value); c.continue(); } else resolve(out);
    };
    req.onerror = () => reject(req.error);
  });
}

function write(idb, storeName, fn) {
  return new Promise((resolve, reject) => {
    const t = idb.transaction(storeName, 'readwrite');
    fn(t.objectStore(storeName));
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

const plain = (o) => JSON.parse(JSON.stringify(o));
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
const MIME = { json: 'application/json', csv: 'text/csv', html: 'text/html', txt: 'text/plain', png: 'image/png', jpg: 'image/jpeg', pdf: 'application/pdf' };

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const f = new FileReader();
    f.onload = () => resolve(f.result);
    f.onerror = () => reject(f.error);
    f.readAsDataURL(blob);
  });
}

export async function openStore() {
  const idb = await openIdb();
  const docs = await readAll(idb, 'docs');      // chemin -> document (gardé en mémoire)
  const blobs = await readAll(idb, 'blobs');    // id -> Blob (photos)
  const urls = new Map();
  for (const [id, b] of blobs) urls.set(id, URL.createObjectURL(b));

  /* --- abonnements : toute écriture relance les écouteurs --- */
  const listeners = new Set();
  let scheduled = false;
  function notify() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      for (const fn of listeners) { try { fn(); } catch (e) { console.error(e); } }
    }, 0);
  }
  function listen(run) {
    listeners.add(run);
    setTimeout(run, 0);
    return () => listeners.delete(run);
  }

  const snap = (path) => {
    const v = docs.get(path);
    return { id: path.split('/').pop(), exists: v !== undefined, data: () => (v === undefined ? undefined : plain(v)), metadata: { fromCache: false, hasPendingWrites: false } };
  };

  function docRef(path) {
    return {
      id: path.split('/').pop(),
      path,
      async get() { return snap(path); },
      async set(data) {
        const v = plain(data);
        await write(idb, 'docs', (s) => s.put(v, path));
        docs.set(path, v);
        notify();
      },
      async update(data) {
        if (!docs.has(path)) throw Object.assign(new Error('document absent'), { code: 'invalid_argument' });
        const v = { ...docs.get(path), ...plain(data) };
        await write(idb, 'docs', (s) => s.put(v, path));
        docs.set(path, v);
        notify();
      },
      async delete() {
        await write(idb, 'docs', (s) => s.delete(path));
        docs.delete(path);
        notify();
      },
      onSnapshot(next) { return listen(() => next(snap(path))); },
      collection(sub) { return collRef(path + '/' + sub); },
    };
  }

  function collRef(path, q = {}) {
    const depth = path.split('/').length + 1;
    const run = () => {
      let rows = [];
      for (const k of docs.keys()) if (k.startsWith(path + '/') && k.split('/').length === depth) rows.push(k);
      if (q.order) {
        const [f, dir] = q.order;
        const m = dir === 'desc' ? -1 : 1;
        rows.sort((a, b) => {
          const x = docs.get(a)[f], y = docs.get(b)[f];
          if (x === undefined) return 1;
          if (y === undefined) return -1;
          return x < y ? -m : x > y ? m : 0;
        });
      } else rows.sort();
      if (q.limit) rows = rows.slice(0, q.limit);
      const list = rows.map(snap);
      return { docs: list, size: list.length, empty: !list.length, docChanges: () => [], metadata: { fromCache: false, hasPendingWrites: false } };
    };
    return {
      path,
      orderBy: (field, dir = 'asc') => collRef(path, { ...q, order: [field, dir] }),
      limit: (n) => collRef(path, { ...q, limit: n }),
      doc: (id) => docRef(path + '/' + (id || newId())),
      async add(data) { const r = docRef(path + '/' + newId()); await r.set(data); return r; },
      async get() { return run(); },
      onSnapshot(next) { return listen(() => next(run())); },
    };
  }

  const db = { doc: docRef, collection: (p) => collRef(p) };

  /* --- photos --- */
  const assets = {
    async upload(blob, opts = {}) {
      const b = opts.type && blob.type !== opts.type ? new Blob([blob], { type: opts.type }) : blob;
      const id = newId();
      await write(idb, 'blobs', (s) => s.put(b, id));
      blobs.set(id, b);
      const url = URL.createObjectURL(b);
      urls.set(id, url);
      return { id, url, sizeBytes: b.size, contentType: b.type };
    },
    async delete(id) {
      const had = blobs.has(id);
      await write(idb, 'blobs', (s) => s.delete(id));
      blobs.delete(id);
      if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); }
      return { deleted: had };
    },
    url: (id) => urls.get(id) || '',
    list: async () => ({ assets: [...blobs.keys()].map((id) => ({ id, url: urls.get(id), sizeBytes: blobs.get(id).size, contentType: blobs.get(id).type })) }),
  };

  /* --- téléchargements --- */
  const downloads = {
    async save({ filename, data }) {
      const ext = String(filename).split('.').pop().toLowerCase();
      const blob = data instanceof Blob ? data : new Blob([data], { type: MIME[ext] || 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      return { status: 'saved' };
    },
  };

  /* --- sauvegarde complète --- */
  /* La sauvegarde est assemblée photo par photo dans un Blob (stocké sur disque par le navigateur),
     au lieu d'une seule énorme chaîne en mémoire : la tablette ne plante plus avec beaucoup de photos.
     Le fichier produit reste un JSON identique à l'ancien format. */
  async function backup({ photos = true } = {}) {
    const head = { app: 'rk-pressing', version: 1, exportedAt: new Date().toISOString(), docs: Object.fromEntries(docs) };
    const parts = [JSON.stringify(head).slice(0, -1) + ',"photos":{'];
    let first = true;
    if (photos) {
      for (const [id, b] of blobs) {
        const du = await blobToDataUrl(b);
        parts.push(new Blob([(first ? '' : ',') + JSON.stringify(id) + ':' + JSON.stringify(du)]));
        first = false;
      }
    }
    parts.push('}}');
    return new Blob(parts, { type: 'application/json' });
  }

  async function restore(data) {
    if (!data || data.app !== 'rk-pressing' || typeof data.docs !== 'object') throw new Error('sauvegarde invalide');
    const newBlobs = new Map();
    for (const [id, du] of Object.entries(data.photos || {})) {
      const m = /^data:([^;,]*);base64,(.*)$/.exec(String(du));
      if (!m) continue;
      const bin = atob(m[2]);
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      newBlobs.set(id, new Blob([u8], { type: m[1] || 'image/jpeg' }));
      data.photos[id] = null;
    }
    await write(idb, 'docs', (s) => { s.clear(); for (const [k, v] of Object.entries(data.docs)) s.put(v, k); });
    await write(idb, 'blobs', (s) => { s.clear(); for (const [k, v] of newBlobs) s.put(v, k); });
    docs.clear();
    for (const [k, v] of Object.entries(data.docs)) docs.set(k, v);
    for (const u of urls.values()) URL.revokeObjectURL(u);
    urls.clear();
    blobs.clear();
    for (const [k, v] of newBlobs) { blobs.set(k, v); urls.set(k, URL.createObjectURL(v)); }
    notify();
  }

  return { db, assets, downloads, backup, restore };
}

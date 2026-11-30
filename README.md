# RK GROUP Pressing — application de comptoir

Application tactile pour gérer le pressing RK GROUP (Amadahomé, Lomé) sur une tablette :
dépôts guidés en 5 étapes avec photos des vêtements, retraits avec encaissement, reçus WhatsApp,
caisse du jour, clients, tarifs, et comptes de l'équipe avec deux niveaux d'accès.

C'est une **application web installable (PWA)** : HTML, CSS et JavaScript simples, **sans serveur ni base de données à installer**.
Les données sont enregistrées **dans la tablette** (IndexedDB du navigateur) et l'application fonctionne **sans internet**
une fois installée. Seul WhatsApp demande internet.

---

## 1. Ouvrir le projet

1. Décompressez le zip et ouvrez le dossier `rk-pressing` dans votre éditeur (VS Code, WebStorm…).
2. Lancez un petit serveur local (obligatoire : les modules JavaScript et le mode hors ligne ne marchent pas en double-cliquant sur `index.html`) :
   - **VS Code** : installez l'extension *Live Server*, clic droit sur `index.html` → *Open with Live Server* ;
   - **ou** dans un terminal, avec Node.js installé :
     ```bash
     npm start
     ```
     puis ouvrez http://localhost:5173
   - **ou** avec Python :
     ```bash
     python3 -m http.server 5173
     ```

Il n'y a **rien à compiler** : modifiez un fichier, rechargez la page.

## 2. Mettre l'application sur la tablette

L'application doit être servie en **HTTPS** pour s'installer et marcher hors ligne. Deux options gratuites, déjà configurées :

**Option rapide — Netlify Drop (2 minutes, sans compte GitHub)**
1. Créez un compte gratuit sur https://app.netlify.com.
2. Allez sur https://app.netlify.com/drop et glissez le dossier `rk-pressing`.
3. Netlify donne une adresse `https://…netlify.app` (renommable dans *Site configuration → Change site name*).
4. Pour une mise à jour : *Deploys* → glissez à nouveau le dossier. Le fichier `netlify.toml` évite que les tablettes gardent l'ancienne version.

**Option automatique — GitHub Pages**
1. Créez un dépôt sur GitHub, puis dans ce dossier :
   ```bash
   git remote add origin https://github.com/<compte>/rk-pressing.git
   git push -u origin main
   ```
2. Sur GitHub : *Settings → Pages → Source : GitHub Actions*.
3. Chaque `git push` publie la nouvelle version sur `https://<compte>.github.io/rk-pressing/` (fichier `.github/workflows/pages.yml`).

Pour essayer l'application sans saisir quoi que ce soit : *Réglages → Essayer l'application*.
Les éléments créés sont marqués et se retirent d'un bouton, sans toucher aux vraies données.

Avant chaque publication, augmentez `VERSION` dans `sw.js`. L'application va chercher
son code sur le serveur à chaque ouverture et ne se rabat sur la copie gardée dans la
tablette que si le réseau ne répond pas : une version publiée arrive donc dès la
prochaine ouverture, sans manipulation. Le plan de test est dans [TESTS.md](TESTS.md).

Autres hébergeurs possibles :

- **Vercel**, **Cloudflare Pages**, ou votre propre hébergement.

Sur la tablette, ouvrez l'adresse dans **Chrome**, puis menu ⋮ → **Ajouter à l'écran d'accueil / Installer l'application**.
Elle s'ouvre ensuite comme une vraie application, en plein écran.

> ⚠️ Les données restent **dans la tablette où elles ont été saisies**. Deux tablettes = deux bases séparées (voir §6 pour partager).

## 2 bis. Passer en ligne avec Supabase (plusieurs tablettes)

Aujourd'hui, chaque tablette a ses propres données. Pour que deux tablettes
voient les mêmes tickets, il faut une base en ligne. Le dossier `supabase/`
contient tout ce qu'il faut.

**Ce qui ne change pas :** l'application continue de fonctionner **sans
internet**. La tablette garde une copie locale et rattrape son retard dès que
le réseau revient. Une coupure n'arrête jamais le comptoir.

### a. Créer le projet

1. Compte gratuit sur https://supabase.com, puis *New project*.
   Choisissez la région la plus proche (Europe de l'Ouest depuis le Togo).
2. *SQL Editor* → coller et exécuter **dans l'ordre** :
   `supabase/01-schema.sql`, puis `02-securite.sql`, puis `03-sync-et-rapports.sql`.
3. *Project Settings → API* : notez l'**URL du projet** et la clef **anon**.

> ⚠️ La clef **service_role** de la même page ouvre toute la base sans aucune
> règle de sécurité. Elle ne doit jamais se trouver dans le navigateur, ni sur
> GitHub, ni dans un message. Elle va uniquement dans `server/.env`.

### b. Mettre en route la boutique et les comptes

```bash
cd server
cp .env.exemple .env      # remplir les trois valeurs
npm install
npm start
```

Puis, depuis un autre terminal :

```bash
# la boutique et son gérant
curl -X POST http://127.0.0.1:8787/pressing \
  -H "Authorization: Bearer VOTRE_ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"nom_pressing":"RK GROUP","email":"gerant@rk.tg","nom_gerant":"Bernard"}'

# un employé
curl -X POST http://127.0.0.1:8787/employes \
  -H "Authorization: Bearer VOTRE_ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"pressing_id":"...","email":"ama@rk.tg","nom":"Ama","role":"employe"}'
```

Chaque appel renvoie un mot de passe **affiché une seule fois** : notez-le.

Le service n'est pas sur le chemin du comptoir : une fois les comptes créés,
vous pouvez l'arrêter. Les dépôts et les retraits n'en dépendent pas.

### c. Ce que la base refuse d'elle-même

Les règles ne sont pas dans l'application mais dans la base : un employé qui
ouvrirait la console de son navigateur se heurterait aux mêmes refus.

| Geste | Employé | Gérant |
|---|---|---|
| Enregistrer un dépôt, encaisser, marquer prêt | oui | oui |
| Supprimer un ticket, un client, une dépense | **non** | oui |
| Revenir en arrière sur une étape | **non** | oui |
| Annuler un paiement | **non** | oui |
| Changer les tarifs | **non** | oui |
| Se nommer gérant soi-même | **non** | — |
| Voir les données d'une autre boutique | **non** | **non** |

### d. Reprendre les données déjà saisies

`node scripts/importer-sauvegarde.mjs RK-sauvegarde-2026-11-30.json` envoie dans
Supabase une sauvegarde faite depuis l'application.

## 3. Sauvegarde (important)

Dans **Réglages → Sauvegarde complète** :

- **Télécharger la sauvegarde** : un fichier `.json` avec toutes les données **et les photos**. À faire **chaque semaine** et à garder ailleurs (clé USB, e-mail, Google Drive).
- **Restaurer une sauvegarde** : remplace toutes les données de la tablette par celles du fichier (nouvelle tablette, tablette réinitialisée…).
- **Export pour Excel** : fichiers CSV (tickets, vêtements, clients, dépenses).

Si on efface les données du navigateur ou qu'on désinstalle Chrome, les données de la tablette sont perdues : seule la sauvegarde permet de les récupérer.

## 4. Structure du projet

```
rk-pressing/
├── index.html             Page unique (en-tête, zones d'affichage)
├── css/styles.css         Tout le style (couleurs RK GROUP, Montserrat, tablette + téléphone)
├── js/
│   ├── app.js             L'application : écrans, calculs, actions
│   ├── store.js           Stockage local (IndexedDB) : documents, photos, téléchargements, sauvegarde
│   └── defaults.js        Réglages du premier lancement (tarifs de l'affiche, adresse, téléphones)
├── assets/                Logo et icônes de l'application
├── manifest.webmanifest   Nom, couleurs et icônes pour l'installation sur la tablette
├── sw.js                  Service worker : fonctionnement hors ligne
└── package.json           Commande `npm start` (serveur local)
```

### Organisation de `js/app.js`

| Partie | Rôle |
|---|---|
| Utilitaires | formats de dates et de montants (`fmt`, `frDate`…) |
| Calculs | `calc()` total d'un dépôt, `reste()`, `flag()` état d'un ticket (en cours, en retard, prêt, oublié…) |
| Données | `put()` / `del()` vers `store.js` |
| Photos | `shrink()` réduit la photo à 1600 px, `addPhotos()` |
| Écrans | `vAccueil`, `vDepot` (5 étapes `sClient`…`sSum`), `vRetrait`, `vTickets`, `vClients`, `vCaisse`, `vReglages` |
| Fenêtres | fiche ticket, client, photo, confirmation, mise en route, connexion (nom puis code), écrans ✓ |
| Actions | `act(action, valeur)` : chaque bouton porte `data-a="action"` et `data-v="valeur"` |
| Démarrage | `boot()` : ouvre le stockage, crée les réglages par défaut, écoute les données |

L'interface est reconstruite à chaque changement (`render()`), sans framework.

## 5. Données enregistrées

| Collection | Contenu |
|---|---|
| `config/main` | nom, adresse, téléphones, tarifs, délais, suppléments, équipe (nom, rôle, empreinte du code), modes de paiement |
| `tickets/<id>` | numéro, dates, client, vêtements (`lines` : article, prix, quantité, couleur, état, photos), options, total, paiements (`pay`), statut `encours` → `pret` → `livre` |
| `clients/<id>` | code, nom, téléphone, quartier, repère, type |
| `depenses/<id>` | date, catégorie, détail, montant, mode |
| `caisse/<AAAA-MM-JJ>` | fond de caisse du matin, espèces comptées le soir |

Les photos sont dans un magasin séparé (`blobs`) et les vêtements gardent seulement leur identifiant.

## 6. Aller plus loin

- **Plusieurs tablettes ou téléphones qui partagent les mêmes données** : réécrire uniquement `js/store.js`
  avec un service en ligne (Firebase Firestore + Storage, Supabase, ou votre serveur) en gardant les mêmes fonctions
  (`doc`, `collection`, `orderBy`, `limit`, `onSnapshot`, `set`, `delete`, `assets.upload`…). `app.js` n'a pas à changer.
- **Comptes employés** : les comptes sont pour l'instant locaux à la tablette. Avec un serveur, ils passeraient à l'authentification du service choisi.
- **Imprimante à tickets** (Bluetooth / ESC-POS) et **étiquettes numérotées ou code-barres**.
- **Envoi automatique** des messages WhatsApp ou SMS (API WhatsApp Business, fournisseur SMS).
- **Mise à jour** : après chaque modification publiée, changez `VERSION` dans `sw.js` (ex. `rk-pressing-v2`) pour que les tablettes récupèrent la nouvelle version.

## 7. Limites connues

- Données **locales à chaque appareil** (pas de synchronisation) → sauvegarde régulière indispensable.
- L'écran affiche les **1 000 derniers tickets** (les plus anciens restent enregistrés et dans la sauvegarde).
- Le **bon de dépôt** se télécharge en HTML à imprimer ; pas d'impression directe.
- Les données saisies dans la version hébergée sur claude.ai **ne sont pas reprises** automatiquement.
- Le logo et les icônes viennent de l'affiche : remplacez `assets/logo.png`, `icon-192.png` et `icon-512.png` par les fichiers originaux pour une meilleure qualité.

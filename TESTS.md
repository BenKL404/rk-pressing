# Tests de l'application RK GROUP Pressing

Durée conseillée : **1 semaine**, sur la tablette du comptoir, **en parallèle du cahier papier**.
On ne jette pas le cahier tant que les tests ne sont pas validés.

---

## 1. Avant de commencer (le responsable des tests)

- [ ] Ouvrir l'adresse de l'application dans **Chrome** sur la tablette.
- [ ] Menu ⋮ → **Installer l'application** (ou « Ajouter à l'écran d'accueil »).
- [ ] Ouvrir l'application depuis l'icône RK sur l'écran d'accueil.
- [ ] **Réglages** : vérifier les prix, les délais, l'équipe, les modes de paiement.
- [ ] **À la première ouverture** : l'application demande de créer le compte du gérant
      (son nom, puis un code à 4 chiffres tapé deux fois). Noter ce code dans un endroit sûr.
- [ ] **Réglages → Équipe et accès** : écrire le nom de chaque employé, choisir son rôle
      et lui donner un code à 4 chiffres. Sans code, la personne ne peut pas se connecter.
- [ ] Fermer la session, puis rouvrir l'application : le code doit être redemandé.
- [ ] Couper le Wi-Fi / les données, fermer et rouvrir l'application : elle doit s'ouvrir quand même.

> 💡 Pour se faire la main **avant** de commencer : *Réglages → Essayer l'application →
> Ajouter des données d'essai*. L'application se remplit de clients, de tickets et de
> dépenses inventés, qui couvrent tous les cas (en cours, en retard, prêt, oublié, remis,
> impayé). Le même écran les retire ensuite d'un seul bouton, sans toucher aux vraies
> données. **À faire avant le premier vrai dépôt.**

> ⚠️ Les données restent **dans cette tablette uniquement**. Ne pas vider les données de Chrome
> et ne pas désinstaller l'application pendant les tests.

---

## 2. Les scénarios à tester

Cochez quand c'est fait. Si quelque chose ne va pas, remplissez une fiche (partie 4).

### A. Dépôt
- [ ] Nouveau client (nom + téléphone), 3 chemises + 1 pantalon, payé en entier en espèces.
- [ ] Client déjà enregistré, retrouvé en tapant son **nom**.
- [ ] Client déjà enregistré, retrouvé en tapant son **numéro de téléphone**.
- [ ] Dépôt **express** avec **livraison**, client paie **la moitié**.
- [ ] Dépôt où le client ne paie **rien**.
- [ ] Prendre une **photo** d'une tache sur un vêtement : le bouton doit ouvrir
      directement l'appareil photo (caméra arrière), sans demander d'abord
      « galerie ou appareil photo ? ».
- [ ] Noter un état (« Tache », « Bouton manquant »…).
- [ ] Envoyer le **reçu WhatsApp** : le message arrive-t-il au bon numéro ? Le texte est-il juste ?
- [ ] Commencer un dépôt puis **l'annuler**.

### B. Atelier
- [ ] Ouvrir un ticket → « Les vêtements sont prêts ».
- [ ] « Prévenir le client sur WhatsApp » : message correct ?
- [ ] « Annuler la dernière étape » (la connexion gérant est-elle demandée ?).

### C. Retrait
- [ ] Retrouver un ticket par son **numéro**.
- [ ] Client qui paie **tout le reste** et repart.
- [ ] Client qui paie **une partie** et repart (il doit encore de l'argent).
- [ ] Client qui revient **plus tard** payer ce qu'il doit.
- [ ] Ticket pas encore « prêt » : l'avertissement s'affiche-t-il ?

### D. Caisse (chaque soir)
- [ ] Ajouter une dépense (ex. : lessive).
- [ ] Saisir l'argent du matin et les espèces comptées le soir.
- [ ] **Le montant « Il doit y avoir » correspond-il à la vraie caisse ?** ← le plus important
- [ ] Comparer avec le cahier papier : mêmes totaux ?

### E. Gérant
- [ ] Connecté en **Employé** : impossible d'ouvrir Réglages, de supprimer un ticket, de faire une remise
      ou de voir les chiffres du mois sans ouvrir une session gérant.
- [ ] Après avoir donné le code gérant, l'action demandée repart toute seule.
- [ ] Trois codes faux de suite : l'application fait attendre avant un nouvel essai.
- [ ] Personne ne peut entrer en touchant seulement un nom : le code est toujours demandé.
- [ ] Le gérant laisse la tablette 10 minutes sans y toucher : sa session se ferme toute seule.
- [ ] Voir les chiffres du mois.
- [ ] **Télécharger la sauvegarde** et l'envoyer par e-mail / WhatsApp à soi-même.

### F. Confort d'utilisation
- [ ] Les textes sont-ils assez grands ? Lisibles en plein jour ?
- [ ] Les boutons sont-ils faciles à toucher ?
- [ ] Un nouvel employé arrive-t-il à faire un dépôt **sans aide** ?
- [ ] Combien de temps prend un dépôt ? (objectif : moins de 2 minutes)

---

## 3. Fin de semaine : bilan

| Question | Réponse |
|---|---|
| Nombre de dépôts faits dans l'application | |
| Nombre de retraits | |
| La caisse était-elle juste chaque soir ? | Oui / Non (jours : ) |
| Les employés préfèrent-ils l'application au cahier ? | |
| Problèmes bloquants restants | |
| **On passe à l'application seule ?** | Oui / Non |

---

## 4. Fiche problème (une par problème)

À recopier dans un message WhatsApp au responsable :

```
PROBLÈME RK PRESSING
Date et heure :
Qui :
Écran (Accueil / Dépôt / Retrait / Tickets / Clients / Caisse / Réglages) :
Ce que j'ai fait :
Ce que j'attendais :
Ce qui s'est passé :
Numéro du ticket (si concerné) :
Grave ? (bloque le travail / gênant / détail) :
+ une capture d'écran si possible
```

---

## 5. Mettre à jour l'application pendant les tests (développeur)

1. Modifier les fichiers.
2. Dans `sw.js`, augmenter le numéro : `rk-pressing-v16` → `rk-pressing-v17`.
3. Publier (voir README, partie 2).
4. Sur la tablette : fermer l'application et la rouvrir **une fois**. L'application
   demande la nouvelle version au serveur à chaque ouverture ; si un employé est en
   train de saisir un dépôt, la mise à jour attend qu'il ait terminé.
   Les données ne sont pas touchées par une mise à jour.

/*
 * Réglages de départ, utilisés uniquement au tout premier lancement sur un appareil.
 * Ensuite, tout se modifie dans l'écran « Réglages » de l'application.
 */
export const DEFAULT_CONFIG = {
  nom: 'RK GROUP',
  slogan: 'Sublimez vos textiles, jour après jour.',
  adresse: "Amadahomé, non loin de l'Église Catholique",
  tel: '(+228) 96 41 94 69 / 91 90 18 91',

  // Grille tarifaire (F CFA), reprise de l'affiche « Nos tarifs »
  tarifs: [
    { a: 'Veste complète', p: 1500 },
    { a: 'Drap', p: 1000 },
    { a: 'Tenue complète', p: 1000 },
    { a: 'Chemise', p: 500 },
    { a: 'Pantalon', p: 500 },
    { a: 'Robe', p: 500 },
    { a: 'T-shirt', p: 500 },
    { a: 'Débardeur', p: 400 },
    { a: 'Culotte', p: 300 },
    { a: 'Cravate', p: 200 },
  ],

  dNorm: 3,      // délai normal (jours) — à ajuster
  dExp: 1,       // délai express (jours)
  pExp: 50,      // supplément express (%)
  fRam: 0,       // frais de ramassage (F)
  fLiv: 0,       // frais de livraison (F)
  jab: 30,       // ticket « oublié » après X jours prêt
  start: 1000,   // premier numéro de ticket = start + 1

  equipe: ['Gérant', 'Employé 1'],
  modes: ['Espèces', 'T-Money', 'Flooz'],
  pin: '',       // code gérant (4 chiffres), vide = pas de code
};

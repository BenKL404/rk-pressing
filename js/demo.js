/*
 * Données d'essai, pour se faire la main sur l'application.
 *
 * Tout ce qui est créé ici porte la marque « demo: true ». L'écran Réglages
 * peut donc retirer exactement ces éléments plus tard, sans jamais toucher à
 * un vrai client ni à un vrai ticket.
 *
 * Les prix sont repris de la grille tarifaire du pressing : si le gérant a
 * changé ses tarifs, les tickets d'essai suivent.
 */

const CLIENTS = [
  { nom: 'Kossi Adjovi', tel: '90 11 22 33', quartier: 'Amadahomé', repere: 'en face de la pharmacie', type: 'Particulier' },
  { nom: 'Ama Dossou', tel: '91 44 55 66', quartier: 'Bè', repere: 'près du marché', type: 'Particulier' },
  { nom: 'Koffi Mensah', tel: '92 77 88 99', quartier: 'Tokoin', repere: '', type: 'Particulier' },
  { nom: 'Afi Agbeko', tel: '93 10 20 30', quartier: 'Nyékonakpoè', repere: 'maison à portail bleu', type: 'Particulier' },
  { nom: 'Yao Soglo', tel: '96 40 50 60', quartier: 'Agoè', repere: '', type: 'Particulier' },
  { nom: 'Akossiwa Lawson', tel: '97 12 34 56', quartier: 'Hédzranawoé', repere: 'derrière l’école', type: 'Particulier' },
  { nom: 'Hôtel Le Bénin', tel: '22 21 30 30', quartier: 'Boulevard du Mono', repere: 'réception', type: 'Hôtel / Restaurant' },
  { nom: 'Église Saint-Paul', tel: '90 55 66 77', quartier: 'Amadahomé', repere: 'sacristie', type: 'Église / Association' },
];

/* Les tickets, décrits par rapport à aujourd'hui.
   j      : jours avant aujourd'hui pour le dépôt
   lignes : [index de l'article dans la grille, quantité, détail, état]
   pret   : jours avant aujourd'hui où il a été marqué prêt
   livre  : jours avant aujourd'hui où il a été rendu
   part   : part déjà payée au dépôt (1 = tout, 0.5 = la moitié, 0 = rien)
   solde  : vrai si le reste a été encaissé au retrait */
const TICKETS = [
  { cl: 0, j: 0, lignes: [[3, 3, 'blanches', ''], [4, 1, 'noir', '']], part: 0.5, obs: '' },
  { cl: 1, j: 0, lignes: [[0, 1, 'gris', 'Tache']], express: true, part: 1, obs: 'mariage samedi' },
  { cl: 2, j: 1, prevuPasse: true, lignes: [[1, 2, '', '']], part: 0, obs: '' },
  { cl: 3, j: 4, pret: 1, lignes: [[3, 5, '', 'Col jauni']], part: 0.4, obs: '' },
  { cl: 6, j: 5, pret: 2, liv: true, lignes: [[2, 4, 'uniformes', '']], part: 0.5, obs: 'livrer à la réception' },
  { cl: 7, j: 40, pret: 35, lignes: [[5, 2, '', '']], part: 0, obs: '' },
  { cl: 4, j: 8, pret: 7, livre: 6, lignes: [[3, 2, '', ''], [4, 2, '', '']], part: 0.5, solde: true, obs: '' },
  { cl: 5, j: 10, pret: 9, livre: 7, lignes: [[0, 1, 'bleu nuit', '']], part: 0.5, solde: false, obs: '' },
  { cl: 0, j: 12, pret: 11, livre: 10, lignes: [[6, 4, '', '']], part: 1, obs: '' },
  { cl: 1, j: 16, pret: 15, livre: 14, lignes: [[1, 1, '', ''], [3, 2, '', '']], part: 1, obs: '' },
  { cl: 6, j: 20, pret: 18, livre: 18, liv: true, lignes: [[2, 6, 'uniformes', '']], part: 1, obs: '' },
  { cl: 2, j: 25, pret: 24, livre: 23, lignes: [[3, 3, '', '']], part: 1, obs: '' },
];

/* Les dépenses : [jours avant aujourd'hui, catégorie, détail, montant] */
const DEPENSES = [
  [0, 'Produits (lessive, détachant, solvant)', 'Lessive 10 kg', 1200],
  [0, 'Carburant / moto livraison', 'Essence moto', 500],
  [1, 'Eau (TdE)', 'Facture du mois', 4500],
  [3, 'Emballages & cintres', '100 cintres', 3000],
  [6, 'Salaires', 'Avance sur salaire', 15000],
];

const MOD = (modes, i) => modes[i % modes.length] || 'Espèces';

/**
 * Construit le jeu d'essai, sans rien enregistrer.
 * Les fonctions de l'application sont passées en paramètre pour que ce
 * fichier reste une simple description de données.
 */
export function donneesDemo({ cfg, today, addDays, uid, premierNum, premierCode }) {
  const c = cfg();
  const td = today();
  const tarifs = c.tarifs.length ? c.tarifs : [{ a: 'Article', p: 500 }];
  const art = (i) => tarifs[i % tarifs.length];
  const equipe = (c.equipe || []).map((m) => (typeof m === 'string' ? m : m.nom)).filter(Boolean);
  const par = (i) => equipe[i % equipe.length] || 'Gérant';
  const modes = c.modes.length ? c.modes : ['Espèces'];
  const jour = (n) => addDays(td, -n);

  const clients = CLIENTS.map((k, i) => ({
    id: uid(),
    code: 'CL' + String(premierCode + i).padStart(3, '0'),
    nom: k.nom,
    tel: k.tel,
    quartier: k.quartier,
    repere: k.repere,
    type: k.type,
    ts: Date.now() - i * 1000,
    demo: true,
  }));

  const tickets = TICKETS.map((t, i) => {
    const k = clients[t.cl];
    const lines = t.lignes.map(([ia, q, detail, etat]) => {
      const a = art(ia);
      return { a: a.a, p: +a.p, q, c: detail, e: etat, ph: [] };
    });
    const sous = lines.reduce((s, l) => s + l.q * l.p, 0);
    const exp = t.express ? Math.round((sous * (+c.pExp || 0)) / 100) : 0;
    const frais = (t.liv ? +c.fLiv || 0 : 0) + (t.ram ? +c.fRam || 0 : 0);
    const total = Math.round(sous + exp + frais);
    const date = jour(t.j);
    const delai = t.express ? +c.dExp || 1 : +c.dNorm || 3;
    const prevu = t.prevuPasse ? jour(t.j + 1) : addDays(date, delai);

    const avance = Math.round((total * (t.part || 0)) / 50) * 50;
    const pay = [];
    if (avance > 0) pay.push({ d: date, m: Math.min(avance, total), mode: MOD(modes, i), k: 'avance' });

    let statut = 'encours';
    let dPret = '';
    let dLivre = '';
    if (t.pret != null) {
      statut = 'pret';
      dPret = jour(t.pret);
    }
    if (t.livre != null) {
      statut = 'livre';
      dLivre = jour(t.livre);
      const reste = total - pay.reduce((s, p) => s + p.m, 0);
      if (reste > 0 && t.solde !== false) pay.push({ d: dLivre, m: reste, mode: MOD(modes, i + 1), k: 'solde' });
    }

    return {
      id: uid(),
      num: premierNum + i,
      date,
      prevu,
      client: { id: k.id, code: k.code, nom: k.nom, tel: k.tel, quartier: k.quartier, repere: k.repere },
      lines,
      express: !!t.express,
      ram: false,
      liv: !!t.liv,
      remise: 0,
      sous,
      exp,
      frais,
      total,
      pay,
      statut,
      dPret,
      dLivre,
      par: par(i),
      obs: t.obs || '',
      ts: Date.now() - i * 60000,
      demo: true,
    };
  });

  const depenses = DEPENSES.map(([n, cat, desc, m], i) => ({
    id: uid(),
    date: jour(n),
    cat,
    desc,
    m,
    mode: MOD(modes, i),
    par: par(i),
    ts: Date.now() - i * 1000,
    demo: true,
  }));

  /* La caisse du jour : le fond du matin, pour que l'écart soit calculable. */
  const caisse = [{ date: td, fond: 5000, compte: '', par: par(0), demo: true }];

  return { clients, tickets, depenses, caisse };
}

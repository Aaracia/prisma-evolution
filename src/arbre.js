// ——— X11c (v0.20.2) : L'ARBRE DE COMPÉTENCES ✧ — façon TAP TITANS 2 —————————
// Des POINTS de compétence ✧ PERMANENTS (jamais perdus au saut quantique) se
// répartissent dans 5 BRANCHES = les 5 PATRONS (couleur et forme). Chaque
// branche a 3 RANGÉES de 2 nœuds (X14a1 : LE REMPART garde son 3ᵉ nœud de
// rangée 1 — devenu le NŒUD UNIVERSEL « TIR PRESSÉ », 31 nœuds), niveaux
// 1 à 5 ; une rangée se débloque quand la précédente a 5 POINTS dans cette
// branche. Les nœuds marqués `act` AMÉLIORENT une compétence EXISTANTE
// (X10b/pouvoir actif — sa touche Q est RETIRÉE en X14a1, X10c/touches 1-4)
// — l'arbre ne crée AUCUNE nouvelle touche. Sources des ✧ (main.js) : la
// première dizaine de vagues atteinte, chaque Architecte d'un étage nouveau,
// et +1 tous les 3 sauts quantiques. Data-driven : la table ARBRE CI-DESSUS
// porte tout (noms, descriptions lues par l'onglet ARBRE, effets RÉELS posés
// dans treeFx — agrégat muté par treeApply, JAMAIS recalculé en boucle chaude).
// Ce fichier N'IMPORTE RIEN (les autres le lisent : player/main/atelier/boss/
// enemies) — zéro cycle, zéro allocation en combat.

// ——— LES 5 BRANCHES (couleur et forme = CELLES DU PATRON, règle d'or 2) ——————
export const BRANCHES = [
  { id: 'tri', nom: 'LA LAME', patron: 'LE TRIANGLE', couleur: '#ff4d4d' },
  { id: 'cer', nom: 'LE REMPART', patron: 'LE CERCLE', couleur: '#2f7bff' },
  { id: 'car', nom: 'LA FORGE', patron: 'LE CARRÉ', couleur: '#7cc914' },
  { id: 'hex', nom: "L'ESCADRE", patron: "L'HEXAGONE", couleur: '#22d3c5' },
  { id: 'eto', nom: 'LE CHAOS', patron: "L'ÉTOILE", couleur: '#b06cff' },
];

// ——— LA TABLE : 31 nœuds (5 branches × 3 rangées × 2, + le NŒUD UNIVERSEL
// « TIR PRESSÉ » X14a1) — `row` : 0..2 (rangée 1..3 à l'écran) · `act` : la
// compétence EXISTANTE améliorée (l'affichage le dit) · `desc(l)` : effet AU
// NIVEAU l (l=0 = promesse, lu par le survol — « effet actuel → suivant »,
// règle X8a) · `apply(fx, l)` : pose SA contribution dans treeFx (appelé
// UNIQUEMENT au chargement/achat/reset).
export const ARBRE = [
  // ——— TRIANGLE « LA LAME » : le plomb qui mord ——————————————————————————————
  { id: 'tri1a', b: 'tri', row: 0, name: 'AFFÛTAGE', act: '',
    desc: (l) => l ? `Le plomb du canon mord plus fort : DÉGÂTS +${5 * l} %.`
      : '+5 % de dégâts au canon par niveau (jusqu\'à +25 %).',
    apply: (fx, l) => { fx.dmg = 1 + 0.05 * l; } },
  { id: 'tri1b', b: 'tri', row: 0, name: 'COUP MORTEL', act: '',
    desc: (l) => l ? `${4 * l} % de chance qu'un tir du canon TUÉ NET un ennemi qui n'est pas boss.`
      : '4 % par niveau qu\'un tir tue net un ennemi non-boss (20 % au max).',
    apply: (fx, l) => { fx.killC = 0.04 * l; } },
  { id: 'tri2a', b: 'tri', row: 1, name: 'CRITIQUE CHIRURGICAL', act: '',
    desc: (l) => l ? `+${3 * l} % de coups CRITIQUES (les chiffres jaunis montent).`
      : '+3 % de critiques par niveau (jusqu\'à +15 %).',
    apply: (fx, l) => { fx.crit = 0.03 * l; } },
  { id: 'tri2b', b: 'tri', row: 1, name: 'FUREUR DES LAMES', act: '',
    desc: (l) => l ? `+${8 * l} % de dégâts contre les BOSS — la lame affine contre les géants.`
      : '+8 % de dégâts aux boss par niveau (jusqu\'à +40 %).',
    apply: (fx, l) => { fx.bossM = 1 + 0.08 * l; } },
  { id: 'tri3a', b: 'tri', row: 2, name: 'FRAPPE CÉLESTE', act: 'FRAPPE ORBITALE (touche 1)',
    desc: (l) => { const r = 1 + (l >= 2 ? 1 : 0) + (l >= 4 ? 1 : 0);
      return l ? `La FRAPPE ORBITALE tombe avec ${r} RAYONS — chaque rayon prend la menace la plus forte restante, en PLEIN dégât.`
        : `Niveau 2 : +1 rayon · niveau 4 : encore +1 (la frappe frappe PLUSIEURS cibles).`; },
    apply: (fx, l) => { fx.fray = (l >= 2 ? 1 : 0) + (l >= 4 ? 1 : 0); } },
  { id: 'tri3b', b: 'tri', row: 2, name: 'EXÉCUTION', act: '',
    desc: (l) => l ? `Les ennemis sous 25 % de leurs PV prennent +${12 * l} % de dégâts — la fin est facile à trouver.`
      : '+12 % par niveau aux dégâts sur les ennemis sous 25 % de leurs PV.',
    apply: (fx, l) => { fx.execM = 1 + 0.12 * l; } },

  // ——— CERCLE « LE REMPART » : encaisser, respirer, repousser ————————————————
  { id: 'cer1a', b: 'cer', row: 0, name: 'ARC LARGE', act: '',
    desc: (l) => l ? `L'arc du déflecteur s'ouvre de +${6 * l}° — plus d'orbes ATTRAPÉES et renvoyées.`
      : '+6° d\'arc par niveau : le déflecteur attrape plus large.',
    apply: (fx, l) => { fx.arcD = 6 * l; } },
  { id: 'cer1b', b: 'cer', row: 0, name: 'SECOND SOUFFLE', act: '',
    desc: (l) => l ? `À la mort : ${l} vie(s) RENDUE(S) — UNE SEULE FOIS par run.`
      : 'Une fois mort, rend 1 vie par niveau (une seule résurrection par run).',
    apply: (fx, l) => { fx.revL = l; } },
  // X16b — LE NŒUD « VIE EN PLUS » : remplace tout ce qui parlait du TEMPS de
  // déflecteur (arcBonus, BARRIÈRE, COQUILLE — morts avec X10a/X16b) : un
  // bouclier AU DÉPART de chaque partie (il saute à la place d'une vie au bas).
  { id: 'cer1c', b: 'cer', row: 0, name: 'BOUCLIER DU DÉPART', act: '',
    desc: (l) => l ? `Chaque partie commence avec ${l} bouclier en plus — il saute à la place d'une vie.`
      : '+1 bouclier au début de chaque partie (une fois par run).',
    apply: (fx, l) => { fx.shield0 = l; } },
  // X14a1 — LE NŒUD UNIVERSEL (remplace « PAS DE CÔTÉ » ✗ esquive) : la
  // CADENCE du canon — LE geste partagé de TOUTE la flotte (clic GAUCHE
  // maintenu = tir, X14a1). Universel : aucune classe, aucun vaisseau.
  { id: 'cer1u', b: 'cer', row: 0, name: 'TIR PRESSÉ', act: '',
    desc: (l) => l ? `La cadence du canon monte de ${8 * l} % — le geste partagé mord plus souvent.`
      : '+8 % de cadence par niveau (jusqu\'à +40 %) — universel : toute la flotte.',
    apply: (fx, l) => { fx.cad = 0.08 * l; } },
  { id: 'cer2a', b: 'cer', row: 1, name: 'TEMPS SUSPENDU', act: '',
    desc: (l) => l ? `Le CHRONO des boss gagne +${3 * l} s — le siège se paie en patience.`
      : '+3 s au chrono de chaque boss par niveau.',
    apply: (fx, l) => { fx.bossT = 3 * l; } },
  { id: 'cer2b', b: 'cer', row: 1, name: 'MÉDITATION', act: '',
    desc: (l) => l ? `La MANA se recharge ${15 * l} % plus vite — les compétences reviennent.`
      : '+15 % de régénération de mana par niveau.',
    apply: (fx, l) => { fx.manaMul = 1 + 0.15 * l; } },
  { id: 'cer3a', b: 'cer', row: 2, name: 'DERNIER REMPART', act: '',
    desc: (l) => l ? `À la DERNIÈRE vie : dégâts +${15 * l} % — les murs se battent.`
      : '+15 % par niveau aux dégâts quand il ne reste qu\'une vie.',
    apply: (fx, l) => { fx.lastM = 1 + 0.15 * l; } },
  { id: 'cer3b', b: 'cer', row: 2, name: 'ÉPINE ASTRALE', act: '',
    desc: (l) => l ? `L'ennemi qui nous TOUCHE prend ${5 * l} dégâts — le rempart a des dents.`
      : 'L\'ennemi qui nous touche prend 5 dégâts par niveau.',
    apply: (fx, l) => { fx.thorn = 5 * l; } },

  // ——— CARRÉ « LA FORGE » : O1 — l'or et les coûts sont MORTS. Ces nœuds portent
  // désormais des DÉGÂTS, la CADENCE, l'ULTIME et des ✧ (mêmes clés recyclées —
  // les sauvegardes gardent leurs niveaux ; seules les LECTURES ont changé). ———
  { id: 'car1a', b: 'car', row: 0, name: 'AVARICE', act: '',
    desc: (l) => l ? `TOUTES les morsures sont grossies : +${6 * l} % de dégâts — la forge compte deux fois.`
      : '+6 % de dégâts par niveau (jusqu\'à +30 %).',
    apply: (fx, l) => { fx.goldM = 1 + 0.06 * l; } },       // O1 : la clé goldM est RECYCLÉE — elle porte les dégâts (lue par recalcShipMul, main.js)
  { id: 'car1b', b: 'car', row: 0, name: 'TRÉSOR DE BOSS', act: '',
    desc: (l) => l ? `Les ÉTAGES paient +${40 * l} % de ✧ — l'Architecte gardait mieux que ça.`
      : '+40 % de ✧ aux étages par niveau.',
    apply: (fx, l) => { fx.coffM = 1 + 0.4 * l; } },        // O1 : coffM multiplie les ✧ des étages (floorFell, main.js) — le coffre d'or est mort
  { id: 'car2a', b: 'car', row: 1, name: 'ATELIER EFFICACE', act: '',
    desc: (l) => l ? `La forge cadence +${3 * l} % — les morsures viennent plus vite.`
      : '+3 % de cadence par niveau.',
    apply: (fx, l) => { fx.costM = 1 + 0.03 * l; } },       // O1 : la clé costM est RECYCLÉE — elle porte la CADENCE (lue par cadenceMul, atelier.js)
  { id: 'car2b', b: 'car', row: 1, name: 'MARCHÉ NOIR', act: '',
    desc: (l) => l ? `L'ULTIME frappe +${3 * l} % plus fort — on recrute à bas prix.`
      : '+3 % de dégâts d\'ULTIME par niveau.',
    apply: (fx, l) => { fx.heroCostM = 1 + 0.03 * l; } },   // O1 : heroCostM porte les dégâts d'ULTIME (lu par pouvoirMul, atelier.js)
  { id: 'car3a', b: 'car', row: 2, name: "MAIN D'OR", act: "MAIN D'OR (touche 2)",
    desc: (l) => l ? `La MAIN D'OR DOUBLE les dégâts pendant sa durée — +½ par niveau de compétence et par niveau du nœud.`
      : '+½ aux dégâts de la MAIN D\'OR (par niveau de compétence et du nœud).',
    apply: (fx, l) => { fx.midasX = l; } },                 // O1 : midasX gonfle les DÉGÂTS de la compétence (trySkill → ship.midasK) — l'or pleuvait autrefois
  { id: 'car3b', b: 'car', row: 2, name: 'CHASSE', act: '',
    desc: (l) => l ? `Le butin des ennemis monte de ${2 * l} % — les capsules tombent plus grasses.`
      : '+2 % de butin par niveau (les capsules paient plus).',
    apply: (fx, l) => { fx.dropB = 0.02 * l; } },

  // ——— HEXAGONE « L'ESCADRE » : l'appel multiplié (S4 — les effets des
  // héros sont REPORTÉS sur la ligne POUVOIR de la forge) ————————————————
  { id: 'hex1a', b: 'hex', row: 0, name: 'AILIERS RENFORCÉS', act: '',
    desc: (l) => l ? `L'ULTIME frappe +${8 * l} % plus fort — la foudre est une artillerie.`
      : '+8 % de dégâts à l\'ULTIME (POUVOIR) par niveau.',
    apply: (fx, l) => { fx.ailM = 1 + 0.08 * l; } },
  { id: 'hex1b', b: 'hex', row: 0, name: 'CADENCE D\'ESCADRE', act: '',
    desc: (l) => l ? `La jauge d'appel se remplit +${6 * l} % plus vite — les plombs pleuvent en formation.`
      : '+6 % au remplissage de la jauge d\'ULTIME par niveau.',
    apply: (fx, l) => { fx.ailF = 1 + 0.06 * l; } },
  { id: 'hex2a', b: 'hex', row: 1, name: 'FORMATION', act: '',
    desc: (l) => l ? `Tant que le BOSS vit, les ailiers visent ENSEMBLE — une salve, une cible.`
      : 'Les ailiers ciblent le boss dès qu\'il est en lice.',
    apply: (fx, l) => { fx.form = l; } },
  { id: 'hex2b', b: 'hex', row: 1, name: 'CLONE ÉTENDU', act: 'CLONE (touche 3)',
    desc: (l) => l ? `Le CLONE dure +${l} s de plus — le double tient la ligne davantage.`
      : '+1 s au CLONE par niveau (12 s de base).',
    apply: (fx, l) => { fx.cloneS = l; } },
  { id: 'hex3a', b: 'hex', row: 2, name: "PRIME DE L'ESCADRE", act: '',
    desc: (l) => l ? `Chaque tranche de 50 niveaux de POUVOIR porte le vaisseau : +${2 * l} % de dégâts.`
      : '+2 % de dégâts au vaisseau PAR tranche de 50 niveaux de POUVOIR, par niveau.',
    apply: (fx, l) => { fx.primeP = 0.02 * l; } },
  { id: 'hex3b', b: 'hex', row: 2, name: 'CHANT DE GUERRE', act: 'TOUTES les compétences (touches 1-4)',
    desc: (l) => l ? `Les compétences coûtent −${l} de mana — le chœur les rend moins chères.`
      : '−1 de mana par niveau sur chaque compétence (plancher 10).',
    apply: (fx, l) => { fx.manaD = l; } },

  // ——— ÉTOILE « LE CHAOS » (ex-Spirale) : chaînes, reliques, hasard —————————
  { id: 'eto1a', b: 'eto', row: 0, name: 'CHAÎNES', act: '',
    desc: (l) => l ? `La chaîne d'arcs saute de +${l} maillon(s) — le ciel s'électrise plus loin.`
      : '+1 maillon à la CHAÎNE d\'arcs par niveau.',
    apply: (fx, l) => { fx.chainL = l; } },
  { id: 'eto1b', b: 'eto', row: 0, name: 'PROSPÉRITÉ', act: '',
    desc: (l) => l ? `Les RELIQUES ◆ des sauts quantiques montent de ${10 * l} % — le chaos paie.`
      : '+10 % aux reliques ◆ du saut par niveau.',
    apply: (fx, l) => { fx.relicM = 1 + 0.1 * l; } },
  { id: 'eto2a', b: 'eto', row: 1, name: 'SAUT DE VAGUE', act: '',
    desc: (l) => l ? `${4 * l} % de chance de SAUTER une vague ordinaire — l'essaim se téléporte plus loin.`
      : '4 % par niveau de sauter une vague ordinaire (le boss ne se saute pas).',
    apply: (fx, l) => { fx.skipP = 0.04 * l; } },
  { id: 'eto2b', b: 'eto', row: 1, name: 'ÉTOILE FILANTE', act: '',
    desc: (l) => l ? `${4 * l} % de chance que le BUTIN d'un kill DOUBLE — le ciel tombe en capsules.`
      : '4 % par niveau que le butin d\'un kill double.',
    apply: (fx, l) => { fx.luckyP = 0.04 * l; } },          // O1 : luckyP double les UNITÉS de loot (feedLoot, main.js) — l'or doublé est mort
  { id: 'eto3a', b: 'eto', row: 2, name: 'TURBO SAUT', act: '',
    desc: (l) => l ? `Les ✧ du SAUT montent de ${15 * l} % — la run 2 démarre en selle.`
      : '+15 % aux ✧ du saut, par niveau.',
    apply: (fx, l) => { fx.hsM = 1 + 0.15 * l; } },         // O1 : hsM multiplie les ✧ du saut (commitSaut, main.js) — l'or de départ rapide est mort
  { id: 'eto3b', b: 'eto', row: 2, name: 'DESTIN', act: '',
    desc: (l) => l ? `Tous les 3 sauts : +${l} ✧ SUPPLÉMENTAIRE(S) — le chaos écrit la suite.`
      : '+1 ✧ par saut de 3, par niveau (les points de l\'arbre accréditent leur propre branche).',
    apply: (fx, l) => { fx.destin = l; } },
];

// ——— L'ÉTAT MÉMORISÉ (x6.pts / x6.tree côté stockage — main.js sauve) —————————
export const TREE = { pts: 0, lv: {} }; // ✧ disponibles + niveaux des 31 nœuds

// ——— L'AGRÉGAT DES EFFETS : posé par treeApply, LU en boucle chaude (jamais
// recalculé là) — même école que heroFx/gearFx (atelier.js). Le défaut = TOUT
// neutre : un arbre vide ne coûte RIEN au « canvas run +0 ».
export const treeFx = {
  dmg: 1, killC: 0, crit: 0, critD: 0, bossM: 1, execM: 1, lastM: 1, fray: 0, // TRIANGLE · O1 : critD — le multiplicateur CRITIQUE (CHANCE II, arbre-vaisseaux.js)
  arcD: 0, revL: 0, bossT: 0, manaMul: 1, thorn: 0,                   // CERCLE
  cad: 0,                                                            // …+ X14a1 : NŒUD UNIVERSEL « TIR PRESSÉ » (cadence du canon)
  goldM: 1, coffM: 1, costM: 1, heroCostM: 1, midasX: 0, dropB: 0,    // CARRÉ
  ailM: 1, ailF: 1, form: 0, cloneS: 0, primeP: 0, manaD: 0,          // HEXAGONE
  chainL: 0, relicM: 1, skipP: 0, luckyP: 0, hsM: 1, destin: 0,       // ÉTOILE
};
const FX0 = { ...treeFx }; // l'ATTRAPAGE du neutre — treeApply ré-arme depuis ici

/** X11c — REPOSER treeFx depuis TREE.lv (chargement, achat, reset — FROID). */
export function treeApply() {
  Object.assign(treeFx, FX0);
  for (const n of ARBRE) { const l = TREE.lv[n.id] ?? 0; if (l > 0) n.apply(treeFx, l); }
}

/** X11c — CHARGER l'arbre depuis le x6 persistant (une fois au démarrage). */
export function treeInit(x6) {
  TREE.pts = Number(x6.pts) || 0;
  TREE.lv = x6.tree && typeof x6.tree === 'object' ? { ...x6.tree } : {};
  // X14a1 — « PAS DE CÔTÉ » est MORT avec l'ESQUIVE : ses niveaux RENDENT
  // leurs ✧ au compteur (l'id sort de la table — le remboursement est UNIQUE,
  // il ne se répète pas au reload : l'entrée disparaît de TREE.lv).
  if (TREE.lv.cer1c) { TREE.pts += TREE.lv.cer1c | 0; delete TREE.lv.cer1c; }
  treeApply();
}

/** Niveau du nœud `id` (0 = jamais placé). */
export function treeLvl(id) { return TREE.lv[id] ?? 0; }

/** Points PLACÉS dans la rangée `row` d'une branche (la règle des 5 points). */
export function treeRowPts(b, row) {
  let s = 0;
  for (const n of ARBRE) if (n.b === b && n.row === row) s += TREE.lv[n.id] ?? 0;
  return s;
}

/** Une rangée s'ouvre quand la PRÉCÉDOTE a 5 points dans la branche (TT2). */
export function treeRowUnlocked(b, row) { return row === 0 || treeRowPts(b, row - 1) >= 5; }

/** TOTAL des ✧ placés (la RÉINITIALISER les rend tous). */
export function treeSpent() {
  let s = 0;
  for (const n of ARBRE) s += TREE.lv[n.id] ?? 0;
  return s;
}

// ——— LES ICÔNES CUITES : chaque nœud porte LA FORME de sa branche ————————————
// Cuites ICI (prewarm → dataURL mis en cache) — l'onglet ARBRE ne fait que
// bliter, jamais un path par frame (« canvas run +0 »). 48×48, liseré blanc.
const ICON_CACHE = {};

function drawShape(g, forme, r) {
  g.beginPath();
  if (forme === 'triangle') { g.moveTo(0, -r); g.lineTo(r * 0.95, r * 0.72); g.lineTo(-r * 0.95, r * 0.72); }
  else if (forme === 'cercle') { g.arc(0, 0, r * 0.88, 0, Math.PI * 2); }
  else if (forme === 'carré') { const s = r * 0.82; g.rect(-s, -s, s * 2, s * 2); }
  else if (forme === 'hexagone') {
    for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; g[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  } else { // étoile à cinq branches (L'ÉTOILE — DA X10b)
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r;
      g[k ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
    }
  }
  g.closePath();
}

/** Cuire les 5 icônes de branche (appelé au prewarm — une fois). */
export function bakeTreeIcons() {
  for (const b of BRANCHES) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 48;
    const g = cv.getContext('2d');
    g.translate(24, 25);
    drawShape(g, PATRON_FORME[b.id] ?? 'cercle', 19);
    g.fillStyle = b.couleur; g.fill();
    g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.stroke();
    ICON_CACHE[b.id] = cv.toDataURL();
  }
}

/** La forme dessinée par branche (miroir de patrons.js — sans l'importer). */
const PATRON_FORME = { tri: 'triangle', cer: 'cercle', car: 'carré', hex: 'hexagone', eto: 'etoile' };

/** L'icône CUITES d'une branche (dataURL — l'ARBRE blit, jamais un path). */
export function treeIconURL(id) { return ICON_CACHE[id] ?? ''; }

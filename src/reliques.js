// ——— X9b (v0.20.1) LE PRESTIGE « SAUT QUANTIQUE » — data-driven ICI —————————
// Façon TAP TITANS : dès la vague SAUT_WAVE, le bouton « ⟲ SAUT QUANTIQUE »
// termine VOLONTAIREMENT la run — on repart vague 1 avec l'or et l'atelier à
// ZÉRO, mais on gagne des RELIQUES ◆ (les Noyauxexistentifs, RENOMMÉS — la
// monnaie méta de storage.js reste `x6.noyaux`). Mourir ne paie que 50 % du
// montant : le saut volontaire AVANT de mourir est la vraie récompense.
//
// X11b-bis (v0.20.2) — LE PRESTIGE DOIT PAYER : le constat 95 → 90 dit que la
// dilution du round-robin ne suffisait pas. Trois leviers FIXES, tous ICI :
//   1. RELIC_BASE_PCT — chaque ◆ GAGNÉ À VIE (dépensé ou non) donne +2 % de
//      DÉGÂTS, en ADDITIF (mult. = 1 + 0,02 × ◆total) — fusé dans RUN_ART au
//      lancement (computeRunArt), jamais en boucle chaude. O1 : le « +2 % or »
//      est mort (l'or n'existe plus) — le bonus de base ne porte QUE les dégâts.
//   2. SAUT_SHOW_WAVE — le bouton HUD n'apparaît qu'à la vague 40 (en dessous,
//      le gain est ridicule) ; il pulse UNE fois en stagnation (2 boss ratés).
//   3. JUMP_HEADSTART — O1 : la run 2 commence À LA VAGUE (vague max × 0,25)
//      DE LA TABLE DE FORGE — fini les 30 vagues faciles à la main. L'ex-or de
//      départ (jumpHeadstartGold — courbe OR_PER_HP) est MORT avec l'économie ;
//      le TURBO SAUT ✧ (arbre.js, clé hsM) porte les ✧ du saut à la place.

//
// La formule est FIXE : reliques = (vague max − SAUT_BASE)^RELIC_POW × bonus
// du LIVRE DES ÉTOILES. Les ARTEFACTS s'achètent en ◆ (PERMANENTS, niveaux
// illimités, coût croissant) et se lisent dans la table ci-dessous — effets
// FUSIONNÉS dans RUN_ART au lancement d'UNIQUEMENT une fois par run
// (computeRunArt) : la boucle chaude ne fait que lire, zéro allocation.


// ——— LE SAUT : sa porte et SA formule (constantes FIXES, jamais adaptatives) —
export const SAUT_WAVE = 40;   // SAUT2a : vague d'OUVERTURE du bouton (HUD + panneau droit) — MÊME valeur que SAUT_SHOW_WAVE
export const SAUT_BASE = 20;   // « vague max − 20 » : en dessous, RIEN ne paie
export const RELIC_POW = 1.6;  // exposant FIXE de la courbe de reliques
export const DEATH_SHARE = 0.5; // mourir ne paie que la MOITIÉ du saut

// ——— X11b-bis : LE PRESTIGE DOIT PAYER (constantes FIXES, data-driven ICI) ———
export const RELIC_BASE_PCT = 0.02; // chaque ◆ GAGNÉ À VIE : +2 % dégâts — ADDITIF (O1 : le « +2 % or » est mort)
export const SAUT_SHOW_WAVE = 40;   // le bouton « SAUT QUANTIQUE » n'apparaît qu'à la vague 40
export const SAUT_FORCE_WAVE = 60; // SAUT2a : la vague OBLIGATOIRE du cycle — son écran s'ouvre SANS « PAS ENCORE » (« Le cycle est complet : saut obligatoire »)
export const JUMP_HEADSTART = 0.25; // O1 : run 2 — départ À LA VAGUE (vague max × 0,25) de la table FORGE_PAR_VAGUE

/** Le multiplicateur DE BASE du ◆ TOTAL À VIE (`x6.noyTot` — dépensé ou non) :
 *  ADDITIF, `1 + 0,02 × ◆`. Fusé dans RUN_ART.dmg ET .gold au lancement — les
 *  artefacts (LAME, FORGE) se MULTIPLIENT par-dessus, jamais l'inverse. */
export function relicBaseMul(noyTot = 0) { return 1 + RELIC_BASE_PCT * Math.max(0, noyTot); }

/** Le méta DE DÉGÂTS posé par la run : bonus de base × LAME ANCIENNE (×1,1/niv).
 *  LU au lancement et par le récap du saut (« dégâts ×A → ×B ») — jamais en
 *  boucle chaude. */
export function relicMetaDmg(noyTot = 0, lameLvl = 0) {
  return relicBaseMul(noyTot) * Math.pow(1.1, lameLvl);
}

// O1 — jumpHeadstartGold (l'or de départ lit OR_PER_HP × waveHpTotal) EST MORT :
// le départ rapide se lit EN VAGUES (JUMP_HEADSTART × vague max — posé par
// commitSaut dans main.js, consommé au lancement). Les liaisons vers atelier /
// enemies tombent avec lui.

/** Les RELIQUES ◆ d'un SAUT VOLONTAIRE à la vague `mw` (× relMul = LIVRE). */
export function relicGain(mw, relMul = 1) {
  return Math.round(Math.pow(Math.max(0, mw - SAUT_BASE), RELIC_POW) * relMul);
}

// ——— LA TABLE DES ARTEFACTS (une ligne = un NŒUD RELIQUE de l'ARBRE ✧) ————————
// S5 : les artefacts ne vivent plus dans `x6.art` — leurs NIVEAUX sont des
// NŒUDS de l'arbre (TREE.lv, mêmes id : aucune collision avec les 31 nœuds).
// `base` : coût ✧ du 1er niveau · `growth` : × coût par niveau (ILLIMITÉ).
// `icon` : forme géométrique CUITES au prewarm (bakeRelicIcons) + la couleur
// du PATRON quand il existe (règle d'or 2 — une couleur = un patron).
// `per` : palier de niveaux (NOYAU D'ORBE : +1 bouclier TOUS les 5 niveaux).
export const ARTEFACTS = [
  { id: 'lame', name: 'LAME ANCIENNE', icon: 'tri', base: 40, growth: 1.35,
    desc: '+10 % de dégâts par niveau — multiplicateur sur tout.' },
  { id: 'orbe', name: "NOYAU D'ORBE", icon: 'cer', base: 30, growth: 1.4, per: 5,
    desc: '+1 BOUCLIER de départ tous les 5 niveaux — l\'arc s\'ouvre dès le lancement, plus longtemps.' },
  { id: 'forge', name: 'FORGE CUBIQUE', icon: 'car', base: 35, growth: 1.35,
    desc: '+8 % de dégâts par niveau — la forge cubique compte double.' }, // O1 : l'or est mort — l'artefact porte les DÉGÂTS (computeRunArt)
  { id: 'hexa', name: 'MATRICE HEX', icon: 'hex', base: 30, growth: 1.35,
    desc: 'L\'Ultime : +20 % de dégâts par niveau.' }, // S4 : reporté des ailiers-héros sur POUVOIR
  { id: 'livre', name: 'LIVRE DES ÉTOILES', icon: 'spi', base: 60, growth: 1.45,
    desc: '+5 % d\'ÉTOILES gagnées au saut par niveau — la priorité des experts.' },
  { id: 'sablier', name: 'SABLIER', icon: 'sablier', base: 45, growth: 1.4,
    desc: '+3 s au chronomètre des boss par niveau.' },
  { id: 'carte', name: 'CARTE STELLAIRE', icon: 'carte', base: 80, growth: 1.6,
    desc: 'Commence la partie à la vague (niveau × 2) — saute le début facile.' },
];

// ——— L'ÉCONOMIE DES NIVEAUX : coût FIXE croissant (`base × growth^lvl`) ——————
// S5 : les niveaux se LISENT DANS L'ARBRE (TREE.lv — reliques.js importe arbre,
// qui n'importe RIEN : zéro cycle). Une seule monnaie : les ✧ ÉTOILES.
import { TREE } from './arbre.js';
/** Le niveau POSSEDÉ d'un artefact (nœud RELIQUE de l'arbre — 0 si vide). */
export function artLvl(id) { return TREE.lv[id] ?? 0; }
/** Le coût ✧ du PROCHAIN niveau (l'index `lvl` courant = le suivant à payer). */
export function artCost(a, lvl) { return Math.round(a.base * Math.pow(a.growth, lvl)); }
/** Le palier atteint d'un artefact « par palier » (NOYAU D'ORBE) — 0 si vide. */
export function artPer(a, lvl) { return a.per ? Math.floor(lvl / a.per) : lvl; }

/** Texte « effet actuel → suivant » du RELIQUAIRE (pur — lu au rendu SEUL). */
export function artEffect(a, lvl) {
  switch (a.id) {
    case 'lame': return `×${(Math.pow(1.1, lvl)).toFixed(2)} → ×${(Math.pow(1.1, lvl + 1)).toFixed(2)} dégâts`;
    case 'orbe': { const u = artPer(a, lvl); return `${u} bouclier${u > 1 ? 's' : ''} → ${artPer(a, lvl + 1)} au lancement`; }
    case 'forge': return `or ×${(Math.pow(1.15, lvl)).toFixed(2)} → ×${(Math.pow(1.15, lvl + 1)).toFixed(2)}`;
    case 'hexa': return `ultime ×${(Math.pow(1.2, lvl)).toFixed(2)} → ×${(Math.pow(1.2, lvl + 1)).toFixed(2)}`; // S4 : ex « ailiers » — REPORTÉ sur POUVOIR
    case 'livre': return `+${5 * lvl} % → +${5 * (lvl + 1)} % d'étoiles`; // S5 : les ✧ sont LA monnaie
    case 'sablier': return `chrono +${3 * lvl} s → +${3 * (lvl + 1)} s`;
    case 'carte': return `départ vague ${Math.max(1, lvl * 2)} → ${Math.max(1, (lvl + 1) * 2)}`;
    default: return '';
  }
}

// ——— RUN_ART : LES AGRÉGATS DE LA RUN (alloué UNE fois, recomputé au lancement)
// Lus en combat et par l'atelier : zéro recalcul, zéro allocation en boucle.
export const RUN_ART = {
  dmg: 1,        // LAME ANCIENNE + FORGE CUBIQUE : × dégâts (multiplicatif sur tout) — O1 : l'or est mort, la forge cubique porte les DÉGÂTS
  ail: 1,        // MATRICE HEX : × dégâts de l'ULTIME (S4 — reporté des héros ; lu par pouvoirMul)
  rel: 1,        // LIVRE DES ÉTOILES : × reliques au saut
  bossT: 0,      // SABLIER : + s au chrono des boss
  startWave: 1,  // CARTE STELLAIRE : vague de départ
  shieldUnits: 0,// NOYAU D'ORBE : boucliers d'arc au lancement (paliers de 5)
};

/** FUSIONNE les artefacts posés dans RUN_ART — APPELÉ au lancement seulement.
 *  S5 : les niveaux se lisent dans l'ARBRE (TREE.lv — nœuds RELIQUES) ; le
 *  ✧ TOTAL À VIE (x6.noyTot — dépensé ou non) donne SON bonus de base ADDITIF
 *  (+2 % dégâts par ✧ — O1 : l'or est mort) — LAME et FORGE se multiplient
 *  PAR-DESSUS (relicMetaDmg), le bonus de base ne dilue jamais les artefacts. */
export function computeRunArt(x6) {
  const L = (id) => artLvl(id);
  const tot = x6?.noyTot ?? 0; // X11b-bis : le total À VIE — la mémoire du prestige
  RUN_ART.dmg = relicMetaDmg(tot, L('lame')) * Math.pow(1.08, L('forge')); // base ×(1+0,02✧) · LAME ×1,1/niv · O1 : FORGE CUBIQUE ×1,08/niv en DÉGÂTS (l'or est mort)
  RUN_ART.ail = Math.pow(1.2, L('hexa'));
  RUN_ART.rel = 1 + 0.05 * L('livre');
  RUN_ART.bossT = 3 * L('sablier');
  const c = L('carte');
  RUN_ART.startWave = Math.max(1, c * 2);
  const o = ARTEFACTS[1]; // NOYAU D'ORBE : +1 bouclier TOUS les 5 niveaux
  RUN_ART.shieldUnits = artPer(o, L('orbe'));
  return RUN_ART;
}

// ——— LES ICÔNES GÉOMÉTRIQUES : CUITES UNE FOIS (dataURL en cache) ———————————
// « canvas run +0 » : le RELIQUAIRE (HTML) ne fait que poser des <img>.
const iconCache = new Map(); // id → dataURL

function drawIcon(g, shape, col, S) {
  const c = S / 2; // le centre — chaque forme est un PATH simple et LISIBLE
  g.lineWidth = 2.4;
  g.strokeStyle = '#f4f8ff'; // liseré blanc : la recette des icônes de patrons
  g.fillStyle = col;
  g.beginPath();
  if (shape === 'tri') { g.moveTo(c, 5); g.lineTo(S - 6, S - 7); g.lineTo(6, S - 7); }
  else if (shape === 'car') { g.rect(7, 7, S - 14, S - 14); }
  else if (shape === 'hex') {
    for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 3; const x = c + Math.cos(a) * (c - 5), y = c + Math.sin(a) * (c - 5); i ? g.lineTo(x, y) : g.moveTo(x, y); }
  } else if (shape === 'spi') { // l'ÉTOILE à cinq branches — le patron violet
    for (let i = 0; i < 10; i++) { const r = i % 2 ? (c - 5) * 0.45 : c - 5; const a = -Math.PI / 2 + (i * Math.PI) / 5; const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r; i ? g.lineTo(x, y) : g.moveTo(x, y); }
  } else if (shape === 'sablier') { // deux triangles opposés — LE temps qui file
    g.moveTo(7, 5); g.lineTo(S - 7, 5); g.lineTo(c, c); g.closePath();
    g.moveTo(7, S - 5); g.lineTo(S - 7, S - 5); g.lineTo(c, c); g.closePath();
  } else if (shape === 'carte') { // la CARTE : rectangle + son étoile gravée
    g.rect(8, 5, S - 16, S - 10);
    g.moveTo(c, c - 7);
    for (let i = 1; i < 10; i++) { const r = i % 2 ? 3 : 7; const a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); }
  } else { g.arc(c, c, c - 6, 0, Math.PI * 2); } // cer — le disque
  g.closePath();
  g.fill();
  g.stroke();
}

/** L'icône CUITES d'un artefact (dataURL — mis en cache à la première fois). */
export function relicIconURL(id) {
  let u = iconCache.get(id);
  if (u) return u;
  const a = ARTEFACTS.find((k) => k.id === id);
  const cv = document.createElement('canvas');
  cv.width = cv.height = 36;
  const g = cv.getContext('2d');
  // Couleur de PATRON quand elle existe (règle d'or 2), sinon or / glace.
  const col = { tri: '#ff4d4d', cer: '#2f7bff', car: '#7cc914', hex: '#22d3c5', spi: '#b06cff', sablier: '#ffd166', carte: '#9ff3ff' }[a.icon] ?? '#ffd166';
  g.shadowColor = col; g.shadowBlur = 7; // le halo cuit UNE fois pour toutes
  drawIcon(g, a.icon, col, 36);
  u = cv.toDataURL();
  iconCache.set(id, u);
  return u;
}

/** PREWARM : cuit les SEPT icônes au chargement (jamais dans la boucle). */
export function bakeRelicIcons() { for (const a of ARTEFACTS) relicIconURL(a.id); }
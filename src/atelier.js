// ——— X10c L'ATELIER AU NIVEAU DE TAP TITANS ————————————————————————————————
// L'OR ● des kills (montant ∝ PV RÉELS de l'ennemi — maxHp + bouclier, table
// OR_PER_HP) paie des améliorations À NIVEAUX ILLIMITÉS. X10c pousse le truc
// BEAUCOUP plus loin, façon Tap Titans :
//   1. QUATRE LIGNES D'OR (S4 — LA FORGE) : CANON · CADENCE · ARMEMENT et
//      POUVOIR. Les 5 ailiers-HÉROS (niveaux ×1,075 + paliers) sont MORTS :
//      POUVOIR monte l'ULTIME (+4 %/niveau, jauge +5 % tous les 10 niveaux) ;
//      la puissance des héros passifs revient au CANON (effet/niveau ×1,15).
//      Les ailiers CUITs volent TOUJOURS à chaque appel de l'ultime.
//   2. DES COMPÉTENCES À MANA (Frappe céleste / Main de Midas / Clone…) — une
//      barre de MANA se recharge avec le temps ; 4 compétences achetables et
//      améliorables à l'or, touches 1-2-3-4.
//   3. DE L'ÉQUIPEMENT DE BOSS (façon Tap Titans/PoE) — chaque boss lâche UNE
//      pièce (CANON/COQUE/MOTEUR/NOYAU) avec une rareté de couleur et 1-3
//      bonus en % ; on garde la meilleure, l'ancienne se recycle en or.
// Tout est data-driven ICI : tables en tête, effets purs (lus par main.js et
// player.js), rendu HTML pur — zéro DOM hors de renderAtelierHTML.

import { PATRONS, PATRON_ORDER } from './patrons.js'; // une couleur = un patron (règle d'or 2)
import { fmt } from './constants.js';                 // X9a : les grands nombres, UN formateur
import { RUN_ART } from './reliques.js';              // X9b : MATRICE HEX — les artefacts ◆ parlent ICI
import { treeFx } from './arbre.js';                  // X11c : ATELIER EFFICACE / MARCHÉ NOIR / ailiers — l'ARBRE ✧ parle ICI
import { ereShip, ereFadeMix } from './eres.js';      // X18c : les ailiers + le clone suivent la MÊME progression néon → réaliste que le vaisseau du joueur (pools CUITs — aucun dessin par image en plus)

// ——— LA TABLE DE L'ATELIER (toute l'économie vit ici) ——————————————
// `base` : coût du 1er niveau · `growth` : × coût par niveau (×1,07 standard)
// `cap` : plafond de niveaux (absent = illimité) · CANON : les dégâts sont
// DOUBLÉS tous les 25 niveaux (palier — table PALIER_EVERY, canonMul()).
// TEXTES en école X8a : zéro jargon — chacun se lit sans glossaire.
export const ATELIER = {
  canon:    { name: 'CANON',    base: 10, growth: 1.07,
               desc: 'Dégâts de base +34,5 % par niveau — et DOUBLÉS tous les 25 niveaux.' },
  cadence:  { name: 'CADENCE',  base: 14, growth: 1.07, cap: 50,
               desc: 'Cadence de tir +2 % par niveau — jusqu\'au niveau 50 (×2,7 au total).' },
  armement: { name: 'ARMEMENT', base: 30, growth: 1.07,
               desc: 'Dégâts de l\'ESCADRILLE +35 % par niveau — le GRAND COUP mord plus fort.' },
  pouvoir:  { name: 'POUVOIR', base: 10, growth: 1.07, // S4 : MÊME courbe que CANON (base/growth identiques)
               desc: 'L\'ULTIME : +4 % de dégâts par niveau — et la jauge d\'appel se remplit 5 % plus vite tous les 10 niveaux (plafond ×2).' },
};
export const ATELIER_ORDER = ['canon', 'cadence', 'armement', 'pouvoir']; // S4 : POUVOIR = la QUATRIÈME ligne — les 5 héros sont MORTS

export const PALIER_EVERY = 25;   // CANON : ×2 de dégâts tous ces niveaux
export const AILIER_SLOTS = 5;    // S4 : l'ESCADRILLE de l'ultime — les CINQ ailiers volent TOUJOURS (ex-rangs des héros)
// ——— X23 L'ESCADRILLE À L'APPEL : plus de passage AUTOMATIQUE (RAID_EVERY,
// RAID_MIN_T, RAID_STEP et RAID_CRI_T — X22 — sont MORTS). Une JAUGE D'APPEL
// se remplit avec les DÉGÂTS infligés (pleine en ≈ RAID_CHARGE_T s de jeu
// normal au DPS courant, un peu plus vite pendant les boss) ; pleine, le
// JOUEUR l'appelle (bouton « ESCADRILLE » du HUD + touche E) : les héros
// débloqués annoncent leur couloir (RAID_ANNOUNCE s) puis piquent en V sur
// toute la hauteur — ils EFFACENT les tirs ennemis sur leur passage et versent
// LE GRAND COUP (≈ RAID_HIT_S s du DPS réel du joueur, réparti sur les ennemis
// touchés — 50 % sur un boss). Les niveaux / rôles / paliers de l'Atelier
// renforcent la frappe et RACCOURCISSENT le remplissage (raidFillMul, main.js).
export const RAID_CHARGE_T = 26;   // s de jeu pour PLEINER la jauge — X23 itéré : 46 → 0,8-3,7 appels/vague · 22 → 2,88/vague et part 7,7 % (SOUS la cible) → 26 vise ≈ 2 appels/vague ET une part 8-15 %
export const RAID_HIT_S = 10;      // s de DPS RÉEL du joueur versées par un appel (boss : 50 %) — X23 itéré : 6 mesuré → part 4,9 % (Flèche) SOUS la cible … 27,4 % (Ricochet) AU-DESSUS → 10 + LE PLAFOND DE PART (raidLaunch : cap ≈ 12 % du total → la part converge dans 8-15 %, plancher 10 % de la morsure — jamais nulle)
export const RAID_BITE_T = 0.25;   // s entre deux MORSURES du grand coup (lisibilité — ≈ 10 par héros et par passage)
export const RAID_DUR = 2.5;       // s : durée d'un passage (entrée → sortie, piqué compris)
export const RAID_ANNOUNCE = 0.5;  // s : flèches au bord + réacteurs AVANT le piqué

// L'économie de l'or : chaque ennemi TUÉ paie ● = max(1, PV RÉELS × OR_PER_HP)
// — PV RÉELS = maxHp + bouclier posé : la courbe infinie (×1,16/vague) et les
// élites sont DÉJÀ dedans (lues au spawn), l'or suit EXACTEMENT ce qu'il a
// fallu mâcher. CALIBRAGE X9a-ter (formule FIXE, rien d'adaptatif) : en FARM
// un niveau de CANON doit s'acheter en ~20-40 s À TOUTE VAGUE.
export const OR_PER_HP = 1.2; // ● par PV mâché — UNE constante, Jamais adaptative

// ——— X9b/X11b : LA COURBE D'OR FIXE « ×1,04 PAR VAGUE » (l'équilibrage du MUR) ———
// TOUT l'or suit cette courbe PROPRE et plus LENTE que les PV (1,16/vague) :
// bosses compris (jackpot = BOSS_GOLD_MUL kills ordinaires). Cet écart est ce
// qui pose le mur naturel entre les vagues 70 et 90 — l'atelier ne rattrape
// plus la horde tout seul. X11b : ×1,10 MESURÉ en dead-heat (voir GOLD_STEP).
export const GOLD_BASE = 12;   // ● par kill à la vague 1 — CALIBRAGE (fullrun X11b)
// (X11b : 6 → 12 MESURÉ — avec BOSS_WAVE_MUL ×30, la première rencontre pend
// au chrono et le FARM d'entraînement doit payer assez vite : ×2 sur la base
// divise par ~2 le nombre de cycles — la SLOPE (GOLD_STEP) bouge quasi rien,
// l'équilibre atelier dépend du TAUX de revenu, pas de son BASE.)
export const GOLD_STEP = 1.04; // × or PAR VAGUE — courbe FIXE, jamais adaptative
// (X11b : 1,10 MESURÉ en dead-heat — le revenu (×1,12/vague horde comprise)
// épinglait le DPS aux PV (×1,16) : TTK PLAT et AUCUN mur de la vague 30 à
// 140. ×1,06 ouvrait l'écart mais trop doucement (TTK ne gagnait que ×1,02 par
// vague) ; à ×1,04 le DPS pousse clairement moins vite que les PV et le mur
// naturel naît dans la bande 70-90 — AVEC BOSS_WAVE_MUL ×30, qui pose le TTK
// sous le chrono là où il doit pincer.)
export const ELITE_GOLD_MUL = 2; // les élites paient le DOUBLE du kill ordinaire
export const BOSS_GOLD_MUL = 50; // un boss paie 50 KILLS ORDINAIRES — le jackpot
// suit AUSSI la courbe lente. MESURE fullrun X9b : une paie ∝ maxHp (OR_PER_HP)
// épinglait le DPS aux PV (TTK plat ≈ 0,5 s de la vague 20 à 90) et AUCUN mur
// ne venait — l'écart or/PV n'existe que si TOUT l'or suit la courbe LENTE.

/** L'or d'un kill ORDINAIRE à la vague `wave` — GOLD_BASE × GOLD_STEP^(v−1). */
export function goldPerKill(wave) {
  return Math.max(1, Math.round(GOLD_BASE * Math.pow(GOLD_STEP, wave - 1)));
}

// ——— S4 : LES HÉROS SONT MORTS ——————————————————————————————
// Les CINQ ailiers-héros (niveaux ×1,075 + paliers 10/25/…/800) ont LAISSÉ
// leur place à la ligne POUVOIR : +4 % d'ultime par niveau, jauge +5 % tous
// les 10 niveaux. Leurs effets PASSIFS (dégâts aux boss, or, critique…) sont
// MORTS ; la puissance pervenue revient au CANON (effet/niveau ×1,15 —
// canonMul) et se REPORTÉ sur POUVOIR pour ce qui parlait des héros
// (MATRICE HEX ◆, AILIERS RENFORCÉS ✧…). Les ailiers CUITs (sprites) et leurs
// couleurs (AILER_COLORS) VIVENT TOUJOURS : l'ESCADRILLE vole à chaque appel.

// ——— X10c LES COMPÉTENCES À MANA (façon TAP TITANS : Frappe céleste…) ———
// Une barre de MANA se recharge avec le temps (MANA_REGEN/s, FIXE) ; chaque
// compétence se PAIE à l'or (niveau 0 → achetée), puis s'améliore (cap).
// Les horloges d'actifs vivent dans `skT` : [—, MAIN D'OR, CLONE, CRI] —
// la FRAPPE est instantanée (son rayon se voit 0,35 s côté rendu).
export const SKILLS = [
  { id: 'frappe', name: 'FRAPPE ORBITALE', key: '1', mana: 45, base: 300, growth: 1.7, cap: 20,
    desc: 'Un rayon géant tombe sur le BOSS (ou l\'ennemi le plus fort) — dégâts = 30 s de ton DPS, ×1,5 par niveau.' },
  { id: 'midas', name: "MAIN D'OR", key: '2', mana: 35, base: 450, growth: 1.7, cap: 20,
    desc: 'Pendant 15 s, chaque ennemi détruit rapporte ×4 or (jusqu\'à ×23 au niveau max).' },
  { id: 'clone', name: 'CLONE', key: '3', mana: 55, base: 600, growth: 1.7, cap: 20,
    desc: 'Un double du vaisseau tire AVEC toi pendant 12 s — ses dégâts suivent ton canon.' },
  { id: 'cri', name: 'CRI DE GUERRE', key: '4', mana: 30, base: 400, growth: 1.7, cap: 20,
    desc: 'L\'appel est IMMÉDIAT : la jauge se remplit sur-le-champ et l\'ESCADRILLE pique aussitôt.' },
];
export const MANA_MAX = 100;   // la jauge — pleine au lancement (FIXE)
export const MANA_REGEN = 4;   // ● de mana par seconde — FIXE, jamais adaptative
export const FRAPPE_SECS = 30; // la FRAPPE ORBITALE paie 30 s de DPS
export const MIDAS_T = 15;     // durée de la MAIN D'OR (s)
export const CLONE_T = 12;     // durée du CLONE (s)
export const CRI_T = 15;       // durée du CRI DE GUERRE (s)
export const CLONE_CD = 0.45;  // s entre deux tirs du double
export const BEAM_T = 0.35;    // durée VISIBLE du rayon (s) — pur juice

// ——— X10c L'ÉQUIPEMENT DE BOSS (façon Tap Titans/PoE) ————————————————
// Chaque boss TUÉ lâche UNE pièce : un EMPLACEMENT (table GEAR_SLOTS), une
// RARETÉ de couleur (pondération FIXE) et 1-3 bonus en % tirés dans SON pool.
// On garde LA MEILLEURE par emplacement ; l'ancienne se RECYCLE en or.
export const GEAR_SLOTS = [
  { id: 'canon', name: 'CANON' }, { id: 'coque', name: 'COQUE' },
  { id: 'moteur', name: 'MOTEUR' }, { id: 'noyau', name: 'NOYAU' },
];
export const GEAR_RARE = [ // rareté → nom, couleur, nb de bonus, puissance
  { name: 'COMMUNE', color: '#e8ecf5', n: 1, power: 1.0 },
  { name: 'RARE', color: '#4da3ff', n: 2, power: 1.7 },
  { name: 'ÉPIQUE', color: '#b06cff', n: 3, power: 2.6 },
  { name: 'LÉGENDAIRE', color: '#ffd166', n: 3, power: 4.0 },
];
const GEAR_RARE_W = [58, 28, 11, 3]; // pondération FIXE du tirage de rareté
// Pool de bonus PAR emplacement (une entrée = un poids — data-driven) :
const GEAR_POOL = { // O1 : l'or est MORT — les bonus « gold » des pièces sont DES DÉGÂTS
  canon: ['dmg', 'dmg', 'crit'], coque: ['fire', 'dmg', 'dmg'],
  moteur: ['fire', 'dmg', 'fire'], noyau: ['dmg', 'crit', 'dmg'],
};
const GEAR_BASE = { dmg: 8, fire: 6, gold: 10, crit: 3 }; // % à puissance ×1
const GEAR_TXT = { dmg: 'dégâts', fire: 'cadence', gold: 'or', crit: 'critique' };

// ——— LES NIVEAUX DE LA RUN (remis à zéro par startOrRestart) ————————————
export const atl = { canon: 0, cadence: 0, armement: 0, pouvoir: 0 }; // S4 : QUATRE lignes — plus de compte DÉRIVÉ « ailiers » (les 5 volent à CHAQUE appel)
export const skillLvl = [0, 0, 0, 0];     // X10c : niveau des compétences (0 = pas achetée)
export const gear = [null, null, null, null]; // X10c : la pièce PAR emplacement
export const atlRun = { mana: MANA_MAX }; // X10c : la MANA de la run (pleine au départ)
export const skT = new Float32Array(SKILLS.length); // horloges d'actifs (pré-allouées)
export const gearFx = { dmg: 0, fire: 0, gold: 0, crit: 0 };   // agrégats des pièces posées

export function resetAtelier() {
  for (const k of ATELIER_ORDER) atl[k] = 0; // S4 : les QUATRE lignes repartent à zéro
  skillLvl.fill(0); resetGear();
  atlRun.mana = MANA_MAX; skT.fill(0);
  applyGearFx();
}

/** S4 — le rabais ✧ APPLIQUÉ AU PRIX : ATELIER EFFICACE porte TOUTES les
 *  lignes ; MARCHÉ NOIR (hex… car2b — les coûts des HÉROS) est REPORTÉ sur
 *  POUVOIR. Le prix lu par le panneau ET la caisse est LE MÊME. */
const costM = (kind) => treeFx.costM * (kind === 'pouvoir' ? treeFx.heroCostM : 1);

/** Coût du PROCHAIN niveau de `kind` (palier borné par `cap`). X11c : le nœud
 *  ATELIER EFFICACE (arbre ✧) RABAISSE — le rabais est APPLIQUÉ ICI pour que
 *  l'affichage et la caisse lisent TOUJOURS le même prix. */
export function atlCost(kind) {
  const r = ATELIER[kind];
  if (r.cap !== undefined && atl[kind] >= r.cap) return Infinity; // déjà au plafond
  return Math.round(r.base * Math.pow(r.growth, atl[kind]) * costM(kind));
}

/** Coût TOTAL de `n` niveaux d'affilée (somme géométrique — table lue). */
export function atlCostN(kind, n) {
  const r = ATELIER[kind];
  let c = 0;
  for (let k = 0; k < n && (r.cap === undefined || atl[kind] + k < r.cap); k++)
    c += Math.round(r.base * Math.pow(r.growth, atl[kind] + k) * costM(kind));
  return c; // (n ≤ quelques centaines : la boucle est hors boucle chaude)
}

/** Combien de niveaux `kind` tient-on pour `gold` ? (mode MAX — table lue). */
export function atlMaxN(kind, gold) {
  const r = ATELIER[kind];
  let c = 0, n = 0;
  while (n < 1000 && (r.cap === undefined || atl[kind] + n < r.cap)) {
    const step = Math.round(r.base * Math.pow(r.growth, atl[kind] + n) * costM(kind));
    if (c + step > gold) break;
    c += step; n++;
  }
  return n;
}

// ——— LES EFFETS (pur — lus par player.js et main.js) ————————————————
/** Multiplicateur de dégâts du CANON : +30 %/niveau, ×2 par palier de 25.
 *  S4 — COMPENSATION DES HÉROS PERDUS : l'effet PAR NIVEAU est multiplié par
 *  ×1,15 (+30 % → +34,5 %) — « FAIS SIMPLE » : pas de niveau-équivalent compté. */
const CANON_PER_LVL = 0.3 * 1.15; // S4 : 0,3 → 0,345 par niveau
export function canonMul() {
  return (1 + CANON_PER_LVL * atl.canon) * Math.pow(2, Math.floor(atl.canon / PALIER_EVERY));
}
/** Multiplicateur de cadence (CADENCE : +2 %/niveau — plafond par `cap`).
 *  O1 : ATELIER EFFICACE — la clé ✧ costM porte LA CADENCE (+3 %/niveau ; les
 *  coûts de l'ATELIER sont MORTS avec l'or). */
export function cadenceMul() { return Math.pow(1.02, atl.cadence) * (treeFx.costM ?? 1); }
/** S4 — POUVOIR : chaque niveau monte l'ULTIME de +4 % ; la MATRICE HEX (◆)
 *  et AILIERS RENFORCÉS (✧ hex1a) — les anciens effets des héros — se lisent
 *  ICI : l'effet est REPORTÉ sur la ligne POUVOIR. */
export function pouvoirMul() { return (1 + 0.04 * atl.pouvoir) * RUN_ART.ail * treeFx.ailM * (treeFx.heroCostM ?? 1); } // O1 : MARCHÉ NOIR — la clé ✧ heroCostM porte les dégâts d'ULTIME (les coûts sont morts avec l'or)
/** S4 — L'ARMEMENT porte l'ESCADRILLE : +35 %/niveau sur le GRAND COUP
 *  (l'ex « dégâts de CHAQUE héros » — les ailiers volent à chaque appel). */
export function armementMul() { return 1 + 0.35 * atl.armement; }

// ——— « +X % DPS » AVANT D'ACHETER & ACHAT AUTO (heuristique FIXE) —
// P = CANON × CADENCE : ce sont LEURS multiplicateurs (EXACTS). ARMEMENT et
// POUVOIR paient l'ULTIME : leur part est une CONVENTION FIXE documentée ici
// (le plafond de raidLaunch ≈ 12 % du DPS total) — jamais adaptative.
const ULTI_W = 0.12; // l'appel ≈ 12 % du DPS total (convention X23)
function powBase() { const C = canonMul(), F = cadenceMul(); return { C, F, P: C * F }; }
const vmul = (c) => (1 + CANON_PER_LVL * c) * Math.pow(2, Math.floor(c / PALIER_EVERY)); // canonMul virtuel

/** Le gain de DPS ESTIMÉ (fraction) de `n` niveaux d'une ligne. */
export function lineGain(kind, n) {
  const { C, F, P } = powBase();
  if (P <= 0) return 0;
  if (kind === 'canon') return ((vmul(atl.canon + n) - C) * F) / P;
  if (kind === 'cadence') {
    const room = ATELIER.cadence.cap - atl.cadence;
    const k = Math.min(n, room);
    return k > 0 ? (C * F * (Math.pow(1.02, k) - 1)) / P : 0;
  }
  if (kind === 'armement') return (ULTI_W * 0.35 * n) / P; // l'ESCADRILLE mord +35 %/niveau
  if (kind === 'pouvoir') return (ULTI_W * 0.04 * n) / P;  // l'ultime monte +4 %/niveau
  return 0;
}

/** La MEILLEURE ligne achetable : max(gain/cost) — le vert du panneau lit
 *  CETTE fonction (une seule vérité « rapport puissance/prix »). S4 : les
 *  QUATRE lignes y passent (l'ACHAT AUTO, lui, RÉPARTIT — main.js). */
export function bestLine(gold) {
  let best = null;
  const consider = (kind, cost) => {
    if (!(cost > 0) || !Number.isFinite(cost) || cost > gold) return;
    const g = lineGain(kind, 1);
    if (g <= 0) return;
    const ratio = g / cost;
    if (!best || ratio > best.ratio) best = { kind, ratio };
  };
  for (const k of ATELIER_ORDER) consider(k, atlCost(k));
  return best; // null si rien d'achetable (ou rien qui paie)
}

// ——— X10c : les COMPÉTENCES (coûts purs — posés par main.js) ————————————
/** Coût du PROCHAIN niveau de la compétence i (achat si niveau 0, sinon amélioration). */
export function skillCost(i) {
  const s = SKILLS[i];
  if (skillLvl[i] >= s.cap) return Infinity;
  return Math.round(s.base * Math.pow(s.growth, skillLvl[i]));
}

// ——— X10c : L'ÉQUIPEMENT (tirage + recyclage — purs) ————————————————
/** Tire UNE pièce de boss : rareté pondérée FIXE + 1-3 bonus dans son pool. */
export function rollGear() {
  let r = Math.random() * 100, rare = 0; // pondération FIXE — jamais adaptative
  for (let k = 0; k < GEAR_RARE_W.length; k++) { r -= GEAR_RARE_W[k]; if (r < 0) { rare = k; break; } }
  const slot = Math.floor(Math.random() * GEAR_SLOTS.length);
  const pool = GEAR_POOL[GEAR_SLOTS[slot].id];
  const n = GEAR_RARE[rare].n, power = GEAR_RARE[rare].power;
  const bonuses = [];
  let score = rare * 5; // la rareté départage les égalités de bonus
  for (let k = 0; k < n; k++) {
    const id = pool[Math.floor(Math.random() * pool.length)];
    const v = Math.max(1, Math.round(GEAR_BASE[id] * power));
    bonuses.push({ id, v }); score += v;
  }
  return { slot, rare, bonuses, score };
}
/** Le RECYCLAGE d'une pièce rapporte de l'or (∝ rareté et étages tombés). */
export function gearRecycle(it, floorN) { return Math.round((30 + 20 * it.rare) * (1 + floorN)); }
/** POSER les agrégats des pièces équipées — au changement seulement. */
export function applyGearFx() {
  gearFx.dmg = gearFx.fire = gearFx.gold = gearFx.crit = 0;
  for (let i = 0; i < gear.length; i++) {
    const it = gear[i];
    if (!it) continue;
    for (const b of it.bonuses) gearFx[b.id] += b.v / 100;
  }
}
export function resetGear() { for (let i = 0; i < gear.length; i++) gear[i] = null; applyGearFx(); }

// ——— X22 LES AILIERS = L'ESCADRILLE : couleurs + sprites CUITs (pré-cuisson).
// AILER_SLOT survit comme RÉFÉRENCE de forme (lamatrice du prewarm) — la
// formation V collée au vaisseau est MORTE : le piqué calcule ses couloirs.
// Formation en V derrière la coque : 2 clos, 2 éloignés, 1 en tête. Chacun
// porte la couleur d'un PATRON (table PATRONS) et tire SEUL son plomb —
// les billes 4×12 de ces couleurs sont déjà cuites (projectiles.js).
export const AILER_SLOT = [[-40, 8], [40, 8], [-72, 20], [72, 20], [0, -34]];
export const AILER_DX = AILER_SLOT.map((s) => s[0]); // lu par la boucle de tir (main.js)
export const AILER_DY = AILER_SLOT.map((s) => s[1]);
export const AILER_COLORS = PATRON_ORDER.map((pid) => PATRONS[pid].couleur);
const ailerSprites = []; // couleur → { img, w, h } — CUIT au chargement (A2)
let cloneSpr = null;     // X10c : le DOUBLE du vaisseau — CUIT lui aussi
let beamSpr = null;      // X10c : le rayon de la FRAPPE ORBITALE — CUIT
let novaSpr = null;      // X24 : L'ANNEAU DE FEU du NOVA (BÉLIER) — CUIT ICI

function bakeAiler(color) {
  const SW = 30, SH = 36; // marge du halo cuit
  const cv = document.createElement('canvas');
  cv.width = SW * 2; cv.height = SH * 2; // ×2 interne : net sur Retina
  const g = cv.getContext('2d');
  g.scale(2, 2);
  // Un petit vaisseau-allié : triangle pointe en haut + âme blanche.
  g.shadowColor = color;
  g.shadowBlur = 8; // cuit UNE fois — jamais par frame (« canvas run +0 »)
  g.beginPath();
  g.moveTo(SW / 2, 4);
  g.lineTo(SW / 2 - 9, SH - 8);
  g.lineTo(SW / 2 + 9, SH - 8);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.shadowBlur = 0;
  g.beginPath(); // l'âme : un cœur blanc étroit — même école que les cristaux
  g.moveTo(SW / 2, 10);
  g.lineTo(SW / 2 - 3.5, SH - 12);
  g.lineTo(SW / 2 + 3.5, SH - 12);
  g.closePath();
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.fill();
  return { img: cv, w: SW, h: SH };
}

/** Cuit les 5 alliés + le CLONE + le RAYON au chargement — blits seulement. */
export function prewarmAtelierSprites() {
  for (let i = 0; i < AILER_SLOT.length; i++) ailerSprites.push(bakeAiler(AILER_COLORS[i]));
  // X10d — LES ICÔNES DE LIGNE (CANON · CADENCE · ARMEMENT) : CUITES ICI, une
  // fois pour toutes — la ligne du panneau ne fait que les bliter.
  bakeAtlIcons();
  // X10c CLONE : le double est un ALLIÉ blafard — même forme, presque transparent.
  cloneSpr = bakeAiler('rgba(190,225,255,0.9)');
  // X10c FRAPPE ORBITALE : une bande verticale CUTE (noyau blanc, halo doré) —
  // le combat ne fera qu'un drawImage ÉTIRÉ jusqu'à la cible.
  const bw = 28, bh = 512;
  const cv = document.createElement('canvas');
  cv.width = bw * 2; cv.height = bh; // ×2 en largeur : le halo reste net
  const g = cv.getContext('2d');
  g.scale(2, 1);
  const grad = g.createLinearGradient(0, 0, bw, 0); // horizontal : cœur au centre
  grad.addColorStop(0, 'rgba(255,209,102,0)');
  grad.addColorStop(0.35, 'rgba(255,209,102,0.55)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.65, 'rgba(255,209,102,0.55)');
  grad.addColorStop(1, 'rgba(255,209,102,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, bw, bh);
  beamSpr = { img: cv, w: bw, h: bh };
  // X24b — L'ANNEAU DE FEU du NOVA (ULTIME du BÉLIER) : 760 × 760 avec un fond
  // TRANSPARENT — des arcs CUITES, plus de carré sombre ni de rognage. Les
  // couleurs sont CELLES DE LA FLAMME (braise → orange → or → cœur blanc).
  // Au combat : un blit ÉtIRÉ seulement — X24c : le rayon MAX passe à 520 px,
  // le blit s'étire au-delà du baked (un anneau de feu : l'étirement est JOLI).
  {
    const S = 760, half = S / 2; // le rayon MAX du NOVA (380 px) × 2
    const cv2 = document.createElement('canvas');
    cv2.width = cv2.height = S;
    const g3 = cv2.getContext('2d');
    const ring = (rr, lw, col) => { // UN tour cuit — le fond reste TRANSPARENT
      g3.strokeStyle = col;
      g3.lineWidth = lw;
      g3.beginPath(); g3.arc(half, half, rr, 0, Math.PI * 2); g3.stroke();
    };
    ring(half - 52, 96, 'rgba(140,30,8,0.5)');    // braise extérieure (la douche)
    ring(half - 46, 68, 'rgba(255,90,20,0.75)');  // orange flamme
    ring(half - 38, 40, 'rgba(255,159,67,0.9)');  // orange
    ring(half - 30, 20, 'rgba(255,209,102,0.95)'); // or
    ring(half - 24, 9, 'rgba(255,246,214,0.95)'); // cœur blanc du front
    novaSpr = { img: cv2, w: S };
  }
  const scratch = document.createElement('canvas'); // un seul brouillon : upload GPU ici
  scratch.width = scratch.height = 8;
  const g2 = scratch.getContext('2d');
  for (const s of ailerSprites) g2.drawImage(s.img, 0, 0, 8, 8);
  g2.drawImage(cloneSpr.img, 0, 0, 8, 8);
  g2.drawImage(beamSpr.img, 0, 0, 8, 8);
  g2.drawImage(novaSpr.img, 0, 0, 8, 8);
}

/** X24 — blit de l'anneau NOVA centré sur (x, y) au rayon `r` px — le front du
 *  NOVA du BÉLIER n'est qu'UN drawImage étiré (sprite cuit au prewarm). */
export function drawNovaAt(ctx, x, y, r, alpha) {
  if (!novaSpr || r <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.drawImage(novaSpr.img, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

/** DESSINE les héros débloqués (bobtement sinusoïdal — zéro allocation).
 *  X18c : MÊME progression que le vaisseau du joueur — dès que la d du cycle
 *  porte son pool CUIT (ereShip), le sprite RÉALISTE parle ; le TRIANGLE NÉON
 *  reste le repli d'ère 1 et le dessous du fondu de la vague 9 (même ereFadeMix,
 *  même taille ≈ 30×36 px à l'écran, pointe vers le haut). La boucle ne fait
 *  que des BLITS : la cuisson vit dans eres.js (« canvas run +0 »). */
/** X22 — DESSINE UN HÉROS EN VOL (x, y) : sprite RÉALISTE cuit (ereShip
 *  'joueur-ailier-<patron>') ou néon de repli, même progression ereFadeMix que
 *  X18c — la boucle ne fait que des BLITS (« canvas run +0 »). L'ANCIEN
 *  drawAilers (la formation V collée au vaisseau) est MORT : c'est l'ESCADRILLE
 *  qui traverse (main.js — raidTick/drawRaid). PAS de bobgage ici : le piqué
 *  se lit AU MOUVEMENT, pas au respirer. X24b : `sc` — L'ÉCHELLE du blit
 *  (défaut 1) ; l'ESCADRILLE en piqué vole à ×1,6 — « les ULTIMES doivent
 *  être PUISSANTS ET LISIBLES ». */
export function drawAilerAt(ctx, i, x, y, sc = 1) {
  const s = ailerSprites[i];
  if (!s) return; // pré-cuisson pas faite : on n'improvise JAMAIS un canvas
  const ep = ereShip('joueur-ailier-' + PATRON_ORDER[i]);
  const mix = ep ? ereFadeMix() : 1;
  if (ep && mix >= 1) { // RÉALISTE SEUL — un drawImage du pool cuit, zéro path
    const S = ep.S * sc; // X24b : l'ÉCHELLE (l'ESCADRILLE en piqué vole à ×1,6)
    ctx.drawImage(ep.n, x - S / 2, y - S / 2, S, S);
  } else {
    const w = s.w * sc, h = s.h * sc; // X24b : idem sur le néon de repli
    ctx.drawImage(s.img, x - w / 2, y - h / 2, w, h); // le néon (ère 1 · dessous du fondu)
    if (ep && mix > 0.01) { // le fondu : l'image apparaît DESSUS (alpha du mix)
      const ga0 = ctx.globalAlpha;
      const S = ep.S * sc;
      ctx.globalAlpha = ga0 * mix;
      ctx.drawImage(ep.n, x - S / 2, y - S / 2, S, S);
      ctx.globalAlpha = ga0;
    }
  }
}

/** X10c CLONE : le double, à côté du vaisseau (bobtement pareil).
 *  X18c : le CLONE évolue AUSSI avec les vagues — même pool cuit, même fondu,
 *  même repli néon. X16j : il GARDACE son écho (α 0,8 au lieu de 0,55 — « il
 *  se voit transparent ») : distinct du joueur, mais OPAQUE et contrasté. */
export function drawClone(ctx, x, y, time) {
  if (!cloneSpr) return;
  const bob = Math.sin(time * 3 + 2.4) * 2;
  const ga0 = ctx.globalAlpha;
  ctx.globalAlpha = ga0 * 0.8; // X16j — un éCHO, plus une ombre
  const ep = ereShip('joueur-ailier-clone');
  const mix = ep ? ereFadeMix() : 1;
  if (ep && mix >= 1) { // RÉALISTE SEUL — un blit du pool cuit
    ctx.drawImage(ep.n, x - ep.S / 2, y + bob - ep.S / 2, ep.S, ep.S);
  } else {
    ctx.drawImage(cloneSpr.img, x - cloneSpr.w / 2, y - cloneSpr.h / 2 + bob, cloneSpr.w, cloneSpr.h);
    if (ep && mix > 0.01) { // le fondu : l'image apparaît DESSUS (alpha du mix × écho)
      ctx.globalAlpha = ga0 * 0.8 * mix;
      ctx.drawImage(ep.n, x - ep.S / 2, y + bob - ep.S / 2, ep.S, ep.S);
      ctx.globalAlpha = ga0 * 0.8;
    }
  }
  ctx.globalAlpha = ga0;
}

/** X10c FRAPPE ORBITALE : le rayon CUIT tombé du ciel jusqu'à la cible. */
export function drawBeam(ctx, x, y, alpha) {
  if (!beamSpr || y <= 0) return;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  // Étirement du bandeau CUIT : le halo garde sa largeur, la hauteur suit la cible.
  ctx.drawImage(beamSpr.img, x - beamSpr.w / 2, 0, beamSpr.w, y);
  ctx.globalAlpha = 1;
}

// ——— X10d : LES ICÔNES DE LIGNE CUITES (CANON · CADENCE · ARMEMENT) ————————
// Un glyphe vectoriel 26 px par amélioration de base — l'atelier se lit d'un
// coup d'œil, comme les instruments du HUD. Cuites UNE fois au chargement.
const atlIconSprs = {}; // kind → canvas (×2 interne : net sur Retina)

function bakeAtlIcons() {
  const draw = {
    canon: (g) => { // la pointed : le dégât qui monte
      g.beginPath(); g.moveTo(13, 4); g.lineTo(21, 21); g.lineTo(5, 21); g.closePath();
      g.stroke();
    },
    cadence: (g) => { // trois traits : la rafale
      g.beginPath();
      g.moveTo(7, 20); g.lineTo(7, 10); g.moveTo(13, 20); g.lineTo(13, 5); g.moveTo(19, 20); g.lineTo(19, 12);
      g.stroke();
    },
    armement: (g) => { // l'hexagone : l'allié qui forme essaim
      g.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 3;
        const x = 13 + Math.cos(a) * 8.5, y = 13 + Math.sin(a) * 8.5;
        if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath(); g.stroke();
    },
    pouvoir: (g) => { // S4 : L'ÉCLAIR — le POUVOIR de l'ultime
      g.beginPath(); g.moveTo(15, 3); g.lineTo(7, 14); g.lineTo(12, 14);
      g.lineTo(10, 23); g.lineTo(19, 11); g.lineTo(13, 11);
      g.closePath(); g.stroke();
    },
  };
  for (const kind in draw) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 52; // ×2 interne
    const g = cv.getContext('2d');
    g.scale(2, 2);
    g.strokeStyle = '#a49cd3'; // le texte secondaire : l'icône n'est PAS un accent
    g.lineWidth = 1.6;
    g.lineJoin = 'round';
    draw[kind](g);
    atlIconSprs[kind] = cv;
  }
}

/** Blite l'icône cuite d'une ligne (main.js l'appelle après chaque rendu). */
export function drawAtlIcon(g, kind) {
  const s = atlIconSprs[kind];
  if (s) g.drawImage(s, 0, 0, 26, 26);
}

// ——— LE PANNEAU HTML (rendu PUR — main.js ne fait que bliter la string) ——
/** Le coût affiché d'une ligne, selon le mode d'achat (1 / 10 / 'max'). */
function rowCost(kind, gold, mode) {
  const r = ATELIER[kind]; // S4 : les QUATRE lignes se lisent de la MÊME table
  if (r.cap !== undefined && atl[kind] >= r.cap) return { txt: 'MAX', cost: Infinity, n: 0 };
  if (mode === 'max') { // mode MAX : le plus grand lot TENABLE (≥ 1 niveau)
    const n = Math.max(1, atlMaxN(kind, gold));
    return { txt: `×${n} · ${fmt(atlCostN(kind, n))}`, cost: atlCostN(kind, n), n };
  }
  const room = r.cap === undefined ? mode : Math.min(mode, r.cap - atl[kind]); // lot fixe borné
  const cost = atlCostN(kind, room);
  return { txt: `${fmt(cost)} ●`, cost, n: room };
}

/** La valeur affichée d'une ligne (l'effet acquis à ce niveau). */
function rowValue(kind) {
  switch (kind) {
    case 'canon': return `dégâts ×${canonMul().toFixed(1).replace('.', ',')} · dégâts doublés dans ${PALIER_EVERY - (atl.canon % PALIER_EVERY)} niveaux`;
    case 'cadence': return `cadence ×${cadenceMul().toFixed(2).replace('.', ',')}${atl.cadence >= ATELIER.cadence.cap ? ' — au maximum' : ''}`;
    case 'armement': return `dégâts de l'ESCADRILLE +${Math.round(35 * atl.armement)} % — le GRAND COUP mord plus fort`;
    case 'pouvoir': return `ultime +${Math.round(4 * atl.pouvoir)} % de dégâts · jauge d'appel +${Math.min(100, 5 * Math.floor(atl.pouvoir / 10))} % plus vite${atl.pouvoir >= 200 ? ' — au plafond ×2' : ''}`;
    default: return '';
  }
}

/** X10c : LES COMPÉTENCES — boutons LANCER (data-skill) + achat/amélioration
 *  (data-sup). X10d : section REPLIABLE (<details> — l'état survit aux
 *  reconstructions, main.js le repose). La MANA se lit dans la string. */
/** U2c → O1 : les COMPÉTENCES — le MÊME HTML mais SANS ACHAT (la bourse est
 *  morte : les compétences vivent des PACTES et se lancent à la MANA ; le
 *  bouton data-skill reste LE geste). La section est repliable comme avant. */
function skillsHTML() {
  let h = '<details class="atl-sec" open><summary>Compétences <em>touches 1-2-3-4</em></summary>';
  for (let i = 0; i < SKILLS.length; i++) {
    const s = SKILLS[i];
    const lvl = skillLvl[i];
    const owned = lvl > 0;
    const act = skT[i] > 0 ? ` <em class="sk-act">ACTIF ${Math.ceil(skT[i])} s</em>` : '';
    h += `<div class="sk-row${owned ? '' : ' off'}">` +
      `<button class="sk-cast" data-skill="${i}" type="button" ${owned ? '' : 'disabled'}>` +
      `<b>${s.key} · ${s.name}</b><span class="sk-mana">✦ ${s.mana}</span>${act}` +
      `<span class="sk-desc">${owned ? `niv. ${lvl}/${s.cap} — ${s.desc}` : s.desc}</span></button>` +
      `</div>`; // O1 : le bouton ACHETER/AMÉLIORER (data-sup) est mort
  }
  return `${h}</details>`;
}

/** X10c : L'ÉQUIPEMENT — les 4 emplacements (couleur de rareté + bonus %).
 *  X10d : section REPLIABLE, fermée par défaut (le joueur l'ouvre au besoin). */
function gearHTML() {
  let h = '<details class="atl-sec"><summary>Équipement <em>les boss lâchent des pièces</em></summary><div class="gear-grid">';
  for (let i = 0; i < GEAR_SLOTS.length; i++) {
    const it = gear[i];
    if (!it) { h += `<div class="gear-chip"><b>${GEAR_SLOTS[i].name}</b><span>— vide —</span></div>`; continue; }
    const r = GEAR_RARE[it.rare];
    const bs = it.bonuses.map((b) => `+${b.v} % ${GEAR_TXT[b.id]}`).join(' · ');
    h += `<div class="gear-chip" style="--uc:${r.color}"><b>${r.name} ${GEAR_SLOTS[i].name}</b><span>${bs}</span></div>`;
  }
  return `${h}</div></details>`;
}

/** X10d : UNE LIGNE D'ACHAT — icône cuite à gauche, nom + effet SUR UNE LIGNE,
 *  niveau, prix ● aligné à droite. Des lignes séparées par un trait fin :
 *  PLUS DE BOÎTE PAR LIGNE. Le « +X % DPS » du MEILLEUR achat est VERT. */
function atlRowHTML({ kind, icon, name, lvlTxt, costTxt, can, best, val, pals, uc }) {
  return `<div class="atl-row${can ? '' : ' off'}${best ? ' best' : ''}${uc ? ' hero' : ''}" data-kind="${kind}"${uc ? ` style="--uc:${uc}"` : ''}>` +
    (icon === 'dot' ? '<i class="hero-dot"></i>' : `<canvas class="atl-ico" data-i="${kind}" width="26" height="26"></canvas>`) +
    `<span class="atl-main"><b>${name}</b><em title="niveau">${lvlTxt}</em></span>` + // U3 §6 : LA case de niveau n'affiche QUE LE NOMBRE (« niv. 0... » était tronqué en 92 px)
    `<span class="atl-buy"><button class="atl-max" data-max="${kind}" type="button">MAX</button>` +
    `<span class="atl-cost">${costTxt}</span></span>` +
    (pals ? `<span class="atl-pals">${pals}</span>` :
      `<span class="atl-eff">${val.txt}${best ? ` <b class="atl-dps">+${Math.round(val.gain * 100)} % DPS</b>` : ''}</span>`) +
    `</div>`;
}

/** Le HTML du panneau — reconstruit SEULEMENT au changement, 4 Hz max (main.js).
 *  S4 : QUATRE LIGNES D'ACHAT (CANON · CADENCE · ARMEMENT · POUVOIR) — plus de
 *  section HÉROS. Chaque ligne porte SON « +X % DPS » (vert si c'est le
 *  MEILLEUR rapport — bestLine) et son bouton MAX PAR LIGNE. ACHAT AUTO et la
 *  bourse restent dans l'en-tête (hors reconstruction).
 *  U2c §2 : LA FORGE EST LA MAQUETTE d1-forge — ELLE NE CONTIENT PLUS QUE ces
 *  4 lignes ; COMPÉTENCES et ÉQUIPEMENT suivent les PATRONS dans la PAUSE
 *  (renderAtelierExtras, écrit dans #pause-atel-body). */
export function renderAtelierHTML(gold, mode) {
  const best = bestLine(gold); // X10c : LE meilleur rapport — la ligne verte
  let h = '';
  for (const kind of ATELIER_ORDER) {
    const r = ATELIER[kind];
    const lvl = atl[kind];
    const c = rowCost(kind, gold, mode);
    const can = c.cost <= gold && Number.isFinite(c.cost) && c.n > 0;
    const isBest = !!(best && best.kind === kind);
    h += atlRowHTML({
      kind, icon: 'glyph', name: r.name,
      lvlTxt: fmt(lvl) + (r.cap !== undefined ? `/${r.cap}` : ''),
      costTxt: c.txt, can, best: isBest, uc: null,
      val: { gain: lineGain(kind, Math.max(1, c.n)), txt: rowValue(kind) },
    });
  }
  return h;
}

/** U2c → O1 — LE RESTE DE LA FORGE (COMPÉTENCES + ÉQUIPEMENT) : le MÊME HTML
 *  dans la PAUSE. O1 : SANS or — les compétences se LANCENT (data-skill), plus
 *  de bouton d'achat (la forge suit LA TABLE FORGE_PAR_VAGUE). */
export function renderAtelierExtras() {
  return skillsHTML() + gearHTML();
}

// Ennemis & gestion des vagues. Le boss de palier vit dans boss.js (délégué).
// Chaque type est une entrée de données dans ENEMY_TYPES : ajouter un ennemi =
// ajouter une ligne ici + sa coque (traceShape). Le SwarmManager orchestre
// vagues & boss — et depuis la PHASE B : une grille spatiale (cellules de
// 48 px, tableaux recyclés), un POOL d'ennemis (init() remplit TOUT), des
// FORMATIONS de spawn, la NUÉE (boids pilotés par la grille) et sa réaction
// en chaîne (file d'événements pré-allouée, zéro objet par maillon).

import { W, H, COLORS, UI_TOP, FROST, frostTier, FROST_HOOK, CYCLE_SCALE } from './constants.js'; // X16k : la table du GEL-JAUGE, son palier et SON HOOK vivent dans constants.js (boss.js les lit sans cycle) · SAUT2a : CYCLE_SCALE — le ×3 du cycle quantique (posé par main.js)
import { Boss, BOSS_EVERY, FINAL_WAVE, ESCORTE, realDps, mur } from './boss.js'; // X13c : la table ESCORTE guide les renforts des boss · X13d-bis : REAL_DPS (= REF_DPS × REF_REAL — la part réellement soutenue d'un vrai joueur) calibre la masse et les PV des vagues
import { noteDamage, REGUL, pvDpsMeasure, trophyMul } from './dps.js'; // T2 : chaque dégât compte dans l'anneau · X16f-bis : REGUL — LE RÉGULATEUR de temps de vie remplace le cliquet X16f · X16m : pvDpsMeasure — LE GAIN D'UNE ÉVOLUTION est EXCLU À PARTIELLE (√gain) des PV (hpUnit) · P1 : trophyMul — LE TROPHÉE DE BOSS mord dans hit() (exclu de la mesure des PV)
import { makeBullet } from './projectiles.js'; // X2d : les salves pré-calculées du COLOSSE
import { RUN_HEAT } from './vaisseaux.js'; // X6a : le PACTE DE CHALEUR (ESSAIM DENSE, ÉLITES PARTOUT)
import { treeFx } from './arbre.js';       // X11c : SAUT DE VAGUE (nœud ✧ du CHAOS) — tiré au sort ICI, annoncé dans main.js
import { ereShip, ereShipOld, ereTint, ereBurn, ereFadeMix } from './eres.js'; // X18b : les vaisseaux deviennent RÉALISTES au fil des vagues — pools CUITs, un drawImage par ennemi · X23c : ereTint remplace l'ANNEAU d'affixe par une TEINTE de coque · ereBurn — la teinte orange du jet · D1 : ereShipOld — l'ANCIEN sprite tient le fondu enchaîné de 6 s

// X18c — LA SONDE DES COQUES : à CHAQUE frame, combien d'ennemis sont dessinés
// en SPRITE RÉALISTE cuit (real) et combien retombent sur le NÉON (neon).
// main.js la remet à zéro avant la boucle de dessin ; window.__probe la publie
// (esr/esn) — les bancs l'exigent à 0 après 3 s de vague (d ≥ 2).
export const drawProbe = { real: 0, neon: 0 };
export function resetDrawProbe() { drawProbe.real = 0; drawProbe.neon = 0; }

// ——— X1 : LA VIE ET L'AGRESSION SONT FIXES (data-driven, équilibrable ici) ——
// La difficulté est apprenable : la VAGUE pilote les PV, jamais le build.
const HARVEST_HP = 0.55; // les vagues de récolte restent fragiles (×2 d'ennemis)

// ——— X13d : L'UNITÉ EST LE TEMPS, PAS LES PV ARBITRAIRES ———————————————————
// Le pilote du banc a MESURÉ son DPS soutenu vague par vague (docs/dps-ref.json
// — table lissée dans boss.js : REF_DPS / refDps / mur). X13d-bis : la mesure
// ayant été faite boss À 1 PV, l'équilibrage se paie sur REAL_DPS = REF_DPS ×
// REF_REAL (la part qu'un VRAI joueur soutient — boss.js). TOUT se paie
// DESSUS, en SECONDES DE COMBAT : la masse d'une vague se lit en temps de
// nettoyage, les PV des ennemis en TTK plancher au DPS réellement soutenu. Les
// vieilles tables (HP_STEP 0,18 · ENDLESS_STEP 1,16 · WAVE_HP_UNIT) sont MORTES.
export const WAVE_CLEAR_TARGET = 320; // X16e→X23 : la masse paie la DURÉE (40 → 80 → 100 → 420 → 600) · X23b : itéré MESURÉ — 480 (N=240) laissait les tranches HAUTES à 67-82 s (le TTK effectif dérive vers la vague 20 : REGUL ne compense qu'en MÉDIANE, les traînards étirent la fin) → **320** (N=160, cap 260) visé ≈ 30-55 s ; cible joueur : vagues ordinaires 30-50 s
export const ENEMY_MIN_TTK = 5.0;    // X16e : 2 → 5 s · X16m : 5 → 7 s — un ennemi de BASE encaisse ≥ ENEMY_MIN_TTK s du DPS soutenu · X23b : **5** — retour joueur « nettement plus compliqué, peut-être trop » : le TTK individuel retombe à 5 s
// DIF2b — LA CIBLE DU RÉGULATEUR MONTE AVEC LES VAGUES (validé par le joueur
// le 13/12 ; à affiner avec les stats réelles) : à la vague 19 un ennemi moyen
// mourait en 0,1-0,2 s de feu — la difficulté ne montait qu'avec les BOSS.
// 4,0 s jusqu'à la vague 15, puis LINÉAIRE jusqu'à **6,0 s à la vague 40**
// (plateau au-delà). L'ancienne constante UF_TTK_TARGET = 4,0 s PLATE (X16f-bis
// : « LA CIBLE DU RÉGULATEUR » · X23b/P1 : 7 → **5** → **4** s) devient sa
// valeur de DÉPART ; le régulateur lit ufTtkTarget(vague) là où il lisait la
// constante. Historique : X16m 5 → 7 s · P1 « les vagues hautes devaient
// respirer » — DIF2b : la vague 19+ ne respire plus.
const UF_TTK_BASE = 4.0;        // X16f-bis : LA CIBLE DU RÉGULATEUR (P1 : 5 → 4 s)
const UF_TTK_TOP = 6.0;         // DIF2b : plafond de la cible (vague 40 et au-delà)
const UF_TTK_RAMP_FROM = 15;    // DIF2b : 4,0 s plats JUSQU'À cette vague…
const UF_TTK_RAMP_TO = 40;      // DIF2b : …puis rampe linéaire vers UF_TTK_TOP ici
function ufTtkTarget(w) {       // DIF2b — la cible TTK (s) du régulateur à la vague `w`
  if (w <= UF_TTK_RAMP_FROM) return UF_TTK_BASE;
  const f = Math.min(1, (w - UF_TTK_RAMP_FROM) / (UF_TTK_RAMP_TO - UF_TTK_RAMP_FROM));
  return UF_TTK_BASE + (UF_TTK_TOP - UF_TTK_BASE) * f;
}

/** X16f-bis — L'UNITÉ DE PV : la table FIXE × LE RÉGULATEUR.
 *  hpUnit(w) = realDps(w) × REGUL.k — le cliquet X16f (ADAPT × playerPower(),
 *  le DPS TOTAL foule comprise) est MORT : chaque ennemi recevait des PV sur
 *  N fois ce qu'il encaisse vraiment (sonde X16f : 36 s mesurées en vague 8,
 *  221 s en vague 15 — cible 4-7 s). Le RÉGULATEUR mesure DIRECTEMENT la
 *  cible : en fin de vague, spawnWave prend la MÉDIANE des TTK SOUS LE FEU
 *  (≥ 8 morts) et règle REGUL.k (cible ufTtkTarget(vague), plancher 1 — la table
 *  ne descend jamais). Les ennemis nés PENDANT une vague GARDENT leurs PV :
 *  hpUnit se lit au SPAWN seulement (jamais en boucle chaude).
 *  X16i CAUSE 4 : `/ evoGain()` — LE GAIN D'UNE ÉVOLUTION est EXCLU de la
 *  mesure : prise une évolution, ses PV ne doublent PAS dans les secondes qui
 *  suivent (le joueur GARDE son pic — les autres progrès restent régulés).
 *  X16m : l'exclusion devient PARTIELLE — pvDpsMeasure() divise par √gain. */
function hpUnit(wave) { return pvDpsMeasure(realDps(wave) * REGUL.k); }

/** H1 — LE TTK DE BASE MONTE AVEC LES VAGUES : vague 1 = 0,8 s (les petits
 *  ennemis sont de la CHAIR À CANON), +0,32 s par vague, plafond ENEMY_MIN_TTK
 *  (5 s — atteint à la vague ~14). ARB1 avait retiré les bonus permanents qui
 *  compensaient : un vaisseau à arbre vide est plus faible que la table. */
function ttkDe(w) { return Math.min(ENEMY_MIN_TTK, 0.8 + 0.32 * (w - 1)); }

/** Le multiplicateur de PV d'un ennemi ORDINAIRE à la vague `w` — X13d-bis :
 *  k(w) = ttkDe(w) × hpUnit(w). Un ennemi de hp relatif 1 (drifter, nuée)
 *  tombe en ~ttkDe(w) s SOUS LE FEU quand LE RÉGULATEUR tient sa cible ; le pool relatif
 *  (hp 1 → 46, colosse) donne TOUT le spectre fragile → solide. La répartition
 *  se fait DESSUS : moins de fragiles, plus de solides — AUCUN type n'est
 *  ajouté ni retiré. Lu au SPAWN seulement (jamais en boucle chaude).
 *  X16f-bis : hpUnit(w) = la table × REGUL.k — LE RÉGULATEUR, jamais moins.
 *  H1 : le TTK plancher passe de la CONSTANTE à ttkDe(w) — l'OR lit waveHpTotal
 *  (la table fixe realDps), lui il ne bouge PAS. */
export function waveHpK(wave) { return ttkDe(wave) * hpUnit(wave) * CYCLE_SCALE.mul; } // F2 : EXPORTÉ — la PRIME se paie en « ×4 d'un ordinaire de la vague » (main.js) · SAUT2a : ×CYCLE_SCALE.mul — les PV du NOUVEAU cycle portent ×3 (le régulateur REGUL.k ajuste PAR-DESSUS)

/** La masse TOTALE de PV d'une vague normale À SA VAGUE — X13d-bis : la masse se
 *  lit en TEMPS DE NETTOYAGE (WAVE_CLEAR_TARGET s au DPS réellement soutenu,
 *  durci par le MUR après la vague 70). La Relique du saut (reliques.js — or du
 *  démarrage) la lit aussi : l'or suit LA MÊME unité. X16f : L'OR RESTE SUR LA
 *  TABLE FIXE (realDps) — la masse côté SPAWN vit dans spawnWaveMass, sinon
 *  l'or exploserait avec la puissance mesurée du joueur. */
export function waveHpTotal(wave) { return WAVE_CLEAR_TARGET * realDps(wave) * mur(wave); }

/** X16f LA MASSE DE SPAWN : la masse DONT SE PAIENT les vagues côté joueur —
 *  hpUnit (la puissance MESURÉE), PAS la table fixe que lit l'or. */
function spawnWaveMass(wave) { return WAVE_CLEAR_TARGET * hpUnit(wave) * mur(wave); }
// Ennemis PLUS AGRESSIFS : la cadence de tir monte de +3 %/vague (plafond
// +60 %) et la vitesse de leurs tirs de +1,5 %/vague (plafond +30 %) — fixes.
const FIRE_STEP = 0.03; const FIRE_CAP = 1.6;     // cadence × [1 ; 1,6]
const SHOT_STEP = 0.015; const SHOT_CAP = 1.3;    // vitesse × [1 ; 1,3]
// X16e « PLUS D'ENNEMIS ET PLUS AGRESSIFS » : palier × multiplicateur FIXE —
// cadence de tir de TOUS les tireurs ; vitesse des projectiles ennemis (appliqué
// AU-DESSUS du cap : la courbe par vague est conservée). X16e-bis avait DIVISÉ
// L'ÉCART INITIAL PAR DEUX (cadence ×1,25 · vitesse ×1,1) en équilibrant sur le
// bot du fullrun — X16f ANNULE LE REPLI : l'équilibrage se paie désormais sur
// la puissance MESURÉE du joueur (hpUnit), le bot ne pilote plus le design →
// l'écart X16e est RESTAURÉ.
const FIRE_MUL = 1.5; const SHOT_VEL_MUL = 1.2;
// DIF2b — PAR ÉTAGE : la cadence des TIREURS monte aussi ×(1 + 0,10 × (étage −
// 1)) par étage de FINAL_WAVE vagues — AU-DESSUS du cap FIRE_CAP, même école
// que FIRE_MUL (X16e). Les BOSS ne sont PAS touchés : ils n'ont pas de fireIn
// (leur tir vit dans boss.js) — ce levier ne vise que les ennemis qui tirent.
// Validé par le joueur le 13/12 ; à affiner avec les stats réelles.
const DIF2B_FIRE_PER_ETAGE = 0.10; // +10 % de cadence par étage FINAL_WAVE (= 16 vagues)

/** Une vague est-elle une RÉCOLTE ? (1 sur 6 — JAMAIS collée à un boss, T3). */
export function isHarvestWave(w) {
  return w % 6 === 0 && (w - 1) % BOSS_EVERY !== 0 && (w + 1) % BOSS_EVERY !== 0;
}

// ——— X13d LA DENSITÉ DES VAGUES (retour joueur : « le jeu est devenu trop
// simple ») — LE NOMBRE SE DÉDUIT DE LA MASSE, IL NE CÔTOYÉ PLUS ————————
// La masse d'une vague vaut WAVE_CLEAR_TARGET s de nettoyage ; un ennemi de base
// pèse au MOINS ENEMY_MIN_TTK s : le nombre qui nettoie la vague en son temps
// EST donc N(w) = WAVE_CLEAR_TARGET × MUR ÷ ENEMY_MIN_TTK ≈ 16 × MUR(w) — le
// DPS du pilote se SIMPLIFIE : la taille ne suit PAS sa puissance (fixe,
// apprenable). Cap absolu WAVE_N_MAX. Au-delà d'ONSCREEN_MAX ennemis VIVANTS,
// la vague n'empile pas : le reste ARRIVE AU FIL DES MORTS (X23 — stream
// immédiat, plus de salves à la minuterie).
export const WAVE_N_MAX = 260;    // le plafond ABSOLU d'une vague (récolte ×2 comprise)
export const ONSCREEN_MAX = 30;   // X21/X22 : 30 → 50 — plafond de sécurité · X23b : **30** — retour joueur : « 55 ennemis en moyenne à l'écran = illisible » → cible 20-30 ; au-delà, le reste entre AU FIL DES MORTS (le stream X23 tient — porte immédiate)
export const WAVE_GROUP_STEP = 1; // X23 — s ENTRE DEUX GROUPES d'entrée : toute la vague entre en ≈ 3 s (2-3 groupes très rapprochés, JAMAIS d'attente). Les salves à minuterie (WAVE_SALVE_T, SALVE_PACK_DIV, EMPTY_FORCE_T — X21/X22) sont MORTES.
// X16c « IL FAUT RAJOUTER BEAUCOUP D'ENNEMIS » : le nombre par vague × 1,6 —
// ONSCREEN_MAX GARDE (X16f : 40 → 60 ; le reste arrive en renforts, salves et sauts).
export const WAVE_N_MUL = 2.5;    // X16c : ×1,6 · X22 §4a : → 2,5 — la masse paie la durée ; X23 : INCHANGÉ, c'est WAVE_CLEAR_TARGET (420 → 220) qui ramène les tranches à 35-60 S — l'éco suit le régulateur (TTK ≈ 7 s INTACT)
// DIF2b — à partir de la vague 20, la TAILLE des vagues est multipliée ×1,15
// (densité) : les ennemis courants devaient PRESSER dès mi-course, pas seul-
// ement les boss. Validé par le joueur le 13/12 ; à affiner avec les stats
// réelles. S'applique AVANT harvest ×2 / ESSAIM / défi et le clamp WAVE_N_MAX.
const DIF2_DENSITY_FROM = 20;    // DIF2b : vague d'entrée de la densité renforcée
// X16c LES SAUTS HYPERESPACE : plus jamais de vague « vide ». Un saut ramène
// les ennemis (hors écran ou en attente) dans les 30 % SUPÉRIEURS de l'aire,
// x à ≥ JUMP_EDGE des bords — annoncés 1 s avant (main.js dessine l'anneau).
export const JUMP = { dur: 1, rMax: 40, topF: 0.3, edge: 60 };

// ——— X13c LA PRESSION : la part d'ÉLITES monte de +0,5 point PAR VAGUE ——————
// (plafond 25 % : un ennemi sur quatre). Table data-driven — les probabilités
// de RARETÉ se lisent ICI (le reste des entrées RARITIES porte PV/affixes/loot).
const ELITE_FROM = 7;       // vague d'entrée des élites (le RARE de toujours)
const ELITE_BASE = 0.10;    // part d'élites au départ : 10 %
const ELITE_STEP = 0.005;   // +0,5 point par vague
const ELITE_CAP = 0.25;     // plafond : un ennemi sur quatre
// DIF2b — À PARTIR DE LA VAGUE 25, le plafond des élites monte d'« UN ENNEMI
// SUR QUATRE » à « UN SUR TROIS » : les vagues hautes doivent PORTER leurs
// élites, pas les montrer de loin (validé par le joueur le 13/12 ; à affiner
// avec les stats réelles). La rampe ELITE_STEP (+0,5 pt/vague) et la chaleur
// RUN_HEAT.elites (×2 AU-DESSUS du plafond) restent INCHANGÉES.
const ELITE_CAP_FROM = 25;      // DIF2b : vague où le plafond supérieur s'applique
const ELITE_CAP_TOP = 1 / 3;    // DIF2b : « un ennemi sur TROIS »
const RARE_SHARE = 0.3;     // …dont cette part est RARE (le reste : MAGIQUE)
// X13c LA VITESSE DE DESCENTE de la formation monte de +1 %/vague (plafond ×2) :
// un ennemi qui atteint le bas coûte une vie — c'est LA vraie menace.
const SPEED_STEP = 0.01;
// X16e « ENNEMIS DE CONTACT PLUS VITESSES » : la DESCENTE ×1,25 — le repli
// X16e-bis (×1,125) est ANNULÉ en X16f : même raison que FIRE_MUL (l'écart
// initial est RESTAURÉ ; le cap monte AUSSI proportionnellement : aucun plafond
// ne ramène en dessous, la courbe +1 %/vague est conservée). Les dégâts par
// coup NE TOUCHENT PAS.
const DESCENT_MUL = 1.25;

/** [pMagique, pRare] de la vague `w` — UN SEUL tirage par spawn dans
 *  _rollRarity, et le MÊME nombre pour le budget de loot (spawnWave). */
function eliteSplit(w) {
  if (w < ELITE_FROM) return [0, 0];
  const cap = w >= ELITE_CAP_FROM ? ELITE_CAP_TOP : ELITE_CAP; // DIF2b : 1/4 → 1/3 dès la vague 25
  let p = Math.min(cap, ELITE_BASE + ELITE_STEP * (w - ELITE_FROM));
  if (RUN_HEAT.elites) p *= 2; // X6a ÉLITES PARTOUT : la chaleur double…
  return [Math.max(0, p - p * RARE_SHARE), p * RARE_SHARE];
}

/** Le nombre d'ennemis d'une vague NORMALE — X13d : la masse ÷ la part minimale
 *  (le DPS se SIMPLIFIE — N(w) ≈ 16 × MUR(w), FIXE quel que soit le build).
 *  Cap WAVE_N_MAX ; au-delà d'ONSCREEN_MAX, le reste entre AU FIL des morts.
 *  X16f : numérateur ET dénominateur passent par hpUnit (spawnWaveMass ÷
 *  ENEMY_MIN_TTK × hpUnit) — hpUnit SE SIMPLIFIE : le nombre reste FIXE
 *  (apprenable) ; seule la masse de PV suit la puissance mesurée du joueur. */
function waveSizeOf(w) {
  return Math.min(WAVE_N_MAX, Math.round(((spawnWaveMass(w)) / (ENEMY_MIN_TTK * hpUnit(w))) * WAVE_N_MUL)); // X16c : × 1,6
}

// X14d — LA MARGE EST DEVRÉE : 24 → 40 px. AUCUN ennemi ne s'arrête avec son
// CENTRE à moins de 40 px d'un bord — un ennemi collé au bord reste atteignable
// par un vaisseau qui colle SON bord (les formations étaient déjà à 46+).
function clampX(v) {
  return Math.max(40, Math.min(W - 40, v));
}

const FLASH_T = 0.09; // durée du flash blanc d'impact (s)

// ——— X2a : L'ARMURE (façon Path of Exile) — champ `armor` OPTIONNEL dans
// ENEMY_TYPES. Chaque coup reçu perd `armor` dégâts, avec un PLANCHER de 20 %
// du coup (un gros impact mord toujours). Le liseré acier est CUIT dans la
// coque au prewarm ; l'étincelle grise part du système de particules existant.
const ARMOR_COLOR = '#8a96aa'; // gris acier — le liseré des ennemis blindés
const ARMOR_FLOOR = 0.2;       // minimum : 20 % du coup traverse toujours l'armure
/** Hook câblé UNE fois par main.js : spark(x, y) = étincelle grise (3 grains). */
export const ARMOR_HOOK = { spark: null };
// X4b QUADRILLAGE (carte LE CARRÉ) : multiplicateur de dégâts sur les ennemis
// RALENTIS ou FIGÉS — posé par main.js quand la carte est prise (1 = neutre),
// remisé à 1 par resetCardRun. Lu dans Enemy.hit : zéro allocation, data-driven.
export const CONTROL_HOOK = { quadW: 1 };
// X16d — BOMBE CRYO (DÉMOLISSEUR) : tout ennemi GELÉ encaisse `mul` fois plus
// de dégâts (×1,25 quand l'évolution est tenue — posé par main.js au pick et
// remis à 1 par run). ÉCOLE QUADRILLAGE : un hook NU, lu dans Enemy.hit.
export const CRYO_HOOK = { mul: 1 };

// X6c — LES HOOKS DU CONTENU DES PATRONS : posés par cards.js au PICK, LUS
// dans Enemy.hit et la boucle — même école que CONTROL_HOOK (zéro switch géant,
// zéro allocation). Réinitialisés par resetCardRun (main.js) à chaque run.
export const STRIKE_HOOK = { eliteMul: 1, execFrac: 0 }; // TRAQUE / EXÉCUTION (tri)
export const BLEED_HOOK = { d: 0 };                      // HÉMORRAGIE : dégâts/s (tri)


// X7a LE JUICE S'ACCROCHE AUX MÊMES HOOKS QUE LE RESTE :
export const HIT_HOOK = { num: null };    // un ennemi A MORDI → chiffres de dégâts (main.js)
export const ELITE_HOOK = { rare: null }; // une ÉLITE RARE/CHAMPION est née → annonce (main.js)
const BLEED_T = 2;              // s : la saignée coule — chaque tir la RAFFRAÎCHIT
export const CARD_MINE_T = 3;   // s : fuse des MINES (carte CARRÉ) — plus longue que celle du Mineur
// PHANTÔME : cycle tangible → intangible. Tangible d'abord (longtemps),
// fantôme ensuite (bref) — et il scintille avant de revenir. Lisible.
const PHASE_PER = 2.3;   // durée d'un cycle complet (s)
const PHASE_SOLID = 1.4; // portion tangible du cycle (s)

// ——— X2b : BOUCLIER FRONTAL (BASTION) & LANCIER —————————————————
// Le bouclier est un ARC DE DEMI-CERCLE orienté vers le BAS (vers le joueur) :
// il bloque les tirs qui arrivent dans ±60° autour de la verticale. Passent au
// travers : les ricochets PRISME (`bounced`), les missiles GUIDÉS (`homing`) et
// les tirs arrivant de CÔTÉ (angle trop ouvert). L'arc est PRÉ-CUIT (idle +
// version flash) — aucune allocation par frame, « canvas run +0 » respecté.
// X9a-bis : l'arc ENCAISSE ARC_HITS tirs frontaux (fissures cuites en 3 états,
// lisibles à chaque coup), puis il SE BRISE — le Bastion devient vulnérable.
const SHIELD_COLOR = '#bfe9ff';           // cyan pâle — l'arc du BASTION
export const SHIELD_TAN60 = Math.tan(Math.PI / 3); // fenêtre ±60° (main.js la teste)
export const SHIELD_FLASH_T = 0.1;        // l'arc flashe 0,1 s quand il bloque
export { SHIELD_COLOR };
// X9a-bis : L'ARC ENCAISSE — chaque tir frontal le FISSURE (3 états pré-cuits) ;
// au 6e il SE BRISE (éclat + verre) et le Bastion devient vulnérable de face.
export const ARC_HITS = 6;                // tirs frontaux que l'arc encaisse
// X9a-bis : LA VAGUE SE TERMINE TOUJOURS — un ennemi posté en HAUT (la moitié
// haute de l'écran = hors de portée du plomb) ET MUET depuis STALL_T s se FAIT
// DESCENDRE : aucun type ne peut rester intouchable indéfiniment (SENTINELLE,
// RUCHE, BASTION…). La descente forcée mène à la ligne d'atterrissage (mort).
const STALL_T = 20;        // s de silence avant la descente forcée
const STALL_ZONE = 0.5;    // fraction de H : « hors portée » = moitié haute
const STALL_SPEED = 90;    // px/s de la descente forcée
// ——— X9d L'ENTRÉE PAR LE BORD HAUT VISIBLE (retour joueur : « tout spawn
// caché sous la barre du haut ») — LE HUD ne recouvre PAS le canvas (il vit
// dans sa bande au-dessus) ; on réserve ici la BANDE D'ENTRÉE : un ennemi naît
// au bord (markT : le marqueur ▼ de SA couleur l'annonce MARK s avant), puis
// il RUSH (×RUSH la vitesse de son type) jusqu'à sa zone de vol — y ≥ ZONE.
// Ensuite seul : AUCUN ennemi ne stationne à moins de TOP_CLEAR du bord haut
// (les postes RUCHE/SITE/COLOSSE sont déjà plus bas — vérifiés).
const ENTRY = { MARK: 0.4, RUSH: 3.2, ZONE: 60, TOP_CLEAR: 50, Y: -20 };
// ——— X9d LA BARRE DE VIE FIN (retour joueur : « les PV sous les ennemis,
// c'est vite illisible ») — ADIEU aux pastilles : UNE barre de 2 px dans la
// couleur de l'ennemi, affichée SEULEMENT s'il vient d'être touché (T s) ET
// qu'il pèse plus que MIN fois le dégât d'un tir. Les nombres restent aux
// BOSS (barre du HUD) et au COLOSSE (sa barre au-dessus de sa tête).
const HP_BAR = { T: 1.6, MIN: 3 }; // s d'affichage · seuil (× dégât d'un tir)
let shotDmgRef = 1;        // X9d : dégât d'UN tir — copié par le manager (draw)
// LANCIER : descend → SE FIGE à H/3 → BANDE rouge 1,2 s (télégraphe façon
// monolithe) → fige 0,15 s de plus → CHARGE en ligne droite et sort (fini).
const CHARGE_TELE = 1.2;    // L2 : la BANDE rouge ANNONCE la charge — plus longue, plus lisible
const CHARGE_FREEZE = 0.15; // s : le souffle avant le coup
const CHARGE_SPEED = 460;   // L2 : px/s FIXES — la charge NE MONTE PLUS avec speedScale

// L2 — LA FILE D'ATTENTE DU LANCIER : au plus 2 charges VIVANTES (états 1,
// 2 ou 3) à la fois. Le manager s'enregistre dans `swarmOwner` à chaque
// update ; un 3ᵉ lancier qui atteint H/3 sans place CONTINUE de descendre
// lentement et ne commence son annonce qu'une fois un des deux sorti/mort.
let swarmOwner = null;
function chargeSlotFree(mgr) {
  if (!mgr) return true; // garde-fou : jamais de file d'attente sans horde
  let n = 0;
  for (const e of mgr.enemies) {
    if (!e.dead && e.t.behavior === 'charge' && e.chState >= 1 && e.chState <= 3) n++;
    if (n >= 2) return false; // deux déjà en charge — inutile d'aller plus loin
  }
  return n < 2;
}

// ——— X16g « IL FAUT BOUGER » : le doigt posé ne suffit plus.
// 1 · LES TIRS VISÉS : UN RÔLE par tireur, tiré UNE fois au premier tir —
//     40 % visent la position ACTUELLE du joueur ('c'), 15 % (vague ≥ LEAD_W)
//     sa position anticipée de 0,4 s ('l'), les autres tombent DROITS. Le
//     liseré rouge des orbes (main.js/orbes.js) DIT lesquels visent.
const X16G_AIM_P = 0.4;        // part des tireurs qui visent le joueur ACTUEL
const X16G_LEAD_P = 0.15;      // …et celle qui vise sa position anticipée
const X16G_LEAD_WAVE = 10;     // la visée anticipée n'existe qu'à partir de là
// 2 · LE KAMIKAZE QUI CHERCHE : le RAIDER (contact) s'oriente vers le
//     joueur avec un virage LIMITÉ — sa trajectoire se LIT, l'esquive paie.
const X16G_KAM_TURN = Math.PI / 2; // rad/s : 90°/s — un demi-tour en 1 s
// 3 · LES ENTRÉES PAR LES CÔTÉS (G1) : dès la vague SIDE_WAVE, SIDE_P de la
//     vague naît sur un BORD dans la BANDE HAUTE SEULEMENT (4…18 % de H —
//     « les ennemis des côtés, trop bas dans l'écran ») et entre PRESQUÀ
//     L'HORIZONTALE (inward ×0,8) ; dès +70 px dans l'aire il reprend le
//     comportement NORMAL de son type (descente habituelle, `sideDir` = 0).
const SIDE_WAVE = 6;
const SIDE_P = 0.125;    // G1 : la moitié (les entrées latérales gênaient)

// ——— X2c : TISSEUR (liens), SENTINELLE (œil + rayon), RUCHE (alvéoles) ———
// Toutes les attaques sont TÉLÉGRAPHIÉES (école monolithe, T4).
const LINK_R = 160;       // px : portée des liens d'énergie du TISSEUR
const LINK_MAX = 3;       // alliés reliés max par tisseur — le tisseur se tue EN PRIORITÉ
const LINK_CAP = 48;      // pool de liens PRÉ-ALLOUÉ (jamais d'objet créé en combat)
const WEAVE_FLEE = 58;    // px/s : le tisseur fuit doucement le vaisseau (à chasser)
const SIGHT_AIM = 0.9;    // s : la ligne fine SUIT le joueur (télégraphe façon monolithe)
const SIGHT_LOCK = 0.25;  // s : la ligne se FIGE — l'angle est verrouillé
const SIGHT_FIRE = 0.4;   // s : le RAYON le long de la ligne figée (dégât si dessus)
const SIGHT_RELOAD = 3.5; // s : recharge entre deux tirs
const SIGHT_POST = 0.28;  // fraction de H : la sentinelle se poste dans le tiers haut
const HIVE_GLOW = 0.6;    // s : les alvéoles S'ALLUMENT avant chaque ponte
const HIVE_CYCLE = 4;     // s : une ponte toutes les 4 s (pond 3 NUÉEs)
const HIVE_POST = 0.16;   // fraction de H : la ruche s'installe IMMOBILE en haut

// ——— X2d : MINEUR, REFLET et MINI-BOSS COLOSSE (fin de « Menaces ») ———
// Le MINEUR se poste en haut et LÂCHE des mines qui coulent : 1,2 s de
// clignotement accéléré puis un anneau de 8 tirs lents. Le REFLET tourne
// lentement : sa face miroir renvoie les tirs vers le bas (±50°). Le COLOSSE
// arrive en PLEINE vague sur ses vagues propres : hexagone + 2 canons
// destructibles — tant qu'un canon vit, le corps ne prend que 30 % des dégâts.
const MINE_CYCLE = 3;      // s : une mine lâchée toutes les 3 s
const MINE_T = 1.2;        // s : la fuse — clignotement qui ACCÉLÈRE
const MINE_SINK = 52;      // px/s : la mine coule doucement (elle se lit)
const MINE_CAP = 40;       // pool de mines PRÉ-ALLOUÉ (jamais d'objet en combat) — X13e : ×2,5 pour les DEUX bandes du CHAMP DE MINES (16) PLUS les lâchés du MINEUR
const MINE_BAND_T = 7;     // X13e : la fuse LONGUE des bandes de CHAMP DE MINES (s)
const REFLECT_SPIN = 0.9;  // rad/s : le REFLET tourne LENTEMENT sur lui-même
const REFLECT_WINDOW = 50 * Math.PI / 180; // ±50° : la fenêtre « miroir vers le bas »
const COLOSSE_FIRST = 8;   // vague d'ARRIVÉE du mini-boss…
const COLOSSE_EVERY = 5;   // …puis toutes les 5 vagues (jamais une vague de boss)
const COLOSSE_AT = 6;      // s : il apparaît au MILIEU de la vague (compte à rebours)
const COLOSSE_POST = 0.26; // fraction de H : il tient cette altitude (siège)
const COLOSSE_CYCLE = 2.5; // s : cadence des salves de 3 tirs visés des canons
const COLOSSE_TELE = 0.7;  // s : ligne qui ANNONCE la salve (école LASER_TELE)
const COLOSSE_GUARD = 0.5; // X7c : le corps ne prend que ×0,5 tant qu'un canon vit (×0,3 = siège interminable)
// X16f — RE-ANCRÉ (X7c : 7 « trop gras » sur la TABLE) : les canons paissent
// désormais la masse d'UN ennemi de base (hpUnit) — le CORPS pèse 3. Sur la
// puissance MESURÉE (pic de foule gonflé ×~5 par le splash/overkill vs le DPS
// de DUEL du siège — mesure x16f-probe), l'ancien pool (46 + 2×7) donnait un
// SIÈGE de ~950 s ; le pool recalibré (3 + 2×1) restores la bande X7c de
// ~100-140 s À TOUTE puissance (le ratio pic/duel est invariant — mesuré).
const COLOSSE_CANNON_HP = 1; // X7c : PV d'UN canon (la courbe des vagues s'y applique) · X16f : 7 → 1 (voir ci-dessus)
const COLOSSE_SWAY = 18;   // X7c : amplitude du BALANCEMENT — ±46 px rendait la cible
                           // insaisissable (la visée linéaire déborde aux inversions de
                           // ±35 px, plus que la boîte d'un canon) : le siège se LIT.
export const COLOSSE_CANNON_X = 0.58; // écart des canons × t.w (deux côtés : collision)
// ——— X22 LA STATION (l'ancien COLOSSE devient une STATION) : elle DESCEND au
// premier tiers, s'y STABILISE et — tant qu'elle vit — LÂCHE les petits de son
// secteur. Deux BAIES DE LANCEMENT destructibles : chaque baie cassée réduit
// le rythme de lancement de MOITIÉ. Ses petits ne donnent presque pas d'or
// (anti-farm) mais coûtent une vie au bas COMME les autres.
const COLOSSE_LAUNCH_T = 2.5;   // s : un groupe toutes les 2,5 s (×2 par baie cassée)
const COLOSSE_LAUNCH_N = 3;     // la taille d'un groupe lâché
const COLOSSE_KIDS_MAX = 9;     // au plus 9 PETITS vivants issus d'elle
const COLOSSE_BAY_HP = 2;       // PV d'UNE baie (la courbe des vagues s'y applique — comme les canons)
export const COLOSSE_BAY_X = 0.3; // écart des baies × t.w — DESSOUS de la coque (collision)
const STATION_KIDS = ['nuue', 'drifter', 'zigzag']; // X22 : les LÉGERS que la station lâche

// ——— T1 : LES UNITÉS DE LOOT (data-driven — la jauge compte ça, pas des points)
// X3 : les primes de RARETÉ vivent dans RARITIES (`loot`) — plus d'« élite ».
const LOOT_UNITS = { nuue: 0.25, harvest: 0.4 }; // une NUÉE vaut peu… la récolte encore moins

export const ENEMY_TYPES = {
  // spawnFrom = première vague autorisée ; spawnWeight = poids au tirage.
  // X13c VARIÉTÉ : la table « à partir de la vague N » EST ce lever-là — les
  // types les plus simples ouvrent d'abord (drifter/nuée/zigzag…), les gimmicks
  // profonds arrivent au fil des vagues (fantôme 17, ruche 21, orbe 25, mineur
  // 27, fourche 29, reflet 30) : VERS LA VAGUE 30+, TOUS LES TYPES PRÉSENTS.
  drifter: { hp: 1, points: 10, speed: 55, w: 30, h: 30, color: COLORS.drifter, shape: 'diamond', wobbleAmp: 26, spawnFrom: 1, spawnWeight: 48 },
  shard: { hp: 1, points: 8, speed: 95, w: 16, h: 16, color: '#9cc4ff', shape: 'diamond', wobbleAmp: 38, spawnFrom: 99 }, // né du splitter / Matriarcha
  nuue: { hp: 1, points: 6, speed: 74, w: 24, h: 24, color: '#b8ff5c', shape: 'cloud', wobbleAmp: 0, behavior: 'boids', chain: true, spawnFrom: 2, spawnWeight: 18 }, // B : nuée boids — points FAIBLES au unitaire, la chaîne fait le reste
  zigzag: { hp: 1, points: 25, speed: 88, w: 26, h: 24, color: COLORS.zigzag, shape: 'triangle', wobbleAmp: 78, spawnFrom: 3, spawnWeight: 20 },
  tank: { hp: 4, points: 60, speed: 38, w: 44, h: 40, color: COLORS.tank, shape: 'hexagon', wobbleAmp: 14, fireIn: [1.3, 2.4], spawnFrom: 4, spawnWeight: 12, armor: 1 }, // X2a : le tank teste l'ARMURE
  splitter: { hp: 2, points: 30, speed: 48, w: 36, h: 36, color: '#5c9dff', shape: 'square', wobbleAmp: 20, splitInto: 'shard', spawnFrom: 5, spawnWeight: 15 },
  raider: { hp: 1, points: 20, speed: 130, w: 28, h: 30, color: '#ff5c5c', shape: 'dart', wobbleAmp: 0, behavior: 'home', spawnFrom: 6, spawnWeight: 17 },
  turret: { hp: 3, points: 45, speed: 42, w: 38, h: 38, color: '#9fb4d8', shape: 'star', wobbleAmp: 10, fireIn: [1.5, 2.6], spawnFrom: 7, spawnWeight: 12 }, // R2.1 : gris-bleu — le blanc et l'or sont réservés au loot
  bulbe: { hp: 2, points: 40, speed: 30, w: 30, h: 30, color: '#79e8c8', shape: 'circle', wobbleAmp: 10, bulge: true, spawnFrom: 8, spawnWeight: 11 },
  fantome: { hp: 1, points: 35, speed: 62, w: 28, h: 28, color: '#d0c2ff', shape: 'ring', wobbleAmp: 34, phase: true, spawnFrom: 17, spawnWeight: 10 },
  orbe: { hp: 2, points: 40, speed: 36, w: 24, h: 24, color: '#ff7ad9', shape: 'orbit', wobbleAmp: 48, spawnFrom: 25, spawnWeight: 9 }, // danse en orbite (Ikaruga)
  comete: { hp: 1, points: 45, speed: 215, w: 30, h: 16, color: '#ffe9a0', shape: 'comet', wobbleAmp: 0, behavior: 'cross', spawnFrom: 9, spawnWeight: 10 }, // traverse l'écran (Geometry Wars)
  fourche: { hp: 3, points: 50, speed: 44, w: 34, h: 28, color: '#ff8a5c', shape: 'fork', wobbleAmp: 12, fireIn: [1.6, 2.8], spawnFrom: 29, spawnWeight: 9 },
  bastion: { hp: 5, points: 45, speed: 30, w: 42, h: 38, color: '#7d90c8', stroke: '#9fb4ff', shape: 'square', wobbleAmp: 16, frontShield: true, spawnFrom: 6, spawnWeight: 10 }, // X2b : carré + arc de bouclier FRONTAL — l'arc bloque les tirs venant de face · X2d : contour épaissi très lisible (très pâle sinon)
  lancer: { hp: 2, points: 40, speed: 70, w: 20, h: 46, color: '#ff6a3d', shape: 'lancer', wobbleAmp: 0, behavior: 'charge', spawnFrom: 7, spawnWeight: 9 }, // X2b : losange étiré — télégraphe puis CHARGE, il ne revient pas · X2d : rouge-ORANGÉ (or et blanc réservés au loot) · L2 : PV 3 → 2 — le lancier se PAYE
  tisseur: { hp: 4, points: 55, speed: 62, w: 34, h: 30, color: '#b06cff', shape: 'tisseur', wobbleAmp: 22, behavior: 'weave', spawnFrom: 9, spawnWeight: 10 }, // X2c : triangle + 3 nœuds — RELIE les alliés (ils deviennent INVULNÉRABLES)
  sentinelle: { hp: 6, points: 65, speed: 40, w: 36, h: 34, color: '#8ce0ff', shape: 'sentinelle', wobbleAmp: 14, behavior: 'sight', spawnFrom: 10, spawnWeight: 9 }, // X2c : pentagone + œil — ligne qui SUIT, se FIGE, puis RAYON
  ruche: { hp: 14, points: 100, speed: 36, w: 52, h: 48, color: '#e0a45c', shape: 'ruche', wobbleAmp: 8, armor: 1, behavior: 'hive', spawnFrom: 21, spawnWeight: 8 }, // X2c : hexagone creux + 6 alvéoles — pond des NUÉES toutes les 4 s
  mineur: { hp: 5, points: 55, speed: 32, w: 34, h: 32, color: '#aaff33', shape: 'mineur', wobbleAmp: 12, behavior: 'miner', spawnFrom: 27, spawnWeight: 9 }, // X2d : cercle à 6 pointes — LÂCHE des mines (anneau de 8 tirs lents)
  reflet: { hp: 4, points: 50, speed: 46, w: 32, h: 34, color: '#cfd8e6', shape: 'reflet', wobbleAmp: 10, behavior: 'reflect', spawnFrom: 30, spawnWeight: 9 }, // X2d : losange argenté — la face miroir RENVOIE les tirs (dos et côtés vulnérables)
  colosse: { hp: 1, points: 300, speed: 26, w: 96, h: 64, color: '#c17aff', shape: 'colosse', wobbleAmp: 0, behavior: 'colosse', spawnFrom: 8, spawnWeight: 0 }, // X2d MINI-BOSS : hexagone + 2 canons destructibles — jamais tiré au sort (poids 0) · X16f : le pool suit la puissance MESURÉE (hpUnit) · X22 : 3 → **1** — le SIÈGE se paie en TEMPS : pool 3 mesuré ~56 s de siège moyen (45-77 s flé · 36 rico — cible ≈ 18) ; les canons/BAIES gardent leur propre unité × la courbe
  // X14d — LES MANNEQUINS DU STAND DE TIR (tools/stand.cjs) : cibles IMMOBILES
  // (speed 0, zéro balancement) à PV INFINIS — posées À LA MAIN par le stand.
  // Jamais tirées au sort : spawnFrom 99 + poids 0 (comme le COLOSSE).
  manneau: { hp: 1e6, points: 0, speed: 0, w: 84, h: 64, color: '#9fb4d8', shape: 'hexagon', wobbleAmp: 0, spawnFrom: 99, spawnWeight: 0 },
  manneauS: { hp: 1e6, points: 0, speed: 0, w: 28, h: 24, color: '#c7d4ee', shape: 'diamond', wobbleAmp: 0, spawnFrom: 99, spawnWeight: 0 },
};

// ——— X2d LE CODEX : nom + UNE phrase utile par type (bannière à la PREMIÈRE
// apparition, mémorisée dans storage.js). Table data-driven : un nouveau type
// s'écrit ici comme ailleurs. « shard » est compris (il naît du splitter).
export const ENEMY_CODEX = {
  // X15a : nom + UNE phrase de 8 MOTS MAXIMUM (la bannière de première
  // rencontre tient 2,5 s sans bloquer — le joueur lit, puis joue).
  drifter: 'DRIFTER — descend droit. On ne le lâche jamais.',
  nuue: 'NUÉE — vole en banc, détone en chaîne.',
  zigzag: 'ZIGZAG — anticipe sa courbe, pas sa position.',
  tank: 'TANK — blindé : riposte vers le bas.',
  splitter: 'SPLITTER — éclate en deux ÉCLATS vifs.',
  raider: 'RAIDER — plonge et te poursuit.',
  turret: 'TOURELLE — tire à visée : croise-la de côté.',
  bulbe: 'GLOBULE — plus tu l\'attends, plus il rapporte.',
  fantome: 'PHANTÔME — frappe quand sa matière revient.',
  comete: 'COMÈTE — traverse l\'écran : née pour le GRAZE.',
  orbe: 'ORBE — danse en serpentin : compte SON rythme.',
  fourche: 'FOURCHE — éventails de tirs : cherche les couloirs.',
  bastion: 'BASTION — casse SON bouclier frontal, ou contourne.',
  lancer: 'LANCIER — il vise, fige, puis CHARGE.',
  tisseur: 'TISSEUR — ses liens protègent : tue-le D\'ABORD.',
  sentinelle: 'SENTINELLE — ligne qui suit, fige, puis RAYON.',
  ruche: 'RUCHE — pond des NUÉES : ouvre-la tôt.',
  mineur: 'MINEUR — ses mines sautent : un tir les brise.',
  reflet: 'REFLET — la face miroir renvoie tes tirs : dose le dos.',
  colosse: 'STATION — casse ses canons et ses baies de lancement.', // X22 : le COLOSSE est une STATION (nom à l'écran)
  shard: 'ÉCLAT — le morceau vif du splitter : rapide, partout.',
};

// Teinte de remplissage pré-calculée UNE fois par type (fini les concaténations
// `color + '2e'` à chaque frame — elles allouaient une chaîne par ennemi).
// `canTell` (X13a) : le type PEUT annoncer un tir → sa coque ROUGE est cuite
// au prewarm (tank, tourelle, fourche, COLOSSE — les tireurs du jeu).
for (const k in ENEMY_TYPES) {
  ENEMY_TYPES[k].fill = ENEMY_TYPES[k].color + '2e';
  ENEMY_TYPES[k].canTell = !!(ENEMY_TYPES[k].fireIn || ENEMY_TYPES[k].behavior === 'colosse');
  // X16j — LISIBILITÉ : les ennemis ordinaires grossissent de +15 % À L'ÉCRAN
  // (« on dirait qu'ils sont transparents, je les vois mal »). La table porte
  // la taille : sprites cuits, boîtes de collision et barres suivent ENSUITE.
  ENEMY_TYPES[k].w = Math.round(ENEMY_TYPES[k].w * 1.15);
  ENEMY_TYPES[k].h = Math.round(ENEMY_TYPES[k].h * 1.15);
}

// ——— X5c LE GENRE des types : les NOMS D'ÉLITES S'ACCORDENT (« Tourelle
// Hâtif » → « Tourelle Hâtive »). Le CODEX dit déjà il/elle dans ses phrases —
// cette table n'en est que la LECTURE MACHINE. Défaut : masculin ; les affixes
// portent leurs formes f (`adjF`, table AFFIXES) quand elles infléchissent.
const ENEMY_GENRE = {
  nuue: 'f', turret: 'f', comete: 'f', orbe: 'f', // « elle… » au CODEX
  fourche: 'f', sentinelle: 'f', ruche: 'f',      // noms féminins (une fourche…)
};

// ——— X3 LES RARETÉS (façon Path of Exile) : UNE table, jamais des if —————————
// Une rareté = SA couleur (liseré + halo + nom — l'or reste réservé au LOOT),
// un NB d'affixes, un multiplicateur de PV et une RÈGLE D'APPARITION : dès la
// vague `from`, p = min(cap, base + perWave × (vague − from)). Le CHAMPION est
// UN PAR VAGUE au plus : `chance` par vague, il vole le prochain spawn
// ordinaire qui passe (jamais le mini-boss). Champs X3.3 : `loot` (unités de
// jauge), `ptsMul` (points), `echo` (✦), `parts` (grains d'explosion).
export const RARITIES = [
  null, // 0 : NORMAL — rien à table (le tirage rend 0)
  { key: 'MAGIQUE', color: '#4da3ff', affixes: 1, hpMul: 2.2, from: 3, base: 0.06, perWave: 0.008, cap: 0.22,
    loot: 3, ptsMul: 2, echo: 1, parts: 20 },
  { key: 'RARE', color: '#ff8a2a', affixes: 2, hpMul: 4, from: 7, base: 0.02, perWave: 0.004, cap: 0.1,
    loot: 8, ptsMul: 4, echo: 2, parts: 30 },
  { key: 'CHAMPION', color: '#ff3355', affixes: 3, hpMul: 7, from: 12, chance: 0.35,
    loot: 15, ptsMul: 8, echo: 5, parts: 46 },
];
const ELITE_HP_CAP = 12;         // X16f-bis : un champion/élite ne dépasse PAS 12 × l'hp relatif d'un ordinaire de sa vague

// ——— X3.2 LES AFFIXES : table data-driven (10 entrées). `adj` : adjectif du
// nom généré ; `adjF` (X5c) : sa forme FÉMININE — l'accord se lit sur le genre
// du TYPE (ENEMY_GENRE), absent = invariable ; X15a `ph` : UNE phrase de 8 MOTS
// MAXIMUM — la bannière de première rencontre ET le Codex portent le nom de
// l'affixe (plus JAMAIS sous lui) ; `excludes` : ids incompatibles — le tirage
// REROLL, aucun if éparpillé ailleurs ; `only` : support réservé ('fireIn' =
// tireurs uniquement) ; `noBoss` : le palier boss ne peut pas le tirer (X3b).
export const AFFIXES = [
  { id: 'blind',      nom: 'BLINDÉ',     adj: 'Blindé',     adjF: 'Blindée',   ph: "Armure : −1 par coup, plancher 20 %.", color: '#c8d2e0', armor: 1, excludes: [] },
  { id: 'hatif',      nom: 'HÂTIF',      adj: 'Hâtif',      adjF: 'Hâtive',    ph: "Il file vite — anticipe, ne poursuis pas.", color: '#ffe9a0', speedMul: 1.6, excludes: [] },
  { id: 'plastron',   nom: 'PLASTRON',   adj: 'Plastronné', adjF: 'Plastronnée', ph: "Sa carapace mâche : morsure −20 %.", color: '#9aa7bd', dmgF: 0.8, excludes: [] },
  { id: 'explosif',   nom: 'EXPLOSIF',   adj: 'Explosif',   adjF: 'Explosive', ph: "Sa mort crache un anneau de feu.", color: '#ff8a5c', boomRing: 10, excludes: [] },
  { id: 'invocateur', nom: 'INVOCATEUR', adj: 'Invocateur', adjF: 'Invocatrice', ph: "Il fait apparaître des renforts toutes les 4 s.", color: '#b8ff5c', invocN: 2, invocEvery: 4, excludes: [], noBoss: true },
  { id: 'bouclier',   nom: 'BOUCLIER',   adj: 'Bouclier',                                          ph: "Sa bulle encaisse : frappe après.", color: '#9fd7ff', shieldPct: 0.25, shieldDelay: 4, excludes: [] },
  { id: 'volatile',   nom: 'VOLATILE',   adj: 'Volatile',                                          ph: "Elle explose en mourant — recule.", color: '#ff6a3d', restMul: 0.6, only: 'fireIn', excludes: [] },
  { id: 'spectral',   nom: 'SPECTRAL',   adj: 'Spectral',   adjF: 'Spectrale', ph: "Il disparaît par instants — frappe la matière.", color: '#d0c2ff', spectralEvery: 3.5, spectralT: 1, excludes: [], noBoss: true },
  { id: 'aura',       nom: 'AURA DE HÂTE', adj: 'Auréolé',  adjF: 'Auréolée',  ph: "Son anneau hâte les alliés proches.", color: '#ffb347', auraR: 120, auraMul: 0.3, excludes: ['hatif'] },
  { id: 'vampire',    nom: 'VAMPIRIQUE', adj: 'Vampire',                                           ph: "Il se soigne en te mordant.", color: '#ff4d9e', vampPct: 0.2, only: 'fireIn', excludes: [] },
];
// X10a : PLASTRON REMPLACE RÉGÉNÉRANT — le joueur détestait que la vie remonte.
// Aucun soin : l'acier se contente de MÂCHOIR (−20 % dégâts subis).
// X10a VOLATILE : avec les ORBES (vitesse FIXE, plafond GLOBAL), la vitesse des
// tirs ne se lit plus — le FULGUR se lit AUTREMENT : le repos entre les salves
// tombe à ×0,6 (la horde ENCHAÎNE) et la salve s'élargit d'un cran.

// ——— X3b : les horloges des affixes codés en Session B — lues par update /
// draw (mêmes valeurs que les KNOBS de la table ; zéro re-tirage par frame).
const INVOC_EVERY = 4;        // s : INVOCATEUR — 2 shards toutes les 4 s
const SPECTRAL_CYCLE = 3.5;   // s : cycle SPECTRAL — intangible…
const SPECTRAL_GHOST_T = 1;   // s : …pendant la DERNIÈRE seconde du cycle
const AURA_R = 120;           // px : portée de l'AURA DE HÂTE (cercle CUIT)
const BUBBLE_LIZ_T = 0.15;    // s : X23c — le LISÉRÉ bref du bouclier absorbant (à la place de sa bulle)
const AURA_MUL = 1.3;         // +30 % de vitesse aux alliés dans le cercle

// ——— X3.1 NOMS GÉNÉRÉS : « [Type] [Affixe 1] de l'[Affixe 2]… » ————————
// Le TYPE se relit sur le CODEX (« BASTION — … » → « Bastion », MIS EN CACHE) :
// aucune seconde table à tenir. L'ÉTIQUETTE (nom + rangeée d'icônes) est Cuite
// au SPAWN — une fois, hors boucle chaude — dans un POOL de 24 slots recyclés
// en round-robin (le plus vieux est ÉCRASÉ, jamais alloué).
const _nameCache = new Map();
function typeNom(type) { // « BASTION » → « Bastion » — dérivé du CODEX, en cache
  let n = _nameCache.get(type);
  if (n) return n;
  const w0 = (ENEMY_CODEX[type] || type).split(' — ')[0];
  n = w0.charAt(0) + w0.slice(1).toLowerCase();
  _nameCache.set(type, n);
  return n;
}

const LABEL_CAP = 24;      // pool d'étiquettes : assez pour la foule, borné
export const enemyLabels = []; // { img, w, h } — slots PRÉ-ALLOUÉS ICI
for (let i = 0; i < LABEL_CAP; i++) enemyLabels.push({ img: null, w: 0, h: 0 });
let labelHead = 0;         // round-robin (école pickLabels de main.js)

// Icônes géométriques des affixes (X3.2) : UN petit canvas par entrée de
// AFFIXES, CUIT au prewarm — blit dans l'étiquette au spawn, jamais à chaud.
const affixIcons = []; // cuit dans prewarmEnemySprites

// ——— X3b AURA DE HÂTE : le cercle des 120 px, CUIT UNE FOIS (partagé par
// tous les porteurs — ennemis comme boss) ; main.js ne fait que le blit.
export const auraSpr = { img: null, S: 0 };

function drawAffixIcon(g, a) { // dessin centré sur (0,0), boîte 10×10
  g.strokeStyle = a.color;
  g.fillStyle = a.color;
  g.lineWidth = 1.8;
  switch (a.id) {
    case 'blind': // plaque d'acier : carré plein trait épais
      g.lineWidth = 2.4;
      g.strokeRect(-3.5, -3.5, 7, 7);
      break;
    case 'hatif': // deux chevronS « >> » : la vitesse se lit
      for (const dx of [-3, 1]) {
        g.beginPath();
        g.moveTo(dx, -4); g.lineTo(dx + 3.5, 0); g.lineTo(dx, 4);
        g.stroke();
      }
      break;
    case 'plastron': // X10a : le plastron — deux chevrons SUPERPOSÉS (l'acier qui mâche)
      for (const dy of [-2.5, 2.5]) {
        g.beginPath();
        g.moveTo(-4, dy - 1.6); g.lineTo(0, dy + 1.6); g.lineTo(4, dy - 1.6);
        g.stroke();
      }
      break;
    case 'explosif': // étoile à 8 pointes : l'anneau qui part
      g.beginPath();
      for (let k = 0; k < 8; k++) {
        const ang = Math.PI / 4 * k;
        g.moveTo(0, 0);
        g.lineTo(Math.cos(ang) * 4.5, Math.sin(ang) * 4.5);
      }
      g.stroke();
      break;
    case 'invocateur': // deux cercles : les shards à naître
      g.beginPath(); g.arc(-2.5, 0, 2.4, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(2.5, 0, 2.4, 0, Math.PI * 2); g.stroke();
      break;
    case 'bouclier': // la bulle : cercle plein trait
      g.beginPath(); g.arc(0, 0, 4.2, 0, Math.PI * 2); g.stroke();
      break;
    case 'volatile': // triangle vers le HAUT : les tirs accélérés
      g.beginPath();
      g.moveTo(0, -4.5); g.lineTo(4, 3.5); g.lineTo(-4, 3.5);
      g.closePath(); g.fill();
      break;
    case 'spectral': // cercle POINTILLÉ : l'intangibilité
      g.setLineDash([2, 2.4]);
      g.beginPath(); g.arc(0, 0, 4.2, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
      break;
    case 'aura': // cercles concentriques : l'aura qui se propage
      g.beginPath(); g.arc(0, 0, 1.6, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(0, 0, 4.4, 0, Math.PI * 2); g.stroke();
      break;
    case 'vampire': // la goutte : pastille + pointe haute
      g.beginPath();
      g.moveTo(0, -4.5); g.lineTo(2.6, 1.5);
      g.arc(0, 1.8, 2.7, -0.6, Math.PI + 0.6);
      g.closePath(); g.fill();
      break;
  }
}

const LABEL_FONT = '800 9px ui-monospace, Menlo, monospace'; // école powerups.js
const LABEL_ICON = 10; // taille logique d'une icône dans la rangeée
// X12a — LISIBILITÉ : une étiquette naît MUETTE — LABEL_DELAY s de silence
// après l'apparition, puis LE FONDU (LABEL_FADE = raideur du fondu ≈ 0,3 s).
const LABEL_DELAY = 2;   // s : silence après apparition avant de se montrer
const LABEL_FADE = 6;    // ease par seconde (zéro allocation — un lerp par frame)

/** CUIT l'étiquette d'un ennemi à rareté dans son slot du pool. APPELÉ AU
 *  SPAWN SEULEMENT — jamais en boucle chaude. X10d : UN SEUL nom COURT —
 *  le type + au plus UN affixe (« Ruche ◆Blindée ») : les longues filament
 *  PoE se superposaient dans la masse ; le détail vit au CODEX. */
export function bakeEnemyLabel(e) {
  const slot = labelHead;
  labelHead = (labelHead + 1) % LABEL_CAP;
  e.labelSlot = slot;
  const L = enemyLabels[slot];
  // Nom façon PoE compressé — exemple : « Bastion ◆Blindé » (1 affixe max).
  // X5c : le 1er affixe S'ACCORDE avec le genre du type (« Tourelle Hâtive »).
  const fem = ENEMY_GENRE[e.type] === 'f'; // table à côté du CODEX (défaut : m)
  let text = typeNom(e.type);
  const i0 = e.aI[0];
  if (i0 >= 0) {
    const a = AFFIXES[i0];
    text += ` ◆${fem && a.adjF ? a.adjF : a.adj}`;
  }
  if (!L.img) L.img = document.createElement('canvas');
  const m = L.img.getContext('2d'); // scratch : mesurer AVANT de fixer la taille
  m.font = LABEL_FONT;
  L.w = Math.ceil(m.measureText(text).width) + 6;
  L.h = 14; // plus de rangeée d'icônes : le nom seul
  const cv = L.img;
  cv.width = L.w * 2; cv.height = L.h * 2; // ×2 interne : net sur écran Retina
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.font = LABEL_FONT;
  g.textAlign = 'center';
  // CONTOUR sombre : le nom se lit sur n'importe quelle nébuleuse.
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(6,10,22,0.9)';
  g.lineWidth = 3;
  g.strokeText(text, L.w / 2, 10);
  // X12a : RARITIES[0] est NULL (les NORMALS n'ont pas de rareté) — le COLOSSE
  // (mini-boss, étiqueté lui aussi) porte LA Sienne : le violet de sa table.
  const rc = RARITIES[e.rarity];
  g.fillStyle = rc ? rc.color : e.t.color; // le nom DANSE dans sa rareté
  g.fillText(text, L.w / 2, 10);
}

// ——— X10d : LA GRILLE DES NOMS POSÉS (anti-superposition) ————————————————
// 32 rects PRÉ-ALLOUÉS (réécrits par frame, zéro allocation) : un nom qui
// chevauche un nommé se DÉCALE vers le haut (2 essais), sinon il se MASQUE —
// sauf s'il est plus Important (rareté : champion > rare > magique).
const NAME_RECTS = [];
for (let i = 0; i < 32; i++) NAME_RECTS.push({ x0: 0, y0: 0, x1: 0, y1: 0, f: -1, r: -1 });
let nameFrame = 0;            // incremented par resetNameRects() (une fois/frame)

/** Vide la grille — APPELÉ une fois par frame avant le rendu des ennemis. */
export function resetNameRects() { nameFrame++; }

/** Le nom tient-il déjà la place ? (grille du frame courant seulement) */
function nameSlotFree(x0, y0, x1, y1, r) {
  let takenByBetter = false;
  for (let i = 0; i < NAME_RECTS.length; i++) {
    const R = NAME_RECTS[i];
    if (R.f !== nameFrame) continue; // libre : un autre frame n'existe pas
    if (x1 <= R.x0 || x0 >= R.x1 || y1 <= R.y0 || y0 >= R.y1) continue;
    if (r > R.r) { R.x0 = x0; R.y0 = y0; R.x1 = x1; R.y1 = y1; R.r = r; return true; } // ÉCRASE le moins important
    takenByBetter = true;
  }
  return !takenByBetter; // libre si personne de mieux placé ne chevauche
}

/** Pose le nom (ou non) et réserve sa place — renvoie true si dessiné. */
function namePlace(e, L) {
  const half = L.w / 2;
  let yTop = e.y - Math.max(e.t.w, e.t.h) * 0.78 - 14 - L.h;
  // X13b : JAMAIS dans la zone de texte du haut (bande du boss + 24 px).
  if (yTop < UI_TOP.text) yTop = UI_TOP.text;
  for (let tries = 0; tries < 3; tries++) { // décale vers le HAUT, puis masque
    if (nameSlotFree(e.x - half, yTop, e.x + half, yTop + L.h, e.rarity)) return Math.max(yTop, UI_TOP.text);
    yTop -= L.h + 2;
  }
  return -1; // masqué : mieux vaut un ennemi nu qu'un nom illisible
}

// Scratch du tirage d'affixes — réécrit à vie, zéro allocation en combat.
const AFX_SCRATCH = [-1, -1, -1];

// ——— SPRITES PRÉ-RENDUS (perf) ——————————————————————————————
// La coque + son halo néon (shadowBlur 14) sont calculées UNE FOIS par clé
// (type, élite, fantôme) dans un mini-canvas hors écran ; en jeu ce n'est plus
// qu'un drawImage. Le halo doré de l'ÉLITE est cuit dans son sprite (il tourne
// au dessin). Les parties vivantes — flash d'impact, pastilles de PV, satellite
// de l'Orbe — restent dessinées à la main, SANS flou.
const E_BLUR = 14; // le halo néon, cuit une fois pour toutes
// X16k — LE GEL DEVIENT UNE JAUGE : la table FROST et frostTier (les 3 paliers
// de teinte) VIVENT dans constants.js — boss.js les lit AUSSI sans cycle
// d'imports. Le gel AJOUTE à la jauge, ne fige plus JAMAIS ; les valeurs de
// départ sont là-bas (on ajuste LA TABLE, pas le code qui la lit).

// FROST_HOOK a DÉMÉNAGÉ dans constants.js (X16k-bis) — side-by-side de la
// table FROST ; enemies.js ET boss.js l'importent SANS cycle.
// X16k — ENNEMIS À MOITIÉ HORS DE L'ÉCRAN : une entrée latérale garde sa
// trajectoire d'ARRIVÉE, puis l'ennemi est RAMENÉ dans l'aire en au plus
// ENTER_T (s) — ensuite TOUTE sa coque tient entre w/2 + 6 et W − w/2 − 6.
const ENTER_T = 0.5;
const enemySprites = new Map();

// ——— STA1 LE VOILE GLACÉ DE LA STASE (remplace le LOSANGE C2 autour de la
// coque) : la silhouette de l'image qui PARLE est teinte #bfe9ff et CUITTE une
// fois par image (cache faiblement référencé — les pools de sprites ne se
// recyclent jamais). En jeu ce n'est qu'un blit en 'lighter' : un givre POSÉ
// SUR la coque, aucune forme AUTOUR de l'ennemi. École du gel X16k/X23c.
const staseVeils = new WeakMap();
function staseVeil(img) {
  let v = staseVeils.get(img);
  if (!v) {
    v = document.createElement('canvas');
    v.width = img.width; v.height = img.height;
    const g = v.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in'; // la TEINTE ne prend QUE la silhouette
    g.fillStyle = '#bfe9ff';                  // le bleu glacé du cristal d'autrefois
    g.fillRect(0, 0, v.width, v.height);
    staseVeils.set(img, v);
  }
  return v;
}

/** Le chemin exact d'une coque, centré sur (0,0) — la comète pointe à droite. */
function traceShape(g, t) {
  const { w, h } = t;
  g.beginPath();
  if (t.shape === 'diamond') {
    g.moveTo(0, -h / 2); g.lineTo(w / 2, 0);
    g.lineTo(0, h / 2); g.lineTo(-w / 2, 0);
  } else if (t.shape === 'triangle') { // pointe vers le bas
    g.moveTo(-w / 2, -h / 2); g.lineTo(w / 2, -h / 2);
    g.lineTo(0, h / 2);
  } else if (t.shape === 'square') { // splitter
    g.rect(-w / 2, -h / 2, w, h);
  } else if (t.shape === 'dart') { // raider : flèche plongeante
    g.moveTo(-w / 2, -h / 2);
    g.lineTo(0, h / 2);
    g.lineTo(w / 2, -h / 2);
    g.lineTo(0, -h / 4); // encoche de queue
  } else if (t.shape === 'star') { // tourelle : étoile à 5 branches
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (Math.PI / 5) * i;
      const rr = i % 2 === 0 ? w / 2 : w / 4.6;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
  } else if (t.shape === 'circle' || t.shape === 'ring') {
    g.arc(0, 0, w / 2 - 1, 0, Math.PI * 2); // GLOBULE (plein) & PHANTÔME
  } else if (t.shape === 'cloud') { // B — LA NUÉE : grappe de 4 bouffées.
    // Un seul chemin (quatre sous-cercles) : la grappe se cuit ENSEMBLE.
    const puff = (px, py, r) => { g.moveTo(px + r, py); g.arc(px, py, r, 0, Math.PI * 2); };
    puff(-6, 3, 7.5); puff(7, -1, 7); puff(-0.5, -6.5, 8); puff(1, 7, 6.5);
  } else if (t.shape === 'fork') { // LA FOURCHE : barre + 3 dents vers le bas
    g.rect(-w / 2, -h / 2, w, h * 0.34);
    for (const px of [-w / 3, 0, w / 3]) {
      g.moveTo(px - 4.5, -h * 0.16);
      g.lineTo(px + 4.5, -h * 0.16);
      g.lineTo(px, h / 2);
      g.closePath();
    }
  } else if (t.shape === 'comet') { // LA COMÈTE : goutte vers l'avant + sillage
    g.moveTo(w / 2, 0);           // pointe avant (miroir au dessin si dir=-1)
    g.lineTo(-w / 2, -h / 2);     // aile arrière
    g.lineTo(-w / 4, 0);          // encoche de queue
    g.lineTo(-w / 2, h / 2);
    // Le sillage : deux filets parallèles derrière la queue.
    g.moveTo(-(w / 2 + 5), -3); g.lineTo(-(w / 2 + 17), -3);
    g.moveTo(-(w / 2 + 5), 4); g.lineTo(-(w / 2 + 13), 4);
  } else if (t.shape === 'orbit') { // L'ORBE : noyau — son satellite tourne plus bas
    g.arc(0, 0, w / 2 - 3, 0, Math.PI * 2);
  } else if (t.shape === 'lancer') { // X2b LE LANCIER : losange très étiré
    // (pointe vers le bas — le sens de la charge) + petit triangle ARRIÈRE
    // (thruster). Deux sous-chemins dans UN seul path : la coque se cuit ensemble.
    g.moveTo(0, h / 2);              // la pointe (avant de charge)
    g.lineTo(w / 2, h * 0.08);       // aile droite
    g.lineTo(0, -h * 0.26);          // queue
    g.lineTo(-w / 2, h * 0.08);      // aile gauche
    g.closePath();                   // losange fermé AVANT le triangle arrière
    g.moveTo(-w * 0.3, -h * 0.28);   // triangle arrière (propulseur)
    g.lineTo(w * 0.3, -h * 0.28);
    g.lineTo(0, -h / 2);
  } else if (t.shape === 'tisseur') { // X2c LE TISSEUR : triangle + 3 NŒUDS
    // aux sommets (les extrémités de ses liens — tout se cuit ENSEMBLE).
    g.moveTo(-w / 2, -h / 2); g.lineTo(w / 2, -h / 2); g.lineTo(0, h / 2);
    const knot = (px, py) => { g.moveTo(px + 4.5, py); g.arc(px, py, 4.5, 0, Math.PI * 2); };
    knot(-w / 2 + 3.5, -h / 2 + 3.5); knot(w / 2 - 3.5, -h / 2 + 3.5); knot(0, h / 2 - 4);
  } else if (t.shape === 'sentinelle') { // X2c LA SENTINELLE : pentagone + œil central
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (Math.PI * 2 / 5) * i;
      const px = Math.cos(a) * w / 2;
      const py = Math.sin(a) * h / 2;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    const iris = w * 0.17; // l'IRIS cuit ici ; la pupille vivante se dessine plus bas
    g.moveTo(iris, 0); g.arc(0, 0, iris, 0, Math.PI * 2);
  } else if (t.shape === 'ruche') { // X2c LA RUCHE : hexagone + 6 alvéoles (formule CREUSE)
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 3 * i - Math.PI / 6;
      const px = Math.cos(a) * w / 2;
      const py = Math.sin(a) * h / 2;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    // Les ALVÉOLES : six cercles entre le centre et les sommets (mêmes
    // coordonnées que l'allumage vivant dans Enemy.draw — ne pas désynchroniser).
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 3 * i;
      const px = Math.cos(a) * w * 0.26;
      const py = Math.sin(a) * h * 0.26;
      g.moveTo(px + 4, py); g.arc(px, py, 4, 0, Math.PI * 2);
    }
  } else if (t.shape === 'mineur') { // X2d LE MINEUR : cercle à 6 POINTES (mine)
    // Étoile à 12 sommets (pointes courtes entre deux creux) — la mine se lit
    // dans une seule silhouette, cuit avec son halo.
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + (Math.PI / 6) * i;
      const rr = i % 2 === 0 ? w / 2 : w * 0.3;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
  } else if (t.shape === 'reflet') { // X2d LE REFLET : losange — sa face miroir
    // (l'arête droite, entre les sommets droit et bas) est Cuite à part en
    // argent dans enemySprite ; ici le chemin de la coque, rien que la coque.
    g.moveTo(0, -h / 2); g.lineTo(w / 2, 0);
    g.lineTo(0, h / 2); g.lineTo(-w / 2, 0);
  } else if (t.shape === 'colosse') { // X2d LE COLOSSE : hexagone central APLATI
    // (école tank) + CŒUR au centre. Les canons latéraux sont VIVANTS (ils
    // meurent) — cuits ailleurs, jamais dans cette coque.
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 3 * i - Math.PI / 6;
      const px = Math.cos(a) * w / 2;
      const py = Math.sin(a) * h / 1.7;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    const core = w * 0.1; // le CŒUR : cuit dans la coque, il brille au prewarm
    g.moveTo(core, 0); g.arc(0, 0, core, 0, Math.PI * 2);
  } else { // hexagone (tank)
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 3 * i - Math.PI / 6;
      const px = Math.cos(a) * w / 2;
      const py = Math.sin(a) * h / 1.7; // hexagone aplati selon sa boîte
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
  }
  g.closePath();
}

function enemySprite(type, rar, ghosted, red = false, frost = 0) {
  const key = type + (rar ? 'R' + rar : '') + (ghosted ? 'G' : '') + (red ? 'X' : '')
    + (frost ? 'F' + frost : ''); // X16k : les 3 paliers TEINTÉS du gel (F1/F2/F3)
  const hit = enemySprites.get(key);
  if (hit) return hit;

  const t = ENEMY_TYPES[type];
  // X13a : la version « il VA TIRER » — la coque s'allume en ROUGE (teinte
  // Cuite au prewarm comme tout le reste : zéro path en combat).
  const c = red ? '#ff3b3b' : t.color;
  // Marge : le flou néon déborde. X23c — le HALO de rareté est MORT (le cercle
  // a quitté les élites : le LISÉRÉ cuit plus bas + l'étiquette suffisent).
  const pad = E_BLUR + 3;
  const S = Math.max(t.w, t.h) + pad * 2;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S * 2; // ×2 interne : net sur écran Retina
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.translate(S / 2, S / 2);

  // X23c — LE HALO DE RARETÉ (le cercle doux cuit) EST MORT : l'élite se lit
  // au LISÉRÉ coloré cuit plus bas + à son étiquette. Fin du cercle, jamais de
  // second tour : la rareté crie DEINS la silhouette.

  g.shadowColor = c;
  g.shadowBlur = E_BLUR;
  g.strokeStyle = c;
  g.fillStyle = red ? 'rgba(255, 59, 59, 0.22)' : t.fill; // pré-calculé à l'init
  g.lineWidth = 2;

  // PHANTÔME : pointillés + transparence pendant sa phase fantôme… (cuit ici)
  if (ghosted) {
    g.globalAlpha = 0.32;
    g.setLineDash([4, 5]);
  }

  traceShape(g, t);
  if (t.shape === 'ruche') { // X2c : hexagone CREUX — la matière est à peine
    g.save();                // teintée, c'est le TRAIT (nid d'alvéoles) qui parle
    g.globalAlpha *= 0.3;
    g.fill();
    g.restore();
  } else {
    g.fill();
  }
  g.stroke();

  // X2a ARMURE : liseré ACIER épais autour de la forme — CUIT ICI (le chemin
  // traceShape est encore actif : on repose le style et on re-stroke). save/
  // restore pour ne pas salir l'alpha du fantôme ni le flou du noyau suivant.
  if (t.armor > 0) {
    g.save();
    g.globalAlpha = 1;
    g.setLineDash([]); // le trait d'acier est PLEIN, jamais pointillé
    g.shadowBlur = 0;  // net comme une plaque — le néon reste sous la coque
    g.strokeStyle = ARMOR_COLOR;
    g.lineWidth = 3.5;
    g.stroke();
    g.restore();
  }

  // X2d CONTOUR DATA (`stroke`) : le BASTION était très pâle — son champ
  // `stroke: '#9fb4ff'` est cuit ÉPAIS par-dessus la coque (l'arc cyan n'est
  // pas touché). Sans champ : rien de neuf, les autres types sont inchangés.
  if (t.stroke) {
    g.save();
    g.globalAlpha = 1;
    g.setLineDash([]);
    g.strokeStyle = t.stroke;
    g.lineWidth = 3.5; // plus épais que le trait de coque (2) — la silhouette parle
    g.stroke();
    g.restore();
  }

  // X3.4 LISÉRÉ de rareté : contour ÉPAIS dans la couleur — l'ennemi à affixes
  // se repère d'un coup d'œil dans la masse. CUIT ICI (le chemin traceShape est
  // encore actif : on repose le style et on re-stroke), comme l'armure X2a.
  if (rar) {
    g.save();
    g.globalAlpha = 1;
    g.setLineDash([]); // le liseré est PLEIN, jamais pointillé
    g.shadowColor = RARITIES[rar].color;
    g.shadowBlur = 6;  // le néon de rareté garde son halo
    g.strokeStyle = RARITIES[rar].color;
    g.lineWidth = rar === 1 ? 3 : rar === 2 ? 3.6 : 4.4; // plus la rareté crie
    g.stroke();
    g.restore();
  }

  // X2d LE REFLET : l'ARÊTE MIROIR (droite → bas, comme traceShape) est Cuite
  // en argent clair — la face se relit même figée ; quand elle s'ACTIVE,
  // Enemy.draw la fait briller par-dessus (le losange tourne avec sa coque).
  if (t.shape === 'reflet') {
    g.save();
    g.shadowBlur = 0; // net : c'est du MÉTAL, pas du néon
    g.strokeStyle = '#eef4ff';
    g.lineWidth = 3.5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(t.w / 2, 0);
    g.lineTo(0, t.h / 2);
    g.stroke();
    g.restore();
  }

  // Noyau lumineux (GLOBULE : trahit sa graisse ; PHANTÔME : sa matière) —
  // statique sur la coque, donc cuit dans le sprite. Le CŒUR du COLOSSE aussi.
  if (t.bulge || t.shape === 'ring' || t.shape === 'colosse') {
    g.beginPath();
    g.arc(0, t.bulge ? -t.w * 0.12 : 0, t.shape === 'colosse' ? t.w * 0.06 : t.w * 0.13, 0, Math.PI * 2);
    g.fillStyle = '#eafffb';
    g.fill();
  }

  // X16k — LE GEL DISCRET EN NÉON (ère 1, repli) : UNE teinte bleu glacier
  // légère, PROPORTIONNELLE à la jauge — CUITTE ICI en 3 paliers (C2 : relevés
  // à 14 % / 22 % / 30 % en 'source-atop' — le BLEU GLACE se LIT au premier
  // regard). AUCUN brightness, AUCUN reflet blanc : la coque GARDE ses couleurs.
  if (frost) {
    g.save();
    g.globalCompositeOperation = 'source-atop'; // dans la silhouette, rien dehors
    g.fillStyle = FROST.COL;
    g.globalAlpha = frost >= 3 ? 0.3 : frost === 2 ? 0.22 : 0.14;
    g.fillRect(-S / 2, -S / 2, S, S);
    g.restore();
  }

  const s = { img: cv, S };
  enemySprites.set(key, s); // palette finie : le cache ne grossit jamais vraiment
  return s;
}

/**
 * X2b — L'ARC DE BOUCLIER FRONTAL, PRÉ-CUIT (idle & flash, PAR ÉTAT DE FISSURE).
 * Un demi-cercle orienté vers le BAS, couvrant ±60° autour de la verticale —
 * exactement la fenêtre bloquée. Le flash (0,1 s) n'est qu'un CHANGEMENT DE
 * SPRITE : aucun path, aucune allocation à chaud. X9a-bis : `level` (0 intact ·
 * 1 fissuré · 2 déchiqueté) cuit les FISSURES dans le sprite — l'arc RACONTE
 * sa fin avant de se briser ; les 6 sprites (3 états × idle/flash) sont cuits
 * au prewarm, « canvas run +0 » intact.
 */
const SHIELD_R = 36; // rayon du canvas de cuisson (couvre le BASTION + halo)
const SHIELD_LEVELS = 3; // états de fissures CUITs (0 intact → 2 déchiqueté)

/** Les fissures d'un état : zigzags deterministes (graine = l'index) — le
 *  niveau 1 en porte 2, le niveau 2 en porte 4 + un éclat manquant. */
function bakeCracks(g, level) {
  g.strokeStyle = '#eaffff'; // la fêlure est CLAIRÉ — elle se lit sur l'arc
  g.lineWidth = 1.6;
  const r = SHIELD_R - 9;    // le bandon de l'arc (même rayon que la cuisson)
  const n = level === 1 ? 2 : 4; // niveau 2 : l'arc EST déjà mourant
  for (let i = 0; i < n; i++) {
    // Angles FIXES dans la fenêtre ±60° AUTOUR DU BAS (aucun Math.random :
    // la cuisson doit être reproductible d'un chargement à l'autre).
    const a = Math.PI / 2 + (i - (n - 1) / 2) * 0.42;
    const px = Math.cos(a) * r, py = Math.sin(a) * r; // point sur l'arc
    const tx = -Math.sin(a), ty = Math.cos(a);        // tangente (le zigzag)
    const nx = Math.cos(a), ny = Math.sin(a);         // radiale (l'épaisseur)
    g.beginPath();                                    // 4 segments en Z : une fêlure
    g.moveTo(px - tx * 5, py - ty * 5);
    g.lineTo(px - tx * 1.6 + nx * 3, py - ty * 1.6 + ny * 3);
    g.lineTo(px + tx * 1.6 - nx * 3, py + ty * 1.6 - ny * 3);
    g.lineTo(px + tx * 5, py + ty * 5);
    g.stroke();
  }
}

function bakeShield(bright, level = 0) {
  const S = SHIELD_R * 2;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S * 2; // ×2 interne : net sur écran Retina
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.translate(S / 2, S / 2);
  const a0 = Math.PI / 6;          // ±60° AUTOUR DU BAS (= la fenêtre bloquée)
  const a1 = Math.PI - a0;
  g.strokeStyle = bright ? '#eaffff' : SHIELD_COLOR;
  g.shadowColor = SHIELD_COLOR;
  g.shadowBlur = bright ? 16 : 9;  // le flash est PLUS LARGE, pas juste plus clair
  g.lineWidth = bright ? 5 : 3.5;
  g.beginPath();
  g.arc(0, 0, SHIELD_R - 9, a0, a1);
  g.stroke();
  if (level > 0) { // X9a-bis : les FISSURES — cuites DANS le sprite
    g.shadowBlur = 0;
    bakeCracks(g, level);
  }
  return { img: cv, S };
}

let shieldIdleSpr = [];     // X9a-bis : [état 0..2] — cuites dans le prewarm
let shieldFlashSpr = [];    //                  (jamais un path en combat)

/** X6b : accès LECTURE au sprite CUIT d'un type — LE CODEX ne fait que bliter
 *  (la pré-cuisson vit dans prewarmEnemySprites ; aucun path en panneau). */
export function enemySpriteOf(type) { return enemySprite(type, 0, false); }

/** X13a : la coque ROUGE d'un tireur qui ANNONCE son tir — Cuite ici, jamais
 *  en combat (« canvas run +0 ») : l'annonce se lit sur la coque elle-même. */
export function enemyRedSprite(type, rar) { return enemySprite(type, rar, false, true); }

/**
 * Cuit TOUTES les coques au chargement (chaque type × normal/RARETÉ, + la
 * variante fantôme si le type passe phase), les icônes d'affixes X3 et force
 * l'upload GPU de chacune. Un nouveau type (NUÉE comprise) est cuit ici
 * automatiquement : « canvas run » du F3 reste à +0 — aucun sprite ne naît en
 * plein combat.
 */
export function prewarmEnemySprites() {
  for (const type in ENEMY_TYPES) {
    enemySprite(type, 0, false);
    for (let rar = 1; rar <= 3; rar++) enemySprite(type, rar, false); // X3 : liseré + halo cuits PAR rareté
    for (let rar = 0; rar <= 3; rar++) { // X16k : les 3 PALIERS du gel cuits aussi (F1/F2/F3)
      enemySprite(type, rar, false, false, 1);
      enemySprite(type, rar, false, false, 2);
      enemySprite(type, rar, false, false, 3);
    }
    if (ENEMY_TYPES[type].canTell) // X13a : la coque ROUGE de l'annonce de tir
      for (let rar = 0; rar <= 3; rar++) enemySprite(type, rar, false, true);
    if (ENEMY_TYPES[type].phase) { // seul le PHANTÔME a une variante fantôme
      enemySprite(type, 0, true);
      for (let rar = 1; rar <= 3; rar++) enemySprite(type, rar, true);
    }
  }
  // X3.2 : les icônes géométriques des 10 affixes — CUITES ICI, une fois.
  for (const a of AFFIXES) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = LABEL_ICON * 2; // ×2 interne : net sur Retina
    const g = cv.getContext('2d');
    g.scale(2, 2);
    g.translate(LABEL_ICON / 2, LABEL_ICON / 2); // dessin centré (drawAffixIcon)
    drawAffixIcon(g, a);
    affixIcons.push(cv);
  }
  // X3b AURA DE HÂTE : disque + arête des 120 px — UN seul canvas, uploadé ici.
  {
    const S = AURA_R * 2 + 8; // la marge : l'arête ne touche jamais le bord
    const cv = document.createElement('canvas');
    cv.width = cv.height = S * 2; // ×2 interne : net sur Retina
    const g = cv.getContext('2d');
    g.scale(2, 2);
    g.translate(S / 2, S / 2);
    const a = AFFIXES.find((x) => x.id === 'aura'); // sa couleur Cuite
    g.fillStyle = a.color;
    g.globalAlpha = 0.10;       // X10d : le disque est UNE menace — pas un mur
    g.beginPath(); g.arc(0, 0, AURA_R, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 0.35;       // X10d : contour FIN seulement (1 px)
    g.strokeStyle = a.color;
    g.lineWidth = 1;
    g.stroke();                 // le même path : zéro second arc
    auraSpr.img = cv;
    auraSpr.S = S;
  }
  // X3.4 : les 24 étiquettes ont leur CANVAS dès le chargement — le bake du
  // spawn ne fait plus QUE dessiner dedans (« canvas run » reste à +0).
  for (const L of enemyLabels) if (!L.img) L.img = document.createElement('canvas');
  const scratch = document.createElement('canvas'); // un seul brouillon pour tous
  scratch.width = scratch.height = 8;
  const g = scratch.getContext('2d');
  for (const s of enemySprites.values()) g.drawImage(s.img, 0, 0, 8, 8); // l'upload a lieu ici
  if (auraSpr.img) g.drawImage(auraSpr.img, 0, 0, 8, 8); // …cercle d'aura compris
  // X9a-bis : l'arc du bouclier se cuit ICI — 3 états de fissures × idle/flash
  // (6 sprites) : « canvas run » reste à +0, upload GPU compris.
  for (let lv = 0; lv < SHIELD_LEVELS; lv++) {
    shieldIdleSpr.push(bakeShield(false, lv));
    shieldFlashSpr.push(bakeShield(true, lv));
    g.drawImage(shieldIdleSpr[lv].img, 0, 0, 8, 8);
    g.drawImage(shieldFlashSpr[lv].img, 0, 0, 8, 8);
  }
}

// ——— POOL D'ENNEMIS (B) ———————————————————————————————
// Avec 90 ennemis par vague + éclats de splitter + couvain, un `new Enemy`
// par spawn au pic = des pauses GC en pleine tempête. Le pool recycle :
// init() remet TOUS les champs à zéro (un ennemi recyclé qui gardait
// `elite` ou `dir` serait le bug invisible par excellence) et `pooled`
// garde contre le double recyclage — exactement comme pour les tirs.
const ENEMY_CAP = 160; // plafond du pool : au-delà, les objets meurent en paix
const enemyPool = [];

/** Fait naître (ou réanimer) un ennemi — champ de jeu déjà borné par l'appelant. */
export function makeEnemy(type, x, y) {
  const e = enemyPool.pop();
  return (e ?? new Enemy()).init(type, x, y);
}

/** Rend un ennemi au POOL (garde anti double recyclage, comme `pooled` tirs). */
export function releaseEnemy(e) {
  if (e.isBoss || e.pooled) return; // le boss ne recycle pas ; un déjà-poolé non plus
  e.pooled = true;
  if (enemyPool.length < ENEMY_CAP) enemyPool.push(e);
}

class Enemy {
  /**
   * (Ré)initialise l'ennemi — les objets poolés passent ICI. TOUS les champs
   * sont réécrits : type/stats, position, PV, horloges, drapeaux, vitesse
   * boids… et les réservateurs des phases à venir (`link` : constellation C).
   */
  init(type, x, y) {
    this.type = type;
    this.t = ENEMY_TYPES[type];
    this.baseX = x;   // oscillation autour de ce point (sinusoïde du zigzag)
    this.x = x;
    this.y = y;       // commence au-dessus de l'écran : entrée en cascade
    this.hp = this.t.hp;
    this.phase = Math.random() * Math.PI * 2; // dé-synchronise les flottements
    this.time = 0;
    this.fireT = 0.6 + Math.random() * 1.2; // premier tir échelonné (tireurs)
    this.aim = '';        // X16g : le RÔLE du tireur ('c' actuel · 'l' anticipé)
    this.aimRolled = false; // …tiré UNE fois au premier tir (pool : réécrit ICI)
    this.sideDir = 0;     // X16g : entrée LATÉRALE — -1/+1 (traverse en diagonale)
    this.hdg = Math.PI / 2; // X16g : le CAP du raider (kamikaze qui cherche) — vers le bas
    this.announceT = 0;   // X13a : l'annonce de tir en cours (coque rouge + anneau)
    this.dead = false;
    this.flash = 0;   // flash blanc d'impact (s) — pur juice
    // X16k LA GAUGE DE GEL (remplace slowT/slowF/figeT ET le latch du boss) :
    // `frost` 0→1 INVISIBLE — toute source de gel L'AJOUTE (addFrost) ;
    // `frostT` = secondes depuis le dernier gel (au-delà de FROST.DELAY la
    // jauge FONDT). `enterT` : grace d'une entrée LATÉRALE (X16k — coque
    // entière dans l'aire). `fCk` : le temps local APPLIQUÉ (sonde du banc).
    // Tout est réécrit (pool).
    this.frost = 0;
    this.frostT = FROST.DELAY; // sèche dès le départ — rien à fondre au spawn
    this.staseT = 0;   // C2 STASE : secondes de figéaison restantes (le voile glacé STA1 la porte)
    this.enterT = 0;
    this.abEnter = 0;   // X27b — chien de garde ANTI-BLOCAGE : « en entrée depuis » (s)
    this.fCk = 1;
    this.bleedT = 0;           // X6c HÉMORRAGIE : la saignée coule encore (s — 0 = sèche)
    // X3 RARETÉS & AFFIXES — TOUT est réécrit (le pool recycle tout ; un
    // recyclé qui gardait `rarity` ou une rémanence serait le bug invisible).
    this.rarity = 0;               // 0 normal · 1 MAGIQUE · 2 RARE · 3 CHAMPION
    this.escort = false;           // X13c : renfort d'un BOSS (paie du mana — main.js)
    this.aI = this.aI ?? [-1, -1, -1]; // indices AFFIXES tirés (bornés à 3)
    this.aI[0] = -1; this.aI[1] = -1; this.aI[2] = -1;
    this.aBlind = false;           // X3.2 : armure +1 (cumulable avec le type)
    this.aHatif = false;           // X3.2 : vitesse ×1,6 + traînée de rémanences
    this.aPlastron = 1;            // X10a : PLASTRON — multiplicateur de dégâts SUBIS (table AFFIXES) · R3.2 RÉGÉNÉRANT est MORT
    this.restMul = 1;              // X10a : VOLATILE — le REPOS entre salves est raccourci (×0,6)
    this.aExplosif = false;        // X3.2 : anneau de 10 tirs 0,4 s après la mort
    this.aBouclier = false;        // X3.2 : bulle qui absorbe 25 % des PV max
    this.aInvoc = false;           // X3b : INVOCATEUR — 2 shards toutes les 4 s
    this.aVolatile = false;        // X3b : VOLATILE — tirs ×1,5 + 1 par salve
    this.aSpectral = false;        // X3b : SPECTRAL — intangible 1 s sur 3,5
    this.aAura = false;            // X3b : AURA DE HÂTE — +30 % aux alliés < 120 px
    this.aVampire = false;         // X3b : VAMPIRIQUE — son tir qui mord le soigne
    this.spGhost = false;          // SPECTRAL : intangible MAINTENANT (solid/draw)
    this.spT = Math.random() * SPECTRAL_CYCLE; // horloge SPECTRAL (dé-sync)
    this.invocT = INVOC_EVERY * 0.6; // premier cycle échelonné (INVOCATEUR)
    this.invocDrop = 0;            // shards en attente (drainés par le manager)
    this.auraB = 1;                // boost de vitesse porté par les AURA proches
    this.hurtT = 99;               // s SANS dégât (régénérants, recharge bulle)
    this.spdK = 1;                 // F2 RUÉE : le × de vitesse AU SPAWN (réécrit ICI — pool)
    this.isPrime = false;          // F2 : la cible dorée de CHASSE À LA PRIME (réécrit ICI — pool)
    this.primeEsc = false;         // F2 : s'est-elle ÉCHAPPÉE (plutôt que d'être tuée) ?
    this.dmgAge = -1;              // X16f-bis : l'ÂGE au PREMIER DÉGÄT — le TTK SOUS LE FEU se paie dessus (−1 : jamais mordu)
    this.shieldHp = 0;             // X3.2 BOUCLIER : la bulle absorbante (en PV)
    this.shieldMax = 0;
    this.bubbleT = 0;              // X23c : le LISÉRÉ bref du bouclier qui ENCAISSE (s — 0 = éteint)
    this.burnT = 0;                // X23c : la TEINTE orange « ça brûle » du jet (s — 0 = éteinte)
    this.labelSlot = -1;           // X3.4 : étiquette de nom (pool — cuite au spawn)
    // X12a — ÉTIQUETTES LISIBLES : `lbl` = PORTÉ PAR main.js (une frame, le
    // trio le plus PROCHE du vaisseau) ; `lblA` = son FONDU (0 muet → 1 affiché).
    // Réécrits ICI : un recyclé naît MUET, jamais héritier du bruit d'avant.
    this.lbl = 0;
    this.lblA = 0;
    // X9d L'ENTRÉE + la barre de vie : remis à zéro (un recyclé ne doit PAS
    // hériter du marqueur ni de la barre de sa vie précédente). markT/rush
    // sont posés par spawnAt pour les naissances du BORD HAUT uniquement.
    this.markT = 0;
    this.rush = false;
    this.barT = 0;                 // X9d : la barre de vie fine vient de mordre
    this.trX = this.trX ?? new Float32Array(6); // rémanences HÂTIF : buffer FIXE
    this.trN = 0;                  // …nombre de points mémorisés (≤ 3)
    this.trHead = 0;               // …tête circulaire du buffer
    this.trT = 0;                  // horloge d'échantillonnage de la traînée
    this.phT = Math.random() * PHASE_SOLID; // horloge du PHANTÔME (naît tangible)
    // COMÈTE : le sens de traverse se déduit du point d'entrée (hors écran) ;
    // les autres gardent 0 — un recyclé ne doit PAS hériter du miroir d'avant.
    this.dir = this.t.behavior === 'cross' ? (x < W / 2 ? 1 : -1) : 0;
    // NUÉE (boids) : vitesse de nuée — remis à zéro, sinon la nuée naissante
    // hériterait de la dérive fantôme de sa vie précédente.
    this.bvx = 0;
    this.bvy = 0;
    // CONSTELLATION (phase C) : le futur slot de lien — né à -1.
    this.link = -1;
    // X2b BOUCLIER FRONTAL : horloge du flash de blocage — remise à zéro
    // (un recyclé ne doit PAS hériter du flash de sa vie précédente).
    this.shieldFlash = 0;
    // X9a-bis : l'arc du BASTION renaît ENTIER à chaque vie (pool) — sa fin
    // se joue PAR ENNEMI ; `stalled`/`stallT` portent la descente forcée des
    // muets postés en haut (la vague se termine TOUJOURS).
    this.arcHp = this.t.frontShield ? ARC_HITS : 0;
    this.stalled = false;
    this.stallT = 0;
    // X2b LANCIER : machine à états de la charge — 0 descend → 1 télégraphe
    // (ligne rouge) → 2 fige → 3 charge en ligne droite. Remis à zéro, sinon
    // un recyclé naîtrait DÉJÀ en charge.
    this.chState = 0;
    this.chT = 0;       // temps restant de la phase courante (s)
    this.chVx = 0;      // vélocité de charge VERROUILLÉE au tir du télégraphe
    this.chVy = 0;
    // X2c LE TISSEUR : drapeau « RELIÉ » (invulnérable) — remis à zéro chaque
    // frame par SwarmManager._weave(), mais un recyclé naît LIBRE.
    this.linked = false;
    // X2c LA SENTINELLE : machine à états de l'œil — 0 descend/recharge →
    // 1 visée (la ligne SUIT le joueur) → 2 FIGÉ (angle verrouillé) →
    // 3 rayon. sgT = horloge de l'état ; sgHit = le rayon a déjà mordu.
    this.sgState = 0;
    this.sgT = SIGHT_RELOAD * 0.6; // premier cycle : elle descend d'abord, puis vise
    this.sgA = Math.PI / 2;        // angle courant/verrouillé (canvas : +y desc)
    this.sgHit = false;
    // X2c LA RUCHE : horloge de ponte + conteneur — les NUÉEs naissent côté
    // SwarmManager (drainage de `pend` : le pool d'ennemis y vit, pas ici).
    this.hiveT = HIVE_CYCLE * 0.6; // premier cycle échelonné (la ruche descend d'abord)
    this.pend = 0;                 // NUÉEs en attente de ponte (compteur, pas un tableau)
    // X2d LE MINEUR : horloge de largage (premier cycle échelonné) + compte à
    // drainer par le SwarmManager (dropMine — comme `pend` pour la ruche).
    this.mineT = MINE_CYCLE * 0.6;
    this.mineDrop = 0;
    // X2d LE REFLET : sa rotation LENTE — remise à zéro, sinon un recyclé
    // naîtrait déjà « miroir vers le bas » (renvoi gratuit au spawn).
    this.rot = 0;
    // X2d LE COLOSSE : les DEUX canons destructibles. Les objets sont créés
    // UNE fois par ennemi poolé (réécrits ici — jamais en combat) ; leurs PV
    // sont posés par le SwarmManager à la naissance (courbe de vague incluse).
    // LA CRÉATION ÉCHELONNE AUSSI : fireT: 0 ferait tirer la SALVE IMMÉDIATE
    // du premier colosse de la session (canons encore en descente, hors écran)
    // — mêmes décalages que le recyclage du `else`.
    if (!this.c1) this.c1 = { hp: 0, maxHp: 0, fireT: (COLOSSE_CYCLE * 0.6) / FIRE_MUL, a: Math.PI / 2, locked: false };
    else { this.c1.hp = 0; this.c1.maxHp = 0; this.c1.fireT = (COLOSSE_CYCLE * 0.6) / FIRE_MUL; this.c1.a = Math.PI / 2; this.c1.locked = false; }
    if (!this.c2) this.c2 = { hp: 0, maxHp: 0, fireT: (COLOSSE_CYCLE * 0.9) / FIRE_MUL, a: Math.PI / 2, locked: false };
    else { this.c2.hp = 0; this.c2.maxHp = 0; this.c2.fireT = (COLOSSE_CYCLE * 0.9) / FIRE_MUL; this.c2.a = Math.PI / 2; this.c2.locked = false; }
    // X22 LA STATION : les DEUX BAIES de lancement (destructibles — chaque
    // baie cassée REDUIT DE MOITIÉ le rythme) + l'horloge des lâchers et les
    // slots de ses petits (références — balayées des MORTS par le manager).
    if (!this.b1) this.b1 = { hp: 0, maxHp: 0 };
    else { this.b1.hp = 0; this.b1.maxHp = 0; }
    if (!this.b2) this.b2 = { hp: 0, maxHp: 0 };
    else { this.b2.hp = 0; this.b2.maxHp = 0; }
    this.kids = [];                    // les petits LÂCHÉS (pool de slots — zéro GC en vol)
    this.kidT = COLOSSE_LAUNCH_T * 0.6; // premier groupe échelonné (comme les renforts)
    this.kidMax = 0;                   // X22 : le MAX de petits vivants LÂCHÉS (sonde de banc)
    this.kidOf = null;                 // un petit LÂCHÉ par la station PORTE son adresse (l'or le lit)
    this.maxHp = this.t.hp; // X3 : PV MAX réels — réécrits par spawnAt (courbe + rareté) ;
                            // LA source des régénérants, pastilles et barre du COLOSSE.
    this.shots = this.shots ?? []; // salves pré-calculées (drainées par onShot)
    this.shots.length = 0;
    this.pooled = false; // garde de double recyclage (voir releaseEnemy)
    return this;
  }

  /** X16k — TOUTE source de gel AJOUTE à la jauge (plus jamais de figeaison) :
   *  `frost` monte jusqu'à 1, l'horloge de fonte repart à zéro ; AU-DELÀ de
   *  FROST.CRISTAL (2/3), UN petit éclat de cristaux bleus — UNE fois, pas en
   *  boucle (FROST_HOOK.spark câblé par main.js). Zéro allocation. */
  addFrost(v) {
    const was = this.frost;
    this.frost = Math.min(1, this.frost + v);
    this.frostT = 0; // la fonte s'arrête : un gel frais tient la jauge
    if (was <= FROST.CRISTAL && this.frost > FROST.CRISTAL) FROST_HOOK.spark?.(this.x, this.y);
  }

  /** @returns true si le tir a tué l'ennemi. `note` : le dégât compte-t-il
   *  dans le DPS RÉEL ? (V2 : FALSE pour les maillons de chaîne — ce sont les
   *  ennemis qui s'entretuent, pas le joueur.) `ci` : index d'atlas du CHIFFRE
   *  de dégâts (X7a) — −1 = celui du tir courant (dmgCi côté main.js). */
  hit(dmg = 1, note = true, ci = -1) {
    dmg *= trophyMul(); // P1 : LE TROPHÉE de boss mord DANS toutes les morsures (avant armure et hooks — le DPS réel l'entend ; pvDpsMeasure le referme côté PV)
    // BO1b — PAS DE MORT EN UNE RAFALE : même loi que Boss.hit (boss.js) — un
    // ennemi « boss » ne perd JAMAIS plus de 6 % de ses PV MAX par coup / tick.
    if (this.isBoss && this.maxHp > 0 && dmg > 0.06 * this.maxHp) dmg = 0.06 * this.maxHp;
    // X16k QUADRILLAGE & CRYO : dès que la jauge DE GEL dépasse FROST.QUAD
    // (0,3), la morsure s'ouvre — le contrôle ouvre le croc (CONTROL_HOOK.quadW
    // posé par la carte · CRYO_HOOK.mul posé au pick de la BOMBE CRYO).
    if (this.frost >= FROST.QUAD && CONTROL_HOOK.quadW !== 1) dmg *= CONTROL_HOOK.quadW;
    if (this.frost >= FROST.QUAD && CRYO_HOOK.mul !== 1) dmg *= CRYO_HOOK.mul;
    // X6c TRAQUE : les ÉLITES (affixes) croquent +15 % par pile — la morsure
    // s'ouvre AVANT l'armure (école QUADRILLAGE, hook posé au PICK).
    if (this.rarity > 0 && STRIKE_HOOK.eliteMul !== 1) dmg *= STRIKE_HOOK.eliteMul;
    // X2d LE COLOSSE : tant qu'UN canon vit, le corps ne prend que la GARDE des
    // dégâts — les canons SONT la récompense (les casser ouvre le corps).
    // X7c : PLUS DE PLANCHER — `max(1, …)` annulait la garde sur un tir de base.
    if (this.t.behavior === 'colosse' && this.c1.hp + this.c2.hp > 0) dmg *= COLOSSE_GUARD;
    // X2a ARMURE : le coup perd `armor` dégâts — JAMAIS moins de 20 % du coup
    // (un gros impact mord toujours l'acier). X3.2 BLINDÉ s'AJOUTE à l'armure
    // du type (+1, cumulable). L'étincelle grise signale la réduction ; le DPS
    // réel (noteDamage) n'entend que le dégât EFFECTIF.
    const ar = (this.t.armor || 0) + (this.aBlind ? 1 : 0);
    if (ar > 0) {
      const reduced = Math.max(dmg - ar, dmg * ARMOR_FLOOR);
      if (reduced < dmg && ARMOR_HOOK.spark) ARMOR_HOOK.spark(this.x, this.y);
      dmg = reduced;
    }
    // X3.2 BOUCLIER : la bulle ABSORBE avant les PV — puis se recharge entière
    // après 4 s sans dégât (update). L'ennemi meurt quand même si la bulle tombe.
    if (this.aBouclier && this.shieldHp > 0) {
      const ab = Math.min(this.shieldHp, dmg);
      this.shieldHp -= ab;
      dmg -= ab;
      this.bubbleT = BUBBLE_LIZ_T; // X23c : le LISÉRÉ bref annonce la morsure encaissée
    }
    // X10a PLASTRON : l'acier MÂCHE — −20 % de dégâts subis (table AFFIXES),
    // et RIEN d'autre : plus de vie qui remonte (RÉGÉNÉRANT est mort).
    if (this.aPlastron < 1) dmg *= this.aPlastron;
    if (HIT_HOOK.num && dmg > 0) HIT_HOOK.num(this, dmg, ci); // X7a : les chiffres de dégâts
    if (note) noteDamage(dmg); // T2/V2 : le DPS RÉEL naît de cette ligne
    this.hurtT = 0;            // X3 : horloge « sans dégât » (régén / recharge bulle)
    if (this.dmgAge < 0 && dmg > 0) this.dmgAge = this.time; // X16f-bis : le TTK SOUS LE FEU naît ICI (du premier dégât à la mort)
    this.barT = HP_BAR.T;      // X9d : la barre de vie fine s'AFFICHE — il vient d'être mordu
    if (BLEED_HOOK.d > 0) this.bleedT = BLEED_T; // X6c HÉMORRAGIE : la blessure SAIGNE
    this.hp -= dmg;
    if (this.hp <= 0) this.dead = true;
    else if (!this.isBoss && STRIKE_HOOK.execFrac > 0 && this.hp <= this.maxHp * STRIKE_HOOK.execFrac)
      this.dead = true; // X6c EXÉCUTION : sous 15 % de PV, le tir l'ACCOMPLIT (pas les boss)
    else this.flash = FLASH_T; // la coque crispe le blanc une fraction de seconde
    return this.dead;
  }

  /** PHANTÔME : vrai quand il est INTANGIBLE (les tirs le traversent). */
  get phased() { return (this.phT % PHASE_PER) >= PHASE_SOLID; }

  /** Tout ennemi est tangible sauf le fantôme en phase — et le SPECTRAL
   *  pendant son intangible (X3b : les tirs le traversent, draw le translucide). */
  solid() { return !(this.aSpectral && this.spGhost) && !this.phased; }

  /** X2d LE REFLET : sa face miroir est-elle tournée vers le BAS (±50°) ?
   *  La normale de l'arête miroir vaut MIRROR_A à rot = 0 (géométrie du
   *  losange de traceShape) ; c'est DANS le dos et les côtés que ça mord. */
  get mirrorDown() {
    let d = (this.rot + Math.atan2(this.t.w, this.t.h) - Math.PI / 2) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d) <= REFLECT_WINDOW;
  }

  /** GLOBULE : le retard rapporte — multiplicateur de points ×1 → ×3 (~13 s). */
  fatMul() { return this.t.bulge ? 1 + Math.min(2, this.time * 0.15) : 1; }

  /** X3.2 HÂTIF : la vitesse du type ×1,6 — TOUTES les descentes la lisent.
   *  X3b AURA DE HÂTE : `auraB` (×1,3) est porté par le manager chaque frame
   *  aux alliés d'un porteur d'aura — cumulable ? NON (table : excludes). */
  get spd() { return this.t.speed * (this.aHatif ? 1.6 : 1) * this.auraB * (this.spdK || 1); } // F2 : `spdK` — le × de vitesse AU SPAWN (RUÉE)

  update(dt, speedScale, playerX, playerY) { // X16g : `playerY` rejoint la signature — le raider vise VRAIMENT le vaisseau
    this.time += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.shieldFlash > 0) this.shieldFlash -= dt; // X2b : horloge du flash d'arc
    if (this.bubbleT > 0) this.bubbleT -= dt;         // X23c : …et du liseré du bouclier
    if (this.burnT > 0) this.burnT -= dt;             // X23c : …et de la teinte de brûlure
    if (this.barT > 0) this.barT -= dt; // X9d : la barre de vie s'éteint d'elle-même
    // X12a — LE FONDU DES ÉTIQUETTES : vers `lbl` (PORTÉ par main.js — le trio
    // le plus proche du vaisseau), après LABEL_DELAY s de silence. Un lerp :
    // zéro allocation, et l'éviction d'un trio se lit comme un fondu SORTANT.
    // X12a-bis : la SORTÉE est plus RAIDE que l'entrée (×3) — au trio qui
    // tourne, le fantôme du sortant s'efface vite : ≤ 3 NOMS LISIBLES.
    const wantLbl = (this.lbl && this.time >= LABEL_DELAY) ? 1 : 0;
    this.lblA += (wantLbl - this.lblA) * Math.min(1, dt * LABEL_FADE * (wantLbl ? 1 : 3));

    // ——— X9d L'ENTRÉE : pendant markT l'ennemi est ENCORE DANS LE VIDE (son
    // marqueur ▼ pulse au bord — draw) ; puis il RUSH vers sa zone de vol. Ni
    // comportement ni tir pendant l'entrée : la horde arrive NETTE, au bord.
    if (this.announceT > 0) this.announceT -= dt; // X13a : la coque rouge s'éteint
    if (this.markT > 0) { this.markT -= dt; return; }
    if (this.rush) {
      this.y += this.spd * ENTRY.RUSH * dt; // la descente EXPRESS (×ENTRY.RUSH)
      if (this.y >= ENTRY.ZONE) this.rush = false; // zone atteinte : il vit
      return;
    }

    // ——— X3 LES AFFIXES PASSIFS : horloges et rendus, AVANT toute branche.
    this.hurtT += dt; // temps SANS dégât (régénérants, recharge de la bulle)
    if (this.aHatif) { // RÉMANENCES : positions mémorisées toutes les 0,07 s —
      this.trT += dt; // buffer FIXE (Float32Array), zéro allocation à chaud.
      if (this.trT >= 0.07) {
        this.trT = 0;
        this.trX[this.trHead * 2] = this.x;
        this.trX[this.trHead * 2 + 1] = this.y;
        this.trHead = (this.trHead + 1) % 3;
        if (this.trN < 3) this.trN++;
      }
    }
    if (this.aBouclier && this.shieldHp < this.shieldMax && this.hurtT > 4)
      this.shieldHp = this.shieldMax; // la bulle se RECHARGE entière après 4 s sans dégât
    if (this.aInvoc) { // X3b INVOCATEUR : l'horloge coule — les 2 shards naissent
      this.invocT -= dt;              // côté MANAGER (drainage `invocDrop`, ruche)
      if (this.invocT <= 0) { this.invocT += INVOC_EVERY; this.invocDrop = 2; }
    }
    if (this.aSpectral) { // X3b SPECTRAL : INTANGIBLE la DERNIÈRE seconde du
      this.spT += dt;                 // cycle (solid/traversée) ; translucide
      const c = this.spT % SPECTRAL_CYCLE; // 0,3 s avant — lu par draw aussi.
      this.spGhost = c >= SPECTRAL_CYCLE - SPECTRAL_GHOST_T;
    }

    // PHANTÔME : l'horloge tourne ; le changement de phase crispe un flash.
    if (this.t.phase) {
      const was = this.phased;
      this.phT += dt;
      if (this.phased !== was) this.flash = FLASH_T * 0.7;
    }

    const beh = this.t.behavior;

    if (beh === 'home') {
      // X16g LE KAMIKAZE QUI CHERCHE : le RAIDER FONCE vers le joueur — mais
      // son CAP ne tourne que de 90°/s : sa trajectoire se LIT (une courbe,
      // pas un téléporti-x), et l'esquive qui le laisse passer paie. Sans
      // ça, rien ne menaçait un vaisseau IMMOBILE au centre : les autres
      // ennemis descendent sans le chercher.
      const want = Math.atan2((playerY ?? H * 0.86) - this.y, (playerX ?? W / 2) - this.x);
      let da = want - this.hdg;              // l'écart — ramené dans ±π
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      const maxTurn = X16G_KAM_TURN * speedScale * dt; // LE VIRAGE LIMITÉ
      this.hdg += Math.max(-maxTurn, Math.min(maxTurn, da));
      this.x = clampX(this.x + Math.cos(this.hdg) * this.spd * speedScale * dt);
      this.y += Math.sin(this.hdg) * this.spd * speedScale * dt;
      return;
    }

    if (beh === 'cross') {
      // COMÈTE : traverse en diagonale rapide — pur graze, jamais de repos.
      this.x += this.dir * this.spd * speedScale * dt;
      this.y += 46 * dt; // légère chute : la trajectoire diagonalise
      return;
    }

    if (beh === 'charge') {
      // X2b LE LANCIER : descente vers H/3 → VERROUILLAGE de l'angle sur le
      // joueur → BANDE rouge 1,2 s (télégraphe) → fige 0,15 s → CHARGE en
      // ligne droite à 460 px/s FIXES (L2 : plus de speedScale). Aucun
      // pilotage : la charge est une annonce, pas une chasse — on esquive en
      // sortant de la bande. L2 : AU PLUS 2 charges à la fois — un 3ᵉ qui
      // atteint H/3 continue de descendre et n'annonce qu'une place libre.
      // La sortie hors écran est marquée `dead` par le SwarmManager (comme la comète).
      if (this.chState === 0) { // descente lente et lisible (form = losange étiré)
        this.y += this.spd * speedScale * dt;
        if (this.y >= H / 3 && chargeSlotFree(swarmOwner)) { // L2 : la file d'attente
          this.y = H / 3;
          const dx = (playerX ?? W / 2) - this.x;
          const dy = H * 0.86 - this.y; // vers la bande de vol du joueur
          const d = Math.hypot(dx, dy) || 1; // normalisé — la direction UNIQUE
          this.chVx = (dx / d) * CHARGE_SPEED; // L2 : 460 px/s — vitesse FIXE
          this.chVy = (dy / d) * CHARGE_SPEED; //               SANS speedScale
          this.chState = 1;      // l'annonce commence ICI (la bande suit chVx/chVy)
          this.chT = CHARGE_TELE;
        }
      } else if (this.chState === 1) { // FIGÉ : la BANDE rouge PULSE — l'annonce
        this.chT -= dt;
        if (this.chT <= 0) { this.chState = 2; this.chT = CHARGE_FREEZE; }
      } else if (this.chState === 2) { // le dernier souffle avant le coup
        this.chT -= dt;
        if (this.chT <= 0) { this.chState = 3; this.flash = FLASH_T * 0.7; }
      } else { // LA CHARGE : ligne droite pure — aucune correction, jamais de retour
        this.x += this.chVx * dt;
        this.y += this.chVy * dt;
      }
      return;
    }

    if (beh === 'weave') {
      // X2c LE TISSEUR : descente lente en FUYANT le vaisseau — on le chasse.
      // Ses liens (invulnérabilité des alliés) sont recalculés par le
      // SwarmManager._weave() — ici, rien que la fuite + son flottement.
      this.y += this.spd * speedScale * dt;
      const away = this.x < (playerX ?? W / 2) ? -1 : 1; // s'éloigne du joueur
      this.baseX += away * WEAVE_FLEE * dt;              // dérive douce et lisible
      this.x = clampX(this.baseX + Math.sin(this.time * 3 + this.phase) * this.t.wobbleAmp);
      return;
    }

    if (beh === 'sight') {
      // X2c LA SENTINELLE : se poste dans le TIERS HAUT → visée 0,9 s (la
      // ligne SUIT le joueur) → FIGE 0,25 s (angle verrouillé) → RAYON 0,4 s
      // (dégât testé côté main.js) → recharge 3,5 s. Tout est télégraphié.
      const post = H * SIGHT_POST;
      if (this.sgState === 0) { // descente AU POSTE, puis attente rechargée
        if (this.y < post) {
          this.y += this.spd * speedScale * dt;
        } else {
          // balancement doux au poste (wobbleAmp) : vivante, pas un cristal
          this.x = clampX(this.baseX + Math.sin(this.time * 1.6 + this.phase) * (this.t.wobbleAmp || 8));
          this.sgT -= dt;
          if (this.sgT <= 0) { this.sgState = 1; this.sgT = SIGHT_AIM; }
        }
      } else if (this.sgState === 1) { // LA VISÉE : l'angle suit le joueur
        const dx = (playerX ?? W / 2) - this.x;
        const dy = H * 0.86 - this.y; // vers la bande de vol du joueur
        this.sgA = Math.atan2(dy, dx);
        this.sgT -= dt;
        if (this.sgT <= 0) { this.sgState = 2; this.sgT = SIGHT_LOCK; }
      } else if (this.sgState === 2) { // FIGÉ : l'angle est VERROUILLÉ — esquivable
        this.sgT -= dt;
        if (this.sgT <= 0) { this.sgState = 3; this.sgT = SIGHT_FIRE; this.sgHit = false; }
      } else { // LE RAYON : la ligne figée brûle 0,4 s (dégât côté main.js)
        this.sgT -= dt;
        if (this.sgT <= 0) { this.sgState = 0; this.sgT = SIGHT_RELOAD; }
      }
      return;
    }

    if (beh === 'hive') {
      // X2c LA RUCHE : s'installe IMMOBILE en haut ; toutes les HIVE_CYCLE s,
      // ses alvéoles s'allument HIVE_GLOW s (lus par draw) puis `pend` passe à
      // 3 NUÉEs (6 si RARE/CHAMPION) — drainées par le SwarmManager.
      const post = H * HIVE_POST;
      if (this.y < post) { this.y += this.spd * speedScale * dt; return; }
      this.hiveT -= dt;
      if (this.hiveT <= 0) {
        this.pend = this.rarity >= 2 ? 6 : 3; // RARE/CHAMPION DOUBLENT la ponte
        this.hiveT = HIVE_CYCLE / FIRE_MUL; // X16e : la ponte est une menace — cadence ×1,5
      }
      return;
    }

    if (beh === 'miner') {
      // X2d LE MINEUR : se poste dans le haut puis LÂCHE une mine toutes les
      // MINE_CYCLE s (compteur `mineDrop` drainé par le SwarmManager, comme
      // `pend` pour la ruche). Il ne tire RIEN d'autre : sa menace coule.
      const post = H * 0.2;
      if (this.y < post) { this.y += this.spd * speedScale * dt; return; }
      this.x = clampX(this.baseX + Math.sin(this.time * 1.3 + this.phase) * (this.t.wobbleAmp || 0));
      this.mineT -= dt;
      if (this.mineT <= 0) { this.mineDrop = 1; this.mineT = MINE_CYCLE / FIRE_MUL; } // X16e : les mines sont des tirs lents — cadence ×1,5
      return;
    }

    if (beh === 'reflect') {
      // X2d LE REFLET : descente lente + rotation LENTE sur lui-même — la
      // fenêtre miroir-vers-le-bas (±50°) se Lit sur sa coque qui tourne.
      this.y += this.spd * speedScale * dt;
      this.rot += REFLECT_SPIN * dt;
      this.x = clampX(this.baseX + Math.sin(this.time * 3 + this.phase) * (this.t.wobbleAmp || 0));
      return;
    }

    if (beh === 'colosse') {
      // X2d LE COLOSSE : tient COLOSSE_POST (siège), se balance LENTEMENT.
      // Ses canons : visée SUIVIE → verrouillage COLOSSE_TELE s avant (ligne
      // télégraphiée, école LASER_TELE du monolithe) → salve de 3 tirs visés
      // toutes les COLOSSE_CYCLE s. Les salves partent par `shots` (drainées
      // en onShot par le SwarmManager — comme le boss).
      const post = H * COLOSSE_POST;
      if (this.y < post) { this.y += this.spd * speedScale * dt; }
      else { this.x = W / 2 + Math.sin(this.time * 0.9) * COLOSSE_SWAY; } // X7c : ±18 px — visable
      const off = this.t.w * COLOSSE_CANNON_X; // ancrage des canons (dessin/collision)
      const cannons = [this.c1, this.c2];
      for (let k = 0; k < 2; k++) {
        const c = cannons[k];
        if (c.hp <= 0) continue; // canon détruit : le silence
        c.fireT -= dt;
        const cx = this.x + (k === 0 ? -off : off); // point de tir du canon
        if (!c.locked && c.fireT <= COLOSSE_TELE) { // ANNONCE : l'angle se fige
          c.a = Math.atan2(H * 0.86 - this.y, (playerX ?? W / 2) - cx);
          c.locked = true;
        } else if (!c.locked) { // pendant qu'il attend : la visée SUIT le joueur
          c.a = Math.atan2(H * 0.86 - this.y, (playerX ?? W / 2) - cx);
        }
        if (c.fireT <= 0) { // LA SALVE : 3 tirs visés en éventail serré
          c.locked = false;
          c.fireT = COLOSSE_CYCLE / FIRE_MUL; // X16e : les canons du COLOSSE sont des tireurs — cadence ×1,5
          for (let s = -1; s <= 1; s++) {
            const a = c.a + s * 0.16; // l'éventail reste ÉTROIT : c'est visé
            const b = makeBullet(cx, this.y + 6, Math.sin(a) * 240);
            b.vx = Math.cos(a) * 240;
            b.color = '#c17aff'; // la famille du COLOSSE (une couleur, une famille)
            b.w = 6; b.h = 6;    // billes — comme les salves des boss
            this.shots.push(b);  // drainées par le SwarmManager (onShot)
          }
        }
      }
      return;
    }

    if (beh === 'orbit') {
      // ORBE : descente lente en SERPENTIN horizontale (cosinus) — une danse
      // lisible où l'on compte le rythme pour se faufiler.
      this.y += this.spd * speedScale * dt;
      this.x = clampX(this.baseX + Math.cos(this.time * 2.6 + this.phase) * this.t.wobbleAmp);
      return;
    }

    if (beh === 'boids') return; // LA NUÉE est pilotée par le SwarmManager :
    // son calcul de voisinage passe OBLIGATOIREMENT par la grille spatiale,
    // pas d'ici (une double boucle sur tous les ennemis tuerait le pic à 90).

    // ——— X16g/G1 L'ENTRÉE LATÉRALE : né sur un BORD dans la BANDE HAUTE
    // (vague ≥ SIDE_WAVE, SIDE_P de la vague) — il entre PRESQUÀ L'HORIZONTALE
    // (dedans ×0,8 · bas ×0,12 : presque plat). Dès qu'il est à +70 px dans
    // l'aire, `sideDir` tombe à 0 et il reprend LE COMPORTEMENT NORMAL de son
    // type (descente habituelle + flottement ci-dessous) dès la frame suivante.
    if (this.sideDir) {
      this.x += this.sideDir * this.spd * 0.8 * speedScale * dt;
      this.y += this.spd * 0.12 * speedScale * dt; // G1 : presque à l'horizontale
      if ((this.sideDir === 1 && this.x >= 70) || (this.sideDir === -1 && this.x <= W - 70)) {
        this.sideDir = 0; // G1 : dans l'aire → comportement NORMAL dès la frame suivante
        return;
      }
      return;
    }

    this.y += this.spd * speedScale * dt;
    // Flottement sinusoïdal (amplitude par type) — le zigzag en abuse.
    this.x = clampX(this.baseX + Math.sin(this.time * 3 + this.phase) * this.t.wobbleAmp);
  }

  draw(ctx) {
    // ——— STA1 : le cristal de glace (losange C2) EST MORT — le givre de la
    // stase se POSE désormais SUR la coque (plus bas, sur le sprite qui parle) :
    // plus aucune forme AUTOUR des ennemis figés.

    // ——— X9d LE MARQUEUR ▼ : pendant l'annonce (markT) le corps n'est pas né —
    // un triangle de SA couleur pulse au bord haut visible, à son x : la vague
    // se lit AVANT d'arriver (télégraphie — règle d'or 4). Zéro allocation.
    if (this.markT > 0) {
      const a = 0.5 + 0.5 * Math.sin(this.time * 16); // le ▼ pulse : il ARRIVE
      ctx.globalAlpha = a;
      ctx.fillStyle = this.t.color;
      ctx.beginPath();
      ctx.moveTo(this.x - 5, 6);
      ctx.lineTo(this.x + 5, 6);
      ctx.lineTo(this.x, 14);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      return;
    }

    // X13a : l'annonce de tir ALLUME la coque en rouge (sprite PRÉ-CUIT) —
    // « cet ennemi-là va tirer » se lit sur la silhouette elle-même.
    // X16k : le gel DISCRET voyage dans le sprite — le palier de la teinte
    // (1/2/3 → 6 %/12 %/18 %) se CHOIT par image, cuits une fois (pool).
    const frost = frostTier(this.frost);
    const s = enemySprite(this.type, this.rarity, this.t.phase && this.phased,
      this.announceT > 0 && this.t.canTell, frost);

    // ——— X18B : LE RÉALISTE CUIT DE LA VAGUE (ou RIEN — ère 1 / pas cuit) ——
    // Le pool d'un type porte le fondu des deux étapes, sa silhouette BLANCHE
    // de flash et sa coque ROUGE d'annonce : la boucle ne fait QUE choisir un
    // canvas et le bliter. `dImg/dS` = ce qui est blité À LA PLACE du néon ;
    // `mix < 1` = LE FONDU ENCHAÎNÉ DE D1 (6 s — l'ANCIEN sprite s'efface sous
    // alpha 1 − mix, le NOUVEAU apparaît sous alpha mix ; sans ancien : le néon
    // s'efface sous l'image qui apparaît, école X18b). Zéro allocation.
    const ep = ereShip(this.type);
    const mix = ep ? ereFadeMix() : 1;
    const redAnn = this.announceT > 0 && this.t.canTell; // X13a — l'annonce
    const phased = this.t.phase && this.phased;          // le PHANTÔME en phase
    let dImg = s.img, dS = s.S;                          // le néon par défaut
    // X16k : sur le RÉALISTE, le gel est une VARIANTE CUITE du pool — le
    // palier choisi par la jauge (frost 1/2/3) remplace ralenti/figé X16j.
    if (ep && mix >= 1) { dImg = redAnn && ep.red ? ep.red : phased && ep.ghost ? ep.ghost
      : frost === 3 && ep.f3 ? ep.f3
      : frost === 2 && ep.f2 ? ep.f2
      : frost === 1 && ep.f1 ? ep.f1 : ep.n; dS = ep.S; }
    // X18c — LA SONDE DU BANC : à CHAQUE image, qui PARLE ? compté une fois par
    // ennemi dessiné (main.js le remet à zéro avant la boucle ; __probe publie
    // esr/esn). Le repli néon n'est légitime que les 2 s du fondu, l'ère 1 et
    // les mannequins du stand.
    if (dImg === s.img) drawProbe.neon++; else drawProbe.real++;

    // UN SEUL save/restore : le miroir et la rotation du CHAMPION sont appliqués
    // pour le drawImage puis défaits par le restore final (la translation et la
    // graisse servent d'abord aux parties vivantes, dessinées AVANT le sprite :
    // elles héritent de la position et du grossissement, sans miroir ni rotation).
    ctx.save();
    ctx.translate(this.x, this.y);

    // X3.2 HÂTIF — RÉMANENCES : 3 copies fantômes des positions mémorisées
    // (buffer FIXE, échantillonné dans update) — la vitesse se LIT sur la traînée.
    if (this.aHatif && this.trN > 0) {
      const h2t = dS / 2; // X18b : la traînée suit le sprite QUI PARLE (réaliste compris)
      ctx.globalAlpha = 0.13; // du plus VIEAU au plus récent : la queue s'évanouit
      for (let j = this.trN; j >= 1; j--) {
        const idx = (this.trHead - j + 3) % 3;
        ctx.drawImage(dImg, this.trX[idx * 2] - this.x - h2t, this.trX[idx * 2 + 1] - this.y - h2t, dS, dS);
      }
      ctx.globalAlpha = 1;
    }

    // L2 LE LANCIER — TÉLÉGRAPHE : BANDE rouge translucide de SA LARGEUR le
    // long de TOUTE la trajectoire, bordée de deux traits rouges FINS — on
    // VOIT exactement où il passera. L'alpha PULSE de 0,18 à 0,35 (jamais
    // aveuglante). Dessinée SOUS la coque : le losange reste la silhouette.
    // Visible pendant le télégraphe ET la figeaison — masquée dès que part.
    if (this.t.behavior === 'charge' && this.chState >= 1 && this.chState <= 2) {
      const dl = Math.hypot(this.chVx, this.chVy) || 1;
      const ux = this.chVx / dl, uy = this.chVy / dl; // direction de la charge
      const hw = (this.t.w || 20) / 2; // la LARGEUR du lancier — la bande = sa taille
      const px = -uy * hw, py = ux * hw; // la perpendiculaire — les deux bords
      const tx = ux * 1400, ty = uy * 1400; // la bande court hors de l'écran
      const a = 0.265 + Math.sin(this.time * 14) * 0.085; // L2 : 0,18 … 0,35 en pulsant
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ff3355'; // rouge vif — l'alerte (l'or reste au loot)
      ctx.beginPath(); // le TAPIS : les quatre coins de la bande
      ctx.moveTo(px, py);
      ctx.lineTo(tx + px, ty + py);
      ctx.lineTo(tx - px, ty - py);
      ctx.lineTo(-px, -py);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = Math.min(1, a * 2.2); // les bords se lisent PLUS que le tapis
      ctx.strokeStyle = '#ff3355';
      ctx.lineWidth = 1.5; // traits FINS — la surface annonce, le filard borde
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(tx + px, ty + py);
      ctx.moveTo(-px, -py);
      ctx.lineTo(tx - px, ty - py);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // X2d LE COLOSSE — CANONS + leurs TÉLÉGRAPHES (école LASER_TELE du
    // monolithe) : deux triangles VIVANTS de chaque côté de l'hexagone (ils
    // MEURENT — d'où le dessin à la main, pas dans la coque cuite) ; chaque
    // canon verrouillé trace sa ligne rouge PULSÉE avant la salve. Tout est
    // dessiné SOUS la coque cuite : la silhouette hexagonale commande.
    if (this.t.behavior === 'colosse') {
      const off = this.t.w * COLOSSE_CANNON_X;
      for (let k = 0; k < 2; k++) {
        const c = k === 0 ? this.c1 : this.c2;
        const cx = k === 0 ? -off : off;
        if (c.hp > 0 && c.locked) { // la salve est ANNONCÉE — angle déjà figé
          const tw = c.fireT < 0.3 ? 0.62 + Math.sin(this.time * 30) * 0.45
                                   : 0.5 + Math.sin(this.time * 22) * 0.35;
          ctx.globalAlpha = Math.max(0.15, tw);
          ctx.strokeStyle = '#ff3355'; // le rouge d'alerte partagé (LANCIER)
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx, 0);
          ctx.lineTo(cx + Math.cos(c.a) * 1400, Math.sin(c.a) * 1400);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        // Le canon : triangle orienté vers sa visée — SOUCHE sombre s'il est mort.
        ctx.save();
        ctx.translate(cx, 0);
        ctx.fillStyle = c.hp > 0 ? this.t.color : '#3a4258';
        ctx.globalAlpha = c.hp > 0 ? 1 : 0.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(c.a) * 17, Math.sin(c.a) * 17);           // la gueule
        ctx.lineTo(Math.cos(c.a + 2.5) * 13, Math.sin(c.a + 2.5) * 13);
        ctx.lineTo(Math.cos(c.a - 2.5) * 13, Math.sin(c.a - 2.5) * 13);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.restore();
      }
      // X22 LES BAIES DE LANCEMENT : deux trappes SOUS la coque — VIVES elles
      // PULSENT (le groupe se lève), CASSÉES elles sont des souches sombres
      // (comme les canons : ça se VOIT à terre). Deux rectangles — rien de cuit.
      const boff = this.t.w * COLOSSE_BAY_X;
      for (let k = 0; k < 2; k++) {
        const bay = k === 0 ? this.b1 : this.b2;
        const bx = k === 0 ? -boff : boff;
        const by = this.t.h / 2 - 7;
        ctx.fillStyle = bay.hp > 0 ? this.t.color : '#3a4258';
        ctx.globalAlpha = bay.hp > 0 ? 1 : 0.5;
        ctx.fillRect(bx - 9, by - 5, 18, 10);
        if (bay.hp > 0 && this.kidT < 0.5) { // la trappe SOUFFLE avant le lâcher
          ctx.globalAlpha = 0.5 + 0.4 * Math.sin(this.time * 26);
          ctx.fillStyle = '#f2e8ff';
          ctx.fillRect(bx - 6, by + 3, 12, 3);
        }
        ctx.globalAlpha = 1;
      }
      // Petite barre de vie AU-DESSUS (mini-boss) : jauge nue, aucune typo —
      // le corps se lit d'un coup d'œil (les canons, eux, se voient à terre).
      const bw = 74, bh = 5;
      const f = Math.max(0, this.hp / (this.maxHp || this.t.hp));
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#141c30';
      ctx.fillRect(-bw / 2, -this.t.h / 2 - 16, bw, bh);
      ctx.fillStyle = this.t.color;
      ctx.fillRect(-bw / 2 + 1, -this.t.h / 2 - 15, (bw - 2) * f, bh - 2);
      ctx.globalAlpha = 1;
    }

    // GLOBULE : l'ennemi AGRANDIT avec son prix — gros = riche (et balles).
    // Le sprite est simplement étiré : la graisse reste lisible.
    const fat = this.fatMul();
    if (fat > 1.01) ctx.scale(fat, fat);

    // L'ORBE : son satellite tourne SUR SON MÊME horloge que sa danse —
    // le mechanic se lit sur la coque (compter le rythme = se faufiler).
    // Vivant (il tourne) mais minuscule : un arc sans flou, pas un sprite.
    if (this.t.shape === 'orbit') {
      const w = this.t.w;
      const a = this.time * 2.6 + this.phase;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (w / 2 + 5), Math.sin(a) * (w / 2 + 5), 3, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }

    // Impact : X23c — L'ANNEAU BLANC EST MORT (un cercle de plus qui « pop »).
    // La coque CRISPE : un bref gonflement d'échelle pendant FLASH_T. Le BLANC
    // vient du pool (ep.wht) dès la vague 9 ; en ère 1, le pop suffit à lire
    // « mordu » — zéro path, deux scale.
    if (this.flash > 0) { const fp = Math.min(1, this.flash / FLASH_T); ctx.scale(1 + 0.05 * fp, 1 + 0.05 * fp); }

    // X4b LE CONTRÔLE (GEL · STASE) — X16j : l'ellipse verte ET le carré de
    // givre ont QUITTÉ le dessin (« très moche »). La coque ELLE-MÊME est
    // teinte bleu glacier : variante CUITE du pool (réaliste) ou du cache néon
    // (ère 1), choisie plus haut — rien à dessiner ici, jamais de filtre.

    // ——— X9d LA BARRE DE VIE FIN (remplace les PASTILLES « une par PV » —
    // illisibles au-delà de quelques-uns) : 2 px dans la couleur de l'ennemi,
    // SEULEMENT s'il vient d'être touché (barT) et qu'il pèse plus que
    // HP_BAR.MIN fois le dégât d'un tir (shotDmgRef — posé par main.js via le
    // manager). Les boss gardent LA BARRE DU HUD ; le COLOSSE la sienne.
    const maxHp = this.maxHp; // X3 : les PV RÉELS (rareté × courbe de vague incluses)
    if (this.barT > 0 && !this.isBoss && this.t.behavior !== 'colosse' &&
        maxHp > HP_BAR.MIN * shotDmgRef) {
      const bw = Math.max(16, this.t.w * 0.85);
      const f = Math.max(0, Math.min(1, this.hp / maxHp));
      ctx.globalAlpha = 0.9 * Math.min(1, this.barT / 0.35); // il s'éteint en fondant
      ctx.fillStyle = '#141c30'; // la gouttière
      ctx.fillRect(-bw / 2, this.t.h / 2 + 5, bw, 2);
      ctx.fillStyle = this.t.color; // la vie, dans SA couleur
      ctx.fillRect(-bw / 2, this.t.h / 2 + 5, bw * f, 2);
      ctx.globalAlpha = 1;
    }

    // X2b BOUCLIER FRONTAL (BASTION) : l'arc PRÉ-CUIT, ancré sur la coque —
    // il déborde de la silhouette (visible tout autour du bas). Le flash de
    // blocage (0,1 s) n'est qu'un changement de sprite — zéro path, zéro
    // allocation à chaud. Avant le miroir/rotation d'élite : l'arc suit la
    // translation, jamais la rotation de coque. X9a-bis : l'état de FISSURE se
    // lit sur les coups encaissés (3 états CUITs) ; à zéro, l'arc s'est BRISÉ.
    if (this.t.frontShield && this.arcHp > 0) {
      const lv = this.arcHp > ARC_HITS * 2 / 3 ? 0 : this.arcHp > ARC_HITS / 3 ? 1 : 2;
      const sh = (this.shieldFlash > 0 ? shieldFlashSpr : shieldIdleSpr)[lv];
      if (sh) ctx.drawImage(sh.img, -sh.S / 2, -sh.S / 2, sh.S, sh.S);
    }

    // X3.2 BOUCLIER : X23c — LA BULLE EST MORTE (le cercle permanent a quitté
    // l'ennemi). À sa place : un BREF LISÉRÉ pâle sur la coque (BUBBLE_LIZ_T s)
    // quand le bouclier ENCAISSE — l'affixe se reconnaît à son ÉTIQUETTE, et la
    // morsure se lit au liseré bref. Zéro sprite, un seul arc de 0,15 s.
    if (this.aBouclier && this.bubbleT > 0) {
      ctx.strokeStyle = '#9fd7ff';
      ctx.globalAlpha = 0.55 * Math.min(1, this.bubbleT / BUBBLE_LIZ_T);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(this.t.w, this.t.h) * 0.6 + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // X2c LE TISSEUR — l'ANNEAU VIOLET est MORT (X23c : plus de cercles) ; le
    // lien ondulant SOUS les coques (drawLinks, main.js) porte seul l'info —
    // et l'INVULNÉRABILITÉ se lit aux rebonds des tirs (cf. main.js).

    // X2c LA SENTINELLE — L'ŒIL et son tir, SOUS la coque (école monolithe T4) :
    // pupille vivante, ligne fine PULSÉE qui suit/fige, puis RAYON (néon + cœur
    // blanc). La ligne se lit comme celle du LANCIER : annonce, dodgeable.
    if (this.t.behavior === 'sight') {
      const pa = this.sgState >= 1 ? this.sgA : Math.PI / 2; // l'œil regarde sa proie
      ctx.beginPath();
      ctx.arc(Math.cos(pa) * this.t.w * 0.07, Math.sin(pa) * this.t.h * 0.07, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = '#0a1420'; // pupille sombre dans l'iris CUIT
      ctx.fill();
      if (this.sgState === 1 || this.sgState === 2) { // télégraphe : ligne PULSÉE
        const tw = 0.55 + Math.sin(this.time * 22) * 0.4; // pulsation d'alerte
        ctx.globalAlpha = Math.max(0.15, tw);
        ctx.strokeStyle = this.t.color;
        ctx.lineWidth = 1.5; // fine : c'est une ANNONCE, dodgeable
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(this.sgA) * 1400, Math.sin(this.sgA) * 1400);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (this.sgState === 3) { // LE RAYON le long de la ligne figée
        const fa = 0.35 + Math.max(0, this.sgT / SIGHT_FIRE); // plein feu qui s'éteint
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(this.sgA) * 1400, Math.sin(this.sgA) * 1400);
        ctx.strokeStyle = this.t.color;
        ctx.lineWidth = 6 * fa + 2; // l'onde Néon du tir
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(this.sgA) * 1400, Math.sin(this.sgA) * 1400);
        ctx.strokeStyle = '#ffffff'; // le cœur blanc (le laser du boss l'a appris)
        ctx.lineWidth = 2.5 * fa;
        ctx.stroke();
      }
    }

    // X2c LA RUCHE — ALVÉOLES ALLUMÉES : les 6 cercles de la coque (mêmes
    // coordonnées que le path CUIT) passent au vert NUÉE dans les HIVE_GLOW s
    // précédant chaque ponte — la menace se lit AVANT qu'elle n'éclose.
    if (this.t.behavior === 'hive' && this.hiveT <= HIVE_GLOW) {
      const gp = 1 - Math.max(0, this.hiveT) / HIVE_GLOW; // 0 → 1 pendant l'allumage
      ctx.fillStyle = '#b8ff5c'; // le vert de la NUÉE qui va naître
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 3 * i;
        ctx.globalAlpha = 0.35 + gp * 0.6;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * this.t.w * 0.26, Math.sin(a) * this.t.h * 0.26, 3 + gp * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Le sprite DERNIER : miroir pour la comète (UN seul sprite couvre les deux
    // sens). X23c — la rotation CHAMPION EST MORTE (elle faisait « tourner »
    // l'ANNEAU disparu) ; X2d : le REFLET ajoute SA rotation (sa face miroir).
    if (this.dir === -1) ctx.scale(-1, 1); // UN seul sprite comète couvre les deux sens
    const rot = this.t.behavior === 'reflect' ? this.rot : 0;
    if (rot) ctx.rotate(rot);
    // Scintillement JUSTE avant de redevenir tangible : alpha à froid, zéro re-rendu.
    if (this.t.phase && !this.phased && PHASE_PER - (this.phT % PHASE_PER) < 0.3 && Math.floor(this.time * 12) % 2 === 0) {
      ctx.globalAlpha = 0.6;
    }
    // X3b SPECTRAL : FAIBLE pendant l'intangibilité (le joueur lit « il
    // traverse »), SCINTE 0,3 s AVANT — la perte de prise est ANNONCÉE.
    if (this.aSpectral) {
      const c = this.spT % SPECTRAL_CYCLE;
      if (this.spGhost) ctx.globalAlpha = 0.35;
      else if (c > SPECTRAL_CYCLE - SPECTRAL_GHOST_T - 0.3 && Math.floor(this.time * 12) % 2 === 0)
        ctx.globalAlpha = 0.6;
    }
    // X18c — LE CORPS DESSINE LE SPRITE QUI PARLE : dImg = l'image RÉALISTE
    // cuité dès que la vague le porte (mix ≥ 1). Le néon ne parle plus QUE
    // quand il n'y a pas de pool (ère 1, mannequins du stand) ou pendant le
    // fondu — où ep s'superpose juste en dessous avec l'alpha du mix.
    const h2 = dS / 2;
    ctx.drawImage(dImg, -h2, -h2, dS, dS);

    // ——— STA1 LE GIVRE DE LA STASE (staseT posé par staseTouch, main.js — 1,2 s) :
    // la MÊME image qui vient d'être blitée est ré-blitée en 'lighter' sous alpha
    // 0,25 — teinte #bfe9ff cuite (staseVeil) : un VOILE BLEU GLACÉ posé SUR la
    // coque elle-même, qui l'éclaire comme le gel. Aucune forme autour d'elle ;
    // zéro path à chaud, un seul blit. L'alpha courant (phase/sp spectral) porte.
    if (this.staseT > 0) {
      const sv = staseVeil(dImg);
      const gaV = ctx.globalAlpha;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = gaV * 0.25; // léger — le givre se DEVINE sur la coque
      ctx.drawImage(sv, -h2, -h2, dS, dS);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = gaV;        // le bloc D1 (mix < 1) lit cet alpha ensuite
    }

    // ——— D1 : LE FONDU ENCHAÎNÉ DES SPRITES (6 s) — généralisé à TOUT
    // changement de d : l'ANCIEN sprite (copie oldPool — ereShipOld) s'efface
    // sous alpha 1 − mix, le NOUVEAU apparaît sous alpha mix. Sans ancien
    // (première entrée d'une ère) : le néon s'efface SOUS l'image cuite
    // (école X18b). Ensuite, plus de fondu.
    if (ep && mix < 1) {
      const ga0 = ctx.globalAlpha;
      const eo = ereShipOld(this.type); // D1 — l'ANCIEN sprite du pool (null : pas d'ancien)
      const re = redAnn && ep.red ? ep.red : phased && ep.ghost ? ep.ghost : ep.n;
      if (eo) { // ANCIEN → NOUVEAU : alpha 1 − mix puis mix
        ctx.globalAlpha = ga0 * (1 - mix);
        const h2o = eo.S / 2;
        ctx.drawImage(eo.n, -h2o, -h2o, eo.S, eo.S);
        ctx.globalAlpha = ga0 * mix;
      } else { // néon → cuite (X18b) : la cuite apparaît DESSUS le néon
        ctx.globalAlpha = ga0 * mix;
      }
      const h2e = ep.S / 2;
      ctx.drawImage(re, -h2e, -h2e, ep.S, ep.S);
      ctx.globalAlpha = ga0;
    }

    // ——— X18B LISIBILITÉ + JUICE SUR LE RÉALISTE (que des BLITS CUITs) ——
    if (ep) {
      const h2e = ep.S / 2;
      // X23c — L'ÉLITE SE LIT SANS CERCLE : au lieu de l'ANNEAU qui tournait
      // (X18c), sa silhouette se TEINT de la couleur de sa rareté — un voile
      // discret (école du gel), cuit par (type × rareté) dans eres.js.
      if (mix >= 1 && this.rarity > 0) {
        const tint = ereTint(this.type, this.rarity);
        if (tint) ctx.drawImage(tint, -h2e, -h2e, ep.S, ep.S);
      }
      // X23c — LA BRÛLURE du lance-flammes : teinte ORANGE DISCRÈTE sur la
      // coque (école du gel) — un blit CUIT, zéro path (burnT posé par main.js).
      if (mix >= 1 && this.burnT > 0) {
        const bt = ereBurn(this.type);
        if (bt) ctx.drawImage(bt, -h2e, -h2e, ep.S, ep.S);
      }
      // LE FLASH DE COUP : la silhouette BLANCHE cuite avec le pool (0,09 s).
      if (this.flash > 0 && ep.wht) {
        ctx.globalAlpha = Math.min(1, this.flash / FLASH_T);
        ctx.drawImage(ep.wht, -h2e, -h2e, ep.S, ep.S);
        ctx.globalAlpha = 1;
      }
    }

    // X2d LE REFLET — la face miroir BRILLE quand elle est ACTIVE (±50° vers
    // le bas : les tirs seront RENVOYÉS). Double tracé sur l'arête Cuite, dans
    // le repère déjà tourné : halo large faible + arête nette, zéro flou.
    if (this.t.behavior === 'reflect' && this.mirrorDown) {
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(this.t.w / 2, 0);
      ctx.lineTo(0, this.t.h / 2);
      ctx.strokeStyle = '#cfd8e6';
      ctx.globalAlpha = 0.45; // le halo : large et faible…
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff'; // …puis l'arête nette qui claque
      ctx.globalAlpha = 0.95;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineCap = 'butt';
    }

    ctx.restore(); // avale translation + graisse + miroir + rotation d'un coup

    // ——— AXES MONDE (ni rotation, ni miroir) ————————————————————————————
    // X10a : la croix verte de RÉGÉNÉRANT est MORTE avec l'affixe — PLASTRON
    // ne SOIGNE RIEN, il n'y a plus de vie qui remonte à annoncer.

    // X3.4 L'ÉTIQUETTE de rareté : nom COURT CUIT au SPAWN (pool recyclé),
    // dessiné AU-DESSUS. X10d : la grille NAME_RECTS garantit JAMAIS deux
    // noms superposés. X12a : ELITES (RARE/CHAMPION) et mini-boss UNIQUEMENT,
    // portées par main.js (au plus 3 — les plus proches du vaisseau), avec
    // LABEL_DELAY s de silence puis un FONDU dans les deux sens (lblA).
    if (this.labelSlot >= 0 && this.lblA > 0.02) {
      const L = enemyLabels[this.labelSlot];
      if (L.img) {
        const yTop = namePlace(this, L);
        if (yTop >= 0) {
          ctx.globalAlpha = this.lblA;
          ctx.drawImage(L.img, this.x - L.w / 2, yTop, L.w, L.h);
          ctx.globalAlpha = 1;
        }
      }
    }
  }
}

// ——— GRILLE SPATIALE (B) : cellules de 48 px, tableaux RECYCLÉS ————————
// Un ennemi se range dans sa cellule ; boids, chaînes et grosses requêtes de
// collision lisent 9 cellules au lieu de boucler sur tous les ennemis. Les
// tableaux sont vidés (length = 0) et réempilés chaque frame : zéro allocation.
const CELL = 48;
const GW = Math.ceil(W / CELL);   // 13 colonnes (600 px)
const GH = Math.ceil(H / CELL);   // 17 rangées (800 px)

function clampCol(v) { return v < 0 ? 0 : (v >= GW ? GW - 1 : v); }
function clampRow(v) { return v < 0 ? 0 : (v >= GH ? GH - 1 : v); }

// ——— FORMATIONS (B) : table data-driven de spawn —————————————————
// Chaque formation place l'ennemi i sur n. La vague arrive avec une SILHOUETTE
// (V convergeante, grille en colonnes…) au lieu de la confetti aléatoire.
// `from` croissant : les vagues autorisées forment toujours un préfixe du tableau.
// X9d : les formations ne rendent PLUS une altitude (tout naissait caché bien
// au-dessus de l'écran) — elles rendent { x, d } : la position horizontale et
// le RETARD d'entrée (s). Le rideau reste un rideau : les marks ▼ s'allument
// en cascade et chacun n'arrive que MARK + d plus tard (télégraphié, lisible).
const FORMATIONS = [
  // Cascade : la pluie tombe en RIDEAU COMPACT — l'échelonnement se cale sur
  // la taille de la vague (la cortège total ≈ 2,4 s : compacte à 90 ennemis).
  // X14d : la marge passe de 40 à 48 px (le bord dévré des ennemis + la marge
  // de balancement : plus aucun centre sous 40 px, jamais).
  { id: 'cascade', from: 1, fn: (i, n) => ({ x: 48 + Math.random() * (W - 96), d: i * Math.min(0.4, Math.max(0.028, 2.4 / n)) }) },
  { id: 'v', from: 3, fn: (i, n) => { // V : le centre entre premier, les ailes traînent
    const t = n > 1 ? (i / (n - 1) - 0.5) * 2 : 0;
    return { x: W / 2 + t * (W / 2 - 50), d: Math.abs(t) * 1.1 + (i % 4) * 0.06 };
  } },
  { id: 'grille', from: 6, fn: (i, n) => { // rangées en colonnes régulières
    const cols = Math.min(9, Math.max(4, Math.round(Math.sqrt(n) * 1.5)));
    const col = i % cols;
    return { x: 46 + (col / Math.max(1, cols - 1)) * (W - 92), d: ((i / cols) | 0) * 0.18 };
  } },
];

// ——— CHAÎNE (B) : file d'événements PRÉ-ALLOUÉE —————————————————
// 256 entrées { x, y, depth } créées au constructeur du gestionnaire ; un
// maillon n'alloue RIEN (le slot circulaire est réécrit). Pleine : l'entrée
// la plus vieille saute (la nuée suivante pardonnera). traitées ≤ 40 / frame.
const CHAIN_CAP = 256;
const CHAIN_LINKS = 40; // maillons maximum traités par frame
const CHAIN_R = 40;     // rayon de la détonation en chaîne (px)
const CHAIN_DEPTH = 28; // profondeur max d'une chaîne (garde-fou musical)

export class SwarmManager {
  constructor() {
    this.enemies = [];
    this.wave = 0;
    this.cooldown = 0;    // compte à rebours avant spawn (sert aussi de bannière)
    this.cooldownMax = 0; // durée de la transition en cours (pour le fondu)
    this.speedScale = 1;  // difficulté : monte avec les vagues, plafonnée
    this.boss = null;     // boss vivant du moment (pour la barre de vie)
    this.spawnChk = [];   // X23b : [vague, restants À L'ÉCRAN] AU SPAWN de chaque vague — la sonde « écran vide avant la suivante » (max 500 entrées)
    this.chkWave = 0;     // X23b-BIS : la dernière vague JOURNALISÉE — les relances du FARM (même vague) ne sont pas des transitions
    this.playerX = W / 2; // suivi du vaisseau (raiders, visées)
    this.playerY = 0;     // X4b : idem en Y — le CHAMP DE GRAVITÉ se centre là
    this.gravR = 0;       // X4b : rayon du champ (carte CHAMP DE GRAVITÉ, 0 = éteint)
    this.gravF = 1;       // …et son facteur de vitesse ennemie (0,75 = −25 %)
    this.waveSize = 0;    // nombre d'ennemis de la vague courante (repère renforts)
    this.harvest = false; // R3b : vague de récolte courante (1 sur 6)
    this.fireRateMul = 1; // X1 : cadence de tir ennemie × palier (_setWaveScalars)
    this.evtHp = 1;         // F2 : multiplicateur de PV AU SPAWN posé par main.js (vague événement)
    this.evtSpd = 1;        // F2 : …et de vitesse (RUÉE) — lu par le getter `spd`
    this.evtEssaim = false; // F2 : ESSAIM GÉANT — pickType ne rend QUE des nuées
    this.evtSur = false;    // F2 : SURCHARGE — « eux aussi ont du répondant » (cadence ×1,3)
    this.shotSpeedMul = 1; // X1 : vitesse des tirs ennemis × palier (lu par main.js)
    this.buildPower = 1;  // X1 : puissance du build EN POINTS — posée par main.js
                          // pour l'AFFICHAGE et la sonde (__probe/fullrun) seulement
    this.lootExpected = 30; // T1 : unités de loot ATTENDUES (posé dans spawnWave)
    this.breath = false;   // X9d : RESPIRATION en cours — la transition de vague attend main.js
    this.shotDmg = 1;      // X9d : dégât d'UN tir du joueur (posé par main.js) — lu par la barre de vie des ennemis
    this.reinforts = 0;   // renforts encore à lâcher en pleine vague
    this.reinfortT = 0;   // compte à rebours du prochain PAQUET de renforts (s)
    this.escortN = 0;     // X13c : ESCORTES lâchées depuis le début de la run (sonde + banc)
    // X13c LES SALVES : le reste d'une grosse vague entre par le HAUT, une
    // salve à la fois (marqueurs ▼) — l'écran respire, la pression continue.
    this.salveLeft = 0;   // ennemis de la vague tenant encore une salve…
    this.salveT = 0;      // …et l'horloge de la prochaine
    this.salvePer = 0;    // taille d'une salve (chaque salve recommence sa forme)
    this.salveForm = null;
    // X16c LES SAUTS HYPERESPACE : plus jamais de vague « vide ».
    this.jumpQ = [];      // annonces en cours ({ x, y, t, dur, acts }) — de 1 s
    this.jumpBudget = 0;  // sauts PRÉVUS restants de la vague (1 · 2 dès la 30)
    this.jumpT = 0;       // …horloge du prochain saut prévu
    this.bossFailN = 0;   // X16c-bis : chronos ratés DE SUITE du boss de CETTE vague (le FILET)
    this.typePool = [];   // cache : types débloqués à la vague courante (poids inclus)
    this.typeTotal = 0;   // cache : somme des poids (tirage au sort)
    this.poolWave = -1;   // cache : la vague pour laquelle typePool a été calculé
    // Grille spatiale (B) : GW×GH cellules, tableaux recyclés à vie.
    this.cells = [];
    for (let i = 0; i < GW * GH; i++) this.cells.push([]);
    // File de chaîne pré-allouée (B) — voir plus haut.
    this.chainQ = [];
    for (let i = 0; i < CHAIN_CAP; i++) this.chainQ.push({ x: 0, y: 0, depth: 0 });
    this.cHead = 0;   // index de tête (prochain maillon à traiter)
    this.cCount = 0;  // entrées vivantes dans la file circulaire
    // X2c TISSEUR : pool de LIENS PRÉ-ALLOUÉ (jamais d'objet créé en combat) —
    // chaque lien garde ses deux ennemis ; linkN = liens vivants ce coup-ci.
    this.links = [];
    for (let i = 0; i < LINK_CAP; i++) this.links.push({ a: null, b: null });
    this.linkN = 0;
    // X2d MINEUR : pool de MINES PRÉ-ALLOUÉ (MINE_CAP) — `ph` est la phase du
    // clignotement (la fuse ACCÉLÈRE en s'approchant de l'explosion).
    this.mines = [];
    for (let i = 0; i < MINE_CAP; i++) this.mines.push({ x: 0, y: 0, t: 0, t0: MINE_T, ph: 0, live: false });
    // X2d CODEX : types déjà rencontrés CETTE partie (la persistance vit dans
    // storage.js — main.js ne bannière que les PREMIÈRES rencontres absolues).
    this.seenTypes = new Set();
    // X2d COLOSSE : compte à rebours d'ARRIVÉE (posé par spawnWave ; 0 = rien).
    this.colossePend = 0;
    // X3.1 CHAMPION : pend de la vague courante (posé à spawnWave — UN par
    // vague au plus). Le prochain spawn ordinaire qui passe le vole.
    this.champPend = 0;
    // X9a : la vague de FARM — le chrono d'un boss a EXPIRÉ : la MÊME vague
    // se rejoue en boucle (elle rapporte de l'or) jusqu'à « ⚔ AFFRONTER LE
    // BOSS ». Remplace l'ancien `loops` du mode infini X5b.
    this.farmMode = false;
    // X5a LES PORTES — DÉFI : promesse de la porte pour la prochaine vague
    // NORMALE (+40 % d'ennemis et 1 RARE garanti). Si une vague de BOSS
    // s'intercale, la promesse attend son premier spawn non-boss.
    this.defiPend = 0;
    this.rarePend = 0; // RARE garanti (DÉFI) — vole le prochain spawn ordinaire
    this.clock = 0;   // horloge globale : fait ONDULER les liens (drawLinks)
    // X13d — LE TTK ENEMY : Σ des durées de vie (clock − birthC) des ennemis
    // ORDINAIRES tués PAR LES TIRS (boss/escortes/colosses hors compte — les
    // ATERRIS ne passent jamais par onEnemyKilled). La moyenne de la vague en
    // cours se lit via ttSum/ttN ; spawnWave archive celle qui TOMBE dans
    // ttPrev — la sonde `kt` la porte au banc (rapport X13d).
    this.ttSum = 0;
    this.ttN = 0;
    this.ttPrev = -1; // la moyenne TTK de la vague qui est tombée (-1 : rien mesuré)
    // X16f-bis — LE RÉGULATEUR : les TTK SOUS LE FEU (premier dégât → mort) des
    // ennemis de vague tués PAR LES TIRS s'EMPILENT ici ; spawnWave en tire la
    // MÉDIANE de la vague qui tombe (si ≥ 8 morts) et règle REGUL.k.
    this.ufList = [];
    this.ufMed = -1;   // …la médiane archivée de la vague tombée (sonde `um`)
    // DIF1 — LE CHRONO DE VAGUE : la vague qui TOMBE paie son temps de jeu ;
    // > 120 s HORS BOSS → la suivante sera freinée d'office (REGUL.k × 0,7 —
    // le régulateur rattrape même quand la médiane TTK est faussée par peu
    // de morts). Drapeau consommé par spawnWave, chrono remis à zéro.
    this.waveClock = 0;     // secondes de jeu écoulées depuis le spawn de la vague
    this.regulFast = false; // « rattrapage d'office » — vu par spawnWave
    // Scratch du top-3 de recherche de proie — réécrit à vie, zéro allocation.
    this.wD = [Infinity, Infinity, Infinity]; // distances (plus proche en [0])
    this.wI = [-1, -1, -1];                   // index des proies retenues
    /** Callback quand un ennemi atteint la ligne de survol. */
    this.onLand = null;
    /** Callback tir simple : (enemy, x, y). */
    this.onFire = null;
    /** Callback tir pré-calculé du boss : (bullet). */
    this.onShot = null;
    /** Callback début de vague : (wave) — bannières sonores côté main.js. */
    this.onWave = null;
    /** Callback kill en chaîne : (enemy, depth) — pitch pentatonique côté main.js. */
    this.onChainKill = null;
    /** X2d CALLBACK premier encounter d'un type : (type) — bannière CODEX. */
    this.onAppear = null;
    /** X2d CALLBACK explosion d'une mine : (x, y) — anneau de 8 tirs lents. */
    this.onMineBurst = null;
    /** X2d CALLBACK arrivée du COLOSSE : () — bannière « COLOSSE ». */
    this.onColosse = null;
    this.station = null;   // X22 : la STATION vivante (les lâchers la lisent)
    this.stationN = 0;     // X22 : le COMPTEUR de banc — stations apparues
    /** X15a CALLBACK première rencontre d'un AFFIXE : (index) — bannière CODEX.
     *  Le nom de l'affixe ne vit PLUS sous l'ennemi (étiquettes mortes) : ni
     *  halo coloré… ce sont SA COULEUR qui dit l'affixe ; le nom, ici et au
     *  Codex seulement. */
    this.onAffix = null;
    this.seenAffixes = new Set();      // …et déjà bannière CETTE partie (garde)
    /** Q1 (v0.49.4) CALLBACK ennemi à hp ≤ 0 tué par LE FILET de update : (enemy) —
     *  main.js le paie par LE MÊME chemin que les morts normales (onEnemyKilled). */
    this.onKill = null;
    /** Q1 (v0.49.4) CALLBACK BOSS FANTÔME libéré par LE FILET de update : (boss) —
     *  main.js paie sa fin de boss (trophée, coffre, souffle) ; drapeau `paid`. */
    this.onBossGone = null;
  }

  /** (Re)démarre une partie : vague `wave` (BENCH) après un court compte à rebours. */
  start(wave = 1) {
    for (const e of this.enemies) releaseEnemy(e); // les vivants retournent au pool
    this.enemies.length = 0;
    this.wave = wave;
    this.cooldown = this.cooldownMax = 1.5; // bannière "VAGUE n" puis spawn
    this.speedScale = Math.min(2 * DESCENT_MUL, (1 + (wave - 1) * SPEED_STEP) * DESCENT_MUL); // X13c : +1 %/vague · X16f : ×1,25
    this._setWaveScalars(); // X1 : cadence & vitesse des tirs selon la vague
    this.boss = null;
    this.spawnChk.length = 0; // X23b : le journal de transition repart vierge
    this.chkWave = 0;         // X23b-BIS : …et le garde de « nouvelle vague » aussi
    this.farmMode = false; // X9a : chaque run repart SANS vague de farm
    this.waveSize = 0;
    this.harvest = false; // la récolte meurt avec la partie précédente (R3b)
    this.reinforts = 0;
    this.reinfortT = 0;
    this.escortN = 0;     // X13c : les escortes meurent avec la partie
    this.salveLeft = 0;   // X13c : aucune salve en suspens entre les runs
    this.salveT = 0;
    this.station = null;  // X22 : la station meurt avec la partie…
    this.stationN = 0;    // …et le COMPTEUR de banc repart à zéro (un TOTAL PAR run)
    this.jumpQ.length = 0; // X16c : plus d'annonce de SAUT en suspens
    this.jumpBudget = 0;
    this.jumpT = 0;
    this.bossFailN = 0;   // X16c-bis : le FILET meurt avec la partie
    this.ttSum = 0; this.ttN = 0; this.ttPrev = -1; // X13d : les TTK meurent avec la partie
    this.ufList.length = 0; this.ufMed = -1;        // X16f-bis : le régulateur meurt avec la partie
    this.cCount = 0; // chaînes en suspens : rien de la partie précédente
    this.linkN = 0;  // X2c : les liens du tisseur meurent avec la partie
    this.colossePend = 0;                          // X2d : rien n'arrive au COLOSSE
    this.champPend = 0;                            // X3.1 : rien ne s'annonce au CHAMPION
    this.defiPend = 0;                             // X5a : la promesse meurt avec la partie
    this.rarePend = 0;
    this.seenTypes.clear();                        // X2d : le CODEX se re-annonce par partie
    this.seenAffixes.clear();                      // X15a : idem pour les affixes
    this.breath = false;                           // X9d : plus de souffle entre les runs
    this.regulFast = false;                        // DIF1 : le drapeau « vague de trop » ne TRAVERSE PAS la run — sinon une partie morte dans la ~1 s entre « champ vidé » et le spawnWave suivant laisserait la vague 1 de la suivante prendre REGUL.k × 0,7 d'office
    for (let i = 0; i < this.mines.length; i++) this.mines[i].live = false; // X2d
    for (let i = 0; i < this.cells.length; i++) this.cells[i].length = 0;
  }

  /** Fait naître un ennemi d'un type donné (éclats du splitter, couvain…). */
  addAt(type, x, y) {
    this._seenType(type); // X2d CODEX : première rencontre (y compris éclats)
    this.enemies.push(makeEnemy(type, clampX(x), Math.max(-40, y)));
  }

  /** X2d CODEX : un type NONRencontré cette partie est signalé à main.js. */
  _seenType(type) {
    if (!this.seenTypes.has(type)) { this.seenTypes.add(type); this.onAppear?.(type); }
  }

  /** X15a CODEX : un affixe NONRencontré cette partie est signalé à main.js —
   *  sa bannière porte SON nom + UNE phrase (table AFFIXES, data-driven). */
  _seenAffix(i) {
    if (this.seenAffixes.has(i)) return;
    this.seenAffixes.add(i);
    this.onAffix?.(i);
  }

  /** X2d : LÂCHE une mine dans le pool pré-alloué (slot mort recyclé — jamais
   *  d'objet créé ; pool plein : la mine saute, sans dramatiser). X6c : `t`
   *  ouvre la fuse — les MINES de la carte CARRÉ brûlent plus longuement. */
  dropMine(x, y, t = MINE_T) {
    const ms = this.mines;
    for (let i = 0; i < ms.length; i++) {
      const m = ms[i];
      if (!m.live) { m.x = x; m.y = y; m.t = t; m.t0 = t; m.ph = 0; m.live = true; return; }
    }
  }

  /** Tire un type au poids parmi ceux débloqués à la vague courante. */
  pickType() {
    if (this.evtEssaim) return 'nuue'; // F2 ESSAIM GÉANT : la vague EST une nuée — quel que soit le flux (spawn, salves, renforts)
    // Le pool (types + somme des poids) est recalculé UNE FOIS par vague :
    // avant, chaque renfort refiltrait Object.entries(ENEMY_TYPES) en full.
    if (this.poolWave !== this.wave) {
      this.typePool = Object.entries(ENEMY_TYPES)
        .filter(([, t]) => this.wave >= (t.spawnFrom ?? 99) && (t.spawnWeight ?? 0) > 0);
      this.typeTotal = this.typePool.reduce((s, [, t]) => s + t.spawnWeight, 0);
      this.poolWave = this.wave;
    }
    let r = Math.random() * this.typeTotal;
    for (const [name, t] of this.typePool) {
      r -= t.spawnWeight;
      if (r <= 0) return name;
    }
    return 'drifter'; // filet de sécurité (arrondis)
  }

  /** X3.1 : RARETÉ tirée pour un spawn — le CHAMPION vole le pend d'abord
   *  (UN PAR VAGUE au plus, posé à spawnWave), puis RARE → MAGIQUE : tirages
   *  indépendants, chacun plafonné par sa table. Le COLOSSE reste déterministe :
   *  jamais de rareté (ses affixes viendront au palier 3, session suivante). */
  _rollRarity(type) {
    if (type === 'colosse') return 0;
    if (this.rarePend > 0) { this.rarePend--; return 2; } // X5a DÉFI : le RARE promis
    if (this.champPend > 0) { this.champPend--; return 3; }
    // X13c : la part d'ÉLITES suit LA table eliteSplit (+0,5 pt/vague, plafond
    // 25 %) — UN tirage : le RARE d'abord (il écrase le Magique s'il sort).
    const [pM, pR] = eliteSplit(this.wave);
    const r = Math.random();
    if (r < pR) return 2;
    if (r < pM + pR) return 1;
    return 0;
  }

  /** X3.2 : tire les affixes d'un ennemi — exclusions PORTÉES PAR LA TABLE
   *  (`excludes`, `only`), le tirage REROLL, aucun if éparpillé. Puis CUIT son
   *  étiquette de nom (une fois, au spawn — hors boucle chaude). */
  _giveAffixes(e) {
    const want = RARITIES[e.rarity].affixes;
    let got = 0, tries = 0;
    while (got < want && tries++ < 40) {
      const i = (Math.random() * AFFIXES.length) | 0;
      if (AFX_SCRATCH.includes(i)) continue;         // déjà tiré : pas de doublon
      const a = AFFIXES[i];
      if (a.only === 'fireIn' && !e.t.fireIn) continue; // VOLATILE : tireurs seulement
      let bad = false;
      for (const j of a.excludes) {
        const k = AFFIXES.findIndex((x) => x.id === j);
        if (k >= 0 && AFX_SCRATCH.includes(k)) bad = true; // exclusion CROISÉE
      }
      if (bad) continue;
      AFX_SCRATCH[got++] = i;
      this._applyAffix(e, a);
      this._seenAffix(i);               // X15a : première rencontre → bannière
    }
  }                                       // X15a : PLUS d'étiquette sous l'ennemi

  /** Pose les drapeaux d'un affixe tiré — les KNOBS de la table se lisent ici
   *  (les 5 affixes codés en X3a ; les autres s'ajouteront à ce switch). */
  _applyAffix(e, a) {
    e.aI[e.aI.indexOf(-1)] = AFFIXES.indexOf(a); // l'index reste pour le NOM et les icônes
    if (a.id === 'blind') e.aBlind = true;        // armure +1, CUMULABLE avec le type
    else if (a.id === 'hatif') e.aHatif = true;   // vitesse ×1,6 + rémanences (update/draw)
    else if (a.id === 'plastron') e.aPlastron = a.dmgF ?? 0.8; // X10a : le plastron MÂCHE (−20 % — table AFFIXES)
    else if (a.id === 'explosif') e.aExplosif = true; // anneau 0,4 s APRÈS la mort (main.js)
    else if (a.id === 'bouclier') e.aBouclier = true; // bulle 25 % PV max (hit/update/draw)
    else if (a.id === 'invocateur') { e.aInvoc = true; e.invocT = INVOC_EVERY * 0.6; }
    else if (a.id === 'volatile') { e.aVolatile = true; e.restMul = a.restMul ?? 1; } // onFire élargit la salve ; le manager raccourcit le repos
    else if (a.id === 'spectral') e.aSpectral = true; // intangible 1 s / 3,5 (update/draw)
    else if (a.id === 'aura') e.aAura = true;         // boost aux alliés < 120 px + cercle
    else if (a.id === 'vampire') e.aVampire = true;   // son tir qui mord le vaisseau le soigne
  }

  /** X1 : les deux leviers « agressifs » FIXES de la vague courante — cadence
   *  de tir et vitesse des tirs ennemis. La vague les DOIT seule : le build du
   *  joueur n'y touche plus (règle d'or 1 : difficulté FIXE et apprenable). */
  _setWaveScalars() {
    // DIF2b — ÉTAGE = l'étage de boss (Math.floor((vague−1)/FINAL_WAVE)+1, la
    // MÊME loi que boss.js) : vagues 1-16 → étage 1 (×1), 17-32 → ×1,10,
    // 33-48 → ×1,20… La menace des tireurs courants suit donc les étages.
    const etage = Math.floor((this.wave - 1) / FINAL_WAVE); // étage − 1 : 0, 1, 2…
    this.fireRateMul = Math.min(FIRE_CAP, 1 + FIRE_STEP * (this.wave - 1)) * FIRE_MUL
      * (1 + DIF2B_FIRE_PER_ETAGE * etage); // DIF2b : au-DESSUS du cap (école FIRE_MUL)
    this.shotSpeedMul = Math.min(SHOT_CAP, 1 + SHOT_STEP * (this.wave - 1)) * SHOT_VEL_MUL;
  }

  /** X27 — L'AFFIXE DE PALIER EST MORT (`_giveBossAffix`, ici même) : les
   *  boss ne reçoivent PLUS d'affixes — LEURS TRAITS comportementaux se
   *  tirent AU SPAWN dans le constructeur de Boss (boss.js, table TRAITS) :
   *  0 à l'étage 1 · 1 à l'étage 2 · 2 différents dès l'étage 3. Les affixes
   *  des ennemis normaux (table AFFIXES, `_giveAffixes`) ne changent pas. */

  /** Spawn à position FIXE (formations B) : la RARETÉ reste au tirage.
   *  X9d : `delay` (s ≥ 0) pose l'ANNONCE — marqueur ▼ MARK + delay, puis
   *  RUSH depuis le bord haut visible (ENTRY). delay < 0 : pas d'annonce
   *  (naissances de traverse — comète — ou de terrain — éclats, nuées…). */
  spawnAt(type, x, y, delay = -1) {
    const e = makeEnemy(type, x, y);
    // X3 : rareté (table RARITIES) — PV ×2,2 / ×4 / ×7 et affixes au choix
    // (table AFFIXES, exclusions comprises). L'étiquette se cuit ICI, une fois.
    const rar = this._rollRarity(type);
    if (rar) {
      e.rarity = rar; e.hp *= RARITIES[rar].hpMul; this._giveAffixes(e);
      // X16f-bis — LE PLAFOND DES RARETÉS : champions et élites SUIVENT dynK
      // (ce sont des ennemis de vague) mais leur hp RELATIF effectif (bulle
      // 25 % + plastron compris) ne dépasse PAS ELITE_HP_CAP × l'ordinaire.
      const eff = RARITIES[rar].hpMul * (e.aBouclier ? 1.25 : 1) / (e.aPlastron || 1);
      if (eff > ELITE_HP_CAP) e.hp *= ELITE_HP_CAP / eff;
    }
    if (rar >= 2 && ELITE_HOOK.rare) ELITE_HOOK.rare(e); // X7a : « ÉLITE RARE ! » s'annonce au SPAWN
    // X15a : le MINI-BOSS ne porte plus SON étiquette — sa couleur et la
    // bannière COLOSSE suffisent ; le détail vit au Codex.
    // X1 : VIE FIXE — PV = ceil(PV relatif × k(vague)). Plus d'échelle de
    // puissance du joueur : la difficulté est FIXE et apprenable. X13d-bis : k
    // EST le TTK plancher (ENEMY_MIN_TTK × REAL_DPS — table mesurée dans
    // boss.js, part réellement soutenue REF_REAL). La récolte (1 vague sur 6)
    // reste fragile : ×2 d'ennemis et PV ÷. X16f : k paie sur hpUnit — la table
    // OU la puissance MESURÉE du joueur (cliquet), jamais moins.
    let k = waveHpK(this.wave);
    if (this.harvest) k *= HARVEST_HP;
    k *= this.evtHp || 1; // F2 : les PV événementiels se posent AU SPAWN (RUÉE ×0,5 · ESSAIM ×0,6 · SURCHARGE ×1,5) — la vague événement est EXCLUE de la médiane TTK (main.js — ufList)
    e.hp = Math.max(1, Math.ceil(e.hp * k));
    e.maxHp = e.hp; // X3 : les PV RÉELS — régénérants et pastilles lisent ici
    if (this.evtSpd !== 1) e.spdK = this.evtSpd; // F2 RUÉE : la vitesse ×1,5 se pose AU SPAWN (le getter `spd` la porte)
    if (e.aBouclier) { // X3.2 : la bulle vaut 25 % des PV MAX finaux
      e.shieldMax = Math.max(1, Math.ceil(e.hp * 0.25));
      e.shieldHp = e.shieldMax;
    }
    this._seenType(type); // X2d CODEX : première rencontre de ce type
    if (delay >= 0) { e.markT = ENTRY.MARK + delay; e.y = Math.min(e.y, ENTRY.Y); } // X9d : né au BORD
    this.enemies.push(e); // PAS de clampX : la comète naît hors écran
    e.birthC = this.clock;  // X13d : l'horloge du SPAWN — le TTK de l'ennemi se paie dessus
    return e;
  }

  /**
   * Fait naître un ennemi tiré au sort. `delay` (X9d, s) échelonne l'ANNONCE
   * du marqueur ▼ (la vague arrive une par une) ; la COMÈTE ignore ce décalage :
   * elle entre par le CÔTÉ, hors écran (au-dessus de sa zone de vol).
   */
  spawnRandom(delay = 0) {
    const type = this.pickType();
    if (type === 'comete') return this._spawnComete(type);
    return this.spawnAt(type, 40 + Math.random() * (W - 80), ENTRY.Y, delay);
  }

  /** X29 — COMÈTE EN ENTRÉE LATÉRALE (entrée directe, SANS re-tirage) : la
   *  comète naît HORS ÉCRAN sur un bord et traverse (behavior 'cross'). Les
   *  appelants qui ont DÉJÀ tiré le type du pool pondéré passent par ici pour
   *  que le slot garde la comète tirée (avant : spawnRandom re-tirait un type
   *  sans rapport et jetait celle du pool). Le décalage d'annonce ▼ ne la
   *  concerne pas : elle entre par le CÔTÉ (cf. spawnRandom). */
  _spawnComete(type = 'comete') {
    const left = Math.random() < 0.5; // traversée : bande haute, sens aléatoire
    const e = this.spawnAt(type, left ? -34 : W + 34, ENTRY.ZONE + Math.random() * (H * 0.38));
    e.enterT = ENTER_T; // X16k : grace d'arrivée — puis TOUTE sa coque dans l'aire
    e.abEnter = 0;      // X27b : l'horloge du chien de garde repart À ZÉRO
    return e;
  }

  /** X16g/G1 — L'ENTRÉE PAR LES CÔTÉS (vague ≥ SIDE_WAVE, SIDE_P de la vague) :
   *  G1 — l'ennemi naît HORS CHAMP sur un bord dans la BANDE HAUTE SEULEMENT
   *  (4…18 % de H) et entre PRESQUÀ L'HORIZONTALE ; dès qu'il est à +70 px
   *  dans l'aire il reprend le comportement NORMAL de son type (Enemy.update,
   *  `sideDir` remis à 0). PAS d'annonce ▼ : le bord haut est réservé aux
   *  vagues qui tombent. Renvoie true si l'ennemi est né par le côté (l'appelant
   *  passe au suivant). */
  _sideEntry(type) {
    if (this.wave < SIDE_WAVE || Math.random() >= SIDE_P) return false;
    const left = Math.random() < 0.5; // le côté est AU HASARD — les deux porte
    const y = H * (0.04 + Math.random() * 0.14); // G1 : BANDE HAUTE (4…18 % de H)
    const e = this.spawnAt(type, left ? -34 : W + 34, y, -1);
    e.sideDir = left ? 1 : -1;       // il traverse VERS l'intérieur
    e.enterT = ENTER_T;              // X16k : grace d'arrivée — puis coque entière dans l'aire
    e.abEnter = 0;                   // X27b : l'horloge du chien de garde repart À ZÉRO
    return true;
  }

  /**
   * (Re)remplit la grille — UNE passe par frame, tableaux recyclés.
   * Les morts sont exclus : un cadavre n'encombre pas le voisinage.
   */
  _buildGrid() {
    const cells = this.cells;
    for (let i = 0; i < cells.length; i++) cells[i].length = 0;
    for (const e of this.enemies) {
      if (e.dead) continue;
      cells[clampRow((e.y / CELL) | 0) * GW + clampCol((e.x / CELL) | 0)].push(e);
    }
  }

  /** Ennemi vivant le plus proche de (x,y) — via la GRILLE, jamais en full.
   *  Cible légitime de chaîne (R1) : les ennemis à 1 PV et les NUÉEs — la
   *  détonation mord le papier, pas l'armure (tank/tourelle/splitter/boss
   *  l'encaissent sans prolonger) — et jamais un PHANTÔME intangible. */
  _nearest(x, y) {
    const gx = clampCol((x / CELL) | 0);
    const gy = clampRow((y / CELL) | 0);
    let best = null;
    let bd = Infinity;
    for (let yy = gy - 1; yy <= gy + 1; yy++) {
      if (yy < 0 || yy >= GH) continue;
      for (let xx = gx - 1; xx <= gx + 1; xx++) {
        if (xx < 0 || xx >= GW) continue;
        const cell = this.cells[yy * GW + xx];
        for (let k = 0; k < cell.length; k++) {
          const o = cell[k];
          if (o.dead || !o.solid()) continue; // cadavre & fantôme en phase : la chaîne les traverse
          if (o.t.hp > 1 && !o.t.chain) continue; // blindés : la détonation glisse
          // Tolérance : la détonation mord aussi la coque (demi-taille).
          const rr = CHAIN_R + Math.max(o.t.w, o.t.h) * 0.5;
          const dx = o.x - x;
          const dy = o.y - y;
          const d2 = dx * dx + dy * dy;
          if (d2 < rr * rr && d2 < bd) { bd = d2; best = o; }
        }
      }
    }
    return best;
  }

  /** Ennemi VIVANT le plus proche de (x,y) — la GRILLE, jamais en full (L2).
   *  Anneaux vers l'extérieur : dès qu'un anneau trouve une cible assez proche
   *  (bd ≤ (r·CELL)²), les anneaux suivants ne peuvent plus battre. Les
   *  missiles du TRAQUEUR lisent ICI — chaque image, sans boucler la horde. */
  nearest(x, y) {
    const gx = (x / CELL) | 0;
    const gy = (y / CELL) | 0;
    let best = null, bd = Infinity;
    for (let r = 0; r < GH + GW; r++) { // la recherche sort quand elle a gagné
      const x0 = gx - r, x1 = gx + r, y0 = gy - r, y1 = gy + r;
      for (let yy = y0; yy <= y1; yy++) {
        if (yy < 0 || yy >= GH) continue;
        for (let xx = x0; xx <= x1; xx++) {
          if (xx < 0 || xx >= GW) continue;
          if (r > 0 && yy !== y0 && yy !== y1 && xx !== x0 && xx !== x1) continue; // pourtour seul
          const cell = this.cells[yy * GW + xx];
          for (let k = 0; k < cell.length; k++) {
            const o = cell[k];
            if (o.dead) continue; // vivant seulement — les cadavres n'attirent pas
            const dx = o.x - x, dy = o.y - y;
            const d2 = dx * dx + dy * dy;
            if (d2 < bd) { bd = d2; best = o; }
          }
        }
      }
      if (best && bd <= r * CELL * (r * CELL)) break; // l'anneau suivant ne peut plus battre
    }
    return best;
  }

  /** Emballe un maillon de chaîne (slot circulaire réécrit : zéro allocation). */
  queueChain(x, y, depth = 0) {
    const tail = (this.cHead + this.cCount) % CHAIN_CAP;
    if (this.cCount === CHAIN_CAP) this.cHead = (this.cHead + 1) % CHAIN_CAP; // pleine : la plus vieille saute
    else this.cCount++;
    const ev = this.chainQ[tail];
    ev.x = x;
    ev.y = y;
    ev.depth = depth;
  }

  /** X2c — LES LIENS DU TISSEUR : chaque tisseur vivant relié jusqu'à LINK_MAX
   *  alliés proches (< LINK_R px). Recherche top-3 en SCRATCH (pas de tri, pas
   *  d'allocation) ; les proies portent `linked = true` → INVULNÉRABLES tant
   *  que le tisseur vit. Bouclée sur les ennemis : les tisseurs sont RARES
   *  (poids 10), le produit reste minuscule au pic à 90 ennemis. */
  _weave() {
    const arr = this.enemies;
    for (let i = 0; i < arr.length; i++) if (arr[i].linked) arr[i].linked = false; // tous les drapeaux tombent
    this.linkN = 0;
    const R2 = LINK_R * LINK_R;
    for (let i = 0; i < arr.length; i++) {
      const w = arr[i]; // LE TISSEUR
      if (w.dead || w.t.behavior !== 'weave') continue;
      const d = this.wD, ix = this.wI; // scratch top-LINK_MAX (plus proche en [0])
      d[0] = d[1] = d[2] = Infinity;
      ix[0] = ix[1] = ix[2] = -1;
      let cnt = 0; // proies retenues (slots 0..cnt-1, TOUJOURS continus)
      for (let j = 0; j < arr.length; j++) {
        if (j === i) continue;
        const o = arr[j];
        if (o.dead || o.isBoss) continue;      // le boss et les cadavres ne se tissent pas
        if (o.t.behavior === 'weave') continue; // pas de réseau tisseur↔tisseur
        const dx = o.x - w.x;
        const dy = o.y - w.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > R2) continue;
        // insertion TRIÉE dans le top-3 : les autres glissent d'un cran, le
        // dernier tombré est écarté — les slots restent continus (jamais de trou).
        if (cnt < LINK_MAX || d2 < d[cnt - 1]) {
          let k = 0;
          while (k < cnt && d[k] <= d2) k++; // place : après tous les plus proches
          for (let m = Math.min(cnt, LINK_MAX - 1); m > k; m--) { d[m] = d[m - 1]; ix[m] = ix[m - 1]; }
          d[k] = d2;
          ix[k] = j;
          if (cnt < LINK_MAX) cnt++; // pool plein d'abord : pas de dépassement
        }
      }
      for (let k = 0; k < cnt; k++) {
        if (this.linkN >= LINK_CAP) break; // pool global plein : les liens sautent
        const ln = this.links[this.linkN++];
        ln.a = w;
        ln.b = arr[ix[k]];
        ln.b.linked = true; // INVULNÉRABLE (les tirs rebondissent, cf. main.js)
      }
    }
  }

  /** Traite la file de chaîne — CHAIN_LINKS maillons MAXIMUM par frame. */
  _processChains() {
    let links = CHAIN_LINKS;
    while (this.cCount > 0 && links-- > 0) {
      const ev = this.chainQ[this.cHead];
      this.cHead = (this.cHead + 1) % CHAIN_CAP;
      this.cCount--;
      const tgt = this._nearest(ev.x, ev.y);
      if (!tgt) continue; // trou : la chaîne s'arrête là, sans gaspiller
      const killed = tgt.hit(99, false, 0); // V2 : la chaîne ne POINTE PAS le DPS réel · X7a : chiffre BLANC
      if (!killed) continue; // filet de sécurité (garde d'init) : ni score ni prolongation
      this.onChainKill?.(tgt, ev.depth);
      if (ev.depth < CHAIN_DEPTH) this.queueChain(tgt.x, tgt.y, ev.depth + 1);
    }
  }

  /**
   * VOLÉE DE LA NUÉE — le seul calcul boids honnête : voisinage dans les
   * 9 cellules de la grille, AU PLUS 8 voisins pris en compte (jamais de
   * double boucle sur tous les ennemis). Cohésion vers le centre +
   * alignement sur la vitesse du banc + séparation personnelle + dérive
   * déterministe (la nuée n'est jamais un cristal). Puis intégration.
   */
  _boid(e, dt) {
    const gx = clampCol((e.x / CELL) | 0);
    const gy = clampRow((e.y / CELL) | 0);
    let n = 0;            // voisins retenus (≤ 8)
    let sepX = 0, sepY = 0; // séparation (espace personnel)
    let cohX = 0, cohY = 0; // cohesion (vers le centre du banc)
    let aliX = 0, aliY = 0; // alignement (vers la vitesse du banc)
    const R2 = 60 * 60;   // rayon de nuée : au-delà, c'est un inconnu
    const S2 = 26 * 26;   // rayon personnel : plus près, on se repousse

    for (let yy = gy - 1; yy <= gy + 1 && n < 8; yy++) {
      if (yy < 0 || yy >= GH) continue;
      for (let xx = gx - 1; xx <= gx + 1 && n < 8; xx++) {
        if (xx < 0 || xx >= GW) continue;
        const cell = this.cells[yy * GW + xx];
        for (let k = 0; k < cell.length && n < 8; k++) {
          const o = cell[k];
          if (o === e || o.dead || o.isBoss) continue;
          // Le banc, ça se fait entre NUÉEs : les autres types ne sont pas
          // des voisins — ils traversent la nuée sans la colorer.
          if (o.t.behavior !== 'boids') continue;
          const dx = o.x - e.x;
          const dy = o.y - e.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > R2) continue;
          cohX += o.x; cohY += o.y;
          aliX += o.bvx; aliY += o.bvy;
          if (d2 < S2 && d2 > 1) { // séparation : plus fort quand c'est collé
            const d = Math.sqrt(d2);
            sepX -= (dx / d) * (1 - d / 26);
            sepY -= (dy / d) * (1 - d / 26);
          }
          n++;
        }
      }
    }

    // Accélérations : cohesion (horizontale forte, verticale douce — la
    // nuée descend quand même), séparation, alignement, + dérive sinusoïdale
    // propre à chacun (sa `phase` lui sert de graine : déterministe, gratuit).
    // VENT PORTEUR (+20) : sans lui, la cohésion verticale annule la descente
    // et des nuées flottent à mi-écran — la vague traîne une queue immobile.
    // Avec : le banc vibre en x mais SINK en continu, la chasse descend.
    let ax = Math.sin(e.time * 1.7 + e.phase) * 26;
    let ay = 20;
    if (n > 0) {
      ax += (cohX / n - e.x) * 1.6 + sepX * 340 + (aliX / n - e.bvx) * 1.2;
      ay += (cohY / n - e.y) * 0.6 + sepY * 120 + (aliY / n - e.bvy) * 1.2;
    }

    e.bvx += ax * dt;
    e.bvy += ay * dt;
    const cap = e.t.speed * (e.spdK || 1); // vitesse bornée : la nuée vibre, elle ne fusille pas — F2 : le × RUÉE s'y lit AUSSI
    if (e.bvx > cap) e.bvx = cap; else if (e.bvx < -cap) e.bvx = -cap;
    const vcap = cap * 0.7;
    if (e.bvy > vcap) e.bvy = vcap; else if (e.bvy < -vcap) e.bvy = -vcap;

    e.x = clampX(e.x + e.bvx * dt);
    e.y += (e.t.speed * 0.42 + e.bvy) * dt; // descente pendant la chasse : elle atterrit comme les autres
  }

  update(dt) {
    shotDmgRef = this.shotDmg; // X9d : la barre de vie des ennemis se compare aux PV D'UN tir
    this.waveClock += dt; // DIF1 : le chrono de la vague COURANTE tourne

    // Q1 (v0.49.4) — LE FILET ANTI-BOSS-FANTÔME : un boss peut recevoir
    // `dead = true` SANS passer par onEnemyKilled (sous-parties : PIÈCE ou
    // PYLÔNE du TISSERAND via subHit, book() de boss.js…) — la référence
    // `swarm.boss` restait alors MORT (dans la liste, ou HORS d'elle : le
    // compactage de main.js l'ôtait sans la toucher), et TOUTE la porte
    // `!this.boss` (salves, sauts, vagues) restait BLOQUÉE : seul le garde
    // X29 débloquait — le blocage « vague 11 » du joueur venait de là.
    // S'il ÉTAIT VIVANT au dernier contrôle et qu'il est MORT maintenant :
    // le crochet de main.js paie sa fin (trophée, coffre, souffle post-boss
    // — drapeau `paid` contre le double paiement), puis la référence meurt
    // avec lui.
    // BX8b — LE FILET NE REND DES COMPTES QU' AUX MORTS : il n'agit plus que
    // sur `dead === true` — JAMAIS sur la seule ABSENCE de la horde. Un boss
    // VIVANT hors de `this.enemies` (une plongée BX6, un saut TÉLÉPORTEUR,
    // une recrétion BX8…) y est REMIS (this.enemies.push) au lieu d'être PAYÉ :
    // avant, `gone = dead || !includes` appelait LA MORT (onBossGone →
    // onEnemyKilled) à la première frame d'absence — ÉCLIPSE moussait à
    // 200/200 PV, HYDRE à 186 (banc `&boss=…`, sonde toutes les 0,3 s).
    {
      const qb = this.boss;
      if (qb) {
        if (!qb.dead && !this.enemies.includes(qb)) this.enemies.push(qb); // BX8b : vivant hors liste → REMIS, jamais tué
        if (qb.dead) {
          if (!qb.__chkGone && !qb.paid) this.onBossGone?.(qb);
          qb.__chkGone = true;
          this.boss = null; // le fantôme n'existe plus — la porte `!this.boss` se rouvre
        } else qb.__chkGone = false; // vivant au contrôle : le filet se réarme
      }
    }

    // Transitions de vagues : le cooldown écoulé lance la vague suivante.
    if (this.cooldown > 0) {
      this.cooldown -= dt;
      // X23 — LA VAGUE SUIVANTE PART PENDANT QUE LA PRÉCÉDENTE FINIT : dès que
      // le bandeau « VAGUE n » expire, la nouvelle vague ENTRE — les ≤ 25 % de
      // l'ancienne sont encore à l'écran (LE CHEVAUCHEMENT est la règle ; plus
      // d'attente du champ vide). La garde X21 « tout est entré et mort » est
      // morte avec les salves à minuterie.
      if (this.cooldown <= 0 && this.wave > 0) this.spawnWave();
    } else if (this.wave > 0 && !this.breath) {
      // X23b — LE CONCEPT D'AVANT REVIENT : **L'ÉCRAN VIDE D'ABORD**. La vague
      // suivante n'entre PLUS pendant que l'ancienne finit (le chevauchement
      // X23 « ≤ 25 % » est MORT — il faisait entrer la suivante avec jusqu'à
      // ~50 traînards à l'écran, dont côté d'un boss). La vague n'avance que
      // quand TOUT est mort (plus rien en file) : main.js prend alors la main
      // — souffle COURT (BREATH.WAVE_T ≈ 2 s, l'or est AIMANTÉ), bannière
      // « VAGUE n », puis l'entrée EN BLOC en ≈ 3 s (le stream au fil des
      // morts tient le reste). La FARM garde SON signal X9a (« camp vide ») ;
      // le souffle POST-BOSS (6 s + compte à rebours) reste INTACT.
      // X27b — LE COMPTEUR ne compte plus que des ennemis VIVANTS et réellement
      // dans la horde : une entrée morte oubliée (le compactage n'est pas
      // encore passé) ne tient plus la vague suivante en otage — même règle
      // qu'à main.js (le gate de l'offre d'améliorations).
      let living = 0;
      for (const e of this.enemies) if (!e.dead) living++;
      // P1 — LE CHEVAUCHEMENT EST VRAIMENT MORT : la porte compte AUSSI les
      // NAISSANCES EN ATTENTE. Le SAUT HYPERESPACE prête jusqu'à 10 ennemis
      // aux files (salveLeft/renforts — _hyperJump) et les FAIT NAÎTRE
      // JUMP.dur (1 s) plus tard : la vague se déclarait « propre » pendant
      // qu'un anneau montait encore, et ces ennemis naissaient DANS la vague
      // suivante (la sonde sch portait leurs restants > 0). Idem la STATION en
      // approche (colossePend — COLOSSE_AT = 6 s) : elle tombe maintenant DANS
      // SA vague, plus au milieu de la suivante. La règle du brief tient : LA
      // VAGUE SUIVANTE NE DÉMARRE QUE QUAND IL NE RESTE PERSONNE À NAÎTRE (le
      // chien de garde X27b peut seulement les ramener ou les tuer — il n'en
      // fait pas naître). Les MINES (CHAMP DE MINES, fuse 7 s) ne sont pas des
      // ennemis : elles ne tiennent pas la vague (leur fuse est courte).
      let jumpPend = 0;
      for (const q of this.jumpQ) for (const a of q.acts) if (a.type) jumpPend++;
      const leftover = living + this.salveLeft + this.reinforts + jumpPend + (this.colossePend > 0 ? 1 : 0);
      const cleared = this.farmMode ? living === 0 : leftover === 0;
      if (cleared) {
      // X9d : pendant la RESPIRATION (post-boss / post-vague) la vague
      // N'AVANCE PAS — main.js règle le souffle (aimant, compte à rebours).
      // X9a : vague de FARM — la vague COURANTE se rejoue (l'or coule, le
      // chrono attend) : le compteur ne bouge PAS tant qu'on s'entraîne.
      // DIF1 — LE NETTOYAGE RESTE BORNÉ : la vague qui TOMBE a dépassé 120 s
      // de jeu HORS BOSS → la suivante appliquera d'office REGUL.k × 0,7
      // (consommé par spawnWave — le flag tient jusqu'au prochain spawn).
      if (!this.farmMode && this.waveClock > 120
        && this.wave % BOSS_EVERY !== 0 && this.wave % FINAL_WAVE !== 0)
        this.regulFast = true;
      if (!this.farmMode) this.wave++;
      // X11c SAUT DE VAGUE (nœud ✧ du CHAOS) : une vague ORDINAIRE peut être
      // sautée — le compteur avance DE PLUS. Le boss (palier) ne se saute pas.
      if (!this.farmMode && treeFx.skipP > 0 && Math.random() < treeFx.skipP
        && this.wave % BOSS_EVERY !== 0 && this.wave % FINAL_WAVE !== 0) {
        this.wave++; this.skipFlag = true; // la bannière « SAUT DE VAGUE » parle dans main.js
      }
      // Transition : bannière "VAGUE n" — COURTE (1 s) : le souffle de main.js
      // vient JUSTE AVANT (écran vide + aimant d'or) ; la bannière annonce
      // L'ENTRÉE EN BLOC (≈ 3 s — les groupes WAVE_GROUP_STEP, le stream au
      // fil des morts pour le reste).
      this.cooldown = this.cooldownMax = 1;
      this.speedScale = Math.min(2 * DESCENT_MUL, (1 + (this.wave - 1) * SPEED_STEP) * DESCENT_MUL); // X13c · X16f : ×1,25
      }
    }

    // PAQUETS DE RENFORTS (B) : la vague respire en continu — des escouades
    // (≤ 3) lâchent la tête toutes les ~2 s au lieu d'un traînard
    // isolé. Budget borné par la vague, jamais infini ; le boss n'en a pas.
    if (this.cooldown <= 0 && this.reinforts > 0 && !this.boss) {
      this.reinfortT -= dt;
      if (this.reinfortT <= 0) {
        const n = Math.min(3, this.reinforts);
        for (let k = 0; k < n; k++) this.spawnRandom(k * 0.22); // X9d : l'escouade s'annonce en cascade
        this.reinforts -= n;
        // Cadencement SERRÉ (~1 s) : le rideau initial est compact, la vague
        // ne doit pas s'étirer en traînard — les renforts tombent pendant que
        // la première escouade se déchire encore. La pression reste continue.
        this.reinfortT = 0.7 + Math.random() * 0.6;
      }
    }

    // X23 LE STREAM : le reste d'une grosse vague entre AU FIL DES MORTS — la
    // porte ONSCREEN_MAX s'ouvre dès qu'un ennemi meurt et le paquet tombe
    // IMMÉDIATEMENT (plus de minuterie : WAVE_SALVE_T est mort). L'écran reste
    // PLEIN jusqu'au dernier ennemi ; marqueurs ▼ compris (spawnAt annonce).
    // En FARM le stream EST GELÉ : la vague de farm entre ENTIÈRE (≤ ONSCREEN_MAX)
    // puis meurt — le champ se vide et LE SIGNAL X9a (« camp vide ») revient.
    // X29 D — LA PORTE ONSCREEN_MAX COMPTE DES VIVANTS : une entrée morte non
    // compactée ne doit plus boucher le flux (le joueur restait vague bloquée,
    // écran vide, salves qui ne naissaient plus) — et « pas de boss » VEUT DIRE
    // PAS DE BOSS VIVANT : la référence `swarm.boss` d'un boss MORT n'arrête
    // plus la salve (cas 3 du constat : boss fantôme resté non nul).
    let vivantsA = 0;
    for (const e of this.enemies) if (!e.dead) vivantsA++;
    const bossVivantA = !!(this.boss && !this.boss.dead);
    if (this.salveLeft > 0 && !bossVivantA && !this.farmMode && vivantsA < ONSCREEN_MAX) {
      const n = Math.min(this.salvePer, this.salveLeft);
      for (let k = 0; k < n; k++) {
        const type = this.pickType();
        if (type === 'comete') { this._spawnComete(type); continue; } // X29 : la comète TIRÉE traverse par le côté — plus de second tirage hasardeux
        if (this._sideEntry(type)) continue; // X16g/G1 : 12,5 % entrent par les CÔTÉS (bande haute)
        const p = this.salveForm.fn(k, n); // chaque paquet EST sa propre formation
        this.spawnAt(type, clampX(p.x), ENTRY.Y, p.d);
      }
      this.salveLeft -= n;
    }

    // ——— X16c LES SAUTS HYPERESPACE PRÉVUS (la pression visuelle) ———
    // X23 : le COMBLAGE à minuterie (emptyT / EMPTY_FORCE_T, X21/X22) est mort —
    // le stream au fil des morts tient l'écran PLEIN tout seul ; plus que LE
    // SAUT prévu de la vague (une fois par vague, vague ≥ 8).
    if (this.cooldown <= 0 && this.wave > 0 && !this.boss && !this.farmMode) {
      const pend = this.salveLeft + this.reinforts;
      if (this.jumpBudget > 0 && pend > 0) { // le saut PRÉVU de la vague (vague ≥ 8)
        this.jumpT -= dt;
        if (this.jumpT <= 0) { this.jumpBudget--; this._hyperJump(false); this.jumpT = 16 + Math.random() * 26; }
      }
    }

    // X16c : l'HORLOGE des annonces — à zéro, le saut ARRIVE (pas d'invulnérabilité)
    for (let i = this.jumpQ.length - 1; i >= 0; i--) {
      const q = this.jumpQ[i];
      q.t -= dt;
      if (q.t > 0) continue;
      for (const a of q.acts) {
        const ax = clampX(q.x + (Math.random() * 30 - 15));
        const ay = q.y + (Math.random() * 30 - 15);
        if (a.e && !a.e.dead) { a.e.x = ax; a.e.y = ay; } // hors écran : il RETOMBE dans l'aire
        else if (a.type) this.addAt(a.type, ax, ay);       // en attente : il NAÎT ici
      }
      this.jumpQ.splice(i, 1);
      this.onJumpLand?.(q.x, q.y); // flash + whoosh + secousse (main.js)
    }

    // X2d LE COLOSSE : l'ARRIVÉE au milieu de la vague (compte à rebours posé
    // par spawnWave). Ni élite ni fragile-récolte : le mini-boss est FIXE et
    // apprenable. Ses canons encaissent la MÊME courbe de vague que son corps.
    if (this.colossePend > 0) {
      this.colossePend -= dt;
      if (this.colossePend <= 0) {
        const c = this.spawnAt('colosse', W / 2, -80, 0); // X9d : annonce ▼ aussi
        c.rarity = 0; // déterministe : le mini-boss se joue aux mêmes règles (affixes : X3b)
        const chp = Math.max(1, Math.ceil(COLOSSE_CANNON_HP * waveHpK(this.wave))); // X13d : la MÊME unité que son corps
        c.c1.hp = c.c1.maxHp = chp;
        c.c2.hp = c.c2.maxHp = chp;
        const bhp = Math.max(1, Math.ceil(COLOSSE_BAY_HP * waveHpK(this.wave))); // X22 : les BAIES sur la MÊME unité
        c.b1.hp = c.b1.maxHp = bhp;
        c.b2.hp = c.b2.maxHp = bhp;
        c.kidT = COLOSSE_LAUNCH_T * 0.6; // X22 : premier groupe échelonné
        c.kids.length = 0;
        c.kidMax = 0;
        this.station = c;      // X22 : la STATION VIVANTE — les lâchers la lisent ICI
        this.stationN++;       // X22 : le COMPTEUR de banc (nombre de stations apparues)
        c.maxHp = c.hp; // la barre de vie se lit sur les PV RÉELS (courbe incluse)
        this.onColosse?.(); // bannière « STATION » côté main.js
      }
    }

    // ——— X22 LA STATION : tant qu'elle VIT, elle LÂCHE les petits de son
    // secteur — un groupe de COLOSSE_LAUNCH_N toutes les COLOSSE_LAUNCH_T s,
    // CHAQUE baie cassée en DOUBLE l'intervalle (MOITIÉ du rythme), au plus
    // COLOSSE_KIDS_MAX vivants issus d'elle. Ses petits sont des ennemis ORDINAIRES
    // (le bas leur coûte une vie comme aux autres) — seuls l'or et le loot les
    // allègent (main.js : kidOf → ×0,1). Zéro allocation : les slots sont balayés.
    const st = this.station;
    if (st && !st.dead) {
      let alive = 0;
      for (let k = st.kids.length - 1; k >= 0; k--) {
        const kid = st.kids[k];
        if (kid.dead) { st.kids.splice(k, 1); continue; } // le slot se libère
        alive++;
      }
      if (alive > st.kidMax) st.kidMax = alive; // X22 : le MAX de banc (≤ COLOSSE_KIDS_MAX)
      st.kidT -= dt;
      if (st.kidT <= 0) {
        if (alive < COLOSSE_KIDS_MAX) {
          const broken = (st.b1.hp <= 0 ? 1 : 0) + (st.b2.hp <= 0 ? 1 : 0);
          st.kidT = COLOSSE_LAUNCH_T * Math.pow(2, broken); // baie cassée → MOITIÉ du rythme
          for (let k = 0; k < COLOSSE_LAUNCH_N && alive + k < COLOSSE_KIDS_MAX; k++) {
            const type = STATION_KIDS[(Math.random() * STATION_KIDS.length) | 0];
            const kid = this.spawnAt(type, clampX(st.x + (Math.random() * 2 - 1) * st.t.w * 0.45),
              st.y + st.t.h / 2 + 16); // Sortent DES BAIES — sous la coque
            if (kid) { kid.kidOf = st; st.kids.push(kid); }
          }
        } else st.kidT = 0.5; // plein : on réessaie COURT (le groupe attend sa baie)
      }
    }

    this._buildGrid(); // B : la grille se remplit UNE fois — boids & chaînes lisent ici
    swarmOwner = this;   // L2 : la file d'attente du LANCIER lit la horde ici
    this.clock += dt;  // X2c : horloge des liens ondoyants (drawLinks)
    this._weave();     // X2c : liens du tisseur → drapeaux `linked` + pool de liens

    // X3b AURA DE HÂTE : remise à zéro du boost PORTÉ, puis diffusion des
    // porteurs (rares : Champion et/ou boss) — deux passes courtes en dist²,
    // zéro allocation. Le boost se lit sur `spd` ; le cercle est CUIT (main.js).
    for (const e of this.enemies) if (e.auraB !== 1) e.auraB = 1;
    for (const e of this.enemies) {
      if (!e.aAura || e.dead) continue;
      for (const o of this.enemies) {
        if (o === e || o.dead || o.auraB > 1) continue; // déjà boosté : stop
        const dx = o.x - e.x, dy = o.y - e.y;
        if (dx * dx + dy * dy <= AURA_R * AURA_R) o.auraB = AURA_MUL;
      }
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) continue; // déjà marqué mort : la compaction de main.js moissonne

      // Q1 (v0.49.4) — LE FILET DES PV À ZÉRO (journal : « sentinelle hp: 0 »
      // VIVANTE, vague 15) : un chemin de dégâts a pu retirer les PV sans
      // déclencher la mort. Le filet passe par LE MÊME chemin que les morts
      // normales de main.js (e.dead + onEnemyKilled — crochet `onKill`,
      // câblé côté main) ; PAS de double appel : la garde `e.dead` au-dessus
      // et le drapeau posé ici n'ouvrent qu'UNE porte. Les boss au filet :
      // c'est le filet ANTI-FANTÔME ci-dessus (eux seuls).
      if (!e.dead && e.hp <= 0 && !e.isBoss) { e.dead = true; this.onKill?.(e); }

      if (e.y < -90) e.y = -90; // X16c : plus rien ne pousse un ennemi HORS DE PORTÉE — la vague se finit TOUJOURS

      // X16k LE CONTRÔLE EST UNE JAUGE (GEL · STASE · CHAMP DE GRAVITÉ) :
      // `frost` FONDT de FROST.MELT/s après FROST.DELAY sans gel frais ; le
      // TEMPS LOCAL de l'ennemi (déplacement, tirs et patterns compris) vaut
      // 1 − MUL × frost — JAMAIS sous le plancher : il bouge TOUJOURS. Le
      // boss garde le plancher 70 % de X16j (son immunité de 4 s est MORTE).
      // Le champ de gravité (carte) se superpose multiplicativement dans son rayon.
      if (e.staseT > 0) e.staseT -= dt; // C2 : le voile glacé (STA1) s'efface après 1,2 s
      if (e.frostT < FROST.DELAY) e.frostT += dt;
      else if (e.frost > 0) {
        e.frost = Math.max(0, e.frost - FROST.MELT * dt);
        if (e.frost === 0) e.frostT = FROST.DELAY; // sèche : plus rien à fondre
      }
      const ck0 = e.isBoss
        ? Math.max(1 - FROST.BOSS_MUL * e.frost, FROST.BOSS_MIN)
        : Math.max(1 - FROST.MUL * e.frost, FROST.MIN);
      let ck = ck0;
      if (this.gravR > 0) {
        const gx = e.x - this.playerX;
        const gy = e.y - this.playerY;
        if (gx * gx + gy * gy < this.gravR * this.gravR) ck *= this.gravF;
      }

      // X7d — FILET : un ck fêlé (NaN/undefined — un champ de contrôle manqué)
      // ne doit JAMAIS partir multiplié dans dt : le temps local retombe à 1.
      if (!Number.isFinite(ck)) ck = 1;
      e.fCk = ck; // X16k : le temps local APPLIQUÉ — la sonde du banc le lit
      // X13c : le boss reçoit AUSSI la hauteur du vaisseau (ses signatures
      // visent le point VERROUILLÉ — NUÉE, SOUFFLE, TOILE). Les ennemis
      // l'ignorent (trois arguments — le quatrième tombe dans le vide).
      e.update(dt * ck, this.speedScale, this.playerX, this.playerY);

      // X16k — TOUTE LA COQUE DANS L'AIRE : une fois entré, plus AUCUN ennemi
      // (vague,Escortes, élites larges, boss qui glisse…) ne déborde
      // horizontalement — x reste entre w/2 + 6 et W − w/2 − 6. Les entrées
      // LATÉRALES gardent leur trajectoire d'ARRIVÉE (enterT), puis sont
      // ramenées dans l'aire en 0,5 s AU PLUS ; le bot comme le joueur
      // peuvent dès lors TOUCHER tout ennemi visible.
      const hw = e.t.w / 2 + 6; // la demi-coque + sa marge (règle X16k)
      if (e.x < hw || e.x > W - hw) {
        const tx = e.x < hw ? hw : W - hw;
        if (e.enterT > 0) { // tracé d'ARRIVÉE : le rappel se PAIE sur enterT
          e.enterT -= dt;
          e.x += Math.sign(tx - e.x) * (Math.abs(tx - e.x) / Math.max(e.enterT, 1e-3)) * dt;
          if (Math.abs(e.x - tx) <= 0.75) e.sideDir = 0; // arrivé : la traversée s'arrête
        } else { e.x = tx; e.sideDir = 0; } // filet : jamais hors de l'aire
      } else if (e.enterT > 0) e.enterT -= dt; // déjà dans l'aire : l'horloge tombe

      if (e.isBoss) {
        // Draine les tirs et le couvain du boss ; il n'atterrit jamais.
        for (const s of e.shots) this.onShot?.(s);
        e.shots.length = 0;
        // T4 : le couvain porte SON type (shard ou nuée — Matriarcha ph2+).
        // BX2 : il peut naître ÉLITE — les œufs éclos de la Matriarcha portent
        // `rarity` ; la table RARITIES paie ici (PV × hpMul, comme spawnAt).
        for (const m of e.minions) {
          const en = makeEnemy(m.t ?? 'shard', clampX(m.x), m.y);
          // BX2 : RESYNCHRO maxHp — init le laisse à t.hp (seul spawnAt le
          // réécrit) ; sans ça les œufs ÉLITES ont hp > maxHp et toute lecture
          // (pastilles, barre) est fausse. La courbe k(vague)/evtHp de spawnAt
          // manque ici — acceptable pour un minion né EN VOL sous le boss.
          if (m.rarity && RARITIES[m.rarity]) { en.rarity = m.rarity; en.hp *= RARITIES[m.rarity].hpMul; }
          en.maxHp = en.hp;
          this.enemies.push(en);
        }
        e.minions.length = 0;
        // X13c LES ESCORTES : la DEMANDE du boss entre par le HAUT — même pool,
        // mêmes marqueurs ▼, mêmes PV et butin de vague (spawnAt). Le boss ne
        // fait que SONNER ; c'est ICI que l'escouade naît en formation.
        if (e.escortPend > 0) { this._spawnEscorts(e); e.escortPend = 0; }
        continue;
      }

      if (e.t.behavior === 'boids') this._boid(e, dt); // volée via la grille

      // X9a-bis : LA VAGUE SE TERMINE TOUJOURS — posté dans la moitié haute
      // (hors de portée du plomb) ET muet depuis STALL_T s, l'ennemi se FAIT
      // DESCENDRE jusqu'à la ligne d'atterrissage : fini les SENTINELLES et
      // RUCHES éternelles qui figent la vague (le banc comme le joueur).
      if (e.stalled) e.y += STALL_SPEED * dt;
      else if (e.y < H * STALL_ZONE && e.hurtT >= 2) {
        e.stallT += dt;
        if (e.stallT >= STALL_T) e.stalled = true; // la patience est épuisée
      } else e.stallT = 0;                          // riposté ou redescendu : pardon

      // X2c LA RUCHE : sa ponte est mûre — les NUÉEs naissent ICI (le pool
      // d'ennemis vit côté manager ; addAt recycle, zéro allocation). La nuée
      // sort par le bas de la ruche et rejoint le banc.
      if (e.pend > 0) {
        const n = e.pend; // compteur DRAINÉ ici (copie : addAt peut pusher)
        for (let k = 0; k < n; k++) this.addAt('nuue', e.x + (k - 1) * 26, e.y + e.t.h / 2 + 8);
        e.pend = 0;
      }

      // X2d LE MINEUR : son `mineDrop` est drainé ICI — la mine part dans le
      // POOL pré-alloué du gestionnaire (dropMine recycle un slot, zéro new).
      if (e.mineDrop > 0) { this.dropMine(e.x, e.y + e.t.h / 2 + 6); e.mineDrop = 0; }

      // X3b INVOCATEUR : ses 2 shards naissent ICI (drainage `invocDrop`,
      // même école que la ruche — addAt recycle, zéro allocation).
      if (e.invocDrop > 0) {
        const n = e.invocDrop; // compteur DRAINÉ ici (copie : addAt peut pusher)
        for (let k = 0; k < n; k++) this.addAt('shard', e.x + (k ? 15 : -15), e.y + e.t.h / 2 + 6);
        e.invocDrop = 0;
      }

      // X2d LE COLOSSE : ses salves pré-calculées partent en tirs ennemis
      // (même drainage que le boss : onShot, plus de splice ni d'allocation).
      if (e.shots.length) { for (const s of e.shots) this.onShot?.(s); e.shots.length = 0; }

      // COMÈTE : sortie de traverse → elle file dans le noir (sans pénalité,
      // c'était un régal à grazer ; la tuer rapporte). e.dead marque, la
      // compaction de main.js recycle — plus de splice en pleine boucle.
      if (e.t.behavior === 'cross' && (e.x < -70 || e.x > W + 70)) {
        e.dead = true;
        continue;
      }

      // X16g : L'ENTRÉE LATÉRALE qui A TERMINÉ sa traversée sort par le bord
      // opposé — sans pénalité, comme la comète : c'était un TRAJET.
      if (e.sideDir && (e.x < -46 || e.x > W + 46)) {
        e.dead = true;
        continue;
      }

      // LANCIER (X2b) : la charge qui SORT de l'écran file dans le noir —
      // sans pénalité, comme la comète. Il ne revient JAMAIS (charge unique).
      if (e.t.behavior === 'charge' && e.chState >= 3 &&
          (e.x < -70 || e.x > W + 70 || e.y > H + 60)) {
        e.dead = true;
        continue;
      }

      // Riposte des tireurs (tank, tourelle) : X13a — SEULS les ennemis DANS
      // l'aire visible tirent (y entre 0 et 70 % de la hauteur) : plus d'orbe
      // partie du vide sous le HUD, ni depuis la bande d'entrée.
      if (e.t.fireIn && e.y > 40 && e.y < H * 0.7) {
        e.fireT -= dt;
        if (e.fireT <= 0) {
          const [a, b] = e.t.fireIn;
          // X1 : plus nerveux à chaque vague · X10a VOLATILE : le REPOS tombe
          // à ×0,6 — la horde enchaîne ses salves (ses orbes aussi).
          e.fireT = (a + Math.random() * (b - a)) / this.fireRateMul * e.restMul;
          // X16g — LE RÔLE DU TIREUR, tiré UNE FOIS par ennemi (au premier
          // tir) : 40 % visent le joueur ACTUEL, 15 % (vague ≥ 10) sa position
          // anticipée de 0,4 s ; les autres tirent DROIT comme aujourd'hui.
          // Le liseré rouge de leurs orbes (main.js onFire) les DIT.
          if (!e.aimRolled) {
            e.aimRolled = true;
            const r = Math.random();
            e.aim = r < X16G_AIM_P ? 'c'
              : (r < X16G_AIM_P + X16G_LEAD_P && this.wave >= X16G_LEAD_WAVE) ? 'l'
              : '';
          }
          this.onFire?.(e, e.x, e.y + e.t.h / 2 + 4);
        }
      }

      if (e.y > H - 24) { // a atteint la ligne de survol → atterrissage
        e.dead = true;
        this.onLand?.(e);
      }
    }

    this._processChains(); // B : la réaction en chaîne des NUÉEs (≤ 40 maillons)

    // X2d LES MINES : la fuse brûle (clignotement qui ACCÉLÈRE via `ph`), la
    // mine COULE doucement, puis EXPLOSE en anneau (onMineBurst — les 8 tirs
    // lents sont fabriqués côté main.js). Hors écran sans fuse épuisée : rien.
    const ms = this.mines;
    for (let i = 0; i < ms.length; i++) {
      const m = ms[i];
      if (!m.live) continue;
      m.y += MINE_SINK * dt; // la fenêtre de tir se Lit : elle descend
      m.t -= dt;
      m.ph += dt * (6 + (1 - Math.max(0, m.t) / (m.t0 || MINE_T)) * 26); // battement rapide
      if (m.t <= 0 || m.y > H + 24) {
        m.live = false;
        if (m.t <= 0) this.onMineBurst?.(m.x, m.y); // seule la fuse explose VRAIMENT
      }
    }
  }

  /** X13c — FAÎTRE NAÎTRE UNE ESCORTE : la demande du boss (escortPend) devient
   *  une escouade de 6 à 10 ennemis DU SECTEUR (pickType — le pool de la vague,
   *  donc les types débloqués de l'étage) qui entre par le HAUT EN FORMATION
   *  (marqueurs ▼ comme toute vague). Ils descendent Comme des ennemis : le
   *  bas de l'écran leur coûte une vie (onLand), l'or et le mana coulent. */
  _spawnEscorts(b) {
    const E = ESCORTE.perBoss[b.kind] ?? ESCORTE.def;
    const n = b.escortPend || (E.n0 + ((Math.random() * (E.n1 - E.n0 + 1)) | 0));
    const form = FORMATIONS.find((f) => f.id === E.form) ?? FORMATIONS[0];
    for (let k = 0; k < n; k++) {
      const type = this.pickType();
      if (type === 'comete') { this._spawnComete(type); continue; } // traverse : hors formation — le type TIRÉ du pool est GARDÉ (X29)
      const p = form.fn(k, n); // { x, d } — le retard d'entrée (l'escouade se LIT)
      const e = this.spawnAt(type, clampX(p.x), ENTRY.Y, p.d);
      e.escort = true; // le mana par escorte (main.js) — le reste EST la vague
    }
    this.escortN += n; // …le compteur du banc/sonde les compte toutes
  }

  /** X16c LE SAUT HYPERESPACE : un groupe (3 à 5 — ou TOUT ce qui reste en
   *  urgence) arrive dans les 30 % SUPÉRIEURS de l'aire, x à ≥ JUMP.edge des
   *  bords. L'ANNONCE tient JUMP.dur s (main.js dessine l'anneau blanc-bleu
   *  + les traits convergents) ; à l'arrivée : flash, whoosh, secousse — et
   *  les ennemis ne sont PAS invulnérables. */
  _hyperJump(urgent) {
    const top = H * JUMP.topF; // les 30 % supérieurs reçoivent le saut
    const jx = () => JUMP.edge + Math.random() * (W - 2 * JUMP.edge);
    const jy = () => 46 + Math.random() * (top - 70);
    const groups = [];          // ≤ 4 anneaux par saut — lisibles
    if (urgent) { // 1 · les survivants HORS ÉCRAN retombent dans l'aire
      const moves = [];
      for (const e of this.enemies) {
        if (moves.length >= 20) break;
        if (e.dead || e.isBoss) continue;
        const on = e.y > -10 && e.y < H + 10 && e.x > -10 && e.x < W + 10;
        if (!on) moves.push(e);
      }
      for (let i = 0; i < moves.length && groups.length < 4; i += 5)
        groups.push({ x: jx(), y: jy(), acts: moves.slice(i, i + 5).map((e) => ({ e })) });
    }
    // 2 · les EN ATTENTE (salves puis renforts) naissent par le saut —
    //     un groupe de 3 à 5 (le saut prévu), jusqu'à 10 en urgence.
    const want = urgent ? 10 : 3 + ((Math.random() * 3) | 0);
    const pend = Math.min(this.salveLeft + this.reinforts, want);
    if (pend > 0 && groups.length < 5) {
      const acts = [];
      for (let k = 0; k < pend; k++) {
        const type = this.pickType();
        acts.push({ type: type === 'comete' ? 'drifter' : type }); // la comète traverse : hors saut
      }
      if (this.salveLeft >= pend) this.salveLeft -= pend;
      else { const rest = pend - this.salveLeft; this.salveLeft = 0; this.reinforts -= rest; }
      while (groups.length < 4 && acts.length) groups.push({ x: jx(), y: jy(), acts: acts.splice(0, 5) });
    }
    for (const g of groups) this.jumpQ.push({ x: g.x, y: g.y, t: JUMP.dur, dur: JUMP.dur, acts: g.acts });
  }

  spawnWave() {
    // X23b SONDE « ÉCRAN VIDE » : l'ÉTAT DU CHAMP au spawn de chaque vague
    // ([vague, restants vivants + en file]) — la sonde `sch` le lit : une
    // transition SAINNE entre sur un champ À ZÉRO (plus de chevauchement X23).
    // X23b-BIS : SEULEMENT aux NOUVELLES vagues — les RELANCES du FARM (la
    // même vague rejouée en boucle, cooldown 0,9 s) ne sont PAS des
    // transitions : leur champ n'est pas vide PAR CONCEPTION (la boucle se
    // relance avant que la file précédente soit morte — mesuré : [20,130] en
    // vague 20). Le journal porte le PREMIER spawn de chaque vague : la sonde
    // lit « écran vide avant la SUIVANTE », pas « avant chaque relance ».
    if (this.wave !== this.chkWave && this.spawnChk.length < 500) {
      this.spawnChk.push([this.wave, this.enemies.length + this.salveLeft + this.reinforts]);
      this.chkWave = this.wave;
    }
    this.onWave?.(this.wave); // jingle de bannière (main.js) — vagues & boss
    this._setWaveScalars();   // X1 : cadence & vitesse des tirs de la vague
    if (this.evtSur) this.fireRateMul *= 1.3; // F2 SURCHARGE : « eux aussi ont du répondant » — la cadence ennemie monte ×1,3
    this.reinforts = 0;       // (les paliers boss n'ont pas de renforts)
    // X13d : la moyenne TTK de la vague QUI TOMBE s'archive ICI — le banc lit
    // `ttPrev` (sonde `kt`) à chaque changement de vague.
    this.ttPrev = this.ttN > 0 ? +(this.ttSum / this.ttN).toFixed(2) : -1;
    this.ttSum = 0; this.ttN = 0;

    // X16f-bis — LE RÉGULATEUR : la MÉDIANE des TTK SOUS FEU de la vague qui
    // TOMBE (si ≥ 8 morts, sinon on ne change RIEN) règle REGUL.k — cible
    // ufTtkTarget(vague) — DIF2b : 4,0 s plats jusqu'à la vague 15, puis rampe
    // linéaire vers 6,0 s à la vague 40 (plateau) — plancher 1 : la table fixe
    // (realDps) reste le
    // PLANCHER — arrêter de tirer ne rend jamais les ennemis plus faibles que
    // la table. Formule EXACTE du brief : k ×= clamp(T/med ; 0,75 ; up) — et
    // LA BORNE HAUTE MESURÉE EST 1,35 (quatre sondes) : un cap plus haut fait
    // un SPIKE (la médiane croît ∝ k^≈2,1 — splash/chevauchement) qui déborde
    // les vagues 8/15 et TRAÎNE en debounce (×0,75/vague : sonde #3 — 12,25 /
    // 15,15 s ; sonde #5 — 8,92 / 11,87 s après un pic ×11), là où le régime
    // doux seul a tenu les deux dans la bande (sonde #1 : 5,85 / 4,83 s ✓).
    // LA VAGUE 3 RESTE HORS BANDE PAR CONSTRUCTION (murmure : realDps(3) ≈ 2,5 k
    // — ring DILUÉ par les vagues 1-2 rapides — contre un burst déjà 8-20 k :
    // il faudrait k ≈ 40+, et l'entrée au carré prouvée UTILE nulle à deux
    // caps — 1,54 s à 6/pas, 1,77 s à 12/pas, soit du BRUIT). La DESCENTE à
    // 0,75 : pas de yo-yo. La sonde `um` porte la médiane archivée.
    // P1 : LA BORNE HAUTE 1,35 EST MORTE — la montée passe en √ (elle ne
    // compense que LA MOITIÉ de l'écart, plafond +15 %) et un PLAFOND PAR
    // VAGUE (k ≤ 1 + 0,12 × (vague − 1)) prend sa place : avant, tout gain de
    // dégâts du joueur était rattrapé en 2-3 vagues par la vie des ennemis —
    // il ne SENTAIT JAMAIS sa progression. La cible passe aussi à 4 s
    // (UF_TTK_TARGET). DIF2b : cette cible PLATE devient ufTtkTarget(vague) —
    // 4,0 s à la vague 15 puis rampe vers 6,0 s à la 40 (plateau ensuite).
    // INTERDIT DU BRIEF : rien n'est réglé pour le bot des
    // bancs — la loi tient pour le JOUEUR. Voir le bloc ci-dessous.
    this.ufMed = -1;
    if (this.ufList.length >= 8) {
      const s = this.ufList.slice().sort((a, b) => a - b);
      const med = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
      if (med > 0) {
        this.ufMed = +med.toFixed(2);
        // P1 — LE RÉGULATEUR ADOUCI : MONTÉE = clamp(√ratio ; 0,8 ; 1,15) — la
        // moitié de l'écart (√ = pas géométrique qui rattrape la moitié en log) ;
        // PLAFOND k ≤ 1 + 0,12 × (vague − 1) : la progression du joueur ne peut
        // plus être avalée. Sonde `rk`. MONTÉE INCHANGÉE en DIF1.
        // DIF1 (v0.49.14) — LE RÉGULATEUR LIBÉRÉ : DESCENTE = clamp(ratio ; 0,6 ;
        // 1) (−40 %/vague) quand la médiane dépasse 1,5 × la cible, sinon
        // clamp(ratio ; 0,8 ; 1) comme avant · PLANCHER H1 (0,4) → **0,05** :
        // il collait au plancher dès la vague 21 et ne compensait plus RIEN
        // (le gap de difficulté du joueur entre 23 et 28).
        const target = ufTtkTarget(this.wave); // DIF2b : la cible suit LA VAGUE (4 s → 6,0 s à 40)
        const ratio = target / med;
        const step = med < target
          ? Math.min(1.15, Math.max(0.8, Math.sqrt(ratio)))
          : (med > 1.5 * target ? Math.min(1, Math.max(0.6, ratio))
                                : Math.min(1, Math.max(0.8, ratio)));
        REGUL.k = Math.min(Math.max(0.05, REGUL.k * step), 1 + 0.12 * (this.wave - 1));
      }
    }
    this.ufList.length = 0; // la vague a payé sa médiane — la liste repart vierge

    // DIF1 — LE RATTRAPAGE D'OFFICE : la vague qui est tombée a DURÉ > 120 s de
    // jeu HORS BOSS (réglé au passage de vague, drapeau `regulFast`) → LA VAGUE
    // SUIVANTE applique k × 0,7 d'office — que la médiane TTK ait payé ou non
    // (elle est faussée quand peu d'ennemis sont morts).
    if (this.regulFast) { this.regulFast = false; REGUL.k = Math.max(0.05, REGUL.k * 0.7); }
    this.waveClock = 0; // DIF1 : le chrono de la SUIVANTE vague repart À SON SPAWN

    // X3.1 CHAMPION : tiré ICI, UN PAR VAGUE au plus — 35 % de chance dès la
    // vague 12. Il vole le prochain spawn ORDINAIRE qui passe (formation ou
    // renfort) ; les vagues de boss n'ont pas de spawn, le pend ne sert à rien.
    this.champPend = (this.wave >= RARITIES[3].from && Math.random() < RARITIES[3].chance) ? 1 : 0;

    // Palier boss : une vague 100 % boss (la Matriarcha ajoute son couvain en jeu).
    // X9a : L'ARCHITECTE est un boss-JALON — CHAQUE vague %16 (une fois par
    // ÉTAGE), le trio se relaie entre : la run n'a PLUS DE FIN (courbe ×1,13
    // par vague au-delà de 16 —dedans le Boss, table en tête de fichier).
    // La vague de FARM (chrono expiré) passe : c'est une vague NORMALE.
    if (!this.farmMode && (this.wave % BOSS_EVERY === 0 || this.wave % FINAL_WAVE === 0)) {
      // X23b — LA GARDE : JAMAIS de nouveau Boss si un boss VIVANT est déjà
      // dans this.enemies (UN SEUL BOSS À LA FOIS, TOUJOURS). Les « boss
      // dupliqués » venaient d'un second spawnWave sur la vague de palier
      // (chevauchement X23 / double fin de vague) : un 2e Boss était poussé
      // pendant que l'ancien RESTAIT dans la liste. Les copies « fantômes »
      // de l'Hydre (têtes/sous-pièces) ne sont PAS des entités isBoss — une
      // seule entité par siège, ici.
      const bossLive = this.enemies.some((e) => e.isBoss && !e.dead);
      if (!bossLive) {
        this.boss = new Boss(this.wave); // X1 : VIE FIXE — le build ne décide plus rien
        // X16c-bis — LE FILET ANTI-MUR : après 2 chronos ratés DE SUITE sur CE
        // boss, chaque échec supplémentaire le rend −25 % de PV plus MOELLE
        // (plafond −75 %) — compté par main.js (bossTimeout). Plus de mur infini.
        const bf = this.bossFailN | 0;
        if (bf > 2) { const wmul = 1 - 0.25 * Math.min(3, bf - 2); this.boss.maxHp = Math.round(this.boss.maxHp * wmul); this.boss.hp = this.boss.maxHp; }
        // X27 : plus d'AFFIXE au boss — SES TRAITS se tirent AU SPAWN dans son
        // constructeur (boss.js) : l'étage décide du nombre, `&btrait=` les force.
        this.enemies.push(this.boss);
      }
      this.salveLeft = 0; // X13c : les vagues de boss n'ont NI renforts NI SALVES
      return; // (les vagues de boss n'ont NI renforts NI COLOSSE)
    }

    // X2d LE MINI-BOSS COLOSSE : vagues 8, 13, 18 puis toutes les 5 (le ≡3
    // mod 5 ne retombe JAMAIS sur un palier boss — %BOSS_EVERY vient de
    // retourner). Il tombe au MILIEU de la vague (COLOSSE_AT s après l'envoi).
    this.colossePend = (this.wave >= COLOSSE_FIRST &&
      (this.wave - COLOSSE_FIRST) % COLOSSE_EVERY === 0) ? COLOSSE_AT : 0;

    // X13e CHALEUR « CHAMP DE MINES » : DEUX BANDES annoncées par vague — des
    // mines à longue fuse qui pulsent un anneau de tirs lents (onMineBurst).
    // Le CONTACT coque × mine se paie côté main.js (combo à 0 + recul + ●).
    if (RUN_HEAT.mines) {
      for (let k = 0; k < 2; k++) {
        const by = H * (0.3 + 0.2 * k); // deux hauteur de bande — lisibles, esquivables
        for (let i = 0; i < 8; i++) this.dropMine(W * (0.1 + (0.8 * i) / 7), by, MINE_BAND_T);
      }
    }

    // B : la densité se DÉDUIT de la masse (X13d — N(w) ≈ 16 × MUR, cap 150).
    // R3b : VAGUE DE RÉCOLTE (1 vague sur 6, jamais collée à un boss — T3) :
    // le DOUBLE des ennemis, mais FRAGILES (hp ×0.55 dans spawnAt) et plus
    // riches en points (main.js). T3 : la taille CROÎT toujours — si un build
    // écrase tout, c'est la résistance (HP) qui monte, pas les drops.
    this.harvest = isHarvestWave(this.wave);
    // X5a DÉFI : la promesse de la porte — +40 % d'ennemis et 1 RARE GARANTI
    // pour CETTE vague (le pend rare sera volé par le prochain spawn ordinaire).
    // X13d : la taille suit waveSizeOf — N(w) = masse ÷ part minimale
    // (≈ 16 × MUR, cap WAVE_N_MAX). X23 : au-delà d'ONSCREEN_MAX, le reste
    // entre AU FIL DES MORTS (stream immédiat — plus de salves à minuterie).
    let size = waveSizeOf(this.wave);
    if (this.wave >= DIF2_DENSITY_FROM) size = Math.round(size * 1.15); // DIF2b — DENSITÉ ×1,15 dès la vague 20
    if (this.evtEssaim) size = 150; // F2 ESSAIM GÉANT : ~150 nuées AU LIEU du contenu normal — ONSCREEN_MAX tient le flux (le reste entre au fil des morts)
    if (RUN_HEAT.dense) size = Math.round(size * 1.25); // X6a ESSAIM DENSE : +25 % d'ennemis
    if (this.defiPend > 0) { this.defiPend = 0; this.rarePend = 1; size = Math.round(size * 1.4); }
    this.waveSize = Math.min(this.harvest ? size * 2 : size, WAVE_N_MAX);

    // Une FORMATION parmi celles débloquées (table data-driven plus haut) :
    // la vague arrive avec une silhouette. `from` croissant → les vagues
    // autorisées sont toujours un préfixe du tableau : tirage uniforme.
    let unlocked = 0; // les formations débloquées à la vague courante…
    for (const f of FORMATIONS) if (this.wave >= f.from) unlocked++;
    if (!unlocked) unlocked = 1; // filet : la cascade (from: 1) est toujours due
    const form = FORMATIONS[(Math.random() * unlocked) | 0];

    // X23 UNE SEULE ARRIVÉE : toute la vague entre en ≈ 3 s — répartie en
    // 2-3 GROUPES très rapprochés (markT télégraphe chaque groupe ; les
    // formations gardent leur silhouette). Au-delà d'ONSCREEN_MAX, le reste
    // attend sa place : il entre AU FIL DES MORTS (update() — porte immédiate).
    const per = Math.min(this.waveSize, ONSCREEN_MAX);
    const groups = per > 34 ? 3 : per > 12 ? 2 : 1;
    const gSize = Math.ceil(per / groups);
    for (let i = 0; i < per; i++) {
      const g = Math.min(groups - 1, (i / gSize) | 0);
      const type = this.pickType();
      if (type === 'comete') { this.spawnRandom(g * WAVE_GROUP_STEP); continue; } // traverse par le côté : hors formation
      if (this._sideEntry(type)) continue; // X16g/G1 : 12,5 % entrent par les CÔTÉS (bande haute)
      const p = form.fn(i, per); // X9d : { x, d } — le retard d'entrée
      this.spawnAt(type, clampX(p.x), ENTRY.Y, p.d + g * WAVE_GROUP_STEP);
    }
    this.salveLeft = this.waveSize - per; // 0 dès que l'écran suffit
    this.salveForm = form;
    this.salvePer = Math.max(8, Math.round(per / 3)); // X23 : paquets de STREAM — l'écran se repréplit dès chaque mort

    // X13d : PLUS DE RENFORTS — les SALVES tiennent SEULES le débit (la masse
    // est calibrée en SECONDES de nettoyage : empiler des paquets au-delà
    // d'ONSCREEN_MAX n'aurait rien ajouté). Le mécanisme dort (budget nul,
    // coût zéro en boucle) — il redeviendra utile si une phase le redemande.
    this.reinforts = 0;
    this.reinfortT = 1.6 + Math.random(); // premier paquet échelonné

    // X16c LES SAUTS HYPERESPACE PRÉVUS : à partir de la vague 8, UN saut par
    // vague ramène un groupe de 3 à 5 ennemis PRIS SUR LES RENFORTS (deux dès
    // la vague 30). Le comblement (vis < 6) et le saut d'URGENCE (vis = 0 —
    // plus bas dans update()) complètent : la vague n'est PLUS JAMAIS vide.
    this.jumpBudget = this.wave >= 30 ? 2 : this.wave >= 8 ? 1 : 0;
    this.jumpT = 14 + Math.random() * 22; // le saut prévu tombe en cours de vague

    // T1 : BUDGET DE LOOT — les UNITÉS attendues de la vague (la jauge s'en
    // sert : seuil = budget / cible ; main.js). Espérance pondérée du pool
    // (unités par type) + RARETÉS (table RARITIES : Magique ×3, Rare ×8 —
    // tirées PAR spawn), sur la taille + les renforts. X3 : le CHAMPION est UN
    // par vague — son ×15 s'ajoute au budget BRUT, pas à la moyenne par ennemi.
    const nuee = LOOT_UNITS.nuue; // 0,25 — la chaîne paiera le reste
    let avg = 0; // unités moyennes par ennemi ORDINAIRE
    for (const [name, t] of this.typePool) avg += (t.spawnWeight / this.typeTotal) * (name === 'nuue' ? nuee : 1);
    const [pM, pR] = eliteSplit(this.wave); // X13c : LA MÊME table que _rollRarity
    avg = avg * (1 - pM - pR) + pM * RARITIES[1].loot + pR * RARITIES[2].loot;
    let budget = (this.waveSize + this.reinforts) * avg * (this.harvest ? LOOT_UNITS.harvest : 1);
    if (this.wave >= RARITIES[3].from) budget += RARITIES[3].chance * RARITIES[3].loot; // CHAMPION : espérance 0,35/vague
    this.lootExpected = budget;
  }

  /** Vrai pendant une transition de vague (compte à rebours en cours).
   *  X23b : le chevauchement est MORT — la bannière « VAGUE n » annonce
   *  L'ENTRÉE EN BLOC d'une vague qui commence sur un écran VIDE (le souffle
   *  de main.js et l'aimant d'or viennent juste avant). */
  get showBanner() {
    return this.cooldown > 0;
  }
}

/** X2c — DESSINE les liens d'énergie du tisseur : lignes violettes #b06cff
 *  qui ONDULENT (sinus perpendiculaire, phase propre à chaque lien — le
 *  réseau vibre sans jamais allouer). Appelée SOUS les coques (main.js) :
 *  le maillage reste une annonce, la silhouette commande. Segments fixes. */
export function drawLinks(ctx, swarm) {
  const n = swarm.linkN;
  if (!n) return;
  const t = swarm.clock;
  ctx.strokeStyle = '#b06cff'; // le violet du TISSEUR — une couleur, une famille
  ctx.lineWidth = 2;
  for (let i = 0; i < n; i++) {
    const ln = swarm.links[i];
    if (!ln.a || !ln.b || ln.a.dead || ln.b.dead) continue; // lien rompu : on saute
    const ax = ln.a.x, ay = ln.a.y;
    const dx = ln.b.x - ax, dy = ln.b.y - ay;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len; // normale : l'onde part de travers
    const SEG = 6;                       // segments FIXES — zéro allocation
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    for (let s = 1; s < SEG; s++) {
      const f = s / SEG; // l'onde est ANCRÉE aux deux nœuds (sin(πf) s'annule aux bords)
      const off = Math.sin(f * 6.283 + t * 5 + i) * 7 * Math.sin(f * Math.PI);
      ctx.lineTo(ax + dx * f + nx * off, ay + dy * f + ny * off);
    }
    ctx.lineTo(ln.b.x, ln.b.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** X2d — DESSINE les mines du MINEUR : cercle à 6 pointes (la même empreinte
 *  que la coque) qui CLIGNOTE de plus en plus vite — `ph` est piloté par le
 *  SwarmManager, ici on ne fait que LIRE. Trait vif sans flou : la fuse se
 *  lit, le halo viendrait salira l'annonce. Zéro allocation par frame. */
export function drawMines(ctx, swarm) {
  const ms = swarm.mines;
  ctx.strokeStyle = '#aaff33'; // la famille du MINEUR — une couleur
  ctx.lineWidth = 2;
  for (let i = 0; i < ms.length; i++) {
    const m = ms[i];
    if (!m.live) continue; // le pool est petit (16) : la boucle nue suffit
    ctx.globalAlpha = 0.3 + 0.6 * (0.5 + 0.5 * Math.sin(m.ph)); // la fuse clignote
    ctx.beginPath();
    ctx.arc(m.x, m.y, 7, 0, Math.PI * 2); // corps rond…
    ctx.stroke();
    for (let k = 0; k < 6; k++) {         // …et ses 6 pointes
      const a = (Math.PI / 3) * k;
      ctx.beginPath();
      ctx.moveTo(m.x + Math.cos(a) * 7, m.y + Math.sin(a) * 7);
      ctx.lineTo(m.x + Math.cos(a) * 12, m.y + Math.sin(a) * 12);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}
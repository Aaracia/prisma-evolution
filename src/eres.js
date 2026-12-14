// ——— X18b (v0.26.0) : LES VAISSEAUX DEVIENNENT RÉALISTES AU FIL DES VAGUES ——
// LA PROGRESSION est DATA-DRIVEN ici : une table (PROGRESSION), une fonction
// (realismOf), un mélange de deux étapes CUIT au début de chaque vague dans des
// canvases RÉUTILISÉS (pool borné au préchauffage — « canvas run +0 » intact).
// La boucle de jeu ne dessine qu'UNE image par vaisseau ; tant qu'une image
// n'est pas prête, le néon actuel parle (jamais d'écran vide).
//
// Les images viennent de assets/vaisseaux/ (sprites-claude) : <id>-<d>.png avec
// d ∈ {2.00, 3.00, 4.00} — STEP1 : TROIS ANCRES (holo/métal/réel), décision DA
// du 13/12 (d=2 hologramme filaire, d=4 réaliste détaillé) + DEC1 : decor-ere<1…4>.png — UN DÉCOR 600×800 PAR
// ÈRE (néon · holo · semi-réaliste · photoréaliste), composé pour un
// DÉFILEMENT VERTICAL. WID1 : les décors deviendront 768 × 800 — decorDraw
// dessine le décor CENTRÉ à sa largeur NATIVE (côtés rognés à égalité si
// l'image est plus large que W, étirement « cover » horizontal si elle est
// plus étroite). index.json liste la taille et les étapes de chaque id.
// DEC3 : LE DÉCOR change de règle — plus de mélange continu (DEC2, la double
// exposition) : UN SEUL décor par plage de vagues, et le suivant ARRIVE PAR LE
// HAUT en défilant (jonction à dégradé de 220 px, vitesse × 2) — cf. la
// section « LE DÉCOR » plus bas + background.js.

import { W, H } from './constants.js';
import { ENEMY_TYPES, RARITIES } from './enemies.js'; // les boîtes des coques · l'halo d'affixe
import { BOSS_TYPES, PIECE_FILE, PIECE_COLS, PIECE_BOX } from './boss.js'; // idem pour les boss (t.size) · X26c : PIECE_FILE/PIECE_COLS/PIECE_BOX — les pièces rejoignent la chaîne des coques (pool cuit par étape, 52 px)
import { VAISSEAUX, HULL_SH } from './vaisseaux.js'; // le joueur (HULL_SH × 1,35)
import { PATRON_ORDER } from './patrons.js';        // X18c : les 5 patrons des AILIERS (table sans import — aucun cycle)

// ——— LA TABLE DE PROGRESSION (tout se lit ICI — rien en dur ailleurs) ——
export const PROGRESSION = {
  cycle: 40,        // un CYCLE de 40 vagues : le SAUT QUANTIQUE le scelle (retour ère 1)
  era1: 8,          // vagues 1-8 : ÈRE 1 = le rendu néon actuel — INCHANGÉ
  dMin: 2,          // réalisme minimal (hologramme filaire)
  dMax: 4,          // réalisme maximal (détaillé)
  stepD: 1,         // STEP1 — 3 ancres (holo/métal/réel), décision DA du 13/12 : une ancre = une image
  fade9: 2.0,       // vagues 1-8 → 9 : fondu néon → hologramme (2 s)
  decorMid: 3.0,    // la BORNE holo → réel (main.js : uiEraOfRecord) — DEC1 : le décor est PAR ÈRE, ce seuil ne le pilote plus
  margin: 16,       // marge du canvas cuit (les réacteurs déborderaient sinon)
  scale: 1.35,      // l'image se dessine à ≈ la boîte × 1,35 (réacteurs compris)
};

const CYCLE = PROGRESSION.cycle;
const STEP_N = Math.round((PROGRESSION.dMax - PROGRESSION.dMin) / PROGRESSION.stepD); // 2 — STEP1 : D_STEPS = [2.00, 3.00, 4.00]

/** La position dans le cycle (1…40) : c = ((vague − 1) mod 40) + 1. */
export function cycleOf(wave) { return ((Math.max(1, wave) - 1) % CYCLE) + 1; }

/** SAUT2a — LA POSITION D'ÈRE : min(vague, 40). L'ère NE REBOUCLE PLUS toute
 *  seule tous les 40 vagues — au-delà de 40 SANS sauter, on RESTE À LA
 *  DERNIÈRE ère (d = 4). Seul le saut quantique ramène la DA à zéro. */
function erePosOf(wave) { return Math.min(CYCLE, Math.max(1, wave | 0)); }

/** Le réalisme d d'UNE vague — CONSTANT pendant toute la vague.
 *  Vagues 1-8 → 0 (ÈRE 1 néon) ; puis d = 2 + (c − 9) × 2/31 : de 2,00 à la
 *  vague 9 jusqu'à 4,00 à la vague 40. SAUT2a : c = min(vague, 40) — au-delà
 *  de 40 sans sauter, d RESTE À LA DERNIÈRE ÉTAPE (l'ère ne reboucle plus). */
export function realismOf(wave) {
  const c = erePosOf(wave); // SAUT2a — min(vague, 40) : plus de rebouclage
  if (c <= PROGRESSION.era1) return 0;
  const span = CYCLE - PROGRESSION.era1 - 1; // 31 — le dénominateur du brief
  return PROGRESSION.dMin + (c - PROGRESSION.era1 - 1) * (PROGRESSION.dMax - PROGRESSION.dMin) / span;
}

/** Les DEUX ancres qui encadrent d + le poids exact (STEP1 : d = 2,6 → 0,4 ×
 *  ancre 2.00 + 0,6 × ancre 3.00). À d=4 : l'ancre pleine (borne haute écrasée). */
export function blendOf(d) {
  const x = Math.max(0, (d - PROGRESSION.dMin) / PROGRESSION.stepD);
  const i0 = Math.min(STEP_N - 1, Math.floor(x)); // 0…1 : un « haut » existe toujours
  const f = x - i0;
  return { i0, w0: 1 - f, w1: f };
}

/** La valeur d'ANCRE i (STEP1 : 2.00 / 3.00 / 4.00) et SON fichier — la
 *  convention des noms (formatage à 2 décimales : <id>-2.00.png …). */
export function stepD(i) { return PROGRESSION.dMin + i * PROGRESSION.stepD; }
/** Le fichier d'une étape — INDEX FAISANT FOI PAR ID (X18c : les BOSS avaient
 *  déjà TROIS étapes). STEP1 : la table PAR DÉFAUT porte les TROIS ancres
 *  (2.00 / 3.00 / 4.00) pour TOUS les ids — l'index doit lister ces ancres. */
export function stepFile(id, i) {
  const st = stepsById.get(id);
  return `assets/vaisseaux/${id}-${((st && st[i] != null) ? st[i] : stepD(i)).toFixed(2)}.png`;
}

// ——— LES OPTIONS : le bench (`d=`, `cycle=`) et la pause « GRAPHISMES » ———
// X14e : Node-safe — vaisseaux.js importe CE fichier, et tools/module-check.cjs
// l'importe SANS DOM (le `location` du benchbrowser n'existe pas là) : sans
// garde, TOUT banc Node qui touche la flotte meurt au chargement.
const QS = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
// `d=<valeur>` : FORCE le réalisme (0 = ère 1) — le banc mesure la charge.
const FORCE_D = QS.has('d') ? Math.max(0, parseFloat(QS.get('d')) || 0) : -1;
// `cycle=<vague>` : force la POSITION dans le cycle (la d qui en découle).
const CYCLE_W = QS.has('cycle') ? Math.max(1, parseInt(QS.get('cycle'), 10) || 1) : -1;

let ereOn = true; // « Graphismes » : ÉVOLUTIFS (défaut) · CLASSIQUES = toujours l'ère 1
export function setEreOn(on) { ereOn = !!on; }
export function ereEnabled() { return ereOn; }

/** LA d servie par la vague — force du banc compris (0 = néon). */
export function resolveD(wave) {
  if (!ereOn) return 0;
  let d;
  if (CYCLE_W > 0) d = realismOf(Math.min(CYCLE, CYCLE_W)); // cycleOf(c) = c (c ≤ 40)
  else if (FORCE_D >= 0) d = FORCE_D;                       // d=0 → ère 1
  else d = realismOf(wave);
  return Math.min(PROGRESSION.dMax, Math.max(0, d));
}

/** Le réalisme COURANT (fixé à chaque début de vague — ereOnWave). */
let curWave = 1;
let curD = 0;
let onKey = '';             // X16m : la vague DÉJÀ préparée (erePrebake) — le spawn ne rejoue RIEN
export function ereCurrent() { return { wave: curWave, d: curD, sector: decSector, decorS: decorSectorS }; } // X20 : + le secteur CUIT (sonde) · DEC3 : decorS = l'ère DU BAS posée

/** La FRACTION de pools CUITs pour la vague courante (1 = tout est prêt) —
 *  lue par la sonde : les bancs et captures attendent la cuisson complète. */
export function ereBakedFrac() {
  if (curD <= 0) return 1;
  let n = 0, tot = 0;
  const key = curWaveKey();
  for (const id of allIds()) { if (!hasArt(id)) continue; tot++; if (POOL.get(id)?.key === key) n++; }
  return tot ? n / tot : 1;
}

/** X16m — LA SONDE DE CUISSON : tools/x16m-stall.cjs ATTRIBUE les à-coups du
 *  spawn (compteur de paintInto, ms cumulés, pire image — horodatages seants).
 *  Le coût de la sonde : deux performance.now() par cuisson, jamais un canvas. */
export const ERE_STATS = { bakes: 0, ms: 0, worst: 0, log: [] };
if (typeof window !== 'undefined') window.__ereStats = ERE_STATS;

/** La cuisson MESURÉE — seul appelant de paintInto (bakeAll + la file X16m).
 *  `log` : [instant, ms] par cuisson — l'ATTRIBUTION des à-coups du spawn
 *  (tools/x16m-stall.cjs croise ces horodatages avec les images > 33 ms). */
function paintTimed(p, id) {
  const t0 = performance.now();
  const ok = paintInto(p, id);
  const ms = performance.now() - t0;
  ERE_STATS.bakes++; ERE_STATS.ms += ms;
  if (ms > ERE_STATS.worst) ERE_STATS.worst = ms;
  ERE_STATS.log.push([+t0.toFixed(1), +ms.toFixed(2)]);
  return ok;
}

// ——— LE CHARGEMENT EN TÂCHE DE FOND (jamais les 351 d'un coup) —————————
// Seules les étapes de la vague COURANTE et de la SUIVANTE sont demandées ;
// chaque onload déclenche la cuisson des ids dont les images sont prêtes.
const imgs = new Map();      // fichier → Image (complete && naturalWidth > 0)
const stepsById = new Map(); // id → [étapes] (index.json — data-driven)
let indexDone = false;

const D_STEPS = Array.from({ length: STEP_N + 1 }, (_, i) => stepD(i));

function fetchIndex() {
  fetch('assets/vaisseaux/index.json')
    .then((r) => r.json())
    .then((j) => {
      for (const id in j) stepsById.set(id, Array.isArray(j[id].etapes) ? j[id].etapes : null);
      indexDone = true;
      if (curD > 0) { prepare(curWave); prepare(curWave + 1); } // l'index arrive après un banc qui saute la vague 9
    })
    .catch(() => { indexDone = true; }); // pas d'index : la table D_STEPS suffit
}

/** Un id a-t-il DES IMAGES ? index.json fait foi (les mannequins du STAND n'en
 *  ont pas — sans ce garde, leur demande partirait en 404 pour rien). Index
 *  absent ou vide : on croit TOUT (le néon couvre l'absence). */
function hasArt(id) { return stepsById.size === 0 || stepsById.has(id); }

function ensureImage(file) {
  let im = imgs.get(file);
  if (im) return im;
  im = new Image();
  im.onload = () => queueBake(); // X16m : la cuisson rattrape l'image — par la FILE étagée (ereBakeTick), id par id
  im.src = file;
  imgs.set(file, im);
  return im;
}

function ready(im) { return !!(im && im.complete && im.naturalWidth > 0); }

/** Les étapes d'un id (index.json quand il est lu, sinon la table) — et les
 *  DEUX fichiers dont l'id a besoin à la d courante. */
function stepsOf(id) { return (indexDone && stepsById.get(id)) || D_STEPS; }

/** Prépare la vague `wave` : les étapes de SA d sont demandées en tâche de
 *  fond (la vague SUIVANTE est préparée aussi — le changement sera prêt).
 *  Tant que index.json n'est pas lu, on ATTEND (fetchIndex relance la
 *  préparation) — mieux vaut 1 ms de néon qu'une rafale de 404. */
function prepare(wave) {
  if (!indexDone) return;
  const d = resolveD(wave);
  if (d <= 0) return;
  const b = blendOf(d);
  for (const id of allIds()) {
    if (!hasArt(id)) continue; // mannequins du stand : jamais d'image demandée
    const steps = stepsOf(id);
    if (BOSS_TYPES[id]) { // X18c+STEP1 : TROIS étapes (2.00/3.00/4.00) — les TROIS sont demandées (la plus proche de d parle)
      for (let i = 0; i < steps.length; i++) ensureImage(stepFile(id, i));
      continue;
    }
    const i0 = Math.min(b.i0, steps.length - 2); // l'index borde : jamais hors table
    ensureImage(stepFile(id, i0));
    ensureImage(stepFile(id, i0 + 1));
  }
}

// ——— LES POOLS DE CUISSON (canvas bornés AU PRÉCHAUFFAGE, réutilisés) —————
// « canvas run +0 » : chaque canvas naît ICI UNE FOIS (erePrewarm), les vagues
// suivantes ne font que le REPEINDRE. Zéro canvas, zéro allocation en combat.
const PLAYER_PREFIX = 'joueur-'; // les fichiers du joueur : joueur-fleche-<d>.png
// X18c — LES AILIERS SUIVENT LA MÊME PROGRESSION néon → réaliste que le joueur :
// 5 patrons + le CLONE, en fichier joueur-ailier-<patron>-<d>.png (STEP1 : 3 ancres).
const AILIER_IDS = [...PATRON_ORDER, 'clone'].map((p) => PLAYER_PREFIX + 'ailier-' + p);
const POOL = new Map(); // id de fichier → { S, D, n, wht, red, ghost, key }
// LA LISTE DES IDS est CALCOLÉE À FRAI : le graphe d'imports tourne en cercle
// (vaisseaux ↔ eres ↔ enemies) — au moment où ce module s'évalue, les tables
// voisines peuvent encore être en cours. erePrewarm (après tout le jeu) les a.
let ALL_IDS = null;
function allIds() {
  if (!ALL_IDS) ALL_IDS = [
    ...Object.keys(ENEMY_TYPES),                                 // ennemis (+ mannequins)
    ...Object.keys(BOSS_TYPES),                                  // boss
    ...Object.values(PIECE_FILE),                                // X26c : les 4 PIÈCES des boss — la même chaîne
    ...Object.keys(VAISSEAUX).map((id) => PLAYER_PREFIX + id),   // joueur-<vaisseau>
    ...AILIER_IDS,                                               // X18c : les 5 ailiers + le clone
  ];
  return ALL_IDS;
}

/** Les variantes d'ÉTAT du joueur : l'image REMPLACE le sprite pendant le
 *  geste (Flèche ≥ 50 % · Bélier armé · Ricochet en parade · Essaim en assaut). */
const GESTURE_IDS = {
  fleche: 'joueur-fleche-ailerons-ouverts',   // surrégime ≥ 50 %
  belier: 'joueur-belier-pistons-armes',      // pistons armés
  ricochet: 'joueur-ricochet-anneau-ferme',   // pendant la parade
  essaim: 'joueur-essaim-alveoles-vides',     // pendant l'assaut
};

/** La taille de DESSIN d'un id — la convention du brief : ≈ boîte × 1,35. */
function destOf(id) {
  // X26c : les PIÈCES ont une taille FIXE — 52 px de diamètre à l'écran (« une
  // petite tourelle sur la coque »), jamais la boîte d'un ennemi ni le joueur.
  if (PIECE_FILE && Object.values(PIECE_FILE).includes(id)) return PIECE_BOX;
  const t = ENEMY_TYPES[id];
  if (t) return Math.round(Math.max(t.w, t.h) * PROGRESSION.scale);
  const b = BOSS_TYPES[id];
  if (b) return Math.round(b.size * PROGRESSION.scale);
  // X18c : les AILIERS sont PETITS — un pool borné à la taille du triangle
  // néon actuel (≈ 30×36 px à l'écran), jamais le grand format du joueur.
  if (id.startsWith(PLAYER_PREFIX + 'ailier-')) return 40;
  return Math.round(HULL_SH * PROGRESSION.scale); // joueur & gestes (≈ 113 px)
}

function makePool(id, D, wht, red, ghost) {
  const S = D + PROGRESSION.margin;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S * 2; return c; };
  // X16k — les 3 PALIERS du gel (voile bleu glacier PROPORTIONNEL à la
  // jauge — 6 %/12 %/18 %) : ennemis ET boss seulement — le joueur, ses
  // ailiers et le clone ne gèlent jamais.
  const frosty = !id.startsWith(PLAYER_PREFIX);
  POOL.set(id, { S, D, n: mk(), wht: wht ? mk() : null, red: red ? mk() : null,
    ghost: ghost ? mk() : null,
    f1: frosty ? mk() : null, f2: frosty ? mk() : null, f3: frosty ? mk() : null, key: '' });
}

// X16j — LA COQUE OPAQUE ET CONTRASTÉE : +15 % de luminosité, +20 % de
// saturation AU CHARGEMENT (filtre du canvas — une cuisson, jamais un filtre
// par image), l'ombre portée dessous et le liseré de lumière dessus détachent
// la coque du décor. X16J-BIS : DEUX brouillons (A silhouette, B anneau) de
// la taille EXACTE du canvas cuit — W×W, recréés et vidés quand W change. Un
// canvas n'est JAMAIS dessiné dans lui-même ; un brouillon ne grandit jamais.
let rimA = null, rimB = null;
function rimDrafts(W) {
  if (!rimA || !rimB) { // les DEUX brouillons naissent UNE seule fois…
    rimA ??= document.createElement('canvas');
    rimB ??= document.createElement('canvas');
  }
  if (rimA.width !== W) rimA.width = rimA.height = W; // `width = W` vide le canvas
  if (rimB.width !== W) rimB.width = rimB.height = W; // …et ne crée RIEN pendant la vague
  return [rimA, rimB];
}

/** Le liseré : lumière à la couleur de FACTION à 60 % (ennemi, élite, boss) ;
 *  BLANC BLEUTÉ pour le joueur et ses ailiers ; X26c : la couleur DU TYPE pour
 *  les pièces (elles rejoignent l'école — ombre portée + liseré compris). */
function rimColorFor(id) {
  if (id.startsWith(PLAYER_PREFIX)) return '#e8f1ff';
  let t = ENEMY_TYPES[id] ?? BOSS_TYPES[id];
  if (!t) { // X26c : une pièce — sa FACTION, c'est son type
    for (const k in PIECE_FILE) if (PIECE_FILE[k] === id) t = { color: PIECE_COLS[k] };
  }
  if (!t || !t.color) return null;
  const a = parseInt('#f4f9ff'.slice(1), 16), b = parseInt(t.color.slice(1), 16);
  const mix = (sh) => Math.round(((a >> sh) & 255) * 0.4 + ((b >> sh) & 255) * 0.6);
  return `rgb(${mix(16)},${mix(8)},${mix(0)})`;
}

/** Semis STABLE des reflets blancs du FIGÉ (le même id give les mêmes places).
 *  X16k : MORT — les reflets blancs ont quitté le gel (coque blanchie refusée) ;
 *  la teinte est UNIQUEMENT un voile bleu proportionnel à la jauge. */

/** CUIT les 4 canvages d'un id à la d courante : le fondu des deux étapes, sa
 *  silhouette BLANCHE de flash de coup, sa coque ROUGE d'annonce (X13a) et —
 *  pour le PHANTÔME — sa version translucide. La boucle ne fera que choisir. */
function paintInto(p, id) {
  const b = blendOf(curD);
  const steps = stepsOf(id);
  const i0 = Math.min(b.i0, steps.length - 2);
  const im0 = imgs.get(stepFile(id, i0));
  const im1 = imgs.get(stepFile(id, i0 + 1));
  if (!ready(im0) && !ready(im1)) return false; // pas prête → le néon parle
  const x = (p.S - p.D) / 2;

  // ——— la version NORMALE : le fondu des deux étapes (poids exacts) —
  let g = p.n.getContext('2d');
  g.setTransform(2, 0, 0, 2, 0, 0);
  g.clearRect(0, 0, p.S * 2, p.S * 2);
  // X16j : le joueur et ses ailiers n'ont PLUS de halo rond cuit (X18b) —
  // l'ombre portée + le liseré font la lisibilité, le décor respire.
  if (BOSS_TYPES[id]) {
    // X18c — LE BOSS PREND L'ÉTAPPE LA PLUS PROCHE de d : TROIS images (2.00
    // hologramme, 3.00 métal brut, 4.00 réaliste), AUCUN mélange — il arrive
    // à un moment précis, son âge est FIXE le jour de sa venue.
    let bi = 0, bq = Infinity;
    for (let i = 0; i < steps.length; i++) { const q = Math.abs(steps[i] - curD); if (q < bq) { bq = q; bi = i; } }
    const imb = imgs.get(stepFile(id, bi));
    if (!ready(imb)) return false; // pas prête → le néon parle (l'onload recuit)
    g.filter = 'brightness(1.15) saturate(1.2)'; // X16j — opaque et contrasté
    g.drawImage(imb, x, x, p.D, p.D);
    g.filter = 'none';
  } else {
    g.filter = 'brightness(1.15) saturate(1.2)'; // X16j — opaque et contrasté
    if (b.w1 > 0.002 && ready(im1)) { g.globalAlpha = b.w1; g.drawImage(im1, x, x, p.D, p.D); }
    if (b.w0 > 0.002 && ready(im0)) { g.globalAlpha = b.w0; g.drawImage(im0, x, x, p.D, p.D); }
    g.filter = 'none';
  }
  g.globalAlpha = 1;

  // ——— X16J : LOMBRÉE PORTÉE + LISÉRÉ DE LUMIÈRE — l'ombre douce et sombre
  // SOUS la coque la détache du décor ; le fin liseré (1,5 px) trace son
  // contour dans la lumière de SA faction. Les deux se cuisent ICI — le
  // combat ne fait qu'un blit, comme avant. X16J-BIS : travail en PIXELS
  // RÉELS (W = p.n.width) SANS transformation, sur deux brouillons W×W —
  // plus de copie de soi-même (4S en bas à droite) ni de fantômes filaires.
  const rimCol = rimColorFor(id);
  if (rimCol) {
    const W = p.n.width;              // pixels RÉELS du canvas cuit (S × 2)
    const k = W === p.S * 2 ? 2 : 1;  // le canvas cuit en double échelle → ×2
    const [cA, cB] = rimDrafts(W);
    // SILHOUETTE : A ← p.n à sa taille RÉELLE, puis teintée de rimCol.
    const ag = cA.getContext('2d');
    ag.setTransform(1, 0, 0, 1, 0, 0);
    ag.globalCompositeOperation = 'source-over';
    ag.clearRect(0, 0, W, W);
    ag.drawImage(p.n, 0, 0);          // jamais agrandie : la taille exacte
    ag.globalCompositeOperation = 'source-in';
    ag.fillStyle = rimCol;            // la silhouette TEINTÉE de lumière…
    ag.fillRect(0, 0, W, W);
    // LISÉRÉ : B ← A à 8 décalages (±1,5 px réels ×k), MOINS la coque →
    // il ne reste que l'ANNEAU extérieur du contour.
    const bg = cB.getContext('2d');
    bg.setTransform(1, 0, 0, 1, 0, 0);
    bg.globalCompositeOperation = 'source-over';
    bg.clearRect(0, 0, W, W);         // B vidé à chaque cuisson
    const d = 1.5 * k;
    for (const [ox, oy] of [[d, 0], [-d, 0], [0, d], [0, -d],
      [d, d], [-d, -d], [d, -d], [-d, d]]) bg.drawImage(cA, ox, oy);
    bg.globalCompositeOperation = 'destination-out';
    bg.drawImage(p.n, 0, 0);          // la coque enlève SON corps → anneau pur
    bg.globalCompositeOperation = 'source-over';
    // OMBRE : A retreintée d'encre sombre (rgba(3,7,18) à 0,5).
    ag.globalCompositeOperation = 'source-over';
    ag.clearRect(0, 0, W, W);
    ag.drawImage(p.n, 0, 0);
    ag.globalCompositeOperation = 'source-in';
    ag.fillStyle = 'rgba(3, 7, 18, 0.5)';
    ag.fillRect(0, 0, W, W);
    // LES DEUX se composent SOUS la coque (destination-over), en pixels réels.
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'destination-over';
    g.filter = `blur(${4 * k}px)`;    // l'ombre douce : blur 8 px réels si W=2S…
    g.drawImage(cA, 0, 4);            // …décalée de 4 px sous la coque (marge S)
    g.filter = 'none';
    g.drawImage(cB, 0, 0);            // le liseré, lui aussi SOUS la coque
    g.globalCompositeOperation = 'source-over'; // retour à la cuisson normale
  }

  // ——— X16k LE GEL DISCRET (ennemis et boss) : UNE teinte bleu glacier #8fd3ff
  // légère, PROPORTIONNELLE à la jauge — CUITTE ICI en 3 paliers (6 %/12 %/
  // 18 %) en 'source-atop'. AUCUN brightness, AUCUN reflet blanc : la coque
  // GARDE ses couleurs et son contraste. CHOISIE par la boucle — jamais un
  // filtre ni une ellipse par image.
  if (p.f1) {
    const tint = (cv, a) => {
      const tg = cv.getContext('2d');
      tg.setTransform(2, 0, 0, 2, 0, 0);
      tg.clearRect(0, 0, p.S * 2, p.S * 2);
      tg.drawImage(p.n, 0, 0, p.S, p.S);
      tg.globalCompositeOperation = 'source-atop'; // DANS la coque, rien dehors
      tg.fillStyle = '#8fd3ff';
      tg.globalAlpha = a;
      tg.fillRect(0, 0, p.S, p.S);
      tg.globalAlpha = 1;
      tg.globalCompositeOperation = 'source-over';
    };
    tint(p.f1, 0.06);
    tint(p.f2, 0.12);
    tint(p.f3, 0.18);
  }

  // ——— la silhouette BLANCHE du flash de coup —
  if (p.wht) {
    g = p.wht.getContext('2d');
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.clearRect(0, 0, p.S * 2, p.S * 2);
    g.drawImage(p.n, 0, 0, p.S, p.S);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = '#ffffff';
    g.globalAlpha = 0.92;
    g.fillRect(0, 0, p.S, p.S);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  // ——— la coque ROUGE de l'annonce de tir (X13a, version réaliste) —
  if (p.red) {
    g = p.red.getContext('2d');
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.clearRect(0, 0, p.S * 2, p.S * 2);
    g.drawImage(p.n, 0, 0, p.S, p.S);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = '#ff3b3b';
    g.globalAlpha = 0.5;
    g.fillRect(0, 0, p.S, p.S);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  // ——— la version FANTÔME translucide (seuls les types à PHASE l'ont) —
  if (p.ghost) {
    g = p.ghost.getContext('2d');
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.clearRect(0, 0, p.S * 2, p.S * 2);
    g.globalAlpha = 0.32; // le MÊME alpha que le pointillé du néon
    g.drawImage(p.n, 0, 0, p.S, p.S);
    g.globalAlpha = 1;
  }

  p.key = curWaveKey();
  return true;
}

/** LE HALO DOUX du joueur (LISIBILITÉ) a QUITTÉ la cuisson (X16j) : l'ombre
 *  portée et le liseré de lumière (ci-dessus) font la lecture — plus d'anneau
 *  rond autour du vaisseau. */

function curWaveKey() { return `${curWave}|${curD}`; }

/** CUIT tous les ids dont les images sont prêtes (début de vague + onload).
 *  Un id déjà cuit pour CETTE vague (p.key) est laissé tranquille : coût nul.
 *  X16m : PLUS APPELÉ — la FILE étagée (queueBake + ereBakeTick) l'a remplacé
 *  (c'était LUI qui tombait en une seule image au spawn). Ce passage complet
 *  reste la référence du coût d'une cuisson totale (ERE_STATS le mesure). */
function bakeAll() {
  if (curD <= 0) return;
  for (const id of allIds()) { const p = POOL.get(id); if (p && p.key !== curWaveKey()) paintTimed(p, id); }
  for (const sid in GESTURE_IDS) { const p = POOL.get(GESTURE_IDS[sid]); if (p && p.key !== curWaveKey()) paintTimed(p, GESTURE_IDS[sid]); }
}

/** Préchauffage (main.js) : TOUS les canvas des pools naissent ICI — avec leur
 *  taille définitive. Les vagues ne font plus que les repeindre. */
export function erePrewarm() {
  fetchIndex();
  // X20 : LES DEUX bandes décor naissent ICI (DEC3 — pool de deux : le slot du
  // BAS et celui de la CIBLE d'une jonction en croisent toujours deux) : la
  // cuisson des vagues ne fera que les REPEINDRE (« canvas run +0 »).
  for (let i = 0; i < decorPool.length; i++) {
    if (!decorPool[i]) { decorPool[i] = document.createElement('canvas'); decorPool[i].width = W; decorPool[i].height = H * 2; }
  }
  // DEC1 : les QUATRE images decor-ere<n>.png sont DEMANDÉES d'emblée (une par
  // ÈRE) : au premier lancement, la cuisson ne fait plus naître RIEN en pleine
  // vague (« +0 » strict). DEC1 — les canevas du traitement HOLO sont MORTS
  // (les images sont DÉJÀ dans le bon style : plus de HOLO ni de VEIL).
  for (let e = 1; e <= DECOR_N; e++) ensureDecorImg(e);
  // X16J-BIS : les DEUX brouillons de la cuisson naissent ICI aussi (taille
  // quelconque — `width = W` les redimensionne sans rien créer) : la cuisson
  // des vagues ne fait que REDIMENSIONNER et REPEINDRE (« canvas run +0 »).
  rimDrafts(2);
  for (const id of allIds()) {
    const D = destOf(id);
    // wht : tout le monde (la silhouette de flash). red : les ENNEMIS seulement
    // (l'annonce X13a) — X26c : PAS les pièces (leur flash est le wht, pas l'annonce).
    // ghost : seul le PHANTÔME a sa variante translucide.
    const isPlayer = id.startsWith(PLAYER_PREFIX);
    const isPiece = Object.values(PIECE_FILE).includes(id);
    makePool(id, D, true, !isPlayer && !BOSS_TYPES[id] && !isPiece, !!ENEMY_TYPES[id]?.phase);
  }
  for (const sid in GESTURE_IDS) makePool(GESTURE_IDS[sid], destOf(PLAYER_PREFIX + sid), false, false, false);
  // Les TEINTES d'affixe des ÉLITES (raretés 1-3 × ennemis) et les TEINTES de
  // BRÛLURE naissent ICI — un canvas PAR tag, REPEINT seulement quand la vague
  // change : un bake paresseux en plein combat serait un canvas tardif (« +0 »).
  for (const id in ENEMY_TYPES) { for (let rar = 1; rar <= 3; rar++) ereTint(id, rar); ereBurn(id); }
  // L'upload GPU : un seul brouillon (l'école prewarm de tout le jeu).
  const scratch = document.createElement('canvas');
  scratch.width = scratch.height = 8;
  const g = scratch.getContext('2d');
  for (const p of POOL.values()) {
    g.drawImage(p.n, 0, 0, 8, 8);
    if (p.wht) g.drawImage(p.wht, 0, 0, 8, 8);
    if (p.red) g.drawImage(p.red, 0, 0, 8, 8);
    if (p.ghost) g.drawImage(p.ghost, 0, 0, 8, 8);
  }
}

// ——— LES TEINTES D'AFFIXE PAR-DESSUS LE RÉALISTE (X23c — à la place du cercle) ——
// L'ÉLITE se reconnaît SANS CERCLE : sa silhouette CUITE se teinte de la
// couleur de sa rareté — un voile DISCRET (école du gel X16k), cuit par
// (type × rareté). Le canvas naît au prewarm ; il n'est REPEINT que quand la
// vague change (p.key) ou la rareté diffère : « canvas run » reste à +0.
const TINTS = new Map(); // `${type}|${tag}` → { cv, key } — tag : rareté (r1-3) ou 'burn'

/** CUIT la silhouette d'un type TEINTE dans une couleur (voile DISCRET). Le
 *  canvas naît au prewarm ; il n'est REPEINT que quand la vague (p.key) ou le
 *  tag change : « canvas run » reste à +0. */
function bakeHue(type, tag, color, alpha) {
  const p = POOL.get(type); if (!p) return null; // pas de pool → rien à teinter
  const key = `${type}|${tag}`;
  let e = TINTS.get(key);
  if (!e) { // le canvas NAÎT ICI (prewarm) — jamais pendant la vague
    const cv = document.createElement('canvas');
    cv.width = cv.height = p.S * 2; // ×2 interne : net sur Retina (école des pools)
    e = { cv, key: '' };
    TINTS.set(key, e);
  }
  const want = `${p.key}|${tag}`; // cuit pour CETTE vague et CE tag ?
  if (e.key === want) return e.cv; // OUI — zéro travail par frame
  const g = e.cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, e.cv.width, e.cv.height);
  if (p.wht && p.key) { // la silhouette BLANCHE du pool → teintée
    g.drawImage(p.wht, 0, 0); // 1:1 — les deux canvas partagent S×2
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.globalAlpha = alpha;
    g.fillRect(0, 0, e.cv.width, e.cv.height);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }
  e.key = want;
  return e.cv;
}

/** La TEINTE de rareté d'un ennemi réaliste (null si rar 0) — blitée PAR-DESSUS
 *  la coque, à sa taille exacte. Les alphas montent avec la rareté (discret). */
export function ereTint(type, rar) {
  if (rar <= 0) return null;
  const r = RARITIES[rar] ?? RARITIES[1];
  return bakeHue(type, `r${rar}`, r.color, rar === 3 ? 0.4 : rar === 2 ? 0.34 : 0.28);
}

/** X23c — LA BRÛLURE du lance-flammes : teinte ORANGE DISCRÈTE (école du gel). */
export function ereBurn(type) { return bakeHue(type, 'burn', '#ff8a3c', 0.16); }

// ——— LE DÉCOR (DEC3 : UN SEUL décor À LA FOIS — le suivant ARRIVE PAR LE HAUT) ——
// Retour joueur : le mélange CONTINU de DEC2 superposait deux scènes très
// différentes pendant des vagues entières (« les images collées se
// chevauchent ») — une DOUBLE EXPOSITION permanente. DEC3 : LE DÉCOR est PAR
// PLAGE DE VAGUES (decorEraOf — vagues 1-8/9-20/21-32/33+) ; le blended
// continu ne reste QUE pour les vaisseaux (realismOf/blendOf). Le changement
// d'ère est une JONCTION DÉFILANTE : la nouvelle image est posée AU-DESSUS de
// l'ancienne (même vitesse, même offset — DEC1/PACE1), la jonction est un
// dégradé vertical CUIT de 220 px, et elle DESCEND avec le défilement (vitesse
// × 2 pendant la traverse). background.js tient tout cela ; POOL = DEUX bandes
// (celle du BAS + celle de la CIBLE), REPEINTES sur place : « canvas run +0 »
// intact, zéro allocation par image.
const DECOR_N = 4; // les quatre ères (decor-ere1…4.png)
const decorImgs = new Map(); // ère (1…4) → Image (decor-ere<n>.png)
const decorPool = [null, null]; // ≤ 2 BANDES W×2H — le slot du BAS · celui de la CIBLE (erePrewarm les fait naître)
let decorLoE = -1;            // l'ère POSÉE EN BAS (−1 : aucune bande) — le BAS pendant une jonction
let decorLoSlot = 0;          // …le slot du pool qui la porte
let decorHiE = -1;            // l'ère VISÉE pendant une jonction (−1 : pas de jonction en cours)
let decorHiSlot = 1;          // …son slot — JAMAIS celui du BAS (les DEUX bandes cohabitent)
let decSector = -1;           // le secteur DEMANDÉ — main.js (ereSetSector) : il ne choisit PLUS l'image
let decorSectorS = -1;        // la sonde (ereCurrent) : l'ère DU BAS posée

/** DEC3 — L'ÈRE DU DÉCOR PAR PLAGE DE VAGUES (dans le cycle) : vagues 1-8 →
 *  ère 1 · 9-20 → ère 2 · 21-32 → ère 3 · 33+ → ère 4. UN SEUL décor à la
 *  fois — le suivant ARRIVE PAR LE HAUT (jonction de background.js). Remplace
 *  la position continue `p` de DEC2 pour le DÉCOR SEUL. */
const DECOR_BAND = [8, 20, 32]; // bornes hautes des ères 1/2/3 — au-delà : ère 4
export function decorEraOf(wave) {
  const c = erePosOf(wave); // SAUT2a : min(vague, 40) — au-delà, on RESTE à la dernière ère
  for (let b = 0; b < DECOR_BAND.length; b++) if (c <= DECOR_BAND[b]) return b + 1;
  return DECOR_N;
}

/** L'ère DU DÉCOR voulue par la vague COURANTE — « Graphismes » CLASSIQUE :
 *  toujours l'ère 1 (le néon). */
function decorEraWanted() { return ereEnabled() ? decorEraOf(curWave) : 1; }

/** X20 — main.js TRANSMET le secteur de la vague (index 0…3) : DEC1/DEC3, il ne
 *  choisit plus L'IMAGE (le décor est PAR ÈRE) — on le garde CALME : ne
 *  casse rien, sert au repli « pas d'image → fond actuel ». */
export function ereSetSector(s) { decSector = Math.max(0, Math.min(DECOR_N - 1, s | 0)); }

/** DEC3 — (bande du BAS | null, bande de la JONCTION | null) → main.js la pose
 *  sur bg.setEreStrip — branché au chargement. Premier lancement : (null,
 *  bande) → l'entrée fonde sur le fond de secteur. Changement d'ère :
 *  (ancienne, nouvelle) → background.js en fait la jonction défilante. */
export let onDecor = null;
export function ereSetDecorHook(fn) { onDecor = fn; }

/** X19 — (d, vague 9 ?) → main.js ÉCRIT UNE FOIS les quatre poids de l'habillage
 *  dans des variables CSS sur :root (la d de la vague ne bouge plus pendant
 *  qu'elle) — branché au chargement. `wave9` : le fondu néon → hologramme de
 *  CETTE vague dure 2 s (les autres mélanges : 1,5 s). */
export let onSkin = null;
export function ereSetSkinHook(fn) { onSkin = fn; }

/** L'image de l'ère `e` — assets/vaisseaux/decor-ere<e>.png (600 × 800
 *  aujourd'hui ; WID1 : elles deviendront 768 × 800 — LA MÊME règle de
 *  dessin les sert AUX DEUX tailles, cf. decorDraw), opaques. L'ONLOAD
 *  relance la cuisson (la bande se rattrape d'elle-même, même si l'image est
 *  arrivée en pleine vague). Ère hors plage (0…) : null, sans 404 — le repli
 *  « pas d'image → fond actuel » tient. */
function ensureDecorImg(e) {
  if (e < 1 || e > DECOR_N) return null;
  let im = decorImgs.get(e);
  if (!im) {
    im = new Image();
    im.onload = () => bakeDecor(); // la cuisson rattrape le décor aussi
    im.src = `assets/vaisseaux/decor-ere${e}.png`;
    decorImgs.set(e, im);
  }
  return im;
}

/** WID1 — DESSINE le décor dans la cible (0, dy … W, dy + H) de la bande :
 *  l'image va être CUITE À SA LARGEUR NATIVE, SANS ÉTIREMENT VERTICAL :
 *  · image PLUS LARGE que W (les 768 × 800 à venir avec W < 768) → ses côtés
 *    sont rognés À ÉGALITÉ (recadrage centré, hauteur pleine) ;
 *  · image PLUS ÉTROITE que W (les 600 × 800 actuels avec W > 600) → elle est
 *    ÉTIRÉE EN LARGEUR pour remplir (repli « cover » HORIZONTAL), la hauteur
 *    est conservée. Une image pas prête (0 × 0) retombe sur l'étirement pur. */
function decorDraw(g, img, dy = 0) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) { g.drawImage(img, 0, 0, W, H); return; }
  if (iw >= W) {
    const s = H / ih;        // échelle verticale : la hauteur REMPLIT (aucun étirement vertical)
    const sw = W / s;        // la largeur SOURCE utilisée — ≤ iw : les côtés sont rognés
    g.drawImage(img, (iw - sw) / 2, 0, sw, ih, 0, dy, W, H);
  } else {
    g.drawImage(img, 0, 0, iw, ih, 0, dy, W, H); // plus étroite : étirement horizontal (cover)
  }
}

/** CUIT la bande de l'ère `e` dans le slot `slot` : W × 2H = L'IMAGE PUIS LA
 *  MÊME image — les bords haut/bas des décors DEC1 sont raccordables (le
 *  tuilage se lit SANS miroir ; si une couture se voit un jour, inverser le
 *  second drawImage en reflet). PAS de traitement HOLO ni VEIL : les images
 *  sont DÉJÀ dans le bon style (néon · holo · semi-réaliste · photoréaliste)
 *  et leur bande centrale sombre porte LA LISIBILITÉ. WID1 : les DEUX copies
 *  passent par decorDraw — le décor est centré à sa largeur NATIVE (côtés
 *  rognés à égalité ou étirement « cover » horizontal), le RACCORD suit la
 *  même règle que l'image. Renvoie null si l'image n'est pas prête :
 *  L'ANCIEN TIENT (l'onload rattrape). */
function bakeStrip(slot, e) {
  let cv = decorPool[slot]; // erePrewarm l'a créé — sinon : premier besoin (spawn)
  if (!cv) { cv = document.createElement('canvas'); cv.width = W; cv.height = H * 2; decorPool[slot] = cv; }
  const img = ensureDecorImg(e);
  if (!ready(img)) return null; // pas prêt : l'ancien tient
  const g = cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, W, H * 2);
  // LE TUILAGE vertical : image + LA MÊME image — background.js replie SA
  // course intégrée sur H×2, la jointure tombe pile sur la bordure raccord.
  decorDraw(g, img, 0);
  decorDraw(g, img, H);
  return cv;
}

/** DEC3 — POSE LE DÉCOR DE LA VAGUE : UN SEUL décor à la fois, le suivant
 *  ARRIVE PAR LE HAUT. À un changement d'ère du décor : cuit la nouvelle bande
 *  dans l'AUTRE slot (bakeStrip SUR PLACE — zéro allocation) et transmet le
 *  couple (bas | null, nouvelle) à background.js — la JONCTION défilante est
 *  là-bas (dégradé de 220 px, vitesse × 2).
 *  · Déjà posée — ou la jonction VISE DÉJÀ cette ère → RIEN : coût nul par
 *    frame (ereUpdate l'appelle sans relouper). Un RE-CIBLAGE en pleine
 *    jonction repeint le MÊME slot de CIBLE ; le BAS, lui, ne bouge plus.
 *  · Image pas prête → l'ANCIEN tient ; son ONLOAD (bakeDecor) rattrape.
 *  · Premier lancement : (null, bande) → l'entrée fonde sur le fond de secteur. */
function pushDecor() {
  const e = decorEraWanted();
  if (e === decorHiE || (decorHiE < 0 && e === decorLoE)) return; // posée / déjà visée — coût nul
  if (!ready(ensureDecorImg(e))) return;                           // pas là : l'onload rattrape
  const toSlot = decorLoE < 0 ? 1 - decorHiSlot : 1 - decorLoSlot; // l'AUTRE slot — jamais celui du BAS
  bakeStrip(toSlot, e);                                             // cuit SUR PLACE (« canvas run +0 »)
  if (decorLoE < 0) {                                               // PREMIÈRE POSE — entrée fondue
    decorLoE = e; decorLoSlot = toSlot; decorHiE = -1;
    decorSectorS = e;
    if (onDecor) onDecor(null, decorPool[toSlot]);                  // background.js fonde sur DECOR_IN
    return;
  }
  decorHiE = e; decorHiSlot = toSlot;                               // JONCTION : le BAS TIENT…
  if (onDecor) onDecor(decorPool[decorLoSlot], decorPool[toSlot]);  // …la nouvelle ère ARRIVE PAR LE HAUT
}

/** DEC3 — LA JONCTION EST CLOSE (background.js l'appelle dès que la jonction ET
 *  son dégradé sont sortis par le bas) : la cible devient LE BAS — l'ancienne
 *  bande est LIBÉRÉE, seule la nouvelle tourne en boucle (raccord habituel). */
export function decorSettled() {
  if (decorHiE < 0) return;
  decorLoE = decorHiE; decorLoSlot = decorHiSlot;
  decorHiE = -1;
  decorSectorS = decorLoE;
}

/** L'ONLOAD d'une image décor relance la pose (la bande se rattrape d'elle-
 *  même, même si l'image est arrivée en pleine vague ou pendant un blended). */
function bakeDecor() { pushDecor(); }

// ——— LE FONDU ENCHAÎNÉ DES SPRITES (D1 : 6 s, TOUT changement de d) ————————
// ÉCOLE X18b : `ereFadeMix` existait pour le passage néon → holo de la vague 9
// (2 s). D1 LE GÉNÉRALISE : à CHAQUE changement de d entre deux vagues, les
// sprites cuisent un FONDU ENCHAÎNÉ de 6 s — l'ANCIEN pool est COPIÉ dans
// oldPool (ereShipOld/ereGestOld) et dessiné sous alpha 1 − mix pendant que
// le nouveau apparaît sous alpha mix. À la fin du fondu, oldPool est vidé.
const D_FADE_S = 6;          // la DURÉE du fondu sprite (s) — D1
const oldPool = new Map();   // id → { n, S } : l'ANCIEN sprite COPIÉ avant repeinture

/** Copie les canvases `n` du pool DANS oldPool — appelée par ereOnWave AVANT
 *  que la file étagée (queueBake) ne repeigne les pools. Zéro canvas permanent
 *  de plus : oldPool meurt à la fin du fondu (ereUpdate). */
function snapshotOld() {
  oldPool.clear();
  const snap = (id) => {
    const p = POOL.get(id);
    if (!p || !p.n) return;
    const c = document.createElement('canvas');
    c.width = p.n.width; c.height = p.n.height;
    c.getContext('2d').drawImage(p.n, 0, 0);
    oldPool.set(id, { n: c, S: p.S });
  };
  for (const id of allIds()) snap(id);
  for (const sid in GESTURE_IDS) snap(GESTURE_IDS[sid]);
}

/** L'ANCIEN sprite d'un id pendant le fondu (null : pas de fondu / jamais cuit). */
export function ereShipOld(id) { return oldPool.get(id) ?? null; }

/** L'ANCIEN geste d'un vaisseau pendant le fondu (même école que ereGest). */
export function ereGestOld(shipId) {
  const gid = GESTURE_IDS[shipId];
  return gid ? (oldPool.get(gid) ?? null) : null;
}

let fadeT = 99; // temps écoulé depuis le début de vague (99 : fondu clos)
export function ereUpdate(dt) {
  if (fadeT < D_FADE_S) {
    fadeT = Math.min(D_FADE_S, fadeT + dt);
    if (fadeT >= D_FADE_S && oldPool.size) oldPool.clear(); // fondu clos — l'ANCIEN meurt
  }
  // DEC3 — LE DÉCOR PAR ÈRE : la pose se VERROUILLE sur l'ère de la vague
  // courante ; pushDecor coûte RIEN une fois posée. La jonction, elle, vit
  // dans background.js (dégradé CUIT, vitesse × 2 — ereUpdate n'y touche pas).
  pushDecor();
}

/** LE MIX du frame : pendant le fondu (6 s), l'ANCIEN sprite s'efface sous
 *  alpha 1 − mix et le NOUVEAU apparaît sous alpha mix. Sinon : 1 (clos). */
export function ereFadeMix() { return curD > 0 ? Math.min(1, fadeT / D_FADE_S) : 1; }

// ——— LE DÉCLENCHEUR DE VAGUE (main.js l'appelle à CHAQUE début de vague) ——
export function ereOnWave(wave) {
  const d0 = resolveD(wave);
  // X16m — LA RESPIRATION A DÉJÀ PRÉCUIT CETTE VAGUE (erePrebake) : même d,
  // mêmes pools CUITS — le spawn ne fait RIEN. Le « petit freeze au début des
  // vagues » venait DE LA : bakeAll repeignait TOUT le pool dans UNE image.
  const key = `${wave}|${d0}`; // DEC1 : la clé suit la d (l'ère du décor en découle — plus le secteur)
  if (key === onKey && POOL.size) return;
  onKey = key;
  const prevD = curD;       // D1 : la d AVANT ce changement — le fondu n'a lieu QUE si elle bouge
  curWave = wave;
  curD = d0;
  // D1 — FONDU ENCHAÎNÉ DES SPRITES (6 s) : généralisé à TOUT changement de d
  // (l'ANCIEN pool est COPIÉ dans oldPool — ereShipOld le tient le temps du
  // fondu) + le passage néon → holo de la vague 9 (école X18b, désormais 6 s).
  fadeT = curD > 0 && ((d0 !== prevD && POOL.size) || erePosOf(wave) === PROGRESSION.era1 + 1) ? 0 : 99;
  if (fadeT === 0 && POOL.size) snapshotOld(); // L'ANCIEN sprite survit au fondu (AVANT queueBake)
  if (onSkin) onSkin(curD, curD > 0 && erePosOf(wave) === PROGRESSION.era1 + 1); // X19 : l'habillage suit la d — UNE écriture par vague · SAUT2a : position min(vague, 40) — pas de fausse bascule au-delà de 40
  // X16m : PAS d'effacement des clés — l'ANCIEN sprite reste AFFICHÉ (ereShip
  // ne renvoie null que si JAMAIS cuit) pendant que la file le repeint.
  bakeQ.clear();             // X16m : la file suit LA vague courante
  if (curD > 0) {
    prepare(curWave);      // les étapes de la vague courante…
    prepare(curWave + 1);  // …ET de la suivante, en tâche de fond
    queueBake();           // X16m : LA FILE ÉTAGÉE remplace la cuisson immédiate
                           // (ereBakeTick — ~4 ms par image ; ereShip garde
                           // l'ANCIEN sprite affiché jusqu'au nouveau)
  }
  // DEC3 — LE DÉCOR suit LA MÊME vague que l'ère (decorEraOf — vagues 1-8 →
  // ère 1 · 9-20 → 2 · 21-32 → 3 · 33+ → 4) : UN SEUL décor à la fois. Si
  // l'ère du décor CHANGE, pushDecor cuit la nouvelle bande et transmet le
  // couple à background.js — la jonction ARRIVE PAR LE HAUT (dégradé de
  // 220 px, vitesse × 2). « Graphismes » CLASSIQUE : l'ère reste À 1 (néon).
  pushDecor(); // RIEN si l'ère du décor ne bouge pas — coût nul par vague
}

/** D1 — LA DA REPART DE ZÉRO : appelé au LANCEMENT de chaque partie (avant
 *  ereOnWave) et au RETOUR À L'ÉCRAN-TITRE. Cause du constat : ereOnWave ne
 *  renvoyait null que si JAMAIS cuit — au relancement, les sprites cuits, le
 *  décor et l'habillage de l'ANCIENNE partie restaient AFFICHÉS. ereReset :
 *  · MARQUE les pools cuits PÉRIMÉS (key = '' — ereShip/ereGest renvoient
 *    null → le rendu NÉON reprend la main partout, tout de suite) ;
 *  · remet curD/curWave/onKey/decSector/fadeT à leur état de chargement ;
 *  · DEC3 — LE DÉCOR RETOURNE À L'ÈRE 1 par la MÊME jonction que n'importe
 *    quel changement d'ère : l'ère néon ARRIVE PAR LE HAUT (dégradé de
 *    220 px, vitesse × 2) — PAS de fondu (règle DEC3-4). ereOnWave(1) qui
 *    suit trouve l'ère DÉJÀ visée (rien ne relance).
 *  · onSkin(0, false) — l'habillage de l'INTERFACE revient au néon.
 *  Les CANVASES du pool sont RÉUTILISÉS (makePool ne tourne qu'au prewarm —
 *  la file étagée les repeindra à la première vague). */
export function ereReset() {
  for (const p of POOL.values()) p.key = ''; // périmés — l'ANCIEN rendu ne parle plus
  bakeQ.clear();
  oldPool.clear();                            // plus de fondu en cours
  curWave = 1;
  curD = 0;
  onKey = '';                                 // la prochaine ereOnWave REPREND la main
  decSector = -1;                             // main.js le TRANSMET au lancement (ereSetSector)
  fadeT = 99;                                 // fondu clos — le prochain changement de d fondra
  pushDecor();                               // DEC3 — retour À L'ÈRE 1 par la MÊME jonction (règle DEC3-4)
  if (onSkin) onSkin(0, false);               // l'habillage revient au néon
}

// ——— X16m — LA FILE DE CUISSON ÉTAGÉE ————————————————————————————————
// « au spawn des vagues, parfois j'ai des petits freezes » : depuis X18c la
// d CHANGE à chaque vague et depuis X16j/k chaque cuisson est lourde (8
// décalages du liseré, ombre blur(8px), 3 paliers de gel, variantes
// blanche/rouge/fantôme) — TOUTES tombaient dans la MÊME image au spawn.
// Maintenant : les ids périmés entrent dans une file ; ereBakeTick (une fois
// par image — main.js) les cuit PAR PAQUETS bornés (~4 ms de cuisson par
// image, au moins une), l'ancien sprite tenant lieu jusqu'au nouveau
// (ereShip/ereGest). Le PRÉCUIT de la respiration (erePrebake — la d de la
// vague suivante est connue) vide la file AVANT le spawn. Zéro canvas créé
// ici : la file ne fait que REPEINDRE les pools du préchauffage (+0 boré).
const bakeQ = new Set();

function queueBake() {
  if (curD <= 0) return;
  const key = curWaveKey();
  for (const id of allIds()) { const p = POOL.get(id); if (p && p.key !== key) bakeQ.add(id); }
  for (const sid in GESTURE_IDS) { const p = POOL.get(GESTURE_IDS[sid]); if (p && p.key !== key) bakeQ.add(GESTURE_IDS[sid]); }
}

/** La cuisson étagée — UNE fois par image (main.js). `ms` = budget de
 *  cuisson par image (~4 en vague, LARGE pendant la respiration — le champ
 *  y est vide). Un paintInto atomique peut dépasser son budget de son prix :
 *  ERE_STATS.worst le mesure. Les ids sans image prête RESTENT en file (les
 * .onload re-filent — jamais perdus, jamais bloquants). */
export function ereBakeTick(ms = 4) {
  if (curD <= 0 || bakeQ.size === 0) return;
  const t0 = performance.now();
  for (const id of bakeQ) {
    const p = POOL.get(id);
    if (!p) { bakeQ.delete(id); continue; }
    if (p.key === curWaveKey()) { bakeQ.delete(id); continue; } // déjà cuit (double file)
    if (!paintTimed(p, id)) continue; // image pas prête → réessayé au prochain tour
    bakeQ.delete(id);
    if (performance.now() - t0 >= ms) break; // le budget de CETTE image est tenu
  }
}

/** X16m — LE PRÉCUIT DE LA RESPIRATION : startBreath (main.js) l'appelle
 *  avec la vague SUIVANTE pendant que le champ est vide — sa d est connue
 *  d'avance, sa cuisson se paie DANS le souffle (budget large via
 *  ereBakeTick) et le spawn ne trouve plus la file vide. Idempotent :
 *  ereOnWave garde `onKey` — le vrai début de vague ne rejoue RIEN. */
export function erePrebake(wave) { if (wave >= 1) ereOnWave(wave); }

// ——— LES ACCÈS DE DESSIN (un drawImage par vaisseau — zéro allocation) ——
/** Le pool réaliste d'un id ({ n, wht, red, ghost, S, D }) — NULL si JAMAIS
 *  cuit (le néon prend le relais). X16m : une clé PÉRIMÉE ne renvoie plus
 *  null — l'ANCIEN sprite reste AFFICHÉ jusqu'à sa cuisson étagée (le spawn
 *  ne retourne plus au néon, il ne gèle plus). */
export function ereShip(id) {
  const p = POOL.get(id);
  return p && p.key && curD > 0 ? p : null; // D1 : en ère néon (d = 0), le NÉON parle toujours
}

/** La variante d'ÉTAT du joueur (geste) — null si pas de geste / jamais cuit. */
export function ereGest(shipId) {
  const gid = GESTURE_IDS[shipId];
  if (!gid) return null;
  const p = POOL.get(gid);
  return p && p.key && curD > 0 ? p : null; // X16m : l'ancien geste tient jusqu'à sa cuisson · D1 : d = 0 → le néon parle
}
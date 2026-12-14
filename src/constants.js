// Dimensions logiques du terrain de jeu + palette partagée.
// Le canvas est mis à l'échelle par le CSS ; la logique reste en W×800.
// Format portrait : l'écran des arcades Space Invaders, pensé pour se jouer
// à la verticale / sur mobile. WID1 — LA LARGEUR EST RÉGLABLE (600 → 768) :
// elle est calculée AU CHARGEMENT DU MODULE, avant tout le reste, pour que
// tous les modules qui l'importent (et leurs calculs au chargement : grilles,
// murs…) voient LA BONNE valeur — constants.js est évalué en premier.

export const W_MIN = 600;    // WID1 : borne basse (le défaut historique)
export const W_MAX = 768;    // WID1 : borne haute (les images decor-ere*.png viseront 768 × 800)
export const W_DEFAUT = 600; // WID1 : tant que Claude n'a pas validé, le DÉFAUT reste 600

/** WID1 — LA LARGEUR DU TERRAIN, calculée UNE fois au chargement :
 *  `?w=` dans l'URL (entier) sinon localStorage['geoW'] (try/catch : le
 *  stockage peut être interdit) sinon W_DEFAUT — borné à [W_MIN, W_MAX],
 *  arrondi au MULTIPLE DE 8 (l'alignement des grilles et des murs). */
function computeW() {
  let w = NaN;
  try { w = parseInt(new URLSearchParams(window.location.search).get('w'), 10); } catch { w = NaN; }
  if (!Number.isFinite(w)) {
    try { w = parseInt(localStorage.getItem('geoW'), 10); } catch { w = NaN; }
  }
  if (!Number.isFinite(w)) w = W_DEFAUT;
  w = Math.max(W_MIN, Math.min(W_MAX, w));
  return Math.round(w / 8) * 8; // multiple de 8 — 600 et 768 y sont déjà
}

export const W = computeW();  // toujours une CONST — mais CALCULÉE au chargement
export const H = 800;

// ——— X13b : LA ZONE DE TEXTE DU HAUT DE L'AIRE. main.js y pose le BAS de la
// BANDE du boss + 24 px (mesuré au DOM) : aucun bandeau, bulle codex ou
// étiquette n'entre dans la zone — la bande du boss est LE premier plan.
// Défaut (pas de boss) : 44 px, l'ancienne ligne du codex.
export const UI_TOP = { text: 44 };

// ——— S2 : LA VERSION DU JEU — UNE seule source de vérité (lue par le HUD,
// le menu, F3, les rapports de crash et package.json → "version", à garder
// synchronisés). Convention : +1 mineur par phase livrée, +1 patch pour une
// correction. BUILD_DATE est posée À CHAQUE livraison.
// SAUT2 : le saut quantique est une boucle infinie dans la partie — proposé à
// 40, forcé à 60, DA remise à zéro, ennemis ×3 par cycle, +50 % de dégâts et
// une Singularité par saut. La partie CONTINUE : vaisseau, cartes et forge sont
// GARDÉS (cycleN monte ; swarm.wave reste la vague DANS le cycle, 1…60).
// X26b : FINITIONS DES BOSS VIVANTS — le NOMBRE de pièces tient sa promesse (2 à l'étage 1, 3 au 2, 4 dès le 3 : `n = min(4, étage+1)`, avant n = étage donc UNE pièce au 1er) · PICTOGRAMMES LISIBLES (rayon 22 px, anneau épais de la couleur du type, symbole au centre : deux traits / arc / flamme / trois points — CUITS au prewarm, mini-barre 40 px) · morsure PIECE_R alignée à 22
// X27 : VARIANTES DE BOSS PAR ÉTAGE — DES TRAITS DE COMPORTEMENT (0 à l'étage 1 ·
// 1 au 2 · 2 dès le 3, tirés au sort au spawn : ESCORTE/TÉLÉPORTEUR/MIROIR/FURIE/GRAVITÉ ;
// les affixes de boss (_giveBossAffix) sont MORTS — `&btrait=` les force au banc)
export const GAME_VERSION = '0.55.23'; // H3D : l'Hydre en 3D pré-rendue (sous ?hyd3d) — repos, cabrage, cœur, crachat, souffle, gaz, mort et morsures des 3 têtes.
export const BUILD_DATE = '2026-12-14 13:06';

// ——— X16k LE GEL DEVIENT UNE JAUGE (plus jamais d'arrêt complet) : chaque
// ennemi (et chaque boss) porte une jauge `frost` 0→1 INVISIBLE ; toute source
// de gel L'AJOUTE (Enemy.addFrost), elle FONDT de FROST.MELT par seconde après
// FROST.DELAY sans gel frais. La vitesse LOCALE (déplacement ET cadence de
// tir — tout ce qui coule en `dt × ck`) vaut 1 − FROST.MUL × frost pour un
// ennemi ordinaire (jamais sous MIN : il bouge TOUJOURS) et 1 − FROST.BOSS_MUL
// × frost pour un BOSS (jamais sous 70 % — règle X16j ; son immunité de 4 s
// est MORTE, la jauge se suffit). Table VIVANTE dans constants.js : boss.js et
// enemies.js la lisent SANS cycle d'imports. Valeurs de DÉPART — on ajuste LA
// TABLE, jamais le code qui la lit.
export const FROST = {
  GEL: 0.12,       // un tir GEL (module/carte) — à peine plus lent
  STASE: 0.35,     // STASE (carte) et sa zone
  ONDE: 0.35,      // ondes de choc (Démolisseur · Bélier)
  CRYO_BOMBE: 0.5, // BOMBE CRYO : la zone gèle franc
  GLOBAL: 0.5,     // BASTION GELÉ : tout l'écran d'un coup
  CRASH: 0.25,     // CRASH LOURD : la ruée sonne le gel
  CHAINE: 0.25,    // CHAÎNE GLACÉE : l'éclair teinte chaque maillon
  GLACE: 0.25,     // la bille de GLACE
  MIROIR: 0.35,    // MIROIR GELÉ : le renvoi gèle SON tireur
  MELT: 0.25,      // la jauge FONDT par seconde sans gel frais…
  DELAY: 0.5,      // …mais seulement après cette attente (s)
  QUAD: 0.3,       // seuil qui ouvre les bonus sur cible gelée (quadW · CRYO)
  CRISTAL: 2 / 3,  // au-delà : UN éclat de cristaux bleus (FROST_HOOK)
  MUL: 0.75,       // ennemi ordinaire : perte de vitesse = 0,75 × frost
  BOSS_MUL: 0.3,   // boss : perte de vitesse = 0,3 × frost (règle X16j)
  MIN: 0.25,       // plancher d'un ennemi ordinaire — TOUJOURS mobile
  BOSS_MIN: 0.7,   // plancher du boss (X16j conservé)
  COL: '#8fd3ff',  // la teinte bleu glacier — CUITTE en 3 paliers (C2 : 14/22/30 %)
};

/** X16k — les 3 PALIERS de la teinte : frost > 0 → palier 1 (C2 : 14 %), au-delà de
 *  1/3 → palier 2 (22 %), au-delà de 2/3 → palier 3 (30 %) — le palier se
 *  CHOISIT par image dans la boucle ; les trois variants sont CUITS (pool). */
export function frostTier(f) { return f <= 0 ? 0 : Math.min(3, Math.ceil(f * 3 - 1e-6)); }

/** X16k — Hook câblé UNE fois par main.js : spark(x, y) = éclat de cristaux
 *  bleus (quand la jauge dépasse FROST.CRISTAL — UNE fois, pas en boucle).
 *  X16k-bis : vit ICI (côté la table FROST) — enemy.js ET boss.js le lisent
 *  SANS cycle d'imports (boss.js ne dépend de rien qui vive dans enemies.js). */
export const FROST_HOOK = { spark: null };

// ——— X16c LE JEU DOIT ÊTRE DIFFICILE : LE PARTAGE PASSIF — UN SEUL nombre.
// Les sources qui frappent SANS que le joueur vise (héros/compagnons de
// l'atelier, orbitales, explosions en chaîne, épines, auras…) ne doivent pas
// manger la partie à sa place : leur dégât total est multiplié par PASSIVE_MUL
// (cible mesurée : ≤ 25 % des dégâts — sonde `dpa`/`dpp` de la __probe).
// 1 = mesure brute ; on le DESCEND jusqu'à la cible, jamais au-dessus.
// X16e (retour joueur : « les ennemis MEURENT TROP VITE ») : 1 → 0,5 — les
// sources passives ne doivent plus « manger la partie », ni tuer tout SEUL.
export const PASSIVE_MUL = 0.5;

// ——— X16b LES BOUCLIERS DEVIENNENT DES VIES EN PLUS : le plafond de boucliers
// en simultané — data-driven (LU par player.js et main.js : capsule, carte
// BOUCLIER, hangar, NOYAU D'ORBE et nœud ✧ ne débordent jamais ce nombre).
// Un bouclier SAUTE À LA PLACE d'une vie quand un ennemi touche le bas, et
// garde l'arc bleu élargi autour de la coque tant qu'il en reste UN.
export const BOUCLIERS_MAX = 2;

// ——— SAUT2a : LE CYCLE QUANTIQUE — UN SEUL nombre, LU À DEUX ENDROITS. Chaque
// saut fait DANS la partie multiplie les PV DES ENNEMIS ET DES BOSS par ce
// facteur : main.js pose CYCLE_SCALE.mul = CYCLE_MUL ** (cycleN − 1) au saut
// (et le REMET À 1 à chaque nouvelle partie). enemies.js le lit dans waveHpK
// (toujours), boss.js dans SON constructeur — mêmes raisons que FROST_HOOK :
// PAS de cycle d'imports. Le régulateur (REGUL.k / bossK) continue d'ajuster
// PAR-DESSUS : le ×3 du cycle est un PLANCHER, jamais une cage.
export const CYCLE_MUL = 3;
export const CYCLE_SCALE = { mul: 1 };

// ——— X9a : LES GRANDS NOMBRES — UN SEUL formateur POUR TOUT (score, or,
// PV des boss, chiffres de dégâts). Lecture Tap Titans : 999 → « 999 »,
// puis 1,2 K · 3,4 M · 5,6 Md · 7,8 T — et au-delà les crans aa, ab… (×1000
// par cran). Virgule française, une décimale. Coûteux en STRING : les appels
// chauds (popups, chiffres de dégâts) mémorisent le résultat par valeur.
const FMT_SUF = ['K', 'M', 'Md', 'T']; // crans nommés ; au-delà : aa…zz (676)
export function fmt(n) {
  n = Math.max(0, Math.round(n));
  if (n < 1000) return String(n);
  let v = n, i = -1; // i : cran franchi — −1 = avant le « K »
  while (v >= 1000 && i < FMT_SUF.length + 675) { v /= 1000; i++; }
  let w = Math.floor(v);            // mantisse entière (1…999)
  let d = Math.round((v - w) * 10); // une décimale — la virgule française
  if (d === 10) { w++; d = 0; }     // l'arrondi peut gonfler la mantisse
  const p = i - FMT_SUF.length;    // cran au-delà de T → paires aa…zz
  const suf = i < FMT_SUF.length ? FMT_SUF[i]
    : String.fromCharCode(97 + ((p / 26) | 0)) + String.fromCharCode(97 + p % 26);
  return `${w},${d} ${suf}`;
}

export const COLORS = {
  bg: '#0b1020',
  stars: '#8fa3c7',
  player: '#45f7e8',   // cyan néon — vaisseau & traits d'UI
  bullet: '#aefcf6',   // cyan clair — projectiles du joueur
  drifter: '#ff4d9e',  // magenta — ennemi de base
  zigzag: '#ffb347',   // ambre — ennemi rapide
  tank: '#7dff8a',     // vert — ennemi blindé (M2)
  boss: '#b06cff',     // violet — réservé aux bosses (M3)
};

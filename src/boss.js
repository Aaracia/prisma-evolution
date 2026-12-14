// ——— Boss de palier ———
// Un boss tous les 5 vagues ; trois modèles se relaient (Monolithe →
// Matriarcha → Chimère), avec des PV et des cadences qui montent à chaque passage.
// X5b : la vague 16 est le BOSS FINAL — L'ARCHITECTE, forme COMBINÉE des trois
// (octogone du Monolithe + anneau de la Matriarcha + triangles de la Chimère),
// 4 phases [66/40/15 %] qui enchaînent leurs attaques puis les combinent.

import { W, H, FROST, frostTier, FROST_HOOK, fmt, CYCLE_SCALE } from './constants.js'; // X16k : la jauge de gel et son palier — même table que enemies.js (aucun cycle) · X16k-bis : FROST_HOOK vit à côté de sa table dans constants.js (boss.js le lit sans cycle) · SAUT2a : CYCLE_SCALE — les BOSS portent ×3 par cycle
import { makeBullet } from './projectiles.js';
import { noteDamage, REGUL, bossDps, realDps as measuredDps, noteBossDamage, bossFightOpen, bossBaseDps, runPeakDps, trophyMul, dpsSoutenu, ringResets } from './dps.js'; // T2 : chaque dégât compte dans l'anneau · X16f-bis : REGUL.bossK — LE RÉGULATEUR des boss (cible BOSS_FIGHT_TARGET) · X23b-BIS : bossDps — la vie des BOSS se paie sur LE DPS RÉEL mesuré (fenêtre ~60 s, SANS compensation √gain ni élan) · X24 : bossBaseDps — la base MONO-CIBLE (dégâts aux boss ÷ temps de combat) · X16n : measuredDps — la vie des GÉNÉRATEURS ≈ 4 s de DPS RÉEL · X24c : runPeakDps — le PIC DE RUN garde-fou du plafond absolu · P1 : trophyMul — LE TROPHÉE mord sur le corps ET les pièces · DIF2a (13/12) : dpsSoutenu — la base des PV des boss passe au DPS SOUTENU (médiane ~60 s, pics exclus — le 0,4 × dpsPic est MORT) ; ringResets — la génération qui remet le garde-fou lastBossHp à 0 (nouvelle partie + saut quantique, zéro appel main.js de plus)
import { RUN_HEAT } from './vaisseaux.js'; // X6a : BOSS ENRAGÉS (+30 % PV fixes)
import { orbeRequest } from './orbes.js'; // X11a : les attaques signatures sont DES ORBES annoncées
import { RUN_ART } from './reliques.js'; // X9b : SABLIER (+3 s de chrono PAR niveau)
import { treeFx } from './arbre.js';     // X11c : TEMPS SUSPENDU (+3 s de chrono PAR niveau d'arbre)
import { ereShip, ereCurrent } from './eres.js'; // X18b : le boss aussi devient RÉALISTE au fil des vagues · BXA : `ereCurrent` — l'ÈRE (d) choisit la déclinaison du VISAGE dessiné
import { vfxPlay, vfxUpdate, vfxDraw, vfxImg, vfxTint, vfxReady } from './vfx.js'; // VFX1 : le KIT D'EFFETS partagé — planches du Monolithe branchées sur MONO3 (les formes restent le REPLI tant qu'une image n'est pas chargée)
import { loadReducedFlash } from './storage.js'; // ECL4 — « Flashs réduits » (photosensibilité) : LU UNE FOIS au spawn du boss → this.eclNoFlash
// X13d : la table DE RÉFÉRENCE DU DPS (docs/dps-ref.json) vit ICI — les vagues
// la lisent (enemies.js : waveHpTotal / ENEMY_MIN_TTK), le boss se paie dessus.
// Le cycle d'imports ancien (boss ↔ enemies) MEURT : boss.js ne dépend plus de
// rien qui vive dans enemies.js.

export const BOSS_EVERY = 5;
export const FINAL_WAVE = 16;  // X5b : la vague du BOSS FINAL — trois secteurs de 5 vagues
const TARGET_Y = 160; // altitude à laquelle le boss vient en découdre
                       // X5c : un modèle peut la descendre via `restY` (table) —
                       // L'ARCHITECTE est gros : sa position de repos doit laisser
                       // TOUT le sprite sous la barre de vie (marge ≥ 20 px).

// ——— H3D1 : LE CŒUR À NU EN SPRITE PRÉ-RENDUE, DERRIÈRE UN DRAPEAU ———————————
// Le rendu 3D de l'Hydre (assets/boss/hydre3d/) ne s'active QUE si l'URL
// contient `hyd3d` — LU UNE FOIS au chargement du module (constante). Sans
// drapeau : RIEN ne change — le rendu 2D actuel tient. HYD3D_SCALE : la
// cellule de 512 px s'affiche ~360 px (H3D2 : ×360/512 — à 300 le sprite
// PARAÎT PLUS PETIT que l'Hydre 2D) ; HYD3D_ANCHOR : anchors.json (px de
// cellule — bodyCenter est LE PIVOT, heart le POINT FAIBLE). HYD3D_FADE : la
// durée du FONDU CROISÉ 2D ⇄ sprite aux DEUX bords de la fenêtre (H3D2).
// HYD3D_CR : H3D6 — anchors.json → states.crachat.mouth_per_frame (8 frames ×
// { mouth0 centrale, mouth1 gauche, mouth2 droite }, px de cellule) : LA GUEULE
// du crachat en 3D, CHARGÉE UNE FOIS au chargement du module — fetch absent ou
// hors drapeau : le REPLI 2D (position de gueule actuelle) tient.
const HYD3D = typeof location !== 'undefined' && new URLSearchParams(location.search).has('hyd3d');
const HYD3D_SCALE = 360 / 512;                                        // H3D2 : 512 → ~360 px à l'écran
const HYD3D_FADE = 0.15;                                              // s — fondu croisé à l'ouverture ET à la fermeture
const HYD3D_ANCHOR = { bcx: 256, bcy: 253.8, hx: 256, hy: 268.1 };    // anchors.json : bodyCenter + heart
const HYD3D_CR = { mf: null };  // H3D6 — states.crachat.mouth_per_frame (ou null → REPLI 2D). Le JSON parsé est INDEXÉ directement : zéro allocation par image
// H3D7 — LE GROS SOUFFLE PORTE AUSSI ses ancres : states.souffle_arm /
// states.souffle_loop → mouth_per_frame (13 et 12 frames × { mouth0 centrale,
// mouth1 gauche, mouth2 droite }) — le MÊME fetch qu'H3D6 (UNE FOIS) ; le JSON
// parsé est INDEXÉ directement, repli 2D si fetch absent ou état absent.
const HYD3D_BW = { arm: null, loop: null };  // null → REPLI 2D (gueule actuelle)
// H3D8 — LE NUAGE DE GAZ PORTE AUSSI ses ancres : states.gaz → mouth_per_frame
// (12 frames × { mouth0 centrale, mouth1 gauche, mouth2 droite }, px de
// cellule) — le MÊME fetch qu'H3D6 (UNE FOIS) ; le JSON parsé est INDEXÉ
// directement : zéro allocation par image. Cellule → monde : décalage depuis
// bodyCenter [256, 253.8] × HYD3D_SCALE ; tête 2D i (0 gauche · 1 centre ·
// 2 droite) ↔ mouth1 / mouth0 / mouth2 (école H3D6). Repli 2D si fetch absent
// ou état absent. L'ONDE du nuage, elle, part DU CORPS (hydGazTick — pas des
// gueules) : ces ancres restent CHARGÉES pour l'état 'gaz', comme arm en H3D7.
const HYD3D_GAZ = { mf: null };              // states.gaz.mouth_per_frame (ou null → REPLI 2D)
// H3D9 — LA 3D EN PERMANENCE : LES SOCLES DES TÊTES. anchors.json →
// states.repos.sockets (px de cellule corps) — sous `hyd3d` la BASE 2D de
// chaque tête (la MORSDURE, le CONTACT, les TIRS) SE POSE SUR SON SOCLE 3D
// converti en monde (décalage depuis bodyCenter × HYD3D_SCALE — école H3D6).
// Tête i : 0 = gauche L · 1 = centre C · 2 = droite R (école H3D6 mouths).
// Valeurs DE anchors.json — le fetch CI-DESSOUS les RÉÉCRIT s'il répond ;
// sans drapeau : RIEN ne change. Toute lecture passe par hydHeadBase(i).
const HYD3D_SOCK = { C: [256, 205.5], L: [201.1, 232.4], R: [310.9, 232.4] };
const HYD3D_SOCK_ORD = ['L', 'C', 'R'];      // tête i (0 gauche · 1 centre · 2 droite) ↔ clé de socle
// H3D10 — LA MORSURE EN 3D : les CINQ planches bite* de la plongée. La gueule
// d'une tête qui MORD (bitePh 1 à 4) part de SON SOCLE (HYD3D_SOCK — H3D9) sur
// une planche TOURNÉE de son azimut : NÉGATIF → la gueule vers la DROITE (+x)
// · POSITIF → vers la GAUCHE (convention anchors.json bite.*). `a` = angle_deg
// de SA planche ; HYD3D_BITE_EX : le RESTE de rotation — borné ±15°.
// H3D13 — `pf` SUR CHAQUE PLANCHE : LA DISTANCE rootPivot → GUEULE de chaque
// frame (0-9) en px de planche — CALCULÉE depuis anchors.json bite.*.per_frame
// (hypoténuse mouth − rootPivot : l'axe du cou des planches inclinées n'est PAS
// la verticale). C'est ELLE que vise l'étirement de st ; HYD3D_BITE_LEN
// (neckLen_px, mesuré) ne reste que le REPLI. H3D14 — planches RE-RENDUES en
// cellules 1408 × 1024, rootPivot [704, 154.5] : `pf` RECALCULÉES ici ET
// remises depuis anchors.json au fetch (plus bas) — toujours PAR planche.
const HYD3D_BITE = [
  { im: 'hydre-bitem60', a: -Math.PI / 3, pf: [103.1, 86.7, 243.8, 442.7, 585, 641.9, 619.1, 425.7, 243.8, 142.1] },   // −60° — la gueule vers la DROITE
  { im: 'hydre-bitem30', a: -Math.PI / 6, pf: [111.6, 94.7, 253.6, 453, 595.6, 652.6, 629.7, 435.9, 253.6, 151.3] }, // −30° — la gueule vers la DROITE
  { im: 'hydre-bitep00', a: 0, pf: [114.5, 97.4, 257.1, 456.8, 599.3, 656.4, 633.6, 439.6, 257.1, 154.5] },            // 0° — la gueule vers LE BAS
  { im: 'hydre-bitep30', a: Math.PI / 6, pf: [111.6, 94.7, 253.6, 453, 595.6, 652.6, 629.7, 435.9, 253.6, 151.3] }, // +30° — la gueule vers la GAUCHE
  { im: 'hydre-bitep60', a: Math.PI / 3, pf: [103.1, 86.7, 243.8, 442.7, 585, 641.9, 619.1, 425.7, 243.8, 142.1] },   // +60° — la gueule vers la GAUCHE
];
const HYD3D_BITE_EX = Math.PI / 12;           // le RESTE entre la planche et l'azimut réel — borné ±15°
// anchors.json bite.*.per_frame → neckLen_px : la distance rootPivot [704, 154.5]
// → GUEULE de chaque frame (0-9) — LA MÊME table pour les CINQ planches (mesuré).
// H3D13 — ce n'est plus que le REPLI de st : la distance VÉRITABLE mouth −
// rootPivot est PAR planche dans HYD3D_BITE (`pf`) — un scalaire unique ne
// suffit plus dès que l'étirement est UNIFORME.
const HYD3D_BITE_LEN = [91.4, 73.1, 243.8, 457.1, 609.5, 670.5, 646.1, 438.9, 243.8, 134.1];
if (HYD3D) fetch('assets/boss/hydre3d/anchors.json').then(r => (r.ok ? r.json() : null))
  .then(j => { const s = j && j.states;                          // UNE FOIS — hors drapeau : RIEN
    HYD3D_CR.mf = (s && s.crachat && s.crachat.mouth_per_frame) || null;
    HYD3D_BW.arm = (s && s.souffle_arm && s.souffle_arm.mouth_per_frame) || null;
    HYD3D_BW.loop = (s && s.souffle_loop && s.souffle_loop.mouth_per_frame) || null;
    HYD3D_GAZ.mf = (s && s.gaz && s.gaz.mouth_per_frame) || null; // H3D8 — states.gaz (12 frames)
    const sk = s && s.repos && s.repos.sockets;                   // H3D9 — les SOCLES des têtes (ou absents)
    if (sk && sk.C && sk.L && sk.R) { HYD3D_SOCK.C = sk.C; HYD3D_SOCK.L = sk.L; HYD3D_SOCK.R = sk.R; }
    const bk = j && j.bite;                                       // H3D14 — bite.* : rootPivot → GUEULE RECALÉ depuis anchors.json (plus sûr que la table figée)
    for (let q = 0; bk && q < HYD3D_BITE.length; q++) {
      const d = bk[HYD3D_BITE[q].im.replace('hydre-', '')];       // bitep00, bitem60…
      const rp = (d && d.rootPivot) || [704, 154.5], F = (d && d.per_frame) || [], pf = [];
      for (let f = 0; f < F.length; f++) if (F[f] && F[f].mouth) pf.push(Math.hypot(F[f].mouth[0] - rp[0], F[f].mouth[1] - rp[1]));
      if (pf.length === 10) HYD3D_BITE[q].pf = pf;
    }
  }).catch(() => {});

export const BOSS_TYPES = {
  monolith: { points: 250, color: '#b06cff', shape: 'polygone', sides: 8, size: 104, label: 'LE MONOLITHE' },
  matriarcha: { points: 380, color: '#ffd166', shape: 'polygone', sides: 12, size: 96, label: 'LA MATRIARCHA', fem: true }, // X27 : fem = le nom s'accorde (« LA CHIMÈRE · TÉLÉPORTEUSE »)
  chimere: { points: 520, color: '#7ab8ff', shape: 'double-triangle', size: 100, restY: 220, label: 'LA CHIMÈRE', fem: true }, // X27 : fem = le nom s'accorde · CHI4 : repos DESCENDU de 60 px (TARGET_Y 160 → 220, comme l'Hydre) — depuis CHI2 la tête du LION (ancre −1,18 S, image 52 px) montait sous la barre de vie ; le haut de sa tête reste ≥ 70 px du bord haut (220 − 118 − 30 ≈ 72)
  // ——— X11a : QUATRE NOUVEAUX BOSS (l'inspiration HADES — une mécanique
  // À APPRENDRE, lisible et annoncée). Leurs PV tiennent LA MÊME table que
  // les autres (REF_DPS × BOSS_TTK_TARGET — plus haut) ; leurs silhouettes sont
  // CUITES dans bossSprites comme tout le monde (« canvas run +0 »).
  tisserand: { points: 700, color: '#5cffb0', shape: 'polygone', sides: 6, size: 104, label: 'LE TISSERAND' },
  hydre: { points: 900, color: '#5ad63e', shape: 'hydre', size: 150, restY: 250, label: 'L’HYDRE', fem: true }, // X27 : « UNE hydre » — féminin · BX6 : la DA TOXIQUE (BOSS_DA) — le corps ET les têtes se cuisent VERT · BAL-A §0 : repos DESCENDU de 90 px (TARGET_Y 160 → 250) — depuis HYD2 les têtes montaient sous la barre de vie ; la tête haute reste ≥ 70 px du bord haut (la phase 3 visera TOUJOURS hyDrop = H × dropY, absolu — cohérent)
  prisme: { points: 1050, color: '#9ff3ff', shape: 'polygone', sides: 4, size: 104, label: 'LE PRISME' },
  eclipse: { points: 1300, color: '#ffe9a3', shape: 'eclipse', size: 120, label: 'L’ÉCLIPSE', fem: true }, // X27 : « UNE éclipse » — féminin
  architecte: { points: 900, color: '#f2ecff', shape: 'architecte', sides: 8, size: 126, restY: 205, label: "L'ARCHITECTE" }, // X5b : le blanc — il DRESSE les trois · X5c : repos PLUS BAS (S = 190 avec le halo) — tout le sprite visible, barre de vie déblayée
};

// BAL-D — COEFFICIENT DE VIE PAR BOSS (mesures du 13/12, à affiner avec les stats joueur).
// Pilote automatique + armure BAL-A : MONOLITHE 32-45 s TROP COURT (runes sur la
// face du mur, faciles à toucher) → ×1,5 ; MATRIARCHA 92-125 s BIEN → ×1,0 ;
// CHIMÈRE s'ENFUIT au chrono (270 s) → ×0,55. Les cinq suivants à 0,8 PAR
// PRUDENCE : l'armure ralentit TOUS les combats — Claude affinera avec les données réelles.
export const BOSS_HP_MUL = {
  monolith: 1.5, matriarcha: 1.0, chimere: 0.55,
  architecte: 0.8, tisserand: 0.8, hydre: 0.8, prisme: 0.8, eclipse: 0.8,
};

// ——— X11a LA ROTATION PAR ÉTAGE (16 vagues) — data-driven ici, lue par
// bossInfoFor : chaque ÉTAGE a sa TRIADE de boss ; l'Architecte reste LE
// JALON des vagues %16 (une fois par étage, quelle que soit la triade).
const BOSS_ROTATION = [
  ['monolith', 'matriarcha', 'chimere'], // étage 1 — le trio fondateur
  ['tisserand', 'hydre', 'prisme'],      // étage 2 — les nouveaux arriveurs
  ['chimere', 'eclipse', 'hydre'],       // étage 3 — les anciens reviennent
];

// X11a BANC (« boss=tisserand »…) : un modèle FORCÉ pour la mesure du TTK —
// posé par main.js depuis l'URL ; null = la rotation fait foi.
let forcedKind = null;
// X13e : LE NOM FRANÇAIS AU BANC — `?bench&boss=monolithe` veut dire
// l'octogone de la table (BOSS_TYPES ne connaît que les clés INTERNES).
const BOSS_ALIAS = { monolithe: 'monolith' };
export function setBossForce(kind) {
  const k = BOSS_ALIAS[kind] ?? kind;
  forcedKind = BOSS_TYPES[k] ? k : null;
}

// X13d — LA MESURE DU DPS SOUTENU : `?bench&measure` (tools/fullrun.cjs measure)
// pose TOUS les boss À 1 PV — la vague de boss ne retient PLUS le pilote : chaque
// vague mesure SON régime (dégâts ÷ secondes de combat), et c'est cette courbe
// qui calibre la table REF_DPS. Lu au SPAWN, jamais en boucle chaude.
let benchOneHp = false;
export function setBossOneHp(on) { benchOneHp = !!on; }

// ——— X27 LES TRAITS DE BOSS (v0.41.0) : DES COMPORTEMENTS, PAS DES AFFIXES ———
// Retour joueur : « les boss qui reviennent aux étages suivants se jouent
// pareil ». Un boss qui REVIENT gagne des traits tirés au sort AU SPAWN selon
// son étage : 0 à l'étage 1 · 1 à l'étage 2 · 2 DIFFÉRENTS dès l'étage 3.
// Les anciens affixes de palier (_giveBossAffix, enemies.js) sont MORTS — les
// traits les remplacent (ceux des ennemis normaux ne changent pas). JAMAIS de
// SCISSION ni de dédoublement : le joueur déteste les boss en double.
// L'Architecte suit la MÊME règle — son étage suit la run. Au banc :
// `&btrait=ESCORTE,MIROIR` FORCE la liste sur tout boss (main.js).
// `nom` = [masculin, féminin] — le nom du boss s'accorde (« LA CHIMÈRE ·
// TÉLÉPORTEUSE ») ; les noms invariables (MIROIR, FURIE, GRAVITÉ) se répètent.
export const TRAITS = {
  ESCORTE:     { col: '#7ab8ff', nom: ['ESCORTE', 'ESCORTÉE'] },     // bleue — la couleur de ses billes
  TELEPORTEUR: { col: '#c17aff', nom: ['TÉLÉPORTEUR', 'TÉLÉPORTEUSE'] }, // violet — la famille du saut
  MIROIR:      { col: '#e0aaff', nom: ['MIROIR', 'MIROIR'] },        // la bille renvoyée est violette
  FURIE:       { col: '#ff5c4d', nom: ['FURIE', 'FURIE'] },          // rouge — la teinte qui CROÎT
  GRAVITE:     { col: '#ffd166', nom: ['GRAVITÉ', 'GRAVITÉ'] },      // or — les anneaux qui se resserrent
};
export const TRAIT_KEYS = Object.keys(TRAITS); // l'ordre de la table borde le tirage

// X27 — LES KNOBS DES CINQ TRAITS : tous les nombres du comportement vivent
// ICI (table data-driven, comme ESCORTE X13c) — lus par boss.js ET main.js.
export const BTR = {
  ESC_R: 95,           // px — le rayon de l'orbite des escorteurs
  ESC_PERIOD: 6,       // s — UN tour complet de l'orbite
  ESC_HP_FRAC: 0.015,  // vie d'un escorteur : 1,5 % de la vie MAX du boss
  ESC_BACK: 8,         // s — un escorteur détruit revient après
  ESC_HIT_R2: 324,     // (18 px)² — la morsure tir du joueur × escorteur
  TP_EVERY: 9,         // s — le saut toutes les 9 s (JAMAIS pendant une ouverture)
  TP_GHOST: 0.7,       // s — le fantôme translucide précède le saut
  MIR_K: 6,            // 1 tir du joueur sur 6 qui touche le CŒUR repart
  MIR_SPEED: 180,      // px/s — la bille est LENTE (esquivable)
  MIR_CAP: 6,          // plafond des billes renvoyées À L'ÉCRAN
  FURY_STEP: 0.2,      // +20 % de cadence PAR pièce détruite (cumulable)
  GR_EVERY: 14,        // s — le cycle de l'aspiration
  GR_ANN: 0.8,         // s — l'annonce (les anneaux SE RESSERRENT)
  GR_DUR: 3,           // s — la durée de l'aspiration
  GR_FORCE: 60,        // px/s — le vaisseau GLISSE vers le boss (résistible)
};

// X27 BANC — `&btrait=ESCORTE,MIROIR` : la liste FORCÉE sur TOUT boss (noms
// en majuscules, séparés par des virgules ; les accents sont normalisés —
// TELEPORTEUR = TÉLÉPORTEUR). null = le tirage de l'étage fait foi.
let forcedTraits = null;
export function setBossTraits(s) {
  const ks = String(s ?? '').toUpperCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '') // É → E : les clés sont sans accent
    .split(',').map((x) => x.trim()).filter(Boolean);
  const out = [];
  for (const k of ks) {
    if (!TRAIT_KEYS.includes(k)) { console.warn(`X27 : trait inconnu « ${k} » — ignoré`); continue; }
    if (!out.includes(k)) out.push(k); // PAS de doublon : 2 traits DIFFÉRENTS
  }
  forcedTraits = out.length ? out : null;
}

// V1 : LA FRÉQUENCE DE BALAYAGE (rad/s) par modèle — data-driven ici, lue
// PARTOUT : le balayage du boss ET la visée anticipée du banc (main.js), qui
// en fait une prévision SINUSOÏDALE honnête (lead linéaire = décalage au
// virage : le vol du plomb ≈ un quart de période !).
export const SWEEP_W = { chimere: 0.8, matriarcha: 0.5, monolith: 0.8, architecte: 0.6, // X16c-bis : chimère 1,5 → 0,8 — à ω=1,5 le balayage filait plus vite que le SUIVI (mesure vague 15 : DPS ≈ 0 dès la phase 2 — le plomb n'atteint plus la cible) ; 0,8 = le rythme PROUVÉ du Monolithe tué en 31,7 s
  tisserand: 0.7, hydre: 0.45, prisme: 1.0, eclipse: 0.8 }; // X11a : un rythme par modèle (lu par la visée du banc aussi)

// ——— X6b LE CODEX BOSS : ce que l'écran BOSS dit de chaque modèle ——————————
// `pv` = sa table de PV À LA PREMIÈRE rencontre (X13d-bis : BOSS_TTK_TARGET ×
// REAL_DPS(vague) — la part réellement soutenue d'un vrai joueur fait foi).
// `phases` : les seuils PHASE_AT [66/15 %] — BX4 : TOUT le monde, l'Architecte compris
// — la phase finale est LA RAGE (cadence ×1,3). Data-driven : un nouveau modèle
// s'écrit ici.
export const BOSS_CODEX = {
  monolith:    { pv: '≈ 10,5 K PV', phases: '3 phases — seuils 66 % / 33 %, puis RAGE' },
  matriarcha: { pv: '≈ 48 K PV', phases: '3 phases — seuils 66 % / 33 %, puis RAGE' },
  chimere:    { pv: '≈ 63 K PV', phases: "3 phases — RAGE · Point faible : la tête qui s'ARME ou ATTAQUE mord ×2 (cabrage 1 s — elle se cabre, sa gueule se charge) ; les autres sont blindées · ph.2 : DEUX têtes en combo — elles se BRISENT · ph.3 : le CŒUR À NU riposte (ondes + salves radiales)" },
  // X13d-bis : les PV cités sont « TTK CIBLE × REAL_DPS » À LA PREMIÈRE
  // rencontre — la table MESURÉE du pilote (docs/dps-ref.json) × REF_REAL EST
  // la courbe ; « point faible » = LA mécanique à apprendre, écrite pour se lire
  // d'un regard. X16c-bis : la courbe est rattrapée sur le DPS RÉEL (BOSS_SHAPE)
  // — des TTK mesurés de 15-30 s, plus des PV supposés.
  tisserand:  { pv: '≈ 16 K PV', phases: '3 phases — LE MÉTIER : coupez les NŒUDS (4 morsures, TOUTE source) pour rompre la soie ; TOUS coupés → CHUTE ×3 pendant 3,5 s · ph.2 : le métier BALAYE — les nœuds se reforment plus vite · ph.3 : le COCON — coupez ses DEUX nœuds pour l’éclater' },
  hydre:      { pv: '≈ 52 K PV', phases: '3 phases — RAGE · Règle : frappe le CŒUR quand l’Hydre SE CABRE (têtes dressées 1 s → cœur toxique exposé ×3 pendant 2 s)' },
  prisme:     { pv: '≈ 68 K PV', phases: '3 phases — RAGE · Mécanique : SES FACETTES TOURNENT — toutes les quelques secondes UNE facette s’illumine (télégraphe), puis elles S’ALIGNENT 2 s : le CŒUR HEXAGONAL est EXPOSÉ ×3 · phase 2 : les jumeaux orbitent — des points de réfraction' },
  eclipse:    { pv: '≈ 106 K PV', phases: '3 phases — JOUR / NUIT : la frontière tourne ; dans le JOUR tu mord ×2 mais elle TE VISE, dans la NUIT tu es invisible à ses tirs… et ne mord qu’à ½ · TENIR la frontière 3 s SANS être touché = « COURONNE » ×3 · ph.2 : toutes les 10 s, JOUR et NUIT S’INVERTENT (l’anneau qui se ferme l’annonce) · ph.3 : ÉCLIPSE TOTALE — elle CHASSE ; rallume le petit soleil à chaque tir et GARDE-LE ALLUMÉ' },
  architecte: { pv: '≈ 48 K PV (étage 1)', phases: "3 phases — RAGE · Mécanique : il TRACE des MURS solides (tous les tirs s'y brisent) ; pendant un tracé SON NOYAU est exposé (×3) — détruisez le mur PENDANT son tracé : « TRAIT RATÉ », noyau exposé 3 s. Phase 2 : l'anneau et son ouverture, qu'il déplace. Phase 3 : il EFFACE tout et rappelle les PLANS FANTÔMES de l'étage" },
};

/** X6b : accès LECTURE aux couches cuites d'un boss (LE CODEX blit, jamais un path). */
export function bossSpriteOf(kind) { return bossSprites(kind); }

// ——— X13d LA TABLE DE RÉFÉRENCE DU DPS (docs/dps-ref.json — MESURÉE) —————————
// Le pilote du banc (`fullrun measure` : boss À 1 PV, achat auto, compétences,
// esquive) a MESURÉ son DPS SOUTENU vague par vague. La table ci-dessous en est
// la version LISSÉE — UN point toutes les 5 vagues :
//   · entre deux points : interpolation LOG-LINÉAIRE (log(dps) linéaire en
//     vague — la croissance du snowball EST exponentielle) ;
//   · au-delà du dernier point : extrapolation EXPONENTIELLE avec la pente des
//     20 DERNIÈRES vagues mesurées (REF_SLOPE — × dps par vague).
// TOUT L'ÉQUILIBRAGE SE PAIE DESSUS : PV des boss (BOSS_TTK_TARGET ci-dessous),
// masse des vagues et TTK plancher des ennemis (WAVE_CLEAR_TARGET /
// ENEMY_MIN_TTK — enemies.js). Les tables parallèles (BOSS_HP, palier ×30,
// sur-pas profonds) sont MORTES : la courbe du JOUEUR est LA référence.
export const REF_DPS = [ // [vague, dps] — LISSÉ de docs/dps-ref.json (1 point / 5 vagues)
  // Mesure X13d : `fullrun measure` (boss À 1 PV, run 1 — vague 120 atteinte en
  // ~24 min, 87 vagues journalisées). Lissage : moyenne GÉOMÉTRIQUE glissante
  // (fenêtre ±3 vagues, outliers > ×8 écartés) — le pic de la vague 14 (un mur
  // de dégâts AOE) ne contamine PAS la table. La courbe EST celle du pilote :
  // chaque point dit « ce que le joueur SOUTIENT À CETTE VAGUE-LÀ ».
  [1, 24], [5, 188], [10, 1763], [15, 4682], [20, 22189], [25, 51610],
  [30, 194244], [35, 1353839], [40, 2640073], [45, 3976407], [50, 6318961],
  [55, 13221561], [60, 21809306], [65, 22736010], [70, 21394801], [75, 27015813],
  [80, 45375456], [85, 62216107], [90, 73414343], [95, 75454621], [100, 76194260],
  [105, 107488305], [110, 208533569], [115, 359812921], [120, 530672009],
];
// Pente des 20 DERNIÈRES vagues mesurées (94 → 119 : croissance géométrique
// ×1,1405/vague) — l'extrapolation au-delà de la vague 120 s'y APPUIE. La
// mesure X13d s'arrête à 120 : c'est LA limite honnête de la table.
export const REF_SLOPE = 1.14; // × dps PAR VAGUE au-delà du dernier point mesuré

/** Le DPS de référence À LA VAGUE `wave` — interpolation log-linéaire entre les
 *  points lissés, extrapolation exponentielle au-delà. Lu au SPAWN seulement
 *  (jamais en boucle chaude) : Math.pow est bon marché. */
export function refDps(wave) {
  const T = REF_DPS;
  if (wave <= T[0][0]) return T[0][1]; // plancher : la vague 1
  for (let i = 1; i < T.length; i++) {
    if (wave <= T[i][0]) { // interpolation LOG-LINÉAIRE entre deux points
      const [w0, d0] = T[i - 1], [w1, d1] = T[i];
      return d0 * Math.pow(d1 / d0, (wave - w0) / (w1 - w0));
    }
  }
  const [wl, dl] = T[T.length - 1]; // extrapolation EXPONENTIELLE (pente mesurée)
  return dl * Math.pow(REF_SLOPE, wave - wl);
}

// ——— X13d-bis : LA PART DE REF_DPS QU'UN VRAI JOUEUR SOUTIENT —————————————
// REF_DPS a été MESURÉ boss À 1 PV — avec un pilote qui ACHÈTE PLUS VITE qu'en
// vraie partie. En vraie partie le pilote ne soutient que ×0,2-0,8 de REF_DPS
// (mesure X13d : le mur tombait à la vague 20 au lieu de 70-90). C'est CETTE
// part qui paie l'équilibrage : realDps(w) = REF_DPS(w) × REF_REAL. La table
// mesurée (REF_DPS / docs/dps-ref.json) reste INTACTE — seul le taux de
// conversion vit ici. Lu au SPAWN seulement (jamais en boucle chaude).
export const REF_REAL = 0.5; // part de REF_DPS qu'un vrai joueur soutient
/** Le DPS réellement SOUTENU À LA VAGUE `w` — la base de TOUT l'équilibrage
 *  (PV boss, masse de vague, PV plancher ennemi). Ne pas confondre avec refDps
 *  (la mesure du pilote à 1 PV : l'échelle haute de la table).
 *  DIF1 (v0.49.14) : il paie désormais sur LA TABLE LISSÉE refDpsLisse — les
 *  PV des ENNEMIS et des BOSS suivent la courbe SANS MARCHE ci-dessous. */
export function realDps(wave) { return refDpsLisse(wave) * REF_REAL; }

// ——— DIF1 (v0.49.14) : LA COURBE SANS MARCHE — REF_DPS LISSÉE ————————————
// Constat (banc Flèche) : la table MESURÉE s'emballait après la vague 20 —
// ×2,3 entre 20 et 25, ×3,8 entre 25 et 30, ×7 entre 30 et 35 (jusqu'à
// ×1,48 PAR VAGUE) alors que la puissance du joueur (forge par vague + cartes
// + arbre) montait régulièrement : « à partir du niveau 23 la difficulté
// prend un gap ». Correctif DIF1 : chaque PAS est borné à ×1,18 PAR VAGUE —
// la forme de la table est gardée, seule la marche disparaît. Les valeurs des
// vagues 1..200 sont mises EN CACHE AU CHARGEMENT (calcul UNE FOIS ; lecture
// ensuite, jamais en boucle chaude). Au-delà de 200, la pente mesurée
// REF_SLOPE (1,14) est déjà sous ×1,18 : prolongement direct.
const REF_LISSE_STEP = 1.18; // DIF1 : le pas MAX PAR VAGUE de la table lissée
const REF_LISSE_MAX = 200;   // horizon du cache (la table s'arrête à la vague 120)
export const REF_LISSE = (() => { // DIF1 : valeurs des vagues 1..200 — UNE FOIS
  const out = new Float64Array(REF_LISSE_MAX + 1); // indexé PAR VAGUE (0 : vide)
  out[1] = refDps(1); // départ : REF_DPS[0] (vague 1 — le plancher de refDps)
  for (let v = 2; v <= REF_LISSE_MAX; v++) // chaque pas ≤ ×1,18 PAR VAGUE
    out[v] = out[v - 1] * Math.min(refDps(v) / refDps(v - 1), REF_LISSE_STEP);
  return out;
})();
/** Le DPS DE RÉFÉRENCE LISSÉ à la vague `wave` : même forme que refDps mais
 *  AUCUN pas ne dépasse ×1,18 par vague — la marche du gap disparaît. C'est
 *  LUI qui paie les PV (via realDps) ; refDps reste la table MESURÉE brute. */
export function refDpsLisse(wave) {
  if (wave <= 1) return REF_LISSE[1]; // plancher : la vague 1 (comme refDps)
  if (wave <= REF_LISSE_MAX) return REF_LISSE[Math.round(wave)];
  // prolongation : pente mesurée (REF_SLOPE < ×1,18 — le pas n'est plus borné)
  return REF_LISSE[REF_LISSE_MAX] * Math.pow(REF_SLOPE, wave - REF_LISSE_MAX);
}

// ——— LE MUR : la pression pousse APRÈS la vague 70 —————————————————————————
// Cible X13d : le mur naturel du run 1 vit ENTRE 70 et 90. Avant MUR_FROM, la
// masse des vagues EST le temps de nettoyage ; après, elle durcit ×MUR_STEP par
// vague. SEULS leviers d'itération autorisés : MUR_STEP, BOSS_TTK_TARGET et
// WAVE_CLEAR_TARGET (enemies.js) — RIEN d'autre ne se recalibre.
export const MUR_FROM = 70;    // vague du mur — la bande 70-90 en est le juge
export const MUR_STEP = 1.12;  // × PAR VAGUE au-delà — la pente du mur
/** Le durcissement du MUR à la vague `w` (1 = la masse suit le DPS mesuré). */
export function mur(wave) { return wave <= MUR_FROM ? 1 : Math.pow(MUR_STEP, wave - MUR_FROM); }

// ——— LE TTK CIBLE D'UN BOSS À SA PREMIÈRE RENCONTRE —————————————————————————
// PV boss = TTK cible × REAL_DPS(vague) × MUR(vague) — la rencontre se joue en
// SECONDES DE COMBAT mesurées, plus en PV arbitraires. Cible du banc : 15-35 s
// à la PREMIÈRE rencontre (vagues 5/20/40/60). Le chrono (BOSS_TIME — X16h :
// 90 s, soit ≥ 2× la cible de combat) reste le FILET : un boss qui pend
// devient une vague de FARM.
// X13d — DEUX FULLRUNS : à la cible 25 s, CHAQUE boss de milieu de run
// touchait le chrono (le DPS EFFECTIF en combat de cible UNIQUE ne vaut que
// ×0,2-0,8 du REF_DPS : TISSERAND PV 554 K · chrono ×30 · run morte à 23).
// X13d-bis — LA CONVERSION : REF_DPS était mesuré boss À 1 PV (pilote qui
// achète trop vite) ; la part réellement soutenue est REF_REAL × REF_DPS
// (ci-dessus). Avec cette conversion, la cible remonte à 20 s — le milieu de
// la bande 15-35 s du JEU, plus celle du banc. SEUL levier recalibré ici.
export const BOSS_TTK_TARGET = 95; // X16n RÉ-ANCRAGE : 480 → 300 → 140/80 → 110 (pas mesurés — boss-check
                                    // X16n, SONDE x16n-dbg) — le re-bake dps-ref de X16m avait GROSSI la
                                    // table d'un coup : à 480, la PREMIÈRE rencontre vivait ses 120 s
                                    // pleines (le DPS du banc rampe PENDANT le combat — 82 → 473/s mesurés).
                                    // Cible X16n : la rencontre TOMBE dans ≈ 50-75 s (BOSS_FIGHT_TARGET =
                                    // 60) ; au-delà, LE RÉGULATEUR grossit la vie « drastiquement » (×5 par
                                    // affrontement, aucun plafond global) pour les très gros builds. Levier
                                    // d'itération AUTORISÉ (table MUR plus haut). Historique : 20 → 480 en
                                    // X16f-bis (la table évaporait les boss à T=20 : 3,3-7,8 s mesurés).
// X16e (retour joueur : « trop simple ») : LA VIE DES BOSS ×1,5 PAR-DESSUS
// BOSS_SHAPE — UN SEUL facteur nommé. Le filet anti-mur X16c-bis (« LE BOSS
// FAIBLIT ») reste la sécurité : si un boss déraille, c'est LUI qui le tombe.
export const BOSS_HARD = 1.5;

// ——— X16c-bis : LA COURBE DES BOSS — PLUS HAUTE AU DÉBUT, PLUS PLATE ENSUITE ——
// Mesure X16c (deux fullruns 1500 s) : le DPS réellement soutenu À LA PREMIÈRE
// rencontre ne suit PAS realDps — il le DÉPASSE aux petites vagues (FLÈCHE :
// ×3 à la vague 5 → le MONOLITHE tombait en 6,5 s au lieu de 15-30) et ne
// l'atteint plus aux grandes (DPS 2 000-6 600 à la vague 15 → la CHIMÈRE ratée
// 21 fois ; le TISSERAND vague 20 = MUR de 7 chronos contre 221 890 PV).
// Cette table EST le rattrapage MESURÉ de realDps vers des secondes de combat
// RÉELLES : lissée LOG-LINÉAIRE (même école que REF_DPS), bornée aux deux bouts.
//   · FORME(5) = 5,6 (MONOLITHE 10 528 PV) : mesuré DEUX FOIS — le DPS réel de
//     première rencontre de la FLÈCHE varie 380-674/s (tirage de cartes) : à
//     10 528 PV elle tombe en 15,6-27,7 s ✓ BANDE, et DÉMO (507/s mesuré) en
//     ≈ 20,8 s ✓ — le boss 5 DURE ≥ 15 s pour les DEUX dans la bande 15-30 s ;
//   · FORME(10) = 2,7 (≈ 48 K PV) : FLÈCHE ≈ 15 s ✓ bande ; DÉMO ≈ 40 s tué du
//     PREMIER coup — leur DPS y est en ratio ×2,65 : la bande 15-30 pour les
//     DEUX y est mathématiquement IMPOSSIBLE (documenté, pas un bug) ;
//   · FORME(15) = 1,35 (63 K PV) : DÉMO ≈ 30 s ✓ bande mesurée ; FLÈCHE ≈ 10 s
//     (son DPS y est ×3,1 — tué VITE mais tué) ;
//   · FORME(20) = 0,07 (≈ 16 K PV) : le TISSERAND est BRIDÉ par son ŒIL — DPS
//     effectif ~500/s pour la FLÈCHE quel que soit le build : sans ce plongeon
//     il restait un MUR (7 chronos à 221 890 PV, puis 45 s MÊME à ×0,25) ;
//   · FORME(25) = 0,1 (≈ 52 K PV) : la HYDRE (DÉMO ~3 075/s mesuré) tombe en
//     ≈ 17 s ✓ bande — la forme REMONTE (0,07 → 0,1) parce que realDps saute
//     ×2,3 entre 20 et 25 : c'est le PLAT le plus doux gardant l'hydre en bande ;
//   · FORME(30) = 0,035 (≈ 68 K PV) : le PRISME est lui aussi bridé (~2 000/s
//     mesurés chez DÉMO) — ≈ 34 s de première rencontre ; puis la courbe PLAT
//     à ~100-110 K PV (≤ 45 s + le filet en sécurité) — « plus haute au début,
//     plus plate ensuite ».
// RÈGLE DE LISSAGE : le rapport de PV entre deux boss consécutifs ne dépasse
// jamais ×1,6 par tranche de 5 vagues EN PLUS de la croissance de realDps —
// vérifié : les PV croissent ×0,25 à ×3,95 par tranche là où 1,6×realDps croît
// ×3,7 à ×15 — la borne n'est JAMAIS dépassée.
// X16f — LA FORME EST RE-ANCRÉE (DEUX FOIS MESURÉ — tools/x16f-probe.cjs) :
// son rôle ancien (« rattraper la mesure réelle », table fixe du bot) est repris
// par LE RÉGULATEUR (X16f-bis : REGUL.bossK — la durée de combat MESURÉE). Mesures : (1) la table X13c-bis (6,2 → 0,0005)
// donnait un MUR en vague 1-5 (TTK ×9, chrono jamais tenu) ET des boss qui
// EVAPORAIENT en vague 20+ ; (2) une forme PLATE ≈ 1 tient la vague 5 (~30 s ✓)
// mais le ratio DUEL/PIC SE DÉGRADE avec les vagues — le pic compte le splash,
// l'overkill et les obus de foule (×~6 en vague 15 : pic ~93k vs duel ~13k),
// donc la forme DOIT DESCENDRE pour qu'un boss meure dans SON chrono (45 s) à
// toute puissance. Re-ancrage FINAL : ~0,6 en vague 5 (mesuré : ~30 s ✓) →
// ~0,28-0,4 au-delà ; le MUR (mur(), vague 70+) reprend la pression. Le filet
// anti-mur (−25 %/échec) reste TEL QUEL : il borde la marge, il ne pilote plus.
const BOSS_SHAPE = [ // [vague, forme] — X23b-BIS : PLATE À 1. Le DPS RÉEL mesuré
  // (bossDps — fenêtre ~60 s, tout compris) × BOSS_FIGHT_TARGET (100 s, dps.js)
  // PORTE LA CIBLE : la forme ne se cale PLUS sur le bot des bancs ni sur un
  // ratio duel/pic (X16f/X23b — ANNULÉS : « les boss meurent encore BEAUCOUP
  // trop vite »). Elle ne s'ÉCARTE de 1 QUE pour une MÉCANIQUE du boss :
  // l'ŒIL du TISSERAND masque le DPS effectif (~500/s quel que soit le build —
  // mesure X16c) d'où son ×1,3. Le PLANCHER ×3 (0.36.0) borde le reste.
  [1, 1], [5, 1], [10, 1], [15, 1], [16, 1],
  [20, 1.3], // TISSERAND — ŒIL : le seul ajustement « mécanique » (ci-dessus)
  [25, 1], [30, 1], [45, 1], [60, 1],
];
/** X23b-BIS — LA FORME D'AVANT (X16f / 0.36.0) : ELLE NE PILOTE PLUS RIEN —
 *  c'est la RÉFÉRENCE DU PLANCHER (jamais moins de ×3 la vie d'un boss à sa
 *  vague). Recomposée depuis les ancrages documentés : [1,0.6],[5,0.6] (les
 *  deux tables l'ont) puis la dérive X16f mesurée « forme(5→20) = ×0,47 » →
 *  [20] = 0,28 ; la bande « ~0,28-0,4 au-delà » (README X16f) donne [25] = 0,3
 *  et la queue X16f au-delà de 30 ([30,45,60] — la zone que X23b avait laissée
 *  INTACTE). L'interpolation est celle d'avant : log-linéaire (shapeAt). */
const BOSS_SHAPE_0 = [
  [1, 0.6], [5, 0.6], [20, 0.28], [25, 0.3], [30, 0.3], [45, 0.34], [60, 0.4],
];
/** Interpolation LOG-LINÉAIRE entre deux ancres — la forme d'une table à `w`. */
function shapeAt(T, w) {
  if (w <= T[0][0]) return T[0][1]; // plancher : la vague 1
  for (let i = 1; i < T.length; i++) {
    if (w <= T[i][0]) {
      const [w0, s0] = T[i - 1], [w1, s1] = T[i];
      return s0 * Math.pow(s1 / s0, (w - w0) / (w1 - w0));
    }
  }
  return T[T.length - 1][1]; // au-delà de la dernière ancre : PLAT
}
/** La COURBE des boss à la vague `w` — multiplicateur de DPS × BOSS_FIGHT_TARGET.
 *  Lu au SPAWN seulement (jamais en boucle chaude). */
export function bossShape(wave) { return shapeAt(BOSS_SHAPE, wave); }
/** La forme 0.36.0 à la vague `w` — LE PLANCHER du boss (×3, plus bas). */
function bossShape0(wave) { return shapeAt(BOSS_SHAPE_0, wave); }

// X23b-BIS — LE CHRONO LAISSE ~1,8× LA CIBLE DE COMBAT : un combat de
// BOSS_FIGHT_TARGET (100 s) doit pouvoir se JOUER. Le filet anti-mur (−25
// %/échec) reste : un joueur qui échoue n'est jamais bloqué. X23b-BIS : +60 s
// partout (120 → 180) — la cible monte, le temps de play suit.
export const BOSS_TIME = 180;          // s — le chrono de TOUS les boss (X9a ; X16n : 90 → 120 ; X23b-BIS : 120 → 180)
export const BOSS_TIME_ARCH = 210;     // s — L'ARCHITECTE tient SON chrono (X16n : 120 → 150 ; X23b-BIS : 150 → 210)

// ——— T4 : LES TROIS PHASES (les seuils et rythmes, eux aussi data-driven) —
const PHASE_AT = [0.66, 0.15]; // X26 A3 : seuils de VIE — la DERNIÈRE phase (RAGE) COUMINE SOUS 15 %
// BX4 : l'ARCHITECTE PASSE AU CADRE COMMUN — TROIS phases comme tout le monde
// (X5b : il comptait jusqu'à QUATRE, PHASE_AT_ARCH est MORT). Sa surprise vit
// dans sa phase 3 : les murs s'EFFACENT et les plans fantômes de l'étage
// reviennent — UNE attaque chacun, en blanc (tickArchi / archGhosts).
// X16n — LES VERROUS DE PHASE SONT MORTS (X16h : BOSS_GATES + l'absorption +
// les étincelles/CHIFFRES GRIS de BOSS_HOOK) : « l'invincibilité est chiante —
// ça ne sert à rien de lui en infliger pendant ces périodes ». CHAQUE DÉGÂT
// COMPTE TOUJOURS ; la difficulté se paie en BARRES ET EN GÉNÉRATEURS, plus
// en secondes perdues. Les 3 PHASES restent (aux tiers de la vie TOTALE).
//
// ——— X16N : LES BARRES DE VIE EMPILÉES (l'école Tap Titans) ——————————————
// La vie TOTALE se découpe en N barres ÉGALES ; la palette de 6 couleurs
// TOURNE (la première à tomber est rouge, puis orange, jaune…). N croît avec
// les boss : 6 au boss de la vague 5, +2 par boss suivant, plafond 30 ;
// l'ARCHITECTE paie ×1,5. Chaque barre vidée : éclat + son sec + pièces d'or
// (≈ 2 % de l'or du boss PAR barre — câblé dans main.js).
export const BOSS_BAR_COLORS = ['#ff5c4d', '#ff9f43', '#ffd166', '#5cffb0', '#2bd0ff', '#b06cff'];
export function bossBarsFor(index, isFinal) { // index ≥ 1 (bossInfoFor) : vague 5 → index 1
  return Math.min(30, Math.round((6 + 2 * (index - 1)) * (isFinal ? 1.5 : 1))); // plafond APRÈS le ×1,5
}

// ——— X16N : LE BOUCLIER À GÉNÉRATEURS (chaque changement de phase) ————————
// 2 générateurs en phase 2, 3 en phase 3 (l'Architecte paie CHAQUE palier).
// Des ANCRES FIXES sur les flancs (JAMAIS d'orbite), chacun SA petite barre
// de vie. Tant qu'un tient, le corps ne prend que 25 % (JAMAIS 0) ; les 75 %
// absorbés sont CONVERTIS : or plafonné (10 % de l'or du boss PAR bouclier) +
// `onShieldAbsorb(dmg)` — le crochet que X21 prévoyait de brancher sur sa
// jauge de surcharge d'esquive. S2 : cette jauge est MORTE — le crochet reste
// NULL pour toujours (la surcharge n'a jamais été branchée qu'une saison).
export const SHIELD_HOOK = { onShieldAbsorb: null };

// ——— X26 : LE BOUCLIER À GÉNÉRATEURS DEVIENT LES PIÈCES (POINTS FAIBLES) ———
// UN seul système : les ancres X16n MUTENT (this.pieces), pas de doublon. Le
// NOMBRE suit l'ÉTAGE (2 · 3 · 4+) ; les TYPES par modèle — chaque boss porte
// AU MOINS un CANON et un BOUCLIER (BOSS1a : le SYSTÈME vit, mais les 8 boss
// ne portent plus RIEN — les 8 listes PIECE_MIX sont VIDES). CANON (rouge) : porte une attaque — sa
// chute l'ÉTEINT (CARRY) · BOUCLIER (cyan) : tant qu'un vit, le cœur ne prend
// que 40 % · RÉACTEUR (orange) : le boss se déplace ×1,3 plus VITE — tombé, il
// RALENTIT et TREMBLE · INVOCATEUR (violet) : 3 petits ennemis / 12 s.
const PIECE_MIX = { // l'ordre de la table PIECE_OFF ; les DEUX premières : C puis B
  // BOSS1a — plus AUCUNE pièce X26 (canon / bouclier / réacteur / invocateur,
  // ⊕ et ⊙) pour les 8 boss : chacun ne porte QUE sa mécanique BX. Les listes
  // VIDES passent par le chemin zéro-pièce de deployPieces (`??` ne remplace
  // PAS une liste vide) : bOn/rOn/iOn à 0 → « bouclier vivant : cœur ×40 % »
  // ne s'applique plus. Le SYSTÈME reste entier (CARRY, PIECE_OFF, dessin).
  monolith: [], matriarcha: [], chimere: [], tisserand: [],
  hydre: [], prisme: [], eclipse: [], architecte: [],
};
const CARRY = { // X26 B2 — QUE PORTE CHAQUE CANON (une attaque par canon)
  monolith: ['rayon', 'anneau'], matriarcha: ['salves', 'nuées'],
  chimere: ['salves', 'anneau'], tisserand: [], // TIS1a : plus de tirs génériques (orbe/anneau) — les vraies attaques arrivent en TIS1b/c
  hydre: [], prisme: ['orbe', 'rayon'], // HYD4a : plus de salves/anneau génériques — l'Hydre vit de LA RÈGLE
  eclipse: ['nuées', 'anneau'], architecte: ['rayon', 'anneau'],
};
const PHASE_LEARN = { // X26 A3 — ce que CHAQUE phase AJOUTE (null : natif déjà)
  monolith: { 2: null, 3: 'anneau' }, matriarcha: { 2: 'salves', 3: 'nuées' },
  chimere: { 2: 'anneau', 3: null }, tisserand: {}, // TIS1a : RIEN n'est appris — l'éventail générique et les salves sont MORTS ; TIS1b/c apporteront LEUR attaque
  hydre: {}, prisme: { 2: null, 3: null }, // HYD4a : RIEN n'est appris — le cabrage EST tout
  eclipse: { 2: 'nuées', 3: 'anneau' }, architecte: { 2: null, 3: null, 4: null },
};
const PHASE_LEARN_DEF = { 2: 'anneau', 3: 'salves' }; // le repli data-driven
const PIECE_HP_FRAC = 0.07;   // X26 B3 — la vie d'une PIÈCE : 7 % de la vie MAX du boss
// Les ancres DES PIÈCES (X26 B1), en FRACTION de la coque — la table X16n est
// ÉTENDUE À 4 : les deux flancs, le haut, puis le VENTRE (étages ≥ 3).
const PIECE_OFF = [[-0.8, -0.05], [0.8, -0.05], [0, -0.74], [0, 0.6]];
const PIECE_R = 22;     // px — rayon de morsure (subHit) : X26b ALIGNÉ sur le
                        // pictogramme de rayon 22 — la morsure suit LA LECTURE
const REACTOR_MUL = 1.3;      // X26 B2 — le RÉACTEUR vivant : le boss se déplace ×1,3
const OPEN_TELE = 0.8;        // X26 C2 — l'ANNONCE avant l'ouverture (halo + son court)
const OPEN_DUR = 3;           // X26 C3 — la fenêtre OUVERTE : cœur ×3, plus de tirs
const OPEN_MUL = 3;           // X26 C3 — le cœur prend ×3 pendant l'ouverture
const ARMOR_MUL = 0.25;       // BAL-A — L'ARMURE : hors fenêtre (openState ≠ 2) le CORPS des
                              // huit boss à mécanique ne mord qu'à ×0,25 — ce sont les PIÈCES
                              // (runes, têtes, œufs, nœuds…) qu'on vise pour OUVRIR la fenêtre
const ARMORED_KINDS = new Set(['monolith', 'matriarcha', 'chimere', 'architecte',
  'tisserand', 'hydre', 'prisme', 'eclipse']); // BAL-A : les HUIT boss à mécanique
const OPEN_EVERY1 = 12;       // X26 C1 — le cycle d'ouverture, PHASE 1
const OPEN_EVERY2 = 10;       // …phase 2
const OPEN_EVERY3 = 8;        // …phase 3+

// ——— BX1 / MONO3 — LE MONOLITHE VITRINE : « FAIS TIRER L'ŒIL → FRAPPE L'ŒIL » ——
// L'ŒIL CENTRAL est LE POINT FAIBLE : il est FERMÉ par défaut (paupière) ; quand
// le REGARD l'ouvre, SEULE sa boîte mord ×3 — tout le reste du mur garde l'armure
// ×0,25. Les runes allumées mordent toujours (le mur remonte) mais n'ouvrent
// PLUS de fissure. Trois attaques (les anciennes — pluie d'éclats + lasers des
// runes éteintes — sont MORTES, remplacées) :
const MONO_RUNE_R = 30;       // px — rayon de morsure d'une rune (subHit) ; le disque allumé se peint à 24
const MONO_FX = [0.15, 0.325, 0.5, 0.675, 0.85]; // fractions de largeur des CINQ alvéoles du mur (= les runes)
const MONO_SOCKET = 46 / 328; // centre des alvéoles : 46 px du BAS de l'image (1024 × 328)
const MONO_PUSH = 0.12;       // rune touchée → la bande recule de CETTE fraction (plafond 0,5)
const MONO_LIT_T = 8;         // s — une rune ignorée s'éteint (la gravure retourne à l'ombre)
const MONO_LIT_P1 = 4.5;      // s — phase 1 : UNE rune à la fois
const MONO_LIT_P2 = 3;        // s — phase ≥ 2 : le RYTHME ne change pas, seul le NOMBRE monte (3 par 3 en phase 3)
// ——— MONO3 — LE CONTRAT `dangers` AVEC main.js (FX1) : un POOL de 8 entrées
// ({ on, kind, x, y, r, w, x0, y0, x1, y1, fx, lethal, graze, notch0, notch1 })
// en COORDONNÉES MONDE. `lethal` : le cœur touche (1 vie) ; `graze` px : la
// marge de frôlement qui applique fx ('ralenti'|'petrif'|'brule'|'cadre'|
// 'ebloui'|''). Et `fxHit` : 1 coup moyen / 2 gros coup — main.js fait le
// juice et remet à 0. Alloué AU SPAWN (jamais une allocation par image).
const MONO3_DANGER_N = 8;     // le pool du contrat partagé
const MONO3_RING_POOL = 4;    // les ondes de pushRing — pool (réutilisable par TOUS les boss)
const MONO3_RING_DASH = [8, 7]; // le pointillé de l'annonce — table HOISTÉE (zéro allocation)
// La couleur de l'ANNEAU = la couleur de l'EFFET (école FX_RIM de projectiles.js)
const FX_RING_COL = { petrif: '#9aa4ad', ebloui: '#ffd166', brule: '#ff8c2e', cadre: '#ffffff', ralenti: '#7ab8ff' };
// ——— MONO3 — L'ŒIL ET SES TROIS ATTAQUES (toutes les annonces ≥ 0,8 s) ———
const MONO3_EYE_HW = 30;      // px — la demi-largeur de la boîte de l'œil (≈ 60 × 40 px)
const MONO3_EYE_HH = 20;      // px — la demi-hauteur
const MONO3_EYE_FY = 118 / 328; // fraction DEPUIS LE HAUT de l'image du mur : le centre de l'œil (boss-monolith-mur)
const MONO3_SALVE1 = 6;       // s — la salve de runes, phase 1
const MONO3_SALVE2 = 4.5;     // s — …phase ≥ 2
const MONO3_CHARGE = 1;       // s — la CHARGE : lueur qui grossit + étincelles convergentes + colonnes annoncées
const MONO3_WAVES = 6;        // vagues rapides par trait — le « trait vertical dense »
const MONO3_WAVE_T = 0.05;    // s — entre deux vagues d'une salve
const MONO3_SV2 = 1.2;        // s — phase ≥ 2 : la DOUBLE salve (décalée d'une demi-colonne)
const MONO3_LOOK = 9;         // s — le regard de l'œil, phase ≥ 2
const MONO3_LOOK_P1 = 10;     // s — MONO4 : le REGARD COURT de la phase 1, toutes les 10 s
const MONO3_LOOK_P1_T = 3;    // s — …l'ŒIL OUVERT cette fenêtre (SANS laser) : la règle
                              //     (« frappe l'œil ouvert ») s'apprend dès la phase 1
const MONO3_LOOK_ANN = 0.9;   // s — l'annonce : l'iris se charge + trait fin rouge de départ
const MONO3_LOOK_SW = 2.2;    // s — le balayage du LASER (gauche→droite ou l'inverse)
const MONO3_LOOK_TAIL = 1.5;  // s — l'œil RESTE ouvert après le balayage (×3 dans sa boîte)
const MONO3_LOOK_A = 0.85;    // rad — l'amplitude du balayage (± 49°)
const MONO3_LOOK_GRACE = 26;  // px — le frôlement du rayon (fx 'ebloui')
const MONO3_BEAM_W = 24;      // px — l'épaisseur du rayon (entrée 'beam')
const MONO3_FREE = 45;        // px — la bande ÉPARGNÉE sous l'œil (90 px : le joueur frappe dessous)
const MONO3_CR = 12;          // s — l'ÉCRASEMENT, phase 2 (GROS COUP)
const MONO3_CR3 = 8;          // s — …phase 3 : toutes les 8 s
const MONO3_CR_ANN = 1.2;     // s — l'annonce : la BANDE rouge au sol (≥ 1,0 s) + le recul
const MONO3_CR_BACK = 0.6;    // s — l'anticipation : RECUL de 40 px + écrasement ×0,92
const MONO3_CR_DIVE = 0.2;    // s — la PLONGÉE de 160 px
const MONO3_CR_UP = 0.8;      // s — le RETOUR
const MONO3_CR_OFF = -40;     // px — le recul du mur (le dessin recule)
const MONO3_CR_DIP = 160;     // px — la plongée (le mur frappe le sol)
const MONO3_CR_SQ = 0.92;     // l'écrasement VERTICAL du dessin pendant l'anticipation
const MONO3_NOTCH = 110;      // px — la largeur de l'encoche VERTE sûre (jamais au bord)
const MONO3_RING_V = 520;     // px/s — l'onde de l'impact : sa vitesse
const MONO3_RING_R = 700;     // px — …son rayon final
const MONO3_RING_W = 18;      // px — …son épaisseur (fx 'petrif' · graze 30)
// ——— MONO5 — LE POLISH DU MONOLITHE : « UN LASER QUI FAIT PEUR » ————————————
// Retour joueur : le faisceau du REGARD est TROP FIN (un fil de 6 px) et les
// BOULONS de la salve ressemblent à des TÊTARDS (goutte blanche + longue queue).
// Tous les nombres vivent ICI — data-driven comme le reste du fichier.
const MONO5_CORE_MUL = 3;       // × MONO3_BEAM_W — le faisceau AU CŒUR (≈ 40 px à l'écran avec sa lueur)
const MONO5_HALO_MUL = 2.2;     // × le cœur — le HALO additif (teinte de l'ère)
const MONO5_HALO_A = 0.35;      // …son alpha — doux : la règle « réduire les flashs » tient
const MONO5_PULSE = 0.15;       // ±15 % — la respiration du HALO (largeur)
const MONO5_AB_OFF = 3;         // px — l'ABERRATION CHROMATIQUE : franges rouge/bleu décalées
const MONO5_AB_A = 0.2;         // …leur alpha — léger, ET SEULEMENT sur le faisceau (jamais l'écran)
const MONO5_AB = [['#ff5040', -MONO5_AB_OFF], ['#5a7dff', MONO5_AB_OFF]]; // la table HOISTÉE des deux franges (zéro allocation)
const MONO5_IMP_MUL = 1.5;      // × `laser-impact` — l'impact grossit au point de chute
const MONO5_BOLT_MUL = 1.8;     // × le sprite `boulon-rune` — la tête du boulon SE LIT
const MONO5_SPARK_EVERY = 0.28; // s — une étincelle au point d'IMPACT PORTÉ pendant le balayage
// VFX1 — LA TEINTE DES EFFETS DU MONOLITHE : les planches du kit sont NEUTRES,
// on teinte À L'EXÉCUTION PAR ÈRE (cuit UNE fois par couple dans vfx.js) —
// néon : le violet/magenta du Monolithe · holo : le cyan · métal/réel : la
// couleur de l'ère du boss (liseré de son DA — réglable ici, une table).
const MONO_TINT = { neon: '#b06cff', holo: '#35e0ff', metal: '#9fb2c8', reel: '#35e0ff' };
function monoTint() { return MONO_TINT[bossEraOf()] || '#b06cff'; }

// ——— BX2 — LA MATRIARCHE « LA RUCHE MÈRE » : sa pondaison, ses œufs et son
// vol nuptial. La mécanique signature (boss-design.md §2) : elle POND des œufs
// sur l'arène ; un œuf BRISÉ PRÈS D'ELLE explose et la blesse (rayon 120 px) ;
// 3 œufs sur elle d'affilée = l'EFFONDREMENT (punition ×3, 3 s).
const MAT_EGGS = 5;            // pool d'œufs (normaux + L'ŒUF DORÉ) — zéro allocation par image
const MAT_LAY_EVERY = [4, 3];  // s : un œuf NORMAL toutes les ~4 s (P1) / 3 s (P2+) — HORS fenêtre (matBusy) · MAT1c : table
const MAT_LAY_TEL = 0.9;       // s : l'ANNONCE au sol avant la ponte (anneau rose) — permissif 0,9-1,1
const MAT_LAY_MAX = 3;         // au plus TROIS œufs normaux à la fois — menace gérable, jamais de mort
const MAT_HATCH_T = 5;         // s : un œuf normal IGNORÉ ÉCLOIT en ÉLITE au bout de 5 s
const MAT_EGG_R = 20;          // px : rayon de morsure d'un œuf (subHit) — le DORÉ : × MAT_GOLD_MUL
const MAT_EGG_HP = 0.015;      // fraction de la VIE MAX du boss — la coquille des œufs NORMAUX (MAT1d : 3,5 % → 1,5 %)
const MAT_LAY_R0 = 120;        // px : la place d'un œuf — de 120 à MAT_LAY_R1, sous / sur les côtés
const MAT_LAY_R1 = 220;        // px : …jamais plus loin ; MAT_LAY_PAD recale TOUT dans l'écran
const MAT_LAY_PAD = 56;        // px : la marge écran d'un œuf — il EST dans l'écran
const MAT_GOLD_MUL = 1.4;      // × : le DORÉ est GROS — sa morsure (subHit) et son dessin
const MAT_GOLD_HP = 0.025;     // fraction de la VIE MAX du boss — la coquille du DORÉ (mord en BRUT)
                               // MAT1d : 5 % → 2,5 % — ~70 s de DPS soutenu (BAL-C) : à 5 %, l'œuf
                               // demandait ~3,5 s de tir PILE DESSUS ; à 2,5 %, la boucle principale
                               // d'un joueur permissif le casse en ~1,5-2 s — presque à chaque cycle.
const MAT_GOLD_T = [7, 6, 5];  // s : le cycle du DORÉ par phase (P1 7 · P2 6 · P3 5) — LA RÈGLE UNIQUE
const MAT_GOLD_TEL = 1;        // s : l'ANNONCE du doré — elle brille d'or 'lighter' et se contracte
const MAT_GOLD_LIFE = 7;       // s : la vie du doré — ignoré, il ÉCLOIT en ÉLITE (la punition)
                               // MAT1d : 6 → 7 s — la fenêtre de CASSE est confortable.
const MAT_GOLD_BAND = [0.25, 0.75, 0.4, 0.65]; // MAT1d — la BANDE DE POSE du doré EN P3 (vol nuptial) :
                               // x entre 25 % et 75 % de W, y entre 40 % et 65 % de H — la moitié
                               // BASSE-CENTRALE de l'écran : posé DANS l'arène, JAMAIS sur l'orbite.
const MAT_GOLD_OPEN = 2.5;     // s : CASSÉ → le cœur S'EXPOSE (openState 2 · ×3 via OPEN_MUL)
const MAT_OWN = 9;             // la famille `own` de la ruche dans le contrat dangers (CHI8)
const TISS_OWN = 10;           // la famille `own` du TISSERAND (CHI8) — la portent : les TOILES (TIS1b), le FIL BALAYANT de P2 et l'ANNEAU du COCON de P3 (TIS1c)
// ——— TIS1b : SALVE DE SOIE et FILET (les DEUX attaques au créneau du métier) —
const TIS_AT_CAD = [3.4, 3];   // s — une attaque toutes les 3,4 s (P1) / 3 s (P2+) HORS chute (tissAtk ; alternance `tissFlip` — école MAT_AT_CAD)
const TIS_COL = '#5cffb0';     // le vert SOIE (BOSS_TYPES) — la lueur du charge-glow et les pointillés du FILET
const TIS_SV_ANN = 0.9;        // s — l'ANNONCE de la SALVE : l'abdomen SE GONFLE, lueur verte (permissif 0,9-1,2)
const TIS_SV_N = 6;            // fils-projectiles de l'ÉVENTAIL
const TIS_SV_V = 130;          // px/s — LENTS (frôler = ralenti + ultime ; TIS0 côté main.js)
const TIS_SV_FAN = 0.55;       // rad — ±0,55 AUTOUR de la visée vers le joueur
const TIS_FIL_ANN = 1.0;       // s — l'ANNONCE du FILET : le cercle POINTILLÉ r TIS_WEB_R FIGE sa position (il ne suit PAS)
const TIS_WEB_R = 60;          // px — rayon du filet (entrée 'disc' : lethal FAUX, graze 0, fx 'ralenti')
const TIS_WEB_T = 3;           // s — la TOILE reste au sol (TOILE COLLANTE)
const TIS_WEB_N = 2;           // au plus DEUX toiles au sol (ECL6 si boucle — pool FIXE)
const TIS_SILK_N = 24;         // RÉFÉRENCES de dessin des fils-projectiles (pool FIXE — zéro allocation)
// ——— TIS1c : LE FIL BALAYANT (P2) et l'ANNEAU DU COCON (P3) — les DEUX gros
// coups qui TUENT au contact plein (frôler = RALENTI + ultime, fx 'ralenti').
const TIS_SW_EVERY = 8;        // s — LE CYCLE : un FIL BALAIE toutes ces secondes (jamais pendant tissBusy)
const TIS_REFORM_FALL = 4;     // s (TIS3) — après une CHUTE, les nœuds DORMENT cela AVANT leur reforme annoncée…
const TIS_FALL_GAP = 6;        // s (TIS3) — garde anti-enchaînement : ≥ 6 s entre la FIN d'une chute et son DÉBUT suivant
const TIS_SW_ANN = 1.2;        // s — l'ANNONCE : le fil qui va balayer s'illumine BLANC et PULSE (permissif)
const TIS_SW_T = 2.5;          // s — LE BALAYAGE : l'entrée 'beam' balaie pendant ce temps
const TIS_SW_BACK = 1.5;       // s (TIS5) — RETARD DE REPRISE : au début d'une chute tisSwT = min(tisSwT, ce délai) → le balayage est DÛ ce délai après sa FIN (l'horloge GÈLE pendant la chute)
const TIS_SW_MUL = 3;          // × — le métier tourne TROIS fois plus vite PENDANT le balayage
const TIS_SW_W = 10;           // px — l'épaisseur du fil (entrée 'beam' : lethal · graze TIS_SW_GRAZE)
const TIS_SW_GRAZE = 22;       // px — la marge de frôlement du fil balayant
const TIS_COC_ANN = 1.2;       // s — l'ANNONCE du COCON : cercle pointillé AVANT que l'anneau ne devienne létal
const TIS_COC_W = 14;          // px — l'épaisseur de l'anneau (entrée 'ring' : lethal · graze TIS_COC_GRAZE)
const TIS_COC_GRAZE = 24;      // px — la marge de frôlement de l'anneau du cocon
const MAT_ROLL_V = 46;         // px/s : phase 2 — les œufs ROULENT vers le joueur
const MAT_ORB_R = 150;         // px : phase 3 — l'ORBITE LENTE du vol nuptial tourne À CE RAYON…
const MAT_ORB_V = 0.5;         // rad/s : …SA vitesse angulaire (LENT — MAT1c)
const MAT_ORB_CX = 0.5;        // fraction de W : le centre de l'orbite — LE MILIEU…
const MAT_ORB_CY = 0.3;        // fraction de H : …autour du centre HAUT de l'arène (MAT1c)
const MAT_TRL_EVERY = 0.5;     // s : la traînée du vol nuptial — 1 LARVE toutes les…
const MAT_TRL_V = 100;         // px/s : …cet axe vers le BAS (fx 'ralenti' — larve MIEL)
const MAT_TRL_N = 8;           // slots : le pool de RÉFÉRENCES round-robin (matTrl — lazy)
// —— MAT1b — LARVES & PULSE DE RUCHE : les DEUX attaques de la ruche — une
// toutes les MAT_AT_CAD s HORS fenêtre (matAtk ; alternance `matFlip`).
const MAT_AT_CAD = [3.4, 3];   // s — une attaque toutes les 3,4 s (P1) / 3 s (P2+)
const MAT_LV_TEL = 0.9;        // s — l'ANNONCE des larves : l'abdomen pulse, lueur miel (permissif 0,9-1,1)
const MAT_LV_COL = '#ffb84a';  // le MIEL — la teinte du charge-glow ET des larves (poison-glob teinté)
const MAT_LV_N = 7;            // larves PAR ÉVENTAIL — lentes (MAT_LV_V) : le joueur les contourne
const MAT_LV_V = 120;          // px/s — la vitesse d'une larve
const MAT_LV_SZ = 16;          // px — la boîte de collision d'une larve (son sprite fait 48)
const MAT_LV_FAN = 0.6;        // rad — l'ÉVENTAIL : ±MAT_LV_FAN AUTOUR de la visée vers le joueur
const MAT_PR_V = 260;          // px/s — l'onde du PULSE DE RUCHE
const MAT_PR_RW = 0.75;        // × H — son rMax : l'onde COVERL'ARÈNE (école HYD_GAZ_RW)
const MAT_PR_W = 18;           // px — l'épaisseur de son anneau
const MAT_PR_GRAZE = 24;       // px — sa marge de frôlement (école HYD_GAZ_GRAZE)
const MAT_PR_COL = '#ffcf5c';  // l'OR DE LA RUCHE — son shockwave-ring teinté (école CHI11)

// ——— BX3 / CHI6 — LES TROIS TÊTES DE LA CHIMÈRE : « Trois têtes, un cœur » ——
// CHI6 — LA VITRINE : UNE SEULE RÈGLE DE POINT FAIBLE. La tête qui S'ARME
// (cabrage CHI_ARM s : recul de CHI_ARM_BACK px le long DE SON cou puis
// retour, sa gueule SE CHARGE — charge-glow teinté de son élément en 'lighter'
// qui GROSSIT — ses yeux brillent) ou ATTAQUE est VULNÉRABLE ×2 ; les autres
// têtes et le corps sont BLINDÉS (armure). Le cycle d'éveil toutes les 7 s est
// MORT : la tête « éveillée » EST celle qui s'arme/attaque. TROIS ATTAQUES
// SIGNATURE (télégraphe commun ≥ 0,9 s) : LION — souffle de feu en CÔNE vers
// le joueur (dangers 'cone' + deux flaques de feu 'disc') · SERPENT — cinq
// GLOBES de poison lents qui suivent le joueur puis flaques 'disc' · BOUC —
// ligne de visée rouge-blanc puis décharge en LIGNE ('beam', ÉCLAIR zigzag —
// GROS COUP fxHit 2). Phase 1 : UNE tête, l'ordre LION → SERPENT → BOUC
// enseigne les trois. Phase 2 : DEUX têtes en COMBO — et les têtes SE BRISENT.
// Phase 3 : têtes repliées, le CŒUR À NU riposte (ondes pushRing + salves
// radiales). Les anciennes attaques — éventail/onde/ligne de chiFire et
// l'HÉRITAGE des têtes brisées — sont MORTES, remplacées par celles-ci.
const CHI_HEADS = 3;          // LION · SERPENT · BOUC — le pool naît UNE fois (construteur)
const CHI_ANCHOR = [[0, -1.18], [-0.72, -0.86], [0.72, -0.86]]; // ancrages des têtes (fraction de la coque) — AU-DESSUS du corps, comme les têtes de l'Hydre · BXA : ALIGNÉS SUR L'IMAGE (boss-chimere.png) — l'OR (LION, i=0) au CENTRE, le VERT (SERPENT, i=1) à GAUCHE, le ROUGE (BOUC, i=2) à DROITE
const CHI_STYLE_C = ['#ffcf5c', '#6fdc7c', '#e04a34']; // DA : LION or · SERPENT vert · BOUC rouge
const CHI_HEAD_R = 24;        // px — rayon de morsure d'une tête (subHit)
const CHI_HEAD_R2 = CHI_HEAD_R * CHI_HEAD_R;
const CHI_BODY_MUL = 0.35;    // corps et têtes BLINDÉES ne mordent que ça — il faut VISER
const CHI_HEAD_HP = 0.13;     // fraction de la vie MAX — phase ≥ 2 : les têtes SE BRISENT
const CHI_RVEIL_MUL = 2;      // × — la punition de la Chimère : fenêtre OUVERTE (hit()) ET tête qui s'ARME/ATTAQUE (subHit — la règle CHI6)
// ——— CHI6 LE CABRAGE COMMUN (la télégraphe des trois attaques) ——————————————
const CHI_ARM = 1.0;          // s — la tête SE CABRE (l'annonce ≥ 0,9 s) : recul le long du cou puis retour, gueule qui SE CHARGE, yeux qui brillent — PENDANT tout le cabrage ELLE mord ×2
const CHI_ARM_BACK = 10;      // px — le RECUL le long du cou (le dessin le joue : sinusoïde recul→retour)
const CHI_FIX = 0.2;          // s — la visée SE FIGE ce moment avant le tir (cône du Lion, éclair du Bouc)
// ——— CHI6 LES RYTHMES ET LES TROIS ATTAQUES ——————————————————————————————
const CHI_P1_T = 3.2;         // s — P1 : UNE attaque toutes les 3,2 s — l'ordre LION → SERPENT → BOUC
const CHI_P2_T = 3.8;         // s — P2 : un COMBO de DEUX têtes toutes les 3,8 s
const CHI_CONE_T = 0.8;       // s — le souffle de feu EST actif (l'entrée 'cone' mord)
const CHI_CONE_A = 0.32;      // rad — la demi-ouverture du cône (contrat FX3 'cone')
const CHI_CONE_LEN = 420;     // px — la longueur du souffle
const CHI_FIRE_R = 34;        // px — le rayon des FLAQUES de feu ('disc' non létale, fx 'brule')
const CHI_FIRE_T = 3;         // s — leur durée au sol (elles restent AU BOUT DU CÔNE)
const CHI_GLOB_N = 5;         // les GLOBES de poison du Serpent — pool alloué AU SPAWN
const CHI_GLOB_V = 92;        // px/s — LENTS : le joueur les contourne
const CHI_GLOB_GAP = 0.22;    // s — l'espacement de leurs départs
const CHI_GLOB_LIFE = 5;      // s — durée de vie d'un globe (puis sa flaque)
const CHI_GLOB_TURN = 1.9;    // rad/s — le guidage LÉGER vers le joueur (borné : esquivable)
const CHI_POI_R = 30;         // px — le rayon des FLAQUES de poison ('disc' non létale, fx 'ralenti')
const CHI_POI_T = 4;          // s — leur durée au sol
const CHI_BOLT_W = 14;        // px — l'épaisseur de la décharge (contrat 'beam')
const CHI_BOLT_T = 0.25;      // s — sa durée (GROS COUP : fxHit = 2 → zoom + aberration)
const CHI_ZIG_N = 10;         // les points de l'ÉCLAIR zigzag — table HOISTÉE (zéro allocation)
const CHI_ZIG_RE = 3;         // fois où l'ÉCLAIR se RECALCULE pendant la décharge
const CHI_FLQ_N = 8;          // le pool des FLAQUES ('disc' : feu + poison) — round-robin, zéro allocation
// ——— CHI6 PHASE 3 : LE CŒUR À NU RIPORTE (les têtes sont repliées) —————————
const CHI_P3_WAVE = 4;        // s — l'onde (pushRing, annoncée ≥ 0,9 s) toutes les 4 s
const CHI_P3_SALV = 12;       // — l'anneau de tirs des salves radiales (DEUX, ENTRE les ondes)
const CHI_COMBOS = [[0, 1], [1, 2], [2, 0]]; // P2 : les COMBOS de DEUX têtes — la table HOISTÉE borde l'ordre
// CHI2 — LES TÊTES DE LA CHIMÈRE EN IMAGES : boss-chimere-tete-<tête>-<ère>.png
// (128×128, GUEULE VERS LE BAS — elles regardent le joueur). Pas encore là →
// l'orbe ACTUEL tient (repli, aucun 404 bloquant). Les cous épais s'attachent
// sur le corps à CHI_NECK_A (px relatifs au centre) et se courbent vers la tête.
const CHI_TETE_N = ['lion', 'serpent', 'bouc'];  // les trois têtes EN NOM (i : LION · SERPENT · BOUC — CHI_STYLE_C)
const CHI_TETE_PX = 52;       // px — côté CSS de la tête en IMAGE (×1,15 quand elle s'ARME / ATTAQUE — CHI6)
const CHI_NECK_A = [[0, -36], [-27, -20], [27, -20]]; // px — attaches des cous SUR le corps (LION au centre, SERPENT/BOUC flancs) · CHI3 : lot11 — sockets d'épaule RENTRÉS du nouveau corps, SERPENT/BOUC ∓34→∓27 px ; le LION (0, −36) ne bouge pas
const CHI_NECK_W = 10;        // px — l'épaisseur d'un cou (les faisceaux rouges plats de 7 sont remplacés)
const CHI_NECK_C = '#5a3a2a'; // cou métal/réel — le BRUN (néon : la couleur de la tête · holo '#cfefff')
const CHI_NECK_R = '#9c6f4e'; // le LISE RÉ CLAIR de 2 px du cou métal/réel (14 px dessous − 10 px dessus)
const PHASE_INVULN = 1.5;      // BX0 : 1,2 → 1,5 s — l'invulnérabilité de phase DURE comme celle des barres (BO1b : 1,5 s)
const BO1_BAR_INVULN = 1.5;    // BO1b : s d'INVULNÉRABILITÉ quand une BARRE de vie est vidée
                               // (anneau blanc pulsant ; l'excédent de dégâts est PERDU)
const RAGE_RATE = 1.4;         // X26 A3 : phase finale « RAGE » — cadence ×1,4 (et la coque PULSE DE ROUGE)
// X13c — À MI-CHRONO LE BOSS S'ÉNERVE : la cadence s'AJOUTE à la RAGE de
// phase (×1,3) et un liseré rouge pulse sur sa coque. JAMAIS de soin : la vie
// ne fait que descendre (règle d'or du banc comme du joueur).
const ENRAGE_MUL = 1.3;        // …facteur de cadence de l'ÉNERVEMENT (mi-chrono)
const RAGE_PULSE = 0.55;       // s entre les petits tremblements de rage
const LASER_TELE = 1.0;        // s : la zone ANNONCE le rayon — X10a : 0,7 → 1,0
                               // (le retour joueur : « le rayon arrive sans prévenir »)
const LASER_FIRE = 0.5;        // s : la durée du balayage
// Couleur d'ACCENT par phase : le boss CHANGE de teinte à chaque passage —
// c'est elle qui porte l'alerte (cœur, halo, laser), la coque reste cuite.
export const ACCENTS = {
  monolith: ['#b06cff', '#ff5c8a', '#ff3b3b'],
  matriarcha: ['#ffd166', '#ff9f43', '#ff5c4d'],
  chimere: ['#ffcf5c', '#ff9d45', '#ff5a3c'],   // BX3 : or → flamme → braise rouge (rouge sang et or, BOSS_DA)
  tisserand: ['#5cffb0', '#37e6c0', '#2bd0ff'],  // X11a : la soie verte qui refroidit vers le bleu
  hydre: ['#5ad63e', '#26e0c9', '#b8ff4d'],      // BX6 : la DA de la conception — le vert toxique, puis le turquoise des phases, l'ACIDE lime en surprise (BOSS_DA.hydre)
  prisme: ['#9ff3ff', '#7ab8ff', '#b06cff'],     // X11a : le cristal qui vire à l'améthyste
  eclipse: ['#ffe9a3', '#ffd166', '#ff9f43'],    // X11a : l'or de la couronne, plus chaud à chaque phase
  architecte: ['#f2ecff', '#ffd166', '#b06cff'], // BX4 : trois phases, trois teintes — le blanc du plan, l'or du TRAIT RATÉ, la nuit bleue
};

// ——— BX0 (v0.51.0) : LE CADRE DES BOSS À LA HADES — UNE DA PAR GARDIEN —————
// `titre` : le SOUS-TITRE de la carte-titre (le NOM vient de BOSS_TYPES).
// `pal` : [couleur 1, couleur 2, ACCENT] — la barre qui s'étire de la carte et
// les TROIS explosions de la mort spectaculaire se parent de ces teintes.
// `teinte` : le VOILE D'ARÈNE — plein écran alpha 0,08 SOUS les entités
// pendant tout le combat (l'aire change de ciel avec le gardien).
// `tirStyle` : la FORME de ses tirs (cuite UNE fois par style × couleur dans
// projectiles.js) : éclat, spore, flamme, équerre, perle, acide, rayon, disque.
export const BOSS_DA = {
  monolith:   { titre: 'Le Mur qui avance',               pal: ['#3b4252', '#6d7a8c', '#35e0ff'], teinte: '#35e0ff', tirStyle: 'eclat' },   // obsidienne + runes cyan électrique
  matriarcha: { titre: 'La Ruche mère',                   pal: ['#ff7bb0', '#8b3fd6', '#ffd1e8'], teinte: '#ff5fa2', tirStyle: 'spore' },   // organique rose / violet profond
  chimere:    { titre: 'Trois têtes, un cœur',            pal: ['#d43a2f', '#ffcf5c', '#e8b23a'], teinte: '#d43a2f', tirStyle: 'flamme' },  // rouge sang et or
  architecte: { titre: 'Celui qui redessine la salle',    pal: ['#27498c', '#dfe9ff', '#ffffff'], teinte: '#4a7de0', tirStyle: 'equerre' }, // plan d'architecte : bleu nuit + traits blancs
  tisserand:  { titre: 'Fileur du vide',                  pal: ['#d9e2e8', '#9df0b8', '#f4f8fa'], teinte: '#9df0b8', tirStyle: 'perle' },   // soie argentée + vert phosphorescent
  hydre:      { titre: 'Coupe une tête, deux repoussent', pal: ['#5ad63e', '#26e0c9', '#b8ff4d'], teinte: '#5ad63e', tirStyle: 'acide' },   // vert toxique + turquoise
  prisme:     { titre: 'Qui tire sur moi se tire dessus',pal: ['#8fd0ff', '#f2a9e8', '#ffffff'], teinte: '#b48cff', tirStyle: 'rayon' },   // verre + arcs-en-ciel
  eclipse:    { titre: 'Soleil noir',                     pal: ['#241f33', '#ffcf5c', '#ffe9a3'], teinte: '#3a2f58', tirStyle: 'disque' },  // soleil noir + couronne d'or
};

// ——— X11a — GÉOMÉTRIE DES QUATRE NOUVEAUX MODÈLES (data-driven) —————————
// Tout se lit ICI : le dessin, les collisions et la visée du banc. Les
// fractions de pylônes sont posées UNE fois à l'arrivée en combat (« des
// pylônes qu'il POSE SUR L'ÉCRAN » — ils restent ANCRÉS au monde).
export const X11A = {
  tiss: {
    // ——— BX5 (v0.51.5) — LA MÉCANIQUE SIGNATURE : LE MÉTIER. On COUPE un
    // NŒUD (toute source qui mord) et ses fils ROMPENT ; TOUS les fils coupés
    // → le TISSERAND TOMBE. TIS1a : LA CHUTE AU STANDARD — openState 2 pendant
    // `fallDur` s (×3 via OPEN_MUL, barre dorée VULNÉRABLE). Ça se lit 3,5 s.
    nodes: [[0.5, 0.14], [0.22, 0.33], [0.78, 0.33]], // nœuds ANCRÉS au monde (fractions W × H) — TRIANGLE
    fils: [[0, 1], [1, 2], [2, 0]],                    // la soie : un fil par arête du triangle
    nodeHp: 4,               // morsures par nœud — TOUTE source mord (canon, drone, explosion, bille, ruée…)
    nodeFee: 0.06,           // % de la vie MAX en BRUT par nœud abattu
    nodeR: 20,               // px — rayon de morsure de zone et du dessin
    reform1: 13, reform2: 8, // s avant le retour d'un nœud tombé (ph.2 : plus rapide — conception)
    teleT: 1.2,              // s — le retour du nœud est ANNONCÉ (pointillés pulsés)
    sweepW: 0.12,            // rad/s — PHASE 2 : le métier TOURNE autour de son centre (les fils balaient)
    fallDur: 3.5,            // TIS1a — LA CHUTE AU STANDARD : openState = 2 pendant ces s (×3 via OPEN_MUL, barre dorée) — LA punition
    bodyMul: 0.25,           // la soie TAPISSe le corps : hors CHUTE il ne mord qu'à ×0,25 (= ARMOR_MUL)
    filR: 16,                // px : le vaisseau frôle un fil → combo cassé + ralenti
    coc: {                   // PHASE 3 (la surprise) — LE COCON : un cercle de fils
      r0: 470, r1: 210,      // …se resserre autour du vide puis se ré-ouvre
      closeT: 13, holdT: 4,  // s : la fermeture, la retenue
      nodeHp: 4, brkT: 3.5 },// SES DEUX nœuds DORÉS : coupés tous les deux → ÉCLAT, ×3 pendant 3,5 s (TIS1c)
  },
  hydre: {
    headR: 41.6,               // px : rayon d'une tête — HYD2 ×1,6 (X11b : la lecture du SPREAD s'en sert)
    headOx: 89.6,              // px : les têtes sont ÉCARTÉES de ±headOx du corps — HYD2 ×1,4
    biteF: 0.02,               // morsure de ZONE (explosions, Nuée, aura…) : 2 % du MAX par tête
    // ——— HYD4a (étape 1/3) — LA RÈGLE UNIQUE : « FRAPPE LE CŒUR QUAND L'HYDRE
    // SE CABRE ». Les têtes ne MEURENT PLUS : la plaie, la cautérisation et
    // l'armure « corps couvert » (bodyMul) sont MORTES — hors cabrage, armure
    // BAL-A. HYD4a supprime aussi headHp / regrowT / orbT / madMul / nuT·nuMul.
    cabT: [7, 6.5, 6],         // s : L'HORLOGE DU CABRAGE — toutes ces secondes (P1 · P2 · P3) ; HYD6 : la place au GROS SOUFFLE en P3 (1,1 + 1,0 s)
    cabTele: 1,                // s : le TÉLÉGRAPHE — les 3 têtes se DRESSENT (20 px, gueules ouvertes)
    cabOpen: 2,                // s : LA FENÊTRE — cœur toxique EXPOSÉ ×3 (OPEN_MUL, barre dorée)
    stunT: 3,                  // s : tête ÉTOURDIE — repli + pâlit ; PAS de morsure pendant ce temps
    stunF: 0.04,               // fraction du MAX encaissée PENDANT sa morsure → ÉTOURDIE (bonus, SANS barre)
    // ——— HYD10 : LA PLONGÉE BX6 EST MORTE (c'est elle qui « détachait » les
    // têtes : coule de 44 px, puis SIDEW à ±275 px pendant 3-4 s) — les
    // constantes diveT/dipR/holdT/backT sont SUPPRIMÉES. La SURPRISE P3 dure.
    dropY: 0.58, dropV: 95,    // PHASE 3 : le corps DESCEND vers l'arène du joueur (danger SOUS lui)
  },
  prisme: {
    // ——— PRI1a — LA RÈGLE : L'ANNEAU DE FACETTES S'ALIGNE → LE CŒUR EST EXPOSÉ —
    alignT: [6, 5.5, 5],       // s : PRI_ALIGN_T — toutes ces secondes (P1 · P2 · P3) les facettes s'alignent
    alignDur: 2,               // s : l'ALIGNEMENT dure — openState = 2 (×3 via OPEN_MUL, « VULNÉRABLE » au HUD)
    teleDur: 1,                // s : le TÉLÉGRAPHE — une facette s'illumine ; la rotation ralentit puis se fige
    reflOff: 156,              // px : PORTÉE ORBITALE des jumeaux — phase ≥ 2 (des POINTS DE RÉFRACTION : ils ne bloquent plus RIEN)
    reflR: 40,                 // px : rayon du disque d'un jumeau — il ÉCLATE en 2 orbes
    respawnT: 4,               // s : un jumeau éclaté met ce temps à se recristalliser
    orbW: 0.5,                 // rad/s : la danse des jumeaux — lente, elle SE LIT
    biteF: 0.02,               // morsure de ZONE (aura Bélier, Nuée, explosions…) — PRI1a : PLATE (la SOMBRE est morte)
  },
  eclipse: {
    // ——— ECL1 (étape 1/4) — LA VISION : SOLEIL ↔ LUNE. Le boss ALTERNE entre
    // l'état SOLEIL (chaud, or) et LUNE (froid, violet). LA RÈGLE UNIQUE : le
    // cœur est à nu PENDANT L'ÉCLIPSE — « Frappe le cœur pendant l'éclipse. »
    // L'INVERSION jour↔nuit est le grand moment (flash plein écran côté main.js).
    invT: [9, 6.5, 4],     // s : inversion SOLEIL↔LUNE toutes ces secondes (P1 · P2 · P3)
    eclT: [7, 6, 4.5],     // s : UN ÉCLIPSE toutes ces secondes — le bref instant aligné
    teleT: 1,              // s : TOUTES les annonces (règle des 0,9-1,1 s — PERMISSIF)
    eclOpen: 2,            // s : LA RÈGLE — cœur exposé ×3 (OPEN_MUL) pendant l'éclipse
    sunC: '#ffcf5c',       // la teinte SOLEIL : or chaud
    moonC: '#7a5cff',      // …et LUNE : violet froid
  },
};

// ——— X11a : LES CODES DE SOUS-PARTIE (subHit → main.js) — chaque code porte
// son jus : particules et sons sont posés CÔTÉ MAIN (boss.js ne joue rien).
export const BSUB = { NONE: 0, PYLON: 1, PYLON_KILL: 2, PLAIE: 3, FAUX: 4, SOMBRE: 5, TETE: 6, GEN: 7, RUNE: 8, // X16n : GEN — un tir mord un GÉNÉRATEUR du bouclier · BX1 : RUNE — une RUNE ALLUMÉE du Monolithe mord AVANT la coque
  OEUFS: 9, OEUFS_MORT: 10, CH_TETE: 11, // BX2 : un œuf de la MATRIARCHE mord — et s'il ÉCLATE, il paie · BX3 : CH_TETE — la tête ÉVEILLÉE de la chimère mord AVANT la coque
  MUR: 12, MUR_MORT: 13, // BX4 : la CRAIE d'un mur de l'ARCHITECTE mord — et s'il meurt PENDANT SON TRACÉ, c'est le « TRAIT RATÉ » (la punition)
  VOILE: 14, REFLET: 15, RAYBLOQ: 16, FACETTE: 17, // BX7 : le PRISME — la facette CLAIR RENVOIE le tir (REFLET), la SOMBRE ABSORBE et mord (FACETTE, ×2 + série), le RAYON des jumeaux BLOQUE (RAYBLOQ), et en phase 3 hors du cône la facette N'EXISTE PAS : le tir TRAVERSE (VOILE). PRI1a : ces QUATRE codes ne sont plus RENDUS (mécaniques mortes) — les branches de main.js deviennent inertes
  OEIL: 18 }; // MONO3 : l'ŒIL OUVERT du Monolithe mord DANS SA BOÎTE (×3 — le point faible) ; main.js paie son jus (sinon : le repli 'tonk')

// ——— X13c « DES BOSS QUI SE JOUENT » (retour joueur : « les boss sont vraiment
// simples » + l'ESQUIVE X13b doit servir à QUELQUE CHOSE) ————————————————————
// DEUX tables data-driven, lues PAR LE BOSS (boss.js) et PAR LE MANAGER
// (enemies.js — les escortes naissent dans son pool) :
// · SIGS  — une attaque SIGNATURE par boss, ANNONCÉE annT s avant (lisible),
//   qui DEMANDE l'esquive. Mordre : combo à 0 + canon à 50 % hitT s — JAMAIS
//   de perte durable (règle d'or : être touché ne coûte que son combo).
// · ESCORTE — dès la PHASE 2, une escouade de 6 à 10 ennemis du SECTEUR entre
//   par le haut toutes les `every` s (marqueurs ▼ comme une vague) : si elle
//   touche le BAS, le joueur perd une vie — le boss ne se negoce pas avec
//   celles-là (chrono D'UN CÔTÉ, vies DE L'AUTRE : LE dilemme).
export const SIGS = {
  annT: 0.8,     // s : TOUTES les signatures sont annoncées (règle de la phase)
  firstT: 4.5,   // s : la première tombe tôt — le duel d'esquive s'ouvre vite
  every0: 9,     // s : rythme entre les signatures (min…)
  every1: 13,    // …max — FIXE, jamais adaptatif (la difficulté s'apprend)
  hitT: 1.5,     // s : morsure → le canon tire à 50 % (player.js sigT)
  gold: 1.5,     // SANS FAUTE : +50 % d'or du boss vaincu sans être touché
};

/** La signature PROPRE de chaque modèle (l'Architecte en ENCHAÎNE — ARCH_SIG). */
export const SIG_OF = {
  monolith: 'rideau', matriarcha: 'nuee', chimere: 'croix',
  tisserand: 'toile', hydre: 'souffle', prisme: 'fractale', eclipse: 'totalite',
};

/** X5b (MORT EN BX4) : l'ARCHITECTE enchaînait LES SIGNATURES DE SON SECTEUR.
 *  BX4 : SA signature EST le TRACÉ des murs (tickArchi) — la table survit pour
 *  les libellés CUITS au chargement (SIG_LABELS), sans effet en combat. */
export const ARCH_SIG = ['rideau', 'nuee', 'croix'];

/** LES NOMS SE LISENT (labels d'annonce posés par main.js). */
export const SIG_NAME = {
  rideau: 'RIDEAU', nuee: 'NUÉE', croix: 'CROIX', toile: 'TOILE',
  souffle: 'SOUFFLE', fractale: 'FRACTALE', totalite: 'TOTALITÉ',
  tracé: 'TRACÉ', // BX4 : l'annonce du TRACÉ des murs — le canal sigTele se SERT de sa table
};

/** X13c — LES ÉTIQUETTES DES SIGNATURES, par modèle × accent de phase : la
 *  liste que main.js CUIT au chargement (la cache des labels est finie par
 *  nature — mieux la remplir avant la run : « canvas run +0 » compris). */
export const SIG_LABELS = (() => {
  const out = [];
  for (const k in SIG_OF) for (const c of ACCENTS[k]) out.push([SIG_NAME[SIG_OF[k]] + ' !', c]);
  for (const s of ARCH_SIG) for (const c of ACCENTS.architecte) out.push([SIG_NAME[s] + ' !', c]); // l'Architecte annonce avec SA teinte
  return out;
})();

/** X13c — LES BILLES DES SIGNATURES, teinte × taille : chaque tir signature
 *  porte L'ACCENT de la phase courante (pushSigAt) ; les tailles sont celles
 *  des formes (CROIX/SOUFFLE 6 · RIDEAU/FRACTALE 7 · TOTALITÉ 9). Toutes les
 *  combinaisons sont CUITES au chargement (école « canvas run +0 »). */
export const SIG_BULLETS = (() => {
  const out = [];
  for (const k in ACCENTS) for (const c of ACCENTS[k]) for (const s of [6, 7, 9]) out.push([c, s]);
  return out; // l'Architecte compris : ses signatures tournent avec SA teinte
})();

/** X13c LES ESCORTES — taille, rythme et FORMATION par boss. Les TYPES sont
 *  ceux du SECTEUR (le pool de la vague — pickType du manager) : une escorte
 *  du MONOLITHE en étage profond tone des types profonds, comme la vague. */
export const ESCORTE = {
  manaKill: 2,    // mana rendu par escorte abattue (l'or ● suit déjà la vague)
  def: { n0: 6, n1: 8, every: 10, form: 'v' },
  perBoss: {
    monolith:   { n0: 6, n1: 8,  every: 10,  form: 'v' },
    matriarcha: { n0: 6, n1: 9,  every: 10,  form: 'grille' },
    chimere:    { n0: 7, n1: 9,  every: 9.5, form: 'v' },
    tisserand:  { n0: 7, n1: 9,  every: 10,  form: 'grille' },
    hydre:      { n0: 8, n1: 10, every: 9.5, form: 'v' },
    prisme:     { n0: 7, n1: 10, every: 9.5, form: 'grille' },
    eclipse:    { n0: 8, n1: 10, every: 9,   form: 'v' },
    architecte: { n0: 9, n1: 10, every: 8.5, form: 'grille' },
  },
};

// ——— X13c LA GÉOMÉTRIE DES SIGNATURES (une ligne par famille — tout se lit) —
export const SIG_GEO = {
  rideau:   { rowY: 80, gapW: 52, step: 44, vy: 125, drift: 18 }, // trou qui s'ouvre ET dérive
  nuee:     { n: 3, spread: 46, speed: 250, r: 20 },              // kamikazes : collision < r×2
  croix:    { anchor: 96, a0: 0.55, sweep: 1.1, beamT: 0.05, v: 400 }, // deux faisceaux qui ciseaux
  toile:    { r0: 270, r1: 64, t: 1.5 },                          // le filet se referme
  souffle:  { fan: 0.17, v: 235, waves: 2 },                      // cônes des têtes qui se croisent
  fractale: { r: 26, vy: 170, groundY: 0.81, burstN: 8, burstV: 215 }, // l'orbe géante éclate en 8
  totalite: { darkT: 3, v: 150 },                                 // l'écran sombre — les orbes brillent
};

// ——— BX4 : L'ARCHITECTE TRACE LA SALLE (sa mécanique signature) ——————————
// IL CONSTRUIT L'ARÈNE : des MURS à la craie (blancs, SOLIDES pour TOUS les
// tirs — les siens comme les tiens) et des tourelles qui répondent. Pendant
// qu'il trace (la main est visible), son NOYAU DE PLAN est EXPOSÉ : ×3
// (OPEN_MUL) et il ne tire pas. Un mur détruit PENDANT SON TRACÉ → « TRAIT
// RATÉ » : le noyau reste exposé ARCH_MISS_S — LA punition. La géométrie des
// murs vit dans le pool (this.walls, alloué au spawn) ; wallAt et drawArchi
// ne font que LA LIRE. Zéro allocation par image dans les boucles de jeu.
const ARCH_ANN_T = 0.9;      // s : l'annonce du tracé (craie pointillée) — la règle des 0,6-1,2 s
const ARCH_TRACE_T = 1.3;    // s : la DURÉE du tracé — le noyau est exposé pendant tout ce temps
const ARCH_MISS_S = 3;       // s : « TRAIT RATÉ » — la punition : noyau exposé 3 s de plus (×3)
const ARCH_REST = 3.0;       // s : repos entre deux tracés — ALLÉGÉ (ARCH3a) : il en pose PLUS, plus VARIÉS
const ARCH_WALL_T = 13;      // px : l'épaisseur de la craie (morsure et dessin)
const ARCH_WALL_B = 12;      // px : la BANDE visible du mur ACTIF — le plan d'architecte SE VOIT (constat capture 16)
const ARCH_DASH = [9, 7];    // pointillés du trait qui pousse — table HOISTÉE (zéro allocation par image)
const ARCH_WALLS_MAX = 6;    // le pool : DEUX segs (ph.1) · l'ANNEAU de 5 arcs + UN seg hors anneau (ph.2)
const ARCH_RING_R = 235;     // px : le RAYON de l'anneau (phase 2 — « autour de LUI »)
const ARCH_RING_DY = 46;     // px : le centre de l'anneau vit SOUS la coque
const ARCH_RING_SEG = 5;     // segments tracés — la SIXIÈME part est l'OUVERTURE
const ARCH_TURRET_T = 4.6;   // s : une tourelle répond un tir toutes les ARCH_TURRET_T
const ARCH_WALL_HP = 0.11;   // fraction des PV max : la vie d'un mur — ×2,4 (ARCH3a) : ils Tiennent ENFIN
const ARCH_ERASE_T = 0.7;    // s : l'EFFACEMENT (phase 3) se LIT — les murs s'éteignent en fondu
const ARCH_GHOST_TEL = 0.8;  // s : l'annonce d'un plan fantôme (contour pointillé)
const ARCH_GHOST_FIRE = 1.5; // s : la traîne lumineuse APRÈS son attaque unique
const ARCH_GHOSTS = 3;       // un fantôme par boss de l'étage (Monolithe, Matriarcha, Chimère)
const ARCH_GHOST_WIN = 1.2;  // s — BAL-A : chaque volée blanche EXPOSE le noyau de plan (~37 % du
                             // temps ph.3 — sans mur NI pièce à ph.3, la phase n'aurait AUCUNE
                             // fenêtre fiable : l'armure la tuerait)

// ——— ARCH3a : LES MURS ORIENTÉS (le retour du joueur : plus de murs RARES, dans
// TOUS les sens, plus SOLIDES). Le couloir unique laisse la place à TOUTE la
// salle : chaque mur `seg` TIRE AU SORT son orientation et sa place, et le plan
// GARDE LE PASSAGE (90 px vers chaque bord, 90 px entre les murs).
const ARCH_SEG_P1 = 2;        // phase 1 : le NOMBRE de murs seg (deux murs au lieu du couloir)
const ARCH_SEG_A = [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4, Math.PI / 6, -Math.PI / 6]; // les ORIENTATIONS au sort — poids égaux : vertical · horizontal · diagonales ±45° · ±30° (a = 0 → vertical)
const ARCH_SEG_LEN = [160, 260]; // px : la longueur TIRE AU SORT entre les deux
const ARCH_SEG_BAND = [0.3, 0.62]; // fractions de H : en phase 1 le seg naît dans LE TIERS MILIEU
const ARCH_SEG_GAP = 90;      // px libres : seg ↔ bord et seg ↔ seg — on doit TOUJOURS pouvoir passer
const ARCH_SEG_SHIP = 70;     // px : jamais plus près du vaisseau AU MOMENT DE L'ANNONCE
const ARCH_SEG_TRIES = 18;    // essais de place ; la salle qui REFUSE repose le cycle (ça se reteindra)

// ——— X11b : LA PORTÉE HORIZONTALE DE LA FORME ENTIÈRE (retouches §0) ————————
// Le balayage sinusoïdal ne doit_SORTER D'AUCUNE SOUS-PARTIE de l'aire (marge
// 16 px) : les têtes de l'HYDRE, les reflets du PRISME et les disques de
// L'ÉCLIPSE dépassent la coque cuite — sans cette table, une tête mordait le
// bord droit (vu sur docs/x11a-hydre.png). Le TISSERAND n'y figure pas : ses
// pylônes sont ANCRÉS au monde (fractions de W × H, toujours dans l'aire).
const SPREADS = {
  hydre: X11A.hydre.headOx + X11A.hydre.headR * 1.5, // têtes à ±headOx + demi-sprite — HYD2 : headR ×1,6 et la tête dessinée à ×2,6 le rayon (demi-sprite ≈ 1,3) : la FORMULE suit headOx/headR, rien à recalculer
  prisme: X11A.prisme.reflOff + X11A.prisme.reflR,   // BX7 : les jumeaux orbitent À reflOff — le balayage les BORNE aussi
  eclipse: BOSS_TYPES.eclipse.size / 2 + 10,   // BX8 : le soleil noir EST la coque — son demi-corps borde le balayage
  chimere: 0.72 * BOSS_TYPES.chimere.size + CHI_HEAD_R, // BX3 : les têtes de la chimère flankent la coque (±0,72 S + morsure) — le balayage doit LES borner (X11b)
};

const HYDRA_AIM_ORD = [1, 0, 2]; // l'ordre de visée du pilote : le centre d'abord

// ——— HYD3a : LA MORSDURE DES TÊTES DE L'HYDRE ———————————————————————————
// Chaque tête vivante (grande ou petite) TENTE DE MORDRE le vaisseau : une
// horloge PAR tête, décalée — et JAMAIS deux têtes qui visent à la fois.
// Le cycle SE LIT : VISÉE (recul le long du cou, gueule qui s'ouvre, yeux
// rouges, ligne d'annonce — point VERROUILLÉ à la fin) → FRAPPE (charge en
// ligne droite, portée bornée depuis sa base) → TENUE (la gueule CLAQUE et
// referme — la tête EST EXPOSÉE : ×2 dégâts) → RETOUR glissé à sa place.
const HYD_BITE_AIM = 0.9;    // s — la VISÉE (l'annonce se lit avant la morsure)
const HYD_BITE_HIT = 0.32;   // s — la FRAPPE : la charge en ligne droite (HYD11a : allonge + hit plus long — la tête va chercher le vaisseau vers y ≈ 730)
const HYD_BITE_HOLD = 0.35;  // s — la TENUE : gueule claquée, tête exposée (×2)
const HYD_BITE_BACK = 0.6;   // s — le RETOUR glissé à sa place, gueule refermée
const HYD_BITE_BACK_CAB = 0.3; // s — HYD9 : au DÉBUT d'un cabrage, tout retour ACCELERÉ (les 3 têtes se DRESSENT ENSEMBLE)
const HYD_BITE_SNAP = 0.08;  // s — LE CLAQUEMENT : ouverture 0,8 → 0 rad
const HYD_BITE_OPEN = 0.8;   // rad — gueule GRANDE OUVERTE (repère de la tête)
const HYD_BITE_RECUL = 20;   // px — le RECUL le long du cou pendant la visée
const HYD_BITE_REACH = 470;  // px — portée MAX depuis sa base (HYD11a : le vaisseau est vers y ≈ 730 — petites têtes : 330)
const HYD_BITE_REACH_S = 330; // …les petites têtes mordent plus court
const HYD_BITE_CD = [[5, 8], [4, 6], [3, 4]]; // s ENTRE morsures — par phase (par tête, décalées)
const HYD_DASH7 = [7, 6];      // holo — le pointillé de la ligne d'annonce (table HOISTÉE)
const HYD_DASH5 = [5, 4];      // holo — le contour pointillé de la traînée (table HOISTÉE)
// ——— HYD4b (étape 2/3) : CRACHATS et NUAGE DE GAZ. La MORSURE HYD3 est
// GARDÉE ; ces deux attaques S'ALTERNENT toutes les HYD_AT_CAD s (P1 · P2+)
// quand l'Hydre n'est PAS occupée (hydBusy) et qu'AUCUNE tête ne mord.
const HYD_AT_CAD = [3.4, 3];   // s ENTRE attaques — P1 · P2+ (l'alternance hydFlip)
const HYD_AT_BACK = 1.0;       // s — HYD6 : après CHAQUE fenêtre de cabrage, la 1ʳᵉ attaque du scheduleur est due ici
const HYD_CR_ARM = 0.9;        // s : l'ARMEMENT des crachats — la gueule s'ouvre, la lueur charge
const HYD_CR_FIRE = 0.3;       // s — H3D6 : LE TIR après l'armement — le sprite `hydre-crachat` CRACHE 0,3 s DE PLUS (frames → 7)
const HYD_GAZ_ANN = 1.0;       // s : l'ANNONCE du nuage — le corps GONFLE, bulles vertes
const HYD_GLOB_N = 5;          // le nombre de globes de l'ÉVENTAIL (± HYD_FAN_A rad)
const HYD_GLOB_V = 110;        // px/s — les globes sont LENTS (ils se lisent)
const HYD_FAN_A = 0.5;         // rad — l'ÉVENTAIL : ±HYD_FAN_A AUTOUR de la visée
const HYD_GLOB_SZ = 20;        // px — la boîte de collision du globe (son sprite fait 48)
const HYD_CR_COL = '#7dff4a';  // la LUEUR VERTE de l'armement (charge-glow TEINTE)
const HYD_GAZ_COL = '#5ad63e'; // le VERT du nuage (shockwave-ring TEINTE + voile)
const HYD_POI_R = 30;          // px — le rayon des FLAQUES ('disc' non létales, fx 'ralenti')
const HYD_POI_T = 3.5;         // s — leur durée
const HYD_POI_N = 3;           // le MAXIMA de flaques actives (CHI9)
const HYD_POI_MIN2 = 2500;     // px² — à MOINS de 50 px : FUSION, PAS de nouvelle (CHI9)
const HYD_GAZ_V = 220;         // px/s — l'onde du NUAGE DE GAZ (pushRing)
const HYD_GAZ_RW = 0.7;        // fraction de H — son rMax (H × HYD_GAZ_RW)
const HYD_GAZ_W = 22;          // px — son épaisseur
const HYD_GAZ_GRAZE = 26;      // px — sa marge de frôlement
// ——— HYD4c (étape 3/3) : SALVE et GROS SOUFFLE de PHASE 3 — deux horloges À
// MAXIMA (8 s et 9 s), jamais pendant hydBusy ni l'une pendant l'autre ; ECL7 :
// aucune ne démarre si le PROCHAIN cabrage tombe avant sa fin. Les globes de la
// SALVE occupent les créneaux HYD_SV_SLOT+ de `hydGlob`. LE GROS SOUFFLE est UN
// SEUL GROS COUP À LA FOIS (ECL8) : la tête centrale s'ARME, sa visée SUIT puis
// SE FIGE HYD_BW_LOCK s avant de cracher — le CÔNE toxique ('cone', famille
// own = 8 : hydRelAll le libère — CHI8). P2+ : la morsure peut venir de DEUX
// têtes à HYD_BITE_GAP2 s d'écart — JAMAIS trois.
const HYD_BITE_GAP2 = 0.6;    // s — P2+ : la DEUXIÈME tête mord 0,6 s après la première
const HYD_SV_CAD = 8;         // s — au plus UNE SALVE toutes les 8 s (P3)
const HYD_SV_ANN = 1.0;       // s — l'annonce de la salve : les TROIS gueules s'ouvrent (0,9-1,1)
const HYD_SV_N = 3;           // globes PAR TÊTE — l'ÉVENTAIL de SA tête (± HYD_SV_FAN rad)
const HYD_SV_FAN = 0.35;      // rad — l'ouverture de l'éventail d'une tête (plus étroit que crachats)
const HYD_SV_SLOT = HYD_GLOB_N; // les globes de salve naissent APRÈS ceux des crachats (jamais d'écrasement)
const HYD_BW_CD = 9;          // s — au plus UN GROS SOUFFLE toutes les 9 s (P3)
const HYD_BW_ARM = 1.1;       // s — l'ARMEMENT de la tête centrale (gueule qui charge, visée)
const HYD_BW_LOCK = 0.2;      // s — la visée SE FIGE ce moment avant le souffle (école CHI_FIX)
const HYD_BW_T = 1.0;         // s — le CÔNE toxique mord (l'entrée 'cone')
const HYD_BW_A = 0.34;        // rad — sa demi-ouverture (contrat FX3 'cone')
const HYD_BW_LEN = 400;       // px — sa longueur
const HYD_BW_GRAZE = 24;      // px — sa marge de frôlement
const HYD_GLOB_POOL = HYD_SV_SLOT + 3 * HYD_SV_N; // le pool `hydGlob` — crachats + salve, zéro allocation

// ——— T4 : L'EMPRUNT (la « phase D » jamais faite) ————————————————————————
// Dès le palier 2 (vague ≥ 10), CHAQUE modèle ajoute l'attaque signatures
// d'un AUTRE : le MONOLITHE apprend les anneaux (Matriarcha), la MATRIARCHA
// les salves visées (Chimère), la CHIMÈRE le rayon balayant (Monolithe).
// Combinaison minimale — une seule, propre, jamais un bestiaire fourre-tout.
const BORROW_AT = 2; // palier minimum pour l'emprunt (vague ≥ BOSS_EVERY × 2)
const BORROWS = { monolith: 'anneaux', matriarcha: 'salves', chimere: 'rayon' };
const SHOCK_T = 0.45; // s : durée de l'anneau d'onde de choc (transition)

/** Qui affronte-t-on à la vague `wave` ? (palier, modèle, label, couleur).
 *  X9a : l'ARCHITECTE est un boss-JALON — chaque vague %16 (une fois par
 *  ÉTAGE de 16 vagues). X11a : les autres vagues de palier relaient la
 *  TRIADE DE L'ÉTAGE (table BOSS_ROTATION, en tête de fichier) — la run
 *  n'a plus de fin ; le banc peut FORCER un modèle (setBossForce). */
export function bossInfoFor(wave) {
  const index = Math.max(1, Math.floor(wave / BOSS_EVERY));
  if (forcedKind) return { index, kind: forcedKind, label: BOSS_TYPES[forcedKind].label, color: BOSS_TYPES[forcedKind].color };
  const etage = Math.floor((wave - 1) / FINAL_WAVE); // X11a : étage 0 = vagues 1-16, …
  const trio = BOSS_ROTATION[etage % BOSS_ROTATION.length];
  const kind = wave % FINAL_WAVE === 0 ? 'architecte' : trio[(index - 1) % trio.length];
  return { index, kind, label: BOSS_TYPES[kind].label, color: BOSS_TYPES[kind].color };
}

function polyPath(ctx, r, n, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot - Math.PI / 2 + (Math.PI * 2 * i) / n;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

// ——— COQUES PRÉ-RENDUES (perf) : le polygone + son gros halo néon (blur 26)
// sont calculés UNE FOIS par modèle ; le dessin ne fait plus que des
// drawImage tournés (les contre-rotations se font par transform, gratuit).

// ——— BXA (v0.53.1) / ART1 : LES 8 BOSS ONT LEUR VRAI VISAGE —————————————
// Les PNG du game designer (assets/boss/boss-<kind>.png — 512×512 fond
// transparent) deviennent LE CORPS du boss. Chargés UNE fois au démarrage
// (new Image(), prewarm) : tant qu'ils ne sont pas arrivés, le dessin
// géométrique ACTUEL tient (repli — aucun écran sans boss lisible).
// ART1 : UNE IMAGE PAR ÈRE (le joueur a choisi « le style de chaque ère ») —
// boss-<kind>-<ère>.png (neon · holo · metal · reel). Plus de décalage
// chromatique ni d'ombre portée CUITS ici : LES IMAGES D'ÈRE LES ONT DÉJÀ.
// Cuites UNE FOIS par ère à la taille du corps · repli : l'ancien
// boss-<kind>.png, puis le dessin géométrique. Aucun filtre par frame : blits.
const B_ART = 1 / 0.85;         // l'art du PNG occupe ~85 % de son carré → ×1,176 : le corps VISIBLE garde la boîte de collision (t.size)
const B_ART_K = 2;              // cuisson ×2 interne — net sur Retina (école bossSprites)
const B_ERAS = ['neon', 'holo', 'metal', 'reel']; // ART1 : les 4 ères (noms de fichier)
const bossArtImg = new Map();   // kind → HTMLImage — l'ANCIEN visuel (repli ART1) — chargé UNE fois
const bossArtEImg = new Map();  // clé → HTMLImage — les images PAR ÈRE (ART1) : 'kind-ère' · 'hydre-tete-ère' · 'monolith-mur-ère'
const bossArtCv = new Map();    // kind → { <era>|old? } — versions CUITES par ère

/** ART1 — L'ÈRE DE LA VAGUE COURANTE (D1 lit ereCurrent().d) :
 *  d < 2 → neon · d < 3 → holo · d < 4 → metal · sinon reel. */
function bossEraOf() {
  const d = ereCurrent().d;
  return d < 2 ? 'neon' : d < 3 ? 'holo' : d < 4 ? 'metal' : 'reel';
}

/** ART1 — CHARGE UNE IMAGE PAR ÈRE (UNE seule load() par clé ; `ck` = la clé
 *  de CUISSON à relancer quand l'image arrive — absente : rien à relancer). */
function bossEraImgLoad(key, src, ck) {
  if (bossArtEImg.has(key)) return; // garde : jamais deux load() de la même clé
  const img = new Image();
  bossArtEImg.set(key, img);
  if (ck) img.onload = () => bossArtCv.delete(ck); // l'image est là : se cuit à la première DRAW
  img.src = src;
}

/** BXA/ART1 — CHARGE LE VISAGE d'un boss : l'ANCIEN (repli) + SES 4 ÈRES —
 *  et pour l'Hydre ses TÊTES par ère / pour le Monolithe son MUR par ère —
 *  CHI2 : pour la Chimère SES TROIS têtes (lion · serpent · bouc) par ère. */
function bossArtLoad(kind) {
  if (bossArtImg.has(kind)) return; // garde : jamais deux load() du même kind
  const img = new Image();
  bossArtImg.set(kind, img);
  img.onload = () => bossArtCv.delete(kind); // l'image est là : les ères se cuisent à la première DRAW
  img.src = 'assets/boss/boss-' + kind + '.png';
  for (const era of B_ERAS) bossEraImgLoad(kind + '-' + era, 'assets/boss/boss-' + kind + '-' + era + '.png', kind);
  if (kind === 'hydre') for (const era of B_ERAS) { // HYD3a : crâne SANS mâchoire + UN croc — assemblés au dessin
    bossEraImgLoad('hydre-tete-' + era, 'assets/boss/boss-hydre-tete-' + era + '.png');
    bossEraImgLoad('hydre-crane-' + era, 'assets/boss/boss-hydre-crane-' + era + '.png');
    bossEraImgLoad('hydre-mandibule-' + era, 'assets/boss/boss-hydre-mandibule-' + era + '.png');
  }
  if (kind === 'chimere') for (const era of B_ERAS) // CHI2 : les TROIS têtes par ère — le nom de fichier porte la tête
    for (let i = 0; i < CHI_HEADS; i++)
      bossEraImgLoad('chimere-tete-' + CHI_TETE_N[i] + '-' + era, 'assets/boss/boss-chimere-tete-' + CHI_TETE_N[i] + '-' + era + '.png');
  if (kind === 'monolith') for (const era of B_ERAS) bossEraImgLoad(kind + '-mur-' + era, 'assets/boss/boss-' + kind + '-mur-' + era + '.png');
}

/** BXAb — LE MUR EST UN MUR : LA hauteur du MONOLITHE-mur = 0,32 × la largeur
 *  du terrain (W=600 → 192 px). UNE SEULE source, lue par l'image (bossArtGeom)
 *  ET la boîte de collision du boss (main.js — les tirs qui touchent le mur
 *  touchent le boss). Son bord bas reste COLLÉ à monoBandY — la bande-piston. */
export const MONO_WALL_H = Math.round(W * 0.32);

/** MONO1a — LA NOUVELLE IMAGE DU MUR : 1024 × 328, fond plein, CINQ alvéoles de
 *  rune VIDES sur la face basse (fractions MONO_FX — centres à 46 px du bas).
 *  Chargée UNE FOIS au niveau du module ; tant qu'elle n'est pas complète, le
 *  dessin BXAc garde l'ancien mur étiré (repli). */
const MONO_MUR = new Image();
MONO_MUR.src = 'assets/boss/boss-monolith-mur.png';

/** ART1 — LE MUR DE L'ÈRE COURANTE (boss-monolith-mur-<ère>.png — MÊMES
 *  alvéoles que l'ancien) ; repli : l'ANCIEN mur, puis le dessin étiré. */
function monoMurArt() {
  const mi = bossArtEImg.get('monolith-mur-' + bossEraOf());
  return mi && mi.complete && mi.naturalWidth ? mi : MONO_MUR;
}

/** BXA — LE RECTANGLE DU CORPS dessiné. Monolithe : l'image EST LE MUR —
 *  LARGE (toute la largeur du terrain × MONO_WALL_H de haut), pas un carré. */
function bossArtGeom(kind) {
  if (kind === 'monolith') return { w: W, h: MONO_WALL_H };
  const S = BOSS_TYPES[kind].size * B_ART; // même boîte de collision que la coque générique
  return { w: S, h: S };
}

/** ART1 — LA VERSION DU VISAGE POUR L'ÈRE COURANTE, CUITTE UNE FOIS.
 *  Renvoie { cv, w, h, bw, bh, pad } (corps centré dans le canvas) — ou NULL
 *  tant qu'aucune image n'est chargée : la coque géométrique prend le relais.
 *  ART1 : SANS effets ajoutés (plus de décalage chromatique holo ni d'ombre
 *  portée réel — les IMAGES D'ÈRE LES ONT DÉJÀ). Repli : si l'image de l'ère
 *  n'est pas chargée, l'ANCIEN boss-<kind>.png (sa propre cuisson), puis NULL. */
function bossBodyArt(kind) {
  const era = bossEraOf(); // D1 : l'ère vient de LA vague courante (0 = néon)
  const ei = bossArtEImg.get(kind + '-' + era);
  const img = ei && ei.complete && ei.naturalWidth ? ei : bossArtImg.get(kind); // repli : l'ancien visuel
  if (!img || !img.complete || !img.naturalWidth) return null; // pas encore là → repli géométrique
  let m = bossArtCv.get(kind);
  if (!m) { m = {}; bossArtCv.set(kind, m); }
  const tag = ei === img ? era : 'old'; // l'art de REPLI a SA clé — cuit une fois lui aussi
  if (m[tag]) return m[tag]; // CUIT UNE FOIS par ère — jamais de filtre par frame
  const g = bossArtGeom(kind);
  const pad = 2; // plus d'ombre portée : la marge minimale suffit (l'école BXA)
  const cv = document.createElement('canvas');
  cv.width = Math.round((g.w + pad * 2) * B_ART_K);
  cv.height = Math.round((g.h + pad * 2) * B_ART_K);
  const gc = cv.getContext('2d');
  gc.scale(B_ART_K, B_ART_K);
  gc.translate(pad, pad); // le corps NAÎT DANS LA MARGE : les consommateurs compensent `pad` (source L~4764, centrage L~4770) — sinon le corps est décalé
  gc.drawImage(img, 0, 0, g.w, g.h); // — LE CORPS : le vrai visage DE L'ÈRE (dimensions EXPLICITES — l'image d'ère n'a pas la taille de g)
  m[tag] = { cv, w: g.w + pad * 2, h: g.h + pad * 2, bw: g.w, bh: g.h, pad };
  return m[tag];
}

const B_PAD = 32; // marge : le blur 26 déborde largement de la coque
const shellCache = new Map(); // kind → { outer, inner? }

function bossSprites(kind) {
  let s = shellCache.get(kind);
  if (s) return s;
  const t = BOSS_TYPES[kind];
  const r = t.size / 2;

  function bake(nSides, radius, lw, fill, col) { // BX5 : `col` — une teinte CUITE à part (la soie du Tisserand)
    const S = t.size + B_PAD * 2;
    const cv = document.createElement('canvas');
    cv.width = cv.height = S * 2; // ×2 interne : net sur Retina
    const g = cv.getContext('2d');
    g.scale(2, 2);
    g.translate(S / 2, S / 2);
    const cc = col ?? t.color;
    g.shadowColor = cc;
    g.shadowBlur = 26;
    g.strokeStyle = cc;
    g.lineWidth = lw;
    polyPath(g, radius, nSides);
    if (fill) { g.fillStyle = fill; g.fill(); }
    g.stroke();
    return { img: cv, S };
  }

  if (t.shape === 'double-triangle') {
    // Chimère : UN triangle cuit, dessiné DEUX fois en contre-rotation.
    s = { outer: bake(3, r * 0.98, 3, t.color + '24') };
  } else if (t.shape === 'architecte') {
    // BX4 — LE PLAN D'ARCHITECTE, trois couches CUITES : l'ÉQUERRE (le carré —
    // la forme du tire-ligne), l'ANNEAU du compas (28 côtés ≈ cercle) et le
    // triangle de tracé. Les couleurs sont SA palette (BOSS_DA : bleu nuit +
    // traits blancs). La danse en contre-rotations X5b EST GARDÉE (tout en
    // drawImage tournés) : le plan tourne comme une pièce qu'on retourne — c'est
    // LUI qui redessine la salle.
    s = {
      outer: bake(4, r * 0.98, 3.2, '#dfe9ff1e'),
      ring: bake(28, r * 0.74, 1.6, null),
      tri: bake(3, r * 0.56, 2.4, '#ffffff22'),
    };
  } else if (t.shape === 'hydre') {
    // X11a — L'HYDRE : le corps (hexagone) est CUIT ; la tête est UN triangle
    // cuit que le dessin place TROIS fois (décalages de X11A.hydre). Aucune
    // barre de PV n'est cuite : elles vivent en traits (l'information vit).
    s = { outer: bake(6, r * 0.74, 3, t.color + '24'), tri: bake(3, r * 0.38, 2.6, t.color + '33') };
  } else if (t.shape === 'eclipse') {
    // X11a — L'ÉCLIPSE : DEUX disques CUITs. outer = la COURONNE (or, halo),
    // inner = le DISQUE sombre — BX8 : centrés l'un sur l'autre (soleil noir),
    // la frontière JOUR/NUIT vit dans la zone d'ombre (main.js).
    s = { outer: bake(28, r * 0.6, 3.4, t.color + '55'), inner: bake(28, r * 0.6, 1.6, '#131a36') };
  } else if (kind === 'tisserand') {
    // BX5 — LA DA DU TISSERAND (BOSS_DA.tisserand : soie ARGENTÉE + vert
    // phosphorescent) : la carapace de soie (hexagone pâle) et LA ROUE DE
    // FILEUR — 28 côtés d'argent, CUITES UNE FOIS : le combat ne fait que des
    // drawImage (la roue tourne lentement dans drawWeave).
    s = { outer: bake(6, r * 0.74, 3, '#9df0b81e'), inner: bake(3, r * 0.42, 1.6, null) };
    s.wheel = bake(28, r * 0.95, 1.3, null, '#d9e2e8');
  } else {
    s = {
      outer: bake(t.sides, r, 3, t.color + '24'),
      inner: bake(Math.max(3, Math.round(t.sides / 2)), r * 0.42, 1.6, null), // noyau filaire
    };
  }
  shellCache.set(kind, s); // cache fini par nature : la table BOSS_TYPES borde
  return s;
}

// Q2B — BLIT CUIT À LA TAILLE EXACTE : chaque frame, les GRANDS sprites du
// boss étaient blittés AVEC redimensionnement (29 % du profil, vague 40).
// On cuit UNE copie hors écran à la taille device du rectangle affiché
// (cache par boss × ère × phase — la signature change quand l'ère/le gel
// change, et le dpr est dedans via px), puis drawImage deviennt un 1:1.
const blitCache = new Map(); // tag → { key, cv }
function bossBlit(ctx, src, S, tag, sig) { // S = côté CSS du rectangle affiché
  let d = window.devicePixelRatio || 1;
  try { const tr = ctx.getTransform(); d = Math.hypot(tr.a, tr.b) || d; } catch { /* transform illisible */ }
  const px = Math.max(2, Math.round(S * d)), key = sig + '|' + px;
  let e = blitCache.get(tag);
  if (!e || e.key !== key) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = px;
    cv.getContext('2d').drawImage(src, 0, 0, px, px);
    e = { key, cv }; blitCache.set(tag, e);
  }
  return e.cv;
}

// ——— ART1 : LES TÊTES DESSINÉES DE L'HYDRE ———————————————————————————
// boss-hydre-tete-<ère>.png (128×128, la pointe vers le HAUT à angle 0)
// remplace le triangle cuit. CUITES UNE FOIS par (ère × taille d'affichage) :
// ensuite que des blits TOURNÉS — zéro allocation par frame.
const teteCv = new Map(); // `ère|côtéDevice` → canvas — cuit UNE fois
function hydreTeteArt(ctx, S) { // S = côté CSS du carré affiché
  const era = bossEraOf();
  const img = bossArtEImg.get('hydre-tete-' + era);
  if (!img || !img.complete || !img.naturalWidth) return null; // repli : l'ancien triangle
  let d = window.devicePixelRatio || 1;
  try { const tr = ctx.getTransform(); d = Math.hypot(tr.a, tr.b) || d; } catch { /* transform illisible */ }
  const px = Math.max(2, Math.round(S * d));
  const key = era + '|' + px;
  let cv = teteCv.get(key);
  if (!cv) { // CUIT UNE FOIS par ère × taille — l'école bossBlit (net sur Retina)
    cv = document.createElement('canvas');
    cv.width = cv.height = px;
    cv.getContext('2d').drawImage(img, 0, 0, px, px);
    teteCv.set(key, cv);
  }
  return cv;
}

/** ART1 — LA COULEUR DES COUS de l'Hydre selon l'ère : néon `#b8ff4d` ·
 *  holo `#cfefff` · métal/réel `#3f6b52`. */
function hydreNeckCol() {
  const era = bossEraOf();
  return era === 'neon' ? '#b8ff4d' : era === 'holo' ? '#cfefff' : '#3f6b52';
}

// ——— CHI2 : LES TÊTES EN IMAGES DE LA CHIMÈRE —————————————————————
// boss-chimere-tete-<lion|serpent|bouc>-<ère>.png (128×128, GUEULE VERS LE
// BAS — regardant le joueur). CUITES UNE FOIS par (tête × ère × taille
// d'affichage) : ensuite que des blits, zéro allocation par frame. `null` tant
// qu'aucune image n'est là → le REPLI ORBE ACTUEL tient (aucun 404 bloquant).
const chiTeteCv = new Map(); // `tête|ère|côté device` → canvas — cuit UNE fois
function chiTeteArt(ctx, name, S) { // S = côté CSS du carré affiché
  const era = bossEraOf();
  const img = bossArtEImg.get('chimere-tete-' + name + '-' + era);
  if (!img || !img.complete || !img.naturalWidth) return null; // repli : l'orbe
  let d = window.devicePixelRatio || 1;
  try { const tr = ctx.getTransform(); d = Math.hypot(tr.a, tr.b) || d; } catch { /* transform illisible */ }
  const px = Math.max(2, Math.round(S * d));
  const key = name + '|' + era + '|' + px;
  let cv = chiTeteCv.get(key);
  if (!cv) { // CUIT UNE FOIS par clé — l'école hydreTeteArt (net sur Retina)
    cv = document.createElement('canvas');
    cv.width = cv.height = px;
    cv.getContext('2d').drawImage(img, 0, 0, px, px);
    chiTeteCv.set(key, cv);
  }
  return cv;
}

/** CHI2 — LA COULEUR D'UN COU de la Chimère selon l'ère : néon = LA couleur
 *  de la tête (CHI_STYLE_C) · holo `#cfefff` · métal/réel le BRUN CHI_NECK_C. */
function chimereNeckCol(i) {
  const era = bossEraOf();
  return era === 'neon' ? CHI_STYLE_C[i] : era === 'holo' ? '#cfefff' : CHI_NECK_C;
}

// CHI6 — LE DÉGRADÉ DU SOUFFLE DE FEU (or→rouge, rayon CHI_CONE_LEN) : CUIT
// UNE FOIS par contexte (le canvas du jeu est le même d'image en image) —
// ensuite que des fills, zéro allocation par frame. FORME PROVISOIRE : un
// sprite de flamme le remplacera un jour (alors ce cache restera null).
let chiGrad = null;
let hydGrad = null;   // HYD4c — le dégradé vert du CÔNE toxique, cuit UNE FOIS (école chiGrad)

// ——— HYD3a : CR ÂNE + MÂCHOIRE — LA TÊTE QUI MORSDure ———————————————
// boss-hydre-crane-<ère>.png (128×128 — la gueule vers le HAUT, SANS mâchoire)
// + boss-hydre-mandibule-<ère>.png (64×96 — UN croc, pivot en (14, 90), pointe
// vers la droite-haut). CUITS UNE FOIS par (ère × taille d'affichage) — ensuite
// que des blits TOURNÉS sous leur transform : zéro allocation par frame. L'ASSEMBLAGE
// vit dans le repère de la tête (échelle 1 = 128 px du PNG) : ouverture = 0 →
// les crocs se rejoignent en BEC ; 0,8 rad → gueule grande ouverte.
const tete2Cv = new Map(); // `ère·côtéDevice` → { crane, mand } — cuit UNE fois
function hydreHeadArt(ctx, S) { // S = côté CSS du carré affiché — null → REPLI (l'ancienne tête)
  const era = bossEraOf();
  const ci = bossArtEImg.get('hydre-crane-' + era), mi = bossArtEImg.get('hydre-mandibule-' + era);
  if (!ci || !mi || !ci.complete || !ci.naturalWidth || !mi.complete || !mi.naturalWidth) return null;
  let d = window.devicePixelRatio || 1;
  try { const tr = ctx.getTransform(); d = Math.hypot(tr.a, tr.b) || d; } catch { /* transform illisible */ }
  const px = Math.max(2, Math.round(S * d)); // le crâne : S × S côté device — l'école hydreTeteArt
  const key = era + '·' + px;
  let e = tete2Cv.get(key);
  if (!e) { // CUIT UNE FOIS par ère × taille — net sur Retina
    const crane = document.createElement('canvas');
    crane.width = crane.height = px;
    crane.getContext('2d').drawImage(ci, 0, 0, px, px);
    // la mâchoire : 64×96 × 0,62 dans le repère de la tête → 0,31 S × 0,465 S (ratio 2:3)
    const mw = Math.max(2, Math.round(px * 0.31)), mh = Math.max(3, Math.round(mw * 1.5));
    const mand = document.createElement('canvas');
    mand.width = mw; mand.height = mh;
    mand.getContext('2d').drawImage(mi, 0, 0, mw, mh);
    e = { crane, mand }; tete2Cv.set(key, e); // l'objet est CUIT avec — rendu stable (zéro allocation)
  }
  return e;
}

/** HYD3a — L'ASSEMBLAGE dans le repère de la tête (échelle 1 = 128 px du PNG) :
 *  POUR CHACUN des deux crocs (s ∈ {−1, +1}) : translate(s·20, −30) · miroir
 *  scale(−s, 1) · rotate(−ouverture) AUTEUR DE SON PIVOT (le drawImage place le
 *  pivot en l'origine) — PUIS le crâne PAR-DESSUS. Que des transforms et des
 *  drawImage de canvases cuits : aucune allocation, aucun path. */
function hydreHeadDraw(ctx, art, S, ouverture) {
  ctx.save();
  ctx.scale(S / 128, S / 128); // le repère de la tête : 128 px d'art → S px affichés
  for (let s = -1; s <= 1; s += 2) {
    ctx.save();
    ctx.translate(s * 20, -30);
    ctx.scale(-s, 1);          // le DEUXIÈME croc est le MIROIR du premier
    ctx.rotate(-ouverture);   // la gueule S'OUVRE autour du pivot du croc
    ctx.drawImage(art.mand, -14 * 0.62, -90 * 0.62, 64 * 0.62, 96 * 0.62);
    ctx.restore();
  }
  ctx.drawImage(art.crane, -64, -64, 128, 128); // le crâne recouvre les racines des crocs
  ctx.restore();
}

/** HYD3a — LES YEUX ROUGES DE LA VISÉE : un disque rouge ADDITIF et léger sur
 *  chaque œil blanc du crâne (positions lues sur boss-hydre-crane : ±14, −3 dans
 *  le repère de la tête). Appelé DANS la transform de la tête. globalAlpha seul
 *  monte — le save/restore remet le composite (zéro allocation). */
function hydreEyesRed(ctx, S, a) {
  ctx.save();
  ctx.scale(S / 128, S / 128);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a;
  ctx.fillStyle = '#ff4030';
  for (let s = -1; s <= 1; s += 2) { ctx.beginPath(); ctx.arc(s * 14, -3, 9, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore(); // « lighter » et l'alpha sont dans l'état — restaurés ICI
}

/** HYD3a — LA LIGNE D'ANNONCE de la morsure : de la tête au point visé, en
 *  ACCORD AVEC L'ÈRE. néon = trait rouge lumineux (shadowBlur 12 — remis à 0
 *  par le restore) · holo = pointillés blancs + petit réticule · métal/réel =
 *  fin laser rouge + cercle cible. `a` monte de 0,3 à 0,8 pendant la visée.
 *  Coordonnées LOCALES au boss (le translate a eu lieu). */
function hydreAimLine(ctx, era, x0, y0, x1, y1, a) {
  if (era === 'neon') { // le trait rouge LUMINEUX — la signature néon
    ctx.save();
    ctx.strokeStyle = '#ff3b30';
    ctx.shadowColor = '#ff3b30';
    ctx.shadowBlur = 12;
    ctx.globalAlpha = a;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.restore(); // shadowBlur → 0 ✓ (l'état est restauré)
  } else if (era === 'holo') { // les POINTILLÉS blancs + LE RÉTICULE
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = a;
    ctx.lineWidth = 1.5;
    ctx.setLineDash(HYD_DASH7);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.setLineDash([]); // table HOISTÉE — le reset ne coûte rien
    ctx.beginPath(); ctx.arc(x1, y1, 7, 0, Math.PI * 2); ctx.stroke(); // le réticule
    ctx.beginPath();
    ctx.moveTo(x1 - 13, y1); ctx.lineTo(x1 + 13, y1);
    ctx.moveTo(x1, y1 - 13); ctx.lineTo(x1, y1 + 13);
    ctx.stroke();
    ctx.restore();
  } else { // métal / réel — le FIN LASER rouge + LE CERCLE CIBLE sur le point
    ctx.save();
    ctx.strokeStyle = '#ff5c4d';
    ctx.globalAlpha = a;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.beginPath(); ctx.arc(x1, y1, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x1, y1, 2.5, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

// ——— X27 LES ARTS DES TRAITS : CUITS AU PREWARM (« canvas run + 0 ») ———
// Le combat ne fait QUE des blits. L'école est celle des pictogrammes de
// pièces (X26b) : disque sombre + anneau épais de la couleur du trait +
// symbole blanc lisible à 14 px (la barre de vie) comme à 26 px (l'orbite).
const TRAIT_ART = new Map(); // clé → { img, S } — la table borde : 5 traits
export function traitIconOf(k) {
  let s = TRAIT_ART.get(k);
  if (s) return s;
  const S = 24, cv = document.createElement('canvas');
  cv.width = cv.height = S * 2; // ×2 interne : net sur Retina
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.fillStyle = '#0b1020'; // LE DISQUE sombre — même lecture que les pièces
  g.beginPath(); g.arc(12, 12, 10.4, 0, Math.PI * 2); g.fill();
  g.strokeStyle = TRAITS[k].col;
  g.lineWidth = 3.2; // l'ANNEAU de la couleur du trait : sa signature
  g.beginPath(); g.arc(12, 12, 10.4, 0, Math.PI * 2); g.stroke();
  // LE SYMBOLE AU CENTRE — blanc, gros traits : ESCORTE = le centre + ses
  // quatre ponts · TÉLÉPORTEUR = le double chevron du saut · MIROIR = la
  // glace et le tir qui repart · FURIE = l'étoile de rage à trois pointes ·
  // GRAVITÉ = les anneaux concentriques qui se resserrent.
  g.strokeStyle = '#ffffff';
  g.fillStyle = '#ffffff';
  g.lineCap = 'round';
  if (k === 'ESCORTE') {
    g.beginPath(); g.arc(12, 12, 2, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 4; i++) { // QUATRE ponts — comme les quatre escorteurs
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      g.beginPath(); g.arc(12 + Math.cos(a) * 6.2, 12 + Math.sin(a) * 6.2, 1.5, 0, Math.PI * 2); g.fill();
    }
  } else if (k === 'TELEPORTEUR') {
    g.lineWidth = 2.4; // LE DOUBLE CHEVRON — le saut vers l'avant
    g.beginPath(); g.moveTo(6.5, 7.5); g.lineTo(10.5, 12); g.lineTo(6.5, 16.5); g.stroke();
    g.beginPath(); g.moveTo(12.5, 7.5); g.lineTo(16.5, 12); g.lineTo(12.5, 16.5); g.stroke();
  } else if (k === 'MIROIR') {
    g.lineWidth = 2.6; // LA GLACE (le trait droit)…
    g.beginPath(); g.moveTo(17, 5.5); g.lineTo(17, 18.5); g.stroke();
    g.lineWidth = 2;   // …et le tir qui REPART (le V barré de la glace)
    g.beginPath(); g.moveTo(5, 7); g.lineTo(11.5, 12); g.lineTo(5, 17); g.stroke();
  } else if (k === 'FURIE') {
    g.lineWidth = 2.4; // L'ÉTOILE DE RAGE — trois pointes au centre
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
      g.beginPath();
      g.moveTo(12 + Math.cos(a) * 2.5, 12 + Math.sin(a) * 2.5);
      g.lineTo(12 + Math.cos(a) * 7, 12 + Math.sin(a) * 7);
      g.stroke();
    }
  } else { // GRAVITÉ — les DEUX anneaux + le point qui attire
    g.lineWidth = 2;
    g.beginPath(); g.arc(12, 12, 7, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(12, 12, 3.8, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(12, 12, 1.4, 0, Math.PI * 2); g.fill();
  }
  s = { img: cv, S };
  TRAIT_ART.set(k, s); // cache fini par nature : la table borde
  return s;
}

// X27 — L'ESCORTEUR EN ORBITE : disque + anneau BLEU épais (l'école pièces).
// UN seul gabarit — cuit une fois, blit quatre fois par frame (orbite).
const ESC_ART = { img: null, S: 0 };
export function escArt() {
  if (ESC_ART.img) return ESC_ART;
  const S = 26, cv = document.createElement('canvas');
  cv.width = cv.height = S * 2; // ×2 interne : net sur Retina
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.fillStyle = '#0b1020';
  g.beginPath(); g.arc(13, 13, 9.6, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#7ab8ff';
  g.lineWidth = 3.4; // l'ANNEAU ÉPAIS — la signature de l'escorte
  g.beginPath(); g.arc(13, 13, 9.6, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#ffffff'; // le point central — visible même en orbite rapide
  g.beginPath(); g.arc(13, 13, 2.4, 0, Math.PI * 2); g.fill();
  ESC_ART.img = cv; ESC_ART.S = S;
  return ESC_ART;
}

/** Cuit les coques des TROIS boss au chargement + force leur upload GPU (A2).
 *  T4 : y cuit aussi LES RAYONS (une bande par couleur d'accent possible) —
 *  le « canvas run » du combat reste à +0. */
export function prewarmBossSprites() {
  for (const kind in BOSS_TYPES) bossSprites(kind);
  for (const kind in BOSS_TYPES) bossArtLoad(kind); // BXA : les 8 VISAGES dessinés partent en chargement ICI — le repli géométrique tient jusqu'à leur arrivée
  for (const k in ACCENTS) for (const c of ACCENTS[k]) bakeLaser(c);
  for (const k of ['C', 'B', 'R', 'I']) { pieceNeonArt(k); piecePopArt(k); } // X26c : les ARTS NÉON + les TEXTES de destruction — CUITs ici
  coreHaloArt(); // X26 C2 : le halo d'OUVERTURE (blanc-or) — CUIT lui aussi
  for (const k of TRAIT_KEYS) traitIconOf(k); // X27 : les ICÔNES des traits — CUITES ici (barre de vie)
  escArt(); // X27 : l'ESCORTEUR en orbite — CUIT lui aussi (« canvas run + 0 »)
  const scratch = document.createElement('canvas'); // un seul brouillon pour tous
  scratch.width = scratch.height = 8;
  const g = scratch.getContext('2d');
  for (const s of shellCache.values()) {
    g.drawImage(s.outer.img, 0, 0, 8, 8); // l'upload a lieu ici
    for (const key of ['inner', 'ring', 'tri']) if (s[key]) g.drawImage(s[key].img, 0, 0, 8, 8); // X5b : les couches combinées montent aussi
  }
  for (const s of laserCache.values()) g.drawImage(s.img, 0, 0, 8, 8);
  for (const s of PIECE_NEON.values()) g.drawImage(s.img, 0, 0, 8, 8); // X26c : l'ère néon des pièces
  for (const s of PIECE_POP.values()) g.drawImage(s.img, 0, 0, 8, 8); // X26c : les textes « DÉTRUIT »
  g.drawImage(coreHaloArt().img, 0, 0, 8, 8); // X26 C2
  for (const k of TRAIT_KEYS) g.drawImage(traitIconOf(k).img, 0, 0, 8, 8); // X27 : upload des icônes
  g.drawImage(escArt().img, 0, 0, 8, 8); // X27 : upload de l'escorte
}

// ——— T4 : LE RAYON (bande verticale cuite PAR COULEUR D'ACCENT) —————————
// Ancre en haut-centre ; le dessin ne fait qu'un rotate + drawImage étiré.
const LASER_W = 34;   // largeur de la bande (le cœur blanc tient dans les 10 px)
const LASER_LEN = 900; // longueur cuite : couvre l'écran entier à tous les angles
const laserCache = new Map(); // accent → { img, w, h }

// X16m — LA SONDE DU SECTEUR (tools/x16m-laser.cjs) : à CHAQUE annonce
// ['A', A0, A1] et PENDANT le balayage chaque angle de tir ['F', laserA].
// Le dessin (corrigé X16m) remplit le secteur min(A0,A1) → max(A0,A1) :
// ZÉRO tir hors zone est exigé, dans les DEUX sens de balayage.
export const LASER_LOG = [];
function logLaser(k, a, b) {
  if (LASER_LOG.length > 800) LASER_LOG.splice(0, 600);
  LASER_LOG.push(k === 'A' ? [k, +a.toFixed(3), +(b ?? a).toFixed(3)] : [k, +a.toFixed(3)]);
}
if (typeof window !== 'undefined') window.__laserLog = LASER_LOG;

function bakeLaser(color) {
  let s = laserCache.get(color);
  if (s) return s;
  const cv = document.createElement('canvas');
  cv.width = LASER_W * 2; // ×2 interne : net sur Retina
  cv.height = LASER_LEN * 2;
  const g = cv.getContext('2d');
  g.scale(2, 2);
  // Trois bandes superposées : l'aura, le corps, le cœur blanc — CUITES ici.
  g.globalAlpha = 0.3;
  g.fillStyle = color;
  g.fillRect(0, 0, LASER_W, LASER_LEN);
  g.globalAlpha = 0.75;
  g.fillRect(LASER_W * 0.28, 0, LASER_W * 0.44, LASER_LEN);
  g.globalAlpha = 1;
  g.fillStyle = '#ffffff';
  g.fillRect(LASER_W / 2 - 2.5, 0, 5, LASER_LEN);
  s = { img: cv, w: LASER_W, h: LASER_LEN };
  laserCache.set(color, s); // couleurs finies : la table ACCENTS est bornée
  return s;
}

// ——— X26c : LES PIÈCES DANS LA DA + LE HALO D'OUVERTURE — CUITS au prewarm
// (règle « canvas run + 0 ») : le combat ne fait qu'un drawImage. Les
// PICTOGRAMMES X26b (anneau épais + symbole blanc) SONT MORTS : le réaliste
// vient du pool d'eres.js (sprites-claude, même chaîne que les ennemis) ;
// l'ère néon (d < 2) garde une forme simple CUITE ICI dans le STYLE NÉON DES ENNEMIS.
export const PIECE_COLS = { C: '#ff5c4d', B: '#2bd0ff', R: '#ff9f43', I: '#b06cff' }; // rouge · cyan · orange · violet
export const PIECE_NOMS = { C: 'CANON', B: 'BOUCLIER', R: 'RÉACTEUR', I: 'INVOCATEUR' };
/** X26c — LE FICHIER DE CHAQUE PIÈCE : chargé par eres.js EXACTEMENT comme les
 *  sprites d'ennemis par étape (assets/vaisseaux/piece-<type>-<d>.png, pool cuit). */
export const PIECE_FILE = { C: 'piece-canon', B: 'piece-bouclier', R: 'piece-reacteur', I: 'piece-invocateur' };

// ——— LES TEXTES DE DESTRUCTION : couleurs ADoucies des types — mélangées vers
// le bleu acier (jamais de blanc pur, jamais le néon plein criard : le retour
// joueur X26c les disait « qui ressort par rapport aux graphismes »).
function softenCol(col) {
  const a = parseInt(col.slice(1), 16), b = 0xc7d6f0;
  const m = (sh) => Math.round(((a >> sh) & 255) * 0.45 + ((b >> sh) & 255) * 0.55);
  return `rgb(${m(16)},${m(8)},${m(0)})`;
}
export const PIECE_TEXT_COLS = {}; // type → couleur douce (cuites une fois, ICI)
for (const k in PIECE_COLS) PIECE_TEXT_COLS[k] = softenCol(PIECE_COLS[k]);

const POP_FONT_PIECE = '700 13px ui-monospace, Menlo, monospace'; // la police des dégâts (DMG_FONT)
const PIECE_POP = new Map(); // k → { img, w, h } — les 4 textes sont FINIS : cache borné
/** X26c — LE TEXTE « <PIÈCE> DÉTRUIT » : même traitement que les autres textes
 *  flottants (13 px ui-monospace + contour sombre à l'école des étiquettes),
 *  couleur douce du type, légère OMBRE SOMBRE. CUIT UNE FOIS au prewarm. */
export function piecePopArt(k) {
  let s = PIECE_POP.get(k);
  if (s) return s;
  const txt = `${PIECE_NOMS[k]} DÉTRUIT`;
  const m = document.createElement('canvas').getContext('2d'); // mesure (cuit une fois)
  m.font = POP_FONT_PIECE;
  const SW = Math.ceil(m.measureText(txt).width) + 20, SH = 24; // marges des étiquettes
  const cv = document.createElement('canvas');
  cv.width = SW * 2; // ×2 interne : net sur Retina
  cv.height = SH * 2;
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.font = POP_FONT_PIECE; // redimensionner un canvas efface la police : on la remet
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 3;
  g.lineJoin = 'round';
  g.strokeStyle = '#16122e'; // contour sombre (jamais noir pur) — la lisibilité
  g.strokeText(txt, SW / 2, SH / 2);
  g.shadowColor = 'rgba(5, 9, 22, 0.85)';
  g.shadowBlur = 4; // la légère ombre sombre — Cuite ici, jamais par frame
  g.fillStyle = PIECE_TEXT_COLS[k]; // la couleur DOUCE du type — pas de blanc pur
  g.fillText(txt, SW / 2, SH / 2);
  s = { img: cv, w: SW, h: SH };
  PIECE_POP.set(k, s); // les 4 types sont FINIS : le cache ne grandit jamais
  return s;
}

// ——— X26c : L'ÈRE NÉON DES PIÈCES (d < 2) — PAS de sprite : une forme simple
// par type, dans le MÊME style néon que les ennemis (trait 2 px + halo E_BLUR
// 14 — l'école enemySprite d'enemies.js), couleur du type. CUIT ici au prewarm.
export const PIECE_BOX = 52; // le diamètre à l'écran — « une petite tourelle sur la coque » (X26c)
const PIECE_PAD = 17;     // E_BLUR (14) + 3 : la marge du halo, comme les ennemis
const PIECE_NEON = new Map(); // k → { img, S } — 4 types FINIS : cache borné
const rgbaOf = (col, a) => { const v = parseInt(col.slice(1), 16); return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`; };
export function pieceNeonArt(k) {
  let s = PIECE_NEON.get(k);
  if (s) return s;
  const S = PIECE_BOX + PIECE_PAD * 2, cv = document.createElement('canvas');
  cv.width = cv.height = S * 2; // ×2 interne : net sur Retina
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.translate(S / 2, S / 2); // le centre — les formes pointent VERS LE BAS (l'école)
  const col = PIECE_COLS[k];
  g.shadowColor = col;       // LA MÊME LUEUR que les ennemis néon…
  g.shadowBlur = 14;         // … E_BLUR d'enemies.js, cuit une fois pour toutes
  g.strokeStyle = col;
  g.lineWidth = 2;           // LA MÊME ÉPAISSEUR de trait que les ennemis néon
  g.lineCap = 'round';
  g.fillStyle = rgbaOf(col, 0.16); // matière discrète — le trait parle (école ruche)
  if (k === 'C') { // CANON : ROND + DEUX FÛTS — la tourelle qui tire vers le bas
    g.beginPath(); g.arc(0, -6, 8.5, 0, Math.PI * 2); g.fill(); g.stroke();
    for (const dx of [-4.5, 4.5]) { // les deux fûts, parallèles
      g.beginPath(); g.moveTo(dx, 3.5); g.lineTo(dx, 17); g.stroke();
    }
    g.beginPath(); g.moveTo(-4.5, 10); g.lineTo(4.5, 10); g.stroke(); // le bridage
  } else if (k === 'B') { // BOUCLIER : HEXAGONE + ANNEAU — le dôme qui encaisse
    g.beginPath();
    for (let i = 0; i < 6; i++) { // l'hexagone du VOILE (même formule, main.js)
      const a = Math.PI / 6 + (Math.PI * 2 * i) / 6;
      const px = Math.cos(a) * 15, py = Math.sin(a) * 15;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.arc(0, 0, 7, 0, Math.PI * 2); g.stroke(); // l'ANNEAU intérieur
  } else if (k === 'R') { // RÉACTEUR : CAPSULE + TUYÈRE — la chaleur qui pousse
    g.beginPath(); // la capsule (arrondie aux deux bouts), axe vertical
    g.moveTo(-8, -10);
    g.arc(0, -10, 8, Math.PI, 0); // le dôme du haut
    g.lineTo(8, 6);
    g.arc(0, 6, 8, 0, Math.PI);   // le ventre arrondi
    g.closePath(); g.fill(); g.stroke();
    g.beginPath(); // la tuyère : cloche évasée vers le BAS (l'école des pointes)
    g.moveTo(-5.5, 15); g.lineTo(-8.5, 21); g.lineTo(8.5, 21); g.lineTo(5.5, 15);
    g.stroke();
  } else { // INVOCATEUR : HEXAGONE + TROIS BAIES — l'appel en triangle
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 6 + (Math.PI * 2 * i) / 6;
      const px = Math.cos(a) * 15, py = Math.sin(a) * 15;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill(); g.stroke();
    for (let i = 0; i < 3; i++) { // les TROIS BAIES : des cercles à 120°
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
      g.beginPath(); g.arc(Math.cos(a) * 7, Math.sin(a) * 7, 3.2, 0, Math.PI * 2); g.stroke();
    }
  }
  s = { img: cv, S };
  PIECE_NEON.set(k, s); // les 4 types sont FINIS : le cache ne grandit jamais
  return s;
}
let haloArt = null;
/** X26 C2 — LE HALO DU CŒUR D'OUVERTURE : blanc-or radial, CUIT UNE FOIS. */
export function coreHaloArt() {
  if (haloArt) return haloArt;
  const S = 160, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, S * 0.08, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255, 246, 220, 0.95)');
  gr.addColorStop(0.45, 'rgba(255, 209, 102, 0.4)');
  gr.addColorStop(1, 'rgba(255, 209, 102, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  haloArt = { img: cv, S };
  return haloArt;
}

// ——— DIF2a (13/12, validé par le joueur ; à affiner avec les stats réelles) ———
// LA VIE DES BOSS SE CALE SUR LE DPS SOUTENU MONO-CIBLE (dpsSoutenu — la
// MÉDIANE des DPS par seconde sur ~60 s, burst exclus), PLUS SUR LES PICS :
// dpsPic comptait les ultimes / Déferlante / Nova SUR FOULE (jusqu'à ×20 le
// soutenu) → vague 32 : pic 4,7 M pour un soutenu ~0,22 M et l'Architecte à
// 190 M PV (860 s de feu, ×4 hors fenêtre d'armure) — L'ÉPONGE. BOSS_FIGHT_S =
// les secondes de combat VISÉES par le joueur qui joue la mécanique (70 — l'ancien
// BOSS_FIGHT_TARGET × 50 du spawn est MORT ; le régulateur REGUL.bossK reste).
const BOSS_FIGHT_S = 70; // DIF2a — secondes de combat visées (mécanique)
// GARDE-FOU : un boss ne peut PAS avoir plus de 1,6 × les PV max du boss
// PRÉCÉDENT DU MÊME CYCLE (la courbe reste DOUCE — pas de mur d'un coup).
// lastBossHp le mémorise (les PV AVANT ×CYCLE_SCALE.mul — comparaison même
// cycle), remis à 0 en NOUVELLE PARTIE ET à CHAQUE SAUT QUANTIQUE : les deux
// passent par resetDmgRing → ringResets() avance (lecture au spawn, zéro appel
// main.js de plus). Le multiplicateur de cycle ×3 s'applique APRÈS le garde-fou.
const BOSS_SUIV_MAX = 1.6; // DIF2a — plafond « boss suivant ≤ 1,6 × le précédent »
let lastBossHp = 0;        // DIF2a — PV max du boss précédent (AVANT ×CYCLE_SCALE.mul)
let lastBossResets = -1;   // DIF2a — génération ringResets() vue au boss précédent

export class Boss {
  constructor(wave) {
    const info = bossInfoFor(wave);
    this.kind = info.kind;
    this.index = info.index; // palier 1, 2, 3… : PV et cadence montent
    this.etage = Math.max(1, Math.floor((wave - 1) / FINAL_WAVE) + 1); // X26 B1 : l'ÉTAGE fixe le NOMBRE de pièces (2 · 3 · 4+)
    const t = BOSS_TYPES[this.kind];

    this.isBoss = true;
    // Interface « ennemi » minimale : collisions, score et drops marchent tels quels.
    this.t = { w: t.size, h: t.size, points: t.points, color: t.color };
    // X23b-BIS — LA VIE DES BOSS SE PAIE SUR LE DPS RÉEL DU JOUEUR (retour :
    // « les boss meurent encore BEAUCOUP trop vite — augmente leur vie de
    // manière DRASTIQUE »). X24 : la base devient MONO-CIBLE (bossBaseDps —
    // dégâts infligés AUX BOSS ÷ secondes de LEURS combats, × le ratio de
    // progression du joueur borné) car bossDps() compte la nuée alors qu'en
    // combat de boss il n'y en a PLUS. maxHp = la base MONO-CIBLE ×
    // BOSS_FIGHT_TARGET (50 s, dps.js — X26 A1 ; DIF2a : remplacé par
    // BOSS_FIGHT_S 70 s sur le DPS SOUTENU — voir plus bas) × la forme (≈ 1 — mécaniques seules)
    // × REGUL.bossK (régulateur SYMÉTRIQUE : bande 40-65 s X26, plancher
    // bossK 0,3) × le PACTE X6a (+30 % si bossrage). LE BOT DES BANCS NE
    // RECALLE RIEN : il atteindra le chrono (180/210 s) et le filet anti-mur
    // s'appliquera.
    // PLANCHER — X24 : jamais moins de ×1 la vie que ce boss avait en 0.36.0
    // (la table X16f d'AVANT, à la même vague : BOSS_TTK_TARGET × realDps(table)
    // × forme 0.36.0 × BOSS_HARD × mur — hpX23b0, lu par la sonde pour le
    // rapport). L'ancien ×3 dépassait la puissance RÉELLE du joueur aux vagues
    // hautes (le brief X24) : le mono-cible bosses déjà, ×1 borde.
    // Le filet anti-mur (−25 %/échec, enemies.js) s'applique APRÈS : il borde.
    // BAL-D — le coefficient PAR BOSS borde TOUTE la vie du spawn (la formule ET
    // son plancher hpX23b0 ci-dessous) ; les bornes GLOBALES de plafond (capHp,
    // garde base × 75) restent INCHANGÉES — elles s'appliquent par-dessus.
    const vieMul = BOSS_HP_MUL[this.kind] ?? 1; // mesures du 13/12, à affiner avec les stats joueur
    this.hpX23b0 = Math.round(BOSS_TTK_TARGET * realDps(wave) * bossShape0(wave) * BOSS_HARD * mur(wave) * vieMul);
    // DIF2a (13/12, validé par le joueur ; à affiner avec les stats réelles) —
    // LA VIE DU BOSS SUR LE DPS SOUTENU : dpsSoutenu() = la MÉDIANE des DPS par
    // seconde sur ~60 s, burst (ultime / Déferlante) EXCLUS — le ×20 de pic de
    // foule qui portait la base (dpsPic, BO1c/BO1d) est MORT : vague 32, pic
    // 4,7 M pour un soutenu ~0,22 M → l'Architecte à 190 M PV (l'éponge).
    // `base` devient un POIDS DE VIE (PV) et non plus un DPS :
    // dpsSoutenu × BOSS_FIGHT_S (70 s de combat visé par qui joue la
    // mécanique) × vieMul — le BOSS_FIGHT_TARGET (×50, dps.js) n'est PLUS
    // multiplié ici (sinon ×70 ET ×50 — le brief l'avertit).
    // REPLI : si la médiane vaut 0 (début de partie — rien d'écrit dans
    // l'historique), bossBaseDps() porte la base comme avant.
    // BAL-D : × le coefficient PAR BOSS (BOSS_HP_MUL — mesures du 13/12, à affiner
    // avec les stats joueur). Le seuil 5 % et la garde ×75 ci-dessous lisent
    // bossBaseDps() DIRECT — ils restent GLOBAUX, non touchés par le coefficient.
    const base = (dpsSoutenu() || bossBaseDps()) * BOSS_FIGHT_S * vieMul; // DIF2a — PV (= DPS soutenu × 70 s), plus un DPS
    this.maxHp = Math.round(Math.max(
      base * bossShape(wave) * REGUL.bossK * (RUN_HEAT.bossrage ? 1.3 : 1),
      this.hpX23b0)); // X24 : plancher ×3 → ×1 — DIF2a : LE RÉGULATEUR (REGUL.bossK) RESTE ; seul le ×50 s a sauté
    // X25 — LE PLAFOND ABSOLU (brief : « 320 K de dégâts, 27 T de vie — je ne
    // peux pas la tuer »). Cause : mur(wave) = 1,12^(vague−70) devient
    // astronomique aux étages élevés, sans rapport avec la puissance du joueur.
    // Après TOUS les calculs (plancher hpX23b0 compris, bossrage compris) :
    // avec le DPS réellement mesuré À LA NAISSANCE, un boss se tue TOUJOURS en
    // 75 s au plus (X26 A2 : 120 → 75 — le combat se RACCOURCIT). Le plancher
    // hpX23b0 suit la même borne (il ne peut jamais dépasser le plafond). Un
    // boss DÉJÀ en vie avec une vie démesurée n'est pas rattrapé : la
    // correction s'applique au prochain spawn.
    // X24c — GARDE-FOU DU PLAFOND : un boss qui naît JUSTE APRÈS le début de
    // partie (fenêtre pas encore remplie) mesurait max(bossDps, realDps, 1) ≈ 1
    // → il NAissait avec 120 PV. ① Le PIC DE RUN (le plus haut bossDps() vu —
    // dps.js) complète la mesure : max(bossDps, realDps mesuré, 0,7 × picDeRun).
    // ② Le plafond ne s'applique QUE si ce DPS vaut ≥ 5 % de la base
    // (bossBaseDps) ; sinon maxHp est GARDÉ sans plafond — SAUF au-delà de la
    // base × 75 (X26 A2 — alors cette garde le borde, plancher hpX23b0 compris).
    const dpsJoueur = Math.max(bossDps(), measuredDps(), 0.7 * runPeakDps());
    const hpAvantPlafond = this.maxHp;
    if (dpsJoueur >= 0.05 * bossBaseDps()) { // ——— LE PLAFOND S'APPLIQUE
      const capHp = Math.ceil(Math.max(1, dpsJoueur) * 200); // BO1c : ×75 → ×200 — la place AU PIC pour les boss qui TIENNENT (X26 A2 : 120 → 75)
      if (this.hpX23b0 > capHp) this.hpX23b0 = capHp; // le plancher suit la borne
      this.maxHp = Math.min(this.maxHp, capHp);
    } else {                                 // ——— DPS Muet : PAS de plafond…
      const garde = Math.ceil(bossBaseDps() * 75); // …sauf au-delà de base × 75 (X26 A2 — même plafond)
      if (this.maxHp > garde) { this.hpX23b0 = Math.min(this.hpX23b0, garde); this.maxHp = garde; }
    }
    if (hpAvantPlafond > this.maxHp * 10) console.warn(`plafond boss : ${fmt(hpAvantPlafond)} → ${fmt(this.maxHp)}`);
    // DIF2a (13/12, validé par le joueur ; à affiner avec les stats réelles) —
    // LE GARDE-FOU « COURBE DOUCE » : un boss ne peut PAS avoir plus de
    // 1,6 × les PV max du boss PRÉCÉDENT DU MÊME CYCLE. lastBossHp est mémorisé
    // AVANT ×CYCLE_SCALE.mul (comparaison même cycle — le ×3 du saut s'applique
    // APRÈS, plus bas). Remis à 0 en nouvelle partie ET à chaque saut
    // quantique : les deux passent par resetDmgRing → ringResets() avance.
    if (lastBossResets !== ringResets()) { lastBossHp = 0; lastBossResets = ringResets(); } // saut / nouvelle partie
    if (lastBossHp > 0 && this.maxHp > lastBossHp * BOSS_SUIV_MAX) {
      console.warn(`DIF2a garde-fou : boss ${fmt(this.maxHp)} → ${fmt(lastBossHp * BOSS_SUIV_MAX)}`);
      this.maxHp = Math.round(lastBossHp * BOSS_SUIV_MAX); // ≤ 1,6 × le précédent (même cycle)
    }
    lastBossHp = this.maxHp; // DIF2a — mémorisé AVANT ×CYCLE_SCALE.mul
    // SAUT2a — LE CYCLE QUANTIQUE : les BOSS portent AUSSI ×CYCLE_MUL par cycle
    // (posé par main.js au saut) ; le régulateur symétrique REGUL.bossK continue
    // d'ajuster PAR-DESSUS — le ×3 est un PLANCHER, jamais une cage.
    // DIF2a : le garde-fou du gabarit s'applique DEDANS — ×3 APRÈS, plus bas.
    if (CYCLE_SCALE.mul !== 1) this.maxHp = Math.round(this.maxHp * CYCLE_SCALE.mul);
    if (benchOneHp) this.maxHp = 1; // X13d : mode mesure — le boss meurt au PREMIER coup
    this.hp = this.maxHp;
    bossFightOpen();  // X24 : le combat MONO-CIBLE ouvre ici — son horloge tourne dans tickDmgRing, sa référence (bossDps) se fige À LA NAISSANCE

    this.x = W / 2;
    this.y = -t.size;   // entre par le haut de l'écran
    this.restY = t.restY ?? TARGET_Y; // X5c : altitude de repos du MODÈLE (table)
    this.time = 0;
    this.phase = 'enter'; // descente → puis 'fight'
    this.attackT = 1.0;   // premier tir après l'arrivée
    this.fightT = 0;      // horloge du balayage (phase combat uniquement)
    this.spin = Math.random() * Math.PI; // rotation des formes internes
    this.spiralA = 0;     // angle du jet en spirale (Chimère)
    this.flash = 0;       // flash blanc d'impact (s) — pur juice
    this.coreR = t.size * 0.24; // RAYON DU CŒUR FRAGILE : y viser = dégâts ×3

    // T4 — LES PHASES : phaseN 1→2→3 aux seuils PHASE_AT ; chaque passage
    // déclenche l'onde (main.js efface les tirs) + l'invulnérabilité ; la
    // phase 3 est la RAGE (cadence ×1,3 + pulsations de tremblement).
    // BX4 : le CADRE COMMUN — l'ARCHITECTE compte JUSQU'À 3 comme les autres
    // (sa surprise EST sa phase 3 : l'EFFACEMENT et les plans fantômes) ; la
    // RAGE_PULSE et le rate se lisent ici.
    this.phaseN = 1;
    this.isFinal = this.kind === 'architecte';
    // X9a — LE CHRONOMÈTRE (le cœur Tap Titans) : chaque boss a SON temps
    // (X16h : 90 s ; l'Architecte 120 s — ≥ 2× la cible de combat BOSS_FIGHT_TARGET),
    // lu et décrémenté par main.js (barre sous la barre de vie). Temps échu →
    // le boss REPART : vague de FARM en boucle jusqu'à ce que le joueur appuie
    // sur « ⚔ AFFRONTER LE BOSS ».
    // X9b : le SABLIER (artefact ◆) AJOUTE 3 s PAR NIVEAU — RUN_ART.bossT est
    // FUSIONNÉ au lancement (reliques.js), lu ici une seule fois.
    this.timeMax = (this.isFinal ? BOSS_TIME_ARCH : BOSS_TIME) + RUN_ART.bossT + treeFx.bossT; // X11c : TEMPS SUSPENDU
    this.timeLeft = this.timeMax;
    this.phaseAt = PHASE_AT;        // BX4 : TROIS phases pour TOUS (X5b : l'Archi comptait 4)
    this.maxPhase = 3;              // plafond de phaseN
    this.ragePhase = 3;             // phase où la RAGE s'allume
    this.invulnT = 0;         // intangibilité de transition (s)
    this.whiteRingT = 0;      // BO1b : anneau BLANC pulsant — invulnérabilité de BARRE vidée (s)
    this.ultiDmg = 0;         // BO1b : dégâts d'ULTIME reçus DEPUIS le dernier appel (≤ 20 % des PV max par utilisation)
    this.ultiAll = 0;         // BO1b : Σ des dégâts d'ultime sur ce boss (journal — `ultiPart`)
    this.phaseBurst = false;  // signal → main.js : onde de choc + effacement
    this.ragePulse = false;   // signal → main.js : petit tremblement (rage)
    this.rageT = RAGE_PULSE;  // horloge des pulsations
    this.warnT = 0;           // télégraphe générique : « une attaque vient »
    this.enraged = false;     // X13c : mi-chrono il s'ÉNERVE (cadence ×1,3 + liseré rouge)
    this.accent = ACCENTS[this.kind][0]; // couleur d'accent de la phase courante
    this.tirStyle = (BOSS_DA[this.kind] ?? {}).tirStyle ?? null; // BX0 : la FORME de ses tirs (cuite par style × couleur)

    // ——— X16N : LES BARRES DE VIE EMPILÉES + LE BOUCLIER À GÉNÉRATEURS ——
    // N barres ÉGALES de la vie TOTALE (la palette tourne — main.js les peint) ;
    // `brkN` compte les barres VIDÉES (le « ×N » du HUD), `barPend` signale à
    // main.js ce qui needs d'éclat + de son sec + de pièces (ACCOMULÉ : une
    // frappe surplombante peut en vider deux — RIEN ne se perd).
    this.nBars = bossBarsFor(this.index, this.isFinal);
    this.barHp = this.maxHp / this.nBars;
    this.brkN = 0;
    this.barPend = 0;
    // Les PIÈCES (X26 — le système des GÉNÉRATEURS X16n, MUTÉ : UN seul
    // système). Quatre slots PRÉ-ALLOUÉS ; le nombre et les types viennent des
    // tables (PIECE_MIX / CARRY — déployés par deployPieces, AVEC le boss).
    // `bOn` (boucliers vivants : cœur ×0,4), `rOn` (réacteurs : balayage
    // ×1,3), `iOn` (invocateurs : 3 petits / 12 s) ; `shieldAbs` accumule les
    // 60 % CONVERTIS (main.js : or + crochet X21) ; `shieldT` compte le temps
    // passé SOUS bouclier (sondes + banc).
    this.pieces = [null, null, null, null];
    this.piecesOn = 0;
    this.bOn = 0;
    this.rOn = 0;
    this.iOn = 0;
    this.rTot = 0;            // X26 : ce boss PORTE-T-IL un réacteur (tremblement)
    this.pieceDeadN = 0;      // X26 : pièces DÉTRUITES (journal __bossLog)
    this.piecesTotal = 0;     // X26 : …et le TOTAL déployé
    this.learned = [];        // X26 A3 : les attaques APPRISES (table PHASE_LEARN)
    this.reactorDown = false; // X26 B2 : réacteur tombé → le boss ralentit + tremble
    this.shieldAbs = 0;
    this.shieldPop = false;
    this.shieldT = 0;
    this.shieldGoldLeft = 0;
    this.goldAcc = 0;         // or fractionnaire du bouclier (arrondi côté main)
    this.briseT = 0;          // ARB5 BRISE-BLINDAGE (Démolition III) : la bulle TOMBÉE — posée par main.js au killPend, lue dans hit()
    // X26 C — LES FENÊTRES D'OUVERTURE : cycle 12/10/8 s selon la phase ; le
    // PREMIER : 6 s après l'ARRIVÉE. Annonce de 0,8 s (signal → son court).
    this.openState = 0;       // 0 muet · 1 ANNONCE · 2 OUVERT
    this.openT = 6;
    this.openN = 0;           // ouvertures ACCOMPLIES (journal __bossLog)
    this.telePing = false;    // signal → main.js : l'annonce sonne (une fois)
    // X26 — horloges : INVOCATEUR (12 s) + attaques apprises « anneau »/« nuées ».
    this.invocT = 6;
    this.ringX = 4.2;
    this.nueeT = 5.5;
    // X26 — LE JOURNAL : dégâts TOTAUX et la part faite PENDANT les ouvertures.
    this.dmgAll = 0;
    this.openDmg = 0;
    this.deployPieces();      // X26 B1 : les pièces naissent AVEC le boss

    // X5b — L'ARCHITECTE : horloges de ses attaques COMBINÉES. Les anneaux +
    // nuées (Matriarcha) tournent dès la phase 2 ; archN compte les ticks pour
    // semer l'éventail du Monolithe dans la spirale de phase 4.
    this.archRingT = 3.5;
    this.archN = 0;

    // ——— X13c SIGNATURES + ESCORTES : champs POSÉS ICI (au spawn), zéro
    // allocation ensuite — les corps des signatures (kamikazes, orbe géante)
    // vivent dans des objects réécrits. Les signaux one-shot (sigTele,
    // sigBite, kamPop, escortCall) sont CONSOMMÉS par main.js.
    this.py = H - 70;            // dernière position Y du vaisseau (visées signatures)
    this.sigState = 'idle';      // idle → tele (annonce lisible) → fire
    this.sigKind = SIG_OF[this.kind] ?? 'rideau'; // Architecte : ARCH_SIG (rotation)
    this.sigT = SIGS.firstT;     // s avant la PREMIÈRE signature
    this.sigPhaseT = 0;          // horloge du tele/fire courant
    this.sigCount = 0;           // signatures déclenchées (séquence + pilote du banc)
    this.sigGapX = W / 2;        // RIDEAU : le trou…
    this.sigAimX = W / 2;        // …et NUÉE/SOUFFLE/TOILE : le point VERROUILLÉ
    this.sigAimY = H - 140;      // (verrouillé à l'annonce — l'esquive le vide)
    this.sigDark = 0;            // TOTALITÉ : l'écran assombri (s — lu par main.js)
    this.toilR = 0;              // TOILE : rayon courant du filet (dessin)
    this.sigBeamT = 0;           // CROIX : cadence du balayage des faisceaux
    this.sigWave = 0;            // SOUFFLE : salves déjà crachées par les têtes
    this.kam = [];               // NUÉE : kamikazes PRÉ-ALLOUÉS { x, y, vx, vy, on }
    for (let i = 0; i < SIG_GEO.nuee.n; i++) this.kam.push({ x: 0, y: 0, vx: 0, vy: 0, on: false });
    this.frb = { x: 0, y: 0, vy: 0, on: false }; // FRACTALE : l'orbe géante
    this.sigTele = false;        // signal → main.js : « une signature s'annonce »
    this.sigBite = false;        // signal → main.js : morsure propre (kamikaze, filet)
    this.kamPop = false;         // signal → main.js : deux kamikazes SE PERCUTENT
    this.kamPopX = 0;
    this.kamPopY = 0;
    // ESCORTES : l'horloge NE COULE QU'EN PHASE ≥ 2 (hit() la rattrape au
    // passage — la première escouade tombe tôt après l'onde de choc) ; la
    // DEMANDE (escortPend) est drainée par SwarmManager, qui la fait naître
    // dans SON pool (marqueurs ▼, PV et butin de la vague compris).
    this.escortT = ESCORTE.perBoss[this.kind].every;
    this.escortPend = 0;
    this.escortCall = false;     // signal → main.js : « ESCORTE ▼ » s'annonce

    // ——— X11a : CHAMPS DES QUATRE NOUVEAUX MODÈLES ————————————————
    // Alloués UNE fois ici (au spawn) ; dormants hors de leur kind. La
    // géométrie se lit dans la table X11A (tête de fichier) — data-driven.
    this.px = W / 2;             // dernière position X du vaisseau vue par le boss (visées)
    this.filCd = 0;              // s : anti-réitération du fil traversé (main.js)
    this.pylons = [];            // BX5 — LES NŒUDS DU MÉTIER, ANCRÉS au monde (triangle)
    for (const [fx, fy] of X11A.tiss.nodes) {
      const x = fx * W, y = fy * H;
      this.pylons.push({ bx: x, by: y, x, y, hp: X11A.tiss.nodeHp, live: true, reformT: 0, teleT: 0, flash: 0 });
    }
    this.fallT = 0;              // BX5/TIS1a — LA CHUTE : horloge de la punition OUVERTE (openState 2 ×3) ; synchronisée sur openT au dessin
    this.hyd3F = 0;              // H3D2 — le FONDU CROISÉ 2D ⇄ sprite 3D : 0 = tout en 2D · 1 = sprite seul ; animé en update() (HYD3D_FADE), dormante hors `hyd3d`
    this.tissFallPing = false;   // TIS1a — signal → main.js : « CHUTE ! ×3 » + flash (TISm paie ; école prPing — remplace l'ancien `fallAnn` que main.js lisait sous `tissFallAnn`)
    this.chuteDone = false;      // la CHUTE ne se joue QU'UNE fois par métier
    this.sweepA = 0;             // BX5 — phase ≥ 2 : le métier tourne autour de son centre
    this.cocOn = false;          // BX5 — phase 3 : LE COCON est tissé
    this.cocR = X11A.tiss.coc.r0; // …rayon de son anneau (monde)
    this.cocA = 0;               // …angle de ses DEUX nœuds (qui le portent)
    this.cocSt = 'close';        // close → hold → rew : le cycle SE LIT
    this.cocT = 0;               // horloge de la retenue ('hold')
    this.cocBrk = 0;             // s : ÉCLAT du cocon — la fenêtre ×3
    this.cocBrkAnn = false;      // signal → main.js : « COCON BRISÉ ×3 ! »
    this.cocN = [];              // les nœuds du cocon (pré-alloués — zéro allocation)
    for (let i = 0; i < 2; i++) this.cocN.push({ x: W / 2, y: H * 0.45, rx: W / 2, ry: H * 0.45, hp: X11A.tiss.coc.nodeHp, live: false, flash: 0 }); // ph.3 seul les pose — rx/ry (TIS6) : le point d'ANNEAU du nœud, dont le fil doré pend quand la pose est bornée
    // ——— TIS1b : SALVE DE SOIE et FILET — horloges, machines et pools FIXES.
    this.tissAtT = TIS_AT_CAD[0]; // s — l'horloge des créneaux (P1 : 3,4 ; re-datée par tissRelAll)
    this.tissFlip = false;     // l'ALTERNANCE salve ⇄ filet (bascule au tir — école matAtk)
    this.tissSvSt = 0;         // machine SALVE : 1 = l'abdomen SE GONFLE (TIS_SV_ANN) · 0 repos
    this.tissSvT = 0;          // …son horloge
    this.tissFilSt = 0;        // machine FILET : 1 = le cercle POINTILLÉ compte (TIS_FIL_ANN) · 0 repos
    this.tissFilT = 0;         // …son horloge
    this.tissFilX = W / 2;     // la position du joueur FIGÉE au début de l'annonce (le cercle ne suit PAS)
    this.tissFilY = H - 70;
    this.tissWeb = [];         // les TOILES au sol (pool FIXE — `di` = sa case du contrat dangers)
    for (let i = 0; i < TIS_WEB_N; i++) this.tissWeb.push({ on: false, x: 0, y: 0, t: 0, di: -1 });
    this.tissSilk = [];        // RÉFÉRENCES des fils-projectiles (salve) — le POOL des billes vit sa vie
    for (let i = 0; i < TIS_SILK_N; i++) this.tissSilk.push(null);
    // ——— TIS1c : LE FIL BALAYANT (P2) et l'ANNEAU DU COCON (P3) — horloges,
    // machines et index du contrat dangers. Les deux gros coups portent la
    // famille TISS_OWN ; CHI8 : tissRelAll les libère tous.
    this.tisSwT = TIS_SW_EVERY; // s — le cycle du FIL BALAYANT (TIS5 : toutes les 8 s HORS chute — l'horloge GÈLE pendant la chute)
    this.tisSwGhost = false;    // TIS3 — le fil balayant courant est un FIL FANTÔME (métier coupé) ou NORMAL
    this.fallGapT = 0;          // s (TIS3) — garde anti-enchaînement : compte entre la FIN d'une chute et la suivante
    this.tisSwSt = 0;         // machine : 1 = annonce BLANCHE (le fil PULSE) · 2 = BALAYAGE ('beam') · 0 repos
    this.tisSwT2 = 0;         // …l'horloge du balayage lui-même (st 2 — TIS_SW_T)
    this.tisSwA = -1;         // indices des DEUX NŒUDS VIVANTS du fil — entre eux il BALAIE (−1 : aucun)
    this.tisSwB = -1;         // …son second nœud
    this.tisSwI = -1;         // sa entrée 'beam' du contrat dangers (−1 : pool plein → balaie SANS morsure)
    this.cocAnnT = 0;         // s — l'ANNONCE du COCON (cercle pointillé) avant que l'anneau ne devienne létal
    this.cocRingI = -1;       // l'entrée 'ring' de l'anneau LETAL (−1 : pas d'anneau — rew, ÉCLAT, annonce)
    this.tissCocPing = false; // signal → main.js : « COCON ÉCLATÉ ! » (école tissFallPing — TISm paie)
    this.heads = [];             // L'HYDRE : trois têtes — ox = décalage fixe au corps
    const HY = X11A.hydre;
    for (let i = 0; i < 3; i++) {
      this.heads.push({ ox: (i - 1) * HY.headOx, home: (i - 1) * HY.headOx, // HYD10 : sa PLACE — la tête n'en bouge plus (garde-fou tickHydra)
        alive: true, small: false, // HYD4a : les têtes ne MEURENT PLUS — alive reste VRAI toute la partie
        flashT: 0,               // le FLASH BLANC au coup — lu au dessin
        stunT: 0, bnk: 0,        // HYD4a : l'ÉTOURDISSEMENT — stunT = s restantes ; bnk = le dégât ENCAISSÉ PENDANT la morsure courante
        oyd: 0,                  // HYD10 : la plongée BX6 est MORTE — oyd reste TOUJOURS 0 (main.js le lit encore)
        // ——— HYD3a : LA MORSDURE (GARDÉE). Une horloge PAR tête (décalée au spawn
        // — jamais ensemble) ; bitePh : 0 repos · 1 VISÉE · 2 FRAPPE · 3 TENUE ·
        // 4 RETOUR. bdx/bdy = déplacement courant depuis sa place ; bov = ouverture
        // de gueule. HYD4a supprime hp/max/regrowT/cauter/woundT/msgT/orbT.
        biteCd: 3 + i * 2.2, bitePh: 0, biteT: 0, bov: 0, bdx: 0, bdy: 0,
        brx: 0, bry: 0, bex: 0, bey: 0, snapT: 0, // la frappe : départ · about · le claquement
        hyAx: 0, hyAy: H - 70,             // le point visé COURANT (local au boss) — la ligne d'annonce
        btrN: 0, btrT: 0,                  // la traînée : échantillons POOLÉS (zéro allocation)
        btrX: [0, 0, 0], btrY: [0, 0, 0] });
    }
    this.headsAlive = 3;
    this._hb = { x: 0, y: 0 };               // H3D9 — LE SCRATCH de hydHeadBase (réutilisé à CHAQUE lecture — zéro allocation)
    // ——— HYD3a : L'EXPOSITION POUR main.js. `bites` est POOLÉ (alloué ici, une
    // entrée par tête) : `on` vrai pendant FRAPPE + TENUE, (x, y) le CENTRE DE
    // LA GUEULE (monde), r = rayon de la tête, phase = sous-phase de la morsure.
    // Les signaux suivent l'école du fichier : posés ici, PAYÉS côté main.js.
    this.biteAimLock = -1;       // la tête en VISÉE (-1 : aucune — jamais deux à la fois)
    this.biteAim = false;        // signal → main.js : début d'une visée (le son d'annonce)
    this.biteSnap = false;       // signal → main.js : la gueule CLAQUE (son + secousse)
    this.bites = [];
    for (let i = 0; i < this.heads.length; i++) this.bites.push({ on: false, x: W / 2, y: H - 70, r: HY.headR, phase: 0 });
    // ——— HYD4a : LA RÈGLE — l'HORLOGE DU CABRAGE et son signal. « Frappe le
    // cœur quand l'Hydre se CABRE » : hydCabT compte vers HY.cabT (P1 7 · P2
    // 6,5 · P3 6 — hydraOnPhase la re-date à chaque phase) ; hydCabTele > 0 : les
    // 3 têtes se DRESSENT (20 px, gueules ouvertes). Le signal hydCabPing est
    // PAYÉ côté main.js (qui le remet à false — école prPing/biteAim).
    this.hydCabT = HY.cabT[0];  // l'horloge naît ici — la phase la re-date
    this.hydCabTele = 0;        // s : le télégraphe du cabrage
    this.hydCabPing = false;    // signal → main.js : le cabrage est ANNONCÉ
    // ——— HYD4b : CRACHATS & NUAGE DE GAZ (étape 2/3). `hydAtT` l'horloge des
    // CRÉNEAUX (HYD_AT_CAD — elle compte AU REPOS ET PENDANT LES MORSURES ;
    // seule l'occupe hydBusy la gèle) ; `hydFlip` l'ALTERNANCE crachats ⇄ gaz. CRACHATS : `hydCrSt`
    // (0 repos · 1 ARMEMENT — hydCrT s, la tête `hydCrH` s'arme) ; ses globes
    // sont référencés dans `hydGlob` (pool de RÉFÉRENCES — les tirs vivent
    // dans ebullets ; hydPoiTick les LIT pour leur flaque au sol). GAZ :
    // `hydGazSt` (0 · 1 ANNONCE — hydGazT s, le corps gonfle) ; `hydGazR` la
    // référence de son onde pushRing. FLAQUES : `hydPoi` — pool FIXE de HYD_POI_N
    // (CHI9), chacune suit sa entrée 'disc' famille own = 8 et se LIBÈRE à sa
    // mort (CHI8). Zéro allocation : tout vit depuis le spawn.
    this.hydAtT = HYD_AT_CAD[0]; // s — l'horloge des créneaux (P1 : 3,4)
    this.hydFlip = false;        // l'alternance : le prochain créneau est… CRACHATS
    this.hydCrSt = 0;            // machine crachats : 0 au repos · 1 ARMEMENT
    this.hydCrT = 0;             // s — le compte à rebours d'armement (HYD_CR_ARM)
    this.hydCrH = -1;            // la tête CHOISIE pour cracher (-1 : aucune)
    this.hydCrFT = 0;            // s — H3D6 : le TIR (HYD_CR_FIRE) après l'armement — pendant lui, `hydre-crachat` tient encore (frame → 7)
    this.hydGazSt = 0;           // machine gaz : 0 au repos · 1 ANNONCE (HYD_GAZ_ANN)
    this.hydGazT = 0;            // s — le compte à rebours de l'annonce du nuage
    this.hydGazR = null;         // l'onde du NUAGE DE GAZ (référence pool — école eclEruR)
    this.hydGlob = [];           // les RÉFÉRENCES des globes crachés (HYD_GLOB_N slots)
    for (let i = 0; i < HYD_GLOB_POOL; i++) this.hydGlob.push(null); // HYD4c — crachats + SALVE (slots ≥ HYD_SV_SLOT)
    this.hydPoi = [];            // les FLAQUES — pool FIXE (CHI9 : MAXIMA HYD_POI_N)
    for (let i = 0; i < HYD_POI_N; i++) this.hydPoi.push({ on: false, x: 0, y: 0, r: HYD_POI_R, t: 0, di: -1 });
    // ——— HYD4c : LA SALVE et LE GROS SOUFFLE (étape 3/3, PHASE 3). SALVE :
    // `hydSvSt` (0 au repos · 1 ANNONCE — hydSvT s, les TROIS gueules
    // s'ouvrent et se chargent) + son horloge `hydSvCd` (HYD_SV_CAD s au
    // maximum). GROS SOUFFLE (ECL8 — UN seul gros coup À LA FOIS) : `hydBwSt`
    // (0 · 1 ARMEMENT — hydBwT s, la tête CENTRALE vise puis SE FIGE · 2 CÔNE),
    // sa entrée 'cone' `hydBwI` (famille own = 8 — CHI8), sa visée FIGÉE
    // `hydBwA`, la gueule monde `hydBwMX/MY` (+ horloge `hydBwCd`). P2+ : la
    // morsure peut venir de DEUX têtes — `biteAim2` le second verrou et
    // `biteAimT0` l'écart de 0,6 s. Zéro allocation : tout vit depuis le spawn.
    this.biteAim2 = -1;          // la SECONDE tête en VISÉE (phase ≥ 2 — jamais trois)
    this.biteAimT0 = -9;         // s : le Début de visée de la première (l'écart HYD_BITE_GAP2)
    this.hydSvSt = 0;            // machine salve : 0 au repos · 1 ANNONCE
    this.hydSvT = 0;             // s — le compte à rebours de l'annonce de la salve
    this.hydSvCd = HYD_SV_CAD;   // s — horloge « au plus une salve toutes les 8 » (P3)
    this.hydBwSt = 0;            // machine souffle : 0 au repos · 1 ARMEMENT · 2 CÔNE
    this.hydBwT = 0;             // s — le compte à rebours d'armement / du cône
    this.hydBwCd = HYD_BW_CD;    // s — horloge « au plus un gros souffle toutes les 9 » (P3)
    this.hydBwI = -1;            // sa entrée 'cone' (famille own = 8 — −1 : pool plein, souffle SANS morsure)
    this.hydBwA = Math.PI / 2;   // l'ANGLE FIGÉ au tir (la visée le suit avant)
    this.hydBwMX = W / 2;        // la gueule de la tête centrale (monde — hydBwPut l'écrit)
    this.hydBwMY = H - 70;       // (le dessin des flaques ET du cône les lisent)
    this.reflCd = [0, 0];        // LE PRISME : timer de recristallisation des JUMEAUX (phase ≥ 2)
    this.satA = Math.PI * 0.5;   // BX7 : l'angle orbital des jumeaux — la danse naît ici (phase ≥ 2)
    this.prAlT = 0;              // PRI1a : L'HORLOGE D'ALIGNEMENT — elle compte vers LA RÈGLE (P.alignT)
    this.prTele = 0;             // PRI1a : s — le TÉLÉGRAPHE (> 0 : UNE facette S'ILLUMINE, rotation freinée)
    this.prLit = 0;              // PRI1a : l'indice (0-3) de la facette qui s'illumine — tiré au sort
    this.prPing = false;         // PRI1a : signal → main.js — le TÉLÉGRAPHE est annoncé (main.js le paie)
    this.prSurAnn = false;       // PRI1a : signal → main.js — l'ALIGNEMENT NAÎT : « VULNÉRABLE » se lit
    // ——— PRI1b : LE RAYON RÉFRACTÉ (attaque 1/3). `prRfSt` l'état : 0 au repos
    // (l'horloge compte — jamais pendant un alignement) · 1 CABRAGE (la facette
    // face au joueur s'illumine, la ligne de visée SUIT puis SE FIGE PR_RF_LOCK
    // avant le tir) · 2 TIR (les faisceaux vivent PR_RF_FIRE s). `prRfT` son
    // horloge ; `prRfA` l'ANGLE DE VISÉE FIGÉ ; `prRfK` la facette illuminée
    // (0-3) ; `prRfI` les cases du pool 'beam' qu'elle occupe (−1 : pleines).
    // Alloué ICI : zéro allocation jamais.
    this.prRfSt = 0;
    this.prRfT = 0;
    this.prRfA = Math.PI / 2;
    this.prRfK = 0;
    this.prRfI = [-1, -1, -1, -1, -1, -1];
    // ——— PRI1c : ANNEAU D'ÉCLATS (P2+) et LASER SPIRALE (P3) — chaque attaque a
    // SA horloge ; `prAtT` l'horloge des CRÉNEAUX partagés (ne compte QU'AU REPOS,
    // jamais pendant LA RÈGLE) ; `prFlip` l'ALTERNANCE rayon/anneau (P2/P3).
    // Anneau : prAnSt 0 au repos · 1 en cours ; `prAnR` l'onde pushRing (référence
    // — allouée au spawn) ; `prAnSig` la salve d'éclats est née ; `prSh` les éclats
    // (références pour la traînée radiale — allouées ICI). Spirale : prSpSt 0 au
    // repos · 1 CHARGE (PR_SP_CHG s) · 2 TIR ; `prSpC` l'horloge « toutes les 9 s »
    // (P3) ; `prSpT` l'horloge d'état ; `prSpDi` sa entrée 'spiral' (−1 : pool
    // plein — elle vit sans morsure) ; `prSpA` l'angle courant, `prSpD` son sens
    // (±1 au départ). Zéro allocation jamais.
    this.prAtT = 0;
    this.prFlip = false;
    this.prAnSt = 0;
    this.prAnR = null;
    this.prAnSig = false;
    this.prSh = [];
    for (let i = 0; i < PR_AN_SHARDS; i++) this.prSh.push(null);
    this.prSpC = 0;
    this.prSpSt = 0;
    this.prSpT = 0;
    this.prSpDi = -1;
    this.prSpA = 0;
    this.prSpD = 1;
    // ——— ECL1 : SOLEIL ↔ LUNE + LA RÈGLE (l'éclipse). `eclSun` true = SOLEIL
    // (or) · false = LUNE (violet). Horloges : `eclInvT` vers la prochaine
    // INVERSION, `eclEclT` vers la prochaine ÉCLIPSE ; télégraphes :
    // `eclInvTele` / `eclEclTele` (> 0 : l'annonce 1,0 s se lit au dessin).
    // Signaux → main.js : `eclInvPing` (l'inversion A EULIEU — flash plein
    // écran) · `eclOpenPing` (LA RÈGLE s'ouvre — « Frappe le cœur ! »).
    // `eclI` : cases 'disc' réservées aux attaques des étapes 2-3 (−1 : libres).
    // Zéro allocation : tout vit depuis le spawn.
    this.eclSun = true;         // ECL1 : true = SOLEIL (chaud, or) — false = LUNE (froid, violet)
    this.eclInvT = X11A.eclipse.invT[0]; // l'horloge d'inversion (P1 : 9 s — elle compte AU COMBAT)
    this.eclInvTele = 0;        // s — le TÉLÉGRAPHE d'inversion (> 0 : anneau qui se FERME)
    this.eclInvPing = false;    // signal → main.js : l'inversion vient d'ARRIVER (fxHit = 2 déjà payé)
    this.eclEclT = 3;           // s — LA PREMIÈRE éclipse tombe TÔT : la règle se lit dès l'arrivée
    this.eclEclTele = 0;        // s — le TÉLÉGRAPHE d'éclipse (> 0 : disque sombre qui GLISSE)
    this.eclOpenPing = false;   // signal → main.js : LA RÈGLE s'ouvre — cœur à nu, barre dorée
    this.eclI = [-1, -1, -1, -1]; // ECL2/ECL3 : les 4 cases 'disc' des ORBES (lumière ×3 · ombre ×4 — famille own = 7, −1 : libres)
    // ——— ECL2 : LES ATTAQUES DU SOLEIL (étape 2/4) — horloges et pools,
    // alloués ICI (zéro allocation jamais). `eclAtT` l'horloge des créneaux
    // (ECL2_CAD s — SOLEIL au repos) ; `eclFlip` l'ALTERNANCE éruption ⇄
    // orbes ; `eclAnnSt`/`eclAnnT` l'annonce EN COURS (1,0 / 0,9 s — elle SE
    // LIT au dessin) ; `eclOrA0` les angles de naissance des orbes (au
    // hasard, tirés à l'annonce). `eclEruR` : la référence de l'onde
    // d'ÉRUPTION (le pool `rings` vit depuis le spawn — école prAnR).
    // `eclOr` : les 3 orbes — chacune SUIT sa entrée 'disc' (eclI[k]) et se
    // LIBÈRE à sa mort (CHI8). `tr` : la traînée poolée de chaque orbe.
    this.eclAtT = ECL2_CAD;     // s — l'horloge : au repos, une attaque toutes les ECL2_CAD
    this.eclFlip = false;       // l'alternance : le prochain créneau est… une ÉRUPTION
    this.eclAnnSt = 0;          // 0 au repos · 1 annonce EN COURS (eclAnnT)
    this.eclAnnM = false;       // ECL3 : l'annonce EN COURS est de la LUNE — le dessin et
                                //         l'émission LA LISENT (sinon : le camp du SOLEIL)
    this.eclAnnT = 0;           // s — le compte à rebours de l'annonce (le dessin LE LIT)
    this.eclOrA0 = 0;           // rad — les angles de naissance des orbes (au hasard)
    this.eclEruR = null;        // l'onde de l'ÉRUPTION SOLAIRE (référence pool — école prAnneau)
    // ——— ECL3 : LE RAYON DE COURONNE (dès P2) — `eclCrA` la direction (la ligne
    // fine de l'annonce SUIT le joueur, puis SE FIGE) ; `eclCrI` SA entrée 'beam'
    // (famille 7 — −1 : libre) ; `eclCrSt`/`eclCrT` le balayage EN COURS ;
    // `eclCrS` son sens (tiré au sort — jamais la même leçon).
    this.eclCrA = 0;            // rad — la direction FIGÉE du rayon (plantée à la fin de l'annonce)
    this.eclCrI = -1;           // sa entrée 'beam' du contrat (−1 : pool plein → balaie SANS morsure)
    this.eclCrSt = 0;           // 0 au repos · 1 : le BALAYAGE court (eclCrT)
    this.eclCrT = 0;            // s — le temps de balayage restant
    this.eclCrS = 1;            // le sens du balayage (+1 / −1 — tiré au sort AU TIR)
    this.eclOr = [];            // les ORBES (lumière ×3 · ombre ×4) — pool alloué ICI ;
                                // `v`/`fx`/`col`/`ac` : LEUR PARAMÉTRAGE (même code, deux camps)
    for (let i = 0; i < Math.max(ECL2_ORB_N, ECL3_MOB_N); i++) {
      const o = { on: false, x: 0, y: 0, a: 0, life: 0, v: ECL2_ORB_V, fx: 'ebloui', col: '#ffcf5c', ac: '#ffb347', trT: 0, trI: 0, tr: [] };
      for (let q = 0; q < ECL2_TR_N; q++) o.tr.push({ x: 0, y: 0 });
      this.eclOr.push(o);
    }
    // ——— ECL4 : LES PHASES (étape 4/4) — P2 COMBOS : `eclAnnCombo` l'annonce
    // EN COURS est un COMBO (l'inversion lance la signature de l'état QUI
    // ARRIVE — annoncée normalement). P3 SPIRALE (l'écho au Prisme À DEUX BRAS,
    // UNE FOIS SUR DEUX inverses) : `eclSpC` le compteur qui PAIRE ;
    // `eclSpSt` sa machine (1 CHARGE · 2 TIR) ; `eclSpT` son horloge ;
    // `eclSpDi` sa entrée 'spiral' (famille own = 7 — −1 : libre) ; `eclSpA`
    // l'angle qui TOURNE à ECL4_SP_W rad/s ; `eclSpS` son sens (AU SORT) ;
    // `eclSpFx` le fx FIGÉ DU TIR. `eclNoFlash` : « Flashs réduits » (LU UNE
    // FOIS AU SPAWN) — le strobe photosensible cède la place à un liseré.
    this.eclAnnCombo = false;  // l'annonce EN COURS est un COMBO P2+ (le dessin ET l'émission LA LISENT)
    this.eclNoFlash = loadReducedFlash(); // accessibilité — lue UNE FOIS (le préférence ne se relit pas)
    this.eclSpC = 0;           // « une fois sur deux » : les inverses P3 PAIRE ce compteur
    this.eclSpSt = 0;          // 0 au repos · 1 LA CHARGE (ECL4_SP_ANN s) · 2 LE TIR (ECL4_SP_FIRE s)
    this.eclSpT = 0;           // s — l'horloge de la machine spirale
    this.eclSpDi = -1;         // sa entrée 'spiral' du contrat FX4 (−1 : pool plein → vit SANS morsure)
    this.eclSpA = 0;           // rad — l'angle de la spirale (TOURNE à ECL4_SP_W rad/s)
    this.eclSpS = 1;           // le sens de rotation (+1 / −1 — tiré au sort AU TIR)
    this.eclSpFx = 'ebloui';   // le fx FIGÉ DU TIR ('ebloui' en Soleil · 'ralenti' en Lune — au NAÎTRE)
    this.clairX = W / 2;        // (legacy : lu par main.js — le soleil est UNIQUE, il suit la coque)
    this.coreOffX = 0;          // décalage du CŒUR (×3) — nul partout sauf l'Éclipse
    this.aimOff = 0;            // où le PILOTE AUTOMATIQUE doit se placer (décalage X)

    // T4 — LASER du Monolithe (phase ≥ 2) : machine à états explicite.
    this.laserState = 'idle'; // idle → tele (ligne fine) → fire (balayage)
    this.laserCd = 3.0;       // compte à rebours avant télégraphe
    this.teleT = 0;           // temps de télégraphe restant (s)
    this.fireLaserT = 0;      // temps de tir restant (s)
    this.laserA = Math.PI / 2; // angle courant du rayon (canvas : +y vers le bas)
    this.laserA0 = 0;         // début du balayage…
    this.laserA1 = 0;         // …et sa fin

    // BX1 — LES RUNES DU MONOLITHE : CINQ runes, UNE PAR ALVÉOLE de l'image du
    // mur (fractions fixes MONO_FX, centres à MONO_SOCKET du bord bas) —
    // allouées UNE fois ici, dormantes pour les autres kinds. `cx`/`cy` (monde)
    // sont RÉÉCRITS chaque frame par tickMonolith ; subHit et drawMonolith ne
    // font que LES LIRE. Zéro allocation : le pool vit depuis le spawn.
    this.monoBandY = 60;      // y du bas du mur (main.js y écrit pistonH chaque frame)
    this.runes = [];
    for (let i = 0; i < MONO_FX.length; i++)
      this.runes.push({ cx: W * MONO_FX[i], cy: this.monoBandY - MONO_WALL_H * MONO_SOCKET, lit: false, litT: 0 });
    this.monoPush = 0;        // fraction de poussée de la bande — main.js la consomme et remet à 0
    this.monoLitT = 2.5;      // s — avant la prochaine rune allumée
    this.monoLitI = 0;        // index dans la séquence d'allumage
    // ——— MONO3 : LES TROIS ATTAQUES DU MONOLITHE VITRINE ————————————————
    // SALVE DE RUNES (phase 1+) : monoSvT l'horloge ; monoSvSt l'état
    // (0 repos · 1 CHARGE — les runes montent, CINQ colonnes rouges annoncées ·
    // 2 FEU — vagues rapides de traits verticaux) ; monoSvCT l'horloge de
    // phase ; monoSvOff le décalage des colonnes (une DEMI-COLONNE sur la
    // 2ᵉ salve) ; monoSvW/monoSvGap les vagues ; monoSv2T la DOUBLE salve
    // (phase ≥ 2 — 1,2 s plus tard).
    this.monoSvT = 3; this.monoSvSt = 0; this.monoSvCT = 0;
    this.monoSvOff = 0; this.monoSvW = 0; this.monoSvGap = 0; this.monoSv2T = -1;
    // REGARD DE L'ŒIL : monoLkT l'horloge ; monoLkSt l'état (0 · 1 annonce —
    // l'iris se charge, trait fin rouge · 2 balayage LASER — phase ≥ 2 ·
    // 3 MONO4 : phase 1, l'œil tient OUVERT SANS laser) ;
    // monoLkA0/A1 le secteur (tiré au sort : gauche→droite OU l'inverse) ;
    // monoLkI l'entrée 'beam' de dangers qui PORTE le rayon (−1 : pool plein).
    this.monoLkT = 5; this.monoLkSt = 0; this.monoLkCT = 0;
    this.monoLkA0 = -MONO3_LOOK_A; this.monoLkA1 = MONO3_LOOK_A; this.monoLkI = -1;
    // ÉCRASEMENT (phases ≥ 2 — GROS COUP) : monoCrT l'horloge ; monoCSt
    // (0 · 1 annonce+recul · 2 plongée · 3 retour) ; monoCT l'horloge de
    // phase ; monoCOff le DÉCALAGE vertical du DESSIN (−40 recul … +160
    // plongée — monoBandY reste CELUI de main.js : le mur Y SAUTE PAR-DESSUS) ;
    // monoCSq l'écrasement vertical (×0,92 pendant l'anticipation) ;
    // monoCBandI la BANDE rouge annoncée au sol (encoche verte sûre).
    this.monoCrT = 6; this.monoCSt = 0; this.monoCT = 0;
    this.monoCOff = 0; this.monoCSq = 1; this.monoCBandI = -1;
    // — L'ŒIL : son centre monde est ÉCRIT chaque frame par tickMonolith
    // (fraction MONO3_EYE_FY du mur) — subHit (la boîte ×3), le REGARD et le
    // dessin ne font que LE LIRE. Et fxHit : 1 coup moyen / 2 gros coup au
    // moment de l'impact (main.js fait le juice et remet à 0).
    this.monoEyeX = W / 2; this.monoEyeY = 60;
    this.fxHit = 0;
    this.monoFxB = 0;        // VFX1 — s : garde-fou des impact-burst de l'œil (0,06 s entre deux — anti-inondation du pool)
    // ——— MONO3 LE CONTRAT PARTAGÉ AVEC main.js (FX1 le lit) ———————————————
    // `dangers` : 8 entrées POOLÉES — kind 'ring' (anneau centre x,y rayon r,
    // épaisseur w) · 'band' (rectangle x0,y0-x1,y1 avec encoche sûre
    // notch0..notch1 en x) · 'beam' (segment x0,y0-x1,y1 épaisseur w) ·
    // CHI6/FX3 : 'disc' (disque centre x,y rayon r — les FLAQUES) · 'cone'
    // (secteur : sommet x,y, direction ang, demi-ouverture spread, longueur
    // len — le souffle du Lion). En COORDONNÉES MONDE. Alloué ICI : zéro
    // allocation jamais. Les familles `own` : 1 ring · 2 beam · 3 band ·
    // CHI6 : 4 cone (Lion) · 5 disc (les flaques de feu ET de poison) ·
    // PRI1c : 6 spirale (le LASER SPIRALE du Prisme — FX4 la lit côté main.js) ·
    // MAT1a : 9 la ruche (MAT_OWN — CHI8). MAT1b : SES ATTAQUES ne posent PAS
    // de famille 9 (l'onde du PULSE vit en famille 1 — pushRing ; les larves
    // vivent dans le pool de tirs) — matRelAll TAIT l'onde et re-date tout.
    // `arms`/`curl` : le contrat FX4 de la spirale (bras · enroulement total).
    this.dangers = [];
    for (let i = 0; i < MONO3_DANGER_N; i++)
      this.dangers.push({ on: false, kind: '', own: 0, x: 0, y: 0, r: 0, w: 0, x0: 0, y0: 0, x1: 0, y1: 0, fx: '', lethal: false, graze: 0, notch0: 0, notch1: 0, ang: 0, spread: 0, len: 0, arms: 0, curl: 0 });
    // Les ONDES de pushRing (réutilisables par TOUS les boss) : le pool vit
    // ICI aussi. `di` = l'entrée de dangers qu'il OCCUPE pendant l'expansion.
    this.rings = [];
    for (let i = 0; i < MONO3_RING_POOL; i++)
      this.rings.push({ on: false, ann: 0, x: 0, y: 0, v: 0, rMax: 0, w: 0, fx: '', lethal: false, graze: 0, r: 0, di: -1 });
    this.monoAnn = false;     // signal → main.js : une rune s'allume (son ping)
    // MONO1a — LA FISSURE : SIX traits brisés PRÉ-CALCULÉS ICI, en fractions du
    // mur (la géométrie monde dépend de monoBandY — lue au dessin). Chaque
    // trait = un tableau PLAT [fx0,fy0,fx1,fy1,…] (fy = depuis le HAUT du mur) :
    // zéro allocation par image.
    this.monoCracks = [];
    for (let j = 0; j < 6; j++) {
      const p = []; let fx = 0.1 + j * 0.145, fy = 0.06 + Math.random() * 0.12;
      for (let k = 0; k < 4; k++) { p.push(fx, fy); fx += (Math.random() - 0.5) * 0.06; fy += 0.1 + Math.random() * 0.08; }
      p.push(fx, fy);
      this.monoCracks.push(p);
    }

    // BX2 — LES ŒUFS DE LA MATRIARCHE : le pool est alloué UNE fois ICI,
    // DORMANT pour les autres kinds. `layT > 0` = l'annonce au sol (l'emplacement
    // est déjà choisi — `lx`/`ly`) ; `dead` = libre. La ponte, l'éclosion en
    // élite et le roulis lisent `phaseN` eux-mêmes (matOnPhase).
    this.eggs = [];
    for (let i = 0; i < MAT_EGGS; i++) this.eggs.push({ x: W / 2, y: H * 0.6, lx: W / 2, ly: H * 0.6, hp: 1, max: 1, layT: -1, hatchT: MAT_HATCH_T, dead: true, gold: false });
    this.matLayT = 3.5;       // s — la PREMIÈRE ponte tombe tôt : le duel d'œufs s'ouvre vite
    this.matGoldI = -1;       // l'index du DORÉ dans le pool — ou −1 (aucun sur le terrain)
    this.matGoldT = MAT_GOLD_T[0]; // s : l'horloge du cycle du DORÉ (P1 7 · P2 6 · P3 5) — LA RÈGLE
    this.matGoldTele = 0;     // s : l'ANNONCE du doré (1 s) — elle brille d'or et se contracte
    this.matGoldPing = false; // signal → main.js : LE DORÉ vient de PONDU (il paie et remet à false)
    this.matGoldHatch = false; // signal → main.js : le doré ÉCLOIT en élite (la punition — il paie)
    this.matOpenPing = false; // signal → main.js : le doré est CASSÉ — la barre dorée s'ouvre (il paie)
    this.matOrbA = -Math.PI / 2; // phase 3 : l'ANGLE du vol nuptial (part du HAUT — MAT1c : autour du centre de SON orbite)
    this.matTrailT = 0;       // s : l'horloge de la TRAÎNÉE DE LARVES du vol nuptial (MAT1c)
    // —— MAT1b : LARVES & PULSE DE RUCHE (étape 2/3). `matAtT` l'horloge des
    // CRÉNEAUX (MAT_AT_CAD — P1 3,4 s · P2+ 3 s ; elle compte AU REPOS : ni
    // matBusy, ni machine en cours, ni onde vivante — ECL7) ; `matFlip`
    // l'ALTERNANCE larves ⇄ pulse. LARVES : `matLvT` (s — l'annonce de 0,9 s ;
    // le dessin lit son abdomen qui PULSE) et `matLarv` — pool de RÉFÉRENCES
    // (les tirs vivent dans ebullets ; le dessin LES LIT pour leur sprite
    // poison-glob teinté miel). PULSE : `matPrR` la référence de son onde
    // pushRing (école hydGazR — matRelAll LA TAIT, CHI8). Zéro allocation.
    this.matAtT = MAT_AT_CAD[0]; // s — l'horloge des créneaux (P1 : 3,4)
    this.matFlip = false;        // l'alternance : le prochain créneau est… LARVES
    this.matLvT = 0;             // s — l'annonce des larves (MAT_LV_TEL ; 0 : aucune)
    this.matLarv = [];           // les RÉFÉRENCES des larves crachées (MAT_LV_N slots)
    this.matPrR = null;          // l'onde du PULSE DE RUCHE (référence pool — école hydGazR)
    // —— MAT1c : VOL NUPTIAL + COMBO. La TRAÎNÉE du vol nuptial (P3) :
    // `matTrl`/`matTrlI` — pool de RÉFÉRENCES round-robin (MAT_TRL_N slots,
    // lazy) ; le dessin LES LIT comme les larves d'éventail (miel — MAT1b).
    // P2+ : le COMBO — le pulse suit l'éventail UNE FOIS SUR DEUX (`matCombo`
    // bascule au tir ; l'ALTERNANCE de matAtk cède la place dès la phase 2).
    this.matTrl = [];            // les RÉFÉRENCES de la traînée (MAT_TRL_N slots — lazy)
    this.matTrlI = 0;            // l'index round-robin de la traînée
    this.matCombo = false;       // le prochain éventail (P2+) traîne-t-il un pulse ?

    // ——— CHI6 — LES TROIS TÊTES DE LA CHIMÈRE (la VITRINE) : le pool est
    // alloué UNE fois ICI, DORMANT pour les autres kinds. `dead` = brisée
    // (phase ≥ 2) ou repliée (phase 3 — le cœur à nu). LA RÈGLE CHI6 : la
    // tête qui s'ARME (chiArm > 0 — le cabrage) ou ATTAQUE (chiAtkH > 0) est
    // VULNÉRABLE ×2 ; les autres sont blindées. chiAim = SA visée (suit le
    // joueur PUIS SE FIGE à CHI_FIX du tir). Tous les pools vivent ICI :
    // zéro allocation par image, JAMAIS.
    this.chi = [];
    for (let i = 0; i < CHI_HEADS; i++) this.chi.push({ fx: CHI_ANCHOR[i][0], fy: CHI_ANCHOR[i][1], hp: 1, dead: false });
    this.chiArm = [0, 0, 0];          // s — le CABRAGE (armement) de chaque tête — > 0 : ELLE S'ARME
    this.chiAtkH = [0, 0, 0];         // s — son ATTAQUE active — > 0 : ELLE FRAPPE (armée OU attaque = ×2)
    this.chiAim = [0, 0, 0];          // rad — la visée de chaque tête (suit le joueur, puis SE FIGE)
    this.chiSeqI = 0;                 // le PROCHAIN tour : P1 l'ordre LION → SERPENT → BOUC · P2 les COMBOS
    this.chiAtkT = 2.6;               // s — horloge du prochain armement/combo (le premier tombe tôt)
    this.chiConeI = -1;               // l'entrée 'cone' du souffle de feu (−1 : pool plein)
    this.chiBeamI = -1;               // l'entrée 'beam' de la décharge du Bouc (−1 : pool plein)
    this.chiEmbT = 0;                 // s — le rythme des BRAISES du cône (anti-inondation du pool vfx)
    this.chiMX = 0; this.chiMY = 0;   // la GUEULE courante d'une tête (monde — chiMouth l'écrit, zéro allocation)
    this.chiZo = new Float64Array(CHI_ZIG_N); // les décalages latéraux de l'ÉCLAIR (réécrits ×CHI_ZIG_RE)
    this.chiZigT = 0;                 // s — l'horloge de RECALCUL du zigzag
    this.chiZigN = 0;                 // les recalculs RESTANTS de la décharge en cours
    this.chiGlobs = [];               // les GLOBES de poison du Serpent — pool CHI_GLOB_N
    for (let i = 0; i < CHI_GLOB_N; i++) this.chiGlobs.push({ on: false, d: 0, x: 0, y: 0, vx: 0, vy: 0, t: 0 });
    this.chiFlq = [];                 // les FLAQUES ('disc' : feu du Lion, poison du Serpent)
    for (let i = 0; i < CHI_FLQ_N; i++) this.chiFlq.push({ on: false, x: 0, y: 0, r: 0, t: 0, di: -1, fx: '' });
    this.chiFlqH = 0;                 // le curseur de recyclage des flaques (round-robin — jamais d'allocation)
    this.chiWaveT = 1.4;              // s — P3 : l'horloge de L'ONDE du cœur (la première tombe tôt)
    this.chiSalvT = 0;                // s — P3 : l'horloge de la salve radiale
    this.chiSalvN = 0;                // P3 : les salves RESTANTES du cycle (deux, entre deux ondes)
    this.chiHrtA = 0;                 // P3 : l'angle de départ des salves — chaque anneau TOURNE
    this.chiAnn = false;              // signal → main.js : une tête S'ARME (le cabrage se lit déjà)
    this.chiBrutal = false;           // signal → main.js : poser le label « POINT FAIBLE ×2 ! »
    this.chiBrkI = 0;                 // signal → main.js : « TÊTE N BRISÉE — HÉRITAGE ! » (index + 1)
    this.chiHeartAnn = false;         // signal → main.js : phase 3 — le CŒUR À NU s'ouvre
    this.chiHeartP = 0;               // le battement du cœur (phase 3 — pur dessin)

    // BX4 — LES MURS DE L'ARCHITECTE : le pool est alloué UNE fois ICI, DORMANT
    // pour les autres kinds. `kind` : 'v' = vertical (x, y0/y1) · 'arc' = segment
    // d'anneau (cx/cy/r, a0/a1 — phase 2) · 'seg' = segment QUELCONQUE (x0/y0 →
    // x1/y1 — ARCH3a : son orientation TIRE AU SORT) ; `state` : -1 libre ·
    // 1 EN TRAIN D'ÊTRE TRACÉ (il mord déjà — la punition est là) · 2 SOLIDE.
    // `hp`/`maxHp` : la vie du mur (TOUT plomb y mord — subHit). `fa0/fa1` et
    // `ta0/ta1` : le DÉPART et la CIBLE d'un glissement d'anneau. `turT` :
    // l'horloge de la tourelle du mur. `crk` : les 4 FISSURES PRÉ-CALCULÉES du
    // mur abîmé (position `t` + zigzags `k1/k2` — le dessin n'alloue RIEN).
    // Les plans fantômes : `k` = l'index du boss d'étage, `t` compte l'annonce
    // puis la traîne de son attaque unique.
    this.walls = [];
    for (let i = 0; i < ARCH_WALLS_MAX; i++) this.walls.push({ kind: 'v', x: 0, y0: 0, y1: 0, x0: 0, x1: 0, cx: 0, cy: 0, r: ARCH_RING_R, a0: 0, a1: 0, fa0: 0, fa1: 0, ta0: 0, ta1: 0, hp: 0, maxHp: 1, state: -1, flash: 0, turT: 0,
      crk: [{ t: 0.15 + Math.random() * 0.14, k1: Math.random() * 2 - 1, k2: Math.random() * 2 - 1 },
        { t: 0.39 + Math.random() * 0.12, k1: Math.random() * 2 - 1, k2: Math.random() * 2 - 1 },
        { t: 0.62 + Math.random() * 0.12, k1: Math.random() * 2 - 1, k2: Math.random() * 2 - 1 },
        { t: 0.83 + Math.random() * 0.1, k1: Math.random() * 2 - 1, k2: Math.random() * 2 - 1 }] }); // fissures ÉTALES au spawn — 2 à 4 dessinées selon les PV perdus
    this.gh = [];
    for (let i = 0; i < ARCH_GHOSTS; i++) this.gh.push({ k: i, x: W / 2, y: H * 0.3, t: -1 });
    this.archState = 'idle';     // idle → ann (craie) → trace (main visible, noyau ×3)
    this.archT = 2.0;            // s — l'horloge du cycle : la PREMIÈRE annonce tombe tôt
    this.archWallI = -1;         // l'index du mur en cours de tracé (-1 : glissement d'anneau)
    this.archTraceN = 0;         // ARCH3a : les tracées COMPTENT en phase 2 — le seg hors anneau revient toutes les DEUX
    this.archGapA = Math.PI / 2; // l'angle de l'OUVERTURE de l'anneau (phase 2)
    this.archMissT = 0;          // s — la fenêtre « TRAIT RATÉ » qui court (la punition)
    this.archErase = 0;          // s — le fondu de l'EFFACEMENT (phase 3)
    this.archGhT = 2.2;          // s — l'horloge du RAPPEL des fantômes (phase 3)
    this.archGhI = 0;            // l'index du prochain fantôme à parler
    this.archMiss = false;       // signal → main.js : « TRAIT RATÉ ×3 ! » (label or)
    this.archGhAnn = false;      // signal → main.js : un plan fantôme revient (son)
    this.archEraseAnn = false;   // signal → main.js : IL EFFACE TOUT (la surprise se lit)

    // T4 — salves visées de la Chimère (phase ≥ 2) : 3 tirs entre les spirales.
    this.aimT = 3.0;      // horloge de la prochaine salve
    this.aimBurst = 0;    // balles restantes à débiner…
    this.aimGap = 0;      // …écart entre deux balles (s)

    // T4 — prêt d'attaque (palier ≥ 2) : chaque modèle emprunte le motif
    // d'un autre (le minimum de la phase D jamais faite) — cycle propre.
    this.borrowT = 5.0;

    // CHI1 — SCISSION abandonnée (BX3 : « il ne reste que le CŒUR ») : les
    // moitiés ne dérivent PLUS JAMAIS. Champs CONSERVÉS à 0 — main.js (mesure
    // de dégât, ~12282) les lit encore : sa boîte retombe sur le corps unique.
    this.splitL = 0;
    this.splitR = 0;

    // V1 — GARDE-FOU « BOSS MUET » : secondes sans AUCUN dégât pris alors que
    // le joueur tire. main.js (bench) le lit : > 8 s → window.__lastError avec
    // phase/x/y/invuln — le jour où un boss devient intouchable, on le VOIT.
    this.noHitT = 0;
    this.whineLogged = false;

    // X7d — LE CONTRÔLE ENNEMI : swarm.update (GEL · STASE · gravité) et la
    // saignée lisent CES champs sur TOUT ce qui vit. Le Boss ne les déclarait
    // PAS : gelTouch posait `slowT` (fenêtre) sans jamais de `slowF` →
    // `ck = e.slowF` donnait undefined → `dt × undefined` = NaN → le boss
    // NaN-ifié, et la visée du banc (bty = y du boss) emportait ship.x avec
    // elle — LE « BOSS MUET » du fullrun X7c.
    // X16k — LE GEL EST UNE JAUGE : `frost` 0→1 (addFrost), le temps local du
    // boss vaut 1 − FROST.BOSS_MUL × frost — JAMAIS sous 70 % (règle X16j) ;
    // l'immunité de 4 s et le latch sont MORTS (la jauge se suffit : elle fond).
    this.frost = 0;
    this.frostT = FROST.DELAY; // sèche — rien à fondre au spawn
    this.enterT = 0;           // X16k : le boss n'entre jamais par un côté
    this.fCk = 1;              // le temps local APPLIQUÉ (sonde du banc)
    this.bleedT = 0;

    // T4 — onde de choc de transition (anneau dessiné puis éteint ; main.js
    // efface les tirs ennemis et secoue l'écran sur le même signal).
    this.burstT = 0;
    this.laserBeamT = 0; // cadence du flux de billes du rayon (s)

    // PALIER DE VIE (T1) : UN SEUL bonus, à 50 % — la poche du boss n'est
    // plus une aubaine double (le COFFRE à la mort reste le vrai trophée).
    this.dropMarks = [0.5];
    this.markI = 0;
    this.pendingDrops = 0;

    // Réservés au SwarmManager, qui les draine à chaque frame :
    this.shots = [];   // Bullet déjà calculées (vx/vy/couleur inclus)
    this.minions = []; // { x, y } → petits ennemis à faire naître
    this.dead = false;

    // X3b AFFIXE DE PALIER — MORTS AU BOSS (X27) : les champs restent lus aux
    // mêmes endroits (hit/update/draw) mais PERSONNE ne les pose plus — LES
    // TRAITS (plus bas) remplacent _giveBossAffix. Les affixes des ENNEMIS
    // normaux ne changent pas (table AFFIXES, enemies.js).
    this.aI = [-1, -1, -1];        // (-1 : plus d'affixe — la bannière lit les traits)
    this.aBlind = false;           // armure +1 (hit)
    this.aHatif = false;           // le balayage ×1,6 (update)
    this.aPlastron = 1;            // X10a : PLASTRON — dégâts subis × ce facteur (hit) · RÉGÉNÉRANT est MORT
    this.aExplosif = false;        // anneau 0,4 s APRÈS la mort (main.js)
    this.aBouclier = false;        // bulle 25 % PV max (hit/update/draw)
    this.aVampire = false;         // ses billes qui mordent le vaisseau le soignent
    this.aAura = false;            // cercle des 120 px (draw main.js) + boost voisins
    this.auraB = 1;                // boost porté par l'AURA d'un voisin
    this.shieldHp = 0;             // la bulle absorbante (en PV)
    this.shieldMax = 0;
    this.hurtT = 99;               // s SANS dégât (régé / recharge bulle)

    // ——— X27 LES TRAITS DE BOSS : tirés AU SPAWN selon l'ÉTAGE (0 au 1 ·
    // 1 au 2 · 2 différents dès le 3 — l'Architecte suit la même règle) ou
    // FORCÉS au banc (`&btrait=`). TOUS les champs vivent depuis le spawn
    // (tableaux préalloués — « canvas run + 0 ») ; seuls les drapeaux allument.
    this._sw = 0.8;                // X27 : le dernier ω du balayage — relu SEULEMENT
    this._amp = 60;                // …par le TÉLÉPORTEUR au saut (jamais par frame)
    this.traitN = 0;               // …et le RESTE : 0 trait, aucune horloge ne coule
    this.traits = [];              // les clés — sonde __probe btr + __bossLog
    this.traitLabel = '';          // « TÉLÉPORTEUSE · MIROIR » — bannière ET barre
    this.nameFull = '';            // nom + traits PRÉ-CONSTRUITS (zéro join par frame)
    this.trESC = false;            // ESCORTE — 4 escorteurs en orbite (bEsc)
    this.trTP = false;             // TÉLÉPORTEUR — fantôme + saut toutes les 9 s
    this.trMIR = false;            // MIROIR — 1 tir sur 6 renvoyé en bille violette
    this.trFURIE = false;          // FURIE — +20 % de cadence par pièce tombée
    this.trGRAV = false;           // GRAVITÉ — aspiration de 3 s toutes les 14 s
    this.furyN = 0;                // FURIE : pièces DÉTRUITES (cadence + teinte rouge)
    this.mirHitN = 0;              // MIROIR : morsures sur le CŒUR (le %6 tire)
    this.mirPend = 0;              // MIROIR : renvos EN ATTENTE (main.js les paie)
    this.trT = BTR.TP_EVERY;       // TÉLÉPORTEUR : l'horloge du saut
    this.tx = W / 2;               // …la destination (x aléatoire, MÊME altitude)
    this.ghostT = 0;               // …le fantôme translucide (0,7 s avant le saut)
    this.gravT = BTR.GR_EVERY;     // GRAVITÉ : l'horloge de l'aspiration
    this.gravState = 0;            // 0 muet · 1 ANNONCE (0,8 s) · 2 ASPIRATION
    this.gravPullT = 0;            // GRAVITÉ : le temps RESTANT d'aspiration
    this.gravPing = false;         // signal → main.js : « l'aspiration ARRIVE »
    this.escA = 0;                 // ESCORTE : l'angle de l'orbite (un tour / 6 s)
    this.escAlive = 0;             // …le compteur d'escorteurs VIVANTS (sonde bes)
    this.bEsc = [];                // les 4 SLOTS préalloués ICI — zéro GC au spawn
    for (let i = 0; i < 4; i++) this.bEsc.push({ x: this.x, y: this.y, hp: 0, maxHp: 0, alive: false, rt: 0, flash: 0 });
    // BOSS1a — AUCUN trait tiré au sort pour les 8 boss BX (tous) : chacun ne
    // porte QUE sa mécanique BX — le nom de la barre redevient « L'HYDRE »,
    // sans « · TÉLÉPORTEUSE » (le fantôme translucide 0,7 s de la RÉPÉTITEUSE
    // X27 faisait « se DUPLIQUER » l'Hydre vers 10 % de vie). Le FORÇAGE de
    // banc `&btrait=` PEUT RESTER : seul lui allume encore les drapeaux
    // (trTP / trMIR / …). Le tirage au sort par étage est COUPÉ.
    const nT = forcedTraits ? forcedTraits.length : 0;
    if (nT > 0) {
      const pool = forcedTraits ? forcedTraits.slice() : TRAIT_KEYS.slice(); // ≤ 5 clés — au SPAWN seulement
      for (let n2 = Math.min(nT, pool.length); n2 > 0; n2--) {
        const i2 = (Math.random() * pool.length) | 0; // splice = pas de doublon possible
        const k = pool.splice(i2, 1)[0];
        this.traits.push(k);
        if (k === 'ESCORTE') this.trESC = true;
        else if (k === 'TELEPORTEUR') this.trTP = true;
        else if (k === 'MIROIR') this.trMIR = true;
        else if (k === 'FURIE') this.trFURIE = true;
        else if (k === 'GRAVITE') this.trGRAV = true;
      }
      const fem = !!BOSS_TYPES[this.kind].fem; // « LA CHIMÈRE · TÉLÉPORTEUSE » — accordé
      this.traitN = this.traits.length;
      this.traitLabel = this.traits.map((k) => TRAITS[k].nom[fem ? 1 : 0]).join(' · ');
      this.nameFull = `${BOSS_TYPES[this.kind].label} · ${this.traitLabel}`;
      if (this.trESC) {
        this.escA = Math.random() * Math.PI * 2; // l'orbite ne naît jamais au même spot
        const ehp = Math.max(1, Math.ceil(this.maxHp * BTR.ESC_HP_FRAC)); // 1,5 % de la vie MAX
        for (let i = 0; i < this.bEsc.length; i++) { // tuer ne retire RIEN au boss : vie À PART
          const s2 = this.bEsc[i];
          s2.hp = ehp; s2.maxHp = ehp; s2.alive = true; s2.rt = 0; s2.flash = 0;
        }
        this.escAlive = this.bEsc.length;
      }
    } else {
      this.nameFull = BOSS_TYPES[this.kind].label; // l'étage 1 : AUCUN trait — nom nu
    }
  }

  /** X16k-bis — LA MÊME LOGIQUE QUE Enemy.addFrost (le banc ne gelait jamais
   *  un boss : l'absence de cette méthode plantait CHAQUE image gelée —
   *  « TypeError: e.addFrost is not a function » au premier tir GEL). Toute
   *  source de gel AJOUTE à la jauge : `frost` monte jusqu'à 1, l'horloge de
   *  fonte repart à zéro ; AU-DELÀ de FROST.CRISTAL (2/3), UN éclat de
   *  cristaux bleus — UNE fois, pas en boucle (FROST_HOOK.spark câblé par
   *  main.js). Zéro allocation. La lecture de la jauge (fonte + plancher
   *  70 % — FROST.BOSS_MUL / BOSS_MIN) vit dans swarm.update (e.isBoss). */
  addFrost(v) {
    const was = this.frost;
    this.frost = Math.min(1, this.frost + v);
    this.frostT = 0; // la fonte s'arrête : un gel frais tient la jauge
    if (was <= FROST.CRISTAL && this.frost > FROST.CRISTAL) FROST_HOOK.spark?.(this.x, this.y);
  }

  /** BAL-A — L'ARMURE s'applique-t-elle AU CORPS MAINTENANT ? (huit boss à
   *  mécanique, hors fenêtre openState ≠ 2 ; TIS1a : la CHUTE du Tisserand EST
   *  sa fenêtre — openState 2 pendant elle, l'armure retombe toute seule). Le
   *  HUD se lit ICI (BAL-B dessine la barre). */
  get armorOn() {
    if (!ARMORED_KINDS.has(this.kind) || this.openState === 2) return false;
    if (this.kind === 'chimere' && this.phaseN >= 3) return false; // le CŒUR À NU mord PLEIN (« OUVERT POUR TOUJOURS »)
    return true;
  }

  /** @returns true si le tir a terrassé le boss. `raw` : dégât BRUT (pylônes
   *  de X11a — ils ignorent les verrous de point faible). */
  hit(dmg = 1, _pierce = 0, _x = 0, raw = false) {
    dmg *= trophyMul(); // P1 : LE TROPHÉE de boss mord aussi sur le CORPS (avant bouclier et PLAIES — la mesure mono-cible l'entend)
    // BO1b — PAS DE MORT EN UNE RAFALE : un coup / une tick ne retire JAMAIS
    // plus de 6 % des PV MAX. TOUTES les morsures passent par ICI (tirs,
    // explosions blastAt, ultimes, drones, auras, brûlures) — l'excédent est perdu.
    if (this.maxHp > 0 && dmg > 0.06 * this.maxHp) dmg = 0.06 * this.maxHp;
    if (this.invulnT > 0 || this.phase === 'enter') return this.dead; // T4 : intangible PENDANT l'onde · BO1b : INVULNÉRABLE TANT QU'IL N'A PAS FINI D'ENTRER (y < restY) — un ultime ou une explosion en cours ne le tue pas à l'entrée
    this.noHitT = 0;                         // V1 : le garde-fou se tait — ça mord
    this.hurtT = 0;                          // X3b : horloge « sans dégât » (régé/bulle)
    // X3b AFFIXES DU BOSS : BLINDÉ réduit le coup (−1, plancher 20 % — même
    // école que les ennemis), PLASTRON le mâche (×0,8 — table AFFIXES) et la
    // bulle BOUCLIER absorbe AVANT les PV.
    if (this.aBlind) dmg = Math.max(dmg - 1, dmg * 0.2);
    if (this.aPlastron < 1) dmg *= this.aPlastron;
    // X26 C3 — OUVERT : le cœur prend ×3 (y compris les ultimes, par-dessus
    // le bouclier) — la fenêtre se lit au halo et au texte « OUVERT ».
    if (this.openState === 2) dmg *= this.kind === 'chimere' ? CHI_RVEIL_MUL
      : OPEN_MUL; // X26 C3 · BX3 : la punition de la chimère paie ×2 (le réveil brutal), les autres ×3 — HYD4a : la FENÊTRE du cabrage paie ×3 (OPEN_MUL)
    // X11a — LES VERROUS DE POINT FAIBLE (la soie TAPISSe le corps du
    // Tisserand — hors CHUTE il mord à ×0,25 (= ARMOR_MUL), pendant la punition
    // le corps est NU : openState 2 — le ×3 OPEN_MUL plus haut paie ; TIS1a).
    // HYD4a : l'Hydre n'a PLUS de verrous « corps couvert »
    // (bodyMul) — ses têtes ne couvrent plus RIEN ; hors cabrage, l'ARMURE
    // BAL-A parle pour elle comme pour les sept autres.
    // BAL-A — L'ARMURE DES HUIT : hors fenêtre le CORPS ne mord qu'à ARMOR_MUL ;
    // dans la fenêtre (openState 2) le multiplicateur du HAUT RESTE. Les verrous
    // de l'Hydre et du Tisserand ne CUMULENT PAS avec l'armure : le PLUS PETIT
    // des deux, jamais le produit. Les PIÈCES (runes, têtes, œufs…) ne sont PAS
    // armurées — ce sont elles qu'on vise pour ouvrir la fenêtre.
    if (!raw) {
      // BX5/TIS1a : LA CHUTE ET L'ÉCLAT DU COCON sont des openState 2 — la
      // soie ne tapisse PLUS (×3 déjà appliqué plus haut via OPEN_MUL) ; sinon
      // elle TAPISSe : ×bodyMul (= ARMOR_MUL — hors chute, armure BAL-A).
      if (this.kind === 'tisserand') dmg *= this.openState === 2 ? 1 : Math.min(ARMOR_MUL, X11A.tiss.bodyMul);
      // BAL-A : l'ARMURE générique — les sept autres boss à mécanique la portent
      // (le Tisserand l'a déjà prise par le PLUS PETIT ci-dessus). L'Éclipse
      // n'a PLUS de règle jour/nuit (ECL1) : hors éclipse, armure BAL-A ; dans la
      // fenêtre (openState 2 — LA RÈGLE), armorOn retombe et le ×3 du HAUT reste.
      // Idem pour l'HYDRE (le cabrage EST sa fenêtre — HYD4a).
      if (this.armorOn && this.kind !== 'tisserand') dmg *= ARMOR_MUL;
      // MONO3 — LE POINT FAIBLE EST L'ŒIL : les tirs ROUTÉS par subHit dans SA
      // boîte mordent ×3 (raw — l'armure ne revient PAS dessus) ; TOUT le
      // reste du mur — y compris les explosions SANS position — garde l'armure
      // ×0,25 : le ×3 générique d'en haut est ANNULÉ pour lui (0,25 = 3 × ⅓).
      if (this.kind === 'monolith' && this.openState === 2) dmg *= ARMOR_MUL / OPEN_MUL;
      if (this.kind === 'chimere' && this.phaseN < 3) dmg *= CHI_BODY_MUL; // BX3 : corps et têtes ENDORMIES — la tête ALLUMÉE mord plein (subHit, raw) ; phase 3, le cœur est nu
    }
    if (this.aBouclier && this.shieldHp > 0 && this.briseT <= 0) { // ARB5 : bouclier TOMBÉ — les morsures passent PLEINES au cœur
      const ab = Math.min(this.shieldHp, dmg);
      this.shieldHp -= ab;
      dmg -= ab;
    }
    noteDamage(dmg);                        // T2 : le DPS réel l'écoute aussi — ABSORBÉ COMPRIS (le régulateur ne ment pas)
    this.dmgAll += dmg;                     // X26 : LE JOURNAL — tout dégât au cœur compte…
    if (this.openState === 2) this.openDmg += dmg; // …et la part faite PENDANT une ouverture se mesure ici
    // X27 MIROIR — HORS ouverture, 1 tir du joueur sur 6 qui touche le CŒUR
    // repart vers lui : une bille violette LENTE (main.js paie le renvoi,
    // plafond 6 à l'écran). Pendant une ouverture : AUCUN renvoi (le compteur
    // ne coule pas non plus — le %6 porte sur les morsures hors ouverture).
    if (this.trMIR && this.openState === 0 && ++this.mirHitN % BTR.MIR_K === 0) this.mirPend++;
    noteBossDamage(Math.min(dmg, this.hp)); // X24 : la mesure MONO-CIBLE aussi — X25 (cause 1) : dégât UTILE seulement, jamais l'overkill au-delà de la vie restante AVANT ce coup
    // X26 B2 — LE BOUCLIER : tant qu'AU MOINS UN bouclier-piece vit, le cœur ne
    // prend que 40 % (l'absorption 25 % des générateurs X16n est MUTE — même
    // système). Les 60 % absorbés ne disparaissent PAS : `shieldAbs` les
    // convertit côté main.js (or plafonné + crochet onShieldAbsorb pour X21).
    if (this.bOn > 0) { this.shieldAbs += dmg * 0.6; dmg *= 0.4; }
    this.hp -= dmg;
    if (this.hp <= 0) { this.dead = true; if (this.kind === 'matriarcha') this.matRelAll(); else if (this.kind === 'prisme') this.prRelAll(); else if (this.kind === 'eclipse') this.eclRelAll(); else if (this.kind === 'hydre') this.hydRelAll(); else if (this.kind === 'tisserand') this.tissRelAll(); return this.dead; } // PRI1c/ECL1 — CHI8 : À LA MORT, TOUT se libère
    this.book(); // X26 factorisé — paliers, barres et PHASES (partagé pieceHit)
    return this.dead;
  }

  /** X26 — LE LIVRE DES SEUILS (factorisé : `hit` ET `pieceHit` le partagent —
   *  les dégâts des PIÈCES plombent la MÊME barre du boss). Flash, paliers de
   *  poche (dropMarks), barres VIDÉES et PASSAGE DE PHASE. */
  book() {
    if (this.hp <= 0) { this.dead = true; if (this.kind === 'matriarcha') this.matRelAll(); else if (this.kind === 'prisme') this.prRelAll(); else if (this.kind === 'eclipse') this.eclRelAll(); else if (this.kind === 'hydre') this.hydRelAll(); else if (this.kind === 'tisserand') this.tissRelAll(); return; } // PRI1c/ECL1 — CHI8 : À LA MORT, TOUT se libère
    this.flash = 0.09; // la coque crispe le blanc une fraction de seconde
    // Palier de vie franchi → un bonus dans la poche (signal visuel aussi).
    while (this.markI < this.dropMarks.length && this.hp / this.maxHp <= this.dropMarks[this.markI]) {
      this.markI++;
      this.pendingDrops += 1; // T1 : UN bonus à 50 % — pas trois
      this.flash = 0.14;      // plus fort qu'un impact normal : « ça lâche »
    }
    // X16n — UNE BARRE DE VIE EST VIDÉE : le signal s'ACCOMULE (une frappe
    // surplombante peut en vider deux). main.js paie en éclat + son sec +
    // pièces d'or ; le HUD décroche son « ×N » (brkN).
    const brk = Math.min(this.nBars - 1, Math.floor((this.maxHp - this.hp) / this.barHp));
    if (brk > this.brkN) {
      this.barPend += brk - this.brkN; this.brkN = brk;
      // BO1b — INVULNÉRABILITÉ DE PHASE : une barre vidée ouvre 1,5 s
      // d'ANNEAU BLANC PULSANT ; l'excédent de dégâts est PERDU — les PV ne
      // descendent PAS sous le seuil de la barre suivante (hit() rend tant que
      // invulnT > 0, et le clamp remet la morsure surplombante au seuil).
      this.invulnT = Math.max(this.invulnT, BO1_BAR_INVULN);
      this.hp = Math.max(this.hp, this.maxHp - brk * this.barHp);
      this.whiteRingT = BO1_BAR_INVULN; // l'anneau blanc pulsant naît ici (draw)
    }
    // T4 — FRANCHISSEMENT DE PHASE : onde + invulnérabilité + accent neuf.
    // X5b : les seuils et le plafond viennent de LA table du modèle —
    // l'Architecte passe par trois seuils [66/40/15 %] jusqu'à la phase 4.
    while (this.phaseN < this.maxPhase && this.hp / this.maxHp <= this.phaseAt[this.phaseN - 1]) {
      this.phaseN++;
      // X13c — LA PHASE 2 OUVRE LES ESCORTES : l'horloge est RATTRAPÉE — la
      // première escouade tombe tôt après l'onde de choc (puis LE rythme).
      if (this.phaseN === 2) this.escortT = Math.min(this.escortT, 1.5);
      this.invulnT = PHASE_INVULN;
      this.phaseBurst = true; // main.js : onde de choc, tirs effacés, son
      this.burstT = SHOCK_T;  // …et l'anneau visuel naît ici (boss.js le dessine)
      this.accent = ACCENTS[this.kind][this.phaseN - 1]; // la teinte change
      this.whiteRingT = Math.max(this.whiteRingT ?? 0, BO1_BAR_INVULN); // BX0 : l'ANNEAU BLANC PULSANT se réutilise à CHAQUE phase
      if (this.onPhase) this.onPhase(this.phaseN); // BX0 : le crochet par kind — vide pour l'instant (BX1-BX8 s'y brancheront)
      // X26 A3 — LA PHASE AJOUTE : UNE attaque de plus (table PHASE_LEARN),
      // au lieu de seulement accélérer. RIEN ne meurt — c'est un ADDITIONNEL,
      // et les CANONS peuvent l'éteindre (atkOn) s'ils la portaient.
      const L = (PHASE_LEARN[this.kind] ?? PHASE_LEARN_DEF)[this.phaseN];
      if (L && !this.learned.includes(L)) this.learned.push(L);
      // ECL1 : plus de horloge ici — eclOnPhase (onPhase, ci-dessus) REMET LES
      // DEUX horloges à zéro ET referme openState s'il était à 2 (bug PRI4).
      this.flash = 0.14;
    }
  }

  /** X26 B3 — UNE PIÈCE MORD : 100 % des dégâts, et ils PLOMBENT DANS LA BARRE
   *  du boss (détruire TOUTES les pièces ≈ 7 % × n de la barre). Retourne vrai
   *  si CETTE pièce vient de tomber ; le DERNIER bouclier allume `shieldPop`. */
  pieceHit(p, dmg) {
    dmg *= trophyMul(); // P1 : LE TROPHÉE mord sur les ANCRE — la barre du boss ET noteDamage entendent le dégât FINAL
    p.hp -= dmg;
    noteDamage(dmg); // la pièce MORD VRAIMENT — la mesure (RÉGUL) ne ment pas
    this.dmgAll += dmg; // X26 : le journal compte aussi les morsures de pièces
    if (this.openState === 2) this.openDmg += dmg;
    p.flash = 0.12; // X26 B4 : le FLASH AU COUP se lit au dessin
    if (p.hp > 0) return false;
    p.hp = 0;
    p.killPend = true; // main.js paie : éclat + 3 % de l'or + le texte de type
    this.pieceDeadN++; // X26 : journal __bossLog (détruites / total)
    if (this.trFURIE) this.furyN++; // X27 FURIE : chaque pièce tombée accélère le tir (+20 %, cumulable) — et teinte la coque
    let live = 0, bLive = 0, rLive = 0, iLive = 0;
    for (let i = 0; i < this.pieces.length; i++) {
      const q = this.pieces[i];
      if (!q || q.hp <= 0) continue;
      live++;
      if (q.k === 'B') bLive++; else if (q.k === 'R') rLive++; else if (q.k === 'I') iLive++;
    }
    this.piecesOn = live; this.bOn = bLive; this.rOn = rLive; this.iOn = iLive;
    if (bLive === 0) this.shieldPop = true; // le DERNIER bouclier est tombé : le corps mord plein
    if (p.k === 'R' && rLive === 0) this.reactorDown = true; // X26 B2 : ralentit + tremble
    // BX8b — LE PLAFOND DE 6 % GOUVERNÉ AUSSI LA BARRE : la pièce encaisse le
    // coup PLEIN (c'est son point faible), mais sa TRANSFERT dans la barre du
    // boss obey à BO1b — un coup ne retire JAMAIS plus de 6 % des PV MAX,
    // l'excédent est PERDU (même loi que hit()). Avant : subHit envoyait le
    // shotDmg BRUT et l'ultime (ultiHit) sa part ≤ 20 % PAR PIÈCE VIVANTE —
    // UNE seule ancre touchée vidait la barre d'un seul coup (Éclipse 200/200
    // → mort en 1,9 s ; Hydre 186/200 → 0). Le design X26 B3 tient : toutes
    // les pièces ≈ 7 % × n de la barre — plus un coup qui PAIE le triple.
    const bar = this.maxHp > 0 ? Math.min(dmg, 0.06 * this.maxHp) : dmg;
    this.hp -= bar; // le dégât de la pièce compte DANS LA BARRE du boss (B3) — PLAFONDÉ
    this.book();    // paliers / barres / phases — LE LIVRE partagé
    return true;
  }

  /** X26 B1 — LES PIÈCES NAISSENT AVEC LE BOSS (le système des GÉNÉRATEURS
   *  X16n est MUTÉ, pas doublé) : 2 à l'étage 1, 3 au 2, 4 À PARTIR DU 3. Des
   *  ANCRES FIXES sur la coque (table PIECE_OFF — JAMAIS d'orbite) ; les types
   *  viennent de PIECE_MIX (BOSS1a : VIDE pour les 8 — plus aucune pièce) et
   *  chaque CANON PORTE une attaque (CARRY — sa chute l'éteint). Vie : 7 % de
   *  la vie MAX (PIECE_HP_FRAC). Plus de redéploiement par phase : elles
   *  tiennent TOUTE la rencontre, ou jusqu'à ce qu'on les casse. */
  deployPieces() {
    if (this.kind === 'tisserand') { // BX5 : PAS de pièces — le combat EST
      this.piecesOn = 0;             // le métier (ses points faibles sont les
      this.piecesTotal = 0;          // NŒUDS) ; le corps mord à ×0,25 / ×3.
      return;
    }
    const n = Math.min(4, this.etage + 1); // X26b B1 : le nombre suit l'ÉTAGE —
    // 2 à l'étage 1, 3 au 2, 4 dès le 3 (la ligne X26 donnait n = étage :
    // UNE SEULE pièce au 1er — le probe « C1B0R0I0 » de Claude l'a prouvé)
    const mix = PIECE_MIX[this.kind] ?? ['C', 'B', 'R', 'I']; // `??` ne remplace PAS une liste vide
    if (mix.length === 0) { // BOSS1a : les 8 boss ne PORTENT PLUS RIEN — zéro pièce, sans erreur (le `??` garde bien [])
      this.piecesOn = 0; this.bOn = 0; this.rOn = 0; this.iOn = 0;
      this.piecesTotal = 0; this.rTot = 0;
      return;
    }
    const carry = CARRY[this.kind];
    const S = this.t.w; // la coque mesure t.size (table BOSS_TYPES)
    const hp = Math.max(1, this.maxHp * PIECE_HP_FRAC); // B3 : 7 % de la vie MAX
    let b = 0, r = 0, iv = 0;
    for (let i = 0; i < n; i++) {
      const fx = PIECE_OFF[i][0] * S, fy = PIECE_OFF[i][1] * S;
      const k = mix[Math.min(i, mix.length - 1)]; // les DEUX premières : C puis B
      this.pieces[i] = { ox: fx, oy: fy, x: this.x + fx, y: this.y + fy, hp, maxHp: hp,
        k, atk: carry ? carry[i] : undefined, flash: 0, killPend: false };
      if (k === 'B') b++; else if (k === 'R') r++; else if (k === 'I') iv++;
    }
    for (let i = n; i < this.pieces.length; i++) if (this.pieces[i]) this.pieces[i].hp = 0;
    this.piecesOn = n; this.bOn = b; this.rOn = r; this.iOn = iv;
    this.piecesTotal = n; this.rTot = r; // rTot : ce boss PORTE-T-IL un réacteur ?
    this.shieldPop = false; // des pièces NEUVES — l'éclat précédent est mort
  }

  /** X26 B2 — UNE ATTAQUE VIT-T-ELLE ? Les CANONS la PORTENT (table CARRY) :
   *  un canon VIVANT qui la porte → vraie ; son porteur est TOMBÉ (la pièce
   *  reste au tableau, hp 0) → ÉTEINTE pour la fin du combat ; si PERSONNE ne
   *  la porte → les conditions propres du boss décident (phase, palier…). */
  atkOn(id) {
    let carrier = false;
    for (let i = 0; i < this.pieces.length; i++) {
      const p = this.pieces[i];
      if (!p || p.k !== 'C') continue;
      if (p.atk === id) { carrier = true; if (p.hp > 0) return true; }
    }
    return !carrier;
  }

  /** Interface « ennemi » : le boss est toujours tangible. */
  solid() { return true; }

  /** Interface « ennemi » : le boss n'est jamais gras — points plats. */
  fatMul() { return 1; } // (sinon onEnemyKilled le réclame : LE crash du boss 1)

  /** Qui porte le rayon ? X5b : l'ARCHITECTE le porte EN PRIMARY — sa phase 1
   *  EST le balayage (`isFinal`, GARDÉ). BOSS1a — RETIRÉS : « Monolithe ph.
   *  ≥ 2 » (SES lasers sont les COLONNES rouges BX1, pas un balayage),
   *  l'emprunt de la Chimère (BORROWS) et le rayon ph.3 du PRISME (PRI1a —
   *  SON LASER SPIRALE arrivera aux étapes 2-3). */
  laserOn() { return this.isFinal && this.atkOn('rayon'); } // X26 B2 : un CANON peut l'éteindre (plus de canons — les 8 listes PIECE_MIX sont vides)

  /** Qui tire des salves visées ? (Chimère phase ≥ 2 — ou Matriarcha, palier.)
   *  X5b : l'ARCHITECTE dès sa phase 3 (les salves de la Chimère). */
  salvesOn() { return ((this.isFinal && this.phaseN >= 3) || (this.kind === 'chimere' && this.phaseN >= 2)
    || this.learned.includes('salves')) // BOSS1a : l'EMPRUNT matriarcha (BORROWS) est retiré
    && this.atkOn('salves'); } // X26 : native… ou APPRISE (PHASE_LEARN) — et un CANON peut l'éteindre

  /** Qui lance des anneaux empruntés ? (Monolithe palier ≥ 2.)
   *  BOSS1a : l'EMPRUNT est RETIRÉ — le Monolithe ne porte que BX1 (le mur,
   *  ses runes, la fissure, les colonnes). Le SYSTÈME reste (le bloc d'anneaux
   *  de update vit toujours) : simplement inerte. */
  ringOn() { return false; }

  update(dt, speedScale, playerX = W / 2, playerY = H - 70) {
    this.time += dt;
    // ——— H3D2 — LE FONDU CROISÉ 2D ⇄ SPRITE 3D : hyd3F MONTE vers 1 PENDANT
    // LE CABRAGE (le sprite LUIT, le corps 2D s'EFFACE en hyA = 1 − hyd3F) et
    // RETOMBE à la fermeture — HYD3D_FADE (0,15 s) AUX DEUX bords : plus de
    // saut brutal. Zéro allocation ; hors `hyd3d` le champ reste à 0 — RIEN.
    // H3D4 : le fondu NAÎT AU DÉBUT DU TÉLÉGRAPHE (plus à l'ouverture) — il est
    // DÉJÀ À 1 quand la fenêtre ouvre : cabrage → fenêtre = 3D → 3D DIRECT.
    // H3D6 : LE CRACHAT PORTE AUSSI le fondu (hydCrSt/hydCrFT) — `hydre-crachat`
    // remplace la 2D PENDANT l'état (même HYD3D_FADE aux deux bords).
    // H3D7 : LE GROS SOUFFLE PORTE AUSSI le fondu (hydBwSt 1 · 2) —
    // `hydre-souffle_arm` en PROGRESSION puis `hydre-souffle_loop` en BOUCLE,
    // la 2D pendant l'état seulement.
    // H3D8 : L'ANNONCE du NUAGE DE GAZ porte AUSSI le fondu (hydGazSt 1) —
    // `hydre-gaz` en PROGRESSION (0 → 11), la 2D pendant l'état seulement.
    if (HYD3D && this.kind === 'hydre') {
      // H3D9 — LA 3D EN PERMANENCE : dès que la planche de REPOS est prête,
      // `want` EST 1 EN CONTINU — hyd3F MONTE À 1 ET Y RESTE (PLUS DE BASCULE
      // 2D ⇄ 3D : le REPOS devient l'état par défaut — drawHydra3D le DRESSE
      // en boucle, les têtes se calent sur leurs socles — hydHeadBase). Planche
      // absente : l'ANCIEN want tient (le REPLI 2D des états reste licite).
      const want = vfxReady('hydre-repos') ? 1
        : ((this.hydCrSt > 0 || this.hydCrFT > 0) || this.hydBwSt > 0 || this.hydGazSt > 0
          || this.hydCabTele > 0 || this.openState === 2) && vfxReady('hydre-coeur') ? 1 : 0;
      const d = dt / HYD3D_FADE;
      this.hyd3F = want > this.hyd3F ? Math.min(want, this.hyd3F + d) : Math.max(want, this.hyd3F - d);
    }
    this.spin += dt * 0.7;
    if (this.flash > 0) this.flash -= dt;
    vfxUpdate(dt); // VFX1 : le kit d'effets avance POUR TOUT boss (dort si vide — pool fixe)
    if (this.monoFxB > 0) this.monoFxB -= dt; // VFX1 : le garde-fou des bursts de l'œil

    // T4 : horloges de phase — invulnérabilité, anneau d'onde, PULSATIONS DE
    // RAGE (phase finale : un petit tremblement par pulsation, signal → main.js).
    // BX4 : `ragePhase` est la phase de RAGE DU MODÈLE — 3 POUR TOUS (l'Archi
    // a rejoint le cadre commun ; sa surprise est SA phase 3, pas une 4ᵉ).
    if (this.invulnT > 0) this.invulnT -= dt;
    if (this.whiteRingT > 0) this.whiteRingT -= dt; // BO1b : l'anneau blanc de la barre vidée s'éteint
    if (this.burstT > 0) this.burstT -= dt;
    if (this.phaseN >= this.ragePhase && this.phase === 'fight') {
      this.rageT -= dt;
      if (this.rageT <= 0) { this.rageT = RAGE_PULSE; this.ragePulse = true; }
    }

    // X26 C — LE CYCLE D'OUVERTURE : 12 s en phase 1, 10 en phase 2, 8 ensuite
    // (le PREMIER cycle : 6 s après l'ARRIVÉE). 0,8 s d'ANNONCE (halo blanc-or
    // + son court — signal → main.js), puis 3 s OUVERTES : le cœur prend ×3 et
    // le boss NE TIRE PLUS (les horloges de tir se figent plus bas).
    // BX4 : l'OUVERTURE de l'ARCHITECTE EST ses TRACÉS (tickArchi les pose et
    // les referme) — pas de cycle propre ici, sinon les deux se battent.
    // BX5 : celui du TISSERAND EST SA PUNITION (la CHUTE) et son ÉCLAT de
    // COCON — openState se pose À LA MAIN, le cycle générique se tait.
    // BX6/HYD4a : celui de l'HYDRE EST LE CABRAGE (LA RÈGLE — cœur toxique
    // exposé) — idem, À LA MAIN dans tickHydra ; le cycle générique se tait.
    // BX7 : celui du PRISME EST SA SURCHARGE (cinq tirs sur la facette SOMBRE,
    // ×3 pendant 4 s) — idem, À LA MAIN (tickPrisme la referme et paie openN).
    // ECL1 : celui de l'ÉCLIPSE EST LA RÈGLE — openState À LA MAIN dans
    // tickEclipse (2 s d'OUVERT PENDANT l'éclipse, 0 hors éclipse — armure BAL-A).
    // MONO4 : celui du MONOLITHE EST SON REGARD — openState se pose À LA MAIN
    // dans tickMonolith (le regard l'ouvre PENDANT son annonce + balayage +
    // queue, puis le referme) ; sinon les deux horloges se battent et l'œil
    // reste « OUVERT EN PERMANENCE » (constat vague 5 : « VULNÉRABLE ×3 » à
    // TOUTES les captures, phase 1 comprise).
    // MAT1a : celui de la MATRIARCHA EST L'ŒUF DORÉ — openState À LA MAIN dans
    // tickMatriarcha (CASSÉ → le cœur S'EXPOSE 2,5 s via matGoldCrack) ; le
    // cycle générique se tait — la RÈGLE UNIQUE n'a qu'UNE fenêtre.
    if (this.phase === 'fight' && this.kind !== 'architecte' && this.kind !== 'tisserand'
      && this.kind !== 'hydre' && this.kind !== 'prisme' && this.kind !== 'eclipse' && this.kind !== 'monolith'
      && this.kind !== 'matriarcha') {
      if (this.openState === 0) {
        this.openT -= dt;
        if (this.openT <= OPEN_TELE) { this.openState = 1; this.telePing = true; }
      } else if (this.openState === 1) {
        this.openT -= dt;
        if (this.openT <= 0) { this.openState = 2; this.openT = OPEN_DUR; }
      } else if ((this.openT -= dt) <= 0) {
        this.openState = 0; // refermé — openN compte les ouvertures ACCOMPLIES
        this.openN++;
        this.openT = this.phaseN >= 3 ? OPEN_EVERY3 : this.phaseN === 2 ? OPEN_EVERY2 : OPEN_EVERY1;
      }
    }

    // X7c — FILET : un y déjà NaN figeait le boss HORS ÉCRAN pour toujours
    // (« enter » sans fin, fullrun X7c : CHIMÈRE à y null) — il rentre par le
    // haut, comme au spawn. Le venin est né ailleurs ; ici on referme la porte.
    if (!Number.isFinite(this.y)) this.y = -this.t.size;

    if (this.phase === 'enter') {
      this.y += 130 * dt;
      // MONO4 — LE MUR SE VOIT DÈS L'ENTRÉE : la géométrie du mur (œil + runes)
      // est ÉCRITE aussi pendant « enter » — sinon l'œil et la ligne des runes
      // gardent leur géométrie de SPAWN (œil à y=60, runes à y≈33) pendant que
      // main.js pousse déjà la bande vers le bas : le mur paraît VIDE à l'entrée
      // et au début du combat (constat vague 5, capture t ≈ 6 s).
      if (this.kind === 'monolith') this.monoGeom();
      if (this.y >= this.restY) {   // X5c : le repos est CELUI DU MODÈLE (table)
        this.y = this.restY;
        this.phase = 'fight';
        this.fightT = 0; // l'horloge du balayage repart de zéro
        this.openT = 6;  // X26 C1 : le PREMIER cycle d'ouverture — 6 s après l'ARRIVÉE
      }
      return;
    }

    // X10a — LE BOSS EST IMMUABLE À LA POUSSÉE : RECUL ne le déplace plus
    // (garde dans la collision — main.js) ; seul le VORTEX peut l'aspirer.
    // Le RESSORT de X7c (redescente vers restY) est MORT avec elle — il ne
    // reste que ce GARDE-FOU : le boss ne sort jamais par le HAUT de l'écran.
    if (this.y < this.t.h / 2 + 20) this.y = this.t.h / 2 + 20;

    this.fightT += dt;
    // X26 — LES PIÈCES SONT DES ANCRES FIXES SUR LA COQUE : elles suivent sa
    // position (JAMAIS d'orbite qui tourne) ; leur flash retombe ; `shieldT`
    // compte le temps passé SOUS bouclier (au moins un BOUCLIER-piece vivant).
    for (let i = 0; i < this.pieces.length; i++) {
      const p = this.pieces[i];
      if (!p) continue;
      if (p.flash > 0) p.flash -= dt;
      p.x = this.x + p.ox; p.y = this.y + p.oy;
    }
    if (this.bOn > 0) this.shieldT += dt;
    this.noHitT += dt; // V1 : le compteur « muet » coule dès le combat ouvert
    this.px = playerX; // X11a : la visée des orbes signatures se lit ici
    this.py = playerY; // X13c : …et sa HAUTEUR (les signatures visent le vaisseau)

    // ——— X27 LES TRAITS : les horloges comportementales coulent ICI (phase
    // combat uniquement — le bloc « enter » est retourné plus haut). RIEN
    // n'alloue : les slots bEsc et les compteurs vivent depuis le spawn.
    if (this.trESC) { // ESCORTE — l'orbite tourne (rayon 95 px, un tour / 6 s) ; les morts REVIGNENT
      this.escA = (this.escA + ((Math.PI * 2) / BTR.ESC_PERIOD) * dt) % (Math.PI * 2);
      for (let i = 0; i < this.bEsc.length; i++) {
        const s2 = this.bEsc[i];
        if (s2.flash > 0) s2.flash -= dt;
        if (!s2.alive) { // détruit (main.js) : il revient 8 s plus tard — la vie du boss n'y est pour RIEN
          s2.rt -= dt;
          if (s2.rt <= 0) { s2.alive = true; s2.hp = s2.maxHp; this.escAlive++; }
          continue;
        }
        const a2 = this.escA + (i * Math.PI) / 2; // quatre par QUART — l'orbite reste lisible
        s2.x = this.x + Math.cos(a2) * BTR.ESC_R;
        s2.y = this.y + Math.sin(a2) * BTR.ESC_R;
      }
    }
    if (this.trTP && this.openState === 0) { // TÉLÉPORTEUR — JAMAIS pendant une ouverture
      if (this.ghostT > 0) { // le fantôme ANNONCE la destination… puis LE SAUT
        this.ghostT -= dt;
        if (this.ghostT <= 0) {
          // fightT est RECALÉ pour que le balayage reparte de la destination :
          // les DEUX branches du sinas (a et π−a) sont testées, la PLUS PROCHE
          // gagne — le saut reste court et l'amp du balayage ne ment jamais.
          const sw = this._sw > 0 ? this._sw : SWEEP_W[this.kind];
          const amp = Math.max(24, this._amp);
          const P = Math.PI * 2;              // un tour du sinus — l'ANGLE se recale
          const u = this.fightT * sw;         // l'angle courant du balayage
          const s3 = Math.max(-1, Math.min(1, (this.tx - W / 2) / amp));
          const a1 = Math.asin(s3), a2b = Math.PI - a1;
          const t1 = (a1 + (Math.floor((u - a1) / P) + 1) * P) / sw; // toujours VERS L'AVANT
          const t2 = (a2b + (Math.floor((u - a2b) / P) + 1) * P) / sw;
          this.fightT = Math.min(t1, t2);
          this.flash = Math.max(this.flash, 0.15); // le flash du saut — même lecture que les impacts
          this.trT = BTR.TP_EVERY; // le cycle repart de zéro — les pièces SUIVENT (ancres X26)
        }
      } else {
        this.trT -= dt;
        if (this.trT <= 0) { // la destination : x aléatoire dans l'aire, MÊME altitude
          const half = Math.max(this.t.w * 0.75, (SPREADS[this.kind] ?? 0) + 16);
          const amp2 = Math.max(24, (W / 2 - half) * Math.min(1, this.fightT / 1.5));
          this.tx = W / 2 + (Math.random() < 0.5 ? -1 : 1) * amp2 * (0.35 + Math.random() * 0.65);
          this.ghostT = BTR.TP_GHOST; // 0,7 s de fantôme translucide avant le saut
        }
      }
    }
    if (this.trGRAV) { // GRAVITÉ — cycle de 14 s : annonce de 0,8 s, puis 3 s d'aspiration
      if (this.gravState === 0) {
        this.gravT -= dt;
        if (this.gravT <= 0) { this.gravState = 2; this.gravPullT = BTR.GR_DUR; }
        else if (this.gravT <= BTR.GR_ANN) { this.gravState = 1; this.gravPing = true; } // signal → main.js
      } else if (this.gravState === 2) {
        this.gravPullT -= dt; // la FORCE (60 px/s vers le boss) vit côté main.js — elle glisse le vaisseau
        if (this.gravPullT <= 0) { this.gravState = 0; this.gravT = BTR.GR_EVERY; }
      }
    }

    // X3b AFFIXE DU BOSS : recharge de la bulle BOUCLIER (4 s) — la MÊME
    // horloge que les ennemis. X10a : plus de régénération (PLASTRON ne soin
    // rien) — le boss n'a plus JAMAIS de vie qui remonte.
    this.hurtT += dt;
    if (this.aBouclier && this.shieldHp < this.shieldMax && this.hurtT > 4)
      this.shieldHp = this.shieldMax;

    // X13c — À MI-CHRONO IL S'ÉNERVE (UNE fois) : flash + liseré rouge ; la
    // cadence s'y ajoute plus bas. Le soin n'existe nulle part : la vie ne
    // fait que descendre, même énervée.
    if (!this.enraged && this.phase === 'fight' && this.timeLeft <= this.timeMax * 0.5) {
      this.enraged = true;
      this.flash = Math.max(this.flash, 0.12);
    }

    const rate = (this.phaseN >= this.ragePhase ? RAGE_RATE : 1) // T4/X5b : la RAGE accélère TOUT
      * (this.enraged ? ENRAGE_MUL : 1)                          // …X13c : l'ÉNERVEMENT s'AJOUTE
      * (this.furyN > 0 ? 1 + BTR.FURY_STEP * this.furyN : 1);   // X27 FURIE : chaque pièce tombée +20 % (cumulable)

    // X26 C3 — OUVERT : le boss ne TIRE PLUS pendant la fenêtre (fire, laser,
    // salves, anneaux et attaques apprises se FIGENT) ; il bouge, ses invoqués
    // vivent — c'est la fenêtre du joueur.
    const open = this.openState === 2;

    // Balayage sinusoïdal : chaque modèle a son propre rythme (SWEEP_W, tête
    // de fichier). Il part du CENTRE et son amplitude pousse sur 1,5 s — sinon
    // le boss « téléportait » d'un coup sur le côté au premier mouvement.
    const sweepSpeed = SWEEP_W[this.kind] * (this.aHatif ? 1.6 : 1) * this.auraB
      * (this.rOn > 0 ? REACTOR_MUL : 1); // X26 B2 : le RÉACTEUR vivant — ×1,3 plus VITE
    // ↑ X3b : HÂTIF et l'AURA DE HÂTE d'un voisin accélèrent le balayage.
    // X11b : l'amplitude borne la forme ENTIÈRE — coque OU sous-parties (la
    // table SPREADS), avec 16 px de marge : plus rien ne sort de l'aire.
    const half = Math.max(this.t.w * 0.75, (SPREADS[this.kind] ?? 0) + 16);
    const amp = Math.max(0, W / 2 - half) * Math.min(1, this.fightT / 1.5);
    this.x = W / 2 + Math.sin(this.fightT * sweepSpeed) * amp;
    this._sw = sweepSpeed; this._amp = amp; // X27 : le TÉLÉPORTEUR relit ce couple AU SAUT seulement
    // X26 B2 — RÉACTEUR TOMBÉ : le boss RALENTIT (le ×1,3 est perdu) et TREMBLE.
    if (this.rTot > 0 && this.rOn === 0) this.x += (Math.random() - 0.5) * 3;
    // ART1 — LE PRISME SE BALADE AU MILIEU DE L'ÉCRAN : le balayage osillé
    // cède sa place à une courbe LENTE dans la bande du milieu — le retour du
    // joueur (« on se tire dessus à l'envers »). Tout ce qui se calcule depuis
    // this.x / this.y suit (facettes, jumeaux, tirs renvoyés — coordonnées
    // locales ou dérivées de la coque).
    if (this.kind === 'prisme') this.prismWander(dt);

    // T4 — LASER balayant (machine à états : attente → ligne fine → tir).
    // BOSS1a — la fenêtre OUVERTE commence PENDANT un tir → le rayon
    // S'ÉTEINT PROPREMENT : laserState 'idle', la recharge normale reprend à
    // la fermeture. Avant, tickLaser cessait d'avancer mais le rayon RESTAIT
    // DESSINÉ figé à l'écran (« le MÉGA LASER est resté statique un moment »).
    // Règle : jamais de rayon NI de télégraphe dessiné sans être mis à jour —
    // hit-stop compris (l'état figé sur 'fire' hors dessin ne survit pas).
    if (open) this.laserState = 'idle'; // l'annonce ET le rayon s'effacent avec la fenêtre
    else if (this.laserOn()) this.tickLaser(dt * rate);

    // T4 — SALVES VISÉES : 3 tirs par salve, entre les tirs d'attaque de base.
    if (!open && this.salvesOn()) this.tickSalves(dt * rate, playerX);

    // T4 — EMPRUNT : le Monolithe de palier ≥ 2 apprend les ANNEAUX.
    if (!open && this.ringOn()) {
      this.borrowT -= dt;
      if (this.borrowT <= 0) {
        this.borrowT = Math.max(3.2, 5 - (this.index - BORROW_AT) * 0.6);
        const n = 8 + this.index * 2; // l'anneau Matriarcha, en PLUS du éventail
        for (let i = 0; i < n; i++) this.pushShot((Math.PI * 2 * i) / n + this.spin, 150, this.accent);
      }
    }

    // ——— X26 A3/B2 : LES ATTAQUES APPRISES (chaque phase en AJOUTE UNE —
    // table PHASE_LEARN : un anneau lent d'accent, ou des nuées comme la
    // Matriarcha) + l'INVOCATEUR (3 petits ennemis / 12 s). Un CANON les PORTE
    // : sa chute ÉTEINT son attaque pour la fin du combat. OUVERT → silence.
    if (!open) {
      if (this.learned.includes('anneau') && this.atkOn('anneau')) {
        this.ringX -= dt;
        if (this.ringX <= 0) {
          this.ringX = Math.max(2.8, 4.2 - (this.index - 1) * 0.3); // le motif Matriarcha, ADAPTÉ (accent + cadence de palier)
          for (let i = 0; i < 10; i++) this.pushShot((Math.PI * 2 * i) / 10 + this.spin, 150, this.accent);
        }
      }
      if (this.learned.includes('nuées') && this.atkOn('nuées')) {
        this.nueeT -= dt;
        if (this.nueeT <= 0) {
          this.nueeT = Math.max(3.5, 5.5 - (this.index - 1) * 0.4); // le couvain de la Matriarcha, ADAPTÉ
          for (let k = 0; k < 4; k++) this.minions.push({ x: this.x + (k - 1.5) * 30, y: this.y + 30, t: 'nuue' });
        }
      }
    }
    if (this.iOn > 0 && !open) { // X26 B2 — INVOCATEUR : tant qu'il vit, 3 petits ennemis / 12 s
      this.invocT -= dt;
      if (this.invocT <= 0) {
        this.invocT = 12;
        for (let k = 0; k < 3; k++) this.minions.push({ x: this.x + (k - 1) * 28, y: this.y + 30 });
      }
    }

    // MAT1a — MORT : la fécondation générique (éclats / NUÉES toutes les ~5 s)
    // de la Matriarcha. LA RÈGLE UNIQUE est L'ŒUF DORÉ (tickMatriarcha) ; le
    // couvain, elle le POND — en œufs qui éclosent en élite s'ils sont ignorés.

    // X5b — L'ARCHITECTE, PHASE 2+ : les ANNEAUX + NUÉES de la Matriarcha
    // s'ajoutent au laser et à l'éventail — il enchaîne les écoles. La phase 4
    // resserre la cadence des anneaux : le combat se referme comme un étau.
    if (this.isFinal && this.phaseN >= 2 && !open) { // X26 C3 : OUVERT → les anneaux SE TAISent
      this.archRingT -= dt * rate;
      if (this.archRingT <= 0 && this.atkOn('anneau')) { // X26 B2 : un CANON peut éteindre les anneaux
        this.archRingT = this.phaseN >= 4 ? 3.2 : 4.5;
        const n = this.phaseN >= 4 ? 18 : 12 + this.index; // l'anneau Matriarcha, en PLUS du reste
        for (let i = 0; i < n; i++) this.pushShot((Math.PI * 2 * i) / n + this.spin, 165, this.accent);
        const nu = this.phaseN >= 3 ? 8 : 5; // des nuées avec — jamais seules
        for (let k = 0; k < nu; k++) {
          this.minions.push({ x: this.x + (k - (nu - 1) / 2) * 34, y: this.y + 30, t: 'nuue' });
        }
      }
    }

    // ——— X11a : LES MÉCANIQUES DES QUATRE NOUVEAUX MODÈLES ————————————
    // Chacune est une horloge lisible (table X11A) ; leurs tirs passants sont
    // des ORBES annoncés (orbeRequest) — le plafond 8 les borne naturellement.
    // —— MONO3 : LES ONDES CIRCULAIRES (pushRing) s'étendent — GENÉRIQUE :
    // TOUS les boss peuvent en pousser ; leur morsure vit dans this.dangers.
    this.tickRings(dt);
    if (this.kind === 'monolith') this.tickMonolith(dt, open); // BX1/MONO3 : runes + salves + regard + écrasement — RIEN ne se tait pendant la fenêtre (le regard EST la fenêtre)
    else if (this.kind === 'matriarcha') this.tickMatriarcha(dt); // MAT1a : LA RÈGLE (l'ŒUF DORÉ) et le couvain coulent TOUJOURS — seule la FENÊTRE du doré cassé gèle le pondage
    else if (this.kind === 'chimere') this.tickChimere(dt, open); // CHI6 : les têtes coulent TOUJOURS — un armement STARTÉ finit toujours, mais OUVERT n'ARME PLUS personne
    else if (this.kind === 'architecte') this.tickArchi(dt); // BX4 : les MURS coulent TOUJOURS — le tracé EST la fenêtre (il avance MÊME pendant l'ouverture)
    else if (this.kind === 'eclipse') this.tickEclipse(dt); // ECL1 : SOLEIL↔LUNE, LA RÈGLE (l'éclipse) et ses télégraphes coulent TOUJOURS — les horloges comptent DANS tickEclipse
    else if (this.kind === 'tisserand') this.tickWeave(dt, playerX); // BX5 : le métier coule TOUJOURS — les nœuds reviennent même OUVERT
    else if (this.kind === 'prisme') this.tickPrisme(dt); // PRI1a : jumeaux et LA RÈGLE (l'alignement) coulent TOUJOURS — l'horloge compte DANS tickPrisme
    else if (!open || this.kind === 'hydre') {          // …mais OUVERT, personne ne TIRE (X26 C3)
      if (this.kind === 'hydre') this.tickHydra(dt * rate, playerX); // HYD4a : LA RÈGLE (le cabrage) coule TOUJOURS — l'horloge compte DANS tickHydra (école prisme/éclipse) ; la morsure HYD3 vit là aussi
    }

    // ——— X13c SIGNATURE + ESCORTES : l'horloge des signatures coule en TEMPS
    // RÉEL (annonces lisibles — la RAGE ne les presse pas) ; les ESCORTES
    // n'attendent que LA PHASE 2, puis tombent à RYTHME FIXE (table ESCORTE).
    // Le dilemme est posé : le chrono du boss compte D'UN CÔTÉ, les vies des
    // escortes qui touchent le bas DE L'AUTRE.
    // BOSS1a — plus de SIGNATURE X13c (« RIDEAU ! »…) ni d'ESCORTE X13c pour
    // les 8 boss : tickSig n'est plus APPELÉ et l'horloge d'escorte ne coule
    // plus. Les SYSTÈMES restent entiers (table ESCORTE, SIG_GEO, readers de
    // main.js) : simplement inertes ici. BX4 : l'Architecte ne subvenait déjà
    // pas à sa signature (SA signature EST le TRACÉ des murs — tickArchi).
    if (this.sigDark > 0) this.sigDark -= dt; // TOTALITÉ : la nuit se lève et retombe

    // Cadence d'attaque par modèle (voir fire()). La RAGE divise l'attente.
    // X26 C3 : OUVERT → le boss NE TIRE PAS — la cadence se FIGE.
    // BX5/TIS1a : pendant sa CHUTE (tissBusy — openState 2), le Tisserand est
    // ÉTOURDI : AUCUNE attaque ne démarre.
    // HYD4a : pendant le CABRAGE ou sa fenêtre (hydBusy), l'Hydre ne tire PAS.
    // MAT1a : la RUCHE occupée (l'annonce du doré ou sa fenêtre — matBusy),
    // AUCUNE attaque ne démarre (école hydBusy).
    if (!open && !(this.kind === 'tisserand' && this.tissBusy())
      && !(this.kind === 'hydre' && this.hydBusy())
      && !(this.kind === 'matriarcha' && this.matBusy())) {
      this.attackT -= dt;
      if (this.attackT <= 0) this.fire(rate, playerX);
    }
  }

  // ——— X13c LA MACHINE À SIGNATURES : idle → (sigT écoulé) tele ANNONCÉ →
  // fire LISIBLE → idle. Le VERROU (trou du rideau, point visé…) est posé à
  // l'annonce : ce que l'écran montre EST ce qui tombera — l'esquive se lit.
  tickSig(dt) {
    if (this.sigState === 'idle') {
      this.sigT -= dt;
      if (this.sigT > 0) return;
      // LA signature naît :-kind verrouillé, compté (séquence de l'Architecte),
      // GÉOMÉTRIE ancrée sur le vaisseau ACTUEL (son esquive la vide).
      this.sigKind = this.kind === 'architecte' ? ARCH_SIG[this.sigCount % ARCH_SIG.length] : SIG_OF[this.kind];
      this.sigCount++;
      this.sigAimX = Math.max(40, Math.min(W - 40, this.px));
      this.sigAimY = Math.max(120, Math.min(H - 40, this.py));
      if (this.sigKind === 'rideau') this.sigGapX = 90 + Math.random() * (W - 180);
      this.sigState = 'tele';
      this.sigPhaseT = SIGS.annT; // 0,8 s — la règle de la phase
      this.sigTele = true;        // main.js : label + gorge
      return;
    }
    if (this.sigState === 'tele') {
      this.sigPhaseT -= dt;
      if (this.sigPhaseT > 0) return;
      this.sigState = 'fire';
      this.sigWave = 0;
      this.sigBeamT = 0;
      this.sigFireStart();
      return;
    }
    // fire : la forme vit (ses corps sont pré-alloués — zéro allocation ici).
    this.sigPhaseT -= dt;
    this.sigFireTick(dt);
    if (this.sigPhaseT <= 0) {
      this.sigState = 'idle';
      this.sigEnd();
      this.sigT = SIGS.every0 + Math.random() * (SIGS.every1 - SIGS.every0);
    }
  }

  /** Le départ de CHAQUE signature — la forme se LANCE ici (une fois). */
  sigFireStart() {
    const G = SIG_GEO;
    if (this.sigKind === 'rideau') {
      // RIDEAU : une rangée d'orbes sur toute la largeur, UN trou — chaque
      // orbe dérive LOIN du trou : le couloir s'OUVRE en descendant et son
      // bord SE DÉPLACE (le trou se lit bouger, l'esquive le suit).
      const y0 = this.y + G.rideau.rowY;
      for (let x = 34; x <= W - 34; x += G.rideau.step) {
        if (Math.abs(x - this.sigGapX) < G.rideau.gapW) continue; // LE trou
        const b = this.pushSigAt(x, y0, Math.PI / 2, G.rideau.vy, 7);
        b.vx = (x < this.sigGapX ? -1 : 1) * G.rideau.drift;
      }
      this.sigPhaseT = (H - y0) / G.rideau.vy + 0.3; // jusqu'à ce que tout passe
    } else if (this.sigKind === 'nuee') {
      // NUÉE : trois kamikazes foncent sur le point VERROUILLÉ (ligne de visée
      // courte — main.js la montre en télégraphe). L'esquive le vide : ils
      // CONVERGENT sur du vide et SE PERCUTENT (sigFireTick les teste).
      for (let i = 0; i < this.kam.length; i++) {
        const k = this.kam[i];
        k.on = true;
        k.x = this.x + (i - 1) * G.nuee.spread;
        k.y = this.y + 26;
        const a = Math.atan2(this.sigAimY - k.y, this.sigAimX - k.x);
        k.vx = Math.cos(a) * G.nuee.speed;
        k.vy = Math.sin(a) * G.nuee.speed;
      }
      this.sigPhaseT = 2.2; // le temps qu'ils traversent l'aire (ou se croisent)
    } else if (this.sigKind === 'croix') {
      // CROIX : deux faisceaux ANCORÉS de part et d'autre du corps, leurs
      // angles se CISEAUSENT (l'X balaie l'aire) — le flux part en tick.
      this.sigPhaseT = 1.2;
    } else if (this.sigKind === 'toile') {
      // TOILE : le filet se referme AUTOUR du point verrouillé (r0 → r1 en
      // sigFireTick) — sortir avant la fermeture, sinon morsure + ralenti.
      this.toilR = G.toile.r0;
      this.sigPhaseT = G.toile.t;
    } else if (this.sigKind === 'souffle') {
      // SOUFFLE : chaque tête VIVANTE crache SON cône vers le point verrouillé
      // — les cônes partent décalés (± headOx) et SE CROISENT sous le corps.
      this.sigWave = 0;
      this.souffleVolley();
      this.sigPhaseT = 1.0; // …puis la seconde salve (sigFireTick)
    } else if (this.sigKind === 'fractale') {
      // FRACTALE : l'orbe GÉANTE descend du corps — au contact du sol (ou de
      // la coque) elle ÉCLATE en 8 (sigFireTick teste les deux).
      this.frb.on = true;
      this.frb.x = this.x;
      this.frb.y = this.y + this.t.h * 0.4;
      this.frb.vy = G.fractale.vy;
      this.sigPhaseT = (H * G.fractale.groundY - this.frb.y) / G.fractale.vy + 0.4;
    } else { // totalite
      // TOTALITÉ : l'écran S'ASSOMBRISE (main.js voile + les orbes brillent —
      // drawOrbes repassé par-dessus) ; deux GROSSES orbes visées pour la morsure.
      this.sigDark = G.totalite.darkT;
      const a0 = Math.atan2(this.sigAimY - this.y, this.sigAimX - this.x);
      for (const o of [-0.13, 0.13]) this.pushSigAt(this.x, this.y + this.t.h * 0.4, a0 + o, G.totalite.v, 9);
      this.sigPhaseT = G.totalite.darkT;
    }
  }

  /** Le CŒUR de fire — ce qui vit PENDANT la signature (corps pré-alloués). */
  sigFireTick(dt) {
    const G = SIG_GEO;
    if (this.sigKind === 'nuee') {
      // Les kamikazes descendent ; la coque les ENCAISSE (morsure propre)…
      for (let i = 0; i < this.kam.length; i++) {
        const k = this.kam[i];
        if (!k.on) continue;
        k.x += k.vx * dt; k.y += k.vy * dt;
        if (k.y > H + 30) { k.on = false; continue; }
        if (Math.abs(k.x - this.px) < 26 && Math.abs(k.y - this.py) < 30) {
          k.on = false;
          this.sigBite = true; // main.js : combo + canon à 50 %
        }
      }
      // …et DEUX qui se croisent ÉCLATENT ensemble : la récompense de
      // l'esquive (le point verrouillé est vide, ils se percutent).
      for (let i = 0; i < this.kam.length; i++) {
        const a = this.kam[i];
        if (!a.on) continue;
        for (let j = i + 1; j < this.kam.length; j++) {
          const b2 = this.kam[j];
          if (!b2.on) continue;
          const dx = a.x - b2.x, dy = a.y - b2.y;
          if (dx * dx + dy * dy < G.nuee.r * G.nuee.r * 4) { // < 2r : le choc
            a.on = b2.on = false;
            this.kamPop = true; // main.js : particules + son
            this.kamPopX = (a.x + b2.x) / 2;
            this.kamPopY = (a.y + b2.y) / 2;
            break;
          }
        }
      }
    } else if (this.sigKind === 'croix') {
      // Le CISEAU : les deux angles se croisent puis repartent — le flux de
      // billes suit (cadence SIG_GEO.croix.beamT, comme le rayon du Monolithe).
      const u = 1 - Math.max(0, this.sigPhaseT) / 1.2;
      const sw = Math.sin(u * Math.PI); // aller-retour : l'X referme puis ouvre
      const aA = Math.PI / 2 - G.croix.a0 + sw * G.croix.sweep;
      const aB = Math.PI / 2 + G.croix.a0 - sw * G.croix.sweep;
      this.sigBeamT -= dt;
      if (this.sigBeamT <= 0) {
        this.sigBeamT = G.croix.beamT;
        this.pushSigAt(this.x - G.croix.anchor, this.y + 30, aA, G.croix.v, 6);
        this.pushSigAt(this.x + G.croix.anchor, this.y + 30, aB, G.croix.v, 6);
      }
    } else if (this.sigKind === 'toile') {
      // Le filet SE RESSERRE (r0 → r1) : sa taille se Lit (drawSig) ; la
      // morsure se teste à LA FERMETURE — ceux qui sont dedans sont pris.
      const u = 1 - Math.max(0, this.sigPhaseT) / G.toile.t;
      this.toilR = G.toile.r0 + (G.toile.r1 - G.toile.r0) * u;
      if (this.sigPhaseT <= dt) { // fermée : la coque dedans ? mord + ralenti
        const dx = this.px - this.sigAimX, dy = this.py - this.sigAimY;
        if (dx * dx + dy * dy < (G.toile.r1 + 20) * (G.toile.r1 + 20)) this.sigBite = true;
      }
    } else if (this.sigKind === 'souffle') {
      // La DEUXIÈME salve mi-course (les têtes vivantes seules crachent).
      if (this.sigWave < G.souffle.waves && this.sigPhaseT < 0.5) {
        this.sigWave++;
        this.souffleVolley();
      }
    } else if (this.sigKind === 'fractale') {
      const f = this.frb;
      if (!f.on) return; // déjà éclatée : le reste du temps, rien
      f.y += f.vy * dt;
      const gy = H * G.fractale.groundY; // LE sol (au-dessus de la ligne de survol)
      const hitShip = Math.abs(f.x - this.px) < G.fractale.r + 18 && Math.abs(f.y - this.py) < G.fractale.r + 22;
      if (f.y >= gy || hitShip) { // contact du sol OU de la coque : ÉCLATE en 8
        f.on = false;
        if (hitShip) this.sigBite = true; // la géante a MORDU avant le sol
        for (let k = 0; k < G.fractale.burstN; k++)
          this.pushSigAt(f.x, Math.min(f.y, gy), (Math.PI * 2 * k) / G.fractale.burstN - Math.PI / 2, G.fractale.burstV, 7);
      }
    }
  }

  /** SOUFFLE : un cône de 3 billes par tête VIVANTE, vers le point verrouillé
   *  (les têtes décalées font croiser les cônes sous le corps). */
  souffleVolley() {
    const G = SIG_GEO.souffle;
    for (let i = 0; i < this.heads.length; i++) {
      const h = this.heads[i];
      if (!h.alive) continue; // tête morte : pas de cône (le siège se lit)
      const hb = this.hydHeadBase(i);         // H3D9 — la base de SA tête (socle 3D sous `hyd3d` · repli : sa place 2D)
      const hx = hb.x;                        // le cône part LÀ OÙ LA TÊTE EST (sa place — BX6 morte · H3D9 : son socle)
      const hyh = hb.y;                       // idem — la hauteur suit LE MÊME point
      const a0 = Math.atan2(this.sigAimY - hyh, this.sigAimX - hx);
      for (const o of [-G.fan, 0, G.fan]) this.pushSigAt(hx, hyh + 10, a0 + o, G.v, 6);
    }
  }

  /** Un tir de SIGNATURE depuis (x, y) — drapeau `sig` posé (morsure lisible
   *  par main.js). Le POOL des billes fait tout : zéro allocation. */
  pushSigAt(x, y, angle, speed, sz, fx = '') { // BAL-A : `fx` = tag d'effet (liseré au dessin)
    const b = makeBullet(x, y, Math.sin(angle) * speed, this.accent);
    b.vx = Math.cos(angle) * speed;
    // X13e — LES BILLES DE SIGNATURE SE LISENT : le carré violet invisible
    // devient une ORBE CUTE (cœur blanc, halo d'accent, contour noir —
    // projectiles.js) dont la boîte de collision suit le rayon dessiné (≥ 7 px).
    b.w = Math.max(sz, 14);
    b.h = Math.max(sz, 14);
    b.owner = this;   // VAMPIRIQUE : le tireur se connaît lui-même
    b.sig = true;     // X13c : sa morsure paie combo + canon à 50 %
    if (fx) b.fx = fx; // BAL-A : remis à NU par init() — le POOL ne garde jamais un vieux fx
    this.shots.push(b);
    return b;
  }

  /** La signature meurt : ses corps CORPS passent au silence (les billes,
   *  elles, vivent leur vie — le pool les retire seul). */
  sigEnd() {
    for (let i = 0; i < this.kam.length; i++) this.kam[i].on = false;
    this.frb.on = false;
    this.toilR = 0;
  }

  // ——— BX5 LE TISSERAND — LE MÉTIER (mécanique signature, X11A.tiss) :
  // on COUPE les NŒUDS (toute source mord — nodeBite/nodeBox/subHit) et leurs
  // fils ROMPENT ; TOUS coupés → LA CHUTE AU STANDARD : openState = 2 pendant
  // `fallDur` s (×3 via OPEN_MUL, barre dorée VULNÉRABLE — la punition) ; un
  // nœud tombé revient après `reform` s, ANNONCÉ (pointillés).
  // Phase ≥ 2 : le métier TOURNE (les fils balaient) · phase 3 : LE COCON.
  tickWeave(dt, playerX) {
    const T = X11A.tiss;
    if (this.filCd > 0) this.filCd -= dt;
    if (this.fallGapT > 0) this.fallGapT -= dt; // TIS3 — la garde anti-enchaînement compte (≥ 6 s entre deux chutes)

    // ——— LA CHUTE OUVERTE : openState 2 ×3 (barre dorée) — L'HORLOGE DURE.
    // openT compte ICI (école tickHydra : le cycle générique SE TAIT pour lui)
    // et reste SYNCHRONISÉ sur fallT — le dessin de la chute et les verrous
    // (tissBusy) lisent la même horloge. Tombée à zéro, le métier se
    // RE(TISSE : TIS3 — les nœuds DORMENT TIS_REFORM_FALL s (plus la reforme
    // 0,3 s qui REENCHAÎNAIT les chutes), puis reviennent ANNONCÉS ; la chute
    // suivante attend TIS_FALL_GAP s (chuteDone repart, PAS la punition).
    if (this.fallT > 0) {
      this.fallT -= dt;
      this.openT = Math.max(this.fallT, 0); // la barre dorée du HUD lit openT
      if (this.fallT <= 0) {
        this.fallT = 0;
        this.openState = 0;     // refermée — l'armure BAL-A revient (bodyMul)
        this.chuteDone = false; // le métier peut être coupé d'AGAIN
        this.fallGapT = TIS_FALL_GAP; // TIS3 — GARDE : 6 s avant la PROCHAINE chute (anti-enchaînement)
        // TIS3 — après LA CHUTE, les nœuds ne reviennent PLUS en 0,3 s : ils
        // DORMENT TIS_REFORM_FALL s (4), puis leur ANNONCE les rend — les
        // pointillés pulsés (T.teleT = 1,2 s) restent INTOUCHABLES (nBite/BSUB).
        for (const p of this.pylons) if (!p.live && p.teleT <= 0 && p.reformT >= 0) p.reformT = TIS_REFORM_FALL;
      }
    }

    // ——— PHASE ≥ 2 : LE BALAYAGE. Le triangle tourne autour de son centre —
    // les fils BALEIENT l'arène (conception). La géométrie suit LA table.
    // TIS1c : le métier tourne ×3 PENDANT LE BALAYAGE (le fil qui fonce).
    if (this.phaseN >= 2) this.sweepA += T.sweepW * (this.tisSwSt === 2 ? TIS_SW_MUL : 1) * dt;
    let cx = 0, cy = 0;
    for (const p of this.pylons) { cx += p.bx; cy += p.by; }
    cx /= this.pylons.length; cy /= this.pylons.length;
    const ca = Math.cos(this.sweepA), sn = Math.sin(this.sweepA);
    let liveN = 0;

    for (const p of this.pylons) {
      if (p.flash > 0) p.flash -= dt;
      const ox = p.bx - cx, oy = p.by - cy; // l'ancre, TOURNÉE autour du centre
      p.x = cx + ox * ca - oy * sn;
      p.y = cy + ox * sn + oy * ca;
      if (p.live) { liveN++; continue; }
      // nœud tombé : reforme ANNONCÉE — jamais de retour sans pointillés.
      if (this.fallT > 0 || p.reformT < 0) continue; // en CHUTE rien ne revient ; ph.3 : le triangle DORT
      if (p.teleT > 0) {
        p.teleT -= dt;
        if (p.teleT <= 0 && !this.chuteDone) { p.live = true; p.hp = T.nodeHp; }
      } else if (p.reformT > 0 && (p.reformT -= dt) <= 0) p.teleT = T.teleT;
    }

    // ——— TOUS LES FILS COUPÉS → LA CHUTE AU STANDARD : openState 2 pendant
    // T.fallDur s (×3 via OPEN_MUL dans hit, barre dorée — LA punition, UNE
    // fois par métier). TIS3 : la garde fallGapT retient — ≥ 6 s entre la FIN
    // d'une chute et le DÉBUT de la suivante (si les 3 nœuds sont coupés plus
    // tôt, la chute ATTEND la fin du délai). Le signal tissFallPing paie.
    if (liveN === 0 && !this.cocOn && this.fallT <= 0 && !this.chuteDone && this.fallGapT <= 0) {
      this.chuteDone = true;
      this.fallT = T.fallDur;   // l'horloge de la chute (tissBusy la lit)
      this.openState = 2;       // LA FENÊTRE STANDARD — le cœur mord PLEIN ×3
      this.openT = T.fallDur;   // …et la barre dorée du HUD LA LIT
      // TIS4 — LA CHUTE EST PROPRE : si le FIL BALAYANT tournait (balayage OU
      // annonce), IL MEURT ICI — sa entrée 'beam' LIBÉRÉE (on/own, école CHI8),
      // tisSwI/tisSwSt remis à zéro : AUCUN fil ne balaie ni ne tue PENDANT la
      // chute. TIS5 — le cycle NE repart PLUS ENTYER (8 s à CHAQUE chute :
      // famine mesurée — une chute toutes les ~9,5 s) : min(tisSwT, TIS_SW_BACK)
      // → le balayage est DÛ 1,5 s après la FIN de la chute (l'horloge GÈLE
      // pendant la chute — tissSweepTick).
      if (this.tisSwSt !== 0 || this.tisSwI >= 0) {
        const sw = this.tisSwI >= 0 ? this.dangers[this.tisSwI] : null;
        if (sw && sw.own === TISS_OWN) { sw.on = false; sw.own = 0; } // la case RESPIRE
        this.tisSwSt = 0; this.tisSwT2 = 0; this.tisSwI = -1; this.tisSwGhost = false;
      }
      this.tisSwT = Math.min(this.tisSwT, TIS_SW_BACK); // TIS5 — DÛ 1,5 s après la FIN de la chute (JAMAIS ENTYER : sinon famine — cause (a))
      this.tissFallPing = true; // signal → main.js : « CHUTE ! ×3 » (TISm paie)
      this.fxHit = Math.max(this.fxHit, 1); // le jus du coup — main.js paie et remet à 0
      this.flash = Math.max(this.flash, 0.2);
    }

    // ——— PHASE 3 : LE COCON (la surprise) — l'anneau, ses nœuds, son ÉCLAT.
    if (this.cocOn) this.tickCocoon(dt);

    // ——— TIS1b : SALVE DE SOIE et FILET. Le SCHEDULEUR coule ICI (école
    // hydAtk : gated par tissBusy — JAMAIS pendant la CHUTE) ; les DEUX machines
    // et les TOILES au sol comptent LEUR durée ICI aussi (elles survivent à la
    // chute entamée — seule une NOUVELLE annonce attend).
    this.tissAtk(dt);
    this.tissZoneTick(dt);

    // ——— TIS1c : LE FIL BALAYANT (P2 SEULEMENT — en ph.3 le triangle DORT).
    // APPELÉ ICI : les nœuds viennent d'être TOURNÉS plus haut — la géométrie
    // de l'entrée 'beam' SUIT le fil à chaque frame. Gated par tissBusy (ECL8).
    this.tissSweepTick(dt);

    // BX5 — LA VISÉE DU PILOTE AUTOMATIQUE : le nœud VIVANT le plus proche —
    // il mord CE QUI COUPE le métier (jamais le vide du corps).
    let bd = 1e9; this.aimOff = 0;
    for (const p of this.pylons) if (p.live && Math.abs(p.x - playerX) < bd) { bd = Math.abs(p.x - playerX); this.aimOff = p.x - this.x; }
    if (bd > 1e8) for (const p of this.cocN) if (p.live && Math.abs(p.x - playerX) < bd) { bd = Math.abs(p.x - playerX); this.aimOff = p.x - this.x; }
  }

  /** BX5 — LE COCON (phase 3) : l'anneau se resserre (close), retient
   *  (hold), se ré-ouvre (rew) — un cycle qui SE LIT. Ses DEUX nœuds le
   *  portent en sens opposés ; coupés tous les deux → L'ÉCLAT : ×3 pendant
   *  `brkT` s (openState à la main — le cœur mord PLEIN), puis le tissage
   *  recommence. Après l'ÉCLAT, le triangle du métier reste DORMANT. */
  tickCocoon(dt) {
    const C = X11A.tiss.coc;
    if (this.cocAnnT > 0) this.cocAnnT -= dt; // TIS1c — l'ANNONCE compte : cercle pointillé au dessin, pas encore létal
    if (this.cocBrk > 0) { // L'ÉCLAT : la fenêtre de puissance compte…
      this.cocBrk -= dt;
      if (this.cocBrk <= 0) { // …puis le cocon SE RETISSE (nœuds neufs, anneau grand)
        this.openState = 0;
        for (const q of this.cocN) { q.live = true; q.hp = C.nodeHp; }
        this.cocSt = 'close'; this.cocR = C.r0;
      }
    } else {
      const v = (C.r0 - C.r1) / C.closeT; // px/s — la même vitesse resserre ET rouvre
      if (this.cocSt === 'close') {
        this.cocR -= v * dt;
        if (this.cocR <= C.r1) { this.cocR = C.r1; this.cocSt = 'hold'; this.cocT = C.holdT; }
      } else if (this.cocSt === 'hold') {
        this.cocT -= dt;
        if (this.cocT <= 0) this.cocSt = 'rew';
      } else {
        this.cocR += v * dt;
        if (this.cocR >= C.r0) { this.cocR = C.r0; this.cocSt = 'close'; }
      }
    }
    // les DEUX nœuds PORTENT l'anneau — ils tournent LENTEMENT (esquivables).
    // TIS6 : leur POSE est BORNÉE dans la boîte de jeu [60, W−60] × [110, H−160]
    // (sous la barre du boss, au-dessus du vaisseau) — r0 = 470 px dépasse
    // l'écran : un nœud dont le point d'anneau sort de la boîte SE POSE sur le
    // bord LATÉRAL le plus proche, à la hauteur clamped de son point (les
    // angles les plus VISIBLES — un nœud jamais hors écran, toujours
    // atteignable), et le DESSIN pend un COURT FIL DORÉ de sa pose à son
    // point d'anneau (rx/ry). Morsure, visée et jauge lisent q.x/q.y — TOUT
    // suit le bornage. Quand l'anneau se resserre (r1 = 210 < la boîte), le
    // point d'anneau rentre : les nœuds se posent SUR l'anneau, sans fil.
    this.cocA += 0.1 * dt;
    const cx = W / 2, cy = H * 0.45; // le cocon tissse AUTOUR DU VIDE (l'arène)
    const BX0 = 60, BX1 = W - 60, BY0 = 110, BY1 = H - 160; // TIS6 — la boîte de jeu
    for (let i = 0; i < 2; i++) {
      const q = this.cocN[i];
      if (q.flash > 0) q.flash -= dt;
      const a = this.cocA + i * Math.PI;
      q.rx = cx + Math.cos(a) * this.cocR; // SON POINT D'ANNEAU — le fil y pend (TIS6)
      q.ry = cy + Math.sin(a) * this.cocR;
      if (q.rx >= BX0 && q.rx <= BX1 && q.ry >= BY0 && q.ry <= BY1) { // dans la boîte : SUR l'anneau
        q.x = q.rx; q.y = q.ry;
      } else { // hors boîte : le bord LATÉRAL le plus proche, relié à l'anneau par fil
        q.x = q.rx >= cx ? BX1 : BX0;
        q.y = Math.min(BY1, Math.max(BY0, q.ry));
      }
    }

    // ——— TIS1c : L'ANNEAU DU COCON DEVIENT UNE ENTRÉE 'ring' — mise à jour
    // chaque frame PENDANT la fermeture et la retenue (l'annonce pointillée est
    // finie, pas d'ÉCLAT). ECL6 : la case du contrat est RÉSERVÉE À LA POSE
    // (on + own immédiats) ; une case réutilisée est REPRISÉ, pool plein →
    // l'anneau vit SANS morsure (repli FX4 — jamais d'allocation). En 'rew' /
    // ÉCLAT / annonce : la case RESPIRE (tissCocRel).
    const ringLive = this.cocAnnT <= 0 && this.cocBrk <= 0
      && (this.cocSt === 'close' || this.cocSt === 'hold');
    if (!ringLive) { this.tissCocRel(); return; }
    let d = this.cocRingI >= 0 ? this.dangers[this.cocRingI] : null;
    if (!d || d.own !== TISS_OWN) {                        // sa place a été prise : LA REPREND (ECL6)
      const ni = this.dangerFree(TISS_OWN);                // −1 : pool plein → l'anneau vit SANS morsure
      this.cocRingI = ni; d = ni >= 0 ? this.dangers[ni] : null;
    }
    if (d) {                                               // ECL6 — RÉSERVE IMMÉDIATE (famille TISS_OWN)
      d.on = true; d.own = TISS_OWN; d.kind = 'ring';
      d.x = cx; d.y = cy; d.r = this.cocR;                 // …le rayon COURANT — il se resserre
      d.w = TIS_COC_W; d.lethal = true; d.graze = TIS_COC_GRAZE;
      d.fx = 'ralenti';                                    // contact plein = 1 vie · frôler = ralenti + ultime
    }
  }

  /** TIS1c — L'ANNEAU DU COCON REND SA CASE : la morsure SE TAIT (rew, ÉCLAT,
   *  annonce, changement de phase / mort — CHI8). Zéro allocation. */
  tissCocRel() {
    if (this.cocRingI < 0) return;
    const d = this.dangers[this.cocRingI];
    if (d && d.own === TISS_OWN) { d.on = false; d.own = 0; }
    this.cocRingI = -1;
  }

  /** TIS1c — LE FIL BALAYANT (P2 SEULEMENT) : le MÉTIER TOURNE ; toutes les
   *  TIS_SW_EVERY s HORS CHUTE — TIS5 : l'horloge GÈLE pendant la chute (au
   *  début de celle-ci tisSwT = min(tisSwT, TIS_SW_BACK) → le balayage est DÛ
   *  1,5 s après sa FIN) et COMPTE AUSSI pendant l'annonce + le balayage
   *  (cadence visée ≈ un balayage toutes les ~8 s) ; UN seul à la fois
   *  (tissBusy — ECL8) : un
   *  fil entre DEUX NŒUDS VIVANTS s'illumine BLANC et PULSE (TIS_SW_ANN), puis
   *  DEVIENT UNE ENTRÉE 'beam' (w TIS_SW_W · lethal · graze TIS_SW_GRAZE ·
   *  fx 'ralenti') qui BALAIE TIS_SW_T s — le métier tourne ×3 (TIS_SW_MUL,
   *  tickWeave) et la GÉOMÉTRIE SUIT le fil à chaque frame. MOINS DE DEUX
   *  NŒUDS VIVANTS → TIS3 : le balayage PART QUAND MÊME entre deux ANCRES — un
   *  FIL FANTÔME (annonce pointillée grise, illuminé au balayage) que les nœuds
   *  coupés ne bloquent PLUS ; sur un fil NORMAL, si un nœud tombe PENDANT
   *  l'annonce ou le balayage (la chute peut tomber avant sa fin), tout
   *  S'ARRÊTE et la case RESPIRE. ECL6 : la case est réservée À LA NAISSANCE ;
   *  ECL8 : tissBusy garent — UN seul gros coup balayant à la fois ; CHI8 :
   *  tissRelAll libère. */
  tissSweepTick(dt) {
    if (this.phaseN < 2 || this.cocOn) return;             // P2 SEULEMENT — en ph.3 le triangle DORT
    if (this.tisSwSt === 0) {                               // ——— REPOS : le cycle compte…
      if (this.fallT > 0) return;                            // TIS5 — LA CHUTE GÈLE l'horloge : elle ne compte QU'HORS chute ; le balayage posé en min(tisSwT, TIS_SW_BACK) au début de la chute est DÛ 1,5 s après sa FIN
      this.tisSwT -= dt;
      if (this.tisSwT > 0) return;
      this.tisSwT = TIS_SW_EVERY;                           // …le prochain cycle est horodaté
      if (this.tissBusy()) return;                          // CHUTE OUVERTE — le cycle ATTEND (il ne meurt pas)
      // TIS4 — PAS d'annonce si LA FENÊTRE EST OUVERTE (chute comprise : openState
      // 2, fallT — vérifié APRÈS la logique de chute de la frame : ce tick court
      // après le bloc CHUTE de tickWeave). Et PAS si une chute est possible dans
      // l'annonce + le balayage (TIS_SW_ANN 1,2 + TIS_SW_T 2,5 = 3,7 s — ECL7) :
      // TOUS les nœuds déjà COUPÉS en attente du délai anti-enchaînement (fallGapT)
      // → la chute les attend de plus si l'annonce part maintenant. TIS5 — cette
      // garde ne mord QUE si le délai RESTANT ≤ 3,7 s (la chute pourrait VRAIMENT
      // tomber pendant le balayage) ; sinon le balayage PART — et la deadline
      // post-chute (1,5 s après sa FIN) tombe à fallGapT ≈ 4,5 > 3,7 → la garde
      // LA PASSE (elle n'est plus permanente — famine mesurée, cause (b)).
      if (this.openState === 2 || this.fallT > 0) return;
      if (this.fallGapT <= TIS_SW_ANN + TIS_SW_T) {
        let anyLive = false;                                // tous coupés ? le cycle ATTEND (il ne meurt pas)
        for (const p of this.pylons) if (p.live) { anyLive = true; break; }
        if (!anyLive) return;
      }
      let ea = -1, eb = -1;                                 // UN fil entre DEUX NŒUDS VIVANTS (le 1er libre)…
      for (const [ia, ib] of X11A.tiss.fils)
        if (this.pylons[ia].live && this.pylons[ib].live) { ea = ia; eb = ib; break; }
      let ghost = false;                                    // TIS3 — FIL FANTÔME : moins de 2 nœuds vivants…
      if (ea < 0) {                                         // …le balayage PART QUAND MÊME entre deux ANCRES…
        const [ia, ib] = X11A.tiss.fils[0];                 //   (le 1er fil de la table — bx/by TOURNÉS plus haut)…
        ea = ia; eb = ib; ghost = true;                     //   …les nœuds coupés ne le bloquent PLUS
      }
      this.tisSwGhost = ghost;                              // …son DESSIN EN TIENDRA COMPTE (fantôme → illuminé)
      this.tisSwA = ea; this.tisSwB = eb;                   // …ce fil s'illumine BLANC et PULSE…
      this.tisSwSt = 1; this.tisSwT2 = TIS_SW_ANN;
    } else if (this.tisSwSt === 1) {                        // ——— L'ANNONCE compte (le fil PULSE au dessin)…
      const a = this.pylons[this.tisSwA], b2 = this.pylons[this.tisSwB];
      if (!this.tisSwGhost && (!a.live || !b2.live)) { this.tisSwSt = 0; return; } // fil NORMAL : nœud tombé → MEURT (fantôme : jamais)
      this.tisSwT2 -= dt;
      this.tisSwT -= dt;                                    // TIS5 — le cycle compte AUSSI pendant l'annonce : cadence visée ≈ un balayage toutes les ~8 s HORS chute
      if (this.tisSwT2 > 0) return;
      // ——— LE BALAYAGE NAÎT : sa entrée 'beam' est RÉSERVÉE IMMÉDIATEMENT…
      const i = this.dangerFree(TISS_OWN);                  // −1 : pool plein → il balaie SANS morsure
      this.tisSwI = i; this.tisSwSt = 2; this.tisSwT2 = TIS_SW_T;
      if (i >= 0) {                                         // ECL6 — on + own DÈS À PRÈS…
        const d = this.dangers[i];
        d.on = true; d.own = TISS_OWN; d.kind = 'beam';
        d.w = TIS_SW_W; d.lethal = true; d.graze = TIS_SW_GRAZE;
        d.fx = 'ralenti';                                   // contact plein = 1 vie · frôler = ralenti + ultime
      }
      this.fxHit = Math.max(this.fxHit, 1);                 // le jus DU DÉPART — main.js paie et remet à 0
    } else {                                                // ——— LE BALAYAGE : la 'beam' SUIT le fil…
      this.tisSwT2 -= dt;
      this.tisSwT -= dt;                                    // TIS5 — le cycle compte AUSSI pendant le balayage : la cadence visée (~8 s) part du DÉPART, pas de la fin
      const a = this.pylons[this.tisSwA], b2 = this.pylons[this.tisSwB];
      let d = this.tisSwI >= 0 ? this.dangers[this.tisSwI] : null;
      if (!d || d.own !== TISS_OWN) {                       // sa place a été prise : LA REPREND (ECL6)
        const ni = this.dangerFree(TISS_OWN);              // (plein : le balayage vit SANS morsure — FX4)
        this.tisSwI = ni; d = ni >= 0 ? this.dangers[ni] : null;
      }
      if (d) {                                              // ECL6 — la case est Marquée on + own chaque frame…
        d.on = true; d.own = TISS_OWN;                      // …et sa GÉOMÉTRIE SUIT LE FIL (les nœuds ont
        d.x0 = a.x; d.y0 = a.y;                             // déjà tourné dans tickWeave — plus haut)
        d.x1 = b2.x; d.y1 = b2.y;
      }
      if (this.tisSwT2 <= 0 || (!this.tisSwGhost && (!a.live || !b2.live))) { // FIN (ou fil NORMAL achevé) : IL EST LIBÉRÉ…
        if (d && d.own === TISS_OWN) { d.on = false; d.own = 0; } // …la case RESPIRE (CHI8)
        this.tisSwI = -1; this.tisSwSt = 0; this.tisSwGhost = false;
      }
    }
  }

  /** BX5 — UNE MORSURE sur un nœud (TOUTE source) : le flash SE VOIT, la
   *  chute paie. @returns 0 rien · 1 mordu · 2 ABATTU. */
  nBite(p) {
    if (!p.live || p.teleT > 0) return 0;
    p.hp--; p.flash = 0.12;
    if (p.hp > 0) return 1;
    this.nKill(p);
    return 2;
  }

  /** BX5 — un nœud TOMBE : sur le métier, sa fee BRUTE + sa reforme ; sur le
   *  cocon, les DEUX tombés L'ÉCLENTENT (la punition de la surprise). */
  nKill(p) {
    const T = X11A.tiss;
    p.live = false; p.teleT = 0;
    if (this.cocN.indexOf(p) >= 0) { // nœud du COCON
      if (!this.cocN[0].live && !this.cocN[1].live) {
        this.cocBrk = T.coc.brkT;      // la fenêtre ×3 (openState à la main — 3,5 s)
        this.openState = 2; this.openT = T.coc.brkT;
        this.cocBrkAnn = true;         // main.js : « COCON BRISÉ ×3 ! »
        this.tissCocRel();             // TIS1c — l'ANNEAU LETAL EST LIBÉRÉ IMMÉDIATEMENT (CHI8)
        this.tissCocPing = true;       // TIS1c — signal → main.js : « COCON ÉCLATÉ ! » (TISm paie)
        this.flash = Math.max(this.flash, 0.2);
      }
      return;
    }
    p.reformT = this.phaseN >= 2 ? T.reform2 : T.reform1;
    this.hit(this.maxHp * T.nodeFee, true, 0, true); // fee BRUTE — les verrous l'ignorent
  }

  /** BX5 — LA MORSURE DE ZONE (explosions, obus, Nuée…) : UN nœud par appel
   *  dans le rayon. C'est LA priorité de la mesure — TOUTES les sources
   *  coupent le métier, pas seulement le canon. */
  nodeBite(x, y, rr) {
    if (this.kind !== 'tisserand' || this.dead) return false;
    const q = rr + X11A.tiss.nodeR; let bit = false;
    for (const p of this.pylons) { const dx = x - p.x, dy = y - p.y; if (dx * dx + dy * dy < q * q && this.nBite(p)) bit = true; }
    if (this.cocOn) for (const p of this.cocN) { const dx = x - p.x, dy = y - p.y; if (dx * dx + dy * dy < q * q && this.nBite(p)) bit = true; }
    return bit;
  }

  /** BX5 — la morsure de BOÎTE : la voie de la RUÉE du Bélier (colonne). */
  nodeBox(x, y, hw, hh) {
    if (this.kind !== 'tisserand' || this.dead) return false;
    const T = X11A.tiss.nodeR; let bit = false;
    for (const p of this.pylons) if (Math.abs(x - p.x) < hw + T && Math.abs(y - p.y) < hh + T && this.nBite(p)) bit = true;
    if (this.cocOn) for (const p of this.cocN) if (Math.abs(x - p.x) < hw + T && Math.abs(y - p.y) < hh + T && this.nBite(p)) bit = true;
    return bit;
  }

  /** TIS1a/TIS1c — LE TISSERAND EST-IL OCCUPÉ ? LA CHUTE OUVERTE l'est ET LE
   *  FIL BALAYANT courant (annonce ou balayage — TIS1c) : AUCUNE attaque ne
   *  démarre pendant eux (école matBusy/hydBusy ; ECL8 — un seul gros coup
   *  balayant à la fois). L'annonce de REFORMATION d'un nœud ne l'est PAS :
   *  les pointillés laissent frapper. */
  tissBusy() { return this.fallT > 0 || this.tisSwSt !== 0; }

  /** TIS1a/TIS1b — RÈGLE CHI8 : libère TOUTES les entrées dangers du
   *  Tisserand — appelé à CHAQUE changement de phase (tissOnPhase) et À LA MORT
   *  (hit). Les FILS de la toile ne sont PAS des dangers létaux (la toile gêne
   *  seulement — main.js la gère, filCd) ; TIS1b : les TOILES au sol du FILET
   *  (famille TISS_OWN) se libèrent ICI — leurs cases suivent la boucle de
   *  famille. TIS1b : les MACHINES (salve/filet) repartent NETTES, les
   *  RÉFÉRENCES de fils se tacent (les billes vivent leur vie — école hydGlob)
   *  et le créneau SE RE-DATE (PRI4 — école matAtk/hydRelAll). `on = false,
   *  own = 0` : chaque case respire. Zéro allocation. */
  tissRelAll() {
    for (const f of this.tissWeb) {                        // les TOILES RENDENT leurs cases…
      if (!f.on) continue;
      f.on = false; f.di = -1;                             // …les cases elles-mêmes suivent la famille ci-dessous
    }
    for (let i = 0; i < this.dangers.length; i++) {
      const d = this.dangers[i];
      if (d.on && d.own === TISS_OWN) { d.on = false; d.own = 0; }
    }
    this.tissSvSt = 0; this.tissSvT = 0;                   // les DEUX machines repartent NETTES…
    this.tissFilSt = 0; this.tissFilT = 0;                 // …l'annonce en cours MEURT avec elles
    for (let k = 0; k < this.tissSilk.length; k++) this.tissSilk[k] = null; // (les billes vivent leur vie)
    if (this.tisSwSt !== 0 || this.tisSwI >= 0) {          // TIS1c — LE FIL BALAYANT MEURT…
      this.tisSwSt = 0; this.tisSwT2 = 0; this.tisSwI = -1; this.tisSwGhost = false; // …sa case a DÉJÀ suivi la boucle
    }
    this.tisSwT = TIS_SW_EVERY;                            // PRI4 — son cycle se re-date ENTYER
    this.cocRingI = -1;                                    // TIS1c — l'anneau du cocon respire lui aussi
    this.tissAtT = this.phaseN >= 2 ? TIS_AT_CAD[1] : TIS_AT_CAD[0]; // PRI4 — le créneau se re-date
  }

  /** TIS1b — LE SCHEDULEUR DES CRÉNEAUX (école hydAtk/matAtk) : AU REPOS, une
   *  attaque toutes les TIS_AT_CAD s (P1 3,4 · P2+ 3) — JAMAIS pendant la CHUTE
   *  (tissBusy : le joueur frappe TRANQUILLE). L'ALTERNANCE salve ⇄ filet est
   *  portée par `tissFlip` ; une machine en cours GÈLE le créneau (une seconde
   *  annonce ne démarre JAMAIS — ECL7 : les annonces font ≤ TIS_FIL_ANN, loin
   *  du créneau suivant ; la CHUTE n'empêche que de DÉMARRER — le créneau DÛ
   *  part dès qu'elle est finie). SALVE : l'abdomen SE GONFLE — le charge-glow
   *  du kit TEINTE vert soie (joué UNE FOIS, école hydCrack). FILET : SA place
   *  est FIGÉE ICI — le pointillé ne suit PAS le joueur. Zéro allocation. */
  tissAtk(dt) {
    if (this.phase !== 'fight') return;                      // hors combat : le métier tisse SANS horloge
    if (this.tissSvSt !== 0 || this.tissFilSt !== 0) return; // une machine tourne : RIEN ne démarre
    if (this.tissBusy()) return;                             // CHUTE OUVERTE ou FIL BALAYANT (TIS1c — ECL8) : le créneau ATTEND
    this.tissAtT -= dt;
    if (this.tissAtT > 0) return;
    this.tissAtT = this.phaseN >= 2 ? TIS_AT_CAD[1] : TIS_AT_CAD[0]; // le prochain créneau est horodaté
    if (this.tissFlip) {                                     // ——— LE FILET : le cercle FIGE SA place…
      this.tissFlip = false;
      this.tissFilSt = 1; this.tissFilT = TIS_FIL_ANN;
      this.tissFilX = Number.isFinite(this.px) ? this.px : W / 2; // …ICI, MAINTENANT (il ne suit PAS)
      this.tissFilY = Number.isFinite(this.py) ? this.py : H - 70;
    } else {                                                 // ——— LA SALVE DE SOIE : l'abdomen SE GONFLE…
      this.tissFlip = true;
      this.tissSvSt = 1; this.tissSvT = TIS_SV_ANN;
      vfxPlay('charge-glow', this.x, this.y + this.t.h * 0.35, // la lueur verte TEINTE vert soie…
        { dur: TIS_SV_ANN, s0: 0.45, scale: 1.9, tint: TIS_COL, additive: true });
    }
  }

  /** TIS1b — LES DEUX MACHINES COULENT (école hydCrTick/hydPoiTick) : les
   *  annonces comptent, LA SALVE naît (tissSalve), LE FILET tombe
   *  (tissWebAdd — ECL6 : sa place est réservée À LA NAISSANCE), les TOILES
   *  réécrivent leur entrée 'disc' chaque frame et RENDENT leur case à
   *  l'expiration. Zéro allocation (pools FIXES). */
  tissZoneTick(dt) {
    if (this.tissSvSt === 1) {                               // ——— l'abdomen gonfle (TIS_SV_ANN)…
      this.tissSvT -= dt;
      if (this.tissSvT <= 0) { this.tissSalve(); this.tissSvSt = 0; } // …puis L'ÉVENTAIL NAÎT
    } else if (this.tissFilSt === 1) {                       // ——— le pointillé compte (TIS_FIL_ANN)…
      this.tissFilT -= dt;
      if (this.tissFilT <= 0) { this.tissWebAdd(this.tissFilX, this.tissFilY); this.tissFilSt = 0; } // …puis LE FILET TOMBE
    }
    for (let k = 0; k < this.tissSilk.length; k++) { const b = this.tissSilk[k];
      if (b && (b.dead || b.fx !== 'ralenti')) this.tissSilk[k] = null; // mort ou RECYCLÉ par le POOL : sa dessin se tait
    }
    for (let k = 0; k < this.tissWeb.length; k++) { const f = this.tissWeb[k]; // les TOILES au sol
      if (!f.on) continue;
      f.t -= dt;
      let d = f.di >= 0 ? this.dangers[f.di] : null;
      if (f.t <= 0) {                                        // la toile S'USE — sa place part avec
        f.on = false; if (d && d.own === TISS_OWN) { d.on = false; d.own = 0; } f.di = -1; continue;
      }
      if (!d || d.own !== TISS_OWN) {                         // sa place a été prise : LA REPREND
        const ni = this.dangerFree(TISS_OWN);                 // (pool plein : elle vit SANS morsure)
        if (ni < 0) { f.di = -1; continue; }
        f.di = ni; d = this.dangers[ni];
      }
      d.on = true; d.own = TISS_OWN; d.kind = 'disc';         // statique : réécrite telle quelle
      d.x = f.x; d.y = f.y; d.r = TIS_WEB_R; d.fx = 'ralenti';
      d.lethal = false; d.graze = 0;                          // la toile ne tue PAS — frôler/dedans = ralenti (TIS0)
    }
  }

  /** TIS1b — LA SALVE DE SOIE NAÎT : un ÉVENTAIL de TIS_SV_N fils-PROJECTILES
   *  LENTS (TIS_SV_V px/s, ± TIS_SV_FAN rad AUTOUR de la visée vers le joueur —
   *  la formule d'éventail de l'Hydre) — tirs pushSigAt taggués fx 'ralenti'
   *  (le frôlement paie : TIS0 côté main.js), RÉFÉRENCÉS dans `tissSilk` pour
   *  LEUR dessin de trait de soie. Pool plein : le fil MORD quand même — seule
   *  sa dessin se tait. Zéro allocation (le POOL des billes fait tout). */
  tissSalve() {
    const mx = this.x, my = this.y + this.t.h * 0.35;        // les SPINÉTÈRES — l'abdomen
    const sx = Number.isFinite(this.px) ? this.px : W / 2;   // le vaisseau…
    const sy = Number.isFinite(this.py) ? this.py : H - 70; // …la VISÉE de la salve
    const a0 = Math.atan2(sy - my, sx - mx);
    for (let k = 0; k < TIS_SV_N; k++) {                     // l'ÉVENTAIL : ±TIS_SV_FAN répartis
      const a = a0 + ((k - (TIS_SV_N - 1) / 2) * TIS_SV_FAN * 2) / (TIS_SV_N - 1);
      const b = this.pushSigAt(mx, my, a, TIS_SV_V, 7, 'ralenti');
      b.color = TIS_COL;                                     // TIS7 — le vert SOIE, pas l'ACCENT de phase (qui refroidit vers le CYAN) : la salve SE LIT soie dès P1
      for (let q = 0; q < this.tissSilk.length; q++) {       // SA référence de dessin (la première LIBRE)
        if (!this.tissSilk[q]) { this.tissSilk[q] = b; break; }
      }
    }
    this.fxHit = Math.max(this.fxHit, 1);                    // le jus de la salve — main.js paie et remet à 0
  }

  /** TIS1b — LE FILET TOMBE : une TOILE au sol (pool FIXE de TIS_WEB_N — au
   *  plus DEUX ; pleines : le filet est MANQUÉ, l'horloge a déjà repartu). Sa
   *  place du contrat est RÉSERVÉE IMMÉDIATEMENT (ECL6 — hydPoiAdd le dit) +
   *  l'impact-burst teinté vert soie (l'école du kit). Zéro allocation. */
  tissWebAdd(x, y) {
    let n = 0;
    for (let k = 0; k < this.tissWeb.length; k++) if (this.tissWeb[k].on) ++n;
    if (n >= TIS_WEB_N) return;                              // au MAXIMA : le filet est MANQUÉ
    for (let k = 0; k < this.tissWeb.length; k++) { const f = this.tissWeb[k];
      if (f.on) continue;                                     // la LIBRE du pool FIXE
      f.on = true; f.x = x; f.y = y; f.t = TIS_WEB_T;
      f.di = this.dangerFree(TISS_OWN);                       // −1 : pool plein — elle vit SANS morsure
      if (f.di >= 0) { const d = this.dangers[f.di];          // ECL6 — RÉSERVE IMMÉDIATE (famille TISS_OWN)
        d.on = true; d.own = TISS_OWN; d.kind = 'disc';
        d.x = x; d.y = y; d.r = TIS_WEB_R; d.fx = 'ralenti';
        d.lethal = false; d.graze = 0; }
      vfxPlay('impact-burst', x, y, { dur: 0.35, scale: 0.6, tint: TIS_COL, additive: true });
      return;
    }
  }

  /** H3D9 — LA BASE DE LA TÊTE i EN MONDE (0 = gauche L · 1 centre C ·
   *  2 droite R). SOUS `hyd3d` avec la planche de REPOS prête : SON SOCLE 3D
   *  (anchors.json → states.repos.sockets, px de cellule corps) posé sur le
   *  corps — décalage depuis bodyCenter × HYD3D_SCALE (école H3D6 crachat) :
   *  la MORSDURE part LÀ, elle y est TOUCHÉE, ses TIRS PARTENT DE LÀ. Hors
   *  drapeau ou planche absente : SA PLACE 2D (h.ox, la hauteur des têtes) —
   *  RIEN ne change. `out` est le SCRATCH réutilisé (zéro allocation) — le
   *  lire IMMÉDIATEMENT, jamais le garder. */
  hydHeadBase(i, out = this._hb) {           // H3D10 — LE SCRATCH PAR DÉFAUT (this._hb — zéro allocation) : les lectures À UN ARGUMENT tiennent ENFIN
    const h = this.heads[i];
    if (HYD3D && vfxReady('hydre-repos')) {                       // LA 3D EN PERMANENCE tient : les socles parlent
      const s = HYD3D_SOCK[HYD3D_SOCK_ORD[i]];
      out.x = this.x + (s[0] - HYD3D_ANCHOR.bcx) * HYD3D_SCALE;   // …décalage ANCRE × échelle (école H3D6)
      out.y = this.y + (s[1] - HYD3D_ANCHOR.bcy) * HYD3D_SCALE;
    } else {                                                      // le REPLI 2D — l'ANCIENNE place des têtes
      out.x = this.x + h.ox;
      out.y = this.y - this.t.h * 0.42;                           // les têtes vivent AU-DESSUS du corps
    }
    return out;
  }

  /** HYD4a — LA MORSURE DE ZONE DES TÊTES : la même priorité de mesure que les
   *  NŒUDS du Tisserand — TOUTES les sources mordent (explosions, obus, la
   *  Nuée du Porte-Essaim, l'aura du Bélier, la bille). PLUS DE PV DE TÊTE :
   *  le dégât voyage AU CORPS (hit — armure BAL-A hors cabrage) ; EXPOSÉE
   *  pendant sa morsure (bitePh 2/3) → ×2 et le tank de l'étourdissement se
   *  remplit : stunF du MAX encaissés → ÉTOURDIE (3 s, SANS barre dorée). */
  headBite(x, y, rr) {
    if (this.kind !== 'hydre' || this.dead) return false;
    const HY = X11A.hydre;
    let bit = false;
    for (let i = 0; i < this.heads.length; i++) {
      const h = this.heads[i];
      if (!h.alive) continue; // HYD10 : toutes les têtes sont joignables (plus de submersion)
      const hb = this.hydHeadBase(i);         // H3D9 — la base de SA tête (socle 3D sous `hyd3d` · repli : sa place 2D)
      const dx = x - hb.x;                    // HYD10 : la tête se mord À SA PLACE (oyd mort)…
      const dy = y - hb.y;                    // …H3D9 : le socle 3D EST sa place
      const r = rr + HY.headR;
      if (dx * dx + dy * dy < r * r) { // la zone MORD la tête
        const d = this.maxHp * HY.biteF;     // 2 % du MAX — la morsure de ZONE
        const exp = h.bitePh === 2 || h.bitePh === 3; // EXPOSÉE → ×2 (bonus secondaire)
        this.hit(d * (exp ? 2 : 1));         // le dégât va AU CORPS — noteDamage dedans
        if (exp) { h.bnk += d * 2; this.hydStunCheck(h); }
        bit = true;
      }
    }
    return bit;
  }

  /** HYD4a — LE TEST DE L'ÉTOURDISSEMENT : une tête qui encaisse ≥ stunF du
   *  MAX PENDANT sa morsure est ÉTOURDIE (Hd.stunT s — elle recule et PÂLIT au
   *  dessin ; PAS de morsure). Sa morsure MEURT : la tête GLISSE en retour à
   *  sa place (bitePh 4 — école du RETOUR) et son tank tombe à zéro. Aucune
   *  barre dorée : openState ne bouge pas (le cabrage garde SA fenêtre). */
  hydStunCheck(h) {
    if (h.stunT > 0 || h.bnk < this.maxHp * X11A.hydre.stunF) return;
    h.bnk = 0;
    h.stunT = X11A.hydre.stunT;              // 3 s — la tête recule et PÂLIT
    if (h.bitePh === 2 || h.bitePh === 3) { // sa morsure MEURT — RETOUR glissé
      h.bitePh = 4; h.biteT = HYD_BITE_BACK;
      h.brx = h.bdx; h.bry = h.bdy;
    }
  }

  /** BX5 — LE CROCHET DE PHASE du Tisserand : ph.2 allume le BALAYAGE (les
   *  fils balaient — les nœuds se reforment plus vite) ; ph.3 TISSE LE COCON
   *  (la surprise) : le triangle cède sa place, l'anneau se resserre.
   *  TIS1a/PRI4 : une CHUTE en cours SE REFERME ici — horloges à zéro,
   *  openState refermé, le métier peut être coupé d'AGAIN ; CHI8 : chaque case
   *  dangers respire (tissRelAll — TIS1b/c y libéreront LEUR famille). */
  tissOnPhase(n) {
    if (this.fallT > 0) { // LA CHUTE OUVERTE MEURT À LA PHASE (PRI4 — TIS3 : sa FIN vaut chute terminée)
      this.fallT = 0; this.openState = 0; this.chuteDone = false;
      this.fallGapT = TIS_FALL_GAP; // TIS3 — la garde anti-enchaînement compte AUSSI ici (≥ 6 s)
      for (const p of this.pylons) if (!p.live && p.teleT <= 0 && p.reformT >= 0) p.reformT = TIS_REFORM_FALL; // plus de 0,3 s : DORMENT 4 s
    }
    this.tissRelAll();   // CHI8 : chaque case dangers respire au changement de phase
    if (n === 2) this.sweepA = Math.random() * Math.PI; // le métier part en rotation
    if (n === 3) {
      const C = X11A.tiss.coc;
      this.cocOn = true;
      this.cocR = C.r0; this.cocSt = 'close'; this.cocT = 0; this.cocBrk = 0;
      this.cocAnnT = TIS_COC_ANN;   // TIS1c — l'ANNONCE : cercle pointillé 1,2 s AVANT que
      this.cocRingI = -1;           // l'anneau ne devienne létal (la case du contrat respire)
      this.cocA = Math.PI / 2 + (Math.random() - 0.5);
      for (const q of this.cocN) { q.live = true; q.hp = C.nodeHp; q.flash = 0; }
      for (const p of this.pylons) { p.live = false; p.reformT = -1; p.teleT = 0; } // le triangle DORT
    }
  }

  /** HYD4a — L'HYDRE : LA RÈGLE UNIQUE — « FRAPPE LE CŒUR QUAND L'HYDRE SE
   *  CABRE ». hydCabT compte vers Hd.cabT (P1 7 · P2 6,5 · P3 6) : TÉLÉGRAPHE
   *  (1,0 s — les 3 têtes se DRESSENT, gueules ouvertes) puis LA FENÊTRE
   *  (2,0 s — openState = 2 : le cœur toxique EXPOSÉ ×3 via OPEN_MUL, barre
   *  dorée au HUD). Hors cabrage : armure BAL-A (hit). Les têtes ne MEURENT
   *  PLUS — ni plaie, ni repousse, ni orbe : la MORSURE HYD3 reste (la plongée
   *  BX6 est MORTE — HYD10 ; la descente ph.3 dure) ; une tête trop mordue PENDANT sa
   *  morsure est ÉTOURDIE (hydStunCheck). Les horloges coulent DANS
   *  tickHydra — cabrage et fenêtre SE TAITENT au tir générique (hydBusy). */
  tickHydra(dt, px) {
    const Hd = X11A.hydre;
    const busy = this.openState === 2 || this.hydCabTele > 0; // cabrage OU fenêtre : ni morsure, ni tir
    for (let i = 0; i < this.heads.length; i++) {
      const h = this.heads[i];
      if (h.stunT > 0) h.stunT -= dt;   // HYD4a : l'ÉTOURDISSEMENT compte — la tête PÂLIT au dessin
      if (h.flashT > 0) h.flashT -= dt; // le FLASH BLANC au coup — 1 s
      if (h.alive) {                    // HYD4a : TOUJOURS vrai — les têtes ne MEURENT PLUS (le else est mort)
        // ——— HYD10 : LA PLONGÉE BX6 EST MORTE (c'est elle qui « détachait »
        // les têtes : coule de 44 px, puis SIDEW à ±275 px pendant 3-4 s —
        // même PENDANT le cabrage). GARDE-FOU À CHAQUE FRAME : une tête écartée
        // de PLUS DE headOx + 60 px horizontalement de sa place — SANS mordre
        // (bdx/bdy, HYD3) — RETOURNE DROIT À SA PLACE. Le dressement du cabrage
        // (−20 px) est VERTICAL et vit au dessin : il n'est pas touché.
        if (h.bitePh === 0 && Math.abs(h.ox - (h.home ?? 0)) > Hd.headOx + 60) {
          h.ox = h.home ?? 0; h.oyd = 0;
        }
        // ——— HYD3a : LA MORSDURE (le cœur de la demande — « qu'elle essaie de
        // MANGER mon vaisseau ») — GARDÉE. horloge par tête décalée ; HYD4a :
        // NI cabrage NI fenêtre (busy) — les têtes se DRESSENT au lieu de
        // mordre (HYD10 : plus de submergée). JAMAIS deux têtes en VISÉE
        // à la fois (this.biteAimLock). Zéro allocation : scalaires + pools.
        // HYD9 : le RETOUR (ph. 4) compte MÊME PENDANT le cabrage / la fenêtre —
        // aucune tête ne reste « décrochée » sous le corps pendant que le cœur est nu.
        if (!busy || h.bitePh === 4) { // HYD10 : toute tête LIBRE mord (sw mort)
          const hbs = this.hydHeadBase(i);                 // H3D9 — la base À SA PLACE (socle 3D sous `hyd3d` · repli : sa place 2D)
          const hx0 = hbs.x, hy0 = hbs.y;                  // la tête À SA PLACE (monde)
          const hoxL = hx0 - this.x;                       // son décalage LOCAL au corps (au repli : = h.ox)
          if (h.bitePh === 0) {
            if (this.phase === 'fight') h.biteCd -= dt; // l'entrée se regarde : on mord EN COMBAT
            if (h.biteCd <= 0 && h.stunT <= 0 && !busy) { // HYD4a : ÉTOURDIE — elle NE MORDE PAS (le compte REPREND après) · HYD9 : ni PENDANT le cabrage
              if (this.biteAimLock < 0) {                  // la verrou est LIBRE — elle vise
                h.bitePh = 1; h.biteT = HYD_BITE_AIM;
                this.biteAimLock = i;
                if (this.phaseN >= 2) this.biteAimT0 = this.time; // HYD4c — l'écart de la seconde
                this.biteAim = true;                       // signal → main.js (le son d'annonce)
              } else if (this.phaseN >= 2 && this.biteAim2 < 0
                  && i !== this.biteAimLock                // HYD4c — P2+ : la SECONDE tête vise…
                  && this.time - this.biteAimT0 >= HYD_BITE_GAP2) { // …0,6 s APRÈS — JAMAIS trois
                h.bitePh = 1; h.biteT = HYD_BITE_AIM;
                this.biteAim2 = i;                         // son PROPRE verrou (l'autre tient)
                this.biteAim = true;                       // signal → main.js (le son d'annonce)
              } else h.biteCd = 1.5;                       // les verrous sont pris — elle réessaie
            }
          } else if (h.bitePh === 1) {                     // — VISÉE : le RECUL le long du cou
            h.biteT -= dt;                                 // (le cou se DETEND), la gueule
            const k = 1 - Math.max(0, h.biteT) / HYD_BITE_AIM; // s'ouvre jusqu'à 0,8 rad et les
            h.bov = HYD_BITE_OPEN * k;                     // yeux virent au rouge (au dessin).
            let ux = hoxL - hoxL * 0.7, uy = hy0 - this.y + this.t.h * 0.16; // le SENS du cou (racine → tête, MÊME repère — H3D9 : base = son socle)
            const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
            const sx = Number.isFinite(this.px) ? this.px : px;               // le vaisseau…
            const sy = Number.isFinite(this.py) ? this.py : 760;              // …qu'ELLE SUIT
            h.hyAx = sx - this.x; h.hyAy = sy - this.y;    // le point visé COURANT (local)
            let fx = sx - (hx0 + h.bdx), fy = sy - (hy0 + h.bdy); // un LEAN vers lui (≤ 10 px)
            const fl = Math.hypot(fx, fy) || 1;
            h.bdx = -ux * HYD_BITE_RECUL * k + (fx / fl) * Math.min(10, fl * 0.05) * k;
            h.bdy = -uy * HYD_BITE_RECUL * k + (fy / fl) * Math.min(10, fl * 0.05) * k;
            if (h.biteT <= 0) {                            // — LE POINT EST VERROUILLÉ : FRAPPE
              const ax = hx0 + h.bdx, ay = hy0 + h.bdy;
              let dx2 = sx - ax, dy2 = sy - ay;            // en LIGNE DROITE vers lui…
              const dl = Math.hypot(dx2, dy2) || 1; dx2 /= dl; dy2 /= dl;
              const dd = Math.min(dl, h.small ? HYD_BITE_REACH_S : HYD_BITE_REACH); // portée bornée
              h.brx = h.bdx; h.bry = h.bdy;                // le départ : le recul de la visée…
              h.bex = dx2 * dd; h.bey = dy2 * dd;          // …l'about : vers le point verrouillé
              h.bitePh = 2; h.biteT = HYD_BITE_HIT;
              if (this.biteAimLock === i) this.biteAimLock = -1; // HYD4c — SON verrou part…
              if (this.biteAim2 === i) this.biteAim2 = -1;       // …une autre tête PEUT viser
              h.btrN = 0; h.btrT = HYD_BITE_HIT / 4;       // la traînée : échantillons poolés
            }
          } else if (h.bitePh === 2) {                     // — FRAPPE : la charge, gueule ouverte
            h.biteT -= dt;
            const t = 1 - Math.max(0, h.biteT) / HYD_BITE_HIT;
            const e = t * t;                               // la PLAQUE : elle ACCÉLÈRE vers sa proie
            h.bdx = h.brx + (h.bex - h.brx) * e;
            h.bdy = h.bry + (h.bey - h.bry) * e;
            h.bov = HYD_BITE_OPEN;                         // 0,8 rad — jusqu'au CLAQUEMENT
            if (h.btrN < 3) {                              // l'échantillon de traînée (poolé)
              h.btrT -= dt;
              if (h.btrT <= 0) { h.btrX[h.btrN] = h.bdx; h.btrY[h.btrN] = h.bdy; h.btrN++; h.btrT = HYD_BITE_HIT / 3.5; }
            }
            if (h.biteT <= 0) {                            // À L'ARRIVÉE : la gueule CLAQUE
              h.bitePh = 3; h.biteT = HYD_BITE_HOLD;
              h.snapT = HYD_BITE_SNAP;                     // 0,8 → 0 rad en 0,08 s (au dessin)
              this.biteSnap = true;                        // signal → main.js (son + secousse)
              vfxPlay('impact-burst', hx0 + h.bdx, hy0 + h.bdy, // HYD11c — la position MONDE de la gueule au CLAQUEMENT (base + bdx/bdy, cf. ci-dessus)
                { dur: 0.3, scale: 0.6, tint: '#7dff4a', additive: true });
              this.fxHit = Math.max(this.fxHit, 1);         // le jus DU CLAQUEMENT — main.js paie et remet à 0
            }
          } else if (h.bitePh === 3) {                     // — TENUE : gueule refermée, tête EXPOSÉE
            if (h.snapT > 0) { h.snapT -= dt; h.bov = HYD_BITE_OPEN * Math.max(0, h.snapT) / HYD_BITE_SNAP; }
            else h.bov = 0;
            if ((h.biteT -= dt) <= 0) {                    // — RETOUR glissé à sa place
              h.bitePh = 4; h.biteT = HYD_BITE_BACK;
              h.brx = h.bdx; h.bry = h.bdy;
            }
          } else {                                         // 4 — RETOUR : la tête REVIENNENT…
            h.biteT -= dt;
            const t = 1 - Math.max(0, h.biteT) / HYD_BITE_BACK;
            const e = t * t * (3 - 2 * t);                 //…en glissant, gueule refermée
            h.bdx = h.brx * (1 - e); h.bdy = h.bry * (1 - e);
            if (h.biteT <= 0) {
              h.bitePh = 0; h.bdx = 0; h.bdy = 0; h.bov = 0;
              h.bnk = 0; // HYD4a : le tank de l'étourdissement retombe AVEC la morsure
              const c = HYD_BITE_CD[this.phaseN >= 3 ? 2 : this.phaseN === 2 ? 1 : 0];
              h.biteCd = c[0] + Math.random() * (c[1] - c[0]); // 5-8 s · 4-6 s · 3-4 s — décalées
            }
          }
          // HYD9 — GARDE-FOU : la tête ne peut JAMAIS être plus loin que son cou.
          // |b| au-delà de la portée max prévue (+20 %) → BORNÉ (le vecteur est
          // RESCALÉ — la tête reste sur son cou, quelle que soit la trajectoire).
          const hydMB = (h.small ? HYD_BITE_REACH_S : HYD_BITE_REACH) * 1.2;
          const hydBL = Math.hypot(h.bdx, h.bdy);
          if (hydBL > hydMB) { const hydKb = hydMB / hydBL; h.bdx *= hydKb; h.bdy *= hydKb; }
        }
        // ——— HYD3a : L'EXPOSITION POUR main.js (le pool `bites` — réécrit,
        // jamais realloc) : FRAPPE + TENUE = la tête mord / EST MORDANTE.
        const hb = this.bites[i];
        const exposed = h.bitePh === 2 || h.bitePh === 3;
        hb.on = exposed;
        hb.phase = h.bitePh;                               // 1 VISÉE · 2 FRAPPE · 3 TENUE (0/4 : repos)
        hb.r = h.small ? Hd.headR * 0.7 : Hd.headR;
        if (exposed) { // le CENTRE DE LA GUEULE — repère de la tête TOURNÉ par l'angle du cou
          const hbx = this.hydHeadBase(i);                 // H3D11 — la base À SA PLACE (hx0/hy0 vivaient DANS le bloc morsure : hors de portée ici)
          const hoxL = hbx.x - this.x;                     // son décalage LOCAL au corps (cf. H3D9 — idem que dans le bloc morsure)
          const oyL = hbx.y + h.bdy;                       // H3D9 — la BASE (hbx.y) + le déplacement courant
          // HYD9 — MÊME règle que drawHydra : la racine SUIT la tête. Tête SOUS
          // le corps (nYb > nYr) → la racine se pose sur son BORD BAS dans sa
          // direction (nay = +0,28·h · nax = ox×0,5) ; sinon : la racine actuelle.
          const nYb = oyL + (h.small ? 8 : 13);        // l'insertion du cou (monde)
          const nYr = this.y - this.t.h * 0.16;        // la racine DU CORPS
          const nAx = (hoxL + h.bdx) - hoxL * (nYb > nYr ? 0.5 : 0.7); // le SENS du cou (racine → tête — H3D9 : base = son socle)
          const rotB = Math.atan2(nYb - (nYb > nYr ? this.y + this.t.h * 0.28 : nYr), nAx) + Math.PI / 2;
          hb.x = hbx.x + h.bdx + 26 * Math.sin(rotB);      // H3D11 — la base locale (hbx.x), hx0 hors de portée
          hb.y = oyL - 26 * Math.cos(rotB);
        }
        // HYD4a : MORT — les orbes PAR TÊTE sont supprimées ; le jeu se lit
        // DANS LA RÈGLE (le cabrage, plus bas dans ce tick).
      } // HYD4a : plus de « else » — la tête ne MEURT JAMAIS (ni plaie, ni repousse)
    }
    this.headsAlive = 3; // HYD4a : les têtes ne meurent plus — le corps est armuré toute la partie (BAL-A)
    // ——— HYD4a : LA RÈGLE — « frappe le cœur quand l'Hydre se CABRE ».
    // hydCabT est L'HORLOGE DU CABRAGE : elle compte vers Hd.cabT (P1 7 ·
    // P2 6,5 · P3 6) ; à zéro le TÉLÉGRAPHE NAÎT (Hd.cabTele s : les 3 têtes se
    // DRESSENT — au dessin), puis LA FENÊTRE (Hd.cabOpen s : openState = 2 —
    // le cœur toxique EXPOSÉ ×3 via OPEN_MUL ; openT lit la barre dorée au
    // HUD). openState À LA MAIN (école tickPrisme/tickEclipse) ; le signal
    // hydCabPing au DÉBUT du cabrage est payé côté main.js. Zéro allocation.
    if (this.phase === 'fight') {
      if (this.hydCabTele > 0) {              // ——— LE TÉLÉGRAPHE : les têtes se DRESSENT…
        this.hydCabTele -= dt;
        if (this.hydCabTele <= 0) {           // …LE CABRAGE EST LÀ : le cœur À NU
          this.openState = 2;                 //   ×3 via OPEN_MUL (hit) — armure levée (armorOn)
          this.openT = Hd.cabOpen;            //   2,0 s — la durée se lit au HUD (barre dorée)
        }
      } else if (this.openState === 2) {      // LA FENÊTRE DURE — openT compte ICI (À LA MAIN)
        if ((this.openT -= dt) <= 0) {
          this.openState = 0;                 //   armure BAL-A : le cycle recommence
          this.openN++;                       //   journal X26 : un cabrage ACCOMPLI
          this.hydAtT = HYD_AT_BACK;          //   HYD6 — après CHAQUE fenêtre : la 1ʳᵉ attaque est due 1 s plus tard
          this.hydCabT = Hd.cabT[this.phaseN - 1] || Hd.cabT[0]; // la prochaine est horodatée
        }
      } else {                                // AU REPOS : l'horloge compte…
        this.hydCabT -= dt;
        if (this.hydCabT <= 0) {
          this.hydCabT = Hd.cabT[this.phaseN - 1] || Hd.cabT[0]; // une MANQUÉE ne s'accumule pas
          this.hydCabTele = Hd.cabTele;       //   le CABRAGE NAÎT : les têtes vont se DRESSER
          // HYD9 — TOUTE morsure en cours PASSE IMMÉDIATEMENT EN RETOUR (0,3 s) :
          // les 3 têtes se DRESSENT ENSEMBLE — plus aucune tête « décrochée » sous
          // le corps pendant que le cœur est exposé. (Le retour compte MÊME busy —
          // plus haut dans tickHydra.) Les verrous de visée PARTENT avec elle.
          for (let i = 0; i < this.heads.length; i++) {
            const h2 = this.heads[i];
            if (h2.alive && h2.bitePh >= 1) {          // 1 VISÉE · 2 FRAPPE · 3 TENUE (4 : déjà en retour)
              if (h2.bitePh !== 4) { h2.brx = h2.bdx; h2.bry = h2.bdy; } // son point de DÉPART vers sa place
              if (this.biteAimLock === i) this.biteAimLock = -1; // HYD9 : le verrou de visée MEURT avec la morsure…
              if (this.biteAim2 === i) this.biteAim2 = -1;       // …une autre tête PEUT viser après le cabrage
              h2.bitePh = 4; h2.biteT = Math.min(h2.biteT, HYD_BITE_BACK_CAB);
            }
          }
          this.hydCabPing = true;             //   signal → main.js : « ELLE SE CABRE ! » (il PAIE)
        }
      }
    }
    // ——— HYD4b : CRACHATS & NUAGE DE GAZ (étape 2/3). L'horloge des créneaux
    // compte AU REPOS ET PENDANT LES MORSURES (seule l'occupe hydBusy la gèle)
    // — HYD6 : une tête qui mord ne retarde que le DÉMARRAGE, jamais le compte
    // (le créneau DÛ part dès la fin) ; les machines armées COUENT leur course.
    // Les flaques et les globes coulent TOUJOURS (ils vivent leur vie).
    if (this.phase === 'fight') this.hydAtk(dt);
    if (this.phase === 'fight' && this.phaseN >= 3) this.hydP3Tick(dt); // HYD4c — les DEUX horloges P3
    if (this.hydCrSt > 0) this.hydCrTick(dt);
    if (this.hydCrFT > 0) this.hydCrFT = Math.max(0, this.hydCrFT - dt); // H3D6 — LE TIR compte SA course (le sprite crache jusqu'à la frame 7)
    if (this.hydGazSt > 0) this.hydGazTick(dt);
    if (this.hydSvSt > 0) this.hydSvTick(dt);   // HYD4c — la SALVE coule SA course…
    if (this.hydBwSt > 0) this.hydBwTick(dt);    // …et le GROS SOUFFLE la sienne (ECL8)
    this.hydPoiTick(dt);
    // ——— BX6 : PHASE 3 (la surprise) — le corps DESCEND vers l'arène du
    // joueur : un danger NOUVEAU SOUS lui (le dessin et subHit lisent this.y).
    if (this.phaseN >= 3 && this.hyDrop && this.y < this.hyDrop)
      this.y = Math.min(this.hyDrop, this.y + Hd.dropV * dt);
    // X11a : la visée du PILOTE AUTOMATIQUE — il se place sous LA tête qui
    // mord encore (celle du centre d'abord), jamais dans le vide du corps.
    // HYD4a : les têtes ne meurent plus — une tête est TOUJOURS là ; le bloc
    // « vise les PLAIES » (X16m) est MORT avec la plaie.
    this.aimOff = 0;
    for (let k = 0; k < HYDRA_AIM_ORD.length; k++) {
      const h = this.heads[HYDRA_AIM_ORD[k]];
      if (h.alive) { this.aimOff = this.hydHeadBase(HYDRA_AIM_ORD[k]).x - this.x; break; } // HYD10 : toute tête est une cible · H3D9 : son socle 3D
    }
  }

  /** HYD4a — L'HYDRE EST OCCUPÉE : vrai si AUCUNE attaque ne doit DÉMARRER —
   *  pendant le CABRAGE (son télégraphe) ou sa FENÊTRE (openState = 2). Ses
   *  têtes ne mordent pas non plus (tickHydra — busy) et le tir générique se
   *  tait (update). École prBusyOk/eclBusy : les étapes 2-3 garderont LEUR
   *  porte avec ça — le joueur frappe TRANQUILLE pendant l'annonce. */
  hydBusy() { return this.openState === 2 || this.hydCabTele > 0; }

  /** HYD4a — RÈGLE CHI8 : libère TOUTES les entrées dangers de l'Hydre —
   *  appelé à CHAQUE changement de phase (hydraOnPhase), À LA MORT (hit/book)
   *  et hors combat. Sa morsure HYD3 n'en pose AUCUNE ; HYD4b : les CRACHATS
   *  (flaques 'disc', famille own = 8) et le NUAGE DE GAZ (son onde + sa
   *  machine) se libèrent ICI aussi — école eclRelAll/prRelAll. `on = false,
   *  own = 0` : chaque case respire. Zéro allocation. */
  hydRelAll() {
    for (let i = 0; i < this.dangers.length; i++) {
      const d = this.dangers[i];
      if (d.on && d.own === 8) { d.on = false; d.own = 0; }
    }
    // HYD4b — les flaques RENDENT leurs cases, l'onde du nuage SE TAIT et les
    // MACHINES repartent NETTES : le scheduleur re-date son créneau (une tête
    // en armement referme sa gueule — si elle ne mord pas déjà).
    for (let k = 0; k < this.hydPoi.length; k++) { const f = this.hydPoi[k]; f.on = false; f.di = -1; }
    this.hydRelGaz();
    if (this.hydCrH >= 0) { const h = this.heads[this.hydCrH]; if (h.bitePh === 0) h.bov = 0; }
    this.hydCrSt = 0; this.hydCrT = 0; this.hydCrH = -1;
    this.hydCrFT = 0;                     // H3D6 — le TIR est ANNUÉ avec la machine
    this.hydGazSt = 0; this.hydGazT = 0;
    // HYD4c — SALVE et GROS SOUFFLE repartent NETS : TOUTES les gueules qui
    // s'ouvraient ferment (si elles ne mordent pas), le cône 'cone' est déjà
    // libéré par la boucle own = 8, et les DEUX horloges P3 se re-datent.
    for (let i = 0; i < this.heads.length; i++) { const h = this.heads[i];
      if (h.bitePh === 0) h.bov = 0; }
    this.hydSvSt = 0; this.hydSvT = 0;
    this.hydBwSt = 0; this.hydBwT = 0; this.hydBwI = -1;
    this.biteAimLock = -1; this.biteAim2 = -1;             // les verrous de morsure ALSO reprennent NETS
    this.hydAtT = this.phaseN >= 2 ? HYD_AT_CAD[1] : HYD_AT_CAD[0];
    this.hydSvCd = HYD_SV_CAD; this.hydBwCd = HYD_BW_CD;  // les horloges P3 sont re-datées
  }

  /** HYD4b — LE SCHEDULEUR DES CRÉNEAUX (école prismAtk/eclScheduleur) : AU
   *  REPOS, une attaque toutes les HYD_AT_CAD s (P1 3,4 · P2+ 3) — JAMAIS
   *  pendant le cabrage ou sa fenêtre (hydBusy). L'ALTERNANCE crachats ⇄ nuage
   *  (`hydFlip`) ; HYD6 : le compte TOURNE AU REPOS ET PENDANT LES MORSURES —
   *  une tête qui mord (bitePh 1-3) ou le PROCHAIN cabrage (ECL7) n'empêche
   *  que de DÉMARRER : le créneau RESTE DÛ et part dès qu'ils sont finis. Une
   *  machine en cours le gèle toujours, et une MANQUÉE ne s'accumule pas.
   *  Zéro allocation. */
  hydAtk(dt) {
    if (this.hydCrSt !== 0 || this.hydGazSt !== 0) return; // une machine tourne : RIEN ne démarre
    if (this.phaseN >= 3 && (this.hydSvSt !== 0 || this.hydBwSt !== 0)) return; // HYD4c — salve/souffle : le créneau ATTEND
    if (this.hydBusy()) return;                             // cabrage OU fenêtre — le joueur frappe TRANQUILLE
    this.hydAtT -= dt;                                      // HYD6 — LE COMPTE TOUJOURS, MÊME PENDANT UNE MORSURE : le créneau RESTE DÛ
    if (this.hydAtT > 0) return;
    for (let i = 0; i < this.heads.length; i++) { const h = this.heads[i];
      if (h.bitePh >= 1 && h.bitePh <= 3) return; }         // une tête MORDE : RIEN ne DÉMARRE — le créneau DÛ part dès la fin
    if (this.hydCabT <= Math.max(HYD_CR_ARM, HYD_GAZ_ANN)) return; // ECL7 — le PROCHAIN cabrage tomberait avant la fin : RIEN ne DÉMARRE, le compte continue
    this.hydAtT = this.phaseN >= 2 ? HYD_AT_CAD[1] : HYD_AT_CAD[0]; // le prochain créneau est horodaté
    if (this.hydFlip) {                                     // ——— NUAGE DE GAZ : le corps GONFLE…
      this.hydFlip = false;
      this.hydGazSt = 1; this.hydGazT = HYD_GAZ_ANN;
    } else {                                                // ——— CRACHATS : une tête S'ARME…
      this.hydFlip = true;
      this.hydCrack();
    }
  }

  /** HYD4b — CRACHATS, L'ARMEMENT NAÎT : LA tête est tirée AU HASARD —
   *  JAMAIS étourdie (départ aléatoire puis l'ordre : la leçon tourne). Sa
   *  gueule va S'OUVRRE (h.bov — hydCrTick) et le charge-glow du kit TEINTE
   *  vert '#7dff4a' la CHARGE (école chiArmFx — joué UNE FOIS). Toutes les
   *  têtes étourdies : le créneau est MANQUÉ (l'horloge a déjà repartu). */
  hydCrack() {
    let pick = -1;
    const o = (Math.random() * this.heads.length) | 0;      // le départ AU HASARD…
    for (let k = 0; k < this.heads.length; k++) {           // …puis l'ordre : la 1ʳᵉ PAS étourdie
      const i = (o + k) % this.heads.length;
      if (this.heads[i].stunT <= 0) { pick = i; break; }
    }
    if (pick < 0) return;
    this.hydCrSt = 1; this.hydCrT = HYD_CR_ARM; this.hydCrH = pick;
    const hbs = this.hydHeadBase(pick);                     // H3D9 — la base de SA tête (socle 3D sous `hyd3d`)…
    vfxPlay('charge-glow', hbs.x, hbs.y,                    // …la lueur VERTE de sa gueule PART DE LÀ
      { dur: HYD_CR_ARM, s0: 0.45, scale: 1.9, tint: HYD_CR_COL, additive: true });
  }

  /** HYD4b — L'ARMEMENT compte (HYD_CR_ARM s) : la gueule S'OUVRE (h.bov — le
   *  dessin LA LIT, cabG) puis LE CRACHAT NAÎT : un ÉVENTAIL de HYD_GLOB_N
   *  globes LENTS (HYD_GLOB_V px/s, ± HYD_FAN_A rad AUTOUR de la visée vers
   *  le vaisseau) — tirs pushSigAt taggués fx 'ralenti', référencés dans
   *  hydGlob pour LEUR flaque au sol (hydPoiTick). La gueule se referme. */
  hydCrTick(dt) {
    this.hydCrT -= dt;
    const h = this.heads[this.hydCrH];
    if (h.bitePh === 0) h.bov = HYD_BITE_OPEN * Math.min(1, 1 - Math.max(0, this.hydCrT) / HYD_CR_ARM);
    if (this.hydCrT > 0) return;
    // ——— LE CRACHAT : le CENTRE DE LA GUEULE… H3D6 : EN RENDU 3D il se LIT
    // dans mouth_per_frame de l'état 'crachat' À LA FRAME COURANTE du sprite —
    // tête 2D i (0 gauche · 1 centre · 2 droite) ↔ mouth1 / mouth0 / mouth2 ;
    // cellule → monde : décalage depuis bodyCenter × HYD3D_SCALE. Sans drapeau,
    // planche ou ancres : le REPLI 2D actuel (le pool `bites`) tient.
    let mo = null;                                                     // l'ancre 3D de la GUEULE…
    if (HYD3D && vfxReady('hydre-crachat') && HYD3D_CR.mf) {
      const el = HYD_CR_ARM - Math.max(0, this.hydCrT);               // écoulé (ici : HYD_CR_ARM — l'armement EST fini)
      const fr = HYD3D_CR.mf[Math.min(7, ((el / (HYD_CR_ARM + HYD_CR_FIRE)) * 8) | 0)];
      if (fr) mo = this.hydCrH === 2 ? fr.mouth2 : this.hydCrH === 0 ? fr.mouth1 : fr.mouth0;
    }
    let mx, my;                                                        // le point de NAISSANCE des globes…
    if (mo) {                                                          // cellule → MONDE : bodyCenter posé sur (this.x, this.y)…
      mx = this.x + (mo[0] - HYD3D_ANCHOR.bcx) * HYD3D_SCALE;          // …décalage ANCRE × échelle
      my = this.y + (mo[1] - HYD3D_ANCHOR.bcy) * HYD3D_SCALE;
    } else {                                                           // le REPLI 2D — COMME dans tickHydra (le pool `bites`)…
      const hbs = this.hydHeadBase(this.hydCrH);                       // …MAIS H3D9 : la base de SA tête (socle 3D sous `hyd3d`)
      const hoxL = hbs.x - this.x;
      const oyL = hbs.y + h.bdy;
      const rotB = Math.atan2(oyL + (h.small ? 8 : 13) - (this.y - this.t.h * 0.16),
        (hoxL + h.bdx) - hoxL * 0.7) + Math.PI / 2;
      mx = hbs.x + h.bdx + 26 * Math.sin(rotB);
      my = oyL - 26 * Math.cos(rotB);
    }
    const sx = Number.isFinite(this.px) ? this.px : 0;      // le vaisseau…
    const sy = Number.isFinite(this.py) ? this.py : 760;    // …la VISÉE des globes
    const a0 = Math.atan2(sy - my, sx - mx);
    for (let k = 0; k < HYD_GLOB_N; k++) {                  // l'ÉVENTAIL : ±HYD_FAN_A répartis
      const a = a0 + ((k - (HYD_GLOB_N - 1) / 2) * HYD_FAN_A * 2) / (HYD_GLOB_N - 1);
      const b = this.pushSigAt(mx, my, a, HYD_GLOB_V, HYD_GLOB_SZ, 'ralenti');
      b.hyd = 1;                                            // LE TAG : sa flaque au sol (hydPoiTick)
      this.hydGlob[k] = b;                                  // référencés — lus, JAMAIS realloc
    }
    this.fxHit = Math.max(this.fxHit, 1);                   // le jus DU CRACHAT (main.js paie)
    if (h.bitePh === 0) h.bov = 0;                          // la gueule se REFERME
    this.hydCrSt = 0; this.hydCrT = 0; this.hydCrH = -1;
    this.hydCrFT = HYD_CR_FIRE;                             // H3D6 — LE TIR : le sprite CRACHE 0,3 s DE PLUS (frames → 7)
  }

  /** HYD4b — L'ANNONCE DU NUAGE DE GAZ compte (HYD_GAZ_ANN s : le corps
   *  GONFLE, bulles vertes — au dessin) puis L'ONDE NAÎT : pushRing (HYD_GAZ_V
   *  px/s, rMax H × HYD_GAZ_RW, w HYD_GAZ_W, LÉTALE, graze HYD_GAZ_GRAZE, fx
   *  'ralenti'). Son dessin — shockwave-ring TEINTE '#5ad63e' en 'lighter' +
   *  le voile vert dans l'anneau — vit dans drawBossRings (école CHI11/ECL2).
   *  L'annonce du corps EST l'annonce : pushRing part SANS pointillés. */
  hydGazTick(dt) {
    this.hydGazT -= dt;
    if (this.hydGazT > 0) return;
    // H3D8 — en rendu 3D l'ONDE du nuage part TOUJOURS DU CORPS (this.x,
    // this.y) — PAS des gueules : states.gaz.mouth_per_frame (HYD3D_GAZ) est
    // chargé UNE FOIS pour l'état 'gaz' (école H3D7 — arm), comme en 2D.
    this.hydGazR = this.pushRing(this.x, this.y, HYD_GAZ_V, H * HYD_GAZ_RW, HYD_GAZ_W, 'ralenti', true, HYD_GAZ_GRAZE, 0);
    this.fxHit = Math.max(this.fxHit, 1);                   // le jus de l'onde (main.js paie)
    this.hydGazSt = 0; this.hydGazT = 0;
  }

  /** HYD4c — LES DEUX HORLOGES P3 (SALVE 8 s · GROS SOUFFLE 9 s — au MAXIMA).
   *  Elles ne comptent QU'AU REPOS : aucune machine ne tourne (crachats, gaz,
   *  salve, souffle), ni hydBusy. HYD6 : une tête qui mord ne gèle PLUS le
   *  compte — elle n'empêche que de DÉMARRER : les horloges coulent, et dès
   *  qu'elle est libre l'attaque part. ECL7 : RIEN ne démarre si le PROCHAIN
   *  cabrage tombe avant sa fin (le compte continue). Quand les deux sont
   *  prêtes : la SALVE prend le créneau (la légère — le gros coup attend son
   *  tour : ECL8, UN seul gros coup À LA FOIS). Zéro allocation. */
  hydP3Tick(dt) {
    if (this.hydSvSt !== 0 || this.hydBwSt !== 0 || this.hydCrSt !== 0 || this.hydGazSt !== 0) return;
    if (this.hydBusy()) return;                             // cabrage OU fenêtre — le joueur frappe TRANQUILLE
    if (this.hydSvCd > 0) this.hydSvCd -= dt;               // HYD6 — LE COMPTE TOUJOURS…
    if (this.hydBwCd > 0) this.hydBwCd -= dt;               // …MÊME PENDANT UNE MORSURE : l'attaque partira dès qu'elle est libre
    for (let i = 0; i < this.heads.length; i++) { const h = this.heads[i];
      if (h.bitePh >= 1 && h.bitePh <= 3) return; }         // une tête MORDE : RIEN ne DÉMARRE — les créneaux DÛS partent dès la fin
    if (this.hydSvCd <= 0 && this.hydCabT > HYD_SV_ANN) {  // ——— LA SALVE : les TROIS gueules SE CHARGENT…
      this.hydSvCd = HYD_SV_CAD;                            //   (une MANQUÉE ne s'accumule pas)
      this.hydSvSt = 1; this.hydSvT = HYD_SV_ANN;
      for (let i = 0; i < this.heads.length; i++) { const hbs = this.hydHeadBase(i); // H3D9 — la base de CHAQUE tête (socle 3D sous `hyd3d`)
        vfxPlay('charge-glow', hbs.x, hbs.y,
          { dur: HYD_SV_ANN, s0: 0.45, scale: 1.9, tint: HYD_CR_COL, additive: true });
      }
      return;
    }
    if (this.hydBwCd <= 0 && this.hydCabT > HYD_BW_ARM + HYD_BW_T) { // ——— LE GROS SOUFFLE : la tête CENTRALE s'ARME (ECL7)
      this.hydBwCd = HYD_BW_CD;
      this.hydBwSt = 1; this.hydBwT = HYD_BW_ARM;
      const hbs = this.hydHeadBase(1);                      // H3D9 — la base du centre (socle 3D sous `hyd3d`)
      vfxPlay('charge-glow', hbs.x, hbs.y,
        { dur: HYD_BW_ARM, s0: 0.5, scale: 2.6, tint: HYD_CR_COL, additive: true });
    }
  }

  /** HYD4c — LA SALVE compte son ANNONCE (HYD_SV_ANN s : les TROIS gueules
   *  S'OUVRENT — h.bov monte, le charge-glow vert du démarrage les ILUMINE)
   *  puis crache ENSEMBLE : chaque tête évente HYD_SV_N globes AUTOUR de SA
   *  visée vers le vaisseau — même école que les crachats (pushSigAt 'ralenti',
   *  tag b.hyd, créneaux HYD_SV_SLOT+ de hydGlob). Les gueules se referment.
   *  Zéro allocation. */
  hydSvTick(dt) {
    this.hydSvT -= dt;
    const k = Math.min(1, 1 - Math.max(0, this.hydSvT) / HYD_SV_ANN);
    for (let i = 0; i < this.heads.length; i++) { const h = this.heads[i];
      if (h.bitePh === 0) h.bov = HYD_BITE_OPEN * k;        // les gueules s'ouvrent — ça SE LIT
    }
    if (this.hydSvT > 0) return;
    const sx = Number.isFinite(this.px) ? this.px : 0;      // le vaisseau…
    const sy = Number.isFinite(this.py) ? this.py : 760;    // …la VISÉE des globes
    for (let i = 0; i < this.heads.length; i++) {           // les TROIS têtes ENSEMBLE
      const h = this.heads[i];                              // le CENTRE DE LA GUEULE — MÊME formule que `bites`…
      const hbs = this.hydHeadBase(i);                      // …MAIS H3D9 : la base de SA tête (socle 3D sous `hyd3d`)
      const hoxL = hbs.x - this.x;
      const oyL = hbs.y + h.bdy;
      const rotB = Math.atan2(oyL + (h.small ? 8 : 13) - (this.y - this.t.h * 0.16),
        (hoxL + h.bdx) - hoxL * 0.7) + Math.PI / 2;
      const mx = hbs.x + h.bdx + 26 * Math.sin(rotB);
      const my = oyL - 26 * Math.cos(rotB);
      const a0 = Math.atan2(sy - my, sx - mx);              // SA visée — chaque tête VISE SON OWN
      for (let q = 0; q < HYD_SV_N; q++) {                  // l'ÉVENTAIL de cette tête : ±HYD_SV_FAN répartis
        const a = a0 + ((q - (HYD_SV_N - 1) / 2) * HYD_SV_FAN * 2) / (HYD_SV_N - 1);
        const b = this.pushSigAt(mx, my, a, HYD_GLOB_V, HYD_GLOB_SZ, 'ralenti');
        b.hyd = 1;                                          // LE TAG : sa flaque au sol (hydPoiTick)
        this.hydGlob[HYD_SV_SLOT + i * HYD_SV_N + q] = b;   // référencés — lus, JAMAIS realloc
      }
    }
    this.fxHit = Math.max(this.fxHit, 1);                   // le jus DE LA SALVE (main.js paie)
    for (let i = 0; i < this.heads.length; i++) { const h = this.heads[i];
      if (h.bitePh === 0) h.bov = 0; }                      // les gueules se REFERMENT
    this.hydSvSt = 0; this.hydSvT = 0;
  }

  /** HYD4c — LE GROS SOUFFLE (ECL8 : UN seul gros coup À LA FOIS). La tête
   *  CENTRALE s'ARME HYD_BW_ARM s : sa gueule S'OUVRE (h.bov — le dessin le lit,
   *  la lueur verte GROSSE), sa visée SUIT le vaisseau puis SE FIGE HYD_BW_LOCK s
   *  avant. Puis LE CÔNE toxique mord HYD_BW_T s — la entrée 'cone' (famille
   *  own = 8 : hydRelAll la libère — CHI8) avec l'ang FIGÉ, spread HYD_BW_A,
   *  len HYD_BW_LEN — fxHit = 2 (GROS COUP → zoom + aberration). À la fin :
   *  DEUX flaques au BOUT DU CÔNE (l'école du Lion — ECL6 : hydPoiAdd réserve SA
   *  case IMMÉDIATEMENT, même en boucle). Zéro allocation. */
  hydBwTick(dt) {
    this.hydBwT -= dt;
    const h = this.heads[1];                                // la tête CENTRALE — HYDRA_AIM_ORD
    if (this.hydBwSt === 1) {                               // ——— L'ARMEMENT : gueule qui charge…
      if (h.bitePh === 0) h.bov = HYD_BITE_OPEN * Math.min(1, 1 - Math.max(0, this.hydBwT) / HYD_BW_ARM);
      if (this.hydBwT > HYD_BW_LOCK) {                      // …la visée SUIT le vaisseau…
        const hbs = this.hydHeadBase(1);                    // H3D9 — la base du centre (socle 3D sous `hyd3d`)
        const hoxL = hbs.x - this.x;
        const oyL = hbs.y + h.bdy;
        const rotB = Math.atan2(oyL + (h.small ? 8 : 13) - (this.y - this.t.h * 0.16),
          (hoxL + h.bdx) - hoxL * 0.7) + Math.PI / 2;
        const sx = Number.isFinite(this.px) ? this.px : 0;
        const sy = Number.isFinite(this.py) ? this.py : 760;
        this.hydBwA = Math.atan2(sy - (oyL - 26 * Math.cos(rotB)),
          sx - (hbs.x + h.bdx + 26 * Math.sin(rotB)));
      } // …puis ELLE SE FIGE : ce dernier bit est dans this.hydBwA (école CHI_FIX)
      if (this.hydBwT > 0) return;
      // ——— LE CÔNE TOXIQUE NAÎT : la entrée 'cone' mord (famille own = 8 — CHI8)
      const di = this.dangerFree(8);                        // −1 : pool plein — le souffle vit SANS morsure
      this.hydBwI = di;
      if (di >= 0) { const d = this.dangers[di];
        d.on = true; d.own = 8; d.kind = 'cone';            // ECL6 — la case est RÉSERVÉE À LA NAISSANCE
        d.spread = HYD_BW_A; d.len = HYD_BW_LEN;            // la forme EXACTE (contrat FX3)
        d.fx = 'ralenti'; d.lethal = true; d.graze = HYD_BW_GRAZE;
        this.hydBwPut(d); }                                 // x,y = la gueule — monde RECORDE aussi
      else this.hydBwPut(null);                             // (les flaques du bout lisent ce monde)
      this.fxHit = Math.max(this.fxHit, 2);                 // GROS COUP — le zoom + l'aberration
      this.hydBwSt = 2; this.hydBwT = HYD_BW_T;
      return;
    }
    // ——— LE CÔNE MORD : sa entrée suit la GUEULE (l'ang reste FIGÉ) ; au bout,
    // DEUX flaques AU BOUT DU CÔNE (l'école des flaques de feu du Lion).
    const d = this.hydBwI >= 0 ? this.dangers[this.hydBwI] : null;
    if (!d || d.own !== 8) this.hydBwPut(null);             // (sa case a été prise — la gueule quand même)
    else this.hydBwPut(d);                                  // x,y = la gueule, ang FIGÉ
    if (this.hydBwT > 0) return;
    if (d && d.own === 8) { d.on = false; d.own = 0; }      // CHI8 — l'entrée REND sa case
    const ex = this.hydBwMX + Math.cos(this.hydBwA) * HYD_BW_LEN;  // le BOUT DU CÔNE…
    const ey = this.hydBwMY + Math.sin(this.hydBwA) * HYD_BW_LEN;
    const ox2 = -Math.sin(this.hydBwA) * 62, oy2 = Math.cos(this.hydBwA) * 62; // ±perpendiculaire
    this.hydPoiAdd(ex + ox2, ey + oy2);                        // ECL6 : SA case est réservée À LA NAISSANCE…
    this.hydPoiAdd(ex - ox2, ey - oy2);                        // …même en boucle (chiFlaque le dit)
    if (h.bitePh === 0) h.bov = 0;                          // la gueule se referme
    this.hydBwI = -1; this.hydBwSt = 0; this.hydBwT = 0;
  }

  /** HYD4c — place la entrée 'cone' SUR LA GUEULE de la tête centrale (MÊME
   *  formule que le pool `bites`) et RECORDE son monde dans this.hydBwMX/MY —
   *  les deux flaques du bout et le dessin le lisent. `d` peut être null (pool
   *  plein — on recorde quand même). Zéro allocation. */
  hydBwPut(d) {
    const h = this.heads[1];
    // H3D7 — en rendu 3D l'ORIGINE du cône (l'entrée 'cone' x,y ET le dessin
    // toxic-breath, qui lisent hydBwMX/MY) EST L'ANCRE mouth0 (tête centrale)
    // de la frame courante du sprite — état 'souffle_loop', BOUCLE 12 i/s (la
    // MÊME frame que celle dessinée par drawHydra3D) ; cellule → monde :
    // décalage depuis bodyCenter × HYD3D_SCALE (école H3D6 crachat). Sans
    // drapeau, planche ou ancres : le REPLI 2D actuel (pool `bites`) tient.
    let mo = null;                                                     // l'ancre 3D de la GUEULE…
    if (HYD3D && vfxReady('hydre-souffle_loop') && HYD3D_BW.loop) {
      const fr = HYD3D_BW.loop[Math.floor(this.time * 12) % 12];      // la frame COURANTE de la boucle
      if (fr) mo = fr.mouth0;                                          // la tête CENTRALE — jamais mouth1/2
    }
    let mx, my;                                                        // l'origine du cône EN MONDE…
    if (mo) {                                                          // cellule → monde : bodyCenter posé sur (this.x, this.y)…
      mx = this.x + (mo[0] - HYD3D_ANCHOR.bcx) * HYD3D_SCALE;          // …décalage ANCRE × échelle
      my = this.y + (mo[1] - HYD3D_ANCHOR.bcy) * HYD3D_SCALE;
    } else {                                                           // le REPLI 2D — COMME dans hydBwTick (pool `bites`)…
      const hbs = this.hydHeadBase(1);                                 // …MAIS H3D9 : la base du centre (socle 3D sous `hyd3d`)
      const hoxL = hbs.x - this.x;
      const oyL = hbs.y + h.bdy;
      const rotB = Math.atan2(oyL + (h.small ? 8 : 13) - (this.y - this.t.h * 0.16),
        (hoxL + h.bdx) - hoxL * 0.7) + Math.PI / 2;
      mx = hbs.x + h.bdx + 26 * Math.sin(rotB);
      my = oyL - 26 * Math.cos(rotB);
    }
    this.hydBwMX = mx; this.hydBwMY = my;                              // le monde RECORDE — flaques du bout + cône le lisent
    if (d) { d.x = mx; d.y = my; d.ang = this.hydBwA; } // la direction EST celle du FIGÉ
  }

  /** HYD4b — CHI8 (nuage) : tue l'onde du NUAGE DE GAZ et libère sa entrée
   *  'ring'. Case réutilisée : l'ancienne part D'ABORD ; le pool `rings` vit
   *  depuis le spawn (école eclRelRing/prRelRing). */
  hydRelGaz() {
    const r = this.hydGazR;
    if (r) {
      r.on = false;
      const i = r.di;
      if (i >= 0) { const d = this.dangers[i]; d.on = false; d.own = 0; r.di = -1; }
      this.hydGazR = null;
    }
  }

  /** HYD4b — GLOBES ET FLAQUES coulent (école chiZones) : un globe TAGGUé qui
   *  touche le BAS de l'arène (H−30) LAISSE sa flaque ; les flaques comptent
   *  leur durée et RÉÉCRIVENT leur entrée 'disc' (famille own = 8) chaque
   *  frame — ECL6 : sinon dangerFree renvoie LA MÊME case. Un globe RECYCLÉ
   *  par le POOL (fx remis à NU) est perdu sans flaque. Zéro allocation. */
  hydPoiTick(dt) {
    const gy = H - 30;                                      // le sol de l'arène (école CHI)
    for (let k = 0; k < this.hydGlob.length; k++) { const b = this.hydGlob[k];
      if (!b) continue;
      if (b.dead || b.fx !== 'ralenti') { this.hydGlob[k] = null; continue; }
      if (b.y >= gy) { this.hydPoiAdd(b.x, Math.min(b.y, gy)); b.dead = true; this.hydGlob[k] = null; }
    }
    for (let k = 0; k < this.hydPoi.length; k++) { const f = this.hydPoi[k];
      if (!f.on) continue;
      f.t -= dt;
      let d = f.di >= 0 ? this.dangers[f.di] : null;
      if (f.t <= 0) {                                       // la flaque MEURT — sa place part avec
        f.on = false; if (d && d.own === 8) { d.on = false; d.own = 0; } f.di = -1; continue;
      }
      if (!d || d.own !== 8) {                              // sa place a été prise : LA REPREND
        const ni = this.dangerFree(8);                      // (pool plein : elle vit sans morsure)
        if (ni < 0) { f.di = -1; continue; }
        f.di = ni; d = this.dangers[ni];
      }
      d.on = true; d.own = 8; d.kind = 'disc';              // statique : réécrite telle quelle
      d.x = f.x; d.y = f.y; d.r = f.r; d.fx = 'ralenti';
      d.lethal = false; d.graze = 12;                       // frôler le bord compte (FX3)
    }
  }

  /** HYD4b — CHI9 : LA FLAQUE de l'Hydre. À MOINS DE 50 px (HYD_POI_MIN2)
   *  d'une active : PAS de nouvelle — l'EXISTANTE REPOND à sa durée pleine ;
   *  MAXIMA HYD_POI_N actives (au-delà : PAS de nouvelle). La place du contrat
   *  est RÉSERVÉE IMMÉDIATEMENT (ECL6 — chiFlaque le dit) + un impact-burst
   *  teinté (l'école du kit). Zéro allocation — le pool est FIXE. */
  hydPoiAdd(x, y) {
    let near = null, nd2 = 0, n = 0;                        // la PLUS PROCHE active + le COMPTE
    for (let k = 0; k < this.hydPoi.length; k++) { const f = this.hydPoi[k];
      if (!f.on) continue;
      ++n;
      const dx = f.x - x, dy = f.y - y, d2 = dx * dx + dy * dy;
      if (!near || d2 < nd2) { near = f; nd2 = d2; }
    }
    if (near && nd2 < HYD_POI_MIN2) { near.t = HYD_POI_T; return; } // MOINS DE 50 px : FUSION
    if (n >= HYD_POI_N) return;                             // le MAXIMA est atteint
    for (let k = 0; k < this.hydPoi.length; k++) { const f = this.hydPoi[k];
      if (f.on) continue;                                   // la LIBRE du pool FIXE
      f.on = true; f.x = x; f.y = y; f.r = HYD_POI_R; f.t = HYD_POI_T;
      f.di = this.dangerFree(8);                            // −1 : pool plein — vit sans morsure
      if (f.di >= 0) { const d = this.dangers[f.di];        // ECL6 — RÉSERVE IMMÉDIATE (famille 8)
        d.on = true; d.own = 8; d.kind = 'disc';
        d.x = x; d.y = y; d.r = f.r; d.fx = 'ralenti';
        d.lethal = false; d.graze = 12; }
      vfxPlay('impact-burst', x, y, { dur: 0.35, scale: 0.6, tint: HYD_CR_COL, additive: true });
      return;
    }
  }

  /** HYD4b — GLOBES ET FLAQUES au DESSIN (coordonnées LOCALES, origine = le
   *  corps). LE GLOBE en SPRITE `poison-glob` TOURNÉ selon sa VITESSE (sa
   *  traînée à l'OPPOSÉ — école CHI7, additif) ; LA FLAQUE en `poison-pool`
   *  (frame qui BOUCLE avec un décalage par flaque, fondu de fin de vie —
   *  école CHI7, PAS additive). Repli : formes vertes. Zéro allocation. */
  hydDrawZones(ctx) {
    const tD = this.time;
    if (this.hydBwSt === 2 && this.hydBwT > 0) this.hydDrawCone(ctx); // HYD4c — LE CÔNE toxique du GROS SOUFFLE
    const globImg = vfxReady('poison-glob') ? vfxImg('poison-glob') : null;
    const poolImg = vfxReady('poison-pool') ? vfxImg('poison-pool') : null;
    for (let k = 0; k < this.hydGlob.length; k++) { const b = this.hydGlob[k];
      if (!b || b.dead || b.fx !== 'ralenti') continue;     // pas de globe (ou recyclé) : rien
      const gx = b.x - this.x, gy2 = b.y - this.y;
      if (globImg) {                                        // ——— LE GLOBE EN SPRITE…
        ctx.save();
        ctx.translate(gx, gy2);
        ctx.rotate(Math.atan2(b.vy, b.vx) - Math.PI / 2);   // sa traînée À L'OPPOSÉ de la vitesse
        ctx.globalCompositeOperation = 'lighter';           // …additif : l'orbe BRÛLE de vert
        ctx.drawImage(globImg, 0, 0, 48, 48, -24, -24, 48, 48);
        ctx.restore(); // composite + alpha ENSEMBLE — zéro allocation par image
      } else {                                              // REPLI : la bille + son cœur clair
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = '#6fdc7c';
        ctx.beginPath(); ctx.arc(gx, gy2, 8, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    for (let k = 0; k < this.hydPoi.length; k++) { const f = this.hydPoi[k];
      if (!f.on) continue;
      const fx2 = f.x - this.x, fy2 = f.y - this.y;
      const life = Math.min(1, f.t / 0.5);                  // la fin de vie FOND (école CHI7)
      if (poolImg) {                                        // ——— LA FLAQUE EN SPRITE…
        const sc = (2 * f.r) / 128;                         // cellule 128 → diamètre de la zone
        const fr = ((tD * 8 + k) % 6) | 0;                  // frame qui BOUCLE — décalée par flaque
        ctx.save();
        ctx.translate(fx2, fy2); ctx.scale(sc, sc);         // pivot (64, 64) = centre de la zone
        ctx.globalAlpha = life;                             // PAS additif — le poison est MAT au sol
        ctx.drawImage(poolImg, fr * 128, 0, 128, 128, -64, -64, 128, 128);
        ctx.restore(); // alpha ENSEMBLE — zéro allocation par image
      } else {                                              // REPLI : le disque vert qui respire
        ctx.globalAlpha = 0.45 * life;
        ctx.fillStyle = '#2f7a3c';
        ctx.beginPath(); ctx.arc(fx2, fy2, f.r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = (0.4 + 0.3 * Math.sin(tD * 5 + k)) * life;
        ctx.strokeStyle = '#6fdc7c'; ctx.lineWidth = 2; ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }

  /** HYD4c — LE CÔNE TOXIQUE du GROS SOUFFLE (coordonnées LOCALES, origine = le
   *  corps) : HYD5 — LE SPRITE `toxic-breath` le PORTE (école CHI10/fire-cone :
   *  apex sur la gueule, frames allumage → pleine tenue → retombée) ; LE CONTOUR
   *  DU CÔNE EXACT (2 px, vert clair, alpha 0,35 — l'école CHI10) reste SOUS le
   *  sprite. REPLI (!vfxReady — image pas chargée) : cône vert dégradé ONDULÉ en
   *  'lighter' + bulles DÉRMINISTES qui montent le long de l'axe. `env` =
   *  l'enveloppe d'entrée/sortie du souffle ; la direction est celle FIGÉE au
   *  tir. Zéro allocation (hydGrad cuit une fois). */
  hydDrawCone(ctx) {
    const atkT = this.hydBwT;                               // le souffle RESTANT (HYD_BW_T → 0)
    const env = Math.min(1, (HYD_BW_T - atkT) / 0.12) * Math.min(1, atkT / 0.2);
    if (env <= 0) return;
    const mx = this.hydBwMX - this.x, my = this.hydBwMY - this.y; // la gueule EN LOCAL
    if (!hydGrad) {                                         // CUIT UNE FOIS — le canvas est le même
      hydGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, HYD_BW_LEN);
      hydGrad.addColorStop(0, 'rgba(125,255,74,0.8)');      // vert clair — la gueule
      hydGrad.addColorStop(0.55, 'rgba(90,214,62,0.45)');   // HYD_GAZ_COL — le souffle
      hydGrad.addColorStop(1, 'rgba(47,122,60,0)');         // mat — qui meurt au bout
    }
    ctx.save();
    ctx.translate(mx, my); ctx.rotate(this.hydBwA);         // la direction FIGÉE — +x = l'axe du cône
    ctx.beginPath(); ctx.moveTo(0, 0);                      // ——— LE CONTOUR DU CÔNE EXACT (CHI10)…
    ctx.lineTo(Math.cos(HYD_BW_A) * HYD_BW_LEN, Math.sin(HYD_BW_A) * HYD_BW_LEN);
    ctx.arc(0, 0, HYD_BW_LEN, HYD_BW_A, -HYD_BW_A, true);  // l'ARC au bout du souffle
    ctx.closePath();                                        // …le 2e bord revient à la gueule
    ctx.strokeStyle = '#a8ff8a';                            // vert clair — il SOUS-SIGNE le poison
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.35 * env;                           // discret (contrat CHI10)
    ctx.stroke();
    // ——— HYD5 : LE SOUFFLE EN SPRITE `toxic-breath`, EXACTEMENT comme fire-cone
    // dans chiDrawCone (CHI10). Son APEX (pivot py 0) SE POSE SUR LA GUEULE ;
    // rotation = visée − π/2 (l'image jaillit vers LE BAS). Frames 0..2 ALLUMAGE
    // (k < 0,18), frame 3 PLEINE TENU de k 0,18 à 0,85 (la fenêtre où le danger
    // 'cone' tue sur HYD_BW_LEN) avec ondulation de LARGEUR pour que ça vive ;
    // 4..5 retombée. Échelles (mesure de Claude — la frame 3 opaque fait 203 px
    // de haut, 189 px de large) : Y = HYD_BW_LEN / 203 ; largeur = 2 × LEN ×
    // tan(spread) / 189. Le contour exact reste SOUS le sprite (alpha 0,35).
    // En 'lighter' : save/restore appariés. ZÉRO allocation. Le REPLI en formes
    // dessous (hydGrad + bulles) tient tant que l'image n'est pas chargée.
    const tb = vfxReady('toxic-breath') ? vfxImg('toxic-breath') : null;
    if (tb) {
      const k = Math.min(0.9999, (HYD_BW_T - atkT) / HYD_BW_T);
      let f;                                                // allumage court, TENUE pleine, retombée (école CHI10)
      if (k < 0.06) f = 0;
      else if (k < 0.12) f = 1;
      else if (k < 0.18) f = 2;
      else if (k < 0.85) f = 3;                             // PLEINE — la zone qui tue, VISIBLE
      else if (k < 0.93) f = 4;
      else f = 5;                                           // retombée
      const wob = f === 3 ? 1 + 0.04 * Math.sin(this.time * 30) : 1; // la tenue RESPIRE
      ctx.save();                                           // ——— le souffle, APEX sur la gueule
      ctx.rotate(-Math.PI / 2);                             // l'image jaillit vers LE BAS
      ctx.scale(((2 * HYD_BW_LEN * Math.tan(HYD_BW_A)) / 189) * wob, // largeur → l'ouverture (wob = tenue)
        HYD_BW_LEN / 203);                                  // Y : le bout VISIBLE (203 px) = HYD_BW_LEN
      ctx.globalCompositeOperation = 'lighter';             // additif — le souffle BRÛLE de vert
      ctx.globalAlpha = env;                                // entrée/sortie du souffle
      ctx.drawImage(tb, f * 256, 0, 256, 256, -128, 0, 256, 256);
      ctx.restore();                                        // UN seul pair — 'lighter' + alpha remontés d'un coup
      ctx.restore();                                        // referme LE SAVE EXTÉRIEUR (translate + rotate) — sinon ils FUENT sur tout le reste
      return;                                               // l'image PORTE le souffle — ni dégradé ni bulles
    }
    ctx.beginPath(); ctx.moveTo(0, 0);                      // ——— LE REMPLOSSAGE ONDULÉ…
    for (let s = 1; s <= 8; s++) {                          // …le bord N'ONDULE JAMAIS DROIT
      const q = -HYD_BW_A + (s / 8) * 2 * HYD_BW_A;
      const wob = HYD_BW_LEN * (0.94 + 0.06 * Math.sin(this.time * 11 + s * 2.3));
      ctx.lineTo(Math.cos(q) * wob, Math.sin(q) * wob);
    }
    ctx.closePath();
    ctx.globalCompositeOperation = 'lighter';               // additif — le souffle BRÛLE de vert
    ctx.globalAlpha = 0.5 * env;
    ctx.fillStyle = hydGrad || '#5ad63e';
    ctx.fill();
    for (let s = 0; s < 6; s++) {                           // ——— les BULLES, déterministes…
      const u = (this.time * 0.55 + s * 0.173) % 1;         // …montent le long de l'axe (0 → 1)…
      const uu = (0.2 + 0.7 * u) * HYD_BW_LEN;              // …en s'éloignant de la gueule
      const vv = Math.sin(s * 12.9898) * uu * Math.tan(HYD_BW_A) * 0.55; // décalage FIXE par bulle
      ctx.globalAlpha = 0.35 * env * Math.sin(u * Math.PI); // elles FONDENT à l'entrée/sortie
      ctx.fillStyle = '#a8ff8a';
      ctx.beginPath(); ctx.arc(uu, vv, 4 + (s % 3) * 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore(); // avale translate + rotate + 'lighter' + alpha — UN seul pair, zéro allocation
  }

  /** PRI1a — LE PRISME : UNE RÈGLE. L'ANNEAU DE FACETTES TOURNE (spin) ; toutes
   *  les P.alignT s il S'ALIGNEMENT : d'abord le TÉLÉGRAPHE (1,0 s — prTele > 0 :
   *  UNE facette s'illumine, la rotation RALENTIT), puis l'ALIGNEMENT (2,0 s —
   *  openState = 2 : le cœur hexagonal est EXPOSÉ, ×3 via OPEN_MUL dans hit).
   *  Hors alignement : l'armure BAL-A (×0,25). La rotation se FIGE net pendant
   *  l'alignement — le tick générique a déjà ajouté dt·PRISME_SPIN_W à spin, on
   *  RETIRE l'excès (facteur f : 1 en cycle normal · il tombe vers 0 dans le
   *  télégraphe · 0 pendant l'alignement). Les jumeaux (ph. ≥ 2) ORBITENT
   *  toujours — ils ne bloquent plus RIEN. Signaux → main.js : prPing
   *  (télégraphe annoncé) · prSurAnn (l'alignement naît). Zéro allocation :
   *  des scalaires et les pools existants. */
  tickPrisme(dt) {
    const P = X11A.prisme;
    for (let i = 0; i < 2; i++) if (this.reflCd[i] > 0) this.reflCd[i] -= dt;
    if (this.phaseN >= 2 && this.phase === 'fight') this.satA += dt * P.orbW;
    if (this.phase !== 'fight') { // l'entrée se regarde ; l'horloge n'attend pas
      if (this.openState === 2) { this.openState = 0; this.prTele = 0; } // un alignement mort se referme
      if (this.prRfSt !== 0 || this.prAnSt !== 0 || this.prSpSt !== 0) this.prRelAll(); // PRI1b/c — CHI8 : les attaques se referment avec elle
      return;
    }

    // ——— LA RÈGLE : prAlT est L'HORLOGE D'ALIGNEMENT. Elle compte vers
    // at − teleDur (le télégraphe naît), puis PORTE LA FIN de l'alignement.
    const at = P.alignT[this.phaseN - 1] || P.alignT[0]; // P1 6 · P2 5,5 · P3 5
    if (this.prTele > 0) { // ——— LE TÉLÉGRAPHE : prTele compte ; la rotation RALENTIT (f ↓ 1 → 0)
      this.prTele -= dt;
      const f = Math.max(0, this.prTele / P.teleDur); // 1 → 0 : le verre freine
      this.spin -= dt * PRISME_SPIN_W * (1 - f);      // annule l'excès du tick générique
      if (this.prTele <= 0) { // prTele touche zéro — L'ALIGNEMENT NAÎT
        this.prAlT = at;                  // l'horloge naît LÀ : elle compte P.alignDur (2,0 s) vers sa FIN
        this.prTele = 0;
        this.openState = 2;           // le cœur EST EXPOSÉ — ×3 via OPEN_MUL (hit)
        this.openT = P.alignDur;      // la durée se lit au HUD (main.js)
        this.prSurAnn = true;         // signal → main.js : l'OUVERTURE SE LIT
      }
    } else if (this.openState === 2) { // ——— L'ALIGNEMENT : rotation FIGÉE, prAlT porte la fin
      this.spin -= dt * PRISME_SPIN_W; // f = 0 : la rotation se FIGE NET
      this.prAlT += dt;
      if (this.prAlT >= at + P.alignDur) { // l'alignement est ACHEVÉ —
        this.openState = 0;               // armure BAL-A : le cycle recommence
        this.prAlT = 0;
        this.openN++;                     // journal X26 : un alignement ACCOMPLI
      }
    } else { // ——— LE CYCLE : prAlT compte ; à at − teleDur, LE TÉLÉGRAPHE NAÎT
      this.prAlT += dt;
      if (this.prAlT >= at - P.teleDur) {
        this.prTele = P.teleDur;                // la facette va S'ILLUMINER
        this.prLit = (Math.random() * 4) | 0;   // LAQUELLE ? — jamais la même leçon
        this.prPing = true;                     // signal → main.js : l'annonce SE LIT
      }
    }

    this.prismRayon(dt); // PRI1b — LE RAYON RÉFRACTÉ vit de SA propre horloge (ne démarre jamais pendant LA RÈGLE)
    this.prismAtk(dt);   // PRI1c — LE SCHEDULEUR : créneaux rayon/anneau (P2 alternance) + spirale P3 · anneau/spirale VIVENT même pendant l'alignement
  }

  /** PRI1a — LE PRISME EST OCCUPÉ : vrai si AUCUNE attaque ne doit démarrer —
   *  pendant l'ALIGNEMENT (openState = 2) ou son TÉLÉGRAPHE (prTele > 0). Les
   *  étapes 2-3 gardent LEUR porte avec ça : le joueur frappe TRANQUILLE. */
  prBusyOk() { return this.openState === 2 || this.prTele > 0; }

  /** PRI1b — LE RAYON RÉFRACTÉ (attaque 1/3) : CABRAGE 1,0 s — la facette face
   *  au joueur S'ILLUMINE (prRfK, lu par drawPrRefraction), la ligne de visée
   *  cyan-blanc SUIT le joueur puis SE FIGE PR_RF_LOCK s avant le tir. Tir
   *  PR_RF_FIRE s : les faisceaux naissent (prRfFire) puis VIVENT (prRfTrack) ;
   *  `fxHit = 1` au départ. P1 : UN point de réfraction à PR_RF_REF vers le
   *  joueur · P2 : les DEUX JUMEAUX (satA) sont les points de réfraction.
   *  Cadence PR_RF_CAD (P1 3,4 · P2 3,2) ; ne démarre JAMAIS si prBusyOk() —
   *  le joueur frappe tranquille pendant l'alignement. RÈGLE CHI8 : les entrées
   *  se libèrent à la fin (prRelBeam), au changement de phase (prismOnPhase)
   *  et à la mort (hit/book). */
  prismRayon(dt) {
    if (this.prRfSt === 1) {                     // ——— LE CABRAGE : la visée se fige 0,2 s avant
      this.prRfT += dt;
      if (this.prRfT < PR_RF_CAB - PR_RF_LOCK)   // …pendant ce temps, ELLE SUIT
        this.prRfA = Math.atan2(this.py - this.y, this.px - this.x);
      const k = Math.round((this.prRfA - this.spin) / (Math.PI / 2));
      this.prRfK = ((k % 4) + 4) % 4;            // LA facette face au joueur s'illumine
      if (this.prRfT >= PR_RF_CAB) {             // ——— LE TIR NAÎT : fxHit = 1, les faisceaux
        this.prRfSt = 2; this.prRfT = 0;
        this.fxHit = 1;                          // le jus du départ (main.js paie et remet à 0)
        this.prRfFire();
      }
      return;
    }
    if (this.prRfSt === 2) {                     // ——— LE TIR : la géométrie suit le verre, puis REPOSA
      this.prRfT += dt;
      if (this.prRfT >= PR_RF_FIRE) { this.prRelBeam(); this.prRfSt = 0; this.prRfT = 0; }
      else this.prRfTrack();                     // le cœur erre, les jumeaux dansent : les faisceaux S'ADAPTENT
      return;
    }
    // ——— AU REPOS : RIEN ici — PRI1c : c'est le SCHEDULEUR (prismAtk) qui tient
    // les créneaux : P1 un rayon toutes les 3,4 s ; P2/P3 l'ALTERNANCE
    // rayon/anneau toutes les 3,2 s ; P3 la spirale rafle un créneau sur 9 s.
  }

  /** PRI1b — LE TIR NAÎT : au plus SIX entrées 'beam' (famille own = 2) —
   *  P1 : le cœur → point de réfraction (PR_RF_REF vers le joueur, w 12), puis
   *  DEPUIS ce point les trois bras (±0,38 / 0 rad, w 10) jusqu'au bord ;
   *  P2 : cœur → chaque jumeau (w 12) + DEUX bras par jumeau vers le joueur
   *  (±0,3 rad, w 10) — six au total. Tous lethal · graze 22 · fx 'ebloui'.
   *  Les cases vivent dans prRfI (−1 : pool plein — repli SANS morsure, jamais
   *  d'allocation). Zéro allocation. */
  prRfFire() {
    const P = X11A.prisme;
    const L = (W + H) * 2;                       // « jusqu'au bord » — et AU-DELÀ : le canvas tranche
    if (this.phaseN >= 2) {                      // P2 : les DEUX JUMEAUX sont les points de réfraction
      for (let i = 0; i < 2; i++) {
        const tA = this.satA + i * Math.PI;
        const tx = this.x + Math.cos(tA) * P.reflOff, ty = this.y + Math.sin(tA) * P.reflOff;
        this.prRfPut(i * 3, this.x, this.y, tx, ty, 12);       // le faisceau cœur → jumeau
        const aim = Math.atan2(this.py - ty, this.px - tx);    // …il SE SCINDE vers le joueur
        for (let k = 0; k < 2; k++) {                          // deux bras : −0,3 / +0,3 rad
          const a2 = aim + (k === 0 ? -0.3 : 0.3);
          this.prRfPut(i * 3 + 1 + k, tx, ty, tx + Math.cos(a2) * L, ty + Math.sin(a2) * L, 10);
        }
      }
    } else {                                     // P1 : UN point de réfraction, à PR_RF_REF vers le joueur
      const rx = this.x + Math.cos(this.prRfA) * PR_RF_REF, ry = this.y + Math.sin(this.prRfA) * PR_RF_REF;
      this.prRfPut(0, this.x, this.y, rx, ry, 12);             // le cœur → LA RÉFRACTION
      for (let k = -1; k <= 1; k++) {                          // −0,38 / 0 / +0,38 rad : ENTRE deux bras on survit
        const a2 = this.prRfA + k * 0.38;
        this.prRfPut(k + 2, rx, ry, rx + Math.cos(a2) * L, ry + Math.sin(a2) * L, 10); // cases 1·2·3 : la tige (case 0) N'EST PAS écrasée
      }
    }
  }

  /** PRI1b — poser UNE entrée 'beam' (famille own = 2) dans la case j ; −1 si
   *  le pool est plein (alors l'attaque vit SANS cette morsure — jamais d'allocation). */
  prRfPut(j, x0, y0, x1, y1, w) {
    const old = this.prRfI[j];            // PRI3 : la case est-elle DÉJÀ occupée ? — on libère l'ANCIENNE entrée
    if (old >= 0) { const o = this.dangers[old]; if (o.on && o.own === 2) { o.on = false; o.own = 0; } this.prRfI[j] = -1; }
    const i = this.dangerFree(2);
    if (i < 0) { this.prRfI[j] = -1; return; }
    const d = this.dangers[i];
    d.on = true; d.own = 2; d.kind = 'beam';
    d.x0 = x0; d.y0 = y0; d.x1 = x1; d.y1 = y1; d.w = w;
    d.lethal = true; d.graze = 22; d.fx = 'ebloui';
    this.prRfI[j] = i;
  }

  /** PRI1b — LE TIR VIT : le cœur erre (prismWander), les jumeaux dansent
   *  (satA) — les faisceaux cœur→réfraction S'ADAPTENT ; les bras GARDENT leur
   *  angle FIGÉ au tir (l'espace ENTRE deux bras reste SÛR) mais leur origine
   *  suit la réfraction. Layout des cases : P1 = [cœur, bras −, bras 0, bras +]
   *  · P2 = par jumeau i ∈ [i·3 cœur, i·3+1 bras −, i·3+2 bras +].
   *  Zéro allocation (les dx/dy se lisent AVANT d'être réécrits). */
  prRfTrack() {
    const P = X11A.prisme;
    if (this.phaseN >= 2) {
      for (let i = 0; i < 2; i++) {
        const tA = this.satA + i * Math.PI;
        const tx = this.x + Math.cos(tA) * P.reflOff, ty = this.y + Math.sin(tA) * P.reflOff;
        const ci = this.prRfI[i * 3];
        if (ci >= 0 && this.dangers[ci].on) { const d = this.dangers[ci];
          d.x0 = this.x; d.y0 = this.y; d.x1 = tx; d.y1 = ty; }
        for (let k = 1; k <= 2; k++) { const di = this.prRfI[i * 3 + k];
          if (di >= 0 && this.dangers[di].on) { const d = this.dangers[di];
            const dx = d.x1 - d.x0, dy = d.y1 - d.y0;    // l'ANGLE est FIGÉ au tir…
            d.x0 = tx; d.y0 = ty; d.x1 = tx + dx; d.y1 = ty + dy; } // …l'origine SUIT la réfraction
        }
      }
    } else {
      const rx = this.x + Math.cos(this.prRfA) * PR_RF_REF, ry = this.y + Math.sin(this.prRfA) * PR_RF_REF;
      const ci = this.prRfI[0];
      if (ci >= 0 && this.dangers[ci].on) { const d = this.dangers[ci];
        d.x0 = this.x; d.y0 = this.y; d.x1 = rx; d.y1 = ry; }
      for (let k = 1; k <= 3; k++) { const di = this.prRfI[k];
        if (di >= 0 && this.dangers[di].on) { const d = this.dangers[di];
          const dx = d.x1 - d.x0, dy = d.y1 - d.y0;
          d.x0 = rx; d.y0 = ry; d.x1 = rx + dx; d.y1 = ry + dy; }
      }
    }
  }

  /** PRI1b — LE DESSIN DU RAYON RÉFRACTÉ (coordonnées LOCALES : le translate a
   *  eu lieu — les points monde paient −this.x/−this.y) : CABRAGE → la facette
   *  prRfK s'illumine en 'lighter' + la ligne de visée cyan-blanc (fine tant
   *  qu'elle SUIT, nette et plus épaisse quand elle EST FIGÉE — ça SE LIT).
   *  TIR → chaque faisceau en ARC-EN-CIEL (PRI6, P1 ET P2) : 'lighter', halo
   *  large #3fd8ff (frôlable) + trois traits rose/ambre/cyan décalés −5 / 0 /
   *  +5 px, largeur FIXE 3 (ils SE LISENT) + cœur blanc RÉDUIT (là où ça TUÉ) ;
   *  un ÉCLAT PULSÉ au point de réfraction (au bout de chaque faisceau cœur w 12). Zéro allocation. */
  drawPrRefraction(ctx) {
    if (this.phase !== 'fight') return;
    const t = this.time;
    const NOD = vfxReady('beam-split-node') ? vfxImg('beam-split-node') : null;   // PRI2 — le NODE des points de réfraction (BOUCLE ~12 img/s)
    const HL = vfxReady('facette-highlight') ? vfxImg('facette-highlight') : null; // PRI2 — la facette qui s'illumine AU CABRAGE (frames 0 → 3)
    if (this.prRfSt === 1) {                     // ——— LE CABRAGE : la facette + LA LIGNE DE VISÉE
      const R = this.t.size / 2 + 8;             // l'anneau — MÊME rayon que drawFacets
      const cA = this.spin + (this.prRfK * Math.PI) / 2;
      const a0 = cA - Math.PI / 4 + 0.07, a1 = cA + Math.PI / 4 - 0.07;
      const pu = 0.55 + 0.45 * Math.sin(t * 16); // elle CHARGE — ça pulsE vite
      ctx.globalCompositeOperation = 'lighter';  // tout est ADDITIF : le verre BRÛLE
      ctx.strokeStyle = '#ffffff';               // LA FACETTE en BLANC
      ctx.globalAlpha = Math.min(1, pu);
      ctx.lineWidth = 13;
      ctx.beginPath(); ctx.arc(0, 0, R, a0, a1); ctx.stroke();
      ctx.strokeStyle = PRISM_LIT;               // son HALO teinté '#bfefff' (comme le télégraphe de LA RÈGLE)
      ctx.globalAlpha = 0.45 * pu;
      ctx.lineWidth = 26;
      ctx.beginPath(); ctx.arc(0, 0, R, a0, a1); ctx.stroke();
      const locked = this.prRfT >= PR_RF_CAB - PR_RF_LOCK; // ELLE EST FIGÉE : la ligne SE LIT AUTREMENT
      ctx.strokeStyle = locked ? '#eaffff' : PRISM_LIT;     // la visée : cyan-blanc
      ctx.globalAlpha = locked ? 0.85 + 0.15 * pu : 0.35 + 0.25 * pu;
      ctx.lineWidth = locked ? 2.4 : 1.3;        // fine qui SUIT · nette et épaisse qui EST FIGÉE
      const ca = Math.cos(this.prRfA), sa = Math.sin(this.prRfA);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ca * PR_RF_REF, sa * PR_RF_REF); ctx.stroke();
      if (HL) {                                  // PRI2 — LE SURBRILLISSEMENT posé sur la facette prRfK :
        const kf = Math.min(1, this.prRfT / PR_RF_CAB); // progression du cabrage (0 → 1)
        const hf = Math.min(3, (kf * 4) | 0);    // frames 0 → 3 SUR la durée du cabrage
        const hw = R * 1.05;                     // ≈ largeur de cellule — la facette EST couverte
        ctx.globalAlpha = 0.9;                   // le composite 'lighter' est déjà posé ci-dessus
        ctx.save();                              // un pair save/restore — zéro allocation par image
        ctx.translate(Math.cos(cA) * R, Math.sin(cA) * R); // le CENTRE de la facette sur l'anneau
        ctx.rotate(cA);                          // TOURNÉ selon son orientation (spin + prRfK·π/2)
        ctx.drawImage(HL, hf * 96, 0, 96, 96, -hw / 2, -hw / 2, hw, hw);
        ctx.restore(); // composite + alpha ENSEMBLE — zéro allocation par image
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    if (this.prRfSt === 2) {                     // ——— LE TIR : faisceaux arc-en-ciel + éclats
      ctx.globalCompositeOperation = 'lighter';  // l'ADDITIF fait le VERRE : les traits SE MÉLANGENT
      for (let j = 0; j < this.prRfI.length; j++) {
        const i = this.prRfI[j]; if (i < 0) continue;
        const d = this.dangers[i]; if (!d.on || d.own !== 2) continue;
        const x0 = d.x0 - this.x, y0 = d.y0 - this.y, x1 = d.x1 - this.x, y1 = d.y1 - this.y;
        const ex = x1 - x0, ey = y1 - y0, L = Math.sqrt(ex * ex + ey * ey) || 1;
        const nx = -ey / L, ny = ex / L;         // la perpendiculaire : les décalages −5 / 0 / +5 px
        ctx.strokeStyle = '#3fd8ff';             // PRI6 — LE HALO LARGE du faisceau : « TOUT EST FRÔLABLE » (w × 2,4)
        ctx.globalAlpha = 0.18;
        ctx.lineWidth = d.w * 2.4;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        for (let c = 0; c < 3; c++) {            // PRI6 — L'ARC-EN-CIEL : rose · ambre · cyan, décalés −5 / 0 / +5 px
          const off = PR_RF_RB[c];               // largeur FIXE 3 : lisible même quand le bras EST large (P2 w 10)
          ctx.strokeStyle = PR_RF_RGB[c];        // alpha 0,8 : les traits RESSENTENT sans blanchir le cœur
          ctx.globalAlpha = 0.8;                 // 'lighter' déjà posé — les trois SE MÉLANGENT EN VERRE
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x0 + nx * off, y0 + ny * off);
          ctx.lineTo(x1 + nx * off, y1 + ny * off);
          ctx.stroke();
        }
        ctx.strokeStyle = '#ffffff';             // PRI6 — LE CŒUR BLANC RÉDUIT : NET, c'est là où ça TUE (= tranchant)
        ctx.globalAlpha = 0.95;                  // DISTINCT du halo (= frôlable) : deux LECTURES dans UN trait
        ctx.lineWidth = Math.max(2, d.w * 0.35); // réduit (au lieu de × 0,3 + alpha 0,9) : il NE BOUGE PLUS l'arc-en-ciel
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        if (d.w === 12) {                        // ——— LE POINT DE RÉFRACTION (bout du faisceau cœur : P1 à PR_RF_REF · P2 chaque jumeau)
          if (NOD) {                             // PRI2 — LE NODE en BOUCLE (~12 images/s), 'lighter' déjà posé
            const nf = ((t * 12) | 0) % 4;       // la pulsation VIT dans l'image — frame en boucle
            ctx.globalAlpha = 0.9;               // additif : le point BRÛLE de lumière
            ctx.drawImage(NOD, nf * 96, 0, 96, 96, x1 - 24, y1 - 24, 48, 48); // ½ taille — le point SE LIT sans aveugler
          } else this.prRefrBurst(ctx, x1, y1, t); // REPLI : l'ÉCLAT procédural pulsé (PRI1b)
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
  }

  /** PRI1b — l'ÉCLAT pulsé d'un point de réfraction : anneau + étoile à quatre
   *  branches qui TOURNE et RESPIRE, en 'lighter' (le composite vient du appelant). */
  prRefrBurst(ctx, x, y, t) {
    const pu = 0.5 + 0.5 * Math.sin(t * 18);     // il PULSE vite : le point BRÛLE de lumière
    const r = 9 + 7 * pu;
    ctx.strokeStyle = PRISM_LIT;
    ctx.globalAlpha = 0.45 + 0.4 * pu;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, Math.PI * 2); ctx.stroke();
    for (let k = 0; k < 4; k++) {                // l'étoile à quatre branches — elle tourne
      const a = (k * Math.PI) / 2 + t * 2.4;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6);
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.stroke();
    }
  }

  /** PRI1b — RÈGLE CHI8 : libérer les entrées 'beam' du rayon réfracté —
   *  appelé à la FIN du tir, à CHAQUE changement de phase (prismOnPhase), à la
   *  MORT (hit/book) et hors combat. `on = false, own = 0` : la case respire. */
  prRelBeam() {
    for (let j = 0; j < this.prRfI.length; j++) {
      const i = this.prRfI[j]; if (i < 0) continue;
      const d = this.dangers[i];
      if (d.on && d.own === 2) { d.on = false; d.own = 0; }
      this.prRfI[j] = -1;
    }
  }

  /** PRI1c — RÈGLE CHI8 : libère TOUT ce que le prisme pose (faisceaux · onde
   *  'ring' de l'anneau · entrée 'spiral') — appelé à la FIN des attaques, à
   *  CHAQUE changement de phase (prismOnPhase), À LA MORT (hit/book) et hors
   *  combat. `on = false, own = 0` : chaque case respire. */
  prRelAll() {
    this.prRelBeam();   // PRI1b — les faisceaux (famille own = 2)
    this.prRelRing();   // PRI1c — l'onde de l'anneau d'éclats
    this.prRelSpir();   // PRI1c — la spirale (famille own = 6)
    this.prRfSt = 0; this.prRfT = 0; // les machines repartent propres
  }

  /** PRI1c — CHI8 (anneau) : tue l'onde pushRing et libère sa entrée 'ring'.
   *  Les éclats, une fois tirés, vivent leur vie (le pool de projectiles). */
  prRelRing() {
    const r = this.prAnR;
    if (r) {
      r.on = false;
      const i = r.di;
      if (i >= 0) { const d = this.dangers[i]; d.on = false; d.own = 0; r.di = -1; }
      this.prAnR = null;
    }
    this.prAnSt = 0; this.prAnSig = false;
  }

  /** PRI1c — CHI8 (spirale) : libère la entrée 'spiral' ; l'état repart au repos. */
  prRelSpir() {
    const i = this.prSpDi;
    if (i >= 0) { const d = this.dangers[i]; if (d.own === 6) { d.on = false; d.own = 0; } this.prSpDi = -1; }
    this.prSpSt = 0; this.prSpT = 0;
  }

  /** PRI1c — LE SCHEDULEUR DES CRÉNEAUX (vision §PHASES) : P1 un RAYON toutes
   *  les PR_AT_CAD[0] s ; P2/P3 l'ALTERNANCE rayon/anneau toutes les PR_AT_CAD[1] s
   *  (`prFlip`) ; P3 la SPIRALE rafle un créneau dès que `prSpC` (qui compte
   *  PENDANT le combat) atteint PR_SP_CAD — entre-temps, rayon/anneau. L'horloge
   *  `prAtT` ne compte QU'AU REPOS : jamais pendant un alignement (prBusyOk) ni
   *  tant qu'une attaque est EN COURS (« une attaque en cours FINIT »). L'anneau
   *  et la spirale, eux, VIVENT leur vie pendant l'alignement. */
  prismAtk(dt) {
    if (this.prAnSt === 1 && this.prAnR) {        // ——— L'ANNEAU VIT :
      const r = this.prAnR;
      if (!r.on) this.prRelRing();                 //   son onde a atteint rMax — l'attaque FINIT (CHI8)
      else if (!this.prAnSig && r.ann <= 0) this.prShards(); // l'annonce est finie : LES ÉCLATS naissent
    }
    if (this.prSpSt !== 0) this.prismSpir(dt);    // la spirale vit même pendant un alignement
    if (this.phaseN >= 3) this.prSpC += dt;       // « toutes les 9 s » — compte PENDANT le combat
    if (this.prBusyOk()) return;                  // alignement ou son télégraphe : RIEN ne démarre
    if (this.prRfSt !== 0 || this.prAnSt !== 0 || this.prSpSt !== 0) return; // l'horloge attend
    this.prAtT += dt;
    if (this.phaseN >= 3 && this.prSpC >= PR_SP_CAD) { // P3 — LA SPIRALE rafle le créneau
      this.prSpC = 0; this.prAtT = 0; this.prFlip = !this.prFlip;
      this.prSpSt = 1; this.prSpT = 0;            // LA CHARGE naît (1,1 s)
      this.prSpirFx();                            // charge-glow qui rétrécit + étincelles aspirées
      return;
    }
    const cad = PR_AT_CAD[this.phaseN >= 2 ? 1 : 0];
    if (this.prAtT < cad) return;
    this.prAtT = 0;
    if (this.phaseN >= 2) {                       // P2/P3 — le créneau ALTERNE :
      this.prFlip = !this.prFlip;
      if (this.prFlip) { this.prRfSt = 1; this.prRfT = 0; } // …LE RAYON (cabrage)
      else { this.prAnSt = 1; this.prAnneau(); }             // …ou L'ANNEAU D'ÉCLATS
    } else { this.prRfSt = 1; this.prRfT = 0; }   // P1 — le RAYON réfracté seul
  }

  /** PRI1c — L'ANNEAU D'ÉCLATS (attaque 2/3, dès P2) : onde annoncée (pushRing —
   *  son pointillé pulsé ≥ PR_AN_ANN s) à vitesse PR_AN_V, rMax H×0,8, w 16,
   *  lethal · graze PR_AN_GRAZE · fx 'ralenti' — AVEC UN TROU : notch0/notch1
   *  (PR_AN_NOTCH rad — au HASARD mais JAMAIS pile vers le joueur ; passer dans
   *  le trou = frôlement, lu côté main.js). L'onde naît DU CŒUR (monde figé :
   *  c'est une onde, pas une garde). */
  prAnneau() {
    const aim = Math.atan2(this.py - this.y, this.px - this.x);
    let a = Math.random() * Math.PI * 2;                       // au hasard — jamais la même leçon
    if (Math.abs(Math.atan2(Math.sin(a - aim), Math.cos(a - aim))) < PR_AN_NOTCH + 0.25)
      a = aim + Math.PI + (Math.random() - 0.5) * PR_AN_NOTCH; // jamais PILE vers le joueur
    this.prAnR = this.pushRing(this.x, this.y, PR_AN_V, H * 0.8, PR_AN_W, 'ralenti', true, PR_AN_GRAZE, PR_AN_ANN);
    const r = this.prAnR;                                      // LE TROU voyage avec l'onde (le pool
    if (r && r.di >= 0) { const d = this.dangers[r.di];         // le réécrit sans toucher au notch)
      d.notch0 = a - PR_AN_NOTCH / 2; d.notch1 = a + PR_AN_NOTCH / 2;
    }
    this.prAnSig = false;                                       // les éclats naîtront À L'EXPANSION
  }

  /** PRI1c — LA SALVE D'ÉCLATS : PR_AN_SHARDS tirs radiaux (pushSigAt — billes
   *  de signature), LENTS à PR_AN_SHV px/s. PRI2 : chaque éclat EST une image
   *  (shard-projectile — dessinée par frame dans drawPrAnneau, la pointe suit
   *  la vitesse) ; repli : la TRAÎNÉE energy-trail-cap teintée cyan si SA
   *  planche est là, sinon un trait dessiné (drawPrAnneau). Les références
   *  vivent dans prSh (alloué au spawn). */
  prShards() {
    this.prAnSig = true;
    const a0 = Math.random() * Math.PI * 2;      // décalage au hasard — jamais la même leçon
    const spr = vfxReady('shard-projectile');    // PRI2 — l'éclat LUI-MÊME devient l'image
    const cap = !spr && vfxReady('energy-trail-cap'); // sinon : la traînée cyan (tintMix 0,35 — « pas blanche »)
    for (let k = 0; k < PR_AN_SHARDS; k++) {
      const a = a0 + (k * Math.PI * 2) / PR_AN_SHARDS;
      const b = this.pushSigAt(this.x, this.y, a, PR_AN_SHV, 9);
      this.prSh[k] = b;                          // LE SPRITE (ou le trait) LA LIT — drawPrAnneau
      if (cap) vfxPlay('energy-trail-cap', b.x, b.y,
        { dur: 0.9, vx: b.vx * 0.6, vy: b.vy * 0.6, scale: 0.4, tint: '#57d7ff', tintMix: 0.35, additive: true });
    }
  }

  /** PRI1c — LE LASER SPIRALE (attaque 3/3, P3 — LE GROS COUP), machine
   *  d'états : 1 CHARGE (PR_SP_CHG s — prSpirFx aspire les étincelles, le cœur
   *  blanchit) → 2 TIR : la entrée 'spiral' du contrat FX4 (arms · curl · r ·
   *  len · w — main.js la teste), `ang` qui TOURNE à PR_SP_W rad/s (SENS AU
   *  HASARD au départ), le CŒUR suit le boss qui erre (prismWander) ;
   *  `fxHit = 2` au départ (punch-zoom + aberration — main.js paie). À PR_SP_FIRE s
   *  → prRelSpir (RÈGLE CHI8). Pool plein : elle vit SANS morsure (jamais
   *  d'allocation — repli comme les faisceaux de PRI1b). */
  prismSpir(dt) {
    if (this.prSpSt === 1) {                     // ——— LA CHARGE : le cœur AVALA la lumière
      this.prSpT += dt;
      if (this.prSpT < PR_SP_CHG) return;
      this.prSpSt = 2; this.prSpT = 0;           // ——— LE TIR NAÎT :
      this.fxHit = Math.max(this.fxHit, 2);      //   GROS coup — le jus du départ
      this.prSpA = Math.random() * Math.PI * 2;  //   l'angle de départ — jamais la même leçon
      this.prSpD = Math.random() < 0.5 ? -1 : 1; //   LE SENS AU HASARD
      const i = this.dangerFree(6);              //   sa place (famille 6 : spirale)
      this.prSpDi = i;
      if (i >= 0) { const d = this.dangers[i];
        d.on = true; d.own = 6; d.kind = 'spiral';
        d.x = this.x; d.y = this.y;              // le CŒUR — suivi chaque frame (prismWander)
        d.arms = PR_SP_ARMS; d.curl = PR_SP_CURL;
        d.r = PR_SP_R; d.len = PR_SP_LEN; d.w = PR_SP_WD;
        d.lethal = true; d.graze = 24; d.fx = 'ebloui';
      }
      return;
    }
    this.prSpT += dt;                            // ——— LE TIR VIT : la spirale TOURNE
    this.prSpA += this.prSpD * PR_SP_W * dt;     //   (0,9 rad/s — le sens est FIGÉ au départ)
    const i = this.prSpDi;
    if (i >= 0) { const d = this.dangers[i];
      if (d.on && d.own === 6) { d.x = this.x; d.y = this.y; d.ang = this.prSpA; }
      else this.prSpDi = -1;                     // la place a été prise : elle vit sans morsure
    }
    if (this.prSpT >= PR_SP_FIRE) this.prRelSpir(); // ——— CHI8 : à la FIN, la case respire
  }

  /** PRI1c — LES FX DE LA CHARGE EN SPRITES : `charge-glow` qui RÉTRÉCIT sur le
   *  cœur (s0 grand → scale petit) + HUIT spark-sheet ASPIRÉES de l'extérieur
   *  vers le cœur. Repli : sans planches vfxPlay ne fait RIEN et les formes
   *  procédurales (drawPrSpirale) tiennent seules. */
  prSpirFx() {
    const tint = PRISM_LIT;                      // le cyan du verre — LA DA du Prisme
    vfxPlay('charge-glow', this.x, this.y, { dur: PR_SP_CHG, s0: 1.8, scale: 0.5, tint, additive: true });
    for (let k = 0; k < 8; k++) {                // huit étincelles CONVERGENTES — aspirées
      const a = (k * Math.PI) / 4 + Math.random() * 0.35;
      vfxPlay('spark-sheet', this.x + Math.cos(a) * 130, this.y + Math.sin(a) * 130,
        { dur: PR_SP_CHG * 0.9, vx: -Math.cos(a) * 150, vy: -Math.sin(a) * 150, scale: 0.45, tint, additive: true });
    }
  }

  /** PRI1c/PRI2 — LE DESSIN DE L'ANNEAU D'ÉCLATS (coordonnées LOCALES) : PRI2 —
   *  chaque tir-éclat est Dessiné avec shard-projectile (n 1 · cw 32 ch 48 ·
   *  pivot 16,40 = la POINTE), TOURNÉ pour que la pointe suive la vitesse
   *  (angle − π/2 puisque l'image pointe vers le BAS), 'lighter' — l'image
   *  porte SA traînée (au-dessus). Repli : la traînée energy-trail-cap est
   *  déjà jouée par prShards ; sinon un trait cyan dessiné (UNE seule passe
   *  path/stroke pour les 12 : zéro allocation). */
  drawPrAnneau(ctx) {
    if (this.prAnSt !== 1 || !this.prAnSig) return;
    const SH = vfxReady('shard-projectile') ? vfxImg('shard-projectile') : null;
    if (SH) {                                    // ——— PRI2 : LES ÉCLATS EN SPRITES
      ctx.globalCompositeOperation = 'lighter';  // TOUTES ADDITIVES : le verre BRÛLE
      for (let k = 0; k < PR_AN_SHARDS; k++) {
        const b = this.prSh[k]; if (!b || b.dead || b.pooled) continue;
        ctx.save();                              // un pair save/restore par tir — zéro allocation
        ctx.translate(b.x - this.x, b.y - this.y); // locales — le translate est posé
        ctx.rotate(Math.atan2(b.vy, b.vx) - Math.PI / 2); // la POINTE suit la vitesse
        ctx.drawImage(SH, 0, 0, 32, 48, -16, -40, 32, 48); // pivot (16,40) : la pointe SUR le tir
        ctx.restore(); // composite + alpha ENSEMBLE — zéro allocation par image
      }
      ctx.globalCompositeOperation = 'source-over';
      return;                                    // l'image porte SA traînée — rien d'autre ici
    }
    if (vfxReady('energy-trail-cap')) return;    // prShards a déjà joué les caps teints — RIEN ici
    ctx.globalCompositeOperation = 'lighter';    // l'énergie SE MÉLANGE
    ctx.strokeStyle = '#57d7ff';                 // le cyan du verre — la traînée
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let k = 0; k < PR_AN_SHARDS; k++) {
      const b = this.prSh[k]; if (!b || b.dead || b.pooled) continue;
      const L = Math.sqrt(b.vx * b.vx + b.vy * b.vy) || 1;
      const x0 = b.x - this.x, y0 = b.y - this.y; // locales — le translate est posé
      const tl = Math.min(46, L * 0.35);          // DERRIÈRE le tir, pas devant
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 - (b.vx / L) * tl, y0 - (b.vy / L) * tl);
    }
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  /** PRI1c/PRI5 — LE DESSIN DU LASER SPIRALE (coordonnées LOCALES — le cœur est 0,0) :
   *  CHARGE → le halo rétrécit + les étincelles convergent (repli SANS planches) ;
   *  TIR → chaque bras en polyligne de PR_SP_STEPS points (la MÊME courbe que
   *  main.js teste : θ(ρ) = ang + k·2π/arms + curl·(ρ−r)/(len−r)). PRI5 : c'est de
   *  la LUMIÈRE — CINQ passes 'lighter' (PRI8 : chaque bras a SA TEINTE — les
   *  DEUX halos peints en PR_SP_HUES[k] · arc-en-ciel NET −6/0/+6 px dont
   *  l'ordre TOURNE avec le bras — le filet central = SA couleur · cœur blanc
   *  qui SCINTILLE : lui, reste BLANC et NET sur les 3 bras) + un ÉCLAT pulsé
   *  au bout de chaque bras (SA teinte, CENTRE BLANC). Le CŒUR VISIBLE
   *  (passes 3-4) tient dans l'épaisseur du contrat w = PR_SP_WD ; les halos
   *  ne débordent qu'en LUMIÈRE. */
  drawPrSpirale(ctx) {
    if (this.phase !== 'fight') return;
    const t = this.time;
    ctx.globalCompositeOperation = 'lighter';    // tout est ADDITIF : le verre BRÛLE
    if (this.prSpSt === 1) {                     // ——— LA CHARGE : le cœur AVALA la lumière
      const f = Math.max(0, 1 - this.prSpT / PR_SP_CHG); // 1 → 0 : le glow RÉTRÉCIT
      const CH = vfxReady('laser-charge-sheet') ? vfxImg('laser-charge-sheet') : null;
      if (CH) {                                  // PRI2 — LA SHEET centrée sur le cœur : frame = PROGRESSION de la charge
        const kc = Math.min(1, this.prSpT / PR_SP_CHG); // 0 → 1 : la charge AVANCE
        const cf = Math.min(7, (kc * 8) | 0);    // frames 0 → 7 : convergence → saturation
        const dw = (this.t.size / 2 + 8) * 0.8 * 1.6; // ≈ le CŒUR (l'hexagone R×0,4 de drawFacets) ×1,6
        ctx.globalAlpha = 0.45 + 0.55 * kc;      // elle SATURE vers la fin — 'lighter' déjà posé ci-dessus
        ctx.drawImage(CH, cf * 128, 0, 128, 128, -dw / 2, -dw / 2, dw, dw); // pivot central (64,64)
      } else {                                   // REPLI (formes) : halo qui rétrécit + étincelles convergentes
        ctx.strokeStyle = PRISM_LIT;
        ctx.globalAlpha = 0.2 + 0.45 * f;
        ctx.lineWidth = 3 + 6 * f;
        ctx.beginPath(); ctx.arc(0, 0, this.t.size / 2 + 8 + 30 * f, 0, Math.PI * 2); ctx.stroke();
        const rr = (PR_SP_R + 90) * f + 6;       // les étincelles CONVERGENT encore (repli)
        ctx.fillStyle = '#ffffff';
        for (let k = 0; k < 8; k++) {            // elles TOURNOENT en arrivant
          const a = (k * Math.PI) / 4 + this.spin;
          ctx.globalAlpha = 0.45 + 0.5 * (1 - f);
          ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 2.6, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else if (this.prSpSt === 2) {              // ——— LE TIR : les bras ENROUTÉS
      for (let k = 0; k < PR_SP_ARMS; k++) {     // 'lighter' déjà posé : TOUT est LUMIÈRE
        const aK = this.prSpA + (k * 2 * Math.PI) / PR_SP_ARMS; // le bras k — comme main.js
        ctx.strokeStyle = PR_SP_HUES[k];         // PRI8 passe 1 — LE HALO LARGE est la TEINTE DU BRAS
        ctx.globalAlpha = 0.22;                  // il DÉBORDE du bras : c'est de la lumière
        ctx.lineWidth = PR_SP_WD * 3;
        this.prSpirArm(ctx, aK, 0);
        ctx.strokeStyle = PR_SP_HUES[k];         // PRI8 passe 2 — LE HALO MOYEN : MÊME teinte que le halo large
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = PR_SP_WD * 1.6;
        this.prSpirArm(ctx, aK, 0);
        ctx.lineWidth = 3;                       // PRI5 passe 3 — L'ARC-EN-CIEL NET : trois traits FINS
        ctx.globalAlpha = 0.75;                  // décalés de −6/0/+6 px RADIALEMENT — plus de mélange GRIS
        for (let c = 0; c < 3; c++) {            // PRI8 : l'ordre des couleurs TOURNE avec le bras —
          ctx.strokeStyle = PR_SP_HUES[(k + c + 2) % 3]; // le filet central (c=1, ro=0) = la couleur DU BRAS
          this.prSpirArm(ctx, aK, (c - 1) * 6);  // le CŒUR VISIBLE tient dans w (±7,5 px ≤ 8)
        }
        ctx.strokeStyle = '#ffffff';             // PRI5 passe 4 — LE CŒUR BLANC qui SCINTILLE
        ctx.globalAlpha = 0.95 * (0.85 + 0.15 * Math.sin(t * 50 + k));
        ctx.lineWidth = 2;
        this.prSpirArm(ctx, aK, 0);
        const aE = aK + PR_SP_CURL;              // PRI5 passe 5 — L'ÉCLAT au BOUT du bras (ρ = len)
        const er = 6 + 3 * Math.sin(t * 20);     // il RESPIRE vite : le bout BRÛLE de lumière
        const ex = Math.cos(aE) * PR_SP_LEN;     // PRI8 : l'éclat PREND LA TEINTE DE SON BRAS…
        const ey = Math.sin(aE) * PR_SP_LEN;     // …et son CENTRE reste BLANC (disques ADDITIFS — ni anneau, ni étoile)
        ctx.fillStyle = PR_SP_HUES[k];
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';               // le cœur de l'éclat : BLANC NET — il tue là où ça brûle
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.arc(ex, ey, er * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  /** PRI1c — UN BRAS DE LA SPIRALE : polyligne de PR_SP_STEPS points,
   *  θ(ρ) = ang + curl·(ρ−r)/dl — LA MÊME formule que le test de main.js
   *  (l'écart angulaire × ρ = la distance au tracé). `ro` : décalage RADIAL
   *  (px) — PRI5 : l'arc-en-ciel NET se décale de −6/0/+6 px. Coordonnées LOCALES. */
  prSpirArm(ctx, ang, ro) {
    const dl = PR_SP_LEN - PR_SP_R || 1;         // l'enroulement paie (len > r — le contrat)
    ctx.beginPath();
    for (let s = 0; s <= PR_SP_STEPS; s++) {
      const rho = Math.max(1, PR_SP_R + ((PR_SP_LEN - PR_SP_R) * s) / PR_SP_STEPS + ro);
      const th = ang + (PR_SP_CURL * (rho - PR_SP_R)) / dl;
      const px = Math.cos(th) * rho, py = Math.sin(th) * rho;
      if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  /** BX7 — LA MORSDURE DE ZONE du PRISME (la leçon du Tisserand : TOUTE
   *  source paie) — l'AURA du Bélier, la NUÉE de l'ultime, les EXPLOSIONS
   *  (obus compris) et la BILLE du Flipper appellent ici. PRI1a : la facette
   *  SOMBRE est MORTE — la morsure est PLATE, biteF du MAX (l'école de
   *  l'Hydre). Renvoie vrai si la morsure a PORTÉ (la garde 0,3 s de la
   *  bille du Flipper le lit). */
  facetBite(x, y, rr) {
    if (this.dead || this.phase !== 'fight') return false;
    const P = X11A.prisme;
    const dx = x - this.x, dy = y - this.y;
    const lim = this.t.size / 2 + (rr || 0) + 10; // AU TOUCHER du disque de facettes
    if (dx * dx + dy * dy > lim * lim) return false; // pas à sa portée — RIEN
    this.hit(this.maxHp * P.biteF, 0, x); // PRI1a : PLATE — le ×2 de la SOMBRE est mort
    return true;
  }

  /** ECL1 — LA MÉCANIQUE SIGNATURE DE L'ÉCLIPSE : SOLEIL ↔ LUNE + LA RÈGLE.
   *  `eclSun` ALTERNE : inversion toutes les invT[n-1] s (P1 9 · P2 6,5 ·
   *  P3 4 — strobe), annoncée teleT s avant par l'ANNEAU QUI SE FERME ; au
   *  moment : eclSun = !eclSun, fxHit = 2 et le signal eclInvPing (main.js
   *  paie le flash plein écran — l'INVERSION est LE grand moment). LA RÈGLE
   *  UNIQUE : toutes les eclT[n-1] s une ÉCLIPSE — télégraphe teleT (le disque
   *  sombre GLISSE au centre) puis eclOpen s de openState = 2 (cœur À NU ×3 via
   *  OPEN_MUL, barre dorée ; signal eclOpenPing au début) ; HORS éclipse
   *  openState = 0 (armure BAL-A). UNE éclipse et UNE inversion ne se
   *  chevauchent JAMAIS : la machine OCCUPÉE retient l'autre — elle DÉMARDE
   *  dès que la voie est libre (« décale la suivante »). ECL8 : UN SEUL gros
   *  coup balaye à la fois (rayon ⇄ spirale — eclBigOn) et l'horloge d'éclipse
   *  ATTEND un gros coup ou une éruption en vol — la fenêtre est PROPRE.
   *  clairX suit la coque
   *  (legacy main.js) ; openState est piloté À LA MAIN (école tickPrisme).
   *  Zéro allocation : que des scalaires et les pools existants. */
  tickEclipse(dt) {
    const E = X11A.eclipse;
    this.clairX = this.x;                     // legacy : le soleil est UNIQUE, il EST la coque
    this.coreOffX = 0; this.aimOff = 0;       // le cœur ×3 et la visée suivent le corps
    if (this.phase !== 'fight') {             // l'entrée se regarde ; les horloges n'attendent pas
      if (this.openState === 2) this.openState = 0; // une éclipse mort-née se referme (PRI4)
      this.eclInvTele = 0; this.eclEclTele = 0;     // aucun télégraphe ne survit à l'entrée
      this.eclRelAll();                     // ECL2 — CHI8 : les attaques du SOLEIL se referment avec elle (idempotent)
      return;
    }

    // ——— OCCUPÉE : éclipse en cours, SON télégraphe ou l'annonce d'inversion.
    // Tant qu'elle est OCCUPÉE, l'AUTRE machine retient son départ (décalée).
    const busy = this.openState === 2 || this.eclEclTele > 0 || this.eclInvTele > 0;

    // ——— L'INVERSION SOLEIL ↔ LUNE : horloge → télégraphe → LE FLIP.
    if (this.eclInvTele > 0) {                // l'anneau se FERME (1,0 s — teinte du PROCHAIN état)
      this.eclInvTele -= dt;
      if (this.eclInvTele <= 0) {             // ——— L'INVERSION EST LE GRAND MOMENT
        this.eclSun = !this.eclSun;           //   SOLEIL ⇄ LUNE : la palette BASCULE
        this.fxHit = Math.max(this.fxHit, 2); //   gros coup de jus (main.js paie le flash)
        this.eclInvPing = true;               //   signal → main.js : flash plein écran
        this.eclInvT = E.invT[this.phaseN - 1] || E.invT[0]; // la prochaine est horodatée
        // ——— ECL4 · P2+ : LE COMBO — l'état qui ARRIVE lance TOUT DE SUITE sa
        // signature (Soleil → éruption · Lune → rayon de couronne), UNE SEULE,
        // ANNONCÉE NORMALEMENT : le créneau se pose SUR son annonce — à sa fin,
        // la signature NAÎT (tickEclAt lit eclAnnCombo). ECL8 : s'il TOMBERAIT
        // pendant un gros coup (rayon en balayage · spirale en cours — ils
        // SURVIVENT aux inverses), il est SAUTÉ : un seul gros coup à la fois.
        if (this.phaseN >= 2 && !this.eclBigOn()) {
          this.eclAnnSt = 1;                  //   l'annonce NAÎT (le dessin LA PEINT)
          this.eclAnnCombo = true;            //   c'est un COMBO : la signature est FIGÉE
          this.eclAnnM = !this.eclSun;        //   le camp de l'état QUI ARRIVE
          if (!this.eclAnnM) this.eclAnnT = ECL2_ERU_ANN; //   1,0 s : le disque GONFLE…
          else { this.eclCrA = Math.atan2(this.py - this.y, this.px - this.x);
                 this.eclAnnT = ECL3_CR_ANN; } //   1,0 s : la ligne violette SUIT… puis SE FIGE
        }
        // ——— ECL4 · P3 : LA SPIRALE EN ÉCHO AU PRISME (2 bras) — UNE FOIS SUR
        // DEUX inverses seulement (sinon trop dense). Elle NAÎT sa CHARGE
        // (ECL4_SP_ANN s) ; si la spirale court déjà ou si la voie est occupée,
        // ELLE MANQUE son tour (le compteur aura PAIRÉ — permissif, jamais forcé).
        if (this.phaseN >= 3) {
          this.eclSpC = 1 - this.eclSpC;      //   le compteur PAIRE…
          // ECL8 : elle NAÎT SEULE — jamais pendant un gros coup (le rayon
          // l'annonce ou le balaye) ; sinon elle MANQUE son tour (permissif).
          if (this.eclSpC === 1 && this.eclSpSt === 0 && !this.eclBusy() && !this.eclBigOn()) this.eclSpir(); //   …et NAÎT
        }
      }
    } else {
      this.eclInvT -= dt;
      if (this.eclInvT <= E.teleT && !busy) {     // annoncée — jamais surprise
        this.eclInvTele = E.teleT;                // ECL7 — le télégraphe NAÎT :
        this.eclAnnCut();                         //   toute ANNONCE d'attaque MEURT (une attaque tirée FINIT)
      } else if (this.eclInvT < E.teleT) this.eclInvT = E.teleT; // OCCUPÉE : elle ATTEND (décalée)
    }

    // ——— LA RÈGLE : une ÉCLIPSE toutes les eclT[n-1] s — télégraphe (le
    // disque sombre GLISSE) puis 2,0 s de CŒUR À NU (« Frappe le cœur ! »).
    if (this.eclEclTele > 0) {                // LE TÉLÉGRAPHE compte (1,0 s)
      this.eclEclTele -= dt;
      if (this.eclEclTele <= 0) {             // ——— L'ÉCLIPSE NAÎT : le cœur EST À NU
        this.openState = 2;                   //   ×3 via OPEN_MUL (hit) — armure levée (armorOn)
        this.openT = E.eclOpen;               //   la durée se lit au HUD (barre dorée)
        this.eclOpenPing = true;              //   signal → main.js : « FRAPPE LE CŒUR ! »
      }
    } else if (this.openState === 2) {        // L'ÉCLIPSE DURE — openT compte ICI (À LA MAIN)
      if ((this.openT -= dt) <= 0) {          //   le bref instant EST PASSÉ —
        this.openState = 0;                   //   armure BAL-A : le cycle recommence
        this.openN++;                         //   journal X26 : une éclipse ACCOMPLIE
        this.eclEclT = E.eclT[this.phaseN - 1] || E.eclT[0]; // la prochaine est horodatée
      }
    } else {                                  // AU REPOS : l'horloge compte…
      if (this.eclBigOn() || (this.eclEruR && this.eclEruR.on)) {
        // ECL8 — GROS COUP OU ÉRUPTION EN VOL : l'horloge ATTEND (le garde-fou
        // de ECL7 ne la regardait pas) — la fenêtre d'éclipse sera PROPRE.
      } else {
        this.eclEclT -= dt;
        if (this.eclEclT < 0) this.eclEclT = 0;   // ELLE RESTE À 0 jusqu'à ce que la voie soit libre…
        if (this.eclEclT <= 0 && !busy) {         // …puis le télégraphe NAÎT dès que la voie est libre
          this.eclEclTele = E.teleT;              //   le télégraphe NAÎT (1,0 s)
          this.eclAnnCut();                       //   toute ANNONCE d'attaque MEURT (école du portail)
        }
      }
    }

    // ——— ECL2 : L'HORLOGE DES ATTAQUES DU SOLEIL (étape 2/4) — en état
    // SOLEIL et AU REPOS, une attaque toutes les ECL2_CAD s : ÉRUPTION
    // SOLAIRE ⇄ ORBES DE LUMIÈRE, en ALTERNANCE. Les annonces et les orbes
    // VIVENT leur vie (« une attaque en cours FINIT » — école prismAtk).
    this.tickEclAt(dt);
  }

  /** ECL1 — L'ÉCLIPSE EST OCCUPÉE : vrai si AUCUNE attaque ne doit DÉMARRER —
   *  pendant l'éclipse (openState = 2), SON télégraphe ou le télégraphe
   *  d'inversion. Les étapes 2-3 gardent LEUR porte avec ça (école prBusyOk) :
   *  le joueur frappe TRANQUILLE pendant l'annonce, l'éclipse et sa fenêtre. */
  eclBusy() { return this.openState === 2 || this.eclEclTele > 0 || this.eclInvTele > 0; }

  /** ECL8 — UN SEUL GROS COUP À LA FOIS : vrai si la SPIRALE est en charge/tir
   *  OU si le RAYON DE COURONNE est annoncé/en balayage. L'annonce du rayon se
   *  lit AUSSI (même condition que sa naissance dans tickEclAt — dès P2) :
   *  aucun des deux (ni leur annonce) ne démarre si eclBigOn(). L'ÉRUPTION
   *  n'ENTRE PAS ici — c'est une ZONE (l'onde en expansion), elle retient seule
   *  le télégraphe d'éclipse. Les orbes lentes (lumière/ombre) ELLES PASSENT :
   *  elles peuvent persister et voler pendant l'éclipse comme pendant un coup. */
  eclBigOn() {
    return this.eclSpSt !== 0 || this.eclCrSt !== 0 ||
      (this.eclAnnSt === 1 && this.phaseN >= 2 && this.eclAnnM && (this.eclFlip || this.eclAnnCombo));
  }

  /** ECL7 — UN TÉLÉGRAPHE NAÎT (inversion OU éclipse) : toute ANNONCE d'attaque
   *  EN COURS EST ANNULLÉE — l'éruption et les orbes ne se lancent PAS pendant
   *  l'anneau qui se ferme ni le disque sombre qui glisse. Une attaque déjà
   *  TIRÉE ne bouge pas : elle FINIT sa vie (« une attaque en cours FINIT »). */
  eclAnnCut() { if (this.eclAnnSt === 1) { this.eclAnnSt = 0; this.eclAnnT = 0; this.eclAnnCombo = false; } }

  /** ECL1/ECL2 — RÈGLE CHI8 : libère TOUTES les entrées dangers de l'ÉCLIPSE —
   *  appelé à CHAQUE changement de phase (eclOnPhase), À LA MORT (hit/book) et
   *  hors combat. ECL2 : les cases 'disc' des orbes (eclI, famille own = 7),
   *  l'onde de l'ÉRUPTION (eclEruR) — et LES MACHINES repartent propres
   *  (école prRelAll). `on = false, own = 0` : chaque case respire. Zéro allocation. */
  eclRelAll() {
    for (let j = 0; j < this.eclI.length; j++) {
      const i = this.eclI[j];
      if (i >= 0) { const d = this.dangers[i]; if (d.own === 7) { d.on = false; d.own = 0; } this.eclI[j] = -1; }
    }
    // ECL2 — les orbes MOURRENT (leurs cases viennent de respirer ci-dessus)
    // et l'onde d'éruption se tait : les machines repartent propres (prRelAll).
    for (let k = 0; k < this.eclOr.length; k++) { const o = this.eclOr[k]; o.on = false; }
    this.eclRelRing();
    // ECL3 — LE RAYON DE COURONNE : sa entrée 'beam' RESPIRE et le balayage SE TAIT.
    if (this.eclCrI >= 0) { const d = this.dangers[this.eclCrI]; if (d.own === 7) { d.on = false; d.own = 0; } this.eclCrI = -1; }
    this.eclCrSt = 0; this.eclCrT = 0;
    // ECL4 — LA SPIRALE P3 : sa entrée 'spiral' RESPIRE et sa machine SE TAIT ;
    // le COMBO en cours S'EFFACE (le scheduleur repart NET — école prRelAll).
    if (this.eclSpDi >= 0) { const d = this.dangers[this.eclSpDi]; if (d.own === 7) { d.on = false; d.own = 0; } this.eclSpDi = -1; }
    this.eclSpSt = 0; this.eclSpT = 0;
    this.eclAnnCombo = false;
    this.eclAnnSt = 0; this.eclAnnT = 0;
  }

  /** ECL2 — CHI8 (éruption) : tue l'onde de l'ÉRUPTION et libère sa entrée
   *  'ring'. Case réutilisée : l'ancienne part D'ABORD ; le pool `rings` vit
   *  depuis le spawn (école prRelRing). */
  eclRelRing() {
    const r = this.eclEruR;
    if (r) {
      r.on = false;
      const i = r.di;
      if (i >= 0) { const d = this.dangers[i]; d.on = false; d.own = 0; r.di = -1; }
      this.eclEruR = null;
    }
  }

  /** ECL2/ECL3 — LE SCHEDULEUR DES ATTAQUES (école prismAtk) : AU REPOS, une
   *  attaque toutes les ECL2_CAD s — le camp se lit dans `eclSun` : SOLEIL →
   *  ÉRUPTION SOLAIRE ⇄ ORBES DE LUMIÈRE ; LUNE (ECL3) → ORBES D'OMBRE ⇄ RAYON
   *  DE COURONNE (dès P2 — en P1 : les ombres seules). L'ALTERNANCE `eclFlip`
   *  EST PARTAGÉE entre les créneaux. L'ANNONCE vit sa vie ; orbes et rayon
   *  VIVENT eux aussi pendant l'éclipse et l'inversion (« une attaque en cours
   *  FINIT »). L'horloge `eclAtT` ne compte QU'AU REPOS : jamais pendant
   *  eclBusy() ni tant qu'une annonce court. */
  tickEclAt(dt) {
    const E = X11A.eclipse;            // ECL7 — teleT se LIT pour la fenêtre des annonces
    if (this.eclAnnSt === 1) {                // ——— L'ANNONCE compte (elle SE LIT au dessin)…
      this.eclAnnT -= dt;
      // ECL3 — LA LIGNE FINE du rayon de couronne SUIT le joueur… puis SE FIGE :
      // dans les ECL3_CR_LOCK dernières secondes, la direction est PLANTÉE (eclCrA).
      // ECL4 — le COMBO suit la MÊME règle (sa ligne SE FIGE aussi).
      if (this.eclAnnM && (this.eclFlip || this.eclAnnCombo) && this.phaseN >= 2 && this.eclAnnT > ECL3_CR_LOCK)
        this.eclCrA = Math.atan2(this.py - this.y, this.px - this.x);
      if (this.eclAnnT <= 0) {                // …FINIE : L'ATTAQUE NAÎT —
        this.eclAnnSt = 0;                    //    le créneau est JOUÉ (l'alternance a déjà tourné)
        const combo = this.eclAnnCombo;       // ECL4 — le COMBO : la SIGNATURE NAÎT, sans alterner…
        this.eclAnnCombo = false;             //    …et le scheduleur reprend la main (créneau suivant)
        if (!this.eclAnnM) {                  //    ——— LE CAMP DU SOLEIL :
          if (this.eclFlip || combo) this.eclErupt(); //  ÉRUPTION SOLAIRE…
          else this.eclOrbes(0);              //    …ou ORBES DE LUMIÈRE
        } else if ((this.eclFlip || combo) && this.phaseN >= 2) this.eclCrown(); // ECL3 — RAYON DE COURONNE…
        else this.eclOrbes(1);                //    …ou ORBES D'OMBRE (le seul jeu de la LUNE en P1)
      }
    }
    // ——— LES ORBES VIVENT leur vie : guidage LÉGER vers le joueur, leur
    // entrée 'disc' RÉÉCRITE à leur position chaque frame ; la mort (fin de
    // vie ou sortie d'écran) LIBÈRE sa case — RÈGLE CHI8.
    for (let k = 0; k < this.eclOr.length; k++) { const o = this.eclOr[k];
      if (!o.on) continue;
      const ta = Math.atan2(this.py - o.y, this.px - o.x); // le CAP vers le joueur
      let da = ta - o.a;                                    // l'ÉCART le plus COURT…
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      const mx = ECL2_ORB_TURN * dt;                        // …tourné AU PLUS à ECL2_ORB_TURN rad/s
      o.a += Math.max(-mx, Math.min(mx, da));               // GUIDAGE LÉGER : elle RAVIALE vers toi
      o.x += Math.cos(o.a) * o.v * dt;        // ECL3 — LA VITESSE EST CELLE DE L'ORBE
      o.y += Math.sin(o.a) * o.v * dt;        // (lumière 90 · ombre 80 — paramétrées AU SPAWN)
      if ((o.trT -= dt) <= 0) {        // LA TRAÎNÉE : un point poolé par pas — buffer circulaire
        o.trT = 0.1;                   // (échantillonné : la trace SE LIT sans noyer l'orbe)
        o.tr[o.trI].x = o.x; o.tr[o.trI].y = o.y;
        o.trI = (o.trI + 1) % ECL2_TR_N;
      }
      const slot = this.eclI[k];       // SA case 'disc' (eclI) — suivie chaque frame…
      if ((o.life -= dt) <= 0 || o.x < -60 || o.x > W + 60 || o.y < -60 || o.y > H + 60) {
        o.on = false;                  // ——— MORT : la case RESPIRE (CHI8)…
        if (slot >= 0) { const d = this.dangers[slot]; if (d.on && d.own === 7) { d.on = false; d.own = 0; } this.eclI[k] = -1; }
        continue;
      }
      if (slot >= 0) { const d = this.dangers[slot]; // …ET ELLE SUIT l'orbe (réécriture — école FX4)
        d.on = true; d.own = 7; d.kind = 'disc';
        d.x = o.x; d.y = o.y; d.r = ECL2_ORB_R;
        d.lethal = true; d.graze = ECL2_ORB_GRAZE; d.fx = o.fx; // ECL3 — 'ebloui' (lumière) · 'ralenti' (ombre)
      }
    }
    // ——— ECL3 : LE RAYON DE COURONNE BALAIE ±ECL3_CR_SW autour de la direction
    // FIGÉE ; SA entrée 'beam' est RÉÉCRITE chaque frame (école FX4 — le segment
    // PART du boss jusqu'AU BORD) puis LIBÉRÉE à la fin — RÈGLE CHI8. Le balayage
    // SURVIT à l'éclipse et à l'inversion (« une attaque en cours FINIT »).
    if (this.eclCrSt === 1) {
      this.eclCrT -= dt;
      if (this.eclCrT <= 0) {               // ——— FIN DU BALAYAGE : la case RESPIRE (CHI8)…
        if (this.eclCrI >= 0) { const d = this.dangers[this.eclCrI]; if (d.on && d.own === 7) { d.on = false; d.own = 0; } this.eclCrI = -1; }
        this.eclCrSt = 0;
      } else {                              // …PENDANT CE TEMPS : l'ANGLE BALAIE et le 'beam' SUIT
        const f = 1 - this.eclCrT / ECL3_CR_SWEEP;                    // 0 → 1 : le passage
        const a = this.eclCrA + this.eclCrS * ECL3_CR_SW * (2 * f - 1); // de −sw À +sw autour de la figée
        const L = Math.hypot(Math.max(this.x, W - this.x), Math.max(this.y, H - this.y)) + 40; // jusqu'AU BORD (le coin le PLUS LOIN)
        let i = this.eclCrI;
        if (i < 0) { i = this.dangerFree(7); this.eclCrI = i; }       // pool plein → il BALAIE SANS morsure (repli FX4)
        if (i >= 0) { const d = this.dangers[i];                       // …ET LE 'beam' SUIT le rayon (réécriture — FX4)
          d.on = true; d.own = 7; d.kind = 'beam';
          d.x0 = this.x; d.y0 = this.y;                                // DEPUIS LE BOSS…
          d.x1 = this.x + Math.cos(a) * L; d.y1 = this.y + Math.sin(a) * L; // …JUSQU'AU BORD
          d.w = ECL3_CR_W; d.lethal = true; d.graze = ECL3_CR_GRAZE; d.fx = 'ralenti';
        }
      }
    }
    // ——— ECL4 : LA SPIRALE P3 VIT SA MACHINE ICI (école prismSpir — le tir
    // SURVIT à l'éclipse et aux inverses « une attaque en cours FINIT ») :
    // CHARGE (ECL4_SP_ANN s — dessinée par drawEclSpir) → TIR (ECL4_SP_FIRE s).
    if (this.eclSpSt !== 0) this.tickEclSp(dt);
    if (this.eclBusy() || this.eclAnnSt !== 0) return; // l'horloge ATTEND — jamais pendant l'éclipse ni une annonce
    this.eclAtT += dt;                 // ——— AU REPOS : le créneau compte…
    if (this.eclAtT < ECL2_CAD) return;
    this.eclAtT = 0;
    this.eclFlip = !this.eclFlip;      // …JOUE le créneau : l'ALTERNANCE EST PARTAGÉE (chaque camp sa paire)
    // ——— ECL7 : LA DURÉE SE CALCULE AVANT DE NAÎTRE. Si le prochain
    // télégraphe (inversion OU éclipse — aucun des deux n'est actif ici :
    // eclBusy() venait de rendre faux) tombe dans MOINS que la durée de
    // l'annonce + 0,3 s, le créneau SE TAIT : aucune annonce ne démarre
    // pour être coupée en route par l'anneau ou le disque sombre.
    let annT;
    if (this.eclSun) {                 // ——— LE CAMP DU SOLEIL : éruption ⇄ orbes de LUMIÈRE
      this.eclAnnM = false;
      if (this.eclFlip) annT = ECL2_ERU_ANN;                                    // 1,0 s : le disque GONFLE et BLANCHIT
      else { this.eclOrA0 = Math.random() * Math.PI * 2; annT = ECL2_ORB_ANN; } // 0,9 s : trois points
    } else {                           // ——— ECL3 · LE CAMP DE LA LUNE : ombres ⇄ rayon de couronne (dès P2)
      this.eclAnnM = true;             //   en P1 le créneau « couronne » JOUE des ombres (seul jeu de la lune)
      if (this.eclFlip && this.phaseN >= 2 && !this.eclBigOn()) annT = ECL3_CR_ANN; // ECL8 — jamais pendant un gros coup
      else { this.eclOrA0 = Math.random() * Math.PI * 2; annT = ECL2_ORB_ANN; } // quatre points d'OMBRE (l'école P1)
    }
    const teleIn = Math.min(Math.max(0, this.eclInvT - E.teleT), Math.max(0, this.eclEclT)); // le PROCHAIN télégraphe
    if (teleIn < annT + 0.3) return;   // ——— TROP PROCHE : PAS d'annonce (le créneau est perdu, permissif)
    this.eclAnnSt = 1;                 // l'annonce NAÎT — elle SE LIT (le dessin la peint)
    this.eclAnnT = annT;
  }

  /** ECL2 — L'ÉRUPTION SOLAIRE (attaque 1/2, en alternance avec les orbes) :
   *  l'annonce (ECL2_ERU_ANN s — dessinée par drawEclipseFX) EST FINIE. NAÎT
   *  maintenant : l'onde pushRing (vitesse ECL2_ERU_V, rMax H×0,8, w
   *  ECL2_ERU_W, lethal · graze ECL2_ERU_GRAZE · fx 'ebloui' — par-dessus le
   *  trait, le sprite shockwave-ring TEINTE OR '#ffb347' en 'lighter', école
   *  CHI11) + ECL2_ERU_SH éclats radiaux TEINTÉS OR à ECL2_ERU_SHV px/s
   *  (pushSigAt — le pool de tirs vit sa vie ; RIEN de réservé). L'onde est
   *  RÉFÉRENCÉE (eclEruR, école prAnneau) pour se libérer à tout moment. */
  eclErupt() {
    this.eclRelRing();                  // CHI8 — case réutilisée : l'ancienne onde part D'ABORD
    this.eclEruR = this.pushRing(this.x, this.y, ECL2_ERU_V, H * 0.8, ECL2_ERU_W, 'ebloui', true, ECL2_ERU_GRAZE, 0);
    const a0 = Math.random() * Math.PI * 2; // décalage au hasard — jamais la même leçon
    for (let k = 0; k < ECL2_ERU_SH; k++) {
      const a = a0 + (k * Math.PI * 2) / ECL2_ERU_SH;
      const b = this.pushSigAt(this.x, this.y, a, ECL2_ERU_SHV, 9);
      if (b) b.color = '#ffb347';       // TEINTÉS OR — le liseré BAL-A suit la bille
    }
  }

  /** ECL2/ECL3 — LES ORBES, DEUX CAMS UN SEUL CODE : `moon` faux → ORBES DE
   *  LUMIÈRE (3 orbes d'or, fx 'ebloui') ; VRAI → ORBES D'OMBRE (ECL3 : 4 orbes
   *  noir-violet, fx 'ralenti'). Elles naissent AUTOUR DU DISQUE aux angles
   *  `eclOrA0` (tirés au hasard À L'ANNONCE — les points de l'annonce SONT leurs
   *  places) et volent vers le joueur (guidage léger — tickEclAt). Chacune PORTE
   *  une entrée 'disc' du contrat (r ECL2_ORB_R, lethal · graze ECL2_ORB_GRAZE —
   *  le fx EST paramétré : o.fx) QUI LA SUIT et se LIBÈRE à sa mort. Case
   *  réutilisée : l'ancienne entrée part D'ABORD (CHI8) ; pool plein → l'orbe
   *  vit SANS morsure (jamais d'allocation — école FX4). */
  eclOrbes(moon) {
    const a0 = this.eclOrA0;            // les angles de l'annonce — les points SONT les orbes
    const N = moon ? ECL3_MOB_N : ECL2_ORB_N; // le nombre D'ORBES DU CAMP (4 ombres · 3 lumières)
    for (let k = 0; k < N; k++) {
      const o = this.eclOr[k];
      let i = this.eclI[k];
      if (i >= 0) { const d = this.dangers[i]; if (d.own === 7 && d.on) { d.on = false; d.own = 0; } this.eclI[k] = -1; } // CHI8 — l'ancienne LIBÉRÉE
      o.on = true; o.life = ECL2_ORB_LIFE;
      // ——— LE PARAMÉTRAGE DU CAMP (même code, deux leçons) :
      o.v = moon ? ECL3_MOB_V : ECL2_ORB_V;          // 80 px/s (lentes) · 90 px/s
      o.fx = moon ? 'ralenti' : 'ebloui';            // le frôlement RALENTIT · l'éblouissement aveugle
      o.col = moon ? ECL3_MOB_COL : X11A.eclipse.sunC; // corps noir-violet · or du SOLEIL
      o.ac = moon ? ECL3_MOB_ACC : '#ffb347';        // l'accent (halo + traînée)
      const a = a0 + (k * Math.PI * 2) / N;
      o.a = a;                          // départ RADIAL — puis le guidage léger la ravigole
      o.x = this.x + Math.cos(a) * ECL2_ORB_SPAWN;
      o.y = this.y + Math.sin(a) * ECL2_ORB_SPAWN;
      o.trI = 0; o.trT = 0;             // la traînée repart NETTE (poolée)
      for (let q = 0; q < ECL2_TR_N; q++) { o.tr[q].x = o.x; o.tr[q].y = o.y; }
      i = this.dangerFree(7);           // sa place (famille 7 : les 'disc' de l'Éclipse) — −1 : repli sans morsure
      this.eclI[k] = i;
      if (i >= 0) { const d = this.dangers[i];       // ECL6 — RÉSERVE IMMÉDIATE : la case est marquée 'on'
        d.on = true; d.own = 7; d.kind = 'disc';     // DÈS À PRÈS — sinon dangerFree renvoie LA MÊME case
        d.x = o.x; d.y = o.y; d.r = ECL2_ORB_R;      // libre à chaque tour de la boucle et les orbes se
        d.lethal = true; d.graze = ECL2_ORB_GRAZE; d.fx = o.fx; // partagent UNE seule zone. Le tick ne fait
      }                                              // que LA SUIVRE (réécriture — école FX4, inchangé).
    }
  }

  /** ECL3 — LE RAYON DE COURONNE (dès P2) : l'annonce (ECL3_CR_ANN s — la ligne
   *  fine violette qui SUIT le joueur puis SE FIGE) EST FINIE. NAÎT maintenant :
   *  `fxHit = 1` au départ (le jus — main.js paie et remet à 0), puis le
   *  balayage ±ECL3_CR_SW autour de la direction FIGÉE `eclCrA` court
   *  ECL3_CR_SWEEP s — tickEclAt LE FAIT (la entrée 'beam' y est RÉÉCRITE puis
   *  LIBÉRÉE à la fin — CHI8). Le sens du balayage est TIRÉ AU SORT : jamais la
   *  même leçon. Case réutilisée : `eclRelAll` libère l'ancienne D'ABORD. */
  eclCrown() {
    this.fxHit = Math.max(this.fxHit, 1);             // le jus DU DÉPART (coup moyen)
    this.eclCrS = Math.random() < 0.5 ? -1 : 1;       // le sens CHANGE — jamais la même leçon
    this.eclCrT = ECL3_CR_SWEEP;                      // le balayage NAÎT (tickEclAt LE FAIT VIVRE)
    this.eclCrSt = 1;
  }

  /** ECL4 — LA SPIRALE DE L'ÉCLIPSE (P3, UNE FOIS SUR DEUX inverses — le
   *  compteur `eclSpC`) : l'ÉCHO AU PRISME À DEUX BRAS. NAÎT sa CHARGE
   *  (ECL4_SP_ANN s — « charge au centre », dessinée par drawEclSpir) ; le TIR
   *  vit dans tickEclSp. RÈGLE : aucune attaque ne démarre si eclBusy() — le
   *  compteur PAIRE à chaque inverse P3, mais MANQUE son tour si la spirale
   *  court déjà ou si la voie est occupée (permissif : jamais forcé). */
  eclSpir() {
    this.eclSpSt = 1;                          // LA CHARGE NAÎT (l'annonce SE LIT au dessin)
    this.eclSpT = 0;
  }

  /** ECL4 — LA MACHINE DE LA SPIRALE (école prismSpir) : 1 LA CHARGE
   *  (ECL4_SP_ANN s) → 2 LE TIR (ECL4_SP_FIRE s) : `ang` TOURNE à ECL4_SP_W
   *  rad/s dans le sens FIGÉ `eclSpS` (tiré au sort AU NAÎTRE — jamais la même
   *  leçon), la entrée 'spiral' du contrat FX4 (arms · curl · r · len · w —
   *  main.js la teste) SUIT le cœur du boss (réécriture — école FX4). À la FIN :
   *  eclRelSp — CHI8. Pool plein : elle vit SANS morsure (repli FX4 — jamais
   *  d'allocation). */
  tickEclSp(dt) {
    if (this.eclSpSt === 1) {                  // ——— LA CHARGE compte…
      this.eclSpT += dt;
      if (this.eclSpT < ECL4_SP_ANN) return;
      this.eclSpSt = 2; this.eclSpT = 0;       // ——— LE TIR NAÎT :
      this.fxHit = Math.max(this.fxHit, 1);    //   le jus DU DÉPART (main.js paie)
      this.eclSpA = Math.random() * Math.PI * 2; //  l'angle de départ — jamais la même leçon
      this.eclSpS = Math.random() < 0.5 ? -1 : 1; // LE SENS AU HASARD (FIGÉ au départ)
      this.eclSpFx = this.eclSun ? 'ebloui' : 'ralenti'; // le camp DU TIR — FIGÉ (jamais changé en vol)
      const i = this.dangerFree(7);            //   sa place (famille 7 : l'Éclipse)
      this.eclSpDi = i;
      if (i >= 0) { const d = this.dangers[i];
        d.on = true; d.own = 7; d.kind = 'spiral';
        d.x = this.x; d.y = this.y;            // le CŒUR — suivi chaque frame
        d.arms = ECL4_SP_ARMS; d.curl = ECL4_SP_CURL;
        d.r = ECL4_SP_R; d.len = ECL4_SP_LEN; d.w = ECL4_SP_WD;
        d.lethal = true; d.graze = ECL4_SP_GRAZE; d.fx = this.eclSpFx;
      }
      return;
    }
    this.eclSpT += dt;                         // ——— LE TIR VIT : la spirale TOURNE
    this.eclSpA += this.eclSpS * ECL4_SP_W * dt; //  (0,8 rad/s — le sens est FIGÉ au départ)
    const i = this.eclSpDi;
    if (i >= 0) { const d = this.dangers[i];
      if (d.on && d.own === 7) { d.x = this.x; d.y = this.y; d.ang = this.eclSpA; }
      else this.eclSpDi = -1;                  // la place a été prise : elle vit sans morsure
    }
    if (this.eclSpT >= ECL4_SP_FIRE) this.eclRelSp(); // ——— CHI8 : à la FIN, la case respire
  }

  /** ECL4 — CHI8 (spirale) : libère sa entrée 'spiral' ; la machine repart au
   *  repos (école prRelSpir). Case réutilisée : l'ancienne est déjà libérée
   *  (eclRelAll — changement de phase, mort, hors combat). */
  eclRelSp() {
    const i = this.eclSpDi;
    if (i >= 0) { const d = this.dangers[i]; if (d.own === 7) { d.on = false; d.own = 0; } this.eclSpDi = -1; }
    this.eclSpSt = 0; this.eclSpT = 0;
  }

  /** ECL1 — LES FX DE L'ÉCLIPSE (coordonnées LOCALES, translate déjà posé par
   *  draw) : la TEINTE DE L'ÉTAT — SOLEIL or ou LUNE violet (overlay 'lighter'
   *  SUR L'IMAGE D'ÈRE + halo de cette couleur ; le disque PULSE en
   *  télégraphe) · l'ANNEAU QUI SE FERME annonce l'inversion (teinte de
   *  l'état SUIVANT) · le télégraphe d'éclipse : le disque sombre GLISSE vers
   *  le centre · PENDANT LA RÈGLE (openState = 2) : disque noir au centre +
   *  COURONNE D'OR pulsée ('lighter'). Que traits et blits — l'école du
   *  « canvas run +0 ». */
  drawEclipseFX(ctx, s) {
    const E = X11A.eclipse;
    const oi = s.outer, ni = s.inner; // images d'ère — cuites au prewarm
    if (!oi || !ni) return;            // pas encore cuites : RIEN à peindre
    const col = this.eclSun ? E.sunC : E.moonC; // la couleur de l'état COURANT
    const tele = this.eclInvTele > 0 || this.eclEclTele > 0; // une annonce se lit
    const S = oi.S, R = S * 0.5;
    // ——— ECL7 · LA LISIBILITÉ DE L'ÉCLIPSE : pendant la RÈGLE (openState 2)
    // tout le décor SE TAIT à alpha 0,25 (indicateur sun-moon-core, halo
    // d'état, solar-flare) — le cœur NOIR À COURONNE D'OR DOIT SE LIRE.
    const ecl = this.openState === 2;
    // ——— ECL5 · L'INDICATEUR D'ÉTAT EN SPRITES : `sun-moon-core` centré sur
    // le corps (≈ 1,2 × le disque), frames selon `eclSun` — 0-1 SOLEIL · 2-3
    // LUNE, alternance ~4 images/s (DEUX ÉTATS, pas une boucle). À la place
    // de l'overlay de teinte d'ECL1 ; le HALO coloré dessous RESTE. REPLI
    // (!vfxReady) : l'overlay 'lighter' des images d'ère + la teinte (ECL1).
    const SMC = vfxReady('sun-moon-core') ? vfxImg('sun-moon-core') : null;
    if (SMC) {
      const b = ((this.time * 4) | 0) & 1;     // ~4 images/s : l'ALTERNANCE se lit
      const f = (this.eclSun ? 0 : 2) + b;    // frames 0-1 SOLEIL · 2-3 LUNE — l'ÉTAT se lit
      const d = S * 1.2;                      // ≈ 1,2 × le disque
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = ecl ? 0.25 : tele ? 0.8 + 0.2 * Math.sin(this.time * 18) : 1; // ECL7 — l'éclipse ÉTAINT ; télégraphe : PULSE
      ctx.drawImage(SMC, f * 96, 0, 96, 96, -d / 2, -d / 2, d, d);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    } else {                                  // — REPLI (formes ECL1) : la TEINTE DE L'ÉTAT —
      ctx.globalCompositeOperation = 'lighter'; // overlay sur l'image d'ère (elle s'éclaire aux
      ctx.globalAlpha = (ecl ? 0.25 : 1) * (tele ? 0.32 + 0.12 * Math.sin(this.time * 18) : 0.26); // couleurs du camp)
      ctx.drawImage(bossBlit(ctx, oi.img, oi.S, this.kind + ':eclO', 'n'), -S / 2, -S / 2, S, S);
      ctx.drawImage(bossBlit(ctx, ni.img, ni.S, this.kind + ':eclI', 'n'), -ni.S / 2, -ni.S / 2, ni.S, ni.S);
      ctx.globalAlpha = (ecl ? 0.25 : 1) * (tele ? 0.36 : 0.22);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(0, 0, R * 1.02, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    // — le HALO de la couleur de l'état : à un coup d'œil, QUEL camp.
    ctx.strokeStyle = col;
    ctx.shadowColor = col;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = ecl ? 0.25 : tele ? 0.5 + 0.25 * Math.sin(this.time * 18) : 0.4; // ECL7 — l'éclipse ÉTAINT le halo d'état
    ctx.beginPath(); ctx.arc(0, 0, R * 1.12, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    // — l'ANNEAU QUI SE FERME : l'inversion s'annonce, TEINTE DE L'ÉTAT SUIVANT.
    if (this.eclInvTele > 0) {
      const f = Math.max(0, this.eclInvTele / E.teleT); // 1 → 0 : l'anneau se referme sur le boss
      ctx.strokeStyle = this.eclSun ? E.moonC : E.sunC; //   le PROCHAIN camp se lit
      ctx.globalAlpha = 0.3 + 0.45 * (1 - f);
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, R * 1.2 + S * 0.9 * f, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      // ——— ECL4 · P3 STROBE « PHOTOSENSIBLE » : pendant LE TÉLÉGRAPHE
      // D'INVERSION, SEUL LE DISQUE DU BOSS (jamais le plein écran) ALTERNE les
      // DEUX teintes SOMBRES — or #b8862a ⇄ violet #4b3a8f (contraste MODÉRÉ,
      // jamais blanc pur ↔ noir) — à ECL4_ST_HZ MAX (2,5 Hz), en FONDU
      // SINUSOÏDAL (pas de bascule franche). « Flashs réduits » : PAS
      // d'alternance — un LISÉRÉ de la teinte de l'état SUIVANT pulse DOUCEMENT.
      if (this.phaseN >= 3) {
        if (this.eclNoFlash) {                 // ——— « Flashs réduits » : le liseré…
          ctx.strokeStyle = this.eclSun ? E.moonC : E.sunC; // …de l'état SUIVANT…
          ctx.lineWidth = 3;                   //   …AUTOUR du disque,
          ctx.globalAlpha = 0.4 + 0.18 * Math.sin(this.time * 2.6); // …QUI PULSE DOUCEMENT
          ctx.beginPath(); ctx.arc(0, 0, R * 1.26, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 1;
        } else {                               // ——— LE STROBE : le disque ALTERNE…
          const m = 0.5 + 0.5 * Math.sin(this.time * ECL4_ST_HZ * Math.PI * 2); // [0,1] sinusoïdal
          ctx.globalCompositeOperation = 'lighter'; // …EN FONDU SINUSOÏDAL (2,5 Hz MAX) :
          ctx.globalAlpha = 0.4 * (1 - m);     //   l'or SOMBRE s'EFFACE…
          ctx.fillStyle = ECL4_ST_A;           //   '#b8862a'…
          ctx.beginPath(); ctx.arc(0, 0, R * 1.02, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 0.4 * m;           //   …LE VIOLET SOMBRE BRILLE…
          ctx.fillStyle = ECL4_ST_B;           //   '#4b3a8f' — contraste MODÉRÉ
          ctx.beginPath(); ctx.arc(0, 0, R * 1.02, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
        }
      }
    }
    // — LE TÉLÉGRAPHE D'ÉCLIPSE : le disque sombre GLISSE vers le centre…
    if (this.eclEclTele > 0) {
      const f = Math.max(0, this.eclEclTele / E.teleT); // 1 → 0 : …il ARRIVE AU CENTRE
      ctx.fillStyle = '#0a0812';
      ctx.globalAlpha = 0.5 + 0.4 * (1 - f);
      ctx.beginPath(); ctx.arc((1 - f) * S * 0.55, -(1 - f) * S * 0.3, R * (0.62 + 0.4 * (1 - f)), 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // ——— ECL2 : LES ANNONCES DES ATTAQUES DU SOLEIL (eclAnnSt = 1 — elles SE
    // LISENT : le créneau n'attrape JAMAIS le joueur sans prévenir).
    if (this.eclAnnSt === 1) {
      const sig = this.eclFlip || this.eclAnnCombo; // ECL4 — le COMBO se DESSINE comme son camp
      if (!this.eclAnnM && sig) {              //     L'ÉRUPTION : le disque GONFLE et BLANCHIT…
        if (!vfxReady('solar-flare')) {        // ECL5 — le SPRITE porte l'annonce (bloc plus bas) : LES FORMES ne tiennent QUE LE repli
          const f = 1 - Math.max(0, this.eclAnnT) / ECL2_ERU_ANN; // 0 → 1 : la chaleur MONTE
        const sw = R * (1 + 0.22 * f);         // …IL GONFLE…
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#fff3d6';             // …ET BLANCHIT (blanc chaud — l'alerte du soleil)
        ctx.globalAlpha = 0.2 + 0.45 * f;
        ctx.beginPath(); ctx.arc(0, 0, sw, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffb347';           // …LES FLAMMÈCHES partent du bord…
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.35 + 0.45 * f;     // …ELLES S'ALLONGENT et RAYONNENT
        ctx.beginPath();
        for (let k = 0; k < ECL2_ERU_SH; k++) { // UN SEUL path — zéro allocation
          const a = (k * Math.PI * 2) / ECL2_ERU_SH + this.time * 0.7;
          const r1 = sw + 8 + 30 * f;
          ctx.moveTo(Math.cos(a) * (sw + 4), Math.sin(a) * (sw + 4));
          ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        }                                       // ECL5 — fin du REPLI (le sprite porte l'annonce)
      } else if (!this.eclAnnM) {              // LES ORBES DE LUMIÈRE : TROIS POINTS LUMINEUX naissent AUTOUR du disque…
        const g = 1 - Math.max(0, this.eclAnnT) / ECL2_ORB_ANN; // 0 → 1 : la lumière MONTE…
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#ffb347';
        for (let k = 0; k < ECL2_ORB_N; k++) { // …aux MÊMES angles que leur naissance (eclOrA0)
          const a = this.eclOrA0 + (k * Math.PI * 2) / ECL2_ORB_N;
          const pr = 2.5 + 6 * g;              // …et ILS GROSSENT jusqu'à devenir les orbes
          ctx.globalAlpha = 0.3 + 0.65 * g;
          ctx.beginPath(); ctx.arc(Math.cos(a) * ECL2_ORB_SPAWN, Math.sin(a) * ECL2_ORB_SPAWN, pr, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      } else if (sig && this.phaseN >= 2) {    // ECL4 — le COMBO LUNE : même ligne…
        // ——— ECL3 · LE RAYON DE COURONNE : UNE LIGNE FINE VIOLETTE depuis le
        // boss — elle SUIT le joueur (eclCrA, réécrit par tickEclAt) puis SE
        // FIGE : dans les ECL3_CR_LOCK dernières secondes la ligne est DÉJÀ
        // PLANTÉE et ELLE PULSE (le tir se lit venir).
        const g = 1 - Math.max(0, this.eclAnnT) / ECL3_CR_ANN; // 0 → 1 : la couronne SE TEND…
        const L = Math.hypot(Math.max(this.x, W - this.x), Math.max(this.y, H - this.y)) + 40; // jusqu'AU BORD
        const lock = this.eclAnnT <= ECL3_CR_LOCK;             // ELLE EST FIGÉE — elle PULSE
        ctx.strokeStyle = ECL3_CR_COL;
        ctx.lineWidth = 1 + 2 * g;             // …ET S'ÉPAISIT à mesure qu'elle va TIRER
        ctx.globalAlpha = lock ? 0.6 + 0.3 * Math.sin(this.time * 24) : 0.35 + 0.45 * g;
        ctx.shadowColor = ECL3_CR_COL;
        ctx.shadowBlur = 10 * g;
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(this.eclCrA) * L, Math.sin(this.eclCrA) * L); ctx.stroke();
        ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      } else {                                 // ——— ECL3 · LES ORBES D'OMBRE : QUATRE POINTS
        const g = 1 - Math.max(0, this.eclAnnT) / ECL2_ORB_ANN; // 0 → 1 : l'OMBRE MONTE…
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = ECL3_MOB_ACC;          // …VIOLETS (le noir se lirait mal sur la lune)
        for (let k = 0; k < ECL3_MOB_N; k++) { // …aux MÊMES angles que leur naissance (eclOrA0)
          const a = this.eclOrA0 + (k * Math.PI * 2) / ECL3_MOB_N;
          const pr = 2.5 + 6 * g;              // …et ILS GROSSENT jusqu'à devenir les orbes
          ctx.globalAlpha = 0.3 + 0.65 * g;
          ctx.beginPath(); ctx.arc(Math.cos(a) * ECL2_ORB_SPAWN, Math.sin(a) * ECL2_ORB_SPAWN, pr, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    // ——— ECL5 · L'ÉRUPTION SOLAIRE EN SPRITES : `solar-flare` centré sur le
    // boss PENDANT L'ANNONCE de l'éruption (le disque GONFLE de 1× à 1,6 ×)
    // ET PENDANT L'ONDE (eclEruR — référence pool, école prAnneau : plantée à
    // 1,6 ×). Frame EN BOUCLE ~12 images/s en 'lighter ; composite et alpha
    // remis. Zéro allocation. ECL7 — DEUX garde-fous : À L'INVERSION le dessin
    // EST COUPÉ (l'onde lancée CONTINUE — c'est une zone de danger ; seul
    // l'HABILLAGE s'arrête) · PENDANT LA RÈGLE tout le flare SE TAIT à 0,25.
    const ERU_ANN = this.eclAnnSt === 1 && !this.eclAnnM && (this.eclFlip || this.eclAnnCombo);
    if (this.eclSun && (ERU_ANN || (this.eclEruR && this.eclEruR.on))) { // ECL7 — en LUNE : RIEN de dessiné
      const SW = vfxReady('solar-flare') ? vfxImg('solar-flare') : null;
      if (SW) {
        const g = ERU_ANN ? 1 - Math.max(0, this.eclAnnT) / ECL2_ERU_ANN : 1; // 0 → 1 à l'annonce · PLANTÉ à 1 pendant l'onde
        const f = ((this.time * 12) | 0) % 6;    // BOUCLE ~12 images/s
        const d = S * (1 + 0.6 * g);             // la taille GONFLE de 1× à 1,6 × le disque
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = ecl ? 0.25 : 1;        // ECL7 — pendant l'éclipse le flare SE TAIT
        ctx.drawImage(SW, f * 128, 0, 128, 128, -d / 2, -d / 2, d, d);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }
    }
    // ——— ECL9 : « PENDANT LA RÈGLE : LE CŒUR EXPOSÉ » A DEMENAGÉ — le soleil
    // noir vit MAINTENANT dans drawEclSunNoir, APPELÉE À LA TOUTE FIN du
    // dessin du boss (après le corps générique et son halo) : RIEN ne se
    // dessine plus PAR-DESSUS. Les alpha 0,25 de `ecl` ci-dessus LUI PRÉPARENT
    // le décor (indicateur, halo d'état et flare atténués pendant la RÈGLE).
  }

  /** ECL9 — LE SOLEIL NOIR DE L'ÉCLIPSE : « PENDANT LA RÈGLE (openState = 2) :
   *  LE CŒUR EXPOSÉ, PAR-DESSUS TOUT LE CORPS » — appelé À LA TOUTE FIN de
   *  draw (après le corps générique ET son halo) : RIEN ne passe plus
   *  PAR-DESSUS (le grand halo et le remplissage clair du noyau sont évités —
   *  cf. `ecl2` dans draw). ECL7/ECL5 — `eclipse-core` à ×1,6 du disque en
   *  'lighter', PUIS LE DISQUE NOIR PLEIN ('source-over' : rayon 0,42 × LE
   *  disque, alpha 0,92) et SON FIN LISÉRÉ D'OR '#ffd166' (2 px, 'lighter',
   *  alpha 0,9) AU BORD : « UN SOLEIL NOIR AVEC UNE COURONNE D'OR » DOIT SE
   *  LIRE. REPLI (!vfxReady) : disque noir + double couronne d'or pulsée
   *  (ECL1). Coordonnées LOCALES (translate déjà posé par draw — comme
   *  drawEclipseFX). Zéro allocation : arcs et blits. */
  drawEclSunNoir(ctx) {
    if (this.openState !== 2) return;         // le soleil noir ne vit QUE pendant la RÈGLE
    const s = bossSprites(this.kind);         // sprites cuits au prewarm — zéro path ici (école drawWeave)
    const oi = s.outer;
    if (!oi || !oi.S) return;                 // pas encore cuit : RIEN à peindre
    const S = oi.S;                           // S : le DIQUE ; le disque noir vaut 0,42 × lui
    const Rc = S * 0.42;                      // ECL9 — rayon du disque noir : 0,42 × LE DISQUE
    ctx.globalAlpha = 1;                      // état NET : ce dessin FINIT le boss
    ctx.shadowBlur = 0;
    const EC = vfxReady('eclipse-core') ? vfxImg('eclipse-core') : null;
    if (EC) {
      const f = ((this.time * 10) | 0) % 6;   // BOUCLE ~10 images/s
      const d = S * 1.6;                      // ECL7 — ×1,6 : AU-DESSUS de tout le corps
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(EC, f * 96, 0, 96, 96, -d / 2, -d / 2, d, d);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#08060f';              // …LE DISQUE NOIR PLEIN, APRÈS la couronne…
      ctx.globalAlpha = 0.92;                 // …ECL9 — alpha PLEIN : le noir SE LIT…
      ctx.beginPath(); ctx.arc(0, 0, Rc, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; // …ET SON FIN LISÉRÉ D'OR AU BORD : la
      ctx.strokeStyle = '#ffd166';            //   couronne TENUE — fine, CHAUDE…
      ctx.lineWidth = 2;                      //   …LISIBLE au premier coup d'œil
      ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(0, 0, Rc, 0, Math.PI * 2); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;                    // LE CŒUR EST NOIR : l'éclipse SE LIT.
    } else {                                  // — REPLI (formes ECL1) : DISQUE NOIR + COURONNE
      ctx.fillStyle = '#08060f';              // …LE DISQUE NOIR
      ctx.globalAlpha = 0.92;                 // ECL9 — le MÊME alpha que le disque principal
      ctx.beginPath(); ctx.arc(0, 0, Rc, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; // …le MÊME FIN LISÉRÉ D'OR au bord du disque…
      ctx.strokeStyle = '#ffd166';            //   (le repli SE LIT AUSSI)
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(0, 0, Rc, 0, Math.PI * 2); ctx.stroke();
      const pu = 1 + Math.sin(this.time * 7) * 0.09; // la couronne RESPIRE — l'instant est BREF
      const E = X11A.eclipse;
      ctx.strokeStyle = E.sunC;               // …PENDANT LA DOUBLE COURONNE D'OR pulsée…
      ctx.shadowColor = E.sunC;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.arc(0, 0, Rc * 1.3 * pu, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1.5;                    // une SECOND couronne, plus fine et large
      ctx.globalAlpha = 0.45;
      ctx.beginPath(); ctx.arc(0, 0, Rc * 1.55 * pu, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  /** ECL2/ECL3 — LES ORBES EN DESSIN (lumière ET ombre — UN SEUL CODE : la
   *  couleur vient de l'ORBE, paramétrée au spawn) — orbe + halo 'lighter' qui
   *  RESPIRE (déphasé par orbe) + LA TRAÎNÉE — les points poolés de `o.tr`,
   *  du plus VIEUX au plus récent (l'orbe brille ; l'école des orbes X13e :
   *  cœur blanc, halo d'accent). ECL5 — l'ORBE D'OMBRE (o.fx 'ralenti') EST
   *  DESSINÉE PAR L'IMAGE `shadow-orb` (la traînée reste) ; les orbes de
   *  LUMIÈRE gardent leur dessin. Coordonnées LOCALES (translate déjà posé par
   *  draw — comme drawEclipseFX). Zéro allocation : que des arcs et un blit. */
  drawEclOrbs(ctx) {
    const or = this.eclOr; let any = false;
    for (let k = 0; k < or.length; k++) if (or[k].on) { any = true; break; }
    if (!any) return;                    // dormant : RIEN à peindre
    const SORB = vfxReady('shadow-orb') ? vfxImg('shadow-orb') : null; // ECL5 — l'image de l'orbe d'OMBRE (null : repli formes)
    ctx.save();                          // globalAlpha + composite restaurés ICI
    for (let k = 0; k < or.length; k++) { const o = or[k];
      if (!o.on) continue;
      // ——— ECL3 : LA COULEUR EST CELLE DE L'ORBE (paramétrée au SPAWN — le même
      // code peint la lumière OR et l'ombre noir-violet) ; le cœur BLANC reste.
      ctx.globalCompositeOperation = 'lighter'; // LA LUMIÈRE COULE…
      for (let q = 0; q < ECL2_TR_N; q++) {     // …ET SA TRAÎNÉE DERIÈRE ELLE
        const p = o.tr[(o.trI + q) % ECL2_TR_N]; // (le plus VIEUX d'abord — buffer circulaire)
        const f = (q + 1) / ECL2_TR_N;          // plus près de l'orbe = plus BRILLE
        ctx.globalAlpha = 0.3 * f;
        ctx.fillStyle = o.ac;
        ctx.beginPath(); ctx.arc(p.x - this.x, p.y - this.y, 1.5 + 6 * f, 0, Math.PI * 2); ctx.fill();
      }
      const x = o.x - this.x, y = o.y - this.y;
      if (SORB && o.fx === 'ralenti') {  // ECL5 — l'ORBE D'OMBRE EST L'IMAGE (la traînée ci-dessus reste)
        const d = ECL2_ORB_R * 2;        // sa taille — le diamètre de SA entrée 'disc' (r ECL2_ORB_R)
        ctx.globalAlpha = 0.95;          // ADDITIF ('lighter' déjà posé) — n = 1 : pas de frame
        ctx.drawImage(SORB, 0, 0, 48, 48, x - d / 2, y - d / 2, d, d);
        continue;                        // ——— les orbes de LUMIÈRE : corps + halo + cœur blanc
      }
      const pu = 1 + Math.sin(this.time * 9 + k * 2.1) * 0.12; // le halo RESPIRE (déphasé)
      ctx.globalAlpha = 0.45;            // LE HALO : la lumière AUTOUR de l'orbe…
      ctx.fillStyle = o.ac;
      ctx.beginPath(); ctx.arc(x, y, (ECL2_ORB_R + 6) * pu, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.95;            // …L'ORBE : son corps (or chaud · noir-violet)…
      ctx.fillStyle = o.col;
      ctx.beginPath(); ctx.arc(x, y, ECL2_ORB_R * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;               // …ET SON CŒUR BLANC (elle SE LIT de loin)
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  /** ECL3 — LE RAYON DE COURONNE EN DESSIN : la couronne BALAIE SE LIT —
   *  TROIS PASSES en 'lighter' : le LARGE halo violet (alpha 0,25) · LE MOYEN
   *  '#b48cff' · LE CŒUR BLANC NET (3 px). Si la planche `laser-core-beam` est
   *  cuite, ELLE — teintée '#9a7bff' (cuit UNE fois) — PORTE le cœur du rayon,
   *  en segments répétés dans le repère TOURNÉ (école MONO5). Le rayon LIT LA
   *  MÊME entrée 'beam' de dangers que sa morsure. Coordonnées LOCALES
   *  (translate déjà posé par draw — comme drawEclOrbs). Zéro allocation. */
  drawEclCrown(ctx) {
    if (this.eclCrSt !== 1 || this.eclCrI < 0) return; // dormant : RIEN à peindre
    const d = this.dangers[this.eclCrI];
    if (!d || !d.on) return;                    // la morsure s'est tue : le traitsuit
    const dx = d.x1 - this.x, dy = d.y1 - this.y; // la direction — DU BOSS vers le bord
    const len = Math.hypot(dx, dy) || 1;
    ctx.save();                                 // globalAlpha + composite restaurés ICI
    ctx.globalCompositeOperation = 'lighter';   // l'énergie de la couronne…
    ctx.strokeStyle = ECL3_CR_COL;              // — PASSE 1 : LE LARGE halo violet…
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = ECL3_CR_W * 2.4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dx, dy); ctx.stroke();
    ctx.globalAlpha = 0.6;                      // — PASSE 2 : LE MOYEN trait de la couronne…
    ctx.lineWidth = ECL3_CR_W * 0.7;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dx, dy); ctx.stroke();
    if (vfxReady('laser-core-beam')) {          // — LE CŒUR EN SPRITES si la planche est cuite :
      const BEAM = vfxTint('laser-core-beam', ECL3_CR_CORE) || null; // teinté '#9a7bff' — cuit UNE FOIS (école MONO5)
      if (BEAM) {                               //   …dans le repère TOURNÉ du rayon :
        ctx.save();                             //     l'axe +y du canvas suit le rayon…
        ctx.rotate(Math.atan2(-dx, dy));
        const bw = ECL3_CR_W * 0.75;            //     le cœur à l'échelle du contrat…
        const th = 512 * (bw / 64);             //     (la planche TUILÉE est RÉPÉTÉE)
        ctx.globalAlpha = 0.9;                  //     un blit par segment, le DERNIER s'étire…
        for (let ty = 0; ty < len; ty += th) { const hh = Math.min(th, len - ty); ctx.drawImage(BEAM, 0, 0, 64, 512 * (hh / th), -bw / 2, ty, bw, hh); }
        ctx.restore();
      }
    }
    ctx.globalAlpha = 0.95;                     // — PASSE 3 : LE CŒUR BLANC NET (il SE LIT de loin)
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dx, dy); ctx.stroke();
    ctx.restore();
  }

  /** ECL4 — LA SPIRALE P3 EN DESSIN (coordonnées LOCALES — comme drawEclCrown) :
   *  CHARGE → le centre ASPIRE (l'annonce SE LIT, teinte du camp qui VIENT) ;
   *  TIR → les DEUX bras en polylignes (la MÊME courbe que le test de main.js :
   *  θ(ρ) = ang + k·2π/arms + curl·(ρ−r)/(len−r)) — TROIS PASSES 'lighter'
   *  TEINTÉES DE L'ÉTAT DU TIR (or #ffcf5c si 'ebloui' · violet #7a5cff si
   *  'ralenti') + LE CŒUR BLANC NET 2 px. Zéro allocation : que des traits et
   *  arcs — l'école du « canvas run +0 ». */
  drawEclSpir(ctx) {
    if (this.phase !== 'fight' || this.eclSpSt === 0) return; // dormant : RIEN à peindre
    const tint = this.eclSpFx === 'ralenti' ? '#7a5cff' : '#ffcf5c'; // la teinte DU CAMP DU TIR (FIGÉ)
    ctx.save();                                 // globalAlpha + composite restaurés ICI
    if (this.eclSpSt === 1) {                   // ——— LA CHARGE : le centre ASPIRE…
      const f = Math.max(0, 1 - this.eclSpT / ECL4_SP_ANN); // 1 → 0 : la charge AVANCE
      ctx.globalCompositeOperation = 'lighter'; // …EN LUMIÈRE, teinte du camp QUI VIENT…
      ctx.strokeStyle = tint;
      ctx.globalAlpha = 0.25 + 0.4 * (1 - f);   // …UN ANNEAU qui SERRE vers le centre…
      ctx.lineWidth = 2 + 5 * (1 - f);          //   …ET S'ÉPAISIT en arrivant
      ctx.beginPath(); ctx.arc(0, 0, ECL4_SP_R + 30 * f, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffffff';                // …LE CŒUR BLANC qui SE GONFLE doucement
      ctx.globalAlpha = 0.3 + 0.5 * (1 - f);
      ctx.beginPath(); ctx.arc(0, 0, 3 + 5 * (1 - f), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }
    // ——— LE TIR : 3 passes 'lighter' teintées de l'état + cœur BLANC net (2 px).
    ctx.globalCompositeOperation = 'lighter';   // TOUT est LUMIÈRE — l'école du Prisme…
    ctx.strokeStyle = tint;                     //   PASSES 1-2 : les DEUX halos TEINTÉS…
    ctx.globalAlpha = 0.16; ctx.lineWidth = ECL4_SP_WD * 2.4; this.eclSpirArms(ctx);
    ctx.globalAlpha = 0.42; ctx.lineWidth = ECL4_SP_WD * 1.1; this.eclSpirArms(ctx);
    ctx.globalAlpha = 0.8;  ctx.lineWidth = ECL4_SP_WD * 0.5; this.eclSpirArms(ctx); // …ET LE FILET NET teinté (passe 3)
    ctx.strokeStyle = '#ffffff';                //   LE CŒUR BLANC NET — il SE LIT de loin
    ctx.globalAlpha = 0.95; ctx.lineWidth = 2; this.eclSpirArms(ctx);
    ctx.restore();
  }

  /** ECL4 — LES DEUX BRAS DE LA SPIRALE EN UN SEUL PATH (la MÊME courbe que le
   *  test de main.js — école prSpirArm) : θ(ρ) = ang + k·2π/arms + curl·(ρ−r)/(len−r).
   *  Coordonnées LOCALES — l'appelant pose composite/alpha/largeur ; ICI le path
   *  EST STROKÉ. Zéro allocation (pas de tableaux — que moveTo/lineTo). */
  eclSpirArms(ctx) {
    const dl = ECL4_SP_LEN - ECL4_SP_R || 1;    // l'enroulement paie (len > r — le contrat)
    ctx.beginPath();
    for (let k = 0; k < ECL4_SP_ARMS; k++) {    // les DEUX BRAS — UN SEUL path…
      const aK = this.eclSpA + (k * 2 * Math.PI) / ECL4_SP_ARMS;
      for (let s = 0; s <= ECL4_SP_STEPS; s++) {
        const rho = Math.max(1, ECL4_SP_R + (dl * s) / ECL4_SP_STEPS);
        const th = aK + (ECL4_SP_CURL * (rho - ECL4_SP_R)) / dl; // …LA MÊME formule que main.js
        const px = Math.cos(th) * rho, py = Math.sin(th) * rho;
        if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
    }
    ctx.stroke();
  }

  /** MONO3 — LE MONOLITHE VITRINE : « FAIS TIRER L'ŒIL → FRAPPE L'ŒIL ».
   *  · SALVE DE RUNES (phase 1+) : toutes les 6 s / 4,5 s — les CINQ runes
   *    CHARGENT (1,0 s : lueur qui grossit + étincelles convergentes) et CINQ
   *    COLONNES rouges sont annoncées au sol sous elles ; puis chacune TIRE un
   *    trait vertical dense (pushShot rapide). Phase ≥ 2 : DOUBLE salve (la
   *    2ᵉ décalée d'une demi-colonne, 1,2 s plus tard). Les intervalles entre
   *    colonnes sont SÛRS. fxHit = 1 au tir.
   *  · REGARD DE L'ŒIL : LA FENÊTRE EST LE REGARD (MONO4) — openState = 2
   *    PENDANT l'annonce + le balayage (+ 1,5 s de queue), puis 0 ; RIEN d'autre
   *    ne l'ouvre (le cycle X26 C générique est TAI pour le Monolithe).
   *    Phase ≥ 2 : toutes les MONO3_LOOK s — 0,9 s d'annonce (l'iris se charge
   *    + trait fin rouge de la trajectoire de départ), puis un LASER balaie en
   *    2,2 s (entrée 'beam' : lethal · graze 26 · fx 'ebloui') qui ÉPARGNE une
   *    bande de 90 px sous l'œil. PHASE 1 : REGARD COURT toutes les 10 s — même
   *    annonce, SANS laser, l'œil OUVERT 3 s : la règle s'apprend tout de suite.
   *  · ÉCRASEMENT (phases ≥ 2 — GROS COUP) : toutes les 12 s / 8 s — le mur
   *    RECULE de 40 px (anticipation 0,6 s, dessin écrasé ×0,92) pendant qu'une
   *    BANDE rouge au sol (encoche VERTE de 110 px, jamais au bord) marque la
   *    zone ; puis PLONGE de 160 px en 0,2 s — à l'impact : pushRing (520 ·
   *    700 · 18 · 'petrif' · graze 30) et fxHit = 2 ; remonte en 0,8 s.
   *  Les positions monde (runes, œil) sont ÉCRITES ici : subHit et drawMonolith
   *  ne font que LES LIRE. Zéro allocation : tous les pools vivent depuis le
   *  spawn. RIEN ne se tait pendant la fenêtre — le regard EST la fenêtre. */
  /** MONO4 — LA GÉOMÉTRIE DU MUR : le bord DESSINÉ (recul/plongée + écrasement
   *  compris) → centre de l'ŒIL et alvéoles des CINQ runes. LUE par tickMonolith,
   *  subHit (la boîte ×3) et drawMonolith ; ELLE COURT AUSSI PENDANT « enter »
   *  (tick l'appelle avant sa descente) — le mur ET son œil se voient dès
   *  l'entrée du boss, plus d'œil ni de runes échappés à la bande-piston. */
  monoGeom() {
    const wallBot = (this.monoBandY || MONO_WALL_H) + this.monoCOff; // bord DESSINÉ
    const wallH = MONO_WALL_H * this.monoCSq;
    this.monoEyeX = W / 2; // le centre du VISAGE (fraction fixe de l'image)
    this.monoEyeY = wallBot - wallH + wallH * MONO3_EYE_FY;
    const ry = wallBot - wallH * MONO_SOCKET; // y monde du centre des alvéoles
    for (let i = 0; i < this.runes.length; i++) { const r = this.runes[i];
      r.cx = W * MONO_FX[i];
      r.cy = ry;
    }
  }

  tickMonolith(dt, open) {
    this.monoGeom(); // — géométrie EFFECTIVE du mur (recul/plongée + écrasement) → runes et œil
    if (this.phase !== 'fight') return; // l'entrée se regarde ; les horloges n'attendent pas

    // — allumage des runes (INCHANGÉ : UNE par une, DEUX en phase 2, TROIS dès
    // la phase 3) — mordent ×2 et font REMONTER le mur, sans fissure.
    this.monoLitT -= dt;
    if (this.monoLitT <= 0) {
      const n = this.phaseN >= 3 ? 3 : this.phaseN === 2 ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const r = this.runes[this.monoLitI % this.runes.length];
        this.monoLitI++;
        r.lit = true; r.litT = MONO_LIT_T; // ignorée, elle s'éteindra
      }
      this.monoLitT = this.phaseN >= 2 ? MONO_LIT_P2 : MONO_LIT_P1;
      this.monoAnn = true; // main.js paie le son d'annonce (ping réutilisé)
    }
    for (let i = 0; i < this.runes.length; i++) { const r = this.runes[i];
      if (r.lit && (r.litT -= dt) <= 0) r.lit = false; // la gravure retourne à l'ombre
    }

    // ——— SALVE DE RUNES (phase 1+) : charge (1 s) → traits verticaux denses ——
    if (this.monoSvSt === 0) {                     // au repos : l'horloge coule
      this.monoSvT -= dt;
      if (this.monoSvT <= 0) { this.monoSvSt = 1; this.monoSvCT = MONO3_CHARGE; this.monoSvOff = 0; this.monoChargeFx(); } // VFX1 : rune-ignite-mur + charge-glow sur CHAQUE alvéole
    } else if (this.monoSvSt === 1) {              // CHARGE : les runes montent…
      this.monoSvCT -= dt;
      if (this.monoSvCT <= 0) {                    // …puis les COLONNES TIRENT
        this.monoSvSt = 2; this.monoSvW = MONO3_WAVES; this.monoSvGap = 0;
        if (this.phaseN >= 2) this.monoSv2T = MONO3_SV2; // DOUBLE salve (1,2 s plus tard)
      }
    } else {                                       // FEU : un trait vertical DENSE par rune
      this.monoSvGap -= dt;
      if (this.monoSvGap <= 0) {
        this.monoSvGap = MONO3_WAVE_T;
        const tint = monoTint();                   // VFX1 : la teinte de l'ÈRE — une fois par vague
        for (let i = 0; i < this.runes.length; i++) { const r = this.runes[i];
          // part DU RAYON DE L'ALVÉOLE vers le BAS (ox = la colonne monde)
          // MONO5 — LA QUEUE BLANCHE EST MORTE : le tir reste là pour sa
          // COLLISION (w/h) et son TAG 'petrif' (BAL-B : sa pénalité EST
          // l'effet), mais son corps devient quasi INVISIBLE (alpha 0,16 — cuit
          // une fois) : plus de chaîne rouge sous le sprite. Le trait SE LIT par
          // les sprites seuls — boulon ×1,8 et sa traîne teintée.
          this.pushShot(Math.PI / 2, 560, 'rgba(255,130,100,0.16)', i === 2 ? 8 : 6,
            W * MONO_FX[i] + this.monoSvOff - this.x, r.cy - this.y + 12, 'petrif');
          // VFX1 — LE TIR EN SPRITES : muzzle-flash À LA RUNE, puis le BOULON
          // qui DESCEND (boulon-rune — pivot TÊTE) avec sa traîne ÉNERGÉTIQUE
          // (energy-trail-cap). Coordonnées MONDE ; la chute dure SON trajet.
          // MONO5 — le boulon part à ×1,8 (tête lisible) ; la traîne est
          // APLATIE ×2 (sqy 0,5 — « deux fois plus courte ») et cuite à
          // tintMix 0,35 : le détail blanc ne la blanchit PLUS — elle est
          // VIOLETTE/ Magenta de l'ère, en 'lighter'. Fin des têtards.
          const bx = W * MONO_FX[i] + this.monoSvOff;
          const fall = (H + 40 - r.cy) / 560;      // s — la même vitesse que pushShot
          vfxPlay('muzzle-flash', bx, r.cy + 12, { dur: 0.16, tint, additive: true });
          vfxPlay('boulon-rune', bx, r.cy + 12, { dur: fall, vy: 560, tint, scale: MONO5_BOLT_MUL });
          vfxPlay('energy-trail-cap', bx, r.cy - 26, { dur: fall * 0.55, vy: 560, tint, additive: true, sqy: 0.5, tintMix: 0.35 });
        }
        this.fxHit = Math.max(this.fxHit, 1);      // main.js paie le juice (un coup moyen)
        if (--this.monoSvW <= 0) {                 // salve finie : le rythme suivant
          this.monoSvSt = 0;
          this.monoSvT = this.phaseN >= 2 ? MONO3_SALVE2 : MONO3_SALVE1;
        }
      }
    }
    if (this.monoSv2T >= 0) {                      // la 2ᵉ salve — décalée d'une DEMI-COLONNE
      this.monoSv2T -= dt;
      if (this.monoSv2T <= 0) { this.monoSv2T = -1;
        if (this.monoSvSt === 0) { this.monoSvSt = 1; this.monoSvCT = MONO3_CHARGE; this.monoSvOff = (W * 0.175) / 2; this.monoChargeFx(); } // VFX1
      }
    }

    // ——— LE REGARD DE L'ŒIL : LA FENÊTRE EST LUI-MÊME (MONO4) ————————————
    // openState = 2 PENDANT le regard (annonce + balayage + queue), puis 0 —
    // RIEN d'autre ne force l'œil (le cycle X26 C générique est TAI pour le
    // Monolithe, plus haut dans tick). Phase ≥ 2 : toutes les MONO3_LOOK s,
    // AVEC le laser. PHASE 1 : REGARD COURT toutes les MONO3_LOOK_P1 s — même
    // annonce, SANS laser, l'œil OUVERT MONO3_LOOK_P1_T s : la règle (« frappe
    // l'œil ouvert ») s'apprend dès la phase 1. À CHAQUE fin de regard :
    // openState retombe à 0 et openN paie les ouvertures ACCOMPLIES (journal /
    // probe bop) — l'œil ne peut PLUS rester « ouvert en permanence ».
    if (this.monoLkSt === 0) {
      this.monoLkT -= dt;
      if (this.monoLkT <= 0) {                   // ANNONCE : l'iris se charge…
        this.monoLkSt = 1; this.monoLkCT = MONO3_LOOK_ANN;
        const dir = Math.random() < 0.5 ? 1 : -1; // gauche→droite OU l'inverse
        this.monoLkA0 = MONO3_LOOK_A * dir; this.monoLkA1 = -MONO3_LOOK_A * dir;
        this.openState = 2;                      // …et l'ŒIL S'OUVRE MAINTENANT
        this.openT = MONO3_LOOK_ANN + (this.phaseN >= 2 ? MONO3_LOOK_SW + MONO3_LOOK_TAIL : MONO3_LOOK_P1_T);
        this.monoLkI = this.dangerFree(2);       // sa entrée 'beam' dédiée
        vfxPlay('oeil-iris-charge', this.monoEyeX, this.monoEyeY, // VFX1 : l'IRIS EN CHARGE — joué UNE FOIS par-dessus l'œil ouvert, pendant MONO3_LOOK_ANN
          { dur: MONO3_LOOK_ANN, tint: '#ff3b3b', additive: true }); // le rouge du LASER à venir (mêmes couleurs qu'avant)
      }
    } else if (this.monoLkSt === 1) {
      this.monoLkCT -= dt;
      if (this.monoLkCT <= 0) {
        if (this.phaseN >= 2) { this.monoLkSt = 2; this.monoLkCT = MONO3_LOOK_SW; }
        else { this.monoLkSt = 3; this.monoLkCT = MONO3_LOOK_P1_T; } // PHASE 1 (MONO4) : queue OUVERTE, SANS laser
      }
    } else if (this.monoLkSt === 2) {            // BALAYAGE : le LASER (entrée 'beam') — phase ≥ 2
      this.monoLkCT -= dt;
      const f = 1 - Math.max(0, this.monoLkCT) / MONO3_LOOK_SW;
      const a = this.monoLkA0 + (this.monoLkA1 - this.monoLkA0) * f;
      const d = this.monoLkI >= 0 ? this.dangers[this.monoLkI] : null;
      if (d) {
        const dy2 = H + 40 - this.monoEyeY;      // le rayon va jusqu'AU SOL
        const x1 = this.monoEyeX + Math.tan(a) * dy2;
        // LA BANDE ÉPARGNÉE : 90 px sous l'œil — le joueur SE PLACE DESSOUS
        d.on = Math.abs(x1 - this.monoEyeX) >= MONO3_FREE;
        d.kind = 'beam'; d.x0 = this.monoEyeX; d.y0 = this.monoEyeY;
        d.x1 = x1; d.y1 = H + 40; d.w = MONO3_BEAM_W;
        d.fx = 'ebloui'; d.lethal = true; d.graze = MONO3_LOOK_GRACE;
        // MONO5 — DES ÉTINCELLES AU POINT D'IMPACT PORTÉ : une `spark-sheet`
        // toutes les MONO5_SPARK_EVERY s sous le rayon qui BALEYE (détection
        // SANS ÉTAT : on compare le segment écoulé — zéro horloge de plus).
        const elS = MONO3_LOOK_SW - this.monoLkCT;  // s écoulées du balayage
        if (Math.floor(elS / MONO5_SPARK_EVERY) !== Math.floor((elS - dt) / MONO5_SPARK_EVERY))
          vfxPlay('spark-sheet', x1 + (Math.random() - 0.5) * 26, H + 34,
            { dur: 0.3, tint: monoTint(), additive: true }); // la teinte de l'ère — en 'lighter'
      }
      if (this.monoLkCT <= 0) {                  // fin du regard : le rayon meurt…
        if (d) { d.on = false; d.own = 0; }
        this.monoLkI = -1;
        if (this.openState === 2) { this.openState = 0; this.openN++; } // …et l'ŒIL SE REFERME ici (MONO4)
        this.monoLkSt = 0; this.monoLkT = MONO3_LOOK;
      }
    } else {                                     // PHASE 1 (MONO4) : l'ŒIL tient OUVERT, sans rayon
      this.monoLkCT -= dt;
      if (this.monoLkCT <= 0) {
        if (this.openState === 2) { this.openState = 0; this.openN++; }
        this.monoLkSt = 0;
        this.monoLkT = this.phaseN >= 2 ? MONO3_LOOK : MONO3_LOOK_P1; // la phase peut avoir monté pendant la fenêtre
      }
    }
    // MONO4 — GARDE-FOU : la fenêtre s'ouvre AVEC son horloge et se referme
    // TOUJOURS par elle (openT), fût-elle orpheline d'un regard interrompu —
    // un « VULNÉRABLE ×3 » figé ne peut plus survivre à la capture suivante.
    if (this.openState === 2 && this.monoLkSt !== 0 && (this.openT -= dt) <= 0) {
      this.openState = 0; this.openN++;
    }

    // ——— L'ÉCRASEMENT (phases ≥ 2 — GROS COUP) ———————————————————————
    if (this.phaseN >= 2 && this.monoCSt === 0) {
      this.monoCrT -= dt;
      if (this.monoCrT <= 0) {
        this.monoCSt = 1; this.monoCT = MONO3_CR_ANN;
        const bi = this.dangerFree(3);             // LA BANDE rouge au sol…
        const d = bi >= 0 ? this.dangers[bi] : null;
        if (d) {
          this.monoCBandI = bi;
          const y0 = this.monoBandY || MONO_WALL_H;// la zone FROISSÉE sous le mur
          d.on = true; d.kind = 'band';
          d.x0 = 0; d.y0 = y0; d.x1 = W; d.y1 = y0 + MONO3_CR_DIP;
          // L'ENCOCHE VERTE : 110 px AU HASARD — jamais au bord
          const nx = 46 + Math.random() * (W - 92 - MONO3_NOTCH);
          d.notch0 = nx; d.notch1 = nx + MONO3_NOTCH;
          d.fx = ''; d.lethal = true; d.graze = 26;
        }
      }
    }
    if (this.monoCSt !== 0) {
      this.monoCT -= dt;
      if (this.monoCSt === 1) {                    // ANNONCE (bande au sol)…
        const el = MONO3_CR_ANN - this.monoCT;     // …puis RECUL + ÉCRASEMENT (0,6 s)
        const k = Math.min(1, Math.max(0, (el - (MONO3_CR_ANN - MONO3_CR_BACK)) / MONO3_CR_BACK));
        this.monoCOff = MONO3_CR_OFF * k;          // 0 → −40 px
        this.monoCSq = 1 - (1 - MONO3_CR_SQ) * k;  // 1 → ×0,92
        if (this.monoCT <= 0) { this.monoCSt = 2; this.monoCT = MONO3_CR_DIVE; }
      } else if (this.monoCSt === 2) {             // PLONGÉE : 160 px en 0,2 s
        const k = 1 - Math.max(0, this.monoCT) / MONO3_CR_DIVE;
        this.monoCOff = MONO3_CR_OFF + (MONO3_CR_DIP - MONO3_CR_OFF) * k * k; // accuse
        if (this.monoCT <= 0) {                    // ——— L'IMPACT (GROS COUP) ———
          this.monoCOff = MONO3_CR_DIP; this.monoCSq = 1;
          if (this.monoCBandI >= 0) { const d = this.dangers[this.monoCBandI]; d.on = false; d.own = 0; this.monoCBandI = -1; }
          // l'onde part DU BAS DU MUR frappé — annoncée par la bande : immédiate
          this.pushRing(W / 2, (this.monoBandY || MONO_WALL_H) + MONO3_CR_DIP,
            MONO3_RING_V, MONO3_RING_R, MONO3_RING_W, 'petrif', false, 30, 0);
          // VFX1 — L'ÉCRASEMENT EN SPRITES : impact-burst AU CENTRE de l'onde,
          // quelques spark-sheet qui jaillissent EN ÉVENTAIL vers le haut, et la
          // POUSSIÈRE ANCRÉE AU SOL sur TOUTE la largeur (poussiere-impact —
          // fumée, PAS additive ; pivot BAS-centre : elle NAÎT au sol).
          const iy = (this.monoBandY || MONO_WALL_H) + MONO3_CR_DIP; // y de l'impact
          const tint = monoTint();
          vfxPlay('impact-burst', W / 2, iy, { dur: 0.5, scale: 2.4, tint, additive: true });
          for (let s = 0; s < 4; s++) { // quatre étincelles — l'éventail vers le HAUT
            const a2 = Math.PI + (s / 3) * Math.PI; // π → 2π : le demi-cercle du DESSUS
            vfxPlay('spark-sheet', W / 2 + Math.cos(a2) * 90, iy - 34 + Math.sin(a2) * 46, { dur: 0.35, tint, additive: true });
          }
          for (let s = 0; s < 3; s++) { // trois puffS couvrent la largeur (cellule 256 px × ~1,4 — avec chevauchement)
            vfxPlay('poussiere-impact', W * (0.18 + 0.32 * s), iy + 4, { dur: 1.1, scale: (W / 3) / 256 * 1.4, vy: -12 });
          }
          this.fxHit = Math.max(this.fxHit, 2);    // main.js paie (deux gros coups)
          this.flash = Math.max(this.flash, 0.16); // le mur CRAQUE — ça se voit
          this.monoCSt = 3; this.monoCT = MONO3_CR_UP;
        }
      } else {                                     // RETOUR : remonte en 0,8 s
        this.monoCOff = MONO3_CR_DIP * Math.max(0, this.monoCT) / MONO3_CR_UP;
        if (this.monoCT <= 0) {
          this.monoCSt = 0; this.monoCOff = 0; this.monoCSq = 1;
          this.monoCrT = this.phaseN >= 3 ? MONO3_CR3 : MONO3_CR;
        }
      }
    }
  }

  /** VFX1 — LA CHARGE DES RUNES EN SPRITES : `rune-ignite-mur` sur CHAQUE
   *  alvéole + `charge-glow` (l'énergie qui CONVERGE) — jouées UNE FOIS pour
   *  les MONO3_CHARGE s de la salve, en coordinates MONDE. Repli : si une
   *  planche n'est pas chargée, vfxPlay ne fait RIEN et le dessin EN FORMES
   *  (lueur + étincelles convergentes) tient toujours. */
  monoChargeFx() {
    const tint = monoTint();
    for (let i = 0; i < this.runes.length; i++) { const r = this.runes[i];
      vfxPlay('rune-ignite-mur', r.cx, r.cy, { dur: MONO3_CHARGE, tint, additive: true });
      vfxPlay('charge-glow', r.cx, r.cy, { dur: MONO3_CHARGE, tint, additive: true });
    }
  }

  /** MONO3 — UNE ENTRÉE LIBRE DU POOL `dangers` (ou de SA famille `own` :
   *  1 ring · 2 beam · 3 band) — −1 si le pool est PLEIN (alors : repli sans
   *  dessin/morsure pour cette attaque — jamais d'allocation). */
  dangerFree(own) {
    for (let i = 0; i < this.dangers.length; i++) { const d = this.dangers[i];
      if (!d.on && (d.own === 0 || d.own === own)) return i;
    }
    return -1;
  }

  /** MONO3 — L'ONDE CIRCULAIRE EN EXPANSION (RÉUTILISABLE PAR TOUS LES BOSS) :
   *  pendant `annonceT` (≥ 0,8 s — la règle des annonces ; 0 : immédiate) un
   *  cercle POINTILLÉ pulsant marque le centre et le rayon final ; puis
   *  l'anneau s'étend de 0 à rMax à `vitesse` px/s (épaisseur w) et OCCUPE une
   *  entrée de this.dangers ('ring') — la morsure (lethal / graze / fx) la lit
   *  côté main.js. Zéro allocation : le pool `rings` vit depuis le spawn. */
  pushRing(x, y, vitesse, rMax, w, fx, lethal, graze, annonceT) {
    const g = this.rings; let r = null;
    for (let i = 0; i < g.length; i++) if (!g[i].on) { r = g[i]; break; }
    if (!r) r = g[0]; // pool plein : la première est recyclée
    const di = this.dangerFree(1);                 // sa place dans le contrat
    r.on = true; r.ann = annonceT > 0 ? Math.max(0.8, annonceT) : 0;
    r.x = x; r.y = y; r.v = vitesse; r.rMax = rMax; r.w = w;
    r.fx = fx || ''; r.lethal = !!lethal; r.graze = graze || 0; r.r = 0; r.di = di;
    if (di >= 0) { const d = this.dangers[di]; d.on = false; d.own = 1; d.kind = 'ring';
      d.notch0 = 0; d.notch1 = 0; }                 // PRI7 — le trou MEURT ici : un VIEUX trou (Prisme /
                                                    //   bande MONO3) ne survivrait plus à l'anneau d'un AUTRE
                                                    //   boss. Le Prisme (prAnneau) pose SON trou APRÈS l'appel
                                                    //   — lui, reste bon (il réécrit son notch sur r.di).
    return r;   // PRI1c : l'appelant peut LIRE SON ONDE (le prisme y pose son TROU)
  }

  /** MONO3 — les ondes S'ÉTENDENT : annonce (le dessin pulse ses pointillés)
   *  puis l'anneau grandit à `vitesse` px/s ; il MEURT à rMax. L'entrée 'ring'
   *  de dangers est RÉÉCRITE chaque frame (centre, rayon courant, morsure). */
  tickRings(dt) {
    const g = this.rings;
    for (let i = 0; i < g.length; i++) { const r = g[i];
      if (!r.on) continue;
      if (r.ann > 0) { r.ann -= dt; continue; }
      let d = r.di >= 0 ? this.dangers[r.di] : null;
      if (!d || d.own !== 1) {                     // sa place a été prise : elle LA REPREND
        const ni = this.dangerFree(1);
        if (ni < 0) { r.on = false; continue; }    // pool plein : l'onde meurt (jamais d'allocation)
        r.di = ni; d = this.dangers[ni]; d.own = 1; d.kind = 'ring';
        d.notch0 = 0; d.notch1 = 0;                // PRI7 — la place se pose NETTE : le Prisme (ou une
                                                   //   bande MONO3) ne peut pas léguer SON trou à l'onde.
      }
      r.r += r.v * dt;
      if (r.r >= r.rMax) { r.on = false; d.on = false; d.own = 0; continue; }
      d.on = true; d.kind = 'ring'; d.x = r.x; d.y = r.y;
      d.r = r.r; d.w = r.w; d.fx = r.fx; d.lethal = r.lethal; d.graze = r.graze;
    }
  }

  /** MONO3 — UN TIR MORD LA RUNE ALLUMÉE : le mur REMONTE (poussée consommée
   *  par main.js) et la morsure porte ×2. La FISSURE ×3 est MORTE : le ×3
   *  n'appartient plus qu'à L'ŒIL OUVERT (regard). */
  runeHit(r, dmg) {
    r.lit = false; // la gravure s'éteint — l'horloge allumera une autre
    this.monoPush = Math.min(this.monoPush + MONO_PUSH, 0.5); // jamais au-delà de la moitié bande
    this.flash = Math.max(this.flash, 0.12); // le flash du coup — lecture forte
    this.hit(dmg * 2, 0, r.cx, true);         // la rune mord ×2, MAINTENANT — RAW : morsure de PIÈCE, l'armure l'ÉPARGNE (le « ×2 » annoncée reste VRAI)
  }

  /** MONO3 — LA DA DU MONOLITHE : les CINQ COLONNES rouges annoncées sous les
   *  runes pendant la CHARGE (la brique « colonnes »), LA PAUPIÈRE de l'œil
   *  (un disque sombre aux couleurs de l'ère par-dessus l'œil de l'image —
   *  REPLI : les sprites d'œil fermé/ouvert arriveront), l'IRIS qui se charge
   *  et le trait fin rouge du REGARD, LA FISSURE ×3 AUTOUR DE L'ŒIL (le seul
   *  point faible) et LES RUNES — allumée : disque cyan qui APPELLE ; en
   *  charge : lueur qui GROSSIT + étincelles CONVERGENTES. ÉTEINTE : RIEN.
   *  Coordonnées LOCALES — l'appelant a déjà translaté en (this.x, this.y).
   *  Palette BOSS_DA. Zéro allocation par image (pointillés hoistés). */
  drawMonolith(ctx) {
    const pal = BOSS_DA.monolith.pal; // obsidienne ['#3b4252', '#6d7a8c'] + accent '#35e0ff'
    const wallBot = (this.monoBandY || MONO_WALL_H) + this.monoCOff; // bord DESSINÉ du mur
    const wallTop = wallBot - MONO_WALL_H * this.monoCSq;
    const bandY = wallBot - this.y;     // le bord bas — les annonces l'atteignent
    const botY = H - this.y;            // le sol de l'arène
    const ex = this.monoEyeX - this.x, ey = this.monoEyeY - this.y; // L'ŒIL (local)

    // — CHARGE DE SALVE : CINQ COLONNES rouges annoncées au sol SOUS les runes
    //   (1 s de préavis — les intervalles entre colonnes sont SÛRS)
    if (this.monoSvSt === 1) {
      ctx.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(this.time * 16));
      ctx.strokeStyle = '#ff3b3b';
      ctx.lineWidth = 4;
      for (let i = 0; i < this.runes.length; i++) { const r = this.runes[i];
        const cx2 = r.cx + this.monoSvOff - this.x; // la colonne (décalée sur la 2ᵉ salve)
        ctx.beginPath(); ctx.moveTo(cx2, bandY); ctx.lineTo(cx2, botY); ctx.stroke();
      }
    }

    // VFX1 — L'ÉCRASEMENT PENDANT LA PLONGÉE : `mur-smear` (l'IMAGE 1 de la
    // planche, 512 × 256) ÉTIRÉ SUR TOUTE la largeur du mur EN UNE PASSE
    // (PAS de répétition) — un OVERLAY par-dessus le mur. Pivot 0,0 : il naît
    // en haut à gauche du mur et suit SA géométrie (recul/plongée compris).
    if (this.monoCSt === 2) {
      const SMEAR = vfxImg('mur-smear'); // 1024 × 256 — deux cellules de 512
      if (SMEAR) {
        ctx.globalAlpha = 0.8;
        ctx.drawImage(SMEAR, 512, 0, 512, 256, -this.x, wallTop - this.y, W, wallBot - wallTop);
        ctx.globalAlpha = 1;
      }
    }

    // — LE REGARD : le trait FIN ROUGE marque la trajectoire de DÉPART (0,9 s)
    if (this.monoLkSt === 1) {
      ctx.globalAlpha = 0.5 + 0.4 * Math.abs(Math.sin(this.time * 18));
      ctx.strokeStyle = '#ff3b3b';
      ctx.lineWidth = 2;
      const L2 = H + 40 - this.monoEyeY; // jusqu'au SOL
      ctx.beginPath(); ctx.moveTo(ex, ey);
      ctx.lineTo(ex + Math.sin(this.monoLkA0) * L2, ey + Math.cos(this.monoLkA0) * L2);
      ctx.stroke();
    }

    // — LA FISSURE (fenêtre OUVERTE = l'œil ouvert) : traits brisés CYANS sur
    // le mur (pré-calculés au spawn) + UN SEUL « ×3 » SUR L'ŒIL — c'est LUI
    // qui mord maintenant, pas le mur.
    if (this.openState === 2) {
      ctx.globalAlpha = 0.45 + 0.35 * Math.sin(this.time * 18); // la fissure PULSE
      ctx.strokeStyle = '#35e0ff'; // le cyan électrique se lit sur l'obsidienne
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let j = 0; j < this.monoCracks.length; j++) { const p = this.monoCracks[j];
        for (let k = 0; k < p.length; k += 2) { // fractions du mur → monde → local
          const px = W * p[k] - this.x, py = wallTop + MONO_WALL_H * this.monoCSq * p[k + 1] - this.y;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
      }
      ctx.stroke(); // UN seul tracé pour les SIX traits — zéro path par image
      ctx.globalAlpha = 1;
      ctx.font = 'bold 18px monospace'; // UN SEUL « ×3 » — SUR LE POINT FAIBLE
      ctx.textAlign = 'center';
      const tx = ex, ty = ey - MONO3_EYE_HH - 12; // au-dessus de l'œil
      ctx.lineWidth = 3; ctx.lineJoin = 'round';
      ctx.strokeStyle = '#16122e'; // le contour sombre — la lisibilité (école X26)
      ctx.strokeText('×3', tx, ty);
      ctx.fillStyle = '#35e0ff';
      ctx.fillText('×3', tx, ty);
      ctx.textAlign = 'left';
    }

    // ——— L'ŒIL : VFX1 — `oeil-etats` EN SPRITE (image 0 FERMÉ / 1 OUVERT,
    // pivot 64,64 — le centre du visage). REPLI : la paupière EN FORMES de
    // l'ère tant que la planche n'est pas chargée. Le cerclé d'accent de la
    // fenêtre ouverte RESTE — c'est la lecture du point faible (×3), pas un
    // décor. L'IRIS EN CHARGE (annonce du regard) est jouÉ par le pool
    // (`oeil-iris-charge` — vfxPlay au démarrage de l'annonce) ; son cercle EN
    // FORMES ne tient plus que le REPLI.
    const era = bossEraOf();
    const OEIL = vfxImg('oeil-etats'); // 256 × 128 — deux cellules de 128
    if (this.openState !== 2) {
      if (OEIL) ctx.drawImage(OEIL, 0, 0, 128, 128, ex - 64, ey - 64, 128, 128); // image 0 — FERMÉ
      else {
        const lid = era === 'neon' ? '#2a1050' : era === 'holo' ? '#123a5c' : era === 'metal' ? '#2a2433' : '#1c1822';
        const br = 1 + Math.sin(this.time * 3) * 0.02; // la paupière RESPIRE — elle est vive
        ctx.globalAlpha = 0.97;
        ctx.fillStyle = lid;
        ctx.beginPath(); ctx.ellipse(ex, ey, 58 * br, 42 / br, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.5;                          // le bord de la paupière prend la lumière
        ctx.strokeStyle = pal[2];                       // '#35e0ff' — la signature du Monolithe
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(ex, ey, 58 * br, 42 / br, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    } else {
      if (OEIL) ctx.drawImage(OEIL, 128, 0, 128, 128, ex - 64, ey - 64, 128, 128); // image 1 — OUVERT
      // OUVERT : un cerclé d'accent PULSE autour de la boîte qui mord ×3
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(this.time * 14);
      ctx.strokeStyle = pal[2];
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(ex, ey, MONO3_EYE_HW + 8, MONO3_EYE_HH + 10, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (this.monoLkSt === 1 && !vfxReady('oeil-iris-charge')) { // l'IRIS SE CHARGE (0,9 s) — REPLI : le cercle EN FORMES tant que la planche n'est pas là (sinon le pool joue `oeil-iris-charge` AU-DESSUS)
      const k = 1 - this.monoLkCT / MONO3_LOOK_ANN;   // 0 → 1
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.25 + 0.5 * k;
      ctx.fillStyle = '#ff3b3b';                      // le rouge du LASER à venir
      ctx.beginPath(); ctx.arc(ex, ey, 8 + 26 * k, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    // VFX1 — LE LASER DU REGARD EN SPRITES (balayage) : `laser-core-beam`
    // ÉTIRÉ de l'œil jusqu'à SON point d'impact — la planche TUILABLE est
    // RépÉTÉE verticalement (pivot haut-centre 32,0 : elle s'étire vers le
    // BAS), et `laser-impact` NAÎT AU POINT d'impact. Le rayon LIT LA MÊME
    // entrée 'beam' de dangers que sa morsure (d.x0/y0 → d.x1/y1) : ce qui se
    // VOIT est CE QUI MORD. Teinte : le rouge du LASER (cuit UNE fois).
    // MONO5 — LE POLISH « UN LASER QUI FAIT PEUR », en couches (toutes en
    // 'lighter', DANS le repère tourné du rayon) :
    //   1. CŒUR à ×MONO5_CORE_MUL (≈ 40 px à l'écran — il VIBRE comme avant) ;
    //   2. HALO additif ×MONO5_HALO_MUL plus large, TEINTE DE L'ÈRE
    //      (monoTint), alpha MONO5_HALO_A, largeur qui RESPIRE ±MONO5_PULSE ;
    //   3. ABERRATION CHROMATIQUE : les deux franges rouge/bleu de MONO5_AB,
    //      décalées de ±MONO5_AB_OFF px à alpha MONO5_AB_A — PENDANT TOUTE la
    //      durée du balayage, SEULEMENT sur le faisceau (jamais l'écran — la
    //      règle « réduire les flashs » tient) ;
    //   4. la LUEUR AU POINT DE DÉPART (l'œil) — cœur rouge + halo de l'ère ;
    //   5. `laser-impact` ×MONO5_IMP_MUL au point d'impact (les spark-sheet
    //      jouées depuis tickMonolith suivent le point PORTÉ).
    if (this.monoLkSt === 2 && this.monoLkI >= 0) {
      const d = this.dangers[this.monoLkI];
      if (d && d.on) {
        const dx2 = d.x1 - d.x0, dy2 = d.y1 - d.y0;   // la direction du rayon
        const len = Math.hypot(dx2, dy2) || 1;
        ctx.save();
        ctx.translate(d.x0 - this.x, d.y0 - this.y);  // l'œil (coordonnées locales)
        ctx.rotate(Math.atan2(-dx2, dy2));            // l'axe +y du canvas suit le rayon
        ctx.globalCompositeOperation = 'lighter';     // l'énergie
        const BEAM = vfxTint('laser-core-beam', '#ff3b3b') || vfxImg('laser-core-beam');
        if (BEAM) {                                   // le rayon TUILÉ verticalement
          const bw = MONO3_BEAM_W * MONO5_CORE_MUL;   // MONO5 — le CŒUR lu (≈ 40 px à l'écran)
          const th = 512 * (bw / 64);                 // la hauteur D'UN segment à l'échelle
          const HALO = vfxTint('laser-core-beam', monoTint()); // MONO5 — la teinte DE L'ÈRE (cuit UNE fois)
          if (HALO) {                                 // …le HALO, ×MONO5_HALO_MUL plus LARGE
            const hw = bw * MONO5_HALO_MUL * (1 + MONO5_PULSE * Math.sin(this.time * 7)); // il RESPIRE ±15 %
            const hth = 512 * (hw / 64);
            ctx.globalAlpha = MONO5_HALO_A;           // alpha DOUX — pas un flash
            for (let ty = 0; ty < len; ty += hth) {   // UN blit par segment…
              const hh = Math.min(hth, len - ty);     // …le DERNIER s'ÉTIRE (la planche l'est)
              ctx.drawImage(HALO, 0, 0, 64, 512 * (hh / hth), -hw / 2, ty, hw, hh);
            }
          }
          ctx.globalAlpha = MONO5_AB_A;               // MONO5 — l'ABERRATION : franges ±3 px
          for (let k = 0; k < MONO5_AB.length; k++) { // rouge à gauche, bleu à droite — table HOISTÉE
            const FR = vfxTint('laser-core-beam', MONO5_AB[k][0]); // cuit UNE fois par frange
            if (!FR) continue;
            const off = MONO5_AB[k][1];
            for (let ty = 0; ty < len; ty += th) {
              const hh = Math.min(th, len - ty);
              ctx.drawImage(FR, 0, 0, 64, 512 * (hh / th), -bw / 2 + off, ty, bw, hh);
            }
          }
          ctx.globalAlpha = 0.85 + 0.15 * Math.sin(this.time * 42); // le rayon VIBRE
          for (let ty = 0; ty < len; ty += th) {      // UN blit par segment de 512 px…
            const hh = Math.min(th, len - ty);        // …le DERNIER s'ÉTIRE (la planche l'est)
            ctx.drawImage(BEAM, 0, 0, 64, 512 * (hh / th), -bw / 2, ty, bw, hh);
          }
          // MONO5 — LA LUEUR DU DÉPART (l'ŒIL) : cœur rouge + halo de l'ère —
          // le rayon NAÎT dans la paupière ; elle pulse avec sa charge.
          const eg = 11 + 4 * Math.sin(this.time * 26);
          ctx.globalAlpha = MONO5_HALO_A;             // le halo de l'ère D'ABORD (derrière)
          ctx.fillStyle = monoTint();
          ctx.beginPath(); ctx.arc(0, 4, eg * 2.3, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 0.5;                      // …puis le cœur rouge du LASER
          ctx.fillStyle = '#ff3b3b';
          ctx.beginPath(); ctx.arc(0, 4, eg, 0, Math.PI * 2); ctx.fill();
          const LI = vfxImg('laser-impact');          // 128 × 128 — AU POINT d'impact
          if (LI) {
            const sz = 128 * MONO5_IMP_MUL * (0.9 + 0.25 * Math.sin(this.time * 31)); // MONO5 ×1,5 — et il PULSE
            ctx.globalAlpha = 0.95;
            ctx.drawImage(LI, -sz / 2, len - sz * 0.4, sz, sz);
          }
        }
        ctx.restore(); // UN seul pair — l'état du canvas revient comme il est
      }
    }

    // — LES RUNES : en CHARGE, la lueur GROSSIT et des étincelles CONVERGENT ;
    // allumée, c'est le disque cyan qui APPELLE (« tire ici ») — deux lectures
    // qui se CUMULENT rarement (l'allumage vise d'autres alvéoles).
    for (let i = 0; i < this.runes.length; i++) { const r = this.runes[i];
      if (this.monoSvSt === 1 && !vfxReady('rune-ignite-mur')) { // CHARGE DE SALVE — REPLI : la lueur GROSSISSANTE et les étincelles CONVERGENTES en formes, tant que la planche n'est pas chargée ; sinon le pool les peint AU-DESSUS (`monoChargeFx` : rune-ignite-mur + charge-glow)
        const k = 1 - this.monoSvCT / MONO3_CHARGE;   // 0 → 1
        const x = r.cx + this.monoSvOff - this.x, y = r.cy - this.y;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.3 + 0.5 * k;
        ctx.fillStyle = pal[2];
        ctx.beginPath(); ctx.arc(x, y, 5 + 19 * k, 0, Math.PI * 2); ctx.fill(); // la lueur GROSSIT
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#ffffff';
        for (let s = 0; s < 3; s++) {                 // TROIS étincelles CONVERGENTES
          const a2 = this.time * 6 + (s * Math.PI * 2) / 3 + i;
          const rr = 34 * (1 - k);                    // de 34 px → le centre
          ctx.beginPath(); ctx.arc(x + Math.cos(a2) * rr, y + Math.sin(a2) * rr, 1.6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
      }
      if (!r.lit) continue; // éteinte : l'alvéole vide SEIT déjà l'image — rien
      const x = r.cx - this.x, y = r.cy - this.y;
      const a = r.litT < 2 && Math.sin(this.time * 24) <= 0 ? 0.35 : 1; // CLIGNOTOTE dans ses 2 dernières secondes
      ctx.globalAlpha = a;
      ctx.shadowColor = pal[2]; // '#35e0ff' — le halo de l'appel
      ctx.shadowBlur = 24;
      ctx.fillStyle = pal[2];
      ctx.beginPath(); ctx.arc(x, y, 24, 0, Math.PI * 2); ctx.fill(); // le disque PLEIN : la rune brûle
      ctx.shadowBlur = 0;                              // remis à 0 — règle du fichier
      ctx.fillStyle = '#ffffff'; // le triangle blanc au centre — COMME l'alvéole
      ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 8, y + 7); ctx.lineTo(x - 8, y + 7); ctx.closePath(); ctx.fill();
      const rp = (this.time % 0.8) / 0.8; // L'ANNEAU D'APPEL : 30 → 50 px en 0,8 s en s'effaçant — EN BOUCLE
      ctx.globalAlpha = a * (1 - rp);
      ctx.strokeStyle = pal[2];
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, 30 + rp * 20, 0, Math.PI * 2); ctx.stroke();
    }

    // VFX1 — L'ONDE DE L'ÉCRASEMENT EN SPRITE : `shockwave-ring` (l'anneau
    // ELLIPTIQUE du kit) AGRANDI AU RAYON COURANT de l'onde — la cellule suit
    // SA PROGRESSION (0 → 4 sur rMax) et l'ensemble s'aplatit au SOL (×0,42 :
    // une onde AU SOL est elliptique). Par-DESSUS du cercle lumineux de
    // drawBossRings (qui reste : l'annonce pointillée et la morsure vivent là).
    // Teinte = la couleur de l'EFFET (école FX_RIM) — cuites UNE fois.
    const RINGSPR = vfxImg('shockwave-ring'); // 256 × 256 — pivot 128,128
    if (RINGSPR) for (let i = 0; i < this.rings.length; i++) { const r = this.rings[i];
      if (!r.on || r.ann > 0 || r.r < 8) continue; // l'annonce pointillée suffit ; trop petit : rien
      const col = FX_RING_COL[r.fx] ?? '#35e0ff';
      const src = vfxTint('shockwave-ring', col) || RINGSPR;
      const f = Math.min(4, ((r.r / r.rMax) * 5) | 0); // la cellule suit le RAYON
      const sx = r.r / 128, sy = sx * 0.42;            // ELLIPTIQUE : APLATIE au sol
      const rx = r.x - this.x, ry = r.y - this.y;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';        // l'énergie de l'onde
      ctx.globalAlpha = 0.55 * (1 - r.r / r.rMax) + 0.2; // s'éteint EN grandissant
      ctx.drawImage(src, f * 256, 0, 256, 256, rx - 128 * sx, ry - 128 * sy, 256 * sx, 256 * sy);
      ctx.restore(); // UN seul pair — l'état du canvas revient comme il est
    }

    ctx.globalAlpha = 1;
  }

  /** MONO3 — LE DESSIN DES ONDES CIRCULAIRES (pushRing) : coordonnées
   *  LOCALES. Pendant l'annonce : un cercle POINTILLÉ pulsant au rayon FINAL +
   *  le centre ; puis l'anneau LUMINEUX (couleur de l'effet, 'lighter') avec
   *  son bord avant brillant. PRI7 : si l'entrée dangers de l'onde (r.di) porte
   *  un trou (notch1 > notch0), l'annonce ET l'anneau ne se peignent QUE sur
   *  l'ARC — et deux traits radiaux BLANCS bordent le vide. Zéro allocation
   *  (table de pointillés HOISTÉE). */
  drawBossRings(ctx) {
    const g = this.rings; let any = false;
    for (let i = 0; i < g.length; i++) if (g[i].on) { any = true; break; }
    if (!any) return; // dormant : aucun boss n'a poussé d'onde
    ctx.save();      // globalAlpha + composite restaurés ICI (ombre jamais posée)
    for (let i = 0; i < g.length; i++) { const r = g[i];
      if (!r.on) continue;
      const x = r.x - this.x, y = r.y - this.y;
      const col = FX_RING_COL[r.fx] ?? this.accent; // la couleur de l'EFFET
      // PRI7 — LE TROU DE L'ANNEAU : l'entrée dangers que l'onde pose (r.di) porte
      //   SON créneau notch0 → notch1. S'il Y A un trou (notch1 > notch0) : l'anneau
      //   ET son annonce pointillée se peignent comme un ARC qui S'ARRÊTE au trou
      //   (on part de notch1 et on s'arrête à notch0 + 2π — le créneau reste VIDE).
      //   Sans trou : arc(x, y, rad, 0, 2π) — RIEN ne change.
      const dr = r.di >= 0 ? this.dangers[r.di] : null; // la lecture ne coûte RIEN (pool plat)
      const holed = dr !== null && dr.own === 1 && dr.notch1 > dr.notch0;
      const a0 = holed ? dr.notch1 : 0;              // l'arc PART du bord LONTAIN…
      const a1 = (holed ? dr.notch0 : 0) + Math.PI * 2; // …et S'ARRÊTE à l'AUTRE bord.
      if (r.ann > 0) {                              // L'ANNONCE : pointillés pulsés
        ctx.globalAlpha = 0.3 + 0.4 * Math.abs(Math.sin(this.time * 10));
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.setLineDash(MONO3_RING_DASH);           // table HOISTÉE — le reset ne coûte rien
        ctx.beginPath(); ctx.arc(x, y, r.rMax, a0, a1); ctx.stroke(); // le rayon FINAL — troué si trou
        ctx.beginPath(); ctx.arc(x, y, 9 + 4 * Math.sin(this.time * 12), 0, Math.PI * 2); ctx.stroke(); // le CENTRE
        ctx.setLineDash([]);
      } else if (r.r > 1) {                         // L'ANNEAU : lumineux, bord brillant
        const chiFeu = this.kind === 'chimere' && r.fx === 'brule'; // CHI11 — l'onde du CŒUR EN FEU
        const hydGaz = this.kind === 'hydre' && r.fx === 'ralenti'; // HYD4b — le NUAGE DE GAZ
        const matPr = this.kind === 'matriarcha' && r.fx === 'ralenti'; // MAT1b — le PULSE DE RUCHE
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = chiFeu ? 0.6 : 0.35;       // CHI11 — le trait principal BRÛLE (plus de brun terne)
        ctx.strokeStyle = chiFeu ? '#ff6a1f' : hydGaz ? HYD_GAZ_COL : matPr ? MAT_PR_COL : col; // CHI11/HYD4b/MAT1b — le FEU / le GAZ / l'OR DE LA RUCHE remplacent la couleur FX
        ctx.lineWidth = r.w;
        ctx.beginPath(); ctx.arc(x, y, r.r, a0, a1); ctx.stroke(); // PRI7 — le trait S'ARRÊTE au trou
        if (chiFeu) {                                // CHI11 — L'ONDE EN FEU : le sprite du KIT par-
          const fsrc = vfxTint('shockwave-ring', '#ff5a1a'); // DESSUS du trait, cuit UNE FOIS (cache)
          if (fsrc) {                                // DIAMÈTRE = 2 × r.r — l'image est un anneau
            ctx.globalAlpha = 0.9;                   // ELLIPTIQUE : on la peint EN CERCLE (X = Y)
            ctx.drawImage(fsrc, 0, 0, 256, 256, x - r.r, y - r.r, r.r * 2, r.r * 2);
          }
        }
        const eclFeu = this.kind === 'eclipse' && r.fx === 'ebloui'; // ECL2 — l'onde de l'ÉRUPTION SOLAIRE
        if (eclFeu) {                                // ECL2 — PAR-DESSUS du trait : le sprite du KIT…
          const esrc = vfxTint('shockwave-ring', '#ffb347'); // …TEINTE OR, cuit UNE FOIS (cache)
          if (esrc) {                                // DIAMÈTRE = 2 × r.r — peint EN CERCLE (X = Y)…
            ctx.globalAlpha = 0.85;                  // …en 'lighter' déjà posé ICI (école CHI11)
            ctx.drawImage(esrc, 0, 0, 256, 256, x - r.r, y - r.r, r.r * 2, r.r * 2);
          }
        }
        if (hydGaz) {                                // HYD4b — LE NUAGE DE GAZ : le voile VERT
          ctx.globalAlpha = 0.15;                    // translucide DANS l'anneau (l'onde PAIE)
          ctx.fillStyle = HYD_GAZ_COL;               // '#5ad63e' — 'lighter' déjà posé ICI
          ctx.beginPath(); ctx.arc(x, y, Math.max(0, r.r - r.w * 1.5), 0, Math.PI * 2); ctx.fill();
          const gsrc = vfxTint('shockwave-ring', HYD_GAZ_COL); // …TEINTE vert, cuit UNE FOIS (cache)
          if (gsrc) {                                // DIAMÈTRE = 2 × r.r — en 'lighter' (école CHI11/ECL2)
            ctx.globalAlpha = 0.85;
            ctx.drawImage(gsrc, 0, 0, 256, 256, x - r.r, y - r.r, r.r * 2, r.r * 2);
          }
        }
        if (matPr) {                                // MAT1b — LE PULSE DE RUCHE : l'onde EN SPRITE…
          const psrc = vfxTint('shockwave-ring', MAT_PR_COL); //   TEINTE '#ffcf5c' (école CHI11), cuit UNE FOIS
          if (psrc) {                               // DIAMÈTRE = 2 × r.r — en 'lighter' déjà posé ICI
            ctx.globalAlpha = 0.85;
            ctx.drawImage(psrc, 0, 0, 256, 256, x - r.r, y - r.r, r.r * 2, r.r * 2);
          }
          ctx.globalAlpha = 0.4;                    // …et LES ALVÉOLES : six hexagones ESQUISSES
          ctx.strokeStyle = MAT_PR_COL;             //   DANS l'anneau (trait 1 px — LA RUCHE se lit)
          ctx.lineWidth = 1;                        //   leur centre SUIT l'anneau qui grandit
          for (let s = 0; s < 6; s++) {             //   (répartis sur l'anneau, tourne lentement)
            const ha = (s * Math.PI) / 3 + this.time * 0.6;
            const hx2 = x + Math.cos(ha) * r.r, hy2 = y + Math.sin(ha) * r.r;
            ctx.beginPath();
            for (let q = 0; q < 6; q++) {           // les SIX sommets d'un hexagone (r 7 px)
              const va = (q * Math.PI) / 3;
              if (q === 0) ctx.moveTo(hx2 + Math.cos(va) * 7, hy2 + Math.sin(va) * 7);
              else ctx.lineTo(hx2 + Math.cos(va) * 7, hy2 + Math.sin(va) * 7);
            }
            ctx.closePath(); ctx.stroke();
          }
        }
        ctx.globalAlpha = 0.9;                      // le BORD AVANT brille
        ctx.strokeStyle = chiFeu ? '#ffd166' : '#ffffff'; // CHI11 — l'OR remplace le blanc (Chimère)
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, r.r + r.w / 2 - 1.5, a0, a1); ctx.stroke(); // …AUSSI au trou
        if (holed) {                                // PRI7 — LES BORDS DU TROU : deux traits
          ctx.strokeStyle = '#ffffff';              //   radiaux BRILLANTS — la lumière borde le vide.
          ctx.lineWidth = 2;                        //   (blanc, 2 px) — 'lighter' DÉJÀ posé ici ;
          const ri = r.r - r.w, ro = r.r + r.w;     //   de rad − w à rad + w ; UN seul path
          const c0 = Math.cos(dr.notch0), s0 = Math.sin(dr.notch0); // → zéro allocation.
          const c1 = Math.cos(dr.notch1), s1 = Math.sin(dr.notch1);
          ctx.beginPath();
          ctx.moveTo(x + c0 * ri, y + s0 * ri); ctx.lineTo(x + c0 * ro, y + s0 * ro);
          ctx.moveTo(x + c1 * ri, y + s1 * ri); ctx.lineTo(x + c1 * ro, y + s1 * ro);
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.restore();
  }

  // ——— BX4 : L'ARCHITECTE IL CONSTRUIT LA SALLE (sa mécanique signature) ————
  // · chaque tracé est ANNONCÉ ARCH_ANN_T (craie pointillée + « TRACÉ ! ») —
  //   la règle : ce que l'écran montre EST ce qui tombera ;
  // · PENDANT le tracé (ARCH_TRACE_T — la main est visible), son NOYAU DE PLAN
  //   est EXPOSÉ : openState 2 (×3 via OPEN_MUL, halo au dessin) et il NE TIRE
  //   PAS (les horloges de tir se figent — X26 C3) ;
  // · un mur DETRUIT PENDANT SON TRACÉ → « TRAIT RATÉ » : le noyau reste exposé
  //   ARCH_MISS_S — LA punition (flash + label or côté main.js) ;
  // · phase 1 : les DEUX murs ORIENTÉS (seg — vertical, horizontal ou diagonale,
  //   AU SORT — ARCH3a) ; phase 2 : l'ANNEAU avec SON OUVERTURE, qu'il DÉPLACE
  //   (annoncé) — le labyrinthe tourne, trouvez la porte — PLUS UN seg HORS
  //   ANNEAU qui revient toutes les DEUX tracées ; phase 3 (LA surprise) : il
  //   EFFACE tout et rappelle les PLANS FANTÔMES de l'étage — une attaque
  //   CHACUN, EN BLANC. Les murs debout portent une TOURELLE qui répond étalé.
  // La géométrie MONDE des murs est ÉCRITE ici (comme les runes du Monolithe) :
  // wallAt (subHit côté plomb, tirs ennemis côté main.js) et drawArchi (DA) ne
  // font que LA LIRE. Zéro allocation : le pool vit depuis le spawn.

  /** BX4 — la géométrie de la part k de l'ANNEAU courant : six parts, CINQ
   *  tracées — la part de l'OUVERTURE (archGapA) reste VIDE. Un air de joint
   *  (0,05 rad) : le trait se LIT segment par segment. */
  archSegAt(w, k) {
    const seg = (Math.PI * 2) / (ARCH_RING_SEG + 1);
    w.kind = 'arc'; w.r = ARCH_RING_R;
    w.a0 = this.archGapA + (k + 1) * seg + 0.05;
    w.a1 = w.a0 + seg - 0.1;
  }

  /** ARCH3a — LA PLACE d'un mur ORIENTÉ (`seg`) : l'orientation TIRE AU SORT
   *  (vertical · horizontal · diagonales ±30/45° — poids égaux), la longueur
   *  aussi (160-260 px) et le centre (le tiers milieu en hauteur — phase 1 ;
   *  HORS de l'anneau, dans les pieds du joueur — phase 2). Le plan GARDE LE
   *  PASSAGE : ≥ ARCH_SEG_GAP vers chaque bord ET entre les murs debout, jamais
   *  à moins de ARCH_SEG_SHIP px du vaisseau. FAUX si la salle REFUSE toutes
   *  les places — l'appelant repose alors le cycle (ça se reteindra). */
  archPlaceSeg(w, outside) {
    for (let tries = 0; tries < ARCH_SEG_TRIES; tries++) {
      const a = ARCH_SEG_A[(Math.random() * ARCH_SEG_A.length) | 0]; // l'ORIENTATION — a = 0 : vertical · π/2 : horizontal
      const len = ARCH_SEG_LEN[0] + Math.random() * (ARCH_SEG_LEN[1] - ARCH_SEG_LEN[0]);
      const hx = (Math.sin(a) * len) / 2, hy = (Math.cos(a) * len) / 2; // le demi-vecteur du trait
      const lo = outside ? this.y + ARCH_RING_DY + ARCH_RING_R + 46 : H * ARCH_SEG_BAND[0]; // sous la roue
      const hi = outside ? Math.max(H - 132, lo + 60) : H * ARCH_SEG_BAND[1];
      const cx = ARCH_SEG_GAP + 24 + Math.random() * (W - 2 * (ARCH_SEG_GAP + 24));
      const cy = lo + Math.random() * (hi - lo);
      w.kind = 'seg';
      w.x0 = cx - hx; w.y0 = cy - hy; w.x1 = cx + hx; w.y1 = cy + hy;
      // — les BORDS : 90 px restent libres de tout côté (le passage SE GARDE)
      if (Math.min(w.x0, w.x1) < ARCH_SEG_GAP || Math.max(w.x0, w.x1) > W - ARCH_SEG_GAP) continue;
      if (Math.min(w.y0, w.y1) < ARCH_SEG_GAP || Math.max(w.y0, w.y1) > H - ARCH_SEG_GAP) continue;
      // — le VAISSEAU : la craie ne naît JAMAIS à moins de 70 px de lui
      if (this.archPtSeg(this.px, this.py, w.x0, w.y0, w.x1, w.y1) < ARCH_SEG_SHIP) continue;
      // — HORS DE L'ANNEAU (ph.2) : la distance au CENTRE de la roue compte entière
      if (outside && this.archPtSeg(this.x, this.y + ARCH_RING_DY, w.x0, w.y0, w.x1, w.y1) < ARCH_RING_R + 46) continue;
      // — ENTRE DEUX MURS : ≥ ARCH_SEG_GAP au seg debout ou tracé le plus PROCHE
      let free = true;
      for (let i = 0; i < this.walls.length && free; i++) { const o = this.walls[i];
        if (o === w || o.kind !== 'seg' || o.state < 1) continue;
        if (this.archSegDist(w, o) < ARCH_SEG_GAP) free = false;
      }
      if (free) return true; // LA place est tenue — la craie peut naître ici
    }
    return false; // la salle a refusé : l'appelant repose le cycle — ça se reteindra
  }

  /** ARCH3a — la distance d'un POINT à un SEGMENT : le plomb lit la CRAIE TELLE
   *  qu'elle est (wallAt), pas comme une boîte. */
  archPtSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy || 1; // segment dégénéré : le point d'abord
    let t = ((px - ax) * dx + (py - ay) * dy) / l2; // la projection sur le trait
    t = t < 0 ? 0 : t > 1 ? 1 : t;                   // …bornée au segment
    return Math.hypot(px - ax - dx * t, py - ay - dy * t);
  }

  /** ARCH3a — la distance ENTRE DEUX segs : min des quatre distances point-segment,
   *  et ZÉRO s'ils SE CROISENT (deux murs qui se croisent ne laissent AUCUN
   *  passage — la règle des 90 px les refuse). */
  archSegDist(a, b) {
    const abx = a.x1 - a.x0, aby = a.y1 - a.y0; // le sens de A…
    const bbx = b.x1 - b.x0, bby = b.y1 - b.y0; // …et de B
    const s1 = abx * (b.y0 - a.y0) - aby * (b.x0 - a.x0); // les quatre signes…
    const s2 = abx * (b.y1 - a.y0) - aby * (b.x1 - a.x0);
    const s3 = bbx * (a.y0 - b.y0) - bby * (a.x0 - b.x0);
    const s4 = bbx * (a.y1 - b.y0) - bby * (a.x1 - b.x0);
    if (s1 * s2 < 0 && s3 * s4 < 0) return 0; // …de part et d'autre : ils SE CROISENT
    let d = this.archPtSeg(b.x0, b.y0, a.x0, a.y0, a.x1, a.y1);
    d = Math.min(d, this.archPtSeg(b.x1, b.y1, a.x0, a.y0, a.x1, a.y1));
    d = Math.min(d, this.archPtSeg(a.x0, a.y0, b.x0, b.y0, b.x1, b.y1));
    return Math.min(d, this.archPtSeg(a.x1, a.y1, b.x0, b.y0, b.x1, b.y1));
  }

  /** BX4 — « TRAIT RATÉ » : le mur est tombé PENDANT SON TRACÉ. La main
   *  tremble, le noyau RESTE exposé ARCH_MISS_S (×3) — LA punition. */
  archMiss() {
    this.openState = 2;            // le noyau ne se referme pas tout de suite
    this.archMissT = ARCH_MISS_S;  // …3 s pendant que la craie fume encore
    this.archMiss = true;          // main.js : le label « TRAIT RATÉ ×3 ! »
    this.flash = Math.max(this.flash, 0.18); // sa coque CRAQUE — ça se voit
  }

  /** BX4 — LA MACHINE À TRACÉS (phases 1-2). Les horloges coulent MÊME pendant
   *  l'ouverture (le tracé EST la fenêtre). La phase 3 a SA machine
   *  (archGhosts) : ici, plus RIEN ne se trace — la salle est EFFACÉE. */
  tickArchi(dt) {
    if (this.phase !== 'fight') return; // l'entrée se regarde ; les plans attendent
    if (this.phaseN >= 3) { this.archGhosts(dt); return; }

    // — les murs suivent le corps : l'anneau vit AUTOUR DE LUI (le centre des
    // arcs est ÉCRIT ici — wallAt et drawArchi ne font que LE LIRE)
    for (let i = 0; i < this.walls.length; i++) { const w = this.walls[i];
      if (w.flash > 0) w.flash -= dt;
      if (w.kind === 'arc') { w.cx = this.x; w.cy = this.y + ARCH_RING_DY; }
    }

    // — LES TOURELLES : le carré d'encre au milieu de CHAQUE mur debout répond
    // UN tir vers le vaisseau (l'étal se re-arme à chaque tir — jamais deux à
    // la frame). Elles se TAISSENT pendant l'ouverture : la punition se lit.
    if (this.openState !== 2 && this.archMissT <= 0) {
      for (let i = 0; i < this.walls.length; i++) { const w = this.walls[i];
        if (w.state !== 2 || (w.turT -= dt) > 0) continue;
        w.turT = ARCH_TURRET_T + (i % 3) * 0.7;
        let mx, my;
        if (w.kind === 'v') { mx = w.x; my = (w.y0 + w.y1) / 2; }
        else if (w.kind === 'seg') { mx = (w.x0 + w.x1) / 2; my = (w.y0 + w.y1) / 2; } // ARCH3a : la tourelle vit AU MILIEU du seg
        else { const am = (w.a0 + w.a1) / 2; mx = w.cx + Math.cos(am) * w.r; my = w.cy + Math.sin(am) * w.r; }
        this.pushShot(Math.atan2(this.py - my, this.px - mx), 215, '#dfe9ff', 6, mx - this.x, my - this.y, 'cadre'); // BAL-A : les tirs EN ÉQUERRE des tourelles
      }
    }

    // — LA PUNITION : la fenêtre « TRAIT RATÉ » compte SA vie ; pendant ce
    // temps le cycle ATTEND (le boss se TAIT — openState 2 fige ses horloges)
    if (this.archMissT > 0) {
      this.archMissT -= dt;
      if (this.archState === 'trace') { // le tracé interrompu REND la main
        this.archState = 'idle'; this.archWallI = -1; this.archT = 0.8;
      }
      if (this.archMissT <= 0 && this.openState === 2) { this.openState = 0; this.archT = Math.max(this.archT, 1.2); }
      return;
    }

    this.archT -= dt;
    if (this.archState === 'idle') {
      if (this.archT > 0) return; // la salle tient : IL TIRE dans les couloirs
      // — QUEL est le PROCHAIN job ? Un mur TOMBÉ se retrace À SA PLACE ; en
      // phase 2 le seg HORS ANNEAU revient TOUTES les DEUX tracées ; l'anneau
      // COMPLET se RÉÉCRIT (l'ouverture change — annoncée en craie).
      const n = this.phaseN >= 2 ? ARCH_RING_SEG : ARCH_SEG_P1; // ph.1 : les DEUX segs · ph.2 : l'anneau
      let job = -1; // 0..n-1 : le mur tombé · n : LE seg hors anneau (ph.2) · n+1 : l'anneau à déplacer
      for (let i = 0; i < n; i++) if (this.walls[i].state < 1) { job = i; break; }
      if (job < 0 && this.phaseN >= 2) // ARCH3a : le SIXIÈME mur du pool — il revient toutes les DEUX tracées, sinon l'anneau TOURNE
        job = this.walls[n].state < 1 && this.archTraceN % 2 === 0 ? n : n + 1;
      if (job < 0) { this.archT = ARCH_REST * 1.4; return; } // salle intacte : repos long
      if (job < n) { // — un mur est TOMBÉ : la craie reparaît À SA PLACE
        if (this.phaseN === 1) { // — le mur ORIENTÉ tire son sort ; place refusée → le cycle se repose
          if (!this.archPlaceSeg(this.walls[job])) { this.archT = 1.2; return; }
        } else this.archSegAt(this.walls[job], job); // sa part de l'anneau se refermera
        this.archWallI = job;
      } else if (job === n) { // — LE SEG HORS ANNEAU se pose et se trace COMME un mur (ARCH3a)
        if (!this.archPlaceSeg(this.walls[job], true)) { this.archT = 1.2; return; }
        this.archWallI = job;
      } else { // — le DÉCALAGE : chaque segment CIBLE la nouvelle ouverture
        const seg = (Math.PI * 2) / (ARCH_RING_SEG + 1);
        this.archGapA = (this.archGapA + Math.PI * (0.6 + 0.8 * Math.random())) % (Math.PI * 2);
        for (let i = 0; i < ARCH_RING_SEG; i++) { const w = this.walls[i];
          if (w.state < 1) continue; // le tombé attend SON retracé — hors glissement
          w.ta0 = this.archGapA + (i + 1) * seg + 0.05; // la CIBLE, tracée en craie
          w.ta1 = w.ta0 + seg - 0.1;
        }
      }
      this.archState = 'ann';
      this.archT = ARCH_ANN_T; // la CRAIE POINTILLÉE annonce — la règle des 0,6-1,2 s
      this.sigKind = 'tracé'; this.sigTele = true; // main.js : « TRACÉ ! » + gorge
      return;
    }

    if (this.archState === 'ann') {
      if (this.archT > 0) return; // la craie PULSE : c'est l'annonce, pas le trait
      if (this.archWallI >= 0) { // — le trait est POSÉ : le mur naît, sa vie fixée
        const w = this.walls[this.archWallI];
        if (this.phaseN === 1 && w.kind !== 'seg') this.archPlaceSeg(w); // garde-fou (ARCH3a)
        w.maxHp = Math.max(30, this.maxHp * ARCH_WALL_HP); // les 6 vaisseaux le mâchent
        w.hp = w.maxHp;
        w.state = 1; // EN TRAIN D'ÊTRE TRACÉ — il mord DÉJÀ (la punition est là)
        this.openState = 2; // LE NOYAU DE PLAN EST EXPOSÉ : ×3 — et il ne tire pas
        this.archState = 'trace'; this.archT = ARCH_TRACE_T;
      } else { // — le glissement de l'anneau : la craie PART vers les cibles
        for (let i = 0; i < ARCH_RING_SEG; i++) { const w = this.walls[i];
          if (w.state >= 1) { w.fa0 = w.a0; w.fa1 = w.a1; }
        }
        this.openState = 2; // le labyrinthe TOURNE : la fenêtre s'ouvre AUSSI
        this.archState = 'trace'; this.archT = ARCH_TRACE_T * 1.5; // glisser est PLUS LENT
      }
      return;
    }

    if (this.archState === 'trace') {
      const p = Math.min(1, 1 - Math.max(0, this.archT) / (this.archWallI >= 0 ? ARCH_TRACE_T : ARCH_TRACE_T * 1.5));
      if (this.archWallI >= 0) { // — UN MUR SE TRACE : la main AVANCE, le trait pousse
        const w = this.walls[this.archWallI];
        if (this.archT <= 0) { // TRAIT FINI : la craie sèche — le mur est SOLIDE
          w.state = 2; w.turT = ARCH_TURRET_T + this.archWallI * 1.3; // les tourelles s'ÉTALENT
          this.archTraceN++; // ARCH3a : une tracée de COMPTÉE — le seg hors anneau revient toutes les DEUX
          this.openState = 0; // le noyau se referme (la punition, elle, tiendrait)
          this.archState = 'idle'; this.archWallI = -1;
          this.archT = Math.max(1.8, ARCH_REST - (this.index - 1) * 0.25); // puis il TIRE — plancher ALLÉGÉ (ARCH3a)
        } else if (w.state !== 1) { // tombé sous le plomb PENDANT son tracé — archMiss() tient la fenêtre
          this.archState = 'idle'; this.archWallI = -1; this.archT = 0.9;
        }
      } else { // — LE GLISSEMENT : chaque segment glisse vers sa CIBLE (arc le plus court)
        for (let i = 0; i < ARCH_RING_SEG; i++) { const w = this.walls[i];
          if (w.state < 1) continue; // le tombé reste où il était — il attend son retracé
          const d = ((w.ta0 - w.fa0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI; // l'ARC le plus COURT
          w.a0 = w.fa0 + d * p;
          w.a1 = w.a0 + (w.ta1 - w.ta0); // la LONGUEUR du segment se GARDE
        }
        if (this.archT <= 0) { // glissement fini : la craie sèche — repos PLUS LONG
          this.archTraceN++; // ARCH3a : glisser EST une tracée — le compteur avance
          this.openState = 0;
          this.archState = 'idle'; this.archWallI = -1;
          this.archT = Math.max(3.6, ARCH_REST * 1.25 - (this.index - 1) * 0.25);
        }
      }
    }
  }

  /** BX4 — PHASE 3, LA SURPRISE : IL EFFACE TOUT et RAPPELLE les boss de
   *  l'étage sous forme de PLANS FANTÔMES — un contour BLANC qui annonce
   *  (pointillés) puis donne UNE attaque CHACUN, en blanc : le MONOLITHE sa
   *  colonnade, la MATRIARCHE son anneau de spores, la CHIMÈRE sa croix. */
  archGhosts(dt) {
    if (this.archErase > 0) this.archErase -= dt; // le fondu de l'effacement
    for (let i = 0; i < this.gh.length; i++) { const g = this.gh[i];
      if (g.t <= 0) continue;
      const before = g.t;
      g.t -= dt;
      if (before > ARCH_GHOST_FIRE && g.t <= ARCH_GHOST_FIRE) this.archGhostFire(g); // SON unique coup
      if (g.t < 0) g.t = 0;
    }
    this.archGhT -= dt;
    if (this.archGhT > 0) return;
    // — le RAPPEL : un fantôme À LA FOIS, ANNONCÉ (le contour naît en pointillés)
    const g = this.gh[this.archGhI % ARCH_GHOSTS];
    this.archGhI++;
    g.x = W * (0.16 + 0.68 * Math.random());
    g.y = H * (0.2 + 0.22 * Math.random());
    g.t = ARCH_GHOST_TEL + ARCH_GHOST_FIRE; // l'annonce PUIS le blanc
    this.archGhAnn = true; // main.js : le son du calque qui se pose
    this.archGhT = ARCH_GHOST_TEL + ARCH_GHOST_FIRE + 0.9; // le cycle : un par un
  }

  /** BX4 — l'ATTAQUE UNIQUE d'un fantôme, EN BLANC (pal[2]) : chacun garde le
   *  gesture de SON boss. Les tirs partent DU FANTÔME (pushShot porte ox/oy)
   *  et prennent la forme CRITE du boss — l'ÉQUERRE (tirStyle, BX0). */
  archGhostFire(g) {
    const white = '#ffffff';
    const ox = g.x - this.x, oy = g.y - this.y; // le fantôme TIRE de sa place
    if (g.k === 0) {        // LE MONOLITHE — la colonnade : une pluie DROITE
      for (let i = -2; i <= 2; i++) this.pushShot(Math.PI / 2 + i * 0.1, 245, white, 6, ox, oy);
    } else if (g.k === 1) { // LA MATRIARCHE — l'anneau de spores blanches
      for (let i = 0; i < 8; i++) this.pushShot((Math.PI * 2 * i) / 8 + this.spin, 175, white, 6, ox, oy);
    } else {                // LA CHIMÈRE — la CROIX : quatre jets qui se ciseaux
      const a0 = this.spin * 0.8;
      for (let q = 0; q < 4; q++) this.pushShot(a0 + (q * Math.PI) / 2, 265, white, 7, ox, oy);
    }
    // BAL-A — LA FENÊTRE DE LA SURPRISE : la volée EXPOSE le noyau de plan ×3
    // (ARCH_GHOST_WIN s) — à la ph.3 il n'y a PLUS de mur ni de pièce à viser :
    // sans cette fenêtre, l'armure transformerait la phase en mur.
    if (this.openState === 2) this.openT = Math.max(this.openT, ARCH_GHOST_WIN);
    else { this.openState = 2; this.openT = ARCH_GHOST_WIN; }
  }

  /** BX4 — LA CRAIE MORD : le plomb (ou un tir ENNEMI) teste SON point contre
   *  les murs du plan. Retourne le mur touché (ou null) — subHit (les morsures
   *  du joueur) ET la boucle des tirs ennemis (main.js) passent PAR ICI : tous
   *  les tirs s'y brisent, « les siens comme les tiens ». Les segs se lisent en
   *  DISTANCE AU TRAIT (ARCH3a) ; les arcs en POLAIRE (leur centre vit au corps
   *  — écrit par tickArchi). */
  wallAt(bx, by) {
    const halfT = ARCH_WALL_T * 0.5 + 4; // la marge du plomb
    for (let i = 0; i < this.walls.length; i++) { const w = this.walls[i];
      if (w.state < 1) continue; // la craie ANNONCÉE ne mord pas — seul le TRAIT
      if (w.kind === 'v') {
        if (Math.abs(bx - w.x) <= halfT && by >= w.y0 && by <= w.y1) return w;
      } else if (w.kind === 'seg') { // ARCH3a — la distance au TRAIT : épaisseur + marge du plomb
        if (this.archPtSeg(bx, by, w.x0, w.y0, w.x1, w.y1) <= halfT) return w;
      } else {
        const dx = bx - w.cx, dy = by - w.cy;
        if (Math.abs(Math.sqrt(dx * dx + dy * dy) - w.r) > halfT) continue;
        let a = Math.atan2(dy, dx) - w.a0; // l'angle DANS la part du segment
        a -= Math.PI * 2 * Math.floor(a / (Math.PI * 2));
        if (a <= w.a1 - w.a0) return w;
      }
    }
    return null;
  }

  /** BX2 — LE CROCHET DE PHASE (book() le déclenche) : MAT1a — la Matriarcha
   *  re-dat SES horloges (matOnPhase : le doré revient plus VITE — table
   *  MAT_GOLD_T — et sa fenêtre se referme, PRI4) ; ses phases gardent de lire
   *  phaseN (roulis ph2, vol nuptial ph3). Seul le vol part d'ANGLE ici : là
   *  où la ruche SE TROUVE en ce moment. */
  onPhase(n) {
    if (this.kind === 'matriarcha') {
      this.matOnPhase(n);                     // PRI4 : horloges neuves + fenêtre refermée ; CHI8 : cases respire
      if (n === 3) this.matOrbA = Math.atan2(this.y - H * MAT_ORB_CY, this.x - W * MAT_ORB_CX); // le vol part d'ANGLE ici — autour du centre de SON orbite (MAT1c)
    }
    if (this.kind === 'chimere') this.chiOnPhase(n); // BX3 : les phases des têtes (brisure puis cœur à nu)
    if (this.kind === 'architecte') this.archOnPhase(n); // BX4 : l'anneau (ph.2), puis l'EFFACEMENT (ph.3)
    if (this.kind === 'tisserand') this.tissOnPhase(n); // BX5 : le balayage (ph.2), puis LE COCON (ph.3 — la surprise)
    if (this.kind === 'hydre') this.hydraOnPhase(n); // BX6 : la plongée des têtes (ph.2), puis LA SURPRISE (ph.3)
    if (this.kind === 'prisme') this.prismOnPhase(n); // PRI1a : les jumeaux (ph.2) ; l'horloge d'alignement REPART à chaque phase
    if (this.kind === 'eclipse') this.eclOnPhase(n); // BX8 : l'inversion JOUR/NUIT (ph.2), puis L'ÉCLIPSE TOTALE (ph.3)
  }

  /** ECL1 — LES PHASES DE L'ÉCLIPSE (vision) : P1 l'alternance est LENTE ·
   *  P2 les inversions s'ACCÈLERENT (les combos des étapes 2-3 s'y poseront) ·
   *  P3 le STROBE jour/nuit et les éclipses RAPPROCHÉES. À CHAQUE changement :
   *  LES DEUX horloges repartent aux valeurs neuves de la table, AUCUN
   *  télégraphe ne survit, et openState se REFERME s'il était à 2 (une éclipse
   *  en cours ne traîne PAS dans la phase suivante — bug PRI4) ; puis TOUT se
   *  libère (règle CHI8 — vide pour l'instant, les cases respirent quand même). */
  eclOnPhase(n) {
    const E = X11A.eclipse;
    this.eclInvT = E.invT[n - 1] || E.invT[0]; // horloges remises aux valeurs neuves
    this.eclEclT = E.eclT[n - 1] || E.eclT[0];
    this.eclInvTele = 0; this.eclEclTele = 0;  // aucun télégraphe en survie
    if (this.openState === 2) this.openState = 0; // l'éclipse en cours SE REFERME ici (PRI4)
    this.openT = 0;
    this.eclRelAll();                             // CHI8 : chaque case dangers respire
  }

  /** PRI1a — LES PHASES DU PRISME : ph.2 IL SE DIVISE — les jumeaux naissent
   *  en orbite autour du cœur : des POINTS DE RÉFRACTION (ils ne bloquent plus
   *  RIEN — les rayons sont morts). L'horloge d'alignement REPART de zéro à
   *  CHAQUE phase : le rythme se resserre (P2 5,5 s · P3 5 s) — LA RÈGLE
   *  continue, plus pressante. (Règle CHI8 : le corps du Prisme ne pose AUCUNE
   *  entrée dangers ; les attaques des étapes 2-3 libéreront les leurs ici, à
   *  chaque changement de phase — et à la mort.) */
  prismOnPhase(n) {
    if (n === 2) this.satA = Math.PI * 0.5 + (Math.random() - 0.5) * 0.8; // la danse naît — jamais la même leçon
    this.prAlT = 0; this.prTele = 0; if (this.openState === 2) this.openState = 0; this.openT = 0; // l'ALIGNEMENT en cours MEURT ici : le cycle repart propre
    this.prRelAll(); // PRI1b/c — CHI8 : faisceaux, onde et spirale se LIBÈRENT à chaque phase ; les machines repartent propres
    this.prAtT = 0; this.prFlip = false; this.prSpC = 0; // le SCHEDULEUR repart propre aussi
  }

  /** BX6/HYD4a — LES PHASES DE L'HYDRE : LA RÈGLE REPART PROPRE à chaque
   *  phase — les horloges du cabrage re-datées par la table (P2 6 s · P3 5 s),
   *  AUCUN télégraphe en survie, openState REFERMÉ s'il était à 2 (un cabrage
   *  en cours ne traîne PAS dans la phase suivante — bug PRI4), puis TOUT se
   *  libère (règle CHI8). ph.2 : les têtes PLONGENT et RESSORTENT DES CÔTÉS
   *  (HYD3 — gardé) ; ph.3 LA SURPRISE : le corps DESCEND vers l'arène du
   *  joueur et les têtes plongENT VITE (les orbes FOLLES sont mortes — HYD4a). */
  hydraOnPhase(n) {
    const HY = X11A.hydre;
    this.hydCabT = HY.cabT[n - 1] || HY.cabT[0]; // le rythme neuf : P1 7 s · P2 6,5 s · P3 6 s (HYD6)
    this.hydCabTele = 0;                          // aucun télégraphe ne survit
    if (this.openState === 2) this.openState = 0; // la fenêtre se referme ici (PRI4)
    this.openT = 0;
    this.hydRelAll();                             // CHI8 : chaque case dangers respire
    if (n === 3) { // HYD10 : ph.2 ne re-date PLUS les plongées (BX6 morte)
      this.hyDrop = H * HY.dropY;               // le corps descend jusque-là (tickHydra l'anime)
    }
  }

  /** BX4 — LE CROCHET DE PHASE de l'ARCHITECTE : ph.2 monte l'ANNEAU (cinq
   *  segments, UNE ouverture — SOLIDES d'emblée : la transition juge DÉJÀ le
   *  labyrinthe, et les tourelles s'ÉTALENT) ; ph.3 EFFACE tout (le fondu se
   *  lit au dessin) et appelle les plans fantômes — la surprise. */
  archOnPhase(n) {
    if (n === 2) {
      this.archGapA = Math.PI / 2 + (Math.random() - 0.5); // l'ouverture, quelque part
      for (let i = 0; i < this.walls.length; i++) { const w = this.walls[i];
        if (i < ARCH_RING_SEG) { // les CINQ segments de l'anneau
          this.archSegAt(w, i); // la géométrie de leur part (l'anneau vit AU CORPS)
          w.state = 2; w.maxHp = Math.max(30, this.maxHp * ARCH_WALL_HP); w.hp = w.maxHp;
          w.turT = ARCH_TURRET_T + i * 1.3; // les tourelles s'ÉTALENT dès la naissance
        } else { w.kind = 'seg'; w.state = -1; w.hp = 0; } // ARCH3a : le SIXIÈME mur — seg ENDORMI hors de l'anneau (il revient toutes les DEUX tracées)
      }
      this.archState = 'idle'; this.archWallI = -1;
      this.archTraceN = 0; // ARCH3a : le compteur de tracées REPART à zéro — l'anneau a la vedette
      this.openState = 0; this.archMissT = 0;
      this.archT = 3.0; // la première RÉÉCRITURE de l'anneau tombe tôt — annoncée
    } else if (n === 3) {
      this.archErase = ARCH_ERASE_T; // l'EFFACEMENT se lit (les murs s'éteignent)
      this.archEraseAnn = true;      // main.js : le label + la gorge
      for (let i = 0; i < this.walls.length; i++) { const w = this.walls[i];
        w.state = -1; w.hp = 0; // la salle est EFFACÉE — plus de mur, plus de tourelle
      }
      for (let i = 0; i < this.gh.length; i++) this.gh[i].t = -1;
      this.archState = 'idle'; this.archWallI = -1;
      this.openState = 0; this.archMissT = 0;
      this.archGhT = 1.6; // le PREMIER fantôme revient tôt : la surprise se voit
    }
  }

  /** BX4 — LA DA DE L'ARCHITECTE : la salle EST une planche à dessin. Le
   *  quadrillé (le « fond bleu nuit QUADRILLÉ » de la conception, posé SUR le
   *  voile BX0), le compas autour de la coque, les MURS à la craie avec leurs
   *  COTES de mesure et leurs TOURELLES, l'annonce pointillée, LA MAIN qui
   *  dessine (sa pointe dorée lit la fenêtre ×3) et les PLANS FANTÔMES de
   *  phase 3. Le halo d'ouverture (×3) et le liseré de rage vivent DÉJÀ dans
   *  draw() — ici, tout ce qui LIT la mécanique. Coordonnées LOCALES (le
   *  translate a eu lieu) : ox/oy ramènent chaque point monde. */
  drawArchi(ctx) {
    const ox = -this.x, oy = -this.y; // monde → repère du boss
    const pal = BOSS_DA.architecte.pal; // ['#27498c', '#dfe9ff', '#ffffff']
    const time = this.time;
    ctx.save();

    // — LE QUADRILLÉ DU PLAN : la trame fine de la planche à dessin (10 %)
    ctx.globalAlpha = 0.1;
    ctx.strokeStyle = pal[2];
    ctx.lineWidth = 1;
    for (let wx = 0; wx <= W + 64; wx += 64) { ctx.beginPath(); ctx.moveTo(wx + ox, oy); ctx.lineTo(wx + ox, H + oy); ctx.stroke(); }
    for (let wy = 0; wy <= H + 64; wy += 64) { ctx.beginPath(); ctx.moveTo(ox, wy + oy); ctx.lineTo(W + ox, wy + oy); ctx.stroke(); }

    // — LE COMPAS : le cercle de tracé autour de la coque (tire-ligne oblige)
    if (this.phase === 'fight') {
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = pal[1];
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 9]);
      ctx.lineDashOffset = time * 26;
      ctx.beginPath(); ctx.arc(0, 0, this.t.size * 0.78 + 16, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }

    // — LES MURS : l'annonce en CRAIE POINTILLÉE (le dessin montre OÙ le trait
    // va naître), le trait qui Pousse (LA MAIN au bout — c'est elle qui lit la
    // fenêtre), la craie SÈCHE avec ses COTES et sa TOURELLE. En phase 3, tout
    // cela s'EFFACE : le fondu archErase l'emporte (la surprise se LIT).
    const eraseA = this.phaseN >= 3 ? Math.max(0, this.archErase / ARCH_ERASE_T) : 1;
    if (eraseA > 0 && this.phase === 'fight') {
      if (this.archState === 'ann') { // — l'annonce : la craie PULSE, pointillée
        ctx.globalAlpha = (0.3 + 0.18 * Math.sin(time * 10)) * eraseA;
        ctx.strokeStyle = pal[2];
        ctx.lineWidth = ARCH_WALL_T * 0.5;
        ctx.setLineDash(ARCH_DASH); // table HOISTÉE — zéro allocation par image
        ctx.lineDashOffset = -time * 40;
        if (this.archWallI >= 0) { // — le mur qui va NAÎTRE : sa craie, à place
          const w = this.walls[this.archWallI];
          ctx.beginPath();
          if (w.kind === 'v') { ctx.moveTo(w.x + ox, w.y0 + oy); ctx.lineTo(w.x + ox, w.y1 + oy); }
          else if (w.kind === 'seg') { ctx.moveTo(w.x0 + ox, w.y0 + oy); ctx.lineTo(w.x1 + ox, w.y1 + oy); }
          else ctx.arc(w.cx + ox, w.cy + oy, w.r, w.a0, w.a1);
          ctx.stroke();
          if (w.kind === 'v') { // les COTES aux deux bouts — le dessin se lit
            ctx.beginPath();
            ctx.moveTo(w.x + ox - 9, w.y0 + oy); ctx.lineTo(w.x + ox + 9, w.y0 + oy);
            ctx.moveTo(w.x + ox - 9, w.y1 + oy); ctx.lineTo(w.x + ox + 9, w.y1 + oy);
            ctx.stroke();
          } else if (w.kind === 'seg') { // — les COTES PERPENDICULAIRES aux deux bouts (ARCH3a)
            const kdx = w.x1 - w.x0, kdy = w.y1 - w.y0;
            const kl = Math.hypot(kdx, kdy) || 1; // la normale au trait — la cote LA TRAVERSE
            const knx = (-kdy / kl) * 9, kny = (kdx / kl) * 9;
            ctx.beginPath();
            ctx.moveTo(w.x0 + knx + ox, w.y0 + kny + oy); ctx.lineTo(w.x0 - knx + ox, w.y0 - kny + oy);
            ctx.moveTo(w.x1 + knx + ox, w.y1 + kny + oy); ctx.lineTo(w.x1 - knx + ox, w.y1 - kny + oy);
            ctx.stroke();
          }
        } else { // — le DÉCALAGE de l'anneau : la CIBLE tracée en craie, part par part
          for (let k = 0; k < ARCH_RING_SEG; k++) { const wl = this.walls[k];
            if (wl.state < 1) continue; // le tombé ne se déplace PAS — il sera retracé
            ctx.beginPath(); ctx.arc(wl.cx + ox, wl.cy + oy, wl.r, wl.ta0, wl.ta1); ctx.stroke();
          }
        }
        ctx.setLineDash([]);
      }
      for (let i = 0; i < this.walls.length; i++) { const w = this.walls[i];
        if (w.state === 1 && i === this.archWallI) { // — LE TRAIT QUI Pousse…
          const p = Math.min(1, 1 - Math.max(0, this.archT) / ARCH_TRACE_T);
          ctx.globalAlpha = 0.95 * eraseA;
          // UN TRAIT POINTILLÉ BLANC qui AVANCE du point de départ vers l'arrivée
          // : le défilement des pointillés LIT la progression du tracé.
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.setLineDash(ARCH_DASH); // table HOISTÉE — zéro allocation par image
          ctx.lineDashOffset = -time * 46; // le trait AVANCE — la craie file
          let tipX, tipY; // la pointe du trait — ICI vit LE COMPAS
          ctx.beginPath();
          if (w.kind === 'v') {
            tipY = w.y0 + (w.y1 - w.y0) * p;
            ctx.moveTo(w.x + ox, w.y0 + oy); ctx.lineTo(w.x + ox, tipY + oy);
            tipX = w.x;
          } else if (w.kind === 'seg') { // — LE SEG : le trait AVANCE du bout au bout (ARCH3a)
            tipX = w.x0 + (w.x1 - w.x0) * p;
            tipY = w.y0 + (w.y1 - w.y0) * p;
            ctx.moveTo(w.x0 + ox, w.y0 + oy); ctx.lineTo(tipX + ox, tipY + oy);
          } else {
            const aT = w.a0 + (w.a1 - w.a0) * p;
            tipX = w.cx + Math.cos(aT) * w.r; tipY = w.cy + Math.sin(aT) * w.r;
            ctx.arc(w.cx + ox, w.cy + oy, w.r, w.a0, aT);
          }
          ctx.shadowColor = '#7fdcff'; ctx.shadowBlur = 8; // le fil BLANC LUMINE
          ctx.stroke();
          // LE COMPAS/CURSEUR LUMINEUX à l'extrémité : cercle blanc + son AIGUILLE
          // qui vise la suite du trait — la main TREMBLE (wob) mais le curseur SE VOIT.
          const wob = Math.sin(time * 26) * 1.6; // la main TREMBLE — ça se lit
          ctx.shadowBlur = 12;                   // le halo du curseur — IL SE VOIT
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(tipX + ox, tipY + oy, 4.5, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#7fdcff';
          ctx.lineWidth = 1.6;
          ctx.beginPath(); // l'AIGUILLE du compas — elle VISE la suite du trait
          ctx.moveTo(tipX + ox - 9, tipY + oy + 7);
          ctx.lineTo(tipX + ox + wob * 0.5, tipY + oy - 1);
          ctx.lineTo(tipX + ox + 9, tipY + oy - 7);
          ctx.stroke();
          ctx.shadowBlur = 0; // — le halo s'ÉTEINT ici (jamais de fuite au dessin suivant)
          ctx.setLineDash([]);
        } else if (w.state === 2) { // — LA CRAIE SÈCHE : SOLIDE pour TOUS les tirs
          // LE MUR SE VOIT (constat capture 16 — l'ancienne barre grise pâle était
          // INVISIBLE) : UNE BANDE de 12 px, papier #e8f4ff à 0,85, contour CYAN
          // #7fdcff 2 px AVEC HALO (shadowBlur 10), HACHURES diagonales sombres
          // tous les 10 px — LE STYLE PLAN D'ARCHITECTE. Zéro allocation par image
          // (les fissures sont PRÉ-CALCULÉES au spawn — w.crk).
          const halfB = ARCH_WALL_B / 2;
          ctx.globalAlpha = (w.flash > 0 ? 1 : 0.85) * eraseA;
          ctx.fillStyle = w.flash > 0 ? '#ffffff' : '#e8f4ff'; // mordue → le BLANC crispe
          ctx.strokeStyle = w.flash > 0 ? pal[2] : '#7fdcff';
          ctx.lineWidth = 2;
          if (w.kind === 'v') { // — LE MUR VERTICAL : la bande, PUIS son contour
            ctx.fillRect(w.x - halfB + ox, w.y0 + oy, ARCH_WALL_B, w.y1 - w.y0);
            ctx.shadowColor = '#7fdcff'; ctx.shadowBlur = 10; // LE HALO du contour
            ctx.strokeRect(w.x - halfB + ox, w.y0 + oy, ARCH_WALL_B, w.y1 - w.y0);
          } else if (w.kind === 'seg') { // — LE SEG (ARCH3a) : MÊME style, la bande suit le trait
            ctx.beginPath(); // la bande : le trait épais DE 12 px suit le segment
            ctx.moveTo(w.x0 + ox, w.y0 + oy); ctx.lineTo(w.x1 + ox, w.y1 + oy);
            ctx.lineWidth = ARCH_WALL_B;
            ctx.stroke();
            const bdx = w.x1 - w.x0, bdy = w.y1 - w.y0;
            const bl = Math.hypot(bdx, bdy) || 1; // la normale à la bande…
            const bnx = (-bdy / bl) * halfB, bny = (bdx / bl) * halfB;
            ctx.lineWidth = 2; // …LES DEUX contours parallèles, AVEC LE MÊME halo
            ctx.shadowColor = '#7fdcff'; ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.moveTo(w.x0 + bnx + ox, w.y0 + bny + oy); ctx.lineTo(w.x1 + bnx + ox, w.y1 + bny + oy);
            ctx.moveTo(w.x0 - bnx + ox, w.y0 - bny + oy); ctx.lineTo(w.x1 - bnx + ox, w.y1 - bny + oy);
            ctx.stroke();
          } else { // — L'ARC DE L'ANNEAU : MÊME style, bande de 12 px LE LONG de l'arc
            ctx.beginPath(); // la bande : le trait épais DE 12 px suit l'arc
            ctx.arc(w.cx + ox, w.cy + oy, w.r, w.a0, w.a1);
            ctx.lineWidth = ARCH_WALL_B;
            ctx.stroke();
            const ca0 = Math.cos(w.a0), sa0 = Math.sin(w.a0);
            ctx.lineWidth = 2; // les DEUX contours de la bande (intérieur/extérieur)…
            ctx.shadowColor = '#7fdcff'; ctx.shadowBlur = 10; // …avec LE MÊME halo
            ctx.beginPath();
            ctx.moveTo(w.cx + ox + ca0 * (w.r - halfB), w.cy + oy + sa0 * (w.r - halfB));
            ctx.arc(w.cx + ox, w.cy + oy, w.r - halfB, w.a0, w.a1);
            ctx.moveTo(w.cx + ox + ca0 * (w.r + halfB), w.cy + oy + sa0 * (w.r + halfB));
            ctx.arc(w.cx + ox, w.cy + oy, w.r + halfB, w.a0, w.a1);
            ctx.stroke();
          }
          ctx.shadowBlur = 0; // — le halo s'ÉTEINT avant les hachures
          // LES HACHURES diagonales sombres tous les 10 px — UN seul path, un seul
          // stroke (lisible comme le trait d'un PLAN D'ARCHITECTE).
          ctx.globalAlpha = 0.4 * eraseA;
          ctx.strokeStyle = pal[0]; // l'encre du plan — en hachures SOMBRES
          ctx.lineWidth = 1;
          ctx.beginPath();
          if (w.kind === 'v') {
            for (let y = w.y0 + 4; y < w.y1 - 6; y += 10) {
              ctx.moveTo(w.x - halfB + ox, y + oy + 5); ctx.lineTo(w.x + halfB + ox, y + oy - 5);
            }
          } else if (w.kind === 'seg') { // — LE SEG : la hachure TRAVERSE le mur, tous les 10 px (ARCH3a)
            const sdx = w.x1 - w.x0, sdy = w.y1 - w.y0;
            const sl = Math.hypot(sdx, sdy) || 1;
            const stx = sdx / sl, sty = sdy / sl; // le SENS du mur…
            const snx = -sty, sny = stx;          // …et sa normale — la hachure LA TRAVERSE
            for (let s = 6; s < sl - 4; s += 10) {
              const hpx = w.x0 + stx * s + ox, hpy = w.y0 + sty * s + oy;
              ctx.moveTo(hpx - snx * 5 - stx * 4, hpy - sny * 5 - sty * 4);
              ctx.lineTo(hpx + snx * 5 + stx * 4, hpy + sny * 5 + sty * 4);
            }
          } else {
            const st = 10 / w.r;   // un pas de 10 px MESURÉ le long de l'arc
            const tilt = 5 / w.r;  // l'inclinaison : la hachure TRAVERSE en diagonale
            for (let a = w.a0 + st; a < w.a1 - st; a += st) {
              const c1 = Math.cos(a - tilt), s1 = Math.sin(a - tilt);
              const c2 = Math.cos(a + tilt), s2 = Math.sin(a + tilt);
              ctx.moveTo(w.cx + ox + c1 * (w.r - 5), w.cy + oy + s1 * (w.r - 5));
              ctx.lineTo(w.cx + ox + c2 * (w.r + 5), w.cy + oy + s2 * (w.r + 5));
            }
          }
          ctx.stroke();
          // LES FISSURES de la craie mordue : 2 à 4 traits SOMBRES, PROPORTIONNELS
          // aux PV perdus — PRÉ-CALCULÉS au spawn (w.crk), zéro allocation par image.
          const lost = 1 - w.hp / w.maxHp;
          if (lost > 0.02) { // un mur NEUF n'a RIEN
            const nc = lost > 0.66 ? 4 : lost > 0.33 ? 3 : 2; // la perte LIT le nombre
            ctx.globalAlpha = Math.min(0.85, 0.4 + lost * 0.6) * eraseA;
            ctx.strokeStyle = '#152a52'; // la fissure EST sombre — même mordue
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            for (let k = 0; k < nc; k++) { const c = w.crk[k];
              if (w.kind === 'v') { // la fissure TRAVERSE la bande en zigzag
                const yC = w.y0 + (w.y1 - w.y0) * c.t;
                ctx.moveTo(w.x - halfB + ox, yC + oy);
                ctx.lineTo(w.x + c.k1 * 3 + ox, yC + oy + 5);
                ctx.lineTo(w.x + halfB + ox, yC + c.k2 * 3 + oy - 4);
              } else if (w.kind === 'seg') { // la fissure TRAVERSE le seg en zigzag (ARCH3a)
                const cdx = w.x1 - w.x0, cdy = w.y1 - w.y0;
                const cl2 = Math.hypot(cdx, cdy) || 1;
                const cnx = (-cdy / cl2) * halfB, cny = (cdx / cl2) * halfB; // normale × demi-bande
                const cux = cdx / cl2, cuy = cdy / cl2;                      // le sens du mur
                const fpx = w.x0 + cdx * c.t, fpy = w.y0 + cdy * c.t;        // le point T de la fissure
                ctx.moveTo(fpx - cnx + ox, fpy - cny + oy);
                ctx.lineTo(fpx + cux * c.k1 * 3 + ox, fpy + cuy * c.k1 * 3 + oy);
                ctx.lineTo(fpx + cnx + cux * c.k2 * 3 + ox, fpy + cny + cuy * c.k2 * 3 + oy);
              } else { // …et traverse L'ÉPAISSEUR de l'arc en zigzag
                const aC = w.a0 + (w.a1 - w.a0) * c.t;
                const am = aC + 0.045 * c.k2; // le zigzag TROMBE de l'arc
                ctx.moveTo(w.cx + ox + Math.cos(aC) * (w.r - halfB), w.cy + oy + Math.sin(aC) * (w.r - halfB));
                ctx.lineTo(w.cx + ox + Math.cos(am) * (w.r + c.k1 * 3), w.cy + oy + Math.sin(am) * (w.r + c.k1 * 3));
                ctx.lineTo(w.cx + ox + Math.cos(aC + 0.05) * (w.r + halfB), w.cy + oy + Math.sin(aC + 0.05) * (w.r + halfB));
              }
            }
            ctx.stroke();
          }
          // LA TOURELLE : le carré d'encre au milieu du mur — il VIT (point blanc)
          let mx, my;
          if (w.kind === 'v') { mx = w.x; my = (w.y0 + w.y1) / 2; }
          else if (w.kind === 'seg') { mx = (w.x0 + w.x1) / 2; my = (w.y0 + w.y1) / 2; } // AU MILIEU du seg (ARCH3a)
          else { const am = (w.a0 + w.a1) / 2; mx = w.cx + Math.cos(am) * w.r; my = w.cy + Math.sin(am) * w.r; }
          ctx.globalAlpha = 0.95 * eraseA;
          ctx.fillStyle = pal[0]; // l'encre du plan
          ctx.fillRect(mx + ox - 8, my + oy - 8, 16, 16);
          ctx.strokeStyle = pal[2];
          ctx.lineWidth = 1.6;
          ctx.strokeRect(mx + ox - 8, my + oy - 8, 16, 16);
          ctx.fillStyle = pal[2]; // le point blanc — la tourelle RESPIRE
          ctx.fillRect(mx + ox - 1.5, my + oy - 1.5, 3, 3);
        }
      }
    }

    // — LES PLANS FANTÔMES (phase 3) : un contour BLANC par boss de l'étage —
    // pointillé pendant l'annonce (le contour NAÎT), plein feu au moment de son
    // attaque unique. Chacun garde la SILHOUETTE-PLAN de SON boss.
    for (let i = 0; i < this.gh.length; i++) { const g = this.gh[i];
      if (g.t <= 0) continue;
      const tel = g.t > ARCH_GHOST_FIRE; // encore en ANNONCE
      const pTel = tel ? Math.min(1, 1 - (g.t - ARCH_GHOST_FIRE) / ARCH_GHOST_TEL) : 1;
      ctx.save();
      ctx.translate(g.x + ox, g.y + oy);
      const sc = tel ? 0.7 + 0.3 * pTel : 1; // le calque SE POSE (il grandit)
      ctx.scale(sc, sc);
      ctx.globalAlpha = tel ? (0.25 + 0.3 * pTel) * (0.6 + 0.4 * Math.sin(time * 14)) : Math.max(0, Math.min(1, g.t / (ARCH_GHOST_FIRE * 0.6)));
      ctx.strokeStyle = pal[2]; // le BLANC des plans
      ctx.lineWidth = 2;
      if (tel) { ctx.setLineDash([7, 6]); ctx.lineDashOffset = -time * 30; }
      ctx.beginPath();
      if (g.k === 0) { // LE MONOLITHE : le mur et sa bande — EN PLAN
        ctx.rect(-26, -40, 52, 80);
        ctx.moveTo(-26, -14); ctx.lineTo(26, -14);
      } else if (g.k === 1) { // LA MATRIARCHE : la ruche et ses œufs — EN PLAN
        ctx.arc(0, -4, 26, 0, Math.PI * 2);
        for (let q = -1; q <= 1; q++) { ctx.moveTo(q * 18 + 7, 30); ctx.arc(q * 18, 30, 7, 0, Math.PI * 2); }
      } else { // LA CHIMÈRE : les deux triangles — EN PLAN
        ctx.moveTo(0, -34); ctx.lineTo(28, 16); ctx.lineTo(-28, 16); ctx.closePath();
        ctx.moveTo(0, 30); ctx.lineTo(-24, -14); ctx.lineTo(24, -14); ctx.closePath();
      }
      ctx.stroke();
      ctx.setLineDash([]);
      if (!tel && g.t > ARCH_GHOST_FIRE - 0.22) { // SON attaque part D'ICI : l'éclat blanc
        ctx.globalAlpha = Math.max(0, Math.min(1, (g.t - (ARCH_GHOST_FIRE - 0.22)) / 0.22)) * 0.8;
        ctx.fillStyle = pal[2];
        ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore(); // UN seul pair : l'état du canvas revient comme il est
  }

  /** MAT1a — LA PLACE D'UN ŒUF : de MAT_LAY_R0 à MAT_LAY_R1 px de la ruche,
   *  vers LE BAS / les CÔTÉS (l'évent part du bas), RECALÉE DANS L'ÉCRAN
   *  (MAT_LAY_PAD). La ponte des œufs NORMAUX et LA PONTE DU DORÉ lisent CE
   *  spot — zéro duplication. MAT1d : le DORÉ de la P3 court-circuite CE spot
   *  (matLay — la bande basse-centrale, JAMAIS l'orbite). */
  matLaySpot(g) {
    const a = Math.PI / 2 + (Math.random() - 0.5) * 2.4; // sous elle / latéralement — jamais au-dessus
    const rr = MAT_LAY_R0 + Math.random() * (MAT_LAY_R1 - MAT_LAY_R0);
    g.lx = Math.max(MAT_LAY_PAD, Math.min(W - MAT_LAY_PAD, this.x + Math.cos(a) * rr));
    g.ly = Math.min(H - MAT_LAY_PAD, this.y + Math.sin(a) * rr);
  }

  /** MAT1a — LA PONTE DU DORÉ (la fin de l'annonce) : UNE place LIBRE du pool
   *  devient L'ŒUF DORÉ — gros (MAT_GOLD_MUL), coquille à MAT_GOLD_HP de la vie
   *  MAX (les tirs y mordent EN BRUT, comme les œufs), vie MAT_GOLD_LIFE s puis
   *  il ÉCLOIT en élite. Signal matGoldPing (main.js paie). Un seul à la fois :
   *  son index vit dans matGoldI (ou −1). MAT1d — EN P3 (vol nuptial) il est
   *  POSÉ DANS L'ARÈNE : la bande MAT_GOLD_BAND (moitié basse-centrale, x 25-75 %
   *  de W · y 40-65 % de H) — il NE SUIT PAS l'orbite de sapondeuse. */
  matLay() {
    for (let i = 0; i < this.eggs.length; i++) { const g = this.eggs[i];
      if (!g.dead) continue;                  // pool plein : le doré ne se pose NULLE AUTRE PART
      g.layT = -1;                            // la place est SA — plus d'annonce en survie
      if (this.phaseN >= 3) {                 // MAT1d — P3 : POSÉ dans la bande basse-centrale…
        const B = MAT_GOLD_BAND;              //   (x entre 25-75 % de W, y entre 40-65 % de H)…
        g.lx = W * (B[0] + Math.random() * (B[1] - B[0]));
        g.ly = H * (B[2] + Math.random() * (B[3] - B[2]));
      } else this.matLaySpot(g);              //   sinon : sous / sur les côtés (école MAT1a)
      g.gold = true; g.dead = false; g.x = g.lx; g.y = g.ly;
      g.max = Math.max(1, Math.round(this.maxHp * MAT_GOLD_HP)); g.hp = g.max;
      g.hatchT = MAT_GOLD_LIFE;               // sa vie : MAT_GOLD_LIFE s (7 — MAT1d) — puis il ÉCLOIT
      this.matGoldI = i;                      // LE doré — un seul à la fois (son index, ou −1)
      this.matGoldPing = true;                // signal → main.js : LA RÈGLE s'expose (il paie)
      break; }
  }

  /** MAT1a — L'ŒUF DORÉ EST CASSÉ (subHit) : « casse l'œuf doré pour
   *  L'EXPOSER » — openState 2 pendant MAT_GOLD_OPEN s (×3 via OPEN_MUL ;
   *  openT compte À LA MAIN dans tickMatriarcha, école tickHydra), barre dorée
   *  au HUD, signal matOpenPing et le jus (fxHit = 1). Hors fenêtre : armure
   *  BAL-A. L'horloge du PROCHAIN doré gele pendant la fenêtre puis repart DE
   *  LA FIN (ECL7 — le cycle ne chevauche JAMAIS sa propre fenêtre). */
  matGoldCrack() {
    if (this.openState === 2) this.openT = Math.max(this.openT, MAT_GOLD_OPEN);
    else { this.openState = 2; this.openT = MAT_GOLD_OPEN; } // ×3 sur tout le corps
    this.matOpenPing = true;                  // main.js : « L'ŒUF DORÉ ! » (il paie)
    this.fxHit = Math.max(this.fxHit, 1);     // un coup moyen — le jus de main.js
    this.flash = Math.max(this.flash, 0.15); // la coquille CRAQUE — ça se VOIT
  }

  /** MAT1a — LA RUCHE OCCUPÉE (école hydBusy/prBusyOk) : l'ANNONCE du doré ET
   *  sa fenêtre ouverte. Tant qu'elle est vraie, AUCUNE attaque ne démarre
   *  (tir générique gelé à la source) et AUCUN œuf normal ne PONDS. */
  matBusy() { return this.matGoldTele > 0 || this.openState === 2; }

  /** MAT1a — RÈGLE CHI8 : libère TOUT ce que la ruche pose dans `dangers`
   *  (SA famille, MAT_OWN) — appelé à CHAQUE changement de phase (matOnPhase),
   *  À LA MORT (hit/book) et hors combat. `on = false, own = 0` : chaque case
   *  respire. Zéro allocation ; les œufs, eux, vivent dans LEUR pool.
   *  MAT1b — l'onde du PULSE DE RUCHE se TAIT aussi (école prRelRing : sa
   *  entrée 'ring' meurt ICI), l'annonce des larves MEURT et LE CRÉNEAU se
   *  re-date : les machines repartent NETTES (PRI4 — horloges à zéro).
   *  MAT1c — la TRAÎNÉE du vol nuptial se tait aussi : ses RÉFÉRENCES
   *  (matTrl) sont effacées et son horloge (matTrailT) repart à zéro. */
  matRelAll() {
    for (let i = 0; i < this.dangers.length; i++) { const d = this.dangers[i];
      if (d.on && d.own === MAT_OWN) { d.on = false; d.own = 0; }
    }
    if (this.matPrR) {                             // MAT1b — CHI8 : l'onde SE TAIT…
      this.matPrR.on = false;                      //   …et libère SA entrée 'ring'
      const i = this.matPrR.di;                    //     (école prRelRing)
      if (i >= 0) { const d = this.dangers[i]; d.on = false; d.own = 0; this.matPrR.di = -1; }
      this.matPrR = null;
    }
    for (let k = 0; k < this.matLarv.length; k++) this.matLarv[k] = null; // les larves DESSINÉES se tait (les billes, elles, vivent)
    for (let k = 0; k < this.matTrl.length; k++) this.matTrl[k] = null;   // MAT1c — la TRAÎNÉE dessinée se tait aussi (les billes vivent)
    this.matLvT = 0;                               // l'annonce des larves MEURT — RIEN ne survit au saut de phase
    this.matTrailT = 0;                            // MAT1c — l'horloge de la traînée repart NETTE (PRI4)
    this.matAtT = this.phaseN >= 2 ? MAT_AT_CAD[1] : MAT_AT_CAD[0]; // PRI4 — le créneau se re-date
  }

  /** MAT1a — LE SAUT DE PHASE (onPhase) : PRI4 — l'horloge du doré repart aux
   *  valeurs NEUVES de la table (P2 6 s · P3 5 s : LA RÈGLE se resserre),
   *  l'annonce et la ponte sont re-datées, openState se REFERME s'il était à 2
   *  (une exposition en cours ne traîne PAS dans la phase suivante) ; puis
   *  CHI8 : chaque case dangers de SA famille respire. Le doré DÉJÀ posé, lui,
   *  continue VITE (matGoldI) — il vit sa vie. */
  matOnPhase(n) {
    this.matGoldT = MAT_GOLD_T[n - 1] || MAT_GOLD_T[0]; // l'horloge neuve : P2 6 s · P3 5 s
    this.matGoldTele = 0;                     // aucune annonce ne survit au saut de phase
    this.matLayT = this.phaseN >= 2 ? MAT_LAY_EVERY[1] : MAT_LAY_EVERY[0]; // PRI4 : la ponte re-datée (P2+ 3 s — MAT1c)
    if (this.openState === 2) { this.openState = 0; this.openT = 0; } // la fenêtre se referme ici (PRI4)
    this.matRelAll();                         // CHI8 : chaque case dangers respire
  }

  /** MAT1b — LE SCHEDULEUR DES CRÉNEAUX (école hydAtk) : AU REPOS, une attaque
   *  toutes les MAT_AT_CAD s (P1 3,4 · P2+ 3) — JAMAIS pendant l'annonce du
   *  doré ou sa fenêtre (matBusy). L'ALTERNANCE larves ⇄ pulse de ruche
   *  (`matFlip`). ECL7 : l'onde du PULSE vivante (annonce OU expansion) retarde
   *  le prochain départ — le créneau RESTE DÛ et part dès qu'elle est morte ;
   *  ECL8 : une machine en cours (l'annonce des larves) ne démarre RIEN
   *  d'autre ; une MANQUÉE ne s'accumule pas. Zéro allocation.
   *  MAT1c — ECL7 : si la prochaine ANNONCE du doré tombe AVANT LA FIN de
   *  l'attaque (l'éventail naît dans MAT_LV_TEL s ; l'onde = annonce +
   *  expansion), le créneau ATTEND — il part dès que la ruche respire.
   *  MAT1c — P2+ : l'ALTERNANCE cède la place au COMBO (matLarves — le pulse
   *  suit l'éventail UNE FOIS SUR DEUX) ; P1 garde l'alternance intacte. */
  matAtk(dt) {
    if (this.matLvT > 0) {                                    // ——— L'ANNONCE DES LARVES compte…
      this.matLvT -= dt;                                      //     (l'abdomen pulse, lueur miel — au dessin)
      if (this.matLvT <= 0) { this.matLvT = 0; this.matLarves(); } // …puis L'ÉVENTAIL NAÎT (ECL8)
      return;                                                  // une machine tourne : RIEN d'autre ne démarre
    }
    if (this.matBusy()) return;                                // doré annoncé OU fenêtre — la ruche est OCCUPÉE
    if (this.matPrR && this.matPrR.on) return;                 // ECL7 — l'onde s'étend ENCORE : RIEN ne démarre
    this.matAtT -= dt;                                         // le créneau compte AU REPOS seulement (ECL7)
    if (this.matAtT > 0) return;                                // le créneau n'est pas DÛ
    // MAT1c — ECL7 : la prochaine ANNONCE du doré doit tomber APRÈS LA FIN de
    // l'attaque (l'éventail naît dans MAT_LV_TEL s ; l'onde vit son annonce
    // pointillée + son expansion) — sinon RIEN ne démarre : le créneau RESTE
    // DÛ et part dès que la ruche respire (une MANQUÉE ne s'accumule pas).
    const life = this.matFlip ? 1 + (H * MAT_PR_RW) / MAT_PR_V : MAT_LV_TEL;
    if (this.matGoldT <= life) return;                           // l'annonce du doré passe DEVANT
    this.matAtT = this.phaseN >= 2 ? MAT_AT_CAD[1] : MAT_AT_CAD[0]; // le prochain créneau est horodaté
    if (this.matFlip) {                                        // ——— LE PULSE DE RUCHE : l'onde NAÎT…
      this.matFlip = false;                                    //     — SON annonce pointillée de 1,0 s vit
      this.matPrR = this.pushRing(this.x, this.y, MAT_PR_V, H * MAT_PR_RW, MAT_PR_W, 'ralenti', true, MAT_PR_GRAZE, 1); //     DANS pushRing (drawBossRings la borde)
      this.fxHit = Math.max(this.fxHit, 1);                    // le jus de l'onde (main.js paie)
    } else {                                                   // ——— LES LARVES : l'abdomen PULSE, lueur MIEL…
      this.matFlip = this.phaseN >= 2 ? false : true;          //     MAT1c — P2+ : l'ALTERNANCE cède la
      this.matLvT = MAT_LV_TEL;                                //     place au COMBO — toujours LARVES
      vfxPlay('charge-glow', this.x, this.y + this.t.h * 0.42, //     — le charge-glow du kit TEINTE miel
        { dur: MAT_LV_TEL, s0: 0.5, scale: 2.1, tint: MAT_LV_COL, additive: true });
    }
  }

  /** MAT1b — L'ÉVENTAIL DES LARVES : sept larves LENTES (MAT_LV_V px/s) dans
   *  ± MAT_LV_FAN rad AUTOUR de la visée vers le vaisseau — depuis L'ABDOMEN
   *  (le point où la lueur a brillé). Tirs pushSigAt fx 'ralenti', référencés
   *  dans matLarv pour LEUR dessin (sprite poison-glob TEINTE miel, orienté
   *  selon la vitesse — drawMatriarcha). Le jus : fxHit = 1. Zéro allocation.
   *  MAT1c — COMBO (P2+) : le PULSE DE RUCHE suit l'éventail UNE FOIS SUR
   *  DEUX (`matCombo` — l'onde NAÎT ici, son annonce vit dans pushRing). */
  matLarves() {
    const sx = Number.isFinite(this.px) ? this.px : W / 2;     // le vaisseau…
    const sy = Number.isFinite(this.py) ? this.py : 760;       // …la VISÉE des larves
    const mx = this.x, my = this.y + this.t.h * 0.42;          // L'ABDOMEN — là où la lueur a brillé
    const a0 = Math.atan2(sy - my, sx - mx);
    for (let k = 0; k < MAT_LV_N; k++) {                       // l'ÉVENTAIL : ±MAT_LV_FAN répartis
      const a = a0 + ((k - (MAT_LV_N - 1) / 2) * MAT_LV_FAN * 2) / (MAT_LV_N - 1);
      const b = this.pushSigAt(mx, my, a, MAT_LV_V, MAT_LV_SZ, 'ralenti');
      this.matLarv[k] = b;                                     // référencées — lues, JAMAIS realloc
    }
    // MAT1c — COMBO (P2+) : le PULSE DE RUCHE peut suivre IMMÉDIATEMENT
    // l'éventail — UNE FOIS SUR DEUX (`matCombo`). L'onde NAÎT ici même (son
    // annonce pointillée vit dans pushRing — école matAtk) ; si la ruche est
    // OCCUPÉE (annonce du doré pendant l'éventail), le combo REPASSE au suivant.
    if (this.phaseN >= 2 && this.matCombo && !this.matBusy()) {
      this.matPrR = this.pushRing(this.x, this.y, MAT_PR_V, H * MAT_PR_RW, MAT_PR_W, 'ralenti', true, MAT_PR_GRAZE, 1);
      this.matCombo = false;                                   // le prochain éventail : SANS pulse
    }
    this.fxHit = Math.max(this.fxHit, 1);                      // le jus DES LARVES (main.js paie)
  }

  /** MAT1a — LA RUCHE-MÈRE, SA RÈGLE UNIQUE : L'ŒUF DORÉ (machine nettoyée).
   *  · ŒUFS NORMAUX — au plus MAT_LAY_MAX à la fois, ~toutes les
   *    MAT_LAY_EVERY s HORS fenêtre (matBusy — P1 ~4 s · P2+ 3 s, MAT1c) ; posés à 120-220 px d'elle,
   *    sous / sur les côtés, DANS l'écran (matLaySpot) ; ignorés MAT_HATCH_T s,
   *    ils ÉCLOENT en ÉLITE — menace gérable, jamais de mort instantanée ;
   *  · L'ŒUF DORÉ — un seul sur le terrain (matGoldI) : l'horloge matGoldT
   *    (MAT_GOLD_T par phase) compte HORS fenêtre ; à zéro l'ANNONCE naît
   *    (matGoldTele 1 s — elle brille d'or et se contracte, drawMatriarcha)
   *    puis il PONDS (matLay → signal matGoldPing). CASSÉ (subHit) → le cœur
   *    S'EXPOSE : openState 2 pendant MAT_GOLD_OPEN s (×3 via OPEN_MUL, barre
   *    dorée — matGoldCrack) ; ignoré MAT_GOLD_LIFE s → il ÉCLOIT en ÉLITE
   *    (la punition — signal matGoldHatch) et un NOUVEAU doré revient au cycle
   *    suivant ; l'horloge repart DE LA FIN de la fenêtre ou de L'ÉCLOSION
   *    (ECL7 — jamais de chevauchement) ;
   *  · sa PROMENADE garde : le roulis ph.2 et le VOL NUPTIAL ph.3 — MAT1c :
   *    une ORBITE LENTE (rayon MAT_ORB_R, MAT_ORB_V rad/s) autour du centre
   *    HAUT de l'arène ; elle se POSE pendant l'exposition du doré (orbite
   *    FIGÉE) puis REPREND son vol, en lâchant la TRAÎNÉE DE LARVES (1 toutes
   *    les MAT_TRL_EVERY s, vers le BAS). Le dégât des œufs vit dans subHit.
   *  · MAT1b — SES DEUX ATTAQUES (matAtk) : une toutes les MAT_AT_CAD s HORS
   *    fenêtre — l'ÉVENTAIL de sept larves LENTES (annonce miel 0,9 s) et le
   *    PULSE DE RUCHE (onde annoncée pointillée 1,0 s) ; ALTERNÉS en P1, puis
   *    MAT1c — COMBO en P2+ : le pulse suit l'éventail UNE FOIS SUR DEUX. */
  tickMatriarcha(dt) {
    if (this.phase !== 'fight') return;

    // ——— LA FENÊTRE DU DORÉ CASSÉ (école tickHydra) : openT compte ICI, À LA
    // MAIN — refermée, l'armure BAL-A revient et le cycle du doré repart DE LA
    // FIN (le gel ci-dessous lit openState === 2). ECL8 : un seul à la fois.
    if (this.openState === 2) {
      if ((this.openT -= dt) <= 0) {
        this.openState = 0;                   //   armure BAL-A : hors fenêtre
        this.openN++;                         //   journal X26 : un doré CASSÉ — exposure accomplie
      }
    }

    // —— LARVES & PULSE DE RUCHE (MAT1b) : LE SCHEDULEUR des créneaux — il
    // compte AU REPOS seulement (matBusy, machine en cours, onde vivante : ECL7).
    this.matAtk(dt);

    // ——— L'ŒUF DORÉ : l'HORLOGE du cycle (LA RÈGLE UNIQUE). Elle ne compte
    // QUE sans doré sur le terrain ; pendant la fenêtre ouverte, elle GELE À
    // PLEINE CHARGE — « comptée à partir de la FIN de la fenêtre précédente ou
    // de l'éclosion du doré » (ECL7 : le cycle n'avale JAMAIS sa propre fin).
    if (this.matGoldI < 0 && this.matGoldTele <= 0) {
      const gt = MAT_GOLD_T[this.phaseN - 1] || MAT_GOLD_T[0];
      if (this.openState === 2) this.matGoldT = gt; // fenêtre : l'horloge ATTEND à pleine charge
      else {
        this.matGoldT -= dt;
        if (this.matGoldT <= 0) { this.matGoldT = gt; this.matGoldTele = MAT_GOLD_TEL; } // → l'annonce
      }
    } else if (this.matGoldTele > 0) {        // ——— L'ANNONCE : elle brille et se contracte
      this.matGoldTele -= dt;                 //     (le dessin lit matGoldTele — drawMatriarcha)
      if (this.matGoldTele <= 0) { this.matGoldTele = 0; this.matLay(); } // → LA PONTE DU DORÉ
    }

    // ——— LA PONDAISON DES ŒUFS NORMAUX : HORS fenêtre (matBusy) ; au plus
    // MAT_LAY_MAX d'un coup — sinon l'horloge REPART : la ruche attend sa place.
    if (!this.matBusy()) {
      this.matLayT -= dt;
      if (this.matLayT <= 0) {
        this.matLayT = this.phaseN >= 2 ? MAT_LAY_EVERY[1] : MAT_LAY_EVERY[0]; // P2+ : 3 s (MAT1c)
        let live = 0;                         // vivants OU annoncés (hors doré) — le plafond compte TOUT
        for (let i = 0; i < this.eggs.length; i++) { const g = this.eggs[i];
          if (g.gold || (g.dead && g.layT <= 0)) continue;
          live++; }
        if (live < MAT_LAY_MAX) {             // une place LIBRE du pool, posée sous / sur les côtés
          for (let i = 0; i < this.eggs.length; i++) { const g = this.eggs[i];
            if (!g.dead || g.layT > 0) continue; // déjà occupé / déjà annoncé
            g.gold = false;                   // la place redevient NORMALE (un doré y est passé ?)
            this.matLaySpot(g);               // 120-220 px d'elle — DANS l'écran
            g.layT = MAT_LAY_TEL;             // l'annonce : l'anneau rose pulsant au sol
            break; }
        }
      }
    }

    // ——— LE COUVAIN : chaque place du pool vit sa vie (annonce → ponte), puis
    // ÉCLOIT en élite si elle est ignorée. Le DORÉ, lui, NE ROULE PAS : il VIT
    // (MAT_GOLD_LIFE s), puis il ÉCLOIT — LA PUNITION ; son cycle repart plein.
    for (let i = 0; i < this.eggs.length; i++) { const g = this.eggs[i];
      if (g.layT > 0) { // l'annonce compte à rebours — puis l'œuf EST PONDU
        g.layT -= dt;
        if (g.layT <= 0) {
          g.dead = false; g.x = g.lx; g.y = g.ly;
          g.max = Math.max(1, Math.round(this.maxHp * MAT_EGG_HP)); g.hp = g.max;
          // vol nuptial : l'éclosion ACCELÉRÉE (conception, phase 3)
          g.hatchT = this.phaseN >= 3 ? MAT_HATCH_T * 0.5 : MAT_HATCH_T;
        }
        continue;
      }
      if (g.dead) continue;
      if (g.gold) {                             // ——— LE DORÉ : sa vie compte…
        g.hatchT -= dt;                         //     (il NE roule PAS — il est BIEN distinct)
        if (g.hatchT <= 0) {                    // …puis il ÉCLOIT en ÉLITE — LA PUNITION
          g.dead = true; this.matGoldI = -1;    //   le cycle du prochain doré repart DÉJÀ plein
          this.minions.push({ x: g.x, y: g.y, t: 'nuue', rarity: 2 }); // enemies.js paie la rareté
          this.matGoldHatch = true;             //   signal → main.js : il n'a PAS été cassé (il paie)
          vfxPlay('egg-hatch', g.x, g.y - MAT_EGG_R * 1.2 * MAT_GOLD_MUL, // MAT2 — L'ÉCLOSION EN
            { dur: 0.5, scale: (MAT_EGG_R * 2.4 / 64) * MAT_GOLD_MUL }); //   SPRITE, UNE FOIS (~0,5 s)
        }                                       //   à LA PLACE de l'œuf (×1,4 — comme sa coquille)
        continue;
      }
      // — PHASE 2 : l'œuf ROULE vers les pieds du joueur (la conception).
      if (this.phaseN >= 2) {
        const dx = this.px - g.x, dy = H - 64 - g.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > 30) { g.x += (dx / d) * MAT_ROLL_V * dt; g.y += (dy / d) * MAT_ROLL_V * 0.7 * dt; }
      }
      // — L'ÉCLOSION : non brisé à temps, l'œuf NAÎT en élite (couvain du boss —
      // enemies.js paie la rareté). Menace gérable : jamais de mort instantanée.
      g.hatchT -= dt;
      if (g.hatchT <= 0) {
        g.dead = true;
        this.minions.push({ x: g.x, y: g.y, t: 'nuue', rarity: 2 });
        vfxPlay('egg-hatch', g.x, g.y - MAT_EGG_R * 1.2, // MAT2 — L'ÉCLOSION EN SPRITE : UNE FOIS
          { dur: 0.5, scale: MAT_EGG_R * 2.4 / 64 });    //   (~0,5 s) à LA PLACE de l'œuf
      }
    }

    // — LE DÉPLACEMENT DE PHASE (le balayage générique a déjà posé x ce coup-ci) :
    if (this.phaseN === 3) {
      // LE VOL NUPTIAL (MAT1c) : une ORBITE LENTE — rayon MAT_ORB_R autour du
      // centre HAUT de l'arène (MAT_ORB_CX/CY), à MAT_ORB_V rad/s. PENDANT
      // l'exposition du doré ELLE SE POSE : orbite FIGÉE, pas de traînée —
      // puis elle REPREND son vol (l'lerp amortit le retour). En vol, elle
      // lâche la TRAÎNÉE DE LARVES : 1 toutes les MAT_TRL_EVERY s, vers le BAS.
      if (this.openState !== 2) {                  // posée : RIEN ne bouge, RIEN ne tombe…
        this.matOrbA += dt * MAT_ORB_V;            //     …l'orbite ne compte QU'EN VOL
        const ox = W * MAT_ORB_CX, oy = H * MAT_ORB_CY; // le centre HAUT de l'arène
        const tx = ox + Math.cos(this.matOrbA) * MAT_ORB_R;
        const ty = oy + Math.sin(this.matOrbA) * MAT_ORB_R;
        this.x += (tx - this.x) * Math.min(1, dt * 2.4);
        this.y += (ty - this.y) * Math.min(1, dt * 2.0);
        this.matTrailT -= dt;                      // la TRAÎNÉE DE LARVES…
        if (this.matTrailT <= 0) {                 //     …1 larve toutes les MAT_TRL_EVERY s,
          this.matTrailT = MAT_TRL_EVERY;          //     VERS LE BAS (fx 'ralenti' — larve MIEL)
          const b = this.pushSigAt(this.x, this.y + this.t.h * 0.42, Math.PI / 2, MAT_TRL_V, MAT_LV_SZ, 'ralenti');
          this.matTrl[this.matTrlI] = b;           //     référencées — le dessin (MAT1b) LES LIT
          this.matTrlI = (this.matTrlI + 1) % MAT_TRL_N; // round-robin : zéro allocation
        }
      }
    } else if (this.phaseN === 2) {
      // LE ZIGZAG au-dessus de SES œufs : l'œuf VIVANT le plus proche devient
      // le PIVOT, balayé d'un dents-de-scie ±120 px — elle passe SUR ses œufs,
      // et c'est là que les exploser paie la punition.
      let ax = this.px, bd = 1e9;
      for (let i = 0; i < this.eggs.length; i++) { const g = this.eggs[i];
        if (g.dead) continue;
        const d = Math.abs(g.x - this.x);
        if (d < bd) { bd = d; ax = g.x; } }
      const tri = Math.asin(Math.sin(this.fightT * 2.4)) / (Math.PI / 2); // ±1 : le ZIGZAG
      const hw = this.t.w * 0.75 + 16; // la marge de l'aire (école X11b)
      this.x = Math.max(hw, Math.min(W - hw, ax + tri * 120));
    }
  }

  /** BX3/CHI6 — LES PHASES DE LA CHIMÈRE (crochet onPhase, cadre BX0) :
   *  · phase 2 : les têtes SE BRISENT — leur HP naît ici (fraction de la vie
   *    MAX) et les COMBOS ACCÈLÈRENT (chiAtkT bridé) ;
   *  · phase 3 (la surprise) : les têtes se REPLIENT, le CŒUR À NU s'ouvre —
   *    il bat (chiHeartP) et RIPORTE : ondes pushRing + salves radiales ; il
   *    ne referme JAMAIS : le verrou du corps (CHI_BODY_MUL) s'éteint avec la
   *    phase dans hit(), et ses entrées 'cone'/'beam' se libèrent ICI.
   *  L'onde de choc, l'invulnérabilité et le label de phase viennent du CADRE. */
  chiOnPhase(n) {
    if (n === 2) {
      const hhp = Math.max(1, this.maxHp * CHI_HEAD_HP);
      for (let i = 0; i < CHI_HEADS; i++) { const h = this.chi[i]; if (!h.dead) h.hp = hhp; }
      this.chiAtkT = Math.min(this.chiAtkT, 1.2); // la phase 2 SE SENT : les COMBOS ACCÈLÈRENT
      return;
    }
    if (n === 3) {
      for (let i = 0; i < CHI_HEADS; i++) this.chi[i].dead = true; // les têtes se replient
      for (let i = 0; i < CHI_HEADS; i++) { this.chiArm[i] = 0; this.chiAtkH[i] = 0; } // plus aucune tête ne mord
      this.chiRelCone(); this.chiRelBeam();       // les entrées 'cone'/'beam' se LIBÈRENT
      for (let k = 0; k < CHI_GLOB_N; k++) this.chiGlobs[k].on = false; // les globes s'éteignent
      this.chiHeartP = 0;              // le cœur NEUF bat — ça commence maintenant
      this.chiWaveT = 1.4;             // la première ONDE tombe tôt : la surprise se LIT
      this.chiSalvN = 0;
      this.openState = 0; this.openT = OPEN_EVERY1; // pas de fenêtre à gagner : il est OUVERT POUR TOUJOURS
      this.chiHeartAnn = true;         // main.js posera « LE CŒUR À NU ! »
    }
  }

  /** CHI6 — LA GUEULE D'UNE TÊTE EN COORDONNÉES MONDE : c'est ELLE qui mord
   *  avec le cône et d'où partent les tirs. Écrit this.chiMX / chiMY — la
   *  MÊME ondulette que le dessin (la morsure SUIT la tête). Zéro allocation. */
  chiMouth(i) {
    const h = this.chi[i];
    this.chiMX = this.x + h.fx * this.t.w + Math.sin(this.time * 2.1 + i * 2.4) * 2;
    this.chiMY = this.y + h.fy * this.t.h + Math.cos(this.time * 1.7 + i * 1.9) * 2;
  }

  /** CHI6 — LA MACHINE À TÊTES (la VITRINE) : UNE SEULE RÈGLE DE POINT FAIBLE
   *  — la tête qui s'ARME (cabrage CHI_ARM s) ou ATTAQUE est VULNÉRABLE ×2 ;
   *  les autres têtes et le corps sont BLINDÉS (subHit lit chiArm / chiAtkH).
   *  · P1 : UNE tête à la fois, dans l'ordre LION → SERPENT → BOUC (ENSEIGNER
   *    les trois), une attaque toutes les CHI_P1_T s ;
   *  · P2 : DEUX têtes en COMBO toutes les CHI_P2_T s — et les têtes SE BRISENT ;
   *  · P3 : têtes repliées, le CŒUR À NU riposte : une onde (pushRing) toutes
   *    les CHI_P3_WAVE s + des salves radiales de CHI_P3_SALV tirs ENTRE elles.
   *  Le cabrage et l'attaque coulent MÊME pendant la fenêtre ouverte (UNE
   *  attaque STARTÉE finit toujours) ; seul un NOUVEL armement attend (X26 C3).
   *  L'ancienne machine — l'éveil qui tourne toutes les CHI_ROT_T s, la fenêtre
   *  « réveil brutal », chiFire et l'HÉRITAGE — est MORTE. */
  tickChimere(dt, open) {
    if (this.phase !== 'fight') return;
    this.chiZones(dt); // les globes et les flaques vivent LEUR vie — ils coulent TOUJOURS

    for (let i = 0; i < CHI_HEADS; i++) {
      if (this.chi[i].dead) continue;
      if (this.chiArm[i] > 0) {                       // ——— LE CABRAGE : la tête S'ARME
        this.chiArm[i] -= dt;
        if (this.chiArm[i] > CHI_FIX) {               // sa visée SUIT le joueur…
          this.chiMouth(i);
          this.chiAim[i] = Math.atan2(this.py - this.chiMY, this.px - this.chiMX);
        }                                             // …puis ELLE SE FIGE (CHI_FIX avant le tir)
        if (this.chiArm[i] <= 0) { this.chiArm[i] = 0; this.chiLaunch(i); } // → SON ATTAQUE
      } else if (this.chiAtkH[i] > 0) {               // ——— SON ATTAQUE EST ACTIVE
        this.chiAtkH[i] -= dt;
        if (i === 0) this.chiTrough(dt);              // le cône de feu mord + les braises
        else if (i === 2) this.chiBoltTick(dt);       // la décharge mord + le zigzag se recalcule
        // CHI8 : la FIN de l'attaque LIBÈRE sa place dans le pool — le Lion via
        // chiFlames() (qui relâche déjà son 'cone'), le Bouc via chiRelBeam().
        // Sans ce relâchement l'entrée 'beam' RESTAIT on après l'éclair
        // (invisible mais létale) jusqu'au changement de phase ou à la broye.
        if (this.chiAtkH[i] <= 0) { this.chiAtkH[i] = 0; if (i === 0) this.chiFlames(); else if (i === 2) this.chiRelBeam(); }
      }
    }

    // ——— PHASE 3 : LE CŒUR À NU RIPORTE. L'onde est annoncée par ses
    // POINTILLÉS (pushRing borde ≥ 0,8 s ; drawBossRings la peint) ; les deux
    // salves radiales tombent ENTRE les ondes, chaque anneau TOURNE (ça se lit).
    if (this.phaseN >= 3) {
      this.chiHeartP += dt;
      if (open) return; // la fenêtre ouverte TAIT le cœur lui aussi (cadre X26 C3)
      this.chiWaveT -= dt;
      if (this.chiWaveT <= 0) {
        this.chiWaveT = CHI_P3_WAVE;
        this.pushRing(this.x, this.y, 430, H * 0.78, 18, 'brule', true, 24, CHI_ARM);
        this.chiSalvN = 2;                            // DEUX salves entre les deux ondes
        this.chiSalvT = CHI_P3_WAVE / 3;
      } else if (this.chiSalvN > 0) {
        this.chiSalvT -= dt;
        if (this.chiSalvT <= 0) {
          --this.chiSalvN; this.chiSalvT = CHI_P3_WAVE / 3;
          for (let k = 0; k < CHI_P3_SALV; k++) this.pushShot(this.chiHrtA + (k * Math.PI * 2) / CHI_P3_SALV, 235, this.accent, 6);
          this.chiHrtA += Math.PI / CHI_P3_SALV;      // l'anneau SUIVANT TOURNE d'un demi-pas
        }
      }
      return;
    }

    // ——— PHASES 1-2 : L'ORDRE DES TÊTES. OUVERT → aucun NOUVEL armement.
    if (open) return;
    this.chiAtkT -= dt;
    if (this.chiAtkT > 0) return;
    this.chiAtkT = this.phaseN >= 2 ? CHI_P2_T : CHI_P1_T;
    if (this.phaseN >= 2) {                           // P2 : DEUX têtes EN COMBO
      const pair = CHI_COMBOS[this.chiSeqI % CHI_COMBOS.length];
      this.chiArmOne(pair[0]); this.chiArmOne(pair[1]);
    } else {                                          // P1 : L'ORDRE LION → SERPENT → BOUC
      let k = this.chiSeqI % CHI_HEADS;               // (P1 : aucune tête ne se brise — le filet tient)
      if (this.chi[k].dead) { k = (k + 1) % CHI_HEADS; if (this.chi[k].dead) k = (k + 2) % CHI_HEADS; }
      this.chiArmOne(k);
    }
    this.chiSeqI++;
  }

  /** CHI6 — UNE TÊTE S'ARME : le cabrage COMMUN commence (l'annonce ≥ 0,9 s se
   *  lit) — ping + LE CHARGEMENT DE SA GUEULE (charge-glow teinté de SON
   *  élément, en 'lighter', qui GROSSIT pendant tout le cabrage — vfx.js) ; les
   *  yeux brillent et la sursonde de SA couleur se lissent au dessin. Elle est
   *  VULNÉRABLE ×2 PENDANT tout le cabrage ET l'attaque (subHit). */
  chiArmOne(i) {
    const h = this.chi[i];
    if (h.dead || this.chiArm[i] > 0 || this.chiAtkH[i] > 0) return;
    this.chiArm[i] = CHI_ARM;
    this.chiAnn = true;                               // main.js paie le ping
    this.chiBrutal = true;                            // main.js posera « POINT FAIBLE ×2 ! »
    this.chiMouth(i);
    vfxPlay('charge-glow', this.chiMX, this.chiMY, { dur: CHI_ARM, s0: 0.45, scale: 1.9, tint: CHI_STYLE_C[i], additive: true });
  }

  /** CHI6 — L'ATTAQUE PART (le cabrage vient de finir ; la visée EST figée) :
   *  LION — le CÔNE de feu (entrée 'cone', actif CHI_CONE_T s ; muzzle-flash à
   *  la gueule, braises pendant le souffle — fxHit 1) · SERPENT — les CINQ
   *  GLOBES ESPACÉS · BOUC — la décharge en LIGNE (entrée 'beam' figée jusqu'au
   *  bord ; GROS COUP : fxHit = 2 → zoom + aberration côté main.js). */
  chiLaunch(i) {
    this.chiMouth(i);
    const mx = this.chiMX, my = this.chiMY;
    if (i === 0) {                                    // ——— LION : SOUFFLE DE FEU
      this.chiAtkH[i] = CHI_CONE_T;
      const di = this.dangerFree(4);                  // la famille 'cone' du Lion
      this.chiConeI = di;
      if (di >= 0) { const d = this.dangers[di];
        d.on = true; d.own = 4; d.kind = 'cone';
        d.x = mx; d.y = my; d.ang = this.chiAim[i];   // la direction EST celle du cabrage figé
        d.spread = CHI_CONE_A; d.len = CHI_CONE_LEN;
        d.fx = 'brule'; d.lethal = true; d.graze = 22; }
      this.fxHit = Math.max(this.fxHit, 1);           // un coup moyen — le jus de main.js
      vfxPlay('muzzle-flash', mx, my, { dur: 0.24, scale: 1.5, tint: '#ffd76a', additive: true });
    } else if (i === 1) {                             // ——— SERPENT : GLOBES DE POISON
      this.chiAtkH[i] = CHI_GLOB_N * CHI_GLOB_GAP;    // la fenêtre « crache » (elle mord ×2)
      for (let k = 0; k < CHI_GLOB_N; k++) { const g = this.chiGlobs[k];
        g.on = true; g.d = k * CHI_GLOB_GAP; g.t = 0; // ESPACÉS : départs échelonnés
        g.x = mx; g.y = my; g.vx = 0; g.vy = 0; }
    } else {                                          // ——— BOUC : LA DÉCHARGE EN LIGNE
      this.chiAtkH[i] = CHI_BOLT_T;
      const di = this.dangerFree(2);                  // la famille 'beam' (partagée MONO3)
      this.chiBeamI = di;
      if (di >= 0) { const d = this.dangers[di];
        d.on = true; d.own = 2; d.kind = 'beam';
        d.x0 = mx; d.y0 = my;                         // l'axe PART de la gueule…
        d.x1 = mx + Math.cos(this.chiAim[i]) * 900;   // …et va jusqu'AU-DELÀ du bord de l'écran
        d.y1 = my + Math.sin(this.chiAim[i]) * 900;   // (l'extrémité est FIGÉE au tir)
        d.w = CHI_BOLT_W; d.fx = 'ebloui'; d.lethal = true; d.graze = 26; }
      this.fxHit = Math.max(this.fxHit, 2);           // GROS COUP — le zoom + l'aberration
      vfxPlay('muzzle-flash', mx, my, { dur: 0.24, scale: 1.6, tint: '#ff8a70', additive: true });
      this.chiZigN = CHI_ZIG_RE;                      // l'ÉCLAIR se recalculera ×3
      this.chiZigT = CHI_BOLT_T / (CHI_ZIG_RE + 1);
      this.chiZigFill();
    }
  }

  /** CHI6 — LE SOUFFLE EN COURS : l'entrée 'cone' suit la GUEULE (sa direction
   *  est FIGÉE) et des BRAISES (spark-sheet, teintées braise) traversent le
   *  cône — espacées (pool vfx borné, jamais d'inondation). */
  chiTrough(dt) {
    const d = this.chiConeI >= 0 ? this.dangers[this.chiConeI] : null;
    if (d && d.own === 4) { this.chiMouth(0); d.x = this.chiMX; d.y = this.chiMY; }
    this.chiEmbT -= dt;
    if (this.chiEmbT <= 0 && d) {
      this.chiEmbT = 0.11;
      const a = this.chiAim[0] + (Math.random() * 2 - 1) * CHI_CONE_A;
      const rr = 40 + Math.random() * (CHI_CONE_LEN - 80);
      vfxPlay('spark-sheet', d.x + Math.cos(a) * rr, d.y + Math.sin(a) * rr,
        { dur: 0.32, scale: 0.9, tint: '#ffb14d', additive: true });
    }
  }

  /** CHI6 — APRÈS LE SOUFFLE : DEUX FLAQUES de feu AU BOUT DU CÔNE ('disc' r
   *  CHI_FIRE_R, non létale, fx 'brule', CHI_FIRE_T s) — le sol SE SOUVIENT de
   *  où est passé le Lion, et l'entrée du cône se LIBÈRE. */
  chiFlames() {
    if (this.chiConeI >= 0) { const d = this.dangers[this.chiConeI];
      if (d.own === 4) { d.on = false; d.own = 0; }
      this.chiConeI = -1; }
    const gy = H - 30;                                // le sol de l'arène
    this.chiMouth(0);
    const a = this.chiAim[0];
    for (let k = 0; k < 2; k++) {                     // les DEUX flaques, écartées du bout
      const off = (k === 0 ? -1 : 1) * 30;            // perpendiculaire au souffle
      const tx = this.chiMX + Math.cos(a) * CHI_CONE_LEN - Math.sin(a) * off;
      const ty = this.chiMY + Math.sin(a) * CHI_CONE_LEN + Math.cos(a) * off;
      this.chiFlaque(tx, Math.min(ty, gy), CHI_FIRE_R, CHI_FIRE_T, 'brule');
    }
  }

  /** CHI6 — LA DÉCHARGE EN COURS : l'entrée 'beam' suit la GUEULE (l'axe est
   *  figé) et l'ÉCLAIR ZIGZAG se RECALCULE CHI_ZIG_RE fois (chiBoltTick →
   *  chiZigFill ; le dessin peint les décalages — le trait GRONDE). */
  chiBoltTick(dt) {
    const d = this.chiBeamI >= 0 ? this.dangers[this.chiBeamI] : null;
    if (d && d.own === 2) { this.chiMouth(2); d.x0 = this.chiMX; d.y0 = this.chiMY; }
    if (this.chiZigN > 1) {                           // un recalcul RESTANT ?
      this.chiZigT -= dt;
      if (this.chiZigT <= 0) { --this.chiZigN; this.chiZigFill(); }
    }
  }

  /** CHI6 — les décalages latéraux d'un ÉCLAIR (la table HOISTÉE chiZo) :
   *  chaque segment intérieur part au HASARD (±26 px), les DEUX BOUTS restent
   *  FIXÉS (la gueule et le bord de l'écran). */
  chiZigFill() {
    for (let k = 1; k < CHI_ZIG_N - 1; k++) this.chiZo[k] = (Math.random() * 2 - 1) * 26;
    this.chiZo[0] = 0; this.chiZo[CHI_ZIG_N - 1] = 0;
  }

  /** CHI6 — GLOBES ET FLAQUES : les globes LENTS suivent le joueur (guidage
   *  borné CHI_GLOB_TURN — esquivable) ; celui qui touche le SOL (bas de
   *  l'arène) ou expire LAISSE sa flaque ('disc' r CHI_POI_R, non létale,
   *  fx 'ralenti', CHI_POI_T s) — CHI9 : chiPoi (décalage ±40 px, fusion à
   *  moins de 50 px, MAXIMA TROIS flaques actives). Zéro allocation. */
  chiZones(dt) {
    const gy = H - 30;                                // le sol de l'arène
    for (let k = 0; k < CHI_GLOB_N; k++) { const g = this.chiGlobs[k];
      if (!g.on) continue;
      if (g.d > 0) {                                  // ESPACÉ : il part dans…
        g.d -= dt;
        if (g.d > 0) continue;
        this.chiMouth(1);                             // …depuis la GUEULE du Serpent
        g.x = this.chiMX; g.y = this.chiMY;
        const a = Math.atan2(this.py - g.y, this.px - g.x);
        g.vx = Math.cos(a) * CHI_GLOB_V; g.vy = Math.sin(a) * CHI_GLOB_V;
      }
      let cur = Math.atan2(g.vy, g.vx);               // le guidage LÉGER vers le joueur
      let dd = Math.atan2(this.py - g.y, this.px - g.x) - cur;
      while (dd > Math.PI) dd -= Math.PI * 2;
      while (dd < -Math.PI) dd += Math.PI * 2;
      cur += Math.max(-CHI_GLOB_TURN * dt, Math.min(CHI_GLOB_TURN * dt, dd));
      g.vx = Math.cos(cur) * CHI_GLOB_V; g.vy = Math.sin(cur) * CHI_GLOB_V;
      g.x += g.vx * dt; g.y += g.vy * dt;
      g.t += dt;
      if (g.x < -20 || g.x > W + 20) { g.on = false; continue; } // hors aire : perdu
      if (g.y >= gy || g.t >= CHI_GLOB_LIFE) {        // le SOL ou la FIN de vie : sa FLAQUE
        g.on = false;
        this.chiPoi(g.x, Math.min(g.y, gy));           // CHI9 — lisible : décale / fusionne / borne
      }
    }
    for (let k = 0; k < CHI_FLQ_N; k++) { const f = this.chiFlq[k];
      if (!f.on) continue;
      f.t -= dt;
      let d = f.di >= 0 ? this.dangers[f.di] : null;
      if (f.t <= 0) {                                 // la flaque MEURT — sa place part avec
        f.on = false; if (d && d.own === 5) { d.on = false; d.own = 0; } f.di = -1; continue;
      }
      if (!d || d.own !== 5) {                        // sa place a été prise : LA REPREND
        const ni = this.dangerFree(5);                // (pool plein : elle vit sans morsure)
        if (ni < 0) { f.di = -1; continue; }
        f.di = ni; d = this.dangers[ni];
      }
      d.on = true; d.own = 5; d.kind = 'disc';        // statique : réécrite telle quelle
      d.x = f.x; d.y = f.y; d.r = f.r; d.fx = f.fx;
      d.lethal = false; d.graze = 12;                 // frôler le bord compte (FX3)
    }
  }

  /** CHI6 — UNE FLAQUE NAÎT (round-robin — le pool CHI_FLQ_N est FIXE) : sa
   *  place dans le contrat ('disc', famille 5 — l'ANCIENNE rend la sienne) +
   *  un impact-burst teinté (vfx.js, l'école du kit). */
  chiFlaque(x, y, r, t, fx) {
    const f = this.chiFlq[this.chiFlqH];
    this.chiFlqH = (this.chiFlqH + 1) % CHI_FLQ_N;
    if (f.di >= 0 && this.dangers[f.di] && this.dangers[f.di].own === 5) {
      const od = this.dangers[f.di]; od.on = false; od.own = 0; // l'ANCIENNE rend sa place
    }
    f.on = true; f.x = x; f.y = y; f.r = r; f.t = t; f.fx = fx;
    f.di = this.dangerFree(5);                        // −1 : pool plein — la flaque vit sans morsure
    if (f.di >= 0) { const d = this.dangers[f.di];    // ECL6 — RÉSERVE IMMÉDIATE (même règle qu'eclOrbes) :
      d.on = true; d.own = 5; d.kind = 'disc';        // chiFlaque est appelÉ EN BOUCLE (deux flaques du
      d.x = x; d.y = y; d.r = r; d.fx = fx;           // Lion dans chiFlames · globes via chiPoi) — sinon
      d.lethal = false; d.graze = 12; }               // dangerFree renvoie LA MÊME case : UNE seule zone.
    vfxPlay('impact-burst', x, y, { dur: 0.35, scale: 0.7, tint: fx === 'ralenti' ? '#6fdc7c' : '#ff9f43', additive: true });
    if (fx === 'brule' && vfxReady('spark-sheet')) {  // CHI12 — QUELQUES BRAISES du Lion à sa NAISSANCE
      for (let s = 0; s < 3; s++) {                   // (spark-sheet EXISTE → jaillissement éphémère ; additif)
        const a = (Math.PI * 2 * s) / 3 + Math.random();
        vfxPlay('spark-sheet', x + Math.cos(a) * 18, y + Math.sin(a) * 12,
          { dur: 0.45, scale: 0.8, tint: '#ffb14d', additive: true });
      }
    }
  }

  /** CHI9 — LA FLAQUE DE POISON (SEUL l'entrée du Serpent passe ici) : son
   *  centre TOMBE au HASARD (±40 px en x, bornée DANS l'écran) pour que les
   *  flaques s'ÉTALENT AU LIEU de s'EMPILE ; si une flaque active est déjà à
   *  MOINS DE 50 px, PAS de nouvelle — l'EXISTANTE REPOND à sa durée pleine ;
   *  MAXIMA TROIS flaques de poison actives (au-delà : PAS de nouvelle).
   *  Zéro allocation — le pool CHI_FLQ_N reste round-robin via chiFlaque. */
  chiPoi(x, y) {
    let nx = x + (Math.random() * 2 - 1) * 40;        // le HASARD ±40 px en x
    if (nx < CHI_POI_R) nx = CHI_POI_R;               // bornée dans l'écran (le DISC entier visible)
    else if (nx > W - CHI_POI_R) nx = W - CHI_POI_R;
    let near = null, nd2 = 0, n = 0;                  // la PLUS PROCHE active + le COMPTE des actives
    for (let k = 0; k < CHI_FLQ_N; k++) { const f = this.chiFlq[k];
      if (!f.on || f.fx !== 'ralenti') continue;      // POISON SEULEMENT (le feu du Lion vit sa vie)
      ++n;
      const dx = f.x - nx, dy = f.y - y, d2 = dx * dx + dy * dy;
      if (!near || d2 < nd2) { near = f; nd2 = d2; }
    }
    if (near && nd2 < 2500) { near.t = CHI_POI_T; return; } // MOINS DE 50 px : FUSION — l'existante REPOND
    if (n >= 3) return;                               // le MAXIMA est atteint : PAS de nouvelle
    this.chiFlaque(nx, y, CHI_POI_R, CHI_POI_T, 'ralenti');
  }

  /** CHI6 — relâcher les entrées 'cone' / 'beam' (changement de phase, tête
   *  brisée en plein vol) — le pool n'a JAMAIS d'entrée orpheline. */
  chiRelCone() { if (this.chiConeI >= 0) { const d = this.dangers[this.chiConeI]; if (d.own === 4) { d.on = false; d.own = 0; } this.chiConeI = -1; } }
  chiRelBeam() { if (this.chiBeamI >= 0) { const d = this.dangers[this.chiBeamI]; if (d.own === 2) { d.on = false; d.own = 0; } this.chiBeamI = -1; } }

  /** CHI6 — LA DA DE LA CHIMÈRE (coordonnées LOCALES, comme drawMonolith) :
   *  trois têtes en IMAGES d'ère (CHI2) et leurs cous courbés — et LA RÈGLE
   *  qui se lit d'un regard : la tête qui s'ARME (cabrage — recul le long de
   *  SON cou puis retour, sa gueule chargée par le charge-glow du kit) ou
   *  ATTAQUE est SURSONDÉE d'un anneau de SA couleur et ses yeux BRILLENT ;
   *  les autres sont éteintes (alpha 0,8 — blindées). Les attaques : le cône
   *  de flammes ondulé du LION, les globes et flaques du SERPENT, l'éclair
   *  zigzag du BOUC (chiDrawCone / chiDrawBolt / chiDrawZones — formes
   *  PROVISOIRES, remplacables par des sprites). Phase 3 : le CŒUR À NU qui
   *  bat SEUL au centre du corps ENTIER (CHI1) — les ondes de riposte et LEUR
   *  annonce sont peintes par drawBossRings (génériques).
   *  Que des traits nus et des blits : le « canvas run » reste à +0. */
  drawChimere(ctx) {
    const pal = BOSS_DA.chimere.pal; // rouge sang ['#d43a2f'] + or ['#ffcf5c', '#e8b23a']
    const S = this.t.w;              // 100 — l'unité de la coque
    const tD = this.time;

    if (this.phaseN < 3) {
      for (let i = 0; i < CHI_HEADS; i++) { const h = this.chi[i];
        if (h.dead) continue; // BREAKÉE ou repliée — AUCUNE souche (CHI5) : les cous portent la présence
        const armT = this.chiArm[i], atkT = this.chiAtkH[i];
        const hot = armT > 0 || atkT > 0; // ELLE S'ARME ou ATTAQUE — VULNÉRABLE ×2 (la règle CHI6)
        // CHI2 : la tête ONDULE à peine — une respiration douce, qui lui est PROPRE.
        const swx = Math.sin(tD * 2.1 + i * 2.4) * 2, swy = Math.cos(tD * 1.7 + i * 1.9) * 2;
        let hx = h.fx * S + swx, hy = h.fy * S + swy;
        // CHI6 — LE CABRAGE : recul de CHI_ARM_BACK px le LONG DE SON COU (vers
        // l'attache) puis RETOUR — la sinusoïde joue le recul ET le retour.
        if (armT > 0) {
          const back = Math.sin(Math.PI * (1 - armT / CHI_ARM)) * CHI_ARM_BACK;
          const lx = CHI_NECK_A[i][0] - hx, ly = CHI_NECK_A[i][1] - hy;
          const ll = Math.hypot(lx, ly) || 1;
          hx += (lx / ll) * back; hy += (ly / ll) * back;
        }
        // ——— CHI2 : LA TÊTE D'ABORD EN MÉMOIRE. L'IMAGE DE L'ÈRE SI ELLE EST
        // LÀ (52 px, ×1,15 ARMÉE — elle GROSSIT pendant son cabrage) ; sinon
        // `null` → le REPLI ORBE ACTUEL.
        const D = hot ? CHI_TETE_PX * 1.15 : CHI_TETE_PX;
        const tImg = chiTeteArt(ctx, CHI_TETE_N[i], D);
        // ——— CHI2 : LE COU ÉPAIS ET COURBÉ (quadratique, 10 px) — de l'ATTACHE
        // sur le corps (CHI_NECK_A : LION au centre, SERPENT/BOUC flancs) vers
        // le BAS de la tête. Zéro allocation par image : que des nombres, UN path.
        const nax = CHI_NECK_A[i][0], nay = CHI_NECK_A[i][1];
        const eiY = hy + D * 0.25;                          // insertion SOUS la tête — elle LA suit
        const ndx = hx - nax, ndy = eiY - nay;              // le SENS du cou
        const nl = Math.hypot(ndx, ndy) || 1;               // longueur (nl ≠ 0 bordé)
        const bend = Math.min(12, nl * 0.14);               // la courbure LÉGÈRE (≤ 12 px)
        let nsx = -ndy / nl, nsy = ndx / nl;                // la normale au cou
        if (nax !== 0 && nsx * hx < 0) { nsx = -nsx; nsy = -nsy; } // flancs : VERS L'EXTÉRIEUR
        const qcpx = (nax + hx) / 2 + nsx * bend, qcpy = (nay + eiY) / 2 + nsy * bend;
        ctx.lineCap = 'round';
        const nEra = bossEraOf(); // ART1 : la couleur du cou vient de l'ÈRE
        if (nEra !== 'neon' && nEra !== 'holo') {           // métal / réel : le LISE RÉ CLAIR de 2 px DESSOUS
          ctx.strokeStyle = CHI_NECK_R; ctx.lineWidth = CHI_NECK_W + 4;
          ctx.beginPath(); ctx.moveTo(nax, nay); ctx.quadraticCurveTo(qcpx, qcpy, hx, eiY); ctx.stroke();
        }
        ctx.strokeStyle = chimereNeckCol(i);                // néon : la couleur de la tête · holo '#cfefff'
        ctx.lineWidth = CHI_NECK_W;
        ctx.beginPath(); ctx.moveTo(nax, nay); ctx.quadraticCurveTo(qcpx, qcpy, hx, eiY); ctx.stroke();
        ctx.lineCap = 'butt';
        // ——— CHI2 : LA TÊTE. L'IMAGE DE L'ÈRE, centrée sur sa position (elle
        // regarde déjà le joueur : AUCUNE rotation) — blindée elle s'EFFACE
        // (alpha 0,8). Sinon le REPLI : SON disque de couleur CHI_STYLE_C.
        if (tImg) {
          ctx.globalAlpha = hot ? 1 : 0.8;
          ctx.drawImage(tImg, hx - D / 2, hy - D / 2, D, D);
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = CHI_STYLE_C[i];
          ctx.beginPath(); ctx.arc(hx, hy, CHI_HEAD_R * 0.72, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.stroke();
        }
        // ——— CHI6 : LES YEUX. ARMÉE ou en ATTAQUE ils BRILLENT (plus grands,
        // pulse rapide — le cabrage SE LIT) ; la visée FIGÉE les FIXE (plus
        // petits, calmes). Sinon : la fente sombre du repli — l'image, elle, a
        // DÉJÀ ses yeux marqués (rien à peindre par-dessus).
        if (hot) {
          ctx.fillStyle = CHI_STYLE_C[i];
          ctx.shadowColor = CHI_STYLE_C[i];
          ctx.shadowBlur = 12;
          const er = armT > CHI_FIX ? 4.4 : 3.2;
          ctx.globalAlpha = 0.7 + 0.3 * (0.5 + 0.5 * Math.sin(tD * (armT > 0 ? 14 : 9)));
          ctx.beginPath();
          ctx.arc(hx - 6.5, hy - 4, er, 0, Math.PI * 2);
          ctx.arc(hx + 6.5, hy - 4, er, 0, Math.PI * 2);
          ctx.fill();
        } else if (!tImg) {
          // l'œil ENDORMI du repli : la fente sombre — l'image a SES yeux.
          ctx.fillStyle = 'rgba(20,10,8,0.55)';
          ctx.fillRect(hx - 7, hy - 4, 14, 2.5);
        }
        ctx.shadowBlur = 0; // CHI2 : remis à ZÉRO après chaque usage
        ctx.globalAlpha = 1;
        // ——— CHI6 : LA SURSONDE DE VULNÉRABILITÉ — un anneau de SA couleur
        // PULSE pendant tout le cabrage ET l'attaque : « mordez LA tête-là » ×2.
        if (hot) {
          ctx.strokeStyle = CHI_STYLE_C[i]; ctx.lineWidth = 3;
          ctx.globalAlpha = 0.5 + 0.4 * Math.sin(tD * 10);
          ctx.beginPath(); ctx.arc(hx, hy, CHI_HEAD_R + 6, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 1;
        }
        // ——— CHI6 : LA LIGNE DE VISÉE DU BOUC — le trait FIN rouge-blanc qui
        // CLIGNOTE pendant son cabrage ; FIGÉ (plein) les CHI_FIX dernières
        // secondes avant la décharge : l'esquive se lit d'un regard.
        if (i === 2 && armT > 0) {
          const blinking = armT <= CHI_FIX || ((tD * 9) | 0) % 2 === 0;
          if (blinking) {
            const a = this.chiAim[2];
            // ——— CHI7 : lightning-amorce — DEPUIS LA GUEULE, tournée vers le
            // joueur (direction − π/2 — l'image pointe vers LE HAUT… son haut
            // est la gueule), ÉTIRÉE sur la longueur de la visée (150 px — la
            // même que le trait). L'alpha CLIGNE comme le trait ; en 'lighter'.
            // Le trait FIN reste DESSUSS (la visée se lit) ; l'ÉCLAIR zigzag
            // de la décharge reste PROCÉDURAL (chiDrawBolt — inchangé).
            const aimImg = vfxReady('lightning-amorce') ? vfxImg('lightning-amorce') : null;
            if (aimImg) {
              const scl = 150 / 256;                   // hauteur de cellule (256) = la visée
              ctx.save();
              ctx.translate(hx, hy); ctx.rotate(a - Math.PI / 2); ctx.scale(scl, scl);
              ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = armT > CHI_FIX ? 0.5 : 1; // clignote — FIGÉE : PLEINE
              ctx.drawImage(aimImg, 0, 0, 64, 256, -32, 0, 64, 256);
              ctx.restore(); // 'lighter' + alpha ENSEMBLE — UN seul pair, zéro allocation
            }
            const ex = hx + Math.cos(a) * 150, ey = hy + Math.sin(a) * 150;
            ctx.strokeStyle = '#e04a34'; ctx.lineWidth = 2.5;
            ctx.globalAlpha = armT > CHI_FIX ? 0.7 : 1;      // figée : PLEINE
            ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.stroke();
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;  // le cœur BLANC du trait
            ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }
      }

      // ——— CHI6 : LES ATTAQUES EN COURS (monde → local). Le souffle de feu
      // (cône ondulé or→rouge) et la décharge du Bouc (éclair zigzag) partent
      // des GUEULES ; globes, traînées et flaques (feu · poison) vivent au sol.
      if (this.chiAtkH[0] > 0) { this.chiMouth(0); this.chiDrawCone(ctx, this.chiMX - this.x, this.chiMY - this.y); }
      if (this.chiAtkH[2] > 0) { this.chiMouth(2); this.chiDrawBolt(ctx, this.chiMX - this.x, this.chiMY - this.y); }
      this.chiDrawZones(ctx);
    } else {
      // ——— PHASE 3 (la surprise) : LE CŒUR À NU, QUI BAT. Il gonfle au rythme
      // d'un battement DOUBLE (deux sinus) — seul, AU CENTRE du corps ENTIER
      // (CHI1 : la scission est abandonnée — BX3 « il ne reste que le CŒUR »).
      // SES ONDES et LEUR annonce pointillée sont peintes par drawBossRings.
      const beat = 1 + 0.13 * Math.sin(this.chiHeartP * 7.5) + 0.05 * Math.sin(this.chiHeartP * 15);
      const r = S * 0.34 * beat;
      // ——— CHI7 : LE CŒUR EN SPRITE. core-overlay CENTRÉ sur le corps, en
      // 'lighter' — la frame BOUCLE à ~10 images/s. Il REMPLACE l'overlay rouge
      // dessiné en formes (disque + lumière intérieure) ; le liseré d'OR reste.
      // Repli : les formes. ——— CHI11 : LE CŒUR RAYONNE. Taille affichée ×1,6 +
      // PULSATION d'échelle visible (× (1+0,12·sin(t·6))) ; alpha PLEIN (1) ;
      // 2ᵉ passage du MÊME sprite en 'lighter' à alpha 0,45·(0,5+0,5·sin(t·6)) —
      // LE PIC LUMINEUX bat EN PHASE avec la pulsation. Zéro allocation par image.
      const coreImg = vfxReady('core-overlay') ? vfxImg('core-overlay') : null;
      if (coreImg) {
        const fr = ((tD * 10) | 0) % 6;                 // boucle ~10 images/s
        const pu = r * 1.6 * (1 + 0.12 * Math.sin(tD * 6)); // CHI11 — ×1,6 ET ça RESPIRE
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';       // additif — le cœur BRÛLE (les DEUX passages)
        ctx.globalAlpha = 1;                            // CHI11 — PLEIN feu (l'ancien 0,85 est DISPARU)
        ctx.drawImage(coreImg, fr * 120, 0, 120, 120, -pu, -pu, pu * 2, pu * 2);
        ctx.globalAlpha = 0.45 * (0.5 + 0.5 * Math.sin(tD * 6)); // CHI11 — le PIC LUMINEUX
        ctx.drawImage(coreImg, fr * 120, 0, 120, 120, -pu, -pu, pu * 2, pu * 2);
        ctx.restore(); // composite + alpha ENSEMBLE — zéro allocation par image
      } else {
        ctx.fillStyle = pal[0]; // rouge sang
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
        // la lumière qui bat DEDANS (or) — le cœur vit
        ctx.fillStyle = pal[1];
        ctx.globalAlpha = 0.35 + 0.25 * Math.sin(this.chiHeartP * 7.5);
        ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = pal[1]; ctx.lineWidth = 3; // liseré d'OR — la DA
      ctx.globalAlpha = 0.8; ctx.stroke(); ctx.globalAlpha = 1;
    }

    // ——— LE LISÉRÉ DE PUNITION : pendant la fenêtre ouverte (cadre X26), un
    // anneau DORÉ entoure la bête — le ×2 se lit SANS label.
    if (this.openState === 2) {
      ctx.strokeStyle = pal[1]; ctx.lineWidth = 3;
      ctx.globalAlpha = 0.5 + 0.4 * Math.sin(tD * 10);
      ctx.beginPath(); ctx.arc(0, 0, S * 0.62 + 16, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  /** CHI6 — LE CÔNE DU SOUFFLE DE FEU (coordonnées LOCALES, origine = la
   *  GUEULE) : dégradé radial OR→ROUGE cuit UNE FOIS (cache module chiGrad —
   *  zéro allocation), bords qui ONDULENT, en 'lighter' + un CŒUR plus clair.
   *  L'alpha monte vite puis tombe en fin de souffle. FORME PROVISOIRE : un
   *  sprite de flamme le remplacera un jour. */
  chiDrawCone(ctx, mx, my) {
    const atkT = this.chiAtkH[0];
    const env = Math.min(1, (CHI_CONE_T - atkT) / 0.12) * Math.min(1, atkT / 0.22); // entrée/sortie
    // ——— CHI7 : LE SPRITE fire-cone À LA PLACE de la forme. Son APEX (pivot
    // py 0) SE POSE SUR LA GUEULE ; rotation = direction − π/2 (l'image jaillit
    // vers LE BAS). CHI10 : frames 0..2 = ALLUMAGE, frame 3 PLEINE TENU de
    // k 0,18 à 0,85 (la fenêtre où le danger 'cone' tue sur CHI_CONE_LEN) avec
    // ondulation de LARGEUR pour que ça vive ; 4..5 = retombée. Échelle Y :
    // CHI_CONE_LEN / 231 — le bout VISIBLE de la frame 3 (opaque sur 231 px de
    // cellule) = CHI_CONE_LEN. Le contour OR du cône exact (2 bords + arc au
    // bout) est tracé SOUS le sprite en 'source-over'. En 'lighter' :
    // save/restore appariés. ZÉRO allocation. Le REPLI en formes dessous
    // (chiGrad) tient tant que l'image n'est pas chargée.
    const coneImg = vfxReady('fire-cone') ? vfxImg('fire-cone') : null;
    if (coneImg) {
      const k = Math.min(0.9999, Math.max(0, (CHI_CONE_T - atkT) / CHI_CONE_T));
      let f;                                           // CHI10 — allumage court, TENUE pleine, retombée
      if (k < 0.06) f = 0;
      else if (k < 0.12) f = 1;
      else if (k < 0.18) f = 2;
      else if (k < 0.85) f = 3;                        // PLEINE — la zone qui tue, VISIBLE
      else if (k < 0.93) f = 4;
      else f = 5;                                      // retombée
      const wob = f === 3 ? 1 + 0.04 * Math.sin(this.time * 30) : 1; // la tenue RESPIRE
      ctx.save();                                      // ——— le rappel de la zone EXACTE (sous le sprite)
      ctx.translate(mx, my); ctx.rotate(this.chiAim[0]); // direction FIGÉE au tir — +x = l'axe du cône
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(CHI_CONE_A) * CHI_CONE_LEN, Math.sin(CHI_CONE_A) * CHI_CONE_LEN);
      ctx.arc(0, 0, CHI_CONE_LEN, CHI_CONE_A, -CHI_CONE_A, true); // l'ARC au bout du souffle
      ctx.closePath();                                 // le 2e bord revient à la gueule
      ctx.strokeStyle = '#ffd76a';                     // OR — la DA du boss
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.35 * env;                    // discret — il SOUSSIGNE la flamme
      ctx.stroke();
      ctx.restore(); // UN seul pair — translate + rotate + alpha avalés ('source-over')
      ctx.save();                                      // ——— la flamme, APEX sur la gueule
      ctx.translate(mx, my); ctx.rotate(this.chiAim[0] - Math.PI / 2); // l'image jaillit vers LE BAS
      ctx.scale(((2 * CHI_CONE_LEN * Math.tan(CHI_CONE_A)) / 256) * wob, // largeur → l'ouverture (wob = tenue)
        CHI_CONE_LEN / 231);                           // Y : le bout VISIBLE (231 px) = CHI_CONE_LEN
      ctx.globalCompositeOperation = 'lighter';        // additif — le souffle BRÛLE
      ctx.globalAlpha = env;                           // entrée/sortie du souffle
      ctx.drawImage(coneImg, f * 256, 0, 256, 256, -128, 0, 256, 256);
      ctx.restore(); // UN seul pair — 'lighter' + alpha remontés d'un coup
      return;
    }
    if (!chiGrad) {                                    // CUIT UNE FOIS — le canvas est le même
      chiGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, CHI_CONE_LEN);
      chiGrad.addColorStop(0, 'rgba(255,215,106,0.9)');   // or — la gueule
      chiGrad.addColorStop(0.55, 'rgba(255,140,46,0.55)'); // orange — le souffle
      chiGrad.addColorStop(1, 'rgba(214,60,30,0)');       // rouge — qui meurt au bout
    }
    ctx.save();
    ctx.translate(mx, my); ctx.rotate(this.chiAim[0]);   // la direction est FIGÉE au tir
    ctx.globalCompositeOperation = 'lighter';
    for (let pass = 0; pass < 2; pass++) {               // 0 : le cône · 1 : son CŒUR clair
      const sp = pass === 0 ? CHI_CONE_A : CHI_CONE_A * 0.45;
      const ln = pass === 0 ? CHI_CONE_LEN : CHI_CONE_LEN * 0.62;
      ctx.beginPath(); ctx.moveTo(0, 0);
      for (let s = 1; s <= 8; s++) {                     // le bord ONDULE (jamais droit)
        const q = -sp + (s / 8) * 2 * sp;
        const wob = ln * (0.93 + 0.07 * Math.sin(this.time * 13 + s * 2.7));
        ctx.lineTo(Math.cos(q) * wob, Math.sin(q) * wob);
      }
      ctx.closePath();
      if (pass === 0) { ctx.globalAlpha = 0.5 * env; ctx.fillStyle = chiGrad || '#ff8c2e'; }
      else { ctx.globalAlpha = 0.45 * env; ctx.fillStyle = '#ffe9a3'; }
      ctx.fill();
    }
    ctx.restore(); // avale translate + rotate + 'lighter' + alpha — UN seul pair
  }

  /** CHI6 — LA DÉCHARGE DU BOUC : ÉCLAIR ZIGZAG procédural — halo ROUGE large
   *  puis cœur BLANC fin, en 'lighter'. Les décalages (chiZo) sont réécrits
   *  ×CHI_ZIG_RE pendant la décharge (chiBoltTick) : le trait GRONDE. L'axe
   *  vient de l'entrée 'beam' (gueule COURANTE → extrémité FIGÉE au bord).
   *  FORME PROVISOIRE : un sprite d'éclair le remplacera un jour. */
  chiDrawBolt(ctx, mx, my) {
    const d = this.chiBeamI >= 0 ? this.dangers[this.chiBeamI] : null;
    if (!d || d.own !== 2) return;                      // pool pris : la morsure vit sans dessin
    const x1 = d.x1 - this.x, y1 = d.y1 - this.y;       // l'extrémité est FIGÉE au tir
    const dx = x1 - mx, dy = y1 - my;
    const ll = Math.hypot(dx, dy) || 1;
    const ux = dx / ll, uy = dy / ll;                   // l'axe de la décharge
    const px = -uy, py = ux;                            // sa normale (les zigzags dessus)
    const env = Math.min(1, this.chiAtkH[2] / (CHI_BOLT_T * 0.5)); // elle S'ÉTEINT en finissant
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let pass = 0; pass < 2; pass++) {              // 0 : le HALO rouge · 1 : le CŒUR blanc
      ctx.beginPath(); ctx.moveTo(mx, my);
      for (let k = 1; k < CHI_ZIG_N; k++) {
        const q = k / (CHI_ZIG_N - 1);
        ctx.lineTo(mx + ux * ll * q + px * this.chiZo[k], my + uy * ll * q + py * this.chiZo[k]);
      }
      if (pass === 0) { ctx.strokeStyle = '#e04a34'; ctx.lineWidth = CHI_BOLT_W; ctx.globalAlpha = 0.5 * env; }
      else { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5; ctx.globalAlpha = 0.95 * env; }
      ctx.stroke();
    }
    ctx.restore(); // UN seul pair — halo + cœur + 'lighter' avalés d'un coup
  }

  /** CHI6 — GLOBES ET FLAQUES (coordonnées LOCALES — les positions MONDE sont
   *  retranchées). FORMES PROVISOIRES à remplacer par des sprites : le globe
   *  vert et sa TRAÎNÉE fantôme, la flaque verte qui BOUILLETTE (trois bulles).
   *  CHI7 : flaques en SPRITE (poison-pool) ; CHI12 : la flaque du LION est AUSSI
   *  en SPRITE (fire-pool) — le cercle de braises n'est plus que son REPLI.
   *  Elles meurent en fondu (le dernier demi-seconde de leur vie). */
  chiDrawZones(ctx) {
    const tD = this.time;
    // ——— CHI7 : les SPRITES des zones (images déjà chargées → remplacent la
    // forme ; sinon le REPLI en formes ACTUEL tient). poison-pool et fire-pool
    // PAS additifs.
    const globImg = vfxReady('poison-glob') ? vfxImg('poison-glob') : null;
    const poolImg = vfxReady('poison-pool') ? vfxImg('poison-pool') : null;
    const fireImg = vfxReady('fire-pool') ? vfxImg('fire-pool') : null;  // CHI12 — les flaques du Lion
    for (let k = 0; k < CHI_GLOB_N; k++) { const g = this.chiGlobs[k];
      if (!g.on || g.d > 0) continue;                   // pas encore parti : rien à peindre
      const gx = g.x - this.x, gy2 = g.y - this.y;
      if (globImg) {                                    // ——— CHI7 : LE GLOBE en SPRITE.
        // Sa traînée pointe vers LE HAUT dans l'image : le sprite se TOURNE
        // pour qu'elle soit À L'OPPOSÉ de sa vitesse (rotation = angle(vitesse)
        // − π/2). Additif — l'orbe BRÛLE de vert ; save/restore UN seul pair.
        ctx.save();
        ctx.translate(gx, gy2);
        ctx.rotate(Math.atan2(g.vy, g.vx) - Math.PI / 2);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(globImg, 0, 0, 48, 48, -24, -24, 48, 48);
        ctx.restore(); // composite + alpha ENSEMBLE — zéro allocation par image
        continue;                                       // la traînée fantôme MEURT : l'image LA porte
      }
      ctx.fillStyle = '#6fdc7c';                        // ——— LE REPLI EN FORMES (CHI6)
      for (let s = 3; s >= 1; s--) {                    // la TRAÎNÉE : trois fantômes
        ctx.globalAlpha = 0.16 * (4 - s);
        ctx.beginPath(); ctx.arc(gx - g.vx * 0.045 * s, gy2 - g.vy * 0.045 * s, 7 - s, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 0.9;                            // le globe LUI-MÊME + son cœur clair
      ctx.beginPath(); ctx.arc(gx, gy2, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#eafff0';
      ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.arc(gx - 2, gy2 - 2, 3, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    for (let k = 0; k < CHI_FLQ_N; k++) { const f = this.chiFlq[k];
      if (!f.on) continue;
      const fx2 = f.x - this.x, fy2 = f.y - this.y;
      const life = Math.min(1, f.t / 0.5);              // la fin de vie FOND
      if (f.fx === 'brule') {                           // ——— CHI12 : LA FLAQUE DE FEU du Lion en SPRITE (fire-pool) —
        // EXACTEMENT comme la flaque de poison (CHI7) : diamètre affiché = 2 × r,
        // frame qui BOUCLE à ~8 images/s avec un DÉCALAGE DE PHASE par flaque
        // (l'index k du pool) — PAS additive ('source-over'). save/restore UN
        // seul pair. Repli : le CERCLE DE BRAISES CI-DESSOUS si l'image n'est pas là.
        if (fireImg) {
          const sc = (2 * f.r) / 128;                    // cellule 128 → diamètre de la zone
          const fr = ((tD * 8 + k) % 6) | 0;             // boucle — décalage par flaque
          ctx.save();
          ctx.translate(fx2, fy2); ctx.scale(sc, sc);    // pivot (64, 64) = centre de la zone
          ctx.globalAlpha = life;                        // elle MEURT en fondu (fin de vie)
          ctx.drawImage(fireImg, fr * 128, 0, 128, 128, -64, -64, 128, 128);
          ctx.restore(); // alpha ENSEMBLE — zéro allocation par image
        } else {                                         // ——— LE REPLI : CERCLE DE BRAISES (CHI6)
          ctx.strokeStyle = '#ff8c2e'; ctx.lineWidth = 3;
          ctx.globalAlpha = 0.6 * life;
          ctx.beginPath(); ctx.arc(fx2, fy2, f.r, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#ff5a3c';
          for (let s = 0; s < 6; s++) {                  // six braises qui TOURNENT
            const a = tD * 1.3 + (s * Math.PI) / 3;
            ctx.globalAlpha = (0.45 + 0.3 * Math.sin(tD * 7 + s)) * life;
            ctx.beginPath(); ctx.arc(fx2 + Math.cos(a) * f.r * 0.55, fy2 + Math.sin(a) * f.r * 0.55, 3.4, 0, Math.PI * 2); ctx.fill();
          }
        }
      } else if (poolImg) {                              // ——— CHI7 : LA FLAQUE en SPRITE.
        // Diamètre affiché = 2 × r de la zone ; frame qui BOUCLE à ~8 images/s
        // avec un DÉCALAGE DE PHASE par flaque (l'index k du pool) — PAS
        // additif (le poison est MAT au sol). save/restore UN seul pair.
        const sc = (2 * f.r) / 128;                     // cellule 128 → diamètre de la zone
        const fr = ((tD * 8 + k) % 6) | 0;              // boucle — décalage par flaque
        ctx.save();
        ctx.translate(fx2, fy2); ctx.scale(sc, sc);     // pivot (64, 64) = centre de la zone
        ctx.globalAlpha = life;                         // elle MEURT en fondu (fin de vie)
        ctx.drawImage(poolImg, fr * 128, 0, 128, 128, -64, -64, 128, 128);
        ctx.restore(); // alpha ENSEMBLE — zéro allocation par image
      } else {                                          // ——— LE REPLI : FLAQUE VERTE QUI BOUILLETTE
        ctx.fillStyle = '#2f7a3c';
        ctx.globalAlpha = 0.5 * life;
        ctx.beginPath(); ctx.arc(fx2, fy2, f.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#6fdc7c'; ctx.lineWidth = 2;
        ctx.globalAlpha = 0.7 * life; ctx.stroke();
        ctx.fillStyle = '#a8f0b4';
        for (let s = 0; s < 3; s++) {                   // trois bulles qui MONTENT
          const a = tD * 2.1 + s * 2.1;
          ctx.globalAlpha = (0.35 + 0.3 * Math.sin(tD * 5 + s * 1.7)) * life;
          ctx.beginPath();
          ctx.arc(fx2 + Math.cos(a) * f.r * 0.45,
            fy2 + Math.sin(a * 1.3) * f.r * 0.4 - ((tD * 9 + s * 13) % (f.r * 1.6)),
            2.6 + s * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }
  }
  /** MAT1a — LA DA DE LA MATRIARCHE (coordonnées LOCALES, comme drawMonolith) :
   *  l'abdomen de la Ruche (trois lobes qui PULSENT), ses membranes
   *  translucides, l'ANNONCE du doré (elle brille d'or en 'lighter' et se
   *  CONTRACTE), les annonces de ponte au sol, les œufs NORMAUX (craquelures
   *  d'éclosion) et L'ŒUF DORÉ — gros, or pulsé + halo 'lighter', BIEN
   *  distinct. Palette BOSS_DA : rose '#ff7bb0', violet profond '#8b3fd6',
   *  accent '#ffd1e8'. Tout est path/pinceau : la COQUE reste le sprite CUIT. */
  drawMatriarcha(ctx) {
    const pal = BOSS_DA.matriarcha.pal; // ['#ff7bb0', '#8b3fd6', '#ffd1e8']
    const size = BOSS_TYPES.matriarcha.size; // la ruche mesure 96 px
    const beat = Math.sin(this.time * 2.6); // la PULSATION organique (conception)

    // ——— L'ANNONCE DU DORÉ (matGoldTele 1 s) : elle brille d'or en 'lighter'
    // et SE CONTRACTE — LA RÈGLE s'annonce AVANT sa ponte ; ça se LIT.
    const tel = this.matGoldTele > 0 ? Math.min(1, this.matGoldTele / MAT_GOLD_TEL) : 0; // 1 → 0
    const suck = this.matGoldTele > 0 ? 1 - 0.22 * Math.abs(Math.sin(this.time * 26)) : 1;
    if (this.matGoldTele > 0) {                // son OR — en 'lighter', par-dessus la coque cuite
      ctx.save();                              // HYD7 : save/restore PAIR — aucun return entre les deux
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.2 + 0.16 * (1 - tel) + 0.1 * Math.abs(Math.sin(this.time * 18));
      ctx.fillStyle = '#ffd166';
      const gr = size * (0.85 + 0.22 * Math.abs(Math.sin(this.time * 26)));
      ctx.beginPath(); ctx.arc(0, size * 0.42, gr, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // —— MAT1b — L'ANNONCE DES LARVES (matLvT 0,9 s) : l'ABDOMEN PULSE et la
    // lueur MIEL monte (le charge-glow teinté de matAtk — joué UNE FOIS — double
    // cette pulsation) ; ça se LIT avant que l'ÉVENTAIL ne parte.
    if (this.matLvT > 0) {
      const lv = this.matLvT / MAT_LV_TEL;                     // 1 → 0 — l'annonce SE RESSERRE
      const pl = Math.abs(Math.sin(this.time * 20));           // le PULSE de l'abdomen
      ctx.save();                                              // HYD7 : save/restore PAIR — aucun return
      ctx.globalCompositeOperation = 'lighter';                // la lueur MIEL, par-dessus la coque cuite
      ctx.globalAlpha = (0.16 + 0.22 * lv) * (0.65 + 0.35 * pl);
      ctx.fillStyle = MAT_LV_COL;                              // '#ffb84a' — le MIEL
      ctx.beginPath();
      ctx.ellipse(0, size * 0.42, 58 + 16 * pl, 34 + 10 * pl, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // — L'ABDOMEN DE LA RUCHE : trois lobes translucides qui battent SOUS la
    // coque — c'est LA silhouette lue en 5 secondes. L'ANNONCE DU DORÉ les
    // SERRE (suck) : le corps SE CONTRACTE avant LA PONTE — la règle se lit.
    for (let i = 2; i >= 0; i--) {
      ctx.globalAlpha = 0.3 - i * 0.06 + (i === 1 ? 0.08 * beat : 0);
      ctx.fillStyle = i === 1 ? pal[0] : pal[1]; // rose vif au cœur, violet aux bords
      ctx.beginPath();
      ctx.ellipse(0, size * 0.42 + i * 7, (58 - i * 9) * suck, (34 - i * 5 + beat * (i === 1 ? 5 : 2)) * suck, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // — MEMBRANES translucides : deux ailes qui frémissent de chaque côté.
    ctx.globalAlpha = 0.2 + 0.08 * Math.sin(this.time * 5);
    ctx.strokeStyle = pal[2]; // l'accent — elles se lisent sur le noir de l'arène
    ctx.lineWidth = 1.5;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * (size * 0.62), -8, size * 0.34, size * 0.17 + beat * 2, s * (0.5 + 0.1 * beat), 0, Math.PI * 2);
      ctx.stroke();
    }

    // — LES ANNONCES DE PONTE : l'anneau rose PULSE au sol (0,9 s de préavis).
    for (let i = 0; i < this.eggs.length; i++) { const g = this.eggs[i];
      if (g.layT <= 0) continue;
      const k = 1 - g.layT / MAT_LAY_TEL; // l'anneau SE RESSERRE vers l'œuf naissant
      ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(this.time * 12));
      ctx.strokeStyle = pal[0];
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(g.lx - this.x, g.ly - this.y, 30 - 12 * k + 6 * Math.abs(Math.sin(this.time * 12)), 0, Math.PI * 2); ctx.stroke();
    }

    // — LES ŒUFS : MAT2 — ils sont PORTÉS par les sprites `egg-normal` /
    // `egg-golden` (posé au SOL, le BAS de l'image sur sa place) ; les formes
    // en path (lobes roses / coquille d'or + craquelures) sont le REPLI tant
    // que la planche n'est pas chargée. L'ŒUF DORÉ garde SA branche : gros
    // (× MAT_GOLD_MUL) + son halo 'lighter' — BIEN distinct de tout.
    const egShell = vfxReady('egg-normal') ? vfxImg('egg-normal') : null;
    const gldShell = vfxReady('egg-golden') ? vfxImg('egg-golden') : null;
    for (let i = 0; i < this.eggs.length; i++) { const g = this.eggs[i];
      if (g.dead) continue;
      const x = g.x - this.x, y = g.y - this.y;
      if (g.gold) {                            // ——— L'ŒUF DORÉ : il CRI l'attention…
        const gr = MAT_EGG_R * MAT_GOLD_MUL;   // il est GROS — sa morsure le dit (subHit)
        if (gldShell) {                        // MAT2 — L'ŒUF EN SPRITE, posé au SOL…
          const gsc = (gr * 2.4) / 96;         // hauteur affichée ≈ 2,4 × la morsure (×1,4 déjà dans gr)
          const gfr = ((this.time * 6 + i) % 6) | 0; // BOUCLE ~6 img/s — décalage de phase par place
          ctx.globalAlpha = 1;                 //     la COQUILLE D'OR à pleine force…
          ctx.drawImage(gldShell, gfr * 64, 0, 64, 96, x - 32 * gsc, y - 88 * gsc, 64 * gsc, 96 * gsc);
          ctx.save();                          //     HYD7 : save/restore PAIR — aucun return entre les deux
          ctx.globalCompositeOperation = 'lighter'; // …et un 2ᵉ PASSAGE pour le HALO…
          ctx.globalAlpha = 0.35;              //     (l'α 0,35 — le halo LUIT sans aveugler)
          ctx.drawImage(gldShell, gfr * 64, 0, 64, 96, x - 32 * gsc, y - 88 * gsc, 64 * gsc, 96 * gsc);
          ctx.restore();                       //     composite + alpha ENSEMBLE — zéro allocation
        } else {                               // REPLI : la coquille DORÉE en path + son halo…
          const gc = 1 - g.hatchT / MAT_GOLD_LIFE; // la craquelure de sa FIN (0 → 1)
          ctx.save();                          // HYD7 : save/restore PAIR — aucun return entre les deux
          ctx.globalCompositeOperation = 'lighter'; // son OR PULSÉ + HALO — par-dessus tout
          ctx.globalAlpha = 0.38 + 0.24 * Math.abs(Math.sin(this.time * 7));
          ctx.fillStyle = '#ffd166';
          const pulse = Math.sin(this.time * 7) * 3; // le halo RESPIRE — il vit
          ctx.beginPath(); ctx.ellipse(x, y, gr * 0.8 + 5 + pulse, gr + 6 + pulse, beat, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          ctx.globalAlpha = 0.95;              // la coquille DORÉE, pleine
          ctx.fillStyle = '#ffd166';
          ctx.beginPath(); ctx.ellipse(x, y, gr * 0.8, gr, beat, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 0.9;               // son contour — plus OR que jamais
          ctx.strokeStyle = '#ffb703';
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.ellipse(x, y, gr * 0.8 + 3, gr + 3, beat, 0, Math.PI * 2); ctx.stroke();
          if (gc > 0.45) {                     // …et sa FIN se LIT : la craquelure monte
            ctx.globalAlpha = 0.5 + gc * 0.5;
            ctx.strokeStyle = '#fff3c4';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x - 7, y - 5); ctx.lineTo(x - 1, y + 3); ctx.lineTo(x + 6, y - 4);
            ctx.stroke();
          }
        }
        // MAT1d — LA JAUGE DU DORÉ : un ANNEAU OR de 2 px AU-DESSUS de l'œuf,
        // qui SE Vide avec sa vie restante (1 → 0) — le joueur VOIT le temps
        // avant l'éclosion ; la petite jauge se lit d'un regard (début de arc
        // en HAUT, sens horaire). Aucune save : les props sont posées à nu
        // (école de la coquille rose ci-dessous).
        const frac = Math.max(0, Math.min(1, g.hatchT / MAT_GOLD_LIFE)); // vie restante 1 → 0
        const gx = x, gy = y - gr - 20;       // la jauge VOLE AU-DESSUS de l'œuf
        ctx.globalAlpha = 0.3;                // LA PISTE éteinte — le temps DÉJÀ dépensé
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;                    // un anneau de 2 px — ni plus, ni moins
        ctx.beginPath(); ctx.arc(gx, gy, 9, 0, Math.PI * 2); ctx.stroke();
        if (frac > 0) {                       // LA VIE RESTANTE — l'arc se vide…
          ctx.globalAlpha = 0.95;
          ctx.beginPath();
          ctx.arc(gx, gy, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
          ctx.stroke();                       //     (du haut, sens horaire — ça se LIT)
        }
        continue;                              // le doré ne prend JAMAIS la coquille rose
      }
      const hatch = this.phaseN >= 3 ? MAT_HATCH_T * 0.5 : MAT_HATCH_T;
      const cr = 1 - g.hatchT / hatch; // la fissure d'éclosion (0 → 1)
      if (egShell) {                           // MAT2 — L'ŒUF EN SPRITE, posé au SOL…
        const esc = (MAT_EGG_R * 2.4) / 96;    // hauteur affichée ≈ 2,4 × le rayon de morsure
        const efr = ((this.time * 6 + i) % 6) | 0; // BOUCLE ~6 img/s — décalage de phase par place
        ctx.globalAlpha = 1;                   //     la coquille à pleine force — PAS additif
        ctx.drawImage(egShell, efr * 64, 0, 64, 96, x - 32 * esc, y - 88 * esc, 64 * esc, 96 * esc);
      } else {                                 // REPLI : lobes roses + craquelures (l'ancienne coque)
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = pal[0]; // la coquille rose
        ctx.beginPath(); ctx.ellipse(x, y, MAT_EGG_R * 0.8, MAT_EGG_R, beat * 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.5 + cr * 0.4;
        ctx.strokeStyle = pal[2]; // l'accent — il se lit sur le noir de l'arène
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(x, y, MAT_EGG_R * 0.8 + 3, MAT_EGG_R + 3, beat * 1.5, 0, Math.PI * 2); ctx.stroke();
        if (cr > 0.45) { // LA CRAQUELURE : l'éclosion se lit avant qu'elle ne tombe
          ctx.globalAlpha = 0.5 + cr * 0.5;
          ctx.beginPath();
          ctx.moveTo(x - 6, y - 4); ctx.lineTo(x - 1, y + 2); ctx.lineTo(x + 5, y - 3);
          ctx.stroke();
        }
      }
    }

    // —— MAT1b — LES LARVES : le sprite `poison-glob` TEINTE MIEL
    // (vfxTint('poison-glob', MAT_LV_COL)), TOURNÉ selon sa VITESSE (sa
    // traînée à l'OPPOSÉ — école hydDrawZones, additif). Repli : la larve
    // MIEL + son cœur clair. Les billes recyclées se tait (b.fx remis à NU par
    // init()). Zéro allocation. MAT1c — la boucle lit DEUX pools : les larves
    // d'ÉVENTAIL (matLarv) et la TRAÎNÉE du vol nuptial (matTrl).
    const lvImg = vfxReady('poison-glob') ? vfxTint('poison-glob', MAT_LV_COL) : null;
    for (let pool = 0; pool < 2; pool++) { const arr = pool ? this.matTrl : this.matLarv;
      for (let k = 0; k < arr.length; k++) { const b = arr[k];
      if (!b || b.dead || b.fx !== 'ralenti') continue;        // pas de larve (ou recyclée) : rien
      const lvx = b.x - this.x, lvy = b.y - this.y;
      if (lvImg) {                                             // ——— LA LARVE EN SPRITE…
        ctx.save();                                            //     HYD7 : save/restore PAIR par larve
        ctx.translate(lvx, lvy);
        ctx.rotate(Math.atan2(b.vy, b.vx) - Math.PI / 2);      // sa traînée À L'OPPOSÉ de la vitesse
        ctx.globalCompositeOperation = 'lighter';              // …additif : l'orbe BRÛLE de miel
        ctx.drawImage(lvImg, 0, 0, 48, 48, -24, -24, 48, 48);
        ctx.restore();                                         // composite + alpha ENSEMBLE
      } else {                                                 // REPLI : la larve MIEL + son cœur clair
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = MAT_LV_COL;
        ctx.beginPath(); ctx.arc(lvx, lvy, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff3d6';
        ctx.globalAlpha = 0.8;
        ctx.beginPath(); ctx.arc(lvx - 2, lvy - 2, 3, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    } }

    // — LA FENÊTRE DU DORÉ CASSÉ : le halo DORÉ pulse autour de la ruche —
    // « casse l'œuf doré pour L'EXPOSER » : c'est LA fenêtre ×3 (barre dorée).
    if (this.openState === 2) {
      ctx.globalAlpha = 0.45 + 0.35 * Math.sin(this.time * 18);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, size * 0.75 + 12, 0, Math.PI * 2); ctx.stroke();
      // MAT2 — LE CŒUR EXPOSÉ EN SPRITE `matriarcha-core` (école HYD5/PRI2) :
      // ADDITIF, EN BOUCLE ~10 img/s, ≈ 0,9 × le CORPS — centré sur lui. Le
      // disque pulsé du cœur générique reste le REPLI sans la planche.
      const mc = vfxReady('matriarcha-core') ? vfxImg('matriarcha-core') : null;
      if (mc) {                                // HYD7 : save/restore PAIR — aucun return entre les deux
        ctx.save();
        ctx.globalCompositeOperation = 'lighter'; // le cœur LUIT — ADDITIF, par-dessus la coque cuite
        const mf = ((this.time * 10) | 0) % 6; // BOUCLE ~10 images/s — le PIC (frame 4) LUMINE
        const cs = size * 0.9;                 // ≈ le CORPS — l'ŒUF CASSÉ EXPOSE un VRAI cœur
        ctx.globalAlpha = 0.75 + 0.2 * Math.sin(this.time * 14); // il RESPIRE — l'alpha vit
        ctx.drawImage(mc, mf * 96, 0, 96, 96, -cs / 2, -cs / 2, cs, cs);
        ctx.restore();                         // composite + alpha ENSEMBLE — zéro allocation
      } else {                                 // REPLI : le CŒUR — rose pulsé au centre du corps
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.4 + 0.25 * Math.abs(Math.sin(this.time * 14));
        ctx.fillStyle = pal[0];
        ctx.beginPath(); ctx.arc(0, 0, size * 0.4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();                         // composite + alpha ENSEMBLE — UN seul pair
      }
    }
    ctx.globalAlpha = 1;
  }

  /** X11a — LE TEST DE SOUS-PARTIE (collisions, main.js) : un tir mord-il une
   *  pièce du nouveau boss AVANT sa boîte ? Renvoie un code BSUB (table
   *  exportée) ; le dégât du tir voyage dans `dmg` (shotDmg du banc joueur).
   *  Zéro allocation : que des lectures et des orbes déjà poolés. */
  subHit(bx, by, dmg) {
    // X26 — LES PIÈCES se mordent AU-DESSUS DE TOUT (même PENDANT l'onde de
    // phase — ce sont les points faibles, pas la coque). Un tir qui touche une
    // ancre VIVANTE y voyage en PLEIN (pieceHit) ; le corps attend sa fin.
    if (this.piecesOn > 0) {
      for (let i = 0; i < this.pieces.length; i++) {
        const p = this.pieces[i];
        if (!p || p.hp <= 0) continue;
        const dx = bx - p.x, dy = by - p.y;
        if (dx * dx + dy * dy < PIECE_R * PIECE_R) { this.pieceHit(p, dmg); return BSUB.GEN; }
      }
    }
    if (this.invulnT > 0 || this.phase !== 'fight') return BSUB.NONE;
    if (this.kind === 'architecte') { // BX4 — LES MURS mordent AVANT la coque :
      const w = this.wallAt(bx, by); // la craie est SOLIDE pour TOUT plomb
      if (w) {
        w.hp -= dmg; w.flash = 0.14; // la craie s'ÉCAILLE — ça se lit au dessin
        if (w.hp > 0) return BSUB.MUR;
        const tracing = this.archState === 'trace'; // tombé PENDANT que la main dessine ?
        w.state = -1; // le mur est TOMBÉ : la brèche s'ouvre dans le plan
        if (tracing) this.archMiss(); // « TRAIT RATÉ » — la punition de la conception
        return BSUB.MUR_MORT;
      }
    }
    if (this.kind === 'monolith') { // BX1 — la RUNE ALLUMÉE mord AVANT la coque (sur LA face du mur)
      for (let i = 0; i < this.runes.length; i++) { const r = this.runes[i];
        if (!r.lit) continue; // seule la rune ALLUMÉE se tire — sinon la coque encaisse
        const dx = bx - r.cx, dy = by - r.cy;
        if (dx * dx + dy * dy < MONO_RUNE_R * MONO_RUNE_R) { this.runeHit(r, dmg); return BSUB.RUNE; }
      }
      // MONO3 — L'ŒIL OUVERT mord DANS SA BOÎTE (≈ 60 × 40 px autour du centre
      // du visage) : subHit CONNAÎT la position du plomb — c'est ICI que le
      // point faible se rute (×3 via la fenêtre ouverte ; raw : l'armure du
      // mur ne revient PAS dessus). Tout le reste du mur garde ×0,25 (hit()).
      if (this.openState === 2 && Math.abs(bx - this.monoEyeX) <= MONO3_EYE_HW
        && by >= this.monoEyeY - MONO3_EYE_HH && by <= this.monoEyeY + MONO3_EYE_HH) {
        this.hit(dmg, 0, bx, true);
        if (this.monoFxB <= 0) { // VFX1 — impact PETIT sur l'ŒIL OUVERT (garde-fou 0,06 s : anti-inondation du pool)
          this.monoFxB = 0.06;
          vfxPlay('impact-burst', bx, by, { dur: 0.28, scale: 0.5, tint: '#35e0ff', additive: true });
        }
        return BSUB.OEIL;
      }
    }
    if (this.kind === 'matriarcha') { // MAT1a — les ŒUFS mordent AUSSI avant la coque :
      for (let i = 0; i < this.eggs.length; i++) { const g = this.eggs[i]; // ils vivent au SOL
        if (g.dead) continue;
        const dx = bx - g.x, dy = by - g.y;
        const r = g.gold ? MAT_EGG_R * MAT_GOLD_MUL : MAT_EGG_R; // le DORÉ est GROS (×1,4)
        if (dx * dx + dy * dy >= r * r) continue;
        g.hp -= dmg; // le plomb MORD la coquille — TOUTE source de tir y passe, EN BRUT
        if (g.hp > 0) return BSUB.OEUFS;
        g.dead = true;                     // la coquille CÈDE — l'œuf n'est PLUS
        if (g.gold) this.matGoldCrack();   // LE DORÉ cassé → le cœur S'EXPOSE (2,5 s)
        return BSUB.OEUFS_MORT;            // le jus se paie côté main.js — comme les œufs
      }
    }
    if (this.kind === 'chimere' && this.phaseN < 3) { // CHI6 — LA RÈGLE : la tête
      // qui S'ARME (chiArm) ou ATTAQUE (chiAtkH) mord ×2 (RAW — l'armure
      // l'épargne, comme les runes/œufs) ; les AUTRES têtes sont BLINDÉES : le
      // tir s'y ÉTOUFFE (« il n'a RIEN pris », code SOMBRE — comme le corps).
      for (let i = 0; i < CHI_HEADS; i++) { const h = this.chi[i];
        if (h.dead) continue;
        const hx = this.x + h.fx * this.t.w, hy = this.y + h.fy * this.t.h;
        const dx = bx - hx, dy = by - hy;
        if (dx * dx + dy * dy >= CHI_HEAD_R2) continue;
        const hot = this.chiArm[i] > 0 || this.chiAtkH[i] > 0; // ELLE S'ARME / ATTAQUE ?
        if (!hot) return BSUB.SOMBRE;                  // blindée : le tir n'y prend RIEN
        // — VULNÉRABLE ×2 (la règle CHI6) : la fenêtre OUVERTE du cadre portant
        // DÉJÀ ×2 (hit()), on ne double PAS la punition — sinon c'est ELLE qui
        // paie le plein, RAW (le verrou du corps l'épargne).
        this.hit(this.openState === 2 ? dmg : dmg * CHI_RVEIL_MUL, 0, bx, true);
        // — PHASE ≥ 2 : sa HP se fissure ; une tête BRISÉE SORT du combat (son
        // armement et son attaque S'ÉTEINTENT, ses entrées se libèrent) — le
        // signal chiBrkI parle au label. L'HÉRITAGE des têtes brisées est MORT.
        if (this.phaseN >= 2 && h.hp > 0) {
          h.hp -= dmg;
          if (h.hp <= 0) {
            h.dead = true; this.chiBrkI = i + 1;
            this.chiArm[i] = 0; this.chiAtkH[i] = 0;   // plus rien ne mord sur la souche
            if (i === 0) this.chiRelCone(); else if (i === 2) this.chiRelBeam();
            // les TROIS têtes brisées AVANT le seuil : le cœur s'ouvre KICK —
            // la surprise de la conception, gagnée au combat (pas au chrono).
            let alive = 0;
            for (let k2 = 0; k2 < CHI_HEADS; k2++) if (!this.chi[k2].dead) alive++;
            if (alive === 0) { this.hp = Math.min(this.hp, this.maxHp * this.phaseAt[1]); this.book(); }
          }
        }
        return BSUB.CH_TETE;
      }
    }
    if (this.kind === 'tisserand') {
      const T = X11A.tiss;
      for (let i = 0; i < this.pylons.length + this.cocN.length; i++) {
        const p = i < this.pylons.length ? this.pylons[i] : this.cocN[i - this.pylons.length];
        if (!p.live || p.teleT > 0) continue; // abattu (ou en reforme annoncée) : il n'encaisse PLUS
        const dx = bx - p.x, dy = by - p.y;
        if (dx * dx + dy * dy < T.nodeR * T.nodeR) { // le nœud ENCAISSE le tir
          const r = this.nBite(p);
          return r === 2 ? BSUB.PYLON_KILL : BSUB.PYLON; // mordu / ABATTU — le jus se paie côté main
        }
      }
      return BSUB.NONE;
    }
    if (this.kind === 'hydre') {
      for (let i = 0; i < this.heads.length; i++) {
        const h = this.heads[i];
        if (!h.alive) continue; // HYD10 : plus de SUBMERGÉE — tout se mord
        const hbs = this.hydHeadBase(i); // H3D9 — la base de SA tête (socle 3D sous `hyd3d` · repli : sa place 2D)
        const dx = bx - hbs.x;           // HYD10 : la tête se mord À SA PLACE (oyd mort)…
        if (dx * dx + (by - hbs.y) * (by - hbs.y) < X11A.hydre.headR * X11A.hydre.headR) { // …H3D9 : son socle — la tête ENCAISSE
          // HYD4a : PLUS DE PV DE TÊTE — le dégât voyage AU CORPS (hit ; l'armure
          // BAL-A hors cabrage, le ×3 de la fenêtre plus haut dans hit). EXPOSÉE
          // pendant sa morsure (FRAPPE + TENUE) → ×2 en BONUS ET son tank se
          // remplit : stunF du MAX encaissés → ÉTOURDIE (3 s, SANS barre dorée).
          const exp = h.bitePh === 2 || h.bitePh === 3;
          const d = exp ? dmg * 2 : dmg;
          this.hit(d); // noteDamage/vitesse sont dedans — la mesure ENTEND l'Hydre
          if (exp) { h.bnk += d; this.hydStunCheck(h); }
          return BSUB.TETE; // le sang vert de l'Hydre — main.js paie son jus
        }
      }
      return BSUB.NONE;
    }
    if (this.kind === 'prisme') {
      const P = X11A.prisme;
      // ——— PRI1a : les jumeaux (ph. ≥ 2) ORBITENT — atteints, ils ÉCLATENT
      // en 2 orbes (le jus X11a vit : FAUX + recristallisation). Ils ne
      // BLOQUENT plus RIEN : les rayons sont morts — ils deviendront des
      // POINTS DE RÉFRACTION pour les faisceaux (étapes 2-3).
      if (this.phaseN >= 2) {
        for (let i = 0; i < 2; i++) {
          if (this.reflCd[i] > 0) continue; // EN ÉCLATS : ni disque
          const sa = this.satA + i * Math.PI;
          const sx = this.x + Math.cos(sa) * P.reflOff, sy = this.y + Math.sin(sa) * P.reflOff;
          const dx2 = bx - sx, dy2 = by - sy;
          if (dx2 * dx2 + dy2 * dy2 < P.reflR * P.reflR) { // le jumeau ÉCLATE
            this.reflCd[i] = P.respawnT;
            const a = Math.atan2(760 - sy, this.px - sx);
            orbeRequest(sx, sy, a - 0.3, this); // …annoncés, comme tout ici
            orbeRequest(sx, sy, a + 0.3, this);
            return BSUB.FAUX;
          }
        }
      }
      // ——— PRI1a : la SOMBRE, le renvoi CLAIR et LE VOILE sont MORTS — tout
      // tir mord la BOÎTE : armure BAL-A (×0,25) hors alignement, ×3
      // (OPEN_MUL) pendant l'ALIGNEMENT. C'est LA RÈGLE qui décide — plus la
      // géométrie des facettes. (BSUB.VOILE/REFLET/RAYBLOQ/FACETTE ne sont
      // plus RENDUS : les branches de main.js deviennent inertes.)
      return BSUB.NONE;
    }
    // BX8 — L'ÉCLIPSE n'a PLUS de sous-pièces : le soleil noir EST la cible,
    // TOUTE source y mord (le ×3 vit dans LA RÈGLE — tickEclipse pose
    // openState ; l'armure BAL-A retombe hors éclipse, jamais pendant).
    return BSUB.NONE; // c'est la boîte qui parle — pour elle comme pour toutes
  }

  /** T4 — LASER : idle (compte à rebours) → tele (LIGNE FINE 0,7 s) → fire.
   *  Le balayage part d'un côté tiré au sort : jamais la même leçon deux fois. */
  tickLaser(dt) {
    if (this.laserState === 'idle') {
      this.laserCd -= dt;
      if (this.laserCd <= 0) {
        this.laserState = 'tele';
        this.teleT = LASER_TELE;
        const base = Math.PI / 2; // vers le bas de l'écran (canvas : +y desc)
        this.laserA0 = base - 0.75 + Math.random() * 0.2; // ± ~43° : esquivable
        this.laserA1 = base + 0.75 - Math.random() * 0.2;
        if (Math.random() < 0.5) { const a = this.laserA0; this.laserA0 = this.laserA1; this.laserA1 = a; }
        logLaser('A', this.laserA0, this.laserA1); // X16m SONDE : l'annonce du secteur
        this.laserCd = Math.max(2.6, 4.2 - this.index * 0.3); // le prochain compte
      }
    } else if (this.laserState === 'tele') {
      this.teleT -= dt; // la ligne fine PULSE : c'est l'annonce, dodgeable
      if (this.teleT <= 0) { this.laserState = 'fire'; this.fireLaserT = LASER_FIRE; }
    } else { // fire : un RAYON de billes denses qui balaie le secteur annoncé
      this.fireLaserT -= dt;
      const f = 1 - Math.max(0, this.fireLaserT) / LASER_FIRE;
      this.laserA = this.laserA0 + (this.laserA1 - this.laserA0) * f;
      this.laserBeamT -= dt;
      if (this.laserBeamT <= 0) { this.laserBeamT = 0.05; this.pushShot(this.laserA, 430, this.accent, 5); logLaser('F', this.laserA); }
      if (this.fireLaserT <= 0) this.laserState = 'idle';
    }
  }

  /** T4 — SALVES VISÉES : une salve de 3 tirs écartés, braqués sur le vaisseau. */
  tickSalves(dt, px) {
    if (this.aimBurst > 0) { // salve en cours : une bille tous les 0,14 s
      this.aimGap -= dt;
      if (this.aimGap <= 0) {
        this.aimGap = 0.14;
        const a = Math.atan2(760 - this.y, px - this.x) + (Math.random() - 0.5) * 0.07;
        this.pushShot(a, 300, this.accent, 7); // plus GROSSES : la salve se lit
        if (--this.aimBurst === 0) this.aimT = Math.max(2.4, 3.6 - this.index * 0.25);
      }
    } else {
      this.aimT -= dt; // la salve suivante compte à rebours… (elle se prépare)
      if (this.aimT <= 0 && this.phase === 'fight') { this.aimBurst = 3; this.aimGap = 0; }
    }
  }

  fire(rate, px = W / 2) {
    const c = this.t.color; // la COQUE reste cuite — l'ACCENT porte les phases

    if (this.kind === 'monolith') {
      // Éventail de tirs vers le bas, plus large et rapide à chaque palier.
      const n = 3 + Math.min(4, this.index);
      const spread = 0.9; // amplitude totale en radians
      for (let i = 0; i < n; i++) {
        const a = Math.PI / 2 + (i - (n - 1) / 2) * (spread / Math.max(1, n - 1));
        this.pushShot(a, 215, c);
      }
      // T4 — phase 3 « RAGE » : l'éventail PART ENSEMBLE DU RAYON — le laser
      // se re-télégraphe aussitôt (fan + laser, comme promised).
      if (this.phaseN === 3 && this.laserOn() && this.laserState === 'idle' && this.laserCd > 1) {
        this.laserCd = Math.min(this.laserCd, 0.2);
      }
      this.attackT = Math.max(0.85, 1.7 - this.index * 0.12) / rate;
    } else if (this.kind === 'matriarcha') {
      // MAT1a — NETTOYÉ : plus de tirs génériques (la spirale de spores, l'anneau
      // doublé) — LA RÈGLE UNIQUE vit dans tickMatriarcha (L'ŒUF DORÉ) ; la
      // traînée de spores du vol nuptial vit LÀ aussi (c'est sa promenade).
      // L'horloge se TAIT : l'ancienne OFFRE est morte, la ruche PONDE.
      this.attackT = Infinity; // elle ne TIRE plus — fire() ne repart jamais pour elle
    } else if (this.isFinal) {
      // BX4 — L'ARCHITECTE, PHASES 1→3 : SES MURS portent l'affiche (tickArchi) ;
      // ici ses tirs. Ph.1 : l'éventail TOMBE DANS LE COULOIR tracé (+ le laser
      // permanent, X5b gardé) ; ph.2 : l'éventail s'ÉLARGIT au-dessus du
      // labyrinthe (+ les salves visées via salvesOn) ; ph.3 (la surprise) :
      // les bras en spirale de la Chimère — PENDANT que les plans fantômes
      // attaquent EN BLANC (archGhosts). L'éventail SEMÉ dans la spirale survit.
      const ph = this.phaseN;
      if (ph >= 3) {
        for (const off of [0, Math.PI]) this.pushShot(this.spiralA + off, 235, c, 6); // deux bras, comme la Chimère
        this.spiralA += 0.42;
        if (++this.archN % 6 === 0) { // l'éventail du Monolithe SEMÉ dans la spirale
          for (let i = 0; i < 7; i++) this.pushShot(Math.PI / 2 + (i - 3) * (0.9 / 6), 215, c);
        }
        this.attackT = 0.16 / rate; // la cadence de spirale : on danse entre les bras
      } else {
        const n = ph >= 2 ? 6 : 5; // l'éventail s'élargit quand le labyrinthe arrive
        const spread = 0.9;
        for (let i = 0; i < n; i++) {
          this.pushShot(Math.PI / 2 + (i - (n - 1) / 2) * (spread / Math.max(1, n - 1)), 215, c);
        }
        this.attackT = (ph >= 2 ? 1.3 : 1.6) / rate;
      }
    } else if (this.kind === 'tisserand') {
      // TIS1a — LES ANCIENS tirs génériques sont MORTS (l'éventail 'entrave',
      // l'orbe visée de P2 — tables CARRY/PHASE_LEARN vidées) : le Tisserand
      // vit de SA règle (le métier, LA CHUTE). TIS1b : SALVE DE SOIE et FILET
      // coulent dans tissAtk/tissZoneTick (gated par tissBusy()) ; le FIL
      // BALAYANT de P2 et l'ANNEAU du COCON de P3 viennent en TIS1c — en
      // attendant, l'horloge reste MUETTE (école du prisme/éclipse). Les FILS
      // de la toile ne sont PAS des dangers létaux : elle gêne (main.js).
      this.attackT = Math.max(1.6, 2.4 - this.index * 0.08) / rate;
    } else if (this.kind === 'hydre') {
      // HYD4a — L'HYDRE : triple éventail VISÉ du corps (les orbes PAR TÊTE
      // sont MORTES — elle vit de LA RÈGLE, tickHydra). Le cabrage ET sa
      // fenêtre garent déjà le tir (update — hydBusy) ; ici RIEN de neuf.
      const a0 = Math.atan2(760 - this.y, px - this.x);
      for (const o of [-0.24, 0, 0.24]) this.pushShot(a0 + o, 235, c);
      // X13c : chaque phase AJOUTE — elle ne remplace jamais. Ph.2 : la paire
      //large ; ph.3 : l'anneau radial par-dessus (les têtes crachent déjà).
      if (this.phaseN >= 2) for (const o of [-0.52, 0.52]) this.pushShot(a0 + o, 215, c);
      if (this.phaseN >= 3) for (let i = 0; i < 8; i++) this.pushShot((Math.PI * 2 * i) / 8 + this.spin, 160, c);
      this.attackT = Math.max(1.1, 2.0 - this.index * 0.08) / rate;
    } else if (this.kind === 'prisme') {
      // PRI1a — les anciennes attaques sont MORTES (l'anneau radial de 6,
      // l'orbe visée) : le PRISME vit de LA RÈGLE (l'alignement). SES trois
      // attaques (rayon réfracté, anneau d'éclats, laser spirale) arrivent
      // aux étapes 2-3 — en attendant l'horloge reste MUETTE (aucun tir).
      this.attackT = Math.max(1.6, 2.4 - this.index * 0.08) / rate;
    } else if (this.kind === 'eclipse') {
      // ECL1 — les ANCIENS tirs sont MORTS (paire braquée du JOUR, cône aveugle
      // de la NUIT, anneaux de l'éclipse totale) : l'Éclipse vit de SA règle
      // (SOLEIL↔LUNE + LA RÈGLE — tickEclipse). SES attaques arrivent aux
      // étapes 2-3 (garonnées par eclBusy()) ; en attendant l'horloge reste
      // MUETTE — aucun tir (école du prisme : le corps n'est qu'un socle).
      this.attackT = Math.max(1.6, 2.4 - this.index * 0.08) / rate;
    } else {
      // Chimère : deux jets en spirale continue — il faut danser entre les bras.
      // CHI1 : la SCISION est abandonnée — tous les jets partent du corps UNIQUE
      // (this.x, via pushShot), phase 3 comprise : plus rien ne dépend de splitL/R.
      for (const off of [0, Math.PI]) this.pushShot(this.spiralA + off, 235, c, 6);
      this.spiralA += 0.42;
      this.attackT = 0.16 / rate;
    }
  }

  pushShot(angle, speed, color, sz = 6, ox = 0, oy = -1, fx = '') {
    // BX4 : `oy` place le tir AU-DESSUS d'un autre point du monde (les tourelles
    // des murs, les plans fantômes) — sinon l'origine reste la bas du boss.
    // BAL-A : `fx` pose le TAG D'EFFET de l'attaque signature sur le tir (le
    // dessin porte alors un LISERÉ de la couleur de l'effet — projectiles.js).
    const b = makeBullet(this.x + ox, this.y + (oy < 0 ? this.t.h * 0.35 : oy), Math.sin(angle) * speed, color);
    b.vx = Math.cos(angle) * speed;
    b.w = sz;
    b.h = sz; // billes d'énergie : les anneaux radiaux retombent mieux ainsi
    b.owner = this; // X3b VAMPIRIQUE : le tireur se connaît lui-même
    if (fx) b.fx = fx; // remis à NU par init() — le POOL ne garde jamais un vieux fx
    this.shots.push(b);
  }

  draw(ctx) {
    const t = BOSS_TYPES[this.kind];
    const s = bossSprites(this.kind); // sprites cuits : zéro path, zéro blur ici
    const ebs = ereShip(this.kind);   // X18b : le pool RÉALISTE de la vague (ou null → néon)
    const art = bossBodyArt(this.kind); // BXA : le VISAGE CUIT de l'ère courante (ou null → coque géométrique)

    // ——— H3D1 : LE CŒUR À NU EN SPRITE PRÉ-RENDUE (drapeau `hyd3d`) ————————
    // PENDANT LE CABRAGE ET si la planche est chargée : le corps 2D, les
    // cous, les têtes et le cœur LAISSENT PLACE À la cellule animée (ci-dessous,
    // coordonnées MONDE) — H3D4 : `hydre-cabrage` en PROGRESSION pendant le
    // TÉLÉGRAPHE, puis `hydre-coeur` en BOUCLE pendant la fenêtre (openState 2).
    // H3D6 : ARMEMENT puis TIR du crachat = `hydre-crachat` en PROGRESSION
    // (0 → 7) — le reste du temps c'est la 2D.
    // H3D7 : ARMEMENT (hydBwSt 1) puis SOUFFLE (hydBwSt 2) du GROS SOUFFLE =
    // `hydre-souffle_arm` en PROGRESSION (0 → 12) puis `hydre-souffle_loop`
    // EN BOUCLE — le reste du temps c'est la 2D ; l'origine du cône EST
    // mouth0 de la frame courante (hydBwPut).
    // H3D8 : l'ANNONCE du nuage de gaz (hydGazSt 1) = `hydre-gaz` en
    // PROGRESSION (0 → 11) — le reste du temps c'est la 2D ; l'origine du
    // nuage RESTE le corps (pushRing — pas les gueules, HYD3D_GAZ).
    // Sinon : hyd3d faux → tous les gardes passent — RIEN ne change.
    // H3D2 : c'est hyd3F (animé en update()) qui pilote TOUT — hyF ∈ [0,1].
    // hyd3d = rendu 3D PLEIN : le corps générique TAIT (point 1 du brief).
    // hyA = l'alpha du corps 2D PENDANT le fondu (1 → 0 à l'ouverture, etc.).
    const hyd3dOn = HYD3D && this.kind === 'hydre' && (vfxReady('hydre-coeur') || vfxReady('hydre-repos')); // H3D9 — la 3D permanente tient sur le REPOS AUSSI
    const hyF = hyd3dOn ? this.hyd3F : 0;
    const hyd3d = hyF >= 1;
    const hyA = 1 - hyF;
    if (hyF > 0) this.drawHydra3D(ctx); // coordonnées MONDE — AVANT le translate du corps

    // UN SEUL save/restore pour la coque et le cœur : chaque rotation est
    // appliquée pour son drawImage puis DÉFAITE par la rotation inverse — le
    // restore final avale tout (pas de save/restore imbriqué par couche).
    ctx.save();
    ctx.translate(this.x, this.y);

    // BX1 — LA DA DU MONOLITHE : annonces au sol, piliers (phase 3) et RUNES.
    if (this.kind === 'monolith' && !art) this.drawMonolith(ctx); // coordonnées locales dès ici · BXA : avec le MUR en image, les runes se peignent AU-DESSUS (plus bas)
    // BX2 — LA DA DE LA MATRIARCHE : abdomen pulsant, membranes, annonces de
    // ponte et œufs AU SOL. Coordonnées locales aussi — les offset -this.x/-this.y
    // ramènent chaque point monde dans le repère du boss.
    if (this.kind === 'matriarcha') this.drawMatriarcha(ctx);
    // BX3 — LA DA DE LA CHIMÈRE : trois têtes et le CŒUR qui bat (CHI5 : la
    // crinière est morte — les cous CHI2 portent sa place). Coordonnées locales
    // aussi ; la coque cuite se dessine AU-DESSUS (les cous en ressortent — et
    // en phase 3 le CŒUR bat SEUL au centre).
    if (this.kind === 'chimere') this.drawChimere(ctx);
    // BX4 — LA DA DE L'ARCHITECTE : le quadrillé du plan, les MURS à la craie
    // (cotes de mesure et tourelles), l'annonce pointillée, LA MAIN qui dessine
    // et les plans fantômes. Coordonnées locales aussi — les offsets -this.x/
    // -this.y ramènent chaque point monde dans le repère du boss.
    if (this.kind === 'architecte') this.drawArchi(ctx);

    // X13c LE LISÉRÉ DE RAGE : mi-chrono, un anneau rouge PULSE autour de la
    // coque — l'énervement se lit SANS lire le chrono (et jamais de soin).
    if (this.enraged) {
      ctx.strokeStyle = '#ff3b3b';
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.45 + 0.3 * Math.sin(this.time * 8);
      ctx.beginPath();
      ctx.arc(0, 0, t.size * 0.62 + 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // X26 A3 — RAGE : sous le DERNIER seuil (15 %), la coque PULSE DE ROUGE —
    // la cadence ×1,4 se lit d'un regard ; le rouge bat avec sa pulsation.
    if (this.phaseN >= this.ragePhase && this.phase === 'fight') {
      ctx.globalAlpha = 0.1 + 0.07 * Math.sin(this.time * 6);
      ctx.fillStyle = '#ff3b3b';
      ctx.beginPath();
      ctx.arc(0, 0, t.size * 0.62 + 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // ——— X27 LES TRAITS DRESSÉS : teinte FURIE, anneaux GRAVITÉ, fantôme
    // TÉLÉPORTEUR, orbite ESCORTE. Que des traits nus et des BLITS de sprites
    // CUITs au prewarm — le « canvas run » reste à +0.
    if (this.furyN > 0) { // FURIE : le rouge CROÎT à chaque pièce détruite
      ctx.globalAlpha = Math.min(0.34, 0.11 * this.furyN);
      ctx.fillStyle = '#ff3b3b';
      ctx.beginPath();
      ctx.arc(0, 0, t.size * 0.62 + 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (this.trGRAV && this.gravState > 0) { // GRAVITÉ : des anneaux qui SE RESSERRENT vers le boss
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = this.gravState === 2 ? 2.4 : 1.5; // l'aspiration PLUS forte se lit
      for (let i = 0; i < 3; i++) { // trois anneaux décalés — la contraction se voit
        const ph = (this.time * (this.gravState === 2 ? 0.9 : 1.5) + i / 3) % 1;
        ctx.globalAlpha = (this.gravState === 2 ? 0.45 : 0.3) * (0.2 + 0.8 * ph);
        ctx.beginPath();
        ctx.arc(0, 0, 250 * (1 - ph) + t.size * 0.45, 0, Math.PI * 2); // de 250 px vers la coque
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (this.trTP && this.ghostT > 0) { // TÉLÉPORTEUR : le fantôme ANNONCE la destination
      const gsp = bossSprites(this.kind); // la coque CUITe — UN blit translucide
      ctx.globalAlpha = 0.28 + 0.14 * Math.sin(this.time * 18); // il PULSE : c'est un fantôme
      ctx.drawImage(bossBlit(ctx, gsp.outer.img, gsp.outer.S, this.kind + ':o', 'n'), this.tx - this.x - gsp.outer.S / 2, -gsp.outer.S / 2, gsp.outer.S, gsp.outer.S);
      ctx.globalAlpha = 1;
    }
    if (this.trESC && this.phase === 'fight') { // ESCORTE : la piste de l'orbite + les escorteurs VIVANTS
      ctx.globalAlpha = 0.13; // faint mais lisible — le rayon de 95 px s'annonce
      ctx.strokeStyle = '#7ab8ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, BTR.ESC_R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      const ea = escArt(); // CUIT au prewarm — un drawImage par escorteur
      for (let i = 0; i < this.bEsc.length; i++) {
        const s2 = this.bEsc[i];
        if (!s2.alive) continue; // le mort se RECKET 8 s plus tard — rien à dessiner
        const ox = s2.x - this.x, oy = s2.y - this.y;
        if (s2.flash > 0) { // flash au coup — même école que les pièces
          ctx.globalAlpha = 0.8;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ox, oy, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        ctx.drawImage(bossBlit(ctx, ea.img, ea.S, this.kind + ':esc', 'n'), ox - ea.S / 2, oy - ea.S / 2, ea.S, ea.S);
      }
    }

    // ——— BX5 LE TISSERAND : la TOILE DU MÉTIER. Les fils se lisent comme un
    // terrain (traverser = combo cassé + ralenti — main.js) ; les NŒUDS montrent
    // leurs morsures, et leur RETOUR s'annonce en pointillés pulsés.
    if (this.kind === 'tisserand') {
      const P = this.pylons;
      ctx.strokeStyle = '#d9e2e8'; // la soie ARGENTÉE (BOSS_DA.tisserand, pal[0])
      ctx.lineWidth = 1.4;
      for (let i = 0; i < X11A.tiss.fils.length; i++) {
        const a = P[X11A.tiss.fils[i][0]], b2 = P[X11A.tiss.fils[i][1]];
        if (!a.live || !b2.live) continue; // nœud abattu : SON fil est ROMPU
        ctx.globalAlpha = 0.3 + Math.sin(this.time * 3 + i * 1.7) * 0.12;
        ctx.beginPath();
        ctx.moveTo(a.x - this.x, a.y - this.y);
        ctx.lineTo(b2.x - this.x, b2.y - this.y);
        ctx.stroke();
      }
      // TIS2 — LES NŒUDS EN SPRITES (école MAT2) : `silk-node` VIT au centre
      // (ADDITIF, BOUCLE ~8 img/s DÉCALÉE par nœud, ≈ 2,4 × nodeR) et
      // `silk-node-cut` REMPLACE la croix grise ; les FORMES restent le REPLI
      // tant que la planche n'est pas chargée. Zéro allocation ; HYD7 partout.
      const NODE_S = vfxReady('silk-node') ? vfxImg('silk-node') : null;
      const CUT_S = vfxReady('silk-node-cut') ? vfxImg('silk-node-cut') : null;
      for (let i = 0; i < P.length; i++) { // les NŒUDS : obélisques de soie
        const p = P[i];
        const rx = p.x - this.x, ry = p.y - this.y;
        if (!p.live) { // — nœud COUPÉ : TIS2 `silk-node-cut` (NON additif, à la
          // MÊME taille que le nœud vivant — la soie ROMPUE est MATTE) ; la
          // croix grise DISCRÈTE (TIS1a) n'est plus que le REPLI.
          if (CUT_S) {
            const cs = X11A.tiss.nodeR * 2.4; // la MÊME taille que le nœud vivant
            ctx.globalAlpha = 1;              // pleine force — NON additif : la soie est Morte
            ctx.drawImage(CUT_S, 0, 0, 64, 64, rx - cs / 2, ry - cs / 2, cs, cs);
          } else {                            // REPLI : la croix grise DISCRÈTE (TIS1a)
            ctx.globalAlpha = 0.3;
            ctx.strokeStyle = '#9aa4ad'; // un gris discret — la soie est ROMPUE
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(rx - 6, ry - 6); ctx.lineTo(rx + 6, ry + 6);
            ctx.moveTo(rx + 6, ry - 6); ctx.lineTo(rx - 6, ry + 6);
            ctx.stroke();
          }
          // …et le retour ANNONCÉ : losange pointillé qui PULSE (BX5 — gardé)
          if (p.teleT > 0) {
            ctx.globalAlpha = 0.35 + 0.25 * Math.sin(this.time * 12);
            ctx.strokeStyle = '#9df0b8'; // le vert phosphorescent (pal[1])
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 5]);
            ctx.beginPath();
            ctx.moveTo(rx, ry - 18); ctx.lineTo(rx + 9, ry);
            ctx.lineTo(rx, ry + 18); ctx.lineTo(rx - 9, ry);
            ctx.closePath(); ctx.stroke();
            ctx.setLineDash([]);
          }
          continue;
        }
        // ——— TIS2 : LE NŒUD VIVANT EN SPRITE `silk-node` — ADDITIF, centré sur
        // le nœud, ≈ 2,4 × nodeR, BOUCLE ~8 img/s avec un DÉCALAGE DE PHASE par
        // nœud (école MAT2). Sa vie SE LIT à la jauge-arc PAR-DESSUS (TIS1a) ;
        // au coup il FLASHE BLANC : un 2ᵉ passage 'lighter' À ALPHA
        // SUPPLÉMENTAIRE par-dessus (école MAT2 — le halo de l'orbe). Le losange
        // fissuré est le REPLI tant que la planche n'est pas chargée.
        if (NODE_S) {
          const ns = X11A.tiss.nodeR * 2.4;            // ≈ 2,4 × le rayon du nœud
          const nf = ((this.time * 8 + i) % 6) | 0;    // BOUCLE ~8 img/s — décalée par nœud
          ctx.save();                                  // HYD7 : PAIR — aucun return entre les deux
          ctx.globalCompositeOperation = 'lighter';   // ADDITIF — la soie VIT
          ctx.globalAlpha = 1;                         // pleine force (la vie se LIT à la jauge)
          ctx.drawImage(NODE_S, nf * 64, 0, 64, 64, rx - ns / 2, ry - ns / 2, ns, ns);
          if (p.flash > 0) {                           // LE FLASH BLANC AU COUP — le passage…
            ctx.globalAlpha = 0.9;                     // …SUPPLÉMENTAIRE en 'lighter' (école MAT2)
            ctx.drawImage(NODE_S, nf * 64, 0, 64, 64, rx - ns / 2, ry - ns / 2, ns, ns);
          }
          ctx.restore();                               // composite + alpha ENSEMBLE — zéro allocation
        } else {                                       // REPLI : le losange d'obélisque…
          ctx.globalAlpha = p.flash > 0 ? 1 : 0.45 + (p.hp / X11A.tiss.nodeHp) * 0.55;
          ctx.strokeStyle = p.flash > 0 ? '#ffffff' : '#9df0b8';
          ctx.lineWidth = 2;
          ctx.beginPath();                             // …la forme suffit — sa vie SE VOIT (fissures)
          ctx.moveTo(rx, ry - 18);
          ctx.lineTo(rx + 9, ry);
          ctx.lineTo(rx, ry + 18);
          ctx.lineTo(rx - 9, ry);
          ctx.closePath();
          if (p.hp < X11A.tiss.nodeHp) {               // les FISSURES des morsures
            ctx.moveTo(rx - 5, ry - 7); ctx.lineTo(rx + 4, ry + 2);
            if (p.hp <= X11A.tiss.nodeHp - 2) { ctx.moveTo(rx + 5, ry - 4); ctx.lineTo(rx - 3, ry + 8); }
          }
          ctx.stroke();
        }
        // ——— TIS1a/TIS2 : LA JAUGE DU NŒUD VIVANT — un arc VERT de 3 px AUTOUR
        // (PAR-DESSUS du sprite), qui se vide morsure après morsure (4 coups)
        // et PULSE doucement (la respiration du vivant). Touché, il FLASHE BLANC
        // avec sa jauge (le champ `flash` existe — nBite le pose). Coordonnées
        // LOCALES (rx, ry) — la jauge se pose À NU (HYD7 : le pair save/restore
        // du sprite TIS2 est déjà FERMÉ AU-DESSUS).
        const frac = Math.max(0, p.hp / X11A.tiss.nodeHp);
        ctx.globalAlpha = p.flash > 0 ? 1 : 0.5 + Math.sin(this.time * 2.4 + i * 2.1) * 0.2;
        ctx.strokeStyle = p.flash > 0 ? '#ffffff' : '#5cffb0'; // le vert SOIE (BOSS_TYPES)
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(rx, ry, X11A.tiss.nodeR + 6, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // ——— TIS1b : LA SALVE DE SOIE et l'ANNONCE du FILET AU DESSIN (MÊMES
    // coordonnées LOCALES — origine le corps, comme tout ce bloc). LA SALVE :
    // des traits de soie VERT-SOIE (12 px) avec leur TRAÎNÉE verte ; LE FILET :
    // son cercle POINTILLÉ pulsé — la place est FIGÉE (il ne suit PAS le
    // joueur). Zéro allocation ; pas de save/restore ici (HYD7 — aucun return).
    if (this.kind === 'tisserand') {
      for (let k = 0; k < this.tissSilk.length; k++) { const b = this.tissSilk[k];
        if (!b || b.dead) continue;                          // mort (ou recyclé) : rien
        const kx = b.x - this.x, ky = b.y - this.y;
        const vl = Math.sqrt(b.vx * b.vx + b.vy * b.vy) || 1; // l'unité de SA vitesse…
        const ux = b.vx / vl, uy = b.vy / vl;                // …et son SENS de vol
        ctx.strokeStyle = TIS_COL;                           // TIS7 — le fil : VERT-SOIE (comme les fils de la toile, plus de blanc-verd pâle)…
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = 0.95;
        ctx.beginPath();                                     // …un trait de 12 px…
        ctx.moveTo(kx - ux * 6, ky - uy * 6);
        ctx.lineTo(kx + ux * 6, ky + uy * 6);
        ctx.stroke();
        ctx.strokeStyle = TIS_COL;                           // …et sa TRAÎNÉE verte…
        ctx.lineWidth = 1.2;
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.moveTo(kx - ux * 26, ky - uy * 26);
        ctx.lineTo(kx - ux * 10, ky - uy * 10);
        ctx.stroke();
      }
      if (this.tissFilSt === 1) {                            // l'ANNONCE du filet : cercle POINTILLÉ…
        const px2 = this.tissFilX - this.x, py2 = this.tissFilY - this.y;
        ctx.globalAlpha = 0.4 + 0.25 * Math.sin(this.time * 12); // …QUI PULSE…
        ctx.strokeStyle = TIS_COL;                           // …vert soie — la place est FIGÉE…
        ctx.lineWidth = 1.6;                                 // …(il ne suit PAS le joueur)
        ctx.setLineDash([5, 7]);
        ctx.beginPath(); ctx.arc(px2, py2, TIS_WEB_R, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // ——— TIS1b : LES TOILES au sol du FILET (mêmes coordonnées LOCALES). Le
    // KIT D'EFFETS si sa planche est cuite : `web-pool` NON additif, frame qui
    // BOUCLE avec un décalage par toile (école CHI7 — la flaque de poison le
    // dit). REPLI : LA TOILE RADIALE en formes — 8 rayons + 3 cercles, trait
    // 1,5 px, alpha 0,5. La fin de vie FOND (école CHI7). Zéro allocation ;
    // save/restore JAMAIS croisés par un return (HYD7).
    if (this.kind === 'tisserand') {
      const webImg = vfxReady('web-pool') ? vfxImg('web-pool') : null;
      for (let k = 0; k < this.tissWeb.length; k++) { const f = this.tissWeb[k];
        if (!f.on) continue;
        const wx = f.x - this.x, wy = f.y - this.y;
        const life = Math.min(1, f.t / 0.5);                 // la fin de vie FOND (école CHI7)
        if (webImg) {                                        // ——— LA TOILE EN SPRITE…
          const sc = (2 * TIS_WEB_R) / 128;                  // cellule 128 → diamètre de la zone
          const fr = ((this.time * 6 + k) % 6) | 0;          // frame qui BOUCLE — décalée par toile
          ctx.save();
          ctx.translate(wx, wy); ctx.scale(sc, sc);          // pivot (64, 64) = centre de la zone
          ctx.globalAlpha = 0.5 * life;                      // PAS additif — la soie est MATTE au sol
          ctx.drawImage(webImg, fr * 128, 0, 128, 128, -64, -64, 128, 128);
          ctx.restore(); // alpha ENSEMBLE — zéro allocation par image (HYD7)
        } else {                                             // REPLI : la TOILE RADIALE…
          ctx.strokeStyle = '#9df0b8';                       // …le vert phosphorescent du métier…
          ctx.lineWidth = 1.5;                               // …trait FIN…
          ctx.globalAlpha = 0.5 * life;                      // …alpha 0,5 — lisible, pas envahissante
          for (let a = 0; a < 8; a++) {                      // 8 RAYONS…
            const an = (a / 8) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(wx, wy);
            ctx.lineTo(wx + Math.cos(an) * TIS_WEB_R, wy + Math.sin(an) * TIS_WEB_R);
            ctx.stroke();
          }
          for (let c2 = 1; c2 <= 3; c2++) {                  // …et 3 CERCLES…
            ctx.beginPath();
            ctx.arc(wx, wy, (TIS_WEB_R * c2) / 4, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;                                   // le bloc RESPIRE (l'école du voisin)
    }

    // ——— TIS1c : LE FIL BALAYANT (P2) AU DESSIN. L'ANNONCE : le fil qui va
    // balayer s'illumine BLANC et PULSE (entre ses DEUX nœuds VIVANTS). TIS3 :
    // MOINS DE 2 NŒUDS VIVANTS → FIL FANTÔME — l'annonce se fait en POINTILLÉS
    // GRIS, puis LE BALAYAGE S'ILLUMINE (mêmes passes — il ne mord PAS moins).
    // Le BALAYAGE : LA MÊME entrée 'beam' que sa morsure, en TROIS PASSES
    // 'lighter' (école drawEclCrown) : LE LARGE halo VERT (alpha 0,25) · le
    // vert '#5cffb0' moyen · LE CŒUR BLANC NET 3 px. Coordonnées LOCALES ;
    // save/restore JAMAIS croisés par un return (HYD7). Zéro allocation.
    if (this.kind === 'tisserand' && this.tisSwSt !== 0) {
      const a = this.pylons[this.tisSwA], b2 = this.pylons[this.tisSwB];
      if (a && b2) {
        const ax = a.x - this.x, ay = a.y - this.y;          // coordonnées LOCALES des DEUX ANCRES…
        if (this.tisSwSt === 1 && this.tisSwGhost) {         // ——— L'ANNONCE FANTÔME (TIS3) : le fil qui…
          ctx.strokeStyle = '#9aa4ad';                       //   VA balayer est POINTILLÉ GRIS (la soie…
          ctx.lineWidth = 2;                                 //   ROMPUE — école TIS1a), et il PULSE…
          ctx.setLineDash([5, 7]);                           //   (les nœuds coupés ne le bloquent PLUS)
          ctx.globalAlpha = 0.3 + 0.18 * Math.sin(this.time * 16);
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(b2.x - this.x, b2.y - this.y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        } else if (this.tisSwSt === 1) {                     // ——— L'ANNONCE : BLANC qui PULSE…
          ctx.strokeStyle = '#ffffff';                       //   …le fil qui VA balayer
          ctx.lineWidth = 2.4;
          ctx.globalAlpha = 0.5 + 0.4 * Math.sin(this.time * 16);
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(b2.x - this.x, b2.y - this.y);
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (this.tisSwSt === 2 && this.tisSwI >= 0) { // ——— LE BALAYAGE : la 'beam'…
          const d = this.dangers[this.tisSwI];               //   …EN TROIS PASSES 'lighter'…
          if (d && d.on) {                                   //   …LU DE LA MÊME entrée que sa morsure
            const x0 = d.x0 - this.x, y0 = d.y0 - this.y;
            const x1 = d.x1 - this.x, y1 = d.y1 - this.y;
            ctx.save();                                      // composite + alpha restaurés ICI (HYD7)
            ctx.globalCompositeOperation = 'lighter';        // — PASSE 1 : LE LARGE halo VERT…
            ctx.strokeStyle = TIS_COL;
            ctx.globalAlpha = 0.25;
            ctx.lineWidth = TIS_SW_W * 2.4;
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
            ctx.globalAlpha = 0.6;                           // — PASSE 2 : LE MOYEN trait de soie…
            ctx.lineWidth = TIS_SW_W * 0.7;
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
            ctx.globalAlpha = 0.95;                          // — PASSE 3 : LE CŒUR BLANC NET…
            ctx.strokeStyle = '#ffffff';                     //   (il SE LIT de loin — école ECL3)
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
            ctx.restore();
          }
        }
      }
    }

    // ——— TIS1c : L'ANNEAU DU COCON (P3) AU DESSIN. L'ANNONCE : cercle
    // POINTILLÉ pulsé (le mur qui VIENT). L'ANNEAU LÉTAL : LA MÊME entrée
    // 'ring' que sa morsure, TROIS PASSES 'lighter' (halo VERT · vert '#5cffb0'
    // · CŒUR BLANC net) — le mur SE LIT comme un fil balayant. HYD7 respecté ;
    // coordonnées LOCALES. Zéro allocation (que des arcs).
    if (this.kind === 'tisserand' && this.cocOn) {
      const ccx = W / 2 - this.x, ccy = H * 0.45 - this.y;   // le centre du cocon — LOCAL…
      if (this.cocAnnT > 0) {                                // ——— L'ANNONCE : POINTILLÉ qui PULSE…
        ctx.globalAlpha = 0.4 + 0.25 * Math.sin(this.time * 12);
        ctx.strokeStyle = TIS_COL;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 7]);
        ctx.beginPath(); ctx.arc(ccx, ccy, this.cocR + TIS_COC_W, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;                                 // …sur le rayon COURANT (il se resserre)
      } else if (this.cocRingI >= 0) {                       // ——— L'ANNEAU : TROIS PASSES…
        const d = this.dangers[this.cocRingI];               //   …'lighter' comme le fil…
        if (d && d.on) {                                     //   …MÊME entrée que sa morsure
          const rx = d.x - this.x, ry = d.y - this.y;        //   …coordonnées LOCALES
          ctx.save();                                        // composite + alpha restaurés ICI (HYD7)
          ctx.globalCompositeOperation = 'lighter';          // — PASSE 1 : LE LARGE halo VERT…
          ctx.strokeStyle = TIS_COL;
          ctx.globalAlpha = 0.25;
          ctx.lineWidth = TIS_COC_W * 1.6;
          ctx.beginPath(); ctx.arc(rx, ry, d.r, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 0.6;                             // — PASSE 2 : LE MOYEN trait de soie…
          ctx.lineWidth = TIS_COC_W * 0.5;
          ctx.beginPath(); ctx.arc(rx, ry, d.r, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 0.95;                            // — PASSE 3 : LE CŒUR BLANC NET…
          ctx.strokeStyle = '#ffffff';                       //   (le cœur qui tranche — école ECL3)
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(rx, ry, d.r, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }
    }

    // X3b BOUCLIER du boss : la bulle pâle — MÊME lecture que les ennemis
    // (pleine tant qu'elle tient, POINTILLÉE pendant la recharge). Sous tout.
    if (this.aBouclier && this.shieldMax > 0) {
      const full = this.shieldHp >= this.shieldMax;
      ctx.strokeStyle = '#9fd7ff'; // la couleur Cuite de l'affixe BOUCLIER
      ctx.globalAlpha = full ? 0.5 : 0.28;
      ctx.lineWidth = 2;
      if (!full) ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, t.size * 0.62 + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // ——— T4 : LE LASER — télégraphe (lignes fines qui PULSENT) puis rayon.
    // Dessiné SOUS la coque : le boss reste la silhouette lisible.
    if (this.laserState === 'tele') { // X10a : la ZONE S'ALLUME — le secteur
      // annoncé se REMPLIT (le dodge se lit d'un regard), puis les DEUX bords
      // du secteur se marquent en lignes fines qui PULSENT.
      const tw = 0.55 + Math.sin(this.time * 22) * 0.4; // pulsation d'alerte
      ctx.globalAlpha = Math.max(0.1, tw * 0.24); // la zone : un voile d'accent…
      ctx.fillStyle = this.accent;
      // X16m — LE SECTEUR ENTRE MIN ET MAX : tickLaser ÉCHANGE laserA0/A1 une
      // fois sur deux (le balayage part d'un côté au hasard) ; un arc horaire
      // de A0 > A1 fait le GRAND tour — la zone allumée était l'INVERSE de
      // celle qui sera balayée. Le sens du balayage ne change rien à la zone.
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, LASER_LEN, Math.min(this.laserA0, this.laserA1), Math.max(this.laserA0, this.laserA1));
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = Math.max(0.15, tw); // …puis les deux bords qui claquent
      ctx.strokeStyle = this.accent;
      ctx.lineWidth = 2;
      for (const a of [this.laserA0, this.laserA1]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * LASER_LEN, Math.sin(a) * LASER_LEN);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (this.laserState === 'fire') { // la bande cuite, ancrée au cœur
      const lm = bakeLaser(this.accent); // déjà cuite au prewarm — jamais ici
      const len = Math.min(LASER_LEN, (H - this.y + 40) / Math.max(0.35, Math.sin(this.laserA)));
      ctx.save();
      ctx.rotate(this.laserA - Math.PI / 2); // l'ancre haut-centre suit l'angle
      ctx.globalAlpha = 0.9;
      ctx.drawImage(lm.img, -lm.w / 2, 6, lm.w, len);
      ctx.restore();
    }

    // Coque : drawImage tourné — les rotations d'origine sont préservées.
    // CHI1 : la SCISION de la Chimère est ABANDONNÉE (BX3 « il ne reste que le
    // CŒUR ») — le corps se dessine UNE SEULE FOIS, ancré sur this.x/this.y.
    const o = s.outer;
    ctx.save();
    if (art) {
      // ——— BXA : LE VRAI VISAGE DESSINÉ (déclinaison de l'ère CUIT —
      // néon nue · holo chromatique · réel avec son ombre portée). Les
      // mécaniques BX1-BX8 se peignent PAR-DESSUS, comme les coques.
      if (this.kind === 'monolith') { // MONO1a — LE MUR EST UNE IMAGE À HAUTEUR FIXE : boss-monolith-mur.png (1024 × 328, cinq alvéoles VIDES), son bord bas COLLÉ à monoBandY — plus d'étirement vertical ; la hauteur ne bouge JAMAIS, seule sa position descend (main.js) · MONO3 : l'ÉCRASEMENT lui ajoute monoCOff (recul −40 … plongée +160) et l'écrasement vertical monoCSq (×0,92 pendant l'anticipation) — ancré sur son HAUT
        const wallBot = (this.monoBandY || MONO_WALL_H) + this.monoCOff; // y monde du bord DESSINÉ
        const wallH = MONO_WALL_H * this.monoCSq;  // la hauteur ÉCRASÉE
        const wallTop = wallBot - wallH;           // y monde du HAUT du mur
        const dx = -this.x, dy = wallTop - this.y; // coordonnées locales (comme le code actuel)
        const murImg = monoMurArt(); // ART1 : LE MUR DE L'ÈRE (repli : l'ancien)
        if (murImg.complete && murImg.naturalWidth) { // l'image est chargée : le VRAI mur
          if (wallTop > 0) { const era = bossEraOf(); ctx.fillStyle = era === 'neon' ? '#2a1050' : era === 'holo' ? '#123a5c' : era === 'metal' ? '#2a2433' : '#1c1822'; ctx.fillRect(dx, -this.y, W, wallTop); } // MONO2 : le plein au-dessus du mur prend la couleur du HAUT de l'image de l'ère courante (même lecture d'ère que les images — bossEraOf) — plus de gris #1a1e26 · aucun vide
          ctx.drawImage(murImg, 0, 0, murImg.naturalWidth, murImg.naturalHeight, dx, dy, W, wallH); // x de 0 à W · hauteur ÉCRASÉE
          if (this.flash > 0) { // LE FLASH DE DÉGÂTS : teinte blanche — un SECOND dessin en 'lighter', alpha plafonné à 0,35
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.min(0.35, (this.flash / 0.09) * 0.35);
            ctx.drawImage(murImg, 0, 0, murImg.naturalWidth, murImg.naturalHeight, dx, dy, W, wallH);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 1;
          }
          if (this.invulnT > 0 || this.phase !== 'fight') { // JAMAIS INVISIBLE : l'invulnérabilité (phase, entrée) se LIT par un voile blanc — le mur RESTE dessiné
            ctx.globalAlpha = 0.25;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(dx, dy, W, wallH);
            ctx.globalAlpha = 1;
          }
        } else { // — image pas encore chargée : l'ANCIEN mur étiré (repli BXAc)
          const h = Math.max(10, wallBot); // hauteur du mur = son bord bas (monoCOff compris)
          ctx.drawImage(art.cv, art.pad * B_ART_K, art.pad * B_ART_K, art.bw * B_ART_K, art.bh * B_ART_K, // source : LE CORPS de l'image cuit (les marges hors)
            -this.x, -this.y, W, h); // dest : x de 0 à W · y de 0 au bord bas
        }
      } else {
        const br = Math.sin(this.spin) * 0.05; // le corps RESPIRE — même oscillation que l'Hydre ; l'image reste DROITE
        const hfa = this.kind === 'hydre' ? hyA : 1; // H3D2 — en fondu, l'image du corps (et ses tourelles) S'EFFACE
        ctx.rotate(br);
        const ax = -(art.bw / 2 + art.pad), ay = -(art.bh / 2 + art.pad);
        ctx.globalAlpha = hfa;
        ctx.drawImage(art.cv, ax, ay, art.w, art.h);
        if (this.flash > 0) { // LE FLASH DE DÉGÂTS : teinte blanche — un SECOND dessin en 'lighter', faible alpha
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(0.45, (this.flash / 0.09) * 0.35) * hfa;
          ctx.drawImage(art.cv, ax, ay, art.w, art.h);
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 1;
        } else if (hfa !== 1) ctx.globalAlpha = 1; // H3D2 — le fondu a posé l'alpha : il RETOMBE à 1
        ctx.rotate(-br); // → 0 : le monde se redresse comme partout ici
      }
    } else if (ebs) {
      // X18b — LE BOSS RÉALISTE : l'image Cuite de la vague, UNE pièce — le
      // corps est ENTIER (CHI1 : plus de scission). Un blit, zéro path.
      // X16k — LE GEL DISCRET : la teinte bleu glacier PROPORTIONNELLE à la
      // jauge (paliers CUITS du pool, 6/12/18 %) — il tire PENDANT, il se lit.
      const ft = frostTier(this.frost);
      const gel = ft === 3 ? ebs.f3 : ft === 2 ? ebs.f2 : ft === 1 ? ebs.f1 : null;
      ctx.drawImage(bossBlit(ctx, gel ?? ebs.n, ebs.S, this.kind + ':e' + ft, (ebs.key || '') + '|' + ft), -ebs.S / 2, -ebs.S / 2, ebs.S, ebs.S);
    } else if (t.shape === 'double-triangle') {
      // Chimère : deux triangles en contre-rotation (chemin florentin mouvant).
      ctx.rotate(this.spin); //             → +spin
      ctx.drawImage(bossBlit(ctx, o.img, o.S, this.kind + ':o', 'n'), -o.S / 2, -o.S / 2, o.S, o.S);
      ctx.rotate(Math.PI - this.spin * 2); // → −spin + π : la contre-rotation
      ctx.drawImage(bossBlit(ctx, o.img, o.S, this.kind + ':o', 'n'), -o.S / 2, -o.S / 2, o.S, o.S);
      ctx.rotate(this.spin - Math.PI); //    → 0 : le cœur se dessine droit
    } else if (t.shape === 'hydre') {
      // X11a — L'HYDRE : le corps RESPIRE (OSCILLATION minuscule) ; les
      // têtes sont dessinées APRÈS la boucle (barres de vie et plaies
      // vivent avec elles — l'information vit au même endroit).
      // H3D1 : sous le drapeau PENDANT la fenêtre, c'est LE SPRITE 3D qui
      // tient (drawHydra3D) — le corps 2D ne se dessine PAS. H3D2 : pendant
      // LE FONDU il se dessine ENCORE, en alpha hyA — jamais de saut brutal.
      if (hyA > 0) {
        const br = Math.sin(this.spin) * 0.05;
        ctx.rotate(br);
        ctx.globalAlpha = hyA;
        ctx.drawImage(bossBlit(ctx, o.img, o.S, this.kind + ':o', 'n'), -o.S / 2, -o.S / 2, o.S, o.S);
        ctx.globalAlpha = 1;
        ctx.rotate(-br); // → 0 : le monde se redresse comme partout ici
      }
    } else if (t.shape === 'eclipse') {
      // ECL1 — LE SOLEIL NOIR : la couronne d'or AUTOUR du disque sombre,
      // CENTRÉS ; le corps reste en images d'ère (boss-eclipse-*). La teinte
      // SOLEIL/LUNE, l'anneau d'inversion, le disque d'éclipse et la
      // couronne pulsée vivent dans drawEclipseFX (ci-dessous).
      const oi = s.outer, ni = s.inner; // cuits au prewarm — jamais un path ici
      ctx.drawImage(bossBlit(ctx, oi.img, oi.S, this.kind + ':o', 'n'), -oi.S / 2, -oi.S / 2, oi.S, oi.S);
      ctx.drawImage(bossBlit(ctx, ni.img, ni.S, this.kind + ':i', 'n'), -ni.S / 2, -ni.S / 2, ni.S, ni.S);
    } else if (t.shape === 'architecte') {
      // BX4 — LE PLAN D'ARCHITECTE : l'équerre (carré), l'anneau du compas
      // et les triangles en contre-rotations — que des drawImage tournés.
      // Le compte des rotate se ANNULE (→ 0) comme partout ici.
      ctx.rotate(this.spin); //              → +spin : l'octogone, coque extérieure
      ctx.drawImage(bossBlit(ctx, o.img, o.S, this.kind + ':o', 'n'), -o.S / 2, -o.S / 2, o.S, o.S);
      ctx.rotate(-this.spin * 2.4); //       → −1,4·spin : l'anneau, à l'envers
      ctx.drawImage(bossBlit(ctx, s.ring.img, s.ring.S, this.kind + ':r', 'n'), -s.ring.S / 2, -s.ring.S / 2, s.ring.S, s.ring.S);
      ctx.rotate(this.spin * 1.4); //        → 0 : le monde se redresse…
      ctx.rotate(this.spin); //              → +spin : les triangles (la Chimère, deux fois)
      ctx.drawImage(bossBlit(ctx, s.tri.img, s.tri.S, this.kind + ':t', 'n'), -s.tri.S / 2, -s.tri.S / 2, s.tri.S, s.tri.S);
      ctx.rotate(Math.PI - this.spin * 2); // → π−spin : la contre-rotation
      ctx.drawImage(bossBlit(ctx, s.tri.img, s.tri.S, this.kind + ':t', 'n'), -s.tri.S / 2, -s.tri.S / 2, s.tri.S, s.tri.S);
      ctx.rotate(this.spin - Math.PI); //    → 0 : le cœur se dessine droit
    } else {
      ctx.rotate(this.spin); //             → +spin : coque extérieure
      ctx.drawImage(bossBlit(ctx, o.img, o.S, this.kind + ':o', 'n'), -o.S / 2, -o.S / 2, o.S, o.S);
      ctx.rotate(-this.spin * 2.6); //      → −1,6·spin : le noyau tourne à l'envers
      const n = s.inner; // polygone plus petit en contre-rotation
      ctx.drawImage(n.img, -n.S / 2, -n.S / 2, n.S, n.S);
      ctx.rotate(this.spin * 1.6); //       → 0 : retour à l'orientation du monde
    }
    ctx.restore(); // corps ENTIER : UNE seule paire save/restore (CHI1)

    // MONO1a — SANS coque géométrique : les annonces au sol, LA FISSURE et LES
    // RUNES du Monolithe se peignent AU-DESSUS du MUR en image.
    if (this.kind === 'monolith' && art) this.drawMonolith(ctx);

    // —— MONO3 : LES ONDES CIRCULAIRES (pushRing) — pointillés pulsés pendant
    // l'annonce, puis l'anneau lumineux ('lighter', bord avant brillant).
    // Coordonnées locales comme tout ici · GENÉRIQUE : dormant sans onde active.
    this.drawBossRings(ctx);

    // ——— X11a : LES SOUS-PIÈCES DES NOUVEAUX MODÈLES (au-dessus des coques,
    // sous le cœur). Que des traits et des blits — la géométrie vit dans X11A.
    // X16m : DESSINÉES SOUS LE RÉALISTE AUSSI — l'image Cuite ne PORTAIT PAS
    // les têtes de l'Hydre (ni leurs barres, plaies, points cautérisés), les
    // pattes/ŒIL du Tisserand ni les faux reflets du Prisme : le combat se
    // jouait à l'aveugle (« l'Hydre quasi invincible »). Tout se VOIT.
    if (this.kind === 'tisserand') this.drawWeave(ctx);
    else if (this.kind === 'hydre' && hyA > 0) { ctx.globalAlpha = hyA; this.drawHydra(ctx, s); ctx.globalAlpha = 1; } // H3D2 : cous + têtes en FONDU (hyA) sous le drapeau ; à hyF = 1, LE SPRITE 3D tient SEUL
    else if (this.kind === 'prisme') { this.drawFacets(ctx, s); this.drawPrRefraction(ctx); this.drawPrAnneau(ctx); this.drawPrSpirale(ctx); } // PRI1a : facettes + LA RÈGLE · PRI1b : rayon réfracté · PRI1c : traînées d'éclats + laser spirale
    // BX8 — L'ÉCLIPSE sous le RÉALISTE : le soleil noir (couronne d'or centrée
    // AUTOUR du disque sombre) se REJOUET par-dessus la coque — la reward vit
    // au centre (coreOffX = 0). Puis SES FX (ECL1) : la teinte de l'état
    // (SOLEIL or · LUNE violet), l'anneau d'inversion, le disque d'éclipse et
    // sa couronne dorée.
    else if (ebs && !art && this.kind === 'eclipse' && s.outer && s.inner) { // BXA : avec le VISAGE en image, la couronne cuite ne se rejoue plus PAR-DESSUS
      ctx.drawImage(bossBlit(ctx, s.outer.img, s.outer.S, this.kind + ':o', 'n'), -s.outer.S / 2, -s.outer.S / 2, s.outer.S, s.outer.S);
      ctx.drawImage(bossBlit(ctx, s.inner.img, s.inner.S, this.kind + ':i', 'n'), -s.inner.S / 2, -s.inner.S / 2, s.inner.S, s.inner.S);
    }
    if (this.kind === 'eclipse') this.drawEclipseFX(ctx, s); // BX8 : SES FX (coordonnées LOCALES — translate déjà posé)
    if (this.kind === 'eclipse') { this.drawEclOrbs(ctx); this.drawEclCrown(ctx); this.drawEclSpir(ctx); } // ECL2/ECL3 : orbes, rayon de couronne · ECL4 : LA SPIRALE P3 (coordonnées LOCALES — pareil)

    // BXAc — LE MUR N'A PAS DE CORPS : le cercle du cœur, l'anneau d'ouverture
    // et les anneaux d'état gravitent tous autour de (0,0) — la POSITION du
    // corps générique, en haut à droite pour lui. CE CLUSTER EST SAUTÉ pour le
    // Monolithe : ce qui se lit, c'est LE MUR (et ses runes), pas une créature.
    if (this.kind !== 'monolith') { // ——— corps générique : cercle + anneaux (dès ici)

    // ——— ECL9 · PENDANT LA RÈGLE (openState = 2), l'ÉCLIPSE SE TAIT : NI grand
    // halo générique (coreHaloArt), NI remplissage clair du noyau — le SOLEIL
    // NOIR (drawEclSunNoir, appelé À LA TOUTE FIN) DOIT SE LIRE ; seul l'ANNEAU
    // POINTILLÉ du cœur reste, ÉTAINT à alpha 0,4.
    const ecl2 = this.kind === 'eclipse' && this.openState === 2;

    // ——— Cœur fragile : la cible qui fait mal (dégâts ×3, voir main.js).
    // T4 : c'est l'ACCENT DE PHASE qui baigne le cœur — la teinte CHANGE au
    // passage de phase (le signal silencieux que tout le monde lit).
    // X11a : l'ÉCLIPSE le PORTAIT sur son disque CLAIR — BX8 : le soleil est
    // UNIQUE, le cœur redevient CENTRÉ (coreOffX = 0 ; la reward suit la coque).
    if (hyA > 0) { // H3D2 — le cœur 2D se TAIT en fondu (alpha hyA) ; à hyF = 1, LE SPRITE 3D le PORTE
    ctx.globalAlpha = hyA;
    if (this.coreOffX !== 0) ctx.translate(this.coreOffX, 0);
    const acc = this.accent;
    const pulse = 1 + Math.sin(this.time * 4) * 0.12;
    ctx.strokeStyle = acc;
    ctx.shadowColor = acc;
    ctx.shadowBlur = 14;
    ctx.lineWidth = 2;
    if (ecl2) ctx.globalAlpha = 0.4; // ECL9 — l'anneau pointillé S'ÉTAINT : le noir DOIT se lire
    ctx.setLineDash([5, 4]);
    ctx.lineDashOffset = -this.time * 30;
    ctx.beginPath();
    ctx.arc(0, 0, this.coreR * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Cœur d'énergie : noyau blanc baigné de l'accent. ECL9 — PENDANT LA RÈGLE
    // (openState = 2), l'ÉCLIPSE N'A PAS de remplissage clair : le soleil noir
    // vit SOUS (drawEclSunNoir, À LA TOUTE FIN).
    if (!ecl2) {
      ctx.beginPath();
      ctx.arc(0, 0, this.coreR * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = acc === '#ffd166' ? 'rgba(255, 209, 102, 0.35)' : this.accentGlow();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, t.size / 2 * 0.1, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    if (ecl2) ctx.globalAlpha = 1; // l'alpha ne descend PAS PLUS LOIN (halo, anneaux d'état)
    if (this.coreOffX !== 0) ctx.translate(-this.coreOffX, 0); // le cœur revient : les anneaux d'état (ci-dessous) restent AU CENTRE du corps
    } // FIN du garde H3D2 — cercle du cœur + noyau d'énergie : en fondu (hyA), plein 2D sinon
    ctx.globalAlpha = 1; // le fondu a posé l'alpha : il RETOMBE à 1 pour la suite (halo, anneaux d'état)

    // X26 C — LE HALO D'OUVERTURE : l'ANNONCE (0,8 s) pulse blanc-or, puis
    // l'OUVERTURE déborde plus loin. Le sprite est CUIT au prewarm — ici, un
    // seul drawImage (règle « canvas run + 0 »). H3D1/H3D2 : sous le drapeau
    // (hyd3F > 0 — en fondu COMME en sprite plein), le halo doré centré sur
    // heart vient de drawHydra3D — celui-ci se tait.
    if (this.openState > 0 && this.phase === 'fight' && !ecl2 && this.hyd3F === 0) { // ECL9 — en RÈGLE, l'éclipse : RIEN de doré PAR-DESSUS le soleil noir
      const halo = coreHaloArt();
      const big = this.openState === 2;
      const hpulse = 0.65 + Math.sin(this.time * (big ? 14 : 7)) * 0.3; // pulsation plus RAPIDE quand c'est OUVERT
      const R = t.size * (big ? 1 : 0.78); // l'ouverture déborde PLUS LOIN que l'annonce
      ctx.globalAlpha = big ? 0.5 + 0.3 * hpulse : 0.28 + 0.22 * hpulse;
      ctx.drawImage(bossBlit(ctx, halo.img, R * 2, 'halo' + (big ? ':B' : ''), String(R)), -R, -R, R * 2, R * 2);
      ctx.globalAlpha = 1;
    }

    // T4 — INTANGIBLE (transition de phase) : anneau pointillé qui tourne vite.
    if (this.invulnT > 0) {
      ctx.globalAlpha = 0.5 + Math.sin(this.time * 26) * 0.3;
      ctx.strokeStyle = this.accent;
      ctx.shadowBlur = 0; // pas de blur : la brièveté suffit
      ctx.lineWidth = 2.5;
      ctx.setLineDash([9, 7]);
      ctx.lineDashOffset = -this.time * 90;
      ctx.beginPath();
      ctx.arc(0, 0, t.size / 2 + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // BO1b — ANNEAU BLANC PULSANT : l'invulnérabilité de la BARRE VIDÉE se lit
    // AUSSI (blanc pur, rayon qui respire — distinct de l'anneau pointillé d'accent).
    if (this.whiteRingT > 0) {
      const RR = t.size / 2 + 16 + Math.sin(this.time * 7) * 4; // le rayon RESPIRE — l'anneau pulsant
      ctx.globalAlpha = 0.55 + Math.sin(this.time * 26) * 0.3;
      ctx.strokeStyle = '#fff';
      ctx.shadowBlur = 0;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, RR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // T4 — ONDE DE CHOC de transition : un anneau qui jaillit puis meurt.
    if (this.burstT > 0) {
      const f = this.burstT / SHOCK_T; // 1 → 0 : l'onde s'éteint
      ctx.globalAlpha = f;
      ctx.strokeStyle = this.accent;
      ctx.shadowColor = this.accent;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 4 * f + 1;
      ctx.beginPath();
      ctx.arc(0, 0, t.size / 2 + (1 - f) * 150, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Impact : anneau blanc qui éclot puis meurt — SANS flou (la brièveté suffit).
    if (this.flash > 0) {
      ctx.globalAlpha = Math.min(1, this.flash / 0.09);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, t.size / 2 + 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    } // BXAc — FIN du garde « corps générique » : le MUR n'a ni cercle NI anneau

    // ——— ECL9 · LE SOLEIL NOIR FINIT TOUJOURS : appelé À LA TOUTE FIN du
    // dessin (après le corps générique ET son halo), POUR L'ÉCLIPSE SEULE —
    // RIEN ne se dessine plus PAR-DESSUS. Coordonnées LOCALES (translate posé).
    if (this.kind === 'eclipse') this.drawEclSunNoir(ctx);

    ctx.restore(); // avale translation + rotations accumulées d'un coup

    // VFX1 — LE KIT D'EFFETS (coordonnées MONDE) : bursts, étincelles, poussière
    // et boulons du Monolithe — dessinés ICI, APRÈS le restore (le monde se redresse).
    vfxDraw(ctx);

    // ——— X13c LA SIGNATURE (télégraphe + corps) : DESSINÉE EN COORDONNÉES
    // MONDE (après le restore — le rideau, le filet et l'orbe géante vivent
    // dans l'aire, pas sur la coque). Que des traits : zéro allocation.
    if (this.sigState !== 'idle') this.drawSig(ctx);
  }

  /** X13c — LE TÉLÉGRAPHE ET LES CORPS DE SIGNATURE. L'annonce (0,8 s) montre
   *  la forme QUI TOMBERA ; le fire animate ce que sigFireTick fait vivre. */
  drawSig(ctx) {
    const G = SIG_GEO;
    const acc = this.accent;
    const tw = 0.5 + Math.sin(this.time * 20) * 0.35; // la pulsation d'alerte
    ctx.lineWidth = 2;

    if (this.sigState === 'tele') {
      ctx.strokeStyle = acc;
      ctx.globalAlpha = Math.max(0.18, tw); // la forme ANNONCÉE s'allume…
      if (this.sigKind === 'rideau') {
        // La rangée promise + LE trou entre deux repères qui claquent.
        const y0 = this.y + G.rideau.rowY;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(34, y0); ctx.lineTo(W - 34, y0);
        ctx.stroke();
        ctx.setLineDash([]);
        for (const s of [-1, 1]) { // les deux bornes du trou — elles se lisent
          const gx = this.sigGapX + s * G.rideau.gapW;
          ctx.beginPath();
          ctx.moveTo(gx, y0 - 12); ctx.lineTo(gx, y0 + 12);
          ctx.stroke();
        }
      } else if (this.sigKind === 'nuee') {
        // Les trois lignes de visée COURTES vers le point verrouillé…
        for (let i = 0; i < this.kam.length; i++) {
          const kx = this.x + (i - 1) * G.nuee.spread, ky = this.y + 26;
          ctx.beginPath();
          ctx.moveTo(kx, ky); ctx.lineTo(this.sigAimX, this.sigAimY);
          ctx.stroke();
        }
        ctx.beginPath(); // …et le point visé (cercle qui respire)
        ctx.arc(this.sigAimX, this.sigAimY, 10 + tw * 6, 0, Math.PI * 2);
        ctx.stroke();
      } else if (this.sigKind === 'croix') {
        // Les DEUX faisceaux promis — angles de départ du ciseau.
        const aA = Math.PI / 2 - G.croix.a0, aB = Math.PI / 2 + G.croix.a0;
        for (const [ax, a] of [[this.x - G.croix.anchor, aA], [this.x + G.croix.anchor, aB]]) {
          ctx.beginPath();
          ctx.moveTo(ax, this.y + 30);
          ctx.lineTo(ax + Math.cos(a) * 760, this.y + 30 + Math.sin(a) * 760);
          ctx.stroke();
        }
      } else if (this.sigKind === 'toile') {
        // Le filet OUVERT (r0) autour du point visé — la sortie se lit.
        ctx.setLineDash([8, 7]);
        ctx.beginPath();
        ctx.arc(this.sigAimX, this.sigAimY, G.toile.r0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (this.sigKind === 'souffle') {
        // Un cône par tête VIVANTE : la ligne courte vers le point verrouillé.
        for (let i = 0; i < this.heads.length; i++) {
          if (!this.heads[i].alive) continue;
          const hbs = this.hydHeadBase(i); // H3D9 — la ligne part de SA base (socle 3D sous `hyd3d`)
          ctx.beginPath();
          ctx.moveTo(hbs.x, hbs.y);
          ctx.lineTo(this.sigAimX, this.sigAimY);
          ctx.stroke();
        }
      } else if (this.sigKind === 'fractale') {
        // La colonne de l'orbe géante + l'étoile du POINT D'ÉCLAT au sol.
        const gy = H * G.fractale.groundY;
        ctx.setLineDash([6, 9]);
        ctx.beginPath();
        ctx.moveTo(this.x, this.y + this.t.h * 0.4);
        ctx.lineTo(this.x, gy);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let k = 0; k < 8; k++) {
          const a = (Math.PI * 2 * k) / 8;
          ctx.beginPath();
          ctx.moveTo(this.x + Math.cos(a) * 10, gy + Math.sin(a) * 10);
          ctx.lineTo(this.x + Math.cos(a) * 20, gy + Math.sin(a) * 20);
          ctx.stroke();
        }
      } else { // totalite — le halo qui AVERTIT de la nuit
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.t.size * 0.62 + 16 + tw * 8, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else { // fire — les corps que sigFireTick fait vivre
      ctx.strokeStyle = acc;
      if (this.sigKind === 'nuee') {
        for (let i = 0; i < this.kam.length; i++) { // les kamikazes : triangles vifs
          const k = this.kam[i];
          if (!k.on) continue;
          ctx.globalAlpha = 0.9;
          const a = Math.atan2(k.vy, k.vx);
          ctx.beginPath(); // le triangle FONCE dans sa direction…
          ctx.moveTo(k.x + Math.cos(a) * 14, k.y + Math.sin(a) * 14);
          ctx.lineTo(k.x + Math.cos(a + 2.5) * 10, k.y + Math.sin(a + 2.5) * 10);
          ctx.lineTo(k.x + Math.cos(a - 2.5) * 10, k.y + Math.sin(a - 2.5) * 10);
          ctx.closePath();
          ctx.stroke();
          ctx.globalAlpha = 0.35; // …et sa ligne de visée (courte)
          ctx.beginPath();
          ctx.moveTo(k.x, k.y); ctx.lineTo(k.x - k.vx * 0.12, k.y - k.vy * 0.12);
          ctx.stroke();
        }
      } else if (this.sigKind === 'toile') {
        // Le filet : l'anneau courant + les FILS radiaux qui se resserrent.
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.arc(this.sigAimX, this.sigAimY, Math.max(8, this.toilR), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.4;
        for (let k = 0; k < 8; k++) {
          const a = (Math.PI * 2 * k) / 8 + this.time * 0.6; // la soie tourne
          ctx.beginPath();
          ctx.moveTo(this.sigAimX + Math.cos(a) * this.toilR, this.sigAimY + Math.sin(a) * this.toilR);
          ctx.lineTo(this.sigAimX, this.sigAimY);
          ctx.stroke();
        }
      } else if (this.sigKind === 'fractale' && this.frb.on) {
        // L'ORBE GÉANTE : double cercle (coque + cœur) — elle pèse.
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(this.frb.x, this.frb.y, G.fractale.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.arc(this.frb.x, this.frb.y, G.fractale.r * 0.55, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  /** BX5 — LA DA DU TISSERAND : la ROUE DE FILEUR (blit CUIT qui tourne
   *  lentement — les fils qui vibrent), L'ŒIL qui lit la fenêtre (grand ouvert
   *  + anneau doré PENDANT la CHUTE ×3 ; fente close sinon — le corps attend
   *  à ×0,25), et en phase 3 LE COCON : l'anneau de soie qui se resserre, ses
   *  DEUX nœuds-obélisques, et ses éclats pendant la fenêtre ×3. */
  drawWeave(ctx) {
    const wheel = bossSprites(this.kind).wheel; // cuit au prewarm — zéro path ici
    if (wheel) {
      ctx.save();
      ctx.rotate(this.time * 0.25); // la roue tourne — lentement, en soie
      ctx.globalAlpha = this.fallT > 0 ? 0.85 : 0.45;
      ctx.drawImage(wheel.img, -wheel.S / 2, -wheel.S / 2);
      ctx.restore();
    }
    // L'ŒIL — la punition SE VOIT : CHUTE = œil béant + anneau doré pulsé.
    const r = this.coreR * 0.72;
    if (this.fallT > 0) {
      ctx.fillStyle = this.accentGlow();
      ctx.beginPath();
      ctx.arc(0, 0, r * (1.25 + Math.sin(this.time * 9) * 0.1), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd166'; // l'anneau de la CHUTE — le ×3 se LIT
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(this.time * 10);
      ctx.beginPath();
      ctx.arc(0, 0, this.t.size * 0.62 + 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else { // fente close : la soie tapisse le corps (×0,25 — voir hit())
      ctx.strokeStyle = '#2a3860';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.stroke();
    }
    // ——— TIS2 : LE CŒUR EXPOSÉ EN SPRITE `tisserand-core` (école HYD5/MAT2) —
    // LA CHUTE AU STANDARD EST SA FENÊTRE : ADDITIF, centré sur le CORPS,
    // BOUCLE ~10 img/s (le PIC frame 4 LUMINE dans l'image), ≈ 0,9 × le corps.
    // openState 2 = LA FENÊTRE — chute (fallT) OU éclat du cocon (LA RÈGLE).
    // Sans la planche : l'ŒIL béant ci-dessus porte déjà LA CHUTE (RIEN de plus).
    if (this.openState === 2) {
      const tc = vfxReady('tisserand-core') ? vfxImg('tisserand-core') : null;
      if (tc) {                                       // HYD7 : save/restore PAIR — aucun return entre les deux
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';    // le cœur LUIT — ADDITIF, par-dessus la roue
        const tf = ((this.time * 10) | 0) % 6;       // BOUCLE ~10 images/s — le PIC (frame 4) LUMINE
        const ts = this.t.size * 0.9;                // ≈ 0,9 × LE CORPS — LA CHUTE EXPOSE un VRAI cœur
        ctx.globalAlpha = 0.75 + 0.2 * Math.sin(this.time * 14); // il RESPIRE — l'alpha vit (école MAT2)
        ctx.drawImage(tc, tf * 96, 0, 96, 96, -ts / 2, -ts / 2, ts, ts);
        ctx.restore();                               // composite + alpha ENSEMBLE — zéro allocation
      }
    }
    // ——— PHASE 3 : LE COCON. L'anneau (double liseré — le mur SE lit, plus
    // vif en close : il se resserre), ses nœuds, et les POINTILLES d'éclat.
    if (this.cocOn) {
      const C = X11A.tiss.coc;
      const ox = W / 2 - this.x, oy = H * 0.45 - this.y; // monde → repère du boss
      if (this.cocBrk > 0) { // L'ÉCLAT : les éclats de soie filent (pointillés qui meurent)
        ctx.strokeStyle = '#9df0b8';
        ctx.lineWidth = 1.4;
        ctx.globalAlpha = Math.min(1, this.cocBrk * 0.8);
        ctx.setLineDash([9, 16]);
        ctx.beginPath(); ctx.arc(ox, oy, this.cocR + (C.brkT - this.cocBrk) * 26, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      } else {
        const tight = this.cocSt === 'close'; // le resserrement PULSE — annoncé
        ctx.strokeStyle = '#d9e2e8'; // la soie argentée
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = tight ? 0.5 + 0.2 * Math.sin(this.time * 6) : 0.32;
        ctx.beginPath(); ctx.arc(ox, oy, this.cocR, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = tight ? 0.24 : 0.15; // le second liseré : le mur a de L'ÉPAISSEUR
        ctx.beginPath(); ctx.arc(ox, oy, this.cocR + 7, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      const GOLD_S = vfxReady('silk-node-gold') ? vfxImg('silk-node-gold') : null; // TIS2 — le nœud DORÉ EN SPRITE
      for (let i = 0; i < 2; i++) { // les DEUX nœuds du cocon — TIS1c : DORÉS…
        const q = this.cocN[i];
        if (!q.live) continue;
        const rx = q.x - this.x, ry = q.y - this.y; // la pose BORNÉE (TIS6) — sprite, jauge et morsure suivent
        if (q.x !== q.rx || q.y !== q.ry) {          // TIS6 — LE FIL DORÉ : de la pose bornée au point d'anneau
          ctx.strokeStyle = '#ffd166';              // l'OR — comme le nœud (TIS1c)
          ctx.lineWidth = 1.5;                      // le fil du brief — FIN
          ctx.globalAlpha = 0.6;                    // semi-transparent : l'anneau se lit DERRIÈRE
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(q.rx - this.x, q.ry - this.y);
          ctx.stroke();
        }
        // TIS2 — LE NŒUD DORÉ EN SPRITE `silk-node-gold` : MÊME règle que
        // silk-node (ADDITIF, BOUCLE ~8 img/s DÉCALÉE par nœud, ≈ 2,4 × nodeR) ;
        // SA jauge OR (TIS1c) reste PAR-DESSUS. Au coup : 2ᵉ passage 'lighter' à
        // alpha supplémentaire (flash blanc — école MAT2). Le losange d'or est
        // le REPLI tant que la planche n'est pas chargée.
        if (GOLD_S) {
          const gs = X11A.tiss.nodeR * 2.4;            // la MÊME taille que les nœuds verts
          const gf = ((this.time * 8 + i) % 6) | 0;    // BOUCLE ~8 img/s — décalée par nœud
          ctx.save();                                  // HYD7 : PAIR — aucun return entre les deux
          ctx.globalCompositeOperation = 'lighter';   // ADDITIF — l'OR VIT
          ctx.globalAlpha = 1;                         // pleine force (la vie se LIT à la jauge)
          ctx.drawImage(GOLD_S, gf * 64, 0, 64, 64, rx - gs / 2, ry - gs / 2, gs, gs);
          if (q.flash > 0) {                           // LE FLASH BLANC AU COUP…
            ctx.globalAlpha = 0.9;                     // …alpha supplémentaire 'lighter' (MAT2)
            ctx.drawImage(GOLD_S, gf * 64, 0, 64, 64, rx - gs / 2, ry - gs / 2, gs, gs);
          }
          ctx.restore();                               // composite + alpha ENSEMBLE — zéro allocation
        } else {                                       // REPLI : le losange DORÉ (TIS1c)…
          ctx.globalAlpha = q.flash > 0 ? 1 : 0.45 + (q.hp / C.nodeHp) * 0.55;
          ctx.strokeStyle = q.flash > 0 ? '#ffffff' : '#ffd166'; // l'OR — la porte de l'ÉCLAT se LIT…
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(rx, ry - 16); ctx.lineTo(rx + 8, ry);
          ctx.lineTo(rx, ry + 16); ctx.lineTo(rx - 8, ry);
          ctx.closePath();
          if (q.hp < C.nodeHp) { ctx.moveTo(rx - 4, ry - 6); ctx.lineTo(rx + 3, ry + 2); }
          ctx.stroke();
        }
        // TIS1c — LA JAUGE DU NŒUD DORÉ : arc de 3 px qui se vide morsure après
        // morsure et PULSE doucement (école TIS1a — la respiration du vivant).
        const frac = Math.max(0, q.hp / C.nodeHp);
        ctx.globalAlpha = q.flash > 0 ? 1 : 0.5 + Math.sin(this.time * 2.4 + i * 2.1) * 0.2;
        ctx.strokeStyle = q.flash > 0 ? '#ffffff' : '#ffd166';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(rx, ry, X11A.tiss.nodeR + 6, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  /** H3D1/H3D2 — L'HYDRE EN RENDU 3D PRÉ-RENDU (drapeau `hyd3d`) : PENDANT LA
   *  FENÊTRE, la cellule courante de `hydre-coeur` (BOUCLE 12 images/s)
   *  REMPLACE le corps 2D, les cous, les têtes et le cœur — PIVOT (bodyCenter)
   *  posé sur LE CENTRE du boss (this.x, this.y), à l'échelle HYD3D_SCALE
   *  (512 → ~360 px — H3D2), en 'source-over'. LE POINT FAIBLE : la fenêtre
   *  ouvre DÉJÀ ×3 sur tout le corps (hit — OPEN_MUL) : ce comportement TIENT,
   *  on ajoute SEULEMENT le HALO DORÉ centré sur l'ancre `heart`, au rayon du
   *  cœur ACTUEL (this.coreR) — H3D3 : 'source-over' + dégradé radial doré
   *  (alpha DIVISÉE au centre → 0 au bord), il COLORE SANS BLANCHIR.
   *  Coordonnées MONDE — appelée AVANT le
   *  translate du corps. H3D2 : LE SPRITE MONTE EN ALPHA (this.hyd3F — le
   *  fondu croisé animate en update()) ; le corps 2D descend en pendant.
   *  La cellule reste un blit — le halo est UN dégradé radial, pas un sprite. */
  drawHydra3D(ctx) {
    // H3D4 — LE CABRAGE EN SPRITE : pendant le TÉLÉGRAPHE (hydCabTele > 0) et
    // si la planche est là, c'est `hydre-cabrage` qui tient — MÊME pivot
    // (bodyCenter), MÊME échelle HYD3D_SCALE ; sa frame suit la PROGRESSION du
    // télégraphe (0 → 11 : l'image 11 = pose dressée ENCHAÎNE sur `hydre-coeur`
    // à l'ouverture — 3D → 3D direct, PAS de fondu entre les deux).
    const cab = this.hydCabTele > 0 && vfxReady('hydre-cabrage');
    // H3D6 — LE CRACHAT EN SPRITE : ARMEMENT (hydCrSt 1) PUIS TIR (hydCrFT > 0),
    // si la planche est là c'est `hydre-crachat` qui tient — MÊME pivot
    // (bodyCenter), MÊME échelle HYD3D_SCALE ; sa frame suit la PROGRESSION de
    // l'armement + du tir (0 → 7 : le dernier globe naît sur la frame 6).
    const cra = (this.hydCrSt > 0 || this.hydCrFT > 0) && vfxReady('hydre-crachat');
    // H3D7 — LE GROS SOUFFLE EN SPRITE : ARMEMENT (hydBwSt 1, HYD_BW_ARM s) =
    // `hydre-souffle_arm` en PROGRESSION 0 → 12 ; SOUFFLE (hydBwSt 2) =
    // `hydre-souffle_loop` EN BOUCLE (12 i/s) — MÊME pivot (bodyCenter),
    // MÊME échelle HYD3D_SCALE. Le reste du temps c'est la 2D (le fondu hyd3F
    // porte l'état — update()).
    const bwA = this.hydBwSt === 1 && vfxReady('hydre-souffle_arm');
    const bwL = this.hydBwSt === 2 && vfxReady('hydre-souffle_loop');
    // H3D8 — LE NUAGE DE GAZ EN SPRITE : pendant l'ANNONCE (hydGazSt 1,
    // HYD_GAZ_ANN = 1 s) et si la planche est là c'est `hydre-gaz` qui tient —
    // MÊME pivot (bodyCenter), MÊME échelle HYD3D_SCALE ; sa frame suit la
    // PROGRESSION de l'annonce (0 → 11 — UNE FOIS). L'ONDE du nuage part DU
    // CORPS (hydGazTick — pas des gueules). Le reste du temps c'est la 2D (le
    // fondu hyd3F porte l'état — update()).
    const gaz = this.hydGazSt === 1 && vfxReady('hydre-gaz');
    // H3D9 — LE REPOS EN SPRITE : AUCUN autre état 3D actif = `hydre-repos`
    // EN BOUCLE (12 i/s) — LA 3D EST EN PERMANENCE sous `hyd3d`, le REPOS est
    // l'état par défaut. La FENÊTRE garde `hydre-coeur` (l'image 11 du cabrage
    // ENCHAÎNE dessus — H3D4) ; planche de repos absente : le REPLI actuel
    // (cœur en boucle — H3D1) tient. MÊME pivot (bodyCenter), MÊME échelle
    // HYD3D_SCALE, même alpha hyd3F — RIEN d'autre ne bouge.
    const rep = vfxReady('hydre-repos');
    // H3D10 — LA MORSURE EN SPRITE : une ou deux têtes MORDENT (bitePh 1 à 4)
    // → le CORPS se DESSINE sur la variante SANS ses têtes (anchors.json
    // states.sansX — « sync : repos ») À LA MÊME frame que le repos (l'horloge
    // 12 i/s de la branche par défaut ci-dessous TIENT), et chaque tête
    // mordante reçoit SA PLANCHE de plongée (plus bas — rootPivot sur SON
    // SOCLE, H3D9). TROIS têtes mordent : pas de planche SANS* à trois → le
    // corps reste `hydre-repos` (l'ancien repli tient).
    let biteSet = 0;                                          // L = bit 0 · C = bit 1 · R = bit 2
    for (let i = 0; i < this.heads.length; i++) {
      const h = this.heads[i];
      if (h.alive && h.bitePh >= 1) biteSet |= 1 << i;
    }
    const sansName = biteSet === 1 ? 'hydre-sansL' : biteSet === 2 ? 'hydre-sansC'
      : biteSet === 4 ? 'hydre-sansR' : biteSet === 3 ? 'hydre-sansLC'
      : biteSet === 5 ? 'hydre-sansLR' : biteSet === 6 ? 'hydre-sansCR' : null;
    const biteOn = !!sansName && vfxReady(sansName);
    const im = gaz ? vfxImg('hydre-gaz') : cra ? vfxImg('hydre-crachat')
      : bwA ? vfxImg('hydre-souffle_arm') : bwL ? vfxImg('hydre-souffle_loop')
      : cab ? vfxImg('hydre-cabrage')
      : rep && (this.openState !== 2 || !vfxReady('hydre-coeur')) ? vfxImg(biteOn ? sansName : 'hydre-repos') // H3D9/H3D10 — LE REPOS PAR DÉFAUT, PRIVÉ des têtes qui mordent (la fenêtre ne bascule sur le cœur que SI sa planche est là)
      : vfxImg('hydre-coeur');                  // la garde ne rattrape jamais une course
    if (!im) return;                  // (AVANT le save : HYD7 — aucun return paresseux entre les deux)
    const A = HYD3D_ANCHOR;
    let f;                           // la frame courante de LA PLANCHE choisie…
    if (gaz) f = Math.min(11, ((HYD_GAZ_ANN - Math.max(0, this.hydGazT)) / HYD_GAZ_ANN * 12 | 0)); // H3D8 — PROGRESSION de l'annonce → frames 0 → 11 (UNE FOIS)
    else if (cra) f = Math.min(7, (((this.hydCrSt > 0 ? HYD_CR_ARM - Math.max(0, this.hydCrT)
                                            : HYD_CR_ARM + HYD_CR_FIRE - Math.max(0, this.hydCrFT))
                   / (HYD_CR_ARM + HYD_CR_FIRE)) * 8 | 0));      // H3D6 — PROGRESSION : armement HYD_CR_ARM + tir HYD_CR_FIRE → frames 0 → 7
    else if (bwA) f = Math.min(12, ((HYD_BW_ARM - Math.max(0, this.hydBwT)) / HYD_BW_ARM * 13 | 0)); // H3D7 — PROGRESSION de l'armement → frames 0 → 12 (UNE FOIS)
    else if (bwL) f = Math.floor(this.time * 12) % 12;           // H3D7 — BOUCLE 12 i/s pendant le cône toxique
    else if (cab) f = Math.min(11, Math.floor((1 - this.hydCabTele / X11A.hydre.cabTele) * 12)); // H3D4 — PROGRESSION (durée : X11A.hydre.cabTele = 1 s)
    else f = (Math.floor(this.time * 12)) % 12;                  // BOUCLE — 12 images/s (fenêtre H3D1 · REPOS par défaut H3D9)
    const k = HYD3D_SCALE;            // la cellule de 512 s'affiche à ~360 px (H3D2)
    const hxp = this.x + (A.hx - A.bcx) * k; // LE POINT FAIBLE en monde : heart − bodyCenter…
    const hyp = this.y + (A.hy - A.bcy) * k; // …× l'échelle, depuis le centre posé sur (this.x, this.y)
    ctx.save();                                 // HYD7 : save/restore APPARIÉS — aucun return entre les deux
    ctx.globalCompositeOperation = 'source-over'; // MATTE — le rendu 3D EST l'image
    ctx.globalAlpha = this.hyd3F;               // H3D2 — FONDU CROISÉ : le sprite MONTE en alpha (0 → 1)
    ctx.drawImage(im, f * 512, 0, 512, 512,     // la cellule courante de la bande (6144 × 512)
      this.x - A.bcx * k, this.y - A.bcy * k, 512 * k, 512 * k);
    // LE HALO DORÉ — le ×3 de la fenêtre se LIT sur heart (école HYD4a : il
    // RESPIRE). H3D3 — le sprite du cœur est refait (plus de blanc) : 'lighter'
    // SUR le halo blanc-or cuite le FAISAIT BLANCHIR → 'source-over' + un
    // dégradé RADIAL DORÉ pur qui va de l'ALPHA DIVISÉE au centre à 0 au bord :
    // le halo COLORE sans blanchir. Rayon = LE CŒUR ACTUEL (this.coreR).
    // H3D4 : le halo N'APPARTIENT QU'à la FENÊTRE (cœur exposé ×3) — pendant
    // LE TÉLÉGRAPHE le cœur n'est pas encore OUVERT : il se TAIT. H3D6 — PAREIL
    // pendant LE CRACHAT ; H3D7 — PAREIL pendant LE GROS SOUFFLE (armement et
    // boucle) : c'est le sprite qui porte l'état, pas la fenêtre. H3D8 — PAREIL
    // pendant L'ANNONCE du nuage de gaz (pas de ×3 : l'onde n'est pas née).
    if (!gaz && !cab && !cra && !bwA && !bwL && this.openState === 2) { // H3D9 — le halo n'appartient QU'à la FENÊTRE (école H3D4) : en REPOS permanent il SE TAIT
      const pulse = 0.75 + Math.sin(this.time * 14) * 0.25;
      const R = this.coreR * (1.3 + 0.4 * pulse);
      const hA = (0.4 + 0.2 * pulse) / 2;         // H3D3 — ALPHA DIVISÉE PAR 2
      ctx.globalCompositeOperation = 'source-over'; // H3D3 — il COLORE, il ne blanchit plus (fin du 'lighter')
      ctx.globalAlpha = this.hyd3F;               // le fondu LE PORTE toujours (H3D2)
      const grad = ctx.createRadialGradient(hxp, hyp, 0, hxp, hyp, R);
      grad.addColorStop(0, 'rgba(255, 207, 92,' + hA.toFixed(3) + ')'); // '#ffcf5c' — l'OR DE LA RUCHE
      grad.addColorStop(1, 'rgba(255, 207, 92, 0)');                     // 0 AU BORD — aucun disque dur
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(hxp, hyp, R, 0, Math.PI * 2);
      ctx.fill();
    }
    // ——— H3D10 — LA PLANCHE DE PLONGÉE de chaque tête qui MORD. Azimut = angle
    // entre la morsure (base → point visé bex/bey VERROUILLÉ, sinon la
    // direction courante bdx/bdy) et la VERTICALE vers LE BAS, signé (droite =
    // NÉGATIF) : la planche la plus proche (−60…+60), tournée du RESTE borné
    // ±15° autour de rootPivot [704, 154.5] — posé sur le SOCLE (H3D9).
    // ÉCHELLE HYD3D_SCALE PARTOUT + UN étirement UNIFORME (H3D13 : l'axe du cou
    // des planches inclinées n'est PAS la verticale) pour que la gueule TOMBE
    // sur la tête réelle (base + bdx/bdy) : facteur = distance réelle ÷ (la
    // distance rootPivot → GUEULE de CETTE planche/frame × HYD3D_SCALE), borné
    // [0,8 ; 1,25] — au-delà, l'écart RESTE. Et la ROTATION ne porte plus QUE
    // le RESTE borné ex : chaque planche EST DÉJÀ RENDUE à son azimut (H3D13).
    // Frame : visée → 0-1 · frappe → 2-5 selon la progression · claque
    // puis tenue → 5, 6 · retour → 7-9. Le fondu hyd3F les PORTE (alpha hérité).
    for (let i = 0; i < this.heads.length; i++) {
      const h = this.heads[i];
      if (!h.alive || h.bitePh < 1) continue;                  // MORD (bitePh 1 à 4) — sinon RIEN
      let ddx = h.bex, ddy = h.bey;                            // le point VERROUILLÉ (ph ≥ 2)…
      if (h.bitePh < 2 || Math.abs(ddx) + Math.abs(ddy) < 0.01) {
        ddx = h.bdx; ddy = h.bdy;                              // …sinon sa direction COURANTE
        if (Math.abs(ddx) + Math.abs(ddy) < 0.01) { ddx = 0; ddy = 1; } // dégagé : vers LE BAS
      }
      const az = Math.atan2(-ddx, ddy);                        // l'azimut signé — droite = NÉGATIF
      let pl = HYD3D_BITE[2], pd = 9e9;                        // la planche la PLUS PROCHE
      for (let q = 0; q < HYD3D_BITE.length; q++) {
        const dq = Math.abs(az - HYD3D_BITE[q].a);
        if (dq < pd) { pd = dq; pl = HYD3D_BITE[q]; }
      }
      const imB = vfxImg(pl.im); if (!imB) continue;            // sa planche pas là — la tête se TAIT
      let ex = az - pl.a;                                       // le RESTE — borné ±15°
      if (ex > HYD3D_BITE_EX) ex = HYD3D_BITE_EX;
      else if (ex < -HYD3D_BITE_EX) ex = -HYD3D_BITE_EX;
      let bf;                                                   // LA frame de la plongée
      if (h.bitePh === 1) bf = (1 - Math.max(0, h.biteT) / HYD_BITE_AIM) < 0.5 ? 0 : 1; // VISÉE → 0-1
      else if (h.bitePh === 2) bf = 2 + Math.min(3, ((1 - Math.max(0, h.biteT) / HYD_BITE_HIT) * 4 | 0)); // FRAPPE → 2-5 selon la progression
      else if (h.bitePh === 3) bf = h.snapT > 0 ? 5 : 6;        // le CLAQUE (5) puis la TENUE (6)
      else bf = 7 + Math.min(2, ((1 - Math.max(0, h.biteT) / HYD_BITE_BACK) * 3 | 0)); // RETOUR → 7-9
      const hbs = this.hydHeadBase(i);                       // rootPivot SUR le SOCLE (H3D9) — lu IMMÉDIATEMENT
      const real = Math.hypot(h.bdx, h.bdy);                   // la tête RÉELLE : base + bdx/bdy
      let st = real / (((pl.pf && pl.pf[bf]) || HYD3D_BITE_LEN[bf] || 1) * HYD3D_SCALE); // l'étirement pour ATTEINDRE la GUEULE : rootPivot → mouth de CETTE planche/frame (H3D13) ; REPLI neckLen
      if (st < 0.8) st = 0.8; else if (st > 1.25) st = 1.25;   // …borné [0,8 ; 1,25] — au-delà : l'écart RESTE
      ctx.save();                                               // HYD7 : save/restore APPARIÉS — rien entre les deux
      ctx.translate(hbs.x, hbs.y);                              // rootPivot [704, 154.5] posé SUR le socle
      ctx.rotate(ex);                                           // H3D13 — LE RESTE borné SEUL : la planche EST DÉJÀ RENDUE à son azimut (−60…+60) — pl.a y était compté DEUX FOIS
      ctx.scale(HYD3D_SCALE * st, HYD3D_SCALE * st);            // H3D13 — UNIFORME PARTOUT : l'étirement suit l'AXE DE LA PLANCHÉ (la verticale, que pour la planche 0°)
      ctx.drawImage(imB, bf * 1408, 0, 1408, 1024,              // la cellule courante (1408 × 1024 — H3D14 re-rendu)
        -704, -154.5, 1408, 1024);                              // rootPivot à l'ORIGINE
      ctx.restore();                                            // zéro état fuité
    }
    ctx.restore(); // composite + alpha ENSEMBLE — zéro état fuité
  }

  /** X11a — L'HYDRE : les trois têtes (triangles CUITs), leur barre de vie,
   *  et les plaies — ouvertes (repousse qui compte) ou cautérisées (=scellées). */
  drawHydra(ctx, s) {
    const HY = X11A.hydre;
    // H3D2 — LE FONDU CROISÉ : chaque alpha ABSOLU de cette méthode est
    // MULTIPLIÉ par hyA (1 − hyd3F) — pendant les 0,15 s d'ouverture/fermeture
    // les cous et têtes S'EFFACENT/S'ALLUMENT ENSEMBLE avec le sprite 3D.
    // Hors `hyd3d` : hyd3F = 0 → hyA = 1 — RIEN ne change.
    const hyA = 1 - this.hyd3F;
    const oy = -this.t.h * 0.42; // les têtes vivent AU-DESSUS du corps (subHit le lit aussi)
    const tri = s.tri;           // cuit au prewarm — que des blits pour les têtes
    // HYD4a — LA FENÊTRE DU CABRAGE : l'anneau lime PULSE autour de la coque
    // ET le CŒUR TOXIQUE SE DESSINE au centre — « frappez LE CŒUR » (le ×3
    // vit dans hit ; la barre dorée se lit côté main.js). HYD5 : le cœur EST
    // LE SPRITE `hydra-core` (école PRI2/ECL5) — le disque pulsé n'est plus
    // qu'un REPLI tant que la planche n'est pas chargée.
    if (this.openState === 2) {
      ctx.strokeStyle = '#b8ff4d'; // l'ACIDE de la DA — le fort retour visuel
      ctx.globalAlpha = (0.5 + Math.sin(this.time * 12) * 0.3) * hyA; // H3D2 — le fondu porte l'anneau
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, this.t.size * 0.92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      const hp2 = 0.75 + Math.sin(this.time * 14) * 0.25; // le CŒUR PULSE
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';           // le HALO — le vert qui LUIT
      ctx.globalAlpha = 0.3 * hp2 * hyA;                  // H3D2 — le fondu porte le halo
      ctx.fillStyle = '#b8ff4d';
      ctx.beginPath();
      ctx.arc(0, 0, this.t.size * (0.42 + 0.08 * hp2), 0, Math.PI * 2);
      ctx.fill();
      const hc = vfxReady('hydra-core') ? vfxImg('hydra-core') : null;
      if (hc) {                                           // HYD5 — LE CŒUR EN SPRITE…
        const cf = ((this.time * 10) | 0) % 6;            // …EN BOUCLE ~10 images/s — le PIC (frame 4) LUMINE dans l'image
        const cw = this.t.size * (0.16 + 0.03 * hp2) * 2 * 1.4; // ≈ le disque placeholder ×1,4 — il REMPLACE le disque pulsé
        ctx.globalAlpha = (0.6 + 0.4 * hp2) * hyA;        // …l'alpha RESPIRE ENCORE (la pulsation se lit, école PRI2) — H3D2 : le fondu le porte
        ctx.drawImage(hc, cf * 96, 0, 96, 96, -cw / 2, -cw / 2, cw, cw);
      } else {                                            // REPLI : le CŒUR — vert toxique pulsé
        ctx.globalAlpha = hyA;                            // H3D2 — le repli suit LE MÊME fondu
        ctx.fillStyle = '#5ad63e';                        // le CŒUR — vert toxique
        ctx.beginPath();
        ctx.arc(0, 0, this.t.size * (0.16 + 0.03 * hp2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();                                      // composite + alpha ENSEMBLE — UN seul pair, zéro allocation
    } else if (this.hydCabTele > 0) { // HYD4a — LE CABRAGE S'ANNONCE : le corps PULSE VERT
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';           // le vert toxique qui LUIT
      ctx.strokeStyle = '#5ad63e';
      ctx.globalAlpha = (0.45 + Math.sin(this.time * 16) * 0.3) * hyA; // H3D2 — le fondu porte le télégraphe
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, this.t.size * (0.9 + Math.sin(this.time * 16) * 0.05), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (this.hydGazSt === 1) { // HYD4b — LE NUAGE DE GAZ S'ANNONCE : le corps
      const gk = 1 - Math.max(0, this.hydGazT) / HYD_GAZ_ANN; // GONFLE + bulles vertes
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';       // le vert toxique qui LUIT (école cabrage)
      ctx.globalAlpha = (0.14 + 0.2 * gk) * hyA;          // LE GONFLEMENT — le voile CROÎT (lisible) · H3D2 : le fondu le porte
      ctx.fillStyle = HYD_GAZ_COL;                    // '#5ad63e'
      ctx.beginPath(); ctx.arc(0, 0, this.t.size * (0.72 + 0.3 * gk), 0, Math.PI * 2); ctx.fill();
      for (let q = 0; q < 4; q++) {                   // bulles vertes qui MONTENT — déterministes
        const bt = (this.time * 0.8 + q * 0.27) % 1;  // 0 → 1 en boucle (zéro allocation)
        const bx = Math.sin(q * 2.4 + this.time * 1.3) * this.t.size * 0.45;
        const by = this.t.h * (0.3 - bt * 0.75);
        ctx.globalAlpha = (1 - bt) * (0.35 + 0.4 * gk) * hyA; // H3D2 — le fondu porte les bulles
        ctx.beginPath(); ctx.arc(bx, by, 3.5 + (q % 3) * 2.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore(); // composite + alpha ENSEMBLE — UN seul pair, zéro allocation
    }
    for (let i = 0; i < this.heads.length; i++) {
      const h = this.heads[i];
      const hx = h.ox;
      const oy2 = oy;                      // HYD10 : la tête se DESSINE À SA PLACE (BX6 morte)
      let sub = hyA;                       // H3D2 — en fondu, tête + cou montent ENSEMBLE (1 hors `hyd3d`)… plus de coulée à alpha 0,4 « dans la vapeur »
      if (h.alive) {
        // H3D10 — LA TÊTE QUI MORD : SA PLANCHE 3D (drawHydra3D) LA REMPLACE —
        // ni tête, NI COU 2D (le corps SANS* la montre déjà privée d'elle).
        if (HYD3D && h.bitePh >= 1) { ctx.globalAlpha = 1; continue; }
        const bdx = h.bdx || 0, bdy = h.bdy || 0; // HYD3a : le déplacement de la morsure
        let hx2 = hx + bdx, oy4 = oy2 + bdy;      // la tête se DESSINE où elle MORD
        const cabG = this.hydCabTele > 0 ? HYD_BITE_OPEN : h.bov; // HYD4a — DRESSEMENT : gueules OUVERTES
        if (this.hydCabTele > 0) oy4 -= 20;       // …les 3 têtes se LÈVENT de 20 px vers le HAUT
        if (h.stunT > 0) { oy4 += 12; sub *= 0.45; } // HYD4a — ÉTOURDIE : elle RECULE et PÂLIT
        // La nuque : la BANDE du corps vers la tête — elle se LIT attachée.
        // HYD2 : 12 px (petites têtes : 6), LA couleur de l'ère (`hydreNeckCol`)
        // + un liseré plus SOMBRE de 2 px de chaque côté (le trait de fond est
        // nw+4) + 4 ÉCAILLES (losanges) le long du cou — zéro allocation par
        // image. HYD9 : LE BANDEAU EST MAINTENANT `hydNeckBand` (méthode) — pour
        // qu'une tête SOUS le corps ait son cou DESSINÉ APRÈS elle (jamais
        // derrière l'image du corps : la plainte « une tête se détache »).
        // HYD3a : l'insertion SUIT la tête — « le cou s'étire (il suit la tête) ».
        // HYD9 — LA RACINE SUIT AUSSI LA TÊTE : si elle est SOUS la racine du
        // corps (nby > baseY — morsure vers le BAS), la racine se pose sur son
        // BORD BAS, dans sa direction (nay = +0,28·h · nax = ox×0,5) : le cou
        // part du BAS du corps et RESTE VISIBLE jusqu'à la tête. Tête au-dessus :
        // la racine actuelle (centre du corps).
        const baseY = -this.t.h * 0.16; // la racine du cou, sur le corps
        const nbx = hx2, nby = oy4 + (h.small ? 8 : 13); // insertion SOUS la tête — elle la suit
        const below = nby > baseY;                       // HYD9 : la tête mord VERS LE BAS ?
        let nax = hx * 0.7, nay = baseY;                 // racine (sur le corps)…
        if (below) { nax = hx * 0.5; nay = this.t.h * 0.28; } // …ou le BORD BAS, dans sa direction
        if (!below) this.hydNeckBand(ctx, h, sub, nax, nay, nbx, nby); // cou AVANT la tête (comme avant HYD9)
        const neckA = Math.atan2(nby - nay, nbx - nax); // l'angle du COU — la tête LE SUIT
        const HYR = X11A.hydre.headR; // le rayon d'une tête (table — 41,6 px · HYD2)
        const rot = neckA + Math.PI / 2; // la pointe de l'image (HAUT à angle 0) suit le cou (+π/2)
        // ——— HYD3a : la tête ASSEMBLÉE (crâne + mâchoires), cuite une fois par
        // ère × taille. `art2` null → REPLI : l'image de tête actuelle (puis le triangle).
        const art2 = hydreHeadArt(ctx, 2.6 * HYR * (h.small ? 0.7 : 1));
        const era = bossEraOf(); // la traînée et la ligne d'annonce SONT PAR ÈRE
        const tete = art2 ? null : hydreTeteArt(ctx, 2.6 * HYR); // le repli ne se cuit que si besoin
        ctx.globalAlpha = sub;
        if (h.bitePh === 1 || h.bitePh === 2) { // LA LIGNE D'ANNONCE — de la tête au point visé…
          const la = h.bitePh === 1
            ? 0.3 + 0.5 * (1 - Math.max(0, h.biteT) / HYD_BITE_AIM) // …alpha 0,3 → 0,8 (la visée monte)
            : Math.max(0, h.biteT / HYD_BITE_HIT) * 0.8;            // …elle s'EFFACE à la charge
          hydreAimLine(ctx, era, hx2, oy4, h.hyAx, h.hyAy, la);
        }
        if (h.bitePh === 2 && h.btrN > 0) { // LA TRAÎNE DE FRAPPE — selon l'ère
          if (era === 'neon' && art2) { // 3 IMAGES FANTÔMES — la plus vieille la plus légère
            const D = 2.6 * HYR * (h.small ? 0.7 : 1);
            for (let q = 0; q < h.btrN; q++) { // sans tableau alloué : les slots sont POOLÉS
              ctx.globalAlpha = sub * (0.1 + 0.1 * q); // 0,1 · 0,2 · 0,3
              ctx.save();
              ctx.translate(hx + h.btrX[q], oy2 + h.btrY[q]);
              ctx.rotate(rot);
              hydreHeadDraw(ctx, art2, D, HYD_BITE_OPEN); // gueule GRANDE OUVERTE dans la traînée
              ctx.restore();
            }
          } else if (era === 'holo') { // LE CONTOUR EN POINTILLÉS aux positions précédentes
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.setLineDash(HYD_DASH5);
            for (let q = 0; q < h.btrN; q++) {
              ctx.globalAlpha = sub * (0.15 + 0.15 * q);
              ctx.beginPath();
              ctx.arc(hx + h.btrX[q], oy2 + h.btrY[q], HYR * (h.small ? 0.55 : 0.8), 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.setLineDash([]); // table HOISTÉE — le reset ne coûte rien
          } // métal / réel : la gerbe d'étincelles au claquement — le pool de main.js (biteSnap)
        }
        ctx.globalAlpha = sub; // la traînée a touché l'alpha : la tête le REPREND
        // HYD11c — POSE DE FRAPPE : plongée (bitePh 2) → tête ×1,15 ; les 0,1
        // premières secondes de la TENUE (bitePh 3) → ×1,1 (petit rebond) ;
        // sinon 1. UNE SEULE multiplication — centrée sur la tête (HYD7 :
        // save/restore PAIR, aucun return entre les deux).
        const hydBK = h.bitePh === 2 ? 1.15
          : (h.bitePh === 3 && h.biteT > HYD_BITE_HOLD - 0.1) ? 1.1 : 1;
        ctx.save();
        ctx.translate(hx2, oy4); ctx.scale(hydBK, hydBK); ctx.translate(-hx2, -oy4);
        if (art2) { // HYD3a — crâne + mâchoires : la gueule s'ouvre avec h.bov (bec ↔ 0,8 rad)
          const eyeA = h.bitePh === 1 ? 0.2 + 0.5 * (1 - Math.max(0, h.biteT) / HYD_BITE_AIM) : 0;
          if (h.small) { // « DEUX petites têtes » : MÊME règle avec LEUR rayon (× 0,7 — HYD2)
            const D = 2.6 * HYR * 0.7;
            for (let q = -1; q <= 1; q += 2) { // sans tableau : la boucle alloue RIEN
              ctx.save();
              ctx.translate(hx2 + q * HYR * 0.45, oy4 + 6); // les DEUX têtes du moignon — l'écart suit la tête (HYD2)
              ctx.rotate(rot);
              hydreHeadDraw(ctx, art2, D, cabG);
              if (eyeA > 0) hydreEyesRed(ctx, D, eyeA);     // HYD3a : les yeux virent au ROUGE
              ctx.restore();
            }
          } else { // HYD2 : taille = 2,6 × le rayon de la tête — centrée sur la tête
            const D = 2.6 * HYR;
            ctx.save();
            ctx.translate(hx2, oy4);
            ctx.rotate(rot);
            hydreHeadDraw(ctx, art2, D, cabG); // HYD4a : le DRESSEMENT ouvre les gueules (cabG)
            if (eyeA > 0) hydreEyesRed(ctx, D, eyeA);       // HYD3a : les yeux virent au ROUGE
            ctx.restore();
          }
        } else if (tete) { // — REPLI : l'image de tête actuelle, TOURNÉE vers son cou
          if (h.small) { // « DEUX petites têtes » : MÊME règle avec LEUR rayon (× 0,7 — HYD2)
            const D = 2.6 * HYR * 0.7;
            for (let q = -1; q <= 1; q += 2) { // sans tableau : la boucle alloue RIEN
              ctx.save();
              ctx.translate(hx2 + q * HYR * 0.45, oy4 + 6); // les DEUX têtes du moignon — l'écart suit la tête (HYD2)
              ctx.rotate(rot);
              ctx.drawImage(tete, -D / 2, -D / 2, D, D);
              ctx.restore();
            }
          } else { // HYD2 : taille = 2,6 × le rayon de la tête — centrée sur la tête
            const D = 2.6 * HYR;
            ctx.save();
            ctx.translate(hx2, oy4);
            ctx.rotate(rot);
            ctx.drawImage(tete, -D / 2, -D / 2, D, D);
            ctx.restore();
          }
        } else if (h.small) { // — REPLI BX6 : les DEUX demi-triangles cuits (MÊMES places, HYD2)
          const dk = tri.S * 0.58;
          const tc = bossBlit(ctx, tri.img, dk, 'hydre:ts', String(dk));
          ctx.drawImage(tc, hx2 - HYR * 0.45 - dk / 2, oy4 - dk / 2 + 6, dk, dk);
          ctx.drawImage(tc, hx2 + HYR * 0.45 - dk / 2, oy4 - dk / 2 + 6, dk, dk);
        } else { // — REPLI BX6 : le triangle cuit
          ctx.drawImage(bossBlit(ctx, tri.img, tri.S, 'hydre:tb', 'n'), hx2 - tri.S / 2, oy4 - tri.S / 2, tri.S, tri.S);
        }
        ctx.restore();     // HYD11c — l'échelle de la POSE rend (sa position, intacte)
        // ——— HYD5 : LA MORSURE EN SPRITE `bite-smear` — superposée PENDANT la
        // PLONGÉE (bitePh 2) et le CLAQUEMENT/TENUE (3). L'IMAGE pointe vers LE
        // BAS (la masse de l'arc est SOUS son centre — mesuré) : rot = direction
        // − π/2, ce qui met l'ARC DE MÂCHOIRE DEVANT la tête dans le sens de la
        // plongée (direction VERROUILLÉE au départ de la frappe — bex/brx).
        // Frames 0 → 5 SUR la durée de la plongée (le PIC frame 4 en fin de
        // charge ; frame 5 vide = l'arc se dissipe à l'arrivée) ; au CLAQUEMENT
        // le PIC (4) TIENT à alpha plein puis s'EFFACE avec la tenue.
        // 'lighter', zéro allocation (composite + alpha ENSEMBLE).
        if ((h.bitePh === 2 || h.bitePh === 3) && vfxReady('bite-smear')) {
          const bs = vfxImg('bite-smear');
          const bax = h.bex - h.brx, bay = h.bey - h.bry; // la DIRECTION de la plongée (figée à la frappe)
          const bl = Math.hypot(bax, bay);
          const bsF = h.bitePh === 2
            ? Math.min(5, ((1 - Math.max(0, h.biteT) / HYD_BITE_HIT) * 6) | 0) // 0 → 5 sur la plongée
            : 4;                                                        // claque + tenue : LE PIC tient
          const ba = h.bitePh === 3 ? (h.snapT > 0 ? 1 : Math.max(0, h.biteT / HYD_BITE_HOLD))
            : 1;                                                         // la CLAQUE brille, puis l'arc s'efface
          const bw = HYR * (h.small ? 2.1 : 3);                // l'arc DOIT DÉPASSER la tête (cellule quasi pleine)
          ctx.save();
          if (bl > 0.001) {                               // l'arc DEVANT la tête, dans son axe de plongée
            ctx.translate(hx2 + (bax / bl) * HYR * 0.4, oy4 + (bay / bl) * HYR * 0.4);
            ctx.rotate(Math.atan2(bay, bax) - Math.PI / 2);// l'image pointe vers LE BAS → − π/2
          } else ctx.translate(hx2, oy4);                 // dégagé : l'image bas pointe vers LE BAS
          ctx.globalCompositeOperation = 'lighter';       // additif — la mâchoire TRACE sa morsure
          ctx.globalAlpha = 0.75 * ba * hyA; // H3D2 — le fondu porte l'arc de morsure
          ctx.drawImage(bs, bsF * 128, 0, 128, 128, -bw / 2, -bw / 2, bw, bw);
          ctx.restore(); // composite + alpha ENSEMBLE — zéro allocation par image
        }
        if ((this.hydCrSt === 1 && this.hydCrH === i)
            || (i === 1 && this.hydBwSt === 1)) { // HYD4b/c — LA GUEULE SE CHARGE : la lueur
          const cr = this.hydCrSt === 1 && this.hydCrH === i; // QUELLE machine la charge ?
          const ck = 1 - Math.max(0, cr ? this.hydCrT : this.hydBwT) / (cr ? HYD_CR_ARM : HYD_BW_ARM);
          const CG = vfxTint('charge-glow', HYD_CR_COL); // '#7dff4a' — TEINTE, cuit UNE FOIS (cache)
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';   // la lueur BRÛLE de vert
          if (CG) {                                   // ——— LE SPRITE du kit (école chiArmFx)…
            const fr = ((this.time * 10) | 0) % 6;    // …frame qui BOUCLE (~10 img/s, école CHI7)
            const gs = cr ? HYR * (2.2 - 0.8 * ck)   // crachats : RÉTRÉCIT — la TENSION (HYD4b)
              : HYR * (1.4 + 1.2 * ck);              // souffle : GROSIT — le SOUFFLE qui monte (HYD4c)
            ctx.globalAlpha = (0.35 + 0.5 * ck) * hyA; // H3D2 — le fondu porte la lueur
            ctx.drawImage(CG, fr * 96, 0, 96, 96, hx2 - gs / 2, oy4 - gs / 2, gs, gs);
          } else {                                   // REPLI : le disque qui GROSIT
            ctx.globalAlpha = (0.3 + 0.45 * ck) * hyA;  // H3D2 — le fondu porte le disque de repli
            ctx.fillStyle = HYD_CR_COL;
            ctx.beginPath(); ctx.arc(hx2, oy4, 10 + 16 * ck, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore(); // composite + alpha ENSEMBLE — UN seul pair, zéro allocation
        }
        if (below) this.hydNeckBand(ctx, h, sub, nax, nay, nbx, nby); // HYD9 : tête SOUS le corps — son cou se DESSINE ICI, PAR-DESSUS tout : il ne disparaît jamais derrière
        ctx.globalAlpha = 1;
        continue; // HYD4a : plus de barre de tête ni de « ×2 » — les têtes ne MEURENT PLUS
      }
      // HYD4a : plus de MOIGNON — la tête ne MEURT JAMAIS (ni plaie, ni
      // cautérisation, ni « TIRE ICI ! ») ; ce bloc est MORT avec la plaie.
    }
    this.hydDrawZones(ctx); // HYD4b — globes (poison-glob) et flaques (poison-pool), en local
  }

  /** HYD9 — LA BANDE DU COU (liseré sombre + couleur de l'ère + 4 ÉCAILLES) —
   *  extraite telle quelle du dessin des têtes (HYD2/3a : rendu IDENTIQUE,
   *  zéro allocation par image) pour que le cou d'une tête SOUS le corps se
   *  REDESSE APRÈS l'image du corps et par-dessus la tête : il ne disparaît
   *  jamais derrière (« une tête se détache »). save/restore : AUCUN ici —
   *  chaque dessin pose son propre style (règle HYD7 respectée par appelant). */
  hydNeckBand(ctx, h, sub, nax, nay, nbx, nby) {
    const nw = h.small ? 6 : 12;                    // HYD2 : épaisseur du cou
    const nux = nbx - nax, nuy = nby - nay;        // le SENS du cou
    const nl = Math.hypot(nux, nuy) || 1;          // longueur — bordée par nl ≠ 0
    const sdx = -nuy / nl, sdy = nux / nl;         // la NORMALE (le liseré)
    ctx.globalAlpha = sub;
    ctx.lineCap = 'round';
    // HYD11b — LE COU EN COURBE : la bande se PLIE au lieu d'être droite. Le
    // point de contrôle est le MILIEU du segment décalé sur la NORMALE (sdx,sdy)
    // de 25 % de nl, côté EXTÉRIEUR du cou (signe de h.ox ; tête centrale : G).
    const sgn = (h.ox || 0) > 0 ? 1 : -1;          // côté extérieur (G par défaut)
    const ccx = (nax + nbx) / 2 + sdx * 0.25 * nl * sgn; // milieu + normale × ¼·nl
    const ccy = (nay + nby) / 2 + sdy * 0.25 * nl * sgn;
    ctx.strokeStyle = '#0a1c12';                   // le liseré SOMBRE (2 px / côté)
    ctx.lineWidth = nw + 4;
    ctx.beginPath(); ctx.moveTo(nax, nay); ctx.quadraticCurveTo(ccx, ccy, nbx, nby); ctx.stroke();
    ctx.strokeStyle = hydreNeckCol();              // ART1 : la couleur de l'ère
    ctx.lineWidth = nw;
    ctx.beginPath(); ctx.moveTo(nax, nay); ctx.quadraticCurveTo(ccx, ccy, nbx, nby); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,255,200,0.35)';    // HYD11b — le LISERÉ CLAIR (2 px)
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(nax, nay); ctx.quadraticCurveTo(ccx, ccy, nbx, nby); ctx.stroke();
    ctx.lineCap = 'butt';
    const sc = h.small ? 2.4 : 3.6;                // les ÉCAILLES — petites
    ctx.fillStyle = '#0a1c12';
    for (let q = 0; q < 4; q++) {                  // réparties le long du cou
      const t0 = (q + 1) / 5;                      // HYD11b : t = 0,2/0,4/0,6/0,8 sur la COURBE
      const it = 1 - t0;                           // Bézier quadratique : (1-t)²·racine…
      const ex = it * it * nax + 2 * it * t0 * ccx + t0 * t0 * nbx; // …+ 2(1-t)t·contrôle…
      const ey = it * it * nay + 2 * it * t0 * ccy + t0 * t0 * nby; // …+ t²·insertion
      ctx.beginPath();                             // un LOSANGE (aucun path.alloue)
      ctx.moveTo(ex - sdx * sc, ey - sdy * sc);
      ctx.lineTo(ex + (nux / nl) * sc, ey + (nuy / nl) * sc);
      ctx.lineTo(ex + sdx * sc, ey + sdy * sc);
      ctx.lineTo(ex - (nux / nl) * sc, ey - (nuy / nl) * sc);
      ctx.closePath(); ctx.fill();
    }
  }

  /** ART1 — LE PRISME SE BALADE AU MILIEU DE L'ÉCRAN. Retour du joueur :
   *  « le Prisme est cool mais dommage qu'il soit en haut : on se tire dessus
   *  à l'envers, il devrait se balader au milieu de l'écran pour pouvoir le
   *  toucher ». Pendant le COMBAT (pas l'entrée — appelée après le bloc
   *  enter), il glisse en DOUCEUR dans la bande du milieu : y entre 0,28 × H
   *  et 0,52 × H, x entre 20 % et 80 % de W — une courbe LENTE (somme de deux
   *  sinus, périodes ≈ 9 s et 13 s ; les amplitudes BORDENT la bande, le
   *  glissement exponentiel supprime tout SAUT). Et il ne descend JAMAIS à
   *  moins de 160 px du vaisseau : si le vaisseau est SOUS lui à moins de
   *  160 px, il REMONTE. Le contact coque × coque (main.js — recul ZONES.pushK,
   *  pas de mort) paie désormais sa nouvelle altitude. */
  prismWander(dt) {
    const t = this.fightT;                     // l'horloge du combat — jamais de saut au démarrage
    const cx = W * 0.5, cy = H * 0.4;          // la bande du milieu : y ∈ [28 %, 52 %] de H
    const hx = W * 0.3, hy = H * 0.12;         // x ∈ [20 %, 80 %] de W — somme des amplitudes = 1 : BORDÉE
    const w9 = (Math.PI * 2) / 9, w13 = (Math.PI * 2) / 13; // les DEUX périodes (≈ 9 s · ≈ 13 s)
    const wx = cx + hx * (0.62 * Math.sin(t * w9) + 0.38 * Math.sin(t * w13 + 1.7));
    const wy = cy + hy * (0.62 * Math.sin(t * w13 + 0.9) + 0.38 * Math.sin(t * w9 + 2.6));
    const k = Math.min(1, dt * 2.5);           // la DOUCEUR : glissement — JAMAIS de saut, même au combat
    this.x += (wx - this.x) * k;
    this.y += (wy - this.y) * k;
    const sy = Number.isFinite(this.py) ? this.py : 745; // la hauteur du vaisseau (X13c ; 745 = son apex, BX7)
    if (sy > this.y && sy - this.y < 160) this.y = Math.min(this.y, sy - 160); // il REMONTE plutôt que de le frôler
    if (this.y < this.t.h / 2 + 20) this.y = this.t.h / 2 + 20; // garde-fou du HAUT — même loi que le tick général
  }

  /** PRI1a — LE PRISME (conception §7) : SON ANNEAU DE FACETTES + LA RÈGLE.
   *  Quatre facettes de verre (BOSS_DA.prisme.pal) tournent avec la coque.
   *  TÉLÉGRAPHE (prTele > 0) : LA facette prLit s'ILLUMINE — blanc + halo en
   *  'lighter'. ALIGNEMENT (openState = 2) : le CŒUR HEXAGONAL est dessiné
   *  BRILLANT et PULSÉ ('lighter') ; l'anneau figé forme une étoile régulière.
   *  Phase ≥ 2 : les jumeaux orbitent (losanges de verre — des POINTS DE
   *  RÉFRACTION, ils ne bloquent plus rien) ; leur recristallisation SE LIT
   *  (X11a — gardé). Coordonnées locales (le translate a eu lieu) ; zéro
   *  allocation : traits, arcs et constantes du module. */
  drawFacets(ctx, s) {
    const P = X11A.prisme; // l'orbite des jumeaux (phase ≥ 2) — le reste lit LA RÈGLE
    void s; // (la coque est Cuite ; tout ici sont des traits)
    const t = this.time;
    const fight = this.phase === 'fight';
    const R = this.t.size / 2 + 8; // l'anneau — MÊME rayon que subHit
    const align = this.openState === 2; // LA RÈGLE : le cœur hexagonal EST EXPOSÉ

    // ——— L'ANNEAU DES QUATRE FACETTES (arcs épais de verre — BOSS_DA)
    for (let k = 0; k < 4; k++) {
      const cA = this.spin + (k * Math.PI) / 2; // le CENTRE de la facette k
      const a0 = cA - Math.PI / 4 + 0.07, a1 = cA + Math.PI / 4 - 0.07; // les jointures se lisent
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = PRISM_LIGHT[k % 3];    // le verre + les arcs-en-ciel (DA)
      ctx.lineWidth = 13;                      // le VERRE épais se lit de loin
      ctx.beginPath();
      ctx.arc(0, 0, R, a0, a1);
      ctx.stroke();
    }

    // ——— LE TÉLÉGRAPHE (prTele > 0) : LA facette prLit S'ILLUMINE — blanc +
    // halo teinté en 'lighter'. La rotation ralentit (tickPrisme) puis se fige.
    if (fight && this.prTele > 0) {
      const cA = this.spin + (this.prLit * Math.PI) / 2;
      const a0 = cA - Math.PI / 4 + 0.07, a1 = cA + Math.PI / 4 - 0.07;
      const pu = 0.55 + 0.45 * Math.sin(t * 16); // elle CHARGE — ça pulsE vite
      ctx.globalCompositeOperation = 'lighter';  // le halo est ADDITIF : il BRÛLE
      ctx.strokeStyle = '#ffffff';               // LA FACETTE en BLANC
      ctx.globalAlpha = Math.min(1, pu);
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.arc(0, 0, R, a0, a1);
      ctx.stroke();
      ctx.strokeStyle = PRISM_LIT;               // son HALO teinté '#bfefff' (DA)
      ctx.globalAlpha = 0.45 * pu;
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.arc(0, 0, R, a0, a1);
      ctx.stroke();
      const HL = vfxReady('facette-highlight') ? vfxImg('facette-highlight') : null;
      if (HL) {                                  // PRI2 — LE SURBRILLISSEMENT posé sur la facette prLit :
        const kf = Math.min(1, 1 - this.prTele / P.teleDur); // progression du télégraphe (0 → 1)
        const hf = Math.min(3, (kf * 4) | 0);    // frames 0 → 3 SUR la durée du télégraphe
        const hw = R * 1.05;                     // ≈ largeur de cellule — la facette EST couverte
        ctx.globalAlpha = 0.9;                   // le composite 'lighter' est déjà posé ci-dessus
        ctx.save();                              // un pair save/restore — zéro allocation par image
        ctx.translate(Math.cos(cA) * R, Math.sin(cA) * R); // le CENTRE de la facette sur l'anneau
        ctx.rotate(cA);                          // TOURNÉ selon son orientation (spin + prLit·π/2)
        ctx.drawImage(HL, hf * 96, 0, 96, 96, -hw / 2, -hw / 2, hw, hw);
        ctx.restore(); // composite + alpha ENSEMBLE — zéro allocation par image
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    // ——— L'ALIGNEMENT (LA RÈGLE) : le CŒUR HEXAGONAL est EXPOSÉ — PRI2 : c'est
    // LE SPRITE core-hexagonal (EN BOUCLE, pic frame 4) qui LE PORTE, taille
    // ≈ l'hexagone actuel ×1,3 ; il REMPLACE l'hexagone dessiné en formes
    // (repli : halo large + cœur blanc nets, deux passes). L'anneau figé forme
    // l'étoile régulière. Coordonnées locales (le cœur est 0,0).
    if (align) {
      const pu = 0.55 + 0.45 * Math.sin(t * 9); // le cœur RESPIRE : « VULNÉRABLE » SE VOIT
      const hr = R * 0.4;                        // l'hexagone du cœur — lisible au-delà de la coque
      const CX = vfxReady('core-hexagonal') ? vfxImg('core-hexagonal') : null;
      if (CX) {                                  // ——— PRI2 : LE CŒUR HEXAGONAL EN SPRITE
        const cf = ((t * 10) | 0) % 6;           // BOUCLE ~10 images/s — le PIC (frame 4) LUMINE dans l'image
        const cw = hr * 2 * 1.3;                 // taille ≈ celle de l'hexagone actuel ×1,3
        ctx.save();                              // un pair save/restore — zéro allocation par image
        ctx.globalCompositeOperation = 'lighter'; // ADDITIF — le cœur BRÛLE de lumière
        ctx.globalAlpha = 0.5 + 0.5 * pu;        // il RESPIRE ENCORE (même étage que le cœur blanc)
        ctx.drawImage(CX, cf * 96, 0, 96, 96, -cw / 2, -cw / 2, cw, cw);
        ctx.restore(); // composite + alpha ENSEMBLE — zéro allocation par image
      } else {                                   // REPLI (formes) : halo large + cœur blanc net
        ctx.globalCompositeOperation = 'lighter';  // tout est ADDITIF : le cœur BRÛLE de lumière
        for (let pass = 0; pass < 2; pass++) {     // deux passes : halo large + cœur blanc net
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {            // l'hexagone (même formule que le bouclier BX1)
            const a = Math.PI / 6 + (Math.PI * 2 * i) / 6;
            const hx = Math.cos(a) * (hr + pass * 7), hy = Math.sin(a) * (hr + pass * 7);
            if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          if (pass === 0) {                        // LE HALO : large, teinté, transparent
            ctx.strokeStyle = PRISM_LIT;
            ctx.globalAlpha = 0.3 * pu;
            ctx.lineWidth = 14;
          } else {                                 // LE CŒUR : blanc, net, PULSÉ
            ctx.strokeStyle = '#ffffff';
            ctx.globalAlpha = 0.5 + 0.5 * pu;
            ctx.lineWidth = 3;
          }
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    // ——— PHASE ≥ 2 : LES JUMEAUX orbitent — des POINTS DE RÉFRACTION. Le
    // RAYON qui bloquait la zone est MORTE (PRI1a) : les faisceaux des
    // étapes 2-3 viendront s'y poser.
    if (this.phaseN >= 2) {
      for (let i = 0; i < 2; i++) {
        const sa = this.satA + i * Math.PI;
        const sx = Math.cos(sa) * P.reflOff, sy = Math.sin(sa) * P.reflOff; // local — l'orbite SE LIT
        if (this.reflCd[i] > 0) { // EN ÉCLATS : la recristallisation SE LIT (X11a — gardé)
          const f = 1 - this.reflCd[i] / P.respawnT; // le joueur compte le retour
          ctx.strokeStyle = this.t.color;
          ctx.globalAlpha = 0.25 + f * 0.2;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([3, 7]);
          ctx.lineDashOffset = -t * 24;
          ctx.beginPath();
          ctx.arc(sx, sy, P.reflR * (0.5 + f * 0.4), 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          continue;
        }
        // PRI1a : LE RAYON cœur→jumeau est mort (il ne bloquait plus) —
        // place au JUMEAU, point de réfraction des faisceaux (étapes 2-3).
        // LE JUMEAU : un losange de verre — atteint, il ÉCLATE en 2 orbes
        const r = P.reflR * 0.7;
        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = 0.85 + 0.1 * Math.sin(t * 3 + i);
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(sx, sy - r);
        ctx.lineTo(sx + r * 0.72, sy);
        ctx.lineTo(sx, sy + r);
        ctx.lineTo(sx - r * 0.72, sy);
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  /** L'accent en rgba(…,0.35) — pré-calculé UNE fois par couleur (cuit). */
  accentGlow() {
    const m = glowCache.get(this.accent);
    if (m) return m;
    const n = parseInt(this.accent.slice(1), 16);
    const g = `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},0.35)`;
    glowCache.set(this.accent, g); // couleurs finies : cache borné par ACCENTS
    return g;
  }
}

const glowCache = new Map(); // accent → rgba(...,0.35) (mémoïsé à la volée)
// ——— PRI1a : LA DA DU PRISME AU DESSIN — l'arc-en-ciel du VERRE (l'anneau des
// facettes) et le tint du halo de la facette qui s'ILLUMINE (le télégraphe).
// Constantes du module : la boucle de dessin ne ALLOQUE RIEN (règle des pools).
const PRISM_LIGHT = ['#8fd0ff', '#f2a9e8', '#ffffff']; // BOSS_DA.prisme.pal — verre + arcs-en-ciel (k % 3 : quatre facettes)
const PRISM_LIT = '#bfefff';     // PRI1a : le tint du halo de la facette qui s'illumine (télégraphe · cœur aligné)
const PRISME_SPIN_W = 0.7;       // rad/s — la rotation de l'anneau : MÊME valeur que le tick générique (update) ; PRI1a : le télégraphe la freine et l'alignement la FIGE (tickPrisme retire l'excès)
// ——— PRI1b : LE RAYON RÉFRACTÉ (attaque 1/3) — horloges et géométrie. Constantes
// du module : la boucle de dessin ne ALLOQUE RIEN (règle des pools).
const PR_RF_CAB = 1;             // s — le CABRAGE : la facette face au joueur s'illumine, la visée suit…
const PR_RF_LOCK = 0.2;          // s — …puis la ligne de visée SE FIGE ça avant le tir
const PR_RF_FIRE = 0.6;          // s — la durée du TIR (les faisceaux vivent ça, puis se libèrent — CHI8)
const PR_RF_CAD = [3.4, 3.2];    // s — la cadence entre deux rayons : P1 · P2 (P3 : l'étape 3 tranchera)
const PR_RF_REF = 240;           // px — P1 : le point de réfraction est À ÇA vers le joueur (P2 : les jumeaux, reflOff)
const PR_RF_RGB = ['#ff4d6d', '#ffd166', '#4dd2ff']; // PRI6 : l'arc-en-ciel du VERRE — rose · ambre · cyan (IDENTITÉ du Prisme)
const PR_RF_RB = [-5, 0, 5];     // PRI6 : px — décalages perpendiculaires des trois traits (l'arc-en-ciel SE LIT, P1 ET P2)
// —— PRI1c : ANNEAU D'ÉCLATS (attaque 2/3 — P2+) et LASER SPIRALE (P3). Constantes
// du module : la boucle de dessin ne ALLOQUE RIEN (règle des pools).
const PR_AT_CAD = [3.4, 3.2];    // s — créneaux du SCHEDULEUR : P1 (rayon seul) · P2/P3 (alternance rayon/anneau)
const PR_AN_ANN = 1;             // s — l'annonce de l'onde (pushRing la clamp à ≥ 0,8 ; vision : ≥ 0,9)
const PR_AN_V = 300;             // px/s — la vitesse d'expansion de l'onde
const PR_AN_W = 16;              // px — l'épaisseur de l'onde (le contrat dangers)
const PR_AN_GRAZE = 22;          // px — la marge de frôlement (fx 'ralenti' porte le contrat)
const PR_AN_NOTCH = 0.6;         // rad — LE TROU de l'onde (jamais pile vers le joueur)
const PR_AN_SHARDS = 12;         // les ÉCLATS radiaux — tirs pushSigAt lents + traînée
const PR_AN_SHV = 150;           // px/s — la vitesse des éclats (LENTS : on les traverse)
const PR_SP_CAD = 9;             // s — P3 : la spirale RAFLE un créneau toutes les ÇA (entre-temps rayon/anneau)
const PR_SP_CHG = 1.1;           // s — la CHARGE : étincelles aspirées, charge-glow qui rétrécit
const PR_SP_FIRE = 3.5;          // s — la durée du TIR (puis CHI8 : prRelSpir)
const PR_SP_ARMS = 3;            // bras — le contrat FX4 (main.js teste dn.arms)
const PR_SP_CURL = 2.2;          // rad — l'enroulement TOTAL du rayon r au rayon len
const PR_SP_R = 40;              // px — le trou central (le contrat FX4)
const PR_SP_LEN = 520;           // px — le rayon final des bras
const PR_SP_WD = 16;             // px — l'épaisseur d'un bras
const PR_SP_HUES = ['#ff4d6d', '#ffd166', '#4dd2ff']; // PRI8 — CHAQUE BRAS A SA TEINTE (bras 0 rouge-rose · bras 1 or · bras 2 cyan — l'écho des filets réfractés)
const PR_SP_W = 0.9;             // rad/s — la rotation de `ang` (le SENS est tiré au sort au départ)
const PR_SP_STEPS = 24;          // la polyligne de chaque bras (dessin — même courbe que main.js teste)
// —— ECL2 : LES ATTAQUES DU SOLEIL (étape 2/4 — ÉRUPTION SOLAIRE ⇄ ORBES DE
// LUMIÈRE). Constantes du module : la boucle de dessin ne ALLOQUE RIEN.
const ECL2_CAD = 3.2;            // s — une attaque toutes les ÇA (état SOLEIL, au repos)
const ECL2_ERU_ANN = 1.0;        // s — l'annonce de l'ÉRUPTION : le disque GONFLE et BLANCHIT + flammèches
const ECL2_ERU_V = 280;          // px/s — la vitesse d'expansion de l'onde (pushRing)
const ECL2_ERU_W = 18;           // px — l'épaisseur de l'onde (le contrat dangers)
const ECL2_ERU_GRAZE = 22;       // px — la marge de frôlement (fx 'ebloui' porte le contrat)
const ECL2_ERU_SH = 10;          // les ÉCLATS radiaux — tirs pushSigAt TEINTÉS OR
const ECL2_ERU_SHV = 160;        // px/s — la vitesse des éclats (LENTE : on les traverse)
const ECL2_ORB_ANN = 0.9;        // s — l'annonce des ORBES : trois points lumineux naissent autour du disque
const ECL2_ORB_N = 3;            // le nombre d'orbes — CHACUNE une entrée 'disc' du contrat
const ECL2_ORB_V = 90;           // px/s — la vitesse des orbes (LENTES : elles se lisent)
const ECL2_ORB_TURN = 1.6;       // rad/s — le GUIDAGE LÉGER vers le joueur (elles ravalient, jamais ne pivotent sec)
const ECL2_ORB_LIFE = 5;         // s — la vie d'une orbe (sortie d'écran comprise) : puis elle se LIBÈRE (CHI8)
const ECL2_ORB_R = 14;           // px — le rayon de sa entrée 'disc' (fx 'ebloui')
const ECL2_ORB_GRAZE = 18;       // px — la marge de frôlement du 'disc'
const ECL2_ORB_SPAWN = 84;       // px — elles naissent AUTOUR du disque (demi-corps ≈ 70), puis voleter
const ECL2_TR_N = 6;             // les points de la TRAÎNÉE par orbe — pool alloué au spawn
// —— ECL3 : LES ATTAQUES DE LA LUNE (étape 3/4 — ORBES D'OMBRE ⇄ RAYON DE
// COURONNE dès P2). Constantes du module : la boucle de dessin ne ALLOQUE RIEN.
const ECL3_MOB_N = 4;            // les ORBES D'OMBRE — CHACUNE une entrée 'disc' du contrat
const ECL3_MOB_V = 80;           // px/s — la vitesse des ombres (plus LENTES que la lumière)
const ECL3_MOB_COL = '#241040';  // le corps NOIR-VIOLET des orbes d'ombre (le noir se lirait mal seul)
const ECL3_MOB_ACC = '#7a5cff';  // l'accent VIOLET (halo + traînée — teinte de la LUNE)
const ECL3_CR_ANN = 1.0;         // s — l'annonce du RAYON DE COURONNE : la ligne SUIT le joueur…
const ECL3_CR_LOCK = 0.2;        // s — …puis ELLE SE FIGE (la direction est PLANTÉE dans les 0,2 dernières s)
const ECL3_CR_SWEEP = 1.6;       // s — le BALAYAGE du rayon autour de la direction figée
const ECL3_CR_SW = 0.6;          // rad — l'amplitude du balayage (± ÇA autour de la figée)
const ECL3_CR_W = 16;            // px — l'épaisseur du rayon (entrée 'beam' du contrat)
const ECL3_CR_GRAZE = 24;        // px — la marge de frôlement (fx 'ralenti' porte le contrat)
const ECL3_CR_COL = '#b48cff';   // le violet DU MOYEN trait (la couronne SE LIT)
const ECL3_CR_CORE = '#9a7bff';  // la teinte de la planche `laser-core-beam` (cuit UNE fois)
// —— ECL4 : LES PHASES (étape 4/4 — COMBOS P2 · STROBE photosensible + LA
// SPIRALE P3 en écho au Prisme). Constantes du module : la boucle de dessin
// ne ALLOQUE RIEN (règle des pools).
const ECL4_ST_HZ = 2.5;          // Hz — le STROBE d'inversion P3 : alternance À ÇA MAX (jamais plus)
const ECL4_ST_A = '#b8862a';     // l'or SOMBRE du strobe — contraste MODÉRÉ (jamais blanc pur…)
const ECL4_ST_B = '#4b3a8f';     // …jamais noir : le violet SOMBRE de la lune ↔ l'or, en FONDU SINUSOÏDAL
const ECL4_SP_ARMS = 2;          // bras — l'ÉCHO AU PRISME À DEUX BRAS (le contrat FX4, main.js le teste)
const ECL4_SP_CURL = 1.8;        // rad — l'enroulement TOTAL du rayon r au rayon len
const ECL4_SP_R = 40;            // px — le trou central (le contrat FX4)
const ECL4_SP_LEN = 460;         // px — le rayon final des bras
const ECL4_SP_WD = 14;           // px — l'épaisseur d'un bras (entrée 'spiral' du contrat)
const ECL4_SP_GRAZE = 22;        // px — la marge de frôlement (fx 'ebloui' soleil · 'ralenti' lune)
const ECL4_SP_W = 0.8;           // rad/s — la rotation de `ang` (le SENS est tiré au sort au départ)
const ECL4_SP_ANN = 1.0;         // s — l'annonce : LA CHARGE AU CENTRE (règle permissive 0,9-1,1 s)
const ECL4_SP_FIRE = 2.5;        // s — la durée du TIR (puis CHI8 : eclRelSp libère la case)
const ECL4_SP_STEPS = 20;        // la polyligne de chaque bras (dessin — la MÊME courbe que main.js teste)

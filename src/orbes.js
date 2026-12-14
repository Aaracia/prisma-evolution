// ——— X10a LES ORBES ENNEMIES, puis X13a LE RETOUR JOUEUR : « les projectiles
// rouges partent de n'importe où et il y a des pointillés rouges bizarres ».
// NOUVEAU CONTRAT DE L'ANNONCE — l'orbe part TOUJOURS de son tireur :
//   · UNE SEULE apparence pour tout le jeu : gros (rayon 9 px), LENT
//     (~140 px/s), cœur blanc, halo rouge vif, contour noir 2 px ;
//   · annoncée 0,6 s AVANT le départ SUR LE TIREUR LUI-MÊME : l'ennemi qui va
//     tirer s'allume en rouge (coque pré-cuite, enemies.js) + un ANNEAU rouge
//     PLEIN qui se resserre sur son canon (rayon 22 → 6 px), puis l'orbe part.
//     Adieu les lignes pointillées : lisibles d'un coup d'œil ;
//   · PLAFOND GLOBAL (6, boss vivant 8) VÉRIFIÉ À LA DEMANDE : plein → la
//     demande est REFUSÉE (l'ennemi ne tire pas, il retentera à son cycle
//     suivant). PLUS DE FILE D'ATTENTE : l'orbe suit la position ACTUELLE de
//     son tireur au départ ; si le tireur est mort/parti, la demande MEURT.
// Data-driven : TOUTES les valeurs sont dans la table ORBE, en tête de fichier.
// Zéro allocation : pools PRÉ-ALLOUÉS réécrits en round-robin (le plus vieux
// est ÉCRASÉ, jamais alloué) ; le sprite est CUIT au prewarm (« canvas run +0 »).

import { W, H } from './constants.js';

export const ORBE = {
  R: 9,           // px : rayon de l'orbe (grosse — elle se voit)
  V: 154,         // px/s : vitesse — X16e : 140 → 154 (écart initial ×1,2 ÷2 — FIRE_MUL)
  ANN_T: 0.6,     // s : l'annonce précède le départ (anneau qui se resserre)
  CAP: 6,         // plafond GLOBAL d'orbes ennemies à l'écran
  CAP_BOSS: 8,    // …quand un BOSS vit : il peut monter à 8
  RING0: 22,      // px : rayon initial de l'anneau d'annonce (X13a)
  RING1: 6,       // px : … rayon final — l'anneau SE RESSERRE sur le canon
};

const ORB_N = 24;   // pool d'ORBES vivantes (borne : plafond × vagues + marge)
const PEND_N = 48;  // pool des tirs ANNONCÉS (l'anneau tourne chez le tireur)

const orbs = [];    // { x, y, vx, vy, owner, live, grazed, aim }
for (let i = 0; i < ORB_N; i++) orbs.push({ x: 0, y: 0, vx: 0, vy: 0, owner: null, live: false, grazed: false, aim: false });
// `ox/oy` : l'ANCRE relative au tireur (sa partie qui tire — tête, tourelle…) ;
// `fx/fy` : le point ABSOLU quand il n'y a pas de tireur (fusée, mine).
const pend = [];    // { a, ox, oy, fx, fy, t, owner, live, aim }
for (let i = 0; i < PEND_N; i++) pend.push({ a: 0, ox: 0, oy: 0, fx: 0, fy: 0, t: 0, owner: null, live: false, aim: false });

let orbHead = 0;    // round-robin : le plus vieux est ÉCRASÉ, jamais alloué
let pendHead = 0;
let capNow = ORBE.CAP; // plafond COURANT — posé par tickOrbes (la sonde du banc le lit)

/** Le sprite CUIT au chargement : cœur blanc, halo rouge vif, contour noir.
 *  X16g — DEUX versions : l'orbe ANNONCÉE (visée, `aimed`) porte en plus un
 *  LISÉRÉ ROUGE clair + une auréole — se reconnaître d'un coup d'œil que le
 *  tir VISAIT le joueur (40 % des tireurs) ou sa position anticipée (15 %). */
const spr = { img: null, S: 0 };
const sprAim = { img: null, S: 0 };

function bakeOrb(aimed) {
  const pad = 8;                       // la marge du halo (cuit UNE fois)
  const S = (ORBE.R + pad) * 2;
  const cv = document.createElement('canvas');
  cv.width = S * 2;                    // ×2 interne : net sur écran Retina
  cv.height = S * 2;
  const g = cv.getContext('2d');
  g.scale(2, 2);
  const c = S / 2;
  // Halo rouge vif (le flou est CUIT ici — jamais recalculé en combat)…
  g.shadowColor = '#ff3b3b';
  g.shadowBlur = 9;
  g.fillStyle = '#ff3b3b';
  g.beginPath();
  g.arc(c, c, ORBE.R, 0, Math.PI * 2);
  g.fill();
  g.fill();                            // second passage : un halo plus riche
  // …puis le CONTOUR NOIR 2 px : les orbes sont les seuls objets VIFS.
  g.shadowBlur = 0;
  g.strokeStyle = '#0b1020';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(c, c, ORBE.R, 0, Math.PI * 2);
  g.stroke();
  if (aimed) { // X16g — LE LISÉRÉ ROUGE : anneau clair juste sous le contour
    g.strokeStyle = '#ffb0b0';         // + l'auréole : la cible SE LIT petite
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(c, c, ORBE.R - 2.5, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = '#ff8080';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(c, c, ORBE.R + 2.5, 0, Math.PI * 2);
    g.stroke();
  }
  // Le cœur blanc — plus PETIT si visé : le rouge domine (le liseré mord).
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(c, c, ORBE.R * (aimed ? 0.28 : 0.45), 0, Math.PI * 2);
  g.fill();
  return { img: cv, S };
}

export function prewarmOrbeSprites() {
  spr.img = bakeOrb(false).img;
  spr.S = (ORBE.R + 8) * 2;
  const a = bakeOrb(true);
  sprAim.img = a.img;
  sprAim.S = a.S;
}

/** Demande un tir. Renvoie TRUE si l'annonce naît chez le tireur, FALSE si le
 *  plafond est PLEIN (la demande est REFUSÉE — l'ennemi retentera à son
 *  prochain cycle). L'ancre est relative au tireur : l'orbe partira de SA
 *  position actuelle (0,6 s plus tard), pas d'un point mort.
 *  X16g `aim` : le tir VISAIT le joueur — son orbe naît avec le LISÉRÉ ROUGE. */
export function orbeRequest(x, y, angle, owner = null, aim = false) {
  if (orbeCount() >= capNow) return false; // REFUSÉE : plus de file d'attente
  const p = pend[pendHead];
  pendHead = (pendHead + 1) % PEND_N;   // pool plein : le plus vieux ÉCRASÉ
  p.a = angle;
  p.t = ORBE.ANN_T;
  p.aim = aim;                          // X16g : le liseré voyage avec la demande
  p.owner = owner;                      // VAMPIRIQUE : le tireur se connaît
  if (owner) { p.ox = x - owner.x; p.oy = y - owner.y; } // l'ancre SUR sa partie
  else { p.ox = 0; p.oy = 0; p.fx = x; p.fy = y; }       // point fixe (mine…)
  p.live = true;
  return true;
}

/** Orbes VIVANTES à l'écran (plafond, sonde de banc, captures). */
export function orbeCount() {
  let n = 0;
  for (let i = 0; i < ORB_N; i++) if (orbs[i].live) n++;
  return n;
}

/** Tirs ANNONCÉS (l'anneau tourne chez le tireur) — sonde + capture. */
export function orbePending() {
  let n = 0;
  for (let i = 0; i < PEND_N; i++) if (pend[i].live) n++;
  return n;
}

/** Fait vivre le système : annonces → départs (depuis le tireur VIVANT) → chute.
 *  `cap` : plafond courant (ORBE.CAP, ou ORBE.CAP_BOSS si un boss vit) — c'est
 *  LUI que orbeRequest compare à orbeCount() à la demande.
 *  `grav` : { x, y, r2, f } optionnel — le CHAMP DE GRAVITÉ ralentit les
 *  tirs ennemis de la carte (facteur f dans r2 px). Zéro allocation. */
export function tickOrbes(dt, cap, grav = null) {
  capNow = cap;
  for (let i = 0; i < PEND_N; i++) {
    const p = pend[i];
    if (!p.live) continue;
    p.t -= dt;                          // l'annonce compte à rebours…
    if (p.t > 0) continue;
    // …puis l'orbe PART DE SON TIREUR : position ACTUELLE du tireur + l'ancre.
    // Tireur mort ou parti → la demande est ANNULÉE (pas d'orbe fantôme).
    let px, py;
    if (p.owner) {
      if (p.owner.dead) { p.live = false; continue; }
      px = p.owner.x + p.ox; py = p.owner.y + p.oy;
    } else { px = p.fx; py = p.fy; }
    const o = orbs[orbHead];
    orbHead = (orbHead + 1) % ORB_N;    // pool plein : le plus vieux ÉCRASÉ
    o.x = px; o.y = py;
    o.vx = Math.cos(p.a) * ORBE.V;
    o.vy = Math.sin(p.a) * ORBE.V;
    o.owner = p.owner;
    o.aim = p.aim;                      // X16g : le liseré rouge suit l'orbe
    o.grazed = false;
    o.live = true;
    p.live = false;                     // parti : l'annonce se tait
  }
  for (let i = 0; i < ORB_N; i++) {
    const o = orbs[i];
    if (!o.live) continue;
    let k = 1;
    if (grav) {
      const dx = o.x - grav.x, dy = o.y - grav.y;
      if (dx * dx + dy * dy < grav.r2) k = grav.f; // GEL de zone : ils ralentissent
    }
    o.x += o.vx * dt * k;
    o.y += o.vy * dt * k;
    if (o.y > H + 30 || o.x < -30 || o.x > W + 30) o.live = false; // hors écran
  }
}

/** DESSIN (X13a) : SUR CHAQUE TIREUR, l'anneau rouge PLEIN qui se resserre —
 *  rayon 22 → 6 px pendant l'annonce, plus intense en approchant du départ.
 *  L'anneau suit le tireur VIVANT (il bouge avec lui) : « cet ennemi-là va
 *  tirer » se lit d'un coup d'œil, sans une seule ligne pointillée. */
export function drawOrbeRings(ctx) {
  ctx.strokeStyle = '#ff3b3b'; // le rouge des orbes — une seule famille
  ctx.lineWidth = 2.5;
  for (let i = 0; i < PEND_N; i++) {
    const p = pend[i];
    if (!p.live) continue;
    let px, py;
    if (p.owner) {
      if (p.owner.dead) continue; // mort : l'anneau meurt avec lui
      px = p.owner.x + p.ox; py = p.owner.y + p.oy;
    } else { px = p.fx; py = p.fy; }
    const f = Math.max(0, p.t) / ORBE.ANN_T;   // 1 → 0 : l'anneau SE RESSERRE
    const r = ORBE.RING1 + (ORBE.RING0 - ORBE.RING1) * f;
    ctx.globalAlpha = 0.35 + (1 - f) * 0.6;    // il s'intensite en se contractant
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function drawOrbes(ctx) {
  const img = spr.img, S = spr.S;
  for (let i = 0; i < ORB_N; i++) {
    const o = orbs[i];
    // X16g : les orbes VISÉES portent le LISÉRÉ ROUGE (sprite cuit aussi).
    if (!o.live) continue;
    ctx.drawImage(o.aim ? sprAim.img : img, o.x - S / 2, o.y - S / 2, S, S);
  }
}

/** Le tableau des orbes vivantes (collisions côté main.js — lecture seule). */
export function liveOrbes() { return orbs; }

/** Tout éteindre (fin de vague, boss parti, relance) — arène propre. */
export function drainOrbes() {
  for (let i = 0; i < ORB_N; i++) orbs[i].live = false;
  for (let i = 0; i < PEND_N; i++) pend[i].live = false;
}
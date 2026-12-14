// ——— Les vaisseaux de la flotte : chacun SA mécanique, jamais deux stats.
// Triangle Assommoir : L'ÉCLAIR esquive (vitesse pure), L'ORBITEUR désamorce
// (satellites dévoreurs de tirs), LE BRASEUR plonge (×2 dégâts de près).
// Data-driven : ajouter un vaisseau = une entrée ici + sa coque dans drawShipShape().

import { COLORS } from './constants.js';

// X14a2 : SHIP_ORDER et STAT_LABELS sont MORTS — les 6 vaisseaux vivent dans
// la table VAISSEAUX (vaisseaux.js) et SHIP_IDS en donne l'ordre.

export const CLOSE_RANGE = 170;   // rayon de la zone « ×2 dégâts » du Braseur
export const SAT_RELOAD = 0.8;    // rechargement d'un satellite (s) — dans main.js aussi
export const SAT_R = 30;          // rayon d'orbite des satellites
export const MIRROR_R = 46;       // rayon de l'aura MIROIR (les tirs y repartent en sens inverse)
// Plafonds de cumul des boosts temporaires (secondes) : re-ramasser AJOUTE
// sa durée jusqu'au plafond — lu par main.js (application) et player.js (anneaux).
export const BOOST_CAPS = { mirror: 24, prisme: 24, ghost: 12 };
// ——— X10a LE DÉFLECTEUR (nouveau système de défensive — remplace les POINTS
// DE BOUCLIER et le MIROIR À CHARGES de X9d) — table data-driven :
//   · un arc ÉTROIT au-dessus du vaisseau (± HALF °), TOUJOURS ACTIF : une
//     orbe attrapée par l'arc REBONDIT et devient un tir allié très puissant
//     (× RET_MUL un tir du joueur, traînée dorée) — bien se placer pour
//     renvoyer devient LE geste d'adresse ;
//   · une orbe qui touche la coque HORS de l'arc : seulement le COMBO qui
//     retombe à zéro + INVULN s — rien d'autre (pas d'or perdu, pas de bonus) ;
//   · X16b capsule BOUCLIER : +1 BOUCLIER (plafond BOUCLIERS_MAX) — l'arc
//     s'ÉLARGIT à ± WIDE ° TANT QU'UN bouclier tient (plus de chronomètre),
//     et il saute À LA PLACE d'une vie quand un ennemi touche le bas ;
//   · capsule MIROIR : MIR_T s — toute orbe qui touche la coque, MÊME hors de
//     l'arc, est renvoyée (ce n'est plus permanent) ;
//   · MIROIR PERMANENT + cartes de bouclier : arc plus large / orbes renvoyées
//     plus puissantes (× MIR_PERM) / renvoi qui se DIVISE EN 3 (RIPOSTE).
export const DEFLECT = {
  HALF: 25,        // ° : demi-angle de l'arc de base (étroit — ça se vise)
  WIDE: 50,        // ° : …élargi par la capsule BOUCLIER
  GLAS: 20,        // ° : …rétréci par CANON DE VERRE (le prix du verre)

  MIR_T: 8,        // s : durée du renvoi TOTAL (capsule MIROIR)
  RET_MUL: 10,     // × : dégâts d'une orbe renvoyée (vs un tir du joueur)
  MIR_PERM: 2,     // × : MIROIR PERMANENT double la morsure du renvoi
  INVULN: 1,       // s : invulnérabilité après une orbe reçue hors arc
};

export const SHIPS = {
  eclair: {
    name: "L'ÉCLAIR",
    color: '#6ee7ff',      // bleu glacier — la vitesse pure
    speedMul: 1.4,         // très vif…
    hitMul: 0.72,          // …et fin : difficile à toucher
    fireMul: 1,            // cadence normale (l'ancienne rafale bonus est partie)
    dmg: 1,
    wide: false,
    bulletMul: 1.15,       // projectiles nerveux (sensoriel)
    orbit: false,
    startLives: 3,
    stats: [3, 2, 1],      // VITESSE / TIR / SOLIDITÉ (cartes de sélection)
  },
  orbiteur: {
    name: "L'ORBITEUR",
    color: COLORS.bullet,  // cyan-blanc — l'éclat de la flotte
    speedMul: 0.95,        // allure moyenne…
    hitMul: 1,
    fireMul: 1,            // …dégâts normaux : sa force est mécanique
    dmg: 1,
    wide: false,
    bulletMul: 1,
    orbit: true,           // deux satellites dévorent les tirs ennemis
    startLives: 3,
    stats: [2, 2, 3],      // survit aux tempêtes de balles (dévoration)
  },
  braseur: {
    name: 'LE BRASEUR',
    color: '#ffb347',      // ambre — la braise qui plonge
    speedMul: 0.85,        // lourd…
    hitMul: 1.25,          // …grosse cible : il vit dans le danger
    fireMul: 1,
    dmg: 1,                // ×2 à courte portée (CLOSE_RANGE) — porté par main.js
    wide: false,
    bulletMul: 1,
    hot: true,             // dégâts doublés quand l'ennemi est proche du vaisseau
    startLives: 3,
    stats: [1, 3, 2],      // fait fondre boss & colonnes de près
  },
};

/**
 * Néon « DOUBLE TRAIT » : un tracé large à faible alpha (le halo) puis le trait
 * net par-dessus — le même rendu que shadowBlur, sans jamais le recalculer.
 * Le chemin courant est réutilisé par les deux strokes (il persiste).
 */
export function neonStroke(ctx, color, lw = 2.5) { // X6a : exporté — les coques du hangar la réutilisent
  const ga = ctx.globalAlpha;
  ctx.strokeStyle = color;
  ctx.globalAlpha = ga * 0.28; // halo large et faible…
  ctx.lineWidth = lw + 3.5;
  ctx.stroke();
  ctx.globalAlpha = ga;        // …puis l'arête nette.
  ctx.lineWidth = lw;
  ctx.stroke();
}

/**
 * Dessine un vaisseau centré sur l'origine (partagé entre le jeu et les
 * cartes du menu). `t` pilote l'animation (flamme, pulsations).
 */
export function drawShipShape(ctx, kind, t = 0) {
  const s = SHIPS[kind] ?? SHIPS.orbiteur;

  // Flamme du moteur : triangle qui vacille (petit juice gratuit).
  const f = 7 + Math.sin(t * 42) * 3;
  ctx.fillStyle = 'rgba(255, 179, 71, 0.85)';
  ctx.beginPath();
  if (kind === 'braseur') {
    ctx.moveTo(-7, 15); ctx.lineTo(0, 16 + f); ctx.lineTo(7, 15);
  } else {
    ctx.moveTo(-4, 12); ctx.lineTo(0, 13 + f); ctx.lineTo(4, 12);
  }
  ctx.closePath();
  ctx.fill();

  if (kind === 'eclair') {
    // Dart effilé : l'éclair, taillé pour esquiver.
    ctx.fillStyle = '#08222b';
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(7, 14);
    ctx.lineTo(0, 8);
    ctx.lineTo(-7, 14);
    ctx.closePath();
    ctx.fill();
    neonStroke(ctx, s.color); // coque : double trait néon, zéro shadowBlur
    // Détail : liseré spine centrale (fin, sans halo).
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(0, 6);
    ctx.stroke();
  } else if (kind === 'braseur') {
    // Forteresse hexagonale, cœur blanc pulsant.
    ctx.fillStyle = '#2b2410';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2; // sommet en haut
      const px = Math.cos(a) * 20;
      const py = Math.sin(a) * 18.5 + 1;         // hexagone légèrement aplati
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    neonStroke(ctx, s.color); // coque : double trait néon
    // Cœur d'énergie : bat au rythme de 6 hertz.
    const pulse = 3.2 + Math.sin(t * 6) * 1.2;
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath();
    ctx.arc(0, 1, pulse, 0, Math.PI * 2);
    ctx.fill();
  } else { // orbiteur (référence) : jewel losangé — les satellites font le reste.
    ctx.fillStyle = '#10263a';
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(13, 0);
    ctx.lineTo(0, 15);
    ctx.lineTo(-13, 0);
    ctx.closePath();
    ctx.fill();
    neonStroke(ctx, s.color); // coque : double trait néon
    // Facette : cœur lumineux qui respire.
    ctx.fillStyle = '#eafffb';
    ctx.beginPath();
    ctx.arc(0, -1, 2.6 + Math.sin(t * 5) * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Satellite dévoreur de tirs (Orbiteur) : éteint pendant son rechargement. */
export function drawSatellite(ctx, x, y, ready) {
  ctx.save();
  // « Halo » par DOUBLE DISQUE (large faible alpha + net) au lieu du shadowBlur.
  if (ready) {
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#7dff8a';
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = 'rgba(125, 255, 138, 0.3)';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2); // l'auréole du rechargement, faible
    ctx.fill();
  }
  ctx.fillStyle = ready ? '#7dff8a' : 'rgba(125, 255, 138, 0.45)';
  ctx.beginPath();
  ctx.arc(x, y, ready ? 4.5 : 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
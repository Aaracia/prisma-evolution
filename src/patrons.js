// ——— X4a : LES PATRONS GÉOMÉTRIQUES (v0.12.1) — la table des DIEUX —————————
// Inspo HADES : chaque bonus appartient à un PATRON — nom, FORME, COULEUR et
// style. Règle d'or n°2 du ROADMAP : UNE COULEUR = UNE FAMILLE de bonus
// partout. Cinq familles :
//   TRIANGLE  → dégâts, cadence, perforation      (RAPIDE · PERCE · FRENÉSIE…)
//   CERCLE    → défense, boucliers, renvoi        (BOUCLIER · MIROIR · VIE…)
//   CARRÉ     → contrôle : ralentir, figer, zones (SILLAGE · CONTRE-TEMPS)
//   HEXAGONE  → multiplication : tirs, orbes      (TRIPLE · PRISME · ORBITALES)
//   ÉTOILE    → chaos : explosions, chaînes       (MISSILE · DÉTONATEUR…)
// Les CAPSULES prennent la forme du patron (powerups.js), les CARTES le cadre
// et le badge de leur couleur (cards.js), l'écran BUILD groupe par patron.
// LES ICÔNES sont CUITES ICI (forme pleine dans la couleur + liseré blanc) :
// le dessin en combat n'est qu'un drawImage — « canvas run +0 ».

export const PATRONS = {
  tri: { nom: 'LE TRIANGLE', forme: 'triangle', couleur: '#ff4d4d', style: 'dégâts, cadence, perforation' },
  cer: { nom: 'LE CERCLE',   forme: 'cercle',   couleur: '#2f7bff', style: 'défense, boucliers, renvoi' },
  car: { nom: 'LE CARRÉ',    forme: 'carré',    couleur: '#7cc914', style: 'contrôle : ralentir, figer, zones' },
  hex: { nom: "L'HEXAGONE",  forme: 'hexagone', couleur: '#22d3c5', style: 'multiplication : tirs, orbes, échos' },
  // X10b — DA : « les spirales ne sont pas dans la DA et prennent trop de
  // place ». Le patron violet EST DÉSORMAIS L'ÉTOILE à cinq branches — la
  // même forme que la coque VORTEX de X6a, nette comme les autres patrons.
  spi: { nom: "L'ÉTOILE",    forme: 'etoile',   couleur: '#b06cff', style: 'chaos : explosions, chaînes, missiles' },
};

/** Ordre STABLE d'itération (groupements du BUILD, pré-cuisson des icônes). */
export const PATRON_ORDER = ['tri', 'cer', 'car', 'hex', 'spi'];

// ——— X4c : LE VAISSEAU RACONTE LE BUILD. L'investissement par patron
// (Σ niveaux de modules + cartes, même lecture que l'écran BUILD) déclenche
// des PALIERS : à 2 / 5 / 9 investis, le patron GREFFE des pièces sur la
// coque. La table GEAR_PLAN décrit, par patron × palier, les pieces CUITES
// ci-dessous : `statics` = une pièce par palier (CUMULATIF — la pièce du
// palier N contient les précédentes, ou null si rien de statique), `rotors`
// = pièces animées (spin : tourne lentement · orbit : n exemplaires sur un
// cercle). Le dessin en combat = drawImage + rotation, aucun path.
export const GEAR_TIERS = [2, 5, 9]; // paliers d'investissement (×N INVESTI)

/** Le palier d'un patron pour un investissement donné (0 = nu). */
export function tierOf(invested) {
  let t = 0;
  for (const th of GEAR_TIERS) if (invested >= th) t++;
  return t;
}

/** Le plan de greffes : par patron, pièces statiques (par palier) + rotors. */
const GEAR_PLAN = {
  tri: { // ailerons (2) → pointe de proue (5) → lames arrière (9) : TOUT statique
    statics: ['tri1', 'tri2', 'tri3'], rotors: [],
  },
  cer: { // anneau fin (2) → demi-cercles-boucliers (5) → halo double TOURNANT (9)
    statics: ['cerRing', 'cerShield', 'cerShield'],
    rotors: [{ kind: 'spin', sprite: 'cerHalo', tier: 3, speed: 0.45 }],
  },
  car: { // plaques de flanc (2) → cadre carré TOURNANT (5) → cubes en orbite (9)
    statics: ['carPlate', 'carPlate', 'carPlate'],
    rotors: [
      { kind: 'spin', sprite: 'carFrame', tier: 2, speed: -0.3 },
      { kind: 'orbit', sprite: 'carCube', tier: 3, n: 4, r: 60, speed: 0.8 },
    ],
  },
  hex: { // 2 drones qui suivent (2) → 4 (5) → grille hexagonale SOUS la coque (9)
    statics: [null, null, 'hexGrid'],
    rotors: [
      { kind: 'orbit', sprite: 'hexDrone', tier: 1, only: 1, n: 2, r: 26, speed: 0.9, a0: Math.PI / 2 },
      { kind: 'orbit', sprite: 'hexDrone', tier: 2, n: 4, r: 30, speed: -0.7 },
    ],
  },
  spi: { // traînée EN ÉCLATS D'ÉTOILE (2) → plus longue (5) → étincelles orbitantes (9)
    statics: ['spiTrailS', 'spiTrailL', 'spiTrailL'],
    rotors: [{ kind: 'orbit', sprite: 'spiSpark', tier: 3, n: 6, r: 58, speed: 1.25 }],
  },
};

// ——— LES FORMES. Un chemin PAR patron, centré sur (0,0), R = rayon visuel :
// les CINQ sont fermées (PLEINES au fill) — triangle, cercle, carré, hexagone
// et l'ÉTOILE à cinq branches (X10b : la spirale a quitté la DA). Tout se
// CUIT — jamais recalculé.

/** Le chemin ÉTOILE À 5 BRANCHES (pointe en haut) — la forme de L'ÉTOILE.
 *  Partagée : patrons.js, vaisseaux.js (aperçus) et projectiles.js (éclats). */
export function starPath(g, R, inner = 0.45) {
  g.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const r = k % 2 ? R * inner : R; // branche / creux — lisibles de loin
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath();
}

/** Le chemin de la forme d'un patron (repère centré, R = rayon). */
export function patronPath(g, forme, R) {
  g.beginPath();
  if (forme === 'triangle') { // pointe en haut, comme les badges ennemis
    for (let k = 0; k < 3; k++) {
      const a = -Math.PI / 2 + (k * Math.PI * 2) / 3;
      const x = Math.cos(a) * R;
      const y = Math.sin(a) * R;
      if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
  } else if (forme === 'cercle') {
    g.arc(0, 0, R, 0, Math.PI * 2);
  } else if (forme === 'carré') { // axe, emprise légèrement réduite pour peser
    const h = R * 0.84;           // comme un cercle de même rayon
    g.rect(-h, -h, h * 2, h * 2);
  } else if (forme === 'hexagone') { // régulier, pointe en haut
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 3;
      const x = Math.cos(a) * R;
      const y = Math.sin(a) * R;
      if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
  } else { // L'ÉTOILE — la forme par défaut du patron violet (X10b)
    starPath(g, R);
  }
}

// ——— LES ICÔNES DE PATRON : la forme PLEINE dans sa couleur, liseré BLANC.
// Cuites UNE fois (×2 interne pour la netteté), blitées partout : écran BUILD,
// coin des cartes du draft, captures. Cache fini par nature (5 entrées).

const ICO_R = 13;   // rayon de la forme dans l'icône (~26 px — lisibles en coin)
const ICO_PAD = 7;  // marge du halo cuit (jamais recalculée)
export const ICON_W = (ICO_R + ICO_PAD) * 2; // gabarit logique de l'icône

const iconCache = new Map(); // id → { img, w, h } (logique)

function iconSprite(id) {
  let s = iconCache.get(id);
  if (s) return s;
  const p = PATRONS[id];
  const SW = ICO_R * 2 + ICO_PAD * 2;
  const cv = document.createElement('canvas');
  cv.width = SW * 2; // ×2 interne : net sur Retina
  cv.height = SW * 2;
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.translate(SW / 2, SW / 2);
  g.lineCap = 'round';
  g.lineJoin = 'round';

  // X10b : plus de RUBAN — les CINQ formes sont pleines (l'ÉTOILE compris) :
  // une seule recette, la même que les icônes des autres patrons.
  patronPath(g, p.forme, ICO_R);
  g.shadowColor = p.couleur; // halo cuit une fois pour toutes
  g.shadowBlur = 7;
  g.fillStyle = p.couleur;
  g.fill();
  g.shadowBlur = 0;
  patronPath(g, p.forme, ICO_R); // le liseré net par-dessus (chemin refait : cuit)
  g.strokeStyle = '#ffffff';
  g.lineWidth = 1.8;
  g.stroke();

  s = { img: cv, w: SW, h: SW };
  iconCache.set(id, s); // 5 patrons : le cache est fini par nature
  return s;
}

/** Blit d'une icône de patron CENTRÉE sur (x, y), carrée de `size` px. */
export function drawPatronIcon(ctx, x, y, id, size = ICON_W) {
  const s = iconSprite(id); // pré-cuite : zéro path, zéro blur ici
  ctx.drawImage(s.img, x - size / 2, y - size / 2, size, size);
}

/** Cuit les CINQ icônes au chargement (+ l'upload GPU sur un scratch). */
export function prewarmPatronIcons() {
  for (const id of PATRON_ORDER) iconSprite(id);
  const scratch = document.createElement('canvas'); // un seul brouillon pour tous
  scratch.width = scratch.height = 8;
  const sg = scratch.getContext('2d');
  for (const s of iconCache.values()) sg.drawImage(s.img, 0, 0, 8, 8);
}

// ——— X4c : LES PIÈCES DE GREFFE, CUITES (par patron × palier, ×2 Retina).
// Chaque pièce = un sprite centré sur l'origine du vaisseau (liseré blanc +
// halo dans la couleur du patron, comme les icônes). Le combat ne fait QUE
// des drawImage (+ rotate) : le plan GEAR_PLAN pilote tout, zéro path chaud.

/** Gabarit logique (px) de chaque pièce cuite — table figée. */
const GEAR_SIZE = {
  tri1: [56, 76], tri2: [56, 76], tri3: [56, 76],
  cerRing: [64, 64], cerShield: [72, 68], cerHalo: [96, 96],
  carPlate: [48, 48], carFrame: [80, 80], carCube: [16, 16],
  hexGrid: [84, 84], hexDrone: [18, 18],
  spiTrailS: [40, 56], spiTrailL: [40, 72], spiSpark: [16, 16], // X10b : traînées ÉTOILE — compactes
};

const gearCache = new Map(); // nom → { img, w, h } (logique) — cache FINI par nature

/** Plein dans la couleur du patron + liseré blanc + halo cuit (le gabarit des
 *  pièces pleines — même rendu que les icônes, en plus petit). */
function gearFill(g, color) {
  g.shadowColor = color; // le halo se CUIT ici, jamais par frame
  g.shadowBlur = 6;
  g.fillStyle = color;
  g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = '#ffffff';
  g.lineWidth = 1.3;
  g.stroke();
}

/** Une aile triangulaire (miroir par `s` = ±1) — la pièce d'aileron du TRIANGLE. */
function triWing(g, s) {
  g.beginPath();
  g.moveTo(7 * s, -4); g.lineTo(18 * s, 5); g.lineTo(7 * s, 9);
  g.closePath();
}

/** Les trois étages du TRIANGLE : ailerons (I), + proue (II), + lames (III). */
function bakeTri(g, color, level) {
  for (const s of [-1, 1]) { triWing(g, s); gearFill(g, color); } // palier I : ailerons
  if (level >= 2) { // palier II : la pointe de proue au-dessus du nez
    g.beginPath();
    g.moveTo(0, -34); g.lineTo(3.6, -19); g.lineTo(-3.6, -19);
    g.closePath();
    gearFill(g, color);
  }
  if (level >= 3) { // palier III : les lames arrière, balayées vers l'extérieur
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(6 * s, 7); g.lineTo(17 * s, 20); g.lineTo(8 * s, 19);
      g.closePath();
      gearFill(g, color);
    }
  }
}

/** L'anneau fin du CERCLE (palier I) — le chemin est partagé avec les boucliers. */
function cerRingPath(g, R = 24) {
  g.beginPath();
  g.arc(0, 0, R, 0, Math.PI * 2);
}

/** Cuit une pièce par son nom (table GEAR_SIZE) — appelé UNE fois. */
function gearSprite(name) {
  let s = gearCache.get(name);
  if (s) return s;
  const [w, h] = GEAR_SIZE[name];
  const cv = document.createElement('canvas');
  cv.width = w * 2; // ×2 interne : net sur Retina (convention des sprites)
  cv.height = h * 2;
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.translate(w / 2, h / 2); // l'origine = le CENTRE DU VAISSEAU
  g.lineCap = 'round';
  g.lineJoin = 'round';

  if (name === 'tri1' || name === 'tri2' || name === 'tri3') {
    bakeTri(g, PATRONS.tri.couleur, +name[3]); // pièces CUMULATIVES (paliers I→III)
  } else if (name === 'cerRing') { // anneau fin, halo cuit
    cerRingPath(g);
    g.shadowColor = PATRONS.cer.couleur;
    g.shadowBlur = 5;
    g.strokeStyle = PATRONS.cer.couleur;
    g.lineWidth = 1.5;
    g.stroke();
  } else if (name === 'cerShield') { // anneau (conservé) + 2 demi-cercles-boucliers
    cerRingPath(g);
    g.strokeStyle = PATRONS.cer.couleur;
    g.lineWidth = 1.2;
    g.globalAlpha = 0.85;
    g.stroke();
    g.globalAlpha = 1;
    for (const s of [-1, 1]) { // le bouclier LATÉRAL : arc qui bombe vers l'extérieur
      g.beginPath();
      g.arc(16 * s, 0, 9.5, -Math.PI / 2 + (s < 0 ? Math.PI : 0),
        Math.PI / 2 + (s < 0 ? Math.PI : 0));
      g.shadowColor = PATRONS.cer.couleur; // palier II : les demi-cercles
      g.shadowBlur = 6;
      g.strokeStyle = PATRONS.cer.couleur;
      g.lineWidth = 2.4;
      g.stroke();
      g.shadowBlur = 0;
      g.fillStyle = 'rgba(47, 123, 255, 0.22)'; // coque de protection translucide
      g.fill();
    }
  } else if (name === 'cerHalo') { // palier III : halo DOUBLE pointillé — les
    for (const [R, lw] of [[41, 2], [35.5, 1.4]]) { // interstices LISIBLES quand
      g.beginPath();                        // il tourne lentement (spin du plan)
      g.arc(0, 0, R, 0, Math.PI * 2);
      g.setLineDash([11, 8]);
      g.lineDashOffset = R; // décalage figé : les deux anneaux ne s'alignent pas
      g.shadowColor = PATRONS.cer.couleur;
      g.shadowBlur = 5;
      g.strokeStyle = PATRONS.cer.couleur;
      g.lineWidth = lw;
      g.stroke();
    }
    g.setLineDash([]);
  } else if (name === 'carPlate') { // petites plaques carrées de flanc
    for (const s of [-1, 1]) {
      g.beginPath();
      g.rect(10 * s - (s < 0 ? 7 : 0), -4.5, 7, 7);
      gearFill(g, PATRONS.car.couleur);
    }
  } else if (name === 'carFrame') { // palier II : cadre carré + points aux coins
    const h = 27;
    g.beginPath();
    g.rect(-h, -h, h * 2, h * 2);
    g.shadowColor = PATRONS.car.couleur;
    g.shadowBlur = 5;
    g.strokeStyle = PATRONS.car.couleur;
    g.lineWidth = 1.6;
    g.stroke();
    g.shadowBlur = 0;
    g.fillStyle = PATRONS.car.couleur;
    for (const [px, py] of [[-h, -h], [h, -h], [-h, h], [h, h]]) {
      g.beginPath(); // les coins marqués : la rotation SE LIT
      g.arc(px, py, 2.1, 0, Math.PI * 2);
      g.fill();
    }
  } else if (name === 'carCube') { // palier III : petit cube orbital
    g.beginPath();
    g.rect(-2.5, -2.5, 5, 5);
    gearFill(g, PATRONS.car.couleur);
  } else if (name === 'hexGrid') { // palier III : la grille SOUS le vaisseau
    const hex = (R) => { // chemin hexagone régulier, pointe en haut
      g.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 3;
        const x = Math.cos(a) * R;
        const y = Math.sin(a) * R;
        if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
    };
    const c = PATRONS.hex.couleur;
    g.shadowColor = c;
    g.shadowBlur = 5;
    hex(33); // la grille : contour + nœud interne + rayons (tout cuit)
    g.strokeStyle = c;
    g.lineWidth = 1.6;
    g.stroke();
    g.shadowBlur = 0;
    hex(19);
    g.globalAlpha = 0.7;
    g.lineWidth = 1.2;
    g.stroke();
    g.globalAlpha = 0.35;
    g.beginPath(); // les rayons de la grille (centre → sommets)
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 3;
      g.moveTo(0, 0);
      g.lineTo(Math.cos(a) * 33, Math.sin(a) * 33);
    }
    g.lineWidth = 1;
    g.stroke();
    g.globalAlpha = 1;
  } else if (name === 'hexDrone') { // les petits drones hexagonaux qui suivent
    const R = 4.2;
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 3;
      const x = Math.cos(a) * R;
      const y = Math.sin(a) * R;
      if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
    gearFill(g, PATRONS.hex.couleur);
  } else if (name === 'spiTrailS' || name === 'spiTrailL') { // X10b DA : la
    const c = PATRONS.spi.couleur;  // TRAÎNÉE EN ÉCLATS D'ÉTOILE DERIÈRE le
    const big = name === 'spiTrailL'; // moteur — plus de ruban d'Archimède :
    const shards = big ? [[12, 6], [22, 4.5], [30, 3]] : [[12, 5.5], [21, 3.5]]; // y, R — dans le gabarit
    for (const [y, r] of shards) { // des étoiles qui DÉCROISSENT vers le bas
      g.save();
      g.translate(0, y);
      starPath(g, r);
      gearFill(g, c); // plein + liseré blanc + halo — la recette des pièces
      g.restore();
    }
  } else { // spiSpark : l'étincelle à 4 branches qui orbite (palier III)
    const c = PATRONS.spi.couleur;
    g.shadowColor = c;
    g.shadowBlur = 5;
    g.fillStyle = c;
    g.beginPath(); // l'étoile : deux losanges croisés
    g.moveTo(0, -5.5); g.lineTo(1.8, 0); g.lineTo(0, 5.5); g.lineTo(-1.8, 0);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(-5.5, 0); g.lineTo(0, -1.8); g.lineTo(5.5, 0); g.lineTo(0, 1.8);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    g.fillStyle = '#ffffff'; // le cœur blanc : l'étincelle MOITIE
    g.beginPath();
    g.arc(0, 0, 1.2, 0, Math.PI * 2);
    g.fill();
  }

  s = { img: cv, w, h };
  gearCache.set(name, s); // ~14 pièces : le cache est fini par nature
  return s;
}

// Pool d'orbites PRÉ-ALLOUÉ (8 slots — le plan n'en demande jamais plus) :
// la boucle de dessin n'alloue RIEN, même avec trois patrons à 9.
const ORBIT_PTS = [];
for (let i = 0; i < 8; i++) ORBIT_PTS.push({ x: 0, y: 0 });

/**
 * X4c — greffe les pièces des patrons sur la coque (AVANT le dessin de celle-
 * ci : plaques, ailerons et grille se lisent « sous » le néon). `gears` =
 * { tri, cer, car, hex, spi } : paliers 0..3 tenus par main.js. Un drawImage
 * par pièce, une rotation pour les rotors — aucun path ici.
 */
export function drawPatronGears(ctx, gears, t) {
  for (const pid of PATRON_ORDER) {
    const tier = gears[pid] | 0;
    if (!tier) continue;
    const plan = GEAR_PLAN[pid];
    const stName = plan.statics[tier - 1]; // pièces CUMULATIVES : une seule assise
    if (stName) {
      const s = gearSprite(stName);
      ctx.drawImage(s.img, -s.w / 2, -s.h / 2, s.w, s.h);
    }
    for (const r of plan.rotors) {
      if (tier < r.tier || (r.only && tier !== r.only)) continue;
      const s = gearSprite(r.sprite);
      if (r.kind === 'spin') { // halo / cadre : tourne lentement, c'est LITU
        ctx.save();
        ctx.rotate(t * r.speed + (r.a0 ?? 0));
        ctx.drawImage(s.img, -s.w / 2, -s.h / 2, s.w, s.h);
        ctx.restore();
      } else { // orbit : n exemplaires sur le cercle (pool pré-alloué)
        for (let k = 0; k < r.n; k++) {
          const a = t * r.speed + (r.a0 ?? 0) + (k * Math.PI * 2) / r.n;
          ctx.drawImage(s.img, Math.cos(a) * r.r - s.w / 2,
            Math.sin(a) * r.r - s.h / 2, s.w, s.h);
        }
      }
    }
  }
  // X6a RUCHE : LE drone PROPRE du vaisseau (hexBase) — orbite seule, quel que
  // soit le build. Sprite déjà cuit ('hexDrone') : un drawImage, rien de plus.
  if (gears.hexBase) {
    const s = gearSprite('hexDrone');
    const a = t * 0.9 + Math.PI / 2; // même allure que le drone du palier hex
    ctx.drawImage(s.img, Math.cos(a) * 26 - s.w / 2, Math.sin(a) * 26 - s.h / 2, s.w, s.h);
  }
}

/** Cuit TOUTES les pièces au chargement + upload GPU (convention A2). */
export function prewarmPatronGears() {
  for (const name in GEAR_SIZE) gearSprite(name);
  const scratch = document.createElement('canvas'); // un seul brouillon pour tous
  scratch.width = scratch.height = 8;
  const sg = scratch.getContext('2d');
  for (const s of gearCache.values()) sg.drawImage(s.img, 0, 0, 8, 8);
}
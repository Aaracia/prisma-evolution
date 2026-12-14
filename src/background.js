// ——— Décor animé du fond : LES FONDS DE SECTEUR (X10e) ———
// Retour joueur : « le fond c'est toujours la même chose ». Un FOND PAR
// SECTEUR, pré-cuit en calques (2 à 4) défilant lentement en parallaxe ;
// à chaque nouvel étage la série recommence avec une VARIANTE (teinte
// décalée + un élément en plus — table FONDS_EXTRAS). Tout est CUIT au
// chargement : une frame = des drawImage + un sin pour la respiration.
// Zéro allocation par frame ; le fondu de 2 s au changement de secteur ne
// fait que croiser deux jeux de références déjà cuites.

import { W, H } from './constants.js';
import { decorSettled } from './eres.js'; // DEC3 : la jonction du décor est CLOSE — eres.js y PROMOUVOT sa cible (sonde)

function rand(a, b) {
  return a + Math.random() * (b - a);
}

const TILE_H = 640;     // hauteur des tuiles CUITES (le défilement les replie)
const MAX_LAYERS = 4;   // calques pré-alloués (2-3 du secteur + l'extra d'étage)
const FADE_DUR = 2;     // fondu doux des FONDS de secteur (s)
const DECOR_IN = 2;     // DEC3 : l'entrée de la BANDE décor sur le fond de secteur (s) —
                        //        UN SEUL décor à la fois : les changements d'ère jonent,
                        //        ils ne fondent plus l'un dans l'autre
const DEC_JFADE = 220;  // DEC3 : la JONCTION entre DEUX ères — un dégradé vertical DOUX
                        //        CUIT (220 px : la nouvelle s'efface vers le BAS en
                        //        transparence sur l'ancienne — jamais une ligne nette)
const DEC_TR_SPD = 2;   // DEC3 : vitesse de défilement × 2 PENDANT la jonction (la
                        //        traverse tient en ~8-12 s au lieu de 20+), puis retour
                        //        à la normale EN DOUCEUR — DECOR_VSMOOTH s'en charge
const DEC_TR_VMIN = 85; // DEC3 — le PLANCHER de cette vitesse : (H + 220) / 85 ≈ 12 s
                        //        maximum de traverse, même aux premières vagues (lentes)

/** Sprite « glow » doux : dégradé radial coloré → transparent. */
function makeGlowSprite(color, size = 280) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, color + '59');   // ~35 % d'opacité au centre
  grad.addColorStop(0.5, color + '21'); // ~13 %
  grad.addColorStop(1, color + '00');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

/** Vignettage (coins assombris) pré-rendu une fois pour toutes. */
function makeVignette() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  grad.addColorStop(0, 'rgba(4, 6, 18, 0)');
  grad.addColorStop(1, 'rgba(4, 6, 18, 0.55)');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  return c;
}

/** Décale la TEINTE d'un hex (#rrggbb) de `deg` degrés — AU CUIT SEULEMENT. */
function teinte(hex, deg) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0; const l = (mx + mn) / 2, d = mx - mn;
  if (d > 0) {
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = (h * 60 + deg + 360) % 360;
  }
  const c = (1 - Math.abs(2 * l - 1)) * d, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  let rr, gg, bb;
  if (h < 60) { rr = c; gg = x; bb = 0; } else if (h < 120) { rr = x; gg = c; bb = 0; }
  else if (h < 180) { rr = 0; gg = c; bb = x; } else if (h < 240) { rr = 0; gg = x; bb = c; }
  else if (h < 300) { rr = x; gg = 0; bb = c; } else { rr = c; gg = 0; bb = x; }
  const to = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${to(rr)}${to(gg)}${to(bb)}`;
}

// ——— LA TABLE FONDS (data-driven) : une ligne par secteur ——————————————
// Chaque calque = { kind, n?, sp (px/s de défilement — la PARALLAXE naît
// des vitesses différentes), op (opacité cuite), br?/bp? (respiration :
// profondeur/fréquence), rot? (rad/s — tours lents autour du centre) }.
// `line`/`glow` : les deux couleurs du secteur (décalées par variante).
const FONDS = [
  { // LA CEINTURE — champ d'astéroïdes VECTORIELS (polygones en fil de fer)
    // en parallaxe + poussière qui traverse le champ.
    line: '#8fa3c7', glow: '#9db3d9',
    layers: [
      { kind: 'astroids', n: 15, r: [7, 24], sp: 16, op: 0.5 },
      { kind: 'poussiere', n: 80, sp: 44, op: 0.35 },
    ],
  },
  { // LA RUCHE — maillage hexagonal ORGANIQUE qui « respire » (opacité lente)
    // + spores lumineuses qui montent.
    line: '#8fd9a8', glow: '#cfe3d4',
    layers: [
      { kind: 'hexmaille', sp: 10, op: 0.32, br: 0.55, bp: 0.45 },
      { kind: 'spores', n: 20, sp: 48, op: 0.5 },
    ],
  },
  { // LE NOYAU — grille de perspective VECTORIELLE qui file vers l'horizon
    // (style borne d'arcade) + PULSATIONS ROUGES au centre.
    line: '#ff8095', glow: '#ff3050',
    layers: [
      { kind: 'grille', sp: 130, op: 0.38 },
      { kind: 'pouls', sp: 0, op: 0.45, br: 0.85, bp: 1.2 },
      { kind: 'braises', n: 26, sp: 74, op: 0.4 },
    ],
  },
  { // LE SEUIL (l'Architecte) — trou noir central, anneau d'accrétion qui
    // tourne et ÉTOILES ÉTIRÉES autour (l'espace se courbe).
    line: '#ffe9b0', glow: '#ffd166',
    layers: [
      { kind: 'etirees', sp: 0, op: 0.45, rot: 0.016 },
      { kind: 'trou', sp: 0, op: 0.85, rot: 0.05 },
    ],
  },
];

// ——— LES ÉLÉMENTS D'ÉTAGE (la série recommence, PLUS riche) ——————————————
// Un seul extra À LA FOIS (rotation par étage), cuit une fois par variante —
// indépendant du secteur, teinte neutre. Un calque de plus (MAX_LAYERS).
const FONDS_EXTRAS = [
  { kind: 'volut', op: 0.3, sp: 6, br: 0.45, bp: 0.23 },  // nébuleuse aux VOLUTES (bruit pré-calculé)
  { kind: 'aurore', op: 0.28, sp: 24, br: 0.5, bp: 0.4 }, // rideaux d'AURORES
  { kind: 'debris', op: 0.42, sp: 12 },                    // débris d'une STATION GÉANTE
  { kind: 'constell', op: 0.35, sp: 4 },                   // constellation des 5 formes de patrons
];

const VARIANTS = 5; // (= TINT_TIERS de main.js : une variante PAR ÉTAGE, bornée)

// ——— LES CUISSONS DE CALQUES (appelées UNE fois, au chargement) ——————————

function tile() {
  const c = document.createElement('canvas');
  c.width = W; c.height = TILE_H;
  return [c, c.getContext('2d')];
}

/** Champ d'astéroïdes : polygones en FIL DE FER (aucun remplissage gras). */
function bakeAstroids(d, pal) {
  const [cv, g] = tile();
  g.strokeStyle = teinte(pal.line, d.hue ?? 0);
  g.lineWidth = 1;
  for (let i = 0; i < d.n; i++) {
    const cx = rand(0, W), cy = rand(0, TILE_H);
    const r0 = rand(d.r[0], d.r[1]), nv = 6 + (Math.random() * 4) | 0;
    g.globalAlpha = rand(0.5, 1);
    g.beginPath();
    for (let k = 0; k <= nv; k++) {
      const a = (k / nv) * Math.PI * 2;
      const rr = r0 * rand(0.7, 1.25);
      if (k) g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      else g.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    g.stroke(); // fil de fer : le trait, jamais la surface
  }
  return cv;
}

/** Poussière : de fins grains qui traversent le champ (couche PROCHE). */
function bakePoussiere(d, pal) {
  const [cv, g] = tile();
  g.fillStyle = teinte(pal.glow, d.hue ?? 0);
  for (let i = 0; i < d.n; i++) {
    g.globalAlpha = rand(0.25, 1);
    g.fillRect(rand(0, W), rand(0, TILE_H), 1.5, 1.5);
  }
  return cv;
}

/** Maillage hexagonal : nervures organiques (sommets tirés à la ligne) +
 *  quelques alvéoles REMPLIES — la trame qui respire. */
function bakeHexmaille(d, pal) {
  const [cv, g] = tile();
  const R = 34, hw = Math.sqrt(3) * R; // rayon et largeur d'une alvéole
  g.strokeStyle = teinte(pal.line, d.hue ?? 0);
  g.lineWidth = 1;
  let row = 0;
  for (let y = -R; y < TILE_H + R; y += R * 1.5, row++) {
    for (let x = -hw; x < W + hw; x += hw) {
      const ox = (row % 2) * hw * 0.5; // nid-de-pie : la maille ORGANIQUE
      g.globalAlpha = rand(0.4, 1);
      g.beginPath();
      for (let k = 0; k <= 6; k++) {
        const a = Math.PI / 6 + (k / 6) * Math.PI * 2;
        const rr = R * rand(0.86, 1); // chaque sommet respire un peu
        const px = x + ox + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
        if (k) g.lineTo(px, py); else g.moveTo(px, py);
      }
      g.stroke();
      if (Math.random() < 0.12) { // une alvéole SUR SIX illuminate
        g.globalAlpha = 0.16;
        g.fillStyle = teinte(pal.glow, d.hue ?? 0);
        g.fill();
      }
    }
  }
  return cv;
}

/** Spores lumineuses : des glow CUITs semés dans la tuile (couche PROCHE). */
function bakeSpores(d, pal) {
  const [cv, g] = tile();
  for (let i = 0; i < d.n; i++) {
    const s = rand(12, 30);
    g.globalAlpha = rand(0.5, 1);
    g.drawImage(makeGlowSprite(teinte(pal.glow, d.hue ?? 0), 64), rand(0, W) - s / 2, rand(0, TILE_H) - s / 2, s, s);
  }
  return cv;
}

/** Grille de perspective : l'horizon fuit vers le HAUT — horizontaux dont
 *  l'écart grandit + convergentes au point de fuite (borne d'arcade). */
function bakeGrille(d, pal) {
  const [cv, g] = tile();
  g.strokeStyle = teinte(pal.line, d.hue ?? 0);
  g.lineWidth = 1;
  const vy = -TILE_H * 0.35; // point de fuite : HAUT DE LA TUILE
  for (let k = -7; k <= 7; k++) { // convergentes
    g.globalAlpha = 0.8 - Math.abs(k) * 0.06;
    g.beginPath();
    g.moveTo(W / 2 + k * 14, vy);
    g.lineTo(W / 2 + k * W * 0.24, TILE_H);
    g.stroke();
  }
  for (let i = 0; i < 9; i++) { // horizontaux : écart QUADRATIQUE (la fuite)
    const t = i / 9;
    const y = vy + (TILE_H - vy) * t * t;
    g.globalAlpha = 0.25 + t * 0.6;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  return cv;
}

/** Pulsation rouge : UN glow central qui POULSE (alpha modulé au draw). */
function bakePouls(d, pal) {
  const c = document.createElement('canvas');
  c.width = W; c.height = TILE_H;
  const g = c.getContext('2d');
  const s = makeGlowSprite(teinte(pal.glow, d.hue ?? 0), 512);
  g.drawImage(s, W / 2 - s.width * 0.75, TILE_H * 0.3 - s.height * 0.75, s.width * 1.5, s.height * 1.5);
  return c;
}

/** Braises : étincelles rouges qui filent vers le bas (cœur qui crache). */
function bakeBraises(d, pal) {
  const [cv, g] = tile();
  g.fillStyle = teinte(pal.glow, d.hue ?? 0);
  for (let i = 0; i < d.n; i++) {
    g.globalAlpha = rand(0.3, 1);
    const s = rand(1, 2.5);
    g.fillRect(rand(0, W), rand(0, TILE_H), s, s * 2.2); // traînée verticale
  }
  return cv;
}

/** Étoiles ÉTIRÉES : courtes traînées radialement autour du centre — le
 *  disque galactique se courbe vers le trou noir. Tuile Carrée (rotation). */
function bakeEtirees(d, pal) {
  const S = Math.max(W, TILE_H);
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.strokeStyle = teinte(pal.glow, d.hue ?? 0);
  g.lineWidth = 1;
  for (let i = 0; i < 90; i++) {
    const a = rand(0, Math.PI * 2);
    const r0 = rand(S * 0.16, S * 0.5);
    const len = rand(6, 26) * (r0 / S + 0.4); // plus loin = plus étiré
    g.globalAlpha = rand(0.25, 0.9);
    g.beginPath();
    g.moveTo(S / 2 + Math.cos(a) * r0, S / 2 + Math.sin(a) * r0);
    g.lineTo(S / 2 + Math.cos(a) * (r0 + len), S / 2 + Math.sin(a) * (r0 + len));
    g.stroke();
  }
  return c;
}

/** TROU NOIR : disque noir + anneau d'accrétion (dégradé or/rouge incliné)
 *  + anneau photonique clair. CUIT dans un sprite Carré (il TOURNE lentement). */
function bakeTrou(d, pal) {
  const S = 560;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const r = S / 2;
  g.save();
  g.translate(r, r);
  g.rotate(-0.35); // l'anneau est INCLINÉ…
  g.scale(1, 0.32); // …et APLATI (le disque se voit de biais)
  const grad = g.createRadialGradient(0, 0, r * 0.34, 0, 0, r * 0.86);
  grad.addColorStop(0, 'rgba(255, 233, 176, 0)');
  grad.addColorStop(0.45, 'rgba(255, 196, 110, 0.5)');
  grad.addColorStop(0.75, 'rgba(255, 128, 90, 0.26)');
  grad.addColorStop(1, 'rgba(255, 90, 80, 0)');
  g.fillStyle = grad;
  g.beginPath(); g.arc(0, 0, r * 0.86, 0, Math.PI * 2); g.fill();
  g.restore();
  // L'ANNEAU PHOTONIQUE : le fil clair qui cerne l'ombre.
  g.strokeStyle = 'rgba(255, 236, 190, 0.7)';
  g.lineWidth = 2;
  g.beginPath(); g.arc(r, r, r * 0.36, 0, Math.PI * 2); g.stroke();
  // L'OMBRE : le noir du trou (opaque — il MASQUE les étoiles derrière).
  const hole = g.createRadialGradient(r, r, r * 0.1, r, r, r * 0.34);
  hole.addColorStop(0, '#05060f');
  hole.addColorStop(1, 'rgba(5, 6, 15, 0)');
  g.fillStyle = hole;
  g.beginPath(); g.arc(r, r, r * 0.34, 0, Math.PI * 2); g.fill();
  return c;
}

// ——— Les extras d'étage (une fois par variante, teinte NEUTRE) ———————————

/** Nébuleuse aux VOLUTES : des spirales tracées au bruit pré-calculé (les
 *  bras JAGENT par paliers — la volute EST le bruit, cuit une fois).
 *  Additif au draw. */
function bakeVolut() {
  const S = 420;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  for (let v = 0; v < 3; v++) {
    const cx = rand(S * 0.25, S * 0.75), cy = rand(S * 0.25, S * 0.75);
    const col = ['#7f6cff', '#4ba3c3', '#b0568c'][v];
    g.strokeStyle = col;
    for (let arm = 0; arm < 2; arm++) { // deux BRAS par volute
      g.globalAlpha = rand(0.3, 0.7);
      g.lineWidth = rand(1, 2.5);
      g.beginPath();
      let a0 = rand(0, Math.PI * 2), r0 = rand(4, 12);
      for (let k = 0; k < 60; k++) { // la spirale EST le bruit pré-calculé
        a0 += 0.14 + Math.sin(k * 0.7 + arm) * 0.03;
        r0 *= 1.055;
        const px = cx + Math.cos(a0) * r0, py = cy + Math.sin(a0) * r0;
        if (k) g.lineTo(px, py); else g.moveTo(px, py);
      }
      g.stroke();
    }
  }
  return c;
}

/** Aurores : rideaux verticaux ondulés (dégradés CUITs), additifs au draw. */
function bakeAurore() {
  const [cv, g] = tile();
  for (let b = 0; b < 3; b++) {
    const x0 = rand(0, W), w0 = rand(40, 90);
    const col = ['#57e6a8', '#4bb8e6', '#8ce657'][b];
    const grad = g.createLinearGradient(0, 0, 0, TILE_H);
    grad.addColorStop(0, col + '00');
    grad.addColorStop(0.45, col + '3a');
    grad.addColorStop(1, col + '00');
    g.fillStyle = grad;
    g.beginPath(); // le rideau ONDULE (sine cuite — pas de bruit par frame)
    g.moveTo(x0, 0);
    for (let y = 0; y <= TILE_H; y += 16) g.lineTo(x0 + Math.sin(y * 0.02 + b * 2) * 34, y);
    for (let y = TILE_H; y >= 0; y -= 16) g.lineTo(x0 + w0 + Math.sin(y * 0.02 + b * 2) * 34, y);
    g.fill();
  }
  return cv;
}

/** Débris d'une station géante : poutres et panneaux en fil de fer, ÉCHELLE
 *  géante (la station est enorme — on ne voit que ses décombres). */
function bakeDebris() {
  const [cv, g] = tile();
  g.strokeStyle = '#9aa7c9';
  g.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const x = rand(30, W - 120), y = rand(20, TILE_H - 140);
    const w = rand(70, 150), h = rand(36, 80);
    g.globalAlpha = rand(0.45, 0.9);
    g.strokeRect(x, y, w, h); // la coque éventrée
    g.beginPath();
    for (let k = 1; k < 5; k++) { // les traverses de la poutre
      g.moveTo(x + (w * k) / 5, y);
      g.lineTo(x + (w * k) / 5 + w * 0.12, y + h);
    }
    g.moveTo(x - w * 0.35, y + h * 0.5); // le bras cassé qui traîne
    g.lineTo(x, y + h * 0.5);
    g.stroke();
  }
  return cv;
}

/** Constellation des 5 FORMES de patrons : tri · cercle · carré · hexa ·
 *  étoile, reliés par leurs nœuds — le codex du ciel (très effacé). */
function bakeConstell() {
  const [cv, g] = tile();
  g.strokeStyle = '#c9d4f2';
  g.fillStyle = '#e8eeff';
  const shapes = [
    (g2, x, y, s) => { g2.moveTo(x, y - s); g2.lineTo(x + s, y + s * 0.8); g2.lineTo(x - s, y + s * 0.8); g2.closePath(); },
    (g2, x, y, s) => { g2.moveTo(x + s, y); g2.arc(x, y, s, 0, Math.PI * 2); },
    (g2, x, y, s) => { g2.rect(x - s * 0.85, y - s * 0.85, s * 1.7, s * 1.7); },
    (g2, x, y, s) => { for (let k = 0; k <= 6; k++) { const a = Math.PI / 3 * k - Math.PI / 6; const px = x + Math.cos(a) * s, py = y + Math.sin(a) * s; if (k) g2.lineTo(px, py); else g2.moveTo(px, py); } },
    (g2, x, y, s) => { for (let k = 0; k <= 10; k++) { const a = Math.PI / 5 * k - Math.PI / 2; const rr = k % 2 ? s * 0.45 : s; const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; if (k) g2.lineTo(px, py); else g2.moveTo(px, py); } },
  ];
  for (let i = 0; i < shapes.length; i++) { // les CINQ, éparpillés comme des constellations
    const x = W * (0.14 + 0.18 * i) + rand(-24, 24);
    const y = TILE_H * (0.16 + 0.17 * i) + rand(-30, 30);
    const s = rand(16, 26);
    g.globalAlpha = rand(0.5, 0.9);
    g.lineWidth = 1;
    g.beginPath(); shapes[i](g, x, y, s); g.stroke();
    for (let k = 0; k < 4; k++) { // les NŒUDS brillent
      const a = rand(0, Math.PI * 2);
      g.beginPath(); g.arc(x + Math.cos(a) * s, y + Math.sin(a) * s, 1.4, 0, Math.PI * 2); g.fill();
    }
  }
  return cv;
}

const BAKE = { astroids: bakeAstroids, poussiere: bakePoussiere, hexmaille: bakeHexmaille, spores: bakeSpores, grille: bakeGrille, pouls: bakePouls, braises: bakeBraises, etirees: bakeEtirees, trou: bakeTrou };
const BAKE_EXTRA = { volut: bakeVolut, aurore: bakeAurore, debris: bakeDebris, constell: bakeConstell };

// Trois profondeurs : plus c'est proche, plus c'est grand/rapide/lumineux.
// (Les étoiles sont Partout — la COULEUR vient du secteur, X5b.)
// DEC1 — PARALLAXE : `par` = le MULTIPPLICATEUR de la vitesse du décor ajouté
// à leur propre vitesse (base conservée) : les étoiles LOINTAINES défilent à
// × 1,6 de la vitesse du décor, les poussières/particules PROCHES à × 3 —
// elles « suivent la même accélération avec la vague » (la vitesse du décor
// est transmise par setPace) sans jamais passer DERRIÈRE lui.
const STAR_LAYERS = [
  { count: 55, speed: [8, 16], size: [1, 1], alpha: 0.32, par: 1.6 },
  { count: 26, speed: [24, 44], size: [1, 2], alpha: 0.58, par: 2.3 },
  { count: 13, speed: [55, 92], size: [2, 2], alpha: 0.9, par: 3 },
];

/** X20 — une BANDE décor à `off` : les DEUX copies couvrent H×2… DEC1 : la
 *  bande est l'image PUIS LA MÊME image (bords raccordables — tuilage) ; deux
 *  copies la couvrent toute entière pendant SA dérive intégrée (this.fwd). */
function drawBand(ctx, band, off) {
  ctx.drawImage(band, 0, off - H * 2);
  ctx.drawImage(band, 0, off);
}

// DEC1 — VITESSE DU DÉFILEMENT du décor (px/s) : v = 14 + 1,6 × (vague dans le
// cycle), plafond 90 ; pendant un BOSS × 0,5 (le combat se pose) ; pendant LA
// DÉFERLANTE × 1,6. main.js la transmet via setPace(waveInCycle, boss,
// deferlante) ; en attendant (ou vague non transmise) : LA VAGUE 1 par défaut.
const DECOR_V0 = 14;      // la base (vague dans le cycle = 0)
const DECOR_VW = 1.6;     // px/s gagnés par vague dans le cycle
const DECOR_VMAX = 90;    // plafond de la vitesse DE BASE (avant multiplicateurs)
const DECOR_VBOSS = 0.5;  // le combat se pose — le décor ralentit
const DECOR_VDFL = 1.6;   // la Déferlante accélère (au-delà du plafond : un event)
const DECOR_VSMOOTH = 0.6; // constante τ (s) du lissage : ~92 % de la cible en
                           // 1,5 s — « la vitesse rejoint sa cible, pas de saut »

export class Background {
  constructor() {
    this.time = 0;

    this.stars = [];
    let si = 0; // X20 : l'indice GLOBAL répartit UNIFORMÉMENT la perte d'étoiles
                // (−40 % sous un décor — k60) sur les trois profondeurs.
    for (const layer of STAR_LAYERS) {
      for (let i = 0; i < layer.count; i++) {
        this.stars.push({
          x: Math.random() * W,
          y: Math.random() * H,
          s: rand(layer.speed[0], layer.speed[1]),
          sz: Math.round(rand(layer.size[0], layer.size[1])),
          alpha: layer.alpha,
          par: layer.par,                    // DEC1 : × SA profondeur de la vitesse du décor (parallaxe)
          phase: Math.random() * Math.PI * 2, // décalage du scintillement
          tw: rand(1.5, 4),                   // fréquence du scintillement
          k60: (si % 5) < 3,                  // X20 : conservée quand le décor n'exige que 60 % du champ
        });
        si++;
      }
    }

    this.vignette = makeVignette();
    this.meteor = null;
    this.meteorTimer = rand(2, 6);
    // X5b : LA TEINTE DE SECTEUR — un canvas CUIT au prewarm par secteur (main.js)
    // + la couleur des étoiles. Changer de secteur ne fait que réaffecter ces
    // deux références : aucun canvas naît en cours de run (« canvas run +0 »).
    this.tint = null;        // sprite plein écran (alpha CUIT dans le dégradé)
    this.starCol = '#aebfe6'; // blanc-bleu des étoiles — la teinte du secteur 1

    // ——— X10e : LES FONDS CUITS ICI (aucun canvas ne naît en cours de run) ———
    // bakes[secteur × VARIANTS + variante] = enregistrements de calques
    // { img, sp, op, br, bp, rot, add } — de SIMPLES RÉFÉRENCES lues au draw.
    this.bakes = [];
    for (let v = 0; v < VARIANTS; v++) {
      const pal = {}; // teinte décalée PAR ÉTAGE (la série recommence autrement)
      for (let si = 0; si < FONDS.length; si++) {
        const f = FONDS[si];
        pal.line = teinte(f.line, v * 26);
        pal.glow = teinte(f.glow, v * 26);
        const recs = [];
        for (const d of f.layers) {
          recs.push({ img: BAKE[d.kind](d, pal), sp: d.sp ?? 0, op: d.op ?? 1, br: d.br ?? 0, bp: d.bp ?? 1, rot: d.rot ?? 0, add: d.kind === 'pouls' ? 1 : 0, par: (d.sp ?? 0) > 20 ? 3 : 1.6 }); // DEC1 : parallaxe — un calque PROCHE (sp > 20) suit la vitesse du décor × 3, un LOINTAIN × 1,6
        }
        this.bakes.push(recs);
      }
    }
    // Les extras d'étage : UNE fois par variante (teinte neutre, sector-free).
    this.extraBakes = FONDS_EXTRAS.map((d) => ({ def: d, img: BAKE_EXTRA[d.kind]() }));

    // CALQUES PRÉ-ALLOUÉS (zéro allocation au changement de secteur) : chaque
    // emplacement porte le calque EN COURS (b*) et son PRÉCÉDENT (a*) — le
    // fondu de 2 s croise les deux, sans rien allouer.
    this.sl = [];
    for (let k = 0; k < MAX_LAYERS; k++) {
      this.sl.push({ aImg: null, aSp: 0, aOp: 1, aBr: 0, aBp: 1, aRot: 0, aAdd: 0, aPar: 1.6, bImg: null, bSp: 0, bOp: 1, bBr: 0, bBp: 1, bRot: 0, bAdd: 0, bPar: 1.6 });
    }
    this.fondKey = -1; // secteur × VARIANTS + variante en cours (-1 : aucun)
    this.fadeT = FADE_DUR; // premier appel : fondu D'ENTRÉE (2 s)

    // ——— DEC3 : LE DÉCOR ARRIVE PAR LE HAUT EN DÉFILANT (decor-ere<n>.png) ———
    // UN SEUL décor à la fois : eres.js cuit LA BANDE DE L'ÈRE et la pose ICI
    // par setEreStrip. À un changement d'ère, il transmet le COUPLE (ancienne,
    // nouvelle) : les DEUX défilent sur le MÊME offset intégré (this.fwd), et
    // la jonction — un dégradé de 220 px CUIT UNE FOIS par transition dans
    // this.jOv — DESCEND avec le défilement (vitesse × 2 pendant la traverse,
    // puis retour en douceur). La vitesse vient de setPace (main.js) et
    // l'offset est INTÉGRÉ : un changement de vitesse ne fait jamais sauter le
    // défilement. DEC1 : le décor DÉFILE vers le BAS, bords raccordables.
    this.ereStrip = null; // DEC3 : la bande POSÉE (LE BAS — l'ancienne pendant une jonction)
    this.ereHi = null;    // DEC3 : la bande de la JONCTION EN COURS (null : pas de jonction)
    this.jY = 0;          // DEC3 : l'ordonnée de la jonction (bas du dégradé) — INTÉGRÉE
    // DEC3 — le canvas de jonction naît ICI (« canvas run +0 ») : W × (H+220),
    // REPEINT UNE FOIS par transition — la nouvelle image avec son bas en
    // dégradé alpha (bakeJunction) ; la boucle ne fait qu'un drawImage.
    const jcv = document.createElement('canvas');
    jcv.width = W; jcv.height = H + DEC_JFADE;
    this.jOv = jcv;
    this.ereFadeT = DECOR_IN; // clos au départ — une seule entrée à fondre (2 s)
    // DEC1 — LA VITESSE DU DÉFILEMENT : la cible vient de setPace (main.js),
    // la COURANTE la rejoint en ~1,5 s — pas de saut. DÉFAUT : LA VAGUE 1
    // (v = 14 + 1,6 × 1) tant que main.js ne l'appelle pas. `fwd` = L'INTÉGRALE
    // de la vitesse (px) : l'offset des bandes décor ET, × par, celui des
    // calques/étoiles — la PARALLAXE naît de la MÊME course, rien ne déjure.
    this.decorV = DECOR_V0 + DECOR_VW;
    this.decorVTarget = this.decorV;
    this.fwd = 0;
  }

  /** DEC3 — pose le DÉCOR : `strip` = la bande du BAS (l'ancienne ère, ou null
   *  à la PREMIÈRE pose), `hi` = la bande de la NOUVELLE ère (jonction) ou
   *  null. Les DEUX bandes partagent le MÊME offset intégré (this.fwd) et la
   *  phase de la jonction est CUITTE à l'identique : aucune allocation ici (le
   *  canvas de jonction naît au chargement — bakeJunction le repeint UNE fois
   *  par transition). DEC1 : le seul fondu RESTANT est l'ENTRÉE (première
   *  bande — 2 s par-dessus le fond de secteur). */
  setEreStrip(strip, hi) {
    const s = strip ?? null; // LE BAS (null : première pose — il n'y a pas d'ancienne)
    const h = hi ?? null;    // la nouvelle ère (jonction) — null : pose simple
    if (!s && !h) return;    // rien à poser (état de départ : deux null)
    if (s && h) {            // ——— LA JONCTION : la nouvelle ère ARRIVE PAR LE HAUT
      if (!this.ereHi) this.jY = 0; // nouvelle jonction : la fade part du HAUT de l'écran
      this.ereStrip = s;     //          le BAS reste l'ancienne (opaque) — il TIENT
      this.ereHi = h;        //          la HAUTE est la cible de la jonction
      this.bakeJunction();   //          CUIT UNE FOIS : image + dégradé de 220 px.
      return;                //          (un RE-CIBLAGE en pleine jonction relance LE
    }                        //           CUIT — la course jY et fwd, elle, continue)
    const fresh = !this.ereStrip; // PREMIÈRE pose (ou retour du vide) → entrée fondue
    this.ereStrip = h ?? s;  // pose simple : la bande demandée TIENT seule
    this.ereHi = null;       // plus de jonction en cours
    if (fresh) this.ereFadeT = 0; // l'entrée fonde sur DECOR_IN — les changements de
                                  // cible, eux, ne refondent RIEN (DEC3 : ils jonent)
  }

  /** DEC3 — CUIT UNE FOIS par transition : la NOUVELLE ère dans this.jOv, avec
   *  ses DEC_JFADE dernières lignes effacées en dégradé alpha vers le BAS
   *  (destination-out) — la jonction ne sera JAMAIS une ligne nette. La PHASE
   *  est calée sur l'offset intégré (fwd) et la course de la jonction (jY) :
   *  la ligne r du canvas montre la coordonnée d'image (r + ψ) mod H, LA MÊME
   *  que drawBand montre à l'écran — ψ ≡ jY − fwd − OH (mod H), une CONSTANTE
   *  tant que la jonction vit (jY et fwd intègrent LA MÊME vitesse) : à
   *  jonction close, le décor reprend SA boucle sans le moindre saut. Un
   *  REPEINTAGE sur place — zéro canvas en cours de run (« canvas run +0 »).
   *  WID1 : les DEUX bandes viennent du MÊME decorDraw (largeur native,
   *  centrée) — la jonction a donc la largeur de l'écran des DEUX côtés. */
  bakeJunction() {
    const OH = H + DEC_JFADE;
    const g = this.jOv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, OH);
    const psi = ((((this.jY - this.fwd) - OH) % H) + H) % H;
    let r = 0; // copie par raccord : la bande cuite est elle-même taillée en deux
    while (r < OH) {
      const c = (((r + psi) % H) + H) % H; // ligne SOURCE de la bande (0…H−1)
      const len = Math.min(H - c, OH - r); // jusqu'au prochain raccord de tuilage
      g.drawImage(this.ereHi, 0, c, W, len, 0, r, W, len);
      r += len;
    }
    g.globalCompositeOperation = 'destination-out'; // LE DÉGRADÉ DE JONCTION :
    const gr = g.createLinearGradient(0, OH - DEC_JFADE, 0, OH);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = gr;
    g.fillRect(0, OH - DEC_JFADE, W, DEC_JFADE);   // la nouvelle s'efface vers le BAS
    g.globalCompositeOperation = 'source-over';
  }

  /** DEC1 — main.js TRANSMET LE RYTHME de la vague (le seul endroit où le jeu
   *  LE CONNAÎT) : `waveInCycle` = la vague dans le cycle (1…40), `boss` = un
   *  boss EST EN COMBAT, `deferlante` = la Déferlante est ACTIVE. La vitesse
   *  COURANTE rejoint sa cible en ~1,5 s (update) — JAMAIS de saut. Appeler à
   *  chaque début de vague ET au début/fin d'une Déferlante (ou chaque frame :
   *  l'appel ne coûte que quelques flops). Sans appel : la vitesse de LA VAGUE 1. */
  setPace(waveInCycle, boss = false, deferlante = false) {
    let v = DECOR_V0 + DECOR_VW * Math.max(1, waveInCycle | 0);
    if (v > DECOR_VMAX) v = DECOR_VMAX; // plafond 90 px/s — AVANT les multiplicateurs
    if (boss) v *= DECOR_VBOSS;        // le combat se pose : le décor ralentit
    if (deferlante) v *= DECOR_VDFL;   // la Déferlante file (au-delà du plafond : un event)
    this.decorVTarget = v;
  }

  /** X5b : pose la palette du secteur courant (deux références, rien de plus). */
  setSector(tintSprite, starColor) {
    this.tint = tintSprite ?? null;
    if (starColor) this.starCol = starColor;
  }

  /** X10e : pose le FOND du secteur `si`, variante `vi` (étage). Le fondu
   *  croise l'ancien et le nouveau calque pendant FADE_DUR — les copies de
   *  champs, jamais d'allocation. */
  setFonds(si, vi) {
    const key = si * VARIANTS + vi;
    if (key === this.fondKey) return;
    this.fondKey = key;
    this.fadeT = 0;
    const recs = this.bakes[key] ?? [];
    for (let k = 0; k < MAX_LAYERS; k++) {
      const s = this.sl[k];
      s.aImg = s.bImg; s.aSp = s.bSp; s.aOp = s.bOp; s.aBr = s.bBr; s.aBp = s.bBp; s.aRot = s.bRot; s.aAdd = s.bAdd; s.aPar = s.bPar;
      const r = k < recs.length ? recs[k] : (k === recs.length && vi > 0 ? this.extraBakes[(vi - 1) % FONDS_EXTRAS.length] : null);
      if (r && r.def) { // l'extra d'étage : le décalage de teinte déjà CUIT dedans
        s.bImg = r.img; s.bSp = r.def.sp ?? 0; s.bOp = r.def.op ?? 1;
        s.bBr = r.def.br ?? 0; s.bBp = r.def.bp ?? 1; s.bRot = 0;
        s.bAdd = r.def.kind === 'aurore' || r.def.kind === 'volut' ? 1 : 0;
        s.bPar = (r.def.sp ?? 0) > 20 ? 3 : 1.6; // DEC1 : parallaxe — PROCHE × 3, LOINTAIN × 1,6
      } else if (r) { // un calque du secteur : sa teinte est CUITte dans l'image
        s.bImg = r.img; s.bSp = r.sp ?? 0; s.bOp = r.op ?? 1;
        s.bBr = r.br ?? 0; s.bBp = r.bp ?? 1; s.bRot = r.rot ?? 0; s.bAdd = r.add ?? 0;
        s.bPar = r.par ?? 1.6;                    // DEC1 : SA parallaxe (posée à la CUISSON)
      } else {
        s.bImg = null;
      }
    }
  }

  update(dt) {
    this.time += dt;
    if (this.fadeT < FADE_DUR) this.fadeT = Math.min(FADE_DUR, this.fadeT + dt);
    if (this.ereStrip && this.ereFadeT < DECOR_IN) this.ereFadeT = Math.min(DECOR_IN, this.ereFadeT + dt); // DEC2 : l'entrée de la bande (2 s)

    // DEC1/DEC3 — LE DÉFILEMENT DU DÉCOR : la vitesse rejoint sa cible (setPace)
    // en ~1,5 s — pas de saut — PUIS on INTÈGRE la course (`fwd`) : elle porte
    // les bandes décor ET, × par, la parallaxe des calques. DEC3 : PENDANT une
    // jonction, la cible est × 2 (plancher DEC_TR_VMIN — traverse ≤ ~12 s) ;
    // le retour à la normale passe par LE MÊME lissage (« en douceur »).
    // Aucune allocation — et la course de la jonction (jY) est INTÉGRÉE SUR LA
    // MÊME vitesse : la phase Cuite à la cuisson reste exacte jusqu'au raccord.
    const mult = this.ereHi ? DEC_TR_SPD : 1;
    let tgt = this.decorVTarget * mult;
    if (mult > 1 && tgt < DEC_TR_VMIN) tgt = DEC_TR_VMIN; // plancher de la jonction
    const dv = tgt - this.decorV;
    if (dv !== 0) this.decorV += dv * Math.min(1, dt / DECOR_VSMOOTH);
    this.fwd += this.decorV * dt;
    if (this.ereHi) {                   // DEC3 — LA JONCTION descend AVEC le défilement…
      this.jY += this.decorV * dt;      // …la MÊME course intégrée (le × 2 y est dedans)
      if (this.jY >= H + DEC_JFADE) {   // jonction ET dégradé sortis par le BAS :
        this.ereStrip = this.ereHi;     // l'ancienne est LIBÉRÉE — seule la nouvelle
        this.ereHi = null;              // tourne en boucle (raccord haut/bas habituel)
        decorSettled();                 // eres.js : sa cible devient LE BAS (sonde)
      }
    }

    for (const s of this.stars) {
      // DEC1 — parallaxe : chaque étoile garde SA vitesse propre ET suit celle
      // du décor × sa profondeur (lointaines × 1,6 · proches × 3).
      s.y += (s.s + this.decorV * s.par) * dt;
      if (s.y > H + 2) {
        s.y = -2;
        s.x = Math.random() * W;
      }
    }

    // Étoile filante : une traînée diagonale de temps en temps.
    if (this.meteor) {
      const m = this.meteor;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.life -= dt;
      if (m.life <= 0 || m.x < -140) {
        this.meteor = null;
        this.meteorTimer = rand(4, 10);
      }
    } else {
      this.meteorTimer -= dt;
      if (this.meteorTimer <= 0) {
        this.meteor = {
          x: rand(W * 0.35, W * 1.05),
          y: rand(-20, H * 0.3),
          vx: -rand(180, 320), // vers la gauche…
          vy: rand(150, 240),  // …et vers le bas
          life: 1.1,
          max: 1.1,
        };
      }
    }
  }

  /** Un calque : défilement vertical (replié en tuiles) OU tour lent autour
   *  du centre ; la RESPIRATION module l'opacité d'un sin — zéro allocation.
   *  DEC1 — PARALLAXE : au défilement propre (`sp`) s'AJOUTE `par` × la course
   *  du décor (this.fwd) — les calques défilent TOUJOURS plus vite que le décor
   *  (même accélération avec la vague, sans jamais sauter). */
  drawLayer(ctx, img, sp, op, br, bp, rot, add, par) {
    let a = op;
    if (br > 0) a *= 1 - br + br * (0.5 + 0.5 * Math.sin(this.time * bp));
    if (a <= 0.004) return;
    ctx.globalAlpha = a;
    if (add) { // lumière additive : les volutes/aurores S'ADDITIONNENT
      const prev = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      if (rot) {
        ctx.save();
        ctx.translate(W / 2, H * 0.45);
        ctx.rotate(this.time * rot);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
        ctx.restore();
      } else {
        const y = (this.time * sp + this.fwd * par) % TILE_H;
        ctx.drawImage(img, 0, y - TILE_H);
        ctx.drawImage(img, 0, y);
      }
      ctx.globalCompositeOperation = prev;
      return;
    }
    if (rot) {
      ctx.save();
      ctx.translate(W / 2, H * 0.45); // le centre du disque galactique
      ctx.rotate(this.time * rot);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();
    } else {
      const y = (this.time * sp + this.fwd * par) % TILE_H; // défilement lent + parallaxe, replié en tuiles
      ctx.drawImage(img, 0, y - TILE_H);
      ctx.drawImage(img, 0, y);
    }
  }

  /** Décor derrière les entités : FONDS du secteur (parallaxe, fondu),
   *  étoiles scintillantes, filante — puis la teinte par-dessus. */
  drawWorld(ctx) {
    const f = this.fadeT / FADE_DUR; // 0 → 1 sur les 2 s du fondu
    // X18b : sous une bande décor REALISTE, les FONDS de secteur s'effacent
    // (crossfade de FADE_DUR) — le décor fixe prend la main, les étoiles
    // défilent TOUJOURS par-dessus.
    const ef = this.ereStrip ? Math.min(1, this.ereFadeT / DECOR_IN) : 1; // DEC2 : l'entrée fonde sur 2 s
    const fo = this.ereStrip ? 1 - ef : 1;
    for (const s of this.sl) {
      if (fo <= 0.004) break;
      if (s.aImg && f < 1) this.drawLayer(ctx, s.aImg, s.aSp, s.aOp * (1 - f) * fo, s.aBr, s.aBp, s.aRot, s.aAdd, s.aPar);
      if (s.bImg) this.drawLayer(ctx, s.bImg, s.bSp, s.bOp * f * fo, s.bBr, s.bBp, s.bRot, s.bAdd, s.bPar);
    }
    ctx.globalAlpha = 1;

    // ——— DEC3 : UN SEUL DÉCOR À LA FOIS — LE SUIVANT ARRIVE PAR LE HAUT ———
    // (decor-ere<n>.png, cuit par eres.js) : LE BAS tient l'ère posée ;
    // pendant une JONCTION, la NOUVELLE ère est SUPERPOSÉE par le canvas CUIT
    // this.jOv (son bas de 220 px s'efface en dégradé vers le BAS — jamais une
    // ligne nette) et la jonction DESCEND avec le défilement (vitesse × 2 —
    // update) : on voit le nouveau secteur ARRIVER du haut, « comme si on
    // avançait dans l'espace ». Les DEUX partagent le MÊME offset intégré
    // (this.fwd) et la phase est calée À LA CUISSON : jonction close, le
    // raccord haut/bas DEC1 reprend SANS SAUT. UN SEUL drawImage pour la
    // jonction (le dégradé est CUIT dedans) — zéro allocation. Le champ
    // d'étoiles reste par-dessus (parallaxe × 1,6 … proches × 3 de la vitesse
    // du décor — le × 2 de la jonction les porte AINSI avec lui).
    if (this.ereStrip) {
      const off = this.fwd % (H * 2); // DEC1 : le défilement boucle sans couture
      ctx.globalAlpha = ef;           // l'entrée fonde sur 2 s — ENSUITE :
      drawBand(ctx, this.ereStrip, off);            // LE BAS (l'ancienne pendant la jonction)…
      if (this.ereHi) ctx.drawImage(this.jOv, 0, this.jY - (H + DEC_JFADE)); // …la jonction
      ctx.globalAlpha = 1;
    }

    if (this.meteor) {
      const m = this.meteor;
      const sp = Math.hypot(m.vx, m.vy);
      const tx = m.x - (m.vx / sp) * 90; // traînée opposée à la vitesse
      const ty = m.y - (m.vy / sp) * 90;
      ctx.save();
      ctx.globalAlpha = Math.max(0, m.life / m.max);
      const grad = ctx.createLinearGradient(m.x, m.y, tx, ty);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();
    }

    // Étoiles scintillantes (alpha modulé par sin). X5b : la COULEUR vient du
    // secteur (starCol) — une chaîne constante, jamais allouée en boucle.
    // X20 : SOUS UN DÉCOR, 40 % DU CHAMP EST ÉTEINT (k60) — le décor X20 est
    // plus riche ; l'ère néon (fond actuel) garde le champ EN ENTIER.
    const thin = !!this.ereStrip;
    ctx.fillStyle = this.starCol;
    for (const s of this.stars) {
      if (thin && !s.k60) continue; // réparti uniformément par l'indice global
      const tw = 0.65 + 0.35 * Math.sin(this.time * s.tw + s.phase);
      ctx.globalAlpha = s.alpha * tw;
      ctx.fillRect(s.x, s.y, s.sz, s.sz);
    }
    ctx.globalAlpha = 1;

    // X5b : la TEINTE du secteur par-dessus le décor (sous les entités) —
    // UN drawImage : le dégradé et ses alpha sont CUITES dans le sprite.
    // X18b : masquée sous les décors réalistes (le leur EST déjà teinté).
    if (this.tint && !this.ereStrip) ctx.drawImage(this.tint, 0, 0);
  }

  /** Par-dessus tout : assombrit les coins pour concentrer le regard. */
  drawOverlay(ctx) {
    ctx.drawImage(this.vignette, 0, 0);
  }
}
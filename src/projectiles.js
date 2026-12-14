// Projectiles partagés : ceux du joueur maintenant, ceux des ennemis en M2.
import { W, H } from './constants.js';
import { starPath } from './patrons.js'; // X10b : les éclats d'étoile (ESSAIM)

// ——— POOL de projectiles (optimisation) ——————————————————————————
// Un combat nerveux alloue des dizaines de tirs par seconde ; chacun jeté à
// la poubelle 2 s plus tard = des pauses du ramasse-miettes en plein rush.
// freeBullet ne fait plus que MARQUER : le tir ne retourne vraiment dans le
// POOL qu'à la compaction de fin d'update — ainsi un tir libéré ne peut jamais
// être ré-émis le temps qu'il subsiste encore dans un tableau (pas de doublon).
const POOL = [];
const POOL_MAX = 300; // garde-fou : la flotte est bornée (B : ~90 ennemis, leurs tirs compris)

export function makeBullet(x, y, vy, color = '#aefcf6', dmg = 1) {
  const b = POOL.pop();
  return (b ?? new Bullet()).init(x, y, vy, color, dmg);
}

/** Marque un tir comme libéré ; le POOL ne le récupère qu'à la compaction. */
export function freeBullet(b) {
  b.pooled = true; // (un double free reste inoffensif : la compaction débolissonne)
}

/**
 * Une passe par frame, en fin d'update : retire (swap-and-pop O(1)) les slots
 * morts / libérés / transférés, et renvoie LES LIBÉRÉS au POOL. Appeler sur
 * `ebullets` AVANT `bullets` : un tir MIROIR transféré sort d'abord du tableau
 * ennemi (son drapeau `moved` se réinitialise), puis survit côté joueur.
 */
export function compactBullets(arr) {
  for (let i = arr.length - 1; i >= 0; i--) {
    const b = arr[i];
    if (b.dead || b.pooled || b.moved) {
      const last = arr.pop();
      if (i < arr.length) arr[i] = last; // swap-and-pop : aucun décalage
      if (b.moved && !b.dead && !b.pooled) { b.moved = false; continue; } // vivant : pas au POOL
      if (POOL.length < POOL_MAX) POOL.push(b); // recyclé pour les vagues suivantes
    }
  }
}

/** Vide un tableau entier vers le POOL (relance d'une partie). */
export function drainBullets(arr) {
  for (let i = arr.length - 1; i >= 0; i--) {
    if (POOL.length < POOL_MAX) POOL.push(arr[i]);
  }
  arr.length = 0;
}

/** X10a : rend DIRECTEMENT au POOL un tir JAMAIS entré en jeu — converti en
 *  ORBE avant d'atteindre un tableau (les salves du COLOSSE), la compaction
 *  ne le verrait jamais et le POOL s'amenuiserait en silence. */
export function releaseBullet(b) {
  if (!b.pooled && POOL.length < POOL_MAX) POOL.push(b);
}

// ——— Halo pré-rendu (optimisation) ——————————————————————————————
// Un `shadowBlur` par tir × 100 tirs à l'écran = des heures de flou GPU par
// seconde. Le « tir + son halo » est pré-rendu UNE FOIS dans un mini-canvas
// par combinaison (couleur × taille), puis c'est un simple drawImage.
const SPRITE_PAD = 14; // marge autour de la forme : le flou déborde
const spriteCache = new Map(); // « couleur|w×h » → { img }

/**
 * TOUTES les combinaisons couleur × taille connues du jeu, centralisées ici :
 * c'est la liste que prewarmBulletSprites() cuit au chargement. Un tir hors
 * liste (futur ajout) cuisera son sprite à la volee — jamais de cache jeté.
 */
const BULLET_SPRITE_LIST = [
  ['#aefcf6', 4, 12], // tir de base / triple / renvoi MIROIR (joueur)
  ['#ffd166', 4, 12], // RAPIDE (joueur)
  ['#b06cff', 3, 26], // PERCE / lance (joueur)
  ['#ff9de2', 6, 6],  // MISSILE (joueur)
  ['#b6f34c', 4, 12], // ricochet PRISME (joueur)
  ['#b6f34c', 6, 6],  // ricochet PRISME d'un MISSILE (R1 : le rebond garde la taille)
  ['#b6f34c', 10, 16],// ricochet PRISME d'un tir LARGE
  ['#ffd166', 10, 16],// RAPIDE sur coque large (Braseur)
  ['#aefcf6', 10, 16],// tir large (coque « wide » éventuelle)
  ['#aefcf6', 5, 5],  // bille de GLOBULE renvoyée par le MIROIR (garde sa taille)
  ['#aefcf6', 6, 6],  // bille de boss renvoyée par le MIROIR (idem)
  ['#aefcf6', 5, 5],  // rayon de boss renvoyé par le MIROIR (T4 : billes fines)
  ['#aefcf6', 7, 7],  // salve de boss renvoyée par le MIROIR (T4 : billes larges)
  ['#e8ecff', 4, 12], // tourelle (visée)
  ['#7dff8a', 4, 12], // tank (vertical) + dévoration
  ['#ff8a5c', 4, 12], // fourche (éventail)
  ['#ff8a5c', 6, 6],  // X3 : billes de l'anneau EXPLOSIF (affixe, école mine)
  ['#79e8c8', 5, 5],  // billes du GLOBULE
  ['#b06cff', 6, 6],  // billes du MONOLITHE
  ['#ffd166', 6, 6],  // billes de la MATRIARCHA
  ['#7ab8ff', 6, 6],  // billes de la CHIMÈRE
  ['#7ab8ff', 5, 5],  // rayon emprunté de la CHIMÈRE en phase 1 (accent bleu)
  ['#7ab8ff', 7, 7],  // salves visées de la CHIMÈRE en phase 1 (accent bleu)
  // ——— T4 : les ACCENTS DE PHASE des boss. Laser = billes fines (5), anneaux
  // et salves larges selon leur rôle. Cuits ICI : le « canvas run » du combat
  // reste à +0 quand la Matriarcha couve, que le Monolithe laserise ou que la
  // Chimère salve — toutes les combinaisons atteignables sont dans cette liste.
  ['#ffd166', 7, 7],  // salves visées (Matriarcha en phase 1, accent doré)
  ['#ff5c8a', 5, 5],  // laser du MONOLITHE ph2 (billes fines)
  ['#ff5c8a', 6, 6],  // anneaux empruntés du Monolithe ph2
  ['#ff3b3b', 5, 5],  // laser du MONOLITHE ph3 (RAGE)
  ['#ff3b3b', 6, 6],  // anneaux empruntés du Monolithe ph3
  ['#ff9f43', 6, 6],  // anneaux de la MATRIARCHA ph2
  ['#ff9f43', 7, 7],  // salves visées de la MATRIARCHA ph2
  ['#ff5c4d', 6, 6],  // double-anneau décalé de la MATRIARCHA ph3
  ['#ff5c4d', 7, 7],  // salves visées de la MATRIARCHA ph3
  ['#a78bfa', 5, 5],  // rayon emprunté de la CHIMÈRE ph2
  ['#a78bfa', 6, 6],  // (réserve anneaux) CHIMÈRE ph2
  ['#a78bfa', 7, 7],  // salves visées de la CHIMÈRE ph2
  ['#e14dff', 5, 5],  // rayon emprunté de la CHIMÈRE ph3 (RAGE)
  ['#e14dff', 6, 6],  // (réserve anneaux) CHIMÈRE ph3
  ['#e14dff', 7, 7],  // salves visées de la CHIMÈRE ph3
  // ——— X2d : les tirs des nouvelles menaces. Cuits ICI : le « canvas run »
  // reste à +0 quand le REFLET renvoie, que la mine ÉCLATE ou que le COLOSSE
  // salve — toutes les combinaisons atteignables sont dans cette liste.
  ['#cfd8e6', 4, 12], // RENVOI du REFLET (argent — ce tir est ennemi maintenant)
  ['#aaff33', 6, 6],  // anneau de la MINE du MINEUR (billes lentes)
  ['#c17aff', 6, 6],  // salves visées des canons du COLOSSE
  // ——— X11a : les tirs des QUATRE NOUVEAUX BOSS (coques + le laser du
  // PRISME en accent cyan). Cuits ICI : le « canvas run » reste à +0.
  ['#5cffb0', 6, 6], // l'éventail du TISSERAND (coque)
  ['#ff7a45', 6, 6], // le triple visé de l'HYDRE (coque)
  ['#9ff3ff', 6, 6], // l'anneau cristallin du PRISME (coque)
  ['#9ff3ff', 5, 5], // le rayon ph3 du PRISME (accent cyan)
  ['#ffe9a3', 6, 6], // l'anneau de l'ÉCLIPSE (coque)
  ['#ffe9a3', 7, 7], // la paire visée de l'ÉCLIPSE (coque)
  // ——— X4c : les tirs du joueur en COULEUR DU PATRON DOMINANT (le plus
  // investi). Cuits ICI pour les deux tailles du joueur (standard + large) :
  // le « canvas run » reste à +0 quelle que soit la teinte de la rafale.
  ['#ff4d4d', 4, 12], // LE TRIANGLE — tir standard
  ['#2f7bff', 4, 12], // LE CERCLE — tir standard
  ['#7cc914', 4, 12], // LE CARRÉ — tir standard
  ['#22d3c5', 4, 12], // L'HEXAGONE — tir standard
  ['#b06cff', 4, 12], // LA SPIRALE — tir standard
  ['#ff4d4d', 10, 16], // LE TRIANGLE — tir large
  ['#2f7bff', 10, 16], // LE CERCLE — tir large
  ['#7cc914', 10, 16], // LE CARRÉ — tir large
  ['#22d3c5', 10, 16], // L'HEXAGONE — tir large
  ['#b06cff', 10, 16], // LA SPIRALE — tir large
  // ——— X5b : L'ARCHITECTE — coque ivoire `#f2ecff` + accents des QUATRE
  // phases. Éventail/bras de spirale en couleur de COQUE (6), laser fin par
  // accent (5), salves visées larges dès la phase 3 (7). Cuits ICI : le
  // « canvas run » du combat FINAL reste à +0 — toutes les combinaisons.
  ['#f2ecff', 6, 6], // éventail + bras de spirale (coque de l'Architecte)
  ['#f2ecff', 5, 5], // rayon laser ph1 (accent ivoire)
  ['#ffd166', 5, 5], // rayon laser ph2 (accent doré)
  ['#b06cff', 5, 5], // rayon laser ph3 (accent violet)
  ['#b06cff', 7, 7], // salves visées ph3 (accent violet)
  ['#ff3b3b', 7, 7], // salves visées ph4 (accent rouge)
];

// ——— X10b FUSION : les ÉPAISSEURS des rayons visibles. Une salve n'affiche
// jamais plus de 5 projectiles ; le surplus ajoute ses dégâts aux visibles,
// qui s'épaississent de +1 px par palier (plafond +6 — table FUSION_MAX_W).
// Cuit ICI pour toutes les teintes du joueur (cyan + 5 patrons) : le « canvas
// run +0 » tient même à TRIPLE max sous fusion. Deux gabarits : le tir
// STANDARD (4 px de base, h 12) et la coque LARGE du Braseur (10 px, h 16).
export const FUSION_COLORS = ['#aefcf6', '#ff4d4d', '#2f7bff', '#7cc914', '#22d3c5', '#b06cff'];
for (const c of FUSION_COLORS) {
  for (let w = 5; w <= 10; w++) BULLET_SPRITE_LIST.push([c, w, 12]); // salve standard fusionnée
  for (let w = 11; w <= 16; w++) BULLET_SPRITE_LIST.push([c, w, 16]); // coque large fusionnée
}
// L'ORBE RENVOYÉE : un seul tir ALLIÉ doré, gros — l'événement du déflecteur.
BULLET_SPRITE_LIST.push(['#ffd700', 8, 16]);
// X10b BLOC : les OBUŚS du BARRAGE — vert du CARRÉ, plus épais qu'un plomb.
// X14a2 — les canons des SIX VAISSEAUX : missile du TRAQUEUR, bille du
// RICOCHET, OBUS (+ sa version PULSE en vol) et ses ÉCLATS — tous CUITs ici.
BULLET_SPRITE_LIST.push(['#ff4d4d', 6, 14]); // missile guidé lent (TRAQUEUR)
BULLET_SPRITE_LIST.push(['#2f7bff', 6, 12]); // bille ricochante (RICOCHET)
BULLET_SPRITE_LIST.push(['#b06cff', 9, 18]); // OBUS lent (DÉMOLISSEUR)
BULLET_SPRITE_LIST.push(['#b06cff', 12, 24]); // …sa version PULSE en vol
BULLET_SPRITE_LIST.push(['#b06cff', 5, 10]); // ses ÉCLATS radiaux (détonation)

// ——— X10b : L'ÉCLAT D'ÉTOILE (missiles d'ESSAIM) — CUIT ICI. La DA a chassé
// les spirales : le missile de la RUCHE est une petite étoile à cinq branches.
const STAR_SPRITES = {}; // couleur → { img } — une entrée par teinte connue
function starSprite(color) {
  let s = STAR_SPRITES[color];
  if (s) return s;
  const SW = 22; // gabarit : l'étoile (R 7) + la marge du halo cuit
  const cv = document.createElement('canvas');
  cv.width = SW * 2; cv.height = SW * 2; // ×2 interne : net sur Retina
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.translate(SW / 2, SW / 2);
  starPath(g, 7);
  g.shadowColor = color; // le halo se CUIT ici, jamais par frame (école atlas)
  g.shadowBlur = 5;
  g.fillStyle = color;
  g.fill();
  g.shadowBlur = 0;
  g.fillStyle = '#ffffff'; // le cœur blanc — la signature de la flotte
  g.beginPath(); g.arc(0, 0, 1.3, 0, Math.PI * 2); g.fill();
  s = { img: cv, w: SW };
  STAR_SPRITES[color] = s; // cache FINI par nature (une teinte)
  return s;
}

function bulletSprite(color, w, h) {
  const key = `${color}|${w}x${h}`; // alloué seulement à la PREMIÈRE cuisson
  let s = spriteCache.get(key);
  if (!s) {
    if (window.__cvWhy && window.__cvWhy.length < 8) window.__cvWhy.push(`clé hors-liste : ${key}`); //.diag
    const c = document.createElement('canvas');
    c.width = (w + SPRITE_PAD * 2) * 2; // ×2 interne : net sur écran Retina
    c.height = (h + SPRITE_PAD * 2) * 2;
    const g = c.getContext('2d');
    g.scale(2, 2);
    // X10b HIÉRARCHIE : nos tirs sont FINS et SEMI-TRANSPARENTS (opacité 0,65,
    // PAS de halo) — les ORBES ennemies sont les seuls objets VIFS à contour
    // noir. Le flou est cuit une fois ; l'alpha aussi (jamais par frame).
    g.globalAlpha = 0.65;
    g.fillStyle = color;
    if (color === '#2f7bff') { // X14a3 — RICOCHET : ses billes sont des PETITS
      g.globalAlpha = 0.9;     // ANNEAUX (l'école Breakout/Ikaruga du vaisseau)
      g.strokeStyle = color;   // — CUITs ici comme tout le reste.
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(SPRITE_PAD + w / 2, SPRITE_PAD + h / 2, (w - 1) / 2, (h - 1) / 2, 0, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#ffffff'; // le point blanc — la signature de la flotte
      g.beginPath();
      g.arc(SPRITE_PAD + w / 2, SPRITE_PAD + h / 2, 1.1, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillRect(SPRITE_PAD, SPRITE_PAD, w, h);
    }
    s = { img: c };
    spriteCache.set(key, s); // PAS de clear() : le cache est borné par la liste
  }
  return s;
}

// ——— BX0 : LES FORMES DE TIRS DES BOSS — cuites UNE fois par style × couleur —
// La DA d'un gardien passe aussi par SES projectiles : le Monolithe crache des
// ÉCLATS, la Matriarcha des SPORES, l'Éclipse des DISQUES… Huit formes, huit
// cache finis par nature (8 styles × la palette des 8 boss + les accents).
const SHOT_STYLES = ['eclat', 'spore', 'flamme', 'equerre', 'perle', 'acide', 'rayon', 'disque'];
const SHOT_STYLE_SPRITES = new Map(); // clé `style|color` — zéro cuisson en boucle chaude
const SHOT_S = 18;                    // boîte canonique (le tir l'étire à SA taille au dessin)

function shotStyleSprite(style, color) {
  const key = `${style}|${color}`; // alloué seulement à la PREMIÈRE cuisson
  let s = SHOT_STYLE_SPRITES.get(key);
  if (!s) {
    const c = document.createElement('canvas');
    c.width = SHOT_S * 2; // ×2 interne comme tout le reste : net sur Retina
    c.height = SHOT_S * 2;
    const g = c.getContext('2d');
    g.scale(2, 2);
    const m = SHOT_S / 2; // le centre de la boîte
    g.fillStyle = color;
    g.strokeStyle = color;
    switch (style) {
      case 'eclat': // éclat de pierre ANGULEUX — le quadrilatère vif du Monolithe
        g.beginPath();
        g.moveTo(m + 1, 2); g.lineTo(SHOT_S - 3, m); g.lineTo(m - 1, SHOT_S - 2); g.lineTo(3, m - 4);
        g.closePath(); g.fill();
        break;
      case 'spore': // spore MOLLE — cœur vif + membrane translucide qui ondule
        g.globalAlpha = 0.4;
        g.beginPath(); g.arc(m, m, m - 2.5, 0, Math.PI * 2); g.fill();
        g.globalAlpha = 1;
        g.beginPath(); g.arc(m, m, (m - 2.5) * 0.55, 0, Math.PI * 2); g.fill();
        break;
      case 'flamme': // larme de feu pointue en haut — la crinière de la Chimère
        g.beginPath();
        g.moveTo(m, 1.5);
        g.bezierCurveTo(SHOT_S - 3, m - 1, SHOT_S - 4.5, SHOT_S - 2, m, SHOT_S - 1.5);
        g.bezierCurveTo(4.5, SHOT_S - 2, 3, m - 1, m, 1.5);
        g.closePath(); g.fill();
        break;
      case 'equerre': // L D'ÉQUERRE au trait — le plan de l'Architecte
        g.lineWidth = 3;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(4.5, 3); g.lineTo(4.5, SHOT_S - 4.5); g.lineTo(SHOT_S - 3, SHOT_S - 4.5);
        g.stroke();
        break;
      case 'perle': // perle de soie + son REFLET blanc — le Tisserand
        g.beginPath(); g.arc(m, m, m - 3, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff';
        g.globalAlpha = 0.9;
        g.beginPath(); g.arc(m - 2, m - 2, 1.5, 0, Math.PI * 2); g.fill();
        break;
      case 'acide': // crachat en goutte (pointe EN HAUT) + uneissiure qui tombe
        g.beginPath();
        g.moveTo(m, 1.5);
        g.bezierCurveTo(SHOT_S - 3.5, m + 1, SHOT_S - 4, SHOT_S - 2.5, m, SHOT_S - 2);
        g.bezierCurveTo(4, SHOT_S - 2.5, 3.5, m + 1, m, 1.5);
        g.closePath(); g.fill();
        g.beginPath(); g.arc(SHOT_S - 4, SHOT_S - 3.5, 1.4, 0, Math.PI * 2); g.fill();
        break;
      case 'rayon': // faisceau FIN à cœur blanc — la lumière du Prisme
        g.fillRect(m - 2, 1.5, 4, SHOT_S - 3);
        g.fillStyle = '#ffffff';
        g.fillRect(m - 0.7, 3, 1.4, SHOT_S - 6);
        break;
      case 'disque': // disque doré + son ANNEAU de couronne — l'Éclipse
        g.beginPath(); g.arc(m, m, m - 2.5, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#ffffff';
        g.globalAlpha = 0.85;
        g.lineWidth = 1.2;
        g.beginPath(); g.arc(m, m, (m - 2.5) * 0.5, 0, Math.PI * 2); g.stroke();
        break;
      default: // repli : un point rond — jamais de tir sans forme
        g.beginPath(); g.arc(m, m, m - 3.5, 0, Math.PI * 2); g.fill();
    }
    s = { img: c };
    SHOT_STYLE_SPRITES.set(key, s); // cache FINI par nature : jamais de clear()
  }
  return s;
}

/** BX0 — cuit TOUTES les formes de tirs des boss au chargement (les couleurs
 *  viennent de LA table BOSS_DA — main.js les transmet ; « canvas run + 0 »). */
export function prewarmShotStyles(colors) {
  for (const st of SHOT_STYLES) for (const c of colors) shotStyleSprite(st, c);
}

/** Cuit TOUS les tirs connus au chargement + force leur upload GPU (A2). */
export function prewarmBulletSprites() {
  for (const [c, w, h] of BULLET_SPRITE_LIST) bulletSprite(c, w, h);
  // X13f : TOUT projectile ennemi se DRAWE en orbe — les teintes des billes
  // ordinaires (boss comme reflets) sont CUITES ici aussi (« canvas run +0 »).
  for (const [c] of BULLET_SPRITE_LIST) bakeSigSprite(c);
  starSprite('#b06cff'); // X10b : l'éclat d'étoile d'ESSAIM (seule teinte)
  const scratch = document.createElement('canvas'); // un seul brouillon pour tous
  scratch.width = scratch.height = 8;
  const g = scratch.getContext('2d');
  for (const s of spriteCache.values()) g.drawImage(s.img, 0, 0, 8, 8); // l'upload a lieu ici
  for (const s of SIG_SPRITES.values()) g.drawImage(s.img, 0, 0, 8, 8); // …y compris les orbes
  g.drawImage(starSprite('#b06cff').img, 0, 0, 8, 8); // …et l'étoile
}

/** X13c — AJOUTE des billes à la liste CUITTE (couleur × taille carrée) :
 *  les SIGNATURES de boss portent l'ACCENT de la phase courante — main.js
 *  verse SIG_BULLETS (table boss.js) AVANT prewarmBulletSprites(), et le
 *  « canvas run +0 » du combat tient avec les morsures compris. */
export function addBulletSprites(pairs) {
  for (const [c, s] of pairs) { BULLET_SPRITE_LIST.push([c, s, s]); bakeSigSprite(c); } // X13e : …ET leur nouvelle version EN ORBES CUITES
}

/** X16d — comme addBulletSprites mais pour les formes RECTANGULAIRES (les
 *  aiguilles fines, les micro-missiles et les éclats de glace du PORTE-ESSAIM
 *  / RICOCHET ne sont pas carrés). Appelé AVANT prewarmBulletSprites(). */
export function addBulletRects(pairs) {
  for (const [c, w, h] of pairs) BULLET_SPRITE_LIST.push([c, w, h]);
}

// ——— X13f : LES ÉTOILES CHERCHEUSES ONT UNE DURÉE DE VIE ————————————————————
// Retour joueur : « un bonus met des étoiles en fond, j'ai l'impression qu'elles
// ne partent jamais ». steerHoming les réoriente sans cesse (6 rad/s) : quand
// elles ne peuvent pas atteindre leur proie elles ORBITENT indéfiniment. La
// correction vit dans main.js (horloge + plafond) ; les constantes ici :
export const HOMO_LIFE = 2.5; // s : durée de vie d'une étoile chercheuse…
export const HOMO_FADE = 0.2; // s : …puis son fondu d'adieu (une étincelle)
export const HOMO_CAP = 40;   // plafond : la plus VIEILLE s'éteint d'abord —
                             // X14d : 24 → 40. La salve TRIPLE du TRAQUEUR envoie
                             //jusqu'à 8 missiles : à 24, le plafond les ÉTEIGNAIT en
                             // plein vol (le module ne « marchait » pas). 40 guidés
                             // se steerent sans peine (une trig par tir — le banc
                             // de STABILITÉ le re-surveille).

// ——— X13e LES BILLES DE SIGNATURE, CUITES EN ORBES —————————————————————————
// Même recette que le sprite des orbes ennemies (orbes.js) : halo teinté CUIT
// ici, contour noir 2 px, cœur blanc — rayon 8 px (les orbes ennemies en font
// 9 : la famille se lit d'un coup d'œil). X13f : CE EST LE RENDU DE TOUT
// PROJECTILE ENNEMI (les billes ordinaires des boss compris — « Monolithe
// vague 5 » : un carré violet de 6 px était presque invisible). Une entrée
// PAR ACCENT : cache fini (la palette des tirs est close).
const SIG_SPRITES = new Map(); // accent → { img, S }
function bakeSigSprite(color) {
  let s = SIG_SPRITES.get(color);
  if (s) return s;
  const R = 8, pad = 9;            // rayon dessiné ≥ 7 px (spec X13e) + marge du halo
  const S = (R + pad) * 2;
  const cv = document.createElement('canvas');
  cv.width = S * 2;                // ×2 interne : net sur écran Retina
  cv.height = S * 2;
  const g = cv.getContext('2d');
  g.scale(2, 2);
  const c = S / 2;
  g.shadowColor = color;           // le halo de l'ACCENT — cuit UNE fois…
  g.shadowBlur = 9;
  g.fillStyle = color;
  g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.fill();
  g.fill();                       // …second passage : un halo plus riche
  g.shadowBlur = 0;               // …puis le CONTOUR NOIR des objets VIFS.
  g.strokeStyle = '#0b1020';
  g.lineWidth = 2;
  g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#ffffff';        // le cœur blanc — la signature de tout se lit.
  g.beginPath(); g.arc(c, c, R * 0.45, 0, Math.PI * 2); g.fill();
  s = { img: cv, S };
  SIG_SPRITES.set(color, s);
  return s;
}
/** X13f : le sprite ORBE d'un tir ennemi — cuit à la volee si sa teinte
 *  manquait (repli borné : toutes les couleurs viennent des tables Close). */
function orbSprite(color) { return SIG_SPRITES.get(color) ?? bakeSigSprite(color); }

// BAL-A — LE LISERÉ DES EFFETS DE BOSS : la couleur de l'EFFET porté par un tir
// (le tag `fx` posé par pushShot/pushSigAt) — ainsi l'attaque signature SE
// RECONNAÎT au vol. 'saisi' (l'Hydre) n'a PAS de liseré : BAL-B le porte par les
// morsures (le pool `bites`). Chaque tag est remis à NU par init() : le POOL
// recyclé ne traîne JAMAIS un vieux liseré.
const FX_RIM = {
  petrif: '#9aa4ad',     // gris pierre — les lasers rouges des runes (Monolithe)
  infecte: '#79e05c',    // vert poison — la spirale de spores (Matriarcha)
  brule: '#ff8c2e',      // orange — le souffle de la tête éveillée (Chimère)
  cadre: '#ffffff',      // blanc — les tirs en équerre des tourelles (Architecte)
  entrave: '#4fd8e8',    // cyan — les tirs de fil (Tisserand)
  desoriente: '#b48cff', // violet — les tirs renvoyés par les facettes (Prisme)
  aveugle: '#ffcf5c',    // or — le cône aveugle de la NUIT (Éclipse) : halo doré
};

export class Bullet {
  /** @param vy négatif = tir vers le haut (joueur), positif = vers le bas (ennemis). */
  constructor(x, y, vy, color = '#aefcf6', dmg = 1) {
    this.init(x, y, vy, color, dmg);
  }

  /** (Ré)initialise un tir — le pool s'en sert pour ne RIEN allouer à chaud. */
  init(x, y, vy, color = '#aefcf6', dmg = 1) {
    this.x = x;
    this.y = y;
    this.vx = 0; // tir vertical par défaut ; orientations réglées ensuite
    this.vy = vy;
    this.w = 4;
    this.h = 12;
    this.color = color;
    this.dmg = dmg;
    this.pierce = 0;    // > 0 : transperce les ennemis (bonus PERCE)
    this.hitArr = this.hitArr ?? []; // ennemis déjà touchés (tableau RÉUTILISÉ :
    this.hitArr.length = 0;          // pas de new Set par tir percant)
    this.homing = false;  // guidé vers l'ennemi le plus proche (bonus MISSILE)
    this.grazed = false;  // déjà compté comme frôlement (mécanique graze)
    this.rich = 0;       // ricochets RESTANTS (module PRISME, R3a : par tir)
    this.bordN = 0;      // C1 BORD AIMANTÉ : rebonds de BORD DÉJÀ mordus (plafond 3)
    this.bounced = false; // X2b : a DÉJÀ rebondi (PRISME) — traverse les boucliers frontaux
    this.pierceNu = false; // B : tir de BASE — traverse les NUÉEs sans s'arrêter
    this.zapJ = 0;       // X16i2 : les arcs ÉLECTRIQUES (MISSILES) meurent avec le
    this.zaped = false;  // plomb recyclé — et l'arc ne part QU'UNE FOIS par missile
    this.nuKills = 0;      // B : NUÉEs déjà déchirées par ce tir (max 4)
    this.moved = false;   // transféré d'un tableau à l'autre (MIROIR) : la
                          // compaction le retire de l'ancien sans le recycler
    this.pooled = false;  // libéré cette frame (garde anti double free)
    this.dead = false;
    this.twin = 0;       // G2 : JUMEAU de l'ÉCHO (halo clair) — remis à NU ici (le POOL recycle tout)
    this.curl = 0;        // X6a VORTEX : courbure en rad/s (signe alterné par tir)
    this.owner = null;    // X3b VAMPIRIQUE : le tireur qui porte ce tir (ennemi/boss)
    this.fx = '';         // X10b : le TAG D'EFFET ('mis', 'ess') — remis à NU ici
    this.boom = 0;        // X10b BLOC : l'obus ÉPLOTE à l'impact (zone) — 0 = non
    this.boomD = 0;       // …et sa part de dégâts de zone (posée au tir)
    this.sig = false;     // X13c : tir d'une SIGNATURE de boss — sa morsure paie
                          // combo à 0 + canon à 50 % (main.js sigBite), jamais une vie
    this.eb = false;      // X13f : tir ENNEMI (tableau ebullets) — rendu ORBE CUIT
                          // uniQue : cœur blanc, halo de SA couleur, contour noir
    this.style = null;    // BX0 : la FORME du tir (éclat, spore…) — posée par
                          // swarm.onShot pour les tirs du boss ; remis à NU ici
    this.mb = false;      // X27 : bille MIROIR d'un TRAIT de boss — la sonde bmr
                          // les compte ; remis à NU ici (le POOL recycle tout)
    this.life = 0;        // X13f : horloge des étoiles chercheuses (homing) — 0 = pas de vie
    this.dying = 0;       // …son fondu d'adieu (0,2 s — une étincelle)
    this.retN = 0;        // ARB3 RETOUR À LA BASE (Autonomie III) : 0 = jamais revenu ·
                          // 1 = EN RETOUR vers la coque · 2 = déjà parti UNE fois (il meurt)
    this.mag = 0;         // ARB4 AIMANT (billes III) : 1 = la bille CONNAÎT son retour…
    this.mgoing = 0;      // …1 = EN RETOUR vers la coque (rattrapée → +5 % de jauge)
    // ——— X14a2 : les canons des SIX VAISSEAUX (table vaisseaux.js) ————————
    this.tgt = null;      // TRAQUEUR : la CIBLE marquée vers laquelle CONVERGER
    this.tag = '';        // 'bille' (garde sa couleur en ricochant) · 'obus'
    this.nid = 0;         // ARB6 NID DE FRELONS : 1 = ne meurt qu'à la MORT de sa cible
    this.hold = 0;        // L2 : 1 = cible FIXE (salve programmée · tir MARQUE ACTIVE) — remis à NU ici
    this.bot = 0;         // ARB6 RÉTRO-FUSÉE / PACHINKO : rebonds RESTANTS au BAS de l'aire
    this.mega = 0;        // X14c1 MEGA-OBUS : ×3 plus gros, zone d'impact 90 px
    this.pulse = false;   // DÉMOLISSEUR : l'obus PULSE en vol (2 sprites CUITs)
    this.pt = 0;          // …son horloge de pulsation
    this.wb = 0;          // RICOCHET : rebonds RESTANTS sur les bords de l'aire
    this.ps = false;      // X16c : tir PASSIF (aileron, clone) — la sonde par source le sépare
    this.range = 0;       // X16c : portée RESTANTE d'un ÉCLAT (px) — 0 = pas de limite
    this.det = 0;         // X16c : l'ÉCLAT porte sa DÉTONATION d'origine (la sonde la compte)
    this.detX = 0;        // …et SON CENTRE — la distance max se mesure depuis là
    this.detY = 0;
    // ——— Q2a : les deux drapeaux des cartes DUO — remis à NU (le POOL recycle tout)
    this.ret = 0;         // ÉPINE : tir RENVOYÉ (returnOrbe) — s'il tue, l'ennemi EXPLOSE
    this.extra = 0;       // QUADRILLAGE : tir « en plus » de la salve (player.js) — gèle 2×
    this.trail = 0;       // PW1 §1 : petite traînée des tirs GROSSIS par la puissance — remis à NU
    return this;
  }

  update(dt) {
    if (this.curl) { // X6a VORTEX : légère courbure — le vecteur vitesse tourne
      const c = Math.cos(this.curl * dt);
      const s = Math.sin(this.curl * dt);
      const vx = this.vx * c - this.vy * s;
      this.vy = this.vx * s + this.vy * c;
      this.vx = vx;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.y < -24 || this.y > H + 24 || this.x < -24 || this.x > W + 24) this.dead = true;
    // X16c : un ÉCLAT parcourt AU MOULIN sa portée (160 px — SHARD_RANGE de
    // main.js) puis s'éteint : la détonation du DÉMOLISSEUR reste LOCALE.
    if (this.range > 0) {
      this.range -= Math.hypot(this.vx, this.vy) * dt;
      if (this.range <= 0) this.dead = true;
    }
  }

  draw(ctx) {
    // G2 — LE JUMEAU DE L'ÉCHO BRILLE : un HALO doux SOUS le plomb (son corps
    // est déjà cuit en couleur claire — echoLight, main.js). `twin` est remis à
    // NU par init() : le POOL recycle, la garde ne vit jamais trop longtemps.
    if (this.twin) {
      const a0 = ctx.globalAlpha;
      ctx.save();
      ctx.globalAlpha = a0 * 0.3;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(this.x, this.y, Math.max(this.w, this.h * 0.5) + 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // X13f : une étoile chercheuse qui S'ÉTEINT fane (0,2 s) — le alpha du
    // contexte est rendu tel quel après (fuite nulle, zéro allocation).
    if (this.dying > 0) {
      const a0 = ctx.globalAlpha;
      ctx.globalAlpha = a0 * Math.max(0.05, this.dying / HOMO_FADE);
      this._drawBody(ctx);
      ctx.globalAlpha = a0;
      return;
    }
    this._drawBody(ctx);
    // BAL-A — LE LISERÉ DE L'EFFET : un anneau de la couleur TAGUÉE autour du tir
    // (fx ∈ FX_RIM — remis à NU par init(), le POOL ne garde jamais un vieux fx).
    const rim = FX_RIM[this.fx];
    if (rim) {
      ctx.strokeStyle = rim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, Math.max(this.w, this.h) * 0.5 + 3.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  /** Le corps du tir : ÉTOILE (ESSAIM) · ORBE Cuite (ennemis + signatures —
   *  rendu UNIÉ X13f) · plomb du joueur (sprite rectangulaire semi-translucide). */
  _drawBody(ctx) {
    // X10b : le missile d'ESSAIM est un ÉCLAT D'ÉTOILE CUIT — un blit nu.
    if (this.fx === 'ess') {
      const s = starSprite(this.color);
      ctx.drawImage(s.img, this.x - s.w / 2, this.y - s.w / 2, s.w, s.w);
      return;
    }
    // ARB6b — LA BILLE DU FLIPPER : cercle PLEIN de la couleur du RICOCHET avec
    // HALO — 30 px, plus grosse que TOUTE bille normale (4-12 px). UN seul tir à
    // l'écran : le shadowBlur se paie EN DIRECT, jamais de cache ni de cuisson.
    if (this.tag === 'flipper') {
      ctx.save();
      ctx.shadowColor = this.color;
      ctx.shadowBlur = 24;                          // le HALO (règle ARB6b)
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.w * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    // X13f — TOUT PROJECTILE ENNEMI est une ORBE CUTE (école orbes.js) : cœur
    // blanc, halo de SA couleur (celle du boss / de l'ennemi), contour noir
    // 2 px, rayon 8 px ≥ 7. Les carrés violets de 6 px d'avant étaient
    // presque invisibles (Monolithe vague 5) ; la famille se lit d'un coup d'œil.
    // BX0 — LES TIRS DU BOSS PORTENT SA FORME (éclat, spore, flamme…) : le
    // sprite est CUIT une fois par style × couleur ; le tir ne fait qu'un
    // drawImage étiré À SA taille. Le style ne vise QUE le boss (les billes
    // recyclées du pool peuvent traîner une forme d'une run précédente).
    if (this.style && this.owner && this.owner.isBoss) {
      const s = shotStyleSprite(this.style, this.color);
      if (s) {
        const dw = Math.max(10, this.w + 7), dh = Math.max(10, this.h + 7);
        ctx.drawImage(s.img, this.x - dw / 2, this.y - dh / 2, dw, dh);
        return;
      }
    }
    if (this.sig || this.eb) {
      const s = orbSprite(this.color);
      if (s) { ctx.drawImage(s.img, this.x - s.S / 2, this.y - s.S / 2, s.S, s.S); return; }
    }
    // Référence du sprite CACHÉE sur le tir : la clé « couleur|taille » n'est
    // reconstruite que si le tir change vraiment (prisme, largueur…) — jamais
    // par frame. Un tir stable ne fait qu'un drawImage nu.
    if (this._sprC !== this.color || this._sprW !== this.w || this._sprH !== this.h) {
      this.spr = bulletSprite(this.color, this.w, this.h);
      this._sprC = this.color;
      this._sprW = this.w;
      this._sprH = this.h;
    }
    // PW1 §1 — LA PETITE TRAÎNÉE des tirs qui ont grossi avec la puissance :
    // un rect pâle SOUS le plomb (zéro allocation, zéro sprite de plus).
    if (this.trail) {
      const ta0 = ctx.globalAlpha;
      ctx.globalAlpha = ta0 * 0.3;
      ctx.fillStyle = this.color;
      const tw = Math.max(2, this.w * 0.5);
      ctx.fillRect(this.x - tw / 2, this.y + this.h * 0.35, tw, Math.min(26, this.h * 1.3));
      ctx.globalAlpha = ta0;
    }
    const w = this.w + SPRITE_PAD * 2;
    ctx.drawImage(this.spr.img, this.x - w / 2, this.y - (this.h + SPRITE_PAD * 2) / 2, w, this.h + SPRITE_PAD * 2);
  }
}
// Bonus lâchés par les ennemis : types de tir, bouclier, vie supplémentaire.
// Chaque type est une entrée de POWERUPS (POIDS, famille d'ANIMATION, PATRON).
//
// LOOK « patron » (X4a) : le TYPE se lit à la FORME + à la COULEUR DU PATRON —
// une capsule = LA forme du patron (triangle / cercle / carré / hexagone /
// étoile — X10b), PLEINE dans sa couleur, liseré BLANC 2 px, glyphe blanc au centre
// (~55 % du diamètre). La couleur vient de PATRONS (règle d'or 2 — jamais
// recopiée). Les FAMILLES d'animation restent : ARMES → tournoiement lent,
// DÉFENSE → pulsation 0,92 ↔ 1,08, RARES (bomb/life) → anneau doré pointillé
// QUI TOURNE en plus. LE COFFRE (poids 0) garde SON look à part — capsule or
// 1,5× plus grosse que tout le reste. COF1 : le coffre est désormais UNE IMAGE
// PAR ÈRE (boss-coffre-<ère>.png) — la capsule or reste SON REPLI. Le FAISCEAU
// prend la couleur du patron.
// Pastille dorée : le niveau QUI VIENT si le module est déjà actif (S3.5).
// Tout est PRÉ-RENDU (sprite par type + faisceau PAR TYPE + anneau + pastilles) :
// la rotation/pulsation se fait au drawImage (transform), zéro allocation.

import { W, H } from './constants.js';
import { PATRONS, patronPath } from './patrons.js'; // X4a : forme + couleur (X10b : plus de ruban)
import { ereCurrent } from './eres.js'; // COF1 : l'ÈRE du coffre — MÊME lecture que les boss (boss.js · D1)
// L1 : les tables de VALEURS des modules (SHOTS_BY_LEVEL…) ne sont plus lues
// ICI — les textes de capsules d'arme vivaient dans CAP_TEXT ; ils vivent
// désormais dans MOD_CARD_TEXT (modules.js), côté CARTES.

// L1 : LE LOOT DES VAGUES CHANGE DE NATURE — les 6 MODULES D'ARMES ne tombent
// plus : ils sont devenus des CARTES du pool « CHOISIS UNE CARTE » (cards.js,
// takeModule — +1 niveau PERMANENT). MIROIR (la carte existe déjà) et FANTÔME
// non plus. DANS LES VAGUES il ne tombe plus que l'OR (inchangé) et, RAREMENT,
// les trois bonus IMMÉDIATS : BOMBE, +1 VIE, BOUCLIER (poids actuels) — plus
// le COFFRE du boss. Les lignes mortes gardent leur entrée (label, PATRON et
// glyphe : le panneau EFFETS lit encore leurs couleurs) — poids 0 = JAMAIS au
// sort (la règle du coffre). La RARETÉ des capsules restantes se lit au banc.
export const POWERUPS = {
  triple: { label: 'TRIPLE', weight: 0, fam: 'arme',   patron: 'hex' }, // L1 : CARTE (poids 0)
  rapid:  { label: 'RAPIDE', weight: 0, fam: 'arme',   patron: 'tri' },  // L1 : CARTE (poids 0)
  perce:  { label: 'PERCE',  weight: 0, fam: 'arme',   patron: 'tri' },  // L1 : CARTE (poids 0)
  missile:{ label: 'MISSILE', weight: 0, fam: 'arme',   patron: 'spi' }, // L1 : CARTE (poids 0)
  prisme: { label: 'PRISME', weight: 0, fam: 'arme',   patron: 'hex' }, // L1 : CARTE (poids 0)
  gel:    { label: 'GEL',     weight: 0, fam: 'arme',   patron: 'car' }, // L1 : CARTE (poids 0) — X4b
  shield: { label: 'BOUCLIER', weight: 16, fam: 'defense', patron: 'cer' }, // X16b : +1 bouclier — il saute à la place d'une vie ; arc élargi tant qu'il tient
  bomb:   { label: 'BOMBE', weight: 3, fam: 'rare',   patron: 'spi' },    // R2.2 : rare (poids ÷3)
  life:   { label: '+1 VIE', weight: 2, fam: 'rare',   patron: 'cer' },   // R2.2 : rare (poids ÷3)
  mirror: { label: 'MIROIR', weight: 0, fam: 'defense', patron: 'cer' },   // L1 : la CARTE MIROIR tient ce rôle (poids 0)
  fantome:{ label: 'FANTÔME', weight: 0, fam: 'defense', patron: 'cer' }, // L1 : DISPARU du loot (poids 0)
  coffre: { color: '#ffd166', label: 'COFFRE', weight: 0, fam: 'coffre' }, // R3b : JAMAIS au sort — le boss seul le lâche
};

// ——— X8a : LE TEXTE DE CHAQUE CAPSULE — la phrase qui apparaît 1,5 s AU-DESSUS
// DU VAISSEAU au ramassage (« BOMBE : tout explose autour de toi »). L1 : les
// MODULES D'ARMES ne tombent plus — LEUR texte vit dans MOD_CARD_TEXT
// (modules.js), qui dit le PROCHAIN NIVEAU d'une carte, sans « 20 s » (un
// module est PERMANENT, X23). Les phrases sont CUITES au prewarm (levelLabel) :
// le ramassage ne fait que chercher dans le cache.
export const CAP_TEXT = {
  shield:  () => 'BOUCLIER : +1 — il saute à la place d\'une vie',
  bomb:    () => 'BOMBE : tout explose autour de toi',
  life:    () => '+1 VIE : un cœur de plus',
  mirror:  () => 'MIROIR : toute orbe touchant ta coque est RENVOYÉE — 8 s',
  fantome: () => 'FANTÔME : plus rien ne peut te toucher — 5 s',
  coffre:  () => 'COFFRE : 3 cartes rares au choix',
};

// ——— X14c1 : LES TRADUCTIONS DE CAPSULE (famille T de l'audit § 1.2) — la
// MÊME capsule, dite dans la bouche du vaisseau. DATA PURE : main.js lit
// CAP_TR[type][ship.hull] AVANT CAP_TEXT ; sans traduction, le texte universel
// parle (les capsules RAPIDE/GEL/etc. sont UNIVERSELLES — U).
export const CAP_TR = {
  triple: {
    fleche: 'TRIPLE : un tir de plus en éventail — les côtés mordent 55 %',
    traqueur: 'TRIPLE : un missile de plus par salve — ils pèsent 70 %',
    ricochet: 'TRIPLE : une bille de plus par salve, en éventail ±20°',
    belier: 'TRIPLE : la rafale frappe 2 cibles du cône — à 55 %',
    essaim: 'TRIPLE : un coup de plus au CANON — les drones ne sont pas touchés',
    demolisseur: "TRIPLE : l'obus se scinde en 2 — à 55 % chacun",
  },
  perce: {
    fleche: 'PERCE : le tir traverse un ennemi de plus — chaque traversée coûte 25 %',
    traqueur: 'PERCE : le missile repart vers une deuxième cible',
    ricochet: 'PERCE : la bille rebondit SANS perdre de dégâts',
    belier: 'PERCE : la charge traverse toute la colonne',
    essaim: "PERCE : l'assaut des drones perce",
    demolisseur: "PERCE : l'explosion ignore l'armure",
  },
  missile: {
    fleche: 'MISSILE : un guidé tous les N tirs — ta salve en profite',
    traqueur: 'MISSILE : N −2 — tes salves sont déjà guidées, cadence +10 %',
    ricochet: 'MISSILE : la bille guide vers le plus proche entre deux rebonds',
    belier: 'MISSILE : le premier impact de rafale détourne vers un second ennemi',
    essaim: 'MISSILE : un drone-missile de plus en orbite',
    demolisseur: "MISSILE : l'obus pulse — un mini-impact guidé en vol",
  },
  prisme: {
    fleche: "PRISME : le tir rebondit sur les BORDS de l'aire — un rebond de plus",
    traqueur: 'PRISME : un missile RATO cherche une deuxième cible — à poids plein',
    ricochet: 'PRISME : un rebond de plus, à 80 % de morsure',
    belier: 'PRISME : la ruée ricoche sur le premier ennemi — un impact de plus',
    essaim: 'PRISME : les tirs des drones rebondissent une fois de plus',
    demolisseur: 'PRISME : les éclats rebondissent une fois — à ×0,7',
  },
};

// X4a (règle d'or 2) : la couleur D'UNE capsule = celle de SON patron —
// dérivée de la table PATRONS, jamais recopiée ici. Le coffre est à part.
for (const t in POWERUPS) if (POWERUPS[t].patron)
  POWERUPS[t].color = PATRONS[POWERUPS[t].patron].couleur;

const TOTAL_WEIGHT = Object.values(POWERUPS).reduce((sum, p) => sum + p.weight, 0);

// U2 : LES MODULES D'ARME en tête de run — le tirage peut être PIED aux
// familles d'armes (fam === 'arme') avec une probabilité donnée. Table et
// somme pré-calculées ICI (zéro allocation au tirage, boucle chaude incluse).
// L1 : les modules sont des CARTES (poids 0) — la table des « armes qui
// tombent » est VIDE : le biais U2 ne tire plus rien et retombe sur les poids
// normaux (la porte reste, data-driven — un futur loot d'arme la refera).
const ARME_TYPES = Object.keys(POWERUPS).filter((k) => POWERUPS[k].fam === 'arme' && POWERUPS[k].weight > 0);

/** Tirage pondéré d'un type de bonus. `armeBias` (U2) :probabilité que la
 *  capsule soit un MODULE D'ARME tiré au poids PARMI les armes — 0 = poids
 *  normaux, 1 = arme garantie (la promesse de la vague 1).
 *  X14c1 : `shipId` — le champ `per` d'une capsule filtre son tirage (absent =
 *  universel). Aucune capsule ne le porte ENCORE aujourd'hui : la porte EST là,
 *  data-driven — une traduction future n'aura pas besoin de toucher ce fichier. */
export function randomPowerType(armeBias = 0, shipId = '') {
  const ok = (t) => { const p = POWERUPS[t]; return !p.per || p.per.includes(shipId); };
  if (armeBias > 0 && Math.random() < armeBias) {
    let tot = 0; for (const k of ARME_TYPES) if (ok(k)) tot += POWERUPS[k].weight;
    let r = Math.random() * (tot || 1);
    for (const k of ARME_TYPES) { if (!ok(k)) continue; r -= POWERUPS[k].weight; if (r <= 0) return k; }
    for (const k of ARME_TYPES) if (ok(k)) return k; // filet de sécurité (arrondis)
  }
  let r = Math.random() * TOTAL_WEIGHT;
  for (const [type, meta] of Object.entries(POWERUPS)) {
    if (!ok(type)) continue; // X14c1 : la capsule D'AUTRE vaisseau ne sort pas
    r -= meta.weight;
    if (r <= 0) return type;
  }
  for (const t in POWERUPS) if (ok(t)) return t; // filet de sécurité (arrondis)
  return 'triple';
}

// ——— GLYPHES : un dessin vectoriel par type, en ENCRE BLANCHE et GROSSE sur
// le fond PLEIN de sa couleur (S3). L'encre est une VARIABLE MODULE posée
// avant chaque glyphe ; GLYPH_CUT est la couleur des « découpes » (les yeux du
// fantôme, par exemple). Tracés dans un repère centré sur (0,0) — le builder
// les SCALE à la taille de la forme. Aucune police : la forme EST le texte.
let GLYPH_INK = '#ffffff';
let GLYPH_CUT = '#141b30';

function inkStroke(g) {
  g.strokeStyle = GLYPH_INK;
  g.fillStyle = GLYPH_INK;
  g.lineWidth = 3.5; // le trait GROS : le glyphe se lit à distance (S3)
  g.lineCap = 'round';
  g.lineJoin = 'round';
}

const GLYPHS = {
  triple(g) { // trois impacts en éventail
    g.fillStyle = GLYPH_INK;
    for (const [x, y] of [[-4.5, 3], [0, -4], [4.5, 3]]) {
      g.beginPath();
      g.arc(x, y, 1.9, 0, Math.PI * 2);
      g.fill();
    }
  },
  rapid(g) { // double chevron « » — la vitesse en deux traits
    inkStroke(g);
    for (const dx of [-3.2, 2.4]) {
      g.beginPath();
      g.moveTo(dx, -4.5);
      g.lineTo(dx + 3.4, 0);
      g.lineTo(dx, 4.5);
      g.stroke();
    }
  },
  perce(g) { // la flèche qui transperce : hampe + pointe, à travers une ligne
    inkStroke(g);
    g.beginPath();
    g.moveTo(0, 7); g.lineTo(0, -6.5); // hampe
    g.moveTo(-3.4, -2.8); g.lineTo(0, -6.5); g.lineTo(3.4, -2.8); // pointe
    g.stroke();
    g.beginPath();
    g.moveTo(-6, 2.5); g.lineTo(6, 2.5); // la cible transpercée
    g.stroke();
  },
  missile(g) { // fusée : nez en triangle + souffle à la base
    g.fillStyle = GLYPH_INK;
    g.beginPath();
    g.moveTo(0, -7); g.lineTo(4.2, 2.5); g.lineTo(-4.2, 2.5);
    g.closePath();
    g.fill();
    g.beginPath();
    g.arc(0, 5.6, 1.6, 0, Math.PI * 2); // l'échappée
    g.fill();
  },
  shield(g) { // anneau + noyau : le bouclier qui encaisse
    inkStroke(g);
    g.lineWidth = 3.8;
    g.beginPath();
    g.arc(0, 0, 5, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(0, 0, 1.6, 0, Math.PI * 2);
    g.fill();
  },
  bomb(g) { // étoile d'explosion : 8 rayons + cœur
    inkStroke(g);
    g.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      g.beginPath();
      g.moveTo(Math.cos(a) * 2.4, Math.sin(a) * 2.4);
      g.lineTo(Math.cos(a) * 7.4, Math.sin(a) * 7.4);
      g.stroke();
    }
    g.beginPath();
    g.arc(0, 0, 2, 0, Math.PI * 2);
    g.fill();
  },
  life(g) { // le cœur, en Bézier — la seule forme « non géométrique », volontaire
    g.fillStyle = GLYPH_INK;
    g.beginPath();
    g.moveTo(0, 6);
    g.bezierCurveTo(-7.5, -0.5, -4.8, -6.8, 0, -2.6);
    g.bezierCurveTo(4.8, -6.8, 7.5, -0.5, 0, 6);
    g.closePath();
    g.fill();
  },
  mirror(g) { // ↩ tracé : la flèche qui fait demi-tour
    inkStroke(g);
    g.beginPath();
    g.moveTo(5, 4.5); g.lineTo(5, -2); g.lineTo(-3.5, -2); // le chemin du tir
    g.stroke();
    g.beginPath(); // la pointe de retour
    g.moveTo(-1, -4.6); g.lineTo(-4.5, -2); g.lineTo(-1, 0.6);
    g.stroke();
  },
  prisme(g) { // le ricochet en zigzag : un tir qui saute d'ennemi en ennemi
    inkStroke(g);
    g.beginPath();
    g.moveTo(-6.5, 4.5);
    g.lineTo(-1.8, -3.5);
    g.lineTo(1.4, 2.2);
    g.lineTo(6.5, -4.5);
    g.stroke();
  },
  coffre(g) { // le coffre du boss : malle + bandes + serrure (R3b, poids 0)
    g.fillStyle = GLYPH_INK; // encre SOMBRE : le coffre garde son look à part
    g.beginPath(); // le corps de la malle
    g.moveTo(-7, -1);
    g.lineTo(7, -1);
    g.lineTo(7, 6);
    g.lineTo(-7, 6);
    g.closePath();
    g.fill();
    g.beginPath(); // le couvercle bombé, en deux tons
    g.moveTo(-7, -1);
    g.quadraticCurveTo(0, -8.5, 7, -1);
    g.closePath();
    g.fill();
    g.fillStyle = '#ffffff'; // la serrure : l'or perce l'encre du couvercle
    g.beginPath();
    g.arc(0, 1.5, 2, 0, Math.PI * 2);
    g.fill();
  },

  fantome(g) { // le petit fantôme : dôme + jupe en zigzag, yeux DÉCOUPÉS
    g.fillStyle = GLYPH_INK;
    g.beginPath();
    g.moveTo(-5, 4.8);
    g.lineTo(-5, -0.5);
    g.arc(0, -0.5, 5, Math.PI, 0); // le dôme
    g.lineTo(5, 4.8);
    g.lineTo(2.5, 2.2); // la jupe qui ondule
    g.lineTo(0, 4.8);
    g.lineTo(-2.5, 2.2);
    g.closePath();
    g.fill();
    g.fillStyle = GLYPH_CUT; // yeux « découpés » dans l'encre blanche
    for (const x of [-1.9, 1.9]) {
      g.beginPath();
      g.arc(x, -1, 1, 0, Math.PI * 2);
      g.fill();
    }
  },
  gel(g) { // X4b : le FLOCON GÉOMÉTRIQUE — 6 traits + fourches courtes (glace)
    inkStroke(g);
    g.lineWidth = 2.4;
    for (let k = 0; k < 6; k++) { // les 6 branches, comme la neige vraie
      const a = (Math.PI / 3) * k;
      const cx = Math.cos(a);
      const sy = Math.sin(a);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(cx * 7.2, sy * 7.2); // la branche pleine
      g.stroke();
      // les fourches à mi-longueur : tout de suite LISIBLE « flocon »
      for (const s of [-0.5, 0.5]) {
        g.beginPath();
        g.moveTo(cx * 4.2, sy * 4.2);
        g.lineTo(Math.cos(a + s) * 6.4, Math.sin(a + s) * 6.4);
        g.stroke();
      }
    }
  },
};

/** L1 — DESSINE LE GLYPHE VECTEUR D'UN TYPE, encre posée AU-DESSUS (blanc sur
 *  la capsule ; LA COULEUR du module pour le badge de sa CARTE — cards.js).
 *  Le tracé vit ICI, JAMAIS recopié (règle d'or 2) : un badge de module EST
 *  sa capsule en miniature. Repère centré sur (0,0), tracés en ±7 — le appelant
 *  pose l'échelle (lineWidth vit dans les glyphes : elle suit). */
export function drawTypeGlyph(g, type, ink = '#ffffff') {
  GLYPH_INK = ink;
  GLYPHS[type](g);
}

// ——— SPRITES PRÉ-RENDUS (S3 → X4a) : UN sprite PAR TYPE (la forme de SON
// patron, pleine dans SA couleur + liseré blanc) + UN faisceau PAR TYPE +
// l'anneau des RARES + les pastilles de niveau. Rotation (armes), pulsation
// (défense) et anneau tournant se font au DRAWIMAGE : aucun path, aucun blur.
const CAP_R = 23;   // rayon de TOUTES les capsules patrons (~46 px — S3)
const COFFRE_W = 68; // T1 : le coffre fait ×1,5 TOUTES les autres formes
const COFFRE_H = 40; // (boîte famille ≈ 45 px) — le trophée SE VOIT de loin
const PAD = 18;      // marge du halo cuit (jamais recalculée)
const BEAM_W = 20;
const BEAM_H = 130;  // le faisceau monte au-dessus de la forme
// X5c : le glyphe OCCUPE ~60 % du diamètre (46 px) — les familles se lisent
// d'un coup d'œil (les tracés ~±8 px passent à ~27,6 px). Le NOM CUIT sous la
// capsule tranche le reste (« RAPIDE » ≠ « PERCE », deux triangles rouges).
const GLYPH_SCALE = 1.73; // était ×1,5 (~55 %) — grossi ET contrasté ci-dessous

const spriteCache = new Map(); // type → { body: {img,w,h}, beam: {img,w,h} }
let rareRing = null;           // l'anneau doré pointillé des RARES (cuit UNE fois)
const pipCache = new Map();    // niveau → pastille dorée { img, w, h }

/** #rrggbb → rgba(...,a) : pour les dégradés des faisceaux (cuit une fois). */
function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function powerSprites(type) {
  let s = spriteCache.get(type);
  if (s) return s;

  const t = POWERUPS[type];
  // Le COFFRE garde son look à part (S3.1) : capsule or ×1,5, sans famille.
  const box = type === 'coffre' ? COFFRE_W + PAD * 2 : CAP_R * 2 + PAD * 2;
  const SW = type === 'coffre' ? COFFRE_W + PAD * 2 : box;
  const SH = type === 'coffre' ? COFFRE_H + PAD * 2 : box;
  const cv = document.createElement('canvas');
  cv.width = SW * 2; // ×2 interne : net sur Retina
  cv.height = SH * 2;
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.translate(SW / 2, SH / 2);

  if (type === 'coffre') {
    // L'ANCIENNE capsule — agrandie : blanc plein, or, liseré doré renforcé.
    const r = 12.5; // le bord arrondi de la pilule (×1,5)
    g.beginPath();
    g.moveTo(-COFFRE_W / 2 + r, -COFFRE_H / 2);
    g.arcTo(COFFRE_W / 2, -COFFRE_H / 2, COFFRE_W / 2, COFFRE_H / 2, r);
    g.arcTo(COFFRE_W / 2, COFFRE_H / 2, -COFFRE_W / 2, COFFRE_H / 2, r);
    g.arcTo(-COFFRE_W / 2, COFFRE_H / 2, -COFFRE_W / 2, -COFFRE_H / 2, r);
    g.arcTo(-COFFRE_W / 2, -COFFRE_H / 2, COFFRE_W / 2, -COFFRE_H / 2, r);
    g.closePath();
    g.shadowColor = t.color; // le halo doré : CUIT ici, plus jamais recalculé
    g.shadowBlur = 20;       // …et plus FORT : le coffre est un événement
    g.fillStyle = '#ffffff';
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = t.color;
    g.lineWidth = 2.6; // l'or du liseré, épaissi pour la taille
    g.stroke();
    GLYPH_INK = '#141b30'; // le coffre garde l'encre sombre sur blanc
    g.save();
    g.scale(2, 2); // le glyphe grossit AVEC la capsule (T1 : ×1,5 de plus)
    GLYPHS.coffre(g, t.color);
    g.restore();
  } else {
    // X4a : la capsule = LA FORME DU PATRON — pleine dans sa couleur, liseré
    // BLANC 2 px, glyphe blanc grossi à ~55 % du diamètre (~24 px dans un
    // gabarit de 46). X10b : les CINQ formes sont pleines (L'ÉTOILE compris —
    // la spirale-ruban a quitté la DA) : une seule recette.
    const R = CAP_R;
    const forme = PATRONS[t.patron].forme;
    patronPath(g, forme, R);
    g.shadowColor = t.color; // halo de SA couleur : cuit une fois pour toutes
    g.shadowBlur = 16;
    g.fillStyle = t.color;
    g.fill();
    g.shadowBlur = 0;
    patronPath(g, forme, R); // le liseré net par-dessus (chemin refait : cuit)
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.stroke();

    GLYPH_INK = '#ffffff'; // le glyphe BLANC et GROS (S3.2)
    GLYPH_CUT = '#141b30'; // …et ses découpes en encre sombre
    g.save();
    g.scale(GLYPH_SCALE, GLYPH_SCALE); // ~±8 → ~27,6 px : 60 % du diamètre (X5c)
    // X5c DEUX PASSES CUITES : l'ombre SOMBRE décalée dessous, puis l'encre
    // BLANCHE dessus — le glyphe se DÉTACHE des couleurs claires (or, rose).
    g.translate(0, 0.9);
    GLYPH_INK = '#101830';
    GLYPHS[type](g, t.color);
    g.translate(0, -0.9);
    GLYPH_INK = '#ffffff';
    GLYPHS[type](g, t.color);
    g.restore();
  }

  // LE FAISCEAU DU TYPE (S3.4) : dégradé de SA couleur + liseré blanc — on
  // sait ce qui tombe avant même de voir la forme. Cuit PAR TYPE au prewarm.
  const bcv = document.createElement('canvas');
  bcv.width = BEAM_W * 2;
  bcv.height = BEAM_H * 2;
  const bg = bcv.getContext('2d');
  bg.scale(2, 2);
  const grad = bg.createLinearGradient(0, BEAM_H, 0, 0); // bas (opaque) → haut
  grad.addColorStop(0, rgba(t.color, 0.5));
  grad.addColorStop(1, rgba(t.color, 0));
  bg.fillStyle = grad;
  // Un faisceau en V inversé doux : plus large en bas, pointe en haut.
  bg.beginPath();
  bg.moveTo(1.5, BEAM_H);
  bg.lineTo(BEAM_W / 2 - 3.5, 0);
  bg.lineTo(BEAM_W / 2 + 3.5, 0);
  bg.lineTo(BEAM_W - 1.5, BEAM_H);
  bg.closePath();
  bg.fill();
  bg.strokeStyle = 'rgba(255,255,255,0.3)'; // le LISERÉ BLANC du faisceau
  bg.lineWidth = 1;
  bg.stroke();

  // X5c L'ÉTIQUETTE DU NOM : CUITIE une fois PAR TYPE (9 px blanc, opacité
  // 0,8 — contour sombre pour la nébuleuse) et blitée SOUS la capsule. Le
  // coffre n'en a pas : sa forme et son or parlent déjà seuls.
  let lab = null;
  if (t.patron !== undefined && t.label) {
    const LF = '800 9px ui-monospace, Menlo, monospace'; // école powerups.js
    const mcv = document.createElement('canvas'); // scratch : mesurer AVANT
    const mg = mcv.getContext('2d');
    mg.font = LF;
    const lw = Math.ceil(mg.measureText(t.label).width) + 6, lh = 13;
    const lcv = document.createElement('canvas');
    lcv.width = lw * 2; lcv.height = lh * 2; // ×2 interne : net sur Retina
    const lg = lcv.getContext('2d');
    lg.scale(2, 2);
    lg.font = LF;
    lg.textAlign = 'center';
    lg.lineJoin = 'round';
    lg.strokeStyle = 'rgba(6,10,22,0.85)'; // le contour : se lit partout
    lg.lineWidth = 2.4;
    lg.strokeText(t.label, lw / 2, 9);
    lg.fillStyle = 'rgba(255,255,255,0.8)'; // le blanc à 0,8 — la demande
    lg.fillText(t.label, lw / 2, 9);
    lab = { img: lcv, w: lw, h: lh };
  }

  s = { body: { img: cv, w: SW, h: SH }, beam: { img: bcv, w: BEAM_W, h: BEAM_H }, label: lab };
  // Le HAUT réel de la forme (sans la marge du halo) : le faisceau s'y ancre.
  s.top = type === 'coffre' ? -COFFRE_H / 2 : -CAP_R;
  spriteCache.set(type, s); // 12 types : le cache est fini par nature
  return s;
}

// ——— COF1 : LE COFFRE DE BOSS EN IMAGE, PAR ÈRE (école ART1 de boss.js) —————
// assets/boss/boss-coffre-{neon,holo,metal,reel}.png (256 × 160, transparentes —
// LA MALLE SEULE) deviennent la figure du trophée. Chargées UNE fois au niveau
// du module : tant qu'elles ne sont pas arrivées, la CAPSULE CUITE (S3.1/T1 —
// powerSprites('coffre')) tient le REPLI. Aucun filtre par frame : les versions
// d'ère sont CUITES une fois (le halo doré est dedans), puis blittées.
const COF_ERAS = ['neon', 'holo', 'metal', 'reel']; // la MÊME table que B_ERAS (boss.js)
const COF_IMG = {};        // ère → HTMLImage — chargé UNE fois (école bossArtEImg)
const cofBakeCv = new Map(); // index d'ère → { img, w, h } — corps CUIT (halo inclus)
for (const era of COF_ERAS) {
  const img = new Image();
  img.onload = () => cofBakeCv.delete(COF_ERAS.indexOf(era)); // image arrivée : se cuit à la DRAW
  img.src = 'assets/boss/boss-coffre-' + era + '.png';
  COF_IMG[era] = img;
}

/** COF1 — L'ÈRE d'une profondeur d : MÊME LECTURE que les boss (boss.js ·
 *  bossEraOf, D1) : d < 2 → neon · d < 3 → holo · d < 4 → metal · sinon reel. */
function cofEraIdx(d) { return d < 2 ? 0 : d < 3 ? 1 : d < 4 ? 2 : 3; }

/** COF1 — LE CORPS DU COFFRE CUIT POUR L'ÈRE `idx` : la malle IMAGE posée dans
 *  sa boîte COFFRE_W × COFFRE_H (68 × 40) AVEC LE halo doré de la capsule
 *  (shadowBlur 20 — le PNG étant transparent, l'ombre épouse la silhouette de
 *  la malle). ×2 interne (Retina), même école que powerSprites. NULL tant que
 *  l'image n'est pas là → la capsule CUITE prend le relais (repli). */
function cofBodyArt(idx) {
  const img = COF_IMG[COF_ERAS[idx]];
  if (!img || !img.complete || !img.naturalWidth) return null; // pas encore là → repli
  let s = cofBakeCv.get(idx);
  if (s) return s;
  const SW = COFFRE_W + PAD * 2, SH = COFFRE_H + PAD * 2; // la boîte de la capsule
  const cv = document.createElement('canvas');
  cv.width = SW * 2; // ×2 interne : net sur Retina
  cv.height = SH * 2;
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.translate(SW / 2, SH / 2);
  g.shadowColor = POWERUPS.coffre.color; // le halo doré : CUIT ici, jamais recalculé
  g.shadowBlur = 20;                     // le même que la capsule — le coffre EST un événement (T1)
  g.drawImage(img, -COFFRE_W / 2, -COFFRE_H / 2, COFFRE_W, COFFRE_H); // dimensions EXPLICITES (école ART1)
  s = { img: cv, w: SW, h: SH };
  cofBakeCv.set(idx, s); // CUIT UNE FOIS par ère — jamais de filtre par frame
  return s;
}

/** COF1 — LE MIX D'ÈRES d'un coffre APPARU à la profondeur `d` (sonde `cofD`,
 *  posée au spawn) : { a, over, t } — le corps de base, l'ère voisine éventuelle
 *  et sa fraction. e = max(0, d − 1) fait TOMBER les seuils des boss (2 · 3 · 4)
 *  sur les ères entières : i = min(3, ⌊e⌋) === cofEraIdx(d) partout (même
 *  lecture — reel sature), et le fondu naît au MILIEU de chaque ère : l'ère du
 *  boss tient la première moitié de sa fenêtre, puis fondu CONTINU vers la
 *  voisine qui l'emporte au seuil suivant — jamais de saut.
 *  NULL tant que l'ère de base n'est pas cuite → repli capsule (s.body). */
function cofEraArt(d) {
  const e = Math.max(0, d - 1);
  const i = Math.min(3, Math.floor(e)); // === cofEraIdx(d) — l'ère du boss
  const t = i < 3 ? Math.min(1, Math.max(0, 2 * (e - i - 0.5))) : 0; // fondu au-dessus du milieu
  const a = cofBodyArt(i);
  if (!a) return null; // l'image de l'ère n'est pas là → la capsule CUITE tient
  const over = t > 0 ? cofBodyArt(i + 1) : null;
  return { a, over, t: over ? t : 0 };
}

/** La pastille dorée du niveau QUI VIENT (S3.5) — cuite par niveau, préwarmed. */
function pipSprite(n) {
  let p = pipCache.get(n);
  if (p) return p;
  const SW = 18; // cercle de r=7,5 + air
  const cv = document.createElement('canvas');
  cv.width = SW * 2; // ×2 interne : net sur Retina
  cv.height = SW * 2;
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.beginPath();
  g.arc(SW / 2, SW / 2, 7.5, 0, Math.PI * 2);
  g.fillStyle = '#ffd166';            // la pastille DORÉE du loot
  g.fill();
  g.strokeStyle = '#141b30';          // l'encrage sombre : lisible sur l'or
  g.lineWidth = 1.4;
  g.stroke();
  g.font = '800 9px ui-monospace, Menlo, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#141b30';
  g.fillText(String(n), SW / 2, SW / 2 + 0.5);
  p = { img: cv, w: SW, h: SW };
  pipCache.set(n, p); // niveaux bornés (max module + 1) : cache fini par nature
  return p;
}

/** Cuit TOUT au chargement : sprites des 12 bonus, faisceau par type, anneau
 *  des RARES, pastilles de niveaux. Le dessin en combat ne sera que du
 *  drawImage (+ transform) — « canvas run +0 » (S3.8). */
export function prewarmPowerSprites() {
  for (const type in POWERUPS) powerSprites(type);
  // L'anneau doré pointillé des RARES : cuit UNE fois, tourne au drawImage.
  const RR = CAP_R + 8;
  const RS = (RR + 6) * 2;
  const cv = document.createElement('canvas');
  cv.width = RS * 2; // ×2 interne : net sur Retina
  cv.height = RS * 2;
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.translate(RS / 2, RS / 2);
  g.strokeStyle = '#ffd166';
  g.shadowColor = '#ffd166';
  g.shadowBlur = 8; // cuit une fois — jamais par frame
  g.lineWidth = 1.6;
  g.setLineDash([5, 6]);
  g.beginPath();
  g.arc(0, 0, RR, 0, Math.PI * 2);
  g.stroke();
  rareRing = { img: cv, w: RS, h: RS };
  for (let n = 2; n <= 10; n++) pipSprite(n); // les niveaux qui peuvent s'afficher
  const scratch = document.createElement('canvas'); // un seul brouillon pour tous
  scratch.width = scratch.height = 8;
  const sg = scratch.getContext('2d');
  for (const s of spriteCache.values()) { // l'upload GPU ICI, jamais en combat
    sg.drawImage(s.body.img, 0, 0, 8, 8);
    sg.drawImage(s.beam.img, 0, 0, 8, 8);
    if (s.body) sg.drawImage(s.body.img, 0, 0, 8, 8); // X15a : l'ICÔNE suffit
  }
  sg.drawImage(rareRing.img, 0, 0, 8, 8);
}

// ——— ÉTIQUETTES DE RAMASSAGE (S1/S3.6) : « TRIPLE III → IV », « BOUCLIER »…
// Un canvas CUIT par (texte, couleur) — la cache est finie par nature. Le
// pool d'affichage vit dans main.js (objets recyclés, zéro allocation).
const labelCache = new Map(); // `texte|couleur` → { img, w, h }
const LABEL_FONT = '800 13px ui-monospace, Menlo, monospace';

export function levelLabel(text, color) {
  const key = `${text}|${color}`;
  let s = labelCache.get(key);
  if (s) return s;
  const m = document.createElement('canvas').getContext('2d'); // mesure (cuit une fois)
  m.font = LABEL_FONT;
  const tw = Math.ceil(m.measureText(text).width);
  const padX = 10; // la marge du halo cuit
  const SW = tw + padX * 2;
  const SH = 24;
  const cv = document.createElement('canvas');
  cv.width = SW * 2; // ×2 interne : net sur Retina
  cv.height = SH * 2;
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.font = LABEL_FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = color; // le halo : CUIT, dans SA couleur
  g.shadowBlur = 7;
  // X10e — CONTOUR SOMBRE : « MAIN D'OR ! » posé sur une planète ou un fond
  // clair doit rester LISIBLE — le trait foncé cerne la lettre, la couleur
  // du bonus reste celle du texte (règle d'or : une couleur = une famille).
  g.lineWidth = 3;
  g.lineJoin = 'round';
  g.strokeStyle = '#16122e'; // le fond du jeu (DA X10d) : contour, jamais noir pur
  g.strokeText(text, SW / 2, SH / 2);
  g.fillStyle = color;   // le nom du bonus DANSA SA couleur (S3.6)
  g.fillText(text, SW / 2, SH / 2);
  g.fillText(text, SW / 2, SH / 2); // second passage : halo plus riche
  s = { img: cv, w: SW, h: SH };
  labelCache.set(key, s);
  return s;
}

// Cycle de vie du loot (R2) : il FLOTTTE — chute douce à 40 px/s, oscillation
// verticale propre à chacun (sa position de spawn déphase le sin), clignote
// ses 2 dernières secondes puis s'évapore. Le ramassage reste un geste : il
// faut aller le chercher (l'AIMANT allonge le geste).
const LIFE = 8;        // durée de vie totale (s) — C2 BUTIN : DROPS.lifeMul la multiplie (+50 %)
const BLINK_T = 2;     // fenêtre de clignotement avant évaporation (s)
// C2 — LE FACTEUR DE DURÉE DES CAPSULES : la carte BUTIN le pose à 1,5 (les
// capsules RESTENT plus longtemps). Lu ICI — table VIVANTE comme FROST.
export const DROPS = { lifeMul: 1 };
// ——— X9d : LE LOOT TOMBE PLUS VITE QUE LES ENNEMIS (retour joueur) ———
// Vitesse FIXE = ×2,5 la vitesse MOYENNE d'un ennemi (~62 px/s — table
// ENEMY_TYPES), PLAFONNÉE pour rester attrapable : le butin devance la horde.
// L1 : ce n'est plus la chasse qui fait le ramassage — après CAP_FLY_T de
// chute, la capsule FILE ELLE-MÊME vers le vaisseau (le bas de l'écran ne
// mange plus le butin ; l'AIMANT et la RESPIRATION restent par-dessus).
const LOOT_FALL = 155;     // px/s — ×2,5 ≈ 62 ; valeur plafond « attrapable »
const LOOT_FALL_VAR = 14;  // variance : jamais deux loots exactement identiques

// ——— L1 : LES CAPSULES VIENNENT TOUTES SEULES. 0,4 s après leur apparition
// (la chute libre reste lisible) elles FILENT vers le vaisseau : accélération
// DOUCE (CAP_FLY_A px/s²) jusqu'à ~CAP_FLY_V px/s, ramassage AU CONTACT. Le
// joueur n'a plus à aller les chercher sous le feu — le butin vient à lui.
const CAP_FLY_T = 0.4;   // s de chute libre avant l'envol
const CAP_FLY_V = 600;   // px/s — vitesse D'ARRIVÉE (plafond)
const CAP_FLY_A = 2400;  // px/s² — l'accélération douce (≈ 0,25 s pour fondre)

export class PowerUp {
  constructor(x, y, type = randomPowerType()) {
    this.type = type;
    this.t = POWERUPS[type];
    this.cofD = type === 'coffre' ? ereCurrent().d : 0; // COF1 : l'ÈRE AU LÂCHER — le coffre ne change pas de figure en vol
    this.baseX = x; // l'AIMANT glisse ce point vers le vaisseau (main.js)
    this.x = x;
    this.y = y;
    this.vy = LOOT_FALL + Math.random() * LOOT_FALL_VAR; // X9d : il TOMBE — vite
    this.ph = Math.random() * Math.PI * 2; // phase de l'oscillation verticale
    this.mag = false;      // X9d : AIMANT TOTAL de la RESPIRATION (posé par main.js)
    this.flyV = 0;         // L1 : la vitesse D'APPROCHE vers la coque (0 → CAP_FLY_V)
    this.nextLvl = 0;   // S3.5 : niveau QUI VIENT (pastille) — posé par main.js
    this.champLvl = false; // X3.3 : capsule du CHAMPION — un module ramassé ici
                           // monte DIRECTEMENT de 2 niveaux (main.js, pickup)
    this.time = 0;
    this.dead = false;
  }

  /** `ship` (L1) : la CIBLE de l'envol — sans elle, la capsule tombe comme
   *  avant (les capsules tombent d'abord 0,4 s, PUIS filent vers la coque). */
  update(dt, ship = null) {
    this.time += dt;
    if (ship && !this.mag && this.time >= CAP_FLY_T) {
      // L1 : L'ENVOL — vers la coque, accélération douce plafonnée à CAP_FLY_V.
      const dx = ship.x - this.x;
      const dy = (ship.y - 12) - this.y; // la prise se fait AU-DESSUS de la coque
      const d = Math.hypot(dx, dy);
      if (d > 1) {
        this.flyV = Math.min(CAP_FLY_V, this.flyV + CAP_FLY_A * dt);
        const step = Math.min(d, this.flyV * dt);
        this.x += (dx / d) * step;
        this.y += (dy / d) * step;
      }
    } else {
      this.y += this.vy * dt; // flottée vers le bas — lentement, elle attend
      this.x = Math.max(20, Math.min(W - 20, this.baseX + Math.sin(this.time * 1.4 + this.ph) * 6));
    }
    // T1 : le COFFRE ne s'évapore JAMAIS — il reste jusqu'au ramassage (l'
    // AIMANT le nargue moins : il est visible de loin). Le vide du bas reste.
    if ((this.time >= LIFE * DROPS.lifeMul && this.t.fam !== 'coffre') || this.y > H + 30) this.dead = true;
  }

  draw(ctx) {
    const s = powerSprites(this.type); // pré-rendu : zéro path, zéro blur ici
    const bob = Math.sin(this.time * 2.4 + this.ph) * 3.5; // le flottement
    let a = 1;
    const left = LIFE * DROPS.lifeMul - this.time;
    if (left < BLINK_T && this.t.fam !== 'coffre') a = Math.sin(this.time * 17) > -0.2 ? 1 : 0.25; // clignote avant de partir (jamais le coffre, T1)

    ctx.save();
    ctx.translate(this.x, this.y + bob);

    // Le faisceau descend DERRIÈRE la forme : respiration lente, alpha borné.
    // Il N'AURAIT PAS à tourner — dessiné avant toute rotation, axe monde.
    const beam = s.beam;
    ctx.globalAlpha = a * (0.5 + Math.sin(this.time * 2.8 + this.ph) * 0.18);
    ctx.drawImage(beam.img, -beam.w / 2, s.top - beam.h + 8, beam.w, beam.h); // ancré sur la forme

    // LA FORME — son animation de famille se fait par TRANSFORM (S3.1),
    // ISOLÉE dans un save/restore : la pastille et l'anneau restent axes.
    // COF1 : le coffre se pose EN IMAGE PAR ÈRE — l'ère du lâcher (cofD), fondu
    // CONTINU vers l'ère voisine ; le halo doré est CUIT dans l'image (même
    // boîte 68 × 40). Repli : la capsule cuite (s.body) tant que les PNG n'y
    // sont pas. Flottement, attraction, faisceau (s.top) et ramassage inchangés.
    ctx.globalAlpha = a;
    const cof = this.t.fam === 'coffre' ? cofEraArt(this.cofD) : null;
    const b = cof ? cof.a : s.body; // l'image d'ère cuite (halo inclus), sinon le repli
    ctx.save();
    if (this.t.fam === 'arme') {          // hexagones : tourment LENT
      ctx.rotate(this.time * 0.9);
    } else if (this.t.fam === 'defense') { // bulles : PULSATION 0,92 ↔ 1,08
      const pu = 1 + Math.sin(this.time * 3.2 + this.ph) * 0.08;
      ctx.scale(pu, pu);
    }
    ctx.drawImage(b.img, -b.w / 2, -b.h / 2, b.w, b.h);
    if (cof && cof.over) { // COF1 : l'ère voisine au-dessus, à la fraction t — fondu (blit, zéro filtre)
      ctx.globalAlpha = a * cof.t;
      ctx.drawImage(cof.over.img, -cof.over.w / 2, -cof.over.h / 2, cof.over.w, cof.over.h);
    }
    ctx.restore();

    // X15a : PLUS DE NOM SOUS LA CAPSULE — l'icône sur la forme suffit. Le nom
    // naît AU RAMASSAGE, au-dessus du vaisseau (1 s), plus bas dans applyPower.

    // L'ANNEAU des RARES : doré pointillé qui TOURNE autour de l'étoile.
    if (this.t.fam === 'rare' && rareRing) {
      ctx.save();
      ctx.rotate(this.time * 1.3); // l'anneau tourne seul (contre-rotations libres)
      ctx.globalAlpha = a * 0.9;
      ctx.drawImage(rareRing.img, -rareRing.w / 2, -rareRing.h / 2, rareRing.w, rareRing.h);
      ctx.restore();
    }

    // LA PASTILLE de niveau (S3.5) : « le niveau qu'il atteindra », en haut à
    // droite de la forme — posée par main.js, dessinée HORS rotation.
    if (this.nextLvl > 0) {
      const p = pipSprite(this.nextLvl);
      ctx.globalAlpha = a; // X4a : toutes les capsules patrons font CAP_R
      ctx.drawImage(p.img, CAP_R * 0.85 - p.w / 2, -CAP_R * 0.9 - p.h / 2, p.w, p.h);
    }

    ctx.restore();
  }
}
// ——— MODULES D'ARMES (R3a) : le cœur ROGUELITE du build —————————————————
// Six modules qui se CUMULENT (chacun avec un niveau 1→5), ramassés en
// capsule comme le reste du loot. X23 : un module est PERMANENT — ramassé, il
// est GARDÉ pour toute la run et son niveau ne redescend JAMAIS (l'horloge,
// le compteur et la cristallisation de U2/R3 sont MORTS).
// Tout est data-driven ici — les effets se lisent dans player.shoot (niveaux),
// les cristaux orbitants et leur cuisson vivent dans ce fichier.

import { PATRONS } from './patrons.js'; // X4a : chaque module appartient à un PATRON

// X4a (règle d'or 2) : UN module = un PATRON — sa couleur (cristal, couronne
// de temps, HUD, étiquette « TRIPLE III → IV ») EST celle du patron : table
// PATRONS, dérivée ici, jamais recopiée. Le champ `patron` sert aussi au
// regroupement de l'écran BUILD (main.js).
export const MODULES = {
  // X8a : chaque description dit QUOI et QUAND, avec ses unités — les valeurs
  // citées viennent des tables ci-dessous (SHOTS_BY_LEVEL, RATE_BY_LEVEL…).
  // X14c1 : `tr` = la traduction PAR vaisseau (famille T de l'audit § 1.2) —
  // le module agit sur LE CANON : chaque vaisseau lit SON geste dedans.
  triple:  { name: 'TRIPLE',  patron: 'hex', max: 3, desc: "Chaque niveau : un tir de plus en éventail (plafond 3 — au plus 5 tirs). Les tirs de côté font 55 % des dégâts.", // X16g : plafond 3
    tr: { traqueur: "Chaque niveau : un missile de plus par salve (plafond commun 8). Les EXCÉDENTS pèsent 55 % des dégâts.",
          ricochet: "Deux niveaux : une bille de plus par salve — à 55 % des dégâts.",
          belier: "Chaque niveau : la rafale frappe une cible du cône de plus — à 55 %.",
          essaim: "Chaque niveau : un coup de plus au CANON. Les drones ne sont pas touchés.",
          demolisseur: "Deux niveaux : un OBUS de plus en éventail serré (±8°) — à 55 % des dégâts." } },
  rapid:   { name: 'RAPIDE',  patron: 'tri', max: 7, desc: "Chaque niveau : tes tirs partent plus vite — jusqu'au double au palier VII." },
  perce:   { name: 'PERCE',   patron: 'tri', max: 5, desc: "Chaque niveau : le tir traverse un ennemi de plus — mais chaque ennemi traversé coûte 25 % de dégâts.",
    tr: { fleche: "Chaque niveau : le tir traverse un ennemi de plus — chaque traversée coûte 25 %.",
          traqueur: "Chaque niveau : chaque missile traverse un ennemi de plus.",
          ricochet: "Chaque niveau : la bille rebondit une fois de plus.",
          belier: "Chaque niveau : la charge traverse toute la colonne.",
          essaim: "Chaque niveau : l'assaut des drones perce plus avant.",
          demolisseur: "Chaque niveau : la zone d'impact de l'obus grossit de 12 %." } },
  missile: { name: 'MISSILE', patron: 'spi', max: 5, desc: "Un missile guidé fond sur une cible tous les N tirs — N diminue à chaque niveau (de 8 à 3).",
    tr: { fleche: "Chaque niveau : un guidé de plus tous les N tirs — ta salve en profite.",
          traqueur: "Chaque niveau : tes missiles volent 10 % plus vite et mordent 10 % plus fort.",
          ricochet: "Chaque niveau : un missile guidé rejoint tes BILLES tous les N tirs.",
          belier: "Chaque niveau : le premier impact de rafale détoure vers un second ennemi.",
          essaim: "Chaque niveau : un guidé de plus tous les N tirs — ta salve en profite.",
          demolisseur: "Chaque niveau : un missile guidé rejoint tes OBUS tous les N tirs." } },
  prisme:  { name: 'PRISME',  patron: 'hex', max: 5, desc: "Chaque niveau : un ricochet de plus — mais chaque rebond ne vaut que 70 % du précédent.",
    tr: { fleche: "Chaque niveau : le tir rebondit sur les BORDS de l'aire — un rebond de plus.",
          traqueur: "Chaque niveau : à l'impact, un éclat (40 %) vers la menace la plus proche.",
          ricochet: "Chaque niveau : chaque rebond de la bille mord 10 % de PLUS.",
          belier: "Chaque niveau : la ruée ricoche sur le premier ennemi — un impact de plus.",
          essaim: "Chaque niveau : les tirs des drones rebondissent une fois de plus.",
          demolisseur: "Chaque niveau : la détonation lance 2 éclats de plus par obus." } },
  gel:     { name: 'GEL',     patron: 'car', max: 5, desc: "Les ennemis touchés ralentissent de 8 % par niveau pendant 1,5 s." },
};

for (const id in MODULES) MODULES[id].color = PATRONS[MODULES[id].patron].couleur;

/** X14c1 — LE TEXTE D'UN MODULE POUR UN VAISSEAU : sa traduction `tr` si elle
 *  existe (famille T), sinon la description universelle. Mêmes règles que
 *  cardText() côté cartes — l'UI (porte MODULE, panneau d'info) lit ICI. */
export const moduleText = (m, shipId) => (shipId && m.tr && m.tr[shipId]) || m.desc;

/** Ordre STABLE d'itération (les lignes Build suivent). */
export const MODULE_ORDER = ['triple', 'rapid', 'perce', 'missile', 'prisme', 'gel'];

// X23 — MODULES PERMANENTS : tout module ramassé est GARDÉ pour la run entière
// (le niveau ne redescend JAMAIS). L'horloge (MODULE_TIME, MODULE_TIME_EARLY),
// le compteur de cristallisation (CRYSTAL_NEED, CRYSTAL_NEED_EARLY) et
// EARLY_BOON_WAVES sont MORTS — ce qui DONNAIT un cristal (coffre du boss,
// porte MODULE) donne +1 niveau dans un module pas encore au max (sinon de l'or).
export const MAX_VOLLEY = 8;   // X14d : plafond ABSOLU — au plus 8 projectiles
                               // par salve, QUEL QUE soit le canon (perfs d'abord)
export const MISSILE_EVERY = [0, 8, 6, 5, 4, 3]; // tirs entre deux missiles, par niveau

// ——— X14d : UNE RÈGLE, LA MÊME POUR TOUS LES CANONS — la table data-driven
// de ce que CHAQUE module fait à CHAQUE canon, UN niveau par effet. Lue ICI
// (la vérité), dans player.js (les salves missile/bille/obus) et main.js
// (collisions, détonations) — et vérifiée par tools/module-check.cjs : une
// case qui reste IDENTIQUE au niveau 0 alors que la table prévoit un effet
// est un ÉCHEC. Colonnes : `salve` (Flèche, Porte-essaim, Bélier — déjà
// universelles : TRIPLE y est l'éventail SHOTS_BY_LEVEL, les autres modules
// y gardent leur effet d'origine), `missile` (Traqueur), `bille` (Ricochet),
// `obus` (Démolisseur). GEL et RAPID sont UNIVERSels par construction : GEL
// ralentit tout ce qui mord (main.js), RAPIDE cadence toutes les canonnades
// (RATE_BY_LEVEL dans player.shoot) — ils n'ont PAS de ligne ici.
export const MODULE_GUN = {
  triple: {
    missile: { nPerLvl: 1, w: 0.55 },         // +1 missile PAR niveau — les EXCÉDENTS pèsent 55 %
    bille: { nPer2Lvl: 1, w: 0.55 },          // +1 bille DEUX niveaux — à 55 %
    obus: { nPer2Lvl: 1, w: 0.55, fan: 8 },   // +1 obus DEUX niveaux — éventail serré ±8°, à 55 %
  },
  perce: {
    missile: { piercePerLvl: 1 },             // chaque missile traverse +1 ennemi par niveau
    bille: { bouncePerLvl: 1 },               // +1 rebond par niveau
    obus: { zonePerLvl: 0.12 },               // la zone d'impact grossit de 12 % par niveau
  },
  prisme: {
    missile: { shardPerLvl: 1, w: 0.4 },      // à l'impact : 1 éclat/niveau vers un ennemi proche (40 %)
    bille: { dmgPerLvl: 0.1 },                // +10 % de dégâts par rebond, par niveau
    obus: { shardsPerLvl: 2 },                // la détonation lance +2 éclats par niveau
  },
  missile: {
    missile: { speedPerLvl: 0.1, dmgPerLvl: 0.1 }, // missiles 10 % plus rapides ET 10 % plus forts par niveau
    bille: { everyN: true },                  // un guidé bonus tous les N tirs — COMME LA SALVE
    obus: { everyN: true },                   // …et l'obus aussi (la règle est la même partout)
  },
};

// ——— S1 : LA MONTEE LONGUE. RAPIDE grimpe jusqu'au niveau 7 ; chaque palier
// se SENT (les tableaux ci-dessous sont la vérité des effets).
// X16g : TRIPLE est PLAFONNÉ à 3 niveaux — l'éventail couvrait TOUT l'écran
// (9 tirs), le doigt posé suffisait : plus besoin de viser, plus besoin de
// bouger. Plafond 3 → au plus 5 tirs, et l'éventail se resserre (player.js).
export const SHOTS_BY_LEVEL = [1, 3, 4, 5]; // tirs par salve, par niveau TRIPLE — X16g : max 3
// X1 : RENDEMENTS DÉCROISSANTS — les tirs latéraux du TIR CENTRAL ne valent
// plus plein : 9 tirs ≠ 9× les dégâts (l'éventail couvre, il ne broie pas).
export const SIDE_SHOT_W = 0.7; // dégâts des tirs latéraux (fraction du central) — C2 : relevé à 70 % pour MULTI-TIR
// X1 : RAPIDE recalibré — le plafond passe de ×2,5 à ×2,0 (la courbe garde sa
// forme, chaque palier rapporte un peu moins : 1,15 · 1,3 · 1,45 · 1,6 · 1,72 ·
// 1,85 · 2,0). Rendement décroissant : la densité reste, le broiement non.
export const RATE_BY_LEVEL = [1, 1.15, 1.3, 1.45, 1.6, 1.72, 1.85, 2.0]; // multiplicateur de cadence
// X1 : PERCE — chaque ennemi TRAVERSÉ coûte 25 % de dégâts au tir (la lance
// tranche, elle ne broie plus la ligne droite). Lu dans main.js (collision).
export const PERCE_DMG_W = 0.75; // dégâts du tir APRES un ennemi traversé
// X1 : PRISME — chaque ricochet ne vaut que 70 % du précédent (le rebond
// éclaire, il n'multiplie pas). Lu dans main.js (ricochetTarget).
export const PRISME_DMG_W = 0.7; // fraction des dégâts au ricochet suivant
export const MIN_FIRE = 0.045; // PLANCHER ABSOLU entre deux salves (s) — quelles que soient les cartes
// X4b GEL : la morsure RALENTIT — 8 % de vitesse PERDUS par niveau pendant
// GEL_TIME s. CUMUL NON ADDITIF : on garde le ralentissement le plus FORT
// (jamais les deux). Lu dans main.js (gelTouch) ; la teinte verte pâle et
// l'horloge de contrôle vivent côté ennemi (enemies.js).
export const GEL_SLOW = 0.08; // vitesse perdue par niveau (fraction)
export const GEL_TIME = 1.5;  // durée du ralentissement (s) — rafraîchie à chaque impact

// ——— L1 : LE TEXTE DE LA CARTE DE MODULE. Les armes sont devenues des CARTES
// du pool « CHOISIS UNE CARTE » : chaque carte dit ce que fait le PROCHAIN
// NIVEAU (`next` = le niveau QUI VIENT, posé par main.js) — les valeurs sont
// LUES DANS LES TABLES D'ICI (data-driven comme CAP_TEXT l'était), JAMAIS
// recopiées. Pas de « 20 s » : un module est PERMANENT (X23) — le niveau pris
// est GARDÉ pour la run, plafonné à MODULES[id].max (TRIPLE 3 · RAPIDE 7).
export const MOD_CARD_TEXT = {
  triple:  (next) => `${SHOTS_BY_LEVEL[next]} tirs par salve — les côtés mordent ${Math.round(SIDE_SHOT_W * 100)} %`,
  rapid:   (next) => `tu tires ${Math.round((RATE_BY_LEVEL[next] - 1) * 100)} % plus vite`,
  perce:   (next) => `le tir traverse ${next} ennemi${next > 1 ? 's' : ''} de plus — chaque traversée coûte ${Math.round((1 - PERCE_DMG_W) * 100)} %`,
  missile: (next) => `un missile guidé tous les ${MISSILE_EVERY[next]} tirs`,
  prisme:  (next) => `le tir rebondit ${next} fois — chaque rebond ne vaut que ${Math.round(PRISME_DMG_W * 100)} %`,
  gel:     (next) => `les ennemis touchés ralentissent de ${Math.round(GEL_SLOW * 100 * next)} % pendant ${String(GEL_TIME).replace('.', ',')} s`,
};

// ——— CRISTAUX (R3.2) : un cristal par module cristallisé, il orbite autour
// de la coque — sa TAILLE montre le niveau. Cuits au chargement (losange
// facetté + âme blanche) : le dessin en combat n'est qu'un drawImage.
const CR_W = 16; // largeur du losange (le cristal mesure ~16×24 + facettes)
const CR_H = 24;

const crystalSprites = new Map(); // id → { img, w, h } (logique, ×1)

function crystalSprite(id) {
  let s = crystalSprites.get(id);
  if (s) return s;
  const c = MODULES[id].color;
  const pad = 10; // marge du halo cuit
  const SW = CR_W + pad * 2;
  const SH = CR_H + pad * 2;
  const cv = document.createElement('canvas');
  cv.width = SW * 2; // ×2 interne : net sur Retina
  cv.height = SH * 2;
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.translate(SW / 2, SH / 2);

  // Le losange : facette gauche pleine (couleur), droite claire (éclat).
  g.shadowColor = c;
  g.shadowBlur = 10; // cuit une fois — jamais par frame
  g.beginPath();
  g.moveTo(0, -CR_H / 2);
  g.lineTo(-CR_W / 2, 0);
  g.lineTo(0, CR_H / 2);
  g.closePath();
  g.fillStyle = c;
  g.fill();
  g.beginPath();
  g.moveTo(0, -CR_H / 2);
  g.lineTo(CR_W / 2, 0);
  g.lineTo(0, CR_H / 2);
  g.closePath();
  g.fillStyle = 'rgba(255, 255, 255, 0.45)'; // la face qui prend la lumière
  g.fill();

  // L'âme : un cœur blanc étroit — le cristal « retient » quelque chose.
  g.shadowBlur = 0;
  g.beginPath();
  g.moveTo(0, -CR_H / 4);
  g.lineTo(-CR_W / 6, 0);
  g.lineTo(0, CR_H / 4);
  g.lineTo(CR_W / 6, 0);
  g.closePath();
  g.fillStyle = '#ffffff';
  g.fill();

  s = { img: cv, w: SW, h: SH };
  crystalSprites.set(id, s); // 6 modules : cache fini par nature
  return s;
}

/** Cuit les six cristaux au chargement (pré-cuisson A2 de plus). */
export function prewarmModuleSprites() {
  for (const id of MODULE_ORDER) crystalSprite(id);
  for (const id of MODULE_ORDER) // …et TOUS les niveaux romains des modules (S1)
    for (let l = 1; l <= MODULES[id].max; l++) levelSprite(id, l);
  const scratch = document.createElement('canvas'); // un seul brouillon pour tous
  scratch.width = scratch.height = 8;
  const g = scratch.getContext('2d');
  for (const s of crystalSprites.values()) g.drawImage(s.img, 0, 0, 8, 8); // l'upload GPU ici
  for (const s of lvlSprites.values()) g.drawImage(s.img, 0, 0, 8, 8);
}

// ——— S1 : LE NIVEAU EN CHIFFRES ROMAINS. Un sprite pré-cuit par (module,
// niveau) — cuits AU CHARGEMENT pour tous les paliers possibles : dessiner un
// niveau en combat n'est qu'un drawImage (zéro fillText par frame).

/** Chiffres romains 1…8 (les niveaux des modules ne montent jamais plus haut). */
export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

const lvlSprites = new Map(); // `id|lvl` → { img, w, h } (logique, ×2 interne)

function levelSprite(id, lvl) {
  const key = `${id}|${lvl}`;
  let s = lvlSprites.get(key);
  if (s) return s;
  const c = MODULES[id].color;
  const txt = ROMAN[lvl] ?? String(lvl); // I…VIII (au-delà : le chiffre, filet)
  const SW = 26; // large assez pour « VII » + le halo cuit
  const SH = 18;
  const cv = document.createElement('canvas');
  cv.width = SW * 2; // ×2 interne : net sur Retina
  cv.height = SH * 2;
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.font = '800 12px ui-monospace, Menlo, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = c;      // le halo : CUIT ici, jamais par frame
  g.shadowBlur = 6;
  g.fillStyle = '#ffffff'; // blanc lisible sur TOUTES les couleurs de module
  g.fillText(txt, SW / 2, SH / 2);
  g.fillText(txt, SW / 2, SH / 2); // second passage : halo plus riche
  s = { img: cv, w: SW, h: SH };
  lvlSprites.set(key, s); // 6 modules × leur max : cache fini par nature
  return s;
}

/** Dessine le niveau romain d'un module (couronnes de temps & cristaux, S1). */
export function drawModuleLevel(ctx, x, y, id, lvl) {
  if (lvl <= 0) return;
  const s = levelSprite(id, lvl);
  ctx.drawImage(s.img, x - s.w / 2, y - s.h / 2, s.w, s.h);
}

/** Dessine le cristal d'un module (repère local au vaisseau : x,y relatifs). */
export function drawCrystal(ctx, x, y, id, lvl) {
  const s = crystalSprite(id);
  // La taille DIT le niveau — en FRACTION du MAXIMUM du module (S1 : TRIPLE
  // monte à 7, PERCE s'arrête à 5 ; un cristal doit valoir pareil au sommet).
  const k = 0.72 + (lvl / MODULES[id].max) * 0.68; // lvl 1 → ×~0.85, max → ×1.4
  const w = s.w * k;
  const h = s.h * k;
  ctx.drawImage(s.img, x - w / 2, y - h / 2, w, h);
}
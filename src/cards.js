// ——— X16a (v0.25.0) : LE NOUVEAU SYSTÈME DE CARTES, SIMPLE —————————————————
// Décision du joueur : « trop de bonus que je n'ai pas le temps de tester ;
// commune / rare / épique ne doivent être que des AUGMENTATIONS DE CHIFFRES —
// plus c'est rare, plus c'est fort ; les LÉGENDAIRES sont des DUOS uniques ;
// pas trop complexe ».
//
// · 16 CARTES UNIVERSELLES — même effet pour tous les vaisseaux,
//   vaisseaux, 3 RARETÉS (C / R / E) aux chiffres croissants.
// · 10 DUOS LÉGENDAIRES (L) — UNIQUES, un par paire de cartes parentes ;
//   proposés après un BOSS quand les deux parents sont possédés.
// · 12 EXCLUSIVES (2 par vaisseau) — elles améliorent SON geste, mêmes 3
//   raretés. Couleur = celle du patron du vaisseau (LA FLÈCHE : blanc nacré).
// · Une carte possédée a UN seul niveau de rareté (PAS DE PILES) : la FORGE
//   la monte d'un cran (C → R → E). Les anciennes cartes, duos et « portes »
//   de X14c1 sont RETIRÉS — les sauvegardes/CODEX ignorent proprement un
//   ancien id (CARD_MIGRATION : recul → stase en X16c ; le reste s'ignore).
//
// G (fourni par main.js) : { ship, swarm, stats, on(evt,fn), owned(id),
//   blastAt(x,y,r,dmg) · zapChain(x,y,dmg,n,ice) · returnShot(b) ·
//   freezeAt(x,y,r) · addLife() … }. Chaque carte = UNE entrée ici — le jeu
//   n'ajoute jamais de switch par carte (l'école R3b tient toujours).

import { PATRONS, drawPatronIcon } from './patrons.js';
// L1 : les MODULES D'ARMES sont des CARTES du pool — leurs DONNÉES (nom,
// PATRON, couleur, MAX) et LEUR TEXTE de prochain niveau vivent dans
// modules.js (jamais recopiés) ; LEUR GLYPHE est celui de leur capsule
// (drawTypeGlyph, powerups.js — la règle d'or 2 tient aussi aux badges).
import { MODULES } from './modules.js';
import { drawTypeGlyph, DROPS } from './powerups.js';
// X16c : RECUL_HOOK est mort — la carte STASE pose G.stats.staseP (absolu, recard sûr).

export const CRIT_CHANCE = 0.12; // chance de base qu'un tir frappe DOUBLE
export const CRIT_DMG = 2;       // dégâts ×N d'un critique

// ——— LES RARETÉS : C / R / E (les DUOS portent L). Le poids = la frappe au
// tirage d'une NOUVELLE carte (X16a § 2 : C 70 % · R 25 % · E 5 %).
export const RARITIES = {
  c: { name: 'COMMUNE',    short: 'C', color: '#b9c4de', weight: 70 },
  r: { name: 'RARE',       short: 'R', color: '#6ee7ff', weight: 25 },
  e: { name: 'ÉPIQUE',     short: 'E', color: '#b06cff', weight: 5 },
  l: { name: 'LÉGENDAIRE', short: 'L', color: '#ffd166', weight: 0 },
};
export const RAR_ORDER = ['c', 'r', 'e']; // l'ordre de la FORGE (C → R → E) — U4 : EXPORTÉ, le gabarit colore « Niveau suivant » avec la rareté SUIVANTE
/** X16a — le NIVEAU tenu d'une carte = sa rareté (pas de piles) : c/r/e → 1/2/3. */
export const RAR_LVL = { c: 1, r: 2, e: 3 };

/** Le tirage d'une RARETÉ au pick d'une carte neuve : C 70 · R 25 · E 5.
 *  S1 (v0.43.0) : `luck` — la compensation des PORTES MORTES : +1 point de
 *  poids ÉPIQUE toutes les 5 vagues (plafond +20), pris sur la COMMUNE. */
export function rollRarity(luck = 0) {
  const eW = Math.min(25, 5 + (luck | 0)); // le poids ÉPIQUE monté — C absorbe la baisse
  const r = Math.random() * 100;
  return r < 75 - eW ? 'c' : r < 100 - eW ? 'r' : 'e';
}

/** Le BUS : un array pré-alloué par hook. G.on(evt, fn) y pousse ; main.js
 *  dispatche en bouclant sur la longueur courante (gratuit si vide). */
export const BUS = { kill: [], graze: [], shot: [], wave: [], hurt: [], boss: [] };

export function clearBus() {
  for (const k in BUS) BUS[k].length = 0; // nouvelle run : le bus repart vierge
}

// ——— L'ÉVOLUTIONS est MORTE en X16a (plus de légendaires AUTO : les DUOS
// prennent sa place). Le tableau reste exporté — main.js le parcourt, vide.
export const EVOLUTIONS = [];

// X14c2 § 3 — TABLE DE MIGRATION : les ids REPRIS se relisent sur la carte qui
// LES REMPLACE. X16c : RECUL est mort — les vieilles traces de codex deviennent
// STASE (la carte verte qui l'a remplacé), jamais orphelines. Les autres ids
// inconnus (geo, vampire…) sont IGNORÉS PROPREMENT — le CODEX ne les montre plus.
export const CARD_MIGRATION = { recul: 'stase' };

/** SLOT_DUO survit à l'import de main.js : plus de LIMITE de duos — les dix
 *  sont tous pris en filière (un par paire parente, chacun une seule fois). */
export const SLOT_DUO = 10;

// ——— LES COULEURS : une carte appartient à une FAMILLE (patron) ; les
// exclusifs de LA FLÈCHE (aucun patron) portent leur champ `color`.
export const parentCard = (id) => CARDS.find((x) => x.id === id);

/** X16a — LA COULEUR D'UNE CARTE (badge, filigrane, codex) : celle de SA
 *  famille ; un DUO prend la couleur de SON PREMIER parent. */
export const cardColor = (c) => {
  if (c.color) return c.color;
  const pid = c.duo ? parentCard(c.duo[0])?.patron : c.patron;
  return (pid && PATRONS[pid].couleur) || '#e8f0ff';
};

/** X16a — LE TEXTE D'UNE CARTE À SON NIVEAU : sa phrase avec le chiffre de la
 *  RARETÉ tenue ({v} ← lvls[lvl−1]). lvl 1 = COMMUNE (défaut — le CODEX lit
 *  l'effet de BASE). Les DUOS n'ont qu'un seul texte. */
export function cardText(c, lvl = 1) {
  if (c.duo || !c.lvls) return c.desc;
  const i = Math.max(0, Math.min(2, (lvl | 0) - 1));
  return c.desc.replace('{v}', c.lvls[i]);
}

/** U4 — LA VALEUR DU NIVEAU SUIVANT, SEULE (avant : « R · valeur »). Le
 *  gabarit du draft écrit « Niveau suivant : <valeur> » et colore la ligne
 *  avec RARITIES[RAR_ORDER[lvl]] — la rareté QUI VIENT. '' = plus rien à
 *  monter (ÉPIQUE) ou duo. */
export function cardNext(c, lvl = 1) {
  if (c.duo || !c.lvls || lvl >= 3) return '';
  return c.lvls[lvl]; // lvl est 1-based : index direct — la VALEUR seule (U4)
}

/** X16a — LE POIDS AU BUILD (« PUISSANCE ×N ») : C 0,15 · R 0,3 · E 0,45 ;
 *  un DUO porte le build comme un légendaire (0,5) — UNE fois. */
export function cardPoints(c, lvl = 1) {
  if (c.duo) return 0.5;
  return c.pts ? c.pts[Math.max(0, Math.min(2, (lvl | 0) - 1))] : 0.15;
}

// ——— LE TIRAGE D'UNE NOUVELLE CARTE (X16a § 2) —————————————————————————————
// 3 cartes DISTINCTES jamais possédées (universelles + les exclusives DU
// vaisseau) ; chaque carte tire SA rareté au sort (C 70 · R 25 · E 5 — S1 :
// `luck` monte l'ÉPIQUE, +1 cran toutes les 5 vagues). Rendu :
// [{ card, rar }] — `rar` est la rareté OFFERTE ('c'|'r'|'e'), jamais écrite.
export function rollDraft(ownedGet, n = 3, shipId = '', luck = 0, banSet = null) {
  // F1 — BANNISSEMENT : `banSet` (le Set des cartes bannies POUR LA PARTIE)
  // quitte le pool dès le tirage — une carte bannie n'est JAMAIS reproposée.
  const pool = CARDS.filter((c) => !c.duo && (!c.per || c.per.includes(shipId))
    && (ownedGet(c.id) | 0) === 0 && (!banSet || !banSet.has(c.id)));
  const out = [];
  // C1 — LE VAISSEAU D'ABORD : environ UN ÉCRAN DE CHOIX SUR TROIS promet une
  // carte du vaisseau PILOTÉ (tant qu'il en reste à monter dans le pool). Les
  // cartes des AUTRES vaisseaux ne sont jamais proposées (le filtre `per`).
  if (shipId && n > 0) {
    const mine = pool.filter((c) => c.per && c.per.includes(shipId));
    if (mine.length > 0 && Math.random() < 1 / 3) {
      const c = mine.splice((Math.random() * mine.length) | 0, 1)[0];
      pool.splice(pool.indexOf(c), 1); // LA PROMESSE est prise sur place
      out.push({ card: c, rar: rollRarity(luck) }); // EN TÊTE : elle se VOIT
    }
  }
  for (let k = out.length; k < n && pool.length > 0; k++) {
    const c = pool.splice((Math.random() * pool.length) | 0, 1)[0];
    out.push({ card: c, rar: rollRarity(luck) });
  }
  return out; // ≤ n (plus de cartes à prendre : le tirage rend moins)
}

/** L1 — LE POIDS DES CARTES DE MODULE AU DRAFT. Chaque ligne d'écran a
 *  P_MOD_ROW de chance d'être un MODULE D'ARME DISPONIBLE (niveau < MAX —
 *  jamais deux fois le même à l'écran) ; sinon, une carte normale. Le poids
 *  est RÉGLÉ pour que « UN MODULE apparaisse dans environ 1 CHOIX SUR 2 en
 *  début de partie » : P(≥ 1 module dans l'écran) = 1 − (1 − p)³ ≈ 50 % avec
 *  p = 1 − ∛½. Rien à brider ensuite : un module AU MAX QUITTE le pool tout
 *  seul, l'offre s'amincit d'elle-même au fil de la run. Rareté : COMMUNE
 *  (la carte ne monte pas une pile — elle donne un NIVEAU de module). */
export const P_MOD_ROW = 1 - Math.cbrt(0.5); // ≈ 0,206 par ligne

/** X16a — LA FORGE : les cartes TENUES montables (rareté < ÉPIQUE). */
export function forgeList(ownedGet) {
  return CARDS.filter((c) => !c.duo && (ownedGet(c.id) | 0) > 0 && (ownedGet(c.id) | 0) < 3);
}

/** X16a — LES DUOS DISPONIBLES : ses deux parents possédés (toute rareté) et
 *  le duo JAMAIS pris. L'ordre de la table fixe l'ordre d'affichage. */
export function duoReady(ownedGet) {
  return CARDS.filter((c) => c.duo && (ownedGet(c.id) | 0) === 0
    && (ownedGet(c.duo[0]) | 0) > 0 && (ownedGet(c.duo[1]) | 0) > 0);
}

/** Compteur de cartes PAR FAMILLE (le panneau MON BUILD et les paliers). */
export function patronCounts(ownedGet) {
  const pc = {};
  for (const c of CARDS) {
    if (c.duo || !c.patron) continue;
    if ((ownedGet(c.id) | 0) > 0) pc[c.patron] = (pc[c.patron] ?? 0) + 1;
  }
  return pc;
}

// X16c STASE : la table RECUL est MORTE — « le système qui fait reculer les
// ennemis est trop fort, annule-le ». La carte verte FIGE : chaque coup a une
// chance de suspendre l'ennemi 1 s (la table vit dans l'apply, ABSOLU).

// ——— LES QUARANTE-UNE CARTES (19 universelles + 10 DUOS + 12 exclusives) —————
// P1 : les TROIS CARTES DE RECHARGE D'ULTIME (RECHARGE · SURVOLTAGE · RAPPEL)
// rejoignent le pool COMMUN (tous vaisseaux) — la jauge d'appel se remplit en
// dégâts (raidCharge, main.js) ; elles la rendent plus rapide, l'alimentent
// aux kills de prestige ou la font repartir à mi-charge.
// Champs : `patron` = la famille (couleur/forme) · `per` = exclusifs d'un
// vaisseau · `lvls` = les 3 chiffres (C/R/E) — `{v}` dans `desc` lit le niveau
// TENUS · `pts` = les points de build par rareté · `duo` = [parent, parent].
// apply(G, lvl) : lvl 1-based — REJOUABLE (la FORGE et le recalcul rejouent
// tous les apply depuis ZÉRO : toute mutation SHIP est ABSOLUE, jamais +=).

/** X16i — LE RENFORT D'ÉVOLUTION : reprendre la carte d'ORIGINE d'une évolution
 *  tenue la renforce de +15 % PAR EXEMPLARIÉ (la carte le dit : « renforce ton
 *  X »). ABSOLU — recardAll-safe ; `G.runEvo` porte l'entrée EVOLUTIONS tenue. */
function evoRenfort(G, carteId, l) {
  if (G.runEvo?.carte === carteId) G.ship.evoBoost = 1 + 0.15 * l;
}

export const CARDS = [
  // ——— ROUGE TRIANGLE : la morsure pure
  { id: 'puissance', cat: 'Tir', name: 'PUISSANCE', patron: 'tri', pts: [0.15, 0.3, 0.45],
    lvls: ['+25 %', '+50 %', '+80 %'], // C2 (cartes-impact.md) : valeurs relevées — et les chiffres de dégâts GRANDissent
    desc: 'Toute ton armée frappe plus fort : {v} de dégâts.', // X16b : UN seul « + » (les lvls portent déjà le signe)
    apply(G, l) { G.ship.upDmg *= [1.25, 1.5, 1.8][l - 1]; evoRenfort(G, 'puissance', l); } },

  { id: 'cadence', cat: 'Tir', name: 'CADENCE', patron: 'tri', pts: [0.15, 0.3, 0.45],
    lvls: ['+20 %', '+40 %', '+65 %'], // C2 : valeurs relevées (cartes-impact.md)
    desc: 'Tes canons crachent plus vite : {v} de cadence.', // X16b : UN seul « + » (forge : ++40 % corrigé)
    apply(G, l) { G.ship.upFire *= [1.2, 1.4, 1.65][l - 1]; evoRenfort(G, 'cadence', l); } },

  // ——— BLEU CERCLE : la défense qui rend la monnaie
  { id: 'bouclier', cat: 'Défense', name: 'BOUCLIER', patron: 'cer', pts: [0.15, 0.3, 0.45],
    lvls: ['+1 bouclier', '+1 bouclier, puis +1 après chaque boss', '+1 bouclier, puis +1 toutes les 3 vagues'],
    desc: "Un bouclier te protège une fois à la place d'une vie ({v}).",
    apply(G, l) { // X16b : chaque source donne +1 BOUCLIER (plafond BOUCLIERS_MAX) —
      // la filière de la rareté (boss / toutes les 3 vagues) branche le BUS.
      G.addShield();
      if (l >= 2) G.on('boss', () => G.addShield());
      if (l >= 3) G.on('wave', (w) => { if (w > 1 && w % 3 === 0) G.addShield(); });
    } },

  { id: 'miroir', cat: 'Défense', name: 'MIROIR', patron: 'cer', pts: [0.15, 0.3, 0.45],
    lvls: ['50 %', '75 %', '100 %'], // C2 : valeurs relevées — le renvoi mord ×3
    desc: "{v} des tirs ennemis qui te touchent repartent vers leur tireur, avec 3 fois tes dégâts.",
    apply(G, l) { G.stats.mirrorP = [0.5, 0.75, 1][l - 1]; } },

  // ——— VERT CARRÉ : la zone qui respire
  { id: 'gel', cat: 'Contrôle', name: 'GEL', patron: 'car', pts: [0.15, 0.3, 0.45],
    lvls: ['−30 %', '−45 %', '−60 %'], // C2 : valeurs relevées — gelF porte la PROFONDEUR promise (gelTouch)
    desc: "Chaque tir ralentit l'ennemi de {v} pendant 2 s (il devient bleu).",
    apply(G, l) { G.stats.gelF = [0.7, 0.55, 0.4][l - 1]; evoRenfort(G, 'gel', l); } }, // lu par gelTouch

  { id: 'stase', cat: 'Contrôle', name: 'STASE', patron: 'car', pts: [0.15, 0.3, 0.45],
    lvls: ['12 %', '20 %', '30 %'], // C2 : valeurs relevées — la figéaison dure 1,2 s (cristal de glace visible)
    desc: "Chaque coup a {v} de chance de figer l'ennemi 1,2 s dans un cristal.",
    apply(G, l) { G.stats.staseP = [0.12, 0.2, 0.3][l - 1]; evoRenfort(G, 'stase', l); } }, // X16c — ABSOLU, recard sûr

  // ——— CYAN HEXAGONE : la salve qui s'épaissit
  { id: 'multitir', cat: 'Tir', name: 'MULTI-TIR', patron: 'hex', pts: [0.15, 0.3, 0.45],
    lvls: ['+1 projectile', '+2 projectiles', '+3 projectiles'],
    desc: 'Chaque tir part avec des projectiles en plus ({v}), à 70 % des dégâts.', // C2 : SIDE_SHOT_W relevé (modules.js)
    apply(G, l) { // la MÊME règle que TRIPLE (école X14d) : les excédents
      // pèsent 70 % — posés sur le vaisseau, lus par player.shoot.
      const n = l; // 1 / 2 / 3
      if (G.ship.gun === 'salve' || G.ship.gun === 'essaim') G.ship.sideN = n;
      else G.ship.multiN = n;
      evoRenfort(G, 'multitir', l); // X16i : aiguilles · nuée renforcées
    } },

  { id: 'echo', cat: 'Tir', name: 'ÉCHO', patron: 'hex', pts: [0.15, 0.3, 0.45],
    lvls: ['25 %', '40 %', '60 %'], // C2 : valeurs relevées (cartes-impact.md)
    desc: "Chaque tir a {v} de chance d'être doublé (le double brille).",
    apply(G, l) { G.stats.echoC = [0.25, 0.4, 0.6][l - 1]; } }, // G2 : echoC (jamais « echoP » — la stat DU Traqueur) — LUE À CHAQUE tir (main.js echoPair)

  // ——— VIOLET ÉTOILE : le chaos qui enchaîne
  { id: 'deto', cat: 'Tir', name: 'DÉTONATEUR', patron: 'spi', pts: [0.15, 0.3, 0.45],
    lvls: ['25 %', '40 %', '60 %'], // C2 : valeurs relevées — la zone passe à 80 px
    desc: "Un ennemi tué a {v} de chance d'exploser : zone 80 px, la moitié de ses PV max aux voisins.",
    apply(G, l) {
      const p = [0.25, 0.4, 0.6][l - 1];
      G.on('kill', (x, y, e) => { // X16a : le BUS kill porte l'ENNEMI tué
        if (e && Math.random() < p) G.blastAt(x, y, 80, (e.maxHp ?? 4) * 0.5); // C2 : zone 80 px
      });
      evoRenfort(G, 'deto', l); // X16i : kamikazes renforcés
    } },

  { id: 'eclair', cat: 'Tir', name: 'ÉCLAIR', patron: 'spi', pts: [0.15, 0.3, 0.45],
    lvls: ['25 %', '40 %', '60 %'], // C2 : valeurs relevées — 3/4/5 ennemis, 60 % des dégâts
    desc: "Chaque tir a {v} de chance de lancer un éclair qui saute sur 3 à 5 ennemis proches (60 % des dégâts).", // C2b : « L'ARC se voit » RETIRÉ — le signe visuel SE VOIT, la description n'a plus à l'annoncer
    apply(G, l) {
      const p = [0.25, 0.4, 0.6][l - 1];
      const jumps = [3, 4, 5][l - 1]; // C2 : la chaîne SAUTE PLUS LOIN selon le niveau
      G.on('shot', (k) => { // CHAÎNE GLACÉE lit glaceeP À CHAQUE tir — data-driven
        if (Math.random() < Math.min(1, p * k))
          G.zapChain(G.ship.x, G.ship.y - 20, G.ship.shotBaseDmg() * 0.6, jumps, G.stats.glaceeP);
      });
      evoRenfort(G, 'eclair', l); // X16i : éclairs · missiles électriques renforcés
    } },

  // ——— S1 (v0.43.0) : LES DONS DES PORTES MORTES — ce que UPGRADES (run) et
  // le hangar donnaient deviennent des CARTES COMMUNES du pool : même effet,
  // même texte court. Toutes universelles — offertes à TOUS les vaisseaux.

  { id: 'soin', cat: 'Défense', name: 'SOIN', patron: 'cer', pts: [0.15, 0.3, 0.45],
    lvls: ['+1 vie', '+1 vie et +1 bouclier', '+2 vies'],
    desc: 'Répare ton vaisseau : {v}.', // l'EX-'vie' d'UPGRADES — garantie ≤ 1 vie (S1 § 3)
    apply(G, l) { G.addLife(); if (l >= 2) G.addShield(); if (l >= 3) G.addLife(); } },

  { id: 'tranchee', cat: 'Tir', name: 'TRANCHÉE', patron: 'tri', pts: [0.15, 0.3, 0.45],
    lvls: ['+1 ennemi', '+2 ennemis', '+3 ennemis'],
    desc: 'Tes tirs traversent les ennemis : {v}.', // l'EX-UPGRADE tranchee (perceuse)
    apply(G, l) { G.ship.upPierce += [1, 2, 3][l - 1]; } },

  { id: 'propulsion', cat: 'Mobilité', name: 'PROPULSION', patron: 'hex', pts: [0.15, 0.3, 0.45],
    lvls: ['+15 % · frôlement +20 %', '+25 % · +40 %', '+35 % · +60 %'], // C2 : valeurs relevées — la traînée se VOIT
    desc: "Le vaisseau file : vitesse {v} et zone de frôlement agrandie (le frôlement remplit ta jauge d'ultime).", // l'EX-UPGRADE propulsion — G2 : le FRÔLEMENT pousse avec la vitesse
    apply(G, l) { G.ship.upSpeed *= [1.15, 1.25, 1.35][l - 1]; G.ship.upGraze *= [1.2, 1.4, 1.6][l - 1]; G.stats.propP = true; } }, // C2 : propP allume la TRAÎNÉE (main.js)

  // AIM1 — l'AIMANT NE TIRE PLUS QUE DES CAPSULES RARES : la carte devient CHAMP
  // MAGNÉTIQUE. L'id `aimant` est GARDÉ (sauvegardes + codex), cat/patron/pts aussi.
  // Le moteur GRAVITÉ X4b EST RÉUTILISÉ (gravOn + magR/magF) — jamais un 2ᵉ système.
  { id: 'aimant', cat: 'Contrôle', name: 'CHAMP MAGNÉTIQUE', patron: 'car', pts: [0.15, 0.3, 0.45],
    lvls: ['rayon 90 px · tirs −40 %', 'rayon 130 px · −50 %', 'rayon 180 px · −60 %'], // AIM1 : le rayon affiché = ce que VOIT le joueur
    desc: "Les tirs ennemis ralentissent autour de toi : {v}. Les capsules sont aussi attirées.", // AIM1
    apply(G, l) { G.ship.magnet += [80, 150, 250][l - 1]; G.stats.gravOn = true; // AIM1 : l'attraction DES CAPSULES reste (I–II comme avant — III = 250 px, plus « tout l'écran » à 4096)
      G.stats.magR = [90, 130, 180][l - 1]; G.stats.magF = [0.6, 0.5, 0.4][l - 1]; } }, // G.stats EST cardStats (main.js) — propulsion pose déjà G.stats.propP

  // C2 — PROXIMITÉ DEVIENT GALVANISÉ : le frôlement ne rapporte plus DES POINTS,
  // il ARME. L'id `proximite` est GARDÉ (sauvegardes + codex), le cat aussi.
  { id: 'proximite', cat: 'Mobilité', name: 'GALVANISÉ', patron: 'car', pts: [0.15, 0.3, 0.45],
    lvls: ['+2 %', '+3 %', '+4 %'],
    desc: "Chaque tir ennemi que tu frôles te donne +{v} de dégâts pendant 5 s (cumulable 15 fois).",
    apply(G, l) { G.stats.galvP = [0.02, 0.03, 0.04][l - 1]; } }, // lu AU FRÔLEMENT + shotDmg (main.js) — l'ANCIEN bonus de points est MORT

  { id: 'drops', cat: 'Défense', name: 'BUTIN', patron: 'spi', pts: [0.15, 0.3, 0.45], // O1 : cat 'Or' → 'Défense' (elle donne des capsules) — plus AUCUNE carte de cat 'Or'
    lvls: ['+25 %', '+50 %', '+80 %'], // C2 : valeurs relevées — les capsules DURENT 50 % plus longtemps
    desc: 'Les bonus lâchés sont plus nombreux : {v}, et les capsules restent 50 % plus longtemps.', // l'EX-HANGAR drops (MAGASIN)
    apply(G, l) { G.stats.lootMul = [1.25, 1.5, 1.8][l - 1]; DROPS.lifeMul = 1.5; } }, // C2 : la DURÉE vit dans powerups.js

  // ——— P1 LES CARTES DE RECHARGE D'ULTIME (pool COMMUN, tous vaisseaux) :
  // les raretés du brief (commune · rare · épique) SONT les trois niveaux de
  // `lvls` — comme toute carte du pool, la rareté OFFERTE se tire au sort
  // (C 70 · R 25 · E 5 — rollRarity). Textes ≤ 14 mots, {v} = le niveau tenu.
  { id: 'recharge', cat: 'Pouvoir', name: 'RECHARGE', patron: 'hex', pts: [0.15, 0.3, 0.45],
    lvls: ['+25 %', '+45 %', '+70 %'], // C2 : valeurs relevées (cartes-impact.md)
    desc: "Ton ultime se recharge {v} plus vite.",
    apply(G, l) { G.stats.ulF = [1.25, 1.45, 1.7][l - 1]; } }, // lu AU REMPLISSAGE (main.js — la jauge d'appel)

  { id: 'survoltage', cat: 'Pouvoir', name: 'SURVOLTAGE', patron: 'spi', pts: [0.15, 0.3, 0.45],
    lvls: ['10 %', '15 %', '25 %'], // C2 : valeurs relevées — chaque kill NORMAL verse 0,5 % (l'étincelle file)
    desc: "Chaque élite tuée remplit ta jauge d'ultime de {v} (+0,5 % par ennemi normal).",
    apply(G, l) { G.stats.surP = [0.1, 0.15, 0.25][l - 1]; G.stats.surN = 0.005; } }, // lu AUX KILLS (onEnemyKilled + pièces killPend — main.js)

  { id: 'rappel', cat: 'Pouvoir', name: 'RAPPEL', patron: 'car', pts: [0.15, 0.3, 0.45],
    lvls: ['35 %', '55 %', '80 %'], // C2 : valeurs relevées — le label « RAPPEL » se VOIT
    desc: "À la fin de ton ultime, {v} de chance que la jauge reparte à moitié pleine.",
    apply(G, l) { G.stats.rapC = [0.35, 0.55, 0.8][l - 1]; } }, // tiré À LA SORTIE de l'ultime (main.js)

  // ——— LES DIX DUOS LÉGENDAIRES (L) — UNIQUES : un par paire de parents,
  // proposé APRÈS UN BOSS (choix entre ce duo et une forge). `duo` = les deux
  // ids PARENTS — la disponibilité se lit dans duoReady().
  { id: 'riposte', cat: 'Tir', name: 'RIPOSTE', rarity: 'l', duo: ['puissance', 'bouclier'],
    desc: "Perdre un BOUCLIER libère une onde qui frappe tout l'écran (×10 tes dégâts).",
    apply(G) { G.stats.riposteP = true; } }, // lue dans hitShip (absorbé)

  { id: 'bourreau', cat: 'Contrôle', name: 'BOURREAU', rarity: 'l', duo: ['puissance', 'gel'],
    desc: "Les ennemis ralentis prennent +50 % de dégâts.",
    apply(G) { G.stats.bourreauP = true; } }, // lu dans shotDmg

  { id: 'salve', cat: 'Tir', name: 'SALVE PARFAITE', rarity: 'l', duo: ['cadence', 'multitir'],
    desc: 'Les projectiles en plus font 100 % des dégâts au lieu de 70 %.',
    apply(G) { G.ship.sideW = 1; } }, // SIDE_SHOT_W devient une donnée VIVANTE

  { id: 'feunourri', cat: 'Tir', name: 'FEU NOURRI', rarity: 'l', duo: ['cadence', 'echo'],
    desc: "Les tirs doublés par ÉCHO peuvent eux aussi être doublés.",
    apply(G) { G.stats.feuNourriP = true; } }, // lu au tir (2ᵉ génération)

  { id: 'epine', cat: 'Défense', name: 'ÉPINE', rarity: 'l', duo: ['miroir', 'deto'],
    desc: "Un tir renvoyé qui tue fait exploser l'ennemi (zone 60 px).",
    apply(G) { G.stats.epineP = true; } }, // lu à l'impact d'un tir renvoyé

  { id: 'bastion', cat: 'Contrôle', name: 'BASTION GELÉ', rarity: 'l', duo: ['bouclier', 'gel'],
    desc: "Perdre un BOUCLIER gèle tout l'écran 2 s.",
    apply(G) { G.stats.bastionP = true; } }, // lu dans hitShip (absorbé)

  { id: 'mur', cat: 'Contrôle', name: 'MIROIR GELÉ', rarity: 'l', duo: ['stase', 'miroir'],
    desc: "Un tir renvoyé fige l'ennemi qui l'a envoyé 1 s.",
    apply(G) { G.stats.mirrorFreeze = true; } }, // X16c (ex-MUR) — lu dans returnOrbe

  { id: 'quadrillage', cat: 'Contrôle', name: 'QUADRILLAGE', rarity: 'l', duo: ['gel', 'multitir'],
    desc: "Les projectiles en plus (MULTI-TIR) ralentissent 2 fois plus longtemps.",
    apply(G) { G.ship.quadP = true; } }, // player.tage les excédents ; gelTouch lit

  { id: 'glacee', cat: 'Contrôle', name: 'CHAÎNE GLACÉE', rarity: 'l', duo: ['stase', 'eclair'],
    desc: "Les éclairs figent l'ennemi 0,5 s.",
    apply(G) { G.stats.glaceeP = true; } }, // X16c — lu par zapChain (argument ice)

  { id: 'nuee', cat: 'Tir', name: 'NUÉE', rarity: 'l', duo: ['echo', 'eclair'],
    desc: "Un tir doublé par ÉCHO qui touche lance toujours un éclair (40 % des dégâts).",
    apply(G) { G.stats.nueeP = true; } }, // lu à l'impact d'un tir en écho

  // ——— LES DOUZE EXCLUSIVES (2 par vaisseau) — elles améliorent SON geste.
  // Couleur = celle du patron du vaisseau ; LA FLÈCHE (blanc nacré) n'a pas
  // de patron : SA couleur porte le blason (école X14c1).

  // — LA FLÈCHE (SURRÉGIME)
  { id: 'fl-rails', cat: 'Pouvoir', name: 'RAILS HUILÉS', color: '#e8f0ff', per: ['fleche'], pts: [0.15, 0.3, 0.45],
    lvls: ['2,5 s', '2 s', '1,5 s'],
    desc: 'En tir continu, ta cadence atteint son maximum (surrégime) en {v}.',
    apply(G, l) { G.stats.flRailsT = [2.5, 2, 1.5][l - 1]; } }, // lu au remplissage

  { id: 'fl-jugement', cat: 'Tir', name: 'JUGEMENT DE FER', color: '#e8f0ff', per: ['fleche'], pts: [0.15, 0.3, 0.45],
    lvls: ['+25 %', '+50 %', '+80 %'], // C2 : valeurs relevées — la coque ROUGEOIE au plafond
    desc: 'En surrégime maximal, tes tirs font {v} de dégâts.',
    apply(G, l) { G.stats.flJudge = [0.25, 0.5, 0.8][l - 1]; } }, // lu dans shotDmg

  // ——— C1 (v0.43.6) : QUATRE DE PLUS PAR VAISSEAU — les boosts DÉDIÉS au
  // vaisseau de la RUN courante. Même discipline : tout vit dans G.stats, lu là
  // où l'effet se produit ; les visuels réutilisent étincelles/ondes/traînées.

  // — LA FLÈCHE (SURRÉGIME)
  { id: 'fl-volee', cat: 'Tir', name: 'VOLÉE', color: '#e8f0ff', per: ['fleche'], pts: [0.15, 0.3, 0.45],
    lvls: ['5', '4', '3'], // C2 : valeurs relevées — l'éventail passe à CINQ (chiffres nus : le desc porte déjà « Un tir sur {v} »)
    desc: 'Un tir sur {v} se divise en éventail de 5.',
    apply(G, l) { G.stats.flVoleeE = [5, 4, 3][l - 1]; } }, // lu au tir (player.shoot)

  { id: 'fl-escadre', cat: 'Pouvoir', name: 'ESCADRILLE ÉLARGIE', color: '#e8f0ff', per: ['fleche'], pts: [0.15, 0.3, 0.45],
    lvls: ['+30 %', '+60 %', '+100 %'], // C2 : valeurs relevées (le pot est lu à raidLaunch)
    desc: "Ton ultime Escadrille fait plus de dégâts : {v}.", // U4 §4 : plus de note de phase dans la chaîne affichée (les ailiers volent ENTIÈREMENT ; la carte ne monte plus des RANGS — ceci vit dans le commentaire de raidPlan)
    apply(G, l) { G.stats.flEsc = [0.3, 0.6, 1][l - 1]; } }, // lu à l'APPEL et au lancement

  { id: 'fl-sangfroid', cat: 'Pouvoir', name: 'SANG-FROID', color: '#e8f0ff', per: ['fleche'], pts: [0.15, 0.3, 0.45],
    lvls: ['1 s', '2 s', '3 s'], // C2 : valeurs relevées (cartes-impact.md)
    desc: "Quand tu arrêtes de tirer, le surrégime tient encore {v}.",
    apply(G, l) { G.stats.flSangfroid = [1, 2, 3][l - 1]; } }, // lu à la descente du surrégime

  { id: 'fl-diamant', cat: 'Tir', name: 'POINTE DE DIAMANT', color: '#e8f0ff', per: ['fleche'], pts: [0.15, 0.3, 0.45],
    lvls: ['+1', '+2', '+3'],
    desc: 'En surrégime maximal, tes tirs traversent {v} ennemis.',
    apply(G, l) { G.stats.flDiamant = [1, 2, 3][l - 1]; } }, // lu au tir (percée)

  // — LE TRAQUEUR (CIBLE MARQUÉE)
  { id: 'tr-cible', cat: 'Contrôle', name: 'CIBLE TENACE', patron: 'tri', per: ['traqueur'], pts: [0.15, 0.3, 0.45],
    lvls: ['0,5 s', '1 s', '2 s'],
    desc: "La cible marquée reste marquée {v} après avoir lâché le bouton.",
    apply(G, l) { G.stats.trCible = [0.5, 1, 2][l - 1]; } }, // lu au relâchement

  { id: 'tr-propag', cat: 'Contrôle', name: 'PROPAGATION', patron: 'tri', per: ['traqueur'], pts: [0.15, 0.3, 0.45],
    lvls: ['×1,5', '×1,8', '×2,2'], // C2 : valeurs relevées (cartes-impact.md)
    desc: "Quand la cible marquée meurt, la marque passe à l'ennemi le plus proche, qui prend {v} de dégâts.",
    apply(G, l) { G.stats.trPropag = [1.5, 1.8, 2.2][l - 1]; } }, // lu au kill marqué

  // ——— C1 (v0.43.6) : les QUATRE DE PLUS du TRAQUEUR
  { id: 'tr-salve', cat: 'Tir', name: 'SALVE DOUBLE', patron: 'tri', per: ['traqueur'], pts: [0.15, 0.3, 0.45],
    lvls: ['+1 missile', '+2 missiles', '+3 missiles'],
    desc: 'Chaque tir de missiles en lance {v} de plus.',
    apply(G, l) { G.ship.mfx.trSalveN = [1, 2, 3][l - 1]; } }, // ABSOLU — lu au tir (player.shoot)

  { id: 'tr-rayon', cat: 'Pouvoir', name: 'RAYON CONCENTRÉ', patron: 'tri', per: ['traqueur'], pts: [0.15, 0.3, 0.45],
    lvls: ['+15 % · +0,5 s', '+30 % · +1 s', '+50 % · +1,5 s'],
    desc: "Le rayon s'élargit : {v}.",
    apply(G, l) { G.stats.trRayonW = [1.15, 1.3, 1.5][l - 1]; G.stats.trRayonT = [0.5, 1, 1.5][l - 1]; } }, // lu à l'ULTIME

  { id: 'tr-marque', cat: 'Contrôle', name: 'MARQUE PROFONDE', patron: 'tri', per: ['traqueur'], pts: [0.15, 0.3, 0.45],
    lvls: ['×2,6', '×3,2', '×4'], // C2 : valeurs relevées (cartes-impact.md)
    desc: "La cible marquée prend {v} dégâts au lieu de ×2.",
    apply(G, l) { G.ship.mfx.markMul = [2.6, 3.2, 4][l - 1]; } }, // ABSOLU — remplace le ×2 de BASE

  { id: 'tr-chasseur', cat: 'Contrôle', name: 'CHASSEUR', patron: 'tri', per: ['traqueur'], pts: [0.15, 0.3, 0.45],
    lvls: ['1 saut', '2 sauts', '3 sauts'],
    desc: "La cible marquée meurt : la marque saute sur la plus proche ({v}).",
    apply(G, l) { G.stats.trChasseur = [1, 2, 3][l - 1]; } }, // lu au kill marqué (onEnemyKilled)

  // — LE RICOCHET (BILLES + PARADE)
  { id: 'ri-riche', cat: 'Tir', name: 'REBOND RICHE', patron: 'cer', per: ['ricochet'], pts: [0.15, 0.3, 0.45],
    lvls: ['90 %', '105 %', '120 %'], // C2 : valeurs relevées — au niveau II les rebonds font MONTER les dégâts
    desc: 'Chaque rebond garde {v} des dégâts au lieu de 70 %.',
    apply(G, l) { G.stats.riRiche = [0.9, 1.05, 1.2][l - 1]; } }, // lu au ricochet

  { id: 'ri-billard', cat: 'Tir', name: 'BILLARD', patron: 'cer', per: ['ricochet'], pts: [0.15, 0.3, 0.45],
    lvls: ['30 %', '60 %', '100 %'],
    desc: "Après 1 rebond, la bille se guide vers l'ennemi le plus proche (force {v}).",
    apply(G, l) { G.stats.riBillard = [0.3, 0.6, 1][l - 1]; } }, // force du guidage

  // ——— C1 (v0.43.6) : les QUATRE DE PLUS du RICOCHET
  { id: 'ri-jumelles', cat: 'Tir', name: 'BILLES JUMELLES', patron: 'cer', per: ['ricochet'], pts: [0.15, 0.3, 0.45],
    lvls: ['1 sur 3', '1 sur 2', 'toujours'], // C2 : valeurs relevées — au niveau III, TOUJOURS
    desc: 'Tes billes partent en double : {v}.',
    apply(G, l) { G.ship.mfx.twinE = [3, 2, 1][l - 1]; } }, // ABSOLU — lu au tir (player.shoot ; twinE = 1 → chaque salve)

  { id: 'ri-flipper', cat: 'Pouvoir', name: 'FLIPPER', patron: 'cer', per: ['ricochet'], pts: [0.15, 0.3, 0.45],
    lvls: ['+3 s · +15 %', '+4 s · +20 %', '+5 s · +25 %'],
    desc: "Chaque rattrapage de l'orbe donne {v} au lieu de +2 s et +10 %.",
    apply(G, l) { G.stats.riFlipT = [3, 4, 5][l - 1]; G.stats.riFlipD = [0.15, 0.2, 0.25][l - 1]; } }, // lu au RATTRAPAGE de l'ultime

  { id: 'ri-contre', cat: 'Défense', name: 'CONTRE PARFAIT', patron: 'cer', per: ['ricochet'], pts: [0.15, 0.3, 0.45],
    lvls: ['3 billes', '5 billes', '8 billes'],
    desc: "Une parade réussie lâche un éventail de {v}.",
    apply(G, l) { G.stats.riContre = [3, 5, 8][l - 1]; } }, // lu au renvoi d'orbe (returnOrbe)

  { id: 'ri-bord', cat: 'Tir', name: 'BORD AIMANTÉ', patron: 'cer', per: ['ricochet'], pts: [0.15, 0.3, 0.45],
    lvls: ['+25 %', '+50 %', '+75 %'], // C2 : valeurs relevées (cartes-impact.md)
    desc: "Chaque rebond sur un bord de l'écran ajoute {v} de dégâts à la bille (3 fois maximum).",
    apply(G, l) { G.stats.riBord = [0.25, 0.5, 0.75][l - 1]; } }, // lu au rebond de bord

  // — LE BÉLIER (AURA + CHARGE)
  { id: 'be-aura', cat: 'Défense', name: 'AURA ÉLARGIE', patron: 'car', per: ['belier'], pts: [0.15, 0.3, 0.45],
    lvls: ['190 px', '225 px', '270 px'], // C2 : valeurs relevées (cartes-impact.md)
    desc: "L'aura de ton vaisseau blesse les ennemis jusqu'à {v}.",
    apply(G, l) { G.ship.mfx.auraR = [190, 225, 270][l - 1]; } }, // ABSOLU — recard sûr

  { id: 'be-onde', cat: 'Tir', name: 'ONDE DE CHOC', patron: 'car', per: ['belier'], pts: [0.15, 0.3, 0.45],
    lvls: ['80 px · ×3', '100 px · ×5', '130 px · ×8'],
    desc: "La fin de ta charge libère une onde : zone {v} de dégâts.",
    apply(G, l) { G.stats.beOnde = [{ r: 80, d: 3 }, { r: 100, d: 5 }, { r: 130, d: 8 }][l - 1]; } },

  // ——— C1 (v0.43.6) : les QUATRE DE PLUS du BÉLIER
  { id: 'be-pistons', cat: 'Mobilité', name: 'PISTONS RAPIDES', patron: 'car', per: ['belier'], pts: [0.15, 0.3, 0.45],
    lvls: ['0,8 / 1,6 s', '0,65 / 1,3 s', '0,5 / 1 s'],
    desc: "Ta charge se prépare plus vite ({v}).",
    apply(G, l) { G.ship.mfx.armT = [0.8, 0.65, 0.5][l - 1]; G.ship.mfx.chargeCd = [1.6, 1.3, 1][l - 1]; } }, // ABSOLU — recard sûr

  { id: 'be-nova', cat: 'Pouvoir', name: 'NOVA ÉLARGIE', patron: 'car', per: ['belier'], pts: [0.15, 0.3, 0.45],
    lvls: ['+80 px', '+160 px', '+240 px'],
    desc: "La Nova s'élargit de {v} — au niveau 3, un troisième front.",
    apply(G, l) { G.stats.beNovaR = [80, 160, 240][l - 1]; G.stats.beNovaW3 = l === 3; } }, // lu à la NOVA (ulti + dessin)

  { id: 'be-traine', cat: 'Tir', name: 'TRAÎNÉE ARDENTE', patron: 'car', per: ['belier'], pts: [0.15, 0.3, 0.45],
    lvls: ['1 s', '1,5 s', '2 s'],
    desc: "La charge laisse un feu de {v} qui brûle ceux qui le traversent.",
    apply(G, l) { G.stats.beTraine = [1, 1.5, 2][l - 1]; } }, // lu dans belierTick

  { id: 'be-blinde', cat: 'Défense', name: 'COQUE RENVOYEUSE', patron: 'car', per: ['belier'], pts: [0.15, 0.3, 0.45],
    lvls: ['3 s', '2 s', '1 s'], // C2 : valeurs relevées (cartes-impact.md)
    desc: "Ton aura renvoie les orbes ennemies qui la touchent (au plus 1 toutes les {v}).",
    apply(G, l) { G.stats.beBlinde = [3, 2, 1][l - 1]; } }, // lu dans belierTick (aura)

  // — LE PORTE-ESSAIM (DRONES + ASSAUT)
  { id: 'pe-ruche', cat: 'Pouvoir', name: 'RÉSERVE DE RUCHE', patron: 'hex', per: ['essaim'], pts: [0.15, 0.3, 0.45],
    lvls: ['+1 drone', '+2 drones', '+3 drones'],
    desc: 'Des drones en plus en orbite : {v} (douze au maximum).',
    apply(G, l) { G.stats.rucheN = l; } }, // droneCount() le lit — recard sûr

  { id: 'pe-bomb', cat: 'Tir', name: 'DRONES BOMBARDIERS', patron: 'hex', per: ['essaim'], pts: [0.15, 0.3, 0.45],
    lvls: ['30 px', '40 px', '55 px'],
    desc: "En attaque, chaque tir de drone explose : zone {v}.",
    apply(G, l) { G.stats.peBombR = [30, 40, 55][l - 1]; } }, // lu dans dronesTick

  // ——— C1 (v0.43.6) : les QUATRE DE PLUS du PORTE-ESSAIM
  { id: 'pe-dense', cat: 'Pouvoir', name: 'NUÉE DENSE', patron: 'hex', per: ['essaim'], pts: [0.15, 0.3, 0.45],
    lvls: ['+4 drones', '+8 drones', '+12 drones'],
    desc: "L'ultime Nuée lance {v} de plus.",
    apply(G, l) { G.stats.peDenseN = [4, 8, 12][l - 1]; } }, // lu à l'ULTIME (ultiSwarm*)

  { id: 'pe-rapide', cat: 'Tir', name: 'ESSAIM RAPIDE', patron: 'hex', per: ['essaim'], pts: [0.15, 0.3, 0.45],
    lvls: ['+30 %', '+55 %', '+85 %'], // C2 : valeurs relevées (cartes-impact.md)
    desc: "Drones : {v} de vitesse et de cadence, en orbite comme en assaut.",
    apply(G, l) { G.stats.peRapide = [1.3, 1.55, 1.85][l - 1]; } }, // lu dans dronesTick + l'ultime

  { id: 'pe-groupe', cat: 'Tir', name: 'FRAPPE GROUPÉE', patron: 'hex', per: ['essaim'], pts: [0.15, 0.3, 0.45],
    lvls: ['×2', '×2,6', '×3,4'], // C2 : valeurs relevées — chaque drone mord +20 %
    desc: "En attaque, chaque drone de plus sur la même cible ajoute +20 % de dégâts (jusqu'à {v}).",
    apply(G, l) { G.stats.peGroupeCap = [2, 2.6, 3.4][l - 1]; } }, // lu dans dronesTick (+20 %/drone posé LÀ)

  { id: 'pe-relais', cat: 'Tir', name: 'DRONES RELAIS', patron: 'hex', per: ['essaim'], pts: [0.15, 0.3, 0.45],
    lvls: ['1,2 s', '0,9 s', '0,6 s'],
    desc: "En orbite, chaque drone tire un projectile toutes les {v}.",
    apply(G, l) { G.stats.peRelais = [1.2, 0.9, 0.6][l - 1]; } }, // lu dans dronesTick

  // — LE DÉMOLISSEUR (OBUS + DÉTONATION)
  { id: 'de-grappe', cat: 'Tir', name: 'GRAPPE', patron: 'spi', per: ['demolisseur'], pts: [0.15, 0.3, 0.45],
    lvls: ['+2 éclats', '+4 éclats', '+6 éclats'],
    desc: 'Chaque obus projette {v} en explosant.',
    apply(G, l) { G.stats.shardX = [2, 4, 6][l - 1]; } }, // ABSOLU — recard sûr

  { id: 'de-mega', cat: 'Tir', name: 'MÉGA-OBUS', patron: 'spi', per: ['demolisseur'], pts: [0.15, 0.3, 0.45],
    lvls: ['5', '4', '3'], // chiffres nus : le desc porte déjà « Un obus sur {v} »
    desc: "Un obus sur {v} est géant : sa zone d'impact monte à 90 px.",
    apply(G, l) { G.ship.megaEvery = [5, 4, 3][l - 1]; } }, // lu dans player.shoot

  // ——— C1 (v0.43.6) : les QUATRE DE PLUS du DÉMOLISSEUR
  { id: 'de-superbombe', cat: 'Tir', name: 'SUPERBOMBE', patron: 'spi', per: ['demolisseur'], pts: [0.15, 0.3, 0.45],
    lvls: ['+60 px · ×1', '+120 px · ×2', '+180 px · ×3'],
    desc: "L'onde de la bombe grossit de {v} — avec des répliques autour.",
    apply(G, l) { G.stats.deSuperR = [60, 120, 180][l - 1]; G.stats.deSuperN = [1, 2, 3][l - 1]; } }, // lu à la BOMBE

  { id: 'de-chargeur', cat: 'Tir', name: 'CHARGEUR', patron: 'spi', per: ['demolisseur'], pts: [0.15, 0.3, 0.45],
    lvls: ['+1 obus', '+2 obus', '+3 obus'],
    desc: "Tu peux avoir {v} en vol avant qu'ils explosent tous ensemble.",
    apply(G, l) { G.ship.mfx.obusCap = 5 + [1, 2, 3][l - 1]; } }, // ABSOLU — lu au tir (player.shoot)

  { id: 'de-chaine', cat: 'Tir', name: 'RÉACTION EN CHAÎNE', patron: 'spi', per: ['demolisseur'], pts: [0.15, 0.3, 0.45],
    lvls: ['45 %', '65 %', '90 %'], // C2 : valeurs relevées (cartes-impact.md)
    desc: "Un ennemi tué par la détonation explose à son tour ({v}, 1 génération).",
    apply(G, l) { G.stats.deChainK = [0.45, 0.65, 0.9][l - 1]; } }, // lu dans obusBlast

  { id: 'de-gravite', cat: 'Contrôle', name: 'OBUS GRAVITIQUES', patron: 'spi', per: ['demolisseur'], pts: [0.15, 0.3, 0.45],
    lvls: ['70 px', '100 px', '140 px'], // C2 : valeurs relevées (cartes-impact.md)
    desc: "Les obus attirent les ennemis à {v} avant d'exploser.",
    apply(G, l) { G.stats.deGrav = [70, 100, 140][l - 1]; } }, // lu en vol (boucle des tirs)
];

// ——— LE GLOSSAIRE : chaque mot-clé des mécaniques récurrentes, expliqué EN
// UNE PHRASE (bouton « ? »). Un mot-clé = une couleur (kwHTML, main.js).
export const GLOSSAIRE = [
  { w: 'CARTE',     d: "Un don de partie. COMMUNE, RARE ou ÉPIQUE : même effet, chiffres plus forts — la Forge la monte d'un cran." },
  { w: 'DUO',       d: "Un LÉGENDAIRE unique : tiens ses deux cartes parentes, il s'offre après un BOSS. Chacun une seule fois par partie." },
  { w: 'BOUCLIER',  d: "Encaisse un coup à la place de ta coque, puis se recharge (selon la rareté de LA CARTE BOUCLIER)." },
  { w: 'GEL',       d: "Ralentit l'ennemi touché : sa vitesse fond, la horde traîne derrière." },
  { w: 'ÉCHO',      d: "Un tir qui part en double : deux projectiles, une seule visée." },
  { w: 'CRITIQUE',  d: "Un tir qui fait le double des dégâts — le chiffre s'affiche en jaune. Chance de base : 12 %." },
  { w: 'CHAÎNE',    d: "Un éclair qui saute d'ennemi en ennemi : chaque maillon frappe le suivant." },
  { w: 'EXPLOSION', d: "Une attaque de zone : tout ce qui est proche prend des dégâts, pas seulement la cible visée." },
  { w: 'ORBE',      d: "Le tir ennemi : gros, lent et annoncé. Bien placés, ton arc les renvoie en tir doré." },
  { w: 'PROXIMITÉ', d: "Passer très près d'un tir ennemi sans être touché : ça rapporte des points et entretient la série." },
]; // S1 : « ✦ ÉCLATS » est MORT — l'économie de la monnaie de porte a suivi

// X8a — les RACINES des mots-clés colorés dans les descriptions (kwHTML) :
// « bouclier/boucliers », « ralentit/ralentis »… une racine par famille.
export const KW_STEMS = [
  ['bouclier', 'k-bou'], ['critique', 'k-cri'], ['chaîne', 'k-cha'],
  ['explos', 'k-exp'],   ['ralent', 'k-gel'],  ['renvoi', 'k-mir'],
];

// ——— LES BADGES : mini-tracés néon (même école que drawBadge) — glyph dans
// la couleur de la famille, icône du patron en coin. Les DUOS : drawDuoBadge
// (l'anneau doré et les DEUX formes parentes — le duo EST le sujet).
export function drawCardBadge(ctx, card, size = 144, ink = null) {
  if (card.duo) return drawDuoBadge(ctx, card, size, ink);
  const color = ink ?? cardColor(card); // U2 §1 : l'ÈRE peut teinter LE badge
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, size, size);
  ctx.translate(size / 2, size / 2);
  ctx.scale(size / 31, size / 31); // tracés conçus pour ±12 unités
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 6;

  switch (card.id) {
    case 'puissance': // la LAME QUI MONTE : le chevron épais et sa pointe
      for (const dy of [3, -2]) {
        ctx.beginPath();
        ctx.moveTo(-7, dy + 5); ctx.lineTo(0, dy - 2); ctx.lineTo(7, dy + 5);
        ctx.stroke();
      }
      break;
    case 'cadence': // les DOUBLES chevrons : la cadence s'emballe (école X4b)
      for (const dy of [4, 0]) {
        ctx.beginPath();
        ctx.moveTo(-7, dy + 4); ctx.lineTo(0, dy - 3); ctx.lineTo(7, dy + 4);
        ctx.stroke();
      }
      break;
    case 'bouclier': // le DOME sur la ligne qu'on défend (école X4b BARRIER)
      ctx.beginPath(); ctx.arc(0, 3, 8.5, Math.PI, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-9.5, 3); ctx.lineTo(9.5, 3); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -1.5, 2, 0, Math.PI * 2); ctx.fill();
      break;
    case 'miroir': // l'AXE et la flèche qui REPART (école X4b)
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-8, 6); ctx.lineTo(0, -2); ctx.lineTo(8, 6); ctx.stroke();
      break;
    case 'gel': // la GLACE SOLIDE : le carré et sa grille de givre (école X6c)
      ctx.strokeRect(-8, -8, 16, 16);
      for (let k = 0; k < 3; k++) {
        const a = (Math.PI / 3) * k;
        ctx.beginPath();
        ctx.moveTo(-Math.cos(a) * 8, -Math.sin(a) * 8);
        ctx.lineTo(Math.cos(a) * 8, Math.sin(a) * 8);
        ctx.stroke();
      }
      break;
    case 'stase': // STASE : le CRISTAL GELÉ — l'ancien losange de RECUL (école X6c)
      ctx.beginPath();
      ctx.moveTo(0, -5); ctx.lineTo(4.5, 0); ctx.lineTo(0, 5); ctx.lineTo(-4.5, 0);
      ctx.closePath(); ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(s * 7, -3); ctx.lineTo(s * 10.5, -6.5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(s * 7, 3); ctx.lineTo(s * 10.5, 6.5); ctx.stroke();
      }
      break;
    case 'multitir': // les TROIS trait-divergents : la salve s'ÉPAISSENT
      for (const a of [-0.5, 0, 0.5]) {
        ctx.beginPath();
        ctx.moveTo(Math.sin(a) * -3, 9);
        ctx.lineTo(Math.sin(a) * 10, -9);
        ctx.stroke();
      }
      break;
    case 'echo': // deux arcs décalés : l'écho qui repart (école X4b)
      for (const dx of [-4, 2]) {
        ctx.beginPath(); ctx.arc(dx - 3, 0, 6.5, -1, 1); ctx.stroke();
        ctx.beginPath(); ctx.arc(dx - 3, 0, 10, -0.85, 0.85); ctx.stroke();
      }
      break;
    case 'deto': // l'astérisque d'éclat + cœur plein : la détonation (école X4b)
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k + 0.26;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
        ctx.lineTo(Math.cos(a) * 10, Math.sin(a) * 10);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'eclair': // L'ÉCLAIR : le zigzag qui saute (école X4b — l'onde crépite)
      ctx.beginPath();
      ctx.moveTo(2, -10); ctx.lineTo(-4, 1); ctx.lineTo(1, 1); ctx.lineTo(-2, 10);
      ctx.stroke();
      break;

    // ——— les exclusifs : LE GESTE du vaisseau en un glyphe
    case 'fl-rails': // le dart et ses LIGNES DE VITESSE
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(5, 8); ctx.lineTo(-5, 8); ctx.closePath(); ctx.stroke();
      for (const dy of [-4, 0, 4]) {
        ctx.beginPath(); ctx.moveTo(-10.5, dy); ctx.lineTo(-6.5, dy); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(6.5, dy); ctx.lineTo(10.5, dy); ctx.stroke();
      }
      break;
    case 'fl-jugement': // L'ÉPÉE DU PLAFOND : la lame verticale et sa garde
      ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(6, -3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-4, 9.5); ctx.lineTo(4, 9.5); ctx.stroke();
      break;
    case 'tr-cible': // le RÉTICULE : l'œil qui vise la cible (école X6c)
      ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI * 2); ctx.stroke();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        ctx.beginPath(); ctx.moveTo(dx * 5, dy * 5); ctx.lineTo(dx * 10.5, dy * 10.5); ctx.stroke();
      }
      break;
    case 'tr-propag': // la GOUTTE qui ENCHAÎNE : le point et ses ondes voisines
      ctx.beginPath(); ctx.arc(-6, 0, 2.6, 0, Math.PI * 2); ctx.fill();
      for (const r of [5.5, 9]) {
        ctx.beginPath(); ctx.arc(-6, 0, r, -0.9, 0.9); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(7, 0, 2.6, 0, Math.PI * 2); ctx.fill();
      break;
    case 'ri-riche': // le ZIGZAG qui rebondit : deux allers-retours
      ctx.beginPath();
      ctx.moveTo(-10, -6); ctx.lineTo(-2, 4); ctx.lineTo(4, -4); ctx.lineTo(10, 6);
      ctx.stroke();
      break;
    case 'ri-billard': // la BILLE GUIDÉE : le cercle et sa courbe visée
      ctx.beginPath(); ctx.arc(-5, 4, 3.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-3, 1); ctx.quadraticCurveTo(2, -8, 9, -6); ctx.stroke();
      ctx.beginPath(); ctx.arc(9, -6, 1.8, 0, Math.PI * 2); ctx.fill();
      break;
    case 'be-aura': // le LOSANGE corne et ses ANNEAUX qui débordent
      ctx.beginPath();
      ctx.moveTo(0, -5.5); ctx.lineTo(4.5, 0); ctx.lineTo(0, 5.5); ctx.lineTo(-4.5, 0);
      ctx.closePath(); ctx.fill();
      for (const r of [8.5, 11]) {
        ctx.beginPath(); ctx.arc(0, 0, r, -2.4, -0.7); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r, 0.7, 2.4); ctx.stroke();
      }
      break;
    case 'be-onde': // la RUÉE qui PERCUTE : la corne et son Onde demi-cercle
      ctx.beginPath(); ctx.moveTo(-6, 8); ctx.lineTo(0, -2); ctx.lineTo(6, 8); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 8, 9.5, Math.PI + 0.5, -0.5); ctx.stroke();
      break;
    case 'pe-ruche': // la RUCHE : trois hexagones en formation (école X4b)
      for (const [hx, hy] of [[0, -5], [-6, 5], [6, 5]]) {
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k - Math.PI / 2;
          if (k) ctx.lineTo(hx + Math.cos(a) * 4.2, hy + Math.sin(a) * 4.2);
          else ctx.moveTo(hx + Math.cos(a) * 4.2, hy + Math.sin(a) * 4.2);
        }
        ctx.closePath(); ctx.stroke();
      }
      break;
    case 'pe-bomb': // l'hexagone qui ÉCLATE : la ruche et ses ticks de zone
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k - Math.PI / 2;
        if (k) ctx.lineTo(Math.cos(a) * 6, Math.sin(a) * 6);
        else ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
      }
      ctx.closePath(); ctx.stroke();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k + 0.26;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
        ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
        ctx.stroke();
      }
      break;
    case 'de-grappe': // la GRAPPE : le cœur et ses éclats en ÉVENTAIL
      ctx.beginPath(); ctx.arc(0, 5, 2.6, 0, Math.PI * 2); ctx.fill();
      for (const a of [-0.85, -0.3, 0.3, 0.85]) {
        ctx.beginPath();
        ctx.moveTo(Math.sin(a) * 4, 5 - Math.cos(a) * 4);
        ctx.lineTo(Math.sin(a) * 11, 5 - Math.cos(a) * 11);
        ctx.stroke();
      }
      break;
    case 'de-mega': // le GÉANT et ses petits : un cercle gros, deux minuscules
      ctx.beginPath(); ctx.arc(-2, 1, 6.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(7.5, -6, 2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(8, 3, 1.4, 0, Math.PI * 2); ctx.fill();
      break;

    // ——— S1 (v0.43.0) : les SIX DONS DES PORTES MORTES — glyphes portés de
    // l'ancienne table UPGRADES (mêmes tracés, même école ±12 unités).
    case 'soin': // LE CŒUR RECOSU : l'EX-'vie' — la coque qui repousse
      ctx.beginPath();
      ctx.moveTo(0, 8.5);
      ctx.bezierCurveTo(-10.5, 1, -8, -9.5, 0, -4);
      ctx.bezierCurveTo(8, -9.5, 10.5, 1, 0, 8.5);
      ctx.stroke();
      break;
    case 'tranchee': // LA FLECHE QUI PERCE : le trait et la ligne CASSÉE
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, 9.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-4.5, -4.5); ctx.lineTo(0, -10); ctx.lineTo(4.5, -4.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-10.5, 2.5); ctx.lineTo(-3.5, 2.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3.5, 2.5); ctx.lineTo(10.5, 2.5); ctx.stroke();
      break;
    case 'propulsion': // LA FUSEE QUI FILE : la flèche et ses TRAÎNÉES
      ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(9.5, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(4, -5.5); ctx.lineTo(9.5, 0); ctx.lineTo(4, 5.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-10.5, -4.5); ctx.lineTo(-5, -4.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-10.5, 4.5); ctx.lineTo(-5, 4.5); ctx.stroke();
      break;
    case 'aimant': // L'AIMANT EN FER : le fer à cheval et ses pôles
      ctx.beginPath(); ctx.arc(0, -2, 7, Math.PI, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-7, -2); ctx.lineTo(-7, 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(7, -2); ctx.lineTo(7, 6); ctx.stroke();
      ctx.beginPath(); ctx.arc(-7, 8.5, 1.7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(7, 8.5, 1.7, 0, Math.PI * 2); ctx.fill();
      break;
    case 'proximite': // LES ANNEAUX DE FRÔLEMENT : le point et ses cercles
      ctx.beginPath(); ctx.arc(0, 1, 2.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 1, 6.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 1, 11, 0, Math.PI * 2); ctx.stroke();
      break;
    case 'drops': // LE BUTIN LÂCHÉ : la capsule du loot et ses éclats
      ctx.beginPath(); ctx.ellipse(0, 3.5, 8, 4.2, -0.55, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-5.5, -4.5); ctx.lineTo(-3, -7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2.5, -8); ctx.lineTo(5, -10.5); ctx.stroke();
      break;

    case 'recharge': // P1 LA JAUGE QUI MONTE : l'anneau ouvert et sa flèche vers le haut
      ctx.beginPath(); ctx.arc(0, 1.5, 8, Math.PI * 0.25, Math.PI * 1.9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 5); ctx.lineTo(0, -4.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-3.5, -1); ctx.lineTo(0, -4.5); ctx.lineTo(3.5, -1); ctx.stroke();
      break;
    case 'survoltage': // P1 L'ÉCLAIR DE PRESTIGE : la foudre qui recharge la jauge
      ctx.beginPath(); ctx.moveTo(3, -9); ctx.lineTo(-4.5, 1.5); ctx.lineTo(0, 1.5);
      ctx.lineTo(-3, 9); ctx.lineTo(4.5, -1.5); ctx.lineTo(0, -1.5); ctx.closePath();
      ctx.stroke();
      break;
    case 'rappel': // P1 LE RETOUR À DEMI-CHARGE : l'arc qui tourne et sa pointe
      ctx.beginPath(); ctx.arc(0, 0.5, 7.5, Math.PI * 0.6, Math.PI * 2.05); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(7.4, -2.2); ctx.lineTo(8.6, 1.9); ctx.lineTo(4.4, 1.2); ctx.stroke();
      break;

    default: { // filet de sécurité : la FORME de sa famille (jamais touché —
      // les cas ci-dessus couvrent TOUT le pool, mais un badge ne doit JAMAIS mentir)
      const forme = PATRONS[card.patron]?.forme;
      ctx.beginPath();
      if (forme === 'cercle') ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
      else if (forme === 'carré') ctx.rect(-7.5, -7.5, 15, 15);
      else if (forme === 'hexagone') {
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k - Math.PI / 2;
          if (k) ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
          else ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9);
        }
        ctx.closePath();
      } else if (forme === 'etoile') {
        for (let k = 0; k < 10; k++) {
          const a = (Math.PI / 5) * k - Math.PI / 2, r = k % 2 ? 4.5 : 10;
          if (k) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
      } else { // triangle (et tout le reste)
        ctx.moveTo(0, -9); ctx.lineTo(8.5, 7); ctx.lineTo(-8.5, 7); ctx.closePath();
      }
      ctx.stroke();
    }
  }

  // L'icône de la FAMILLE en coin haut-gauche (pré-cuite — un blit). LA FLÈCHE
  // n'a pas de patron : son badge porte SA forme, pas d'icône (école X14c1).
  if (card.patron) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); // hors du repère ±12 unités du badge
    ctx.shadowBlur = 0;                 // le halo de l'icône est déjà cuit dedans
    drawPatronIcon(ctx, size * 0.13, size * 0.13, card.patron, size * 0.2);
  }
}

/** L1 — LE BADGE D'UNE CARTE DE MODULE : LE GLYPHE DE SA CAPSULE (drawTypeGlyph
 *  — le tracé vit dans powerups.js, jamais recopié), encre dans la couleur du
 *  PATRON du module + l'icône de famille en coin (l'école des badges). L'échelle
 *  est UNIFORME : le glyphe garde EXACTEMENT le ratio de sa capsule. */
export function drawModBadge(ctx, id, size = 144, ink = null) {
  const mk = MODULES[id]; // nom · patron · couleur — LUS dans modules.js
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, size, size);
  ctx.translate(size / 2, size / 2);
  const s = size / 23; // ±7 unités → ~60 % du badge (le ratio de la capsule)
  ctx.scale(s, s);
  drawTypeGlyph(ctx, id, ink ?? mk.color); // U2 §1 : l'encre suit l'ÈRE si on la donne
  ctx.setTransform(1, 0, 0, 1, 0, 0); // hors du repère du glyphe
  drawPatronIcon(ctx, size * 0.13, size * 0.13, mk.patron, size * 0.2);
}

/** LE BLASON D'UN DUO : l'anneau doré de la LÉGENDAIRE et les DEUX formes
 *  parentes CUITES qui se chevauchent — deux familles, un seul sort. */
function drawDuoBadge(ctx, card, size = 144, ink = null) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, size, size);
  const r = size * 0.42; // l'anneau : la rareté LÉGENDAIRE se lit d'un coup
  const ring = ink ?? '#ffd166'; // U2 §1 : l'ÈRE teinte l'anneau du duo
  ctx.strokeStyle = ring;
  ctx.lineWidth = Math.max(1.5, size / 72);
  ctx.shadowColor = ring;
  ctx.shadowBlur = size / 22;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  const s = size * 0.46; // les icônes se CHEVAUCHENT : le duo EST le sujet
  const pa = parentCard(card.duo[0])?.patron;
  const pb = parentCard(card.duo[1])?.patron;
  if (pa) drawPatronIcon(ctx, size * 0.35, size / 2, pa, s);
  if (pb) drawPatronIcon(ctx, size * 0.65, size / 2, pb, s);
}

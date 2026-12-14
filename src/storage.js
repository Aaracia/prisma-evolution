// Persistance du record, du vaisseau choisi, du son et du HANGAR
// (localStorage), tolérante aux navigateurs restrictifs (mode privé, plein…).

import { SHIP_IDS, mastState } from './vaisseaux.js'; // X14a2 : la table VAISSEAUX valide LE vaisseau de la sauvegarde · ARB1 : mastState — l'ANCIENNE maîtrise se convertit en NIVEAU de vaisseau
import { xpForNiv } from './arbre-vaisseaux.js'; // ARB1 : l'XP CUMULÉE qui donne un niveau (la migration lit ICI)
import { HANGAR, hangarCost } from './upgrades.js'; // ARB1 : les ✧ DÉPENSÉS en HANGAR sont RENDUS (l'ancien arbre est vidé)
import { ARTEFACTS, artCost } from './reliques.js'; // ARB1 : les ✧ DÉPENSÉS en RELIQUES sont RENDUS
import { ARBRE } from './arbre.js'; // ARB1 : l'ANCIEN arbre ✧ — 31 nœuds, 1 ✧ par niveau (école treeSpent)

const KEY = 'geo-swarm-best';
const MUTED_KEY = 'geo-swarm-muted';
const META_KEY = 'geo-swarm-meta';
const QUALITY_KEY = 'geo-swarm-quality';
const FLASH_KEY = 'geo-swarm-flash';
const CODEX_KEY = 'geo-swarm-codex'; // X2d : types déjà PRÉSENTÉS au joueur
const VICT_KEY = 'geo-swarm-victoire'; // X5b : runs gagnées + meilleur temps

export function loadBest() {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(score) {
  try {
    localStorage.setItem(KEY, String(score));
  } catch {
    // mode privé / stockage plein : on joue sans sauvegarde, c'est OK.
  }
}

// X14a2 : loadShipKind/saveShipKind sont MORTS — le vaisseau choisi vit DANS
// x6.ship (la clé UNIQUE de loadX6/saveX6). Plus de deuxième source de vérité.

export function loadMuted() {
  try {
    return localStorage.getItem(MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(m) {
  try {
    localStorage.setItem(MUTED_KEY, m ? '1' : '0');
  } catch {
    // préférence son non sauvegardée : pas grave.
  }
}

// X10e : le volume MUSIQUE se règle SÉPARÉMENT des effets (menu pause) —
// mémorisé comme le muet. X13f : défaut 0,8 — la musique est DEVENUE une
// fonction rhythme (le slider reste réglable ; les valeurs mémorisées tiennent).
const MUSICVOL_KEY = 'geo-swarm-musicvol';

export function loadMusicVol() {
  try {
    const v = parseFloat(localStorage.getItem(MUSICVOL_KEY));
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.8;
  } catch {
    return 0.8;
  }
}

export function saveMusicVol(v) {
  try {
    localStorage.setItem(MUSICVOL_KEY, String(Math.round(v * 100) / 100));
  } catch {
    // pas grave : le son replayera au défaut (0,8 — X13f).
  }
}

/** U2 §3 — LE VOLUME DES EFFETS : mémorisé comme celui de la musique
 *  (défaut PLEIN — les effets sont le langage du jeu, pas son fond). */
const SFXVOL_KEY = 'geo-swarm-sfxvol';

export function loadSfxVol() {
  try {
    const v = parseFloat(localStorage.getItem(SFXVOL_KEY));
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1;
  } catch {
    return 1;
  }
}

export function saveSfxVol(v) {
  try {
    localStorage.setItem(SFXVOL_KEY, String(Math.round(v * 100) / 100));
  } catch {
    // pas grave : les effets redeviendront pleins au prochain chargement.
  }
}

/** Progression méta du HANGAR : { credits, lv: { idHangar: niveau } }. */
export function loadMeta() {
  try {
    const m = JSON.parse(localStorage.getItem(META_KEY));
    if (m && typeof m === 'object') {
      return { credits: Number(m.credits) || 0, lv: m.lv && typeof m.lv === 'object' ? m.lv : {} };
    }
  } catch {
    // sauvegarde illisible : on repart de zéro.
  }
  return { credits: 0, lv: {} };
}

export function saveMeta(meta) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // crédits de la session non sauvegardés : le hangar se souvenira moins.
  }
}

/** Niveau de qualité adaptative : 0 = plein · 1 = allégé · 2 = très allégé. */
export function loadQuality() {
  try {
    const v = Number(localStorage.getItem(QUALITY_KEY));
    return v === 1 || v === 2 ? v : 0; // défaut : plein cadre
  } catch {
    return 0;
  }
}

export function saveQuality(q) {
  try {
    localStorage.setItem(QUALITY_KEY, String(q));
  } catch {
    // préférence non sauvegardée : la prochaine page repartira en plein.
  }
}

/** « Flashs réduits » (R1.3) : accessibilité / photosensibilité — coupe tous
 *  les flashs (plein écran ET disques locaux) et le mini-zoom du hitstop. */
export function loadReducedFlash() {
  try {
    return localStorage.getItem(FLASH_KEY) === '1';
  } catch {
    return false; // défaut : flashs assumés
  }
}

export function saveReducedFlash(on) {
  try {
    localStorage.setItem(FLASH_KEY, on ? '1' : '0');
  } catch {
    // préférence perdue au prochain chargement : pas grave.
  }
}

// ——— X7a LE JUICE A SES INTERRUPTEURS : « chiffres » et « secousses réduites »
// — méorisés comme les FLASH, défauts assumés. X10a : « chiffres » a TROIS
// états ('tous' · 'importants' — le défaut — · 'aucun') ; les anciennes valeurs
// booléennes ('1' / '0') sont migrées à la lecture.
const NUM_KEY = 'geo-swarm-dmg-num';

export function loadShowDmgNums() {
  try {
    const v = localStorage.getItem(NUM_KEY);
    if (v === 'tous' || v === 'importants' || v === 'aucun') return v;
    if (v === '1') return 'tous';      // migration : l'ancien ON
    if (v === '0') return 'aucun';     // migration : l'ancien OFF
    return 'aucun';                   // X15a : DÉSACTIVÉS par défaut — l'option
    // « # CHIFFRES » de la pause les RALLUME (tous · importants · aucun).
  } catch {
    return 'aucun';                   // X15a : sans mémoire = DÉSACTIVÉS aussi.
  }
}

export function saveShowDmgNums(mode) {
  try {
    localStorage.setItem(NUM_KEY, mode);
  } catch {
    // préférence perdue au prochain chargement : pas grave.
  }
}

const SHAKE_KEY = 'geo-swarm-shake';

export function loadReducedShake() {
  try {
    return localStorage.getItem(SHAKE_KEY) === '1';
  } catch {
    return false; // défaut : secousses assumées
  }
}

export function saveReducedShake(on) {
  try {
    localStorage.setItem(SHAKE_KEY, on ? '1' : '0');
  } catch {
    // préférence perdue au prochain chargement : pas grave.
  }
}

// ——— X18b « GRAPHISMES : ÉVOLUTIFS / CLASSIQUES » — méorisé comme les autres
// options de la pause. ÉVOLUTIFS (défaut) : les vaisseaux deviennent réalistes
// au fil des vagues. CLASSIQUES : toujours l'ÈRE 1 (formes néon dessinées).
const ERE_KEY = 'geo-swarm-ere';

export function loadEreMode() {
  try {
    return localStorage.getItem(ERE_KEY) === 'classique' ? 'classique' : 'evolutif';
  } catch {
    return 'evolutif'; // défaut : les vagues façonnent les coques.
  }
}

export function saveEreMode(mode) {
  try {
    localStorage.setItem(ERE_KEY, mode);
  } catch {
    // préférence perdue au prochain chargement : pas grave.
  }
}

/** X2d — LE CODEX : liste CSV des types d'ennemis DÉJÀ présentés au joueur.
 *  La bannière « première rencontre » ne se rejoue qu'après RÉINITIALISATION. */
export function loadCodex() {
  try {
    const v = localStorage.getItem(CODEX_KEY);
    return v ? v.split(',') : [];
  } catch {
    return []; // mode privé : le codex se souvient moins, la partie continue.
  }
}

export function saveCodex(list) {
  try {
    localStorage.setItem(CODEX_KEY, list.join(','));
  } catch {
    // non bloquant : les bannières se rejoueront — rare et sans reproche.
  }
}

export function resetCodex() {
  try {
    localStorage.removeItem(CODEX_KEY);
    localStorage.removeItem(CX_KEY); // X6b : le bouton du titre efface TOUT le CODEX
  } catch {
    // rien à effacer en mode privé : OK.
  }
}

// ——— X6b : LE CODEX (Hades/PoE — le savoir comme récompense) ——————————————
// La mémoire LONGUE du CODEX : les kills par type d'ennemi, les cartes PRISES
// au moins une fois, les boss vaincus et les patrons COMPLÉTÉS (récompense
// 25 ◆ une seule fois). Les « vus » (rencontres) vivent déjà dans CODEX_KEY.
// Écrit uniquement EN FIN DE RUN depuis main.js (drapeaux pré-alloués en mémoire).

const CX_KEY = 'geo-swarm-codex-x6b';

/** { kills: {idType:n}, cards: [ids], bosses: [kinds], done: [patronIds], fresh } —
 *  `fresh` = une entrée s'est débloquée pendant la DERNIÈRE run (badge doré). */
export function loadCodexX6b() {
  try {
    const c = JSON.parse(localStorage.getItem(CX_KEY));
    if (c && typeof c === 'object') {
      return {
        kills: c.kills && typeof c.kills === 'object' ? c.kills : {},
        cards: Array.isArray(c.cards) ? c.cards : [],
        bosses: Array.isArray(c.bosses) ? c.bosses : [],
        done: Array.isArray(c.done) ? c.done : [],
        stars: Number(c.stars) || 0, // X11a : les points ✧ (arbre FUTUR — une source)
        fresh: !!c.fresh,
      };
    }
  } catch {
    // sauvegarde illisible : le codex repart de zéro, la partie continue.
  }
  return { kills: {}, cards: [], bosses: [], done: [], stars: 0, fresh: false };
}

export function saveCodexX6b(cx) {
  try {
    localStorage.setItem(CX_KEY, JSON.stringify(cx));
  } catch {
    // non bloquant : le codex se souvient moins — comme tout le fichier.
  }
}

const FAV_KEY = 'geo-swarm-fav'; // X4c : investissements des 10 dernières runs

/** X4c — l'historique des INVESTISSEMENTS : ≤ 10 instantanés {tri,cer,…}. */
export function loadPatronHist() {
  try {
    const h = JSON.parse(localStorage.getItem(FAV_KEY));
    return Array.isArray(h) ? h : []; // sauvegarde illisible : on repart de zéro
  } catch {
    return []; // mode privé : les favoris se souviennent moins.
  }
}

/** Un instantané par run FINI (le plus ancien saute au-delà de 10). */
export function pushPatronInvest(invest) {
  try {
    const h = loadPatronHist();
    h.push({ tri: invest.tri, cer: invest.cer, car: invest.car, hex: invest.hex, spi: invest.spi });
    while (h.length > 10) h.shift();
    localStorage.setItem(FAV_KEY, JSON.stringify(h));
  } catch {
    // non bloquant : la ligne méta de l'écran-titre se remplira demain.
  }
}

// ——— X5b/X9a : LES COMPTEURS DE RUN — « runs gagnées » est MORT : la run
// n'a plus de fin. Le disque garde les anciennes clés (tolérance) et retient
// LE RECORD DE VAGUE (X9a) — persisté au game over et à chaque étage tombé.

/** { wins, bestTime, bestWave } — tolérant au mode privé comme tout le fichier. */
export function loadVictory() {
  try {
    const v = JSON.parse(localStorage.getItem(VICT_KEY));
    if (v && typeof v === 'object') {
      return { wins: Number(v.wins) || 0, bestTime: Number(v.bestTime) || 0, bestWave: Number(v.bestWave) || 0 };
    }
  } catch {
    // sauvegarde illisible : le décompte repart de zéro.
  }
  return { wins: 0, bestTime: 0, bestWave: 0 };
}

/** Mémorise : `bestTime`/`bestWave` ne bougent QUE vers le mieux. */
export function saveVictory(v) {
  try {
    localStorage.setItem(VICT_KEY, JSON.stringify({ wins: v.wins, bestTime: v.bestTime, bestWave: v.bestWave }));
  } catch {
    // mode privé : la fierté simplement fêtée, pas gardée.
  }
}

// ——— X6a : LE HANGAR MÉTA — les RELIQUES ◆ (ex-NOYAUX, X9b), les vaisseaux
// débloqués/choisis et le PACTE DE CHALEUR. Une seule clé JSON : le hangar se
// souvient de tout, tolérant au mode privé comme le reste du fichier.
// X9b : `art` = les NIVEAUX des artefacts (table ARTEFACTS — reliques.js),
// `jumps` = le compte des SAUTS QUANTIQUES faits. Tolérants au chargement.

const X6_KEY = 'geo-swarm-x6';          // S5 : LECTURE SEULE — la vieille sauve (◆ + arbre) n'est plus RÉÉCRITE
const ETOILE_KEY = 'geo-swarm-etoiles'; // S5 (v0.45.0) : LA seule sauve écrite — ✧ ÉTOILES + l'arbre (reliques/hangar = nœuds)

// ——— S5 : UNE SEULE MONNAIE — ✧ ÉTOILES. La migration fusionne TROIS avoirs :
//   pts (points ✧ de l'arbre) + noyaux (◆ « RELIQUES ») + crédits/10 (arrondi).
// Les ARTEFACTS (`x6.art`) et les achats du HANGAR (`meta.lv`) deviennent des
// NŒUDS de l'arbre (mêmes id — aucune collision avec les 31 nœuds des patrons) :
// déjà possédés → déjà acquis. Les vieilles clés RESTENT sur le disque (jamais
// supprimées ni réécrites) ; une vieille sauvegarde se charge TOUJOURS, sans
// exception — ce qui disparaît est CONVERTI ou IGNORÉ.

/** Coerce un niveau de nœud (jamais négatif, toujours entier). */
const nodeLv = (v) => Math.max(0, Number(v) || 0);

/** Fusionne les vieilles tables de niveaux (arbre · artefacts · hangar) EN UNE. */
function mergeNodes(...maps) {
  const out = {};
  for (const m of maps) for (const k in m ?? {}) { const l = nodeLv(m[k]); if (l > 0) out[k] = l; }
  return out;
}

/** Forme UNIQUE du x6 (S5) — tolérante : tout champ absent part de zéro. */
function freshX6() {
  return { pts: 0, noyTot: 0, owned: ['fleche'], ship: 'fleche', heat: {}, mastery: {},
    jumps: 0, tree: {}, deca: 0, etg: 0, jpt: 0, trst: 0,
    navXp: {}, navArbre: {}, navSpe: {}, navRecord: {} }; // ARB1 : PAR vaisseau (tout champ absent part de zéro — l'école tolérante) · ARB2 §4 : x6.vuArb (annonce unique) naît À LA LECTURE — absent = pas encore vue
}

// ——— X14a3 : LA MIGRATION SILENCIEUSE DES ANCIENS VAISSEAUX/CLASSES ——————
// Les six vaisseaux de la table ont FUSIONNÉ les vieilles familles : chaque
// ancien id devient son PLUS PROCHE COUSIN. Les ◆ dépensés en classes SONT
// RENDUS (le rendu forfaitaire par achat legacy — l'économie re-fixe ses prix
// au « CHOISIS TON VAISSEAU »). La maîtrise suit : son XP se versé au cousin.
const OLD_SHIP = {
  fleche: 'fleche', orbe: 'ricochet', belier: 'belier', bloc: 'demolisseur',
  ruche: 'essaim', eclair: 'fleche', orbiteur: 'fleche', braseur: 'fleche',
};
const LEGACY_REFUND = 40; // ◆ rendus par achat legacy (les prix re-vivent en X14a3)

/** { pts: ✧ ÉTOILES (LA monnaie méta), noyTot: ✧ gagnés À VIE, owned: [ids],
 *  ship: id, heat: { idChaleur: bool }, mastery: { idVaisseau: xp }, jumps,
 *  tree: { idNoeud: niveau } — nœuds des patrons + RELIQUES + HANGAR,
 *  deca/etg/jpt: ✧ déjà accordés (dizaines, étages, sauts de 3), trst: resets.
 *  Tolérant au chargement : les vieilles saves migrent SANS BRUIT ni exception.
 *  X14a3 : les ANCIENS ids de vaisseaux migrent en SILENCE vers leur cousin
 *  (table OLD_SHIP), les ◆ legacy sont RENDUS et le vaisseau CHOISI reste
 *  débloqué gratuitement. S5 : la clé ETOILE_KEY d'abord ; sinon migration
 *  depuis les vieilles clés X6 + META (✧ = pts + ◆ + crédits/10 arrondi). */
export function loadX6() {
  // ——— S5 : LA nouvelle sauve ( UNE SEULE monnaie) d'abord.
  try {
    const x = JSON.parse(localStorage.getItem(ETOILE_KEY));
    if (x && typeof x === 'object') return migrateX6(x, {});
  } catch {
    // clé nouvelle illisible : la migration des vieilles clés tranche.
  }
  // ——— S5 : MIGRATION des DEUX vieilles clés (jamais supprimées, jamais réécrites).
  let old = null;
  try { old = JSON.parse(localStorage.getItem(X6_KEY)); } catch { /* sauve illisible */ }
  let legacyMeta = {};
  try { legacyMeta = JSON.parse(localStorage.getItem(META_KEY)) ?? {}; } catch { /* idem */ }
  return migrateX6(old, legacyMeta);
}

/** LA migration (les DEUX formats passent par ICI) : x = sauve brute (peut être
 *  nulle), meta = l'ancienne clé « geo-swarm-meta » { credits, lv } (peut être
 *  vide). ✧ = pts + ◆ + crédits/10 ; artefacts et hangar → nœuds ACQUIS. */
function migrateX6(x, meta) {
  if (!x || typeof x !== 'object') return freshX6();
  let pts = Number(x.pts) || 0;                       // ✧ déjà placés/dépensables
  let noyaux = Number(x.noyaux) || 0;                 // ◆ « RELIQUES » — fusionnés
  const ship = SHIP_IDS.includes(x.ship) ? x.ship : (OLD_SHIP[x.ship] ?? 'fleche');
  const owned = [];
  for (const o of Array.isArray(x.owned) && x.owned.length ? x.owned : ['fleche']) {
    const m = OLD_SHIP[o] ?? o;            // l'id ANCIEN devient son cousin…
    if (!SHIP_IDS.includes(m)) continue;   // …inconnu : oublié sans bruit
    if (!SHIP_IDS.includes(o)) noyaux += LEGACY_REFUND; // ◆ legacy RENDUS — forfait PAR ACHAT (avant la dédup : plusieurs ids legacy peuvent fusionner sur un MÊME cousin, chacun paye son rendu)
    if (owned.includes(m)) continue;       // fusion : un seul exemplaire
    owned.push(m);
  }
  if (!owned.includes(ship)) owned.push(ship); // le CHOIX reste débloqué…
  // …gratuitement. La MAÎTRISE suit ses propriétaires : l'XP des anciens
  // ids se VERSE au cousin (somme — jamais perdue, jamais doublonnée).
  const mastery = {};
  for (const k in x.mastery ?? {}) {
    const m = OLD_SHIP[k] ?? k;
    if (!SHIP_IDS.includes(m)) continue;
    mastery[m] = (mastery[m] ?? 0) + (Number(x.mastery[k]) || 0);
  }
  // S5 : les CRÉDITS du hangar deviennent des ✧ (÷ 10, arrondi — la même
  // proportion que les prix des nœuds HANGAR). Les artefacts (`x6.art`) et
  // les niveaux hangar (`meta.lv`) sont DES NŒUDS déjà acquis.
  pts += noyaux + Math.round((Number(meta.credits) || 0) / 10);
  const out = {
    pts,                                          // ✧ ÉTOILES — LA monnaie méta
    noyTot: Number(x.noyTot) || 0,                // ✧ À VIE (base du prestige +2 %/✧)
    owned,
    ship,                          // X14a3 : validé par LA TABLE, migré en silence
    heat: x.heat && typeof x.heat === 'object' ? x.heat : {},
    mastery,                       // X10b : les vagues jouées PAR vaisseau (migrées)
    jumps: Number(x.jumps) || 0,   // X9b : les SAUTS QUANTIQUES accomplis
    tree: mergeNodes(x.tree, x.art, meta.lv), // S5 : patrons + RELIQUES + HANGAR
    deca: Number(x.deca) || 0, etg: Number(x.etg) || 0, // X11c : ✧ déjà accordés
    jpt: Number(x.jpt) || 0, trst: Number(x.trst) || 0, // X11c : sauts de 3 · resets
  };
  // ——— ARB1 (v0.47.0) : LES CHAMPS PAR VAISSEAU (objets — défaut {}, jamais
  // écrasés : une sauvegarde DÉJÀ armée garde ses XP/arbres/spécialités/records).
  for (const k of ['navXp', 'navArbre', 'navSpe', 'navRecord']) {
    const mm = x[k]; out[k] = mm && typeof mm === 'object' ? { ...mm } : {};
  }
  out.migArb = Number(x.migArb) || 0;             // ARB1 : le drapeau de la MIGRATION UNIQUE
  out.arbRendu = Number(x.arbRendu) || 0;         // T1 : les ✧ RENDUS par la migration ARB1 — conservés ; 0/absent = PAS d'annonce au titre
  out.vuArb = Number(x.vuArb) || 0;               // ARB1 : l'annonce « Tes ✧ rendus » — posée UNE seule fois pour toujours (main.js) ; sans elle, migrée ici → perdue à CHAQUE rechargement et rejouée
  out.vuGraze = Number(x.vuGraze) || 0;           // idem : le hint GRAZE « une seule fois, pour toujours »
  if (!out.migArb) {
    // ——— XP : l'ANCIENNE maîtrise devient un NIVEAU DE VAISSEAU —
    // niveau = min(20, 2 × ancienne maîtrise), posé par l'XP CUMULÉE qui le
    // donne (xpForNiv). La maîtrise VIT encore dans x6.mastery (les liserés
    // dorés @5/@10 la portent) ; le niveau, lui, vit dans x6.navXp.
    for (const id of SHIP_IDS) {
      if (id in out.navXp) continue;              // déjà migré à une charge antérieure
      const niv = Math.min(20, 2 * (mastState(mastery[id] ?? 0).lvl || 1));
      out.navXp[id] = xpForNiv(niv);
    }
    // ——— LES ✧ DÉPENSÉS DANS L'ANCIEN MONDE SONT RENDUS : chaque niveau tenu
    // dans x6.tree (patrons · RELIQUES · HANGAR fusionnés par S5) est re-pré —
    // 1 ✧ par niveau de nœud d'ARBRE (école treeSpent), les PRIX des tables
    // HANGAR et RELIQUES pour leurs id — et AJOUTÉ au solde ✧ (x6.pts). Puis
    // l'ancien arbre est VIDÉ : il ne se repose plus (l'écran ARB2 le remplacera).
    let refund = 0;
    for (const id in out.tree) {
      const lv = nodeLv(out.tree[id]); if (!lv) continue;
      const h = HANGAR.find((e) => e.id === id);
      if (h) { for (let i = 0; i < lv; i++) refund += hangarCost(h, i) ?? 1; continue; }
      if (ARBRE.some((n) => n.id === id)) { refund += lv; continue; }
      const a = ARTEFACTS.find((r) => r.id === id);
      if (a) { for (let i = 0; i < lv; i++) refund += artCost(a, i); }
      else refund += lv;                          // id inconnu : rendu au plus juste (jamais perdu)
    }
    out.pts += refund;
    out.arbRendu = refund;                        // T1 : LE NOMBRE DE ✧ RENDUS — l'annonce « Tes ✧ dépensés t'ont été rendus » ne vit QUE s'il est > 0 (showMenu)
    out.tree = {};                                // ARB1 : l'ANCIEN arbre ✧ est MORT
    out.migArb = 1;
  }
  return out;
}

export function saveX6(x6) {
  try {
    localStorage.setItem(ETOILE_KEY, JSON.stringify(x6)); // S5 : LA seule écriture
  } catch {
    // mode privé : les ✧ simplement dépensés, pas gardés.
  }
}
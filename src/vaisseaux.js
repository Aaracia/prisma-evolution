// ——— X10b (v0.19.1) : LE CHANTIER NAVAL — DES CLASSES DE VAISSEAUX —————————
// Ex-HANGAR : les vaisseaux donnaient des PETITS BONUS DE STATS et finissaient
// par doublonner l'ATELIER (« j'ai tout débloqué, il ne sert plus à rien »).
// X14a2 (v0.22.8) — LA FUSION : UN SEUL système, SIX VAISSEAUX qui se
// distinguent par LEUR FAÇON DE TIRER. Chaque entrée de la table VAISSEAUX
// porte : sa FORME (celle de son patron, à sa couleur — cuites au prewarm),
// SON canon (`gun`, lu par player.shoot) et SON GESTE (appui / maintien /
// relâchement du clic GAUCHE — X14a1 a armé la gâchette, plus de touche Q),
// plus sa ligne de MAÎTRISE (1-10) qui monte en jouant AVEC LUI.
// Data-driven : ajouter un vaisseau = une entrée VAISSEAUX + son gun dans
// player.shoot + sa coque cuite ici. Le LANCIER (rayon continu) attendra un
// 7ᵉ vaisseau — il n'est PAS implémenté.

import { PATRONS, PATRON_ORDER } from './patrons.js'; // règle d'or 2 : la couleur du patron suit partout
import { neonStroke, DEFLECT } from './ships.js'; // le « double trait » néon + la table du déflecteur
import { ereShip, ereGest, ereFadeMix, ereShipOld, ereGestOld } from './eres.js'; // X18b : le vaisseau du joueur devient RÉALISTE au fil des vagues · D1 : ereShipOld/ereGestOld — l'ANCIEN sprite tient le fondu enchaîné de 6 s

// ——— LES SIX VAISSEAUX : FORME + PATRON + CANON + GESTE + MAÎTRISE ————————
// `dmg`/`fire`/`speed`/`lives` = MODIFICATEURS de run (posés par main.js au
// lancement) ; `hitMul` = sa boîte de collision ; `arcHalf`/`retMul` = son
// déflecteur propre. `gun` = SA FAÇON DE TIRER ('salve' · 'missile' ·
// 'bille' · 'rafale' · 'essaim' · 'obus' — branches de player.shoot) ;
// `range` = portée de sa rafale (BÉLIER). `gesture` = SON geste du clic
// GAUCHE ({ name, desc } — lu par les cartes et le banc). `patron` : '' =
// AUCUN patron (LA FLÈCHE — `color` lui sert alors + `tinted` : sa coque
// PREND la couleur du patron DOMINANT de la run). `mast` = les 10 niveaux
// de maîtrise : chaque niveau débloque UN bonus visible — `dmg`/`fire`/
// `actCd` (multiplicateurs cumulés), `ret`/`arc` (additifs) ou `fx`
// (fusionné dans la table mfx lue en combat). Le PATRON s'offre à la
// PREMIÈRE porte du run (la porte TUTORIEL devient LA Sienne).
export const VAISSEAUX = {
  // LA FLÈCHE — le vaisseau de RÉFÉRENCE (prix 0) : salves droites classiques.
  // Son geste est la CONSTANCE : maintenir le tir SANS relâcher fait monter la
  // cadence jusqu'à ×2,5 en 3 s (jauge discrète sous la coque) ; relâcher la
  // remet à zéro. PARTicularité : `patron: ''` + `tinted` — sa coque PREND la
  // couleur du patron DOMINANT de ta run (liseré teinté dès le palier 2) : LE
  // caméléon des débutants. Inspiration : Galaga / Geometry Wars.
  fleche: { name: 'LA FLÈCHE', price: 0, shape: 'dart', patron: '', color: '#e8f0ff',
    tinted: true, gun: 'salve',
    trait: "Salves droites de référence — prend la couleur de tes cartes.", // X15a : ≤ 10 mots
    blurb: 'Salves droites, cadence qui monte.', // U3b : LA phrase courte de la carte-titre (maquette d1-titre)
    gesture: { name: 'SURRÉGIME', short: "Maintiens : la cadence monte", desc: "maintenir le tir sans relâcher : la cadence monte jusqu'à ×2,5 en 3 s — relâcher la remet à zéro." }, // X15a : le geste EN 6 MOTS
    fire: 1.15,
    mast: [
      { t: 'CANON HUILÉ', d: '+6 % de dégâts', dmg: 0.06 },
      { t: 'GÂTE SOUPLE', d: '+8 % de cadence', fire: 0.08 },
      { t: 'SURRÉGIME PRÉCOCE', d: 'le ×2,5 est atteint en 2,4 s', fx: { surgeT: 2.4 } },
      { t: 'PLOMBS AIGUS', d: '+6 % de dégâts', dmg: 0.06 },
      { t: 'REFROIDISSEMENT', d: 'recharge des gestes −25 %', actCd: 0.75 },
      { t: 'TURBO', d: '+8 % de cadence', fire: 0.08 },
      { t: "CANON D'ACIER", d: '+8 % de dégâts', dmg: 0.08 },
      { t: 'SURRÉGIME LONG', d: "le surrégime monte jusqu'à ×3", fx: { surgeMax: 3 } },
      { t: 'ŒIL DE FAUCON', d: '+10 % de cadence', fire: 0.1 },
      { t: "PLUIE D'ACIER", d: '+10 % de dégâts, gestes −25 %', dmg: 0.1, actCd: 0.75 },
    ] },

  // LE TRAQUEUR — la tête chercheuse (patron TRIANGLE, rouge) : 2 missiles
  // GUIDÉS LENTS par salve (cadence basse, dégâts élevés — vie 2,5 s comme
  // X13f). Son geste : MARQUER À L'APPUI — à l'enfoncement, l'ennemi le plus
  // proche dans un cône de 30° au-dessus du vaisseau reçoit une CIBLE (réticule
  // rouge tournant) ; tant que le tir est maintenu, tous les missiles convergent
  // sur elle, ×2 dégâts. Relâcher puis réappuyer = changer de cible.
  traqueur: { name: 'LE TRAQUEUR', price: 40, shape: 'triangle', patron: 'tri',
    gun: 'missile',
    trait: "Missiles guidés lents : cadence basse, morsure élevée.", // X15a : ≤ 10 mots
    blurb: 'Missiles guidés qui traquent la cible.', // U3b : carte-titre (maquette)
    gesture: { name: "MARQUER À L'APPUI", short: "Appui : tes missiles traquent la cible", desc: "à l'enfoncement : une cible dans le cône de 30° — missiles convergents et dégâts ×2 tant que le bouton est tenu." }, // X15a : ≤ 6 mots
    fire: 0.45, dmg: 3.56, // X14e : ×2 retenu (1,78 → 3,56) — LES DEUX tentatives du brief
                           // §3 sont jouées : vague 29 (×1) · vague 35 (×2, GARDÉ) · vague 20
                           // (×8 — PIRE : la boucle du régulateur dynK paie la durée réelle du
                           // combat et engraisse les vagues ; TISSERAND a mangé 1 000 s). La
                           // cible ≥65 n'est pas tenue par V.dmg seul — le mur est le chronos
                           // des boss, pas la survie (0 vie perdue). La bande du stand suit.
    mast: [
      { t: 'ŒIL AFFÛTÉ', d: '+8 % de dégâts', dmg: 0.08 },
      { t: 'RAILS HUILÉS', d: '+10 % de cadence', fire: 0.1 },
      { t: 'CIBLE PRÉCISE', d: 'la cible marquée mord ×2,5', fx: { markMul: 2.5 } },
      { t: 'OGIVES LOURDES', d: '+8 % de dégâts', dmg: 0.08 },
      { t: 'FUSÉLAGE ALLÉGÉ', d: '+12 % de cadence', fire: 0.12 },
      { t: 'SALVE TRIPLE', d: '3 missiles par salve', fx: { missileN: 3 } },
      { t: 'OGIVES PERÇANTES', d: '+10 % de dégâts', dmg: 0.1 },
      { t: 'CARCASSE ENDURANTE', d: 'les missiles vivent 3,2 s', fx: { missileLife: 3.2 } },
      { t: 'MARQUAGE SUPRÊME', d: 'la cible marquée mord ×3', fx: { markMul: 3 } },
      { t: "L'ŒIL DE L'ABÎME", d: '+12 % de dégâts, rails huilés', dmg: 0.12, fire: 0.1 },
    ] },

  // LE RICOCHET — rebonds et parade (patron CERCLE, bleu) : des billes qui
  // REBONDISSENT sur les bords de l'aire et d'ennemi en ennemi (2 rebonds,
  // 70 % des dégâts par rebond — PRISME_DMG_W). Son geste : PARADE À L'APPUI
  // — le déflecteur devient un bouclier PLEIN pendant 0,3 s ; une orbe parée
  // repart ×10 et donne +5 mana. Délai mini 0,8 s entre parades (sauf parade
  // réussie : immédiate). On joue en RYTHME. Inspiration : Ikaruga, Breakout.
  ricochet: { name: 'LE RICOCHET', price: 60, shape: 'cercle', patron: 'cer',
    gun: 'bille',
    trait: "Tous tes tirs rebondissent sur les bords et les ennemis.", // X28 : ≤ 10 mots — TOUT REBONDIT
    blurb: 'Tous tes tirs rebondissent.', // U3b : carte-titre (maquette)
    gesture: { name: "PARADE À L'APPUI", short: "Appui : parade — l'orbe repart ×10", desc: "à l'enfoncement : bouclier plein 0,3 s — l'orbe parée repart ×10 (0,8 s mini entre deux)." }, // X15a : ≤ 6 mots
    dmg: 1.2, // X14d STAND : COMPROMIS — nu/single exige ×2,45 mais moyen/form plafonne à
              // ×1,34 (la bille ne rebondit sur RIEN face à un seul mannequin) : f = 1,4
              // minimise l'écart total (3 cases ✓ ; nu/single ×0,43 hors bande par CONSTSTRUCTION)
    mast: [
      { t: 'BILLES DURES', d: '+8 % de dégâts', dmg: 0.08 },
      { t: 'REPLI ÉLASTIQUE', d: 'parades : délai mini 0,65 s', fx: { paradeCd: 0.65 } },
      { t: 'REBOND SUPPLÉMENTAIRE', d: '3 rebonds de base', fx: { bounceN: 3 } },
      { t: "ANNEAU D'ACIER", d: '+8 % de dégâts', dmg: 0.08 },
      { t: 'PARADE LONGUE', d: 'le bouclier tient 0,4 s', fx: { paradeT: 0.4 } },
      { t: 'ARC CORRIGÉ', d: 'déflecteur +3°', arc: 3 },
      { t: "BILLE DE COMBAT", d: '+10 % de dégâts', dmg: 0.1 },
      { t: 'RENVOI LOURD', d: 'orbes renvoyées +0,5× dégâts', ret: 0.5 },
      { t: "PARADE D'OR", d: 'bouclier 0,5 s, délai mini 0,5 s', fx: { paradeT: 0.5, paradeCd: 0.5 } },
      { t: 'RICOCHET PARFAIT', d: '+12 % de dégâts, 4 rebonds', dmg: 0.12, fx: { bounceN: 4 } },
    ] },

  // LE BÉLIER — le corps à corps (patron CARRÉ, vert) : rafale TRÈS COURTE
  // portée (s'éteint à 160 px) et l'AURA DE COQUE broie les proches (×1 → ×3,
  // la loi X10b). Son geste : CHARGE AU RELÂCHEMENT — maintenir le tir ARME
  // les pistons (ils reculent pendant 1 s) ; relâcher quand ils sont armés =
  // ruée INVULNÉRABLE de 220 px vers le curseur qui PERCUTE et REPOUSSE tout
  // ce qu'elle traverse (recharge 2 s). Relâcher avant 1 s = RIEN.
  belier: { name: 'LE BÉLIER', price: 80, shape: 'carré', patron: 'car',
    gun: 'rafale', range: 160,
    trait: "Combat rapproché — l'aura broie les proches.", // X15a : ≤ 10 mots
    blurb: 'Combat rapproché, aura qui broie.', // U3b : carte-titre (maquette)
    gesture: { name: 'CHARGE AU RELÂCHEMENT', short: "Maintiens pour armer, relâche pour charger", desc: "Maintiens le tir 1 s pour armer, puis relâche : tu charges de 220 px vers le curseur, invulnérable (recharge 2 s)." }, // X15a : ≤ 6 mots
    dmg: 13.2, arcHalf: DEFLECT.HALF + 15, // X14e : ×6 RETENU (2,2 → 6,6 → 13,2) — les deux
                           // tentatives du brief §3 sont jouées : vague 23 (×1) · 34 (×3 :
                           // monolith 279→21 s, matriarcha 498→210 s) · vague **45** (×6 —
                           // GARDÉ : la vague 10 tombe à 25 s, mais dynKBoss monte à 18 et
                           // TISSERAND coûte encore 222 s). La cible ≥65 n'est pas tenue par
                           // V.dmg seul — le mur est le CHRONOS DES BOSS, pas la survie
                           // (0 vie perdue). X14d avait mis 2,2 pour LA BANDE du stand ;
                           // la bande suit ce réglage.
    mast: [
      { t: 'COQUILLE ÉPAISSE', d: "+10 % de dégâts d'aura", fx: { auraDmg: 1.1 } },
      { t: 'PISTONS RAPIDES', d: "s'arment en 0,75 s", fx: { armT: 0.75 } },
      { t: 'CORNE LONGUE', d: 'charge : 260 px au lieu de 220', fx: { chargeDist: 260 } },
      { t: 'CHARGE RENVOYEUSE', d: "la charge renvoie les orbes qu'elle touche", fx: { chargeOrbe: true } },
      { t: 'REFOURGUÉ', d: 'recharge des gestes −25 %', actCd: 0.75 },
      { t: 'PERCUTÉ LOURD', d: 'la ruée mord ×2', fx: { ramMul: 2 } },
      { t: 'AURA DE COLÈRE', d: "+15 % de dégâts d'aura", fx: { auraDmg: 1.3 } },
      { t: 'CRÂNE DE COMBAT', d: '+12 % de dégâts (tirs)', dmg: 0.12 },
      { t: "BÉLIER D'ACIER", d: 'charge : 300 px', fx: { chargeDist: 300 } },
      { t: 'SEIGNEUR DE GUERRE', d: "+25 % d'aura, charge 340 px", fx: { auraDmg: 1.5, chargeDist: 340 } },
    ] },

  // LE PORTE-ESSAIM — l'armée de drones (patron HEXAGONE, cyan) : SON canon
  // est un petit fusil ; sa force, ce sont 6 DRONES hexagonaux en orbite
  // (+1 par tranche de 25 niveaux de POUVOIR — S4, ex-palier des héros ;
  // plafond 12). Son geste : ASSAUT
  // AU MAINTIEN — tant que le bouton est tenu, les drones foncent en formation
  // de flèche sur la zone DEVANT le vaisseau et y frappent ×2 ; relâcher =
  // retour en orbite (où ils tirent seuls, faiblement). Lecture : une alvéole
  // ÉTEINTE = son drone est dehors. Inspiration : Options de Gradius, Galaga.
  essaim: { name: 'LE PORTE-ESSAIM', price: 120, shape: 'hexagone', patron: 'hex',
    gun: 'essaim',
    trait: "Six drones en orbite fondent sur commande.", // X15a : ≤ 10 mots
    blurb: 'Six drones fondent sur commande.', // U3b : carte-titre (maquette)
    gesture: { name: "ASSAUT AU MAINTIEN", short: "Maintiens : les drones fondent", desc: "maintenir : les drones fondent en formation et frappent ×2 devant le vaisseau ; relâcher : ils reviennent en orbite (tir faible)." }, // X15a : ≤ 6 mots
    fire: 1.1, dmg: 3.0, // X14d STAND : f = 4 dans [3,58 ; 4,38] — et les DRONES mordent
                         // AVANT (shotBaseDmg/droneShot portent upDmg) : ×0,84 … ×1,14 partout.
                         // (X14c2 : le banc vague-10 était saturé — LE STAND tranche, il est déterministe.)
    mast: [
      { t: 'ALVÉOLE NOURRIE', d: '+10 % de dégâts aux drones', fx: { droneDmg: 1.1 } },
      { t: 'PONTE RAPIDE', d: 'les drones tirent 25 % plus vite', fx: { droneRate: 1.25 } },
      { t: 'ALVÉOLE ADDITIONNELLE', d: '+1 drone (7 au total)', fx: { droneBonus: 1 } },
      { t: "DRONES D'ACIER", d: '+25 % de dégâts aux drones', fx: { droneDmg: 1.25 } },
      { t: "ESSAIM VIF", d: 'les drones tirent 50 % plus vite', fx: { droneRate: 1.5 } },
      { t: 'RUCHERIE', d: '+2 drones (8 au total)', fx: { droneBonus: 2 } },
      { t: "ALVÉOLE D'OR", d: '+40 % de dégâts aux drones', fx: { droneDmg: 1.4 } },
      { t: 'REINE', d: "l'assaut frappe ×3 au lieu de ×2", fx: { droneAssault: 3 } },
      { t: 'AILE SUPRÊME', d: '+3 drones (9 au total)', fx: { droneBonus: 3 } },
      { t: 'RUCHE MAÎTRESSE', d: '+60 % de drones, ponte double', fx: { droneDmg: 1.6, droneRate: 2 } },
    ] },

  // LE DÉMOLISSEUR — projectiles explosifs (patron ÉTOILE, violet) : 1 GROS
  // OBUS LENT toutes les 0,6 s (il PULSE en vol). Son geste : DÉTONATION AU
  // RELÂCHEMENT — tous les obus en vol éclatent ENSEMBLE en 8 éclats + une
  // explosion de zone (60 px) ; un obus qui touche un ennemi avant explose
  // simplement (petite zone). Le joueur RYTHME : tenir pour lancer, lâcher
  // pour faire sauter. Inspiration : Worms, Missile Command, Bomberman.
  demolisseur: { name: 'LE DÉMOLISSEUR', price: 150, shape: 'etoile', patron: 'spi',
    gun: 'obus',
    trait: "Un obus lent qui pulse, puis tout explose.", // X15a : ≤ 10 mots
    blurb: 'Un obus qui pulse, puis tout explose.', // U3b : carte-titre (maquette)
    gesture: { name: 'DÉTONATION AU RELÂCHEMENT', short: "Relâche : tout explose ensemble", desc: "relâcher : tous les obus en vol éclatent ensemble (8 éclats + zone 60 px) ; à l'impact, petite zone." }, // X15a : ≤ 6 mots
    dmg: 3.0, // X14d STAND : f = 2 — moyen/single ×1,23 (plafond +1,6 %) contre nu/single
              // qui OSCILLE ×0,73…×0,78 (bruit rAF ±2 % sur les gros impacts) : la fenêtre
              // A↔C mesure −0,3 % — ELLE EST VIDE : 3.0 tient le milieu des deux lectures.
              // (X14c2 : banc vague-10 saturé — LE STAND, déterministe, tranche.)
    mast: [
      { t: 'OBUS LOURDS', d: '+8 % de dégâts', dmg: 0.08 },
      { t: 'CHARGE CREUSE', d: 'détonation : zone 72 px', fx: { detoR: 72 } },
      { t: 'OBUS LOURDS II', d: '+8 % de dégâts', dmg: 0.08 },
      { t: 'MITRAILLE', d: '10 éclats à la détonation', fx: { shards: 10 } },
      { t: 'MÈCHE RAPIDE', d: "un obus toutes les 0,5 s", fx: { obusT: 0.5 } },
      { t: "POUDRE ÉCLAIRANTE", d: "+30 % de dégâts de zone", fx: { blastDmg: 1.3 } },
      { t: 'OBUS LOURDS III', d: '+10 % de dégâts', dmg: 0.1 },
      { t: 'ZONE DANGEREUSE', d: 'détonation : zone 84 px', fx: { detoR: 84 } },
      { t: 'MITRAILLE LOURDE', d: '14 éclats à la détonation', fx: { shards: 14 } },
      { t: 'GRAND DÉMOLISSEUR', d: '+12 % de dégâts, obus 0,42 s, zone 90 px', dmg: 0.12, fx: { obusT: 0.42, detoR: 90 } }, // X16c : le plafond des détonations
    ] },
};

// L'ordre du MENU = l'ÉCHELLE des six vaisseaux (la référence d'abord, puis
// les cinq gestes). La table s'ÉTICHE DE SON id (le reste lit `v.id`).
export const SHIP_IDS = ['fleche', 'traqueur', 'ricochet', 'belier', 'essaim', 'demolisseur'];
for (const id of SHIP_IDS) VAISSEAUX[id].id = id;

// ——— X24 (v0.39.0) : UN ULTIME PAR VAISSEAU ————————————————————————————————
// L'APPEL D'ESCADRILLE (X23) devient L'ULTIME DU VAISSEAU : on garde LA Jauge
// (RAID_CHARGE_T), le DOUBLE CLIC, le bouton HUD, la touche E et LE BUDGET
// raidLump() — mais chaque vaisseau le dépense À SA FAÇON (moteur : main.js,
// raidLaunch/raidTick/drawRaid). Table DATA-DRIVEN : { nom, phrase ≤ 6 mots,
// couleur } — le bouton HUD prend LE NOM et LA COULEUR ; l'écran de titre affiche
// « Ultime : <nom> — <phrase> ». Les phrases disent l'ULTIME, pas la fiche.
export const ULTIMES = {
  fleche:      { nom: 'ESCADRILLE', phrase: "Ils arrivent toujours par le bas.", color: '#e8f0ff' },
  traqueur:    { nom: 'RAYON',      phrase: "Une colonne qui suit ta ligne.", color: '#ff5d6c' },
  ricochet:    { nom: 'ORBE GÉANTE', phrase: "L'orbe rebondit et dévore tout.", color: '#6db9ff' },
  belier:      { nom: 'NOVA',       phrase: "Deux vagues de feu.", color: '#ff9f43' },
  essaim:      { nom: 'NUÉE',       phrase: "Six drones, zéro repos.", color: '#39e0d0' },
  demolisseur: { nom: 'BOMBE',      phrase: "Vise, puis tout saute.", color: '#c77dff' },
};

// ——— X16d (v0.31.0) : LES ÉVOLUTIONS DE PROJECTILES —————————————————————————
// RÈGLE (S3 — validée par le joueur) : à la 3ᵉ PRISE d'une carte (draft puis
// forge), l'évolution LIÉE DE CE vaisseau se déclenche TOUT SEULE — plus de
// ligne « ÉVOLUTION » à choisir, plus d'écran : annonce « ÉVOLUTION : <nom> »,
// flash doré, et le tir est TRANSFORMÉ jusqu'à la fin de la partie. UNE SEULE
// évolution par run : la première atteinte (les autres ne la remplacent pas).
// Table DATA-DRIVEN : { ship, carte, nom, phrase, gun } (+ id pour le banc
// `evo=<nom>` et les rapports). Les ids de cartes sont ceux de cards.js
// (cadence · multitir · eclair · gel · puissance · stase · deto). main.js lit
// cette table (noteCardTake, build, démo du titre) ; player.shoot et la boucle
// de main.js branchent sur `id`.
// X16i : « CHACUNE EST UN VRAI PIC DE PUISSANCE » — les PHRASES disent ce que
// le tir FAIT MAINTENANT ; `carte` est lue par cards.js (evoRenfort : la carte
// d'origine reprise renforce l'évolution de +15 % par exemplaire).
export const EVOLUTIONS = [
  { id: 'laser', ship: 'fleche', carte: 'cadence', gun: 'salve', nom: 'LASER',
    phrase: "Rayon épais qui traverse tout — il suit la cible (proie d'abord, puis sur tout l'écran) et le surrégime l'élargit 26 → 52 px en le blanchissant au plafond." },
  { id: 'aiguilles', ship: 'fleche', carte: 'multitir', gun: 'salve', nom: "ÉVENTAIL D'AIGUILLES",
    phrase: 'Neuf aiguilles fines sur ±35°, chacune perce un ennemi.' },
  { id: 'nuage', ship: 'traqueur', carte: 'multitir', gun: 'missile', nom: 'NUÉE DE MICRO-MISSILES',
    phrase: 'Huit micro-missiles par salve — la cible les attire tous.' },
  { id: 'misis', ship: 'traqueur', carte: 'eclair', gun: 'missile', nom: 'MISSILES ÉLECTRIQUES',
    phrase: "À l'impact, un éclair saute sur trois ennemis proches." },
  { id: 'eclairs', ship: 'ricochet', carte: 'eclair', gun: 'bille', nom: 'ÉCLAIRS',
    phrase: "La bille devient un arc qui saute d'ennemi en ennemi." },
  { id: 'glace', ship: 'ricochet', carte: 'gel', gun: 'bille', nom: 'GLACE',
    phrase: "Billes de glace lourdes : elles gèlent, puis se brisent en éclats." },
  { id: 'flammes', ship: 'belier', carte: 'puissance', gun: 'rafale', nom: 'LANCE-FLAMMES',
    phrase: 'Flamme continue en cône — la charge au relâcher reste.' },
  { id: 'ondeb', ship: 'belier', carte: 'stase', gun: 'rafale', nom: 'ONDE DE CHOC',
    phrase: "La rafale devient une onde de choc qui traverse et fige 0,4 s." },
  { id: 'dronel', ship: 'essaim', carte: 'cadence', gun: 'essaim', nom: 'DRONES LASER',
    phrase: 'En assaut, les drones tirent des rayons au lieu de foncer.' },
  { id: 'drono', ship: 'essaim', carte: 'deto', gun: 'essaim', nom: 'DRONES KAMIKAZES',
    phrase: 'Un drone qui touche explose, puis se reconstruit en 1,2 s.' },
  { id: 'onded', ship: 'demolisseur', carte: 'stase', gun: 'obus', nom: 'ONDE DE CHOC',
    phrase: "La détonation devient une onde lourde qui fige 1 s — le cœur mord ×2." },
  { id: 'cryo', ship: 'demolisseur', carte: 'gel', gun: 'obus', nom: 'BOMBE CRYO',
    phrase: 'Chaque explosion géante gèle la zone 3 s — +25 % de dégâts dessus.' },
];

/** Les évolutions OFFERTES par un vaisseau (démo de l'écran-titre, X16d). */
export function evolutionsOf(shipId) {
  return EVOLUTIONS.filter((e) => e.ship === shipId);
}

// ——— LA MAÎTRISE (1-10) : CE QUI GARDE LE CHANTIER UTILE APRÈS TOUT DÉBLOQUÉ
// Chaque classe possède un NIVEAU DE MAÎTRISE qui monte en jouant AVEC ELLE
// (les vagues atteintes s'y versent à la fin de chaque run). Chaque niveau
// débloque un bonus VISIBLE (table `mast` ci-dessus) — l'aperçu de carte
// affiche la barre et le prochain bonus. Coût FIXE : jamais adaptatif.
export const MASTERY_MAX = 10;

/** XP (vagues) Needed pour passer du niveau `l` au niveau suivant — table FIXE. */
export function mastNeed(l) { return 4 + 3 * l; }

/** Lit une maîtrise : { lvl (1..10), xp dans le niveau courant, frac 0..1 }. */
export function mastState(xp) {
  let l = 1, x = Math.max(0, xp ?? 0);
  while (l < MASTERY_MAX && x >= mastNeed(l)) { x -= mastNeed(l); l++; }
  return { lvl: l, xp: x, frac: l >= MASTERY_MAX ? 1 : x / mastNeed(l) };
}

// ——— LA TABLE mfx : LES DRAPEAUX MÉCANIQUES LUS EN COMBAT —————————————————
// Valeurs de BASE d'une classe NUVE (niveau 1) ; les niveaux de maîtrise
// FUSSENT dedans (computeLoadout). Objet recopié UNE FOIS par run : la boucle
// chaude ne fait que lire `ship.mfx.X` — zéro allocation.
export const MFX0 = {
  // ——— LA FLÈCHE : SURRÉGIME — maintenir SANS relâcher fait monter la
  // cadence jusqu'à ×surgeMax en surgeT secondes ; relâcher remet à ZÉRO.
  surgeT: 3,         // s pour atteindre le plafond (maîtrise : 2,4)
  surgeMax: 2.5,     // × cadence au plafond (maîtrise : ×3)
  // ——— LE TRAQUEUR : la CIBLE marquée mord markMul (×2 = +100 %) ; les
  // missiles sont GUIDÉS LENTS et ne vivent que missileLife secondes (X13f).
  markMul: 2,        // × dégâts des missiles sur la cible marquée
  missileLife: 2.5,  // s de vie des missiles (maîtrise : 3,2)
  missileN: 2,       // missiles par salve (maîtrise : 3)
  // ——— LE RICOCHET : bounceN rebonds (bords DE L'AIRE + d'ennemi en ennemi),
  // 70 % des dégâts par rebond (PRISME_DMG_W côté main.js). Parade : le
  // bouclier PLEIN tient paradeT s ; délai mini paradeCd entre deux parades
  // (sauf parade RÉUSSIE : immédiate — posée côté main.js).
  bounceN: 2,        // rebonds de base des billes (maîtrise : 3 puis 4)
  paradeT: 0.3,      // s du bouclier PLEIN à l'appui (maîtrise : 0,5)
  paradeCd: 0.8,     // s mini entre deux parades (maîtrise : 0,5)
  // ——— LE BÉLIER : aura de coque ×1 → ×3 dans auraR px ; la CHARGE au
  // relâchement parcourt chargeDist px vers le curseur (recharge chargeCd s) ;
  // maintenir arme les pistons en armT s — relâcher avant = RIEN.
  auraR: 160,        // px : la rafale S'ÉTEINT ici ; l'aura mord dedans
  auraDmg: 1,        // multiplicateur de l'AURA DE COQUE (maîtrise : ×1,5)
  chargeDist: 220,   // px de la ruée (maîtrise : 340)
  chargeCd: 2,       // s de recharge de la ruée
  armT: 1,           // s d'armement des pistons (maîtrise : 0,75)
  chargeOrbe: false, // maîtrise niv. 4 : la charge RENVOIE les orbes touchées
  ramMul: 1,         // multiplicateur de la morsure de la ruée (×2 mûr)
  // ——— LE PORTE-ESSAIM : droneDmg/droneRate portent les DRONES ; l'assaut
  // frappe droneAssault fois ; droneBonus ajoute des drones (plafond 12).
  droneDmg: 1,       // × dégâts des drones (maîtrise : ×1,6)
  droneRate: 1,      // × vitesse de ponte des drones (maîtrise : ×2)
  droneAssault: 2,   // × en formation d'assaut (maîtrise : ×3 — REINE)
  droneBonus: 0,     // drones OFFERTS par la maîtrise (plafond global : 12)
  // ——— LE DÉMOLISSEUR : un obus toutes les obusT s ; à l'IMPACT, petite zone
  // (blastR) ; à la DÉTONATION au relâchement : zone detoR px + shards éclats.
  obusT: 0.6,        // s entre deux obus (maîtrise : 0,42)
  blastR: 45,        // px : la PETITE zone de l'impact
  detoR: 60,         // px : la zone de la détonation (maîtrise : 90 — X16c plafond)
  shards: 8,         // éclats radiaux par obus détonné (maîtrise : 14)
  blastDmg: 1,       // multiplicateur des zones (maîtrise : ×1,3)
  // ——— ARB1 (v0.47.0) : LES CLAINES DE L'ARBRE PAR VAISSEAU — valeurs NEUTRES,
  // lues À UN ENDROIT chacune (l'arbre de arbre-vaisseaux.js les pose via
  // fx.mfx → fusionnées ICI APRÈS MFX0 par computeLoadout). Remplacent la
  // table des maîtrises (MORTES : plus de boucle v.mast dans computeLoadout).
  salveN: 0,         // FLÈCHE — plombs OFFERTS par salve (Salves I/II ; lu dans player.shoot)
  ailerB: 0,         // FLÈCHE — ailiers OFFERTS au lancement (Escadrille I ; special-case de computeLoadout)
  ailM: 1,           // FLÈCHE — × dégâts des ailiers (Escadrille II ; lu au lancement, ship.ailMul)
  beamS: 0,          // TRAQUEUR — s OFFERTES au rayon de l'ultime (Rayon I ; lu à beamT = BEAM_T + …)
  beamW: 1,          // TRAQUEUR — × largeur du rayon (Rayon II ; lu là où BEAM_W0/W1 posent w)
  eliteD: 1,         // TRAQUEUR — × dégâts contre les ÉLITES (Chasse I/II ; lu dans shotDmg)
  markW: 1,          // TRAQUEUR — × l'OUVERTURE du cône de marque (Verrouillage I ; lu dans markTarget)
  markN: 1,          // TRAQUEUR — cibles marquées (Verrouillage II = 2 ; lu dans markTarget/marked2)
  billeN: 1,         // RICOCHET — billes de base par salve (Billes II ; déjà lu dans player.shoot)
  billeS: 1,         // RICOCHET — × vitesse des billes (Billes I ; lu au spawn de la bille)
  bandM: 1,          // RICOCHET — × la morsure des rebonds (Bandes I/II ; lu au ricochet PRISME_DMG_W)
  slowP: 0,          // RICOCHET — gel AJOUTÉ par impact (Contrôle I/II ; e.addFrost dans shotDmg)
  orbR: 1,           // RICOCHET — × rayon de l'ORBE GÉANTE (Orbe I ; lu dans ultiOrbTick/Touch)
  orbT: 0,           // RICOCHET — s OFFERTES à l'orbe (Orbe II ; lu dans la vie de ultiOrbTick)
  novaD: 1,          // BÉLIER — × le pot de la NOVA (Nova I ; lu dans ultiNovaTick)
  novaW: 0,          // BÉLIER — fronts OFFERTS à la Nova (Nova II ; lu dans ultiNovaTick)
  nuD: 1,            // ESSAIM — × la part du pot de la NUÉE (Nuée I ; lu dans ultiSwarmTick)
  pollenR: 0,        // PORTE-ESSAIM — px d'ATTRACTION offerts par les drones (Pollen I ; lu dans l'aimant des capsules, main.js). O1 : l'ex-nectG (× l'or) est MORT — l'or n'existe plus
};

/** Construit le « loadout » d'une classe × SON ARBRE (ARB1 v0.47.0) :
 *  modificateurs de run (dmg/fire/speed) + la table mfx FUSIONNÉE. Alloué UNE
 *  FOIS par run (jamais en boucle chaude). `fx` = l'objet de arbreFx()
 *  (arbre-vaisseaux.js) — la boucle des MAÎTRISES (v.mast) est MORTE : ses
 *  bonus sont devenus les rangs de l'arbre du vaisseau. */
export function computeLoadout(id, fx) {
  const v = VAISSEAUX[id] ?? VAISSEAUX.fleche;
  const L = {
    dmg: v.dmg ?? 1, fire: v.fire ?? 1, speed: v.speed ?? 1, lives: v.lives ?? 0,
    arcHalf: v.arcHalf ?? DEFLECT.HALF, // le déflecteur PROPRE de la classe
    retMul: v.retMul ?? 1,              // morsure des orbes renvoyées (ORBE ×2)
    ailMul: v.ailMul ?? 1,              // dégâts des ailiers (RUCHE ×1,5)
    ailerB: v.ailerB ?? 0,              // ailiers OFFERTS au lancement (RUCHE +2)
    actCdMul: 1,                        // recharge de l'actif (maîtrise — morte)
  };
  L.mfx = Object.assign({}, MFX0); // la copie FIXE de ce run
  if (fx) {                           // ——— ARB1 : les EFFETS DE L'ARBRE DU VAISSEAU
    if (fx.navDmg) L.dmg *= fx.navDmg;   // multiplicateurs de dégâts (navDmg)
    if (fx.navFire) L.fire *= fx.navFire; // …de cadence (navFire)…
    if (fx.navSpeed) L.speed *= fx.navSpeed; // …et de vitesse (navSpeed)
    if (fx.grazeK) L.upGraze = fx.grazeK; // G2 : VITESSE (FLÈCHE) / ÉLAN (BÉLIER) — la zone de FRÔLEMENT des rangs I/II
    Object.assign(L.mfx, fx.mfx);        // les effets MÉCANIQUES — APRÈS MFX0
  }
  if (L.mfx.ailerB > L.ailerB) L.ailerB = L.mfx.ailerB; // ARB1 : ESCADRILLE — les ailes OFFERTES montent au-dessus du départ
  return L;
}

// ——— LE PACTE DE CHALEUR : la difficulté VOLONTAIRE (choix explicite) —————
// Chaque interrupteur allumé ajoute de la CHALEUR ; chaque point donne +20 %
// de ◆ (HEAT_PER_PT). Les PV restent FIXES : la chaleur ne s'adapte JAMAIS au
// joueur — elle se choisit (table lue par le chantier et le banc `heat=N`).
export const CHALEUR = [
  { id: 'dense',     name: 'ESSAIM DENSE',   pts: 2, desc: "+25 % d'ennemis" },
  { id: 'elites',    name: 'ÉLITES PARTOUT', pts: 2, desc: 'élites deux fois plus fréquentes' },
  { id: 'bossrage',  name: 'BOSS ENRAGÉS',   pts: 2, desc: 'boss +30 % PV fixes' },
  { id: 'sansfilet', name: 'SANS FILET',     pts: 1, desc: 'pas de carte Soin proposée' },
  { id: 'verre',     name: 'VERRE',          pts: 2, desc: 'une vie de moins' },
  // X13e — trois lignes de plus : chaque contrainte PAIE sa récompense.
  { id: 'couloir',   name: 'COULOIR',        pts: 2, desc: 'couloirs de feu — le saut paie +30 % ◆' },
  { id: 'mines',     name: 'CHAMP DE MINES', pts: 2, desc: "2 bandes de mines par vague — le contact casse la série" },
  { id: 'ancre',     name: 'ANCRE',          pts: 1, desc: 'vitesse ×0,6 — +1 charge d\'esquive' },
];

export const HEAT_PER_PT = 0.2; // ◆ +20 % par point de chaleur

// L'ÉTAT DE RUN COURANT — muté par main.js (lancement / interrupteurs du
// chantier), lu côté combat : enemies.js (taille de vague, raretés) et boss.js
// (PV). Objet FIXE : aucune allocation, jamais recopié.
export const RUN_HEAT = { dense: false, elites: false, bossrage: false, sansfilet: false, verre: false,
  couloir: false, mines: false, ancre: false }; // X13e : les trois nouvelles contraintes

/** Chaleur TOTALE des interrupteurs actifs (0..9) — binding vivant importé. */
export let heatPts = 0;

/** Pose RUN_HEAT + heatPts depuis une map { idChaleur: bool }. Rend la chaleur. */
export function setHeatFromFlags(flags) {
  heatPts = 0;
  for (const c of CHALEUR) {
    const on = !!flags?.[c.id];
    RUN_HEAT[c.id] = on;
    if (on) heatPts += c.pts;
  }
  return heatPts;
}

// ——— LES FORMES : un chemin PAR vaisseau, centré sur l'origine (R ≈ 20 — la
// hitbox ne ment pas). Cœurs sombres + arêtes néon dans la couleur du PATRON
// (ou dans LA Sienne pour la FLÈCHE — blanc nacré), cœur blanc qui respire :
// même école que ships.js (double trait, zéro shadowBlur par frame). X14a2 :
// la coque de jeu est CUITE AU PREWARM (HULL_SPRITES) — le combat ne fait que
// bliter + la flamme et le cœur vivants (zéro path, zéro allocation).
const HULL_FILL = { dart: '#1d2740', triangle: '#2a1015', cercle: '#0d1c3a', carré: '#16290a', hexagone: '#0b2a26', etoile: '#2a1443' };

// ——— X14a3 : LE RENDU NÉON VECTORIEL COMMUN AUX SIX COQUES — remplissage
// sombre (la teinte du patron, ~#16122E), arête 2 px dans LA Sienne
// (neonStroke — double trait, zéro shadowBlur), liseré noir cuit DESSOUS
// pour se détacher du fond. Table data-driven des détails de MAÎTRISE : le
// palier 5 dore la coque (liseré), le 10 la couronne d'une AURA — les deux
// sprites sont CUITs au prewarm, blités en combat (canvas run +0).
const HULL_DARK = 'rgba(7,5,15,0.92)'; // le liseré noir (cuit sous le néon)
const GOLD = '#ffd76a';                // le liseré doré du palier 5
export const HULL_MASTERY = { trimAt: 5, auraAt: 10 };

/** Hexagone (path) — alvéoles de la ruche, drones et cibles de démo partagent
 *  LA forme. */
function hexPath(g, x, y, rx, ry) {
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    const px = x + Math.cos(a) * rx, py = y + Math.sin(a) * ry;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
}

/** Peint le chemin OUVERT d'une coque : liseré noir → remplissage sombre →
 *  arête néon 2 px. LE rendu commun des six vaisseaux (règle X14a3). */
function hullPaint(g, id, col) {
  g.strokeStyle = HULL_DARK; // …le noir se CUIT d'abord (±2,3 px hors du tracé)
  g.lineWidth = 4.6;
  g.stroke();
  g.fillStyle = HULL_FILL[VAISSEAUX[id]?.shape] ?? '#16122e';
  g.fill();                  // …le remplissage mange la moitié intérieure
  neonStroke(g, col);        // …puis l'arête couleur patron + son halo
}

/** LE chemin BRUT d'une coque (forme du patron à sa couleur), centré sur
 *  l'origine — SANS peinture ni flamme ni cœur. `wing` (0 replié · 1 ouvert)
 *  ne sert qu'à LA FLÈCHE : ses DEUX frames sont CUITES au prewarm. Le liseré
 *  doré de MAÎTRISE rejoue CE MÊME chemin (une silhouette, deux peintures). */
function hullShape(g, id, wing = 0) {
  const v = VAISSEAUX[id] ?? VAISSEAUX.fleche;
  if (v.shape === 'dart') { // LA FLÈCHE — fine pointe de flèche à 3 FACETTES,
    const w = wing > 0.5;   // deux ailerons REPLIÉS qui s'OUVRENT au surrégime
    g.beginPath();
    g.moveTo(0, -29);                        // la pointe — fine comme un plomb
    g.lineTo(6.5, 4);                        // facettes droites du biseau…
    g.lineTo(w ? 20 : 12.5, w ? 9 : 15);     // …l'aileron DROIT (ouvert/replié)
    g.lineTo(w ? 17 : 9.5, w ? 18 : 19);
    g.lineTo(4.5, 16);                        // la queue — le réacteur en V
    g.lineTo(-4.5, 16);
    g.lineTo(w ? -17 : -9.5, w ? 18 : 19);   // …l'aileron GAUCHE (miroir du point L473-474 — le -9.5 des DEUX branches était dégénéré : coque asymétrique en surrégime)
    g.lineTo(w ? -20 : -12.5, w ? 9 : 15);
    g.closePath();
  } else if (v.shape === 'triangle') { // LE TRAQUEUR — triangle ALLONGÉ façon
    g.beginPath();                          // raie/rapace : nez chercheur, bord
    g.moveTo(0, -27);                       // de fuite CREUX, ailes balayées…
    g.lineTo(5, -8);
    g.lineTo(17, 6);                        // bord d'attaque en balayage…
    g.lineTo(10.5, 12);                     // …pointe de l'aile DROITE
    g.lineTo(3.5, 8);
    g.lineTo(0, 12);                        // le CREUX de la queue (la raie)
    g.lineTo(-3.5, 8);
    g.lineTo(-10.5, 12);                    // …et de l'aile GAUCHE (miroir)
    g.lineTo(-17, 6);
    g.lineTo(-5, -8);
    g.closePath();
  } else if (v.shape === 'cercle') { // LE RICOCHET — le disque central (son
    g.beginPath();                          // anneau articulé VIT, hullLive)
    g.arc(0, 0, 13.5, 0, Math.PI * 2);
  } else if (v.shape === 'carré') { // LE BÉLIER — le bloc TRAPU : la PROUE en
    g.beginPath();                          // coin d'acier à double plaque…
    g.moveTo(-14, -8); g.lineTo(0, -21); g.lineTo(14, -8);   // …le coin (avant)
    g.lineTo(13.5, 16); g.lineTo(-13.5, 16);                 // …le bloc trapu
    g.closePath();
  } else if (v.shape === 'hexagone') { // LE PORTE-ESSAIM — la ruche hexagonale
    g.beginPath();                          // PLATE : six alvéoles CUITES autour
    for (let i = 0; i < 6; i++) {           // du cœur (elles s'ÉTEIGNENT quand
      const a = (Math.PI / 3) * i - Math.PI / 2; // leur drone est dehors —
      const px = Math.cos(a) * 19;          // hullLive les rallume)
      const py = Math.sin(a) * 17.5 + 1;         // hexagone légèrement aplati
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
  } else { // LE DÉMOLISSEUR — l'étoile à 5 branches ASYMÉTRIQUE : la branche
    const A0 = -Math.PI / 2;                // avant = VISEUR (entaille en V), les
    g.beginPath();                          // deux branches arrière = TUBES DE
    for (let k = 0; k < 5; k++) {           // LANCEMENT (bouches sombres), le
      const aOut = A0 + (k * Math.PI * 2) / 5; // reste = des pointes.
      const aIn = aOut + Math.PI / 5;       // le creux ENTRE deux branches
      const R = k === 0 ? 26 : (k === 2 || k === 3) ? 19 : 17.5; // avant·tubes·épines
      const Rin = k === 0 ? 9.5 : 8.2;      // le viseur est FIN (pas de tube)
      if (k === 0) g.moveTo(Math.cos(aOut) * R, Math.sin(aOut) * R);
      else g.lineTo(Math.cos(aOut) * R, Math.sin(aOut) * R);
      g.lineTo(Math.cos(aIn) * Rin, Math.sin(aIn) * Rin);
    }
    g.closePath();
  }
}

/** LE chemin d'une coque PEINTE (forme → peinture néon → détails fixes) —
 *  cuit au prewarm ; en combat le blit remplace tout sauf flamme, cœur et
 *  hullLive. Les détails sont FINS et SANS halo (l'école de la gravure). */
function hullPath(g, id, col, wing = 0) {
  const v = VAISSEAUX[id] ?? VAISSEAUX.fleche;
  hullShape(g, id, wing);
  hullPaint(g, id, col);
  const ga = g.globalAlpha;
  g.strokeStyle = col;
  g.lineCap = 'round';
  if (v.shape === 'dart') { // LA FLÈCHE — les 3 FACETTES + LE RÉACTEUR EN V
    const w = wing > 0.5;
    g.lineWidth = 1;
    g.globalAlpha = ga * 0.5;
    g.beginPath();
    g.moveTo(0, -26); g.lineTo(0, 13);                    // la arête du biseau
    g.moveTo(0, -26); g.lineTo(w ? 5.5 : 4.5, 5);         // les facettes…
    g.moveTo(0, -26); g.lineTo(w ? -5.5 : -4.5, 5);
    g.stroke();
    g.globalAlpha = ga * 0.8; // LE RÉACTEUR EN V — la buse d'où jaillit la flamme
    g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(-5, 8); g.lineTo(0, 16.5); g.lineTo(5, 8); g.stroke();
  } else if (v.shape === 'triangle') { // LE TRAQUEUR — quille + RAILS cuits…
    g.lineWidth = 1.2;
    g.globalAlpha = ga * 0.5;
    g.beginPath(); g.moveTo(0, -23); g.lineTo(0, 9); g.stroke(); // la quille…
    g.globalAlpha = ga * 0.85; // …les DEUX RAILS lance-missiles (ils LUISENT
    g.lineWidth = 2.2;         // quand un missile part — hullLive)
    g.beginPath();
    g.moveTo(7.5, -3); g.lineTo(14.5, 5.5);
    g.moveTo(-7.5, -3); g.lineTo(-14.5, 5.5);
    g.stroke();
    g.globalAlpha = ga;        // LA SOCKET de l'ŒIL-capteur (l'iris VIT)
    g.fillStyle = '#140609';
    g.beginPath(); g.arc(0, -7, 4.4, 0, Math.PI * 2); g.fill();
    g.lineWidth = 1.1;
    g.globalAlpha = ga * 0.9;
    g.beginPath(); g.arc(0, -7, 4.4, 0, Math.PI * 2); g.stroke();
  } else if (v.shape === 'cercle') { // LE RICOCHET — gravure + 3 MOYEUx
    g.lineWidth = 1.1;                      // d'ancrage des segments de l'anneau
    g.globalAlpha = ga * 0.45;
    g.beginPath(); g.arc(0, 0, 7, 0, Math.PI * 2); g.stroke(); // la gravure…
    g.globalAlpha = ga * 0.8;               // …les MOYEUx (l'anneau TORNE par-dessus
    g.lineWidth = 2;                        // en combat — hullLive)
    for (let k = 0; k < 3; k++) {
      const a = (Math.PI * 2 / 3) * k - Math.PI / 2;
      g.beginPath();
      g.moveTo(Math.cos(a) * 13.5, Math.sin(a) * 13.5);
      g.lineTo(Math.cos(a) * 16.8, Math.sin(a) * 16.8);
      g.stroke();
    }
  } else if (v.shape === 'carré') { // LE BÉLIER — LA DOUBLE PLAQUE du coin…
    g.lineWidth = 1.6;
    g.globalAlpha = ga * 0.85;
    g.beginPath();                          // …deux chevrons d'acier…
    g.moveTo(-10.5, -6); g.lineTo(0, -16); g.lineTo(10.5, -6);
    g.moveTo(-8, 2.5); g.lineTo(0, -5.5); g.lineTo(8, 2.5);
    g.stroke();
    g.lineWidth = 1.8;                      // …les DEUX LOGEMENTS de pistons
    g.strokeRect(-19.5, -4, 6, 15);         // (les têtes RECULENT puis frappent
    g.strokeRect(13.5, -4, 6, 15);          // — hullLive) + la gravure du bloc
    g.globalAlpha = ga * 0.35;
    g.lineWidth = 1.2;
    g.strokeRect(-7, 3.5, 14, 9);
  } else if (v.shape === 'hexagone') { // LE PORTE-ESSAIM — les 6 ALVÉOLES cuites
    g.lineWidth = 1.3;                      // (autour du cœur) — leur LUMIÈRE
    g.globalAlpha = ga * 0.7;               // vit dans hullLive (état du geste)
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2 + Math.PI / 6;
      hexPath(g, Math.cos(a) * 10.8, Math.sin(a) * 10 + 1, 3.7, 3.5);
      g.stroke();
    }
  } else { // LE DÉMOLISSEUR — l'entaille du VISEUR + les bouches des TUBES
    g.lineWidth = 1.4;
    g.globalAlpha = ga * 0.9;
    const A0 = -Math.PI / 2;
    g.beginPath();                          // l'entaille en V de la branche…
    g.moveTo(-3, -16.5); g.lineTo(0, -21); g.lineTo(3, -16.5); // avant (viseur)
    g.stroke();
    for (const k of [2, 3]) {               // les bouches SOMBRER des DEUX tubes…
      const a = A0 + (k * Math.PI * 2) / 5; // …de lancement arrière
      const x = Math.cos(a) * 14.5, y = Math.sin(a) * 14.5;
      g.fillStyle = '#0d0618';
      g.beginPath(); g.arc(x, y, 3.4, 0, Math.PI * 2); g.fill();
      g.globalAlpha = ga * 0.65;
      g.beginPath(); g.arc(x, y, 3.4, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = ga * 0.9;
    }
  }
  g.globalAlpha = ga;
  g.lineCap = 'butt';
}

/** Coque + flamme + cœur ANIMÉS (t) — sert à la CUISSON des aperçus et des
 *  sprites de coque (prewarm). En combat : drawShipHull blit le sprite cuit. */
export function drawVaisseauHull(ctx, id, t = 0) {
  const v = VAISSEAUX[id] ?? VAISSEAUX.fleche;
  const col = hullColor(v, '');

  // Flamme du moteur — LE juice de la flotte (même vacillement, ships.js).
  const f = 7 + Math.sin(t * 42) * 3;
  ctx.fillStyle = 'rgba(255, 179, 71, 0.85)';
  ctx.beginPath();
  ctx.moveTo(-4, 12); ctx.lineTo(0, 13 + f); ctx.lineTo(4, 12);
  ctx.closePath();
  ctx.fill();

  hullPath(ctx, id, col);

  // Le cœur blanc qui respire — la signature de la flotte.
  ctx.fillStyle = '#eafffb';
  ctx.beginPath();
  ctx.arc(0, 0, 2.6 + Math.sin(t * 5) * 0.7, 0, Math.PI * 2);
  ctx.fill();
}

/** LA couleur d'un vaisseau : celle de son patron — sauf la FLÈCHE (caméléon)
 *  qui prend `v.color` tant qu'aucun patron dominant ne la teinte (tintId).
 *  EXPORTÉE : main.js la lit pour gunCol et les cartes (règle d'or 2). */
export function hullColor(v, tintId) {
  if (!v.patron && tintId && PATRONS[tintId]) return PATRONS[tintId].couleur;
  return v.patron ? PATRONS[v.patron].couleur : (v.color ?? '#e8f0ff');
}

// ——— X14a2 : LES SPRITES DE COQUE CUITS (prewarm) — un par vaisseau, PLUS
// les variantes « caméléon » de LA FLÈCHE (une par patron dominant — son
// liseré se teinte dès le palier 2). Le combat ne fait que des drawImage.
const HULL_SW = 76, HULL_SH = 84; // gabarit logique (×2 interne : net sur Retina)
export { HULL_SH };               // X18b : eres.js en déduit la taille du sprite réaliste
const HULL_SPRITES = {};          // id → { '': canvas, <patron>: canvas }
                                  // (+ `<patron>·o` : ailerons OUVERTS, FLÈCHE)
const TRIM_SPR = {};              // id → canvas cuit : le liséré DORÉ (palier 5)
const AURA_SPR = {};              // id → { clé PATRON ('' ou pid) → { img, S } } : l'AURA (palier 10) — une variante par patron dominant, comme HULL_SPRITES

function bakeHullSprite(id, tintId, wing = 0) {
  const c = document.createElement('canvas');
  c.width = HULL_SW * 2; c.height = HULL_SH * 2;
  const g = c.getContext('2d');
  g.scale(2, 2);
  g.translate(HULL_SW / 2, HULL_SH / 2 - 2); // la pointe respire vers le haut
  hullPath(g, id, hullColor(VAISSEAUX[id], tintId), wing);
  return c;
}

/** X18b — LE GESTE EN COURS ? La variante d'état REMPLACE le sprite pendant
 *  l'action (le brief du game designer) : Flèche en surrégime ≥ 50 %, Bélier
 *  aux pistons armés, Ricochet en parade, Porte-essaim en assaut. */
function gestureOn(id, st) {
  if (!st) return false;
  if (id === 'fleche') return (st.surge ?? 0) >= 0.5; // le SURRÉGIME ouvre les ailerons
  if (id === 'belier') return st.armT > 0;            // les PISTONS sont armés
  if (id === 'ricochet') return st.actT > 0;          // la PARADE tient sa fenêtre
  if (id === 'essaim') {                              // l'ASSAUT : un drone est DEHORS
    const dr = st.drones;
    if (dr) for (let i = 0; i < dr.length; i++) if (dr[i].out > 0.5) return true;
  }
  return false;
}

/** Blit de la coque CRITE d'un vaisseau + flamme, cœur et détail D'ACTION
 *  VIVANTS (le seul dessin par frame du combat : arcs et rects, zéro canvas).
 *  `st` = le vaisseau (champs optionnels : surge, marked, railT, armT, actT,
 *  dash, drones, obusN, mastLvl…) — absent à la cuisson des aperçus. */
export function drawShipHull(ctx, id, tintId = '', t = 0, st = null) {
  const v = VAISSEAUX[id] ?? VAISSEAUX.fleche;
  const map = HULL_SPRITES[id] ?? HULL_SPRITES.fleche;
  // X14a3 — LA FLÈCHE OUVRE ses ailerons au surrégime : sa seconde frame est
  // CRITE (deux frames cuites — le combat ne fait que choisir la bonne).
  const wingOpen = st && v.tinted && (st.surge ?? 0) > 0.35;
  const key = tintId || '';
  const spr = (wingOpen && map[key + '·o']) || map[key] || map[''];
  // Flamme du moteur (le juice) — DESSINÉE LA PREMIÈRE : elle SORT DERRIÈRE la
  // coque comme à la cuisson (drawVaisseauHull : flamme → path → cœur). Posée
  // APRÈS les blit, elle chevauchait la queue au lieu d'en sortir.
  const f = 7 + Math.sin(t * 42) * 3;
  ctx.fillStyle = 'rgba(255, 179, 71, 0.85)';
  ctx.beginPath();
  ctx.moveTo(-4, 12); ctx.lineTo(0, 13 + f); ctx.lineTo(4, 12);
  ctx.closePath();
  ctx.fill();
  // MAÎTRISE (HULL_MASTERY — table data-driven) : l'AURA du palier 10 respire
  // SOUS la coque ; le liséré DORÉ du palier 5 se pose DESSUS.
  const lvl = st?.mastLvl ?? 0;
  if (lvl >= HULL_MASTERY.auraAt) {
    const amap = AURA_SPR[id];
    const a = amap && (amap[key] ?? amap['']); // X29 : la VARIANTE DU PATRON dominant — l'aura suit la coque caméléon
    if (a) {
      ctx.globalAlpha = 0.3 + 0.14 * Math.sin(t * 3);
      ctx.drawImage(a.img, -a.S / 2, -a.S / 2 + 2, a.S, a.S);
      ctx.globalAlpha = 1;
    }
  }

  // ——— X18B : LE VAISSEAU RÉALISTE (les vagues 9-40 d'un cycle) —————————
  // L'image CUITTE de la vague remplace le néon — son halo doux est cuit
  // dedans (lisibilité). La VARIANTE DU GESTE la remplace à son tour pendant
  // l'action. Le néon parle quand le pool n'est pas prêt (jamais d'écran vide) ;
  // les 2 premières secondes de la vague 9 CROSSFADent le néon sous l'image.
  const ep = ereShip('joueur-' + id);
  const gp = ep && gestureOn(id, st) ? ereGest(id) : null;
  const cover = gp ?? ep; // ce qui REMPLACE le néon (null en ère 1)
  const m = cover ? ereFadeMix() : 1;

  if (cover && m >= 1) { // RÉALISTE SEUL — un drawImage, zéro path
    const h2 = cover.S / 2;
    ctx.drawImage(cover.n, -h2, -h2 + 2, cover.S, cover.S);
  } else {
    if (spr) ctx.drawImage(spr, -HULL_SW / 2, -HULL_SH / 2 + 2, HULL_SW, HULL_SH);
    if (cover && m > 0.01) { // D1 — FONDU ENCHAÎNÉ (6 s) : l'ANCIEN sprite
      // (oldPool) s'efface sous alpha 1 − m, le NOUVEAU apparaît sous alpha m ;
      // sans ancien (première entrée d'une ère), l'image naît DESSUS le néon
      // (école X18b).
      const ga0 = ctx.globalAlpha;
      const eo = m < 1 ? (gp ? ereGestOld(id) : ereShipOld('joueur-' + id)) : null;
      if (eo) { // ANCIEN → NOUVEAU : alpha 1 − m puis m
        ctx.globalAlpha = ga0 * (1 - m);
        const h2o = eo.S / 2;
        ctx.drawImage(eo.n, -h2o, -h2o + 2, eo.S, eo.S);
      }
      ctx.globalAlpha = ga0 * m;
      const h2 = cover.S / 2;
      ctx.drawImage(cover.n, -h2, -h2 + 2, cover.S, cover.S);
      ctx.globalAlpha = ga0;
    }
  }

  // X16j — LE RAMASSAGE SE LIT : au ramassage d'une capsule, la silhouette
  // BLANCHE CUITE du pool blanchit la coque pendant 0,3 s — PAR-DESSUS, plus
  // d'anneau ni de halo autour (l'icône vit dans la barre du haut).
  if (st && st.pickT > 0) {
    const pe = ereShip('joueur-' + id);
    if (pe && pe.wht) {
      const ga0 = ctx.globalAlpha;
      ctx.globalAlpha = ga0 * 0.55 * Math.min(1, st.pickT / 0.3);
      const h2t = pe.S / 2;
      ctx.drawImage(pe.wht, -h2t, -h2t + 2, pe.S, pe.S);
      ctx.globalAlpha = ga0;
    }
  }

  if (lvl >= HULL_MASTERY.trimAt) {
    const tr = TRIM_SPR[id];
    if (tr) ctx.drawImage(tr, -HULL_SW / 2, -HULL_SH / 2 + 2, HULL_SW, HULL_SH);
  }
  // Cœur blanc qui respire — posé SUR la coque, comme à la cuisson (la flamme
  // est passée au début : elle sort DERRIÈRE la queue).
  ctx.fillStyle = '#eafffb';
  ctx.beginPath();
  ctx.arc(0, 0, 2.6 + Math.sin(t * 5) * 0.7, 0, Math.PI * 2);
  ctx.fill();
  if (st) hullLive(ctx, id, st, t); // le détail qui MONTRE l'état de l'action
}

// ——— X14a3 : LE DÉTAIL QUI MONTRE L'ACTION —————————————————————————————
// Une forme maîtresse lisible à 48 px + UN détail fonctionnel par coque qui
// MONTRÉ l'action : l'iris du TRAQUEUR suit sa cible, l'anneau du RICOCHET
// se referme à la parade, les pistons du BÉLIER reculent avant la ruée, les
// alvéoles du PORTE-ESSAIM s'ÉTEIGNENT drone dehors, les gemmes du
// DÉMOLISSEUR comptent les obus en vol. arcs/rects/fills — zéro canvas,
// zéro allocation (« canvas run +0 » intact).

/** Les 5 gemmes du DÉMOLISSEUR — une brille par OBUS EN VOL (max affiché : 5). */
const GEM_POS = [[-6.8, -2], [6.8, -2], [-4.5, 7], [4.5, 7], [0, -12]];

function hullLive(g, id, st, t) {
  const ga0 = g.globalAlpha;
  if (id === 'fleche') { // le RÉACTEUR EN V luit de plus en plus au surrégime
    const s = st.surge ?? 0;
    if (s > 0.02) {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1.4;
      g.globalAlpha = ga0 * s * (0.5 + 0.5 * Math.sin(t * 14));
      g.beginPath(); g.moveTo(-4, 9.5); g.lineTo(0, 15.5); g.lineTo(4, 9.5); g.stroke();
      g.globalAlpha = ga0;
    }
  } else if (id === 'traqueur') { // L'ŒIL suit la CIBLE marquée ; les RAILS
    const mk = st.marked;         // luisent quand un missile part ; traînée…
    let a = -Math.PI / 2;         // …de fins filaments rouges derrière les ailes
    if (mk && !mk.dead) a = Math.atan2(mk.y - (st.y ?? 0), mk.x - (st.x ?? 0));
    const ix = Math.cos(a) * 1.7, iy = -7 + Math.sin(a) * 1.7;
    g.fillStyle = '#ff4d4d';     // l'IRIS rouge se tourne vers sa proie…
    g.beginPath(); g.arc(ix, iy, 2.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';     // …son reflet reste DEVANT (il VIT)
    g.beginPath(); g.arc(ix + Math.cos(a) * 0.7, iy + Math.sin(a) * 0.7, 0.9, 0, Math.PI * 2); g.fill();
    const rail = Math.min(1, (st.railT ?? 0) * 3);
    if (rail > 0.02) {           // les rails lance-missiles S'ALLUMENT
      g.strokeStyle = '#ff9a9a';
      g.lineWidth = 2.6;
      g.globalAlpha = ga0 * rail * 0.9;
      g.beginPath();
      g.moveTo(7.5, -3); g.lineTo(14.5, 5.5);
      g.moveTo(-7.5, -3); g.lineTo(-14.5, 5.5);
      g.stroke();
    }
    const o = Math.sin(t * 9) * 1.6; // la TRAÎNÉE : deux filaments qui fouettent
    g.strokeStyle = '#ff4d4d';
    g.lineWidth = 1;
    g.globalAlpha = ga0 * (0.26 + rail * 0.3);
    g.beginPath();
    g.moveTo(17, 6); g.lineTo(18.5 + o * 0.3, 14 + Math.abs(o));
    g.moveTo(-17, 6); g.lineTo(-18.5 - o * 0.3, 14 + Math.abs(o));
    g.stroke();
    g.globalAlpha = ga0;
  } else if (id === 'ricochet') { // l'ANNEAU à 3 segments TOURNE ; à la parade
    const parading = (st.actT ?? 0) > 0; // il SE REFERME en cercle plein + flash
    const spin = t * 0.9;
    const span = parading ? (Math.PI * 2) / 3 - 0.05 : 1.45; // rad/segment
    g.strokeStyle = '#2f7bff';
    g.lineWidth = 3;
    for (let k = 0; k < 3; k++) {
      const a0 = spin + (k * Math.PI * 2) / 3 - span / 2;
      g.globalAlpha = ga0 * (parading ? 1 : 0.85);
      g.beginPath(); g.arc(0, 0, 16.5, a0, a0 + span); g.stroke();
    }
    if (parading) {              // LE FLASH BLEU du bouclier PLEIN qui claque
      const f = Math.min(1, ((st.actT ?? 0) / (st.actDur || 0.3)) * 2);
      g.globalAlpha = ga0 * f * 0.9;
      g.strokeStyle = '#bfe0ff';
      g.lineWidth = 1.6;
      g.beginPath(); g.arc(0, 0, 20 + (1 - f) * 3, 0, Math.PI * 2); g.stroke();
    }
    g.globalAlpha = ga0;
  } else if (id === 'belier') { // les PISTONS reculent pendant l'armement…
    const arm = st.armT ?? 0;
    const dashing = !!st.dash?.on;
    const y = dashing ? -7 : -3 + arm * 5.5; // …puis FRAPPENT dans la ruée
    g.fillStyle = '#9fdf4a';     // l'acier vert du bélier
    for (const s of [-1, 1]) {   // …les DEUX têtes de piston
      g.globalAlpha = ga0 * (dashing ? 1 : 0.45 + arm * 0.55);
      g.fillRect(s * 16.25 - 2.4, y - 3, 4.8, 6);
    }
    if (dashing) {               // LES ÉTINCELLES VERTES du contact
      g.strokeStyle = '#b8ff5a';
      g.lineWidth = 1.4;
      g.globalAlpha = ga0 * (0.6 + 0.4 * Math.sin(t * 30));
      g.beginPath();
      g.moveTo(-5, -19); g.lineTo(-8, -24);
      g.moveTo(0, -22); g.lineTo(0, -27);
      g.moveTo(5, -19); g.lineTo(8, -24);
      g.stroke();
    }
    g.globalAlpha = ga0;
  } else if (id === 'essaim') { // les ALVÉOLES : RALLUMÉES = drone au nid…
    const D = st.drones, n = st.droneN ?? 0;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2 + Math.PI / 6;
      const x = Math.cos(a) * 10.8, y = Math.sin(a) * 10 + 1;
      const out = i < n && D?.[i]?.out ? 1 : 0;
      if (!out) {                // …ÉTEINTE = son drone frappe dehors. La
        g.globalAlpha = ga0 * (i < n ? 0.95 : 0.38); // lecture est IMMÉDIATE
        g.fillStyle = '#22d3c5';
        hexPath(g, x, y, 2.9, 2.7); g.fill();
        g.fillStyle = '#eafffb';
        g.beginPath(); g.arc(x, y, 0.9, 0, Math.PI * 2); g.fill();
      } else {
        g.globalAlpha = ga0 * 0.3;
        g.fillStyle = '#06120f';
        hexPath(g, x, y, 3.1, 2.9); g.fill();
      }
    }
    g.globalAlpha = ga0;
  } else if (id === 'demolisseur') { // LE COMPTEUR : une gemme brille par OBUS
    const n = Math.min(5, st.obusN ?? 0); // en vol — on VOIT combien va sauter
    for (let k = 0; k < 5; k++) {
      const gx = GEM_POS[k][0], gy = GEM_POS[k][1];
      const lit = k < n;
      g.globalAlpha = ga0 * (lit ? 1 : 0.35);
      g.fillStyle = lit ? '#c98cff' : '#241338';
      g.beginPath();             // la gemme = un losange qui CLOUT quand l'obus part
      g.moveTo(gx, gy - 2.6); g.lineTo(gx + 2, gy);
      g.lineTo(gx, gy + 2.6); g.lineTo(gx - 2, gy);
      g.closePath(); g.fill();
      if (lit) {
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(gx, gy, 0.85, 0, Math.PI * 2); g.fill();
      }
    }
    g.globalAlpha = ga0;
  }
}

/** L'INDICATEUR UNIQUE du geste — SOUS le vaisseau, au MÊME EMPLACEMENT pour
 *  les six (jauge de surrégime · cible marquée · délai de parade · pistons
 *  armés / ruée en recharge · assaut · obus en vol). Piste sombre + remplissage
 *  dans la couleur du vaisseau : deux fillRect, zéro allocation. */
export function drawGestureGauge(g, sh) {
  const v = VAISSEAUX[sh.hull] ?? VAISSEAUX.fleche;
  const col = hullColor(v, sh.hullTint ?? '');
  let frac = 0, hot = false;
  const cdMax = sh.actCdMax ?? 0;         // la recharge du geste (parade/ruée)
  const cdFrac = cdMax > 0 ? Math.min(1, 1 - (sh.actCd ?? 0) / cdMax) : 1;
  switch (sh.hull) {
    case 'fleche':                        // SURRÉGIME : la jauge de cadence
      frac = sh.surge ?? 0; hot = frac > 0.999; break;
    case 'traqueur':                      // CIBLE marquée : le verrou est PLEIN
      frac = sh.marked && !sh.marked.dead ? 1 : 0; hot = frac > 0; break;
    case 'ricochet':                      // PARADE : délai mini → prête
      frac = (sh.actT ?? 0) > 0 ? 1 : cdFrac; hot = (sh.actT ?? 0) > 0 || frac >= 1 && cdFrac >= 1; break;
    case 'belier':                        // PISTONS : armement → ruée → recharge
      if (sh.dash?.on) { frac = 1; hot = true; }
      else if ((sh.armT ?? 0) > 0) { frac = sh.armT; hot = frac >= 1; }
      else { frac = cdFrac; hot = frac >= 1; }
      break;
    case 'essaim': {                      // ASSAUT : pleine jauge tant que les
      let out = 0;                        // drones sont DEHORS (alvéoles éteintes)
      const D = sh.drones ?? [];
      for (let i = 0; i < (sh.droneN ?? 0); i++) if (D[i]?.out) out++;
      frac = out > 0 ? 1 : 0; hot = out === (sh.droneN ?? 0) && out > 0; break;
    }
    default:                              // DÉTONATION : les OBUS EN VOL (÷5)
      frac = Math.min(1, (sh.obusN ?? 0) / 5); hot = frac >= 1; break;
  }
  g.fillStyle = 'rgba(230,240,255,0.16)'; // la piste sombre — même place pour tous
  g.fillRect(-15, 34, 30, 3.2);
  if (frac > 0.02) {
    g.fillStyle = hot ? '#ffffff' : col;  // …le remplissage, blanc quand PRÊT
    g.fillRect(-15, 34, 30 * frac, 3.2);
  }
}

// ——— LE RÉTICULE DE LA CIBLE (TRAQUEUR) : croix rouge TOURNANTE, CRITE une
// fois — le combat ne fait que la poser et la faire tourner (transform).
const MARK_W = 46;
let markSprite = null;

/** Pose le réticule tournant sur la cible marquée (monde — translate seul). */
export function drawMark(ctx, x, y, t) {
  if (!markSprite || !ctx) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 1.7); // la CIBLE TOURNE : elle se lit même dans la mêlée
  ctx.drawImage(markSprite, -MARK_W / 2, -MARK_W / 2, MARK_W, MARK_W);
  ctx.restore();
}

// ——— LES DRONES DU PORTE-ESSAIM : petits hexagones à point de lumière, CUITs
// une fois — le combat ne fait que les bliter là où ils volent.
const DRONE_W = 16;
let droneSprite = null;

/** Blit de tous les drones VIVANTS d'un vaisseau (pool FIXE — ship.drones). */
export function drawDrones(ctx, sh) {
  if (!droneSprite) return;
  for (let i = 0; i < sh.droneN; i++) {
    const d = sh.drones[i];
    if (sh.spe === 'mere-porteuse' && i === 0) { // ARB7 MÈRE-PORTEUSE : LE GROS DRONE-VAISSEAU — ×2,6, IL SE LIT
      const S = DRONE_W * 2.6;
      ctx.drawImage(droneSprite, d.x - S / 2, d.y - S / 2, S, S);
      continue;
    }
    ctx.drawImage(droneSprite, d.x - DRONE_W / 2, d.y - DRONE_W / 2, DRONE_W, DRONE_W);
  }
  const T = sh.drT; // ARB5 REINE (Drones III) : les DRONES PONDUS — PLUS PETITS,
  if (T) for (let i = 0; i < T.length; i++) { // et leurs derniers instants
    const q = T[i];                          // S'EFFACENT (l'alpha tombe).
    if (q.t <= 0) continue;
    ctx.globalAlpha = q.t < 1.5 ? Math.max(0.25, q.t / 1.5) : 1;
    ctx.drawImage(droneSprite, q.x - DRONE_W * 0.4, q.y - DRONE_W * 0.4, DRONE_W * 0.8, DRONE_W * 0.8);
    ctx.globalAlpha = 1;
  }
}

// ——— APERÇUS DU CHANTIER : CUITs au prewarm, blités ensuite (convention A2).
// La carte ANIME par-dessus le sprite cuit (drawClassDemo) — le panneau ne
// fait que des drawImage + quelques traits de démo : « canvas run +0 » intact.
const PREVIEWS = {}; // id → canvas cuit (×2 interne : net sur Retina)

/** CUIT TOUT au chargement : les 6 aperçus du menu/chantier, les 6 coques de
 *  jeu (+ les variantes « caméléon » de LA FLÈCHE — une par patron dominant),
 *  le réticule de la CIBLE et les DRONES. (+ upload GPU via un brouillon
 *  unique.) Le combat ne fait plus QUE bliter — « canvas run +0 » intact. */
export function prewarmVaisseaux() {
  for (const id of SHIP_IDS) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 176; // ×2 interne pour la netteté Retina
    const g = c.getContext('2d');
    g.scale(2, 2);
    g.translate(32, 54); // centre visuel BAS : la démo animée vit au-dessus
    drawVaisseauHull(g, id, 0.35); // flamme figée MI-vacillement (sprite = sprite)
    PREVIEWS[id] = c;
  }
  // Les coques de COMBAT (sprites serrés) — la FLÈCHE est caméléon : une
  // variante par patron dominant (son liseré se teinte dès le palier 2)…
  for (const id of SHIP_IDS) {
    const map = (HULL_SPRITES[id] = {});
    map[''] = bakeHullSprite(id, '', 0);
    const v = VAISSEAUX[id];
    if (v.tinted) for (const pid of PATRON_ORDER) map[pid] = bakeHullSprite(id, pid, 0);
    if (v.tinted) { // …ET SES DEUX frames d'ailerons : le surrégime les OUVRE
      map['·o'] = bakeHullSprite(id, '', 1); // (repliée · ouverte — cuites ici)
      for (const pid of PATRON_ORDER) map[pid + '·o'] = bakeHullSprite(id, pid, 1);
    }
  }
  // X14a3 — LE LISERÉ DORÉ (maîtrise ≥ trimAt) et L'AURA (auraAt) : CUITES
  // ici, blitées en combat seulement quand la MAÎTRISE du run les porte.
  for (const id of SHIP_IDS) {
    const c = document.createElement('canvas');
    c.width = HULL_SW * 2; c.height = HULL_SH * 2;
    const g = c.getContext('2d');
    g.scale(2, 2);
    g.translate(HULL_SW / 2, HULL_SH / 2 - 2);
    hullShape(g, id, 0);                 // LA MÊME silhouette que la coque…
    g.strokeStyle = GOLD;                // …peinte en OR : le liseré du 5e palier
    g.lineJoin = 'round'; g.lineCap = 'round';
    const tg = g.globalAlpha;
    g.globalAlpha = tg * 0.35; g.lineWidth = 4.6; g.stroke(); // halo
    g.globalAlpha = tg * 0.95; g.lineWidth = 1.7; g.stroke(); // arête nette
    TRIM_SPR[id] = c;
    // X29 : L'AURA est CUIT PAR VARIANTE DE PATRON (comme HULL_SPRITES) —
    // la FLÈCHE caméléon dont la coque se teinte par patron dominant n'a plus
    // une aura blanc nacré figée toute la run.
    const bakeAura = (tint) => {
      const a = document.createElement('canvas'); // L'AURA du 10e palier —
      const S = 84;                        // radiale, dans la couleur du vaisseau
      a.width = a.height = S * 2;          // (×2 interne : nette sur Retina)
      const ag = a.getContext('2d');
      ag.scale(2, 2);
      const ac = hullColor(VAISSEAUX[id], tint); // LA couleur suit la variante
      const gr = ag.createRadialGradient(S / 2, S / 2, 8, S / 2, S / 2, S / 2);
      gr.addColorStop(0, `${ac}66`);
      gr.addColorStop(0.55, `${ac}2e`);
      gr.addColorStop(1, `${ac}00`);
      ag.fillStyle = gr;
      ag.fillRect(0, 0, S, S);
      return { img: a, S };
    };
    const amap = (AURA_SPR[id] = {});
    amap[''] = bakeAura('');
    if (VAISSEAUX[id].tinted) for (const pid of PATRON_ORDER) amap[pid] = bakeAura(pid);
  }
  // LE RÉTICULE DE LA CIBLE (TRAQUEUR) : cercle + 4 ticks, rouge tournant.
  {
    const c = document.createElement('canvas');
    c.width = c.height = MARK_W * 2;
    const g = c.getContext('2d');
    g.scale(2, 2);
    g.translate(MARK_W / 2, MARK_W / 2);
    const col = PATRONS.tri.couleur; // le rouge du TRIANGLE — la famille
    g.strokeStyle = col;
    g.lineWidth = 2;
    g.globalAlpha = 0.9;
    g.beginPath(); g.arc(0, 0, 15, 0, Math.PI * 2); g.stroke();
    for (let k = 0; k < 4; k++) { // les 4 ticks cardinal — la rotation SE VOIT
      const a = (Math.PI / 2) * k + Math.PI / 4;
      g.beginPath();
      g.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
      g.lineTo(Math.cos(a) * 23, Math.sin(a) * 23);
      g.stroke();
    }
    markSprite = c;
  }
  // LES DRONES (PORTE-ESSAIM) : hexagone cyan + point de lumière.
  {
    const c = document.createElement('canvas');
    c.width = c.height = DRONE_W * 2;
    const g = c.getContext('2d');
    g.scale(2, 2);
    g.translate(DRONE_W / 2, DRONE_W / 2);
    const col = PATRONS.hex.couleur;
    g.fillStyle = '#0b2a26';
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const px = Math.cos(a) * 6.5, py = Math.sin(a) * 6;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    neonStroke(g, col);
    g.fillStyle = '#eafffb'; // LE point de lumière : le drone VIT
    g.beginPath(); g.arc(0, 0, 1.8, 0, Math.PI * 2); g.fill();
    droneSprite = c;
  }
  const scratch = document.createElement('canvas'); // upload GPU : un seul brouillon
  scratch.width = scratch.height = 8;
  const sg = scratch.getContext('2d');
  for (const id of SHIP_IDS) {
    sg.drawImage(PREVIEWS[id], 0, 0, 8, 8);
    for (const k in HULL_SPRITES[id]) sg.drawImage(HULL_SPRITES[id][k], 0, 0, 8, 8);
    sg.drawImage(TRIM_SPR[id], 0, 0, 8, 8);       // X14a3 : liséré + aura cuits…
    for (const k in AURA_SPR[id]) sg.drawImage(AURA_SPR[id][k].img, 0, 0, 8, 8); // …et uploadés avec le reste (toutes les variantes d'aura)
  }
  sg.drawImage(markSprite, 0, 0, 8, 8);
  sg.drawImage(droneSprite, 0, 0, 8, 8);
}

/** Blit de l'aperçu cuit d'une classe (cartes du chantier — jamais un path). */
export function drawShipPreview(ctx, id) {
  const p = PREVIEWS[id];
  if (p) ctx.drawImage(p, 0, 0);
}

// ——— X14a2 : L'APERÇU ANIMÉ DE CHAQUE CARTE — SON CANON, SON GESTE.
// `g` est DÉJÀ traduit au centre de la coque (repère : −y = le haut). Des
// traits et des arcs, jamais de path cuit nécessaire (écran hors boucle
// chaude). Rien ne dépasse de l'emprise d'une carte (~±40 px au-dessus).
export function drawClassDemo(g, id, t = 0) {
  const v = VAISSEAUX[id] ?? VAISSEAUX.fleche;
  const col = hullColor(v, ''); // la couleur du vaisseau (FLÈCHE : blanc nacré)
  g.lineCap = 'round';
  const ga0 = g.globalAlpha;

  // X14a3 — LES TROIS CIBLES FACTICES de la démo : des alvéoles-cibles qui
  // CLIGNOTTENT au rythme du geste — le vaisseau TIRE PUIS FAIT SON ACTION
  // contre elles (la leçon se lit sans un mot). Elles vivent SOUS les traits
  // de la démo (les tirs passent par-dessus : c'est l'impact).
  {
    const TX = [-16, 0, 16], TY = [-42, -50, -42];
    for (let k = 0; k < 3; k++) {
      const hit = ((t * 1.25 + k * 0.37) % 1) < 0.14; // l'impact clignote
      g.strokeStyle = hit ? '#ffffff' : col;
      g.globalAlpha = ga0 * (hit ? 0.95 : 0.38);
      g.lineWidth = hit ? 2 : 1.3;
      hexPath(g, TX[k], TY[k], 4.6, 4.4);
      g.stroke();
      if (hit) { // l'alvéole ENCAISSÉE s'illumine du cœur blanc
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(TX[k], TY[k], 1.5, 0, Math.PI * 2); g.fill();
      }
    }
    g.globalAlpha = ga0;
  }

  if (id === 'fleche') { // SURRÉGIME : les verrous crachent DE PLUS EN PLUS VITE
    const p = (t % 3) / 3;                          // le cycle de montée (3 s)
    const hot = p > 0.45;                           // …le plafond ×2,5 SE VOIT
    const n = hot ? 5 : 3;
    g.strokeStyle = col;
    g.lineWidth = 2;
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * (hot ? 6 : 9);
      const ph = (t * (1 + p * 2.4) + k * 0.37) % 1; // chaque verrou part plus vite
      const y = -28 - ph * 24;
      g.globalAlpha = ga0 * (0.95 - ph * 0.75);
      g.beginPath(); g.moveTo(x, y + 8); g.lineTo(x, y); g.stroke();
    }
    g.globalAlpha = ga0; // la jaugETTE du surrégime sous la coque
    g.fillStyle = 'rgba(232, 240, 255, 0.3)';
    g.fillRect(-15, 26, 30, 3);
    g.fillStyle = col;
    g.fillRect(-15, 26, 30 * p, 3);
  } else if (id === 'traqueur') { // LA CIBLE : réticule qui tourne + missiles convergents
    g.save();
    g.translate(0, -34);
    g.rotate(t * 1.7);
    g.strokeStyle = col;
    g.lineWidth = 1.8;
    g.globalAlpha = ga0 * 0.95;
    g.beginPath(); g.arc(0, 0, 7, 0, Math.PI * 2); g.stroke();
    for (let k = 0; k < 4; k++) {
      const a = (Math.PI / 2) * k + Math.PI / 4;
      g.beginPath();
      g.moveTo(Math.cos(a) * 9, Math.sin(a) * 9);
      g.lineTo(Math.cos(a) * 12, Math.sin(a) * 12);
      g.stroke();
    }
    g.restore();
    for (let k = 0; k < 2; k++) { // deux missiles LENTS qui CONVERGENT vers elle
      const ph = (t * 0.8 + k * 0.5) % 1;
      const x = (k ? 10 : -10) * (1 - ph);
      const y = -8 - ph * 22;
      g.globalAlpha = ga0 * (1 - ph * 0.4);
      g.fillStyle = col;
      g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = ga0;
  } else if (id === 'belier') { // L'AURA DE COQUE pulse + la CHARGE qui emporte
    const p = (Math.sin(t * 2.4) + 1) / 2;
    g.strokeStyle = col;
    g.lineWidth = 1.6;
    g.globalAlpha = ga0 * (0.2 + p * 0.35);
    g.beginPath(); g.arc(0, -4, 23 + p * 3.5, 0, Math.PI * 2); g.stroke();
    const ph = (t % 2.4) / 2.4;
    if (ph < 0.55) { // le bélier MONTRE la ruée : un chevron qui s'envole
      const q = ph / 0.55;
      g.globalAlpha = ga0 * (1 - q) * 0.95;
      g.lineWidth = 2.4;
      const y = -30 - q * 16;
      g.beginPath(); g.moveTo(-5, y + 6); g.lineTo(0, y); g.lineTo(5, y + 6); g.stroke();
    }
    g.globalAlpha = ga0;
  } else if (id === 'ricochet') { // la PARADE : l'orbe ARRIVE, le bouclier la RENVOIE
    const ph = (t % 2) / 2;
    g.lineWidth = 2.4;
    if (ph < 0.5) { // l'orbe rouge descend vers la coque
      const q = ph / 0.5;
      g.strokeStyle = '#ff6a6a';
      g.fillStyle = '#ff6a6a';
      const y = -40 + q * 26;
      g.globalAlpha = ga0 * 0.95;
      g.beginPath(); g.arc(7, y, 3.2, 0, Math.PI * 2); g.fill();
    } else { // …le plomb DORÉ repart — le bouclier PLEIN claque puis se referme
      const q = (ph - 0.5) / 0.5;
      g.strokeStyle = '#ffd700';
      g.fillStyle = '#ffd700';
      const y = -14 - q * 26;
      g.globalAlpha = ga0 * (1 - q * 0.6);
      g.beginPath(); g.arc(-3 - q * 5, y, 3.2, 0, Math.PI * 2); g.fill();
      g.lineWidth = 1.8;
      const a0 = -Math.PI / 2 - 0.8 + q * 1.6; // l'arc BALAYE dans la couleur
      g.strokeStyle = col;
      g.globalAlpha = ga0 * (1 - q) * 0.9;
      g.beginPath(); g.arc(0, -4, 20, a0, a0 + 0.9); g.stroke();
    }
    g.globalAlpha = ga0;
  } else if (id === 'essaim') { // les DRONES orbitent, puis foncent en formation
    g.fillStyle = col;
    const assault = (t % 3) > 1.6; // un ASSAUAT toutes les 3 s : la leçon se lit
    for (let k = 0; k < 3; k++) {
      let x, y;
      if (assault) { // formation de flèche DEVANT le vaisseau
        const q = Math.min(1, ((t % 3) - 1.6) / 0.5);
        x = (k - 1) * 9 * q; y = -8 - 20 * q - Math.abs(k - 1) * 5 * (1 - q);
      } else { // …en orbite autour de la ruche
        const a = t * 1.6 + (k / 3) * Math.PI * 2;
        x = Math.cos(a) * 21; y = -6 + Math.sin(a) * 13;
      }
      g.globalAlpha = ga0 * 0.95;
      g.beginPath(); g.arc(x, y, 2.6, 0, Math.PI * 2); g.fill();
    }
    if (assault) { // la zone frappée CRÉE : un anneau qui mord ×2
      const q = ((t % 3) - 1.6) / 1.4;
      g.strokeStyle = col;
      g.lineWidth = 1.8;
      g.globalAlpha = ga0 * (1 - q) * 0.8;
      g.beginPath(); g.arc(0, -28, 5 + q * 10, 0, Math.PI * 2); g.stroke();
    }
    g.globalAlpha = ga0;
  } else { // demolisseur — l'OBUS LENT qui MONTE (il pulse), puis sa DÉTONATION
    const ph = (t % 2.2) / 2.2;
    g.strokeStyle = col;
    g.fillStyle = col;
    if (ph < 0.55) { // le LENT se lit : l'obus MET SON TEMPS — et PULSE en vol
      const q = ph / 0.55;
      const y = -24 - q * 12;
      const r = 3 + (Math.sin(t * 9) > 0 ? 1 : 0); // le PULSE de l'obus
      g.globalAlpha = ga0 * 0.95;
      g.beginPath(); g.rect(-r, y - r * 1.4, r * 2, r * 2.8); g.fill();
    } else { // …la DÉTONATION : la zone qui s'ouvre et s'éteint + ses ÉCLATS
      const q = (ph - 0.55) / 0.45;
      g.globalAlpha = ga0 * (1 - q) * 0.9;
      g.lineWidth = 2.2;
      g.beginPath(); g.arc(0, -38, 4 + q * 12, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = ga0 * (1 - q) * 0.5;
      g.beginPath(); g.arc(0, -38, (4 + q * 12) * 0.55, 0, Math.PI * 2); g.fill();
      g.globalAlpha = ga0 * (1 - q) * 0.85; // les 8 ÉCLATS radiaux
      g.lineWidth = 1.6;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const r0 = 6 + q * 14, r1 = r0 + 4;
        g.beginPath();
        g.moveTo(Math.cos(a) * r0, -38 + Math.sin(a) * r0);
        g.lineTo(Math.cos(a) * r1, -38 + Math.sin(a) * r1);
        g.stroke();
      }
    }
    g.globalAlpha = ga0;
  }
}
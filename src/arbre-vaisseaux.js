// ——— ARB1 (v0.47.0) : NIVEAUX DE VAISSEAU + ARBRE PAR VAISSEAU — LA TABLE ———
// Data-driven : AUCUN import de main.js (que des données et de petits calculs).
// Textes et valeurs sont ceux DU FICHIER DE CONCEPTION, à la lettre :
//   sprites-claude/arbre-vaisseaux.md — le game designer.
//
// MOTEUR : chaque vaisseau a SON arbre = 10 branches × 3 rangs (4 communes +
// 6 propres). Rang I : 1 pt — un bonus chiffré (apply ÉCRIT). Rang II : 2 pts
// — le même bonus, plus fort : les rangs se prennent DANS L'ORDRE et le rang II
// REMPLACE le rang I (la valeur posée = BASE MFX0/treeFx + VALEUR CUMULÉE de la
// conception — ex. « +1 missile · II : +1 missile » donne 3 puis 4 au-dessus de
// la base 2). Rang III : 3 pts — un effet NOUVÉAU nommé : son TEXTE existe,
// son apply ne fait RIEN pour l'instant (commentaire `// ARB3+`). Idem les
// SPÉCIALITÉS : entrées de données seules (ARB6-8), débloquées au niveau 5.
//
// CONVENTIONS DES EFFETS (brief ARB1 §3) — `fx` = l'objet renvoyé par arbreFx :
//   · clés treeFx EXISTANTES (arbre.js) : dmg, crit, goldM, ailF, bossM,
//     killC … + les DEUX clés de départ : vieB (NOUVELLE — +1 vie au départ,
//     lue là où les vies sont posées) et shield0 (+1 bouclier au départ).
//   · clés MFX0 EXISTANTES (vaisseaux.js) : fx.mfx.surgeT, markMul, missileLife,
//     missileN, bounceN, auraR, chargeCd … — fusionnées dans L.mfx APRÈS MFX0.
//   · NOUVELLES clés MFX0 (valeur NEUTRE ajoutée dans vaisseaux.js, lues à UN
//     endroit) : salveN · ailerB · ailM · beamS · beamW · eliteD · markW ·
//     markN · billeN · billeS · bandM · slowP · orbR · orbT · novaD · novaW ·
//     nuD · pollenR.
//   · multiplicateurs de loadout : navDmg / navFire / navSpeed → L.dmg /
//     L.fire / L.speed de computeLoadout.
// Les écritures ABSOLUES suivent l'école de arbre.js (fx.dmg = 1 + …) : un
// rang pris remplace le précédent, jamais de cumul accidentel.

// ——— LE NIVEAU DE VAISSEAU (1 → 30) : l'XP se gagne EN JOUANT —————————————
export const XP_PAR = { part: 5, vague: 3, boss: 12, station: 6 }; // T1c : +5 de PARTICIPATION (toute partie terminée) · +3/vague · +12/boss · +6/station — et +1/50 kills (runKills)
export const NIV_MAX = 30;

/** Niveau qui DÉBLOQUE les spécialités (conception — « aspect » du vaisseau). */
export const NIV_SPE = 5;

/** XP nécessaire pour passer du niveau `n` au suivant — table FIXE (6 + 2·n). */
export function xpNeed(n) { return 6 + 2 * n; }

/** Lit un niveau de vaisseau : { niv (1..30), xp dans le niveau courant,
 *  frac 0..1 } — même école que mastState() de vaisseaux.js. */
export function niveauDe(xp) {
  let l = 1, x = Math.max(0, xp ?? 0);
  while (l < NIV_MAX && x >= xpNeed(l)) { x -= xpNeed(l); l++; }
  return { niv: l, xp: x, frac: l >= NIV_MAX ? 1 : x / xpNeed(l) };
}

/** XP CUMULÉE pour ATTEINDRE le niveau `n` (migration — inverse de niveauDe). */
export function xpForNiv(n) { let s = 0; for (let k = 1; k < n; k++) s += xpNeed(k); return s; }

/** Points d'arbre MAX : 1 par niveau gagné + 1 par palier de RECORD (vague 10,
 *  20, 30 atteinte AVEC ce vaisseau) — 32 au niveau 30 record 30. */
export function pointsMax(niv, record) {
  const r = Math.max(0, Number(record) || 0);
  return (niv - 1) + (r >= 10 ? 1 : 0) + (r >= 20 ? 1 : 0) + (r >= 30 ? 1 : 0);
}

/** Points DÉPENSÉS par un arbre pris { idBranche: rang 0..3 } (1/3/6 pts). */
export function ptsDepenses(pris) {
  let s = 0;
  for (const k in pris ?? {}) { const r = Math.max(0, Math.min(3, Number(pris[k]) | 0)); s += r <= 0 ? 0 : [1, 3, 6][r - 1]; }
  return s;
}

// ——— L'OBJET fx NEUTRE (§3 du brief) : arbreFx part de zéro —————————————————
function fxNeutre() {
  return { dmg: 1, crit: 0, goldM: 1, ailF: 1, bossM: 1, killC: 0,
    vieB: 0, shield0: 0, navDmg: 1, navFire: 1, navSpeed: 1, mfx: {} };
}

// ——— LES 4 BRANCHES COMMUNES (les mêmes pour tous, valeurs identiques) ——————
export const BRANCHES_COMMUNES = [
  { id: 'canon', nom: 'CANON', rangs: [
    { cout: 1, court: "+8 % dégâts", texte: '+8 % dégâts', apply: (fx) => { fx.dmg = 1.08; } },
    { cout: 2, court: "+16 %", texte: '+16 %', apply: (fx) => { fx.dmg = 1.16; } },
    { cout: 3, court: "Coup de grâce", nom: 'Coup de grâce', texte: 'les ennemis sous 20 % de vie meurent au prochain tir.',
      apply: (fx) => { fx.k_grace = 1; } },                 // ARB3 : lu dans shotDmg (main.js)
  ] },
  { id: 'coque', nom: 'COQUE', rangs: [
    { cout: 1, court: "+1 vie", texte: '+1 vie', apply: (fx) => { fx.vieB = 1; } },
    { cout: 2, court: "Bouclier +1", texte: '+1 bouclier au départ', apply: (fx) => { fx.shield0 = 1; } },
    { cout: 3, court: "Seconde chance", nom: 'Seconde chance', texte: "la première mort de la partie rend 2 vies et fait exploser l'écran.",
      apply: (fx) => { fx.k_seconde = 1; } },               // ARB3 : lu dans loseLife (main.js)
  ] },
  { id: 'pouvoir', nom: 'POUVOIR', rangs: [
    { cout: 1, court: "Jauge +15 %", texte: "jauge d'ultime +15 % plus vite", apply: (fx) => { fx.ailF = 1.15; } },
    { cout: 2, court: "+30 %", texte: '+30 %', apply: (fx) => { fx.ailF = 1.3; } },
    { cout: 3, court: "Double appel", nom: 'Double appel', texte: "l'ultime peut être stocké deux fois.",
      apply: (fx) => { fx.k_double = 1; } },                // ARB3 : lu dans callRaid (main.js)
  ] },
  { id: 'fortune', nom: 'CHANCE', rangs: [                  // O1 : FORTUNE → CHANCE (l'or est MORT — l'id `fortune` est GARDÉ pour les sauvegardes)
    { cout: 1, court: "+5 % critique", texte: '+5 % de chance critique', apply: (fx) => { fx.crit += 0.05; } },
    { cout: 2, court: "+10 % · crit ×2,5", texte: 'critique +10 % et les critiques PORTÉS À ×2,5',
      apply: (fx) => { fx.crit += 0.05; fx.critD = 2.5; } }, // O1 : critD — porté dans cardStats.critM (main.js) ; remplace « +30 % d'or ». Rang II en cascade sur le rang I : +0.05 → total de conception +10 %.
    { cout: 3, court: "Jackpot", nom: 'Jackpot', texte: "chaque 40ᵉ ennemi tué lâche une capsule garantie (bombe, bouclier ou vie).",
      apply: (fx) => { fx.k_jackpot = 1; } },                // O1 : lu dans onEnemyKilled (main.js) — remplace INTÉRÊTS
  ] },
];

// ——— LES 6 BRANCHES PROPRES PAR VAISSEAU (rang III = effet original) ————————
export const BRANCHES_VAISSEAU = {

  // LA FLÈCHE (salves, surrégime, ultime Escadrille) — gun 'salve'.
  fleche: [
    { id: 'surregime', nom: 'SURRÉGIME', rangs: [
      { cout: 1, court: "Monte en 2,6 s", texte: 'monte en 2,6 s', apply: (fx) => { fx.mfx.surgeT = 2.6; } },      // MFX0 base 3 s
      { cout: 2, court: "Monte en 2,2 s", texte: 'en 2,2 s', apply: (fx) => { fx.mfx.surgeT = 2.2; } },
      { cout: 3, court: "Ne retombe pas", nom: 'Ne retombe pas', texte: "relâcher divise le surrégime par 2 au lieu de le remettre à zéro.",
        apply: (fx) => { fx.k_retombe = 1; } },             // ARB3 : lu au relâchement du tir (main.js)
    ] },
    { id: 'salves', nom: 'SALVES', rangs: [
      { cout: 1, court: "+1 projectile", texte: '+1 projectile à chaque tir', apply: (fx) => { fx.mfx.salveN = 1; } },      // NOUVELLE clé MFX0 (neutre 0)
      { cout: 2, court: "+1 tir", texte: '+1 tir', apply: (fx) => { fx.mfx.salveN = 2; } },
      { cout: 3, court: "Éventail", nom: 'Éventail', texte: "tes tirs s'ouvrent en éventail quand tu bouges, tout droits quand tu es immobile.",
        apply: (fx) => { fx.k_evantail = 1; } },            // ARB3 : lu dans player.shoot
    ] },
    { id: 'escadrille', nom: 'ESCADRILLE', rangs: [
      { cout: 1, court: "+1 ailier", texte: '+1 ailier', apply: (fx) => { fx.mfx.ailerB = 1; } },              // OFFERTS au lancement (computeLoadout)
      { cout: 2, court: "+40 % ailiers", texte: 'ailiers +40 % dégâts', apply: (fx) => { fx.mfx.ailM = 1.4; } },   // NOUVELLE clé — L.mfx.ailM lu au lancement
      { cout: 3, court: "Formation", nom: 'Formation', texte: "les ailiers restent 4 s en formation à tes côtés après le passage.",
        apply: (fx) => { fx.k_form = 1; } },                // ARB3 : lu dans raidTick (main.js)
    ] },
    { id: 'vitesse', nom: 'VITESSE', rangs: [
      { cout: 1, court: "+6 % vit. · frôl.", texte: '+6 % vitesse et +20 % de zone de frôlement (le frôlement remplit la jauge)', apply: (fx) => { fx.navSpeed = 1.06; fx.grazeK = 1.2; } }, // G2 : la vitesse sert À FRÔLER
      { cout: 2, court: "+12 % vit. · frôl.", texte: '+12 % vitesse et +40 % de zone de frôlement', apply: (fx) => { fx.navSpeed = 1.12; fx.grazeK = 1.4; } },
      { cout: 3, court: "Sillage", nom: 'Sillage', texte: "en déplacement rapide, tu laisses une traînée qui blesse.",
        apply: (fx) => { fx.k_sillage = 1; } },             // ARB3 : lu dans la passe passive (main.js)
    ] },
    { id: 'precision', nom: 'PRÉCISION', rangs: [
      // O1 : `=` → `+=` (école ADDITIVE de arbre.js) — PRÉCISION ne doit plus
      // ÉCRASER la branche commune CHANCE (fx.crit +=) : les deux s'ADDITIONNENT.
      // Les paliers gardent LEUR total de conception : I = +5 %, II = +10 % (donc
      // le rang II ajoute 5 pts DE PLUS — les rangs s'appliquent en cascade).
      { cout: 1, court: "+5 % critique", texte: '+5 % critique', apply: (fx) => { fx.crit += 0.05; } },
      { cout: 2, court: "+10 %", texte: '+10 %', apply: (fx) => { fx.crit += 0.05; } }, // total du rang II : +10 %
      { cout: 3, court: "Tir perçant", nom: 'Tir perçant', texte: "chaque 5ᵉ tir traverse tout.",
        apply: (fx) => { fx.k_perce5 = 1; } },              // ARB3 : lu dans le bloc de tir (main.js)
    ] },
    { id: 'cameleon', nom: 'CAMÉLÉON', rangs: [
      // ARB1 : « par famille de carte différente » DYNAMIQUE = trop de code (les
      // cartes se prennent PENDANT la run, treeFx est figé au lancement) → le
      // bonus le plus proche EXISTANT : dégâts FIXES (valeurs de la conception).
      { cout: 1, court: "+5 %/famille", texte: '+5 % dégâts par famille de carte différente prise', apply: (fx) => { fx.navDmg = 1.05; } },
      { cout: 2, court: "+8 %", texte: '+8 %', apply: (fx) => { fx.navDmg = 1.08; } },
      { cout: 3, court: "Mimétisme", nom: 'Mimétisme', texte: "prend aussi le bonus de rang II d'une autre branche choisie au hasard à chaque partie.",
        apply: (fx) => { fx.k_mimete = 1; } },              // ARB3 : tiré AU LANCEMENT (main.js startRun)
    ] },
  ],

  // LE TRAQUEUR (missiles guidés, marque, ultime Rayon) — gun 'missile'.
  traqueur: [
    { id: 'marque', nom: 'MARQUE', rangs: [
      { cout: 1, court: "Cible +25 %", texte: 'la cible marquée prend +25 %', apply: (fx) => { fx.mfx.markMul = 2.5; } }, // MFX0 base ×2
      { cout: 2, court: "+50 %", texte: '+50 %', apply: (fx) => { fx.mfx.markMul = 3; } },
      { cout: 3, court: "Marque contagieuse", nom: 'Marque contagieuse', texte: "quand la cible marquée meurt, la marque saute sur l'ennemi le plus solide.",
        apply: (fx) => { fx.k_marque = 1; } },              // ARB3 : lu dans onEnemyKilled (main.js)
    ] },
    { id: 'missiles', nom: 'MISSILES', rangs: [
      { cout: 1, court: "+1 missile", texte: '+1 missile', apply: (fx) => { fx.mfx.missileN = 3; } },           // MFX0 base 2
      { cout: 2, court: "+2 missiles", texte: '+1 missile', apply: (fx) => { fx.mfx.missileN = 4; } },           // le même, encore (+1 = total +2)
      { cout: 3, court: "Fragmentation", nom: 'Fragmentation', texte: "un missile qui tue libère 2 mini-missiles.",
        apply: (fx) => { fx.k_frag = 1; } },                // ARB3 : lu à la collision (main.js fragMini)
    ] },
    { id: 'rayon', nom: 'RAYON', rangs: [
      { cout: 1, court: "Rayon +1 s", texte: 'rayon +1 s', apply: (fx) => { fx.mfx.beamS = 1; } },              // NOUVELLE clé — BEAM_T + mfx.beamS
      { cout: 2, court: "Rayon +30 %", texte: 'rayon plus large', apply: (fx) => { fx.mfx.beamW = 1.3; } },      // NOUVELLE clé (pas de chiffre au brief → ×1,3)
      { cout: 3, court: "Rayon brûlant", nom: 'Rayon brûlant', texte: "les ennemis traversés brûlent 3 s.",
        apply: (fx) => { fx.k_raybr = 1; } },               // ARB3 : posé par ultiRayTick, mordu en continu (main.js)
    ] },
    { id: 'autonomie', nom: 'AUTONOMIE', rangs: [
      { cout: 1, court: "Missiles +½ s", texte: 'missiles vivent +0,5 s', apply: (fx) => { fx.mfx.missileLife = 3; } },   // MFX0 base 2,5 s
      { cout: 2, court: "+1 s", texte: '+1 s', apply: (fx) => { fx.mfx.missileLife = 3.5; } },
      { cout: 3, court: "Retour à la base", nom: 'Retour à la base', texte: "les missiles qui ratent reviennent tourner autour de toi et repartent.",
        apply: (fx) => { fx.k_retour = 1; } },              // ARB3 : lu quand b.life meurt (main.js)
    ] },
    { id: 'chasse', nom: 'CHASSE', rangs: [
      { cout: 1, court: "Élites +10 %", texte: '+10 % contre les élites', apply: (fx) => { fx.mfx.eliteD = 1.1; } },     // NOUVELLE clé — lue sur les élites
      { cout: 2, court: "+20 %", texte: '+20 %', apply: (fx) => { fx.mfx.eliteD = 1.2; } },
      { cout: 3, court: "Trophée de chasse", nom: 'Trophée de chasse', texte: "chaque élite tué donne +2 % de dégâts pour la partie.",
        apply: (fx) => { fx.k_trophee = 1; } },             // ARB3 : compté dans onEnemyKilled, mordu dans shotDmg
    ] },
    { id: 'verrouillage', nom: 'VERROUILLAGE', rangs: [
      { cout: 1, court: "Marquage large", texte: 'marquage plus large', apply: (fx) => { fx.mfx.markW = 1.35; } },   // NOUVELLE clé — MARK_CONE × mfx.markW (×1,35 : pas de chiffre au brief)
      { cout: 2, court: "2 cibles", texte: '2 cibles marquées', apply: (fx) => { fx.mfx.markN = 2; } },        // NOUVELLE clé — la 2ᵉ cible (marked2) sans carte
      { cout: 3, court: "Salve programmée", nom: 'Salve programmée', texte: "maintenir l'appui charge une volée de 8 missiles sur la cible marquée.",
        apply: (fx) => { fx.k_salve8 = 1; } },              // ARB3 : chargé en maintenant le tir (main.js)
    ] },
  ],

  // LE RICOCHET (billes qui rebondissent, ultime Orbe-flipper) — gun 'bille'.
  ricochet: [
    { id: 'rebonds', nom: 'REBONDS', rangs: [
      { cout: 1, court: "+1 rebond", texte: '+1 rebond', apply: (fx) => { fx.mfx.bounceN = 3; } },              // MFX0 base 2
      { cout: 2, court: "+2 rebonds", texte: '+1 rebond', apply: (fx) => { fx.mfx.bounceN = 4; } },
      { cout: 3, court: "Billard", nom: 'Billard', texte: "chaque rebond ajoute +20 % de dégâts à la bille.",
        apply: (fx) => { fx.k_billard = 1; } },                 // ARB4 : lu aux DEUX rebonds (bord + ennemi, main.js)
    ] },
    { id: 'orbe', nom: 'ORBE', rangs: [
      { cout: 1, court: "Orbe +20 %", texte: 'orbe +20 % plus grosse', apply: (fx) => { fx.mfx.orbR = 1.2; } },  // NOUVELLES clés — ULTI_ORB_R × mfx.orbR
      { cout: 2, court: "+1 s", texte: '+1 s', apply: (fx) => { fx.mfx.orbT = 1; } },                      // …ULTI_ORB_T + mfx.orbT
      { cout: 3, court: "Multibille", nom: 'Multibille', texte: "l'orbe touchée par ton vaisseau se divise en 2.",
        apply: (fx) => { fx.k_multibille = 1; } },              // ARB4 : lu au RATTRAPAGE (ultiOrbCatch, main.js)
    ] },
    { id: 'billes', nom: 'BILLES', rangs: [
      { cout: 1, court: "Billes +20 %", texte: 'billes plus rapides', apply: (fx) => { fx.mfx.billeS = 1.2; } },   // NOUVELLE clé (pas de chiffre au brief → ×1,2)
      { cout: 2, court: "+1 bille", texte: '+1 bille', apply: (fx) => { fx.mfx.billeN = 2; } },                // NOUVELLE clé MFX0 (base implicite : 1)
      { cout: 3, court: "Aimant", nom: 'Aimant', texte: "les billes reviennent vers toi en fin de course ; les rattraper recharge 5 % de jauge.",
        apply: (fx) => { fx.k_aimant = 1; } },                  // ARB4 : b.mag au tir (player.js) — le retour + la paie vivent dans main.js
    ] },
    { id: 'bandes', nom: 'BANDES', rangs: [
      // ARB1 : « rebond sur les ennemis aussi » EST DÉJÀ le base (MFX0 : bords +
      // d'ennemi en ennemi) → rang II remplacé par le RENFORT le plus proche.
      { cout: 1, court: "Bords +20 %", texte: 'les bords renvoient plus fort', apply: (fx) => { fx.mfx.bandM = 1.2; } }, // NOUVELLE clé — la morsure des rebonds × bandM
      { cout: 2, court: "Renvois +40 %", texte: 'rebond sur les ennemis aussi', apply: (fx) => { fx.mfx.bandM = 1.4; } },
      { cout: 3, court: "Bande élastique", nom: 'Bande élastique', texte: "chaque bille qui touche un bord de l'écran grossit.",
        apply: (fx) => { fx.k_elastique = 1; } },               // ARB4 : lu au rebond de BORD (main.js)
    ] },
    { id: 'choc', nom: 'CHOC', rangs: [
      { cout: 1, court: "+10 % dégâts", texte: '+10 % dégâts', apply: (fx) => { fx.navDmg = 1.1; } },
      { cout: 2, court: "+20 %", texte: '+20 %', apply: (fx) => { fx.navDmg = 1.2; } },
      { cout: 3, court: "Carambolage", nom: 'Carambolage', texte: "deux billes qui se touchent explosent.",
        apply: (fx) => { fx.k_cara = 1; } },                    // ARB4 : la paire de BILLES se teste après la boucle des tirs (main.js)
    ] },
    { id: 'controle', nom: 'CONTRÔLE', rangs: [
      { cout: 1, court: "-5 % ennemis", texte: 'ralentit les ennemis touchés de 5 %', apply: (fx) => { fx.mfx.slowP = 0.05; } }, // NOUVELLE clé — e.addFrost(mfx.slowP)
      { cout: 2, court: "-10 % ennemis", texte: '10 %', apply: (fx) => { fx.mfx.slowP = 0.1; } },
      { cout: 3, court: "Effet rétro", nom: 'Effet rétro', texte: "maintenir le clic fait courber les billes vers le curseur.",
        apply: (fx) => { fx.k_retro = 1; } },                   // ARB4 : la courbure vers pointer() vit dans la boucle des tirs (main.js)
    ] },
  ],

  // LE BÉLIER (combat rapproché, aura, ultime Nova) — gun 'rafale'.
  belier: [
    { id: 'aura', nom: 'AURA', rangs: [
      { cout: 1, court: "Aura +15 %", texte: 'aura +15 % de rayon', apply: (fx) => { fx.mfx.auraR = 184; } },    // MFX0 base 160 px
      { cout: 2, court: "Aura +30 %", texte: '+30 %', apply: (fx) => { fx.mfx.auraR = 208; } },
      { cout: 3, court: "Gravité", nom: 'Gravité', texte: "l'aura attire lentement les ennemis vers toi.",
        apply: (fx) => { fx.k_gravite = 1; } },                 // ARB4 : la traction vit dans le TICK d'aura (belierTick, main.js)
    ] },
    { id: 'charge', nom: 'CHARGE', rangs: [
      // ARB1 : pas de chiffre au brief → les bonus les plus proches EXISTANTS
      // (chargeCd = la recharge de la ruée · chargeDist = sa portée).
      { cout: 1, court: "Charge -20 %", texte: 'charge plus rapide', apply: (fx) => { fx.mfx.chargeCd = 1.6; } },  // MFX0 base 2 s → −20 %
      { cout: 2, court: "Charge +30 %", texte: 'charge plus longue', apply: (fx) => { fx.mfx.chargeDist = 286; } }, // MFX0 base 220 px → +30 %
      { cout: 3, court: "Comète", nom: 'Comète', texte: "la charge laisse une traînée de feu.",
        apply: (fx) => { fx.k_comete = 1; } },                  // ARB4 : la TRAÎNÉE orange vit dans la ruée (belierTick, main.js)
    ] },
    { id: 'nova', nom: 'NOVA', rangs: [
      { cout: 1, court: "Nova +20 %", texte: 'Nova +20 % dégâts', apply: (fx) => { fx.mfx.novaD = 1.2; } },      // NOUVELLE clé — le pot de l'ultime × novaD
      { cout: 2, court: "+1 onde", texte: '+1 onde', apply: (fx) => { fx.mfx.novaW = 1; } },                  // NOUVELLE clé — fronts de la Nova +1
      { cout: 3, court: "Écho", nom: 'Écho', texte: "la Nova se répète 1 s plus tard à 50 %.",
        apply: (fx) => { fx.k_echo = 1; } },                    // ARB4 : le REPASSE vit dans ultiNovaTick (main.js)
    ] },
    { id: 'blindage', nom: 'BLINDAGE', rangs: [
      // ARB1 : « rechargent toutes les 3 vagues » = trop de code → le bonus le
      // plus proche EXISTANT : un bouclier DE PLUS au départ (fx.shield0 += 1).
      { cout: 1, court: "+1 bouclier", texte: '+1 bouclier', apply: (fx) => { fx.shield0 += 1; } },               // cumule avec COQUE II (=1 puis +1)
      { cout: 2, court: "+2 boucliers", texte: 'les boucliers se rechargent toutes les 3 vagues', apply: (fx) => { fx.shield0 += 1; } },
      { cout: 3, court: "Épines", nom: 'Épines', texte: "les ennemis qui te touchent prennent 300 % de tes dégâts.",
        apply: (fx) => { fx.k_epines = 1; } },                  // ARB4 : lu au CONTACT (la boucle ennemi × vaisseau, main.js)
    ] },
    { id: 'brutalite', nom: 'BRUTALITÉ', rangs: [
      { cout: 1, court: "Contact +10 %", texte: '+10 % dégâts au contact', apply: (fx) => { fx.mfx.ramMul = 1.1; } }, // ramMul = la morsure de la ruée (le plus proche)
      { cout: 2, court: "Contact +20 %", texte: '+20 %', apply: (fx) => { fx.mfx.ramMul = 1.2; } },
      { cout: 3, court: "Broyeur", nom: 'Broyeur', texte: "les ennemis tués au contact explosent.",
        apply: (fx) => { fx.k_broyeur = 1; } },                 // ARB4 : lu au PERCUTÉ et à la ruée (main.js)
    ] },
    { id: 'elan', nom: 'ÉLAN', rangs: [
      { cout: 1, court: "+8 % vit. · frôl.", texte: '+8 % vitesse et +20 % de zone de frôlement (le frôlement remplit la jauge)', apply: (fx) => { fx.navSpeed = 1.08; fx.grazeK = 1.2; } }, // G2 : la vitesse sert À FRÔLER
      { cout: 2, court: "+15 % vit. · frôl.", texte: '+15 % vitesse et +40 % de zone de frôlement', apply: (fx) => { fx.navSpeed = 1.15; fx.grazeK = 1.4; } },
      { cout: 3, court: "Inarrêtable", nom: 'Inarrêtable', texte: "à pleine vitesse, tu ne prends pas de dégâts de contact.",
        apply: (fx) => { fx.k_inarre = 1; } },                  // ARB4 : la PLEINE VITESSE (ship.pvx/pvy) protège le contact (main.js)
    ] },
  ],

  // LE PORTE-ESSAIM (drones, ultime Nuée) — gun 'essaim'.
  essaim: [
    { id: 'drones', nom: 'DRONES', rangs: [
      { cout: 1, court: "+1 drone", texte: '+1 drone', apply: (fx) => { fx.mfx.droneBonus = 1; } },            // MFX0 base 0 (plafond 12 ailleurs)
      { cout: 2, court: "+2 drones", texte: '+1 drone', apply: (fx) => { fx.mfx.droneBonus = 2; } },
      { cout: 3, court: "Reine", nom: 'Reine', texte: "chaque ennemi tué a 10 % de chance de pondre un drone temporaire (10 s).",
        apply: (fx) => { fx.k_reine = 1; } },                 // ARB5 REINE (Drones III) : pondue dans onEnemyKilled (main.js)
    ] },
    { id: 'nuee', nom: 'NUÉE', rangs: [
      { cout: 1, court: "Nuée +20 %", texte: 'nuée +20 % dégâts', apply: (fx) => { fx.mfx.nuD = 1.2; } },        // NOUVELLE clé — le pot de l'ultime Nuée × nuD
      { cout: 2, court: "Nuée +2 drones", texte: '+2 drones à la nuée', apply: (fx) => { fx.mfx.droneBonus = (fx.mfx.droneBonus ?? 0) + 2; } }, // ADDITIF : cumule avec DRONES
      { cout: 3, court: "Essaim persistant", nom: 'Essaim persistant', texte: "la nuée reste 3 s de plus en orbite.",
        apply: (fx) => { fx.k_persist = 1; } },               // ARB5 ESSAIM PERSISTANT (Nuée III) : +3 s de chasse — lu dans ultiDur (main.js)
    ] },
    { id: 'ruche', nom: 'RUCHE', rangs: [
      { cout: 1, court: "Drones +10 %", texte: 'drones +10 % dégâts', apply: (fx) => { fx.mfx.droneDmg = 1.1; } }, // MFX0 base ×1
      { cout: 2, court: "+20 %", texte: '+20 %', apply: (fx) => { fx.mfx.droneDmg = 1.2; } },
      { cout: 3, court: "Kamikazes", nom: 'Kamikazes', texte: "un drone détruit explose et revient 3 s plus tard.",
        apply: (fx) => { fx.k_kami = 1; } },                  // ARB5 KAMIKAZES (Ruche III) : la doctrine drone-bombe SANS évolution — lue dans dronesTick (main.js)
    ] },
    { id: 'ecran', nom: 'ÉCRAN', rangs: [
      // ARB1 : « bloquent un tir ennemi par vague » = trop de code → le bonus le
      // plus proche EXISTANT : un bouclier DE PLUS au départ (fx.shield0 += 1).
      { cout: 1, court: "Bouclier +1", texte: 'les drones bloquent 1 tir ennemi chacun par vague', apply: (fx) => { fx.shield0 += 1; } },
      { cout: 2, court: "Blocke 2 tirs", texte: '2 tirs', apply: (fx) => { fx.shield0 += 1; } },
      { cout: 3, court: "Mur vivant", nom: 'Mur vivant', texte: "maintenir le clic aligne les drones en bouclier devant toi.",
        apply: (fx) => { fx.k_mur = 1; } },                   // ARB5 MUR VIVANT (Écran III) : lu dans dronesTick — le mur coupe les tirs ennemis (main.js)
    ] },
    { id: 'coordination', nom: 'COORDINATION', rangs: [
      // ARB1 : « visent la même cible » = trop de code → les bonus les plus
      // proches EXISTANTS (droneRate = la ponte · droneAssault = la formation).
      { cout: 1, court: "Drones +25 %", texte: 'drones plus rapides', apply: (fx) => { fx.mfx.droneRate = 1.25; } }, // MFX0 base ×1
      { cout: 2, court: "Même cible", texte: 'ils visent la même cible', apply: (fx) => { fx.mfx.droneAssault = 4; } }, // MFX0 base ×2 (pas de chiffre au brief)
      { cout: 3, court: "Ordre de mission", nom: 'Ordre de mission', texte: "clic sur un ennemi = tous les drones foncent dessus.",
        apply: (fx) => { fx.k_ordre = 1; } },                 // ARB5 ORDRE DE MISSION (Coordination III) : posé au clic, lu dans dronesTick (main.js)
    ] },
    { id: 'nectar', nom: 'POLLEN', rangs: [                 // O1 : NECTAR → POLLEN (l'or est MORT — l'id `nectar` est GARDÉ pour les sauvegardes)
      // O1 : les drones ne paient plus en or — ils ATTRAIENT les capsules et
      // MORDENT plus fort. pollenR : clé MFX0 NEUVE (vaisseaux.js), lue dans
      // l'aimant des capsules ; droneDmg : clé MFX0 EXISTANTE (lue par les drones).
      { cout: 1, court: "Drones : +60 px", texte: "les drones attirent les capsules — rayon +60 px",
        apply: (fx) => { fx.mfx.pollenR = 60; } },
      { cout: 2, court: "Drones +10 % dég.", texte: '+10 % de dégâts aux drones',
        apply: (fx) => { fx.mfx.droneDmg = 1.1; } },
      { cout: 3, court: "Essaim nourricier", nom: 'Essaim nourricier', texte: "chaque drone vivant en fin de vague remplit 2 % de la jauge d'ultime.",
        apply: (fx) => { fx.k_nourricier = 1; } },            // O1 : lu dans startBreath (main.js) — remplace MIEL
    ] },
  ],

  // LE DÉMOLISSEUR (obus, ultime Bombe) — gun 'obus'.
  demolisseur: [
    { id: 'obus', nom: 'OBUS', rangs: [
      { cout: 1, court: "Obus +15 %", texte: "+15 % rayon d'explosion", apply: (fx) => { fx.mfx.blastR = 51.75; } }, // MFX0 base 45 px ×1,15
      { cout: 2, court: "Obus +30 %", texte: '+30 %', apply: (fx) => { fx.mfx.blastR = 58.5; } },                    // …×1,30
      { cout: 3, court: "Sous-munitions", nom: 'Sous-munitions', texte: "chaque obus lâche 3 petites bombes.",
        apply: (fx) => { fx.k_ssm = 1; } },                   // ARB5 SOUS-MUNITIONS (Obus III) : lâchées dans obusBlast (main.js)
    ] },
    { id: 'bombe', nom: 'BOMBE', rangs: [
      { cout: 1, court: "Bombe +20 %", texte: 'bombe +20 % dégâts', apply: (fx) => { fx.mfx.blastDmg = 1.2; } },     // MFX0 base ×1 — les zones
      { cout: 2, court: "Bombe + rayon", texte: '+rayon', apply: (fx) => { fx.mfx.detoR = 72; } },                     // MFX0 base 60 px → ×1,2 (pas de chiffre au brief)
      { cout: 3, court: "Tapis de bombes", nom: 'Tapis de bombes', texte: "la bombe tombe en 5 impacts en ligne.",
        apply: (fx) => { fx.k_tapis = 1; } },                 // ARB5 TAPIS DE BOMBES (Bombe III) : lu dans ultiBombTick (main.js)
    ] },
    { id: 'reaction', nom: 'RÉACTION', rangs: [
      // ARB1 : « 10 % de chance d'exploser » = trop de code → le bonus le plus
      // proche EXISTANT : la CHANCE DE TUER NET au tir (fx.killC — COUP MORTEL).
      { cout: 1, court: "Explose 10 %", texte: "les ennemis tués par une explosion ont 10 % de chance d'exploser", apply: (fx) => { fx.killC = 0.1; } },
      { cout: 2, court: "Explose 20 %", texte: '20 %', apply: (fx) => { fx.killC = 0.2; } },
      { cout: 3, court: "Réaction en chaîne", nom: 'Réaction en chaîne', texte: "ces explosions peuvent elles-mêmes en déclencher.",
        apply: (fx) => { fx.k_chaine = 1; } },                // ARB5 RÉACTION EN CHAÎNE (Réaction III) : relancée dans obusBlast — horodatages e.killSeq (main.js)
    ] },
    { id: 'mines', nom: 'MINES', rangs: [
      // ARB1 : « un obus sur 5 reste au sol » = trop de code → le bonus le plus
      // proche EXISTANT : les ÉCLATS de la détonation (fx.mfx.shards — base 8).
      { cout: 1, court: "Mines 1/5", texte: 'un obus sur 5 reste au sol comme mine', apply: (fx) => { fx.mfx.shards = 10; } },
      { cout: 2, court: "Mines 1/3", texte: '1 sur 3', apply: (fx) => { fx.mfx.shards = 16; } },
      { cout: 3, court: "Champ de mines", nom: 'Champ de mines', texte: "les mines se déplacent lentement vers les ennemis.",
        apply: (fx) => { fx.k_mines = 1; } },                 // ARB5 CHAMP DE MINES (Mines III) : les ÉCLATS rampent et sont GUIDÉS — lus dans obusBlast (main.js)
    ] },
    { id: 'calibre', nom: 'CALIBRE', rangs: [
      { cout: 1, court: "+12 % dégâts", texte: '+12 % dégâts', apply: (fx) => { fx.navDmg = 1.12; } },
      { cout: 2, court: "+25 %", texte: '+25 %', apply: (fx) => { fx.navDmg = 1.25; } },
      { cout: 3, court: "Gros calibre", nom: 'Gros calibre', texte: "obus 50 % plus lents mais ×2 dégâts.",
        apply: (fx) => { fx.k_gros = 1; } },                  // ARB5 GROS CALIBRE (Calibre III) : lu au tir des obus (player.js)
    ] },
    { id: 'demolition', nom: 'DÉMOLITION', rangs: [
      // ARB1 : « contre les pièces de boss » = trop de code → le bonus le plus
      // proche EXISTANT : les DÉGÂTS AUX BOSS (fx.bossM — lu en combat).
      { cout: 1, court: "Boss +20 %", texte: '+20 % contre les pièces de boss', apply: (fx) => { fx.bossM = 1.2; } },
      { cout: 2, court: "Boss +40 %", texte: '+40 %', apply: (fx) => { fx.bossM = 1.4; } },
      { cout: 3, court: "Brise-blindage", nom: 'Brise-blindage', texte: "une pièce de boss détruite fait tomber le bouclier du boss 3 s.",
        apply: (fx) => { fx.k_brise = 1; } },                 // ARB5 BRISE-BLINDAGE (Démolition III) : posé au killPend (main.js), lu dans Boss.hit (boss.js)
    ] },
  ],
};

/** Les 10 branches DU VAISSEAU (4 communes D'ABORD, puis les 6 propres —
 *  ordre de la conception ; c'est l'ordre dans lequel arbreFx applique). */
export function branchesDe(shipId) { return [...BRANCHES_COMMUNES, ...(BRANCHES_VAISSEAU[shipId] ?? [])]; }

/** L'ARBRE fx D'UN VAISSEAU : `pris` = { idBranche: rang 0..3 }. Part de l'objet
 *  NEUTRE et applique dans l'ordre les rangs 1..rang de CHAQUE branche. */
export function arbreFx(shipId, pris) {
  const fx = fxNeutre();
  for (const b of branchesDe(shipId)) {
    const rang = Math.max(0, Math.min(3, Number(pris?.[b.id]) | 0));
    for (let k = 1; k <= rang; k++) b.rangs[k - 1].apply(fx, k);
  }
  return fx;
}

// ——— LES SPÉCIALITÉS (3 par vaisseau) ——————————————————————————————————————
// Débloquées au niveau 5 (NIV_SPE), on en ÉQUIPE UNE, gratuit, changeable à
// chaque partie. ARB6 (v0.47.5) : les 9 spécialités de LA FLÈCHE, du TRAQUEUR
// et du RICOCHET SONT EN JEUX — lues au lancement par main.js (`runSpe`, posée
// sur `ship.spe`) et lues en combat par player.js/main.js ; la TABLE reste ici
// le TEXTE de la conception. ARB7 (v0.47.6) : les 9 autres — BÉLIER,
// PORTE-ESSAIM et DÉMOLISSEUR — SONT EN JEUX AUSSI (mêmes lectures `runSpe` /
// `ship.spe`) ; la TABLE reste ici le TEXTE de la conception.
export const SPECIALITES = {
  fleche: [
    { id: 'as-manche', nom: 'As du manche', texte: "pas de surrégime, mais chaque esquive de justesse (tir ennemi frôlé) donne +10 % de cadence pendant 3 s (cumulable ×5)." },
    { id: 'retro-fusee', nom: 'Rétro-fusée', texte: "la moitié de tes tirs part vers l'arrière et rebondit sur le bas de l'écran." },
    { id: 'pilote-fantome', nom: 'Pilote fantôme', texte: "un double translucide rejoue tes mouvements 1 s plus tard et tire avec toi (50 % des dégâts)." },
  ],
  traqueur: [
    { id: 'predateur', nom: 'Prédateur', texte: "Une seule cible à la fois, mais elle prend ×3 dégâts ; toutes les 10 cibles marquées abattues, tu gagnes 1 bouclier." },
    { id: 'nid-frelons', nom: 'Nid de frelons', texte: "les missiles sont deux fois plus nombreux, deux fois plus faibles, et ne s'arrêtent qu'à la mort de leur cible." },
    { id: 'silence-radio', nom: 'Silence radio', texte: "tu ne tires pas en bougeant ; immobile, tu charges un missile lourd (jusqu'à ×6 dégâts en 2 s)." },
  ],
  ricochet: [
    { id: 'flipper', nom: 'Flipper', texte: "une seule énorme bille permanente que tu renvoies avec ton vaisseau ; elle accélère à chaque renvoi." },
    { id: 'pachinko', nom: 'Pachinko', texte: "les billes tombent du haut de l'écran en pluie au lieu de partir de toi." },
    { id: 'boomerang', nom: 'Boomerang', texte: "chaque bille revient vers toi une fois sa course finie et frappe à nouveau." },
  ],
  belier: [
    { id: 'trou-noir', nom: 'Trou noir', texte: "l'aura devient un puits qui aspire les tirs ennemis (ils disparaissent) mais fait moitié moins mal." },
    { id: 'taureau', nom: 'Taureau', texte: "plus de tir ; chaque charge est un dash qui traverse et fait ×5 dégâts." },
    { id: 'forteresse', nom: 'Forteresse', texte: "tu es deux fois plus lent, mais l'aura est deux fois plus large et tu as +2 vies." },
  ],
  essaim: [
    { id: 'colonie', nom: 'Colonie', texte: "drones illimités mais faibles (un par ennemi tué, 30 max), ils meurent en 8 s." },
    { id: 'mere-porteuse', nom: 'Mère porteuse', texte: "un seul gros drone-vaisseau qui copie ton tir à 100 %." },
    { id: 'parasites', nom: 'Parasites', texte: "les drones s'accrochent aux ennemis et les rongent ; un ennemi tué avec un parasite le transmet." },
  ],
  demolisseur: [
    { id: 'artificier', nom: 'Artificier', texte: "les obus ne partent plus — ils sont posés et explosent quand tu double-cliques (tous en même temps)." },
    { id: 'mortier', nom: 'Mortier', texte: "les obus volent en cloche et frappent là où est ton curseur." },
    { id: 'kamikaze', nom: 'Kamikaze', texte: "pas de tir ; chaque perte de vie fait une explosion géante, et tu as +3 vies." },
  ],
};

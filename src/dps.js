// ——— LE DPS RÉEL (T2) : la mesure honnête de la puissance du joueur ———————
// Un anneau PRÉ-ALLOUÉ de 20 cases d'UNE seconde : chaque dégât infligé (tous
// sources — salves, orbes, sillage, bombs, cœur ×3…) est additif dans la case
// courante ; une rotation par seconde vide la case qui a 20 s. La moyenne
// glissante = somme / fenêtre couverte. ZÉRO allocation : un Float32Array né
// au chargement, rien d'autre. Personne ne dépend de personne (enemies.js et
// boss.js importent ce fichier ; main.js le pilote).

const RING = 20;                    // secondes de fenêtre (la moyenne glissante)
const dmgRing = new Float32Array(RING); // dégâts par seconde — pré-alloué ICI
let dmgIdx = 0;                     // la case OUVERTE (la seconde courante)
let dmgAcc = 0;                     // accumulateur de rotation
let dmgFilled = 1;                  // secondes RÉELLEMENT couvertes (jamais 0)
let dmgTotal = 0;                   // X5b : dégâts CUMULÉS de la run (résumé VICTOIRE)
// X23b-BIS — LA FENÊTRE DES BOSS : ~60 s de combat (le brief : « fenêtre
// glissante des ~60 dernières secondes »). MÊME anneau alimenté par noteDamage
// (TOUT compris : évolutions, élan, escadrille, modules), PRÉ-ALLOUÉ pareil.
// La moyenne BOSS ne se corrige NI de √EVO_GAIN NI d'élan (bossDps, plus bas).
const RING_B = 60;
const dmgRingB = new Float32Array(RING_B);
let dmgIdxB = 0;
let dmgAccB = 0;
let dmgFilledB = 1;
// BO1 (v0.50.1) — LE PIC DE 5 S : le meilleur DPS mesuré sur une fenêtre
// GLISSANTE de 5 s pendant les 60 dernières secondes (TOUS les dégâts —
// noteDamage entend TOUT, ultimes compris). dmgRingS = l'anneau de 5 cases
// d'une seconde (la fenêtre courante) ; dmgHist60 = un instantané du DPS de la
// fenêtre PAR SECONDE (l'historique de 60 s). Pré-alloué comme le reste ;
// dpsPic() lit LE PIC — la base des PV des boss (boss.js) se cale sur LUI.
// DIF2a (13/12, validé par le joueur) : la base des boss passe à dpsSoutenu()
// (la MÉDIANE — les pics de foule ne la gonflent plus) ; dpsPic reste pour le
// journal de combat (main.js, __bossLog).
const RING_S = 5;
const dmgRingS = new Float32Array(RING_S);
let dmgIdxS = 0;
let dmgFilledS = 1;                // secondes RÉELLEMENT couvertes (jamais 0)
const HIST_60 = 60;
const dmgHist60 = new Float32Array(HIST_60); // DPS de la fenêtre 5 s, par seconde
let dmgIdxW = 0;
// ——— DIF2a (13/12, validé par le joueur ; à affiner avec les stats réelles) ———
// LE DPS SOUTENU : la MÉDIANE des DPS par seconde sur les ~60 dernières secondes
// (dmgHist60 donne DÉJÀ l'instantané par seconde — pas de second anneau), en
// EXCLUANT les secondes « burst » (ultime en cours OU Déferlante active — le
// drapeau vient de setDpsBurst, appelé par main.js). histBurst = le masque
// d'exclusion (1 octet/seconde) ; histWRot = les secondes DÉJÀ ÉCRITES depuis le
// dernier reset (avant le 1er tour l'anneau n'est rempli QUE jusqu'à cet index —
// la médiane lit ces cases-là, jamais les zéros fantômes). medBuf60 = le tampon
// TRI de la médiane (réutilisé — zéro allocation par appel). Pré-alloué comme le
// reste. Tant que setDpsBurst n'est pas branchÉ côté main.js, le masque est
// toujours OFF et la MÉDIANE SEULE écarte déjà les pics (la vague 32 : pic 4,7 M
// pour un soutenu ~0,22 M — le pic ne tient que quelques secondes sur 60).
const histBurst = new Uint8Array(HIST_60);  // DIF2a — seconde « burst » (ultime/Déferlante) ?
let histWRot = 0;                          // DIF2a — secondes écrites depuis resetDmgRing
const medBuf60 = new Float32Array(HIST_60); // DIF2a — tampon de tri de la médiane
let dpsBurst = false;                      // DIF2a — drapeau courant (main.js : setDpsBurst)
// DIF2a — LA GÉNÉRATION DE RESET : incrémentée à CHAQUE resetDmgRing (= une
// startOrRestart — nouvelle partie ET saut quantique passent TOUS LES DEUX par
// là, cf. REGUL plus haut). boss.js s'en sert pour remettre SON garde-fou
// (lastBossHp) à 0 aux deux mêmes événements — zéro appel main.js de plus.
let ringResetsN = 0;
/** X16f-bis — LE RÉGULATEUR DE TEMPS DE VIE : les multiplicateurs DYNAMIQUES
 *  qui REMPLACENT le cliquet X16f (playerPower() = DPS TOTAL foule comprise —
 *  mort : chaque ennemi recevait des PV sur N fois ce qu'il encaisse vraiment).
 *  `k` règle les ennemis de VAGUE (médiane des TTK SOUS LE FEU — enemies.js,
 *  cible UF_TTK_TARGET = 5 s) ; `bossK` règle les BOSS (durée de combat réelle
 *  mesurée — main.js, cible BOSS_FIGHT_TARGET). Départ 1 : la TABLE FIXE
 *  (realDps) reste le
 *  PLANCHER des deux — arrêter de tirer ne rend jamais rien plus faible que la
 *  table. Remis à 1 par resetDmgRing : nouvelle partie ET saut quantique
 *  passent tous les deux par startOrRestart → resetDmgRing. */
export const REGUL = { k: 1, bossK: 1 };

/** X16h — LA CIBLE DE COMBAT DES BOSS : « je n'ai pas le temps d'écouter la
 *  musique des boss, il meurt avant » (retour joueur) — un VRAI combat de
 *  BOSS_FIGHT_TARGET s. L'ancienne cible était 25 s (X16f-bis).
 *  X16n — 45 → 60 s : « je ne veux pas que ce soit trop simple — augmente la
 *  vie drastiquement » (retour joueur). Le régulateur n'a PAS de plafond
 *  global : `Math.min(5, …)` ne borne qu'un PASSAGE (×5 par affrontement) —
 *  un très gros build grimpe donc « drastiquement » en quelques boss (×5ⁿ),
 *  le plancher 1 tenant la table fixe. Vérifié X16n (boss-check, champ dbk).
 *  X24 : 100 → 90 s — avec le MONO-CIBLE (bossBaseDps), la cible retombe sur
 *  un combat « propre » ; le plancher ×3 de boss.js passe à ×1.
 *  X26 A1 : 90 → 50 s — « À partir du niveau 20, les boss sont des sacs de PV »
 *  (retour joueur) : le combat se RACCOURCIT et se DANGÉRE ; la bande du
 *  régulateur suit (40-65 s, noteBossFight). BAL-C : l'armure (BAL-A) déplace
 *  le combat BIEN JOUÉ vers 60-90 s et la bande neutre de noteBossFight suit
 *  (55-110 s) — la cible reste cadreuse du combat propre ; à 50 s le
 *  régulateur rend ×1,2 : il remonte doucement dans la bande. */
export const BOSS_FIGHT_TARGET = 50; // X26 A1 : 90 → 50 s (bande du régulateur plus bas — BAL-C : neutre 55-110 s)

/** X25 — LE combat de boss le moins cher qui soit : un kill éclair paie ≥ 20 s
 *  dans la mesure mono-cible (bossSecsAll). Sans ce solde, avg = dmg/sec
 *  divergeait quand un boss tombait en quelques images (cause 1, brief X25). */
const BOSS_FIGHT_MIN_SECS = 20; // X25 : plancher de paiement d'un combat (avant division)

/** BO1 (v0.50.1) — LE RÉGULATEUR DES BOSS, ASYMÉTRIQUE : `bossK` borné à
 *  **[0,5 ; 30]** (BO1b : le plafond 10 COLLAIT À SON TOUR — mesure « les
 *  boss tiennent » : `bossK` collé à 10, la plupart des combats à 1-15 s ;
 *  l'ancien symétrique était COLLÉ à son plafond 3 — le
 *  régulateur voulait plus de vie, il n'avait pas le droit : « les boss sont
 *  trop simples parfois »). Celui qui ÉCRASE les boss les voit grossir VITE ;
 *  celui qui PEINE les voit baisser doucement. BO1d : les deux coups
 *  DURCISSENT (×0,9 → ×0,8 et ×0,75 → ×0,6) — après BO1c les boss FUIAIENT
 *  encore trop (Hydre v25, Matriarcha v10).
 *  BAL-C — BANDES ÉLARGIES POUR L'ARMURE (BAL-A) : hors fenêtre l'armure ne
 *  laisse passer que ×0,25 → le SPAMMEUR tourne à ≈ ×0,25 moyen et ses combats
 *  durent 3-4 min ; l'ancien « > 65 s → ×0,8 » les RACCOURCISAIT d'un coup et
 *  EFFAÇAIT l'armure (le spammé voyait ses PV baisser alors qu'il « jouait mal
 *  »). Le régulateur ne le corrige plus que DOUCEMENT :
 *  combat < 35 s → ×1,6 · 35-55 s → ×1,2 · 55-110 s → RIEN (la bande couvre le
 *  combat BIEN JOUÉ : fenêtre ~30 % du temps ≈ ×1,07 moyen → 60-90 s) ·
 *  110-200 s → ×0,9 · > 200 s → ×0,8. CHRONO RATÉ (fuite — `drapeau vrai`,
 *  main.js bossTimeout) → ×0,6 ; BRANCHE MORTE AUJOURD'HUI : main.js:6513
 *  appelle `noteBossFight(b.timeMax * 1.5)` SANS le drapeau — la ligne à
 *  changer est notée au rapport (balc.md) ; main.js n'est PAS touché ici. */
export function noteBossFight(sec, fuite = false) {
  if (fuite) { REGUL.bossK = Math.min(30, Math.max(0.5, REGUL.bossK * 0.6)); return; } // BAL-C : BRANCHE MORTE tant que main.js:6513 omet le drapeau `true` — voir rapport
  if (!(sec > 0)) return;
  const f = sec < 35 ? 1.6 : sec <= 55 ? 1.2 : sec <= 110 ? 1 : sec <= 200 ? 0.9 : 0.8; // BAL-C : neutre 55-110 s (combat bien joué), au-delà ×0,9 puis ×0,8 — l'armure n'est plus effacée d'un coup
  if (f === 1) return; // dans la bande : RIEN (la cible est tenue)
  REGUL.bossK = Math.min(30, Math.max(0.5, REGUL.bossK * f)); // BO1b : [0,5 ; 30] — le plafond 10 collait à son tour
}

/* ——— X24 LA MESURE MONO-CIBLE : les dégâts infligés AUX BOSS et le TEMPS de
 *  leurs combats (somme sur la partie). bossDps() compte TOUT — or pendant un
 *  combat de boss il n'y a PLUS de nuée : le DPS réel sur UNE cible est bien
 *  plus bas, et la vie des boss se payait trop cher (retour joueur). Le suivi
 *  est alimenté par Boss.hit (noteBossDamage) et l'horloge de combat tourne
 *  dans tickDmgRing (bossFightOpen → bossFightClose). ——— */
let bossDmgAll = 0;      // Σ des dégâts infligés aux BOSS (run entière)
let bossSecsAll = 0;     // Σ des secondes de combat de boss (run entière)
let bfOpen = false;      // un combat de boss tourne ?
let bfStartDps = 1;      // bossDps() AU DÉBUT du dernier combat (la référence du ratio)
let bfSecs0 = 0;         // X25 : secondes DÉJÀ payées à l'ouverture — close() paie le solde jusqu'à MIN

/** Enregistre `d` dégâts infligés À UN BOSS (Boss.hit — absorbé compris). */
export function noteBossDamage(d) { bossDmgAll += d; }

/** Ouvre un combat de boss (spawn du Boss) : fige la référence du ratio. */
export function bossFightOpen() { bfOpen = true; bfStartDps = Math.max(1, bossDps()); bfSecs0 = bossSecsAll; }

/** Ferme le combat (mort OU chrono expiré — main.js, aux deux sorties).
 *  X25 (cause 1) : un boss tué en quelques images ne paie que ses secondes
 *  réelles → avg = dmg/sec divergeait. Le solde jusqu'à BOSS_FIGHT_MIN_SECS
 *  est payé ici : un kill de 3 s compte comme 20 s AVANT la division. */
export function bossFightClose() {
  bfOpen = false;
  if (bossSecsAll - bfSecs0 < BOSS_FIGHT_MIN_SECS) bossSecsAll = bfSecs0 + BOSS_FIGHT_MIN_SECS;
}

/** X24 — LA BASE DE VIE MONO-CIBLE des boss : Σ dégâts aux boss ÷ Σ secondes
 *  de combat × le ratio de PROGRESSION du joueur (bossDps() actuel ÷ la mesure
 *  du début DU DERNIER combat, borné ×0,5…×4 — l'anneau 60 s traîne, ce ratio
 *  rattrape la courbe). AVANT le premier boss : bossDps() × 0,6 (estimation
 *  mono-cible — « pendant un combat de boss il n'y a plus de nuée »). */
export function bossBaseDps() {
  if (bossSecsAll <= 0) return bossDps() * 0.6;
  const avg = bossDmgAll / bossSecsAll;
  let r = bossDps() / bfStartDps; // la progression du joueur depuis ce dernier combat
  if (r < 0.5) r = 0.5; else if (r > 4) r = 4; // bornes du ratio
  return avg * r;
}

/** La mesure MONO-CIBLE courante, lisible par la sonde (rapports de banc). */
export function bossMono() { return { dmg: bossDmgAll, sec: bossSecsAll }; }

/** X16i CAUSE 4 — LE RÉGULATEUR ANNUAIT LE GAIN : les PV des ennemis suivent
 *  realDps() ; une évolution double le DPS… et les ennemis doublent leurs PV
 *  dans les secondes qui suivent — le joueur ne sent RIEN. Correction : LE GAIN
 *  D'UNE ÉVOLUTION est EXCLU de la mesure qui fixe les PV. `EVO_GAIN` = le
 *  rapport MESURÉ (DPS avec évolution / DPS classique équivalent — ISSU DU
 *  STAND, tools/stand.cjs → docs/stand-x16i.json), FIXE par évolution. Tant
 *  qu'une évolution est tenue, les PV se calculent sur realDps() / EVO_GAIN
 *  (ennemis ET boss) : le joueur GARDE son pic toute la partie ; les autres
 *  progrès (cartes, modules) restent régulés comme avant. Départ 1 = aucune
 *  évolution (le régulateur X16f-bis est INTACT par défaut). */
export const EVO_GAIN = { // ← REMPLI AU STAND X16i2 — moyenne des rapports MESURÉS
  laser: 2.58, aiguilles: 2.33, nuage: 2.17, misis: 2.39,   // (docs/stand-x16i.json :
  eclairs: 2.34, glace: 2.25, flammes: 2.27, ondeb: 2.22,  // single+form ÷ 2 — X16m
  dronel: 2.42, drono: 2.33, onded: 2.33, cryo: 2.29,      // : laser/aiguilles recalés
};                                                          // après leurs corrections
let evoG = 1;             // le facteur COURANT (1 = aucune évolution)
export function setEvoGain(id) { evoG = (id && EVO_GAIN[id]) || 1; }
export function evoGain() { return evoG; }
// S2 — LE GAIN D'ÉLAN EST MORT : il écrivait `elMo` (1 → 1,5) dans la mesure
// des PV. Supprimé avec l'ÉLAN — plus d'`elMo`, plus de setElMo : la
// compensation est NEUTRE et les PV des ennemis ne bougent PAS de ça.

/** P1 — LE TROPHÉE DE BOSS : chaque boss TUÉ donne +10 % de dégâts pour le
 *  RESTE de la partie (CUMULABLE ; affiché « Trophée +10 % » à sa mort —
 *  main.js, branche isBoss d'onEnemyKilled). Le bonus mord dans Enemy.hit et
 *  Boss.hit/pieceHit, et n'entre PAS dans la mesure qui fixe la vie des
 *  ennemis : pvDpsMeasure le DIVISE (même traitement que EVO_GAIN — la mesure
 *  porte la compensation — mais en EXCLUSION PLAINE cette fois : ÷T et non
 *  ÷√T ; le joueur doit SENTIR chaque trophée, retour P1 « un moyen
 *  d'augmenter mes dégâts »). Remis à 0 par resetDmgRing : nouvelle partie ET
 *  saut quantique passent tous les deux par là. La sonde `tro` le lit. */
export const TROPHY = { n: 0 };

/** Le multiplicateur de dégâts des trophées (1 = aucun boss tué). */
export function trophyMul() { return 1 + 0.1 * TROPHY.n; }

/** X16m §3 — LA MESURE QUI FIXE LES PV (ennemis ET boss) : le DPS soutenu ÷
 *  LA RACINE CARRÉE du gain d'évolution. X16i exclissait le gain EN ENTIER
 *  (avec une évolution, tout meurt ≈ ×2,3 plus vite) — « le jeu ne doit pas
 *  devenir trop simple ». Compensation PARTIELLE : la mesure divise par √gain,
 *  avec ×2,3 on meurt ≈ ×1,5 plus vite (√2,3 ≈ 1,52). S2 : l'ÉLAN qui
 *  multipliait sous la racine (×elMo) est MORT — √g seul, comme avant X21.
 *  P1 : LE TROPHÉE SORT AUSSI DE LA MESURE — en exclusion PLAINE (÷T, pas
 *  ÷√T) : la vie des ennemis IGNORE les trophées ; le ×(1 + 0,1N) de dégâts
 *  du joueur reste ENTIER — sa progression SE SENT (retour P1). */
export function pvDpsMeasure(dps, g = evoG) { return dps / (Math.sqrt(g) * trophyMul()); }

/** Enregistre `d` dégâts infligés dans la seconde courante. */
export function noteDamage(d) { dmgRing[dmgIdx] += d; dmgRingB[dmgIdxB] += d; dmgRingS[dmgIdxS] += d; dmgTotal += d; }

/** X5b : les dégâts TOTAUX infligés depuis le dernier resetDmgRing. */
export function totalDamage() { return dmgTotal; }

/* ——— X24c (GARDE-FOU DU PLAFOND X25) — LE PIC DE RUN : le PLUS HAUT bossDps()
 * vu pendant la partie. Un boss qui naît JUSTE APRÈS le début (ou fenêtre pas
 * encore remplie) mesurait une fenêTRE VIDE → ~1 DPS → 120 PV : le pic complète
 * la mesure (boss.js lit 0,7 × lui au plafond absolu). Mis à jour par
 * tickDmgRing (~1×/s — l'appelant est main.js) ; remis à 0 par resetDmgRing.
 * DÉCLARATION MONTEE AU-DESSUS DE tickDmgRing : la fonction le LIT dès sa
 * première exécution — même piège de module strict que « elMo is not defined »
 * (cf. le commentaire dans resetDmgRing). ——— */
let dpsPeak = 0;

/** Fait tourner l'anneau — appellant : main.js, en temps réel (≈ 1×/s). */
export function tickDmgRing(dt) {
  const bd = bossDps();                    // X24c : LE PIC DE RUN se met à jour ICI
  if (bd > dpsPeak) dpsPeak = bd;          // (~1×/s — zéro allocation, lecture seule)
  if (bfOpen) bossSecsAll += dt; // X24 : l'horloge MONO-CIBLE — un combat de boss paye ses secondes
  dmgAcc += dt;
  while (dmgAcc >= 1) {
    dmgAcc -= 1;
    dmgIdx = (dmgIdx + 1) % RING;
    dmgRing[dmgIdx] = 0;            // la case qui a 20 s se vide
    if (dmgFilled < RING) dmgFilled++; // la fenêtre se remplit progressivement
    // BO1 — rotation de la fenêtre 5 s + l'INSTANTANÉ PAR SECONDE de son DPS
    // (l'historique de 60 s que lit dpsPic — zéro allocation, 5 additions).
    dmgIdxS = (dmgIdxS + 1) % RING_S;
    dmgRingS[dmgIdxS] = 0;
    if (dmgFilledS < RING_S) dmgFilledS++;
    { let s5 = 0; for (let i = 0; i < RING_S; i++) s5 += dmgRingS[i];
      dmgHist60[dmgIdxW] = s5 / Math.min(RING_S, dmgFilledS);
      histBurst[dmgIdxW] = dpsBurst ? 1 : 0; // DIF2a — la seconde est-elle « burst » ? (exclue de la médiane)
      histWRot++;                            // DIF2a — secondes écrites (resetDmgRing le remet à 0)
      dmgIdxW = (dmgIdxW + 1) % HIST_60; }
  }
  dmgAccB += dt;                    // X23b-BIS : la fenêtre BOSS (60 s) tourne EN SEUIL
  while (dmgAccB >= 1) {
    dmgAccB -= 1;
    dmgIdxB = (dmgIdxB + 1) % RING_B;
    dmgRingB[dmgIdxB] = 0;          // la case qui a 60 s se vide
    if (dmgFilledB < RING_B) dmgFilledB++;
  }
}

/** Le DPS moyen glissant — sur la fenêtre RÉELLE (un boss qui naît à 3 s d'une
 *  partie benchée mesure le DPS courant, pas un zéro dilué sur 20 s). */
export function realDps() {
  let s = 0;
  for (let i = 0; i < RING; i++) s += dmgRing[i];
  return s / Math.min(RING, dmgFilled);
}

/** Le pic de run : le plus haut bossDps() mesuré depuis le dernier reset.
 *  (la variable `dpsPeak` est déclarée au-dessus de tickDmgRing — X24c). */
export function runPeakDps() { return dpsPeak; }

/** BO1 — LE PIC DE 5 S : le MEILLEUR DPS d'une fenêtre glissante de 5 s sur
 *  les 60 dernières secondes (TOUS les dégâts, ultimes compris — noteDamage
 *  entend tout). Lu au SPAWN des boss (boss.js) : la base mono-cible
 *  sous-estime la puissance RÉELLE (combats passés, ultimes, trophées) — LE
 *  PIC la porte. L'historique est vierge au début de partie (pas de pic faux). */
export function dpsPic() {
  let m = 0;
  for (let i = 0; i < HIST_60; i++) { const v = dmgHist60[i]; if (v > m) m = v; }
  return m;
}

/** DIF2a — LE DRAPEAU DE BURST : main.js l'appelle pendant qu'un ULTIME est en
 *  cours OU que la Déferlante est active (ex. `setDpsBurst(dflT > 0 || <ultime>)`
 *  dans la boucle de jeu ; voir rapport dif2a.md). Les secondes marquées sont
 *  EXCLUES de dpsSoutenu(). Non branché → tout reste INCLUS et la médiane seule
 *  suffit déjà à écarter les pics (le pic tient quelques secondes sur 60). */
export function setDpsBurst(on) { dpsBurst = !!on; }

/** DIF2a (13/12, validé par le joueur ; à affiner avec les stats réelles) — LE
 *  DPS SOUTENU MONO-CIBLE DE MESURE : la MÉDIANE des DPS par seconde sur les ~60
 *  dernières secondes de combat (dmgHist60), HORS secondes burst (ultime /
 *  Déferlante — setDpsBurst). C'EST la base des PV des boss (boss.js) : le pic
 *  de foule (dpsPic, jusqu'à ×20 le soutenu) ne la gonfle plus — l'« éponge »
 *  de la vague 32 (Architecte 190 M PV = 860 s de feu) meurt ici. Renvoie 0 si
 *  RIEN d'écrit encore (début de partie) → boss.js retombe sur bossBaseDps().
 *  Zéro allocation : tampon de tri pré-alloué, sous-vue triée sur place. */
export function dpsSoutenu() {
  const n = Math.min(HIST_60, histWRot); // secondes RÉELLEMENT écrites depuis le reset
  let m = 0;                             // secondes éligibles (burst OFF)
  for (let i = 0; i < n; i++) if (!histBurst[i]) medBuf60[m++] = dmgHist60[i];
  if (m === 0) return 0;                 // pas encore de mesure → repli bossBaseDps()
  const s = medBuf60.subarray(0, m);
  s.sort();                              // Float32Array : tri NUMÉRIQUE de la tranche, en place
  return m & 1 ? s[(m - 1) >> 1]          // médiane : valeur du Milieu (impair) ou MOYENNE des 2 (pair)
               : (s[(m >> 1) - 1] + s[m >> 1]) * 0.5;
}

/** DIF2a — la GÉNÉRATION de reset du DPS : chaque startOrRestart (nouvelle
 *  partie ET saut quantique — tous les deux passent par resetDmgRing) l'incrémente.
 *  Lu par boss.js pour remettre son garde-fou (lastBossHp) à 0 aux deux mêmes
 *  événements — sans appel main.js supplémentaire. */
export function ringResets() { return ringResetsN; }

/** X23b-BIS — LE DPS RÉEL DU JOUEUR QUI FIXE LA VIE DES BOSS : moyenne
 *  glissante sur ~60 s de combat, TOUT compris (évolutions, élan, escadrille,
 *  modules — noteDamage enregistre TOUTES les sources) et SANS compensation
 *  (ni √EVO_GAIN, ni ÷élan : pvDpsMeasure reste la loi des VAGUES, pas des
 *  boss). Lu au SPAWN du boss seulement. */
export function bossDps() {
  let s = 0;
  for (let i = 0; i < RING_B; i++) s += dmgRingB[i];
  return s / Math.min(RING_B, dmgFilledB);
}

/* X16f-bis : playerPower() (LE CLIQUET) et ADAPT sont MORTS — plus aucun
 * calcul de PV ne les lit. Le régulateur (REGUL + noteBossFight, plus haut)
 * mesure DIRECTEMENT ce qu'on veut régler : le temps de vie SOUS LE FEU. */

/** Remet l'anneau à zéro (nouvelle partie). */
export function resetDmgRing() {
  dmgRing.fill(0);
  dmgIdx = 0;
  dmgAcc = 0;
  dmgFilled = 1;
  dmgRingB.fill(0); // X23b-BIS : la fenêtre BOSS repart NUVE comme l'autre
  dmgIdxB = 0;
  dmgAccB = 0;
  dmgFilledB = 1;
  dmgRingS.fill(0); // BO1 : la fenêtre 5 s et SON HISTORIQUE repartent NUVEs
  dmgIdxS = 0;
  dmgFilledS = 1;
  dmgHist60.fill(0);
  dmgIdxW = 0;
  histBurst.fill(0); // DIF2a : le masque burst et SON COMPTEUR repartent NUVEs
  histWRot = 0;      // DIF2a : la médiane repart de zéro (dpsSoutenu() = 0 → repli bossBaseDps)
  dpsBurst = false;  // DIF2a : aucun burst hérité de la partie morte
  ringResetsN++;     // DIF2a : une génération naît — boss.js (lastBossHp) la lit
  dmgTotal = 0; // X5b : le cumul de run repart avec l'anneau
  dpsPeak = 0; // X24c : LE PIC DE RUN repart à ZÉRO (nouvelle partie)
  bossDmgAll = 0; bossSecsAll = 0; bfOpen = false; bfStartDps = 1; bfSecs0 = 0; // X24 : la mesure MONO-CIBLE repart NUVE
  REGUL.k = 1; REGUL.bossK = 1; // X16f-bis : le régulateur repart de la table — SAUT QUANTIQUE COMPRIS
  TROPHY.n = 0; // P1 : les trophées meurent avec la partie (sonde `tro`)
  evoG = 1;                 // X16i : ni évolution, ni gain — la mesure est NUVE
  // S2b : `elMo = 1;` SUPPRIMÉ — la variable est morte avec l'ÉLAN ; l'affectation
  // (module strict) lançait « ReferenceError: elMo is not defined » au démarrage.
}
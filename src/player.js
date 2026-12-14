// Le vaisseau du joueur : déplacements clavier/souris, tirs (MODULES d'armes
// cumulables — R3a), bouclier, dégâts/invincibilité.
import { W, H, COLORS, BOUCLIERS_MAX } from './constants.js'; // X16b : le plafond des boucliers — vies en plus
import { treeFx } from './arbre.js'; // X11c : AFFÛTAGE de l'ARBRE ✧ — multiplicateur de dégâts du canon
import { makeBullet, HOMO_LIFE } from './projectiles.js';
import { SHIPS, drawShipShape, CLOSE_RANGE, DEFLECT } from './ships.js'; // X18c : drawSatellite/SAT_R/MIRROR_R/BOOST_CAPS sont MORTS — satellites, aura miroir et couronnes ont quitté le vaisseau
import { MODULES, MODULE_ORDER, MAX_VOLLEY, MISSILE_EVERY, SHOTS_BY_LEVEL, RATE_BY_LEVEL, SIDE_SHOT_W, MIN_FIRE, MODULE_GUN } from './modules.js'; // X18c : drawCrystal/drawModuleLevel ne dessinent plus AUTOUR de la coque (cristaux → ligne Build, niveaux → icônes du HUD) · X23 : MODULE_TIME/CRYSTAL_NEED sont MORTS (modules permanents)
import { drawPatronGears } from './patrons.js'; // X4c : le vaisseau raconte le build · X10b : PATRONS (couleurs de classe)
import { drawShipHull, drawGestureGauge, MFX0, RUN_HEAT } from './vaisseaux.js'; // X14a2 : la coque CUITE du VAISSEAU de la table · X14a3 : L'INDICATEUR du geste sous la coque · X13e : RUN_HEAT — l'ANCRE alourdit (vitesse ×0,6)

const SPEED = 340;           // px/s au clavier
// X13e — LA SOIE DU TISSERAND mord PLUS LONGTEMPS mais moins fort : ×0,5 de
// vitesse pendant 1,5 s (la durée est posée par main.js — ship.filT).
const FIL_SLOW_W = 0.5;     // X13e : ×cette vitesse après un fil (était 0,45 / 1 s)
const ANCRE_W = 0.6;       // X13e CHALEUR « ANCRE » : vitesse ×0,6 …
const SHIP_HALF_W = 14;      // demi-largeur de la boîte de collision
const SHIP_HALF_H = 16;
export const FIRE_INTERVAL = 0.14;   // cadence de base (s) — B : +20 % (l'ancien 0,17) · X8a : exporté — le panneau « EFFETS ACTIFS » lit la vraie cadence
export const BULLET_SPEED = 540; // px/s — exporté : le banc anticipe SA propre cadence de tir
// X10a : SHIELD_MAX est MORTE avec les points de bouclier — le déflecteur
// (table DEFLECT, ships.js) a remplacé la pile d'anneaux par UN arc.
// ——— X13e LA LIBERTÉ DE MOUVEMENT : la zone de vol des 35 % du BAS est MORTE.
// Le vaisseau vole PARTOUT sous la bande du HUD — les bornes (zTop/zBot) vivent
// SUR le vaisseau (reset ci-dessous) : main.js peut les repousser pour une zone
// de boss et la CHARGE du Bélier suit LES MÊMES bornes. X23c : le curseur hors
// de l'aire ne fige plus rien — main.js BORNE la position au bord le plus proche.
const SHIP_TOP0 = 64;         // px : plancher par défaut — sous la bande du HUD
// X18c : CR_ORBIT_R (rayon d'orbite des cristaux) est MORT — les cristaux ont
// quitté l'orbite du vaisseau ; leur bonus se lit dans la ligne ◆ du Build.
// ——— X10b BÉLIER — la CHARGE : montante VITE (l'impact se lit), retombée
// PLUS LENTE (le retour respire). Les dégâts de la ruée vivent dans main.js.
export const CHARGE_UP = 690; // px/s de la ruée (X14a2 : vers le curseur — 220 px ≈ 0,32 s) — exporté : main.js la lit pour sa durée
// ——— X14a1 : L'ESQUIVE (façon Hades, X13b) EST MORTE — clic, Maj et
// double-toucher ne la lancent plus ; le clic GAUCHE MAINTENU ne fait que
// TIRER (fireHeld — main.js). La CHARGE du Bélier (`this.dash` ci-dessous)
// lui reste : c'est sa compétence, pas un geste partagé. L'arbre ✧ ne donne
// plus de charges : son 3ᵉ nœud est devenu « TIR PRESSÉ » (cadence, arbre.js).
// X10b BLOC — la part de dégât de CHAQUE obus rendue en ZONE à l'impact.
// ——— X16i : LES CONSTATS DES ÉVOLUTIONS DE PROJECTILES (table EVOLUTIONS,
// vaisseaux.js) — des CONSTANTES NUES lues par shoot() : le STAND (tools/
// stand.cjs, build moyen) les étalonne dans la bande ×2,0…×2,6 du tir remplacé
// (cible unique ET formation — « chaque évolution est un VRAI PIC »).
// Zéro allocation : rien n'est recopié.
export const AIG_N = 9;             // ÉVENTAIL D'AIGUILLES : 9 aiguilles…
export const AIG_HALF = 0.6109;     // …sur ±35° (rad) — chacune PERCE 1 de PLUS
                                    // (X16m : ±26° essayé — la formation du STAND
                                    // y perdait des aiguilles (×1,86) et les vagues
                                    // n'y gagnaient rien : c'est la MARGE des
                                    // PETITES cibles qui porte, voir AIG_SMALL)
export const AIG_W = 0.6;           // X16m : le poids de l'AIGUILLE — 0,5 avant
                                    // (la marge AIG_MARGIN fait voir 3-5 aiguilles
                                    // sur une cible unique LOINTAIN) ; ×1,2 pour
                                    // rendre la bande du STAND aux DEUX cibles
                                    // après AIG_SMALL 0,22 (form ×1,89 → ~×2,3).
export const NUAGE_N = 8;           // NUÉE DE MICRO-MISSILES : 8 petits guidés…
export const NUAGE_W = 0.37;        // …chacun à ce poids (la CIBLE les attire TOUS).
                                    // X16i2 : étalonné (0,62 donait ×3,6/×3,9 — hors
                                    // bande) : 0,37 → ×2,1 single / ×2,3 form.
export const GLACE_K = 2.4;         // X16i GLACE : la bille de gel MORD PLUS FORT que
                                    // la bille qu'elle remplace (l'évolution est la
                                    // RÉCOMPENSE) — étalonné au STAND X16i. Le gel
                                    // passe par la jauge (FROST.GLACE, jamais d'arrêt).
export const ICE_COL = '#9ff3ff';   // GLACE : la bille de gel (sprite CUIT 6×12)
function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

export class Ship {
  constructor(kind = 'orbiteur') {
    this.reset(kind);
    // W2 : LE CÂBLE DU BUILD — posé ICI (jamais dans reset, qui repasse à
    // chaque partie) : main.js y branche le recalcul des points de build.
    this.onBuildChange = null;
  }

  /** (Re)démarre avec un modèle de la flotte ('eclair'|'orbiteur'|'braseur'). */
  reset(kind) {
    if (kind && SHIPS[kind]) this.kind = kind;
    const s = SHIPS[this.kind];
    this.s = s;                        // stats du modèle (voir ships.js)
    this.halfW = SHIP_HALF_W * s.hitMul; // la boîte de collision suit le modèle
    this.halfH = SHIP_HALF_H * s.hitMul;
    this.livesAtStart = s.startLives;    // lu par main.js au lancement
    // X16b LES BOUCLIERS SONT DES VIES EN PLUS : 0 à BOUCLIERS_MAX boucliers —
    // plus de CHRONOMÈTRE d'arc : un bouclier tient TANT QU'IL RESTE. Il saute
    // à la place d'une vie quand un ennemi touche le bas (main.js onLand) et
    // garde l'arc bleu élargi ± WIDE ° autour de la coque tant qu'il en reste UN.
    this.boucliers = 0;
    // X11a — LA SOIE DU TISSERAND : un fil traversé ralentit le vaisseau 1 s
    // (main.js pose filT ; la vitesse multiplie par FIL_SLOW_W tant qu'il court).
    this.filT = 0;
    // X13c — LA MORSURE DE SIGNATURE : sigT court après une attaque signature
    // (main.js sigBite) — le CANON TIRE À 50 % pendant ce temps (cadence ×2 en
    // intervalle). Jamais de perte durable : l'horloge se solde toute seule.
    this.sigT = 0;
    // PW2 (v0.52.1) — LA DÉFERLANTE : dits posés par main.js (jauge pleine →
    // 6 s) — `dfl` double la cadence dans shoot() ; `dflPierce` (+2 par tir)
    // est lu APRÈS shoot() dans main.js. Zéro état caché : ce sont des FLAGS.
    this.dfl = false;
    // X13e — L'AIRE LIBRE : le vaisseau vole sous la bande du HUD, PARTOUT.
    // (main.js ne pousse zTop que pour la bande-piston du MONOLITHE ; les
    // clamps de update/startEsq lisent CES deux nombres, jamais une constante.)
    this.zTop = SHIP_TOP0;
    this.zBot = H - 28;

    // Surclassements de run : remis à neutre ici, grossis ensuite par main.js
    // (bonus du hangar au lancement, puis choix entre les vagues).
    this.upFire = 1;      // diviseur de cadence (× plus grand = tire plus vite)
    this.upDmg = 1;       // multiplicateur de dégâts
    this.upSpeed = 1;     // multiplicateur de vitesse
    this.upPierce = 0;    // ennemis traversés par les tirs de base (TRANCHEE)
    this.glass = false;   // X1 : CANON DE VERRE — la proximité rapporte moins
    this.upGraze = 1;     // multiplicateur de la zone de graze (RÉSONANCE)
    this.magnet = 0;      // rayon d'attraction des bonus (AIMANT), 0 = inactif
    this.sideW = SIDE_SHOT_W; // X4b : le POIDS des tirs latéraux — le duo SALVE
                              // PARFAITE (hex+tri) le porte à 1 : plus de punition.
    this.volleyN = 0;     // X10b : le NOMBRE RÉEL de plombs de la dernière salve
                          // (S2 : l'ancien lecteur SURCHARGE est mort — champ gardé)
    // X9a — L'ATELIER : les multiplicateurs achetés à l'or ● (niveaux ILLIMITÉS,
    // coût ×1,07). Remis à neutre par run ; posés par main.js (atelier.js) à
    // chaque achat — lus dans shoot(), jamais recalculés là.
    this.atlDmg = 1;         // multiplicateur de dégâts (CANON)
    this.atlFire = 1;        // multiplicateur de cadence (CADENCE)

    // Boosts temporaires ramassés en vol (secondes restantes, 0 = éteint) :
    // MIROIR renvoie TOUTE orbe qui touche la coque, FANTÔME rend intangible
    // (main.js gère les collisions). PRISME n'est plus un boost : c'est un
    // MODULE (ci-dessous).
    this.mirror = 0;
    this.ghost = 0;
    // X16j — la TEINTE BRÈVE de ramassage (0,3 s : drawShipHull blanchit la
    // coque ; l'icône de la capsule vit dans la barre du haut).
    this.pickT = 0;
    this.grazeArcT = 0;   // F1 : l'arc blanc du FRÔLEMENT (0,15 s — posé par main.js)
    // BAL-B — les MULTIPLICATEURS des effets pénalisants des boss (1/1/0 = NEUTRE,
    // remis ici à chaque reset) : fxSpeed plie la VITESSE (×0,6 ralenti · ×0
    // pétrifié — FX1 : le vaisseau est ROOT, il tire toujours), fxFire
    // l'INTERVALLE de tir (2 = cadence ×0,5 — brûlé), fxSpread dévie les tirs en
    // RADIANS (±18° — désorienté, lu au tir côté main.js). Posés par main.js.
    this.fxSpeed = 1;
    this.fxFire = 1;
    this.fxSpread = 0;
    this.judgeGlow = false; // C2 : JUGEMENT DE FER — le drapeau du ROUGEAI (posé chaque frame par main.js)

    // ——— MODULES D'ARMES (R3a → X23) : cinq slots, un objet chacun — nés ICI
    // (par run, jamais par frame). lvl 0 = éteint ; X23 : tout module RAMASSÉ
    // est PERMANENT pour la partie (`perma` vrai dès le premier niveau) — plus
    // d'horloge (`time`), plus de compteur (`cnt`), plus de cristallisation :
    // le niveau ne redescend JAMAIS.
    this.mods = {};
    for (const id of MODULE_ORDER) this.mods[id] = { lvl: 0, perma: false };
    this.misT = 0;                   // compteur de missiles (tirs depuis le dernier)

    // X4c : LE VAISSEAU RACONTE LE BUILD — paliers 0..3 par patron (greffes
    // CUITES) + couleur des tirs du PATRON DOMINANT. main.js (syncPatronGear)
    // les recalcule seulement quand le build change, jamais par frame.
    this.gear = { tri: 0, cer: 0, car: 0, hex: 0, spi: 0, hexBase: 0 }; // X6a : hexBase = drone PROPRE (RUCHE)
    this.bulletColor = COLORS.bullet; // défaut : le cyan clair de la flotte

    // X10b : LA CLASSE DU CHANTIER NAVAL — coque de base (`hull` = id de la
    // classe, posée par main.js au lancement ; '' = coque de la flotte), son
    // déflecteur PROPRE (arcHalf — ORBE ±45°, BÉLIER ±40°), la morsure de ses
    // renvois (retMul — ORBE ×2) et sa table mfx FUSIONNÉE (computeLoadout :
    // les bonus de maîtrise lus en combat — zéro recalcul par frame).
    this.hull = '';
    this.curve = 0;        // (VORTEX est retiré : plus aucune classe ne courbe)
    this.arcHalf = DEFLECT.HALF; // l'arc de base du déflecteur (X10a)
    this.retMul = 1;       // × dégâts des orbes renvoyées (ORBE : 2)
    this.ailMul = 1;       // × dégâts des ailiers (RUCHE : 1,5)
    this.actCdMul = 1;     // × recharge de l'actif (paliers de maîtrise)
    this.mfx = MFX0;       // …remplacée par la COPIE de run au lancement
    this.fireAct = 1;      // X10b RAFALE : × cadence posé par main.js (FLÈCHE)
    this.dmgAct = 1;       // …et × dégâts — S2 : l'ÉLAN qui l'écrivait est MORT,
                           // il RESTE À 1 pour toute la vie du vaisseau (lecture seule)

    // X14a2 LES GESTES DU CLIC GAUCHE — les horloges sont POSÉES par main.js
    // et LUES par le dessin (la recharge se voit) : actT = secondes de la
    // fenêtre restante ; actCdMax/actCd = la recharge du geste (0 = prêt).
    this.actT = 0;
    this.actDur = 1;
    this.actCdMax = 0;     // > 0 dès qu'un geste a une recharge (parade, charge)
    this.actCd = 0;

    // X14a2 L'ÉTAT DES GESTES — né ICI (remis à NU par run, jamais par frame) :
    // surge = surrégime (FLÈCHE) · marked = la CIBLE (TRAQUEUR) · armT =
    // l'armement des pistons (BÉLIER, 0..1 s) · gun/gunCol/gunRange/hullTint =
    // les DONNÉES du vaisseau (posées par main.js depuis la table VAISSEAUX).
    this.gun = 'salve';
    this.gunCol = COLORS.bullet;
    this.gunRange = 0;     // > 0 : la rafale S'ÉTEINT à cette portée (px)
    this.hullTint = '';    // teinte CAMÉLÉON de la coque (paliers 2/5/9)
    this.evo = '';         // X16d : l'ÉVOLUTION tenue ce run ('' = aucune — table EVOLUTIONS)
    this.evoBoost = 1;     // X16i : le RENFORT des cartes d'origine (+15 %/exemplaire —
                           // posé en ABSOLU par les `apply` de cards.js, lu par evoDps)
    this.surge = 0;        // 0..1 — la montée du surrégime
    this.marked = null;    // l'ennemi MARQUÉ (réticule rouge tournant)
    this.armT = 0;         // pistons armés à 1 s maintenus (BÉLIER)
    this.spe = '';         // ARB6 : LA spécialité équipée (posée par main.js au lancement)
    this.gfab = 0;         // ARB6 PILOTE FANTÔME : le double EXISTE (1 s de course en anneau)
    this.ghx = 0;          // …sa position rejouée avec 1 s de RETARD (échantillonnée par main.js)
    this.ghy = 0;

    // X14a2 LA RUÉE (BÉLIER) : l'objet FIXE — sa direction (dx/dy, vers le
    // curseur) est POSÉE au relâchement par main.js ; trav = distance parcourue.
    this.dash = { on: false, dx: 0, dy: -1, trav: 0 };

    // X14a2 LES DRONES DU PORTE-ESSAIM : pool FIXE de 12 (né ICI, relu à
    // chaque run) — x/y = position MONDE, a = phase d'orbite, cool = horloge
    // de frappe/ponte, out = 1 DEHORS (son alvéole s'éteint), 0 en orbite.
    this.drones = this.drones ?? [];
    for (let i = 0; i < 12; i++) {
      const d = this.drones[i] ?? (this.drones[i] = { x: 0, y: 0, a: 0, cool: 0, out: 0 });
      d.x = W / 2; d.y = H - 60;
      d.a = (i / 12) * Math.PI * 2;
      d.cool = 0.5 + i * 0.13; // décalées : la ponte rend SEREIN
      d.out = 0;
      d.reb = 0;               // X16d : l'horloge de RECONSTRUCTION (kamikazes)
    }
    this.droneN = 0;       // drones VIVANTS du run (6 + palier 25, plafond 12)

    // ARB5 REINE (Drones III) : les DRONES PONDUS — pool FIXE de 6, mort-nés
    // (t = 0). eggDrone() les REMPLIT (1 kill sur 10) ; dronesTick les fait
    // voler et les MOURT en lumière à 0 s. Zéro allocation en combat.
    this.drT = this.drT ?? [];
    for (let i = 0; i < 6; i++) {
      const q = this.drT[i] ?? (this.drT[i] = { x: 0, y: 0, a: 0, cool: 0, t: 0 });
      q.t = 0; q.cool = 0.3 + i * 0.1;
    }

    // (onBuildChange vit dans le CONSTRUCTOR — reset() ne le touche jamais.)

    // X18c — LES SATELLITES DE LA FLOTTE SONTS MORTS : `this.orbit` n'a plus
    // jamais été allumé depuis X14a2 (« les satellites de la FLOTTE morte ») —
    // orbite, phase et rechargement partent avec eux (code mort retiré).

    this.x = W / 2;
    this.y = H - 60;
    this.pvx = 0;         // X16g : vélocité RÉELLE de la frame (px/s) — lue par
    this.pvy = 0;         // la visée ANTICIPÉE (0,4 s) des tireurs ennemis
    this.cooling = 0;     // cooldown de tir (s)
    this.invincible = 0;  // invincibilité post-dégât (s)
    this.time = 0;        // horloge d'animation (flamme du moteur)
  }

  /** Applique un bonus ramassé — 'shield' seulement ; le reste passe par
   *  applyPowerType (main.js), qui route vers addModule / les boosts horaires.
   *  X16b : la capsule BOUCLIER donne +1 BOUCLIER (plafond BOUCLIERS_MAX) —
   *  l'arc élargi tient TANT QU'UN bouclier reste, plus de durée. */
  applyPower(type) {
    if (type === 'shield') this.boucliers = Math.min(BOUCLIERS_MAX, this.boucliers + 1);
    return type;
  }

  /** X10a : le dégât D'UN tir du joueur (base × run × atelier) — l'orbe
   *  renvoyée par le déflecteur en vaut DEFLECT.RET_MUL fois (main.js). */
  shotBaseDmg() { return this.s.dmg * this.upDmg * this.atlDmg * treeFx.dmg * (this.midasK ?? 1); } // X11c : le nœud AFFÛTAGE mord ICI (tout le canon suit) · O1 : midasK = la MAIN D'OR active (× dégâts — posée par main.js, expirée avec skT[1])

  /** X16i — LA DPS EFFECTIVE DU TIR CLASSIQUE : UNE SEULE loi, lue par TOUTES
   *  les évolutions (rayon LASER, cônes, arcs, drones — main.js evoDps()).
   *  Le plomb central PLEIN + les latéraux AU POIDS (école X1 : sideW), divisé
   *  par l'INTERVALLE RÉEL (RATE/rapid · upFire · atlFire · fireAct du
   *  SURRÉGIME · arbre). X16i CAUSE 1 : `dmgAct` MANQUAIT (PUISSANCE / CIBLE
   *  marquée / gestes — le laser et les cônes perdaient ces bonus) + le
   *  CANON COMPOSÉ (×1,15 au surrégime ≥ 80 %) : le SARRASIN complet de
   *  shoot() vit ICI, jamais de recopie partielle. */
  salveDps() {
    const shots = Math.min(MAX_VOLLEY, SHOTS_BY_LEVEL[this.mods.triple.lvl] + (this.multiN | 0));
    const compose = this.composeP && this.surge >= 0.8 ? 1.15 : 1; // X14c1 : la même loi que shoot()
    // REV-B : le POIDS de la salve suit LA MÊME règle G1 que shoot() —
    // `even ? i <= 3 : i === mid` portent PLEIN, les autres valent sideW
    // (l'ancien `1 + (shots-1)·sideW` sous-estimait d'environ ×1,5 les
    // niveaux PAIRS : TRIPLE 2 / MULTI-TIR). Même somme que la fusion L708.
    const even = shots % 2 === 0;
    const mid = (shots - 1) / 2;
    let wSum = 0;
    for (let i = 0; i < shots; i++) wSum += (even ? i <= 3 : i === mid) ? 1 : this.sideW;
    const nominal = this.shotBaseDmg() * this.dmgAct * compose * wSum;
    const iv = Math.max(MIN_FIRE,
      (FIRE_INTERVAL * this.s.fireMul)
      / (RATE_BY_LEVEL[this.mods.rapid.lvl] * this.upFire * this.atlFire * this.fireAct * (1 + treeFx.cad))
      * (this.sigT > 0 ? 2 : 1)
      * (this.dfl ? 0.5 : 1) * this.fxFire); // REV-B : la DÉFERLANTE (PW2) double la cadence RÉELLE (shoot L399 / obus L581) — le DPS doit la voir aussi · BAL-B : BRÛLÉ (fxFire = 2) l'amenuise aussi
    return nominal / iv;
  }

  /**
   * RAMASSAGE D'UN MODULE (R3a → X23 PERMANENT) : niveau +1 — et le module
   * est GARDÉ pour toute la partie. Plus d'horloge, plus de compteur, plus de
   * cristallisation : le niveau ne redescend JAMAIS (la carte DOUBLE CRISTAL
   * et ses cousins sont MORTS).
   * @returns 'level' | null
   */
  addModule(type) {
    const m = this.mods[type];
    if (!m) return null;
    m.lvl = Math.min(MODULES[type].max, m.lvl + 1);
    m.perma = true;               // X23 : permanent dès le premier ramassage
    this.onBuildChange?.();       // W2 : le build a grandi — main.js recalculera
    return 'level';
  }

  /** @param input {{ keys: Set<string>, pointer: {x,y,down,active} }} */
  update(dt, input) {
    this.time += dt;
    const px0 = this.x, py0 = this.y; // X16g : l'ORIGINE de la frame — sa vélocité se calcule à la sortie
    if (this.cooling > 0) this.cooling -= dt;
    if (this.invincible > 0) this.invincible -= dt;
    if (this.mirror > 0) this.mirror -= dt;
    if (this.ghost > 0) this.ghost -= dt;
    if (this.pickT > 0) this.pickT -= dt; // X16j : la teinte du ramassage meurt
    if (this.grazeArcT > 0) this.grazeArcT -= dt; // F1 : l'arc du frôlement s'éteint en 0,15 s

    if (this.filT > 0) this.filT -= dt; // X11a : la soie séchée (le fil lâche sa prise)
    if (this.sigT > 0) this.sigT -= dt; // X13c : la morsure de signature se solde

    // X23 : PLUS D'HORLOGE DE MODULES — ils sont permanents, le niveau ne
    // retombe jamais (l'ancienne boucle « modules TEMPORAIRES » est morte).

    // — Déplacements : clavier en priorité, sinon suivi lissé du pointeur.
    let dx = 0;
    let dy = 0;
    if (input.keys.has('ArrowLeft') || input.keys.has('KeyA')) dx -= 1;
    if (input.keys.has('ArrowRight') || input.keys.has('KeyD')) dx += 1;
    if (input.keys.has('ArrowUp') || input.keys.has('KeyW')) dy -= 1;
    if (input.keys.has('ArrowDown') || input.keys.has('KeyS')) dy += 1;

    // X11a — UN SEUL multiplicateur de vitesse, lu par tous les déplacements :
    // la soie du TISSERAND le fait passer à ×0,5 pendant sa morsure (1,5 s —
    // X13e). L'ANCRE (chaleur) le plie à ×0,6 — les deux se CUMULENT.
    const vmul = this.s.speedMul * this.upSpeed * (this.filT > 0 ? FIL_SLOW_W : 1) * (RUN_HEAT.ancre ? ANCRE_W : 1) * this.fxSpeed; // BAL-B : fxSpeed plie la vitesse — FX1 : ×0,6 RALENTI · ×0 PÉTRIFIÉ (ROOT — le tir continue)

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy); // diagonale non accélérée
      this.x += (dx / len) * SPEED * vmul * dt;
      this.y += (dy / len) * SPEED * vmul * dt;
    } else if (input.pointer.active && input.pointer.in !== false) {

      // X9a-bis : le PILOTE AUTOMATIQUE (`pointer.fly`) va vers sa cible à la
      // VITESSE NORMALE du vaisseau — comme un joueur au clavier. L'ancien
      // lissage exponentiel « téléportait » le vaisseau d'un bond.
      if (input.pointer.fly) {
        const tx = input.pointer.x - this.x;
        const ty = (input.pointer.y ?? this.y) - this.y;
        const d = Math.hypot(tx, ty);
        if (d > 1.5) { // pas d'oscillation au repos : on s'ARRÊTE sur la cible
          const step = Math.min(d, SPEED * vmul * dt);
          this.x += (tx / d) * step;
          this.y += (ty / d) * step;
        }
      } else {
        // Lissage exponentiel : le vaisseau "suit" la souris / le doigt.
        const k = Math.min(1, dt * 14 * vmul);
        this.x += (input.pointer.x - this.x) * k;
        // X13e — la CIBLE suit le curseur PARTOUT (l'aire est libre) ; seul son
        // bord bas borne le vol. X23c : la branche sautée ne s'utilise plus —
        // pointer.in reste VRAI, le curseur hors de l'aire glisse sur le bord.
        const ty = clamp(input.pointer.y, this.zTop + this.halfH, this.zBot - this.halfH);
        this.y += (ty - this.y) * k;
      }
    }

    // Confinement dans l'AIRE LIBRE (X13e) : sous la bande du HUD, au-dessus
    // de la ligne de survol — zTop/zBot vivent sur le vaisseau (reset).
    // X14d : LES BORDS SONT DEVRÉS — le vaisseau va jusqu'au BORD DE L'ÉCRAN
    // (centre borné à [halfW, W−halfW]) : plus aucun recoin intouchable.
    this.x = clamp(this.x, this.halfW, W - this.halfW);
    this.y = clamp(this.y, this.zTop + this.halfH, this.zBot - this.halfH);

    // X14a2 CHARGE (BÉLIER) : la ruée COURT vers le curseur — dx/dy sont POSÉS
    // au relâchement par main.js. Elle est INVULNÉRABLE (main.js), PERCUTE et
    // REPOUSSE tout ce qu'elle traverse (belierTick) ; chargeDist la borne,
    // puis elle S'ARRÊTE NET (pas de retour — le geste est unique).
    if (this.dash.on) {
      this.dash.trav += CHARGE_UP * dt;
      this.x += this.dash.dx * CHARGE_UP * dt;
      this.y += this.dash.dy * CHARGE_UP * dt;
      if (this.dash.trav >= this.mfx.chargeDist) this.dash.on = false;
      // X13e : l'aire libre ET les bords bornent aussi la charge.
      // X14d : les bords sont DÉVRÉS (comme le confinement ci-dessus).
      this.x = clamp(this.x, this.halfW, W - this.halfW);
      this.y = clamp(this.y, this.zTop + this.halfH, this.zBot - this.halfH);
    }

    // X18c — les satellites sont MORTS : plus d'orbite à animer, plus de
    // rechargement à décompter (main.js ne demande plus ce qu'ils dévorent).

    // X16g — LA VÉLOCITÉ RÉELLE DE LA FRAME : la visée ANTICIPÉE (0,4 s) des
    // tireurs ennemis la lit — clavier, pointeur ET ruée compris (UN seul
    // nombre fiable, quel que soit le pilotage ; zéro allocation).
    this.pvx = dt > 0 ? (this.x - px0) / dt : 0;
    this.pvy = dt > 0 ? (this.y - py0) / dt : 0;
  }

  /**
   * À appeler pendant que le tir est enfoncé (Espace / clic maintenu).
   * Renvoie un tableau de Bullet (vide si le cooldown n'est pas écoulé).
   * R3a : TOUS les modules actifs s'appliquent EN MÊME TEMPS — TRIPLE 3 +
   * PERCE 2 + PRISME 1 donne un éventail de tirs perçants qui ricochent.
   * La salve est bornée à MAX_VOLLEY (perfs) : au-delà, c'est la DENSITÉ
   * qui gagne, pas le nombre de plombs.
   */
  shoot() {
    if (this.cooling > 0) return [];
    const M = this.mods;

    // Cadence (S1) : base × RATE_BY_LEVEL[niveau RAPIDE] — le module CUMULE
    // jusqu'au niveau 7 ; upFire (hangar + améliorations) divise simplement
    // l'intervalle. X9a : atlFire (l'ATELIER, +2 %/niveau) multiplie ICI.
    // X10b : fireAct (RAFALE de la FLÈCHE) divise aussi l'intervalle — ×3.
    // PLANCHER ABSOLU de 45 ms entre deux salves, QUELLES que soient les cartes.
    // X13c : la MORSURE DE SIGNATURE (sigT) fait tirer le canon À 50 % —
    // l'intervalle DOUBLE pendant la fenêtre (jamais de perte durable).
    this.cooling = Math.max(MIN_FIRE,
      (FIRE_INTERVAL * this.s.fireMul) / (RATE_BY_LEVEL[M.rapid.lvl] * this.upFire * this.atlFire * this.fireAct * (1 + treeFx.cad))
      * (this.sigT > 0 ? 2 : 1) * (this.dfl ? 0.5 : 1) * this.fxFire); // X14a1 : treeFx.cad — « TIR PRESSÉ » (nœud ✧ universel) rogne l'intervalle · PW2 : la DÉFERLANTE DOUBLE la cadence · BAL-B : BRÛLÉ ROGNE AUSSI (fxFire = 2 → cadence ×0,5)

    // X14e — LE CALCUL COMMUN DES DÉGÂTS : UNE SEULE loi, lue par TOUS les
    // canons (missile · bille · obus · rafale · drones · détonation · charge du
    // Bélier) — `shotBaseDmg()` = s.dmg × upDmg × atlDmg × treeFx.dmg (l'AAFÛTAGE
    // ✧ mord ICI : avant X14e il sautait cette salve-là) × dmgAct (le geste).
    const dmg = this.shotBaseDmg() * this.dmgAct; // PUISSANCE s'applique à toute la salve (X9a : l'ATELIER compris · X14a2 : la CIBLE marquée compris)
    // X14c1 CANON COMPOSÉ (FLÈCHE) : jauge de surrégime ≥ 80 % → +15 % de
    // dégâts sur TOUTE la salve (le `compose` pose aussi le perce, plus bas).
    const compose = this.composeP && this.surge >= 0.8;
    if (compose) dmg *= 1.15;
    const out = [];

    // ARB7 TAUREAU (spécialité BÉLIER) : PLUS DE TIR — la ruée EST l'arme (le
    // dash TRAVERSE et mord ×5 : belierTick). Le canon SE TAIT, c'est voulu.
    // ARB7 KAMIKAZE (spécialité DÉMOLISSEUR) : PAS DE TIR — chaque vie perdue
    // EXPLOSE (loseLife). Les deux spécialités vidangent la salve ENTIÈRE.
    if (this.spe === 'taureau' || this.spe === 'kamikaze') return out;

    // ——— X16d LES ÉVOLUTIONS : une SEULE tient la run (`this.evo`, table
    // EVOLUTIONS). ELLES TOUTES passent par le calcul commun ci-dessus (X14d/
    // X14e : `shotBaseDmg()` × dmgAct — modules et cartes continues de
    // s'appliquer). Le rayon LASER et les CÔNES du Bélier vivent dans main.js
    // (evoBeamTick / evoConeTick — ils sont CONTINUS : aucun
    // plomb). Les ÉCLAIRS partent en CROC-ARCS : un tir « arc » que la boucle
    // de main.js consomme sur place (sauts d'ennemi en ennemi, −15 %/saut).
    if (this.evo === 'laser') return out; // le rayon REMPLACE la salve
    if (this.evo === 'flammes' || this.evo === 'ondeb') return out; // cônes (main.js)
    if (this.evo === 'eclairs') {
      const b = makeBullet(this.x, this.y - 20, 0, this.bulletColor, dmg);
      b.tag = 'arc';                    // consommé par la boucle de main.js
      out.push(b);
      this.volleyN = 1;                 // le NOMBRE DE PLOMBS de la salve (S2 : plus de lecteur)
      return out;
    }

    // ——— X14a2 : LES SIX FAÇONS DE TIRER (table VAISSEAUX — `this.gun` est
    // posée par main.js au lancement). La SALVE ci-dessous (avec ses MODULEs)
    // sert à LA FLÈCHE et au petit canon du PORTE-ESSAIM ; la rafale du
    // BÉLIER passe par elle aussi (portée posée plus bas) ; les trois canons
    // spéciaux RENDENT leur salve ici.
    if (this.gun === 'missile') { // TRAQUEUR — missiles guidés LENTS ; MODULE_GUN les rend NOMBREUX
      const mk = this.marked && !this.marked.dead ? this.marked : null;
      const mk2 = this.marked2 && !this.marked2.dead ? this.marked2 : null; // X14c1 ŒIL DOUBLE
      const mkW = this.mfx.markMul * (this.markMulX ?? 1); // X14c1 PROPAGATION : le ×1,5 du transfert
      if (this.evo === 'nuage') { // ——— X16d NUÉE DE MICRO-MISSILES : 8 PETITS
        // missiles par salve, chacun à NUAGE_W — la CIBLE marquée les ATTIRE
        // TOUS (markMul porté par chacun). Les modules MISSILE/PERCE/PRISME
        // et TRIPLE suivent LA MÊME table que la salve (X14d).
        const mG = MODULE_GUN.missile.missile;
        const tG = MODULE_GUN.triple.missile;
        const spX = BULLET_SPEED * 0.52 * (1 + mG.speedPerLvl * M.missile.lvl);
        const dmX = dmg * (1 + mG.dmgPerLvl * M.missile.lvl) * NUAGE_W;
        const nX = Math.min(MAX_VOLLEY, NUAGE_N + tG.nPerLvl * M.triple.lvl
          + ((this.mfx.trSalveN | 0) || 0)); // C1 SALVE DOUBLE (TRAQUEUR) : +1-3 MICRO-missiles
        for (let k = 0; k < nX; k++) {
          const off = nX === 1 ? 0 : (k - (nX - 1) / 2) * 9; // serrés : une NUÉE
          const wk = k < NUAGE_N ? 1 : tG.w;                 // les excédents pèsent `w`
          const b = makeBullet(this.x + off, this.y - 14, -spX, this.gunCol, dmX * (mk ? mkW : 1) * wk);
          b.w = 4; b.h = 8;               // '#ff4d4d|4x8' CUIT — un micro-missile
          b.homing = true;                // guidés par steerHoming…
          b.life = this.mfx.missileLife;  // …aussi VIVANTS que leurs aînés
          b.tgt = mk;                     // LA CIBLE les attire TOUS (null : la menace proche)
          if (mk) b.hold = 1;             // L2 : tir MARQUE ACTIVE → cible FIXE ; sinon « le plus proche du projectile »
          b.pierceNu = true;
          b.pierce = MODULE_GUN.perce.missile.piercePerLvl * M.perce.lvl;
          b.shards = MODULE_GUN.prisme.missile.shardPerLvl * M.prisme.lvl;
          out.push(b);
        }
        this.volleyN = nX;
        this.railT = 0.35; // les RAILS LUISENT comme pour la salve
        return out;
      }
      // REV-B : `d` était MORT (jamais lu — le plomb de la boucle prend dm) et
      // d2 oubliait la base dm (niveau MISSILE + NID ×0,5). Voir plus bas.
      // X14c1 SALVE EN ÉCHO : une salve sur trois part avec +1 missile gratuit.
      let echo = 0;
      if (this.echoP && ((this.volN = (this.volN | 0) + 1) % 3 === 0)) echo = 1;
      const baseN = Math.max(1, (this.mfx.missileN | 0)) + echo
        + ((this.mfx.trSalveN | 0) || 0); // C1 SALVE DOUBLE (TRAQUEUR) : +1-3 missiles PAR SALVE
      // X14d — TABLE MODULE_GUN (modules.js), la même règle pour tous :
      // TRIPLE — +1 missile PAR niveau ; les EXCÉDENTS du canon de base ne
      // pèsent que `w` (55 %). MISSILE — chaque missile vole `speedPerLvl`
      // plus vite ET mord `dmgPerLvl` plus fort, par niveau. PERCE — chaque
      // missile traverse +1 ennemi par niveau (collision main.js). PRISME —
      // à l'impact, `shards` éclats vers la menace proche (main.js missileShards).
      const tG = MODULE_GUN.triple.missile, mG = MODULE_GUN.missile.missile;
      const nid = this.spe === 'nid-frelons'; // ARB6 NID DE FRELONS : ×2 de missiles, ×0,5 de force — ils ne meurent qu'à la MORT DE LEUR CIBLE (main.js)
      const n = Math.min(MAX_VOLLEY, (baseN + tG.nPerLvl * M.triple.lvl) * (nid ? 2 : 1));
      const sp = BULLET_SPEED * 0.52 * (1 + mG.speedPerLvl * M.missile.lvl);
      const dm = dmg * (1 + mG.dmgPerLvl * M.missile.lvl) * (nid ? 0.5 : 1);
      // REV-B : CIBLE MARQUÉE +100 % AUSSI POUR la cible unique (sans 2ᵉ marque,
      // `d` avec mkW était mort et la cible partait en dm NU) ; d2 dérive DE LA
      // MÊME BASE dm (facteur de niveau MISSILE + NID ×0,5 inclus — avec ŒIL
      // DOUBLE la 2ᵉ cible marquée mordait MOINS fort que la 1ʳᵉ) · X14c1 ŒIL DOUBLE.
      const d2 = mk2 ? dm * mkW : dmg;
      for (let k = 0; k < n; k++) {
        const off = n === 1 ? 0 : (k - (n - 1) / 2) * 13;
        const use2 = !!(mk2 && (k & 1)); // ŒIL DOUBLE : une salve sur deux mord la 2ᵉ cible
        const wk = k < baseN ? 1 : tG.w; // les missiles EXCÉDENTS ne mordent que `w`
        const b = makeBullet(this.x + off, this.y - 14, -sp, this.gunCol, (use2 ? d2 : dm * (mk ? mkW : 1)) * wk); // REV-B : le coefficient de marque s'applique AUSSI au plomb non-`use2` (NUAGE L452 le fait déjà)
        b.w = 6; b.h = 14;             // '#ff4d4d|6x14' CUIT (BULLET_SPRITE_LIST)
        b.homing = true;               // steerHoming le guide (cible posée : b.tgt)
        b.life = this.mfx.missileLife; // 2,5 s comme X13f — elles ne s'accumulent pas
        if (nid) { b.nid = 1; b.life = 8; } // ARB6 : NID — longue vie ; la mort de la cible les ÉTEINT (main.js)
        b.tgt = use2 ? mk2 : mk;       // CONVERGENCE sur la CIBLE (la seconde aussi)
        if (!nid && b.tgt) b.hold = 1; // L2 : tir MARQUE ACTIVE (bouton tenu) → cible FIXE ; sans marque : « le plus proche du projectile » à chaque image (le NID garde sa cible via b.nid)
        b.pierceNu = true;             // comme la salve : les NUÉEs ne filtrent rien
        b.pierce = MODULE_GUN.perce.missile.piercePerLvl * M.perce.lvl; // PERCE : il traverse
        b.shards = MODULE_GUN.prisme.missile.shardPerLvl * M.prisme.lvl; // PRISME : éclats d'impact
        if (this.evo === 'misis') b.zapJ = 3; // X16d MISSILES ÉLECTRIQUES : à l'impact, un éclair saute sur 3 ennemis proches (50 %)
        out.push(b);
      }
      this.volleyN = n;
      this.railT = 0.35; // X14a3 : les RAILS lance-missiles LUISENT quand un missile part
      return out;
    }
    if (this.gun === 'bille') { // RICOCHET — une bille qui rebondit de tout ; MODULE_GUN la rend multiple
      // ARB6 FLIPPER : RIEN ne part du vaisseau — LA bille permanente vit dans
      // main.js (flipBallTick) ; le vaisseau la RENVOIE, c'est tout son geste.
      if (this.spe === 'flipper') { this.volleyN = 0; return out; }
      // X14c1 ESSAIMD : +1 bille par salve · COUP DE QUEUE : les 3 billes
      // qui suivent la parade mordent ×2 (le compteur se pose à la parade).
      let cue = 1;
      if (this.cueSalves > 0) { cue = 2; this.cueSalves--; }
      const baseNb = Math.max(1, (this.mfx.billeN | 0) || 1);
      // X14d — TABLE MODULE_GUN : TRIPLE — +1 bille DEUX niveaux, à `w` (55 %) ·
      // PERCE — +1 rebond par niveau (bords ET ennemis) · PRISME — chaque
      // rebond mord `dmgPerLvl` de PLUS par niveau (champ b.prw, lu au
      // ricochet dans main.js) · MISSILE — un guidé bonus tous les N tirs,
      // COMME LA SALVE (pushGuide — la règle est la même pour tous les canons).
      const tG = MODULE_GUN.triple.bille;
      const nb = Math.min(MAX_VOLLEY, baseNb + tG.nPer2Lvl * ((M.triple.lvl / 2) | 0));
      const rich = this.mfx.bounceN + MODULE_GUN.perce.bille.bouncePerLvl * M.perce.lvl;
      const pach = this.spe === 'pachinko'; // ARB6 PACHINKO : la PLUIE tombe du HAUT de l'écran au lieu de partir du vaisseau
      for (let k = 0; k < nb; k++) {
        const off = nb === 1 ? 0 : (k - (nb - 1) / 2) * 14;
        const b = pach
          ? makeBullet(30 + Math.random() * (W - 60), -14, BULLET_SPEED * 0.92, this.gunCol,
              dmg * cue * (k < baseNb ? 1 : tG.w))
          : makeBullet(this.x + off, this.y - 18, -BULLET_SPEED * 0.92, this.gunCol,
              dmg * cue * (k < baseNb ? 1 : tG.w));
        if (pach) b.bot = 2;            // ARB6 PACHINKO : elle REBOND au BAS de l'aire (main.js) avant de s'éteindre
        b.w = 6; b.h = 12;              // '#2f7bff|6x12' CUIT — petit anneau (X14a3)
        b.rich = rich;                  // rebonds D'ENNEMI EN ENNEMI (PRISME_DMG_W)
        b.wb = rich;                    // …et rebonds sur les BORDS de l'aire (main.js)
        b.tag = 'bille';                // garde SA couleur en ricochant
        if (treeFx.k_aimant) b.mag = 1; // ARB4 AIMANT (billes III) : le DRAPEAU du retour est AU TIR — la boucle le paie
        if (this.spe === 'boomerang') b.mag = 1; // ARB6 BOOMERANG : chaque bille REVIENT une fois sa course finie — en RETOUR elle BALAIE les ennemis sans se consommer (« frappe à nouveau »)
        if (this.evo === 'glace') {     // ——— X16d GLACE : la bille DE GEL gèle
          b.ice = 1;                    // la jauge (FROST.GLACE) et SE BRISE en
          b.color = ICE_COL;            // 3 éclats (GLACE_W) au dernier rebond — main.js
          b.dmg *= GLACE_K * (this.evoBoost ?? 1); // X16i : L'ÉVOLUTION MORD PLUS FORT
        }                               // que la bille qu'elle remplace (pic de puissance)
        b.pierceNu = true;
        b.prw = 1 + MODULE_GUN.prisme.bille.dmgPerLvl * M.prisme.lvl; // PRISME : la morsure des rebonds
        out.push(b);
      }
      // C1 BILLES JUMELLES (ri-jumelles, RICOCHET) : une salve sur E part EN
      // DEUX — la jumelle naît À CÔTÉ, même plomb, même trajectoire (pleine :
      // c'est la PROMESSE de la carte — école des EXCLUSIFS).
      const twinE = this.mfx.twinE | 0;
      if (twinE > 0 && ((this.twinVolN = (this.twinVolN | 0) + 1) % twinE === 0)) {
        const b2 = makeBullet(this.x + 24, this.y - 18, -BULLET_SPEED * 0.92,
          this.gunCol, dmg * cue);
        b2.w = 6; b2.h = 12;              // le sprite CUIT des billes (X14a3)
        b2.rich = rich;                   // ses rebonds d'ENNEMI comme sa sœur
        b2.wb = rich;                     // …et ses rebonds de BORD
        b2.tag = 'bille';                 // garde SA couleur en ricochant
        if (treeFx.k_aimant) b2.mag = 1;  // ARB4 AIMANT : la jumelle SAIT aussi revenir
        if (this.evo === 'glace') { b2.ice = 1; b2.color = ICE_COL; }
        b2.pierceNu = true;
        b2.prw = 1 + MODULE_GUN.prisme.bille.dmgPerLvl * M.prisme.lvl;
        out.push(b2);
      }
      if (M.missile.lvl > 0) this.pushGuide(out, nb, dmg); // X14d : guidé comme la salve
      this.volleyN = nb;
      return out;
    }
    if (this.gun === 'obus') { // DÉMOLISSEUR — 1 gros OBUS lent ; MODULE_GUN le SCINDE
      // C1 CHARGEUR (de-chargeur) : PLAFOND D'OBUS EN VOL avant la détonation
      // groupée (5 de BASE + N — la jauge des gemmes compte déjà sur 5) ; le
      // relâchement LIBÈRE la coque, la gâchette RESPIRE pendant ce temps.
      const obusCap = this.mfx.obusCap | 0;
      if (obusCap > 0 && (this.obusN | 0) >= obusCap) { this.cooling = MIN_FIRE; return []; }
      this.cooling = Math.max(MIN_FIRE,
        (this.mfx.obusT) / (RATE_BY_LEVEL[M.rapid.lvl] * this.upFire * this.atlFire
          * (1 + treeFx.cad)) * (this.sigT > 0 ? 2 : 1) * (this.dfl ? 0.5 : 1) * this.fxFire); // l'intervalle OBUS EST la donnée · PW2 : la DÉFERLANTE double aussi la cadence · BAL-B : BRÛLÉ amenuise les OBUS comme la salve
      // X14d — TABLE MODULE_GUN : TRIPLE — +1 obus DEUX niveaux, en éventail
      // serré ±`fan`° (les EXCÉDENTS partent en alternance ±) à `w` (55 %) ·
      // PERCE — la zone d'impact grossit de `zonePerLvl` par niveau (champ
      // b.boomR, lu par la collision main.js) · PRISME — la détonation lance
      // `shardsPerLvl` éclats de PLUS par obus (champ b.carryD, lu par
      // detonateObus) · MISSILE — un guidé bonus tous les N tirs, COMME LA
      // SALVE (pushGuide).
      const tG = MODULE_GUN.triple.obus;
      const nOb = Math.min(MAX_VOLLEY, 1 + tG.nPer2Lvl * ((M.triple.lvl / 2) | 0));
      const zoneR = this.mfx.blastR * (1 + MODULE_GUN.perce.obus.zonePerLvl * M.perce.lvl);
      const fan = (tG.fan * Math.PI) / 180; // ±8° — l'éventail SERRÉ de la table
      for (let k = 0; k < nOb; k++) {
        // G1 : un NOMBRE PAIRE d'obus ne laisse plus l'excédent SEUL en
        // éventail — il devient le JUMEAU PARALLÈLE de l'obus de base (même
        // angle 0°, ±5 px en x) ; au-delà, les excédents s'alternent ± comme avant.
        const pair = nOb % 2 === 0 && k < 2;       // PAIRE → les DEUX premiers sont des jumeaux à 0°
        const a = (k === 0 || pair) ? 0 : fan * (k % 2 ? 1 : -1); // l'obus de BASE part droit
        const wk = k === 0 ? 1 : tG.w;                   // les excédents ne mordent que `w`
        const ox = pair ? this.x + (k === 0 ? -5 : 5) : this.x; // G1 : jumeaux ±5 px en x (paire seulement)
        // ARB5 GROS CALIBRE (Calibre III) : ×2 dégâts — et 50 % PLUS LENTS.
        const grosK = treeFx.k_gros ? 2 : 1, grosV = treeFx.k_gros ? 0.5 : 1;
        const b = makeBullet(ox, this.y - 22, -BULLET_SPEED * 0.45 * grosV, this.gunCol, dmg * 1.35 * wk * grosK);
        b.vx = Math.sin(a) * BULLET_SPEED * 0.45 * grosV; // l'éventail incline le vol de côté
        b.w = 9; b.h = 18;              // '#b06cff|9x18' + son PULSE '12x24' — CUITs
        b.boom = 1; b.boomD = dmg * 0.8 * wk * grosK; // à l'IMPACT : petite zone (b.boomR)
        b.boomR = zoneR;                // X14d : PERCE la gonfle — main.js la lit
        b.pulse = true; b.pt = 0;       // il PULSE en vol (main.js alterne les sprites)
        b.tag = 'obus';                 // la DÉTONATION au relâchement les scanne
        b.pierceNu = true;
        b.carryD = MODULE_GUN.prisme.obus.shardsPerLvl * M.prisme.lvl; // PRISME : éclats de détonation
        // ARB7 ARTIFICIER (spécialité DÉMOLISSEUR) : L'OBUS NE PART PLUS — il
        // EST POSÉ (vitesse NULLE : il flotte où il est né, comme une mine) ;
        // le DOUBLE CLIC fait DÉTONER TOUS les obus posés ENSEMBLE (pointerdown
        // → detonateObus). ARB7 MORTIER : l'obus VOLÉ EN CLOCHE vers le point
        // visé au tir (b.tx/b.ty — posés par main.js) ; le vol vit dans
        // mortierStep (main.js), l'ARRIVÉE EST la pleine détonation.
        if (this.spe === 'artificier') { b.vx = 0; b.vy = 0; }
        else if (this.spe === 'mortier') {
          b.lob = 1; b.vx = 0; b.vy = 0;
          b.tx = this.aimTx ?? this.x;       // le CURSEUR — posé avant ship.shoot()
          b.ty = this.aimTy ?? this.y - 200; // à défaut : juste au-dessus
        }
        if (treeFx.k_gros) { b.w *= 1.3; b.h *= 1.3; } // ARB5 : le VISUEL porte le GROS calibre
        out.push(b);
      }
      // X14c1 MEGA-OBUS / Q2b MÉGA-OBUS (de-mega) : un obus sur N EST GÉANT —
      // il frappe L'OBUS DE BASE (celui du centre — son angle est 0) ; sa zone
      // d'impact monte à 90 px (main.js obusBlast lit `b.mega`) ; le sprite
      // s'épaissit ICI (×1,6 pour de-mega ; ×3 pour l'ancien megaP). La
      // période `this.megaEvery` (1 sur 5/4/3) est posée par l'apply de la carte.
      this.obusFired = (this.obusFired | 0) + 1;
      const megaN = this.megaEvery | 0; // NU (0) : JAMAIS de géant
      if (megaN > 0 && this.obusFired % megaN === 0) {
        out[0].w *= 1.6; out[0].h *= 1.6; out[0].mega = 1; // L'obus GÉANT
      } else if (this.megaP && this.obusFired % 5 === 0) {
        out[0].w = 27; out[0].h = 54; out[0].mega = 1;     // X14c1 : l'ancien palier
      }
      if (M.missile.lvl > 0) this.pushGuide(out, nOb, dmg); // X14d : guidé comme la salve
      this.volleyN = nOb;
      return out;
    }

    // ——— L'ÉVENTAIL : SHOTS_BY_LEVEL[niveau TRIPLE] (S1 : 1,3,4,5 tirs).
    // L'éventail s'ÉLARGIT avec le nombre de tirs… X16g : mais l'ANGLE TOTAL
    // est SERRÉ à ±12° (0,42 rad) — le plafond 3 niveaux rend l'ancien éventail
    // 70° inutile : un doigt posé doit pouvoir COUVRIR l'écran, pas le GAMER.
    // X16a MULTI-TIR (carte universelle) : +N projectiles par salve — les
    // excédents rejoignent l'ÉVENTAIL au poids des ailes (SIDE_SHOT_W, école X14d).
    const shots = Math.min(MAX_VOLLEY, SHOTS_BY_LEVEL[M.triple.lvl] + (this.multiN | 0));
    let spread = Math.min(0.4189, 0.3 * (shots - 1)); // X16g : ≤ ±12° au total
    // ARB3 ÉVENTAIL (Salves III) : la salve S'OUVRE EN ÉVENTAIL GRAND quand le
    // vaisseau BOUGE (±40°), DROITE quand il est IMMOBILE — le jeu se lit au doigt.
    if (treeFx.k_evantail) spread = Math.abs(this.pvx) + Math.abs(this.pvy) > 60 ? 0.7 : 0;
    const mid = (shots - 1) / 2;
    // X9a — SALVE PAIRE : le banc (et toute cible fine) vise 0° — une salve
    // paire n'avait AUCUN tir central (double ±step/2 : « BOSS MUET » mode 2,
    // fullrun X7c). G1 : une salve paire garde un tir À 0° ET RESTE SYMÉTRIQUE
    // — le tir en trop devient un JUMEAU PARALLÈLE du central (même angle 0°,
    // décalé de ±5 px en x), puis les anneaux partent par PAIRES (« 4 tirs » →
    // 0° ×2 en parallèle, ±step ; « 6 tirs » → 0° ×2, ±step, ±2·step) : plus
    // jamais de surplus SEUL en diagonale (l'ancien +2·step sans son miroir).
    const even = shots % 2 === 0;
    this.volleyN = shots; // X10b : les VRAIS plombs de la salve (S2 : plus de lecteur)

    // ——— X10b FUSION : la salve n'affiche JAMAIS plus de 5 projectiles.
    // Chaque projectile au-delà de 5 n'apparaît PAS : il ajoute ses dégâts
    // aux 5 visibles, qui S'ÉPAISSENT (+1 px par palier caché — table
    // FUSION_MAX_W ci-dessous). À haut niveau, la salve ressemble à quelques
    // rayons ÉPAIS de la couleur du patron dominant. Le POIDS total de la
    // salve (central plein, latéraux à sideW) est CONSERVÉ : il se répartit
    // également sur les rayons visibles.
    const FUSION_MAX_W = 6;               // px : plafond de l'épaississement
    const pc = M.perce.lvl + this.upPierce; // PERCE (module) + TRANCHEE (upgrade)

    if (this.evo === 'aiguilles') { // ——— X16d ÉVENTAIL D'AIGUILLES : 9 aiguilles
      // FINES sur ±35°, chacune à AIG_W et qui PERCE UN ennemi de PLUS que la
      // salve (au poids_fragile AIG_PW — école PERCE). Les modules (MISSILE →
      // guidé, PRISME, VORTEX) et les cartes CONTINUENT de s'appliquer —
      // l'éventail large remplace la salve.
      for (let k = 0; k < AIG_N; k++) {
        const a = AIG_HALF * ((2 * k) / (AIG_N - 1) - 1); // ±35° régulièrement espacés
        const b = makeBullet(this.x + Math.sin(a) * 9, this.y - 20,
          -BULLET_SPEED * Math.cos(a), this.bulletColor);
        b.vx = Math.sin(a) * BULLET_SPEED;
        b.dmg = dmg * AIG_W;              // chacune À SON POIDS (AIG_W) — la largeur contre la densité
        b.w = 2; b.h = 16;                // l'AIGUILLE fine — CUIT (liste FUSION_COLORS)
        b.aig = 1;                        // X16d : sa MARGE de collision (fine = le corridor la ratait)
        b.pierceNu = true;                // comme la salve : les NUÉEs se fendent
        b.pierce = pc + (compose ? 1 : 0) + 1; // …et PERCE 1 de PLUS
        // X16d : l'AIGUILLE est TROP FINE POUR RICOCHER — le PRISME ne la
        // renvoie pas (les rebonds chainaient la colonne de formation hors bande).
        if (this.curve) b.curl = this.curve * ((k & 1) ? 1 : -1);
        out.push(b);
      }
      if (M.missile.lvl > 0) this.pushGuide(out, AIG_N, dmg); // guidé comme toujours
      this.volleyN = AIG_N;
      return out;
    }

    if (shots > 5) {
      let wSum = 0; // le poids TOTAL de la salve — la fusion ne le perd pas
      for (let i = 0; i < shots; i++) wSum += (even ? i <= 3 : i === mid) ? 1 : this.sideW; // G1 : la MÊME règle que la salve (jumeau + premier anneau pleins) — la fusion reste cohérente
      const share = (wSum / 5) * dmg;     // dégât de CHAQUE rayon fusionné
      const fat = Math.min(FUSION_MAX_W, shots - 5); // paliers → épaisseur
      const stepV = spread / 4;           // 5 rayons : couvrent la MÊME largeur
      for (let i = 0; i < 5; i++) {
        const a = (i - 2) * stepV;        // symétrique — le centre (0°) inclus
        const b = makeBullet(this.x + Math.sin(a) * 9, this.y - 20,
          -BULLET_SPEED * Math.cos(a), this.bulletColor);
        b.vx = Math.sin(a) * BULLET_SPEED;
        b.dmg = share;
        // ARB6 RÉTRO-FUSÉE : la moitié des rayons fusionnés part VERS L'ARRIÈRE (b.bot).
        if (this.spe === 'retro-fusee' && i % 2 === 1) { b.vy = Math.abs(b.vy); b.vx *= 0.35; b.bot = 2; }
        if (this.s.wide) { b.w = 10 + fat; b.h = 16; } // coque large (éventuelle)
        else b.w = 4 + fat;               // l'épaisseur se CUIT (liste fusion)
        b.pierceNu = true;                // la salve fusionnée déchire les NUÉEs
        if (pc > 0 || compose) b.pierce = pc + (compose ? 1 : 0); // X14c1 CANON COMPOSÉ : il PERCE un ennemi de plus
        if (M.prisme.lvl > 0) b.rich = M.prisme.lvl;
        if (this.curve) b.curl = this.curve * ((i & 1) ? 1 : -1); // VORTEX : alterné
        out.push(b);
      }
    } else {
      const step = shots > 1 ? spread / (shots - 1) : 0;
      for (let i = 0; i < shots; i++) {
        let a = 0, twinX = 0;
        if (!even) a = (i - mid) * step;          // impair : symétrique, centre inclus
        else if (i < 2) {                          // G1 : pair — LE CENTRE est un JUMEAU
          twinX = i === 0 ? -5 : 5;                // 0° ×2 EN PARALLÈLE (±5 px en x)
        } else {                                   // puis les anneaux ± par PAIRES
          const ring = Math.ceil((i - 1) / 2);     // i=2,3 → anneau 1 ; i=4,5 → anneau 2…
          a = (i % 2 ? ring : -ring) * step;       // −step, +step, −2·step, +2·step…
        }
        const b = makeBullet(this.x + Math.sin(a) * 9 + twinX, this.y - 20,
          -BULLET_SPEED * Math.cos(a), this.bulletColor); // X4c : la teinte du cœur = patron dominant
        b.vx = Math.sin(a) * BULLET_SPEED;
        // X1 : le tir CENTRAL porte tout (100 %) ; les LATÉRAUX ne valent que
        // SIDE_SHOT_W — l'éventail couvre large, il ne broie plus (9 tirs ≠ 9×).
        // X4b : le POIDS est une DONNÉE VIVANTE du vaisseau (`sideW`) — le duo
        // SALVE PARFAITE le passe à 1 (les latéraux mordent comme le centre).
        const central = even ? i <= 3 : i === mid; // G1 : pair — le JUMEAU (0° ×2) + le premier anneau portent PLEIN ; l'ancien i ≤ 2 couvrait 0°+±step — les anneaux au-delà restent latéraux (sideW)
        b.dmg = central ? dmg : dmg * this.sideW;
        if (!central) b.extra = 1; // Q2a QUADRILLAGE : le tir « en plus » est TAGUÉ — gelTouch le gèle 2×
        // ARB6 RÉTRO-FUSÉE : LA MOITIÉ DES TIRS PART VERS L'ARRIÈRE — presque
        // droit vers le BAS, elle y REBONDIT (b.bot = 2) avant de s'éteindre.
        if (this.spe === 'retro-fusee' && i % 2 === 1) {
          b.vy = Math.abs(b.vy);
          b.vx *= 0.35;
          b.bot = 2;
        }
        if (this.s.wide) { b.w = 10; b.h = 16; } // coque large (Braseur)
        b.pierceNu = true;                       // B : la salve déchire les NUÉEs
        if (pc > 0 || compose) b.pierce = pc + (compose ? 1 : 0); // X14c1 CANON COMPOSÉ · hitArr recyclé par le pool
        if (M.prisme.lvl > 0) b.rich = M.prisme.lvl; // ricochets PORTÉS par le tir
        if (this.curve) b.curl = this.curve * ((i & 1) ? 1 : -1); // X6a VORTEX
        out.push(b);
      }
    }

    // X14c1 ESSAIMD (FLÈCHE) : +2 TIRS DE CÔTÉ par pile — l'éventail
    // s'ÉPAISSENT au-delà de ses bords, au POIDS des côtés (école sideW).
    if (this.sideN > 0) for (let k = 0; k < this.sideN; k++) {
      const sgn = k % 2 ? 1 : -1, ring = Math.ceil((k + 1) / 2);
      const a = sgn * (0.62 + ring * 0.3); // AU-DELÀ de l'éventail : les ailes
      const b = makeBullet(this.x + Math.sin(a) * 9, this.y - 20,
        -BULLET_SPEED * Math.cos(a), this.bulletColor);
      b.vx = Math.sin(a) * BULLET_SPEED;
      b.dmg = dmg * this.sideW; // le poids des côtés — la loi de l'éventail
      b.pierceNu = true;
      if (compose) b.pierce = 1; // CANON COMPOSÉ : les ailes percent aussi
      out.push(b);
    }
    this.volleyN += this.sideN; // les VRAIS plombs de la salve (S2 : plus de lecteur)

    // ——— MISSILES : 1 guidé tous les N tirs ; N fond avec le niveau.
    // X10b : taggé 'mis' — max 4 à l'écran, le surplus fusionne en dégâts.
    // X14d : LE MÊME GUIDÉ BONUS sert aux BILLES et aux OBUS (pushGuide —
    // table MODULE_GUN : la règle est la même pour tous les canons).
    if (M.missile.lvl > 0) this.pushGuide(out, shots, dmg);

    // X14a2 BÉLIER : la rafale S'ÉTEINT à gunRange px (160 — table VAISSEAUX) :
    // sa PORTÉE EST son mécanisme ; l'aura de coque porte les dégâts proches.
    // X14c1 RAGE DE BÉLIER : 3 s après une charge, la rafale porte à 190 px.
    if (this.gunRange > 0) for (const b of out) if (!b.homing && !b.life)
      b.life = (this.rageT > 0 && this.gunRange < 190 ? 190 : this.gunRange) / BULLET_SPEED;
    return out;
  }

  /** X14d — LE GUIDÉ BONUS du module MISSILE : un missile guidé tous les N
   *  tirs (MISSILE_EVERY fond avec le niveau), ÉPHÉMÈRE comme X13f. LA MÊME
   *  règle pour tous les canons : LA SALVE, les BILLES et les OBUS l'appellent
   *  (table MODULE_GUN — « missiles bonus comme la salve »). */
  pushGuide(out, nShots, dmg) {
    const every = MISSILE_EVERY[this.mods.missile.lvl];
    if (!every) return; // niveau 0 : rien ne pond
    this.misT += nShots; // chaque salve compte ; le guidé suit la rafale
    if (this.misT >= every) {
      this.misT = 0;
      const b = makeBullet(this.x, this.y - 20, -470, '#ff9de2', dmg);
      b.w = 6; // billes : la clé de sprite '#ff9de2|6x6' est pré-cuite
      b.h = 6;
      b.homing = true; // steerHoming (main.js) l'oriente vers la menace proche
      b.life = HOMO_LIFE; // X13f : les guidés ont une DURÉE DE VIE (plafond compris)
      b.fx = 'mis';    // X10b : le plafond PAR EFFET compte les missiles
      out.push(b);
    }
  }

  /** X14a2 : la boîte de collision suit la TABLE VAISSEAUX (`hitMul`). */
  setHit(mul) { this.halfW = SHIP_HALF_W * mul; this.halfH = SHIP_HALF_H * mul; }

  /** Appelé quand le vaisseau prend un coup : courte invincibilité. */
  hurt() {
    this.invincible = 1.6;
  }

  draw(ctx) {
    const blink = this.invincible > 0 && Math.floor(this.time * 16) % 2 === 0;

    // ARB6 PILOTE FANTÔME : LE DOUBLE — un double TRANSLUCIDE qui rejoue la
    // course du vaisseau avec 1 s de RETARD (ship.ghx/ghy échantillonnés dans
    // main.js). Il tire AVEC nous à 50 % des dégâts (bloc du tir, main.js).
    if (this.spe === 'pilote-fantome' && this.gfab) {
      const a0 = ctx.globalAlpha;
      ctx.save();
      ctx.globalAlpha = a0 * 0.35; // translucide : le double SE LIT sans copier la coque
      ctx.translate(this.ghx, this.ghy);
      drawShipHull(ctx, this.hull || 'fleche', '', this.time);
      ctx.restore();
      ctx.globalAlpha = a0;
    }

    ctx.save();
    ctx.translate(this.x, this.y);
    // X16j — LES ÉTATS TRANSLUCIDES ONDULÉES : le clignotant d'invincibilité
    // et le FANTÔME restaient à 0,35/0,6 — « on dirait qu'ils sont
    // transparents ». Remontés à 0,5/0,75 : l'état se lit, la coque reste LÀ.
    if (blink) ctx.globalAlpha = 0.5;
    else if (this.ghost > 0) ctx.globalAlpha = 0.75; // FANTÔME : presque tangible

    // X18c — RIEN NE TOURNE PLUS AUTOUR DU VAISSEAU : l'aura MIROIR (l'anneau
    // pointillé qui gravitait autour de la coque) a QUITTÉ le dessin — son temps
    // se lit dans les ICÔNES À COMPTE À REBOURS de la barre du haut (syncHud,
    // main.js). La MÉCANIQUE vit dans main.js : les tirs repartent en sens
    // inverse pendant DEFLECT.MIR_T secondes (MIRROR_R y est encore lu).

    // ——— X16j « RIEN AUTOUR DU VAISSEAU » : l'ARC DU DÉFLECTEUR (X10a) a
    // QUITTÉ le dessin — les boucliers et le miroir se lisent dans les ICÔNES
    // de la barre du haut (syncHud) ; sa mécanique vit seule dans main.js.
    // La PARADE et la ruée se lisent au geste SOUS la coque (drawGestureGauge).

    // ——— X18c ——— LES ANNEAUX AUTOUR DE LA COQUE ONT QUITTÉ LE DESSIN ———
    // L'AURA DE COQUE du BÉLIER (grand cercle pointillé + cœur ×3) et la PARADE
    // du RICOCHET (anneau miroir pendant l'acte) tournaient AUTOUR du vaisseau :
    // « c'est illisible ». Leurs mécaniques vivent dans main.js (belierTick,
    // l'arc élargi) ; la parade se lit à l'ANNEAU DE GESTE (qx, qy — ci-dessous)
    // et à l'ICÔNE de la barre du haut. Ce qui reste autour de la coque est
    // fonctionnel : l'arc du déflecteur, les lignes de charge SOUS le bélier.
    if (this.dash.on) { // CHARGE : les lignes de vitesse SOUS le bélier — la
      const ga = ctx.globalAlpha;    // ruée SE LIT même quand l'écran la suit
      ctx.strokeStyle = this.gunCol; // le vert du CARRÉ — sa famille
      ctx.lineWidth = 2;
      for (const lx of [-8, 0, 8]) {
        const ph = ((this.time * 7 + lx) % 1 + 1) % 1; // REV-B : modulo POSITIF — avec lx = −8, `%` gardait le signe et ph était NÉGATIF les ~1,1 premières secondes (le trait de gauche s'affichait au-dessus de sa position, plus clair que voulu)
        ctx.globalAlpha = ga * (0.5 - ph * 0.4);
        ctx.beginPath();
        ctx.moveTo(lx, 22 + ph * 16); ctx.lineTo(lx, 30 + ph * 16);
        ctx.stroke();
      }
      ctx.globalAlpha = ga;
    }

    // X14a2 LA RECHARGE DU GESTE — X16j : son ANNEAU à droite du moteur a
    // QUITTÉ le dessin (« rien autour du vaisseau ») ; la même information vit
    // dans LA Jauge SOUS la coque (drawGestureGauge — plus bas), qui la porte
    // pour les SIX vaisseaux (surrégime, parade, pistons, assaut, obus…).

    // ——— X14a2 LES LECTURES DU GESTE (zéro allocation) ——————————————————
    if (this.gun === 'salve' && this.surge > 0.02) { // SURRÉGIME : la jaugETTE
      const ga = ctx.globalAlpha;                      // DISCRÈTE sous la coque
      ctx.globalAlpha = ga * 0.3;                       // (la piste éteinte)…
      ctx.fillStyle = '#e8f0ff';
      ctx.fillRect(-15, 27, 30, 3);
      ctx.globalAlpha = ga * (0.55 + this.surge * 0.45); // …le remplissage VIF
      ctx.fillRect(-15, 27, 30 * this.surge, 3);
      ctx.globalAlpha = ga;
    }
    if (this.gun === 'rafale' && this.armT > 0) { // PISTONS qui RECULENT —
      const ga = ctx.globalAlpha;                    // l'anticipation de la CHARGE
      const back = this.armT * 7;                     // ils reculent pendant 1 s
      ctx.strokeStyle = this.gunCol;
      ctx.lineWidth = 3;
      for (const px of [-1, 1]) {
        ctx.globalAlpha = ga * (0.35 + this.armT * 0.6);
        ctx.beginPath();
        ctx.moveTo(px * (17 + back), 6); ctx.lineTo(px * (23 + back), 6);
        ctx.stroke();
      }
      if (this.armT >= 1) { // ARMÉS : ils PULSENT — relâcher = la ruée
        ctx.globalAlpha = ga * (0.45 + 0.45 * Math.sin(this.time * 14));
        for (const px of [-1, 1]) {
          ctx.beginPath(); ctx.arc(px * 24, 6, 2.2, 0, Math.PI * 2); ctx.stroke();
        }
      }
      ctx.globalAlpha = ga;
    }
    if (this.gun === 'essaim') { // ALVÉOLES : une par drone autour du cœur —
      const ga = ctx.globalAlpha;                      // ÉTEINTE = son drone est dehors
      for (let i = 0; i < this.droneN; i++) {
        const a = (i / Math.max(1, this.droneN)) * Math.PI * 2 - Math.PI / 2;
        const out = this.drones[i] && this.drones[i].out > 0.5;
        ctx.globalAlpha = ga * (out ? 0.2 : 0.85);
        ctx.fillStyle = out ? this.gunCol : '#eafffb';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 12.5, Math.sin(a) * 11.5 + 1, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = ga;
    }

    // Braseur : halo de chaleur — la zone où ses tirs valent ×2 dégâts.
    if (this.s.hot) {
      this._aura ??= ctx.createRadialGradient(0, 0, CLOSE_RANGE * 0.2, 0, 0, CLOSE_RANGE);
      this._aura.addColorStop(0, 'rgba(255, 140, 60, 0.13)');
      this._aura.addColorStop(1, 'rgba(255, 140, 60, 0)');
      ctx.save();
      ctx.globalAlpha = (blink ? 0.35 : 1) * (0.8 + Math.sin(this.time * 2.4) * 0.2);
      ctx.fillStyle = this._aura;
      ctx.beginPath();
      ctx.arc(0, 0, CLOSE_RANGE, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // X4c : les greffes du build — sprites pré-cuits blités SOUS la coque
    // (drawImage + rotation seulement ; main.js tient `this.gear` à jour).
    drawPatronGears(ctx, this.gear, this.time);

    // Coque + flamme : X14a3 — le sprite CUIT du VAISSEAU (prewarm) blité,
    // teinte CAMÉLÉON pour LA FLÈCHE (hullTint — paliers 2/5/9 du build), le
    // DÉTAIL D'ACTION VIVANT (iris, anneau, pistons, alvéoles, gemmes…) et —
    // SOUS la coque, au MÊME EMPLACEMENT pour les six — L'INDICATEUR DU GESTE.
    // ——— PW1 §1 LES PALIERS DE PUISSANCE (ship.palier = atl.canon ÷ 10) ———
    // La puissance SE VOIT sur la coque : II → réacteurs plus longs (traînées
    // vives) · III → ailerons lumineux · IV → halo permanent (garde-fou §6 :
    // alpha ≤ 0,12) + DOUBLE traînée · V → silhouette ×1,15 + COURONNE
    // d'énergie. Rien de tout ça n'alloue : des traits et des arcs, zéro path
    // recalculé en plus (palier 0 = aucune instruction de plus).
    const pwPal = this.palier | 0;
    if (pwPal > 0) {
      const pwA0 = ctx.globalAlpha;
      const pwCol = this.gunCol ?? '#aefcf6';
      // II+ — LES RÉACTEURS ALLONGENT leur traînée (palier IV : elle est DOUBLE)
      ctx.fillStyle = pwCol;
      const nTrail = pwPal >= 3 ? 2 : 1; // IV : la DOUBLE traînée
      for (let k = 0; k < nTrail; k++) {
        const ox = nTrail === 2 ? (k ? 5.5 : -5.5) : 0;
        const len = 24 + pwPal * 12; // plus le palier monte, plus la traînée est LONGUE
        ctx.globalAlpha = pwA0 * (0.28 - k * 0.07) * (0.7 + 0.3 * Math.sin(this.time * 9 + k * 2));
        ctx.fillRect(ox - 1.5, 16 + ((this.time * 26 + k * 7) % (len * 0.35)), 3, len);
      }
      // III+ — LES AILERONS LUMINEUX : deux lames qui PULSENT sur les flancs
      if (pwPal >= 2) {
        ctx.globalAlpha = pwA0 * (0.4 + 0.18 * Math.sin(this.time * 5));
        ctx.fillStyle = pwCol;
        for (const sgn of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(sgn * 15, 2);
          ctx.lineTo(sgn * (23 + pwPal), -7);
          ctx.lineTo(sgn * 19, 9);
          ctx.closePath();
          ctx.fill();
        }
      }
      // IV+ — LE HALO PERMANENT : un anneau posé SOUS la coque (alpha ≤ 0,12 —
      // le garde-fou §6 : rien de tout ça ne cache les tirs ennemis).
      if (pwPal >= 3) {
        ctx.globalAlpha = pwA0 * 0.12;
        ctx.strokeStyle = pwCol;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(this.halfW, this.halfH) + 9, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = pwA0;
    }
    if (this.hull) {
      // PW1 §1 — LE PALIER V AGRANDIT LA SILHOUETTE (×1,15) : un scale autour
      // du centre, la coque CRITE n'est pas recalculée. La couronne suit.
      const pwV = (this.palier | 0) >= 4;
      if (pwV) { ctx.save(); ctx.scale(1.15, 1.15); }
      drawShipHull(ctx, this.hull, this.hullTint, this.time, this);
      if (pwV) { // LA COURONNE D'ÉNERGIE : trois pointes d'or au-dessus de la proue
        const pwA0 = ctx.globalAlpha;
        ctx.globalAlpha = pwA0 * (0.5 + 0.2 * Math.sin(this.time * 6));
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = -1; k <= 1; k++) {
          ctx.moveTo(k * 7, -23);
          ctx.lineTo(k * 8.5, -30 + Math.abs(k) * 2);
        }
        ctx.stroke();
        ctx.globalAlpha = pwA0;
        ctx.restore(); // le scale ×1,15 se referme ICI (la couronne est dedans)
      }
      drawGestureGauge(ctx, this);
    } else drawShipShape(ctx, this.kind, this.time);

    // F1 — LE FRÔLEMENT PAIE : un fin arc de cercle BLANC autour de la coque
    // qui flashe 0,15 s (grazeArcT posé par main.js à chaque frôlement).
    if (this.grazeArcT > 0) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, this.grazeArcT / 0.15)) * 0.9;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(this.halfW, this.halfH) + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // C2 JUGEMENT DE FER : au PLAFOND du surrégime, LA COQUE ROUGEOIE — un
    // halo rouge incandescent qui PULSE autour de la Flèche (le drapeau judgeGlow
    // est posé chaque frame par main.js ; zéro allocation — un arc, pas un flou).
    if (this.judgeGlow && this.surge >= 0.98) {
      ctx.save();
      const jA = 0.5 + 0.22 * Math.sin(this.time * 10); // le braiement qui pulse
      ctx.globalAlpha = jA;
      ctx.strokeStyle = '#ff5a3b';
      ctx.lineWidth = 4;                                 // large : c'est un BRAISEMENT, pas un liseré
      ctx.shadowColor = '#ff5a3b';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(this.halfW, this.halfH) + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // X18c : les satellites sont MORTS — plus rien à dessiner en orbite.

    // ——— X18c : LES COURONNES DE TEMPS ONT QUITTÉ LE VAISSEAU ———
    // « Temps restant des boosts » (piste sombre + arc plein par capsule) et
    // les CRISTAUX en orbite tournaient autour de la coque : « illisible ».
    // · Les capsules actives (modules temporaires, MIROIR, BOUCLIER, FANTÔME)
    //   se lisent désormais en PETITES ICÔNES À COMPTE À REBOURS dans la barre
    //   du haut, à droite de l'or (syncHud — main.js) ;
    // · les cristaux cristallisés gardent leur BONUS (module ◆ permanent) —
    //   une simple ligne dans l'écran Build le rappelle.
    // SLOTS RÉUTILISÉS : le tableau `_tanks` et ses 7 objets suivaient le
    // vaisseau — ils partent avec les couronnes (aucune allocation par frame).

    // ——— CRISTAUX (R3.2) : MORTS AUSSI EN DESSIN — le cristal orbitant portait
    // le niveau ; l'ICÔNE du build (ligne ◆) porte le niveau Roman.

    // X14a1 : LES CHARGES D'ESQUIVE SONT MORTES — les losanges sous la coque
    // (X13b) n'ont plus rien à compter ; la place reste libre sous le vaisseau.

    ctx.restore();
  }
}

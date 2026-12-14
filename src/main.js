// FX4 : zone de danger en SPIRALE — kind 'spiral' au contrat dangers (Prisme).
// BAL : boss à stratégie — armure ×0,25 hors fenêtre, effets pénalisants par boss, petits ennemis pendant le combat, barre d'armure.
// HYD3 (v0.54.4) : les têtes de l'Hydre mordent (visée, frappe, claquement, esquive).
// ARB2 (v0.47.1) : L'ÉCRAN ARBRE DU VAISSEAU (maquette d1-arbre — overlay fixed
// z 40, 3 ères, spécialités, bulles) + niveau/pastille sur la carte-titre + XP
// de fin de partie. (ARB1c : HANGAR, RELIQUES et vieil arbre ✧ étaient morts.)
// ——— GEO SWARM : boucle de jeu, états, entrées, collisions ———
import { W, H, COLORS, GAME_VERSION, BUILD_DATE, fmt, UI_TOP, PASSIVE_MUL, BOUCLIERS_MAX, CYCLE_MUL, CYCLE_SCALE, FROST, FROST_HOOK } from './constants.js'; // S2 : la version, une source de vérité · X4b : COLORS (l'anneau d'ÉCHO DÉFENSIF) · X9a : fmt — LES GRANDS NOMBRES · X13b : UI_TOP — la zone de texte sous la bande du boss · X16c : PASSIVE_MUL — le partage des sources passives · X16b : BOUCLIERS_MAX — les boucliers sont des vies en plus · X16k-bis : FROST_HOOK — l'éclat de cristaux (à côté de sa table, lu par enemy ET boss) · SAUT2a : CYCLE_MUL/CYCLE_SCALE — le ×3 des ennemis et boss par cycle
import { Ship, BULLET_SPEED, FIRE_INTERVAL, CHARGE_UP, ICE_COL } from './player.js'; // T-bis : la vitesse du plomb (visée anticipée du banc) · X8a : FIRE_INTERVAL — la cadence réelle du panneau · X14a2 : CHARGE_UP — la vitesse de la ruée du BÉLIER · X16d : ICE_COL — la bille de GLACE
import { SwarmManager, prewarmEnemySprites, makeEnemy, waveHpK, releaseEnemy, drawLinks, drawMines, ARMOR_HOOK, CONTROL_HOOK, STRIKE_HOOK, BLEED_HOOK, HIT_HOOK, ELITE_HOOK, SHIELD_TAN60, SHIELD_FLASH_T, ENEMY_TYPES, ENEMY_CODEX, enemySpriteOf, COLOSSE_CANNON_X, COLOSSE_BAY_X, JUMP, RARITIES as ELITES, AFFIXES, auraSpr, resetNameRects, drawProbe, resetDrawProbe, CRYO_HOOK } from './enemies.js'; // X3 : la table des RARETÉS (loot, points, ✦, explosions) · X3b : AFFIXES + cercle d'aura CUIT · X6b : ENEMY_TYPES + enemySpriteOf (LE CODEX blit) · X7a : HIT_HOOK/ELITE_HOOK · X10d : resetNameRects (noms anti-superposés) · X14d : makeEnemy — les MANNEQUINS du stand naissent À LA MAIN · X16c : RECUL_HOOK est mort (STASE à la place) · JUMP — les sauts hyperespace · X18c : drawProbe/resetDrawProbe — la SONDE DES COQUES (réaliste vs néon, esr/esn) · X16d : CRYO_HOOK — BOMBE CRYO (+25 % sur les gelés) · X16k-bis : FROST_HOOK est passé dans constants.js (side-by-side de sa table) · X22 : COLOSSE_BAY_X — les BAIES de la STATION
import { makeBullet, freeBullet, releaseBullet, compactBullets, drainBullets, prewarmBulletSprites, prewarmShotStyles, addBulletSprites, addBulletRects, FUSION_COLORS, HOMO_LIFE, HOMO_FADE, HOMO_CAP } from './projectiles.js';
import { ORBE, orbeRequest, tickOrbes, drawOrbeRings, drawOrbes, orbeCount, orbePending, drainOrbes, liveOrbes, prewarmOrbeSprites } from './orbes.js'; // X10a LES ORBES ENNEMIES : un tir = UN ÉVÉNEMENT annoncé, plafonné et RENVOYABLE · X13a : l'annonce vit SUR le tireur (anneau qui se resserre, plus de ligne pointillée)
import { PowerUp, POWERUPS, randomPowerType, prewarmPowerSprites, levelLabel, CAP_TEXT, CAP_TR, DROPS } from './powerups.js'; // S3 : look familles + étiquettes · U2 : tirage arme biaisé · X8a : CAP_TEXT — la phrase de chaque capsule · X14c1 : CAP_TR — le mot du vaisseau · C2 : DROPS.lifeMul (BUTIN)
import { bossInfoFor, refDpsLisse /* DIF1 : la table LISSÉE — sonde `rdl` */, BOSS_EVERY, FINAL_WAVE, SWEEP_W, prewarmBossSprites, MONO_WALL_H /* BXAb : LA hauteur du mur-monolithe — SA boîte de collision EST la bande */, BOSS_TYPES, BOSS_CODEX, bossSpriteOf, setBossForce, setBossOneHp, BSUB, X11A, SIGS, SIG_NAME, SIG_LABELS, SIG_BULLETS, ESCORTE, SIG_GEO, BOSS_BAR_COLORS, PIECE_FILE, pieceNeonArt, piecePopArt, PIECE_COLS, BTR, traitIconOf, setBossTraits, BOSS_DA, ACCENTS /* BX0 : la DA des 8 boss — carte-titre, voile d'arène et formes de tirs */ } from './boss.js'; // W3 : table de PV · V1 : ω de balayage (visée du banc) · X5b : FINAL_WAVE · X6b : BOSS_TYPES/BOSS_CODEX + bossSpriteOf (l'onglet BOSS) · X11a : setBossForce (« boss=… » au banc) + BSUB/X11A (sous-parties des nouveaux boss) · X13c : SIGS/SIG_NAME/SIG_LABELS/SIG_BULLETS/ESCORTE/SIG_GEO (signatures + escortes) · X16n : SHIELD_HOOK (crochet X21 du bouclier) + BOSS_BAR_COLORS (la palette des barres empilées) · X26c : PIECE_FILE/pieceNeonArt/piecePopArt — les PIÈCES DANS LA DA (sprites par étape cuits par eres.js + arts néon + textes CUITs ; les PICTOGRAMMES X26b sont MORTS) · X27 : BTR (les knobs des TRAITS) + traitIconOf/setBossTraits — les VARIANTES DE BOSS
import { atl, resetAtelier, ATELIER, canonMul, cadenceMul, pouvoirMul, armementMul, ATELIER_ORDER, AILIER_SLOTS, RAID_CHARGE_T, RAID_HIT_S, RAID_DUR, RAID_ANNOUNCE, AILER_COLORS, prewarmAtelierSprites, drawAilerAt, renderAtelierExtras, // O1 : la forge est une TABLE (FORGE_PAR_VAGUE) — plus d'or ni d'achat : atlCost*/goldPerKill/renderAtelierHTML sont MORTS · S4 : LA FORGE — QUATRE lignes (CANON · CADENCE · ARMEMENT · POUVOIR) · X22 : L'ESCADRILLE EN PIQUÉ (RAID_*) · X23 : L'ESCADRILLE À L'APPEL (jauge — raidCharge)
  SKILLS, skillLvl, MANA_MAX, MANA_REGEN, atlRun, skT, FRAPPE_SECS, MIDAS_T, CLONE_T, CRI_T, CLONE_CD, BEAM_T, // X10c : les COMPÉTENCES À MANA · O1 : skillCost est MORT (plus d'achat — les compétences vivent des PACTES et se lancent à la MANA)

  GEAR_SLOTS, GEAR_RARE, rollGear, gear, applyGearFx, gearFx, // X10c : l'ÉQUIPEMENT de boss · O1 : gearRecycle est MORT (recycler ne paie plus d'or)
  drawClone, drawBeam // X10c : les sprites CUITs du double et du rayon · O1 : drawAtlIcon est MORT (les lignes d'achat n'existent plus)
  } from './atelier.js';
import { Background } from './background.js';
import { ParticleSystem } from './particles.js';
import { vfxImg, vfxReady } from './vfx.js'; // H3D5 — LE KIT D'EFFETS partagé : lu par main.js SEULEMENT pour la MORT 3D d'Hydre (hydre-mort)
import { loadBest, saveBest, loadQuality, saveQuality,
  loadReducedFlash, saveReducedFlash, loadShowDmgNums, saveShowDmgNums,
  loadReducedShake, saveReducedShake, loadCodex, saveCodex, resetCodex,
  loadPatronHist, pushPatronInvest, loadVictory, saveVictory,
  loadX6, saveX6, loadCodexX6b, saveCodexX6b,
  loadEreMode, saveEreMode } from './storage.js'; // X4c : les favoris méta des 10 dernières runs · X5b : les VICTOIRES · X6a : le HANGAR (noyaux ◆, vaisseaux, chaleur) · X6b : LE CODEX · X7a : chiffres & secousses · X14a2 : LE vaisseau choisi vit DANS x6.ship (clé unique) · X18b : les GRAPHISMES
import { CLOSE_RANGE, MIRROR_R, BOOST_CAPS, DEFLECT } from './ships.js'; // X10a : DEFLECT — la table du DÉFLECTEUR (arc de renvoi) · X14a2 : les coques/cartes de la FLOTTE sont mortes — reste le déflecteur · X18c : SAT_RELOAD est MORT (les satellites sont morts) · Q1 (v0.49.4) : CLOSE_RANGE — la zone « ×2 dégâts » du Brasseur LUE dans shotDmg (elle n'était PAS importée : ReferenceError le jour où ship.s.hot est vrai)
import { erePrewarm, ereOnWave, ereUpdate, ereBakeTick, erePrebake, ereEnabled, ereCurrent,
  ereReset, ereBakedFrac, setEreOn, ereSetDecorHook, ereSetSkinHook, ereSetSector, ereShip, ereShipOld, ereFadeMix, PROGRESSION, realismOf } from './eres.js'; // X18b (v0.26.0) : LES VAISSEAUX DEVIENNENT RÉALISTES AU FIL DES VAGUES — la PROGRESSION (table), les pools CUITs et le SAUT QUANTIQUE · X19 (v0.29.0) : le hook d'habillage de l'INTERFACE · X16m : ereBakeTick (la cuisson étagée par images) + erePrebake (le précuit de la respiration) · X20 (v0.38.0) : ereSetSector — LE DÉCOR suit le SECTEUR de la vague (main.js TRANSMET, eres.js cuit) · X26c : ereShip/ereFadeMix — les PIÈCES lisent leur pool réaliste comme les ennemis · U3 (v0.46.4) : PROGRESSION/realismOf — L'ÈRE DES MENUS suit le RECORD du joueur (uiEraOfRecord) · D1 (v0.49.9) : ereReset — LA DA REPART DE ZÉRO à chaque partie ; ereShipOld — l'ANCIEN sprite tient le fondu enchaîné de 6 s
import { play, toggleMuted, isMuted, voiceCount, SHOT_BY_PATRON, musicSector, musicBoss, musicSetBossTheme, musicDefl /* PW2 : la couche batterie de LA DÉFERLANTE */, musicPhase, musicEndBoss, musicNodes, musicPeak, setMusicVol, getMusicVol, setSfxVol, getSfxVol, musicCalm, musicPaused, musicDynamics, capture, renderMusicOff, musicState } from './audio.js';
// ARB1c : upgrades.js (HANGAR, hangarCost, metaMods) N'EST PLUS IMPORTÉ — le
// HANGAR est MORT ; ses dons passent à NEUTRE (l'arbre PAR VAISSEAU porte tout).
import { MODULES, MODULE_ORDER, ROMAN, PERCE_DMG_W, PRISME_DMG_W, SIDE_SHOT_W, SHOTS_BY_LEVEL, RATE_BY_LEVEL, MAX_VOLLEY, MODULE_GUN, moduleText, MOD_CARD_TEXT, prewarmModuleSprites } from './modules.js'; // R3a : modules d'armes cumulables · X23 : MODULES PERMANENTS — MODULE_TIME/MODULE_TIME_EARLY/CRYSTAL_NEED*/EARLY_BOON_WAVES sont MORTS · L1 : MOD_CARD_TEXT — LE texte des CARTES de module (le PROCHAIN niveau, lu dans les tables) · X5a : drawCrystal — les cristaux CUITs des lignes MODULE · X7d : SHOTS_BY_LEVEL/MAX_VOLLEY lus par la visée du banc · X8a : RATE_BY_LEVEL — la cadence réelle du panneau EFFETS ACTIFS · X14c1 : moduleText — le mot du vaisseau · X14d : MODULE_GUN — la règle des canons (éclats, détonations) · X16k : GEL_SLOW/GEL_TIME sont morts (powerups.js les lit encore pour le TEXTES du module)
import { RARITIES, CARDS, EVOLUTIONS as AUTO_EVO, BUS, clearBus, rollDraft, drawCardBadge, P_MOD_ROW, drawModBadge, CRIT_CHANCE, CRIT_DMG, GLOSSAIRE, KW_STEMS, SLOT_DUO, cardText, cardColor, cardNext, cardPoints, parentCard, RAR_LVL, RAR_ORDER, CARD_MIGRATION, forgeList, duoReady } from './cards.js'; // R3b : draft · L1 : P_MOD_ROW/drawModBadge — LES MODULES D'ARMES SONT DU POOL (poids du tirage + badge-glyphe) · X4b : patronCounts — les DUOS « en vue » du BUILD · X7a : la table des CRITIQUES · X8a : GLOSSAIRE + racines colorées · X10a : les EMPLACEMENTS par couleur sont ANNULÉS (plus de « REMPLACER ? ») · X14c1 : cardText/cardColor — le texte et la couleur SUIVENT le vaisseau · X14c2 : CARD_MIGRATION — les cartes fusionnées gardent leur trace au CODEX · X16a2 : forgeList/duoReady — LE RYTHME (forge + duos au boss) · X16d : les ANCIENS légendaires AUTO sont rebaptisés AUTO_EVO — LA table des évolutions vit dans vaisseaux.js
import { PATRONS, PATRON_ORDER, drawPatronIcon, prewarmPatronIcons, tierOf, prewarmPatronGears } from './patrons.js'; // X4a : les patrons — une couleur = une famille · X4c : paliers + greffes du vaisseau · X8a : GEAR_TIERS — les barres de palier du panneau MON BUILD
import { VAISSEAUX, SHIP_IDS, CHALEUR, HEAT_PER_PT, RUN_HEAT, heatPts,
  setHeatFromFlags, prewarmVaisseaux, drawShipPreview, drawClassDemo, drawMark, drawDrones, hullColor,
  computeLoadout, mastState, MASTERY_MAX, EVOLUTIONS, evolutionsOf, ULTIMES } from './vaisseaux.js'; // X14a2 : LA table VAISSEAUX — six vaisseaux, UN seul système (canon + geste du clic) · le Pacte de Chaleur suit · X16d : EVOLUTIONS — la table des douze évolutions de projectiles · X24 : ULTIMES — UN ULTIME PAR VAISSEAU
import { ARTEFACTS, artLvl, artCost, RUN_ART, computeRunArt,
  relicGain, SAUT_WAVE, DEATH_SHARE, bakeRelicIcons,
  SAUT_SHOW_WAVE, SAUT_FORCE_WAVE, JUMP_HEADSTART, relicMetaDmg } from './reliques.js'; // X9b : LE SAUT QUANTIQUE — les ✧ et les ARTEFACTS · S5 : artLvl(id) lit LES NŒUDS RELIQUES de l'arbre (TREE.lv) · O1 : JUMP_HEADSTART — le départ rapide se lit en VAGUES de forge (jumpHsWave), plus en or · SAUT2a : SAUT_FORCE_WAVE — la vague 60 OBLIGATOIRE du cycle
import { BRANCHES, ARBRE, TREE, treeFx, treeInit, treeApply, treeLvl, bakeTreeIcons } from './arbre.js'; // X11c : L'ARBRE DE COMPÉTENCES ✧ — la table, l'état et les icônes CUITES
import { arbreFx, branchesDe, niveauDe, pointsMax, ptsDepenses, XP_PAR, SPECIALITES, xpNeed, NIV_SPE } from './arbre-vaisseaux.js'; // ARB1 (v0.47.0) : L'ARBRE PAR VAISSEAU — le fx d'un vaisseau (arbreFx), son niveau/XP et ses points · ARB2 : SPECIALITES (la rangée des 3) + xpNeed (« xp / besoin XP ») + NIV_SPE (verrou des spécialités < niveau 5)
import { realDps, bossDps, dpsPic, tickDmgRing, resetDmgRing, noteDamage, totalDamage, REGUL, TROPHY, noteBossFight, bossFightClose, bossBaseDps, setEvoGain } from './dps.js'; // T2 : le DPS RÉEL (statistique) · X2d : les canons du COLOSSE pointent dedans · X5b : le cumul de dégâts (résumé VICTOIRE) · X16f-bis : REGUL/noteBossFight — le régulateur de temps de vie · P1 : TROPHY — les trophées de boss (sonde `tro`) · X16i : setEvoGain — LE GAIN D'UNE ÉVOLUTION est EXCLU des PV · S2 : setElMo EST MORTE (l'ÉLAN n'écrit plus rien — pvDpsMeasure divise par √g seul) · X23b-BIS : bossDps — la fenêtre ~60 s qui fixe la vie des BOSS (sonde) · BO1b : dpsPic — LE PIC de 5 s journalisé au combat de boss (__bossLog)

// ——— S2 : LA VERSION DU JEU, affichée en grand small partout (HUD, menu,
// BUILD, F3, résumés) + les rapports de crash. Une seule source : constants.js
// (GAME_VERSION), synchronisée avec package.json → "version".
const VER_TXT = `v${GAME_VERSION} · ${BUILD_DATE.slice(8, 10)}/${BUILD_DATE.slice(5, 7)} ${BUILD_DATE.slice(11, 16)}`;
console.info('GEO-SWARM ' + VER_TXT); // « la page s'est bien rechargée ? » — oui, elle le dit

// ——— Canvas & DOM
const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
// HUD2 (v0.55.2) — LE TERRAIN EST LE CENTRE DE L'ÉCRAN : les bandes
// latérales (U1) sont MORTES, mais LES SELECTORS CI-DESSOUS NE BOUGENT PAS
// (mêmes ids — les nœuds ont seulement CHANGÉ DE PLACE) : score · vague ·
// coque · puissance + capsules vivent superposés au bord du terrain (#hud-tl /
// #hud-tr / #hud-bl) ; la jauge d'ultime et PAUSE, en bas-droite (#hud-br) ;
// le saut quantique, en bas au centre (#hud-bc) ; série · armes · détail PW
// passent DANS la PAUSE (section « Partie »). Les mêmes gardes de cache
// lisent tout — syncHud n'écrit qu'AU CHANGEMENT, où que vive l'élément.
const hudScoreEl = document.querySelector('#hud-score');     // U1 : le SCORE vit dans la borne gauche
const hudWaveN = document.querySelector('#hud-wave-n');      // HUD1 : LA vague RÉELLE de la partie (« 21 »)
const hudWaveFill = document.querySelector('#hud-wave-fill'); // UI4 : la barre de progression DE la vague
const hudPwEl = document.querySelector('#hud-pw');           // UI4 : le palier PW de la carte Puissance
const hudPwDetailEl = document.querySelector('#hud-pw-detail'); // UI4 : « Canon N · Cadence N »
const PW_ROMAN = ['I', 'II', 'III', 'IV'];                   // UI4 : les paliers en chiffres romains (aucune allocation)
const hudSectorEl = document.querySelector('#hud-sector');   // U1 : le NOM du secteur, sous la vague
const hudSautHintEl = document.querySelector('#hud-saut-hint'); // SAUT2a : le rappel « saut obligatoire à la vague 60 » (vagues 40-59)
const hudLives = document.querySelector('#hud-lives');       // U1 : les vies en SILHOUETTES de vaisseau
const boxPv = document.querySelector('#box-pv');             // ?pdv : la boîte PV (à côté des vies, DA d'ère)
const hudPvFill = document.querySelector('#hud-pv-fill');    // ?pdv : le remplissage de la barre
// X10d : score/record/streak ont QUITTÉ le HUD — ils vivent dans la PAUSE et
// l'écran de fin. O1 : l'OR ● a suivi — le HUD ne garde que vague · vies · combo.
const overlay = document.querySelector('#overlay');
const overlayTitle = document.querySelector('#overlay-title');
const overlaySub = document.querySelector('#overlay-sub');
const overlayText = document.querySelector('#overlay-text');
const playBtn = document.querySelector('#play-btn');
const hudCombo = document.querySelector('#hud-combo');
const soundBtn = document.querySelector('#sound-btn');
const pactGerer = document.querySelector('#pact-gerer');    // UI4b §1 : « N pactes · gérer » ouvre l'ÉCRAN VAISSEAUX (où vivent les interrupteurs des pactes)
const arbreBtn = document.querySelector('#arbre-btn');       // ARB2 : l'ÉCRAN ARBRE du vaisseau (maquette d1-arbre) — titre ET game over (« REJOUER » + « ARBRE »)
const hangarCredits = document.querySelector('#hangar-credits'); // S5 : LE SOLDE ✧ ÉTOILES — LA seule monnaie méta
const hangarTitleEl = document.querySelector('#hangar-title');   // S5 : le titre de l'écran suit le MODE (VAISSEAUX / ARBRE)
const hangarLackEl = document.querySelector('#hangar-lack');     // S5 : « il te manque N ✧ … » — le refus S'EXPLIQUE (écoles B1)
const backBtn = document.querySelector('#back-btn');
const pauseHeatEl = document.querySelector('#pause-heat');       // X15a : la chaleur 🔥 a quitté le HUD — elle se lit dans la PAUSE
const hudCapsEl = document.querySelector('#hud-caps');           // X18c : icônes À COMPTE À REBOURS des capsules actives
const capsBoxEl = document.querySelector('#caps-box');           // U1 : LEur boîte — elle se tait ENSEMBLE aux capsules
let capsSig = '';                                                 // …signature du dernier rendu — zéro DOM par frame
// U1 (v0.46.0) — LE PANNEAU DROITE DE LA BORNE : la jauge du pouvoir (4
// cases — l'ultime du vaisseau), la barre SÉRIE à la Ikaruga, les ARMES et
// le compteur d'achats du FORGE.
const ultBoxEl = document.querySelector('#ult-box');             // la zone POUVOIR — .ready = PRÊT (clignote doux)
const hudUltNomEl = document.querySelector('#hud-ult-nom');      // LE NOM de l'ultime (ultiHudLabel le pose)
const ultCellsEl = [...document.querySelectorAll('#hud-ult i')]; // les 4 cases — .on case par quart de charge
const serieBarEl = document.querySelector('#hud-serie-bar');     // UI4 : la barre SÉRIE HORIZONTALE (width, pas de filter)
const hudModsEl = document.querySelector('#hud-mods');           // les lignes ARMES (nom + niveau)
// PAU2 — LES TUILES D'ARMES de la pause portent une ABRÉVIATION COURTE (3-4
// lettres — « PERCE » tenait en « PER… » dans la tuile de 56 px) ; le nom
// complet vit dans title=. Repli : les 3 premières lettres du nom.
const MOD_ABBR = { triple: 'TRI', rapid: 'RAP', perce: 'PER', missile: 'MIS', prisme: 'PRI', gel: 'GEL' };
const announceEl = document.querySelector('#announce');         // U2 §4 : la bannière d'annonce (file, 1 à la fois)
const announceTEl = document.querySelector('#announce-t');      // …son texte (réécrit AU CHANGEMENT d'annonce seul)
// ——— HUD4 : LES CASES DU HUD S'EFFACENT AUSSI DEVANT LE BOSS ——————————
// Chaque groupe superposé (les 4 coins : #hud-tl · #hud-tr · #hud-bl ·
// #hud-br) s'efface (classe .hud-fade — opacité 0,18, transition CSS 0,15 s)
// quand LE VAISSEAU (ship.x/ship.y — coordonnées du terrain 600×800), le BOSS
// VIVANT — sa boîte bo.x ± bo.t.w/2 · bo.y ± bo.t.h/2 ÉLARGIE de 60 px pour
// ses têtes/pièces (HUD3 ne testait que SON CENTRE : la case VAGUE recouvrait
// la Chimère entière quand le boss balaie vers la gauche) — ou une TÊTE de
// l'Hydre/Chimère est à moins de 40 px de son rectangle. Les rectangles
// sont convertis avec la taille D'AFFICHAGE du canvas et mesurés UNE fois au
// resize et à chaque changement de boss (vague/score se décalent sous sa
// barre) et de capsules (la case vague change de hauteur). Par image : 4
// distances au CARRÉ — et la classe ne bouge QU'AU CHANGEMENT d'état (zéro
// écriture DOM par frame). Le bouton Pause reste cliquable effacé : l'opacité
// ne touche pas pointer-events (#hud-br button reste `auto`).
// HUD5 — LE FAUTIF DE L'EFFACEMENT MORT : getElementById prend l'ID « SANS »
// le # (seul querySelector l'aime). Les hash ici DONNAIENT null × 4 : les
// rectangles ne se mesuraient JAMAIS et hudFadeTick passait tout en continue.
const hudOvEls = ['#hud-tl', '#hud-tr', '#hud-bl', '#hud-br']
  .map((id) => document.getElementById(id.slice(1))); // les 4 coins du HUD superposé (HUD2)
const hudRects = [null, null, null, null];   // en coordonnées terrain — mesurés par measureHudRects
const hudFadeOn = [false, false, false, false]; // dernier état de .hud-fade — changé au seul changement
const HUD_FADE_R = 110;                     // seuil d'effacement (px du terrain) — HUD5 : RETOUR AU 110 DE HUD3 (le 40 de HUD4 était étroit pour un boss « juste sous » la case — mesuré vague 15, Chimère)
const HUD_BOSS_PAD = 60;                    // HUD4 : la marge de la boîte du boss (têtes/pièces) — au-delà, ce sont LES TÊTES qui testent
/** Mesure les rectangles des 4 groupes .hud-ov EN COORDONNÉES TERRAIN
 *  (600 × 800) : conversion par la taille d'affichage du canvas. Appelé au
 *  resize, AU NOUVEAU BOSS et AU CHANGEMENT DE CAPSULES — jamais par frame. */
function measureHudRects() {
  const cr = canvas.getBoundingClientRect();
  if (!cr.width || !cr.height) return; // plateau pas encore posé — on attendra le prochain resize
  const sx = W / cr.width, sy = H / cr.height;
  for (let i = 0; i < hudOvEls.length; i++) {
    const el = hudOvEls[i];
    if (!el) continue;
    const r = el.getBoundingClientRect();
    hudRects[i] = { x0: (r.left - cr.left) * sx, y0: (r.top - cr.top) * sy,
      x1: (r.right - cr.left) * sx, y1: (r.bottom - cr.top) * sy };
  }
}
/** Distance au CARRÉ point → rectangle (pas de racine — le seuil est carré). */
function distToRectSq(r, x, y) {
  const dx = Math.max(r.x0 - x, 0, x - r.x1);
  const dy = Math.max(r.y0 - y, 0, y - r.y1);
  return dx * dx + dy * dy;
}
/** HUD4 — distance au CARRÉ rectangle → RECTANGLE (la boîte du boss) : 0 si
 *  elles se chevauchent ; pas de racine — le seuil est carré. */
function distBoxToRectSq(r, bx0, by0, bx1, by1) {
  const dx = Math.max(r.x0 - bx1, 0, bx0 - r.x1);
  const dy = Math.max(r.y0 - by1, 0, by0 - r.y1);
  return dx * dx + dy * dy;
}
/** HUD4 — LE TEST PAR IMAGE (appelé par syncHud) : vaisseau, BOSS VIVANT
 *  (sa boîte élargie de HUD_BOSS_PAD — son CENTRE seul, à l'époque HUD3, ne
 *  couvrait pas les GRANDS boss) et TÊTES de l'Hydre/Chimère contre les
 *  4 rectangles ; .hud-fade ne se pose ni ne se retire QU'AU CHANGEMENT
 *  d'état (l'école des caches : zéro DOM par frame). */
function hudFadeTick() {
  // HUD5 — AUTO-RÉPARATION : si un rectangle manque encore (DOM pas mis en
  // page au démarrage, canvas à taille nulle), on REMESURE — jamais une 5ᵉ
  // écriture par frame : ce test ne coûte rien et ne part qu'en cas de panne.
  if (hudRects[0] === null || hudRects[1] === null || hudRects[2] === null
      || hudRects[3] === null) measureHudRects();
  const lb = swarm.boss;
  const bossLive = !!(lb && !lb.dead);
  const R2 = HUD_FADE_R * HUD_FADE_R;
  // Les têtes du boss : Hydre → lb.heads (.ox/.oyd — plongées comprises) ·
  // Chimère → lb.chi (ancres fx/fy en FRACTION de la coque).
  const chi = bossLive ? lb.chi : null;   // têtes de la Chimère (absentes sinon)
  const heads = bossLive ? lb.heads : null; // têtes de l'Hydre
  for (let i = 0; i < hudRects.length; i++) {
    const r = hudRects[i], el = hudOvEls[i];
    if (!r || !el) continue;
    let near = distToRectSq(r, ship.x, ship.y) < R2;
    if (!near && bossLive) {
      const p = HUD_BOSS_PAD; // la boîte du boss, élargie pour ses têtes/pièces
      near = distBoxToRectSq(r, lb.x - lb.t.w / 2 - p, lb.y - lb.t.h / 2 - p,
        lb.x + lb.t.w / 2 + p, lb.y + lb.t.h / 2 + p) < R2;
    }
    if (!near && (chi || heads)) { // AU-DESSUS de la boîte : un cou allongé passerait inaperçu
      const src = chi || heads;    // la Chimère a SES têtes (chi) — sinon l'Hydre (heads)
      for (let k = 0; k < src.length && !near; k++) {
        const h = src[k];
        if (chi ? h.dead : !h.alive) continue; // tête tombée ou en plaie — elle n'est PLUS LÀ
        const hx = chi ? lb.x + h.fx * lb.t.w : lb.x + h.ox;
        const hy = chi ? lb.y + h.fy * lb.t.h : lb.y - lb.t.h * 0.42 + (h.oyd || 0);
        near = distToRectSq(r, hx, hy) < R2;
      }
    }
    if (near !== hudFadeOn[i]) { hudFadeOn[i] = near; el.classList.toggle('hud-fade', near); }
  }
}
// X9b : LE SAUT QUANTIQUE vit AU HUD ET dans le panneau droit (même état, même
// gain affiché d'avance — « +38 ◆ »). Le RELIQUAIRE est un onglet du chantier.
const sautBtn = document.querySelector('#saut-btn');
const sautSide = document.querySelector('#saut-side');
// X10d — LA BANDE DU BOSS vit DANS l'aire de jeu (plus jamais dans le HUD).
const bossStripEl = document.querySelector('#boss-strip');
const bossNameEl = document.querySelector('#boss-name');
const bossFillEl = document.querySelector('#boss-fill');
const bossTraitsEl = document.querySelector('#boss-traits'); // X27 : une icône CUITe par trait — à droite de la piste
const bossInfoEl = document.querySelector('#boss-info');
const bossBarsEl = document.querySelector('#boss-bars'); // X16n : le compteur « ×N » des barres empilées
const bossBarEl = document.querySelector('#boss-bar');              // X13b : la piste (encoches de phase)

// BAL-B §3 — LE BOUCLIER D'ARMURE et l'étiquette « VULNÉRABLE ×3 » : créés ICI
// UNE fois (index.html garde sa structure X10d). Le bouclier vit À GAUCHE DE LA
// PISTE ; l'étiquette, À DROITE DU NOM. Le CSS (style.css) les tait par défaut
// et ne fait que TRANSITIONNER selon les classes .armor / .vuln de la bande.
const bossShieldEl = document.createElement('i');
bossShieldEl.id = 'boss-armor';
bossShieldEl.textContent = '🛡'; // le petit bouclier gris — le CSS le grise tant que l'armure tient
bossStripEl.insertBefore(bossShieldEl, bossBarEl); // entre le nom et la piste — À GAUCHE de la barre
const bossVulnEl = document.createElement('em');
bossVulnEl.id = 'boss-vuln';
bossVulnEl.textContent = 'VULNÉRABLE ×3'; // 15 px côté CSS — la fenêtre OUVERTE se LIT
bossNameEl.after(bossVulnEl); // À DROITE DU NOM
const pauseStatsEl = document.querySelector('#pause-stats');      // X10d : score · record · version
// PAU1 — les barres en SEGMENTS de Puissance (menu Pause, maquette lot13) :
// 8 cases par ligne, pleines au niveau ; la valeur EXACTE reste dans #hud-pw-detail.
const pwCanonSegEl = document.querySelector('#pw-canon-segs');
const pwCadenceSegEl = document.querySelector('#pw-cad-segs');
let pwSegSig = ''; // garde : le DOM ne se recouche QU'AU CHANGEMENT des niveaux
/** Remplit une barre de segments (0…8 cases allumées). */
function fillPwSegs(el, n) {
  if (!el) return;
  const on = Math.max(0, Math.min(8, n | 0));
  let h = '';
  for (let i = 0; i < 8; i++) h += `<i${i < on ? ' class="on"' : ''}></i>`;
  el.innerHTML = h;
}
const farmZoneEl = document.querySelector('#farm-zone');          // X10d : bouton + conseil ENSEMBLE
const farmBtn = document.querySelector('#farm-btn');             // X9a : « ⚔ AFFRONTER LE BOSS » (vague de FARM)

const atelierBtn = document.querySelector('#atelier-btn');       // X9a : absent du HUD X10d — gardé nul-partout
const pauseAtelEl = document.querySelector('#pause-atel-body');  // U2c : compétences + équipement — DANS la pause
const manaFillEl = document.querySelector('#atl-mana-fill');     // X10c : la jauge de MANA
const manaTxtEl = document.querySelector('#atl-mana-txt');       // X10c : « MANA n/100 »
const hangarShipsEl = document.querySelector('#hangar-ships');   // X14a2 : la grille de MAÎTRISE des six vaisseaux
const hangarHeatEl = document.querySelector('#hangar-heat');     // X6a : les interrupteurs du pacte
const hangarHeatNEl = document.querySelector('#hangar-heat-n');  // X6a : le 🔥 EN GROS
const chantierPacteEl = document.querySelector('#chantier-pacte'); // S5 : les PACTES DE CHALEUR vivent sur l'ÉCRAN VAISSEAUX (interrupteurs actuels)
const arbOverlay = document.querySelector('#arb-overlay');       // ARB2 : L'ÉCRAN ARBRE — fixed z 40 AU-DESSUS des bornes, ENFANT DE BODY (maquette d1-arbre)
const arbAnnonceEl = document.querySelector('#arb-annonce');     // ARB2 §4 : l'annonce UNIQUE du premier lancement (drapeau x6.vuArb)
const arbGainEl = document.querySelector('#arb-gain');           // ARB2 §3 : le bloc « +XP » de fin de partie (GAME OVER)
const arbGainSEl = document.querySelector('#arb-gain-s');        // ARB2 §3 : … le MÊME bloc sur l'écran SAUT (la victoire)
// X12a — L'ÉCRAN DÉDIÉ DU SAUT + la fiche tactile de l'ARBRE ✧.
const sautSubEl = document.querySelector('#saut-sub');           // X12a : la vague max
const sautBigEl = document.querySelector('#saut-big');           // X12a : « DÉGÂTS ×A → ×B » EN GROS
const sautLineEl = document.querySelector('#saut-line');         // X12a : « +N ✧ · tu repars à la vague N » (O1)
const sautGoBtn = document.querySelector('#saut-go');            // X12a : SAUTER (or — le choix principal)
const sautNoBtn = document.querySelector('#saut-no');            // X12a : PAS ENCORE (la course continue)
const raidBtnEl = document.querySelector('#raid-btn');           // X23 : « ESCADRILLE » — l'APPEL (jauge de dégâts pleine) · X23b : bouton ROND BAS-DROITE (hors barre) · X24 : porte LE NOM DE L'ULTIME du vaisseau
const raidRingEl = raidBtnEl?.querySelector('.raid-ring') ?? null; // X23b : L'ANNEAU de charge du bouton rond (SVG)
const raidNomEl = raidBtnEl?.querySelector('.raid-nom') ?? null;   // X24 : LE NOM de l'ultime (ultiHudLabel)
// X23c — LE RAPPEL « DOUBLE-CLIC » : quand l'ULTIME devient PRÊT, un petit
// texte s'affiche 2 S à côté du bouton rond — seulement les 3 PREMIÈRES FOIS de
// la partie. S2 : il porte LE NOM DE L'ULTIME DU VAISSEAU COURANT (table
// ULTIMES — posé par ultiHudLabel à chaque lancement de partie ; plus jamais
// « ESCADRILLE » figé pour un Ricochet ou un Démolisseur). Élément DOM créé
// ici (style inline — style.css intact), même parent que le bouton pour
// partager son repère. Le bouton reste l'INDICATEUR + cliquable.
let raidHintN = 0;         // combien de fois le rappel est déjà sorti cette partie (plafond 3)
let raidHintT = 0;         // secondes restantes d'affichage (2 s — décrémentedans le tick HUD)
const raidHintEl = (() => {
  if (!raidBtnEl?.parentElement) return null;
  const el = document.createElement('div');
  el.className = 'raid-hint'; // PAU2 : le rappel SE TAIT en pause (CSS — il appartient au HUD de jeu)
  el.textContent = '';      // S2b : VIDE au départ — posé par ultiHudLabel au lancement
  el.style.cssText = 'position:absolute;right:calc(4% + 78px);bottom:calc(6% + 20px);z-index:9;'
    + 'padding:5px 10px;border-radius:9px;background:rgba(8,12,32,.88);'
    + 'border:1px solid var(--gold,#ffd166);color:var(--gold,#ffd166);font-size:13px;'
    + 'letter-spacing:.04em;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .25s';
  raidBtnEl.parentElement.appendChild(el);
  return el;
})();
const RAID_RING_C = 175.93;                                        // X23b : 2π × r(28) — la circonférence de l'anneau
let raidRingPct = -1;                                              // X23b : garde DOM — l'anneau ne bouge qu'AU PAS DE 1 %

// ——— Compteur de canvas (garde-fou F3) : TOUS les createElement('canvas') du
// jeu passent ici. Les sprites étant cuits au chargement (pré-cuisson A2), ce
// delta doit rester à 0 pendant une partie — c'est le juge de paix du freeze.
const _createElement = document.createElement.bind(document);
let cvMade = 0; // canvas créés depuis le chargement de la page
document.createElement = (tag) => { const el = _createElement(tag); if (tag === 'canvas') { cvMade++; if (window.__cvWhy && cvMade > cvAtRun && window.__cvWhy.length < 6) window.__cvWhy.push(String(new Error().stack).split('\n').slice(1, 4).join(' | ')); } return el; };
let cvAtRun = 0; // photo prise à chaque lancement : le delta F3 se lit depuis là

// ——— MODE BENCH (A-bis) : `?bench` (+ `&wave=N`) — perfs sans jouer à la main.
// Vaisseau invincible, tir continu, vol en sinusoïde, améliorations auto.
// AUCUN effet hors ?bench : pas de record ni de crédits mémorisés, et le
// rapport des 60 s part en console.table (lisible aussi dans F3).
const QS = new URLSearchParams(location.search);
const BENCH = QS.has('bench');
const BENCH_WAVE0 = Math.max(1, parseInt(QS.get('wave') ?? '1', 10) || 1);
const BENCH_SEC = Math.max(5, parseInt(QS.get('sec') ?? '60', 10) || 60); // durée du rapport (stabilité : 120)

// ——— ESS1 MODE ESSAI DES BOSS (JOUIABLE) : `?essai=<boss>` on joue DIRECTEMENT
// la vague du boss — PAS un banc (le joueur pilote, pas d'invincibilité, cartes
// normales ; la forge suit FORGE_PAR_VAGUE à cette vague). `?essai` SANS valeur
// → la LISTE des 8 boss sur l'écran-titre. Le mode reste CACHÉ derrière l'URL :
// aucun lien n'est ajouté au jeu normal. RIEN n'est enregistré pour une partie
// d'essai : ni dbSend (stats), ni LIVE1 (partie en cours), ni records.
// LA TABLE DES VAGUES suit la ROTATION DU JEU (boss.js BOSS_ROTATION : un boss
// tous les 5 vagues — palier ×BOSS_EVERY, Architecte aux %FINAL_WAVE de chaque
// étage) : monolith 5 · matriarcha 10 · chimere 15 · architecte 16 (étage 1) ·
// tisserand 20 · hydre 25 · prisme 30 (étage 2) — et L'ÉCLIPSE À LA VAGUE 40 :
// le jeu ne la place PAS à 35 (l'étage 3, vagues 33-48, met la Chimère à 35).
const ESSAI_KINDS = ['monolith', 'matriarcha', 'chimere', 'architecte',
  'tisserand', 'hydre', 'prisme', 'eclipse'];
const ESSAI_WAVE = { monolith: 5, matriarcha: 10, chimere: 15, architecte: 16,
  tisserand: 20, hydre: 25, prisme: 30, eclipse: 40 };
const ESSAI_ALIAS = { monolithe: 'monolith' }; // X13e : le nom français (comme au banc)
const essaiRaw = (QS.get('essai') ?? '').trim().toLowerCase();
const ESSAI_LIST = QS.has('essai') && !QS.get('essai'); // `?essai` SEUL → la liste au titre
const ESSAI_KIND = ESSAI_ALIAS[essaiRaw] ?? (ESSAI_KINDS.includes(essaiRaw) ? essaiRaw : '');
let essaiT = 0; // ESS1 : le compte à rebours du RETOUR AU TITRE (victoire ou game over)

// LE BANDEAU « ESSAI — <BOSS> » (15 px, UI4) EN HAUT DU TERRAIN — élément DOM
// créé ici, style INLINE comme raidHintEl (style.css intact) ; posé par
// startOrRestart, tué au retour au titre.
const essaiBannerEl = (() => {
  const stage = document.querySelector('#stage');
  if (!stage) return null;
  const el = document.createElement('div');
  el.textContent = '';
  el.style.cssText = 'position:absolute;left:50%;top:10px;transform:translateX(-50%);z-index:9;'
    + 'padding:4px 12px;border-radius:9px;background:rgba(8,12,32,.72);'
    + 'border:1px solid rgba(255,209,102,.5);color:var(--gold,#ffd166);font-size:15px;'
    + 'letter-spacing:.06em;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .25s';
  stage.appendChild(el);
  return el;
})();

/** ESS1 — LA FIN D'UNE PARTIE D'ESSAI : RETOUR À L'ÉCRAN-TITRE. Pas de suite
 *  de partie : ni écran, ni stats — le titre simple (mêmes pas que QUITTER,
 *  SANS dbSend : l'essai ne paie RIEN au disque). */
function essaiToTitle() {
  if (essaiBannerEl) essaiBannerEl.style.opacity = '0';
  ereReset(); setState('title'); showMenu(); x19Apply(0, false);
}

// ESS1 §2 — `?essai` SANS VALEUR : la LISTE des 8 boss sous JOUER/ARBRE sur
// l'écran-titre (boutons sobres, UI4 — style inline comme le bandeau ; un clic
// RECHARGE la page avec `?essai=<kind>`). Construite UNE fois au chargement.
if (ESSAI_LIST) {
  const host = document.querySelector('#menu-btns');
  if (host) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:16px';
    for (const k of ESSAI_KINDS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = (BOSS_TYPES[k] ?? {}).label ?? k.toUpperCase(); // LE NOM du jeu
      b.title = `Vague ${ESSAI_WAVE[k]} — 9 vies`;
      b.style.cssText = 'padding:8px 14px;border-radius:9px;background:rgba(8,12,32,.7);'
        + 'border:1px solid rgba(240,236,255,.25);color:#f0ecff;font-size:15px;'
        + 'letter-spacing:.04em;cursor:pointer';
      b.addEventListener('click', () => { location.search = `?essai=${k}`; });
      wrap.appendChild(b);
    }
    host.after(wrap); // sous la rangée JOUER/ARBRE — l'écran-titre porte la liste
  }
}
// X16j — ACCÉLÉRATION DES BANCS : `&speed=N` (1 à 8) fait N mises à jour de
// simulation par image rendue — un banc de boss à speed=4 coûte 4× moins de
// temps RÉEL. Hors banc (speed absent), le jeu est exactement l'ancien.
const BENCH_SPEED = Math.min(8, Math.max(1, parseInt(QS.get('speed') ?? '1', 10) || 1));
// X16o — LE MODE SIMULATION SEULE : `&norender` (BENCH uniquement). AUCUNE
// fonction de dessin n'est appelée (ni canvas du jeu, ni HUD DOM coûteux) et
// la boucle ne dépend PLUS de requestAnimationFrame : un minuteur
// (MessageChannel) enchaîne des paquets de mises à jour à dt FIXE 1/60 s —
// ~12 ms de simulation par paquet, puis la main est rendue (la sonde __probe
// et puppeteer lisent entre deux paquets). Mêmes règles, même dt : seul le
// DESSIN disparaît (&speed est alors ignoré — la simulation EST l'accélération).
// Le jeu ne dépend d'aucune cuisson au dessin : tout est CUIT AU CHARGEMENT
// (buildPopAtlases, prewarmEnemySprites…) ; seuls drawProbe/esr-esn (les
// compteurs « ennemis dessinés ») restent à 0 — les bancs de REALISME gardent
// le rendu (&norender absent). Le plafond PAR VAGUE vaut aussi ici : `&waveT=N`.
const NORENDER = BENCH && QS.has('norender');
// X16o — LE PLAFOND DE TEMPS DE JEU PAR VAGUE : au-delà, la vague compte
// « ÉCHEC (bloquée) » (sonde `ws` = n° de vague plafonnée), le banc S'ARRÊTE.
// C'est LA limite qui manquait : une partie Ricochet a pris 2 515 s pour UNE
// vague. `&waveT=N` la règle (défaut 300 s de jeu) ; hors banc : jamais.
const BENCH_WAVE_T = Math.max(30, parseInt(QS.get('waveT') ?? '300', 10) || 300);
const MORTAL = BENCH && QS.has('mortal'); // bench qui ENCAISSE : coups réels, vies qui baissent…
const NSHOT = BENCH && QS.has('nsht');    // X16c : le pilote du banc NE TIRE PAS — la menace du BAS se mesure
const BENCH_IDLE = BENCH && QS.has('idle'); // X16g : LE PILOTE IMMOBILE — posé au CENTRE, il TIENT le tir (la sonde « doigt posé »)
// &cards[=ID] (V2) : `&cards` SEUL = vraies cartes cliquées par le harness ;
// `&cards=ID` = UNE carte précise posée au départ — l'outil de MESURE des
// `power` (tools/card-power.cjs) compare vague 8 avec et sans, drafts auto
// SUSPENDUS pour ne pas polluer la mesure (&stacks=N pour empiler).
const CARDS_ONE = BENCH ? (QS.get('cards') ?? '') : ''; // id de carte, ou ''
const CARDS_STACKS = BENCH ? Math.max(1, parseInt(QS.get('stacks') ?? '1', 10) || 1) : 1;
const REAL_CARDS = BENCH && QS.has('cards') && !CARDS_ONE; // harness cliqueur
// &build=max : LE BUILD FINI — tous les modules AU MAXIMUM (S1) CRISTALLISÉS (+ 10
// cartes de comportement dès R3b). C'est le test de charge du snowball : la
// salve pleine doit tenir le p90 sous 8 ms à la vague 16.
const BUILD_MAX = BENCH && QS.get('build') === 'max';
// X14d — LE STAND DE TIR (tools/stand.cjs) : LA MESURE DÉTERMINISTE du DPS —
// remplace ship-dps.cjs (trop bruité : ×3 d'une partie à l'autre). PAS de
// vagues, PAS d'or, PAS de boss réel : le vaisseau est FIGÉ au centre-bas, la
// gâchette CYCLE comme le pilote du banc (le geste des vaisseaux du BORD vit),
// et des MANNEQUINS immobiles à PV infinis encaissent la salve. `&stand` +
// `&cible=single|form` (gros mannequinCentral · 12 petits en 2 rangées) +
// `&build=nu|moyen` (le BUILD des modules — fixation, jamais un draft).
const BENCH_STAND = BENCH && QS.has('stand');
// X16d — `&evo=<id>` : FORCE une évolution de projectiles au lancement (le
// banc et le stand mesurent LES DEUX côtés : le tir de base et son évolution).
const EVO_FORCE = BENCH ? (QS.get('evo') ?? '') : '';
const STAND_CIBLE = BENCH_STAND ? (QS.get('cible') === 'form' ? 'form' : 'single') : 'single';
const STAND_BUILD = BENCH_STAND ? (QS.get('build') === 'moyen' ? 'moyen' : 'nu') : 'nu';
const STAND_S = 20;      // s — la fenêtre de MESURE (le brief : 20 s par mannequin)
const STAND_WARM = 1.5;  // s de rodage hors mesure (les plombs voyagent jusqu'aux cibles)
const STAND_Y = H - 90;  // le vaisseau y est FIGÉ (centre-bas) ; les cibles : −300 / −250…−320
const STAND_PIN = QS.get('pin') !== '0'; // `&pin=0` : le vaisseau Suit LE POINTEUR — la
                                         // SONDE DES BORDS (§3) le promène jusqu'à x = 40
// Les DEUX builds fixes du stand — la table est AU JEU (le banc la demande) :
// « nu » = tous les modules à 0 · « moyen » = le build type d'une run en cours.
const STAND_BUILDS = { nu: {}, moyen: { triple: 3, rapid: 3, perce: 2, prisme: 1, missile: 1 } };
// X14e — LA SOURCE DE PROGRESSION FORCÉE (`&src=<id>`, table SRC_APPLY plus
// bas) : UNE source à la fois, à VALEUR FIXE — le banc de tools/mult-check.cjs
// mesure le DPS du vaisseau SANS puis AVEC chaque source (le rapport croît-il
// PARTOUT dans la flotte ?). Le disque reste VIERGE : rien n'est sauvegardé.
const SRC_FORCE = BENCH ? (QS.get('src') ?? '') : '';
const EVT_FORCE_RAW = BENCH ? (QS.get('event') ?? '').toLowerCase() : ''; // F2 : &event=<id> — validé contre EVT_VAGUE au premier usage (plus bas)
// X14e — `&mast=N` : le NIVEAU DE MAÎTRISE forcé au banc (défaut MASTERY_MAX —
// la mesure stable) : le rapport de maîtrise se lit MAX contre 1.
const MAST_FORCE = BENCH && QS.has('mast')
  ? Math.max(1, Math.min(MASTERY_MAX, parseInt(QS.get('mast'), 10) || MASTERY_MAX)) : -1;

// ——— X14e LA TABLE DES SOURCES DU BANC MULT-CHECK (une ligne = UNE source) ———
// Valeurs FIXES choisies pour que chaque source MORDSSE SANS saturer la
// cadence (plancher 45 ms) : CANON +20 niveaux (dégâts ×7 — palier 25 NON
// franchi, l'effet est linéaire) · CADENCE +30 (×1,81 sous le cap 50) ·
// ARMEMENT +20 avec UN héros engagé (niveau 10 — sous le palier 25, donc
// l'armement seul paie) · HÉROS : LA FAUCHEUSE au palier 25 (dégâts du
// vaisseau ×2 — son rôle « boss » ne mord pas sur le stand, sans boss) ·
// COMPÉTENCES au niveau 3 (le pilote `&aim` les lance dès que la mana prête —
// MAIN D'OR et CRI ne mordent QUE par l'or / les ailiers : lignes honnêtes) ·
// ARBRE : un NŒUD SEUL au niveau 3 (AFFÛTAGE +15 % · TIR PRESSÉ +24 % ·
// CRITIQUE +9 %) — le `tree=tri5` du banc force des branches ENTIÈRES, ici la
// mesure exige LE nœud isolé · RELIQUES : +50 ◆ à vie (dégâts ×2 — relicMetaDmg
// recomputé) · COMBO : la chaîne à ×8 posée EN DUR (RIEN ne la lit en DPS —
// score et or seulement : la ligne le DIT, mesure honnête). Les CARTES
// (puissance/cadence) et la MAÎTRISE passent par leurs PARAMÈTRES EXISTANTS
// (`&cards=…&stacks=N`, `&mast=N`) — pas de double mécanisme.
const SRC_APPLY = {
  'atl-canon': () => { atl.canon += 20; recalcShipMul(); },
  'atl-cadence': () => { atl.cadence += 30; recalcShipMul(); },
  'atl-armement': () => { atl.armement += 20; recalcShipMul(); },
  'hero': () => { atl.pouvoir += 25; recalcShipMul(); }, // S4 : le « cheat héros » monte POUVOIR
  'skill-frappe': () => { skillLvl[0] = 3; },
  'skill-midas': () => { skillLvl[1] = 3; },
  'skill-clone': () => { skillLvl[2] = 3; },
  'skill-cri': () => { skillLvl[3] = 3; },
  'tree-dmg': () => { TREE.lv.tri1a = (TREE.lv.tri1a ?? 0) + 3; treeApply(); },
  'tree-cad': () => { TREE.lv.cer1u = (TREE.lv.cer1u ?? 0) + 3; treeApply(); },
  'tree-crit': () => { TREE.lv.tri2a = (TREE.lv.tri2a ?? 0) + 3; treeApply(); },
  'relique': () => { // les ✧ À VIE paient : RUN_ART recompté + upDmg RESCALÉ
    const d0 = RUN_ART.dmg; x6.noyTot += 50; computeRunArt(x6);
    if (d0 > 0) ship.upDmg *= RUN_ART.dmg / d0;
  },
  'combo': () => { combo = 14; comboT = 99; }, // ×8 posé — lu par le SCORE, pas le DPS
};
/** X14e — poser LA source forcée (inconnue = ignorée, le banc dit pourquoi). */
function applySrcForce(id) {
  const f = SRC_APPLY[id];
  if (f) f(); else console.warn(`SRC INCONNUE : « ${id} »`);
}
// X11a : `boss=tisserand` etc. — le banc FORCE un modèle à n'importe quelle
// vague (le TTK se mesure À SON étage ; la force ne touche que le KIND).
if (BENCH && QS.get('boss')) setBossForce(QS.get('boss'));
if (ESSAI_KIND) setBossForce(ESSAI_KIND); // ESS1 : la vague d'essai PORTE ce boss (bossInfoFor lit la force)
window.__bossForce = (k) => setBossForce(k); // BX0 : EN BANC, le PROCHAIN boss est ce kind
// X27 — `&btrait=ESCORTE,MIROIR` : le BANC FORCE ces traits sur TOUT boss
// (noms en majuscules, séparés par des virgules ; accents normalisés) — les
// variantes se testent dès la vague 5, sans attendre l'étage qui les tirerait.
if (QS.get('btrait')) setBossTraits(QS.get('btrait'));
// X13d — `&measure` : TOUS les boss À 1 PV (boss.js setBossOneHp) — la mesure
// du DPS soutenu vague par vague (tools/fullrun.cjs measure). Le pilote joue
// NORMAL (achat auto, compétences, esquive) : rien d'autre ne change.
if (BENCH && QS.has('measure')) setBossOneHp(true);
const BENCH_AIM = BENCH && QS.has('aim'); // T-bis : le banc VISE (mesure des TTK)
// X13f — `&nolife` : ÉTEINT le correctif des étoiles chercheuses (durée de
// vie + plafond 24 + sortie vers le haut). Le banc MESURE ainsi l'AVANT et
// l'APRÈS avec le MÊME outil (avant : elles ORBITAIENT la proie sans fin).
const HOMO_OFF = BENCH && QS.has('nolife');
// X11c — `tree=tri5,hex3` : le banc FORCE des branches ENTIÈRES de l'ARBRE ✧
// (3 lettres de branche + un niveau 0-5 posé sur ses 6 nœuds — l'outil mesure
// un build SPÉCIALISÉ sans passer par le hangar).
const TREE_FORCE = BENCH ? (QS.get('tree') ?? '') : '';
// ARB1 (v0.47.0) — banc : `&navarbre=canon3,coque2,…` FORCE l'arbre DU VAISSEAU
// en MÉMOIRE (jamais sur le disque) — les tests du game designer pilotent l'arbre.
const NAVARBRE_FORCE = (() => {
  if (!BENCH) return null;
  const pris = {};
  for (const part of (QS.get('navarbre') ?? '').split(',')) {
    const mm = /^([a-z]+)(\d)$/.exec(part.trim()); // id + rang 1..3 (ex. canon3)
    if (mm) pris[mm[1]] = Number(mm[2]);
  }
  return Object.keys(pris).length ? pris : null;
})();
// ARB3 (v0.47.2) — banc : `&spe=<idSpecialite>` FORCE LA SPÉCIALITÉ du vaisseau
// porté en MÉMOIRE (les effets des spécialités arrivent en ARB6-8 ; le banc
// l'équipe quand même pour voir L'ÉCRAN et tester la porte).
const SPE_FORCE = BENCH ? (QS.get('spe') ?? '') : '';
// X9b — `prestige=N` : le banc SIMULE N sauts quantiques avant la mesure (les
// ◆ sont dépensés automatiquement À ORDRE FIXE — autoSpendRelics, X11b-bis). Le
// fullrun, lui, pilote SON saut au mur (window.__doSaut) — N'y compris pas.
const PRESTIGE_N = BENCH ? Math.max(0, parseInt(QS.get('prestige') ?? '0', 10) || 0) : 0;
const NOKEYS = new Set(); // clavier ignoré en bench : le vol est automatique
let benchT = 0;         // secondes de jeu écoulées en bench
// X16o — la montre du plafond PAR VAGUE : `waveSeenNo`/`waveSeenT0` datent le
// DÉBUT de la vague courante ; `waveStuckWave` porte son n° une fois le
// plafond BENCH_WAVE_T dépassé (0 = aucune). Lu par la sonde (`ws`).
let waveSeenNo = 0, waveSeenT0 = 0;
let waveStuckWave = 0;
// X27b — ANTI-BLOCAGE DE VAGUE : LE CHIEN DE GARDE. La vague suivante attend
// un écran VIDÉ ; un ennemi coincé (centre HORS DE L'AIRE, entrée sans fin ou
// INTANGIBLE) tenait la vague en otage (« plus aucun ennemi ne pop » — le
// Traqueur, vague 11). Le garde (update) tourne dès que la vague est
// ENTIÈREMENT apparue et qu'AUCUN BOSS ne vit : horloge « sans mort » (10 s →
// replacer & rendre tirable · 18 s → tout explose — X29 : baissés de 15/25).
// `stuckT` se remet à zéro À CHAQUE kill (onEnemyKilled) ; la sonde le lit
// (`stk2`). Chaque intervention : console.warn + window.__stuckLog — la vraie
// cause s'y lit.
const STUCK_TELL_T = 10;    // X29 : 15 → 10 — replacer les fantômes dans l'aire
const STUCK_ENTER_T = 10;   // s d'entrée continue — un traînard d'arrivée
const STUCK_FORCE_T = 18;   // X29 : 25 → 18 — le couperet : tous les non-boss meurent
let stuckT = 0;             // secondes SANS MORT (l'horloge du chien de garde)
// X29 — LE GARDE DE PROGRESSION : DEUXIÈME chien de garde, INDÉPENDANT du
// premier. Le garde X27b est AVEUGLE dès que salveLeft/reinforts restent > 0
// sans naissances (morts non compactés bouchant la porte ONSCREEN_MAX,
// swarm.boss fantôme, sauts qui ne retombent jamais…) — le joueur restait
// vague 11 sur un écran vide. Celui-ci tourne dès que l'état est 'playing' et
// qu'AUCUN BOSS VIVANT n'est là : 6 s → l'ennemi garé SOUS le vaisseau est
// remonté à y = 120 ; 20 s SANS AUCUN KILL → fin de vague FORCÉE (compteurs à
// zéro sur copie, boss fantôme effacé). `progT` repart à zéro À CHAQUE kill
// (onEnemyKilled) et À CHAQUE changement de vague (swarm.onWave). Sonde : `prg`.
const PROG_LIFT_T = 6;      // s — ennemi sous le vaisseau : on le remonte à y = 120
const PROG_FORCE_T = 20;    // s sans kill — la vague se termine de FORCE
let progT = 0;              // secondes SANS KILL (l'horloge du garde de progression)
let draftT = 0;             // X29 — s passées en état 'draft' (garde du draft invisible)
let draftFixT = 0;          // X29 — s depuis la réparation de l'écran (0 = pas tentée)
window.__stuckLog = [];     // X27b/X29 — journal des interventions DES DEUX gardes

/** X27b — L'ENTRÉE DE JOURNAL d'un ennemi coincé : kind, position, vie,
 *  horloge d'entrée — et LES DRAPEAUX qui empêchent d'être touché
 *  (INTANGIBLE = fantôme/spectral · ENTRÉE = grace d'arrivée · HORS-AIRE). */
const abStuckEntry = (e) => ({
  kind: e.kind ?? e.type ?? '?',
  x: Math.round(e.x), y: Math.round(e.y), hp: Math.round(e.hp),
  enterT: +((e.enterT ?? 0).toFixed(2)),
  flags: [!e.solid() && 'INTANGIBLE', (e.enterT ?? 0) > 0 && 'ENTRÉE',
    (e.x < 0 || e.x > W || e.y < 0 || e.y > H) && 'HORS-AIRE'].filter(Boolean).join('+') || '—',
});

/** X27b — UNE INTERVENTION du garde : console.warn + window.__stuckLog. */
const abStuckLog = (liste) => {
  console.warn('anti-blocage', swarm.wave, liste);
  window.__stuckLog.push({ vague: swarm.wave, stk2: +stuckT.toFixed(1), liste });
  if (window.__stuckLog.length > 400) window.__stuckLog.shift(); // banc : journal borné
};

/** X29 — L'INSTANTANÉ COMPLET d'un état bloqué : la vraie cause se lit D'UN
 *  COUP dans __stuckLog — compteurs de la vague (salves, renforts, sauts en
 *  vol, station), boss fantôme (mort ? dans la liste ?), les VIVANTS en place
 *  (8 max : kind, position, vie, grace d'entrée, tangibilité), le souffle et
 *  l'état global. */
const progSnapshot = () => ({
  state, upgOffered, breath: swarm.breath,
  breathT: +breathT.toFixed(2), cooldown: +(swarm.cooldown ?? 0).toFixed(2),
  salveLeft: swarm.salveLeft | 0, reinforts: swarm.reinforts | 0,
  jumpPend: (swarm.jumpQ || []).reduce((n, q) => n + ((q.acts || []).reduce((k, a) => k + (a.type ? 1 : 0), 0)), 0),
  colossePend: +(swarm.colossePend ?? 0).toFixed(2),
  boss: swarm.boss ? { kind: swarm.boss.kind ?? '?', dead: !!swarm.boss.dead, dansListe: swarm.enemies.includes(swarm.boss) } : null,
  vivants: swarm.enemies.filter((e) => !e.dead).slice(0, 8).map((e) => ({
    kind: e.kind ?? e.type ?? '?', // Q1 : les ennemis ORDINAIRES portent leur type dans e.type (e.kind = boss seulement) — le « ? » du journal disparaît
    x: Math.round(e.x), y: Math.round(e.y), hp: Math.round(e.hp),
    enterT: +((e.enterT ?? 0).toFixed(2)), solid: e.solid ? !!e.solid() : true,
  })),
  farmMode: swarm.farmMode ? 1 : 0,
});

/** X29 — UNE INTERVENTION du garde de progression : console.warn('garde-
 *  progression', …) + __stuckLog avec l'INSTANTANÉ (journal borné, école X27b). */
const progLog = (quoi, liste) => {
  const etat = progSnapshot(); // AVANT l'intervention — la cause, pas la suite
  console.warn('garde-progression', swarm.wave, quoi, liste ?? '', etat);
  window.__stuckLog.push({ vague: swarm.wave, garde: 'progression', etat });
  if (window.__stuckLog.length > 400) window.__stuckLog.shift();
};

/** X29 — L'ÉCRAN « CHOISIS UNE CARTE » EST-IL VRAIMENT VOISIBLE ? #draft-cards
 *  présent · ni lui ni son voile parent (#draft-overlay) display:none,
 *  visibility:hidden ou opacité < 0,1 · rect NON NUL et DANS la fenêtre. */
const abDraftVisible = () => {
  const el = document.querySelector('#draft-cards');
  if (!el) return false; // l'élément est ABSENT : rien à voir
  const ov = el.closest('#draft-overlay') || el.parentElement;
  for (const n of [el, ov]) { // LUI + son overlay parent
    const cs = getComputedStyle(n);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.1) return false;
  }
  if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return false;
  const r = el.getBoundingClientRect(); // taille nulle ou HORS FENÊTRE : invisible
  return r.width > 0 && r.height > 0
    && !(r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth);
};

/** X29 — RENDRE L'ÉCRAN DE CARTES VISIBLE : un display INLINE emporte sur
 *  `body[data-state="draft"] #draft-overlay { display:flex }` (style.css) —
 *  on l'ôte + retire les classes qui cachent, puis on FORCE display. */
const abDraftShow = () => {
  for (const [n, def] of [[document.querySelector('#draft-overlay'), 'flex'],
    [document.querySelector('#draft-cards'), '']]) {
    if (!n) continue;
    n.style.removeProperty('display'); // le display inline part : le CSS reprend la main
    n.classList.remove('hidden', 'gone'); // …et les classes qui cachent aussi
    if (getComputedStyle(n).display === 'none') n.style.display = def; // sinon : FORCÉ
    const cs = getComputedStyle(n);
    if (+cs.opacity < 0.1) n.style.removeProperty('opacity');
    if (cs.visibility === 'hidden') n.style.removeProperty('visibility');
  }
};
// X16o — LE JOURNAL DES VAGUES DU BANC : vague → durée de NETTOYAGE (s de jeu),
// mesurée AUX TRANSITIONS EXACTES (pas aux sondes : à ×100 la sonde SAUTE des
// vagues entières). La vague plafonnée y est comptée À SON PLAFOND. Lu par les
// bancs via la sonde (`wl`) — première mesure gagne (école fullrun X13a).
const benchWaveLog = {};
// X23 — LES MESURES DU JOUEUR PAR VAGUE : noT = « temps SANS ENNEMI TIRABLE à
// l'écran » (cible < 1 s en vague ordinaire — chevauchement ≤ 25 % + stream au
// fil des morts) et avgEn = ennemis MOYENS à l'écran (cible ≥ 10 dès la vague
// 5). Sonde `x23` du banc ; accumulés SEULEMENT en state playing.
const x23Stats = {};
let x23NoT = 0, x23EnSum = 0, x23Span = 0, x23LastBt = -1;
let aimLastX = null;    // T-bis : x de la cible au dernier tick (visée anticipée)
let aimVel = 0;         // T-bis : vitesse lissée de la cible (px/s)
// X9a-bis — LE PILOTE AUTOMATIQUE ET LA BOUCLE D'ENTRAÎNEMENT : en bench `aim`
// le pilote DÉPENSE l'or (l'amélioration la moins chère, en boucle), se place
// sous l'ennemi le plus PROCHE (fini le tir dans le vide) et RETENTE le boss
// après chaque vague de farm terminée s'il s'est renforcé depuis l'échec.
// `pilotFailAt` : total des niveaux d'ATELIER au moment du dernier échec —
// c'est LA mesure « improve-toi » du joueur (et du pilote).
let pilotFailAt = 0;    // niveaux d'atelier au dernier chrono de boss expiré
let pilotFarmHot = false; // (HUD) le bouton DÉFI clignote-t-il déjà ?
let bMaxEn = 0, bMaxSh = 0, bMaxPa = 0; // maxima mesurés (ennemis/tirs/particules)
let bMaxOr = 0;         // X10a : …et les ORBES (orbes vivantes + tirs EN FILE)
let bLineLives = 0;     // X10a : vies perdues À LA LIGNE (le banc les compte)
let bShl = 0;           // X16b : boucliers SAUTÉS à la ligne (le banc les compte)
let bOrbeRet = 0, bOrbeRec = 0; // X10a : orbes RENVOYÉES / REÇUES par la coque
let bBossHit = 0, bBossFace = 0; // X10a : impacts sur le BOSS / dont tirs DE FACE
let bDeaths = 0;        // &mortal : résurrections comptées (une vie rendue avant 0)
let benchDone = false;  // rapport déjà publié (console + F3)
// X14d — LE STAND DE TIR : l'horloge de mesure vit sur `benchT` (réinitialisée
// à chaque run) ; `standTd0` = le dégât CUMULÉ au fil du rodage (la mesure
// porte sur les STAND_S secondes qui suivent) ; `standRes` = le résultat.
let standTd0 = -1;      // dégât cumulé au début de la fenêtre (−1 : pas encore)
let standRes = null;    // { ship, build, cible, dps } — publié une fois (window.__standResult)
let benchObj0 = 0;      // X13f : objets dessinés à ~2 s de banc (la STABILITÉ se mesure)
let benchErr = null;    // &bench : la PREMIÈRE erreur de frame arrête le banc et part au rapport
let errCount = 0;       // R1.1 : frames cassées rattrapées par le filet (compteur F3)
// X9b — LE SAUT QUANTIQUE : `runNo` compte les runs ENCHAÎNÉES (le fullrun lit
// ce champ au probe pour comparer le mur de run 1 et de run 2) ; `runJumps`
// borne la simulation `prestige=N` du banc. Les DEUX vivent toute la session.
let runNo = 1;          // la run courante (1 = la première de la session)
let runJumps = 0;       // …les sauts déjà faits (bornes PRESTIGE_N)

// SAUT2a — LE CYCLE QUANTIQUE : le saut ne TERMINE PLUS la partie, il la fait
// CONTINUER. `cycleN` = le cycle EN COURS (1 — remis à 1 à chaque NOUVELLE
// partie ; swarm.wave reste la vague DANS le cycle, 1…60). `sautsRun` = les
// sauts faits DANS CETTE partie — chacun paie +50 % de dégâts automatiques
// (ship.upDmg *= 1.5 ** sautsRun — posé au lancement et REJOUÉ par recardAll).
// `sautForcePend` = la vague 60 du cycle EST NÉE (swarm.onWave) : l'écran
// OBLIGATOIRE s'ouvre dès que le jeu peut le montrer (syncHud). `sautForced` =
// l'écran du saut courant SANS « PAS ENCORE ».
let cycleN = 1;
let sautsRun = 0;
let sautForcePend = false;
let sautForced = false;
let sautAutoCycle = -1;  // REV-B : la vague 40 d'un cycle OUVRE l'offre de saut automatiquement — UNE fois par cycle

// ——— SAUT2b : LES SINGULARITÉS — le bonus TRÈS PUISSANT de chaque saut ——————
// CHAQUE SAUT ouvre un écran de choix (sautGo → window.__openSingularite) : le
// MÊME style que l'écran de cartes UI4 (mêmes #draft-overlay et .pick-row, mêmes
// gestes ← → + Espace — l'état 'draft' fige le monde). 3 SINGULARITÉS sont tirées
// au hasard parmi celles ENCORE DISPONIBLES : les « UNE FOIS » prises SORTENT du
// tirage, les CUMULABLES restent au pool — l'écran porte TOUJOURS 3 lignes. Le
// choix vit dans `singuRun` (objet de partie — remis à zéro en nouvelle partie)
// et part avec la stats de la run (`singularites`). Les effets « une fois » se
// LISENT EN DIRECT (singuP) ; les INSTANTANÉS se posent à la prise ; `multi` est
// REJOUÉ par recardAll (mutation absolue, comme les sauts).
const SINGUS = [
  { id: 'jumeau', name: 'VAISSEAU JUMEAU', once: true,
    txt: `Un double translucide du vaisseau vole en miroir horizontal (x' = W − x) et tire LES MÊMES tirs — mêmes dégâts. Il ne prend PAS de coups.` },
  { id: 'echo', name: 'ÉCHO TEMPOREL', once: true,
    txt: `Chaque tir du vaisseau est REJOUÉ 0,3 s plus tard depuis la MÊME position.` },
  { id: 'ultime', name: 'DOUBLE ULTIME', once: true,
    txt: `La jauge d'ultime se remplit 2× plus vite — et l'ultime se déclenche une SECONDE fois 1 s après la première.` },
  { id: 'coeur', name: `CŒUR D'ÉTOILE`, once: false,
    txt: `+2 VIES maximum, SOIN COMPLET. Une fois par vague, un coup qui aurait coûté une vie est ANNULÉ (flash doré).` },
  { id: 'deferlante', name: `DÉFERLANTE D'OUVERTURE`, once: true,
    txt: `Les 15 premières secondes de CHAQUE vague sont en DÉFERLANTE.` },
  { id: 'trounoir', name: 'TROU NOIR', once: true,
    txt: `Toutes les 10 s, un TROU NOIR de 2 s naît là où la horde est LA PLUS DENSE : il attire les ennemis, leur fait des dégâts (l'équivalent d'un tir 5× par seconde) et efface les tirs ennemis (120 px).` },
  { id: 'forge', name: 'FORGE COSMIQUE', once: false,
    txt: `Toutes les cartes TENUES montent d'UNE RARETÉ (C → R → E — comme la forge, sans écran).` },
  { id: 'multi', name: 'MULTIPLICATEUR COSMIQUE', once: false,
    txt: `×2 DÉGÂTS permanents (cumulable — ×4, ×8…).` },
];
let singuRun = { n: {} };   // les PRISES DE LA partie — remises à zéro en nouvelle partie
let singuOpen = false;      // l'écran de SINGULARITÉ est OUVERT (état 'draft')
const singuP = (id) => (singuRun.n[id] | 0); // le nombre de prises TENUES d'une Singularité
const ultFF = () => (singuP('ultime') ? 2 : 1); // SAUT2b DOUBLE ULTIME : la jauge ×2

let lifeCapB = 0;           // SAUT2b CŒUR : les +2 VIES MAX (plafond lu par addLife et SOIN)
let singuCoeurW = true;     // CŒUR : l'annulation est prête — RE-ARMÉE à chaque vague
let singuWaveSeen = -1;     // la vague vue par les horloges de SINGULARITÉ
let singuUltRe = -1;        // DOUBLE ULTIME : l'horloge du SECOND déclenchement (−1 = inactif)
const SINGU_ULT_RE = 1;     // …le second déclenchement 1 s après le premier
const SINGU_DEF_S = 15;     // DÉFERLANTE D'OUVERTURE : les 15 premières s de chaque vague
const TR_EVERY = 10;        // TROU NOIR : une naissance toutes les 10 s
const TR_DUR = 2;           // …2 s pleines
const BH_R = 150;           // …le rayon d'ATTRACTION et de morsure
const BH_ERASE = 120;       // …le rayon qui EFFACE les tirs ennemis
const TR_PULL = 130;        // px/s vers le centre — assez MUE pour se voir
const TR_BITE = 5;          // × les dégâts d'un tir PAR SECONDE
const BH_BITE = 0.25;       // les morsures tombent par ticks de 0,25 s (pas par frame)
let trT = TR_EVERY;         // l'horloge du prochain trou noir
let trOn = 0, trX = 0, trY = 0; // sa VIE (2 s) et SON CENTRE
let bhBiteT = 0;            // l'accumulation des morsures
const SINGU_ECHO_D = 0.3;   // ÉCHO TEMPOREL : le retard du REPASSE (s)
// Les salves EN ATTENTE de leur repasse — slots PRÉ-ALLOUÉS en anneau (zéro
// allocation par tir, école des pools) : réécrits à chaque salve, relus au tick.
const ECHO_RING = Array.from({ length: 64 }, () => ({ t: -1, x: 0, y: 0, vx: 0, vy: 0, dmg: 1, color: '#aefcf6', w: 6, h: 14 }));
let echoRingI = 0;

// ——— X13e « LIBERTÉ DE MOUVEMENT ET ZONES » : les tables du juge de jeu —————
// TOUT est data-driven et LU ICI (les zones ne vivent dans aucun fichier de
// boss : le MONOLITHE pousse sa bande, l'HYDRE ses murs — main.js arbitre).
//
// ZONE_BOSS : chaque modèle creuse SON territoire. CUIRASSÉ RAYON TRACTEUR
// n'existe pas dans BOSS_TYPES (la table n'a que le trio + l'Architecte) ;
// CHIMÈRE et MATRIARCHA ne creusent RIEN — leur signature EST le duel.
// BX4 : l'ARCHITECTE non plus — IL CONSTRUIT SA SALLE (les murs tracés côté
// boss.js, solides pour tous les tirs). Sa chaîne X5b (ZONE_BOSS 'chaîne' +
// ARCH_CHAIN) est MORTE : une salle par boss, pas de contrainte prêtée.
const ZONE_BOSS = {
  monolith:    'piston',                  // plafond de gravité ≤ 45 % H (bande striée)
  tisserand:   'toile',                   // la soie coupe l'écran en cellules (X11A.tiss)
  // ZON2 : eclipse ('ombre') et prisme ('miroir') sont MORTS — vestiges figés,
  // plus d'arène pour l'un comme pour l'autre.
};
const PISTON = {                            // LE MONOLITHE PISTON :
  maxF: 0.45, down: 13,                    // la bande ne dépasse JAMAIS 45 % de H ; descente px/s
  genF: 0.28, genR: 19,                    // …les DEUX générateurs (fraction de W ; rayon)
  pushF: 0.08, cd: 0.9,                    // chaque générateur frappe la bande de 8 % d'elle ;
                                           // …le contact coque × plafond se paie toutes les cd s
};

const MONO_MIN_H = 120;                    // MONO1 : le mur ne descend JAMAIS sous ce px — UNE seule
                                           // mécanique à lire (les runes), la bande reste une face lisible.
const ZONES = {                             // LES ZONES DE RÉCOMPENSE (vagues ET boss) :
  surchR: 140, surchD: 1.5,                // SURCHAUFFE — à moins de 140 px d'un ennemi, les tirs mordent ×1,5
  repliF: 0.9,                            // REPLI — le dixième BAS : calme, mais PAS de mana
  pushK: 40, invK: 0.6,                   // contact coque × coque : recul de 40 px + 0,6 s d'invuln
};
const MOD_VAGUE = [                        // LES MODIFICATEURS DE VAGUE (dès la 10, une
  { id: 'brouillard', name: 'BROUILLARD' },   // vague sur quatre — JAMAIS un palier boss) :
  { id: 'vent', name: 'VENT' },                // la bannière les ANNONCE (« VAGUE 23 — BROUILLARD »)
  { id: 'sol', name: 'SOL ÉLECTRIFIÉ' },      // (O1 : l'or est mort — ils ne changent que LES RÈGLES)
];
const EVT_VAGUE = [                        // F2 — LES VAGUES ÉVÉNEMENTS : dès la 6, UNE
  { id: 'ruee', name: 'RUÉE',              // vague sur quatre — une table FIXE de 5 règles
    desc: "Ennemis rapides et fragiles — ils lâchent des capsules", rw: '2 capsules garanties + 15 % de jauge' }, // O1 : l'ex-RUÉE D'OR (or ×3) — id `ruee` GARDÉ
  { id: 'blackout', name: 'BLACK-OUT',     // qui CHANGENT les règles et rapportent plus
    desc: "Les lumières s'éteignent — fie-toi à ton halo", rw: 'jauge d\'ultime pleine' }, // O1 : l'or ×2 est mort
  { id: 'essaim', name: 'ESSAIM GÉANT',
    desc: "150 nuées — une étincelle suffit", rw: '2 capsules garanties à la fin' },
  { id: 'prime', name: 'CHASSE À LA PRIME',
    desc: "Abats la cible dorée avant qu'elle s'échappe", rw: 'Carte ≥ RARE + jauge d\'ultime pleine' }, // O1 : les « 200 × vague en or » sont morts
  { id: 'surcharge', name: 'SURCHARGE',
    desc: "Ton ultime se recharge trois fois plus vite — eux aussi ont du répondant", rw: '+1 relance (plafond relevé à 4)' },
];
/* H1 — BLACK-OUT QUITTE LE TIRAGE (« je n'aime pas le niveau dans le noir ») :
 *  son CODE reste intact (règles de spawn, voile, or ×2 — tout vit plus bas) et
 *  &event=blackout (banc) le FORCE toujours via EVT_BY_ID. IL RESTE 4
 *  ÉVÉNEMENTS AU TIRAGE ; la table d'origine n'est pas amputée. */
const EVT_TIRAGE = EVT_VAGUE.filter((x) => x.id !== 'blackout');
const EVT_BY_ID = Object.fromEntries(EVT_VAGUE.map((x) => [x.id, x])); // l'index de &event=<id> (banc)
/** TABLE FIXE — aucun dé : la même vague porte TOUJOURS le même modificateur.
 *  `nrm` = l'index de la vague MOINS ses vagues de palier : `nrm % 4 === 2`
 *  en fait UNE sur quatre, et l'index nomme la rotation (la vague 23 est
 *  BROUILLARD — l'exemple de la spec se lit dans le jeu). */
function modOfWave(w) {
  if (w < 10 || w % BOSS_EVERY === 0 || w % FINAL_WAVE === 0) return null;
  const nrm = w - Math.floor(w / BOSS_EVERY) - Math.floor(w / FINAL_WAVE);
  return nrm % 4 === 2 ? MOD_VAGUE[Math.floor(w / 7) % MOD_VAGUE.length] : null;
}

/** F2 — LA PORTE DES VAGUES ÉVÉNEMENTS : dès la vague 6, UNE sur quatre
 *  (`nrm % 4 === 0` — LE MÊME calcul `nrm` que modOfWave), JAMAIS un palier
 *  boss, JAMAIS une vague qui porte déjà un modificateur de terrain (la garde
 *  `!modVague` vit dans swarm.onWave, au lieu où les deux se posent). LE tirage
 *  au hasard — sans répéter le précédent — vit dans swarm.onWave ; `&event=<id>`
 *  (banc) le FORCE sur la prochaine vague normale, même avant la vague 6. */
function evtGate(w) {
  if (w < 6 || w % BOSS_EVERY === 0 || w % FINAL_WAVE === 0) return false;
  const nrm = w - Math.floor(w / BOSS_EVERY) - Math.floor(w / FINAL_WAVE);
  return nrm % 4 === 0;
}
// L'ÉTAT VIVANT des zones — scalaires et objets FIXES (zéro allocation) :
let modVague = null;     // le modificateur de la vague courante (null = vague nue)
let evtVague = null;     // F2 : l'ÉVÉNEMENT de la vague courante (null = vague nue) — posé AU MÊME ENDROIT que modVague, remis à null en fin de vague
let lastEvtId = '';      // F2 : l'anti-répétition — le DERNIER événement tiré
let evRN = 0;            // F2 : les événements RÉUSSIS de la run (sonde __probe `evr`)
let evtForce = EVT_FORCE_RAW; // F2 : &event=<id> (banc) — la prochaine vague normale portera CET événement
let primePend = 0;       // F2 PRIME : secondes avant la naissance de la cible dorée (3 au début de sa vague)
let prime = null;        // F2 PRIME : l'élite dorée en vol (null = aucune) — sonde __probe `prm`
let primeCardPend = false; // F2 PRIME : la prochaine offre de carte est au minimum RARE
const PRIME_WAIT = 3;    // s : la prime naît 3 s APRÈS le début de sa vague
const PRIME_T = 20;      // s : elle S'ÉCHAPPE par le haut au bout de 20 (compte à rebours sous ses pieds)
let ventDir = 1;         // VENT : la direction du souffle (±1 — tirée à chaque vague)
let veilLeft = true;     // BROUILLARD : le voile couvre-t-il la moitié GAUCHE ?
let zoneClk = 0;         // l'horloge des zones (piston, feu du couloir…) — vit toute la run
let zoneSur = false;     // SURCHAUFFE : un ennemi vit à moins de surchR (dégâts ×1,5)
let zoneKind = null;     // la zone ZONE_BOSS ACTIVE (null = vague nue)
let pistonH = 60;        // px : la bande-piston COURANTE (elle descend, les générateurs la repoussent)
let pistonCd = 0;        // s : le contact plafond se paie toutes les PISTON.cd
let monoHint = false;    // MONO1 : le conseil « Tire sur les runes allumées… » est UNIQUE par run
let archWallHint = false; // BOSS1 : l'annonce des murs SOLIDES pour le vaisseau est UNIQUE par run
let hydCabAnn = false;    // HYDm : « Frappe le cœur quand l'Hydre se cabre » est UNIQUE par partie
let hydBiteAnn = false;   // HYD3b : l'aide des MORDURES est UNIQUE par partie
let hydCabArmed = false;  // HYD4a : la fenêtre « CŒUR EXPOSÉ ×3 ! » du cabrage COURANT est ARMÉE (openState = 2 la déclenche)
let prAlignAnn = false;   // PRI1a : l'aide du CŒUR EXPOSÉ (Prisme) est UNIQUE par partie
let eclOpenAnn = false;   // ECL1 : « Frappe le cœur pendant l'éclipse » est UNIQUE par partie
let matGoldAnn = false;   // MATm : « Casse l'œuf doré pour l'exposer » est UNIQUE par partie
let tissNodeAnn = false;  // TISM : « Coupe les 3 nœuds pour le faire tomber » est UNIQUE par partie
let hydBossB = null;      // HYD3b : le boss Hydre COURANT (les traceurs suivent SA vie)
let hydBitN = 0;          // HYD3b : le NOMBRE de têtes tracées (garde du redimensionnement)
const hydPrevOn = [];     // HYD3b : l'état `on` de chaque gueule à la frame d'avant
const hydHitDone = [];    // HYD3b : la morsure A MORDU — drapeau PAR tête (une seule fois)
const hydNear = [];       // HYD3b : le vaisseau était à moins de 60 px AU CLAQUEMENT
const hydSaiDone = [];    // HYDm : la gueule A SAISI le vaisseau — drapeau PAR tête (UNE prise par morsure)
const hydStunLbl = [];    // HYD10 : « TÊTE ÉTOURDIE » DÉJÀ affiché pour cette tête — drapeau PAR tête (UN label par étourdissement ; retombé quand stunT atteint zéro)
const HYD_SAI_M = 30;     // px : la MARGE du frôlement qui SAISIT (l'école des zones de boss.js : rr + 30)
const tissGraze = [];     // TIS0 : le fil A ÉTÉ FRÔLÉ — drapeau PAR fil (UNE prise par passage : retombé à la sortie de sa bande)
let tissBossB = null;     // TIS0 : le Tisserand COURANT (les drapeaux repartent NU au prochain métier)
const GEL_MS = 120;        // BOSS1 : au-delà de cet intervalle RÉEL entre deux images, c'est un GEL
const GELS_MAX = 50;       // BOSS1 : borne du tableau (la sonde n'expose que les 10 derniers)
const gels = [];           // BOSS1 : ENREGISTREUR DE GELS — mesuré CHEZ LE JOUEUR (beacon pagehide inclus)
let solT = 0;            // s : l'horloge de balayage du SOL ÉLECTRIFIÉ
let solY = H + 60;       // px : la hauteur COURANTE de la bande du sol (lue par le dessin)
let solCd = 0;           // s : le contact du sol se paie toutes les 1,2 s


// Résolution logique 600×800 (portrait) ; le backing store suit le devicePixelRatio.
// ——— QUALITÉ ADAPTATIVE SANS YO-YO (A3+A-bis) : elle juge le TEMPS DE TRAVAIL
// de chaque frame (performance.now() autour de update+draw), PAS l'intervalle
// entre deux frames — sur un appareil plafonné à 30 Hz l'intervalle vaut
// 33 ms même quand le jeu ne fait presque rien (d'où la descente intempestive
// vers Q2). Décision sur le p90 du TRAVAIL des 120 dernières mesures :
// > 12 ms → on descend un cran ; < 6 ms (menus seulement) → on remonte.
// Le p90 n'est calculé QU'À LA DÉCISION (cache `qStats`, lu par F3) ; les
// mesures de l'onglet masqué sont ignorées. Descente = budget particules tout
// de suite, DPR à la prochaine transition (redimensionner en plein jeu est un
// micro-freeze). Sauvegarde : seulement après ≥ 3 décisions consécutives dans
// le même sens, et uniquement au game over.
const DPR_STEPS = [2, 1.5, 1];       // paliers de résolution par niveau
const PART_BUDGETS = [300, 150, 75]; // budget de particules par niveau
const WORK_HOT = 12;                 // p90 du travail (ms) au-delà duquel on allège
const WORK_COOL = 6;                 // … et en dessous, on peut remonter (menus)
const Q_RING = 120;                  // fenêtre de mesure (frames)
const qScratch = new Float32Array(Q_RING); // tri du p90 : zéro allocation
const qStats = { rawAvg: 0, rawWorst: 0, wAvg: 0, wP90: -1, wWorst: 0 }; // cache F3/bench
let qLevel = loadQuality();          // 0 plein · 1 allégé · 2 très allégé
let qTick = 0;                       // frame depuis la dernière décision
let qDownStreak = 0, qUpStreak = 0;  // décisions consécutives dans le même sens
let qPending = false;                // DPR en attente d'une transition (pas un 'playing')
let dpr = 1;
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, DPR_STEPS[qLevel]);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  // X10a : la HAUR du HUD vit dans une variable CSS (--hud-h) — la colonne
  // droite des panneaux se cale SOUS elle (style.css @media ≥ 1000 px).
  const hudH = document.getElementById('hud')?.offsetHeight;
  if (hudH) document.documentElement.style.setProperty('--hud-h', `${hudH}px`);
  measureHudRects(); // HUD3 : les rectangles des 4 cases suivent LA TAILLE D'AFFICHAGE du canvas
}
// Redimensionnement de fenêtre : debouncé 200 ms — un drag de fenêtre ne
// recalcule la backing store qu'UNE fois, quand le geste est terminé.
let rsTimer = 0;
window.addEventListener('resize', () => { clearTimeout(rsTimer); rsTimer = setTimeout(() => { resize(); measureBand(); }, 200); }); // X13b : la zone de texte suit l'écran
// WID1 — LE RATIO RÉEL du terrain (W / H) vit dans UNE variable CSS posée AU
// DÉMARRAGE : le cadre du terrain (--shellw) et l'aspect-ratio du canvas
// suivent LA LARGEUR RÉGLÉE au lieu d'un 3:4 en dur. La hauteur reste « toute
// la hauteur disponible » (HUD2) ; les cases du HUD superposé vivent dans les
// coins de #stage — elles suivent seules.
document.documentElement.style.setProperty('--ratio', String(W / H));
resize();

/**
 * Remplit `qStats` : stats de l'INTERVALLE (FPS réel affiché par F3) et du
 * TRAVAIL (moyenne, p90 trié UNE fois, pire). Les > 250 ms (GC profond,
 * changement d'onglet) sont ignorés du p90. Appelé par la décision de qualité
 * (et par le rapport BENCH) — jamais par frame.
 */
function computeQStats() {
  let rs = 0, rw = 0, ws = 0, ww = 0, wn = 0;
  for (let i = 0; i < dbg.n; i++) {
    const m = dbg.ms[i];   // intervalle brut (FPS réel)
    const w = dbg.work[i]; // temps de travail
    rs += m; rw = Math.max(rw, m);
    ws += w; ww = Math.max(ww, w);
    if (w <= 250) qScratch[wn++] = w; // le p90 ne juge pas les accidents
  }
  const n = dbg.n || 1;
  qStats.rawAvg = rs / n;
  qStats.rawWorst = rw;
  qStats.wAvg = ws / n;
  qStats.wWorst = ww;
  if (wn >= 30) { // pas assez de mesures propres : p90 reste à -1 (« -- »)
    qScratch.subarray(0, wn).sort(); // tri numérique typed-array en place
    qStats.wP90 = qScratch[Math.min(wn - 1, Math.floor(wn * 0.9))];
  } else qStats.wP90 = -1;
}

/** Descente (possible en jeu) ou montée (menus uniquement) d'un cran. */
function qualityDecision() {
  computeQStats(); // UNE fois par décision — le cache alimente aussi F3
  if (qStats.wP90 < 0) return; // pas encore assez de travail propre mesuré
  const maxLv = DPR_STEPS.length - 1;
  if (qStats.wP90 > WORK_HOT && qLevel < maxLv) {
    qLevel++; setQLevel();
    qDownStreak++; qUpStreak = 0; // sauvegardé seulement après 3 coups de suite
  } else if (qStats.wP90 < WORK_COOL && qLevel > 0 && state !== 'playing') {
    qLevel--; setQLevel(); // remonter débloque un Q2 mémorisé trop tôt (yo-yo mort)
    qUpStreak++; qDownStreak = 0;
  } else {
    qDownStreak = qUpStreak = 0; // décision neutre : la série recommence à zéro
  }
}

/** Applique un niveau : budget particules tout de suite, DPR à la prochaine transition. */
function setQLevel() {
  particles.setBudget(PART_BUDGETS[qLevel]);
  if (state === 'playing') qPending = true; // la DPR patientera une transition
  else resize();
}

// Fond en dégradé (caché une fois pour toutes).
const bgGradient = ctx.createLinearGradient(0, 0, 0, H);
bgGradient.addColorStop(0, '#0b1020');
bgGradient.addColorStop(1, '#141c3d');

// ——— Entrées
const keys = new Set(); // e.code (physique) → AZERTY QZSD / QWERTY WASD marchent tous les deux
// X23c : le suivi de pointeur écoute WINDOW et BORNE la position à l'aire —
// `in` ne se met plus jamais à false (l'immobilisation X13b est MORTE) ; le
// vaisseau va au bord le plus proche et glisse le long quand le curseur sort.
const pointer = { x: W / 2, y: H * 0.75, active: false, in: true };
let fireHeld = false;    // X14a1 : LA GÂCHETTE EST ENFONCÉE — clic GAUCHE maintenu,
                         // Espace (clavier) ou doigt posé (tablette). LE BANC la pose
                         // aussi : son pilote tire EN PERMANENT (mesures justes).
let tapT = -1e3;         // X21 : l'heure du DERNIER appui — deux appuis serrés…
const TAP_MS = 350;      // …= DOUBLE TAP → L'ULTIME du vaisseau (jauge pleine uniquement).

function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}

// X23c — LA SOURIS MANDATE PARTOUT : le point converti est BORNÉ aux limites de
// l'aire de jeu. Curseur hors de l'aire → le vaisseau va au point du BORD le
// plus proche et GLISSE le long du bord avec le curseur (fin de la stagnation).
function toGameClamped(e) {
  const p = toGame(e);
  return { x: Math.max(0, Math.min(W, p.x)), y: Math.max(0, Math.min(H, p.y)) };
}

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  keys.add(e.code);

  // M : coupure du son, partout et toujours (mémorisée dans le navigateur).
  if (e.code === 'KeyM') {
    const m = toggleMuted();
    soundBtn.classList.toggle('muted', m);
    if (!m) play('ui'); // bip de confirmation quand le son revient
    return;
  }

  // X23 : E — APPELER L'ESCADRILLE (jauge pleine) · X23b : le bouton « ✈ » est
  // ROND, en BAS À DROITE de l'aire (anneau de charge — la jauge se lit dessus) ;
  // la touche E, elle, N'A PAS CHANGÉ.
  if (e.code === 'KeyE') { callRaid(); return; }

  // X14a1 : Q (pouvoir actif de la classe) et MAJ (esquive) SONT RETIRÉS —
  // l'action propre de chaque vaisseau vivra dans le GESTE du clic GAUCHE
  // (appui / maintien / relâchement — X14a2/X14a3). Le clic ne tire QUE.

  // X10c : 1-2-3-4 — LES COMPÉTENCES À MANA (la jauge se remplit seule ;
  // la recharge SE VOIT dans le panneau ATELIER). Un appui = un lancement.
  if (e.code in SKILL_KEYS && state === 'playing') { trySkill(SKILL_KEYS[e.code]); renderAtelier(true); return; }

  // F3 (ou `) : affiche/cache l'overlay de mesure. preventDefault car
  // certains navigateurs accrochent F3 à leur propre fonction (recherche…).
  if (e.code === 'F3' || e.code === 'Backquote') {
    e.preventDefault();
    dbg.on = !dbg.on;
    return;
  }

  // TAB : l'écran BUILD — le monde se fige le temps de lire son build (R3b).
  if (e.code === 'Tab') {
    e.preventDefault();
    if (state === 'playing') openBuild();
    else if (state === 'build') closeBuild();
    return;
  }

  // Sur l'écran-titre, ← → (ou A/D) parcourent le choix du vaisseau.
  if (state === 'title') {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') cycleShip(-1);
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') cycleShip(1);
  } else if (state === 'draft') {
    // Le draft se pilote comme les améliorations : viser, valider, c'est tout.
    // X10a : plus de mode « REMPLACER ? » (les emplacements par couleur sont
    // annulés) — Espace/Entrée prennent LA carte visée, direct.
    if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowUp' || e.code === 'KeyW') cycleDraft(-1);
    else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'ArrowDown' || e.code === 'KeyS') cycleDraft(1);
    else if (e.code === 'Space' || e.code === 'Enter') takeDraftRow(draftSel);
    else if (e.code === 'KeyR') doReroll();               // F1 : relancer les 3 cartes
    else if (e.code === 'KeyB') doBan(draftSel);          // F1 : bannir la carte visée
    else if (e.code === 'Escape') togglePause(); // U2b §5 : ÉCHAP ouvre la PAUSE — la reprise REND le DRAFT
  } else if (state === 'build') {
    if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') closeBuild();
  } else if (state === 'hangar') {
    if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') closeHangar();
  } else if (state === 'atelier') {
    // X9a : l'ATELIER en surcouche (petit écran) — ÉCHAP ou Espace repart.
    if (e.code === 'Escape' || e.code === 'Space') closeAtelier();
  } else if ((state === 'title' || state === 'gameover') && e.code === 'Space') {
    startOrRestart();
  } else if (state === 'saut' && (e.code === 'Space' || e.code === 'Enter')) {
    sautGo(); // X12a : ESPACE/ENTRÉE = SAUTER (paie les ◆ et relance la course)
  } else if (state === 'saut' && e.code === 'KeyH') {
    openArb(); // ARB2 : H = l'ARBRE DU VAISSEAU CHOISI (maquette d1-arbre) — avant de repartir
  } else if (state === 'playing' && e.code === 'Space') {
    fireHeld = true; // X14a1 : ESPACE MAINTENU = TIR (le clic gauche, au clavier)
    if (breathT > 0) endBreath(); // X9d : …et pendant la respiration, il la PASSE
  } else if (state === 'pause' && (e.code === 'Space' || e.code === 'Enter')) {
    togglePause(); // X14a1 : la PAUSE se REPREND au clavier — le clic DROIT la pose
  } else if (state === 'playing' && e.code === 'Escape') {
    togglePause(); // U2b §5 : ÉCHAP OUVRE la PAUSE (comme avant U1 — il ne l'avait plus)
  } else if (state === 'playing' && (e.code === 'KeyF' || e.code === 'KeyB')) {
    faceBoss(); // X9a : en vague de FARM, F OU B = « ⚔ AFFRONTER LE BOSS »
  }
});
window.addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'Space') fireHeld = false; });

// X23c — LE SUIVI ÉCOUTE `pointermove` SUR WINDOW (pas seulement le canvas) :
// le vaisseau suit la souris PARTOUT dans la fenêtre ; position BORNÉE au bord
// le plus proche → glissement le long du bord, plus d'IMMOBILISATION (le
// pointerleave X13b est MORT ; `pointer.in` ne redevient jamais false).
window.addEventListener('pointermove', (e) => {
  const p = toGameClamped(e);
  pointer.x = p.x; pointer.y = p.y; pointer.active = true; pointer.in = true;
});
canvas.addEventListener('pointerdown', (e) => {
  const p = toGameClamped(e);
  pointer.x = p.x; pointer.y = p.y; pointer.in = true;
  // X14a1 : LE CLIC GAUCHE (ou le doigt posé) MAINTENU = TIR — RIEN D'AUTRE.
  // Le clic droit ne pose pas la gâchette (il met en PAUSE, plus bas).
  if (e.button === 0) {
    fireHeld = true; pointer.active = true;
    try { canvas.setPointerCapture(e.pointerId); } catch { } // X23c : RIEN NE SE PERD pendant le maintien
    if (treeFx.k_ordre) ordSet(pointer.x, pointer.y); // ARB5 ORDRE DE MISSION (Coordination III) : le clic POSE la cible des drones
  }
  // S2 — LE DOUBLE TAP / double clic N'IMPORTE OÙ sur l'aire de jeu =
  // L'ULTIME du vaisseau (jauge pleine uniquement) — pas de nouveau bouton à viser.
  const tNow = performance.now();
  if (tNow - tapT < TAP_MS) { // S2 : DOUBLE CLIC / DOUBLE TAP = L'ULTIME SEUL part
    dblAll();
    // ARB7 ARTIFICIER (spécialité DÉMOLISSEUR) : le MÊME double clic fait
    // DÉTONER TOUS les obus POSÉS ENSEMBLE — « explosent quand tu double-cliques ».
    if (e.button === 0 && runSpe === 'artificier' && state === 'playing') detonateObus();
  }
  tapT = tNow;
  if (state === 'title' || state === 'gameover') startOrRestart();
  else if (state === 'saut') { /* X12a : l'écran se lit — SAUTER / PAS ENCORE choisissent */ }
});
window.addEventListener('pointerup', (e) => { // X23c : relâcher N'IMPORTE OÙ coupe le tir
  if (e.button === 0) fireHeld = false;
  try { if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId); } catch { }
});
window.addEventListener('blur', () => { fireHeld = false; keys.clear(); }); // X14a1 : le focus quitte la page — la gâchette LÂCHE · REV-B : et les TOUCHES aussi (sinon une touche tenue pendant l'Alt-Tab reste « enfoncée » — le vaisseau dérive au retour)
// X14a1 : LE CLIC DROIT EST LA PAUSE — sans viser le bouton, AU-DESSUS de
// l'aire (window). U2b §5 : il marche AUSSI depuis le DRAFT (symétrique
// d'ÉCHAP) ; en PAUSE, l'overlay couvre le canvas — c'est LUI qui porte la
// reprise au 2ᵉ clic droit. Les autres écrans gardent leur menu UA.
window.addEventListener('contextmenu', (e) => {
  if (state !== 'playing' && state !== 'pause' && state !== 'draft') return;
  e.preventDefault(); togglePause();
});

// Boutons : JOUER / REJOUER, HANGAR, retour hangar, et le son dans le HUD.
// X9a : plus d'écran VICTOIRE — JOUER relance toujours une run (la précédente
// n'a pas « fini » : elle a continué jusqu'à la mort).
playBtn.addEventListener('click', () => startOrRestart());
// S5 : DEUX ÉCRANS ENTRE LES PARTIES — VAISSEAUX (acheter + maîtrise + pactes)
// et ARBRE ✧ (arbre + rangées Reliques/Hangar). Le CHANTIER NAVAL est mort.
pactGerer.addEventListener('click', () => openHangar('vaisseaux')); // UI4b §1 : la carte PACTES renvoie vers l'écran existant des pactes
arbreBtn.addEventListener('click', () => openArb()); // ARB2 : « ARBRE » — l'écran DU VAISSEAU CHOISI (titre ET game over)
backBtn.addEventListener('click', () => closeHangar());
soundBtn.addEventListener('click', () => {
  const m = toggleMuted();
  soundBtn.classList.toggle('muted', m);
  if (!m) play('ui');
});
soundBtn.classList.toggle('muted', isMuted()); // l'état du son survit aux rechargements

// X10e : LE VOLUME DE LA MUSIQUE — réglable séparément des effets dans la
// PAUSE ; mémorisé (storage.js). Le slider peint l'état au chargement.
const musicVolEl = document.querySelector('#music-vol');
const musicVolNEl = document.querySelector('#music-vol-n');
function paintMusicVol() {
  const v = Math.round(getMusicVol() * 100);
  musicVolEl.value = v;
  musicVolNEl.textContent = `${v} %`;
}
musicVolEl.addEventListener('input', () => {
  setMusicVol(musicVolEl.value / 100); // curve perceptuelle dans audio.js
  musicVolNEl.textContent = `${musicVolEl.value} %`;
});
paintMusicVol();

// U2 §3 — LE VOLUME DES EFFETS À CÔTÉ DE LA MUSIQUE : même geste, même
// mémoire (storage.js), même langage que l'ère dans la pause.
const sfxVolEl = document.querySelector('#sfx-vol');
const sfxVolNEl = document.querySelector('#sfx-vol-n');
function paintSfxVol() {
  const v = Math.round(getSfxVol() * 100);
  sfxVolEl.value = v;
  sfxVolNEl.textContent = `${v} %`;
}
sfxVolEl.addEventListener('input', () => {
  setSfxVol(sfxVolEl.value / 100);
  sfxVolNEl.textContent = `${sfxVolEl.value} %`;
});
paintSfxVol();

// U2 §3 — REPRENDRE et QUITTER : les mêmes portes que toujours (le clic
// droit reprend la vague ; quitter ouvre le titre sans passer par la mort).
document.querySelector('#pause-resume').addEventListener('click', () => togglePause());
document.querySelector('#pause-quit').addEventListener('click', () => {
  if (state === 'playing' || state === 'pause') { dbSend('abandon'); ereReset(); setState('title'); showMenu(); x19Apply(0, false); } // DB1 : QUITTER = ABANDON
  play('ui');
});

// ——— X10A LA PAUSE : le monde se GÈLE — et c'est tout. Le gate d'update
// (`state !== 'playing'`) arrête vagues, horloges et collisions d'un coup ;
// le HUD RESTE visible (style.css) et l'overlay dit pourquoi on est arrêté.
// Auto-pause : l'onglet passe CACHÉ → la run attend (jamais de vague jouée
// dans le vide — sauf au banc, qui mesuraît un fantôme).
const pauseBtn = document.querySelector('#pause-btn'); // X14a1 : LE SEUL bouton de pause (le ⏸ du bas à gauche est mort)
const pauseGestEl = document.querySelector('#pause-gest'); // X15a : LE geste du vaisseau choisi, DANS la pause
let pauseFrom = 'playing'; // U2b §5 : d'OÙ vient la PAUSE — le DRAFT compris ; la reprise Y REND la main
function togglePause() {
  if (state === 'playing' || state === 'draft') { pauseFrom = state; setState('pause'); play('ui'); fillPauseGest();
    renderAtelier(true); // U2c : la forge en pause (compétences + équipement) affiche SES niveaux du jour
  }
  else if (state === 'pause') { setState(pauseFrom); play('ui');
    if (pauseFrom === 'title') showMenu(); } // U3b : REPRENDRE depuis le titre REND LE TITRE (showMenu est hoisté)
  musicPaused(state === 'pause'); // X13f : la PAUSE FILTRE les aigus (600 Hz)…
  btnLabel(pauseBtn, state === 'pause' ? '►' : 'II'); // le bouton DIT l'état (X16b : les calques suivent)
}
// X15a : LA PAUSE EST L'ÉCRAN QUI APPREND LES COMMANDES — dont LE geste du
// vaisseau CHOISI, en UNE phrase propre (table VAISSEAUX, data-driven).
function fillPauseGest() {
  const v = curShip();
  pauseGestEl.textContent = ` — ${v.gesture.short ?? v.gesture.desc}`;
}
pauseBtn.addEventListener('click', togglePause);

// PAU1 — le lien BUILD du menu Pause ouvre l'écran Build figé ; « REPRENDRE — TAB » le referme SUR la pause.
document.querySelector('#pause-build').addEventListener('click', () => openBuild('pause'));

// U3b — OPTIONS AU TITRE : le bouton du PANNEAU DROIT (mode menu) ouvre la
// PAUSE — LE seul endroit où vivent les options (X12a). pauseFrom = 'title'
// pour que REPRENDRE REND LE TITRE (showMenu), pas une partie fantôme.
const optionsBtn = document.querySelector('#options-btn'); // U3b : bande droite, mode menu
if (optionsBtn) optionsBtn.addEventListener('click', () => {
  if (state !== 'title') return; // en jeu : la PAUSE a déjà sa touche et son bouton
  pauseFrom = 'title';
  overlay.classList.add('hidden'); // la pause prend LA PLACE du voile-titre
  setState('pause'); play('ui'); fillPauseGest(); renderAtelier(true);
});

// X14a1 : L'ESQUIVE EST MORTE (clic, Maj, double-tap — toute la ruée X13b).
// Le clic GAUCHE ne fait que TIRER (fireHeld, plus haut). L'action propre des
// vaisseaux vivra dans le geste du clic (X14a2/X14a3) ; la CHARGE du Bélier
// (`ship.dash`, player.js) lui reste — c'est sa compétence, pas un geste.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'playing' && !BENCH) togglePause();
});

// « Flashs réduits » (R1.3, accessibilité / photosensibilité) : coupe TOUS
// les flashs (plein écran, disques locaux de kill) et le mini-zoom du hitstop.
// Méhorisé dans storage.js — l'écran-titre porte l'interrupteur.
const flashBtn = document.querySelector('#flash-btn');
let reducedFlash = loadReducedFlash();
function applyFlashLabel() { flashBtn.classList.toggle('off', reducedFlash); }
flashBtn.addEventListener('click', () => {
  reducedFlash = !reducedFlash;
  saveReducedFlash(reducedFlash);
  applyFlashLabel();
  play('ui');
});
applyFlashLabel(); // l'état survit aux rechargements

// X7a — DEUX INTERRUPTEURS de JUICE (même école que les FLASH, méorisés) :
// « # CHIFFRES » trie les nombres de dégâts ; « ≈ SECOUSSES » amortit
// l'amplitude du screen shake (×0,35) — lu AU DESSIN, une seule ligne.
// X10a : les CHIFFRES passent à TROIS ÉTATS (le retour joueur : « ça spame »)
// — TOUS · IMPORTANTES (critiques, élites, boss : le DÉFAUT) · AUCUN.
const dmgNumBtn = document.querySelector('#dmg-num-btn');
const DMG_MODES = ['tous', 'importants', 'aucun'];
let dmgMode = loadShowDmgNums();
function applyDmgLabel() {
  dmgNumBtn.classList.toggle('off', dmgMode === 'aucun');
  // PAU2 — la pastille a LA MÊME forme que les autres interrupteurs (« Chiffres
  // ● ») : LE MODE (3 états) vit dans title=, plus de « # CHIFFRES · NON » à
  // contre-courant du reste des libellés.
  dmgNumBtn.textContent = 'Chiffres';
  dmgNumBtn.title = dmgMode === 'tous' ? 'Chiffres de dégâts : TOUS (cliquer : importants → aucun)'
    : dmgMode === 'importants' ? 'Chiffres de dégâts : IMPORTANTES — critiques, élites, boss (cliquer : aucun → tous)'
      : 'Chiffres de dégâts : AUCUN (cliquer : tous)';
}
dmgNumBtn.addEventListener('click', () => {
  dmgMode = DMG_MODES[(DMG_MODES.indexOf(dmgMode) + 1) % DMG_MODES.length];
  saveShowDmgNums(dmgMode);
  applyDmgLabel();
  play('ui');
});
applyDmgLabel(); // l'état survit aux rechargements

const shakeBtn = document.querySelector('#shake-btn');
let reducedShake = loadReducedShake();
function applyShakeLabel() { shakeBtn.classList.toggle('off', reducedShake); }
shakeBtn.addEventListener('click', () => {
  reducedShake = !reducedShake;
  saveReducedShake(reducedShake);
  applyShakeLabel();
  play('ui');
});
applyShakeLabel(); // l'état survit aux rechargements

// X18b — « GRAPHISMES » : ÉVOLUTIFS (les vaisseaux deviennent RÉALISTES au fil
// des vagues — la PROGRESSION d'eres.js) · CLASSIQUES (toujours l'ÈRE 1 : les
// formes néon dessinées). MÉMORISÉ comme les autres options de la pause.
const ereBtn = document.querySelector('#ere-btn');
let ereMode = loadEreMode();
function applyEreLabel() {
  ereBtn.classList.toggle('off', ereMode === 'classique');
  ereBtn.textContent = ereMode === 'classique' ? '◆ GRAPHISMES · CLASSIQUES' : '◆ GRAPHISMES · ÉVOLUTIFS';
}
ereBtn.addEventListener('click', () => {
  ereMode = ereMode === 'classique' ? 'evolutif' : 'classique';
  saveEreMode(ereMode);
  setEreOn(ereMode === 'evolutif');
  ereSetSector(sectorOf(Math.max(1, swarm.wave))); // X20 : le décor suit le secteur — même au toggle
  ereOnWave(Math.max(1, swarm.wave)); // la vague en cours REPOND sa d — ou l'ère 1
  syncUiEra(); // U1 : « CLASSIQUES » ramène l'INTERFACE au néon — comme les vaisseaux
  applyEreLabel();
  play('ui');
});
applyEreLabel(); // l'état survit aux rechargements
setEreOn(ereMode === 'evolutif'); // la mémoire GRAPHISMES s'applique dès le chargement

// WID1 — LA LARGEUR DU TERRAIN EST RÉGLABLE (600 → 768, pas de 24 px) : la
// ligne vit DANS la pause (le même endroit que toutes les options — X12a).
// Pas de changement À CHAUD : « Appliquer » enregistre localStorage['geoW']
// et RECHARGE la page — la partie en cours est PERDUE (d'où la mention).
const fieldWEl = document.querySelector('#field-w-range');
const fieldWNEl = document.querySelector('#field-w-val');
const fieldWApply = document.querySelector('#field-w-apply');
if (fieldWEl) { // garde : la ligne peut manquer si l'index est ancien
  fieldWEl.value = String(W); // le curseur PART de la largeur RÉELLE (URL comprise)
  fieldWNEl.textContent = `${W} px`;
  const paintFieldW = () => { fieldWNEl.textContent = `${fieldWEl.value} px`; };
  fieldWEl.addEventListener('input', paintFieldW);
  fieldWApply.addEventListener('click', () => {
    try { localStorage.setItem('geoW', fieldWEl.value); } catch { /* stockage interdit : la recharge se fait sans mémoire */ }
    play('ui');
    location.reload(); // LA PARTIE EN COURS EST PERDUE — constants.js recalcule W au chargement
  });
}

// X2d LE CODEX : « RÉINITIALISER » efface les rencontres mémorisées — toutes
// les bannières « première fois » se rejoueront au prochain run. X6b : le
// bouton efface AUSSI la mémoire longue (kills, cartes, boss, patrons) du CODEX.
const codexBtn = document.querySelector('#codex-btn');
codexBtn.addEventListener('click', () => {
  resetCodex();
  codexKnown.clear(); // la mémoire Vit ICI pendant la session : on la vide aussi
  codexX6b.kills = {}; // X6b : TOUT le CODEX repart — kills, cartes, boss, patrons
  codexX6b.cards.length = 0; codexX6b.bosses.length = 0;
  codexX6b.done.length = 0; codexX6b.fresh = false;
  saveCodexX6b(codexX6b);
  refreshCodexBtn(); // le badge NOUVEAU s'efface avec lui
  play('ui');         // bip de confirmation (comme les autres interrupteurs)
});

// ——— État de la partie
const MAX_LIVES = 5; // plafond du bonus +1 vie (les vies de départ viennent du vaisseau)

// ——— U1/U2 : LE DÉBUT DE RUN SE CONSTRUIT (toutes les données ici) —————————
// U1 : la CIBLE de capsules DÉCROÎT avec les vagues. Table data-driven :
// « jusqu'à » = dernière vague de la ligne (borne inclusive).
// `fill` corrige l'ÉCART MESURÉ au banc : une vague s'arrête dès le dernier
// ennemi TUE — or les renforts tombent par paquets (~2 s) et une part du
// budget n'est jamais consommée (≈ 75-85 % aux vagues denses, ~100 % tôt où
// les vagues sont petites). Le seuil se cale donc sur budget × fill : la
// table dit le VRAI nombre de capsules, pas celui d'un budget fantôme.
// L1 : LE LOOT DES VAGUES A CHANGÉ DE NATURE — les modules d'arme sont des
// CARTES (le build se sème au DRAFT, plus ici) : il ne tombe plus que l'OR et
// les trois bonus IMMÉDIATS (BOMBE · +1 VIE · BOUCLIER), RAREMENT — la cible
// passe de 4 → 1,5 par vague à ≈ ½ capsule PAR VAGUE (« 1 capsule toutes les
// 2 vagues »), plafond dur conservé. Les poids des trois restent ceux de
// POWERUPS (shield 16 · bomb 3 · life 2 — le BOUCLIER domine, la surprise vie).
const LOOT_CURVE = [
  { jusquA: 4, cible: 0.65, plafond: 1, fill: 1 },    // vagues 1-4 : les premiers bonus
  { jusquA: 9, cible: 0.5, plafond: 2, fill: 0.85 },  // vagues 5-9 : on respire
  { jusquA: 14, cible: 0.4, plafond: 2, fill: 0.65 }, // vagues 10-14 : le rituel T1
  { jusquA: Infinity, cible: 0.3, plafond: 2, fill: 0.4 }, // vague 15+ : le cap T1
];
const lootRow = (w) => { // la ligne de courbe d'une vague (objet TABLE — pas d'allocation)
  for (const r of LOOT_CURVE) if (w <= r.jusquA) return r;
  return LOOT_CURVE[LOOT_CURVE.length - 1];
};

// U2 : un DÉPART qui lance le build. L1 : EARLY_ARME_WAVES/EARLY_ARME_RATE
// (le biais « 70 % de MODULES D'ARME » des vagues 1-4) sont MORTS — les armes
// ne tombent plus, le tirage n'a qu'une famille à connaître (ARME_TYPES est
// vide : randomPowerType retombe sur les poids normaux). La PROMESSE de la
// vague 1 survit : une PREMIÈRE capsule garantie après FIRST_CAP_KILLS kills —
// un des trois bonus immédiats (jamais rien à aller chercher : L1, elles volent).
const FIRST_CAP_KILLS = 6;     // vague 1 : PREMIÈRE capsule garantie après ce NB de kills…

// ——— X9d LA RESPIRATION (retour joueur : « les vagues après les boss se
// relancent direct ») — table data-driven. HADes : la salle est CALME une
// fois nettoyée. Après un BOSS : 6 s sans ennemi — TOUT le loot de l'écran
// (coffre, capsules) est AIMANTÉ vers le vaisseau (approche douce : ~95 % en
// 0,5 s, arrivée ≤ 0,8 s), compte à rebours central « VAGUE n dans 3…2…1 »,
// ESPACE / clic pour passer. X23 : après une vague NORMALE il n'y PLUS de
// souffle — les ÉCRANS s'ouvrent au seuil du chevauchement (≤ 25 %). MAG_K =
// vitesse de l'aimant exponentiel (τ ≈ 1/MAG_K s — « accélération douce »,
// jamais de téléport).
const BREATH = { BOSS_T: 6, WAVE_T: 2, MAG_K: 6 }; // X9d : le souffle ordinaire de 2 s · X23 l'avait TUE (plus de pause — chevauchement ≤ 25 %) · X23b LE RESTAURE : écran vide → souffle COURT + aimant d'or → bannière « VAGUE n » → entrée EN BLOC · le souffle POST-BOSS (6 s) n'a jamais bougé
// X9d — l'AIMANT DE BASE (Vampire Survivors) : 70 px autour du vaisseau, même
// sans capsule. L'amélioration AIMANT s'Y AJOUTE (+70 — applyPowerType).
const MAGNET_BASE = 70;

// ——— S1 (v0.43.0) : LES PORTES ET LE RYTHME SONT MORTE(S) — la table PORTES,
// DOORS_*, AUTO_UPG_* et EARLY_DRAFT_WAVES lisaient ICI. Entre les vagues : UN
// seul écran « CHOISIS UNE CARTE » (souffle → endBreath → openDraft — S1b). La compensation
// de leur puissance : rollRarity(luck) — +1 cran d'ÉPIQUE toutes les 5 vagues.

// ——— X9a : LES ÉTAGES BOUCLENT — Ceinture → Ruche → Noyau → Seuil → … ——————
// La structure d'UN ÉTAGE (inspo HADES × Tap Titans) : 5 vagues + un boss de
// secteur, puis L'ARCHITECTE à la vague 16 de l'étage — et la run CONTINUE :
// le prochain étage RELIT les secteurs, avec une teinte PLUS INTENSE (table
// TINT_TIERS : chaque étage densifie le décor — sprites CUITs, un par palier).
const SECTEURS = [ // `until` = dernière vague DU PALIER dans l'étage (borne inclusive)
  { nom: 'LA CEINTURE', until: 5,        accent: '#7fa3ff', tintTop: '#25408f', tintBot: '#101c3f', stars: '#9db3d9' }, // bleu nuit
  { nom: 'LA RUCHE',    until: 10,       accent: '#8fd9a8', tintTop: '#2c5e40', tintBot: '#3a2566', stars: '#cfe3d4' }, // vert-violet
  { nom: 'LE NOYAU',    until: 15,       accent: '#ff8095', tintTop: '#6e1f38', tintBot: '#2a0f24', stars: '#e6b9c1' }, // rouge profond
  { nom: 'LE SEUIL',    until: Infinity, accent: '#ffe9b0', tintTop: '#6e5a2c', tintBot: '#141026', stars: '#e8e2ff' }, // l'Architecte — or pâle
];

/** Le secteur de la vague `wave` (table lue : aucune boucle chaude ici).
 *  X9a : la position se lit DANS l'étage — les secteurs BOUCLENT éternellement. */
function sectorOf(wave) {
  const f = ((Math.max(1, wave) - 1) % FINAL_WAVE) + 1; // position dans l'étage (1…16)
  for (let i = 0; i < SECTEURS.length; i++) if (f <= SECTEURS[i].until) return i;
  return SECTEURS.length - 1;
}

/** L'étage en cours (1 au départ) et son palier de teinte (borné). */
function floorOf(wave) { return Math.max(1, Math.floor((Math.max(1, wave) - 1) / FINAL_WAVE) + 1); }
const TINT_TIERS = 5; // teintes CUITES par secteur — une de plus intense PAR ÉTAGE
const tintTierOf = (wave) => Math.min(TINT_TIERS - 1, floorOf(wave) - 1);

/** X11b (retouches §0) : BORNE le bandeau de secteur À L'AIRE DE JEU — le
 *  measureText se fait UNE FOIS au déclenchement de la bannière (onWave),
 *  jamais par frame : à 1024 px le texte complet « SECTEUR 1 — LA CEINTURE ·
 *  ÉTAGE 2 » dépassait des deux côtés et ressortait coupé. Plancher lisible :
 *  16 px ; au-dessous, la réduction proportionnelle a déjà fait son travail. */
function fitSectorBanner() {
  const s = SECTEURS[Math.max(0, sectorN)];
  if (!s) return;
  const fl = floorOf(swarm.wave);
  const txt = `SECTEUR ${sectorN + 1} — ${s.nom}` + (fl > 1 ? ` · ÉTAGE ${fl}` : '');
  ctx.save();
  ctx.font = `700 ${SECTOR_FONT0}px ui-monospace, Menlo, monospace`;
  const tw = Math.max(1, ctx.measureText(txt).width);
  ctx.restore();
  sectorFont = Math.max(16, Math.min(SECTOR_FONT0, Math.floor((SECTOR_FONT0 * (W - 24)) / tw)));
}

/** Cuit les TEINTES de secteur : UN canvas plein écran PAR (palier, secteur) —
 *  alpha CUIT dans le dégradé : dessiner = un drawImage. Appelé au prewarm.
 *  X9a : chaque palier d'étage densifie la teinte (×1,35 par étage, borné). */
const sectorTints = []; // palier × nb secteurs + index secteur → canvas (vide avant prewarm)
function bakeSectorTints() {
  for (let tier = 0; tier < TINT_TIERS; tier++) {
    const k = 1 + tier * 0.35; // l'intensité de l'étage (table ici — data-driven)
    for (const s of SECTEURS) {
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const g = cv.getContext('2d');
      const grad = g.createLinearGradient(0, 0, 0, H);
      // Les trois arrêts X5b (~30 % / ~8 % / ~24 %) — multipliés par le palier.
      grad.addColorStop(0, s.tintTop + hx(Math.round(0x4d * k))); // le ciel du secteur
      grad.addColorStop(0.55, s.tintTop + hx(Math.round(0x14 * k))); // le décor respire
      grad.addColorStop(1, s.tintBot + hx(Math.round(0x3d * k)));   // le sol
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
      sectorTints.push(cv);
    }
  }
}

/** Un alpha CUIT en hexadécimal (2 caractères — concaténable dans un #rrggbbaa). */
function hx(a) { return Math.min(255, a).toString(16).padStart(2, '0'); }

/** Pose la palette du secteur de `wave` (décor + bannière d'entrée).
 *  X10e : le FOND du secteur suit — calques CUITs, la VARIANTE = l'étage
 *  (teinte décalée + un élément en plus ; la table FONDS vit dans background.js).
 *  (La musique, elle, suit chaque vague — voir swarm.onWave.) */
function applySector(wave) {
  const i = sectorOf(wave);
  bg.setSector(sectorTints[tintTierOf(wave) * SECTEURS.length + i] ?? null, SECTEURS[i].stars);
  bg.setFonds(i, tintTierOf(wave));
}

// ——— S1 : LA BOUTIQUE EST MORTE (SHOP_FIRST / SHOP_REROLL / SHOP_STOCK
// lisaient ici) — les ✦ n'ont plus de comptoir où dormir. ————————————————

// JAUGE DE LOOT (R2.2 → T1 → U) : la jauge reçoit des UNITÉS DE LOOT, pas des
// points — un ennemi normal vaut 1, une NUÉE 0,25 (la chaîne paiera), une
// ÉLITE 4 ; les ennemis des vagues de récolte valent 0,4. CHANCEUX et le
// hangar MAGASIN multiplient SEULEMENT ces unités. Le seuil vient du BUDGET
// de la vague (swarm.lootExpected) divisé par sa CIBLE de capsules — la
// LOOT_CURVE ci-dessus : 4 → 3 → 2 → 1,5. Le BOSS garde son palier à 50 %
// et son coffre (hors courbe : bonus assumés, comptés comme capsules).
let lootFill = 0;       // unités versées dans la jauge (courantes)
let capsThisWave = 0;   // T1 : capsules LÂCHÉES cette vague (compteur dur)
let capsSum = 0;        // …et sa statistique : somme par vague terminée
let wavesCounted = 0;   // …divisée par les vagues franchies (moyenne, F3/bench)
let killsThisWave = 0;  // U2 : kills de la vague (garde de la promesse vague 1)
let firstCapKept = false; // U2 : …la promesse de la vague 1 est-elle TENUE ?
const capsLog = [];     // U3 : capsules LÂCHÉES par vague terminée (rapport de banc)
const lootNext = () => { const r = lootRow(Math.max(1, swarm.wave)); return Math.max(4, (swarm.lootExpected || 30) * r.fill / r.cible); };
/** Verse `units` unités dans la jauge ; déborde en capsules sur (x,y). */
function feedLoot(x, y, units) {
  lootFill += units;
  const next = lootNext();
  while (lootFill >= next) { // le déborde lâche une capsule…
    lootFill -= next;
    const row = lootRow(swarm.wave); // U1 : cible ET plafond viennent de la table
    if (capsThisWave < row.plafond) { // …SOUS LE PLAFOND DE VAGUE
      // L1 : plus de biais « arme » — le pool ne CONNAÎT PLUS que BOMBE, +1 VIE
      // et BOUCLIER (les modules sont des cartes) ; le tirage pondéré suffit.
      powerups.push(new PowerUp(x, y, randomPowerType(0, ship.hull))); // X14c1 : le `per` des capsules filtre par vaisseau
      capsThisWave++;
    } else { // plafond atteint : la jauge s'ARRÊTE au seuil — plus rien ne
      lootFill = next; // tombe cette vague (le compteur repart à la suivante)
      break;           // ← sinon la boucle redemande « ≥ next » pour toujours
    }
  }
}

/** Unités de loot d'un ennemi mort (T1) — table lisible, équilibrable ici.
 *  X2d : le COLOSSE vaut ×8 (la mini-bossière paie son siège).
 *  X3.3 : les RARETÉS paient PAR LEUR TABLE — Magique ×3, Rare ×8, Champion
 *  ×15 (jauge de loot) ; le reste du fichier ne connaît plus l'« élite ». */
const lootUnitsOf = (e) => {
  const u = e.kidOf ? 0.2 : e.rarity ? ELITES[e.rarity].loot : e.t.chain ? 0.25 : e.type === 'colosse' ? 8 : 1; // X22 : les PETITS lâchés par la STATION ne paient presque PAS (anti-farm)
  return u * (swarm.harvest ? 0.4 : 1);
};

const GRAZE_R = 36;       // rayon de frôlement d'un tir ennemi (mécanique graze)
const GRAZE_POINTS = 25;  // points rapportés par frôlement
const COMBO_WINDOW = 2.0; // secondes pour enchaîner un kill avec le suivant
const COMBO_MAX = 8;      // multiplicateur de score maximum (×8)

let state = 'title'; // S1 : les états VIVANTS — 'title' | 'playing' | 'draft' (le SEUL écran entre les vagues) | 'build' | 'gameover' | 'hangar' | 'atelier' (X9a — l'écran VICTOIRE est MORT : la run n'a plus de fin) ; 'upgrade'/'doors'/'module'/'shop' sont MORTS
document.body.dataset.state = state; // pilote l'affichage du HUD (voir style.css)
let score = 0;
let best = loadBest();
let lives = 3; // écrasé au lancement par ship.livesAtStart (voir startOrRestart)

// ——— PDV (PROTOTYPE, flag ?pdv) — BARRE DE PV / BOUCLIER qui encaisse les
// MISSILES (dégâts variables selon la taille du tir) ; une fois VIDE, le coup
// suivant coûte UNE VIE (et la barre se refait) ; le GRAZE et le temps la
// rechargent. Profil par coque. Le BAS (onLand) reste une perte de vie directe.
// RIEN ne change hors ?pdv.
const PDV = true; // BARRE DE PV : désormais LE JEU DE BASE (plus de flag ?pdv) — les projectiles mordent les PV, 0 PV = −1 vie
const PDV_BY_HULL = { fleche: 6, ricochet: 9, belier: 13 }; // Éclair fragile · Orbiteur moyen · Braseur tank
const PDV_REGEN = 0.25;         // PV/s régénérés hors danger — LENT (le mode dur ne se soigne pas en plein combat)
const PDV_REGEN_DELAY = 4.5;    // s sans coup avant que la regen reparte (fenêtre de sécurité longue)
const PDV_GRAZE_HEAL = 0.08;    // PV rendus par frôlement — quasi nul (frôler n'est plus un soin)
const PDV_MIRROR_CAP = DEFLECT.MIR_T; // ?pdv : le MIROIR ne s'empile plus — UNE fenêtre (8 s)
const PDV_MIRROR_CD = 8;        // ?pdv : cooldown après la fenêtre MIROIR → renvoi ≤ 50 % du temps, fini l'immunité permanente
let shipHp = 0, shipHpMax = 0, pvHitDelay = 0, pvFlashT = 0;
let pvMirrorCd = 0, pvMirrorPrev = 0; // ?pdv : cooldown du MIROIR + suivi de la fenêtre pour le déclencher
function pdvDmgOf(b) { const s = ((b && b.w) || 8) + ((b && b.h) || 8); return s >= 32 ? 3 : (s >= 22 ? 2 : 1); }
function pvTick(wdt) {
  if (!PDV) return;
  if (typeof window !== 'undefined') window.__pv = { hp: +shipHp.toFixed(2), max: shipHpMax, lives, mir: +ship.mirror.toFixed(1), mcd: +pvMirrorCd.toFixed(1) }; // ?pdv : sonde de réglage
  // ?pdv — COOLDOWN DU MIROIR : la fenêtre finie (mirror passe sous 0), on verrouille PDV_MIRROR_CD s
  if (pvMirrorPrev > 0 && ship.mirror <= 0) pvMirrorCd = PDV_MIRROR_CD;
  pvMirrorPrev = ship.mirror;
  if (pvMirrorCd > 0) pvMirrorCd = Math.max(0, pvMirrorCd - wdt);
  if (pvFlashT > 0) pvFlashT -= wdt;
  if (pvHitDelay > 0) { pvHitDelay -= wdt; return; }
  if (shipHp < shipHpMax) shipHp = Math.min(shipHpMax, shipHp + PDV_REGEN * wdt);
}
// ?pdv — LA BARRE DE PV EST EN DOM (#box-pv, à côté des vies), stylée par les
// tokens d'ère (style.css) → même DA que le jeu, ÉVOLUTIVE avec l'ère.
// updatePvHud() pose la largeur et la classe de couleur AU CHANGEMENT SEUL.
function updatePvHud() {
  if (!PDV || !hudPvFill || shipHpMax <= 0) return;
  const f = Math.max(0, Math.min(1, shipHp / shipHpMax));
  const pct = Math.round(f * 100);
  if (verCache.pv !== pct) { verCache.pv = pct; hudPvFill.style.width = pct + '%'; }
  const cls = f > 0.5 ? '' : (f > 0.2 ? 'mid' : 'low');
  if (verCache.pvc !== cls) { verCache.pvc = cls; boxPv.classList.toggle('pv-mid', cls === 'mid'); boxPv.classList.toggle('pv-low', cls === 'low'); }
}
let runLifeMax = 0; // U2 §b : le PLUS HAUT de vies atteint dans la run — les
                    // silhouettes éteintes de la COQUE se comptent sur CELUI-CI
let runRevived = false; // X11c : SECOND SOUFFLE — la résurrection ne vient QU'UNE FOIS par run
let runSeconde = false; // ARB3 : SECONDE CHANCE (Coque III) — UNE FOIS par run aussi
let tropheeN = 0;       // ARB3 : TROPHÉE DE CHASSE (Chasse III) — élites tuées (+2 % dégâts chacune)

// ——— ARB6 (v0.47.5) : LES SPÉCIALITÉS EN JEUX ——————————————————————————————
let runSpe = '';            // LA spécialité équipée de la RUN (x6.navSpe — posée au lancement)
let asStk = 0, asT = 0;     // AS DU MANCHE : la pile de cadence des frôlements (+10 %/pile, ×5, 3 s)
// C2 — GALVANISÉ (ex-PROXIMITÉ) : les piles de dégâts des frôlements. Chaque
// tir frôlé AJOUTE une pile (max 15) et RAFRAÎCHIT la fenêtre de 5 s ; shotDmg
// multiplie par 1 + piles × galvP. Un compteur « ×N » discret vit sous le vaisseau.
let galvStk = 0, galvT = 0;
let lastShipPX = -1, lastShipPY = -1; // C2 : la position d'AVANT — la traînée PROPULSION se pose DERRIÈRE le mouvement
// C2 — LES TRAITES D'EFFET : lignes brèves (arcs d'électricité, retours de
// MIROIR) — pool PRÉ-ALLOUÉ (48 slots en circulation, zéro allocation). Chacune
// vit T secondes ; les zigzags se redessinent au DESSIN (sin — stable dans la vie).
const FXL_N = 48;
const fxLines = [];
for (let i = 0; i < FXL_N; i++) fxLines.push({ x0: 0, y0: 0, x1: 0, y1: 0, t: 0, T: 0.12, col: '#ffffff', zig: false });
let fxHead = 0;             // curseur circulaire : un slot vivant est ÉCRASÉ
/** Pose une traite (x0,y0)→(x1,y1) : `zig` = ligne BRISÉE d'arc électrique. */
function spawnFxLine(x0, y0, x1, y1, col = '#ffffff', T = 0.12, zig = false) {
  const s = fxLines[fxHead];
  s.x0 = x0; s.y0 = y0; s.x1 = x1; s.y1 = y1;
  s.t = T; s.T = T; s.col = col; s.zig = zig;
  fxHead = (fxHead + 1) % FXL_N;
}

/** C2 SURVOLTAGE : une étincelle JAUNE qui FILE de la mort vers LA JAUGE
 *  d'appel (borne droite, haut) — le pool de particules est recyclé (zéro GC). */
function sparkToGauge(x, y) {
  const tx = W - 30, ty = UI_TOP + 84; // la jauge du pouvoir vit en haut de LA BORNE DROITE
  const dx = tx - x, dy = ty - y;
  const d = Math.hypot(dx, dy) || 1;
  const T = 0.45, sp = (d / T) * 1.35; // ×1,35 : la traînée des particules RALENTIT — la cible est atteinte
  const p = particles.pool.pop() ?? {};
  p.x = x; p.y = y;
  p.vx = (dx / d) * sp; p.vy = (dy / d) * sp;
  p.size = 2.6; p.life = T; p.max = T;
  p.color = '#ffd166'; // l'or du POUVOIR — la couleur de la jauge
  particles.items.push(p);
}

/** C2 — DESSINE les traites vivantes : traits DROITS (MIROIR) et LIGNES BRISÉES
 *  jaune/blanche (ÉCLAIR, zigzag calculé AU DESSIN par sin — stable dans la vie,
 *  zéro allocation). L'appel suit ship.draw : les arcs traversent la horde. */
function drawFxLines(c) {
  for (let i = 0; i < FXL_N; i++) {
    const s = fxLines[i];
    if (s.t <= 0) continue;
    const a = Math.max(0, s.t / s.T); // la traite meurt en fanant
    c.globalAlpha = a * 0.95;
    c.strokeStyle = s.col;
    c.lineWidth = s.zig ? 2 : 1.5;
    c.beginPath();
    if (s.zig) {
      // la ligne BRISÉE : 6 segments, l'écart PERPENDICULAIRE pend de sin() —
      // deux passes (large néon + cœur BLANC) : l'arc électrique se LIT.
      const dx = s.x1 - s.x0, dy = s.y1 - s.y0;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len; // la normale au trait
      const ph = (s.x0 + s.y0) * 0.13;     // la GRAINE : chaque arc a SA forme
      c.moveTo(s.x0, s.y0);
      for (let k = 1; k < 6; k++) {
        const u = k / 6;
        const off = Math.sin(ph + k * 2.7) * len * 0.09; // l'ébréchure de l'arc
        c.lineTo(s.x0 + dx * u + nx * off, s.y0 + dy * u + ny * off);
      }
      c.lineTo(s.x1, s.y1);
      c.stroke();
      c.globalAlpha = a * 0.6; // le CŒUR BLANC du flash
      c.strokeStyle = '#ffffff';
      c.lineWidth = 0.8;
      c.stroke();              // le même chemin — re-stroke, zéro path refait
    } else {
      c.moveTo(s.x0, s.y0);
      c.lineTo(s.x1, s.y1);
      c.stroke();
    }
  }
  c.globalAlpha = 1;
}
let predK = 0;              // L2 PRÉDATEUR : les kills de la CIBLE MARQUÉE depuis le dernier bouclier offert
let srChg = 0, srLatch = 0; // SILENCE RADIO : la charge du missile lourd (2 s immobile → ×6)
let flipBall = null;        // FLIPPER : LA bille permanente du RICOCHET (pool — jamais consommée)
let flipT = -1;             // ARB6b : horloge de renaissance — < 0 = naît cette frame · > 0 = deuil (1 s) avant la renaissance
const GH_N = 150;           // PILOTE FANTÔME : l'ANNEAU des positions rejouées (1 s de retard)
const ghX = new Float32Array(GH_N), ghY = new Float32Array(GH_N), ghT = new Float64Array(GH_N);
let ghHead = -1, ghN = 0;
let shake = 0; // timer de screen shake (s)
// X16m — UNE SEULE HORLOGE DE SCOUESSE POUR TOUTES LES EXPLOSIONS DU JOUEUR
// (obus au contact, détonations groupées, ondes/bombes d'évolution, drones
// kamikazes) : AVANT, chaque détonation posait 0,3 SANS délai et l'obus en
// tire plusieurs par seconde — « les projectiles du Démolisseur font trembler
// tout l'écran… c'est beaucoup trop ». Maintenant : 0,06 au plus PAR
// explosion, UNE secousse toutes les 0,6 s, JAMAIS cumulée (max — pas +=).
// Les grosses secousses restent aux vrais événements : vie perdue, bombe, mort
// de boss, saut. « Secousses réduites » continue de s'appliquer au
// DESSIN (×0,35 — inchangé). Ex-boomShakeCd (X16i : 0,25 s → 0,6 s).
const BOOM_SHAKE = 0.06;     // amplitude d'une explosion de joueur
const BOOM_SHAKE_GAP = 0.6;  // s — la cadence commune
let boomShakeT = 0;          // l'horloge commune
function boomShake() {
  if (boomShakeT > 0) return;          // une seule secousse à la fois…
  boomShakeT = BOOM_SHAKE_GAP;         // …toutes les 0,6 s
  shake = Math.max(shake, BOOM_SHAKE); // jamais cumulée : max, pas +=
}


// ——— X9a : L'INFINI — plus de VICTOIRE, des ÉTAGES (et plus d'OR — O1) —————————————
// L'Architecte est un boss-JALON (vagues 16, 32, 48… une fois par étage de
// 16 vagues) : le battre annonce l'étage (bandeau + coffre doré) — la run
// CONTINUE. Le « record de vague » remplace « runs gagnées » (storage.js).
// O1 : la bourse (or) et l'or TOTAL gagné sont MORTS — la forge suit LA VAGUE.


// ——— X10c : COMPÉTENCES À MANA (et l'ACHAT AUTO est MORT — O1) ———————————————
// Horloges d'actifs et du rayon : prélévées ICI (skT vit dans atelier.js).
// Zéro allocation — des compteurs et des passes courtes, comme le reste.
let beamT = 0;         // la FRAPPE ORBITALE se VOIT (rayon cuit étiré)
let beamX = 0, beamY = 0; // …sa cible (le boss ou l'ennemi le plus fort)
let cloneCool = 0;     // l'horloge de tir du CLONE (pré-allouée par construction)
let lastManaPct = -1;  // la jauge n'est réécrite QUE si le % change (4 Hz)
const SKILL_KEYS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }; // touches 1-2-3-4

// ——— X9a-ter : « OR PAR SECONDE » EST MORT (O1) — la moyenne glissait l'or /s ;
// l'économie n'existe plus, le panneau ne la lit plus. —————————————————————————

let bossFails = 0;     // chronos de boss EXPIRÉS (le joueur s'entraîne en FARM)
let bossFailWave = 0;  // X16c-bis : la vague des chronos ratés DE SUITE (le FILET)
let bossFailN = 0;     // …leur NOMBRE sur le MÊME boss — > 2 → le suivant a −25 %/échec
let floorsReached = 0; // étages franchis (Architectes tombés — la run continue)
// O1 : buyMode est MORT (plus de lot d'achat — la forge suit LA TABLE).
// ——— X22 L'ESCADRILLE EN PIQUÉ : les 5 héros ne volent PLUS autour du
// vaisseau — L'ESCADRILLE À L'APPEL (X23) : plus de passage AUTOMATIQUE — une
// JAUGE D'APPEL se remplit avec les DÉGÂTS infligés (pleine en ≈ RAID_CHARGE_T
// s de jeu normal au DPS courant ; un peu plus vite pendant les boss). Pleine :
// le bouton « ESCADRILLE » du HUD + la touche E l'appellent — les héros
// débloqués annoncent leur couloir (0,5 s) puis piquent en V sur toute la
// hauteur : ils EFFACENT les tirs ennemis sur leur passage et versent LE GRAND
// COUP (≈ RAID_HIT_S s du DPS réel du joueur, réparti sur les ennemis touchés
// — 50 % sur un boss). Sensation visée : un coup de grâce, PUISSANT et RARE.
// Les niveaux / rôles / paliers de l'Atelier renforcent la frappe et
// RACCOURCISSENT le remplissage. Tout est PRÉ-ALLOUÉ (zéro GC) : couloirs
// figés au lancement, positions de la frame courante (lues par le dessin).
let raidCharge = 0;                 // JAUGE D'APPEL (0..1) — se remplit en DÉGÂTS
let raidStocked = false;            // REV-B — DOUBLE APPEL : la charge STOCKÉE a-t-elle été posée (un seul second appel gratuit) ?

// ——— PW2 (v0.52.1) : LA DÉFERLANTE — la puissance qui SE SENT ——————————
// Conception §3 (puissance-design.md) : une jauge FINE sous le vaisseau,
// remplie AUX KILLS (jamais au temps), pondérée par les PV RELATIFS de la
// victime ; PLEINE → 6 s de déferlante (cadence ×2, tirs perçants +2,
// intouchable AU CONTACT seulement, jauge d'ultime ×2 sur les kills).
// Calibrage : DEF_UNIT = 5 → « un ordinaire de SA vague » vaut 1/20ᵉ de la
// jauge ⇒ ~20 kills la remplissent — 1 à 2 déferlantes par vague NORMALE
// chez un joueur moyen (le seuil est RÉGLABLE : DEF_SEUIL).
const DEF_SEUIL = 140;     // ← LA jauge pleine (réglable : plus bas = plus souvent) · UI4 : 100 → 140 (mesure : 2-3 déferlantes par vague, cible 1-2)
const DEF_UNIT = 5;        // valeur d'un kill « ordinaire » (pondérée par les PV relatifs)
const DEF_DUR = 6;         // durée de la déferlante (s)
const DEF_DRAIN = 0.06;    // vidage DOUX : 6 % de la jauge par seconde…
const DEF_IDLE_S = 2;      // …après 2 s SANS kill (chaque kill réarme l'horloge)
let dflJ = 0;              // la jauge COURANTE (0..DEF_SEUIL — pendante = reste de déferlante)
let dflT = 0;              // secondes RESTANTES (> 0 = déferlante ACTIVE)
let dflIdleT = DEF_IDLE_S; // secondes sans kill (le vidage part après DEF_IDLE_S)
let dflCol = '#7cc914';    // la couleur du vaisseau — CUITA au déclenchement (zéro allocation par image)
const dflUltF = () => (dflT > 0 ? 2 : 1); // PW2 §3 : « la jauge d'ultime ×2 sur les kills »
let raidSeen = 0;                   // totalDamage() vu au dernier tick (le delta se mesure ICI)
let raidPend = 0;                   // > 0 : ANNONCE en cours — les couloirs sont FIGÉS
let raidPlanned = false;            // les couloirs de l'APPEL en cours sont déjà FIGÉS
let raidAnnT = 0;                   // …sa horloge visuelle (flèches + réacteurs)
let raidOn = false;                 // un passage est EN COURS ?
let raidTime = 0;                   // …son horloge (finit à RAID_DUR)
let raidEntry = 0;                  // X24 : TOUJOURS −1 (BAS) — les entrées par les CÔTÉS sont MORTES
let raidN = 1;                      // héros au passage — le budget du coup se PARTAGE
let raidExtra = 0;                  // C1 ESCADRILLE ÉLARGIE (fl-escadre) : les AILIERS FANTÔMES ajoutés par la carte
let raidEff = 0;                    // C1 : NOMBRE DE SLOTS EFFECTIFS de la formation (fantômes compris) — posé à l'APPEL
let raidBudget = 0;                 // LE GRAND COUP restant à verser

/* ——— E1 (v0.43.2) : L'ESCADRILLE TIRE VRAIMENT ————————————————————————————
 * Les AILIERS en vol crachent de vrais TRAÇANTS depuis leur nez : paires FINES
 * côte à côte (couleur AILER_COLORS), 8 tirs/s par ailier, 900 px/s vers le
 * HAUT — SANS REBOND (même Ricochet), ils traversent l'écran jusqu'en haut.
 * POOL PRÉALLOUÉ (« canvas run +0 » : aucun objet créé par image — le pire cas
 * tient dans 96 slots : 5 héros × 2 tirs × ≈ 1 s de vol). Les dégâts PASSENT
 * PAR CES TIRS (raidShotsTick) : règle 1 sur les non-boss, part du pot FIGÉE
 * au lancement (raidShotPart) sur les grosses cibles. */
const ULTI_SHOT_SLOTS = 96;    // taille du pool (couvre le pire cas, H = 800)
const ULTI_SHOT_RATE = 8;      // tirs (paires) par seconde ET PAR AILIER
const ULTI_SHOT_V = 900;       // vitesse des traçants (px/s, vers le HAUT)
const ULTI_SHOT_NOSE = 26;     // décalage du NEZ (sprite blit ×1,6 — pointe ≈ 22 px)
const raidShotX = new Float32Array(ULTI_SHOT_SLOTS); // positions du pool
const raidShotY = new Float32Array(ULTI_SHOT_SLOTS);
const raidShotO = new Uint8Array(ULTI_SHOT_SLOTS);   // propriétaire (indice héros)
const raidShotOn = new Uint8Array(ULTI_SHOT_SLOTS);  // 1 : EN VOL — pool à trous
let raidShotN = 0;             // …nombre de traçants VIVANTS (garde « zéro scan »)
const raidShotT = new Float32Array(5); // horloges de tir par ailier (décalées au lancement)
let raidShotPart = 0;          // la part DU POT PAR TIR — FIGÉE au lancement (E1)
let raidShots = 0;             // E1 : tirs d'escadrille TOUCHEANT (__ultiStat.tirs)
const raidLane = new Float32Array(5); // coord. PERPENDICULAIRE du couloir (figée au lancement)
const raidTrail = new Float32Array(5); // décalage en V le long de l'axe (formation)
const raidX = new Float32Array(5);    // positions de la frame — LUES PAR drawRaid
const raidY = new Float32Array(5);
let raidCalls = 0;                  // X23 : APPELS de la partie (mesure — sonde rcl)
let raidDmg = 0;                    // …et DÉGÂTS versés par l'escadrille (sonde rdg)
let raidBtnReady = false;           // …l'état « PRÊT » du bouton HUD (garde DOM)
let raidBtnVis = false;             // …l'état « VISIBLE » du bouton (≥ 1 héros débloqué)

/* ——— X24 (v0.39.0) : UN ULTIME PAR VAISSEAU ————————————————————————————————
 * L'APPEL D'ESCADRILLE devient L'ULTIME DU VAISSEAU : la jauge, le double
 * clic, le bouton HUD, la touche E et LE BUDGET raidLump() (plafond de part
 * ~12 %) sont GARDÉS ; chaque vaisseau le dépense À SA FAÇON en ≈ 2,5 s.
 * Table des ultimes : ULTIMES (vaisseaux.js). Tout l'état est PRÉ-ALLOUÉ
 * (« canvas run +0 ») — aucun objet créé pendant une vague. */
const ULTI_RAY_W = 70;        // RAYON (Traqueur) — largeur de la colonne (px)
const ULTI_RAY_T = 2.5;       // RAYON — durée du jet (s)
const ULTI_RAY_BITE = 0.1;    // RAYON — intervalle entre morsures (s)
const ULTI_ORB_R = 60;        // ORBE GÉANTE (Ricochet) — rayon de l'orbe (px)
const ULTI_ORB_T = 4;         // ORBE GÉANTE — durée DE BASE des rebonds (s)
const ULTI_ORB_BITE = 0.15;   // ORBE GÉANTE — intervalle entre morsures (s)
const ULTI_ORB_V = 520;       // X28 — vitesse CONSTANTE de l'orbe (px/s) — sauf parade
const ULTI_CATCH_T = 2;       // X28 FLIPPER — +2 s de vie par rattrapage du vaisseau
const ULTI_CATCH_MAX = 25;    // X28 FLIPPER — durée TOTALE plafond (s)
const ULTI_CATCH_DMG = 0.1;   // X28 FLIPPER — +10 % de dégâts par rattrapage
const ULTI_CATCH_DMG_CAP = 2; // X28 FLIPPER — plafond du buff : +100 % (×2)
const ULTI_PERFECT_MUL = 1.3; // X28 FLIPPER — parade au rattrapage : vitesse ×1,3
const ULTI_CATCH_ANG = Math.PI / 3; // X28 FLIPPER — bord de la raquette : jusqu'à 60°
const ULTI_ORB_BOSS = 0.25;   // X28 FLIPPER — rattrapage : +25 % du pot initial au budget boss
const ULTI_ORB_BOSS_CAP = 3;  // X28 FLIPPER — plafond du budget : 3 × le pot initial
const ULTI_NOVA_R = 520;      // NOVA (Bélier) — rayon MAX des anneaux (px) — X24c : 380 → 520 (les ennemis sont souvent EN HAUT de l'écran)
const ULTI_NOVA_G = 0.8;      // NOVA — durée d'expansion d'un anneau (s)
const ULTI_NOVA_GAP = 0.6;    // NOVA — délai de la 2ᵉ vague après la 1ʳᵉ (s)
const ULTI_NOVA_TOUCH = 40;   // NOVA — X24c : le front MORDÉ la BANDE [rayon − 40 ; rayon + 40] autour de lui
const ULTI_N = 16;            // NUÉE (Porte-essaim) — drones jaillis
const ULTI_NU_BOSS = 4;       // NUÉE — grosses cibles : au plus 4 (répartition RONDE des drones)
const ULTI_SWARM_V = 980;     // NUÉE — vitesse des drones (px/s)
const ULTI_BOMB_R = 340;      // BOMBE (Démolisseur) — rayon de l'onde (px) — X24c : 300 → 340
const ULTI_BOMB_FUSE = 0.9;   // BOMBE — mèche après l'arrivée (s)
const ULTI_BOMB_V = 340;      // BOMBE — vitesse de montée (px/s) — « lente »

const ULTI_BOMB_SPHERE = 14;  // X24b : BOMBE — la sphère lumineuse de 14 px de rayon (couleur du vaisseau) + sa traînée
let ultiForce = null;         // __ultiTest(id) — force l'ultime d'un vaisseau (captures)
let ultiPlan = 'fleche';      // l'ultime ANNONCÉ (figé à l'appel — lisent les flèches)
let ultiKind = 'fleche';      // l'ultime EN VOL (figé au lancement)
let ultiDone = false;         // budget PAYÉ (+ queue d'animation) → sortie
let ultUnit = 0;              // X24b : la part DU POT par éclat (NUÉE — 16 parts)
let ultBiteT = 0;             // horloge des morsures (Rayon/Orbe)
let ultCX = 0, ultCY = 0;     // centre FIGÉ au lancement (NOVA — où le feu naît)
let ultBX = 0, ultBY = 0;     // position de l'ORBE / de la BOMBE en vol
let ultVX = 0, ultVY = 0;     // vitesse de l'ORBE (rebonds)
let ultCatchN = 0;            // X28 FLIPPER — rattrapages FAITS par le vaisseau (sonde __ultiStat)
let ultOrbDmg = 1;            // X28 FLIPPER — multiplicateur de dégâts EN COURS (plafond ×2)
let ultSpd = 0;               // X28 FLIPPER — vitesse COURANTE de l'orbe (px/s)
let ultPot0 = 0;              // X28 FLIPPER — le pot INITIAL (plafond du budget boss ×3)
let ultBlastT = 9e9;          // BOMBE — horloge de l'explosion (figée au lancement)
let ultBombed = false;        // BOMBE — l'onde est déjà payée ?
let ultNovaPaid = 0;          // NOVA — bits des vagues DÉJÀ payées (1 | 2)
let ultTagN = 0;              // NOVA — tag unique par lancement (fronts qui mordent UNE fois)
let ultEchoT = 0;             // ARB4 ÉCHO (Nova III) — le REPÈTE de 1 s avant le REPASSE
let ultEchoDone = false;      // …le REPASSE a-t-il déjà eu lieu ? (UNE fois par ultime)
let ultEchoBase = 0;          // …raidTime du REPASSE — sa géométrie NAÎT ICI
let ultSplitN = 0;            // ARB4 MULTIBILLE (Orbe III) — le label ne dit QUE la 1ʳᵉ division
let ultBossPot = 0;           // X24b : LE POT GROSSES CIBLES de l'ultime en vol (boss · station) — raidBudget n'est plus que SON reste
const ULTI_N_MAX = 28;                  // C1 NUÉE DENSE (pe-dense) : 16 + les 12 de la carte — le PLAFOND des pools
const ultDX = new Float32Array(ULTI_N_MAX); // NUÉE — positions des drones
const ultDY = new Float32Array(ULTI_N_MAX);
const ultDA = new Uint8Array(ULTI_N_MAX);   // 0 OFF · 1 EN VOL · 2 ÉCLATÉ
const ultDT = new Array(ULTI_N_MAX).fill(null); // la proie de chaque drone (créée AU CHARGEMENT)
const ultSel = new Int32Array(64);      // tampon de tri/sélection (NUÉE, fronts, onde)
const ultBW = new Float32Array(64);     // BOMBE — poids décroissants de l'onde
const CHAIN_BUF = new Array(64).fill(null); // C1 RÉACTION EN CHAÎNE : les proies NOTÉES avant l'onde (pool FIXE)

/** C1 NUÉE DENSE (pe-dense, PORTE-ESSAIM) : le NOMBRE de drones de l'ULTIME —
 *  les 16 de base + jusqu'à 12 ceux de la carte (les pools ULTI_N_MAX tiennent). */
function ultiDroneN() { return ULTI_N + (cardStats.peDenseN | 0); }

/** X24b — UNE MORSURE d'ultime sur une GROSSE CIBLE : le dégât passe par
 *  addDmg (passif, statistiques + part de l'ultime) et noteDamage (anneau du
 *  DPS réel + journal MONO-CIBLE des boss). PLUS DE MOITIÉ : LE POT EST CELUI
 *  DU BOSS (la station partage) — réparti sur la durée, « pas plus » (le
 *  budget raidBudget borne : ultiPay). */
function ultiHit(tgt, give) {
  let d = give;
  // BO1b — UN ULTIME NE TUE PAS D'UN COUP : sur le BOSS, au plus 20 % de ses PV
  // MAX PAR UTILISATION (compteur `ultiDmg`, remis à ZÉRO à chaque raidLaunch) ;
  // au-delà, les dégâts d'ultime sur ce boss sont IGNORÉS.
  if (tgt.isBoss && tgt.maxHp > 0) {
    const spent = tgt.ultiDmg ?? 0;
    d = Math.min(d, Math.max(0, 0.2 * tgt.maxHp - spent));
    tgt.ultiDmg = spent + d;
    if (d > 0) tgt.ultiAll = (tgt.ultiAll ?? 0) + d; // journal : la part d'ultime (bossLogEnd — `ultiPart`)
  }
  if (!(d > 0)) return; // le plafond de l'appel est atteint : ce coup n'est plus payé
  addDmg(d, true);
  // X26 B5 — L'ULTIME TOUCHE PIÈCES ET CŒUR : le pot frappe la coque (hit) et
  // chaque ancre VIVANTE (pieceHit — dont les dégâts plombent la barre du boss).
  if (tgt.isBoss && tgt.pieces) for (let i = 0; i < tgt.pieces.length; i++) { const p = tgt.pieces[i]; if (p && p.hp > 0) tgt.pieceHit(p, d); }
  const killed = tgt.hit(d);
  noteDamage(d); raidDmg += d;
  if (killed) onEnemyKilled(tgt);
}

/** X24b — GROSSE CIBLE : le BOSS ou la STATION (le colosse) — SEULS cibles
 *  qui reçoivent LE POT ; tout ennemi NON-boss touché MEURT (ultiKill). */
function ultiBig(tgt) { return !!tgt && !tgt.dead && (tgt.isBoss || tgt.type === 'colosse'); } // REV-B : les ennemis ordinaires (dont la STATION) portent leur type dans .type — seuls les BOSS ont .kind ; `.kind` ne testait JAMAIS le colosse

/** X24b — PAIER la part d'une grosse cible : `give`, SANS JAMAIS dépasser le
 *  pot restant (raidBudget) — « au total [le pot], réparti sur la durée.
 *  Pas plus. » Le même chemin de dégâts que d'habitude (ultiHit). */
function ultiPay(tgt, give) {
  if (!tgt || tgt.dead || give <= 0 || raidBudget <= 1e-6) return;
  const g = Math.min(give, raidBudget);
  raidBudget -= g;
  ultiHit(tgt, g);
}

/** X24b — TOUT ennemi NON-boss touché par un ultime MEURT : il reçoit un
 *  dégât égal à SA VIE RESTANTE, par le MÊME chemin de dégâts que d'habitude
 *  (addDmg passif + hit + noteDamage) — les stats, l'or et les morts comptent.
 *  GRATUIT : le budget ne paye que les grosses cibles. Renvoie true si touché. */
function ultiKill(tgt) {
  if (!tgt || tgt.dead) return false;
  const d = Math.max(0, tgt.hp ?? 0);   // la vie RESTANTE — elle meurt sur le coup
  if (d <= 0) return false;
  addDmg(d, true);
  const killed = tgt.hit(d);
  noteDamage(d); raidDmg += d;
  if (killed) onEnemyKilled(tgt);
  return true;
}

/** X24c — LA CIBLE DE LA BOMBE (le vaisseau SUIT la souris : PLUS de cible
 *  souris). LE GROUPE D'ENNEIS LE PLUS DENSE : le centre du cercle de 300 px
 *  qui contient le PLUS d'ennemis vivants — BOSS · STATION comptent ×5.
 *  Balayage O(n²) AU LANCEMENT SEUL (centres candidats = les ennemis vivants,
 *  zéro allocation). Renvoie false si AUCUN ennemi vivant : repli sur 260 px
 *  au-dessus du vaisseau. */
function ultiDensestTarget() {
  let bx = 0, by = 0, bestN = -1;
  const R2 = 300 * 300; // le cercle de recherche (px)
  for (let i = 0, n = swarm.enemies.length; i < n; i++) {
    const e = swarm.enemies[i];
    if (e.dead || e.markT > 0) continue; // pas encore NÉ : pas une cible
    let w = 0;                            // le poids tenu dans SON cercle de 300 px
    for (let j = 0, m = swarm.enemies.length; j < m; j++) {
      const o = swarm.enemies[j];
      if (o.dead || o.markT > 0) continue;
      const dx = e.x - o.x, dy = e.y - o.y;
      if (dx * dx + dy * dy <= R2) w += ultiBig(o) ? 5 : 1; // LE BOSS compte pour 5
    }
    if (w > bestN) { bestN = w; bx = e.x; by = e.y; }
  }
  if (bestN < 0) return false;           // plus personne : l'appelant replie
  ultCX = bx; ultCY = by;
  return true;
}

/** X24 — la DURÉE de l'ultime en vol, par vaisseau. */
function ultiDur() {
  if (ultiKind === 'ricochet') return Math.min(ULTI_ORB_T + ultCatchN * (cardStats.riFlipT || ULTI_CATCH_T), ULTI_CATCH_MAX); // X28 FLIPPER : 4 s + 2 s PAR RATTRAPAGE (plafond 25 s) · C1 : +3-5 s
  if (ultiKind === 'belier') { const wn = cardStats.beNovaW3 ? 3 : 2; const base = ULTI_NOVA_G * wn + ULTI_NOVA_GAP * (wn - 1); return treeFx.k_echo ? base + 1 + base : base; } // NOVA : ≈ 2,2 s · C1 : + un front · ARB4 ÉCHO (Nova III) : + le REPÈTE de 1 s et le REPASSE ENTIER
  if (ultiKind === 'essaim') return treeFx.k_persist ? 7 : 4; // NUÉE : garde-fou — l'explosion TOTALE coupe avant · ARB5 ESSAIM PERSISTANT (Nuée III) : +3 s DE CHASSE
  if (ultiKind === 'demolisseur') return ultBlastT + 0.5;            // BOMBE : mèche + queue d'onde
  if (ultiKind === 'traqueur') return RAID_DUR + (cardStats.trRayonT || 0); // C1 RAYON CONCENTRÉ : la morsure DURE +0,5-1,5 s
  return RAID_DUR;                                                   // ESCADRILLE · RAYON ≈ 2,5 s
}

/** S4 — LE GRAND COUP d'un appel : ≈ RAID_HIT_S s du DPS RÉEL du joueur, ×
 *  POUVOIR (× ARMEMENT — l'ESCADRILLE mord) : TOUT ce qui lisait les héros
 *  (heroFx/heroLvl) se lit DÉSORMAIS sur la ligne POUVOIR. ship.ailMul (la
 *  MAÎTRISE RUCHE, ×1,5) nourrit AUSSI l'ESCADRILLE. */
function raidLump() { return RAID_HIT_S * Math.max(1, realDps()) * pouvoirMul() * armementMul() * (ship.ailMul || 1); }

/** S4 — le REMPLISSAGE de la jauge : POUVOIR se remplit 5 % plus vite tous les
 *  10 niveaux (PLAFOND ×2) ; CADENCE D'ESCADRE (✧ hex1b — l'ex-BATTEUR) se lit
 *  EN PLUS, sans plafond (maîtrise séparée). */
function raidFillMul() { return Math.min(2, 1 + 0.05 * Math.floor(atl.pouvoir / 10)) * treeFx.ailF; }

/** X24b — LE BOUTON HUD PORTE L'ULTIME DU VAISSEAU : son NOM et sa COULEUR
 *  (table ULTIMES) + SON GLYPHE (data-ult → le CSS affiche LE SVG de la forme :
 *  chevrons · trait · cercle · anneau · trois points · mèche) ; l'ANNEAU reste
 *  la jauge. Appelé au lancement de CHAQUE partie (le vaisseau vit dans
 *  x6.ship — clé unique) et par les bancs. */
function ultiHudLabel() {
  const id = ULTIMES[curShipId()] ? curShipId() : 'fleche';
  const u = ULTIMES[id];
  if (raidNomEl) raidNomEl.textContent = u.nom;
  // S2 — LE RAPPEL « DOUBLE-CLIC » PORTE AUSSI LE NOM DE CET ULTIME (bug :
  // « Double-clic : ESCADRILLE » s'affichait pour TOUS les vaisseaux).
  if (raidHintEl) raidHintEl.textContent = `Double-clic : ${u.nom}`;
  // U1 — LA JAUGE DE LA BORNE DROITE PORTE SON NOM AUXSI (« <ultime> · double
  // clic » — la maquette d1), et sa zone explique le geste.
  if (hudUltNomEl) hudUltNomEl.textContent = u.nom;
  if (ultBoxEl) ultBoxEl.title = `Ultime : ${u.nom} — ${u.phrase} — DOUBLE CLIC ou E quand la jauge est pleine`;
  if (raidBtnEl) {
    raidBtnEl.title = `Ultime : ${u.nom} — ${u.phrase} (E) — l'anneau se remplit en dégâts`;
    raidBtnEl.style.setProperty('--ult-c', u.color);
    raidBtnEl.dataset.ult = id;      // X24b : LE GLYPHE de l'ultime (CSS #raid-btn[data-ult=…])
  }
}

/** S4 — FIGE l'entrée et les couloirs DE L'ULTIME : L'ESCADRILLE (LA FLÈCHE)
 *  POP TOUJOURS depuis le BAS. Les CINQ ailiers volent À CHAQUE appel — plus
 *  de héros à débloquer : l'ultime est DISPONIBLE dès la vague 1. La carte
 *  ESCADRILLE ÉLARGIE ne monte plus des RANGS (plafond : les 5 slots) — elle
 *  gonfle LE BUDGET (raidExtra, lu à raidLaunch). */
function raidPlan() {
  const idF = ultiForce ?? curShipId();
  raidExtra = idF === 'fleche' && cardStats.flEsc ? cardStats.flEsc : 0;
  raidEff = AILIER_SLOTS; // S4 : TOUJOURS les CINQ rangs — l'ultime naît avec la partie
  const id = idF;        // __ultiTest(id) force la forme (captures)
  ultiPlan = id;        // l'ultime ANNONCÉ — les flèches/halos le promettent
  if (idF === 'fleche') { // ——— L'ESCADRILLE : couloirs VERTICAUX étalés, V de formation
    raidEntry = -1;      // X24 : TOUJOURS le BAS — plus d'alternance côté
    for (let i = 0; i < AILIER_SLOTS; i++) {
      const c = raidEff > 1 ? i / (raidEff - 1) : 0.5;           // rang dans la formation
      raidTrail[i] = -Math.abs(i - (raidEff - 1) / 2) * 34; // le V : les ailes traînent
      raidLane[i] = W * (0.16 + 0.68 * c) + (Math.random() * 24 - 12); // couloirs étalés
    }
  }
  raidPlanned = true;
  return true; // S4 : RIEN n'est plus « rien de débloqué » — l'appel part TOUJOURS
}

/** X23 — L'APPEL DE L'ESCADRILLE (bouton HUD, touche E, bot du banc) : jauge
 *  PLEINE → les couloirs se FIGENT et l'ANNONCE (RAID_ANNOUNCE s) les promet ;
 *  à zéro, raidLaunch verse LE GRAND COUP. S4 : renvoie TOUJOURS true — plus
 *  de héros à débloquer, l'appel est ouvert dès la vague 1. */
function callRaid() {
  if (state !== 'playing' || raidOn || raidPend > 0 || raidCharge < 1) return false;
  if (!raidPlan()) return false; // fige les couloirs MAINTENANT — les flèches les promettent
  if (treeFx.k_double && raidStocked) { // REV-B DOUBLE APPEL : le SECOND appel CONSOMME la charge stockée — au-delà, la jauge se re-remplit en dégâts
    raidCharge = 0; raidStocked = false;
  } else if (treeFx.k_double) { // ARB3 DOUBLE APPEL (Pouvoir III) : l'ultime se STOCKE — une CHARGE SURVIT à l'appel
    raidCharge = 1; raidStocked = true;
  } else {
    raidCharge = 0;
  }
  if (treeFx.k_double) { spawnPickLabel('DOUBLE APPEL', '#ffd166', ship.x, ship.y - 58); play('coreHit', 0.6, 1); }
  raidPend = RAID_ANNOUNCE; raidAnnT = RAID_ANNOUNCE;
  play('raidWarn', 0.5, 1);
  return true;
}

/** S4 — LE PIQUÉ : lancement effectif. Relit les couloirs FIGÉS par l'annonce
 *  et FIGE le budget du GRAND COUP (≈ RAID_HIT_S s du DPS réel × POUVOIR ×
 *  ARMEMENT) : il se verse PENDANT le passage, PAR SES TIRS (E1 — traçantes ;
 *  la part par tir est FIGÉE ici, raidShotPart).
 *  X24 : l'ultime part dans SA forme (ultiKind = ultiPlan) — chaque vaisseau
 *  initialise SON état ici (orbe, bombe, drones…), tableaux préalloués. */
function raidLaunch(re = false) { // SAUT2b : `re` — DOUBLE ULTIME, le SECOND déclenchement (+1 s)
  if (raidOn && !re) return true; // …il REMPLACE le passage en cours : l'ultime SE REJOUE
  if (!raidPlanned && !raidPlan()) return false;
  raidPlanned = false;
  // S4 — L'ESCADRILLE VOLE ENTIÈRE : les CINQ ailiers sont TOUJOURS là (plus de
  // héros à engager). La carte ESCADRILLE ÉLARGIE ne monte plus des RANGS —
  // elle gonfle LE BUDGET (escF = les ailiers « ajoutés », en pot seulement).
  const escF = ultiPlan === 'fleche' ? raidExtra : 0;
  const n = AILIER_SLOTS;
  raidN = Math.max(1, n); // S4 : TOUJOURS les CINQ voleurs — le partage est FIXE
  // X24b — LE PLAFOND DE PART EST MORT (il écrasait le budget en début de
  // partie : un ultime versait 1 à 16 points). LE BUDGET N'EST PLUS QU'UNE PART
  // POUR LES GROSSES CIBLES (BOSS · STATION) : RAID_HIT_S × bossBaseDps() ×
  // POUVOIR (× ARMEMENT), RÉPARTI sur la durée — « pas plus ». Tout ennemi
  // NON-boss touché MEURT GRATIS (ultiKill : dégât = sa vie restante — stats,
  // or et morts comptent). UN ULTIME SE SENT.
  // X24c — CONTRE UN BOSS LE POT DOUBLE (≈ 20 s de dégâts) : « le joueur veut
  // que les ultimes fassent BEAUCOUP de dégâts ».
  ultBossPot = 2 * RAID_HIT_S * Math.max(1, bossBaseDps()) * pouvoirMul() * armementMul() * (ship.ailMul || 1);
  ultBossPot *= 1 + escF;      // C2 : ESCADRILLE ÉLARGIE — le pot monte de {30/60/100} % (flEsc porte DIRECTEMENT le %)
  raidBudget = ultBossPot;                    // …la part grosses cibles RESTANTE à verser

  // ——— X24 : LA FORME DE L'ULTIME SE FIGE ICI ————————————————————————————
  ultiKind = ultiPlan;
  ultiForce = null;         // la capture a servi : la table reprend la main
  ultiDone = false; ultBiteT = 0; ultBombed = false;
  ultCatchN = 0; ultOrbDmg = 1; // X28 FLIPPER : les rattrapages et leur buff repartent NU
  ultNovaPaid = 0; ultTagN++; // tag neuf : les fronts du NOVA mordent UNE fois
  if (swarm.boss) swarm.boss.ultiDmg = 0; // BO1b : le compteur d'ULTIME SUR LE BOSS repart à ZÉRO à CHAQUE déclenchement — au plus 20 % de ses PV max PAR utilisation (plafond lu dans ultiHit)
  ultEchoT = 0; ultEchoDone = false; ultSplitN = 0; // ARB4 : l'ÉCHO (Nova III) et la MULTIBILLE (Orbe III) repartent NU
  if (ultiKind === 'fleche') { // ESCADRILLE — E1 : CHAQUE AILIER TIRE des paires
    // La part du pot PAR TIR est FIGÉE ICI : budget ÷ tirs PRÉVUS (cadence ×
    // durée du passage), partagée entre les ailiers — « le budget fixé au
    // lancement, réparti sur les tirs prévus ». Pool propre (« canvas run +0 »).
    raidShotPart = ultBossPot / (raidN * ULTI_SHOT_RATE * RAID_DUR);
    for (let i = 0; i < AILIER_SLOTS; i++) raidShotT[i] = (0.5 + 0.25 * (i % 3)) / ULTI_SHOT_RATE; // volées décalées — le V reste LISIBLE
    raidShotN = 0; raidShotOn.fill(0);
  } else if (ultiKind === 'traqueur') { // RAYON : le pot se verse ÉTALE par morsures (2,5 s)
    shake = Math.max(shake, 0.22);  // le léger tremblement de la NAISSANCE
  } else if (ultiKind === 'ricochet') { // ORBE GÉANTE : monte, avec un angle vif
    ultBX = ship.x; ultBY = Math.max(ULTI_ORB_R, ship.y - 30);
    ultSpd = ULTI_ORB_V;               // X28 : vitesse CONSTANTE (~520 px/s) — sauf parade
    ultVX = (Math.random() < 0.5 ? -1 : 1) * ULTI_ORB_V * 0.5;
    ultVY = -Math.sqrt(ULTI_ORB_V * ULTI_ORB_V - (ULTI_ORB_V * 0.5) ** 2);
    ultPot0 = raidBudget;              // X28 FLIPPER : le pot INITIAL (plafond du budget ×3)
    for (let sE = 0; sE < 2; sE++) ORB_E[sE].on = false; // ARB4 MULTIBILLE : les orbes ÉCHO meurent avec l'ultime
  } else if (ultiKind === 'belier') { // NOVA : le feu naît AUTOUR DU VAISSEAU (centre FIGÉ)
    ultCX = ship.x; ultCY = ship.y - 8;
  } else if (ultiKind === 'essaim') { // NUÉE : les 16 drones choisissent leur proie
    ultUnit = raidBudget / ultiDroneN();   // C1 : UN part DU POT PAR ÉCLAT (grosses cibles) — la nuée DENSE partage FIN
    ultiSwarmLaunch();
  } else if (ultiKind === 'demolisseur') { // BOMBE : la cible se FIGE à l'appel
    // X24c — PLUS DE CIBLE SOURIS : le vaisseau SUIT la souris, donc viser la
    // souris ferait EXPLOSER la bombe sur le joueur. La cible est TOUJOURS le
    // groupe LE PLUS DENSE (cercle de 300 px) — sinon 260 px au-dessus.
    if (!ultiDensestTarget()) { ultCX = ship.x; ultCY = ship.y - 260; }
    ultBX = ship.x; ultBY = ship.y - 18;           // elle monte de la coque
    const d = Math.hypot(ultCX - ultBX, ultCY - ultBY);
    ultBlastT = Math.max(0.7, d / ULTI_BOMB_V) + ULTI_BOMB_FUSE; // montée lente + mèche
    shake = Math.max(shake, 0.12);
  } else ultUnit = 0;
  raidOn = true; raidTime = 0; raidAnnT = 0; raidPend = 0;
  if (singuP('ultime') && !re) singuUltRe = SINGU_ULT_RE; // SAUT2b DOUBLE ULTIME : un second déclenchement 1 s plus tard
  dbUltiStart();          // DB1 : l'ULTIME part — son dégât se clotûra au suivant
  raidCalls++;
  return true;
}

/** X24b — NUÉE (Porte-essaim) : RÉPARTIT les 16 drones. GROSSES CIBLES D'ABORD
 *  : si un BOSS / une STATION est vivant, TOUS les drones le/la MALENT en
 *  répartition RONDE — LE POT y va EN ENTIER, étalé sur la durée de vol (chaque
 *  éclat paie sa seizingième part). Sans grosse cible : proie LA PLUS PROCHE
 *  d'abord (tri de sélection partiel, tampon préalloué — zéro allocation) et
 *  chaque drone MEURT dans sa proie (règle 1 — dégât = vie restante). */
function ultiSwarmLaunch() {
  const n = swarm.enemies.length;
  let cnt = 0;                                        // les proies CHOISIES (tampon ultSel)
  for (let i = 0; i < n && cnt < ULTI_NU_BOSS; i++) { // ——— les grosses cibles D'ABORD
    const e = swarm.enemies[i];
    if (!e.dead && ultiBig(e)) ultSel[cnt++] = i;
  }
  if (!cnt) {                                         // ——— sinon : les PLUS PROCHES d'abord
    for (let pick = 0; pick < ultiDroneN() && cnt < n; pick++) { // C1 : la nuée DENSE choisit AUTANT de proies
      let best = -1, bs = 1e18;
      for (let i = 0; i < n; i++) {
        const e = swarm.enemies[i];
        if (e.dead || e.markT > 0) continue; // pas encore NÉ : pas de proie
        let dup = false;
        for (let s = 0; s < cnt; s++) if (ultSel[s] === i) { dup = true; break; }
        if (dup) continue;
        const dx = e.x - ship.x, dy = e.y - ship.y;
        const s2 = dx * dx + dy * dy;
        if (s2 < bs) { bs = s2; best = i; }
      }
      if (best < 0) break;                   // plus de proie : les slots restants éclatent
      ultSel[cnt] = best; cnt++;
    }
  }
  let k = 0;
  for (let d = 0; d < ultiDroneN(); d++) {       // C1 : répartition RONDE — chaque drone de la carte aussi
    const tgt = cnt > 0 ? swarm.enemies[ultSel[k++ % cnt]] : null;
    ultDT[d] = tgt;
    ultDX[d] = ship.x + (d - ultiDroneN() / 2) * 3; // jaillissent de la coque, en éventail — CENTRÉ sur la nuée
    ultDY[d] = ship.y - 6;
    ultDA[d] = tgt ? 1 : 2;                // sans proie : l'éclat naît déjà PAYÉ
  }
}

/** X24b — RAYON (Traqueur) : la colonne de 70 px mord TOUT ce qu'elle contient
 *  — règle 1 : les NON-boss MEURENT (dégât = vie restante, gratuit) ; le BOSS /
 *  la STATION reçoivent LE POT ÉTALÉ sur les morsures du jet (≈ 2,5 s). */
function ultiRayTick(wdt) {
  ultBiteT += wdt;
  const ticks = ULTI_RAY_T / ULTI_RAY_BITE; // le nombre de morsures du jet
  while (ultBiteT >= ULTI_RAY_BITE) {
    ultBiteT -= ULTI_RAY_BITE;
    const hw = (ULTI_RAY_W * (cardStats.trRayonW || 1)) / 2; // C1 RAYON CONCENTRÉ : la colonne ÉLARGIT (+15-50 %) — morsure comme dessin
    let cnt = 0, bigN = 0;                   // tout ce que tient la colonne
    for (let i = 0, n = swarm.enemies.length; i < n; i++) {
      const e = swarm.enemies[i];
      if (!e.dead && e.y <= ship.y + 20 && Math.abs(e.x - ship.x) <= hw + e.t.w / 2) { cnt++; if (ultiBig(e)) bigN++; }
    }
    if (!cnt) continue;                    // colonne vide : la morsure ATTEND (école raid)
    const give = raidBudget / ticks;        // la part grosses cibles, ÉTALE sur la durée
    for (let i = 0, n = swarm.enemies.length; i < n; i++) {
      const e = swarm.enemies[i];
      if (e.dead || !(e.y <= ship.y + 20 && Math.abs(e.x - ship.x) <= hw + e.t.w / 2)) continue;
      if (treeFx.k_raybr) e.burnS = 3; // ARB3 RAYON BRÛLANT (Rayon III) : la traversée ALLUME 3 s de feu
      if (ultiBig(e)) ultiPay(e, give / Math.max(1, bigN)); // grosses cibles : LE POT
      else ultiKill(e);                     // règle 1 : MEURT (dégât = vie restante)
    }
    shake = Math.max(shake, 0.1);          // …le léger tremblement pendant qu'il tombe
  }
}

/** ARB4 MULTIBILLE (orbe III) : l'ORBE touchée par la coque SE DIVISE EN 2 —
 *  deux orbes ÉCHO (demi-taille) qui reprennent SA règle : ils rebondissent sur
 *  les bords et tuent les NON-boss traversés (LE POT reste à l'orbe MÈRE). Pool
 *  FIXE de deux alvéoles (module) : zéro allocation en boucle chaude. */
const ORB_E = [
  { on: false, x: 0, y: 0, vx: 0, vy: 0 },
  { on: false, x: 0, y: 0, vx: 0, vy: 0 },
];

/** La DIVISION : deux orbes ÉCHO naissent du point de rattrapage et ouvrent
 *  leur vol en ÉVENTAIL (±42° — la même loi que le flipper, en moins large). */
function orbEchoSpawn(x, y) {
  for (let s = 0; s < 2; s++) {
    const o = ORB_E[s];
    if (o.on) continue;               // le pool est PLEIN : l'orbe MÈRE reste unique
    o.on = true; o.x = x; o.y = y;
    const aE = (s ? 1 : -1) * ULTI_CATCH_ANG * 0.7;
    o.vx = Math.sin(aE) * ULTI_ORB_V;
    o.vy = -Math.cos(aE) * ULTI_ORB_V * 0.8; // vers le HAUT comme leur mère
  }
}

/** Le VOL des orbes ÉCHO : rebonds de CÔTÉ, rule 1 sur les NON-boss traversés
 *  (dégât = vie restante — ultiKill), extinction par le HAUT et le BAS. */
function orbEchoTick(wdt) {
  const rE = ULTI_ORB_R * 0.5;        // leur peau est DEMI-taille
  const rrE = (rE + 26) * (rE + 26);
  for (let s = 0; s < 2; s++) {
    const o = ORB_E[s];
    if (!o.on) continue;
    o.x += o.vx * wdt; o.y += o.vy * wdt;
    if (o.x < rE) { o.x = rE; o.vx = Math.abs(o.vx); }
    else if (o.x > W - rE) { o.x = W - rE; o.vx = -Math.abs(o.vx); }
    if (o.y < rE) { o.y = rE; o.vy = Math.abs(o.vy); } // le HAUT renvoie (comme la mère)…
    else if (o.y > H + rE * 2) { o.on = false; continue; } // …le BAS est OUVERT (école X28)
    for (let i = 0, n = swarm.enemies.length; i < n; i++) {
      const e = swarm.enemies[i];
      if (e.dead || ultiBig(e)) continue; // grosses cibles : le pot est à la MÈRE
      const dx = e.x - o.x, dy = e.y - o.y;
      if (dx * dx + dy * dy <= rrE) ultiKill(e); // règle 1 : MEURT
    }
  }
}

/** X24b — ORBE GÉANTE (Ricochet) : Rebondit sur les bords de l'arène et
 *  TRAVERSE les ennemis — règle 1 : les NON-boss touchés MEURENT ; le BOSS /
 *  la STATION reçoivent LE POT ÉTALÉ sur les morsures (0,15 s).
 *  X28 FLIPPER : le bord BAS n'est plus un mur — l'orbe qui en sort DISPARAÎT
 *  (fin de l'ultime) ; le VAISSEAU est une RAQUETTE : chaque rattrapage ajoute
 *  +2 s de vie et +10 % de dégâts (plafond +100 %, durée totale 25 s) — et la
 *  PARADE active au contact fait un rattrapage PARFAIT (vitesse ×1,3, +25 %). */
function ultiOrbTick(wdt) {
  ultBX += ultVX * wdt; ultBY += ultVY * wdt; // — le VOL avec rebonds
  const r = ULTI_ORB_R;
  if (ultBX < r) { ultBX = r; ultVX = Math.abs(ultVX); }
  else if (ultBX > W - r) { ultBX = W - r; ultVX = -Math.abs(ultVX); }
  if (ultBY < r) { ultBY = r; ultVY = Math.abs(ultVY); }
  else if (ultBY > H + r) { ultiDone = true; return; } // X28 FLIPPER : le BAS est OUVERT — l'orbe EST SORTIE
  else if (ultVY > 0 && ultiOrbTouch()) ultiOrbCatch(); // X28 FLIPPER : la coque REBONDIT l'orbe
  ultBiteT += wdt;                        // — les MORSURES traversantes
  const life = Math.min(ULTI_ORB_T + ultCatchN * (cardStats.riFlipT || ULTI_CATCH_T), ULTI_CATCH_MAX); // C1 FLIPPER : la vie SUIT la carte
  const bites = Math.max(1, life / ULTI_ORB_BITE); // le pot se verse ÉTALE sur la vie COURANTE (X28)
  while (ultBiteT >= ULTI_ORB_BITE) {
    ultBiteT -= ULTI_ORB_BITE;
    const rr = r + 26, rr2 = rr * rr;     // sa peau + la coque de la proie
    let cnt = 0, bigN = 0;                // ce que l'orbe TRAVERSE
    for (let i = 0, n = swarm.enemies.length; i < n; i++) {
      const e = swarm.enemies[i];
      if (e.dead) continue;
      const dx = e.x - ultBX, dy = e.y - ultBY;
      if (dx * dx + dy * dy <= rr2) { cnt++; if (ultiBig(e)) bigN++; }
    }
    if (!cnt) continue;                    // vide : l'orbe continue, la morsure attend
    const give = (raidBudget / bites) * ultOrbDmg; // X28 : la part grosses cibles, ÉTALE — les RATTRAPAGES la gonflent
    for (let i = 0, n = swarm.enemies.length; i < n; i++) {
      const e = swarm.enemies[i];
      if (e.dead) continue;
      const dx = e.x - ultBX, dy = e.y - ultBY;
      if (dx * dx + dy * dy <= rr2) {
        if (ultiBig(e)) ultiPay(e, give / Math.max(1, bigN)); // grosses cibles : LE POT
        else ultiKill(e);                  // règle 1 : MEURT (dégât = vie restante)
      }
    }
  }
}

/** X28 FLIPPER — l'orbe qui DESCEND touche-t-elle la coque ? (cercle × boîte
 *  du vaisseau — halfW/halfH posés par setHit). */
function ultiOrbTouch() {
  const cx = Math.max(ship.x - ship.halfW, Math.min(ultBX, ship.x + ship.halfW));
  const cy = Math.max(ship.y - ship.halfH, Math.min(ultBY, ship.y + ship.halfH));
  const dx = ultBX - cx, dy = ultBY - cy;
  return dx * dx + dy * dy <= ULTI_ORB_R * ULTI_ORB_R;
}

/** X28 FLIPPER — LE RATTRAPAGE : l'orbe touche la coque → elle REBONDIT vers
 *  le haut comme sur un flipper — l'ANGLE dépend du point d'impact (centre =
 *  vertical, bord = jusqu'à 60°) ; le vaisseau ne prend AUCUN dégât de l'orbe.
 *  Chaque rattrapage : +2 s de vie (ultiDur), +10 % de dégâts sur la suite
 *  (plafond +100 %) et, contre un boss, +25 % du pot initial au budget (plafond
 *  ×3). PARADE active (ship.actT) → rattrapage PARFAIT : vitesse ×1,3, +25 %,
 *  flash DORÉ. Garde-fou : la vitesse reste celle du vol (~520 px/s ; ×1,3 une
 *  fois la parade venue) — l'orbe ne devient jamais folle. */
function ultiOrbCatch() {
  const perfect = ship.actT > 0;          // la PARADE (geste du Ricochet) tient ?
  ultCatchN++;
  ultOrbDmg = Math.min(ULTI_CATCH_DMG_CAP, ultOrbDmg + (perfect ? 0.25 : (cardStats.riFlipD || ULTI_CATCH_DMG))); // C1 FLIPPER : +15-25 % au lieu de +10
  raidBudget = Math.min(ultPot0 * ULTI_ORB_BOSS_CAP, raidBudget + ultPot0 * ULTI_ORB_BOSS);
  if (perfect) {
    ultSpd = ULTI_ORB_V * ULTI_PERFECT_MUL; // la raquette CHARGE : ×1,3 (garde-fou)
    shake = Math.max(shake, 0.2);           // le flash DORÉ se SENT
    particles.burst(ultBX, ship.y - ship.halfH, '#ffd166', 10);
    play('shieldHit', 1.3, 0.9);            // clairon : rattrapage PARFAIT
  } else {
    particles.burst(ultBX, ship.y - ship.halfH, PATRONS.cer.couleur, 6);
    play('shieldHit', 0.9, 0.6);            // le « toc » du rebond
  }
  const off = Math.max(-1, Math.min(1, (ultBX - ship.x) / (ship.halfW + 12)));
  const a = off * ULTI_CATCH_ANG;           // centre → vertical ; bord → 60°
  ultVX = Math.sin(a) * ultSpd; ultVY = -Math.cos(a) * ultSpd; // vers le HAUT
  ultBY = ship.y - ship.halfH - ULTI_ORB_R; // repart SUR la coque (jamais dedans)
  if (treeFx.k_multibille) {                // ARB4 MULTIBILLE (orbe III) : l'orbe
    orbEchoSpawn(ultBX, ultBY);             // TOUCHÉE par la coque SE DIVISE EN 2
    if (!ultSplitN) {                       // — deux orbes ÉCHO ouvrent leur vol.
      ultSplitN = 1;                        // Le label ne dit QU'À LA PREMIÈRE :
      spawnPickLabel('MULTIBILLE', '#6db9ff', ship.x, ship.y - 58); // les rattrapages suivent SANS bruit.
    }
  }
}

/** X24c — NOVA DE FLAMMES (Bélier) : deux anneaux qui s'élargissent jusqu'à
 *  520 px (0,8 s ; la 2ᵉ vague 0,6 s après). Le front MOR DÈS SON PASSAGE :
 *  tout ennemi dont la distance au centre est entre rayon − 40 et rayon + 40
 *  EST MORDU pendant l'expansion (une morsure par vague × ennemi — tag
 *  préalloué, zéro GC) : règle 1 — les NON-boss MEURENT (dégât = vie restante) ;
 *  le BOSS / la STATION reçoivent SA MOITIÉ DU POT par vague (l'autre moitié à
 *  l'autre vague). CAUSE DU BÉLIER À 0 (v0.39.1) : X24b COLLECTAIT les ennemis
 *  traversés puis ne RULEAIT QU'À L'ÉTAPE FINALE — or les mordus de mid-course
 *  portaient déjà leur tag : la passe finale ne Collectait plus QUE la bande du
 *  dernier tick (souvent vide) → `if (!cnt) continue` — ZÉRO DÉGÂT. Le front
 *  mord SA BANDE à chaque tick : plus rien ne se perd. */
function ultiNovaTick(wdt = 0) {
  // C1 NOVA ÉLARGIE (be-nova) : au niveau 3 un TROISIÈME front — et le rayon
  // de chaque front GROSSIT de 80-240 px. LE POT SE RÉPART IT entre les fronts
  // (deux vagues : la moitié chacune, comme avant — « pas plus »).
  const wn = cardStats.beNovaW3 ? 3 : 2;
  // ARB4 ÉCHO (nova III) : la NOVA ACHEVÉE SE RÉPÈTE 1 s plus tard À 50 % — le
  // REPASSE rejoue la MÊME géométrie (mêmes fronts, même règle de morsure) avec
  // la MOITIÉ du pot ; ses tags vivent à +100 000 (aucune collision avec les
  // fronts du premier passage). Les horloges vivent au niveau du MODULE : zéro
  // allocation en boucle chaude.
  let echo = false;
  if (treeFx.k_echo && !ultEchoDone) {
    const full = (1 << wn) - 1;                    // tous les fronts du premier passage
    if ((ultNovaPaid & full) === full) {           // …ACHÈVÉE : le REPÈTE de 1 s tourne
      if ((ultEchoT += wdt) >= 1) {
        echo = true; ultEchoDone = true;           // LE REPASSE PART — UNE fois par ultime
        ultEchoBase = raidTime;                    // sa géométrie NAÎT ICI
        spawnPickLabel('ÉCHO', '#ff9f43', ultCX, ultCY - 60); // le retour visuel du REPASSE
        play('bossWarn', 0.5, 1);                  // le cor : la NOVA REVIENT
      }
    } else ultEchoT = 0;                           // fronts en cours : l'horloge REPOSE
  }
  const rMax = ULTI_NOVA_R + (cardStats.beNovaR || 0);
  for (let k = 0; k < wn; k++) {
    let t0 = k === 0 ? 0 : ULTI_NOVA_G * k + ULTI_NOVA_GAP * k; // vague k — le V existait : 0, G+GAP
    if (echo) t0 += ultEchoBase;                 // ARB4 ÉCHO : la même géométrie naît À PARTIR d'ICI
    const tt = raidTime - t0;
    if (tt < 0) continue;                    // cette vague n'est pas née
    if (!echo && (ultNovaPaid & (1 << k))) continue; // …son front a déjà tout mordu (l'ÉCHO, lui, REPASSE)
    const tag = echo ? 100000 + ultTagN * 2 + k : ultTagN * 2 + k; // ARB4 ÉCHO : tags du REPASSE
    const r = Math.min(1, tt / ULTI_NOVA_G) * rMax; // rayon du front (0 → rMax px — C1 : +80-240)
    const lo = r - ULTI_NOVA_TOUCH, hi = r + ULTI_NOVA_TOUCH; // la BANDE du front
    let cnt = 0, bigN = 0;                   // mordus CE TICK · grosses cibles
    for (let i = 0, n = swarm.enemies.length; i < n && cnt < 64; i++) {
      const e = swarm.enemies[i];
      if (e.dead || e.ultW === tag) continue; // déjà mordu par CETTE vague
      const dx = e.x - ultCX, dy = e.y - ultCY;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < lo || d > hi) continue;        // hors de la bande : pas encore mordu
      e.ultW = tag; ultSel[cnt++] = i; if (ultiBig(e)) bigN++;
    }
    if (cnt) {                               // ——— la bande MORD MAINTENANT
      const pot = (ultBossPot / wn) * (echo ? 0.5 : 1); // chaque vague : SA PART DU POT · ARB4 ÉCHO : le REPASSE mord À 50 %
      for (let s = 0; s < cnt; s++) {
        const e = swarm.enemies[ultSel[s]];
        if (ultiBig(e)) ultiPay(e, pot / Math.max(1, bigN)); // grosses cibles : SA PART
        else ultiKill(e);                    // règle 1 : MEURT (dégât = vie restante)
      }
    }
    if (!echo && tt >= ULTI_NOVA_G) ultNovaPaid |= 1 << k; // front achevé : la vague est MORTE
  }
}

/** X24b — NUÉE (Porte-essaim) : chaque drone FONCE sur sa proie et EXPLOSE en
 *  petit éclat — grosses cibles : sa seizingième part DU POT (le pot y va en
 *  entier si le boss/station est la proie de tous) ; les autres MEURENT. */
function ultiSwarmTick(wdt) {
  let paid = 0;                              // drones déjà ÉCLATÉS (sortie anticipée)
  const col = (ULTIMES.essaim ?? ULTIMES.fleche).color;
  for (let d = 0; d < ultiDroneN(); d++) { // C1 : la nuée DENSE CHASSE elle aussi
    if (ultDA[d] === 2) { paid++; continue; }
    let tgt = ultDT[d];
    if (!tgt || tgt.dead) {                  // proie tombée : la plus proche sinon
      tgt = nearestEnemy(ultDX[d], ultDY[d]);
      ultDT[d] = tgt;
    }
    if (!tgt) {                             // plus personne : petit éclat sans dégât
      ultDA[d] = 2; paid++;
      particles.burst(ultDX[d], ultDY[d], col, 4);
      continue;
    }
    const dx = tgt.x - ultDX[d], dy = tgt.y - ultDY[d];
    const dist = Math.hypot(dx, dy) || 1;
    if (dist <= 26 + (tgt.t.w || 30) / 2) { // — CONTACT : l'éclat rule sa part
      ultDA[d] = 2; paid++;
      particles.burst(tgt.x, tgt.y, col, 6); // « explose en petit éclat »
      if (tgt.headBite) tgt.headBite(ultDX[d], ultDY[d], 26); // BX6 : la NUÉE mord les TÊTES au contact (la leçon du Tisserand : toute source paie)
      if (tgt.facetBite) tgt.facetBite(ultDX[d], ultDY[d], 26); // BX7 : la NUÉE mord les FACETTES du PRISME — idem, toute source paie
      if (ultiBig(tgt)) ultiPay(tgt, ultUnit); // grosses cibles : sa part DU POT
      else ultiKill(tgt);                      // règle 1 : MEURT (dégât = vie restante)
      continue;
    }
    const st = Math.min(ULTI_SWARM_V * (cardStats.peRapide || 1) * wdt, dist); // C1 ESSAIM RAPIDE : la charge ACCLÉLÈRE — vers sa proie
    ultDX[d] += (dx / dist) * st;
    ultDY[d] += (dy / dist) * st;
    // G1 : la NUÉE reste À PORTÉE — au-delà de DRONE_LEASH px du vaisseau,
    // l'éclat REVIENT vers lui (la corde borne toute expédition).
    const ux = ultDX[d] - ship.x, uy = ultDY[d] - ship.y;
    const ul = Math.hypot(ux, uy);
    if (ul > DRONE_LEASH) {
      const us = Math.min(ul - DRONE_LEASH, ULTI_SWARM_V * (cardStats.peRapide || 1) * wdt);
      ultDX[d] -= (ux / ul) * us; ultDY[d] -= (uy / ul) * us;
    }
  }
  if (paid === ultiDroneN()) ultiDone = true;      // tout est tombé : sortie immédiate
}

/** X24c — GROSSE BOMBE (Démolisseur) : monte du vaisseau vers le point FIGÉ
 *  (LE groupe LE PLUS DENSE — cercle de 300 px, sinon 260 px au-dessus),
 *  mèche de 0,9 s PUIS l'onde de 340 px — règle 1 : tout NON-boss dans l'onde
 *  MEURT (dégât = vie restante) ; le BOSS / la STATION reçoivent LE POT au poids
 *  (100 % au centre, 50 % au bord — « pas plus »), flash LOCAL + onde de choc
 *  blanc-violet + LE tremblement fort. */
function ultiBombTick(wdt) {
  if (ultBombed) return;                     // l'onde anime seule — le dur la clôt
  const dx = ultCX - ultBX, dy = ultCY - ultBY;
  const dist = Math.hypot(dx, dy);
  if (dist > ULTI_BOMB_V * wdt) {            // — la MONTÉE lente
    ultBX += (dx / dist) * ULTI_BOMB_V * wdt;
    ultBY += (dy / dist) * ULTI_BOMB_V * wdt;
    return;
  }
  ultBX = ultCX; ultBY = ultCY;
  if (raidTime < ultBlastT) return;          // — la MÈCHE de 0,9 s brûle
  ultBombed = true;                          // ——— L'EXPLOSION, en UNE passe
  const bR = ULTI_BOMB_R + (cardStats.deSuperR || 0); // C1 SUPERBOMBE : l'onde GROSSIT (+60-180 px)
  let bigN = 0, sumW = 0;                    // grosses cibles dans l'onde (boss · station)
  for (let i = 0, n = swarm.enemies.length; i < n && bigN < 64; i++) {
    const e = swarm.enemies[i];
    if (e.dead) continue;
    const ddx = e.x - ultBX, ddy = e.y - ultBY;
    const d = Math.hypot(ddx, ddy) - (e.t.w || 0) / 2; // la coque compte depuis son bord
    if (d > bR) continue;
    if (!ultiBig(e)) { ultiKill(e); continue; } // règle 1 : MEURT (vie restante) — gratuit
    const w = Math.max(0.5, 1 - 0.5 * (Math.max(0, d) / bR)); // 100 % → 50 %
    ultSel[bigN] = i; ultBW[bigN] = w; bigN++; sumW += w;
  }
  if (bigN) {                                // LE POT se RÉPARTIT au poids — « pas plus »
    for (let s = 0; s < bigN; s++) ultiPay(swarm.enemies[ultSel[s]], ultBossPot * ultBW[s] / sumW);
  }
  raidBudget = 0;
  spawnFlash(ultBX, ultBY, 190);             // lueur locale (l'école des gros booms) — le DISQUE est à drawUltiFX
  particles.burst(ultBX, ultBY, '#fff6d6', 24);
  particles.burst(ultBX, ultBY, (ULTIMES.demolisseur ?? ULTIMES.fleche).color, 18);
  shake = Math.max(shake, 0.62);             // LE tremblement FORT de la spec
  play('killBig', 0.8, 1);                   // le même boom que les boss — il en est un
  // C1 SUPERBOMBE (de-superbombe) : 1-3 RÉPLIQUES plus petites AUTOUR de
  // l'onde — la lueur locale et les éclats portent le VISUEL (école des booms).
  const repN = cardStats.deSuperN | 0;
  for (let j = 0; j < repN; j++) {
    const a = 0.7 + (j / Math.max(1, repN)) * Math.PI * 2; // réparties AUTOUR
    const rx = ultBX + Math.cos(a) * bR * 0.55, ry = ultBY + Math.sin(a) * bR * 0.55;
    spawnFlash(rx, ry, bR * 0.4);            // la lueur locale — comme l'onde mère
    particles.burst(rx, ry, '#fff6d6', 10);
    G.blastAt(rx, ry, bR * 0.4, ship.shotBaseDmg() * ship.dmgAct * 2, 0); // la réplique MORD
  }
  // ARB5 TAPIS DE BOMBES (Bombe III) : la bombe tombe en 5 IMPACTS EN LIGNE —
  // quatre impacts AUTOUR du central ; la moquette mord à son tour (règle 1 :
  // le NON-boss MEURT dans l'impact ; les grosses cibles vivent DÉJÀ du POT).
  if (treeFx.k_tapis) {
    const tapR = bR * 0.45, tapR2 = tapR * tapR;
    for (let j = -2; j <= 2; j++) {
      if (!j) continue;                       // le central EST l'onde mère
      const tx2 = ultBX + j * bR * 0.6, ty2 = ultBY;
      spawnFlash(tx2, ty2, tapR);             // la lueur locale — comme l'onde mère
      particles.burst(tx2, ty2, '#fff6d6', 8);
      for (let i = 0, n2 = swarm.enemies.length; i < n2; i++) {
        const e2 = swarm.enemies[i];
        if (e2.dead || ultiBig(e2)) continue; // grosses cibles : le POT les paie déjà
        const ddx = e2.x - tx2, ddy = e2.y - ty2;
        if (ddx * ddx + ddy * ddy <= tapR2) ultiKill(e2); // l'IMPACT tue — règle 1
      }
    }
  }
}

// Q1 (v0.49.4) — raidTarget EST MORT (liste ESLint) : l'ESCADRILLE X24b ne
// cherche PLUS son ennemi par rigole — les couloirs sont FIGÉS par raidLane
// (raidX/raidY écrits par raidTick). Fonction morte supprimée ; `raidEntry`
// reste (constante X24 documentée — « TOUJOURS −1 », écrite au reset).

/** X23 — LE PIQUÉ, tick : LA JAUGE se remplit en DÉGÂTS ; l'APPEL (bouton HUD
 *  / touche E) annonce 0,5 s puis LE PASSAGE part — les couloirs FIGÉS sont
 *  volés en V, les tirs ennemis sont EFFACÉS et LE GRAND COUP se verse PAR SES
 *  TIRS (E1 : traçantes depuis le nez — le contact porte les dégâts). Aucun
 *  passage automatique : la jauge mandate LE JOUEUR. */
function raidTick(wdt) {
  // — LA JAUGE D'APPEL : se remplit avec les dégâts infligés — pleine en
  // ≈ RAID_CHARGE_T s au DPS courant (boss : ×1,25 ; héros : raidFillMul).
  const td = totalDamage();
  const dealt = Math.max(0, td - raidSeen);
  raidSeen = td;
  if (dealt > 0 && !raidOn && raidCharge < 1) {
    const bossF = swarm.boss && !swarm.boss.dead ? 1.25 : 1; // …un peu plus vite pendant les boss
    raidCharge = Math.min(1, raidCharge + dealt / (Math.max(1, realDps()) * RAID_CHARGE_T) * bossF * dflUltF() * raidFillMul() * (cardStats.ulF || 1) * (evtVague && evtVague.id === 'surcharge' ? 3 : 1) * ultFF()); // P1 RECHARGE : la carte monte le RENDement de la jauge (hors plafond atelier ×2) · F2 SURCHARGE : « ton ultime se recharge trois fois plus vite » · PW2 : ×2 PENDANT la déferlante (les kills paient double) · SAUT2b : DOUBLE ULTIME — ×2 en plus
  }
  // — L'ANNONCE tombe à zéro : LE PIQUÉ part (les couloirs sont ceux FIGÉS par
  // l'appel — les flèches les promettaient, le vol les RESPECTE).
  if (raidPend > 0) { raidPend -= wdt; if (raidPend <= 0) raidLaunch(); }
  if (raidAnnT > 0 && !raidOn) raidAnnT -= wdt;
  // — Le bouton HUD « ESCADRILLE » : S4 — VISIBLE DÈS LA VAGUE 1 (l'ultime
  // n'exige PLUS de héros débloqués), PRÊT = pulsation (deux classes, deux
  // gardes de signature — zéro DOM par frame).
  const vis = true; // S4 : plus de portillon « atl.ailier > 0 »
  const rdy = vis && raidCharge >= 1 && !raidOn && raidPend <= 0;
  if (rdy !== raidBtnReady || vis !== raidBtnVis) {
    const becameReady = rdy && !raidBtnReady; // X23c : la PRÊTE vient de tomber…
    raidBtnReady = rdy; raidBtnVis = vis;
    if (raidBtnEl) { raidBtnEl.classList.toggle('hidden', !vis); raidBtnEl.classList.toggle('ready', rdy); }
    // …le RAPPEL « DOUBLE-CLIC » sort UNE FOIS (2 s) — les 3 premières fois.
    if (becameReady && raidHintN < 3) { raidHintN++; raidHintT = 2; if (raidHintEl) raidHintEl.style.opacity = '1'; }
  }
  // X23c — le rappel s'EFFACE tout seul après raidHintT secondes.
  if (raidHintT > 0) { raidHintT -= wdt; if (raidHintT <= 0 && raidHintEl) raidHintEl.style.opacity = '0'; }
  // X23b — L'ANNEAU DE CHARGE DU BOUTON ROND : il SE REMPLIT avec la jauge
  // d'appel (stroke-dashoffset = C × (1 − charge)) — garde au pas de 1 % pour
  // ne jamais toucher le DOM à chaque frame.
  const raidPct = Math.round(raidCharge * 100);
  if (raidPct !== raidRingPct) {
    raidRingPct = raidPct;
    if (raidRingEl) raidRingEl.style.strokeDashoffset = String(RAID_RING_C * (1 - Math.min(1, Math.max(0, raidCharge))));
  }
  if (raidOn) {
    raidTime += wdt;
    // X24 : CHAQUE VAISSEAU DÉPENSE LE BUDGET À SA FAÇON — la forme est FIGÉE
    // au lancement (ultiKind) ; l'escadrille garde son piqué X23 (couloirs).
    if (ultiKind === 'fleche') {
      const f = Math.min(1, raidTime / RAID_DUR);
      // X24 : TOUJOURS depuis le BAS — l'entrée par les côtés est MORTE.
      const y0 = H + 40, span = H + 96; // la sortie par le haut comprise
      for (let i = 0; i < AILIER_SLOTS; i++) { // S4 : les CINQ ailiers volent À CHAQUE appel
        raidX[i] = raidLane[i];
        raidY[i] = y0 - span * f - raidTrail[i]; // le V traîne : les ailes baissent T le chef
      }
      // ——— E1 LA MITRAILLE : chacun vole SA rigole (couloir ± 140 px —
      // ULTI_LANE_HW) et TIRE des paires de traçants depuis SON NEZ ; c'est le
      // CONTACT qui tue (règle 1 : dégât = sa vie restante, gratuit — stats/or/
      // morts comptent) et qui paie les GROSSES CIBLES (SA part du pot FIGÉE au
      // lancement, raidShotPart — le budget borde « pas plus »). Les tirs
      // ennemis sur son passage S'ÉVANOUISSENT comme en X23. Dégâts TOUJOURS
      // passifs (addDmg — c'est de l'artillerie).
      for (let i = 0; i < AILIER_SLOTS; i++) { // S4 : chacun vole SA rigole
        for (let k = ebullets.length - 1; k >= 0; k--) { // L'EFFACEMENT des tirs ennemis
          const eb = ebullets[k];
          if (Math.abs(eb.x - raidX[i]) < 46 && Math.abs(eb.y - raidY[i]) < 46) {
            particles.burst(eb.x, eb.y, AILER_COLORS[i], 3);
            freeBullet(eb); // recyclé — la compaction le retirera d'ebullets
          }
        }
        // E1 — LA MITRAILLE : chaque ailier TIRE des paires de traçants depuis
        // SON NEZ (8 tirs/s, 900 px/s vers le HAUT). Les dégâts PASSENT PAR CES
        // TIRS — règle 1 et part du pot se paient AU CONTACT (raidShotsTick) :
        // LES MORSURES INVISIBLES SONT MORTES (raidCool / RAID_BITE_T).
        raidShotT[i] += wdt;
        const STEP = 1 / ULTI_SHOT_RATE; // la cadence — une VOLÉE = deux tirs FINS côte à côte
        while (raidShotT[i] >= STEP) {
          raidShotT[i] -= STEP;
          const ny = raidY[i] - ULTI_SHOT_NOSE; // depuis le NEZ de l'ailier
          raidShotFire(raidX[i] - 5, ny, i);
          raidShotFire(raidX[i] + 5, ny, i);
          // X11c FORMATION : l'ESCADRE vise ENSEMBLE — chaque volée paie LE BOSS
          if (treeFx.form > 0 && swarm.boss && !swarm.boss.dead) {
            raidShots++;
            ultiPay(swarm.boss, raidShotPart); // S4 : le palier « perforation » (×2) est MORT
          }
        }
      }
    } else if (ultiKind === 'traqueur') ultiRayTick(wdt);        // X24 : RAYON — la colonne de 70 px
    else if (ultiKind === 'ricochet') { ultiOrbTick(wdt); if (treeFx.k_multibille) orbEchoTick(wdt); } // X24 : ORBE GÉANTE — rebonds 4 s · ARB4 MULTIBILLE (orbe III)
    else if (ultiKind === 'belier') ultiNovaTick(wdt);            // X24 : NOVA — deux fronts de feu · ARB4 ÉCHO (nova III) : l'horloge du REPASSE
    else if (ultiKind === 'essaim') ultiSwarmTick(wdt);          // X24 : NUÉE — 16 drones qui chassent
    else if (ultiKind === 'demolisseur') ultiBombTick(wdt);      // X24 : BOMBE — montée, mèche, onde
    // X24 — SORTIE : budget PAYÉ (+ queue d'animation) OU durée MAX atteinte.
    if (ultiDone || raidTime >= ultiDur()) {
      raidOn = false; // la jauge repart À ZÉRO (vidée à l'appel)
      // P1 RAPPEL : X % de chance que la jauge reparte À DEMI-CHARGE (50 %) —
      // le second appel devient à PORTÉE de doigt (la carte EST l'épopée).
      if (cardStats.rapC > 0 && Math.random() < cardStats.rapC) { raidCharge = 0.5; spawnPickLabel('RAPPEL', '#8fd3ff', ship.x, ship.y - 58); } // C2 : le label « RAPPEL » se VOIT
      // ARB3 FORMATION (Escadrille III) : après le passage, les ailiers RESTENT
      // 4 s en formation à côté du vaisseau — ils MITRAILLENT encore (le même
      // pool raidShot* les porte ; le bloc de formation est plus bas).
      if (ultiKind === 'fleche' && treeFx.k_form) { raidFormT = 4; spawnPickLabel('FORMATION', '#e8f0ff', ship.x, ship.y - 58); }
    }
  }
  // ARB3 FORMATION (Escadrille III) — le V se RANGE autour du vaisseau et les
  // ailiers continuent de tirer PENDANT 4 s (zéro allocation : raidX/raidY et
  // le pool de traçants existent déjà pour le passage).
  if (!raidOn && raidFormT > 0) {
    if (ultiKind !== 'fleche') { raidFormT = 0; }
    else {
      raidFormT -= wdt;
      for (let i = 0; i < AILIER_SLOTS; i++) {
        const off = i - (AILIER_SLOTS - 1) / 2;      // le V se referme sur la coque
        raidX[i] = ship.x + off * 52;
        raidY[i] = ship.y - 34 + Math.abs(off) * 18; // les ailes BAISSENT derrière
        raidShotT[i] += wdt;
        const STEP = 1 / ULTI_SHOT_RATE;             // la MÊME cadence que le piqué
        while (raidShotT[i] >= STEP) {
          raidShotT[i] -= STEP;
          const ny = raidY[i] - ULTI_SHOT_NOSE;      // depuis le NEZ de l'ailier
          raidShotFire(raidX[i] - 5, ny, i);
          raidShotFire(raidX[i] + 5, ny, i);
        }
      }
    }
  }
  // E1 — les TRAÇANTS en vol continuent de MONTER même après la sortie du
  // passage : la queue de vol se finit toute seule (zéro alloc par frame).
  if (raidShotN > 0) raidShotsTick(wdt);
}

/** E1 (v0.43.2) — LES PROJECTILES DE L'ESCADRILLE : UN tir naît du NEZ de son
 *  ailier (raidShotFire, pool préalloué — « canvas run +0 ») et monte à
 *  ULTI_SHOT_V px/s SANS REBOND (même Ricochet) : il TRAVERSE l'écran jusqu'en
 *  haut. Au contact — la règle 1 tient : un ennemi NON-BOSS touché MEURT ;
 *  une GROSSE CIBLE (boss · station) reçoit SA part du pot FIGÉE au lancement
 *  (raidShotPart, JAMAIS plus que le pot restant) et le tir S'ÉPUISSE ; les
 *  non-boss MOURANTS sont traversés (le tir continue sa route). Petite
 *  étincelle de la couleur de l'ailier à chaque touche. */
function raidShotFire(x, y, owner) {
  for (let s = 0; s < ULTI_SHOT_SLOTS; s++) {
    if (raidShotOn[s]) continue;      // slot libre — sinon la volée attend
    raidShotOn[s] = 1; raidShotX[s] = x; raidShotY[s] = y; raidShotO[s] = owner;
    raidShotN++;
    return;
  }
}

function raidShotsTick(wdt) {
  if (raidShotN <= 0) return;         // zéro scan quand rien ne vole
  const dy = ULTI_SHOT_V * wdt;       // la montée PAR FRAME — jamais de rebond
  const padY = 8 + dy * 0.5;          // tolérance verticale (gros pas de wdt)
  for (let s = 0; s < ULTI_SHOT_SLOTS; s++) {
    if (!raidShotOn[s]) continue;
    const ny = raidShotY[s] - dy;     // — le tir monte, DROIT vers le HAUT
    if (ny < -26) { raidShotOn[s] = 0; raidShotN--; continue; } // sorti par le haut
    const oi = raidShotO[s];          // ——— LE CONTACT : les dégâts PASSENT ICI
    for (let k = 0, m = swarm.enemies.length; k < m; k++) {
      const e = swarm.enemies[k];
      if (e.dead || e.markT > 0) continue;                     // mort / pas encore NÉ
      if (Math.abs(e.x - raidShotX[s]) > e.t.w / 2 + 4) continue;
      if (Math.abs(e.y - ny) > e.t.h / 2 + padY) continue;
      if (ultiBig(e)) { // grosse cible : SA part du pot, bornée — et le tir S'ÉPUISSE
        particles.burst(raidShotX[s], ny, AILER_COLORS[oi], 4); // l'étincelle de l'ailier
        raidShots++;
        ultiPay(e, raidShotPart);                    // S4 : palier « perforation » MORT — la part est FIGÉE
        raidShotOn[s] = 0; raidShotN--;
        break;
      }
      if (ultiKill(e)) { // règle 1 — le non-boss MEURT ; le tir TRAVERSE
        particles.burst(raidShotX[s], ny, AILER_COLORS[oi], 3);
        raidShots++;
      }
    }
    if (raidShotOn[s]) raidShotY[s] = ny; // sinon : il continue sa route
  }
}

/** X24b — LA FACE VISIBLE DES CINQ AUTRES ULTIMES : chemins et blits SEULS
 *  (NOVA : deux fronts EN ARC — plus de carré sombre, le front va jusque
 *  520 px — X24c) ; zéro canvas, zéro objet créé ici (« canvas run +0 »). */
function drawUltiFX(ctx) {
  const u = ULTIMES[ultiKind] ?? ULTIMES.fleche;
  if (ultiKind === 'traqueur') {          // ——— RAYON : cœur BLANC, bords de la
    const hw = (ULTI_RAY_W * (cardStats.trRayonW || 1)) / 2; // C1 RAYON CONCENTRÉ : la colonne ÉLARGIT (+15-50 %) — morsure comme dessin
    const top = 0, bot = ship.y - 14;     //   part du vaisseau vers le HAUT
    const flick = 0.9 + 0.1 * Math.sin(raidTime * 42); // le vacillement NU
    ctx.globalAlpha = (0.16 + 0.05 * Math.sin(raidTime * 37)) * flick;
    ctx.fillStyle = u.color;              // bord : large lavis couleur
    ctx.fillRect(ship.x - hw, top, hw * 2, bot - top); // LA largeur SUIT la carte
    ctx.globalAlpha = 0.5 * flick;        // intermédiaire
    ctx.fillRect(ship.x - hw * 0.42, top, hw * 0.84, bot - top);
    ctx.globalAlpha = 0.95 * flick;       // cœur blanc étroit
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ship.x - 6, top, 12, bot - top);
    ctx.globalAlpha = 1;
  } else if (ultiKind === 'ricochet') {   // ——— ORBE GÉANTE : orbe couleur + cœurs
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = u.color;
    ctx.beginPath(); ctx.arc(ultBX, ultBY, ULTI_ORB_R, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.arc(ultBX, ultBY, ULTI_ORB_R * 0.52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.arc(ultBX, ultBY, ULTI_ORB_R * 0.24, 0, Math.PI * 2); ctx.fill();
    for (let sE = 0; sE < 2; sE++) {        // ARB4 MULTIBILLE : les orbes ÉCHO (demi-taille)
      const oE = ORB_E[sE];                 // se DESSINENT avec leur mère
      if (!oE.on) continue;
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = u.color;
      ctx.beginPath(); ctx.arc(oE.x, oE.y, ULTI_ORB_R * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.arc(oE.x, oE.y, ULTI_ORB_R * 0.16, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (ultiKind === 'belier') {     // ——— NOVA : DES FRONTS EN ARC (2 passes :
    const wnD = cardStats.beNovaW3 ? 3 : 2; // C1 NOVA ÉLARGIE : au niveau 3, un TROISIÈME front
    const rMaxD = ULTI_NOVA_R + (cardStats.beNovaR || 0); // …et son rayon GROSSIT de 80-240 px
    for (let k = 0; k < wnD; k++) {         // large orange-rouge en 'lighter', alpha 0,5
      const tt = raidTime - (k === 0 ? 0 : ULTI_NOVA_G * k + ULTI_NOVA_GAP * k); // puis fin jaune-blanc
      if (tt < 0 || tt > ULTI_NOVA_G) continue;
      const fr = Math.min(1, tt / ULTI_NOVA_G);
      const r = Math.max(1, fr * rMaxD); // rayon 0 → rMax px en 0,8 s (X24c + C1)
      const fade = fr < 0.7 ? 1 : Math.max(0, 1 - (fr - 0.7) / 0.3); // s'estompe en fin de course
      ctx.globalCompositeOperation = 'lighter'; // — l'ADDITIF du feu
      ctx.globalAlpha = 0.5 * fade;           // PASSE 1 : large orange-rouge
      ctx.strokeStyle = '#ff5a14';            // braise → orange flamme
      ctx.lineWidth = 30 + 16 * fr;           // le front s'ÉPAISIT en grandissant
      ctx.beginPath(); ctx.arc(ultCX, ultCY, r, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.95 * fade;          // PASSE 2 : fin jaune-blanc
      ctx.strokeStyle = '#fff6d6';            // le cœur blanc du front
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(ultCX, ultCY, Math.max(1, r - 8), 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  } else if (ultiKind === 'essaim') {     // ——— NUÉE : les drones EN VOL (triangles)
    ctx.fillStyle = u.color;
    for (let d = 0; d < ultiDroneN(); d++) { // C1 : les drones de la carte SE DESSINENT aussi
      if (ultDA[d] !== 1) continue;
      ctx.beginPath();
      ctx.moveTo(ultDX[d], ultDY[d] - 8);
      ctx.lineTo(ultDX[d] - 5, ultDY[d] + 6);
      ctx.lineTo(ultDX[d] + 5, ultDY[d] + 6);
      ctx.closePath(); ctx.fill();
    }
  } else if (ultiKind === 'demolisseur') { // ——— BOMBE : la SPHÈRE de 14 px (couleur
    if (!ultBombed) {                       //   du vaisseau) + sa traînée, puis flash
      const fuse = raidTime > ultBlastT - ULTI_BOMB_FUSE; // la mèche CRAMPE
      const pu = fuse ? 1 + 0.25 * Math.sin(raidTime * 26) : 1;
      const rr = ULTI_BOMB_SPHERE * pu;     // LA SPHÈRE : 14 px de rayon
      const dx = ultCX - ultBX, dy = ultCY - ultBY; // LA TRAÎNÉE : derrière la sphère,
      const dd = Math.hypot(dx, dy);        //   dans l'axe du vol (zéro allocation)
      if (dd > 2) {
        for (let k = 4; k >= 1; k--) {      //   disques décroissants
          ctx.globalAlpha = Math.max(0, 0.3 - k * 0.06);
          ctx.fillStyle = u.color;
          ctx.beginPath();
          ctx.arc(ultBX - (dx / dd) * k * 13, ultBY - (dy / dd) * k * 13, Math.max(0.5, rr * (1 - k * 0.16)), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 0.3;                // le halo de charge
      ctx.fillStyle = u.color;              // la couleur du vaisseau
      ctx.beginPath(); ctx.arc(ultBX, ultBY, rr * 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;                  // la sphère LUMINEUSE
      ctx.beginPath(); ctx.arc(ultBX, ultBY, rr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';            // …et son cœur lumineux
      ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(ultBX - rr * 0.3, ultBY - rr * 0.3, rr * 0.36, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      const wt = raidTime - ultBlastT;    // depuis l'EXPLOSION (s)
      const bRD = ULTI_BOMB_R + (cardStats.deSuperR || 0); // C1 SUPERBOMBE : le DISQUE suit l'onde
      if (wt < 0.25) {                    // FLASH LOCAL : disque BLANC de 340 px…
        const pop = Math.min(1, wt / 0.06); //   né en 0,06 s, puis
        ctx.globalAlpha = (1 - wt / 0.25) * 0.7; // …s'efface en 0,25 s — JAMAIS l'écran
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(ultBX, ultBY, bRD * pop, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (wt < 0.4) {                     // ONDE DE CHOC : anneau blanc-violet…
        const rr = Math.min(1, wt / 0.4) * bRD; // …0 → l'onde en 0,4 s (X24c + C1)
        ctx.globalAlpha = Math.max(0, 1 - wt / 0.4) * 0.95;
        ctx.strokeStyle = u.color;         // le violet du vaisseau
        ctx.lineWidth = 3 + 11 * (1 - wt / 0.4);
        ctx.beginPath(); ctx.arc(ultBX, ultBY, Math.max(1, rr), 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ffffff';       // …et son liseré BLANC
        ctx.lineWidth *= 0.45;
        ctx.beginPath(); ctx.arc(ultBX, ultBY, Math.max(1, rr * 0.93), 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }
}
let farmShown = false; // le bouton « AFFRONTER LE BOSS » est-il affiché ? (garde du DOM)
let sautShown = false; // X9b : …le bouton « SAUT QUANTIQUE » (garde du DOM, idem)
let sautStalled = false; // X11b-bis : …son PULSE de stagnation (2 boss ratés de suite)
let hudHintShown = null; // SAUT2a : …l'état DU RAPPEL « saut obligatoire à la vague 60 » (garde du DOM — idem)
let sectorN = -1;      // secteur EN Cours (-1 = aucun : la bannière d'entrée se déclenche)
let sectorT = 0;       // horloge du bandeau « SECTEUR n — NOM » (wdt)
const SECTOR_T = 2.6;  // durée du bandeau de secteur (s)
// X11b (retouches §0) : la TAILLE DU BANDEAU est bornée À L'AIRE — mesurée
// UNE FOIS au déclenchement (measureText + réduction), jamais par frame. À
// 1024 px, « SECTEUR 1 — LA CEINTURE · ÉTAGE 2 » passait coupé des deux côtés.
const SECTOR_FONT0 = 34; // px : la taille dessinée quand ça rentre
let sectorFont = SECTOR_FONT0;

// COMBO : chaque kill ouvre une fenêtre ; enchaîner gonfle le multiplicateur.
let combo = 0;        // kills dans la fenêtre courante
let comboT = 0;       // temps restant avant rupture de la chaîne (s)
let comboWindow = COMBO_WINDOW; // fenêtre réelle du run (bonus hangar inclus)

// ——— X7a LE JUICE : SÉRIE DE KILLS + ANNONCES CENTRALES ————————————————
// SÉRIE : les kills ENCHAÎNÉS montent un multiplicateur de SCORE (paliers
// data-driven ci-dessous) ; le compteur vit en haut à droite du HUD et SE
// BRISE si le joueur est touché — bouclier compris (hitShip).
const STREAK_STEP = [10, 25, 50, 90, 140]; // paliers de kills (table)
const STREAK_MUL = [1.25, 1.5, 2, 2.5, 3]; // multiplicateur de score par palier
let streak = 0;       // kills depuis la dernière blessure

/** Lecture de table : le DERNIER palier franchi gagne — zéro allocation. */
function streakMul() {
  let m = 1;
  for (let i = 0; i < STREAK_STEP.length; i++) if (streak >= STREAK_STEP[i]) m = STREAK_MUL[i];
  return m;
}

// ANNONCES : « ÉLITE RARE ! », « DUO ACTIVÉ : … », « BOSS — 50 % »,
// « DERNIÈRE VIE » (rouge pulsant). UNE À LA FOIS, file bornée à 3 : au-delà
// la plus vieille tombe. Le PANNEAU est pré-cuit (buildAnnSprite) ; le texte
// suit la recette néon double-trait des autres bandeaux.
const ANN_T = 1.7;    // durée d'une annonce (s)
const annQueue = [];  // { txt, red } — 3 entrées MAX (littéraux AU déclenchement)
let annCur = null;    // { txt, red } affichée — la file débite dedans
let annT = 0;         // horloge de l'annonce courante (wdt)
let bossHalf = false; // X7a : « BOSS — 50 % » est UN par boss

/** Enfile une annonce centrale (file de 3 — la plus vieille évaporée). */
function announce(txt, red = false) {
  if (annQueue.length >= 3) annQueue.shift();
  annQueue.push({ txt, red });
}

/** CUIT LE PANNEAU des annonces (pré-cuisson) : bande sombre arrondie +
 *  liseré cyan d'interface — le dessin en combat n'est qu'un BLIT. ×2 interne
 *  comme les autres sprites : net sur Retina. */
function buildAnnSprite() {
  const w = 370, h = 54;
  const cv = document.createElement('canvas');
  cv.width = w * 2;
  cv.height = h * 2;
  const g = cv.getContext('2d');
  g.scale(2, 2);
  const r = 14; // rayon des coins
  g.beginPath();
  g.moveTo(r, 0); g.lineTo(w - r, 0); g.quadraticCurveTo(w, 0, w, r);
  g.lineTo(w, h - r); g.quadraticCurveTo(w, h, w - r, h);
  g.lineTo(r, h); g.quadraticCurveTo(0, h, 0, h - r);
  g.lineTo(0, r); g.quadraticCurveTo(0, 0, r, 0);
  g.closePath();
  g.fillStyle = 'rgba(8, 13, 30, 0.88)';
  g.fill();
  g.strokeStyle = 'rgba(69, 247, 232, 0.5)'; // le cyan d'interface : c'est une annonce
  g.lineWidth = 2;
  g.stroke();
}

// Juice : HITSTOP réel (A4), comptage de rafales et scores flottants.
let recentKills = 0;  // kills dans la fenêtre de rafale
let killWin = 0;      // temps restant de cette fenêtre (s)
let killsSfx = 0;     // kills COURANTS : un seul « kill » par frame, au volume
                      // croissant (A5) — flushé en fin d'update. Anti-spam du
                      // synthétiseur conservé : deux frames de rafale d'affilée
                      // ne crispent pas la même detonation.
let killsF = 0;       // TOUS les kills de la frame (nuées comprises) : le
                      // diviseur de budget particules se lit dessus (B).

// ——— HITSTOP (A4+A-bis) : un VRAI gel, en DEUX phases séparées.
// 1. `hitT` : le monde se RETIENT COMPLÈTEMENT (temps ×0) pendant 35 ms
//    (rafale de 4 kills) ou 120 ms (boss) — un demi-ralenti de deux frames
//    ne se voit pas ; un gel VRAI se sent dans les doigts.
// 2. `rampT` : la remontée ease-out ×0,5 → ×1 sur 0,15 s — la sortie du gel
//    se ressent au lieu de claquer d'un coup.
// Flash blanc plein écran RÉSERVÉ aux élites et aux boss (15 %) ; les rafales
// normales ne font qu'un mini-flash 6 % + le mini-zoom 1 %. Cooldown : max un
// hitstop par 0,6 s. Constante de réglage : false = tout coupé (débug).
const JUICE_SLOWMO = true;
let hitT = 0;           // gel restant (s, en TEMPS RÉEL — pas wdt)
let rampT = 0;          // remontée ease-out restante (s, temps réel)
let hitDur = 0;         // durée du gel courant (ratio flash/zoom)
let hitFlash = 0.06;    // intensité du flash blanc du gel courant
let hitCd = 0;          // cooldown : rien ne peut relancer avant la fin
let eliteHitCd = 0;     // R1.3 : l'élite ne gèle qu'UNE fois toutes les 1,5 s
const HIT_RAMP = 0.15;  // durée de la remontée ×0,5 → ×1 (s)

// ——— BX0 LE CADRE DES BOSS À LA HADES : carte-titre, voile, mort ——————————
// La carte-titre tient 2 s À L'ARRIVÉE (le jeu continue derrière ; le boss est
// INVULNÉRABLE pendant qu'elle joue). La mort spectaculaire : ralenti ×0,3
// (0,8 s, hors option « Flashs réduits »), TROIS explosions en chaîne à ±60 px
// aux couleurs du boss, fissures lumineuses qui partent du centre — et TOUS
// les tirs ennemis s'éteignent EN ÉTINCELLES. Tout vit en TEMPS RÉEL (dt).
const BOSS_CARD_T = 2.2;                 // s : la carte-titre dure 2,2 s (BX0b)
const BOSS_CARD_SECT = 1.2;              // s (BX0b) : la bannière de secteur passe D'ABORD
let bossCardT = 0;                       // vie restante de la carte (temps réel)
let bossCardSeen = null;                 // le boss dont la carte EST jouée (anti-rejeu)
let bossCardWait = 0;                    // s (BX0b) : attente — le secteur annonce d'abord
let bossSlowT = 0;                         // ralenti de mort restant (temps réel)
const HYD3D_M = new URLSearchParams(location.search).has('hyd3d'); // H3D5 — LU UNE FOIS : sous `?hyd3d`, la MORT d'Hydre 3D joue un SPRITE (boss.js a son HYD3D)
let bDeathFx = null;                       // { t, x, y, da, step, kind } — la mort en 3 temps · H3D5 : `kind` identifie le boss
const BOSS_DEATH_AT = [0.1, 0.42, 0.74];   // s : les trois explosions EN CHAÎNE
const BOSS_DEATH_OFF = [[-62, -40], [58, -16], [-8, 62]]; // ±60 px autour du centre
const FISS_ANG = [0.35, 1.25, 2.1, 3.14, 4.05, 4.9, 5.75]; // les fissures — PRÉ-ALLOUÉES

/** BX0 — LA MORT SPECTACULAIRE s'ouvre : le ralenti, la chaîne d'explosions
 *  (jouée par les horloges ci-dessous), et l'ÉCRAN SE NETTOIE — chaque tir
 *  ennemi s'éteint en une étincelle de SA couleur (pool : zéro allocation). */
function bossDeathStart(e) {
  if (bDeathFx) return; // UNE seule mort à la fois — le filet anti-double-kill
  bDeathFx = { t: 0, x: e.x, y: Math.max(90, e.y), da: BOSS_DA[e.kind] ?? null, step: 0, kind: e.kind }; // H3D5 : `kind` — LA MORT 3D d'Hydre jouera son sprite
  bossSlowT = 0.8; // ×0,3 pendant 0,8 s (hors « flashs réduits » — lu au temps)
  const every = ebullets.length > 26 ? 2 : 1; // le budget particules reste LISIBLE
  for (let i = 0; i < ebullets.length; i += every) {
    const b = ebullets[i];
    particles.burst(b.x, b.y, b.color ?? '#ffffff', 2); // l'étincelle du tir qui meurt
  }
  drainBullets(ebullets); // …puis TOUS s'éteignent : arène propre pour la fin
}

/** BX0 — LA CARTE-TITRE À LA HADES. BX0b : ELLE NE CHEVAUCHE PLUS RIEN — la
 *  carte vit SEULE sur SA BANDE SOMBRE (pleine largeur, ~110 px) centrée à
 *  H × 0,38 ; liserés pal[2] en haut et en bas. Le NOM (36 px) et son
 *  SOUS-TITRE (18 px, ITALIQUE aux couleurs du boss) sont EMPILÉS avec 10 px
 *  d'air — JAMAIS superposés. Fondu d'entrée ET de sortie : 0,25 s. La
 *  bannière de secteur, elle, cède la place (garde au déclenchement). */
function startBossCard() {                // BX0b : la carte s'ouvre — le boss tient sa garde
  if (!bossCardSeen) return;
  bossCardT = BOSS_CARD_T;
  bossCardSeen.invulnT = Math.max(bossCardSeen.invulnT ?? 0, BOSS_CARD_T);
  play('bossWarn', 0.9); // l'arrivée s'annonce déjà par la gorge
}

function drawBossCard() {
  if (bossCardT <= 0 || !bossCardSeen) return;
  const da = BOSS_DA[bossCardSeen.kind];
  if (!da) return;
  const t = BOSS_CARD_T - bossCardT;               // secondes écoulées depuis l'arrivée
  const a = Math.min(t / 0.25, bossCardT / 0.25); // BX0b : fondu 0,25 s entre ET sort
  if (a <= 0) return;
  const nom = (BOSS_TYPES[bossCardSeen.kind] ?? {}).label ?? String(bossCardSeen.kind).toUpperCase();
  const cy = H * 0.38;                             // BX0b : le CŒUR de la carte — 38 % du terrain
  const BH = 110;                                  // la bande — hauteur du brief, au px
  const top = cy - BH / 2;
  ctx.save();
  // LA BANDE — sombre à 0,55, LARGEUR DU TERRAIN ; deux fins liserés d'accent.
  ctx.globalAlpha = alpha(a) * 0.55;
  ctx.fillStyle = '#0b0d1a';
  ctx.fillRect(0, top, W, BH);
  ctx.globalAlpha = alpha(a);                      // liserés + texte — pleins
  ctx.fillStyle = da.pal[2];
  ctx.fillRect(0, top, W, 2);                      // le liseré du HAUT
  ctx.fillRect(0, top + BH - 2, W, 2);             // le liseré du BAS
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  // LE NOM — 36 px, blanc, halo de SA couleur d'accent. La pile (nom 36 + air
  // 10 + sous-titre 18 = 64 px) est CENTRÉE sur cy — la carte reste lisible
  // dans LES TROIS ÈRES DE L'INTERFACE (néon, holo, réel).
  const ty = cy - (36 + 10 + 18) / 2;              // ty = cy − 32 : l'empilement respire
  ctx.font = '700 36px ui-monospace, Menlo, monospace';
  ctx.shadowColor = da.pal[2];
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(nom, W / 2, ty);                    // le nom tient ty…ty+36 (baseline 'top')
  // LE SOUS-TITRE — sa mécanique dite en une ligne : ITALIQUE aux couleurs du
  // boss, exactement 10 px SOUS le nom (ty + 36 + 10) — jamais superposé.
  ctx.shadowBlur = 0;
  ctx.font = 'italic 700 18px ui-monospace, Menlo, monospace';
  ctx.fillStyle = da.pal[2];
  ctx.fillText(da.titre, W / 2, ty + 46);          // 36 + 10 — l'air du brief
  // LA BARRE AUX COULEURS DU BOSS (BX0) — elle S'ÉTIRE, ancrée près du liseré
  // bas DEDIANS la bande : rien ne déborde, rien ne se chevauche.
  const grow = Math.min(1, t / (BOSS_CARD_T - 0.35));
  const bw = 46 + grow * (W - 220);
  const bx = W / 2 - bw / 2, by = top + BH - 14;
  const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0); // cuit à la main : 1 par frame de carte
  grad.addColorStop(0, da.pal[0]);
  grad.addColorStop(1, da.pal[1]);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(W / 2 - (W - 174) / 2, by + 1, W - 174, 3); // la piste — discret
  ctx.fillStyle = grad;
  ctx.fillRect(bx, by, bw, 5);                             // la barre qui s'étire
  ctx.fillStyle = da.pal[2];                               // son EXTRÉMITÉ d'accent
  ctx.fillRect(bx + bw - 3, by - 2, 6, 9);
  ctx.restore();
}

/** Déclenche le gel S'IL N'y en a pas déjà un et si le cooldown est purgé. */
function hitstop(dur, flash = 0) {
  if (!JUICE_SLOWMO || hitT > 0 || rampT > 0 || hitCd > 0) return;
  hitT = dur;
  hitDur = dur;
  hitFlash = flash;
  hitCd = 0.6 + dur + HIT_RAMP; // un seul coup par rafale : jamais deux qui s'additionnent
}

// ——— PW1 (v0.52.0) SENTIR SA PUISSANCE GRANDIR ————————————————————————————
// §2 morts en chaîne : un compteur flottant « ×N » compte les ennemis tombés
// dans la MÊME SECONDE (fenêtre de 1 s rafraîchie à chaque kill), centré sur la
// mêlée (barycentre lissé — zéro allocation) ; il grossit avec la série.
// §2 balayage de fin de vague : le souffle (startBreath) ouvre UNE ONDE
// BLANCHE qui balaie l'aire, éteint les tirs ennemis restants en étincelles et
// ralentit ×0,5 pendant 0,4 s (coupés par « Flashs réduits » — garde-fou §6).
// §4 récapitulatif : 1,5 s en bas du terrain, discret (« N détruits · … »).
const SWEEP_T = 0.55; // s : la durée de l'onde du balayage
let chainN = 0;       // morts dans la fenêtre de 1 s (le « ×N » flottant)
let chainWinT = 0;    // s restantes de cette fenêtre (temps réel)
let chainCX = 0, chainCY = 0; // le centre de la mêlée (barycentre lissé)
let sweepT = 0;       // s restantes de l'onde blanche (temps réel)
let sweepX = 0, sweepY = 0;   // son centre (le vaisseau — le champ est vide)
let sweepSlowT = 0;   // s de ralenti ×0,5 du balayage (hors « Flashs réduits »)
let waveRecT = 0;     // s restantes du récapitulatif de vague (temps réel)
let waveRecTxt = '';  // « N détruits · série ×N · record de dégâts : X »
let waveBestStreak = 0; // la meilleure série de la vague EN COURS (remise à
                        // zéro par onWave APRÈS avoir été lue par startBreath)
let waveDmgBest = 0;    // …et le record de dégâts (un coup) de la vague même

// ——— FLASHS (R1.3) : alpha borné + disques locaux de kill —————————————————
// Le « tout blanc » du joueur venait d'UN globalAlpha NaN : le canvas IGNORE
// une affectation invalide, l'alpha précédent (1) restait, et le fillRect
// blanc plein écran couvre tout. `alpha()` borne le geste : 0…1, jamais NaN.
function alpha(v) {
  return v >= 0 && v <= 1 ? v : (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);
}

// Le flash d'un kill est LOCAL (R1.3) : un disque blanc dégradé, pré-cuit une
// fois au chargement, étiré à la taille de la victime (60-90 px ; le boss
// déborde). Alpha 0,5 → 0 en FLASH_DUR : une étincelle qui se voit, pas un
// écran qui blanchit. 24 slots PRÉ-ALLOUÉS, réécriture circulaire : zéro GC.
const FLASH_DUR = 0.08; // vie d'un disque (s)
// REV-B : les 24 slots PRÉ-ALLOUÉS (comme BOOM_SLOTS) — le pool naissant VIDE
// ne créait que le slot 0 et `% flashes.length` valait `% 1` pour toujours :
// flashCur restait bloqué et UN SEUL flash de kill vivait (les rafales s'écrasaient).
const flashes = Array.from({ length: 24 }, () => ({ x: 0, y: 0, t: 0, size: 0 })); // { x, y, t, size } — slots vivants OU morts (t ≤ 0)
let flashCur = 0;       // curseur circulaire du pool
let flashSprite = null; // le disque dégradé, cuit au chargement

function buildFlashSprite() {
  const S = 128; // ×2 interne comme les autres sprites : net sur Retina
  const cv = document.createElement('canvas');
  cv.width = cv.height = S * 2;
  const g = cv.getContext('2d');
  g.scale(2, 2);
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  flashSprite = cv;
}

/** Pose un disque de flash en (x,y) — taille bornée 60-240 px (PW1 §2 : les
 *  gros explosent GRAND — le plafond monte avec l'échelle des explosions). */
function spawnFlash(x, y, size) {
  if (!flashSprite || reducedFlash) return; // option « Flashs réduits » : silence
  const f = flashes[flashCur] ?? (flashes[flashCur] = { x: 0, y: 0, t: 0, size: 0 });
  f.x = x; f.y = y; f.t = FLASH_DUR;
  f.size = Math.max(60, Math.min(240, size)); // le gabarit hack'n'slash du player
  flashCur = (flashCur + 1) % flashes.length;
}

/** PW1 §2 — UNE ONDE D'EXPLOSION SILENTIEUSE (le pool BOOM_SLOTS déjà là) :
 *  les gros ennemis laissent un anneau à leur taille ; le son reste AUX
 *  détonations du joueur (boomFX), jamais à chaque kill de la horde. */
function killRing(x, y, r) {
  const s = BOOM_SLOTS[boomCur]; boomCur = (boomCur + 1) % BOOM_SLOTS.length;
  s.x = x; s.y = y; s.t = BOOM_DUR; s.r = r; // le rendu X16i se charge de grandir et d'éteindre l'anneau
}

// ——— X16i : LES EXPLOSIONS SE VOIENT ET S'ENTENDENT (famille BOMBES —
// Démolisseur · kamikazes) : onde lumineuse (slot CUIT), ÉCLATS, secousse
// (X16m : LA HORLOGE COMMUNE boomShake — 0,06 · UNE / 0,6 s) et le son
// d'explosion GRAVE. Zéro allocation : pool BOOM_SLOTS + sons existants.
const BOOM_DUR = 0.28;       // s : la durée de l'onde lumineuse
function boomFX(x, y, r) {
  const s = BOOM_SLOTS[boomCur]; boomCur = (boomCur + 1) % BOOM_SLOTS.length;
  s.x = x; s.y = y; s.t = BOOM_DUR; s.r = r;
  boomShake();              // X16m : la horloge commune des explosions du joueur
  play('bomb');              // l'explosion est GRAVE — elle s'ENTEND
}

// ——— X16c LE SAUT HYPERESPACE : ANNONCE, FLASH, TRAÎNÉE —————————————————
// L'annonce tient 1 s (JUMP.dur) : à l'endroit exact, un ANNEAU BLANC-BLEU
// qui grandit 0 → 40 px + 4 traits de lumière qui CONVERGENT (pas de
// pointillés). À l'arrivée : flash blanc 0,12 s + « whoosh » + petite
// secousse (l'option SECOUSSES l'amortit au dessin, école X7a) + une courte
// traînée vers le haut qui s'efface. Les sprites sont CUITs au prewarm
// (prewarmJumpFX — règle « canvas run + 0 »).
const JUMP_FLASH_DUR = 0.12; // s : la flash blanche de l'arrivée
const JUMP_TRAIL_T = 0.5;    // s : la traînée montante qui s'efface
const jumpFX = { ring: null, ray: null }; // les deux sprites CUITs
const jumpFlashes = [];      // { x, y, t } — pool FIXE de 8 (jamais d'objet en combat)
for (let i = 0; i < 8; i++) jumpFlashes.push({ x: 0, y: 0, t: 0 });
let jumpFlashCur = 0;
const jumpTrails = [];       // { x, y, t } — pool FIXE de 8
for (let i = 0; i < 8; i++) jumpTrails.push({ x: 0, y: 0, t: 0 });
let jumpTrailCur = 0;

function prewarmJumpFX() {
  const mk = (w, h) => { // ×2 interne comme les autres sprites : net sur Retina
    const cv = document.createElement('canvas');
    cv.width = w * 2; cv.height = h * 2;
    const g = cv.getContext('2d');
    g.scale(2, 2);
    return [cv, g];
  };
  // L'ANNEAU blanc-bleu — CUIT à 96 px, étiré à 40 px max en jeu (JUMP.rMax)
  {
    const [cv, g] = mk(96, 96);
    const c = 48;
    const grad = g.createRadialGradient(c, c, c - 15, c, c, c);
    grad.addColorStop(0, 'rgba(191,233,255,0)');
    grad.addColorStop(0.6, 'rgba(191,233,255,0.85)');
    grad.addColorStop(0.82, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(140,200,255,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(c, c, c, 0, Math.PI * 2); g.fill();
    jumpFX.ring = cv;
  }
  // LE TRAIT de lumière — 8×24, vertical, la pointe vers le HAUT (il converge)
  {
    const [cv, g] = mk(8, 24);
    const grad = g.createLinearGradient(0, 24, 0, 0);
    grad.addColorStop(0, 'rgba(191,233,255,0)');
    grad.addColorStop(1, 'rgba(255,255,255,0.95)');
    g.fillStyle = grad;
    g.fillRect(2, 0, 4, 24);
    jumpFX.ray = cv;
  }
}

const popups = [];    // { n, x, y, ci, t } — « +N » qui s'envolent (n = valeur)

// Améliorations de run & méta du hangar. S1 : upgLevels/upgPicks/upgSel sont
// MORTS — le CHOIX entre les vagues est UN écran de cartes (openDraft), et les
// dons d'UPGRADES sont des CARTES du pool (cards.js). Seul le drapeau anti-double survit.
let cardChoices = 0;  // S1 (__probe chx) : les CHOIX faits dans la partie
// F1 — RELANCE et BANNISSEMENT sur « CHOISIS UNE CARTE » :
let relances = 1;          // relances restantes (1 au départ, +1/fin de vague, plafond 3)
let banniesRestants = 1;   // bannissements restants (1 par partie)
let bannies = new Set();   // les cartes BANNIES du pool — lues par rollDraft (cards.js)
let grazeN = 0;            // F1 (__probe gz) : les FRÔLEMENTS de la partie
let echoTwinN = 0;         // G2 (__probe ech) : les tirs DOUBLÉS par la carte ÉCHO de la partie
let grazeLblT = 0;         // F1 : garde du label « JUSTESSE » (1 fois max par seconde)
let upgOffered = true; // un écran de choix par vague terminée (drapeau anti-double)
// X9d LA RESPIRATION : breathT = souffle en cours (s — TEMPS RÉAL, le monde
// tourne sans ennemi), breathBoss = souffle POST-BOSS (compte à rebours + saut
// ESPACE/clic). Le drapeau swarm.breath fige la transition de vague (enemies.js).
let breathT = 0;
let breathBoss = false;

/** X9d/X23b LE SOUFFLE (la respiration entre DEUX vagues) — posé au SEUIL DU
 *  CHAMP VIDE (le gate de fin d'update : plus rien en vie, ni en file) : le
 *  monde tourne SANS ennemi, tout le butin de l'écran est AIMANTÉ vers la
 *  coque (p.mag → BREATH.MAG_K, approche exponentielle ≤ 0,8 s) et la cuisson
 *  de la vague suivante se PAIE DANS le souffle (erePrebake — X16m, budget
 *  large via ereBakeTick). POST-BOSS : 6 s + compte à rebours « VAGUE n DANS… »
 *  (le coffre aimanté ouvre SON écran) ; vague ordinaire : ≈ 2 s, puis
 *  « CHOISIS UNE CARTE » (endBreath). ESPACE / clic : passer. */
function startBreath() {
  // S1b : la vague QU'ON VIENT DE VIDER est celle-ci (le gate exige
  // !swarm.boss) — un PALIER (× BOSS_EVERY) ou le JALON FINAL, HORS FARM (le
  // boss qui a fui ne paie pas de coffre), c'est LE SOUFFLE POST-BOSS (6 s).
  breathBoss = !swarm.farmMode && (swarm.wave % BOSS_EVERY === 0 || swarm.wave % FINAL_WAVE === 0);
  breathT = breathBoss ? BREATH.BOSS_T : BREATH.WAVE_T;
  swarm.breath = true;                     // fige la transition de vague (enemies.js)
  dbWaveRecord();                          // DB1 : la vague QU'ON VIENT DE VIDER se mesure ICI
  dbLive();                                // LIVE1 : l'INSTANTANÉ part à CHAQUE fin de vague
  // ——— PW1 §2 LE BALAYAGE DE FIN DE VAGUE + §4 LE RÉCAPITULATIF ————————
  // L'onde blanche part du vaisseau (le champ est vide), ÉTEINT les tirs
  // ennemis restants en étincelles (pool : zéro allocation) et ralentit ×0,5
  // pendant 0,4 s — coupé par « Flashs réduits » (garde-fou §6). Le son grave
  // est un killBig RALENTI (rate < 1). Le récap tient 1,5 s en bas.
  sweepT = SWEEP_T; sweepX = ship.x; sweepY = ship.y; sweepSlowT = 0.4;
  const ev2 = ebullets.length > 40 ? 3 : 1; // le budget particules reste LISIBLE
  for (let i = 0; i < ebullets.length; i += ev2) {
    const b = ebullets[i];
    particles.burst(b.x, b.y, b.color ?? '#ffffff', 2); // l'étincelle du tir qui meurt
  }
  drainBullets(ebullets); // …puis TOUS s'éteignent : le balayage efface l'aire
  play('killBig', 0.7, 1); // le son GRAVE du balayage
  waveRecTxt = `${killsThisWave} détruits · série ×${waveBestStreak}` +
    (waveDmgBest > 0 ? ` · record de dégâts : ${fmt(waveDmgBest)}` : '');
  waveRecT = 1.5;
  for (const p of powerups) p.mag = true;  // X9d : l'AIMANT TOTAL prend le relais
  if (treeFx.k_nourricier) {               // O1 POLLEN III — ESSAIM NOURRICIER (Porte-Essaim) :
    const viv = droneVivants();            // chaque drone VIVANT en fin de vague remplit
    if (viv > 0) {                         // 2 % de la jauge d'ultime — l'ex-MIEL payait en or.
      raidCharge = Math.min(1, raidCharge + 0.02 * viv * ultFF());
      spawnPickLabel(`ESSAIM NOURRICIER +${Math.round(2 * viv)} %`, '#ffd166', ship.x, ship.y - 70);
    }
  }
  erePrebake(swarm.farmMode ? swarm.wave : swarm.wave + 1); // le PRÉCUIT de la suivante (idempotent)
}

/** Fin du souffle : le drapeau meurt et ENEMIES.JS REPREND LA MAIN (bannière
 *  « VAGUE n » + entrée EN BLOC). Vague normale : LE SEUL écran entre les
 *  vagues s'ouvre ici (« CHOISIS UNE CARTE » — S1 remplace l'ancien
 *  onWaveCleared, mort avec les portes). POST-BOSS : RIEN — le coffre aimanté
 *  a déjà ouvert SON draft (applyPowerType 'coffre') ; la bannière suit. */
function endBreath() {
  const wasBoss = breathBoss;
  breathT = 0;
  breathBoss = false;
  swarm.breath = false;                    // enemies.js : la transition se débloque
  for (const p of powerups) p.mag = false; // …et l'aimant de souffle s'éteint
  relances = Math.min(3, relances + 1);    // F1 : chaque vague finie paie UNE relance (plafond 3)
  // F2 — LA VAGUE ÉVÉNEMENT SE SOLDE ICI : le label « <NOM> RÉUSSI » + sa
  // récompense de FIN, puis evtVague est REMIS À NULL (la vague est finie —
  // les gardes X27b/X29 n'ont rien à craindre : plus rien ne la tient).
  if (evtVague) {
    evRN++; // la sonde `evr` compte les réussites
    if (dbCur && dbCur.evts.length && dbCur.evts[dbCur.evts.length - 1].id === evtVague.id) dbCur.evts[dbCur.evts.length - 1].ok = true; // DB1 : …et RÉUSSI
    announce(`${evtVague.name} RÉUSSI`);
    if (evtVague.id === 'blackout') raidCharge = 1; // la jauge d'ultime est PLEINE
    if (evtVague.id === 'essaim') {                 // 2 capsules GARANTIES (le pool existant)
      powerups.push(new PowerUp(ship.x - 34, ship.y - 26));
      powerups.push(new PowerUp(ship.x + 34, ship.y - 26));
      capsThisWave += 2;
    }
    if (evtVague.id === 'ruee') {                   // O1 RUÉE : 2 capsules GARANTIES + 15 % de jauge (l'or ×3 est mort)
      powerups.push(new PowerUp(ship.x - 34, ship.y - 26));
      powerups.push(new PowerUp(ship.x + 34, ship.y - 26));
      capsThisWave += 2;
      raidCharge = Math.min(1, raidCharge + 0.15 * ultFF()); // …et 15 % de la jauge d'ultime · SAUT2b : ×2
    }
    if (evtVague.id === 'surcharge') relances = Math.min(4, relances + 1); // +1 relance — plafond relevé À 4 pour cette fois
    evtVague = null;
  }
  if (!x6.vuGraze && (swarm.wave + 1) >= 2) { // F1 : l'AIDE DU FRÔLEMENT, UNE seule fois (drapeau x6.vuGraze), en vague 2
    announce('Frôle les tirs ennemis : ta jauge d\'ultime se remplit');
    x6.vuGraze = 1; if (!BENCH) saveX6(x6);
  }
  if (!wasBoss) openDraft(false, null, 'carte'); // S1b : UNE carte par vague normale
}

let dropBonus = 0;    // chance de drop offerte par le hangar
let lastCredits = 0;  // ✧ gagnés au SCORE à la dernière partie (affichés — S5)

// ——— S5 : UNE SEULE MONNAIE MÉTA — ✧ ÉTOILES (TREE.pts est LE solde) —————————
// storage.js : x6.pts = les ✧ ; x6.noyTot = les ✧ gagnés À VIE (la base du
// prestige, +2 % dégâts et or par ✧). Les anciennes ◆ « RELIQUES », les points
// de l'arbre et les crédits du hangar sont FUSIONNÉS (migration — storage.js).
const x6 = loadX6();          // { pts, noyTot, owned: [ids], ship, heat, mastery, tree, … }
treeInit(x6);                // X11c : l'ARBRE ✧ SE CHARGE ICI — les ✧ sont permanents (jamais perdus au saut)

// ——— ARB1 (v0.47.0) — LES HOOKS DU GAME DESIGNER (§6 du brief) ——————————————
// __nav() LIT l'état d'un vaisseau (niveau, XP, points, arbre, spécialité) ;
// __navSet(id, { xp, arbre, spe }) ÉCRIT dans x6 + sauvegarde. Ce sont la porte
// d'essai de l'arbre PAR VAISSEAU (le banc garde de plus `&navarbre=` en mémoire).
window.__nav = (shipId) => {
  const id = shipId ?? x6.ship;
  const xp = Number(x6.navXp[id]) || 0;
  const etat = niveauDe(xp);
  const pris = { ...(x6.navArbre[id] ?? {}) };
  const dep = ptsDepenses(pris);
  const max = pointsMax(etat.niv, x6.navRecord[id]);
  return { ship: id, niv: etat.niv, xp: etat.xp, frac: +etat.frac.toFixed(3),
    pts: { libres: max - dep, max, depenses: dep },
    arbre: pris, spe: x6.navSpe[id] ?? '', record: Number(x6.navRecord[id]) || 0,
    fx: { dmg: treeFx.dmg, crit: treeFx.crit, goldM: treeFx.goldM, ailF: treeFx.ailF,
      killC: treeFx.killC, shield0: treeFx.shield0, vieB: treeFx.vieB } };
};
window.__navSet = (shipId, o) => {
  if (!SHIP_IDS.includes(shipId)) return null;    // id inconnu : ni écrit ni bruit
  const opts = o ?? {};
  if (opts.xp != null) x6.navXp[shipId] = Math.max(0, Number(opts.xp) || 0);
  if (opts.arbre != null && typeof opts.arbre === 'object') x6.navArbre[shipId] = { ...opts.arbre };
  if (opts.spe !== undefined) x6.navSpe[shipId] = opts.spe ?? '';
  if (!BENCH) saveX6(x6);                         // banc : le disque reste VIERGE (école A-bis)
  if (!arbOverlay.classList.contains('hidden')) renderArb(); // ARB2b §3 : L'ÉCRAN OUVERT SE RELIT — la spécialité posé d'ICI se VOIT (« équipée » + carte .on)
  return window.__nav(shipId);
};
// ARB3 (v0.47.2) — SONDE DU BANC : `window.__navFx()` RENVOLIE les DRAPEAUX
// k_ ACTIFS de l'arbre DU VAISSEAU (treeFx — les rangs III) pour vérifier en
// console qu'un `&navarbre=…` a bien posé ses effets.
window.__navFx = () => {
  const o = {};
  for (const k in treeFx) if (k.startsWith('k_') && treeFx[k]) o[k] = 1;
  if (runSpe) o.spe = runSpe; // ARB6 : la spécialité ÉQUIPÉE/FORCÉE de la run
  return o;
};
if (TREE_FORCE) {            // banc `tree=tri5` : des branches ENTIÈRES forcées (mémoire — le disque reste vierge)
  for (const ent of TREE_FORCE.split(',')) {
    const mm = /^([a-z]{3})(\d)$/.exec(ent.trim());
    if (!mm) continue;
    const br = BRANCHES.find((k) => k.id === mm[1]);
    if (!br) continue;
    const lv = Math.max(0, Math.min(5, Number(mm[2]) || 0));
    for (const n of ARBRE) if (n.b === br.id) TREE.lv[n.id] = lv;
  }
  treeApply();               // les effets se POSENT une fois — la boucle chaude ne fait que lire
}
let lastNoyaux = 0;           // ✧ gagnés à la DERNIÈRE run (affichés au game over — S5)
let bossesKilled = 0;         // X6a : boss TUS pendant la run (✧ +10 chacun)
let noyauxPaidW = 0;          // ✧ déjà versés (vagues) — victoire puis MODE INFINI :
let noyauxPaidB = 0;          // … seuls les paliers suivants paient (jamais deux fois)


// La CHALEUR : au banc `heat=N` (allumage GLUTTON dans l'ordre de la table),
// sinon les interrupteurs mémorisés au disque. FLÈCHE + chaleur 0 = LE défaut
// du banc — « les chiffres ne bougent pas » (spec X6a.4).
const BENCH_SHIP = BENCH ? (VAISSEAUX[QS.get('ship') ?? ''] ? QS.get('ship') : 'fleche') : null;
if (BENCH) {
  const flags = {}; // heat=N : les interrupteurs s'allument dans l'ordre de CHALEUR
  let left = Math.max(0, parseInt(QS.get('heat') ?? '0', 10) || 0);
  for (const c of CHALEUR) if (left >= c.pts) { flags[c.id] = true; left -= c.pts; }
  setHeatFromFlags(flags);
} else {
  setHeatFromFlags(x6.heat);
}

/** LE vaisseau méta du run courant (banc : `ship=ID` ou LA FLÈCHE ; jeu : la
 *  clé unique de la sauvegarde — x6.ship, choisie au #ship-picker du titre). */
const curShip = () => VAISSEAUX[BENCH_SHIP ?? x6.ship] ?? VAISSEAUX.fleche;
// X14c1 — L'ID DU VAISSEAU COURANT : le filtre `per` du tirage le lit ICI (une
// seule source de vérité, table VAISSEAUX). X16a : les « portes » mécaniques
// (`gate` + modules portés) sont MORTES — le paquet simple n'en a pas besoin.
const curShipId = () => (BENCH_SHIP ?? x6.ship) in VAISSEAUX ? BENCH_SHIP ?? x6.ship : 'fleche';

const ship = new Ship();
ship.onBuildChange = () => { buildDirty = true; syncPatronGear(true); }; // W2 : recalcul · X4c : les greffes suivent le build
const swarm = new SwarmManager();
const bullets = [];   // tirs du joueur
const ebullets = [];  // tirs des ennemis (tanks)
const powerups = [];  // bonus qui tombent
const particles = new ParticleSystem();
// X2a ARMURE : étincelle grise (3 particules) quand un coup est réduit —
// câblé UNE FOIS ici, zéro allocation dans hit() (pool de particles.burst).
ARMOR_HOOK.spark = (x, y) => particles.burst(x, y, '#8a96aa', 3);
FROST_HOOK.spark = (x, y) => particles.burst(x, y, FROST.COL, 4); // X16k : au-delà de 2/3 de jauge, UN éclat de cristaux bleus — une fois
// X7a : les chiffres de dégâts naissent dans Enemy.hit (pool côté main).
// `ci` EXPLICITE (≥ 0) = source neutre → sa couleur ; −1 = le tir courant →
// critique JAUNE « ! » ou la couleur du PATRON (dmgCi). Deux câblages, zéro GC.
HIT_HOOK.num = (e, d, ci) => dmgNum(e, d, ci >= 0 ? ci : (critNow ? DMG_CRIT_CI : dmgCi));
// X16n — LES VERROUS DE PHASE SONT MORTS (BOSS_HOOK : étincelles blanches +
// chiffres gris — nés en X16h, abattus ici) : chaque dégât compte désormais.
// Le crochet du BOUCLIER (SHIELD_HOOK.onShieldAbsorb — boss.js) attendait X21 ;
// S2 : la jauge de surcharge est MORTE — le crochet reste NULL (jamais branché).
// Sa conversion en or se lit dans le bloc des signaux du boss (update).
ELITE_HOOK.rare = () => announce('ÉLITE RARE !');
const bg = new Background();
// X18b/X20 : le DÉCOR CUIT DU SECTEUR se pose ici — un seul endroit, la
// cuisson (tâche de fond) n'a pas à connaître le Background. `prev` : la
// bande sortante d'un changement de secteur (fondu 2 s dans background.js).
ereSetDecorHook((strip, prev) => bg.setEreStrip(strip, prev));

// ——— X19 : L'INTERFACE ÉVOLUE AVEC LES VAISSEAUX (v0.29.0) ————————————————
// La maquette validée (sprites-claude/ui/progression.html) reprise TELLE
// QUELLE : les quatre poids d'habillage (néon · hologramme · métal · cockpit)
// sont ÉCRITS UNE FOIS par vague dans des variables CSS sur :root — le fondu
// est du CSS (transition --skin-t : 1,5 s ; 2 s sur le fondu néon →
// hologramme de la vague 9), ZÉRO coût par image. main.js ne fait QUE poser
// ces variables + semer les calques .x19l dans chaque panneau d'une partie.
// Le SAUT QUANTIQUE ramène l'interface au néon avec les vaisseaux (la d de la
// vague qui suit = 0) ; « Graphismes : Classiques » ⇒ d = 0 ⇒ néon partout.
const X19_TITRE = [[236, 234, 255], [127, 216, 255], [241, 240, 234], [143, 179, 217]];
const x19Clamp = (x) => Math.max(0, Math.min(1, x));
const x19Tri = (d, a, b, c) => d <= b ? x19Clamp((d - a) / (b - a)) : x19Clamp((c - d) / (c - b));
const x19Root = document.documentElement.style;
function x19Apply(d, wave9) {
  const W = [x19Clamp(2 - d), x19Tri(d, 1, 2, 3), x19Tri(d, 2, 3, 4), x19Clamp(d - 3)];
  const sw = W[0] + W[1] + W[2] + W[3] || 1; // les petits titres suivent le MÊME mélange
  const t = [0, 1, 2].map((k) => Math.round(X19_TITRE.reduce((a, c, i) => a + c[k] * W[i], 0) / sw));
  x19Root.setProperty('--skin-t', wave9 ? '2s' : '1.5s');
  x19Root.setProperty('--w-neon', W[0].toFixed(3));
  x19Root.setProperty('--w-holo', W[1].toFixed(3));
  x19Root.setProperty('--w-metal', W[2].toFixed(3));
  x19Root.setProperty('--w-glass', W[3].toFixed(3));
  x19Root.setProperty('--titre', `rgb(${t[0]}, ${t[1]}, ${t[2]})`);
}
ereSetSkinHook(x19Apply); // ereOnWave l'appelle UNE fois par vague (et au toggle GRAPHISMES)

/** Sème les QUATRE calques superposés d'un panneau (règles X19 de style.css).
 *  Idempotent : un panneau semé une fois ne l'est pas de nouveau. */
function x19Skin(el, carte) {
  if (!el || el.querySelector(':scope > .x19l')) return;
  el.classList.add('x19p');
  for (const cls of ['neon', 'holo', carte ? 'metal carte' : 'metal', carte ? 'cockpit carte' : 'cockpit']) {
    const l = document.createElement('i');
    l.className = `x19l ${cls}`;
    el.appendChild(l); // ordre de l'arbre = néon → cockpit (le dernier au-dessus)
  }
}

// ——— LES PANNEAUX D'UNE PARTIE : barre du haut, barre du boss, BANDEAUX et
// ÉCRANS (ces derniers reçoivent le filet néon discret — le monde figé doit
// rester visible derrière). Les MENUS hors partie (titre, chantier naval,
// codex) ne sont PAS semés : ils restent néon. LES CARTES (.pick-row) naissent
// à l'exécution — UN MutationObserver sur le plateau les sème avec la texture.
for (const sel of ['#hud', '#boss-strip', '#evo-toast', '#farm-zone']) x19Skin(document.querySelector(sel), false);
for (const sel of ['#draft-overlay', '#build-overlay', '#pause-overlay', '#saut-overlay']) { // S1 : doors/upgrade/module/shop sont MORTS
  const el = document.querySelector(sel);
  if (el) { el.classList.add('screen'); x19Skin(el, false); }
}
/** X16b — RÉÉCRIRE LE LABEL d'un bouton SEMÉ sans mordre ses CALQUES :
 *  `textContent` remplace TOUS les enfants — les quatre <i> des calques
 *  partaient, et RELANCER restait néon violet à d=3/d=4. Le label vit dans
 *  un NŒUD TEXTE (premier enfant) : les calques, eux, suivent. */
function btnLabel(el, s) {
  let t = el.firstChild;
  if (!t || t.nodeType !== Node.TEXT_NODE) {
    t = document.createTextNode('');
    el.insertBefore(t, el.firstChild); // firstChild null → ajout en fin
  }
  if (t.nodeValue !== s) t.nodeValue = s;
}

// X19 FINITIONS (d3/d4 vus au game designer) : les BOUTONS des écrans de run
// portent le MÊME mélange de calques que les panneaux (néon → contour holo →
// plaque métal → bouton cockpit) — MÊME taille, MÊME police : seuls les
// calques changent. Son · AMÉLIORER · … tous semés ici (S1 : RELANCER/PASSER
// et le comptoir sont MORTS — leurs boutons ne se sèment plus).
for (const sel of ['#sound-btn', '#side-toggle', '#farm-btn',
                   '#build-close']) x19Skin(document.querySelector(sel), false);
// U1 : #pause-btn et #saut-btn ONT QUITTÉ la barre du haut — ce sont les
// TOUCHES .key de la borne droite : L'ÈRE LES HABILLE ELLE-MÊME (ui-neon /
// ui-holo / ui-reel), plus besoin des calques X19 par-dessus.

new MutationObserver((muts) => {
  for (const m of muts) for (const n of m.addedNodes) {
    if (n.nodeType !== 1) continue;
    const rows = n.matches('.pick-row') ? [n] : [...n.querySelectorAll('.pick-row')];
    for (const el of rows) x19Skin(el, true);
  }
}).observe(document.body, { childList: true, subtree: true }); // U2c : #draft-overlay a QUITTÉ #stage — l'observateur suit sur BODY

// ——— DRAFT (R3b → S1) : cartes de comportement et évolutions ——————————————
// Le BUS (cards.js) est PRÉ-ALLOUÉ ; seuls les PICKS créent des listeners.
// S1 : tout vit ici — les PILES de cartes et les multiplicateurs passifs
// (stats) reconstruits à chaque partie ; la monnaie ✦ est MORTE avec les portes.

let ownedCards = new Map();   // X16a : id → NIVEAU DE RARETÉ tenu (1 = C · 2 = R · 3 = E — plus de piles ; reset à chaque run)
let cardBase = null;          // X9d : BASE des champs SHIP mutés par les cartes (snapshot au lancement — recardAll)
const evoOwned = new Set();   // évolutions obtenues (légendaires auto, par run)
// ——— X16d → S3 LES ÉVOLUTIONS DE PROJECTILES : UN SEUL drapeau de run. `runEvo`
// est l'entrée EVOLUTIONS tenue (null = aucune) ; ship.evo (player.js) porte
// l'id lu en combat. S3 : PLUS D'OFFRE NI DE CHOIX — l'évolution SE DÉCLENCHE
// TOUT SEULE à la 3ᵉ PRISE de sa carte d'origine (`cardTakes` + noteCardTake),
// avec LE vaisseau qui la porte ; UNE SEULE par run : la première atteinte —
// prendre ensuite l'AUTRE carte d'origine 3 fois ne la remplace PAS.
let runEvo = null;
const cardTakes = new Map();  // S3 : id de carte → NB DE PRISES dans la run (resetCardRun)
// X16i — LA MISE EN SCÈNE DE LA PRISE : 1,5 s (flash doré sur le vaisseau,
// nom EN GRAND au centre — le toast DOM, son LOURD) PENDANT LESQUELLES le
// NOUVEAU tir ne frappe pas ENCORE. Le banc (`evo=`) passe par `silent`.
let evoShowT = 0;
// X16i — LES ONDES LUMINEUSES des explosions (famille BOMBES/EXPLOSIONS :
// Démolisseur, kamikazes) : pool FIXE de slots {x,y,t,r} — réécrits, jamais
// recopiés (« canvas run + 0 »). Dessin : un ARC CUIT étiré (comme les RAY).
const BOOM_SLOTS = Array.from({ length: 10 }, () => ({ x: 0, y: 0, t: 0, r: 0 }));
let boomCur = 0;
// X16d — LES TRACES DESSINÉES DES ÉVOLUTIONS : pools FIXE d'arcs (ÉCLAIRS,
// MISSILES ÉLECTRIQUES) et de rayons (DRONES LASER) — réécrits, jamais
// recopiés (« canvas run + 0 », école des slots existants).
const ARC_SLOTS = Array.from({ length: 12 }, () => ({ x1: 0, y1: 0, x2: 0, y2: 0, t: 0 }));
const RAY_SLOTS = Array.from({ length: 12 }, () => ({ x: 0, y: 0, y2: 0, t: 0 }));
let arcCur = 0, rayCur = 0;   // curseurs RONDINS des pools (zéro allocation)
const beamCol = [];           // colonne du LASER : les ennemis DU RAYON, triés par distance (scratch FIXE)
const BEAM_COL_MAX = 24;      // PERF REV-B : le PLAFOND de la colonne (école CONE_SLOTS) — sans lui beamCol grandissait en vague dense et le tri d'insertion devenait O(n²) par tick
// X7d — SONDE « BOSS MUET » : les champs qui manquaient au diagnostic du
// fullrun (tirs vivants = `sh`, déjà là ; ci-dessous le RESTE) — scalaires,
// zéro allocation dans la boucle chaude.
let lastCardId = '-';         // X7d : la DERNIÈRE carte prise — le filet NAN la nomme
let nanGuarded = false;       // X7d : le filet NAN ne parle qu'UNE fois par run
let nanKey = '-';             // X7d : clé fautive (NaN/Infinity) lue par la sonde
let shotFired = false;        // X7d : un plomb a-t-il déjà été tiré ? (sonde)
let lastShotDmg = NaN;        // X7d : dégât du DERNIER plomb tiré — « muet » se lit ici
let shotRateN = 0, shotRateT = 0, shotRate = 0; // X7d : cadence EFFECTIVE (plombs/s)
// X4b : les champs des CARTES DE COMPORTEMENT vivent ICI (réassignés par
// resetCardRun) — critC/charn*/gravOn/... sont posés par les `apply`
// de cards.js et LUS par la boucle (shotDmg, update) : data-driven, jamais un
// switch géant. Le défaut sert au draw() d'AVANT la première partie.
let cardStats = { lootMul: 1, bossEcho: false, mirrorPerm: false, orbCount: 0,
  sillage: false, supernova: false, evoAureole: false,
  critC: 0, critM: CRIT_DMG, critBlast: false,               // X4b COUP CRITIQUE / ÉCLATS CRITIQUES · X7a : base ×2 — X14c2 § 3.2 : le palier RARE de COUP CRITIQUE porte à ×2,5
  critPicks: 0, detoPick: 0, canonPick: 0,                   // X14c2 § 3 : les COMPTEURS DE PRISES des cartes à paliers — remis à zéro par resetCardRun/recardAll (freshCardStats)
  charnP: false, charnRate: 0.06, charnT: 0,       // X4b ACHARNEMENT (plafond lu dans shotDmg)
  riposteP: false,                                  // X10a RIPOSTE (÷3 éclats renvoyés) · X16b : onde quand un bouclier saute (onLand)
  gravOn: false, gravX2: false, magR: 0, magF: 1,   // X4b CHAMP DE GRAVITÉ / BASTION GELÉ · AIM1 : magR = rayon, magF = facteur des TIRS du CHAMP MAGNÉTIQUE (la carte `aimant` les pose via G.stats)
  vortexOn: false, blackHole: false,                // X4b ENTROPIE / TROU NOIR
  orbSpiral: false, echoRing: false,                // X4b NUÉE D'ORBES / ÉCHO DÉFENSIF
  orbSpin: false, ripN: 0,                          // X6c RESSAC / CONTRE-ONDE
  staseP: 0, mirrorFreeze: false,                   // X16c STASE (chance de figer) / MIROIR GELÉ
  blastRMul: 1, blastDMul: 1, fusionP: false,       // X6c FRAGMENTS / POUDRE / FUSION
  droneN: 0, droneRate: 1, droneDMul: 1,            // X6c ESSAIM / CÂBLAGE / RELAIS
  balise: false, ocP: false,                        // X6c BALISE / OVERCLOCK
  chainB: 0, vorN: 0, resoSyn: false, resoMul: 1, ulF: 1, surP: 0, rapC: 0,
  bourreauP: false, epineP: false, mirrorP: 0, flJudge: 0, // Q2 (v0.49.15) : BOURREAU · ÉPINE · MIROIR · JUGEMENT DE FER
  galvP: 0, surN: 0, propP: false,          // C2 : GALVANISÉ (valeur/pile) · SURVOLTAGE kill normal (+0,5 %) · PROPULSION (traînée)
  flRailsT: 0, peBombR: 0 }; // Q2 : RAILS HUILÉS (0 = carte NON PRISE — neutre FINI, la sonde lit Number.isFinite) · DRONES BOMBARDIERS
const ORB_R = 58;             // rayon d'orbite des ORBITALES (hors boucliers)
const ORB_SLOTS = [           // orbes : 3 slots NÉS AU CHARGEMENT (R3b)
  { x: 0, y: 0, cd: 0, ft: 2 }, { x: 0, y: 0, cd: 0, ft: 2 }, { x: 0, y: 0, cd: 0, ft: 2 },
];                            // `ft` : horloge PROPRE de la petite spirale (NUÉE D'ORBES, X4b)
const ORB_SPIRAL_T = 2;       // X4b : une spirale par orbe toutes les 2 s
let sillageT = 0;             // horloge de brûlure du SILLAGE (tick 0,3 s)
let trailT = 0;               // ARB3 : horloge de la TRAÎNÉE du SILLAGE DE L'ARBRE (Vitesse III)
let vol8T = 0;                // ARB3 : la CHARGE de la SALVE PROGRAMMÉE (Verrouillage III)
let perce5N = 0;              // ARB3 : les SALVES tirées — chaque 5ᵉ PERCE (Précision III)
let retroT = 0;               // ARB4 : l'horloge des ÉTINCELLES de l'EFFET RÉTRO (Contrôle III)
let cometeT = 0;              // ARB4 : l'horloge de la TRAÎNÉE de feu de la COMÈTE (Charge III)
let raidFormT = 0;            // ARB3 : les ailiers RESTENT en formation (Escadrille III) — 4 s

// X4b — TABLES DU CONTRÔLE ET DES EFFETS DE ZONE :
const GRAV_R = 90;            // rayon du CHAMP DE GRAVITÉ (BASTION GELÉ : ×2 tant que l'arc est élargi)
const GRAV_ENEMY_F = 0.75;    // vitesse des ENNEMIS dans la zone (−25 %) — portée au manager
const GRAV_SHOT_F = 0.65;     // vitesse des TIRS ENNEMIS dans la zone (−35 %) — lue ici même
const DEFLECT_R = 34;         // X10a : rayon de L'ARC du déflecteur (celui que player.js
                              // DESSINE) — la capture se teste à DEFLECT_R + ORBE.R.
const gravZone = { x: 0, y: 0, r2: -1, f: GRAV_SHOT_F }; // scratch X10a : le champ
                              // PASSÉ aux orbes — RÉÉCRIT, jamais alloué en combat.
                              // X16k : STASE_T est mort — freezeAt AJOUTE à la jauge (FROST.STASE)
const VOR_R = 130;            // rayon d'aspiration des vortex (ENTROPIE / TROU NOIR)
const VOR_PULL = 46;          // px/s d'attraction — LÉGÈRE : le vortex guide, il n'avale pas
const FRAG_R = 50;            // zone des explosions critiques (duo FRAGMENTATION)
const FRAG_DMG = 2;           // dégâts de ces explosions

// X6c — TABLES DU CONTENU DES PATRONS : drones de combat (HEXAGONE), FUSION
// (CARRÉ), battement VORTEX (SPIRALE) et RESSAC (orbes plus vites). Les SLOTS
// sont PRÉ-ALLOUÉS au chargement — réécriture circulaire, zéro GC en combat.
const ORB_SPIN = 2.4;         // rad/s des orbes (ORBITALES) — RESSAC les multiplie
const RESSAC_W = 1.2;         // X6c RESSAC : +20 % de vitesse orbitale
const DRONE_CAP = 4;          // slots de drones max (RUCHE + cartes ESSAIM, bornées)
const DRONE_R = 78;           // rayon d'orbite DES drones (hors ORB_R — lisibilité)
const DRONE_CD = 1.4;         // s entre deux tirs d'un drone (CÂBLAGE/OVERCLOCK : ÷)
const DRONE_DMG_F = 0.45;     // fraction du plein canon par tir de drone
const DRONE_SPIN = 1.7;       // rad/s — plus LENT que les orbes (le combat respire)
const OC_W = 1.5;             // X6c OVERCLOCK : ×1,5 cadence ET dégâts des drones
const FUSION_EVERY = 5;       // X6c FUSION : une explosion sur… (compteur du joueur)
const FUSION_R = 1.6;         // …zone ×1,6
const FUSION_D = 1.3;         // …dégâts +30 %
const VOR_CARD_T = 10;        // X6c VORTEX : battement (s) — divisé par les piles
const RESO_STEP = 0.03;       // X6c RÉSONANCE : +3 % par carte SPIRALE prise
const DRONE_SLOTS = [{ x: 0, y: 0, cd: 0 }, { x: 0, y: 0, cd: 0 },
  { x: 0, y: 0, cd: 0 }, { x: 0, y: 0, cd: 0 }]; // pool DES drones (jamais d'objet en combat)
const zapScratch = new Array(10).fill(null); // maillons d'une CHAÎNE (réécrit à vie — zéro GC) · X11c : ×10 pour les CHAÎNES de l'arbre
let vorPulseT = VOR_CARD_T;   // horloge du battement VORTEX (reset à chaque run)
let fusionN = 0;              // compteur d'explosions du joueur (FUSION)

// ——— X16c LE JEU DOIT ÊTRE DIFFICILE : LES EXPLOSIONS RESTENT LOCALES —————
// Retour joueur : « c'est beaucoup trop fort, les explosions devraient avoir
// une distance mais là c'est toute la map ». Trois règles, POUR TOUS les
// vaisseaux et toutes les cartes : un ÉCLAT meurt à SHARD_RANGE px ; une
// explosion n'en déclenche qu'UNE génération de plus (BLAST_CHAIN) ; au-delà
// de BLAST_FRAME_CAP explosions par IMAGE, les suivantes sont IGNORÉES. La
// zone plafonne à BLAST_R_MAX — la détonation du DÉMOLISSEUR reste 60 px
// (90 au plafond, maîtrise et cartes comprises).
const BLAST_R_MAX = 90;        // px : zone AU PLAFOND d'une explosion
const BLAST_CHAIN = 1;         // générations : une explosion n'en déclenche qu'UNE de plus
const BLAST_FRAME_CAP = 6;     // explosions NOUVELLES par image — au-delà, ignorées
const SHARD_RANGE = 160;       // px : un ÉCLAT parcourt AU MOULIN 160 px puis s'éteint
let blastFrameN = 0;           // …compteur de la frame courante (remis à zéro à chaque update)
let blastGen = -1;             // génération de l'explosion EN COURS (−1 : hors chaîne)
// La DÉTONATION MESURÉE au banc (vague 25, Démolisseur) : combien d'ennemis
// une détonation touche-t-elle, et jusqu'où ? (sonde `bhm`/`bdm` — cibles < 10 / ≤ 200 px)
let detId = 0, detHits = 0, detDist = 0, detMeas = false;
let contactDets = 0;      // X16e : NOMBRE DE DÉTONATIONS AU CONTACT (sonde `oc`)
let bhmMax = 0, bdmMax = 0;    // maximums de la RUN (chaque détonation replie la précédente)
// ——— X16c LA SONDE DE BANC : DÉGÂTS PAR SOURCE —————————————————————————
// ACTIF (dmgAct) : tirs du joueur et ses gestes, drones du Porte-essaim compris.
// PASSIF (dmgPas) : héros/compagnons de l'atelier, orbitales, explosions en
// chaîne, épines, auras — tout ce qui frappe SANS que le joueur vise. Chaque
// source passive mord PASSIVE_MUL fois moins fort ; cible mesurée : ≤ 25 %.
let dmgAct = 0, dmgPas = 0;
function addDmg(v, pass) { if (pass) dmgPas += v; else dmgAct += v; if (v > waveDmgBest) waveDmgBest = v; } // PW1 §4 : le record de la vague se note ICI

// ——— X14a2 — TABLES DES SIX VAISSEAUX : l'AURA DE COQUE et la RUÉE du BÉLIER,
// le cône de la CIBLE (TRAQUEUR), les DRONES du PORTE-ESSAIM, la PARADE et la
// DÉTONATION. Constantes FIXES (règle d'or 1 — jamais adaptatives) ; les
// valeurs MUTANTES vivent dans `ship.mfx` (computeLoadout — zéro allocation).
const AURA_TICK = 0.25;       // s entre deux morsures de l'AURA DE COQUE (BÉLIER)
const AURA_BASE = 0.55;       // fraction du plein canon par tick — ×1 à 160 px…
const AURA_MAX = 3;           // …jusqu'à ×3 AU CONTACT (la loi de l'aura)
const RAM_MUL = 2.2;          // le PERCUTÉ mord : fraction du plein canon par tick
const RAM_TICK = 0.2;         // s entre deux morsures de percussion (contact)
const CHARGE_TICK = 0.12;     // s entre deux morsures de la RUÉE (tout qu'elle transperce)
let surgeHoldT = 0;           // C1 SANG-FROID (fl-sangfroid) : la minute qui GARDE le surrégime après un relâchement
let surgeHeldWas = false;     // …et la frontière de la prise — elle POSE l'horloge
let voleeShotN = 0;           // C1 VOLÉE (fl-volee) : le compteur de salves de la FLÈCHE
const TRAIL_SLOTS = 18;       // C1 TRAÎNÉE ARDENTE (be-traine) — pool FIXE (zéro allocation)
const TRAIL_S = Array.from({ length: TRAIL_SLOTS }, () => ({ x: 0, y: 0, t: 0 }));
let trailCur = 0;             // …le curseur du pool (anneau)
let trailDropT = 0;           // …l'horloge de dépôt des points de feu
let burnT = 0;                // …l'horloge des morsures (LE PAS DE L'AURA)
let beBlindeT = 0;            // C1 COQUE RENVOYEUSE (be-blinde) : le délai entre deux renvois d'orbe
const CHARGE_DMG = 1.6;       // fraction du plein canon par tick de ruée
const CHARGE_W = 46;          // px : demi-largeur de la voie de la ruée
                              // (CHARGE_PUSH est mort — X16c : la charge TRAVERSE, sans repousser)
const MARK_CONE = 15 * Math.PI / 180; // le cône de la CIBLE : 30° AU-DESSUS (±15°)
const PARADE_MANA = 5;        // manaOFFERT par une orbe PARÉE (RICOCHET)
const DRONE_OR = 29;          // px : rayon d'ORBITE des drones (PORTE-ESSAIM) — G1 : 36 → 29 (≈ −20 % ; « trop loin du vaisseau »)
const DRONE_SPD = 400;        // px/s : les drones foncent / reviennent
const DRONE_AIM_R = 420;      // px : G1 — la PORTÉE DE VISÉE des drones : le PLUS PROCHE dans 420 px, sinon TOUT DROIT vers le HAUT
const DRONE_LEASH = 160;      // px : G1 — un drone DÉPLOYÉ ne s'éloigne jamais à plus de ça du vaisseau (sinon il REVIENT)
const DRONE_STRIKE = 0.4;     // s entre deux frappes de l'ASSAUT (×droneAssault)
const DRONE_IDLE = 1.5;       // s entre deux tirs faibles en orbite (÷droneRate)
const DRONE_HIT_R = 52;       // px : rayon de la zone FRAPPÉE par drone (X14a2)
const ASSAULT_D = 150;        // px : la zone d'assaut EST DEVANT le vaisseau
let killSeqN = 0;             // ARB5 : le COMPTEUR des morts — horodatage e.killSeq
                              // (la CHAÎNE de RÉACTION, Réaction III, les relit)
let ordTgt = null;            // ARB5 : la cible d'ORDRE DE MISSION (Coordination III)
let murLabOn = false;         // ARB5 : le MUR VIVANT n'annonce PAS deux fois de suite
let actCd = 0;                // X14a2 : la recharge du GESTE (parade, ruée) — s
let dashWas = false;          // X14c1 : le bord MONTANT du dash (ONDE DE CHOC / RAGE)
let auraT = 0;                // …l'horloge de l'aura de coque (BÉLIER)
let ramT = 0;                 // …l'horloge du percussion (BÉLIER)
let chargeDmgT = 0;           // …l'horloge des dégâts de la ruée (BÉLIER)
let firePressE = false;       // X14a2 : l'EDGE d'appui de la frame — DÉRIVÉ en
let fireRelE = false;         // …tick depuis la gâchette, CONSUMÉ par shipGestures
let prevFireHeld = false;     // …l'état de la gâchette de la frame d'avant
let benchGunT = 0;            // …l'horloge du cycle de gâchette du pilote (banc)

// X4b VORTEX : 3 slots PRÉ-ALLOUÉS (école ORB_SLOTS) — un vortex aspire
// LÉGÈREMENT les ennemis autour de son centre pendant sa durée. Réécriture
// circulaire : zéro GC, comme tout le reste d'ici.
const VOR_SLOTS = [{ x: 0, y: 0, t: 0, dur: 1 }, { x: 0, y: 0, t: 0, dur: 1 }, { x: 0, y: 0, t: 0, dur: 1 }];
let vorCur = 0;

/** Pose un vortex en (x,y) — `dur` secondes d'aspiration (slot recyclé). */
function spawnVortex(x, y, dur = 1.5) {
  const v = VOR_SLOTS[vorCur]; // pool fini : la réécriture circulaire suffit
  vorCur = (vorCur + 1) % VOR_SLOTS.length;
  v.x = x; v.y = y; v.t = dur; v.dur = dur;
}

/** X4b STASE : le CARRÉ DE LUMIÈRE — 4 slots pré-alloués, contour qui
 *  S'ÉTEND (jusqu'au rayon de la figeaison) puis s'efface. Réécriture
 *  circulaire : zéro GC, comme tout le reste d'ici. */
const SQ_T = 0.45;            // durée du carré (s) — la lumière détend puis meurt
const SQ_SLOTS = [            // `r` : jusqu'où la lumière s'étire (lu au spawn)
  { x: 0, y: 0, t: 0, r: 200 }, { x: 0, y: 0, t: 0, r: 200 },
  { x: 0, y: 0, t: 0, r: 200 }, { x: 0, y: 0, t: 0, r: 200 },
];
let sqCur = 0;

function spawnStaseSq(x, y, r) {
  const s = SQ_SLOTS[sqCur];
  sqCur = (sqCur + 1) % SQ_SLOTS.length;
  s.x = x; s.y = y; s.t = SQ_T; s.r = r;
}

/** Horloges + ASPIRATION des vortex (une passe courte en dist² — zéro alloc).
 *  Appelé seulement tant qu'une carte (ENTROPIE / TROU NOIR) est possédée. */
function vortexTick(wdt) {
  for (let i = 0; i < VOR_SLOTS.length; i++) {
    const v = VOR_SLOTS[i];
    if (v.t <= 0) continue;
    v.t -= wdt;
    const r2 = VOR_R * VOR_R;
    for (const e of swarm.enemies) {
      if (e.dead || !e.solid()) continue;
      const dx = v.x - e.x;
      const dy = v.y - e.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > r2 || d2 < 4) continue; // au centre : plus rien à aspirer
      const pull = Math.min(VOR_PULL * wdt, Math.sqrt(d2) - 2); // jamais À TRAVERS le centre
      e.x += (dx / Math.sqrt(d2)) * pull;
      e.y += (dy / Math.sqrt(d2)) * pull;
    }
  }
}

/** Cible vivante la plus proche — partagée par ÉCHO et l'ÉCLAIR (zapNearest). X6c :
 *  `wantElite` (BALISE) ne retient que les ennemis à AFFIXES. · G1 : 4ᵉ argument
 *  optionnel `maxD` — la PORTÉE en px (les DRONES visent à ≤ DRONE_AIM_R) ; par
 *  défaut Infinity — les appels d'avant sont SANS EFFET. Zéro allocation. */
function nearestEnemy(x, y, wantElite = false, maxD = Infinity) {
  let best = null;
  let bd = maxD * maxD; // Infinity² reste Infinity — sans portée, rien ne est borné
  for (const e of swarm.enemies) {
    if (e.dead || !e.solid()) continue;
    if (wantElite && !e.rarity) continue; // X6c BALISE : l'ÉLITE d'abord
    const d = (e.x - x) ** 2 + (e.y - y) ** 2;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

/** X10b ESSAIM (RUCHE) : l'ennemi le PLUS FORT (PV max — boss compris).
 *  Zéro allocation : une passe, l'égalité profité à la première trouvée. */
function strongestEnemy() {
  let best = null;
  for (const e of swarm.enemies) {
    if (e.dead || !e.solid()) continue;
    if (!best || e.hp > best.hp) best = e;
  }
  return best;
}

/** G1 — LA CONSOLE DU PORTE-ESSAIM : un drone DÉPLOYÉ ne s'éloigne JAMAIS à
 *  plus de DRONE_LEASH px du vaisseau (« qu'ils soient moins loin du vaisseau,
 *  ils sont trop loin ») : au-delà de la corde, il REVIENT vers lui au pas du
 *  drone. Un appel par drone APRÈS son pas de vol — zéro allocation. */
function droneLeash(d, wdt) {
  const lx = d.x - ship.x, ly = d.y - ship.y;
  const ld = Math.hypot(lx, ly);
  if (ld <= DRONE_LEASH) return;      // dans la corde : rien
  const s = Math.min(ld - DRONE_LEASH, DRONE_SPD * wdt); // le retour au pas du drone
  d.x -= (lx / ld) * s;               // REVIENT vers le vaisseau
  d.y -= (ly / ld) * s;
}

/** X14a2 — LES GESTES DU CLIC GAUCHE : l'appui (firePressE) et le
 *  relâchement (fireRelE), DÉRIVÉS une fois par frame de la gâchette — le
 *  joueur comme le pilote du banc. LA FLÈCHE (SURRÉGIME) et le PORTE-ESSAIM
 *  (ASSAUT AU MAINTIEN) n'ont PAS de bord : leur geste EST le maintien (les
 *  horloges plus bas le lisent). Tout se lit dans la table VAISSEAUX (`gun`). */
function shipGestures() {
  const g = ship.gun; // posée au lancement par startOrRestart — data-driven
  if (firePressE) {
    if (g === 'missile') markTarget();                 // TRAQUEUR : la CIBLE
    else if (g === 'bille' && actCd <= 0) tryParade(); // RICOCHET : le bouclier PLEIN
  }
  if (fireRelE) {
    // X14c1 CIBLE TENACE : la marque TIENT 1 s de plus après le relâchement.
    if (cardStats.trCible && ship.marked) ship.markT = 1;
    else ship.marked = null; // la cible se LÂCHE avec le bouton (réappuyer = changer)
    if (g === 'rafale') { // BÉLIER : CHARGE AU RELÂCHEMENT — pistons ARMÉS ?
      if (ship.armT >= 1 && actCd <= 0) launchCharge();
      ship.armT = 0;     // relâcher avant 1 s = RIEN : les pistons se détendent
    } else if (g === 'obus') detonateObus(); // DÉMOLISSEUR : tout saute ENSEMBLE
  }
}

/** TRAQUEUR — MARQUER À L'APPUI : l'ennemi le plus PROCHAINE dans un cône de
 *  30° AU-DESSUS du vaisseau reçoit la CIBLE (réticule rouge TOURNANT — cuit).
 *  Tant que le tir est maintenu, tous les missiles CONVERGENT sur elle et
 *  mordent ×2 (mfx.markMul). Cône vide : pas de marque — le guidage redesert
 *  celui de X13f (la menace la plus proche). */
function markTarget() {
  let best = null, bd = Infinity;
  for (const e of swarm.enemies) {
    if (e.dead || !e.solid()) continue; // la horde seulement — pas les nuées
    const dx = e.x - ship.x, dy = ship.y - e.y; // dy > 0 : AU-DESSUS
    if (dy <= 10) continue;
    if (Math.abs(Math.atan2(dx, dy)) > MARK_CONE) continue; // hors du cône de 30°
    const d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = e; } // la plus PROCHE du vaisseau
  }
  ship.marked = best;
  ship.markMulX = 1; // X14c1 PROPAGATION : le ×1,5 du transfert meurt à la nouvelle marque
  ship.jumpN = 0;    // C1 CHASSEUR : les sauts de marque repartent À ZÉRO
  // X14c1 ŒIL DOUBLE : la DEUXIÈME cible du cône reçoit elle aussi la marque.
  ship.marked2 = null;
  if (cardStats.trOeil2 && best && runSpe !== 'predateur') { // ARB6 PRÉDATEUR : UNE SEULE cible — la 2ᵉ meurt
    let b2 = null, b2d = Infinity;
    for (const e of swarm.enemies) {
      if (e === best || e.dead || !e.solid()) continue;
      const dx = e.x - ship.x, dy = ship.y - e.y;
      if (dy <= 10 || Math.abs(Math.atan2(dx, dy)) > MARK_CONE) continue;
      const d = dx * dx + dy * dy;
      if (d < b2d) { b2d = d; b2 = e; }
    }
    ship.marked2 = b2;
  }
  if (best) { particles.burst(best.x, best.y, PATRONS.tri.couleur, 4); play('ui'); }
}

/** RICOCHET — PARADE À L'APPUI : le déflecteur devient un bouclier PLEIN
 *  pendant mfx.paradeT s (0,3) ; une orbe PARÉE dans ce créneau repart ×10
 *  (le RET_MUL du déflecteur — returnOrbe) et donne +5 MANA. Délai mini
 *  mfx.paradeCd s (0,8) entre deux parades — sauf parade RÉUSSIE : la suite
 *  est IMMÉDIATE (l'orbite des orbes impose le RYTHME : relâcher, réappuyer). */
function tryParade() {
  ship.actT = ship.actDur = ship.mfx.paradeT; // la fenêtre PLEINE
  actCd = ship.actCdMax = ship.mfx.paradeCd * ship.actCdMul; // …et son délai
  play('shieldHit', 0.55, 1); // le verre qui s'ouvre : la parade SE SENT
}

/** BÉLIER — CHARGE AU RELÂCHEMENT (pistons armés depuis 1 s) : ruée
 *  INVULNÉRABLE de mfx.chargeDist px (220) VERS LE CURSEUR qui PERCUTE et
 *  REPOUSSE tout ce qu'elle traverse (les dégâts vivent dans belierTick).
 *  Recharge mfx.chargeCd s (2) — l'anneau de player.draw LA MONTRRE. */
function launchCharge() {
  let dx = (pointer.x ?? ship.x) - ship.x;
  let dy = (pointer.y ?? ship.y - 120) - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 10) { dx = 0; dy = -1; } else { dx /= d; dy /= d; } // à défaut : en haut
  ship.dash.on = true;
  ship.dash.dx = dx; ship.dash.dy = dy; ship.dash.trav = 0;
  const dur = ship.mfx.chargeDist / CHARGE_UP; // ≈ 0,32 s à 220 px
  ship.invincible = Math.max(ship.invincible, dur + 0.12); // la ruée ne se croise pas
  ship.actT = ship.actDur = dur;               // l'anneau affiche sa DURÉE
  actCd = ship.actCdMax = ship.mfx.chargeCd * ship.actCdMul; // puis sa RECHARGE
  chargeDmgT = 0;
  play('bossWarn', 0.45, 1); // le cor d'alerte : le BÉLIER ANNONCE la ruée
  particles.burst(ship.x + dx * 16, ship.y - 16 + dy * 8, '#7cc914', 8); // X14a3 : les étincelles VERTES du contact
  if (treeFx.k_comete) spawnPickLabel('COMÈTE', '#ff9f43', ship.x, ship.y - 58); // ARB4 : la CHARGE ANNONCE son feu
  if (runSpe === 'taureau') spawnPickLabel('TAUREAU', PATRONS.car.couleur, ship.x, ship.y - 58); // ARB7 : la ruée ANNONCE le TAUREAU (×5)
}

/** X14d — PRISME × TRAQUEUR : un missile qui IMPACTE crache ses ÉCLATS — un
 *  par niveau de PRISME, chacun vers la menace la plus proche, à `w` (40 % —
 *  table MODULE_GUN) de la morsure du missile. POOL FIXE : zéro allocation,
 *  comme les éclats de la détonation ci-dessous. */
function missileShards(b) {
  const n = b.shards | 0;
  if (!n) return;
  const dS = b.dmg * MODULE_GUN.prisme.missile.w; // l'éclat pèse 40 % du missile
  for (let k = 0; k < n; k++) {
    const t = nearestEnemy(b.x, b.y); // « vers 1 ennemi proche PAR niveau »
    if (!t) break;
    const a = Math.atan2(t.y - b.y, t.x - b.x);
    const s = makeBullet(b.x, b.y, Math.sin(a) * BULLET_SPEED * 0.6, b.color || ship.gunCol, dS);
    s.vx = Math.cos(a) * BULLET_SPEED * 0.6;
    s.w = 6; s.h = 14;   // la clé de sprite du missile guide — DÉJÀ CUITA
    s.pierceNu = true;   // comme son père : les NUÉEs ne filtrent rien
    s.range = SHARD_RANGE; // X16c : l'éclat meurt à 160 px comme tous les éclats
    bullets.push(s);     // le pool a déjà réservé — zéro allocation
  }
}

/** ARB3 FRAGMENTATION (Missiles III) : un missile qui TUE libère 2 MINI-missiles
 *  vers les deux prochaines proies (40 % de sa morsure — école PRISME). Mêmes
 *  pools makeBullet/trimHoming : zéro allocation en combat. */
const fragBuf = [];      // scratch FIXE — les proies déjà promises à des minis
function fragMini(b, deadE) {
  fragBuf.length = 0;
  const dM = b.dmg * 0.4; // le mini-missile pèse 40 % du père
  for (let k = 0; k < 2; k++) {
    let nxt = null, nd = Infinity;
    for (const e2 of swarm.enemies) {
      if (e2.dead || e2 === deadE || fragBuf.includes(e2)) continue;
      const d = (e2.x - b.x) ** 2 + (e2.y - b.y) ** 2;
      if (d < nd) { nd = d; nxt = e2; }
    }
    if (!nxt) break;     // plus de proie : la fragmentation s'arrête là
    fragBuf.push(nxt);
    const mb = makeBullet(b.x, b.y, -BULLET_SPEED * 0.52, PATRONS.tri.couleur, dM);
    mb.w = 4; mb.h = 8;  // la clé des MICRO-missiles (X16d nuage) — DÉJÀ CUITA
    mb.homing = true; mb.tgt = nxt; mb.life = 1.6; // ils volent Court mais SÛR
    mb.pierceNu = true;  // comme leur père : les NUÉEs ne filtrent rien
    bullets.push(mb); trimHoming(); // le pool a déjà réservé — zéro allocation
  }
}

/** X16e — LA DÉTONATION PLEINE D'UN OBUS : la MÊME chose au CONTACT et au
 *  RELÂCHEMENT — une zone de mfx.detoR px (60) + des ÉCLATS radiaux
 *  (SHARD_RANGE), UNE seule fois. X16e : l'obus qui touche EXPLOSE PLEINEMENT
 *  (avant X16e : petite zone b.boom) — il n'y a plus DEUX gestes. */
function obusBlast(b, tnt) {
  // X14c1 GRAPPE : +4 éclats par obus (shardX porte le surplus des cartes —
  // recardAll sûr). X14d : `b.carryD` porte PRISME — +2 éclats par NIVEAU et
  // par obus (table MODULE_GUN) : la détonation suit AUSSI le module.
  const sh0 = (ship.mfx.shards | 0) + cardStats.shardX;
  const seq0 = killSeqN; // ARB5 : les morts DE CETTE détonation — la CHAÎNE (Réaction III) relit ces horodatages
  detMeas = true; // X16c : la ZONE compte pour la détonation courante (sonde bhm/bdm)
  if (runEvo?.id === 'onded') { // ——— X16d ONDE DE CHOC (DÉMOLISSEUR) : la
    // DÉTONATION NE LANCE PLUS D'ÉCLATS — une ONDE (rayon 90 px) fait ses
    // dégâts et FIGE 1 s (PAS de poussée — X16c). L'onde TRAVERSE la zone :
    // le 1er ennemi mord PLEIN (×ONDE_K), les suivants au poids de
    // CONE_DECAY (école PERCE) — triée par distance, pool FIXE, zéro GC.
    // X16i : « l'onde REMPLACE les éclats SANS LES COMPENSER » — elle porte
    // DES DÉGÂTS LOURDS (ONDE_K ×13, rayon ×1,5) et ×2 AU CŒUR de l'onde.
    const dm0 = b.boomD * ONDE_K * (ship.evoBoost ?? 1) * ship.mfx.blastDmg * tnt
      * (cardStats.blastDMul ?? 1) * (cardStats.resoMul ?? 1); // les cartes mordent AUSSI
    const coreR2 = (ONDE_R * 0.45) * (ONDE_R * 0.45);          // X16i : le cœur ×2
    let n = 0;
    const r2o = ONDE_R * ONDE_R;
    for (let i = 0; i < swarm.enemies.length && n < CONE_SLOTS.length; i++) {
      const e = swarm.enemies[i];
      if (e.dead || !e.solid()) continue;
      const dx = e.x - b.x, dy = e.y - b.y;
      if (dx * dx + dy * dy > r2o) continue;
      const s = CONE_SLOTS[n++]; s.e = e; s.dy = dx * dx + dy * dy;
    }
    for (let i = 1; i < n; i++) { // TRI D'INSERTION par distance croissante
      const it = CONE_SLOTS[i]; let j = i - 1;
      while (j >= 0 && CONE_SLOTS[j].dy > it.dy) { CONE_SLOTS[j + 1] = CONE_SLOTS[j]; j--; }
      CONE_SLOTS[j + 1] = it;
    }
    for (let i = 0; i < n; i++) {
      const it = CONE_SLOTS[i];    // X16i : `dy` porte le carré de la DISTANCE
      const e = it.e;              // (tri croissant — le plus PROCHE encaisse)
      const d = dm0 * Math.pow(CONE_DECAY, i) * (it.dy < coreR2 ? 2 : 1); // ×2 au CŒUR
      addDmg(d, false); // l'onde EST le geste — ACTIF
      e.addFrost(FROST.ONDE); // X16k : l'onde AJOUTE à la jauge (plus de figeaison)
      if (e.hit(d, true, 0)) onEnemyKilled(e);
    }
    spawnFlash(b.x, b.y, ONDE_R); // le DISQUE de l'onde (comme blastAt — R1.3)
    particles.burst(b.x, b.y, '#ffd166', 12); // X16i : les ÉCLATS de l'onde
    boomFX(b.x, b.y, ONDE_R);     // X16i : onde + secousse + son GRAVE
    detMeas = false;         // la sonde bhm/bdm lit la ZONE comme avant
  } else {
    const bombEvo = runEvo?.id === 'cryo'; // X16i : la zone CRYO grandit AUSSI
    const detoD = b.boomD * (bombEvo ? CRYO_K : 1) * (ship.evoBoost ?? 1) * ship.mfx.blastDmg * tnt;
    // C1 RÉACTION EN CHAÎNE (de-chaine) : les proies de la zone sont NOTÉES
    // AVANT — celles qui MOURRONT exploseNT À LEUR TOUR (UNE génération : les
    // répliques ne relancent RIEN — « sans relance infinie »).
    const ck = cardStats.deChainK || 0; // [0,3 / 0,45 / 0,6]
    let cn = 0;
    if (ck) { const dr2 = ship.mfx.detoR * ship.mfx.detoR;
      for (const e of swarm.enemies) {
        if (e.dead || !e.solid()) continue;
        const dx = e.x - b.x, dy = e.y - b.y;
        if (dx * dx + dy * dy <= dr2 && cn < 64) CHAIN_BUF[cn++] = e;
      }
    }
    // (blastAt fait déjà le ×1,5 de la famille BOMBES — X16i2 : il était DOUBLÉ
    // ICI, 2,25× au total ; la zone gèle à detoR ×1,5 : c'est LA même zone.)
    // Q2b MÉGA-OBUS (de-mega) : l'obus GÉANT (b.mega — posé par player.shoot)
    // fait sa zone à 90 px « MONTE À » — jamais sous la detoR déjà acquise.
    const megaR = b.mega ? Math.max(90, ship.mfx.detoR) : ship.mfx.detoR;
    G.blastAt(b.x, b.y, megaR, detoD, 0);
    if (ck) for (let i = 0; i < cn; i++) { const e = CHAIN_BUF[i]; // ——— la CHAÎNE
      if (!e.dead) continue;                        // survécu : RIEN ne repart
      const rx = e.x, ry = e.y;                     // SA position — celle de sa mort
      G.blastAt(rx, ry, ship.mfx.detoR * 0.6, detoD * ck, 0); // la réplique MORD
      particles.burst(rx, ry, PATRONS.spi.couleur, 6); // sa petite poussière violette
    }
    detMeas = false;
    if (runEvo?.id === 'cryo') { // X16d BOMBE CRYO : chaque explosion GÈLE la zone
      const rc = ship.mfx.detoR * 1.5;             // X16i : la zone gèle AUSSI ×1,5
      const r2c = rc * rc;                          // X16k : la zone AJOUTE franc à
      for (const e of swarm.enemies) {             // la jauge — les cibles à
        if (e.dead || !e.solid()) continue;        // frost ≥ QUAD croquent +25 %
        const dx = e.x - b.x, dy = e.y - b.y;      // (CRYO_HOOK).
        if (dx * dx + dy * dy <= r2c) e.addFrost(FROST.CRYO_BOMBE);
      }
    }
    const dmgS = b.dmg * 0.25 * tnt * (runEvo?.id === 'cryo' ? CRYO_SHARD : 1); // chaque ÉCLAT : un quart de l'obus — X16i2 : la CRYO les RABAISSE (les ÉCLATS RAIENT la formée entière — insensible à CRYO_K, ils portent sa SUR-morsure ×2,6)
    const nS = Math.max(1, sh0 + (b.carryD | 0)); // X14d : PRISME grossit la gerbe
    for (let k = 0; k < nS; k++) { // …ses ÉCLATS radiaux — POOL FIXE, zéro alloc
      const a = (k / nS) * Math.PI * 2;
      const s = makeBullet(b.x, b.y, Math.sin(a) * BULLET_SPEED * 0.55, PATRONS.spi.couleur, dmgS);
      s.vx = Math.cos(a) * BULLET_SPEED * 0.55;
      s.w = 5; s.h = 10; // '#b06cff|5x10' CUIT (BULLET_SPRITE_LIST)
      s.pierceNu = true; // comme la salve : les NUÉEs ne filtrent rien
      s.range = SHARD_RANGE; // X16c : l'ÉCLAT meurt à 160 px — la détonation RESTE locale
      s.det = detId; s.detX = b.x; s.detY = b.y; // X16c : sa détonation d'origine (la sonde les compte)
      if (treeFx.k_mines) { // ARB5 CHAMP DE MINES (Mines III) : les ÉCLATS ne
        s.vx *= 0.3; s.vy *= 0.3;         // tombent plus — ils RAMPENT vers la
        s.homing = true;                   // menace (GUIDÉS) et VIVENT plus longtemps
        s.life = 1.8;
        s.range = SHARD_RANGE * 2.5;
      }
      if (cardStats.deAffutes) s.pierce = 1; // X14c1 ÉCLATS AFFÛTÉS : il en percent un de plus
      bullets.push(s);   // le pool a déjà réservé — zéro allocation
    }
  }
  if (treeFx.k_ssm) { // ARB5 SOUS-MUNITIONS (Obus III) : chaque obus LÂCHE 3
    const smR = ship.mfx.detoR * 0.45;              // PETITES BOMBES AUTOUR de lui
    const smD = b.boomD * (ship.mfx.blastDmg ?? 1) * tnt * 0.35;
    const a0 = (detId % 6) * (Math.PI / 3);         // le triangle TOURNE à chaque détonation
    for (let k = 0; k < 3; k++) {
      const aa = a0 + (k / 3) * Math.PI * 2;
      G.blastAt(b.x + Math.cos(aa) * ship.mfx.detoR * 0.7,
        b.y + Math.sin(aa) * ship.mfx.detoR * 0.7, smR, smD, 0);
    }
  }
  if (treeFx.k_chaine) { // ARB5 RÉACTION EN CHAÎNE (Réaction III) : les morts de
    let seq = seq0;                                 // CETTE détonation EXPLOSENT À
    for (let gen = 0; gen < 2; gen++) {             // LEUR TOUR — deux générations
      let cn2 = 0;                                  // DE RELANCE (jamais trois).
      for (const e of swarm.enemies) if (e.dead && e.killSeq > seq && cn2 < 64) CHAIN_BUF[cn2++] = e;
      if (!cn2) break;
      const seqA = killSeqN;                        // capturé AVANT les relances…
      for (let i = 0; i < cn2; i++) { const e = CHAIN_BUF[i];
        G.blastAt(e.x, e.y, ship.mfx.detoR * 0.45, b.boomD * (ship.evoBoost ?? 1) * ship.mfx.blastDmg * tnt * 0.3, 0);
        particles.burst(e.x, e.y, PATRONS.spi.couleur, 3); // leur petite poussière violette
      }
      seq = seqA;                                   // …la génération suivante ne lit que les NOUVEAUX morts
    }
  }
  particles.burst(b.x, b.y, PATRONS.spi.couleur, 8); // la poussière violette
}

/** X16e — DÉTONATION AU CONTACT : l'obus qui TOUCHE un ennemi (ou le BOSS)
 *  EXPLOSE PLEINEMENT À CET ENDROIT — la même zone (mfx.detoR), les mêmes
 *  éclats, le même visuel de détonation que le relâchement — UNE seule fois,
 *  puis l'obus DISPARAÎT (la collision le libère). C'est SA PROPRE détonation
 *  pour la sonde (bhm/bdm se replient ; le compteur `oc` la compte). */
function obusContact(b, ex, ey) { // (ex, ey) = le point du CONTACT — l'ennemi
  let flying = 0; // X14c1 TRINITROTOLUÈNE : +20 % PAR OBUS EN VOL — comme au relâchement
  if (cardStats.deTnt) for (const f of bullets) if (f.tag === 'obus' && !f.dead && !f.pooled) flying++;
  const tnt = cardStats.deTnt ? 1 + 0.2 * flying : 1;
  detId++; // X16c : NOUVELLE détonation — la précédente se REPLIE dans les max de la run
  if (detHits > bhmMax) bhmMax = detHits;
  if (detDist > bdmMax) bdmMax = detDist;
  detHits = 0; detDist = 0;
  b.x = ex; b.y = ey; // l'EXPLOSION naît AU CONTACT — pas là où le plomb est né
  obusBlast(b, tnt);
  contactDets++;      // X16e : la sonde compte les détonations AU CONTACT
  boomShake(); play('bomb'); // la DÉTONATION SE SENT — horloge commune X16m
}

/** DÉMOLISSEUR — DÉTONATION AU RELÂCHEMENT : TOUS les obus EN VOL éclatent
 *  ENSEMBLE — la MÊME détonation pleine (obusBlast) que le contact : zone de
 *  mfx.detoR px (60) + des ÉCLATS radiaux par obus. Le relâchement fait
 *  sauter CE QUI EST ENCORE EN VOL ; le joueur RYTHME — tenir pour lancer,
 *  lâcher pour faire sauter. */
function detonateObus() {
  // X14c1 GRAPPE : +4 éclats par obus. TRINITROTOLUÈNE : +20 % de dégâts PAR
  // OBUS EN VOL au moment du relâchement — la détonation grossit avec la
  // charge gardée. X14d : `b.carryD` porte PRISME (voir obusBlast).
  let flying = 0;
  if (cardStats.deTnt) for (const b of bullets) if (b.tag === 'obus' && !b.dead && !b.pooled) flying++;
  const tnt = cardStats.deTnt ? 1 + 0.2 * flying : 1;
  let n = 0;
  detId++; // X16c : NOUVELLE détonation — la précédente se REPLIE dans les max de la run
  if (detHits > bhmMax) bhmMax = detHits;
  if (detDist > bdmMax) bdmMax = detDist;
  detHits = 0; detDist = 0;
  for (const b of bullets) {
    if (b.tag !== 'obus' || b.dead || b.pooled) continue; // seul un OBUS EN VOL
    obusBlast(b, tnt);          // X16e : la MÊME détonation pleine qu'au CONTACT
    freeBullet(b); n++;         // l'obus retourne au POOL (compaction)
  }
  if (n) { boomShake(); play('bomb'); } // la DÉTONATION SE SENT — horloge commune X16m
}

/** ARB7 MORTIER (spécialité DÉMOLISSEUR) : le vol EN CLOCHE de l'obus vers son
 *  point visé (b.tx/b.ty — posés au tir par player.js depuis le curseur) — ligne
 *  TENDUE à demi-vitesse + traînée de fumée : l'ARC SE LIT sans toucher au rendu
 *  cuit. L'ARRIVÉE déclenche la PLEINE détonation (obusContact — la même que le
 *  contact ennemi), puis l'obus retourne au POOL (compaction). Zéro allocation. */
function mortierStep(b, wdt) {
  const dx = b.tx - b.x, dy = b.ty - b.y;
  const d = Math.hypot(dx, dy);
  const st = BULLET_SPEED * 0.5 * wdt;    // plus LENT qu'un obus direct — il COUVE
  if (d <= st + 2) {                      // ARRIVÉ PILE POULIE : ça SAUTE
    b.x = b.tx; b.y = b.ty;
    obusContact(b, b.x, b.y);
    freeBullet(b);
    return;
  }
  b.x += (dx / d) * st; b.y += (dy / d) * st;
  if ((b.mt = (b.mt || 0) + wdt) >= 0.08) { // la TRAÎNÉE : une pointe toutes les 12,5/s
    b.mt = 0;
    particles.burst(b.x, b.y + 6, ship.gunCol ?? '#b06cff', 1);
  }
}

/** G2 — LA COULEUR CLAIRE du JUMEAU : chaque canal à 55 % vers le BLANC — le
 *  double de l'ÉCHO se VOIT à côté du plomb d'origine (la cuisson du sprite
 *  clair est demandée À LA DEMANDE par bulletSprite — cache projectiles.js). */
function echoLight(col) {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(col ?? '');
  if (!m) return col;
  const up = (h) => { const v = parseInt(h, 16); return Math.round(v + (255 - v) * 0.55).toString(16).padStart(2, '0'); };
  return `#${up(m[1])}${up(m[2])}${up(m[3])}`;
}

/** G2 — LE JUMEAU DE L'ÉCHO (carte ÉCHO, `cardStats.echoC` — LUE À CHAQUE tir) :
 *  avec sa probabilité, un plomb part EN DOUBLE — un 2ᵉ projectile IDENTIQUE
 *  (mêmes dégâts, même vol), décalé de 7 px sur le CÔTÉ, en couleur CLAIRE avec
 *  un HALO (b.draw — projectiles.js). FEU NOURRI (duo) : les jumeaux peuvent
 *  eux-mêmes faire écho — UNE seule 2ᵉ génération. Sonde __probe : `ech`. */
function echoPair(b, gen, into) {
  if (Math.random() >= cardStats.echoC) return; // la probabilité posée par la CARTE
  const t = makeBullet(b.x + 7, b.y, b.vy, echoLight(b.color), b.dmg);
  Object.assign(t, b); // MÊME plomb : vol, morsure, tags (bille, obus, guidé…)
  t.hitArr = [];       // SA propre liste d'ennemis déjà percés
  t.x = b.x + 7;       // …décalé de 7 px sur le côté (le JUMEAU brille à côté)
  t.color = echoLight(b.color); // plus CLAIR — et `twin` allume son HALO
  t.twin = gen;        // la génération du jumeau (1 · FEU NOURRI : 2)
  t.nue = 0;           // NUÉE (duo) : SON éclair à lui, UNE fois
  echoTwinN++;         // __probe `ech` : les tirs doublés de la partie
  into.push(t);        // il REJOINT la salve (stampRicochet + push — main.js)
  if (gen === 1 && cardStats.feuNourriP) echoPair(t, 2, into); // FEU NOURRI : 2ᵉ génération
}

/** X14a2 — LE PILOTE DU BANC SIMULE LE CLIC : la gâchette RESTE ENFONCÉE pour
 *  les vaisseaux dont le geste EST LE MAINTIEN (FLÈCHE, PORTE-ESSAIM — mesures
 *  de cadence justes) ; pour ceux qui VIVENT DU BORD (CIBLE, PARADE, CHARGE,
 *  DÉTONATION) elle CYCLE tenir 4 s → lâcher ~1,2 s : sans relâchement leur
 *  geste ne vivrait JAMAIS au banc. */
function pilotGun(wdt) {
  if (NSHOT) { fireHeld = false; return; } // X16c : le banc SANS TIR — la menace du bas se mesure
  if (ship.gun === 'salve' || ship.gun === 'essaim') { fireHeld = true; return; }
  benchGunT += wdt;                    // le cycle DU BORD : tenir… puis lâcher
  fireHeld = benchGunT < 4;            // (le relâchement DONC le geste)
  if (benchGunT > 5.2) benchGunT = 0;  // …et la suite : l'appui suivant
}

/** X14a2 BÉLIER — LE CORPS À CORPS : l'AURA DE COQUE (×1 à 160 px → ×3 au
 *  contact) et la RUÉE (percute + REPOUSSE). Appelé chaque frame — passes
 *  courtes, zéro allocation. */
function belierTick(wdt) {
  const m = ship.mfx;
  // X14c1 : le BORD DESCENDANT du dash — ONDE DE CHOC (l'arrivée EXPLOSE :
  // 100 px, 4 dégâts) et RAGE DE BÉLIER (3 s : l'aura mord ×5, rafale 190 px).
  if (dashWas && !ship.dash.on) {
    if (cardStats.beOnde) G.blastAt(ship.x, ship.y, 100, 4, 0); // X16c : l'arrivée de la ruée EST le geste
    if (cardStats.beRage) ship.rageT = 3;
  }
  dashWas = ship.dash.on;
  // ——— LA RUÉE : sa voie mord par ticks — elle TRAVERSE SANS REPOUSSE (X16c :
  // le CHARGE_PUSH est mort — « la charge traverse et frappe », boss et COLOSSE
  // immuables compris : plus personne ne déplace un ennemi parce qu'il est touché).
  if (ship.dash.on) {
    chargeDmgT -= wdt;
    if (chargeDmgT <= 0) {
      chargeDmgT = CHARGE_TICK;
      const chunk = ship.shotBaseDmg() * CHARGE_DMG * m.ramMul * (runSpe === 'taureau' ? 5 : 1); // PERCUTÉ LOURD mord ×2 · ARB7 TAUREAU : la ruée EST l'arme — elle mord ×5
      for (const e of swarm.enemies) {
        if (e.dead || !e.solid()) continue;
        if (Math.abs(e.x - ship.x) < CHARGE_W + e.t.w / 2 &&
            Math.abs(e.y - ship.y) < 60 + e.t.h / 2) {
          particles.burst(e.x, e.y, PATRONS.car.couleur, 4); // étincelles VERTES au contact
          if (cardStats.beCrash) e.addFrost(FROST.CRASH); // X16k CRASH LOURD : la ruée AJOUTE à la jauge (X16c : elle ne REPOUSSE PLUS)
          addDmg(chunk, false); // X16c : la ruée EST le geste — ACTIF
          if (e.hit(chunk, true, 0)) { // transpercé : ça saigne
            onEnemyKilled(e);
            if (treeFx.k_broyeur) G.blastAt(e.x, e.y, 80, ship.shotBaseDmg() * 1.5, 0); // ARB4 BROYEUR : la ruée qui tue EXPLOSE aussi
          }
        }
      }
      // BX5 — LA RUÉE COUPE les NŒUDS du TISSERAND (la voie EST une morsure —
      // la priorité de la mesure : toutes les sources tranchent la soie).
      const bo3 = swarm.boss;
      if (bo3 && !bo3.dead && bo3.nodeBox) bo3.nodeBox(ship.x, ship.y, CHARGE_W / 2 + 8, 60);
    }
    if (m.chargeOrbe) { // CHARGE RENVOYEUSE : les orbes de la voie repartent
      const orbArr = liveOrbes(); // pool fixe lu en place — jamais recopié
      for (let i = 0; i < orbArr.length; i++) {
        const o = orbArr[i];
        if (o.live && Math.abs(o.x - ship.x) < CHARGE_W + ORBE.R &&
            Math.abs(o.y - ship.y) < 60 + ORBE.R) returnOrbe(o);
      }
    }
    // ARB4 COMÈTE (charge III) : la ruée LAISSE UNE TRAÎNÉE DE FEU — des
    // étincelles ORANGES naissent derrière la corne (pool de particules : zéro
    // allocation). L'horloge vit au niveau du MODULE (cometeT).
    if (treeFx.k_comete && (cometeT -= wdt) <= 0) {
      cometeT = 0.05; // 20 par seconde — la trace SE LIT sans aveugler
      particles.burst(ship.x - ship.dash.dx * 16, ship.y + 4 - ship.dash.dy * 10, '#ff9f43', 2);
    }
    // C1 TRAÎNÉE ARDENTE (be-traine) : la charge LAISSE DU FEU — des points
    // de combustion qui BRÛLENT (dégâts de l'AURA) pendant 1-2 s. Le VISUEL
    // vit dans les étincelles du patron (rien de nouveau à dessiner).
    if (cardStats.beTraine && (trailDropT -= wdt) <= 0) {
      trailDropT = 0.12;
      const s = TRAIL_S[trailCur]; trailCur = (trailCur + 1) % TRAIL_SLOTS;
      s.x = ship.x; s.y = ship.y + 12; s.t = cardStats.beTraine;
      particles.burst(ship.x, ship.y + 12, PATRONS.car.couleur, 2);
    }
  }
  // ——— C1 TRAÎNÉE ARDENTE : le feu RALENTIT… puis MORD au PAS DE L'AURA —
  // la même morsure qu'un tick d'aura (sans la proximité) : « ceux qui la
  // traversent » brûlent PENDANT 1-2 s, point par point.
  if (cardStats.beTraine) {
    let anyFire = false;
    for (let i = 0; i < TRAIL_SLOTS; i++) { const s = TRAIL_S[i]; if (s.t > 0) { s.t -= wdt; anyFire = true; } }
    if (anyFire && (burnT -= wdt) <= 0) {
      burnT = AURA_TICK; // LE PAS DE L'AURA : une morsure par tick, comme elle
      const burnD = ship.shotBaseDmg() * AURA_BASE * m.auraDmg * PASSIVE_MUL;
      for (let i = 0; i < TRAIL_SLOTS; i++) { const s = TRAIL_S[i];
        if (s.t <= 0) continue;
        for (const e of swarm.enemies) {
          if (e.dead || !e.solid()) continue;
          const dx = e.x - s.x, dy = e.y - s.y;
          if (dx * dx + dy * dy > 1156) continue; // 34 px : la TRAÎNÉE mord
          addDmg(burnD, true); // le feu EST un geste — passif (école aura)
          if (e.hit(burnD, true, 0)) onEnemyKilled(e);
          particles.burst(e.x, e.y, PATRONS.car.couleur, 1); // une étincelle VERTE
        }
      }
    }
  }
  // ——— L'AURA DE COQUE : tout ce qui frôle saigne — DÉGÂTS FORTS,
  // ×1 à 160 px → ×3 AU CONTACT (la rafale S'ÉTEINT à la même portée).
  if ((auraT -= wdt) <= 0) {
    auraT = AURA_TICK;
    const r2 = m.auraR * m.auraR;
    for (const e of swarm.enemies) {
      if (e.dead || !e.solid()) continue;
      const dx = e.x - ship.x, dy = e.y - ship.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      const aMax = cardStats.beRage && ship.rageT > 0 ? 5 : AURA_MAX; // X14c1 RAGE DE BÉLIER : ×5
      const prox = 1 + (aMax - 1) * (1 - Math.sqrt(d2) / m.auraR); // ×1 → ×3 (×5 en RAGE)
      // ARB4 GRAVITÉ (aura III) : l'aura ATTIRE lentement les ennemis vers la
      // coque — 12 % du chemin par TICK d'aura (0,25 s) : le vol RESTE lisible.
      if (treeFx.k_gravite) { e.x -= dx * 0.12; e.y -= dy * 0.12; }
      const dmg = ship.shotBaseDmg() * AURA_BASE * prox * m.auraDmg * PASSIVE_MUL * (runSpe === 'trou-noir' ? 0.5 : 1); // X16c : l'AURA frappe sans visée — passive · ARB7 TROU NOIR : le puits mord la MOITIÉ
      particles.burst(e.x, e.y, PATRONS.car.couleur, 2); // l'aura VERTE : deux éclats
      addDmg(dmg, true);
      if (e.headBite) e.headBite(e.x, e.y - (e.t.h || 60) * 0.42, 34); // BX6 : l'AURA DU BÉLIER mord les TÊTES de l'Hydre au contact du corps
      if (e.facetBite) e.facetBite(e.x, e.y + (e.t.h || 60) * 0.35, 40); // BX7 : l'AURA DU BÉLIER mord les FACETTES du PRISME (le bord qui la touche)
      if (e.hit(dmg, true, 0)) onEnemyKilled(e);
    }
    // ARB7 TROU NOIR (spécialité BÉLIER) : le PUITS AVALE les TIRS ENNEMIS qui
    // entrent dans l'aura — ils DISPARAISSENT (étincelles vertes au bord du
    // puits ; freeBullet → la compaction les retirera d'ebullets). Zéro allocation.
    if (runSpe === 'trou-noir') {
      for (let bi = ebullets.length - 1; bi >= 0; bi--) {
        const eb = ebullets[bi];
        const ex2 = eb.x - ship.x, ey2 = eb.y - ship.y;
        if (ex2 * ex2 + ey2 * ey2 <= r2) { particles.burst(eb.x, eb.y, PATRONS.car.couleur, 2); freeBullet(eb); }
      }
    }
    // C1 COQUE RENVOYEUSE (be-blinde) : l'aura RENVOIE une orbe ENNEMIE qui la
    // frôle — au plus UNE toutes les 6/4/2,5 s (le renvoi vit dans returnOrbe).
    if (cardStats.beBlinde && beBlindeT <= 0) {
      const orbArr = liveOrbes(); // pool fixe lu en place — jamais recopié
      for (let i = 0; i < orbArr.length; i++) {
        const o = orbArr[i];
        if (!o.live) continue;
        const ox = o.x - ship.x, oy = o.y - ship.y;
        if (ox * ox + oy * oy <= r2) { returnOrbe(o); beBlindeT = cardStats.beBlinde; break; }
      }
    }
  }
}

// ——— X14a2 LE PORTE-ESSAIM : SES DRONES — pool FIXE (ship.drones, né dans
// reset de player.js). ASSAUT AU MAINTIEN : ils foncent en formation de
// FLÈCHE sur la zone DEVANT le vaisseau et y frappent ×mfx.droneAssault ;
// relâcher = retour en ORBITE (où ils tirent seuls, faiblement). Lecture :
// une alvéole ÉTEINTE (player.draw) = son drone est DEHORS. Zéro allocation.

/** Le NOMBRE de drones : 6 + 1 par tranche de 25 niveaux de POUVOIR (S4 —
 *  l'ex-palier 25 des héros, REPORTÉ) + la maîtrise — PLAFOND 12. */
function droneCount() {
  if (runSpe === 'mere-porteuse') return 1; // ARB7 MÈRE-PORTEUSE : UN SEUL GROS DRONE-VAISSEAU — il COPIE le tir à 100 % (bloc du tir, plus bas) + il est DEUX FOIS PLUS GROS au rendu (drawDrones)
  let extra = (ship.mfx.droneBonus | 0) + (cardStats.rucheN | 0); // X16a RÉSERVE DE RUCHE (carte exclusive du Porte-essaim)
  extra += Math.min(5, Math.floor(atl.pouvoir / 25)); // S4 : reporté sur POUVOIR (ex « héros de palier 25 »)
  return Math.min(12, 6 + extra);
}

/** ARB5 REINE (Drones III) : 10 % DES KILLS pondent un drone TEMPORAIRE (10 s) —
 *  pool FIXE de 6 (ship.drT, né dans le reset de player.js) : il ORBITTE et
 *  ponte FAIBLE comme les leurs, puis s'éteint EN LUMIÈRE. Zéro allocation. */
function eggDrone(x, y, force = 0) {
  if (!force && Math.random() >= 0.1) return; // LA REINE pond — un kill sur dix · ARB7 COLONIE : `force` PONDS À CHAQUE kill
  let slot = null;
  for (let i = 0; i < ship.drT.length; i++) if (ship.drT[i].t <= 0) { slot = ship.drT[i]; break; }
  if (!slot) return;                          // ruche pleine : la ponte tombe
  slot.x = x; slot.y = y;
  slot.a = Math.random() * Math.PI * 2;
  slot.cool = 0.35 + Math.random() * 0.2;
  slot.t = force ? 8 : 10;                   // REINE : 10 s · ARB7 COLONIE : 8 s — le TEXTE des deux
  particles.burst(x, y, PATRONS.hex.couleur, 6); // la PONTE SE VOIT
}

/** ARB7 PARASITES (spécialité PORTE-ESSAIM) : chaque drone CHASSE sa proie et
 *  S'Y ACCROCHE — il la RONGE au pas LENT (morsure faible, étincelles). La proie
 *  MORTE sous la dent, le parasite SAUTE sur la suivante : c'est LA transmission
 *  du texte (« un ennemi tué avec un parasite le transmet »). Zéro allocation :
 *  nearestEnemy + les pools existants ; d.att/d.pp naissent PARESSEUX. */
function paraTick(d, wdt, m) {
  if (!d.att || d.att.dead) d.att = nearestEnemy(d.x, d.y); // TRANSMISSION (ou première prise)
  const t = d.att;
  if (!t) {                              // plus personne : doux retour près de la coque
    d.pp = (d.pp ?? 0) + wdt * 1.7;      // orbite SERRÉE — comme les pondus Reine
    const ox = ship.x + Math.cos(d.pp) * DRONE_OR, oy = ship.y + Math.sin(d.pp) * DRONE_OR;
    const rx = ox - d.x, ry = oy - d.y;
    const rd = Math.hypot(rx, ry) || 1;
    const rs = Math.min(rd, DRONE_SPD * wdt);
    d.x += (rx / rd) * rs; d.y += (ry / rd) * rs;
    d.out = 0;                           // l'alvéole SE RALLUME (la lecture reste juste)
    return;
  }
  const dx = t.x - d.x, dy = t.y - d.y;
  const dist = Math.hypot(dx, dy) || 1;
  const rr = 20 + Math.min(t.t.w, t.t.h) / 2; // le CONTACT du parasite — école kamikaze
  if (dist > rr) {                       // EN CHASSE : il vole vers sa proie
    const step = Math.min(dist - rr + 2, DRONE_SPD * (cardStats.peRapide || 1) * wdt);
    d.x += (dx / dist) * step; d.y += (dy / dist) * step;
    d.out = 1;                           // DEHORS : son alvéole s'ÉTEINT
    return;
  }
  d.out = 1;                             // ACCROCHÉ : il RONGE au pas lent
  d.cool -= wdt * (m.droneRate || 1);    // la Coordination accélère AUSSI la rumination
  if (d.cool > 0) return;
  d.cool = 0.4;                          // une morsure toutes les 0,4 s — « çà mordre »
  const dmg = ship.shotBaseDmg() * (m.droneDmg || 1) * 0.35 * (ship.evoBoost ?? 1);
  addDmg(dmg, false);                    // le drone EST le geste — ACTIF (école X16c)
  if (t.hit(dmg, true, 0)) onEnemyKilled(t); // RONGÉ À MORT → le parasite saute plus haut
  particles.burst(t.x, t.y, PATRONS.hex.couleur, 2);
}

/** ARB5 → O1 POLLEN III : les drones VIVANTS — la troupe ET les pondus Reine.
 *  (L'ex-MIEL payait +10 or/drone ; ESSAIM NOURRICIER remplit 2 % de jauge.) */
function droneVivants() {
  let v = ship.droneN | 0;
  for (let i = 0; i < ship.drT.length; i++) if (ship.drT[i].t > 0) v++;
  return v;
}

/** ARB5 ORDRE DE MISSION (Coordination III) : le clic POSE la cible — TOUS les
 *  drones la maleNT tant qu'elle vit (dronesTick). Clic dans le vide : RELÂCHE. */
function ordSet(x, y) {
  let best = null, bd = 90 * 90;
  for (const e of swarm.enemies) {
    if (e.dead || !e.solid()) continue;
    const dx = e.x - x, dy = e.y - y, d2 = dx * dx + dy * dy;
    if (d2 < bd) { bd = d2; best = e; }
  }
  ordTgt = best;
  if (best) spawnPickLabel('ORDRE !', PATRONS.hex.couleur, x, y - 24);
}

function dronesTick(wdt) {
  const m = ship.mfx;
  const n = (ship.droneN = droneCount());
  const assault = state === 'playing' && fireHeld; // ASSAUT AU MAINTIEN
  const zx = ship.x, zy = ship.y - ASSAULT_D;      // la zone DEVANT le vaisseau
  const D = ship.drones;
  if (ordTgt && ordTgt.dead) ordTgt = null;        // ARB5 : la cible d'ORDRE est tombée
  if (treeFx.k_mur) {                              // ARB5 MUR VIVANT : UNE annonce…
    if (assault && !murLabOn) { murLabOn = true; spawnPickLabel('MUR VIVANT', PATRONS.hex.couleur, ship.x, ship.y - 58); }
    else if (!assault) murLabOn = false;           // …par maintien de gâchette
  }
  for (let i = 0; i < n; i++) {
    const d = D[i];
    // ARB7 PARASITES : la spécialité CHANGE LE VOL — chasse + accroche au lieu
    // de la formation/orbite (« s'accrochent aux ennemis et les rongent »).
    if (runSpe === 'parasites') { paraTick(d, wdt, m); continue; }
    if (assault) { // ——— FONCÉE : formation de FLÈCHE (berceau en V) sur la zone
      const k = i - (n - 1) / 2; // chaque drone SA place dans la formation
      // X14c1 ESSAIM DIVISÉ : deux formations — celle du curseur et son miroir.
      const half = cardStats.peDivise ? (i < Math.ceil(n / 2) ? -34 : 34) : 0;
      if (runEvo?.id === 'drono' || treeFx.k_kami) { // ——— X16d DRONES KAMIKAZES : en ASSAUT ils
        // CHERCHENT LA PROIE — le CONTACT EST la détonation (zone 50 px, ×3),
        // puis KAMO_REB s pour SE RECONSTRUIRE (retour en orbite, alvéole
        // RALLUMÉE pendant ce temps — la lecture des alvéoles reste juste).
        if (d.reb > 0) { // SE RECONSTRUIT : doux retour en orbite
          d.reb -= wdt;
          d.a += wdt * 1.7;
          const angR = d.a + (i / n) * Math.PI * 2;
          const ox = ship.x + Math.cos(angR) * DRONE_OR, oy = ship.y + Math.sin(angR) * DRONE_OR;
          const rx = ox - d.x, ry = oy - d.y;
          const rd = Math.hypot(rx, ry) || 1;
          const rs = Math.min(rd, DRONE_SPD * wdt);
          d.x += (rx / rd) * rs; d.y += (ry / rd) * rs;
          d.out = 0; // l'alvéole SE RALLUME : le drone se refabrique
          continue;
        }
        const prey = nearestEnemy(ship.x, ship.y - 30); // la menace DEVANT le vaisseau
        const tx = prey ? prey.x + k * 12 : zx + k * 26 + half; // sans proie : la formation
        const ty = prey ? prey.y : zy + Math.abs(k) * 13;
        const kdx = tx - d.x, kdy = ty - d.y;
        const kd = Math.hypot(kdx, kdy) || 1;
        const ks = Math.min(kd, DRONE_SPD * wdt);
        d.x += (kdx / kd) * ks; d.y += (kdy / kd) * ks;
        d.out = 1; // DEHORS : son alvéole s'ÉTEINT
        droneLeash(d, wdt);    // G1 : la CONSOLE — jamais à plus de 160 px du vaisseau
        for (const e of swarm.enemies) { // LE CONTACT EST LA DÉTONATION
          if (e.dead || !e.solid()) continue;
          const ex = e.x - d.x, ey = e.y - d.y;
          const rr = 16 + Math.min(e.t.w, e.t.h) / 2;
          if (ex * ex + ey * ey < rr * rr) {
            // X16i : la loi commune (dmgAct + IMPACTS) + le RENFORT de la carte
            // ARB5 KAMIKAZES (Ruche III) : sans évolution, la charge pèse ×2 —
            const dmg = ship.shotBaseDmg() * m.droneDmg * (runEvo?.id === 'drono' ? KAMO_K : 2)
              * (ship.evoBoost ?? 1) * impactF();
            G.blastAt(d.x, d.y, KAMO_R, dmg, 0); // la zone mord — le geste (ACTIF)
            boomShake(); // X16m : la détonation du kamikaze joint LA horloge commune
            // REV-B : plus d'addDmg externe — blastAt FAIT DÉJÀ son addDmg par
            // ennemi mordu ; le compte DEUX FOIS (et en cas de plafond BLAST_FRAME_CAP
            // il comptait du dégât fantôme jamais mordu).
            particles.burst(d.x, d.y, PATRONS.hex.couleur, 10);
            d.reb = runEvo?.id === 'drono' ? KAMO_REB : 3; // …puis SE RECONSTRUIRE — ARB5 KAMIKAZES (Ruche III) : 3 s, le TEXTE
            break;
          }
        }
        continue;
      }
      let tx = zx + k * 26 + half, ty = zy + Math.abs(k) * 13;
      let hunt = false; // X16i2 — LA CHASSE : le rayon d'un drone laser ne frappe
                        // QU'EN COLONNE vers le haut — si AUCUNE proie n'y est, le
                        // drone se PLACE SOUS sa proie la plus proche (en vague les
                        // traîners latéraux traînaient la vague — −10 % mesurés).
      if (runEvo?.id === 'dronel') {
        const prey = nearestEnemy(d.x, d.y);
        if (prey && !(Math.abs(prey.x - d.x) <= 5 + prey.t.w / 2 && prey.y < d.y)) {
          tx = prey.x; ty = prey.y + prey.t.h / 2 + DRONE_HOVER;
          hunt = true;
        }
      }
      // ARB5 MUR VIVANT (Écran III) : le clic MAINTENU ALIGNNE les drones en
      // MUR PLAT devant le vaisseau — et ce mur COUPE les tirs ennemis (plus bas).
      if (treeFx.k_mur) { tx = ship.x + k * 34; ty = zy; }
      // ARB5 ORDRE DE MISSION (Coordination III) : la cible POSÉE au clic —
      // TOUS les drones la maleNT (elle prime sur le mur et sur la chasse).
      if (treeFx.k_ordre && ordTgt) { tx = ordTgt.x + k * 15; ty = ordTgt.y - 6; }
      const dx = tx - d.x, dy = ty - d.y;
      const dist = Math.hypot(dx, dy) || 1;
      const step = Math.min(dist, DRONE_SPD * (cardStats.peRapide || 1) * wdt); // C1 ESSAIM RAPIDE : la foncée ACCLÉLÈRE
      d.x += (dx / dist) * step; d.y += (dy / dist) * step;
      d.out = 1; // DEHORS : son alvéole s'ÉTEINT (lecture immédiate)
      droneLeash(d, wdt); // G1 : la CONSOLE — jamais à plus de 160 px du vaisseau
      if (treeFx.k_mur) { // ARB5 MUR VIVANT : le mur COUPE les tirs ennemis qui
        for (let bi = ebullets.length - 1; bi >= 0; bi--) { // le touchent — il
          const eb = ebullets[bi];                          // VIT tant que la
          const ex2 = eb.x - d.x, ey2 = eb.y - d.y;         // gâchette tient.
          if (ex2 * ex2 + ey2 * ey2 < 400) { // 20 px : le plomb MEURT sur le mur
            particles.burst(eb.x, eb.y, PATRONS.hex.couleur, 3);
            freeBullet(eb); // recyclé — la compaction le retirera d'ebullets
          }
        }
      }
      d.cool -= wdt;
      if (d.cool <= 0 && (dist < 30 || hunt)) { // il EST sur sa zone — ou EN CHASSE :
                                                 // il FRAPPE ×2 (REINE ×3) · X16i2 : un
                                                 // drone laser tire MÊME EN VOL vers sa proie
        d.cool = DRONE_STRIKE / (cardStats.peRapide || 1); // C1 ESSAIM RAPIDE : la cadence des frappes MONTE
        if (runEvo?.id === 'dronel') { // ——— X16d DRONES LASER : ils RESTENT en
          // formation et tirent de COURTS RAYONS (RAY_LEN px) vers le haut au
          // lieu de foncer — la morsure est celle d'un plomb FAIBLE (école
          // ponte ×0,4) ; le rayon couvre la colonne AU-DESSUS du drone.
          const dmgR = ship.shotBaseDmg() * m.droneDmg * RAY_K
            * (ship.evoBoost ?? 1) * impactF(); // X16i : la loi commune des IMPACTS
          let yEnd = d.y - RAY_LEN, hitAny = false, nHit = 0;
          for (const e of swarm.enemies) {
            if (e.dead || !e.solid()) continue;
            // X16i2 : la fenêtre suit LA GROSSEUR de la cible (RAY_WIDE) — en
            // cible unique la colonne ne ratait plus les drones d'à côté.
            if (Math.abs(e.x - d.x) > 5 + e.t.w / 2 + (e.t.w > 56 ? RAY_WIDE : 0)) continue;
            if (e.y + e.t.h / 2 < d.y - RAY_LEN || e.y - e.t.h / 2 > d.y + 8) continue;
            addDmg(dmgR, false); // X16c : les drones sont le geste — ACTIF
            if (e.hit(dmgR, true, 0)) onEnemyKilled(e);
            particles.burst(e.x, e.y, PATRONS.hex.couleur, 2);
            hitAny = true;
            const top = e.y - e.t.h / 2;
            if (top < yEnd) yEnd = top; // le rayon S'ARRÊTE au dernier MORDU
            if (++nHit >= RAY_HITS) break; // X16i2 : 3 MORSURES MAX par volée — en
                                           // vague la colonne EMPILE les ennemis (le
                                           // ×1 unique traînait la vague à −29 %) ; au
                                           // stand (≤2 par colonne) LA RÈGLE NE BOUGE PAS.
          }
          if (hitAny) { // UN segment par frappe — slot FIXE, zéro allocation
            const s = RAY_SLOTS[rayCur]; rayCur = (rayCur + 1) % RAY_SLOTS.length;
            s.x = d.x; s.y = d.y - 6; s.y2 = yEnd; s.t = 0.12;
          }
        } else {
        const dmg = ship.shotBaseDmg() * ship.dmgAct * m.droneDmg * m.droneAssault;
        // X14d : LE DPS N'ENTEND PLUS LES FRAPPES À VIDE — l'anneau comptait
        // la frappe PUIS chaque ennemi mordu (e.hit note aussi) : un assaut
        // dans le vide versait du dégât fantôme (le STAND le montrait). Chaque
        // ennemi mord note SON dégât (e.hit → noteDamage) — rien d'autre.
        for (const e of swarm.enemies) {
          if (e.dead || !e.solid()) continue;
          const ex = e.x - d.x, ey = e.y - d.y;
          if (ex * ex + ey * ey < DRONE_HIT_R * DRONE_HIT_R) {
            // C1 FRAPPE GROUPÉE (pe-groupe) : les drones SUR LA MÊME cible
            // s'épaississent — +10 % chacun, plafond de la carte (×1,5-2,2).
            let dmgE = dmg;
            if (cardStats.peGroupeCap) {
              let allies = 0;
              for (let j = 0; j < n; j++) { const o = D[j];
                if (o === d) continue;
                const gx = e.x - o.x, gy = e.y - o.y;
                if (gx * gx + gy * gy < 900) allies++; // ~30 px : SUR LA MÊME CIBLE
              }
              dmgE = dmg * Math.min(cardStats.peGroupeCap, 1 + 0.2 * allies); // C2 FRAPPE GROUPÉE : +20 % par drone (plafond relevé)
            }
            particles.burst(e.x, e.y, PATRONS.hex.couleur, 2);
            addDmg(dmgE, false); // X16c : les drones du Porte-essaim sont le geste — ACTIF
            if (e.hit(dmgE, true, 0)) onEnemyKilled(e);
            // X14c1 DRONES BOMBARDIERS : chaque impact libère sa mini-explosion ·
            // MÈRE RUCHE : le kill d'assaut PONDE — la ruche double sa ponte 10 s.
            // Q2b DRONES BOMBARDIERS (pe-bomb) : l'impact d'assaut EXPLOSE —
            // zone stats.peBombR (30/40/55 px), dégâts ×0,5 DU TIR.
            if (cardStats.peBombR > 0) G.blastAt(e.x, e.y, cardStats.peBombR, dmgE * 0.5, 0);
            if (cardStats.peMere) ship.eggT = 10;
          }
        }
        } // X16d : fin du ELSE melee (DRONES LASER sinon)
      }
    } else { // ——— RETOUR EN ORBITE (l'angle PUBLIC tourne) + ponte faible
      d.a += wdt * 1.7;
      const ang = d.a + (i / n) * Math.PI * 2; // bien ÉCARTEÉS, jamais fusionnées
      const ox = ship.x + Math.cos(ang) * DRONE_OR;
      const oy = ship.y + Math.sin(ang) * DRONE_OR;
      const dx = ox - d.x, dy = oy - d.y;
      const dist = Math.hypot(dx, dy) || 1;
      const step = Math.min(dist, DRONE_SPD * (cardStats.peRetour ? 1.5 : 0.75) * (cardStats.peRapide || 1) * wdt); // X14c1 PONTE EXPRESS : le retour ×2 · C1 ESSAIM RAPIDE
      d.x += (dx / dist) * step; d.y += (dy / dist) * step;
      d.out = dist > 14 ? 1 : 0; // RENTRÉ : son alvéole se RALLUME
      d.cool -= wdt * m.droneRate; // la maîtrise PONT plus vite
      if (d.cool <= 0 && dist < 12) { // en orbite seulement : un plomb FAIBLE
        d.cool = (cardStats.peRelais || (DRONE_IDLE + i * 0.13)) * (ship.eggT > 0 ? 0.5 : 1); // C1 DRONES RELAIS : la ponte SE RÈGLE (1,2/0,9/0,6 s) · MÈRE RUCHE DOUBLE
        // G1 : le plomb part VERS L'ENNEMI VIVANT LE PLUS PROCHE DU DRONE
        // (≤ 420 px) ; sans proie à portée il part TOUT DROIT VERS LE HAUT —
        // même vitesse (BULLET_SPEED × 0,6) : seule la DIRECTION change.
        const t = nearestEnemy(d.x, d.y, false, DRONE_AIM_R);
        const dmgW = ship.shotBaseDmg() * ship.dmgAct * m.droneDmg * 0.4; // faibles : le canon porte
        const b = makeBullet(d.x, d.y, -BULLET_SPEED * 0.6, PATRONS.hex.couleur, dmgW);
        stampRicochet(b);      // X28 — TOUT REBONDIT : le plomb PONDU par le drone rebondit
        if (t) {
          const aa = Math.atan2(t.y - d.y, t.x - d.x);
          b.vx = Math.cos(aa) * BULLET_SPEED * 0.6;
          b.vy = Math.sin(aa) * BULLET_SPEED * 0.6;
          b.homing = true;            // guidé — mais ÉPHÉMÈRE (pas d'accumulation)
        }                             // sinon : né avec vy < 0 — il FILE DÉJÀ vers le HAUT
        b.life = m.missileLife * 0.7;
        b.pierceNu = true;
        bullets.push(b);            // le pool a déjà réservé — zéro allocation
        trimHoming();               // le plafond des guidés les borne tous
        noteDamage(dmgW);
      }
    }
  }

  // ——— ARB5 REINE (Drones III) : les DRONES PONDUS (ship.drT — pool FIXE de 6,
  // né dans le reset de player.js) ORBITENT SERRE et pontent FAIBLE à leur
  // tour ; à 0 s ils s'ÉTEIGNENT EN LUMIÈRE. Zéro allocation.
  const DT = ship.drT;
  for (let i = 0; i < DT.length; i++) {
    const q = DT[i];
    if (q.t <= 0) continue;
    q.t -= wdt;
    if (q.t <= 0) { particles.burst(q.x, q.y, PATRONS.hex.couleur, 5); continue; }
    q.a += wdt * 2.1;                                   // orbite SERRE (ruche)
    const ox = ship.x + Math.cos(q.a) * (DRONE_OR - 10), oy = ship.y + Math.sin(q.a) * (DRONE_OR - 10);
    const ddx = ox - q.x, ddy = oy - q.y;
    const dd = Math.hypot(ddx, ddy) || 1;
    const stp = Math.min(dd, DRONE_SPD * wdt);
    q.x += (ddx / dd) * stp; q.y += (ddy / dd) * stp;
    q.cool -= wdt * m.droneRate;                        // Coordination I accélère AUSSI les pondus
    if (q.cool <= 0 && dd < 26) {
      q.cool = DRONE_IDLE * 1.4;                        // ponte plus LENTE que la troupe
      // G1 : comme la troupe — le PLUS PROCHE à ≤ 420 px, sinon TOUT DROIT en HAUT.
      const t2 = nearestEnemy(q.x, q.y, false, DRONE_AIM_R);
      const dmgQ = ship.shotBaseDmg() * ship.dmgAct * m.droneDmg * 0.3;
      const bq = makeBullet(q.x, q.y, -BULLET_SPEED * 0.6, PATRONS.hex.couleur, dmgQ);
      stampRicochet(bq);
      if (t2) {
        const aa = Math.atan2(t2.y - q.y, t2.x - q.x);
        bq.vx = Math.cos(aa) * BULLET_SPEED * 0.6;
        bq.vy = Math.sin(aa) * BULLET_SPEED * 0.6;
        bq.homing = true;            // guidé — ÉPHÉMÈRE (comme la ponte de la troupe)
      }
      bq.life = m.missileLife * 0.6;
      bq.pierceNu = true;
      bullets.push(bq);            // le pool a déjà réservé — zéro allocation
      trimHoming();
      noteDamage(dmgQ);
    }
  }
}

/** G : L'INTERFACE par laquelle les CARDS touchent le jeu — construite UNE
 *  fois. Chaque helper lit l'état vivant du module ; `stats` est réassigné au
 *  reset de partie. Ajouter une carte = une entrée dans cards.js, jamais ici. */
const G = {
  ship, swarm,
  stats: cardStats, // réassigné par resetCardRun() à chaque partie
  get runEvo() { return runEvo; }, // X16i : l'évolution TENUE — les `apply` des cartes d'origine la lisent (« renforce ton X »)
  on: (evt, fn) => BUS[evt].push(fn), // branchement d'un hook (au PICK seulement)
  owned: (id) => ownedCards.get(id) ?? 0,
  addLife() { if (lives < MAX_LIVES + lifeCapB) lives++; else score += 250; }, // SAUT2b : le plafond SUIT les +2 VIES du CŒUR D'ÉTOILE
  addShield() { ship.boucliers = Math.min(BOUCLIERS_MAX, ship.boucliers + 1); }, // X16b : +1 bouclier (cartes) — plafond data-driven
  addScore(n) { score += n; }, // X1 : compensation en points (VAMPIRE déjà soigné)
  /** ÉCHO : le tir fantôme naît du corps — cyber cyan, vers la menace proche. */
  fireGhost(x, y) {
    const t = nearestEnemy(x, y);
    if (!t) return;
    const b = makeBullet(x, y, 0, '#aefcf6');
    stampRicochet(b);          // X28 — TOUT REBONDIT : l'ÉCHO fantôme rebondit
    const a = Math.atan2(t.y - y, t.x - x);
    b.vx = Math.cos(a) * 430;
    b.vy = Math.sin(a) * 430;
    b.dmg = ship.s.dmg * ship.upDmg * 0.6; // l'écho vaut 60 % du plein canon
    b.pierceNu = true;
    bullets.push(b); // le pool a déjà réservé (makeBullet) — zéro allocation
  },
  /** DÉTONATEUR / CONTRE-TEMPS / ÉPINE : explosion locale, longueur figée
   *  (les éclats du splitter naissent PENDANT la boucle, comme bombBlast).
   *  X6c : FRAGMENTS élargit (blastRMul), POUDRE charge (blastDMul), FUSION
   *  décuple la 5ᵉ explosion, RÉSONANCE (+3 %/carte SPIRALE) nourrit TOUTES
   *  les sources — lectures de table, zéro allocation. */
  blastAt(x, y, r, dmg, src = 1) { // X16c : `src` — 0 = geste du joueur (ACTIF), 1 = source PASSIVE
    dbSrc('explosion', dmg);       // DB1 : TOUTE explosion passe ici — la famille est comptée
    if (blastFrameN >= BLAST_FRAME_CAP) return; // X16c : 6 explosions de plus par IMAGE — le reste est ignoré
    if (blastGen + 1 > BLAST_CHAIN) return;     // X16c : profondeur ≤ 1 — une génération de plus, jamais deux
    blastFrameN++;
    const g0 = blastGen;
    blastGen = g0 + 1;
    // X16i — LA FAMILLE BOMBES/EXPLOSIONS (BOMBE CRYO · DRONES KAMIKAZES — et
    // la carte DÉTONATEUR sous leur évolution) : rayon ×1,5, dégâts ×2 AU
    // CŒUR, onde lumineuse + éclats + tremblement + son GRAVE (boomFX).
    const bombEvo = runEvo?.id === 'cryo' || runEvo?.id === 'drono';
    if (bombEvo) r *= 1.5;
    const coreR2 = bombEvo ? (r * 0.45) * (r * 0.45) : -1; // le CŒUR de l'explosion
    if (cardStats.blastRMul !== 1) r *= cardStats.blastRMul;
    if (cardStats.blastDMul !== 1) dmg *= cardStats.blastDMul;
    if (cardStats.fusionP && ++fusionN % FUSION_EVERY === 0) { r *= FUSION_R; dmg *= FUSION_D; }
    if (cardStats.resoMul !== 1) dmg *= cardStats.resoMul;
    const rMax = bombEvo ? BLAST_R_MAX * 1.5 : BLAST_R_MAX; // X16c plafond — ×1,5 bombes
    if (r > rMax) r = rMax;
    if (src) dmg *= PASSIVE_MUL;          // X16c : les sources passives mordent PASSIVE_MUL fois moins
    spawnFlash(x, y, r); // le disque local (R1.3) claque — jamais plein écran
    particles.burst(x, y, '#ffd166', bombEvo ? 14 : 8); // X16i : les ÉCLATS se VOIENT
    if (bombEvo) boomFX(x, y, r); else play('coreHit');
    const n = swarm.enemies.length;
    for (let j = 0; j < n; j++) {
      const e = swarm.enemies[j];
      if (e.dead || !e.solid()) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      // X16c-bis — LE BORD COMME CŒUR : contre un BOSS, la zone mord dès
      // qu'elle TOUCHE sa coque (rayon + demi-taille) — le bord de la hitbox
      // ne doit plus laisser la détonation SANS MORSURE (mesure X16c : le
      // DÉMOLISSEUR ne valait 2 000-6 600 DPS que de CENTRE).
      const eh = Math.min(e.t.w, e.t.h) * 0.5;
      const rr = e.isBoss ? r + eh : r;
      const dd2 = dx * dx + dy * dy;
      if (dd2 > rr * rr) continue;
      // X16i2 : le cœur de la BOMBE CRYO mord ×CRYO_CORE (la GROSSE cible vit
      // DANS le cœur ; la formée vit sur la couronne — c'est LE levier qui
      // remonte la cible unique sans gonfler la formée). Les autres bombes : ×2.
      const coreMul = runEvo?.id === 'cryo' ? CRYO_CORE : 2;
      const dj0 = dd2 < coreR2 ? dmg * coreMul : dmg; // X16i : ×2 AU CŒUR
      // X16i2 — LA CHUTE EN COURONNE QUADRATIQUE de la famille BOMBES : hors du
      // cœur, la morsure suit 1,5 − 0,7×(d/r)² — le contact PROCHE mord quasi
      // plein (la cible unique vit DANS/RÈS du cœur), le bord de la zone n'encaisse
      // plus la zone PLEINE (les formées passaient ×3-4 hors bande).
      // REV-B : facteur BORNÉ à 0 — au-delà de dd2 > 2,14·r² (et vite pour un
      // BOSS dont la zone est étendue à rr = r + eh) il devenait NÉGATIF et
      // e.hit (aucun clamp) SOIGNAIT la bordure de sa coque.
      const dj = dd2 < coreR2 ? dj0 : dmg * Math.max(0, 1.5 - 0.7 * (dd2 / (r * r)));
      particles.burst(e.x, e.y, e.t.color, 5);
      if (e.kind === 'tisserand' && e.nodeBite) e.nodeBite(x, y, r); // BX5 : TOUTE explosion coupe les NŒUDS du métier (obus, Nuée…)
      if (e.kind === 'hydre' && e.headBite) e.headBite(x, y, r * 0.7); // BX6 : TOUTE explosion mord les TÊTES et scelle les plaies
      if (e.kind === 'prisme' && e.facetBite) e.facetBite(x, y, r * 0.7); // BX7 : TOUTE explosion (obus compris) mord les FACETTES du PRISME
      addDmg(dj, src > 0); // X16c : la sonde par source
      if (detMeas) { detHits++; const dd = Math.max(0, Math.hypot(dx, dy) - eh); if (dd > detDist) detDist = dd; } // X16c-bis : mesurée JUSQU'AU BORD de la cible mordue
      if (e.hit(dj, true, 0)) onEnemyKilled(e); // dead = true ; compacté en fin d'update · X7a : chiffre BLANC
    }
    blastGen = g0; // X16c : la génération retombe — la chaîne repart de zéro
    if (cardStats.vortexOn) spawnVortex(x, y); // X4b ENTROPIE : l'explosion laisse un vortex
  },
  /** ÉCLAIR (carte) : l'éclair saute vers l'ennemi le plus proche — ça crépite. */
  zapNearest(x, y, dmg) {
    if (cardStats.resoMul !== 1) dmg *= cardStats.resoMul; // X6c RÉSONANCE
    const t = nearestEnemy(x, y);
    if (!t) return;
    particles.burst(t.x, t.y, '#6ee7ff', 10);
    play('ping');
    addDmg(dmg, false); // X16c : l'ÉCLAIR naît du tir — il compte ACTIF
    if (t.hit(dmg, true, 0)) onEnemyKilled(t); // X7a : l'éclair est NEUTRE → chiffre BLANC
  },
  /** RIPOSTE (carte cer) : le tir frôlé REPART chez nous, vers la menace
   *  proche — même TRANSFERT que le MIROIR (`moved` + push : zéro new). Sa
   *  vitesse se rend au présent ; le cyan proclame que c'à nous. */
  returnShot(b) {
    const t = nearestEnemy(b.x, b.y);
    const a = t ? Math.atan2(t.y - b.y, t.x - b.x) : -Math.PI / 2;
    const sp = Math.hypot(b.vx, b.vy) || 260;
    b.vx = Math.cos(a) * sp;
    b.vy = Math.sin(a) * sp;
    b.color = '#aefcf6'; // cyan joueur : ce tir est NÔTRE maintenant
    b.moved = true;      // compactBullets le retirera d'ebullets (recyclé)
    bullets.push(b);
    play('ping');
  },
  /** ESSAIM / NUÉE D'ORBES : la PETITE spirale pourchasseuse (violet) — un
   *  plomb GUIDÉ (steerHoming), billes 6×6 déjà cuites dans l'atlas (le
   *  sprite MISSILE les partage). Vaut 70 % du plein canon. X13f : l'étoile
   *  CHERCHEUSE a une DURÉE DE VIE (HOMO_LIFE) + le plafond HOMO_CAP. */
  fireSpiral(x, y) {
    const b = makeBullet(x, y, 0, PATRONS.spi.couleur);
    stampRicochet(b);          // X28 — TOUT REBONDIT : la spirale de carte rebondit
    const t = nearestEnemy(x, y);
    const a = t ? Math.atan2(t.y - y, t.x - x) : -Math.PI / 2;
    b.vx = Math.cos(a) * 380;
    b.vy = Math.sin(a) * 380;
    b.dmg = ship.s.dmg * ship.upDmg * 0.7;
    b.w = 6;
    b.h = 6;
    b.homing = true; // steerHoming (plus bas) l'oriente vers la menace proche
    b.life = HOMO_LIFE; // X13f : sinon elle ORBITTE indéfiniment (retour joueur)
    bullets.push(b); // le pool a déjà réservé (makeBullet) — zéro allocation
    trimHoming();     // X13f : plafond 24 — la plus vieille s'éteint
  },
  /** STASE (carte car) : la FIGEAISON — tous les ennemis à moins de r px se
   *  gèlent STASE_T secondes (le PLUS fort gagne) + le CARRÉ DE LUMIÈRE qui
   *  s'étend. TROU NOIR (duo car+spi) : un vortex naît AU CENTRE de la zone. */
  freezeAt(x, y, r) {
    const r2 = r * r;
    for (const e of swarm.enemies) {
      if (e.dead || !e.solid()) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      if (dx * dx + dy * dy <= r2) e.addFrost(FROST.STASE); // X16k : la zone AJOUTE à la jauge
    }
    spawnStaseSq(x, y, r); // le carré de lumière (pool pré-alloué — zéro GC)
    play('crystal');    // le verre qui gèle : la stase S'ENTEND
    if (cardStats.blackHole) spawnVortex(x, y, 2.5); // TROU NOIR : le centre dévore
  },
  /** X6c ÉCLATS : l'explosion naît PRÈS DE SA CIBLE — la menace proche. */
  blastNearest(r, dmg) {
    const t = nearestEnemy(ship.x, ship.y);
    if (t) this.blastAt(t.x, t.y, r, dmg);
  },
  /** X6c TOURBILLON : la CHAÎNE d'arcs — frappe la menace proche, puis saute
   *  vers les suivantes (rebonds lus dans cardStats.chainB — ÉTINCELLE). Le
   *  scratch est PRÉ-ALLOUÉ et réécrit : zéro GC, comme le reste d'ici. */
  zapChain(x, y, dmg, jumps = 0, ice = false) { // X16a : `jumps` force le nombre de sauts (ÉCLAIR) · X16c : `ice` FIGE chaque maillon 0,5 s (CHAÎNE GLACÉE — le RECUL est mort)
    if (cardStats.resoMul !== 1) dmg *= cardStats.resoMul; // X6c RÉSONANCE
    // C2b — L'ARC PART DE L'ENNEMI TOUCHÉ : le 1ᵉʳ maillon saute vers l'ennemi
    // que frappe la salve (le plus proche du point de tir), PUIS d'ennemi en
    // ennemi — chaque maillon ≤ ECL_LINK px (160). Le vaisseau n'est plus le
    // point de départ d'un arc (fin des traits qui traversent tout l'écran).
    let px = 0, py = 0; // la position du PRÉCÉDENT ennemi — JAMAIS celle du vaisseau
    for (let i = 0; i < zapScratch.length; i++) zapScratch[i] = null; // X11c : le pool AGRANDI se renouvelle
    const nB = jumps > 0 ? jumps : 1 + cardStats.chainB + treeFx.chainL; // ÉTINCELLE : +1 rebond par pile · X11c : CHAÎNES (arbre ✧)
    for (let b = 0; b < nB; b++) {
      const ox = b === 0 ? x : px, oy = b === 0 ? y : py;
      let bd = (b === 0 ? Infinity : ECL_LINK * ECL_LINK); // C2b : un maillon ≤ 160 px
      let best = null;
      for (const e of swarm.enemies) {
        if (e.dead || !e.solid() || zapScratch.includes(e)) continue;
        const d = (e.x - ox) ** 2 + (e.y - oy) ** 2;
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) break; // plus de menace (ou plus rien à ≤ 160 px) : la chaîne s'éteint
      zapScratch[b] = best;
      // C2 ÉCLAIR : L'ARC SE VOIT — une ligne brisée JAUNE de l'ennemi PRÉCÉDENT
      // au nouvel ennemi touché (pool fxLines — zéro allocation). Jamais depuis le vaisseau.
      if (b > 0) spawnFxLine(px, py, best.x, best.y, '#ffe86b', 0.12, true);
      px = best.x; py = best.y;
      particles.burst(best.x, best.y, PATRONS.spi.couleur, 8);
      play('ping');
      if (ice && !best.dead) best.addFrost(FROST.CHAINE); // X16k CHAÎNE GLACÉE : l'éclair AJOUTE à la jauge (le REPousse est mort)
      addDmg(dmg, false); // X16c : la chaîne d'éclairs naît du tir — ACTIF
      if (best.hit(dmg, true, 0)) onEnemyKilled(best); // X7a : la chaîne est NEUTRE → BLANC
    }
  },
};

/** Les VALEURS NUES des effets de cartes — partagées par resetCardRun (run
 *  neuve) et recardAll (X9d : remplacement d'une carte). */
function freshCardStats() {
  return { lootMul: 1, bossEcho: false, mirrorPerm: false, orbCount: 0,
    sillage: false, supernova: false, evoAureole: false,
    critC: 0, critM: Math.max(CRIT_DMG, treeFx.critD || 0), critBlast: false, // X7a : le critique de BASE est ×2 · O1 CHANCE II — treeFx.critD PORTE le multiplicateur (recard sûr)
    critPicks: 0, detoPick: 0, canonPick: 0, // X14c2 § 3 : les COMPTEURS DE PRISES des cartes à paliers (COUP CRITIQUE / DÉTONATEUR / CANON DE VERRE) — LE recalcul (recardAll) les remet à zéro puis REJOUE les apply : palier par palier, comme en jeu.
    charnP: false, charnRate: 0.06, charnT: 0,
    riposteP: false, gravOn: false, gravX2: false, magR: 0, magF: 1, // X10a : RIPOSTE · X16b : les duos écoutent la perte de bouclier (onLand) · AIM1 : CHAMP MAGNÉTIQUE remis à NU (les apply sont REJOUÉS)
    vortexOn: false, blackHole: false, orbSpiral: false, echoRing: false,
    orbSpin: false, ripN: 0,
    staseP: 0, mirrorFreeze: false, // X16c : STASE (chance de figer) / MIROIR GELÉ — remis à zéro puis REJOUÉS
    blastRMul: 1, blastDMul: 1, fusionP: false,
    droneN: 0, droneRate: 1, droneDMul: 1,
    balise: false, ocP: false,
    shardX: 0, // X14c1 : les ÉCLATS BONUS (GRAPPE +4 · ESSAIMD/DÉMOLISSEUR +2)
    chainB: 0, vorN: 0, resoSyn: false, resoMul: 1,
    ulF: 1, surP: 0, rapC: 0, echoC: 0,
    bourreauP: false, epineP: false, mirrorP: 0, flJudge: 0, // Q2 (v0.49.15) : BOURREAU · ÉPINE · MIROIR · JUGEMENT DE FER
    galvP: 0, surN: 0, propP: false, // C2 : GALVANISÉ · SURVOLTAGE kill normal · PROPULSION traînée — remis à NU, les apply sont REJOUÉS
    flRailsT: 0, peBombR: 0 }; // Q2 : RAILS HUILÉS (0 = carte NON PRISE) · DRONES BOMBARDIERS — remis à NU, les apply sont REJOUÉS par recardAll
}

/** Nouvelle partie : bus, piles et multiplicateurs remettent à ZÉRO. */
function resetCardRun() {
  ownedCards = new Map();
  for (const k in patLastTier) delete patLastTier[k]; // REV-B : les paliers PATRON repartent À ZÉRO — sinon le pulse « palier franchi » ne se rejouait qu'en dépassant le record de la run précédente (et patInit gardait sa valeur périmée)
  patInit = false;            // idem : le 1er rendu de la NOUVELLE run ne pèse pas
  surplusRun = { feu: 0, cadence: 0 }; // LOOT1 : les BONUS DE SURPLUS meurent avec la run
  cardTakes.clear();          // S3 : les prises repartent à zéro avec la run
  evoOwned.clear();
  clearBus(); // les listeners des cartes mortes partent avec elles
  cardStats = freshCardStats();
  G.stats = cardStats;
  for (const o of ORB_SLOTS) { o.x = 0; o.y = 0; o.cd = 0; o.ft = ORB_SPIRAL_T; }
  sillageT = 0;
  for (const s of TRAIL_S) s.t = 0;    // C1 TRAÎNÉE ARDENTE : le feu meurt avec la run
  beBlindeT = 0;                       // C1 COQUE RENVOYEUSE : idem
  ship.sideW = SIDE_SHOT_W;      // X4b : SALVE PARFAITE meurt avec la run
  CONTROL_HOOK.quadW = 1;        // X4b : QUADRILLAGE aussi
  for (const v of VOR_SLOTS) v.t = 0;   // X4b : plus de vortex suspendu entre les runs
  for (const s of SQ_SLOTS) s.t = 0;   // …ni de carré de stase en suspens
  for (const d of DRONE_SLOTS) { d.x = 0; d.y = 0; d.cd = 0; } // X6c : plus de drone suspendu
  vorPulseT = VOR_CARD_T;        // X6c : le battement VORTEX repart complet
  fusionN = 0;                   // X6c : le compteur FUSION also repart de zéro
  // X16c : RECUL est mort — STASE vit dans cardStats.staseP (remis à zéro ici
  // comme toutes les valeurs de cartes, puis REJOUÉE par les apply).
  // X14c1 : les champs SHIP posés par les apply des EXCLUSIFS meurent ici —
  // même liste dans recardAll (remplacer une carte doit les effacer aussi).
  ship.sideN = 0;                // ESSAIMD (FLÈCHE) : les tirs de côté EN PLUS
  ship.multiN = 0;               // REV-B : MULTI-TIR / ESSAIMD (multiN) meurt AUSSI avec la run — sinon +N plombs de la partie précédente au départ
  ship.composeP = false;         // CANON COMPOSÉ (FLÈCHE)
  ship.echoP = false;            // SALVE EN ÉCHO (TRAQUEUR)
  ship.megaEvery = 0;         // Q2 (v0.49.15) : MÉGA-OBUS (un obus géant tous les N tirs)…
  ship.quadP = false;         // …et QUADRILLAGE (les tirs « en plus » gèlent 2×) meurent avec la run
  ship.cueSalves = 0;            // COUP DE QUEUE (RICOCHET)
  ship.markT = 0; ship.marked2 = null; ship.markMulX = 1; ship.jumpN = 0; // CIBLE TENACE / ŒIL DOUBLE / PROPAGATION + C1 CHASSEUR
  ship.rageT = 0; ship.eggT = 0; // RAGE DE BÉLIER / MÈRE RUCHE
  STRIKE_HOOK.eliteMul = 1;      // X6c : TRAQUE / EXÉCUTION
  STRIKE_HOOK.execFrac = 0;
  BLEED_HOOK.d = 0;              // X6c : la saignée HÉMORRAGIE sèche
  lastCardId = '-';              // X7d : la sonde et le filet repartent NUFS
  nanGuarded = false;
}

/** X6c RÉSONANCE (légendaire SPIRALE) : +3 % de dégâts PAR carte SPIRALE
 *  prise — RECALCULÉE au pick seulement (le draft n'est pas la boucle chaude).
 *  Le mul se lit dans shotDmg, G.blastAt et les arcs (zapNearest/zapChain). */
function recalcReso() {
  let n = 0;
  for (const c of CARDS) if (c.patron === 'spi' && ownedCards.has(c.id)) n += 1; // X16a : UNE carte SPIRALE tenue = +3 %, rareté comprise
  cardStats.resoMul = 1 + RESO_STEP * n;
}

/** X1 : LA VIE DES ENNEMIS EST FIXE — plus de buildPower dans les PV (ni
 *  lissage, ni DPS réel : ceux-ci ne sont qu'une STATISTIQUE, F3 et banc).
 *  buildPower = 1 + Σ des points du build (modules · améliorations · cartes),
 *  RECALCULÉ quand le build change — jamais par frame. Il ne sert PLUS QU'À
 *  l'affichage « PUISSANCE ×N » (écran BUILD, F3, rapport de banc). */

// W2 — LA TABLE DES POINTS DE BUILD : le SEUL endroit où la puissance se lit.
// X16a — LES POINTS DES CARTES VIVENT DANS cards.js (cardPoints : C 0,15 ·
// R 0,3 · E 0,45 · DUO 0,5) ; l'ANCIENNE table par id est RETIRÉE — les ids
// morts (geo, vampire, orbs…) ne pèsent RIEN : ils ne se prennent plus.
const MOD_PERMA_PTS = 0.15; // par niveau d'un module — X23 : TOUS sont permanents (MOD_TEMP_PTS est MORT)
const TRANCHEE_PTS = 0.06;  // S1 : la CARTE TRANCHEE monte upPierce — seul don de CE poids (UPGRADE_PTS est mort)

let buildPower = 1;   // W2 : puissance du build EN POINTS (build NU = 1)
                        // X1 : AFFICHAGE SEUL — « PUISSANCE ×N » (BUILD, F3)
let runClock = 0;     // horloge de jeu (s) — sert au TTK des boss

// ——— DB1 (v0.49.13) — LA BASE DE DONNÉES DES PARTIES ————————————————
// server.py ENREGISTRE chaque run (POST /api/partie → data/stats.db) et
// stats.html la LIT (GET /api/stats). Ce bloc n'est qu'UN COLLECTEUR : il remplit
// `dbCur` (vagues, morts, choix d'écran, ultimes, sources de dégâts, perf) puis
// ENVOIE la run UNE FOIS à sa fin — 'mort' (gameOver) ou 'abandon' (QUITTER
// depuis la pause). SAUT2a : le saut ne CLÔT PLUS la partie (elle CONTINUE —
// l'envoi 'saut' est mort) ; le cycle ATTEINT et les sauts partent AU GAME OVER
// (cycle_max / sauts — server.py). Repli réseau : les 20 dernières runs non
// envoyées dorment dans localStorage (`geo-swarm-stats-attente`) et repartent au
// lancement suivant — JAMAIS rien affiché pour ça. EN BANC : RIEN ne part, sauf
// si l'URL porte `&stats` (le banc peut alors mesurer la route complète).
// LIVE1 : EN PLUS, un instantané de la run EN COURS part à chaque fin de vague
// et toutes les 15 s (dbLive) — l'UPSERT du serveur met la MÊME ligne à jour.

const STATS_SEND = !BENCH || QS.has('stats');
const db = { active: false, sent: true, cle: '' };  // l'état de la RUN courante
let dbCur = null;              // le détail de la run en cours (dbReset le recrée)
let dbWaveT0 = 0;              // runClock AU DÉBUT de la vague courante (nettoyage)
let dbWaveMax = 0;             // la vague MAX atteinte dans la run
let dbWaveLives = 0;           // vies perdues PENDANT la vague courante
let dbWaveHits = 0;            // morsures encaissées pendant la vague (degats_recus)
let dbWaveDmg0 = 0;            // totalDamage() au début de vague → dps_moyen par vague
let dbDeathCause = '';         // posé DEVANT loseLife() — la cause y est lue
let dbDeathSource = '';        // …et la source (type d'ennemi, bombe…)
let dbUltiBase = 0;            // raidDmg AU DÉPART de l'ultime en cours
let dbUltiOpen = false;        // un ultime est-il EN VOL ? (son dégât se clotûre)
let dbChoixCur = null;         // l'écran « CHOISIS UNE CARTE » ouvert (ligne de choix)
let dbPerfT = 0;               // secondes accumulées depuis le dernier échantillon perf
let dbPerfFrames = 0;          // frames de la fenêtre courante (fps moyen)
let dbPerfWorst = 0;           // la PLUS longue frame de la fenêtre (fps min)
const dbSources = {};          // {famille: dégâts} — les GRANDES FAMILLES du bloc

function dbReset() {           // NOUVELLE run (startOrRestart) — tout repart NU
  db.active = true; db.sent = false;
  try { db.cle = crypto.randomUUID(); }
  catch { db.cle = 'p' + Date.now() + '-' + Math.random().toString(36).slice(2, 10); }
  dbCur = { vagues: [], morts: [], choix: [], ultimes: [], perf: [], evts: [] };
  dbWaveT0 = runClock; dbWaveMax = 0; dbWaveLives = 0; dbWaveHits = 0;
  dbWaveDmg0 = Number(totalDamage()) || 0;
  dbDeathCause = ''; dbDeathSource = '';
  dbUltiBase = raidDmg; dbUltiOpen = false;
  dbChoixCur = null;
  dbPerfT = dbPerfFrames = dbPerfWorst = 0;
  dbLiveT = 0;                             // LIVE1 : le filet repart À ZÉRO pour la run
  for (const k in dbSources) delete dbSources[k];
}

function dbJoueur() {          // l'identifiant ANONYME du joueur (prêt pour les comptes)
  try {
    let j = localStorage.getItem('geo-swarm-joueur');
    if (!j) { j = crypto.randomUUID(); localStorage.setItem('geo-swarm-joueur', j); }
    return j;
  } catch { return 'anonyme'; }   // localStorage mort (navigation privée) : id sans mémoire
}

function dbSrc(k, v) { if (v > 0) dbSources[k] = (dbSources[k] || 0) + v; }

function dbWaveStart() {       // swarm.onWave — la vague NAÎT : son chrono repart
  dbWaveT0 = runClock;
  dbWaveMax = Math.max(dbWaveMax, swarm.wave | 0);
  dbWaveLives = 0; dbWaveHits = 0;
  dbWaveDmg0 = Number(totalDamage()) || 0;
}

function dbWaveRecord() {      // startBreath — la vague QU'ON VIENT DE VIDER se MESURE
  const v = swarm.wave | 0, d = runClock - dbWaveT0;
  if (v > 0 && d > 0.2) {     // moins de 0,2 s : un champ déjà vide (palier filé)
    const dmg = Math.max(0, (Number(totalDamage()) || 0) - dbWaveDmg0);
    let forge = '';           // « canon:N;cadence:N;armement:N;pouvoir:N » (la table O1)
    try { for (const k of ATELIER_ORDER) forge += (forge ? ';' : '') + `${k}:${atl[k] | 0}`; } catch { forge = ''; }
    let puissance = null;     // dps RÉEL ÷ dps de la table (bossBaseDps) — l'écart d'équilibrage
    try { const bd = Number(bossBaseDps()) || 0; if (bd > 0) puissance = +((Number(realDps()) || 0) / bd).toFixed(3); } catch { puissance = null; }
    dbCur.vagues.push({
      vague: v, duree_s: +d.toFixed(2), kills: killsThisWave | 0,
      vies_perdues: dbWaveLives, degats_recus: dbWaveHits,
      dps_moyen: +(dmg / d).toFixed(1),
      regul_k: Number(REGUL && REGUL.k) || null,
      pv_ennemi_base: waveHpK(v) | 0,
      evenement: evtVague ? (evtVague.id ?? null) : null,
      modificateur: typeof modVague === 'object' && modVague ? (modVague.id ?? null) : (modVague || null),
      forge, puissance });
  }
  dbWaveLives = 0; dbWaveHits = 0;
  dbWaveDmg0 = Number(totalDamage()) || 0;
}

function dbChoixOpen(mode) {   // openDraft — UNE ligne par écran « CHOISIS UNE CARTE »
  if (mode !== 'carte') { dbChoixCur = null; return; }
  dbChoixCur = {
    vague: swarm.wave | 0, t0: performance.now(),
    proposees: (draftPicks || [])
      .map((p) => ({ id: p.mod ? 'mod:' + p.mod : (p.surplus ? SURPLUS[p.surplus].id : (p.card ? p.card.id : null)), rarete: p.rar || null })) // LOOT1 : 'surplus-feu' / 'surplus-cadence' / 'surplus-bouclier'
      .filter((x) => x.id),
    prise: null, relance: 0, bannie: null };
}

function dbChoixClose() {      // closeDraft — la ligne part au serveur (prise OU null)
  if (!dbChoixCur) return;
  dbChoixCur.temps_choix_s = +((performance.now() - dbChoixCur.t0) / 1000).toFixed(2);
  delete dbChoixCur.t0;
  dbCur.choix.push(dbChoixCur);
  dbChoixCur = null;
}

function dbUltiStart() {       // callRaid — l'ULTIME part : le précédent se CLÔTURE
  if (dbUltiOpen && dbCur && dbCur.ultimes.length) {
    const d = raidDmg - dbUltiBase;
    if (d > 0) {
      dbCur.ultimes[dbCur.ultimes.length - 1].degats = +d.toFixed(1);
      dbSrc('ultime', d);
    }
  }
  dbUltiOpen = true; dbUltiBase = raidDmg;
  if (dbCur) dbCur.ultimes.push({ vague: swarm.wave | 0, t_s: +runClock.toFixed(1), vaisseau: curShipId(), degats: 0 });
}

function dbPerfTick(rawMs) {   // frame() — un échantillon TOUTES LES 30 s DE JEU
  if (!db.active || db.sent || state !== 'playing') return;
  dbPerfT += rawMs / 1000; dbPerfFrames++;
  if (rawMs > dbPerfWorst) dbPerfWorst = rawMs;
  if (dbPerfT < 30) return;
  dbCur.perf.push({ t_s: +dbPerfT.toFixed(1), fps_moyen: +(dbPerfFrames / dbPerfT).toFixed(1),
    fps_min: dbPerfWorst > 0 ? +(1000 / dbPerfWorst).toFixed(1) : null,
    ennemis: swarm.enemies.length | 0, projectiles: (bullets.length + ebullets.length) | 0 });
  dbPerfT = 0; dbPerfFrames = 0; dbPerfWorst = 0;
}

function dbNiveau(cid) {       // le niveau DU VAISSEAU (arbre-vaisseaux.js)
  try { return niveauDe(Number(x6.navXp[cid]) || 0).niv | 0; } catch { return 1; }
}

function dbFlushAttente() {    // au lancement : les runs EN ATTENTE repartent d'abord
  let q = [];
  try { q = JSON.parse(localStorage.getItem('geo-swarm-stats-attente') || '[]'); if (!Array.isArray(q)) q = []; }
  catch { q = []; }
  if (!q.length) return;
  const post = (body) => fetch('/api/partie', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then((r) => r.ok).catch(() => false);
  (async () => {
    const reste = [];
    for (const b of q) if (!(await post(b))) reste.push(b);
    try { localStorage.setItem('geo-swarm-stats-attente', JSON.stringify(reste.slice(-20))); } catch { /* rien */ }
  })();
}

function dbBody(cause) {          // BOSS1 : LE corps d'un envoi — UNE seule recette
                                  // (dbSend le donne au fetch ; pagehide l'envoie en beacon)
  const cid = curShipId();
  // L'XP de la run : le gain FRAIS de __lastNavGain (payé par gameOver/commitSaut),
  // sinon LE MÊME barème que la paye (xpDePartie) — jamais de valeur périmée.
  let xpGagnee = 0; const g = window.__lastNavGain;
  if (g && g.ship === cid) xpGagnee = Math.max(0, (Number(g.xpApres) || 0) - (Number(g.xpAvant) || 0));
  else { try { xpGagnee = (xpDePartie(Math.max(1, swarm.wave), bossesKilled | 0, (swarm.stationN ?? 0) | 0).gain) | 0; } catch { xpGagnee = 0; } }
  // LES SOURCES : ultime (raidDmg) + explosion (G.blastAt) sont MESURÉES ; le
  // RESTE du cumul total est la famille « canon & drones » (grandes familles).
  const srcOut = { ...dbSources };
  const resteDmg = Math.max(0, (Number(totalDamage()) || 0) - (srcOut.ultime || 0) - (srcOut.explosion || 0));
  if (resteDmg > 1) srcOut.canon_et_drones = +resteDmg.toFixed(1);
  // LE RÉSUMÉ des vagues {vague: durée} se LIT dans le détail (une ligne/vague).
  const vagRes = {}; for (const r of dbCur.vagues) vagRes[r.vague] = r.duree_s;
  // LE JOURNAL DES BOSS : __bossLog EST la ligne de détail (vague, kind, traits,
  // pv, sec, mort, pièces, ouvertures) + la part d'ultimes de SA vague.
  const bossRows = (window.__bossLog || []).map((r) => ({
    vague: r.wave, kind: r.kind, traits: r.traits ?? '—', pv: r.hp | 0, sec: r.sec,
    mort: !!r.mort, ulti_part: dbCur.ultimes.filter((u) => u.vague === r.wave).length,
    pieces: parseInt(String(r.pieces), 10) || 0, ouvertures: r.ouvertures | 0 }));
  return {
    joueur: dbJoueur(), cle_partie: db.cle, version: GAME_VERSION,
    vaisseau: cid, specialite: runSpe || '', niveau_vaisseau: dbNiveau(cid),
    vague_max: Math.max(dbWaveMax, swarm.wave | 0), duree_s: +runClock.toFixed(1),
    score: score | 0, cause, boss_tues: bossesKilled | 0, kills: runKills | 0,
    cycle_max: cycleN, sauts: sautsRun, // SAUT2a : le cycle ATTEINT + les sauts DE LA partie (server.py : colonnes cycle_max / sauts)
    singularites: Object.entries(singuRun.n).map(([id, n]) => ({ id, n })), // SAUT2b : les SINGULARITÉS prises (id → nombre)
    frolements: grazeN | 0, xp_gagnee: xpGagnee,
    appareil: `${innerWidth}×${innerHeight} ${navigator.userAgent.includes('Mobile') ? 'mobile' : 'bureau'}`,
    cartes: [...ownedCards].map(([id, niveau]) => ({ id, niveau })),
    arbre: (x6.navArbre && x6.navArbre[cid]) || {},
    boss: bossRows, vagues: dbCur.vagues, evenements: dbCur.evts,
    morts: dbCur.morts, choix: dbCur.choix, ultimes: dbCur.ultimes,
    sources: srcOut, perf: dbCur.perf, catalogue: CARDS.map((c) => c.id),
    effets: runEffets, // BAL-B : les effets pénalisants SUBIS (type + boss) — ils partent avec la partie
    gels }; // BOSS1 : les FREEZES mesurés (> 120 ms) partent avec la partie
}

function dbSend(cause) {       // la run SE CLÔTURE ICI — UNE FOIS (mort/saut/abandon)
  if (ESSAI_KIND) return;      // ESS1 : la partie d'essai N'EST PAS ENVOYÉE (aucune stats au jeu)
  if (!STATS_SEND || !db.active || db.sent || !dbCur) return;
  db.sent = true; db.active = false;
  if (dbUltiOpen) { const d = raidDmg - dbUltiBase; if (d > 0) dbSrc('ultime', d); dbUltiOpen = false; }
  const body = dbBody(cause);
  fetch('/api/partie', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then((r) => { if (!r.ok) throw new Error('http ' + r.status); })
    .catch(() => {                    // réseau local qui manque : la run DORT, pas de bruit
      try {
        const q = JSON.parse(localStorage.getItem('geo-swarm-stats-attente') || '[]');
        const arr = Array.isArray(q) ? q : [];
        arr.push(body);
        localStorage.setItem('geo-swarm-stats-attente', JSON.stringify(arr.slice(-20))); // 20 MAX
      } catch { /* rien non plus */ }
    });
}

// ——— LIVE1 (v0.55.8) — LA PARTIE EN COURS VIT DANS LA BASE ————————————————
// Un INSTANTANÉ (MÊME corps que l'envoi final, MÊME cle_partie, cause
// 'en_cours') part (a) à CHAQUE FIN DE VAGUE et (b) en filet toutes les 15 s
// DE JEU — jamais en pause, jamais au banc. server.py fait l'UPSERT par
// cle_partie : fermer ou rafraîchir ne perd plus la moitié d'une partie. Le
// filet n'attend RIEN (keepalive, erreurs ignorées — le suivant ripera).
// Si le corps dépasse ~150 Ko : les listes longues ne gardent que leurs 60
// DERNIÈRES entrées (l'envoi final, lui, reste COMPLET).
const LIVE_MAX = 150 * 1024;   // le poids visé d'un instantané
let dbLiveT = 0;               // secondes de jeu depuis le dernier instantané

function dbLive() {            // L'INSTANTANÉ de la run en cours — ne la CLÔT PAS
  if (ESSAI_KIND) return;      // ESS1 : pas de « partie en cours » pour l'essai
  if (!STATS_SEND || !db.active || db.sent || !dbCur) return;
  let body = JSON.stringify(dbBody('en_cours'));   // la recette de dbSend
  if (body.length > LIVE_MAX) {                    // trop lourd : on allège
    const b = dbBody('en_cours');
    for (const k of ['vagues', 'morts', 'choix', 'ultimes', 'perf', 'boss',
      'evenements', 'gels'])
      if (Array.isArray(b[k]) && b[k].length > 60) b[k] = b[k].slice(-60);
    body = JSON.stringify(b);
  }
  try {
    fetch('/api/partie', { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body, keepalive: true })
      .catch(() => {});         // sans bloquer le jeu : le filet de 15 s ripera
  } catch { /* rien non plus */ }
}

function dbLiveTick(rawMs) {   // frame() — LE FILET : toutes les 15 s DE JEU
  if (ESSAI_KIND) return;      // ESS1 : idem — le filet LIVE1 se TAIT pour l'essai
  if (!db.active || db.sent || state !== 'playing') return;   // ni pause, ni draft
  dbLiveT += rawMs / 1000;
  if (dbLiveT < 15) return;
  dbLiveT = 0;
  dbLive();
}

// BOSS1 — LA PARTIE PART MÊME QUAND LE JOUEUR S'EN VA : recharger ou fermer
// l'onglet en pleine run n'efface plus sa stat — UN sendBeacon, cause 'abandon'.
// (Le bouton QUITTER de la pause passe déjà par dbSend('abandon') ; lui, c'est
// le reload/fermeture, où un fetch banal ne finirait jamais.)
addEventListener('pagehide', () => {
  if (!STATS_SEND || !db.active || db.sent || !dbCur) return;
  try { navigator.sendBeacon('/api/partie', JSON.stringify(dbBody('abandon'))); } catch { /* rien */ }
});
let buildDirty = true; // W2 : le build a bougé depuis le dernier calcul
const buildDetail = { mod: 0, up: 0, card: 0 }; // F3 : le détail du total

/** W2 — LE BUILD, EN POINTS. Recalculé seulement quand buildDirty (ramassage →
 *  ship.onBuildChange, carte prise ; X23 : l'expiration est morte — les modules
 *  sont permanents). Le hangar ne compte PAS : upFire/upDmg partent de 1 au
 *  lancement et seuls les CHOIX DE RUN montent (LES CARTES — S1 : upgLevels est
 *  mort) — la référence du joueur NU reste ×1. */
function recalcBuildPower() {
  let mod = 0; // X23 : modules — TOUS permanents, le plein taux pour chacun
  for (const id of MODULE_ORDER) {
    const m = ship.mods[id];
    if (m.lvl > 0) mod += m.lvl * MOD_PERMA_PTS;
  }
  const up = (ship.upPierce || 0) * TRANCHEE_PTS; // S1 : la CARTE TRANCHEE est la seule à percer (UPGRADES mortes)
  let card = 0; // X16a : le POIDS des cartes vient de cards.js (cardPoints) —
                // `n` est le NIVEAU DE RARETÉ tenu (1 = C · 2 = R · 3 = E)
  for (const [id, n] of ownedCards) {
    const c = CARDS.find((x) => x.id === id);
    if (c) card += cardPoints(c, n);
  }
  if (runEvo) card += EVO_PTS; // X16d : l'ÉVOLUTION pèse comme une CARTE ÉPIQUE
  buildDetail.mod = mod; buildDetail.up = up; buildDetail.card = card;
  buildPower = 1 + mod + up + card;
  buildDirty = false;
}

/** X1 : LA DIFFICULTÉ EST FIXE — powerScale n'existe plus, le lissage non plus.
 *  buildPower (points fixes) reste calculé mais ne pilote PLUS les PV : il sert
 *  UNIQUEMENT à l'affichage « PUISSANCE ×N » (écran BUILD, F3, rapport de banc).
 *  Recalculé seulement quand buildDirty (jamais par frame). */
function refreshBuildPower() {
  if (buildDirty) recalcBuildPower(); // W2 : jamais par frame
  swarm.buildPower = buildPower;      // la sonde (__probe/fullrun) la lit ici
}

// ——— X4c : L'INVESTISSEMENT PAR PATRON — le vaisseau raconte le build.
// invest[patron] = Σ niveaux des modules + cartes de ce patron — la MÊME
// lecture que l'écran BUILD, recalculée seulement quand le build change (les
// trois portes W2 + la prise de carte), jamais par frame. Elle alimente :
//   · ship.gear (paliers 2/5/9 → greffes CUITES du vaisseau, player.js) ;
//   · ship.bulletColor — la teinte des tirs du patron DOMINANT (égalité →
//     le premier dans l'ordre de la table) ;
//   · la ligne méta « VOS PATRONS FAVORIS » de l'écran-titre (storage.js).
const invest = { tri: 0, cer: 0, car: 0, hex: 0, spi: 0 };
const gearTier = { tri: 0, cer: 0, car: 0, hex: 0, spi: 0 }; // paliers en coque
let dominantPatron = ''; // le plus investi ('' si tout est nu)

/** Recalcule invest/gear/bulletColor ; `announce` = célébrer les passages de
 *  palier (éclat + cristallin + « LE TRIANGLE II »). False au lancement :
 *  un build NU (ou max du banc) ne harangue personne. */
function syncPatronGear(announce) {
  for (const pid of PATRON_ORDER) invest[pid] = 0;
  for (const id of MODULE_ORDER) { // les modules portent leur patron (X4a)
    const pid = MODULES[id].patron;
    if (pid) invest[pid] += ship.mods[id].lvl;
  }
  for (const [id, n] of ownedCards) { // les cartes aussi — les DUOS n'en ont pas
    const c = CARDS.find((x) => x.id === id);
    if (c && c.patron) invest[c.patron] += n;
  }
  let top = '';
  let topN = 0;
  for (const pid of PATRON_ORDER) {
    const t = tierOf(invest[pid]); // paliers 2 / 5 / 9 (table GEAR_TIERS)
    if (announce && t > gearTier[pid]) { // passage de palier : la fête en couleur
      particles.burst(ship.x, ship.y, PATRONS[pid].couleur, 12);
      play('crystal'); // le « cristallin » : le verre qui monte (R3)
      spawnPickLabel(`${PATRONS[pid].nom} ${ROMAN[t - 1]}`, PATRONS[pid].couleur, ship.x, ship.y - 48);
    }
    gearTier[pid] = t;             // la descente (module brisé) dégreffe aussi
    ship.gear[pid] = t;            // player.draw ne fait que bliter ces paliers
    if (invest[pid] > topN) { topN = invest[pid]; top = pid; } // > strict : égalité → ordre de la table
  }
  dominantPatron = topN > 0 ? top : ''; // LE DOMINANT — teinte des tirs du joueur
  ship.bulletColor = topN > 0 ? PATRONS[top].couleur : COLORS.bullet;
  // X14a2 FLÈCHE CAMÉLÉON : dès qu'un patron DOMINE (topN ≥ 2 — palier I atteint),
  // son liseré se TEINT de sa couleur (les variants sont CUITs au prewarm).
  ship.hullTint = VAISSEAUX[ship.hull]?.tinted && topN >= 2 ? top : '';
}

// ——— X14a3/S5 : « CHOISIS TON VAISSEAU » (l'écran-titre) — SIX CARTES en DEUX
// RANGÉES DE TROIS : chacune avec sa DÉMO ANIMÉE EN BOUCLE (le vaisseau qui
// tire puis fait son action contre 3 cibles factices — rAF sous cet écran),
// SON NOM, UNE phrase de style et LA ligne qui explique SON geste. LES PRIX EN
// ✧ ÉTOILES (S5 — mêmes nombres qu'en ◆ : Flèche 0 · Traqueur 40 · Ricochet
// 60 · Bélier 80 · Porte-essaim 120 · Démolisseur 150) : achat UNE SEULE FOIS
// au clic sur la carte verrouillée si on a assez de ✧. LE CHOIX VIT DANS
// x6.ship — la clé UNIQUE de la sauvegarde. (L'ÉCRAN VAISSEAUX entre les
// parties achète et choisit AUSSI — la même monnaie, la même table.)
const picker = document.querySelector('#ship-picker');
let pickRaf = 0;               // poignée rAF des démos du titre (0 = morte)
const pickCvs = [];            // contextes 2D des cartes (jamais de DOM par frame)
const pickIds = [];

/** Le vaisseau est-il POSSÉDÉ ? (la FLÈCHE est gratuite — toujours) */
const shipOwned = (id) => VAISSEAUX[id].price === 0 || x6.owned.includes(id);

function buildShipPicker() {
  picker.innerHTML = `<p class="pick-title">CHOISIS TON VAISSEAU</p>`
    + `<p class="pick-balance">Tes étoiles : <b>${fmt(TREE.pts)}</b> ✧</p>` /* T1 (v0.49.7) : LE SOLDE D'ÉTOILES EN GRAND AU-DESSUS DE LA GRILLE (22 px or) — re-rendu à CHAQUE achat + rafraîchi par fillMenuBands au retour au titre · T1c : le NOMBRE seul est en <b> — DSEG7 n'habille plus la PHRASE */
    + SHIP_IDS.map((id) => { // U3b : le solde ✧ vit AUSSI dans la bande du MODE MENU (#menu-etoiles)
    const v = VAISSEAUX[id];
    const col = hullColor(v, ''); // la couleur du vaisseau — règle d'or 2
    const owned = shipOwned(id);
    const sel = x6.ship === id;
    return `<button class="ship-card ch${owned ? '' : ' lock'}${sel ? ' sel' : ''}" type="button" data-id="${id}" style="--uc:${col};--sc:${col}">
      ${owned ? '' : `<span class="ship-lock" aria-hidden="true">🔒</span><!-- T1 : LE CADENAS AU CENTRE DU PORTRAIT — verrouillé SANS ambiguïté -->
      <span class="ship-unlock">Débloquer · <b class="u-price">${v.price} ✧</b></span><!-- T1 : LE VRAI BOUTON de déblocage en bas de carte (16 px gras — VERT si le solde suffit : refreshShipBadges pose .can ; GRIS sinon, prix EN ROUGE) -->`}
      <canvas width="128" height="176"></canvas><!-- ère néon : L'APERÇU ANIMÉ ACTUEL (B1/S5 — conservé) -->
      <img class="ship-portrait pholo" src="assets/vaisseaux/joueur-${id}-2.50.png" alt="" decoding="async"><!-- U3 : LE PORTRAIT du vaisseau en ère HOLO (étape 2.50 — maquette d1-titre) -->
      <img class="ship-portrait prel" src="assets/vaisseaux/joueur-${id}-4.00.png" alt="" decoding="async"><!-- U3 : LE PORTRAIT du vaisseau en ère RÉELLE (étape 4.00) -->
      <span class="ship-name">${v.name}</span>
      <span class="ship-trait">${v.blurb ?? v.trait}</span><!-- U3b : LA phrase courte de la maquette (le BLURB de vaisseaux.js) — repli sur le trait -->
      <span class="ship-tip"><!-- B1 : LE geste (X15a) + les évolutions (X16d) DENT l'info-bulle — au survol, ou SECOND APPUI sur mobile (.tip-on) -->
        <span class="vp-gest"><i>${v.gesture.short ?? v.gesture.desc}</i></span>
        <span class="ship-evos">Évolutions : ${evolutionsOf(id).map((e) => e.nom).join(' · ')}</span>
      </span>
      <span class="ship-ulti" style="color:${ULTIMES[id].color}">Ultime : ${ULTIMES[id].nom}</span><!-- U3b : maquette — le NOM de l'ultime, RIEN d'autre (la phrase faisait déborder la carte) -->
      ${owned ? '<span class="ship-niv num hidden"></span><span class="ship-plus num hidden"></span><!-- ARB2 §2 : « Niv. N » dans un coin + pastille « +P » — remplies par refreshShipBadges -->' : ''}
    </button>`;
  }).join('')
    + `<p class="pick-lack hidden" aria-live="polite"></p>`; // T1 : la BULLE « il te manque N ✧ » — ABSOLUE (posée par-dessus la carte cliquée), JAMAIS dans le flux
  pickCvs.length = 0;
  pickIds.length = 0;
  const cvs = picker.querySelectorAll('canvas'); // l'APERÇU CUIT — un blit nu, UNE fois
  for (let i = 0; i < cvs.length && i < SHIP_IDS.length; i++) {
    pickCvs.push(cvs[i].getContext('2d'));
    pickIds.push(SHIP_IDS[i]);
    drawShipPreview(pickCvs[pickCvs.length - 1], SHIP_IDS[i]);
  }
  for (const el of picker.querySelectorAll('.ship-card')) {
    el.addEventListener('click', () => pickPickerCard(el.dataset.id));
  }
  selectShip(x6.ship, true); // on retrouve le vaisseau choisi (sauvegarde unique)
  startPickLoop();           // les démos n'animent que tant que l'écran vit
  refreshShipBadges();       // ARB2 §2 : « Niv. N » + pastille « +P » du vaisseau CHOISI
}

/** ARB2 §2 — LA CARTE DU VAISSEAU CHOISI PORTE SON NIVEAU (« Niv. N », ≥ 15 px)
 *  et, s'il a des points d'arbre NON placés, une pastille « +P » qui CLIGNOTE
 *  doucement. Rappelée au build ET à chaque showMenu (les points se gagnent en
 *  jouant — le titre se relit À JOUR). */
function refreshShipBadges() {
  for (const el of picker.querySelectorAll('.ship-card')) {
    const id = el.dataset.id;
    if (!shipOwned(id)) { // T1 : LE BOUTON « Débloquer » VERT dès que le solde suffit, GRIS sinon — rappelé au build ET à chaque showMenu
      el.classList.toggle('can', TREE.pts >= (VAISSEAUX[id]?.price ?? Infinity));
    }
    const nivEl = el.querySelector('.ship-niv');
    const plusEl = el.querySelector('.ship-plus');
    if (!nivEl || !plusEl) continue;                  // carte verrouillée : pas de niveau
    if (!shipOwned(id) || x6.ship !== id) {           // SEUL le vaisseau CHOISI porte ses marks
      nivEl.classList.add('hidden'); plusEl.classList.add('hidden'); continue;
    }
    const et = niveauDe(Number(x6.navXp[id]) || 0);
    const libres = pointsMax(et.niv, x6.navRecord[id]) - ptsDepenses(x6.navArbre[id] ?? {});
    nivEl.textContent = `Niv. ${et.niv}`;
    nivEl.classList.remove('hidden');
    plusEl.textContent = `+${libres}`;
    plusEl.classList.toggle('hidden', libres <= 0);   // la pastille ne vit QUE s'il y a des points
  }
}

/** X14a3/S5 — L'ACHAT AU CLIC : verrouillée → on PAIE en ✧ (UNE seule fois) et
 *  le vaisseau se CHOISIT AUSSI (B1 : `selectShip` APRÈS le re-rendu + flash
 *  doré — le « recliquer pour sélectionner » est mort) ; possédée → cliquer
 *  CHOISIT. Pas assez de ✧ : la carte frissonne (`.deny`) ET UNE BULLE
 *  PAR-DESSUS la carte dit ce qui manque pendant 2,5 s (T1). */
let pickLackTimer = 0;              // T1 : le minuteur de la BULLE « il te manque N ✧ » (2,5 s)

function pickLack(v, cardEl) { // T1 — LE REFUS = UNE BULLE PAR-DESSUS la carte cliquée (plus de ligne SOUS la grille : la rangée JOUER ne bouge JAMAIS)
  const el = picker.querySelector('.pick-lack');
  if (!el || !cardEl) return;
  el.innerHTML = `<span class="lack-main">Il te manque ${fmt(v.price - TREE.pts)} ✧ pour ${v.name}</span>` /* S5 : les ✧ ÉTOILES */
    + `<span class="lack-help">Gagne des ✧ en jouant : vagues atteintes, boss vaincus.</span>`;
  el.style.left = `${cardEl.offsetLeft + cardEl.offsetWidth / 2}px`; // centrée SUR la carte cliquée (offsets relatifs à #ship-picker — position:relative, T1)
  el.style.top = `${cardEl.offsetTop}px`; // posée AU-DESSUS de son bord haut (le décalage complet vient du CSS)
  el.classList.remove('hidden');
  clearTimeout(pickLackTimer);
  pickLackTimer = setTimeout(() => el.classList.add('hidden'), 2500); // T1 : 2,5 s
}

function pickPickerCard(id) {
  const v = VAISSEAUX[id];
  if (!v) return;                     // id inconnu : rien
  if (x6.ship === id && shipOwned(id)) { // B1 — DÉJÀ choisi : un SECOND APPUI ouvre
    const on = !(picker.querySelector('.ship-card.tip-on')?.dataset.id === id); // l'info-bulle (geste + évolutions) — le mobile n'a pas de survol
    for (const c of picker.querySelectorAll('.ship-card')) c.classList.remove('tip-on');
    if (on) { const c = picker.querySelector(`.ship-card[data-id="${id}"]`); if (c) c.classList.add('tip-on'); }
    return;
  }
  if (!shipOwned(id)) {
    if (TREE.pts < v.price) {          // LE REFUS : la carte frissonne…
      const el = picker.querySelector(`.ship-card[data-id="${id}"]`);
      if (el) { el.classList.remove('deny'); void el.offsetWidth; el.classList.add('deny'); }
      pickLack(v, el);               // …ET LA BULLE dit QUOI manque + comment la gagner (T1)
      play('land', 1.7, 0.45);        // …un grondement grave (pas de bip trompeur)
      return;
    }
    spendEtoiles(v.price);            // S5 : LE PRIX en ✧ — payé UNE SEULE FOIS…
    x6.owned.push(id);                // …et le vaisseau EST À VOUS (le disque suit)
    saveX6(x6);
    buildShipPicker();              // re-rendu : déverrouillée, ◆ du titre à jour
    selectShip(id);                 // B1 : l'ACHAT SÉLECTIONNE AUSSI (bip « ui » inclus)
    const bought = picker.querySelector(`.ship-card[data-id="${id}"]`);
    if (bought) bought.classList.add('bought'); // B1 : le flash doré — l'achat SE VOIT
    showMenu();                     // …le compteur ◆ de l'overlay se rafraîchit
    return;
  }
  selectShip(id);                   // possédé : cliquer CHOISIT (gratuit)
}

function selectShip(id, silent = false) {
  if (!VAISSEAUX[id]) return;        // id inconnu : la TABLE tranche
  x6.ship = id;                      // LA clé unique — la sauvegarde suit…
  saveX6(x6);                        // …mémorisée pour la prochaine visite.
  for (const el of picker.querySelectorAll('.ship-card')) {
    el.classList.toggle('sel', el.dataset.id === id); // le choix SE VOIT
    if (el.dataset.id !== id) el.classList.remove('tip-on'); // B1 : l'info-bulle suit le CHOIX
  }
  if (!silent) play('ui');           // petit bip au choix — pas au chargement
}

function cycleShip(delta) { // flèches ← → sur l'écran-titre — QUE les possédés
  const own = SHIP_IDS.filter(shipOwned);
  if (!own.length) return;
  let i = own.indexOf(x6.ship);
  i = i < 0 ? (delta > 0 ? 0 : own.length - 1) : (i + delta + own.length) % own.length;
  selectShip(own[i]);
}

/** X14a3 — la boucle des DÉMOS du titre : blit du sprite cuit + quelques
 *  traits (les 3 cibles factices comprises). Elle MOURT avec l'écran — comme
 *  celle du chantier ; le « canvas run +0 » du combat n'a rien à voir ici. */
function startPickLoop() {
  if (pickRaf) cancelAnimationFrame(pickRaf);
  const tick = (ts) => {
    if (state !== 'title' || !pickCvs.length) { pickRaf = 0; return; }
    if (uiEraPainted !== 'neon') { pickRaf = requestAnimationFrame(tick); return; } // U3 : holo/réel montrent le SPRITE — la démo dort (le canvas est caché)
    const t = ts / 1000;
    for (let i = 0; i < pickCvs.length; i++) {
      const g = pickCvs[i];
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, 128, 176);
      drawShipPreview(g, pickIds[i]); // le sprite cuit (prewarmVaisseaux)
      g.save();
      g.translate(64, 108);           // centre de la coque — LA MÊME place…
      g.scale(2, 2);                  // …que la cuisson (coordonnées logiques)
      drawClassDemo(g, pickIds[i], t);
      g.restore();
    }
    pickRaf = requestAnimationFrame(tick);
  };
  pickRaf = requestAnimationFrame(tick);
}

buildShipPicker();

// Q1 (v0.49.4) — LE FILET DES PV À ZÉRO (enemies.js update) : un ennemi à
// hp ≤ 0 qui n'est PAS mort passe par LE MÊME chemin que les morts normales
// (onEnemyKilled) ; pas de double appel — la garde `!e.dead` côté enemies.js.
swarm.onKill = (e) => onEnemyKilled(e);

// Q1 (v0.49.4) — LE FILET DU BOSS FANTÔME (enemies.js update) : un boss mort
// SANS passer par onEnemyKilled paie SA fin ici — la MÊME logique que les boss
// (trophée, coffre, souffle post-boss…) ; le drapeau `paid` posé dans
// onEnemyKilled interdit tout double paiement.
swarm.onBossGone = (b) => { if (!b.paid) onEnemyKilled(b); };

swarm.onLand = (e) => { // un ennemi a traversé la ligne de survol
  if (ship.boucliers > 0) { // X16b : LE BOUCLIER SAUTE À LA PLACE D'UNE VIE
    ship.boucliers--; bShl++;
    particles.burst(e.x, H - 30, POWERUPS.shield.color, 22); // L'ÉCLAT BLEU sur la ligne du bas
    play('shieldHit'); shake = Math.max(shake, 0.18);        // …et le verre qui s'ouvre SE SENT
    if (cardStats.riposteP) // RIPOSTE : l'onde frappe TOUT l'écran (×10 tes dégâts)
      G.blastAt(ship.x, ship.y - 40, 960, ship.shotBaseDmg() * 10);
    if (cardStats.bastionP) // BASTION GELÉ : perdre un bouclier AJOUTE franc à la jauge de TOUT l'écran
      for (const en of swarm.enemies) if (!en.dead) en.addFrost(FROST.GLOBAL);
    return;
  }
  particles.burst(e.x, H - 30, e.t.color, 16);
  play('land');
  dbDeathCause = 'atterri'; dbDeathSource = e.kind || e.type || 'ennemi'; // DB1 : la cause se pose DEVANT · DB1b : LA SOURCE est le TYPE d'ennemi (e.type) — LE KIND pour les boss (e.kind = boss seulement) — plus le « ennemi » fourre-tout
  loseLife();
};

swarm.onJumpLand = (x, y) => { // X16c : le SAUT HYPERESPACE ARRIVE — flash + whoosh + secousse + traînée
  play('whoosh', 1, 0.9);
  shake = Math.max(shake, 0.25); // « SECOUSSES réduites » l'amortit au dessin (×0,35 — école X7a)
  const f = jumpFlashes[jumpFlashCur]; // pool FIXE : zéro allocation en combat
  f.x = x; f.y = y; f.t = JUMP_FLASH_DUR;
  jumpFlashCur = (jumpFlashCur + 1) % jumpFlashes.length;
  const tr = jumpTrails[jumpTrailCur];
  tr.x = x; tr.y = y + 14; tr.t = JUMP_TRAIL_T; // la traînée part SOUS l'arrivée…
  jumpTrailCur = (jumpTrailCur + 1) % jumpTrails.length; // …et monte en s'effaçant
};

// X3b VOLATILE : les offsets de salve des trois tireurs — PRÉ-ALLOUÉS (la
// boucle de tir n'alloue RIEN ; la salve s'élargit d'un cran si l'affixe).
// X10a : ces salves sont maintenant des ORBES annoncées (orbeRequest) — les
// offsets ne font que CHOISIR LES ANGLES, plus les vitesses.
const TURRET_OFFS = [0];
const TURRET_OFFS_V = [-0.15, 0.15];
const FOURCHE_OFFS = [-0.4, 0, 0.4];
const FOURCHE_OFFS_V = [-0.6, -0.2, 0.2, 0.6];
const TANK_OFFS = [0];
const TANK_OFFS_V = [-7, 7]; // le tank VOLATILE : deux orbes CÔTE À CÔTE (px)
const AIM_LEAD_T = 0.4;      // X16g : la visée ANTICIPÉE (s) des tireurs « l »

swarm.onFire = (e, x, y) => { // riposte des tireurs — X13a : chaque tir est UNE ORBE
  // dont l'annonce s'allume SUR le tireur (coque rouge + anneau qui se
  // resserre). Offsets PRÉ-ALLOUÉS (zéro allocation en boucle chaude) : la
  // salve s'élargit. Plafond plein → demande REFUSÉE : l'ennemi retentera à
  // son prochain cycle (plus de file d'attente, plus de ligne qui clignote).
  // X16g — LE RÔLE DU TIREUR est posé UNE fois (enemies.js, `e.aim`) :
  //   · 'c' (40 %)      → vise la position ACTUELLE du joueur ;
  //   · 'l' (15 %, vague ≥ 10) → vise sa position anticipée de 0,4 s ;
  //   · sinon          → le tir d'AUJOURD'HUI (tourelle visait, tank et
  //     fourche tombent DROITS). CES orbes portent le LISÉRÉ ROUGE.
  const TurretOFFS = e.aVolatile ? TURRET_OFFS_V : TURRET_OFFS;
  const FourcheOFFS = e.aVolatile ? FOURCHE_OFFS_V : FOURCHE_OFFS;
  const aimed = e.aim === 'c' || e.aim === 'l'; // X16g : liseré rouge + angle
  const tx = e.aim === 'l' ? ship.x + (ship.pvx || 0) * AIM_LEAD_T : ship.x;
  const ty = e.aim === 'l' ? ship.y + (ship.pvy || 0) * AIM_LEAD_T : ship.y;
  let told = false; // au moins une orbe acceptée → l'annonce s'allume
  if (e.type === 'turret') { // tourelle : orbe orientée vers le vaisseau
    const a = Math.atan2(ty - y, tx - x); // X16g : un « l » vise ANTICIPÉ
    for (let i = 0; i < TurretOFFS.length; i++) if (orbeRequest(x, y, a + TurretOFFS[i], e, aimed)) told = true;
  } else if (e.type === 'fourche') { // LA FOURCHE : éventail serré de 3 orbes (4 si VOLATILE)
    const base = aimed ? Math.atan2(ty - y, tx - x) : Math.PI / 2; // X16g : l'éventail PIVOTE vers sa cible
    for (let i = 0; i < FourcheOFFS.length; i++) if (orbeRequest(x, y, base + FourcheOFFS[i], e, aimed)) told = true;
  } else { // tank : orbes droites vers le BAS (deux si VOLATILE, décalées)
    const base = aimed ? Math.atan2(ty - y, tx - x) : Math.PI / 2; // X16g : idem — « droit » sinon
    for (let i = 0; i < TANK_OFFS.length + (e.aVolatile ? 1 : 0); i++)
      if (orbeRequest(x + TANK_OFFS_V[i] * (e.aVolatile ? 1 : 0), y, base + TANK_OFFS[i], e, aimed)) told = true;
  }
  if (told) e.announceT = ORBE.ANN_T;
};

// X10a : les salves PRÉ-CALCULÉES du manager — BOSS et COLOSSE drainent leurs
// tirs par ICI. Le boss GARDE ses billes (lasers compris, exemptées du cap —
// son combat se lit au fin) ; le COLOSSE passe aux ORBES (ses canons sont des
// menaces comme les autres — l'annonce les rend esquivables). `releaseBullet`
// recolle la bille au POOL : elle n'entrera dans AUCUN tableau.
swarm.onShot = (b) => {
  if (b.owner && b.owner.isBoss) { b.eb = true; b.style = b.owner.tirStyle || null; ebullets.push(b); } // X13f : orbe cuite unifiée · BX0 : SA forme de tir (éclat, spore…)
  else {
    // X13a : l'orbe du COLOSSE s'annonce SUR lui (coque rouge + anneau).
    if (orbeRequest(b.x, b.y, Math.atan2(b.vy, b.vx), b.owner ?? null) && b.owner)
      b.owner.announceT = ORBE.ANN_T;
    releaseBullet(b);
  }
};

// ——— X2d : les CALLBACKS des nouvelles menaces ————————————————
swarm.onMineBurst = (x, y) => { // la fuse est écoulée : ANNEAU de 8 ORBES LENTES
  play('pop', 0.9, 1);          // (lente = la vitesse FIXE des orbes — école mine)
  particles.burst(x, y, '#aaff33', 10); // l'éclat vert de la famille MINEUR
  for (let k = 0; k < 8; k++) { // décalé : les couloirs sont ouverts — X10a :
    const a = (Math.PI / 4) * k + Math.PI / 8; // plus une bille de POOL, juste des orbes
    orbeRequest(x, y, a);
  }
};

// ——— X3.2 EXPLOSIF : l'ANNEAU RETARDÉ — 0,4 s APRÈS la mort, depuis un
// cercle qui se CONTRACTE (l'annonce précède le tir, jamais l'inverse).
// Pool PRÉ-ALLOUÉ round-robin : zéro objet créé en combat.
const BOOM_T = 0.4; // s : délai mort → anneau
const BOOM_R = 40;  // px : rayon de l'ONDE DE CHOC — le vaisseau dedans → combo à 0
const booms = [];
for (let i = 0; i < 12; i++) booms.push({ x: 0, y: 0, t: 0, live: false });
let boomHead = 0;   // round-robin : le plus vieux est ÉCRASÉ, jamais alloué

function queueBoom(x, y) {
  const b = booms[boomHead];
  boomHead = (boomHead + 1) % booms.length;
  b.x = x; b.y = y; b.t = BOOM_T; b.live = true;
}

/** Fait vivre les anneaux EXPLOSIF — appelés dans l'update. X13a : PLUS
 *  d'anneau D'ORBES sortant de l'explosion — c'est une ONDE DE CHOC annoncée
 *  (le cercle qui se resserre, drawBooms) : si le vaisseau est DEDANS au
 *  détachement → le combo tombe à zéro, RIEN d'autre. La menace reste lisible. */
function tickBooms(dt) {
  for (const b of booms) {
    if (!b.live) continue;
    b.t -= dt;
    if (b.t > 0) continue;
    b.live = false;
    play('pop', 1.2, 1); // l'onde part : le signal sonore
    particles.burst(b.x, b.y, '#ff8a5c', 12);
    const dx = ship.x - b.x, dy = ship.y - b.y; // le vaisseau dans l'onde ?
    if (dx * dx + dy * dy < BOOM_R * BOOM_R) { combo = 0; comboT = Math.min(comboT, 0.35); }
  }
}

/** DESSINE les cercles qui se resserrent — l'annonce des 0,4 s avant l'anneau. */
function drawBooms(ctx) {
  ctx.strokeStyle = '#ff8a5c'; // la couleur Cuite de l'affixe (table AFFIXES)
  ctx.lineWidth = 2;
  for (const b of booms) {
    if (!b.live) continue;
    const f = b.t / BOOM_T; // 1 → 0 : le cercle SE RESSERRE jusqu'à la mort
    ctx.globalAlpha = 0.3 + (1 - f) * 0.6; // il s'intensite en se contractant
    ctx.beginPath();
    // REV-B : le cercle ANNONCÉ va jusqu'à BOOM_R (avant : 10→36 px alors que la
    // collision est un disque FIXE de BOOM_R = 40 px — la menace mordait plus
    // GRAND que l'anneau visible).
    ctx.arc(b.x, b.y, 4 + BOOM_R * f + Math.sin((1 - f) * 34) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

swarm.onColosse = () => { // X22 : la STATION arrive — bannière + grogne (bossWarn)
  colosseT = COLOSSE_BANNER_T; // le bandeau « STATION » se dessine plus bas
  colosseSeen = true;          // X7c : chrono du SIÈGE (TTK au rapport de banc)
  colosseSpawnT = runClock;
  play('bossWarn', 0.75, 0.9); // …comme un palier, mais une octave plus bas
};

// X2d LE CODEX : la PREMIÈRE fois qu'un type apparaît (TOUTES les parties
// confondues — mémorisé dans storage.js), bannière de 2 s en haut : nom +
// une phrase utile. La file débite UNE entrée à la fois (jamais de pile).
const codexKnown = new Set(loadCodex()); // types déjà présentés (persistés)
const codexSeen = new Set();             // …et déjà bannière CETTE partie (garde)
const codexQueue = [];                   // files de bannières en attente
let codexCur = null;                     // bannière courante (type) — null si idle
let codexT = 0;                          // sa durée restante (s)
const CODEX_T = 2.5;                     // s : chaque bannière CODEX tient 2,5 s (X15a)

// X15a : la bannière d'un AFFIXE se lit comme celle d'un TYPE — « NOM — phrase »
// (table AFFIXES, data-driven). La file CODEX les débite UNE À UNE.
const AFFIX_BANNER = {};
for (const a of AFFIXES) AFFIX_BANNER[`a:${a.id}`] = `${a.nom} — ${a.ph}`;

swarm.onAppear = (type) => {
  if (!ENEMY_CODEX[type] || codexSeen.has(type)) return; // inconnu / déjà cette partie
  codexSeen.add(type);
  if (codexKnown.has(type)) return; // déjà présenté dans une partie passée : rien
  codexUnlockRun[type] = true; // X6b : débloqué PENDANT la dernière run → badge NOUVEAU
  codexKnown.add(type);   // la rencontre est MÉRISÉE une fois pour toutes…
  saveCodex([...codexKnown]); // …et mémorisée (rare : une écriture par découverte)
  codexQueue.push(type);
};

// X15a : LA PREMIÈRE rencontre d'un affixe — son nom + sa phrase dans la MÊME
// file. Le nom de l'affixe ne vit plus SOUS l'ennemi : sa couleur (le halo) le
// dit en partie ; LE nom, cette bannière et le Codex seulement.
swarm.onAffix = (i) => {
  const key = `a:${AFFIXES[i].id}`;
  if (codexSeen.has(key)) return;        // déjà bannière cette partie
  codexSeen.add(key);
  if (codexKnown.has(key)) return;       // déjà présenté une partie passée : rien
  codexKnown.add(key);                   // la rencontre est MÉRISÉE une fois…
  saveCodex([...codexKnown]);            // …et mémorisée (rare)
  codexQueue.push(key);
};

// ——— X6b (v0.15.1) : LE CODEX — le savoir comme récompense (HADES / POE) ————
// Trois mémoires : les RENCONTRES (X2d, codexKnown), et par type/carte/boss
// les KILLS et PRISES/VAINCUS (codexX6b — disque). ZÉRO ALLOCATION EN BOUCLE
// CHAUDE : chaque hook ne pose qu'un drapeau dans les objets PRÉ-ALLOUÉS ici ;
// le disque n'est écrit qu'EN FIN DE RUN (flushCodex). Les sprites des entrées
// sont CUITs au chargement (prewarmCodex) — le panneau ne fait que bliter.

const codexX6b = loadCodexX6b(); // { kills, cards, bosses, done, fresh } — le DISQUE
// X14c2 § 3 — TABLE DE MIGRATION : une vieille sauvegarde qui POSSÈDE une carte
// FUSIONNÉE (ŒIL DU PRÉDATEUR · RÉACTION · GLAS) garde sa trace au CODEX via la
// carte qui LA REMPLACE — l'entrée reste VRAIE, jamais orpheline.
for (let i = 0; i < codexX6b.cards.length; i++) {
  const m = CARD_MIGRATION[codexX6b.cards[i]];
  if (m && !codexX6b.cards.includes(m)) codexX6b.cards[i] = m;
}
// X16a — LE PAQUET A CHANGÉ DE PEAU : un ANCIEN id que le NOUVEAU CARDS ne
// connaît pas est IGNORÉ PROPREMENT — le CODEX ne le montre plus, jamais de plantage.
codexX6b.cards = codexX6b.cards.filter((id) => CARDS.some((c) => c.id === id));
const codexKillRun = {};         // kills DE CETTE RUN par type — pré-alloué ci-dessous
let runKills = 0;                // T1c : TOUS les ennemis tués DE LA RUN — +1 XP par tranche de 50 (xpDePartie)
const codexCardRun = {};         // cartes PRISES cette run (drapeaux) — pré-alloué
const codexBossRun = {};         // boss vaincus cette run (drapeaux) — pré-alloué
const codexUnlockRun = {};       // entrées débloquées cette run (badge « NOUVEAU »)
for (const k in ENEMY_TYPES) codexKillRun[k] = 0; // la table borde le pré-allouage
for (const k in ENEMY_TYPES) codexUnlockRun[k] = false;
for (const c of CARDS) { codexCardRun[c.id] = false; codexUnlockRun[c.id] = false; }
for (const k in BOSS_TYPES) { codexBossRun[k] = false; codexUnlockRun[k] = false; }
let codexDirty = false;          // quelque chose s'est passé depuis le dernier flush
let codexRewardMsg = null;       // « PATRON COMPLET » de la run finie (écran de fin)

/** X6b — LE CODEX SE SOUVIENT EN FIN DE RUN : les drapeaux fusionnent dans
 *  codexX6b, UNE seule écriture disque. Un patron COMPLET (ses 5 cartes prises)
 *  paie 25 ✧ UNE FOIS — le message s'affiche sur l'écran de fin. */
function flushCodex() {
  if (BENCH || !codexDirty) return; // banc : disque VIERGE ; rien de neuf : rien
  let fresh = false; // une entrée s'est débloquée PENDANT cette run → badge doré
  for (const k in codexKillRun) { // ennemis : les kills se CUMULENT au disque…
    const n = codexKillRun[k];
    if (n > 0) { codexX6b.kills[k] = (codexX6b.kills[k] ?? 0) + n; codexKillRun[k] = 0; }
    if (codexUnlockRun[k]) { fresh = true; codexUnlockRun[k] = false; }
  }
  for (const c of CARDS) { // cartes PRISES : elles débloquent l'entrée « ??? »
    if (!codexCardRun[c.id]) continue;
    codexCardRun[c.id] = false; // le drapeau meurt : la run suivante repart propre
    if (!codexX6b.cards.includes(c.id)) { codexX6b.cards.push(c.id); fresh = true; }
  }
  for (const k in codexBossRun) { // boss vaincus : ils débloquent l'onglet BOSS
    if (!codexBossRun[k]) continue;
    codexBossRun[k] = false;
    if (!codexX6b.bosses.includes(k)) { codexX6b.bosses.push(k); fresh = true; }
  }
  // PATRONS COMPLETS : les 5 cartes de la famille au DISQUE → 25 ◆ une fois.
  const names = [];
  for (const pid of PATRON_ORDER) {
    if (codexX6b.done.includes(pid)) continue; // déjà payé : jamais deux fois
    let complete = true;
    for (const c of CARDS) if (c.patron === pid && !codexX6b.cards.includes(c.id)) { complete = false; break; }
    if (complete) { codexX6b.done.push(pid); names.push(PATRONS[pid].nom); }
  }
  if (names.length) {
    earnEtoiles(25 * names.length); // S5 : LA récompense — des ✧ ÉTOILES (le compte À VIE suit)
    saveX6(x6);
    codexRewardMsg = `PATRON COMPLET ★ ${names.join(' + ')} — +${25 * names.length} ✧`;
  }
  codexX6b.fresh = codexX6b.fresh || fresh;
  saveCodexX6b(codexX6b); // L'UNE seule écriture de la run
  codexDirty = false;
  refreshCodexBtn();      // le badge doré peut s'allumer pour la prochaine visite
}

// ——— X6b : les SPRITES DU CODEX sont CUITs au chargement (convention prewarm).
// Chaque entrée a DEUX visages : la forme en couleur (débloquée) et sa
// SILHOUETTE (dormante). Le panneau ne fait que des drawImage.

const codexEnemySpr = {}; // type → { spr: {img,S}, sil: canvas }
const codexBossSpr = {};  // kind → { comp: canvas, sil: canvas }

function bakeSilhouette(src) { // pixels → SILHOUETTE plate (le vide, en bleu nuit)
  const cv = document.createElement('canvas'); // ×2 interne : net sur Retina
  cv.width = cv.height = src.width;            // la source est déjà en ×2 interne
  const g = cv.getContext('2d');
  const S = src.width / 2;                     // emprise logique du sprite cuit
  g.scale(2, 2);
  g.drawImage(src, 0, 0, S, S);
  g.globalCompositeOperation = 'source-in';    // l'ombre ne garde que la FORME
  g.fillStyle = '#182147';
  g.fillRect(0, 0, S, S);
  return cv;
}

function bakeBossComposite(kind) { // les couches cuites → UN canvas (S × S logique)
  const s = bossSpriteOf(kind); // cuit par prewarmBossSprites (cache) — lecture
  const S = s.outer.S;          // toutes les couches partagent la MÊME emprise
  const cv = document.createElement('canvas'); // ×2 interne : net sur Retina
  cv.width = cv.height = S * 2;
  const g = cv.getContext('2d');
  g.scale(2, 2);
  for (const l of [s.outer, s.inner, s.ring, s.tri]) if (l) g.drawImage(l.img, 0, 0, S, S);
  return cv; // logique S×S — se blite comme les sprites ennemis
}

function prewarmCodex() {
  for (const k in ENEMY_TYPES) {
    const spr = enemySpriteOf(k); // le cache de prewarmEnemySprites rend l'ŒUVRE
    codexEnemySpr[k] = { spr, sil: bakeSilhouette(spr.img) };
  }
  for (const k in BOSS_TYPES) {
    const comp = bakeBossComposite(k);
    codexBossSpr[k] = { comp, sil: bakeSilhouette(comp) };
  }
}

/** Blit D'UN canvas cuit (×2 interne) dans une carte 128×128 (logique 64),
 *  centré et ajusté — JAMAIS un path ici : la pré-cuisson a déjà payé. */
function blitCodexSprite(cv, src) {
  const g = cv.getContext('2d');
  g.scale(2, 2);              // le canvas porte width/height = 128 (logique 64)
  const S = src.width / 2;    // emprise logique du sprite cuit
  const f = Math.min(54 / S, 2.2); // ajuste dans la carte — jamais coupé
  const d = S * f;
  g.drawImage(src, (64 - d) / 2, (64 - d) / 2, d, d);
}

// ——— X6b : LE PANNEAU — 3 onglets DOM (école hangar), rendu à l'ouverture.
const codexOpenBtn = document.querySelector('#codex-open-btn');
const codexBodyEl = document.querySelector('#codex-body');
const codexSubEl = document.querySelector('#codex-sub');
let codexTab = 'ennemis';  // l'onglet posé
let codexBack = 'title';   // où renvoie RETOUR (titre ou game over)

function refreshCodexBtn() { codexOpenBtn.classList.toggle('has-new', !!codexX6b.fresh); }
refreshCodexBtn(); // l'état du badge survit aux rechargements

codexOpenBtn.addEventListener('click', () => {
  codexBack = state; // 'title' | 'gameover' (X9a : la VICTOIRE n'existe plus)
  if (codexX6b.fresh) { codexX6b.fresh = false; saveCodexX6b(codexX6b); } // le badge se CONSOME à l'ouverture
  refreshCodexBtn();
  setState('codex');
  overlay.classList.add('hidden'); // le menu passe SOUS le panneau (école hangar)
  renderCodex();
  play('ui');
});

document.querySelector('#stats-open-btn')?.addEventListener('click', () => {
  window.open('stats.html', '_blank'); // DB1 : LES STATISTIQUES dans un NOUVEL onglet
  play('ui');
});

for (const tabBtn of document.querySelectorAll('.codex-tab')) {
  tabBtn.addEventListener('click', () => { codexTab = tabBtn.dataset.tab; renderCodex(); play('ui'); });
}

document.querySelector('#codex-close').addEventListener('click', closeCodex);

function closeCodex() {
  // L'état doit être RESTAURÉ avant de ré-afficher le menu (école closeHangar).
  if (codexBack === 'gameover') { setState('gameover'); showGameOver(); }
  else { ereReset(); setState('title'); showMenu(); x19Apply(0, false); } // X9a : plus de codex-depuis-victoire · X19 : au titre, l'habillage revient au néon
  play('ui');
}

function renderCodex() {
  for (const tabBtn of document.querySelectorAll('.codex-tab'))
    tabBtn.classList.toggle('sel', tabBtn.dataset.tab === codexTab); // l'onglet posé se lit
  if (codexTab === 'cartes') renderCodexCartes();
  else if (codexTab === 'boss') renderCodexBoss();
  else if (codexTab === 'evenements') renderCodexEvenements(); // F2 : les vagues spéciales
  else renderCodexEnnemis();
}

/** ENNEMIS : chaque type de la table, sa forme CUITTE (ou sa silhouette), sa
 *  phrase utile et SON COMPTEUR DE KILLS — déblocage par la rencontre (X2d). */
function renderCodexEnnemis() {
  const keys = Object.keys(ENEMY_TYPES); // l'ordre de la table : drifter → colosse
  let seenN = 0;
  for (const k of keys) if (codexKnown.has(k)) seenN++;
  codexSubEl.textContent = `${seenN}/${keys.length} TYPES RENCONTRÉS — LE SAVOIR SE MÉRITE`;
  codexBodyEl.innerHTML = `<div class="cx-grid">` + keys.map((k) => {
    const seen = codexKnown.has(k); // la rencontre X2d débloque l'entrée
    const [nom, phrase] = ENEMY_CODEX[k].split(' — '); // nom + phrase : UNE table
    const kills = codexX6b.kills[k] ?? 0;
    return `
      <div class="cx-card${seen ? '' : ' lock'}" style="--uc:${ENEMY_TYPES[k].color}">
        <canvas width="128" height="128"></canvas>
        <span class="cx-name">${seen ? nom : '???'}</span>
        ${kills > 0 ? `<span class="cx-kills">×${kills} TUÉ</span>` : ''}
        <span class="cx-desc">${seen ? phrase : 'à rencontrer'}</span>
      </div>`;
  }).join('') + `</div>`
  // X15a : LES AFFIXES D'ÉLITES AU CODEX — leur nom ne vit plus sous l'ennemi :
  // SA couleur le dit en partie, LE CODEX le dit tout. « ??? » verrouillés tant
  // que la rencontre n'a pas eu lieu (la même mémoire que les types).
  + `<div class="cx-head">AFFIXES D'ÉLITES</div><div class="cx-grid">` + AFFIXES.map((a) => {
    const seen = codexKnown.has(`a:${a.id}`);
    return `
      <div class="cx-card${seen ? '' : ' lock'}" style="--uc:${a.color}">
        <span class="cx-name">${seen ? a.nom : '???'}</span>
        <span class="cx-desc">${seen ? a.ph : 'à rencontrer'}</span>
      </div>`;
  }).join('') + `</div>`;
  // Les sprites : blits DES canvas CUITs (prewarmCodex) — jamais un path.
  const cvs = codexBodyEl.querySelectorAll('canvas');
  keys.forEach((k, i) => blitCodexSprite(cvs[i], codexKnown.has(k) ? codexEnemySpr[k].spr.img : codexEnemySpr[k].sil));
}

/** ÉVÉNEMENTS (F2) : UNE LIGNE PAR VAGUE SPÉCIALE — son nom, sa règle et sa
 *  récompense. Rien à débloquer : le savoir est là dès la première partie. */
function renderCodexEvenements() {
  codexSubEl.textContent = `${EVT_TIRAGE.length} ÉVÉNEMENTS — ENVIRON UNE VAGUE SUR QUATRE À PARTIR DE LA VAGUE 6`;
  codexBodyEl.innerHTML = `<div class="cx-grid">` + EVT_TIRAGE.map((v) => `
      <div class="cx-card" style="--uc:#ffd166">
        <span class="cx-name">${v.name}</span>
        <span class="cx-desc">${v.desc}</span>
        <span class="cx-kills">→ ${v.rw}</span>
      </div>`).join('') + `</div>`;
}

/** CARTES : toutes les cartes PAR PATRON, grisées « ??? » tant que jamais
 *  prises ; un patron COMPLET porte son ★ et les 25 ✧ déjà versés. */
function renderCodexCartes() {
  const ordered = []; // l'ordre D'AFFICHAGE — les badges se blitent dans le même
  let html = '';
  let takenN = 0;
  for (const pid of PATRON_ORDER) {
    const p = PATRONS[pid];
    const mine = CARDS.filter((c) => c.patron === pid); // X16a : 2 cartes par patron
    const n = mine.filter((c) => codexX6b.cards.includes(c.id)).length;
    const done = codexX6b.done.includes(pid); // le patron COMPLET paie 25 ◆ une fois
    html += `
      <div class="cx-patron" style="--uc:${p.couleur}">
        <span>${p.nom}</span><span class="cx-style">${p.style}</span>
        <span class="cx-count">${n}/${mine.length}</span>${done ? '<span class="cx-done">★</span>' : ''}
      </div>` + rowsOf(mine);
    ordered.push(...mine);
  }
  for (const c of CARDS) if (!c.duo && codexX6b.cards.includes(c.id)) takenN++;
  // X14c1 : LA FAMILLE BLANC NACRÉ — les exclusifs de LA FLÈCHE n'ont PAS de
  // patron : leur ligne se lit dans la table VAISSEAUX (leur blason EST elle).
  const fleet = CARDS.filter((c) => !c.duo && !c.patron);
  if (fleet.length) {
    html += `
      <div class="cx-patron" style="--uc:#e8f0ff">
        <span>LA FLÈCHE</span><span class="cx-style">exclusifs du dart — tirs multiples et SURRÉGIME</span>
      </div>` + rowsOf(fleet);
    ordered.push(...fleet);
  }
  const duos = CARDS.filter((c) => c.duo); // les légendaires BICOLORES (X4b)
  html += `
    <div class="cx-patron" style="--uc:#ffd166">
      <span>DUOS</span><span class="cx-style">légendaires de deux familles — s'offrent au coffre d'un BOSS</span>
    </div>` + rowsOf(duos);
  ordered.push(...duos);
  for (const c of duos) if (codexX6b.cards.includes(c.id)) takenN++;
  codexSubEl.textContent = `${takenN}/${CARDS.length} CARTES PRISES · PATRONS COMPLETS ${codexX6b.done.length}/5`;
  codexBodyEl.innerHTML = html;
  // Les badges : TRACÉS au rendu du panneau (UI, hors boucle chaude — le jeu ne
  // paiera jamais ce coût). drawCardBadge ré-ancre ses transforms à chaque appel.
  const cvs = codexBodyEl.querySelectorAll('canvas');
  ordered.forEach((c, i) => drawCardBadge(cvs[i].getContext('2d'), c, 64));

  /** Une ligne de carte : badge cuit, nom en couleur de RARETÉ, ??? grisée. */
  function rowsOf(list) {
    return list.map((c) => {
      const got = codexX6b.cards.includes(c.id); // grisée « ??? » tant que jamais prise
      const uc = cardColor(c); // X14c1 : la couleur du blason — blanc nacré pour LA FLÈCHE
      const rc = c.duo ? RARITIES.l.color : '#e8f0ff'; // X16a : l'OR des DUOS — les simples sont nacrées (leur rareté SE TIRE au pick)
      return `
      <div class="cx-row${got ? '' : ' lock'}" style="--uc:${uc};--rc:${rc}">
        <canvas width="64" height="64"></canvas>
        <span class="cx-rname">${got ? c.name : '???'}</span>
        <span class="cx-rdesc">${got ? kwHTML(cardText(c)) : 'à prendre au draft'}</span>
      </div>`;
    }).join('');
  }
}

/** BOSS : silhouette noire tant que jamais vaincu, puis nom, PV de base et
 *  phases (tables BOSS_TYPES/BOSS_CODEX — data-driven). */
function renderCodexBoss() {
  const kinds = Object.keys(BOSS_TYPES); // l'ordre de la table : monolith → architecte
  let wonN = 0;
  for (const k of kinds) if (codexX6b.bosses.includes(k)) wonN++;
  codexSubEl.textContent = `${wonN}/${kinds.length} VAINCUS — LA SILHOUETTE MEURT À LA PREMIÈRE VICTOIRE`;
  codexBodyEl.innerHTML = `<div class="cx-grid">` + kinds.map((k) => {
    const won = codexX6b.bosses.includes(k); // la vaincre, c'est la lire
    const info = BOSS_CODEX[k];
    return `
      <div class="cx-card${won ? '' : ' lock'}" style="--uc:${BOSS_TYPES[k].color}">
        <canvas width="128" height="128"></canvas>
        <span class="cx-name">${won ? BOSS_TYPES[k].label : '???'}</span>
        ${won ? `<span class="cx-kills">${info.pv}</span><span class="cx-desc">${info.phases}</span>`
              : '<span class="cx-desc">à vaincre</span>'}
      </div>`;
  }).join('') + `</div>`;
  const cvs = codexBodyEl.querySelectorAll('canvas');
  kinds.forEach((k, i) => { const b = codexBossSpr[k]; blitCodexSprite(cvs[i], codexX6b.bosses.includes(k) ? b.comp : b.sil); });
}

// X2d : bandeau d'ARRIVÉE du COLOSSE (s restantes — décrémenté dans l'update).
const COLOSSE_BANNER_T = 1.6;
let colosseT = 0;

swarm.onChainKill = (e, depth) => { // B : kill en chaîne — X16c : la chaîne des NUÉEs est PASSIVE
  addDmg(Math.min(99, e.maxHp ?? 99) * PASSIVE_MUL, true); // …le kill vaut le PLUS de la chaîne
  onEnemyKilled(e, depth); // score & popups comme d'habitude ; `depth` pilote la montée pentatonique.
};

swarm.onWave = (w) => { // jingle de bannière : alarme dissonante sur les paliers
  // X18b — LES ÈRES : sprites réalistes + décor de la vague (chargés en tâche
  // de fond, le néon parle tant qu'ils ne sont pas prêts). Un NOUVEAU cycle
  // (c = 1 après la vague 40) déclenche le SAUT QUANTIQUE — sa cinématique de
  // 1,6 s se joue PENDANT que la bannière annonce la vague qui redémarre en
  // ÈRE 1. Les GRAPHISMES CLASSIQUES n'ont ni réalisme, ni saut.
  // X20 : LE SECTEUR est lu et TRANSMIS AVANT la cuisson — eres.js cuit le
  // fond du secteur (decor-s1…4) et main.js ne fait que porter l'index.
  const sk = sectorOf(w);
  ereSetSector(sk);
  ereOnWave(w);
  applyForge(w); // O1 — LA FORGE suit la vague (table FIXE FORGE_PAR_VAGUE — plus d'économie ni d'achat auto)
  syncUiEra(); // U1 : l'INTERFACE suit la d de la vague (ui-neon/holo/reel — fondu d'1 s)
  // SAUT2a — LE CYCLE QUANTIQUE : l'ère ne reboucle PLUS toute seule (la d des
  // vagues > 40 reste À LA DERNIÈRE ère — erePosOf dans eres.js) ; l'ANCIEN
  // saut automatique « nouveau cycle = c = 1 » est MORT. À la vague 60 du
  // cycle, le saut devient OBLIGATOIRE : l'écran SANS « PAS ENCORE » s'ouvre
  // dès que le jeu peut le montrer — syncHud consomme sautForcePend.
  if (w >= SAUT_FORCE_WAVE && !ESSAI_KIND) sautForcePend = true; // ESS2 — la vague 60 N'EST PAS OBLIGATOIRE en essai : sa force ne se pose jamais, la partie d'essai va DROIT AU BOSS
  upgOffered = false; // nouvelle vague en vue → un choix sera proposé après
  dbWaveStart();      // DB1 : la vague NAÎT — son chrono de nettoyage repart À ZÉRO
  progT = 0;          // X29 — le garde de progression repart À ZÉRO à chaque vague
  clearShipFx();      // BAL-B : les effets pénalisants s'arrêtent AU CHANGEMENT DE VAGUE — et la salve des petits repart de son compte
  // X11a : le TIROIR se referme dès qu'une vague naît — l'aire de jeu garde la
  // priorité (il se rouvre à la respiration ou en pause, bouton du HUD).
  if (document.body.classList.contains('sp-open')) document.body.classList.remove('sp-open');
  // X5b : SECTEURS — un changement de secteur TEINT le décor et ANNONCE son
  // bandeau (« SECTEUR n — NOM »). La vague 1 relance la bannière du secteur 1.
  // (X20 : `sk` est lu plus haut — il part AUSSI vers ereSetSector.)
  if (sk !== sectorN) { sectorN = sk; sectorT = SECTOR_T; applySector(w); fitSectorBanner(); }
  // X10e/X13f : la MUSIQUE suit chaque vague — vagues 4-5 d'un secteur ET
  // vagues MODIFIÉES montent à 132 BPM (la horde presse) ; l'ambiance revient
  // sur la gamme du secteur. Le mode ne Commite QUE sur la mesure (audio.js).
  {
    const from = sk > 0 ? SECTEURS[sk - 1].until : 0;
    musicSector(sk, (w - from >= 4 && w - from <= 5) || !!modOfWave(w), w); // X17 : le N° de vague monte l'intensité (un cran / 10 vagues)
  }
  // T1 : la vague PRÉCÉDANTE se solde dans la stats de loot ; le compteur dur
  // repart à zéro (le plafond est un plafond PAR VAGUE — table LOOT_CURVE).
  if (w > 1) { capsSum += capsThisWave; wavesCounted++; capsLog.push(capsThisWave); } // U3 : trace par vague
  capsThisWave = 0;
  killsThisWave = 0;      // U2 : compteurs de la promesse « vague 1 » — reivent
  firstCapKept = false;   // …à chaque vague (la garde wave===1 les ignore ailleurs)
  waveBestStreak = 0;     // PW1 §4 : la série du récap repart (lue par startBreath)
  waveDmgBest = 0;        // PW1 §4 : …et le record de dégâts de la vague même
  cardStats.vampHealed = false; // X1 : VAMPIRE — UN soin redevient dû à chaque vague
  // X16b : BARRIÈRE (carte cer, arc LARGE en début de vague) est MORT — les
  // boucliers ne se greffent plus en durée : un bouclier TANT QU'IL RESTE.
  // X23 : MODULES PERMANENTS — plus de faveurs du DÉPART (modTime/crystalNeed
  // sont MORTS) : tout module ramassé est GARDÉ pour la run entière, le niveau
  // ne redescend JAMAIS. La boule de neige démarre seule.
  // T4 : chrono du boss — la durée de combat (TTK) se lit sur runClock.
  // X9a : palier boss = vague %5 OU vague d'ÉTAGE (%16, l'Architecte) — et
  // JAMAIS une vague de FARM (le boss n'y est pas : c'est son entraînement).
  const isBossWave = !swarm.farmMode && (w % BOSS_EVERY === 0 || w % FINAL_WAVE === 0);
  // BX6 FIX (BX7) — le chrono du combat ne se REPOSE PLUS en cours de route :
  // un second spawnWave sur la vague de palier (farm relancé, « AFFRONTER LE
  // BOSS », double fin de vague) reposait bossSpawnT — l'Hydre journalisait
  // sec:3,1 alors qu'elle était encore pleine vie. Posé QU'UNE fois, À
  // L'APPARITION : la garde « pas de boss VIVANT » ne laisse passer que le
  // premier spawnWave du siège (bossSpawnT = runClock à sa naissance).
  if (isBossWave) { if (!swarm.boss) bossSpawnT = runClock; bossSeen = true; bossFlawless = true; } // X13c : « SANS FAUTE » repart de ZÉRO à chaque boss
  // X13e — LE MODIFICATEUR DE VAGUE se pose ICI (table FIXE modOfWave), les
  // contraintes de zone repartent AU REPOS, et le CHAMP DE MINES s'annonce :
  // ses deux bandes naissent dans spawnWave (enemies.js), la règle des
  // « ≥ 0,8 s annoncées » tient par l'annonce + la fuse longue des mines.
  modVague = isBossWave ? null : modOfWave(w);
  // F2 — LES VAGUES ÉVÉNEMENTS se posent ICI, AU MÊME ENDROIT que le
  // modificateur : vagues normales dès la 6, UNE sur quatre (nrm % 4 === 0),
  // tirées AU HASARD SANS répéter la précédente ; &event=<id> (banc) FORCE la
  // prochaine vague normale — même avant la vague 6. Jamais un palier boss,
  // jamais une vague qui porte déjà son modificateur de terrain.
  let ev = null;
  if (!isBossWave && !modVague) {
    if (evtForce && EVT_BY_ID[evtForce]) { // le hook du banc : FORCÉ, puis-consommé
      ev = EVT_BY_ID[evtForce]; evtForce = ''; lastEvtId = ev.id;
    } else if (evtGate(w)) {
      const pool = EVT_TIRAGE.filter((x) => x.id !== lastEvtId); // l'anti-répétition — H1 : BLACK-OUT hors tirage
      ev = pool.length ? pool[(Math.random() * pool.length) | 0] : null;
      if (ev) lastEvtId = ev.id;
    }
  }
  evtVague = ev;
  if (ev) dbCur && dbCur.evts.push({ id: ev.id, ok: false }); // DB1 : événement JOUÉ (réussi en fin de vague)
  primePend = ev && ev.id === 'prime' ? PRIME_WAIT : 0; // F2 PRIME : la cible naît 3 s après
  prime = null;                                          // …la vague courante repart NUVE
  // Les RÈGLES de spawn lisent CES champs (enemies.js — pickType/spawnAt/_setWaveScalars) :
  swarm.evtEssaim = !!(ev && ev.id === 'essaim');    // ESSAIM GÉANT : ~150 nuées au lieu du contenu normal
  swarm.evtSur = !!(ev && ev.id === 'surcharge');    // SURCHARGE : cadence de tir ennemie ×1,3
  swarm.evtHp = ev ? (ev.id === 'ruee' ? 0.5 : ev.id === 'essaim' ? 0.6 : ev.id === 'surcharge' ? 1.5 : 1) : 1;
  swarm.evtSpd = ev && ev.id === 'ruee' ? 1.5 : 1;   // RUÉE : vitesse ×1,5
  if (ev) { announce(ev.desc); play('victory', 1.35, 0.7); } // la 2ᵉ ligne d'annonce + un son DISTINCT (pitch monté)
  ventDir = w % 2 ? 1 : -1;   // le VENT souffle d'un côté ou de l'autre — tiré par vague
  veilLeft = w % 2 === 0;     // le BROUILLARD voile la moitié gauche ou droite — pareil
  pistonH = MONO_MIN_H; pistonCd = 0; solT = 0; solCd = 0; zoneKind = null; // tout au repos — MONO1 : le mur naît à 120 px

  if (!isBossWave && RUN_HEAT.mines) announce('CHAMP DE MINES');
  for (let i = 0; i < BUS.wave.length; i++) BUS.wave[i](w); // cartes (R3b)
  if (isBossWave) play(w % FINAL_WAVE === 0 ? 'finalWarn' : 'bossWarn'); // X9a : la gorge du bas à CHAQUE Architecte
  else play('wave');
  if (isBossWave) { // X10e : la couche ÉPIQUE entre en fondu — MU2 : LE THÈME DE BOSS suit l'ÉTAGE (1 titan · 2 abysse · 3+ soleil) ; l'Architecte garde 'final'
    const isArchi = w % FINAL_WAVE === 0;
    if (!isArchi) musicSetBossTheme(floorOf(w) >= 3 ? 'soleil' : floorOf(w) === 2 ? 'abysse' : 'titan');
    musicBoss(true, isArchi);
  }

};

// T4 : chronomètre du boss courant (TTK au rapport de banc).
let bossSpawnT = 0;
let bossSeen = false;   // un boss est né pendant ce run
let bossLastTtk = 0;    // …et sa durée de combat (s) — bench « durée_boss_s »
// X24 — LE JOURNAL DES BOSS : chaque fin de combat (mort OU chrono) y pousse
// sa ligne — la VÉRIFICATION du mono-cible et du régulateur symétrique se lit
// ici (window.__bossLog). `sec` est LA durée payée au régulateur : la durée
// réelle à la mort, ou le chrono expiré ×1,5.
window.__bossLog = [];
/** X24 — Pousse la ligne de journal d'un boss terminé (+ console.info lisible). */
function bossLogEnd(e, sec, mort) {
  // BO1b — « sec » valait 0 quand le boss mourait dans la frame de son
  // apparition OU que `bossSpawnT` n'était pas posé : le combat A DURÉ — un
  // plancher évite le mensonge. (À la source : invulnérable pendant l'entrée
  // + plafond de 6 % par coup côté dégâts — les vrais « 0 s » ne reviennent plus.)
  if (!(sec > 0)) sec = 0.1;
  const rec = {
    wave: swarm.wave, kind: e.kind, hp: Math.round(e.maxHp),
    sec: +sec.toFixed(1), dpsBase: Math.round(bossBaseDps()),
    bossK: +REGUL.bossK.toFixed(2), mort,
    pieces: `${e.pieceDeadN}/${e.piecesTotal}`, // X26 : pièces DÉTRUITES / déployées
    ouvertures: e.openN, // X26 : ouvertures ACCOMPLIES pendant le combat
    partOuverture: +(e.dmgAll > 0 ? e.openDmg / e.dmgAll : 0).toFixed(2), // X26 : part des dégâts faits PENDANT les ouvertures
    dpsPic: Math.round(dpsPic()), // BO1b : LE PIC de 5 s — la puissance de pointe mesurée pendant le combat
    ultiPart: +(e.dmgAll > 0 ? (e.ultiAll ?? 0) / e.dmgAll : 0).toFixed(2), // BO1b : part des dégâts D'ULTIME sur ce boss
    traits: e.traitN ? e.traits.join('+') : '—', // X27 : les traits PORTÉS par ce boss (variantes d'étage)
  };
  window.__bossLog.push(rec);
  console.info(`[X26] BOSS vague ${rec.wave} ${rec.kind.toUpperCase()} — vie ${rec.hp} · ${rec.sec}s · base mono-cible ${rec.dpsBase} dps · bossK ×${rec.bossK} · pièces ${rec.pieces} · traits ${rec.traits} · ${rec.ouvertures} ouverture(s) dont ${Math.round(rec.partOuverture * 100)} % des dégâts · ${mort ? 'MORT' : 'CHRONO RATÉ'}`);
  return rec;
}
// X13c « SANS FAUTE » : le drapeau SAUT TANT QUE le joueur n'a RIEN encaissé
// depuis la naissance du boss (toute morsure le tue) ; les ◆ et l'orBonus se
// paient à sa mort. noyauxPaidS = le ◆ déjà versés (école noyauxPaidB).
let bossFlawless = true;
let bossSfN = 0;        // boss tombés SANS FAUTE pendant la run
let noyauxPaidS = 0;    // …dont la paye de ◆ est déjà due
let sigSeenN = 0;       // X13c : signatures ANNONCÉES pendant la run (mesure du banc)
let colosseSeen = false; // X7c : un COLOSSE est né pendant ce run
let colosseSpawnT = 0;   // …à quel instant (runClock) — bench « durée_colosse_s »
let colosseLastTtk = 0;  // …et sa durée de siège (s) — X7c : équilibre du mini-boss
let colosseTtkLog = [];  // X22 : LE JOURNAL des TTK de STATION (un par mort — la moyenne se lit au rapport)
let ragePulseN = 0;     // T4 : pulsations de RAGE déjà entendues (anti-spam son)

// ——— Transitions d'état
// X14a3 — l'aide TITRE compacte : « CHOISIS TON VAISSEAU » occupe l'écran,
// l'aide se résume à ses cinq lignes vitales (le détail vit dans le CODEX).
// X15a : UNE SEULE ligne au titre — le détail des commandes (souris/ZQSD,
// TAB, M…) vit DANS LA PAUSE (#pause-cmds), l'écran qui apprend à jouer.
const CONTROLS_HELP = 'Clic gauche maintenu : tirer · Clic droit : pause';

/** X9a : LE RECORD DE VAGUE remplace « runs gagnées » — la run n'a plus de
 *  fin, seule la vague atteinte compte. Persisté au game over et à chaque
 *  étage tombé (jamais en boucle chaude). */
function noteBestWave() {
  const v = loadVictory(); // X5b : le disque se souvient (mêmes clés, bestWave ajoutée)
  if (swarm.wave > v.bestWave) { v.bestWave = swarm.wave; saveVictory(v); }
  // X11c — ✧ AUX DIZAINES : la PREMIÈRE fois qu'une dizaine de vagues est
  // atteinte (record À VIE — le saut ne le perd JAMAIS), l'arbre paie 1 point.
  const t = Math.floor(v.bestWave / 10);
  if (t > (x6.deca ?? 0)) { grantPts(t - (x6.deca ?? 0), true); x6.deca = t; }
}

/** X11c — OFFRIR des ✧ : l'arbre ET la bourse partagent LA MÊME monnaie
 *  (TREE.pts = x6.pts — S5). `say` = l'annonce EN JOUANT (les autres sources
 *  — étages, sauts — se lisent aux écrans entre les parties). */
function grantPts(n, say = false) {
  if (n <= 0) return;
  TREE.pts += n; x6.pts = TREE.pts;
  if (!BENCH) saveX6(x6);               // banc : le disque reste VIERGE (écoles X9b)
  if (say) announce(`✧ +${n} ÉTOILE${n > 1 ? 'S' : ''}`); // S5 : UNE SEULE monnaie — l'annonce suffit
}

/** S5 — GAGNER des ✧ ÉTOILES : la mémoire (TREE.pts + x6.pts) et, si `life`,
 *  le COMPTE À VIE (x6.noyTot — la base du prestige). Au banc, le disque
 *  reste VIERGE (convention A-bis) — la mémoire vit quand même. */
function earnEtoiles(n, life = true) {
  if (n <= 0) return;
  TREE.pts += n; x6.pts = TREE.pts;
  if (life) x6.noyTot += n;
  if (!BENCH) saveX6(x6);
}

/** S5 — PAYER des ✧ ÉTOILES (faux = funds insuffisants : rien ne bouge). */
function spendEtoiles(n) {
  if (TREE.pts < n) return false;
  TREE.pts -= n; x6.pts = TREE.pts;
  if (!BENCH) saveX6(x6);
  return true;
}

function showMenu() {
  const v = loadVictory(); // X9a : le RECORD DE VAGUE au titre — la fierté infinie
  overlayTitle.textContent = 'PRISMA EVOLUTION';
  overlaySub.textContent = ''; // U3b : le titre ne porte plus RIEN — les infos du menu VIVENT DANS LES BANDES (maquette d1-titre)
  playBtn.textContent = 'JOUER';
  overlayText.textContent = CONTROLS_HELP;
  picker.classList.remove('hidden'); // le choix du vaisseau vit sur l'écran-titre
  fillMenuBands(v); // U3b : ÉTOILES · RECORD (vague) · SAUTS + PACTES — le MODE MENU des bornes
  renderFavPatrons(); // X4c : la petite touche méta sous le choix du vaisseau
  // ARB2 §4 — L'ANNONCE UNIQUE du premier lancement après la mise à jour
  // (drapeau x6.vuArb — posé ICI : une seule fois, pour toujours).
  if (arbAnnonceEl) {
    if (!x6.vuArb) {
      // T1 : L'annonce ne vit QUE si la migration ARB1 a RÉELLEMENT rendu des ✧
      // (le nombre est gardé dans x6.arbRendu par storage.js). 0 rendu ou absent
      // (sauvegarde NEUVE) → PAS d'annonce, et le drapeau est posé DIRECTEMENT.
      const rendu = Number(x6.arbRendu) || 0;
      if (rendu > 0) {
        arbAnnonceEl.textContent = 'Nouveau : chaque vaisseau a son arbre. Tes ✧ dépensés t\'ont été rendus.';
        arbAnnonceEl.classList.remove('hidden');
      } else {
        arbAnnonceEl.classList.add('hidden');
      }
      x6.vuArb = 1; if (!BENCH) saveX6(x6); // posé DANS LES DEUX CAS — une seule fois, pour toujours.
    } else arbAnnonceEl.classList.add('hidden');
  }
  refreshShipBadges(); // ARB2 §2 — « Niv. N » + pastille « +P » À JOUR au titre
  if (arbGainEl) arbGainEl.classList.add('hidden'); // ARB2 : le bloc de fin de partie ne traîne PAS au titre
  overlay.classList.remove('hidden');
}

/** U3b — les PACTES en mots COURTS dans la bande du menu (maquette d1-titre :
 *  « Horde dense · non »…). La table complète (CHALEUR) vit dans vaisseaux.js. */
const PACTE_COURT = { dense: 'Horde dense', elites: 'Élites', bossrage: 'Boss enragés',
  sansfilet: 'Sans filet', verre: 'Verre', couloir: 'Couloir', mines: 'Mines', ancre: 'Ancre' };

/** U3b → HUD2 — LE MODE MENU VIT DANS L'ÉCRAN-TITRE (les bandes latérales
 *  sont mortes : #menu-l / #menu-r vivent SOUS les boutons JOUER/ARBRE, en
 *  rangées) : les trois fiertés méta — ÉTOILES (la seule monnaie), RECORD = LA
 *  vague atteinte (celle qui MÈNE l'ère des menus) et SAUTS QUANTIQUES ; puis
 *  la CARTE PACTES (le bouton « N pactes · gérer » ouvre l'écran des pactes).
 *  MÊMES IDS — rien d'autre à changer ici. Rempli à CHAQUE retour au titre —
 *  y compris après un achat de vaisseau (pickPickerCard rappelle showMenu). */
function fillMenuBands(v) {
  const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
  set('menu-etoiles', fmt(TREE.pts));
  const pb = picker.querySelector('.pick-balance'); // T1 : le solde AU-DESSUS de la GRILLE suit le portefeuille à CHAQUE retour au titre
  if (pb) pb.innerHTML = `Tes étoiles : <b>${fmt(TREE.pts)}</b> ✧`; // T1c : idem — seul le NOMBRE peut porter DSEG7
  // UI4b §3 — RECORD : « Aucun » (15 px, --mut) tant qu'il n'y a pas de record,
  // sinon « Vague N » (les grands chiffres rendent le NAME).
  const recEl = document.getElementById('menu-record');
  if (recEl) { const rec = v.bestWave > 0;
    recEl.textContent = rec ? `Vague ${fmt(v.bestWave)}` : 'Aucun';
    recEl.classList.toggle('rec-none', !rec); }
  set('menu-sauts', fmt(x6.jumps ?? 0));
  const pg = document.getElementById('pact-gerer'); // UI4b §1 : le TOTAL vit dans la ligne « gérer »
  if (pg) pg.textContent = `${CHALEUR.length} pactes · gérer`;
  renderMenuPactes();
}

/** UI4b §1 — LA CARTE PACTES de la bande droite : la liste de texte coupée
 *  (« Horde dense · / non ») place UNE LIGNE PAR PACTE ACTIF — nom à gauche
 *  (15 px), petit interrupteur à droite allumé en `--acc`. Un clic BASCULE le
 *  pacte (MÊME logique que renderHangarHeat). La liste complète vit dans
 *  l'écran existant des pactes, ouvert par « N pactes · gérer ». */
function renderMenuPactes() {
  const listEl = document.getElementById('menu-pactes');
  if (!listEl) return;
  const actifs = CHALEUR.filter((c) => x6.heat?.[c.id]);
  listEl.innerHTML = actifs.map((c) => `
    <button class="pact-row" type="button" data-id="${c.id}" title="Éteindre ce pacte">
      <span>${PACTE_COURT[c.id] ?? c.name}</span><i class="pact-sw" aria-hidden="true"></i>
    </button>`).join('');
  for (const row of listEl.querySelectorAll('.pact-row')) {
    row.addEventListener('click', () => {
      x6.heat[row.dataset.id] = !x6.heat[row.dataset.id]; // BASCULE — même logique que l'écran des pactes
      setHeatFromFlags(x6.heat); // RUN_HEAT et heatPts suivent immédiatement
      saveX6(x6);                // …et le pacte se souvient au disque
      renderMenuPactes();        // la carte suit : le pacte éteint quitte la liste
      play('ui');
    });
  }
}

// X4c — « VOS PATRONS FAVORIS » : les 3 patrons les plus INVESTIS sur les 10
// dernières runs (historique mémorisé dans storage.js). Purement méta : la
// ligne se remplit au fil des game over, jamais en boucle chaude.
const favPatronsEl = document.querySelector('#fav-patrons');

function renderFavPatrons() {
  const totals = { tri: 0, cer: 0, car: 0, hex: 0, spi: 0 };
  for (const snap of loadPatronHist()) {
    for (const pid of PATRON_ORDER) totals[pid] += snap?.[pid] ?? 0;
  }
  // Classement : total décroissant, égalités → ordre de la table (rigueur X4c).
  const ranked = PATRON_ORDER.filter((pid) => totals[pid] > 0)
    .sort((a, b) => totals[b] - totals[a]).slice(0, 3);
  if (!ranked.length) { favPatronsEl.classList.add('hidden'); return; }
  favPatronsEl.innerHTML = '<span class="fav-h">TES PATRONS FAVORIS</span>' +
    ranked.map((pid) => `<span class="fav" style="--uc:${PATRONS[pid].couleur}">` +
      `<canvas width="26" height="26"></canvas>${PATRONS[pid].nom}</span>`).join('');
  // Les icônes : blits DES sprites pré-cuits (patrons.js), jamais un path ici.
  const cvs = favPatronsEl.querySelectorAll('canvas');
  ranked.forEach((pid, i) => drawPatronIcon(cvs[i].getContext('2d'), 13, 13, pid, 24));
  favPatronsEl.classList.remove('hidden');
}

function showGameOver() {
  const v = loadVictory(); // X9a : la mort termine la run — le RECORD DE VAGUE reste
  overlayTitle.textContent = 'GAME OVER';
  overlaySub.textContent = `SCORE : ${fmt(score)}    RECORD : ${fmt(best)}` +
    (v.bestWave > 0 ? `    VAGUE MAX : ${fmt(v.bestWave)}` : '') +
    (lastCredits > 0 || lastNoyaux > 0 || lastDeathRelics > 0
      ? `\n+${fmt(lastCredits + lastNoyaux + lastDeathRelics)} ✧ ÉTOILES`
        + (lastDeathRelics > 0 ? ` (dont ${fmt(lastDeathRelics)} — MOITIÉ du saut)` : '')
      : ''); // S5 : UNE SEULE monnaie — les ✧ se VOIENT, et la mort rationne sa part
  // R3b : le RÉSUMÉ DE RUN — le build qui est tombé avec vous, en vitrine.
  const crys = MODULE_ORDER.filter((id) => ship.mods[id].lvl > 0)
    .map((id) => `${MODULES[id].name} NV.${ship.mods[id].lvl}`); // X23 : plus de ◆ — tout était permanent
  const nCards = ownedCards.size;
  const evos = [...evoOwned].map((id) => EVOLUTIONS.find((e2) => e2.id === id)?.nom ?? '').filter(Boolean); // X16d : L'ÉVOLUTION DE PROJECTILES SE VOIT AU RÉSUMÉ
  overlayText.textContent =
    `VAGUE ${fmt(swarm.wave)}` + (cycleN > 1 ? ` · CYCLE ${fmt(cycleN)}` : '') + // SAUT2a : le cycle ATTEINT se voit
    (sautsRun > 0 ? ` · ${fmt(sautsRun)} SAUT${sautsRun > 1 ? 'S' : ''} QUANTIQUE${sautsRun > 1 ? 'S' : ''}` : '') +
    ` · ${nCards} CARTE${nCards > 1 ? 'S' : ''}` + // O1 : « ● X OR » est mort
    (evos.length ? ` · ${evos.join(' · ')}` : '') +
    (crys.length ? `\nCRISTAUX : ${crys.join('   ')}` : '') +
    (grazeN > 0 ? `\nFrôlements : ${fmt(grazeN)}` : '') + // F1 : le frôlement se COMPTE à la fin
    (codexRewardMsg ? `\n${codexRewardMsg}` : '') + // X6b : la récompense du CODEX SE VOIT
    `\n${VER_TXT}`; // S2 : le résumé dit SA version
  playBtn.textContent = 'REJOUER';
  picker.classList.add('hidden'); // pas de re-choix : REJOUER relance le même vaisseau
  fillArbGain(arbGainEl, true);   // ARB2 §3 : le bloc « <VAISSEAU> — +X XP » (bouton ARBRE juste à côté)
  overlay.classList.remove('hidden');
}

/** X12a : L'ÉCRAN DÉDIÉ DU SAUT — ni version, ni options (elles vivent dans la
 *  PAUSE), ni bouton ambigu. Titre « ⟲ SAUT QUANTIQUE », LE GROS CHIFFRE
 *  « DÉGÂTS ×A → ×B » (le calcul EXACT avec le gain — école X11b-bis), la
 *  ligne du butin (« +N ✧ · tu repars à la vague N » — O1) et DEUX boutons : SAUTER
 *  (or — paie et relance la course) / PAS ENCORE (la vague continue).
 *  SAUT2a : le saut FAIT CONTINUER la partie — la ligne du butin annonce le
 *  cycle suivant (vague 1, DA à zéro, dégâts ×1,5, ennemis ×3) ; `forced`
 *  (vague 60) TuE L'ÉCRAN SANS « PAS ENCORE » : « Le cycle est complet :
 *  saut obligatoire ». */
function showSautScreen(forced = false) { // SAUT2a — `forced` : vague 60 du cycle, SANS refus
  const s = sautPlan();       // l'aperçu se RECALCULE à chaque ouverture (froid)
  overlay.classList.add('hidden'); // le récap ne passe PLUS par #overlay
  sautSubEl.textContent = forced ? 'LE CYCLE EST COMPLET : SAUT OBLIGATOIRE' // SAUT2a — le texte DU SAUT FORCÉ
    : `VAGUE MAX : ${fmt(s.mw)}`;
  sautBigEl.textContent = `DÉGÂTS ×${fmtMul(s.pow)} → ×${fmtMul(s.powAfter)}`;
  sautLineEl.textContent = `+${fmt(s.gain)} ✧ · cycle ${cycleN + 1} : vague 1 — dégâts ×1,5, ennemis ×${CYCLE_MUL}`; // SAUT2a : la partie CONTINUE — plus de « tu repars à la vague N »
  sautNoBtn.classList.toggle('hidden', forced); // SAUT2a — le saut forcé N'A PAS de « PAS ENCORE »
  fillArbGain(arbGainSEl, true);   // ARB2 §3 : la victoire a SON bloc « +XP » (le saut paie À SAUTER)
}

/** X12a — SAUTER : le saut EFFECTIF (paie les ✧, note le record) puis la run
 *  relancée. PAS ENCORE ne paie RIEN — l'offre reste posée sur le HUD.
 *  SAUT2a : sauter = CONTINUER — la MÊME partie porte le cycle suivant (on
 *  garde vaisseau, cartes, modules, vies, score et la forge GARDÉE) : la vague
 *  repart À 1, la DA repart À ZÉRO (ereReset), les ennemis et boss porteraient
 *  ×3 (CYCLE_SCALE) et le saut paie +50 % de dégâts automatiques (sautsRun).
 *  L'ANCIEN saut qui terminait la partie (commitSaut + startOrRestart, départ
 *  rapide JUMP_HEADSTART) ne vit PLUS qu'au banc (doSaut(true)). */
function sautGo() {
  if (state !== 'saut') return;
  commitSaut();               // paie comme aujourd'hui : ✧ (earnEtoiles × sautGainFor(false)), XP du vaisseau, record, x6.jumps++
  jumpHsWave = 0;             // SAUT2a : l'ANCIEN départ rapide (JUMP_HEADSTART) MEURT en jeu normal — le banc le garde
  cycleN++;                   // …et la partie CONTINUE : le cycle suivant commence
  sautsRun++;                 // +50 % de dégâts automatiques PAR SAUT (lancement et recardAll les rejouent)
  recardAll();                // REV-B : le ×1,5 s'applique AU GOULOT — pas au prochain recalcul
  CYCLE_SCALE.mul = CYCLE_MUL ** (cycleN - 1); // ennemis ET boss ×3 par cycle (le régulateur ajuste PAR-DESSUS)
  sautForced = false;         // l'écran suivant (forcé ou offert) se posera sa drapeau
  ereReset();                 // SAUT2a — LA DA REPART DE ZÉRO : même remise que la nouvelle partie (D1)
  breathT = 0; breathBoss = false; swarm.breath = false; // plus de souffle suspendu entre les vagues
  upgOffered = true;          // rien à proposer avant la vague 1 (école startOrRestart)
  swarm.start(1);             // le champ repart AU POOL — la vague suivante est LA 1 DU NOUVEAU CYCLE
  applyForge(swarm.wave);     // SAUT2a — la forge ne REDESCEND PAS : applyForge pose max(table, atl ATTEINT)
  ereSetSector(sectorOf(1));  // X20 : le secteur et la d de la vague 1 suivent (décor + DA néon)
  ereOnWave(swarm.wave);      // X18b : la d de départ est demandée tout de suite (le pré-cuit attend)
  startSaut();                // SAUT2a — LA CINÉMATIQUE existante se joue (SAUT_DUR : glitch + flash + bandeau)
  setState('playing');        // la course REPREND — cycle N+1, vague 1 (le monde reste FIGÉ tant que sautT tient)
  hideOverlay();
  window.__openSingularite?.(); // SAUT2b — l'écran de SINGULARITÉ s'ouvre APRÈS le retour en jeu (il porte SON état ; sinon : rien, pas d'erreur)
}

function sautNo() {
  if (state !== 'saut' || sautForced) return; // SAUT2a — le saut FORCÉ (vague 60) ne se refuse PAS
  setState('playing');        // la course continue — le bouton SAUT reste au HUD
}

sautGoBtn.addEventListener('click', sautGo);
sautNoBtn.addEventListener('click', sautNo);

function hideOverlay() {
  overlay.classList.add('hidden');
}

/** Change l'état de partie et le propage au CSS (HUD visible sur les menus). */
// ——— X13f : LES ÉTATS DU CALME — la nappe + la basse douce (100 BPM) portent
// la musique HORS combat : respiration, atelier, hangar, saut, codex, menu.
const CALM_STATES = new Set(['title', 'atelier', 'hangar', 'saut', 'codex', 'gameover']);

// ——— U3 (v0.46.4) : LES MENUS ONT LEUR ÈRE — ELLE SUIT LE RECORD DU JOUEUR ——
// (la vague la plus haute atteinte — loadVictory().bestWave) : < 9 → néon ·
// la d du record entre 2 et 3 (exclu) → hologramme · au-delà (d ≥ decorMid,
// ou un CYCLE ENTIER traversé) → réel. L'interface MÛRIT avec la progression :
// les MENUS se relisent à CHAQUE changement d'état (hook de setState) ; la
// vague et le jeu gardent leur ère (la d de la vague — U1). LES DÉCLARATIONS
// VIVENT ICI, AVANT LE PREMIER APPEL POSSIBLE DE setState — syncUiEra (plus
// bas, hoisté) et le hook window.__uiEra les lisent tous.
const UI_ERAS = ['neon', 'holo', 'reel'];
let uiEraName = 'neon';     // l'ère DEMANDÉE (le hook window.__uiEra peut la forcer)
let uiEraPainted = 'neon'; // l'ère PEINTE sur <body> (le fondu la retarde de 0,5 s)
let uiEraForce = null;     // HOOK : window.__uiEra('holo') force l'ère des captures
let uiEraTimer = 0;        // le timeout de la COUPE de transition CSS (ui-no-xfade)
let uiInstantNext = false; // D1 : le prochain syncUiEra pose l'ère SANS transition (lancement de partie)

/** Les ÉTATS DE MENU — ceux qui se lisent dans l'ère du RECORD : titre,
 *  GAME OVER, écran VAISSEAUX/ARBRE ✧, récap du SAUT QUANTIQUE. */
const MENU_ERAS_STATES = new Set(['title', 'gameover', 'hangar', 'saut']);

/** U3 — L'ÈRE DES MENUS suit LE RECORD (la vague la plus haute atteinte) :
 *  < 9 → néon · d du record ∈ [2,3[ → hologramme · au-delà (d ≥ decorMid —
 *  ou le cycle de 40 vagues DÉJÀ traversé) → réel. */
function uiEraOfRecord() {
  if (!ereEnabled()) return 'neon';            // GRAPHISMES CLASSIQUES : néon partout
  const w = loadVictory().bestWave ?? 0;
  if (w >= PROGRESSION.cycle) return 'reel';   // un cycle ENTIER traversé → mûr
  if (w <= PROGRESSION.era1) return 'neon';    // vagues 1-8 (et la toute première run)
  const d = realismOf(w);                       // [2,3[ → holo · ≥ decorMid (3) → réel
  return d >= PROGRESSION.decorMid ? 'reel' : 'holo';
}

function setState(next) {
  state = next;
  document.body.dataset.state = next;
  syncUiEra(); // U3 : l'ÈRE suit L'ÉTAT — les MENUS lisent le RECORD, la vague sa d
  musicCalm(CALM_STATES.has(next)); // X13f : quantifié dans audio.js (sur la mesure)
  // Transition : LE moment d'appliquer une DPR en attente — jamais en plein
  // 'playing', où redimensionner le canvas serait lui-même un micro-freeze.
  if (state !== 'playing' && qPending) { qPending = false; resize(); }
}

/** &build=max (R3a/R3b) : LE build fini du banc — modules lv5 cristallisés
 *  (posé par startOrRestart) + n cartes de comportement au sort. */
function applyBuildCards(n) {
  for (let k = 0; k < n; k++) {
    const picks = rollDraft((id) => ownedCards.get(id) ?? 0, 3, curShipId()); // X16a : rollDraft(tenues, n, vaisseau) — les cartes de SON vaisseau
    if (!picks.length) break; // pool épuisé : le banc s'arrête là
    const p = picks[(Math.random() * picks.length) | 0]; // le hasard du run réel
    const lvl = RAR_LVL[p.rar] ?? 1;                     // X16a : la rareté TIRÉE est le niveau tenu
    ownedCards.set(p.card.id, lvl);
    lastCardId = p.card.id; // X7d : le filet NAN nomme LA carte responsable
    p.card.apply(G, lvl);
    if (cardStats.resoSyn) recalcReso(); // X6c RÉSONANCE : idem au banc
  }
}

/** Lance (ou relance) une partie : reset complet + bonus permanents du hangar. */
function startOrRestart() {
  // X11b : 'saut' (le bouton REPRENDRE LA COURSE du récap) ET 'playing'
  // (le saut silencieux __doSaut / auto-saut du banc) DOIVENT passer — sinon
  // le saut ne relançait jamais la course (mesuré : « RUN 2 à vague 141 »).
  if (state !== 'title' && state !== 'gameover' && state !== 'saut'
      && state !== 'playing') return;
  playBtn.blur(); // sinon Espace redéclencherait le bouton focalisé
  if (arbAnnonceEl) arbAnnonceEl.classList.add('hidden'); // ARB2b §4 : l'annonce « Nouveau… » MEURT À LANCÉ — elle ne survit PAS jusqu'au GAME OVER
  score = 0;
  lootFill = 0;       // la jauge de loot repart à vide (R2.2)
  capsThisWave = capsSum = wavesCounted = 0; // T1 : stats de loot par vague
  capsLog.length = 0;     // U3 : la trace meurt avec la partie
  killsThisWave = 0; firstCapKept = false; // U2 : promesse « vague 1 » rechargeée
  swarm.lootExpected = 30;
  resetDmgRing();     // T2 : l'anneau de DPS est vierge
  runClock = bossSpawnT = 0; // T4 : chrono du prochain boss
  dbReset();               // DB1 : NOUVELLE run — détail vierge + clé_partie unique
  bossSeen = false;
  bossLastTtk = 0;
  colosseSeen = false;   // X7c : le chrono du mini-boss meurt avec la partie
  colosseSpawnT = 0;
  colosseLastTtk = 0;
  colosseTtkLog.length = 0; // X22 : le journal des TTK de station repart vierge
  colosseT = 0;              // X2d : plus de bannière suspendue entre les runs
  codexQueue.length = 0;     // X2d : la file du CODEX ne traîne pas entre les runs
  codexCur = null; codexT = 0;
  codexRewardMsg = null;     // X6b : le message « PATRON COMPLET » meurt avec la run
  for (const k in codexKillRun) codexKillRun[k] = 0; // X6b : les compteurs repartent à zéro
  runKills = 0;                  // T1c : le compteur de kills de la run repart avec elle
  for (const k in codexCardRun) codexCardRun[k] = false;
  for (const k in codexBossRun) codexBossRun[k] = false;
  drainBullets(bullets); // retours AU POOL : un nouveau run ne ré-alloue rien
  drainBullets(ebullets);
  drainOrbes();          // X10a : l'arène des orbes est VIERGE (annonces comprises)
  bLineLives = 0; bShl = 0; bOrbeRet = 0; bOrbeRec = 0; // X10a/X16b : les compteurs du banc repartent
  if (detHits > bhmMax) bhmMax = detHits; // X16c : la dernière détonation se replie…
  if (detDist > bdmMax) bdmMax = detDist;
  dmgAct = 0; dmgPas = 0; detId = 0; detHits = 0; detDist = 0; bhmMax = 0; bdmMax = 0; contactDets = 0; // …et la sonde X16c repart NUVE
  bBossHit = 0; bBossFace = 0;
  powerups.length = 0;
  particles.clear();
  for (const p of popups) popPool.push(p); // les popups vivantes retournent au pool
  popups.length = 0;
  shake = hitT = rampT = hitCd = comboT = killWin = 0;
  combo = recentKills = killsSfx = killsF = 0;
  streak = 0;         // X7a : la série de kills meurt avec la partie
  cycleN = 1; sautsRun = 0; CYCLE_SCALE.mul = 1; // SAUT2a : NOUVELLE partie — le cycle et ses bonus repartent À NU
  singuRun = { n: {} }; lifeCapB = 0;       // SAUT2b : les SINGULARITÉS repartent À ZÉRO avec la partie
  singuWaveSeen = -1; singuCoeurW = true; singuUltRe = -1; trT = TR_EVERY; trOn = 0; bhBiteT = 0; // …et leurs horloges
  chainN = 0; chainWinT = sweepT = waveRecT = sweepSlowT = 0; // PW1 : le compteur de mêlée, l'onde et le récap repartent NUFS
  waveBestStreak = 0; waveDmgBest = 0; // PW1 §4 : les compteurs du récap aussi
  bossHalf = false;   // X7a : le « BOSS — 50 % » se redéclenchera au prochain boss
  annQueue.length = 0; annCur = null; annT = 0; // X7a : plus d'annonce suspendue
  cvAtRun = cvMade;    // photo du compteur canvas : le delta F3 part de zéro ici
  if (BENCH) { benchT = 0; bMaxEn = bMaxSh = bMaxPa = bMaxOr = 0; benchDone = false; waveSeenNo = 0; waveStuckWave = 0; stuckT = 0; window.__stuckLog.length = 0; for (const k in benchWaveLog) delete benchWaveLog[k]; for (const k in x23Stats) delete x23Stats[k]; x23NoT = 0; x23EnSum = 0; x23Span = 0; x23LastBt = -1; }
  cardChoices = 0;     // S1 : les CHOIX faits meurent avec la partie
  relances = 1; banniesRestants = 1; bannies.clear(); grazeN = 0; echoTwinN = 0; grazeLblT = 0; // F1 : relances, bannissements et frôlements repartent NU · G2 : les JUMEAUX aussi
  evtVague = null; lastEvtId = ''; evRN = 0; prime = null; primePend = 0; primeCardPend = false; // F2 : les vagues événements repartENT NUVELLES
  swarm.evtHp = 1; swarm.evtSpd = 1; swarm.evtEssaim = false; swarm.evtSur = false; // …et les règles de spawn avec elles
  upgOffered = true;   // rien à proposer avant la vague 1
  breathT = 0; swarm.breath = false; // X9d : plus de respiration entre les runs
  bomReset();                           // X16g : l'artillerie anti-immobilité repart de zéro
  bossFails = 0; floorsReached = 0;     // X9a : chronos ratés et étages — vierges
  bossFailWave = 0; bossFailN = 0;      // X16c-bis : …et le FILET du boss manquant
  runRevived = false;                   // X11c : le SECOND SOUFFLE se recharge à chaque run
  runSeconde = false; tropheeN = 0;     // ARB3 : SECONDE CHANCE et TROPHÉE DE CHASSE repartent NU
  vol8T = 0; perce5N = 0; trailT = 0; raidFormT = 0; // ARB3 : les horloges des rangs III repartent À ZÉRO
  retroT = 0; cometeT = 0;         // ARB4 : idem pour l'EFFET RÉTRO et la COMÈTE
  resetAtelier();                       // X9a : l'ATELIER meurt avec la run (prestige en X9b)
                                        // X10c : …il emporte HÉROS, COMPÉTENCES et ÉQUIPEMENT
  raidCharge = 0; raidStocked = false; raidSeen = totalDamage(); raidPend = 0; raidAnnT = 0; // X23 : la jauge d'appel repart À ZÉRO (REV-B : idem la charge STOCKÉE du Double Appel)
  dflJ = 0; dflT = 0; dflIdleT = DEF_IDLE_S; ship.dfl = false; musicDefl(false); // PW2 : la Déferlante MEURT avec la partie (jauge vierge, musique au niveau)
  clearShipFx(); runEffets.length = 0; fxBalAnn = false; fxBalArmAnn = false; // BAL-B : effets pénalisants, annonces et journal d'EFFETS repartent NUFS
  window.__bossLog.length = 0; // X24 : le journal des boss meurt avec la partie
  raidHintN = 0; raidHintT = 0;               // X23c : le rappel « DOUBLE-CLIC » se recompte (≤ 3 fois)
  // X24 : L'ÉTAT DES ULTIMES repart NU au lancement de la partie — et le bouton
  // HUD prend LE NOM ET LA COULEUR de l'ultime DU VAISSEAU choisi.
  ultiForce = null; ultiPlan = 'fleche'; ultiKind = 'fleche';
  ultiDone = false; ultBombed = false; ultNovaPaid = 0; ultCatchN = 0; // X28 : les rattrapages de la run MEURENT avec elle
  for (let d = 0; d < ULTI_N_MAX; d++) { ultDA[d] = 0; ultDT[d] = null; } // C1 : les slots de la NUÉE DENSE aussi
  ultiHudLabel();
  if (raidHintEl) raidHintEl.style.opacity = '0';
  raidOn = false; raidTime = 0; raidPlanned = false; raidEntry = -1;
  raidBudget = 0; raidCalls = 0; raidDmg = 0; raidShots = 0; ultBossPot = 0; // …et le grand coup / les compteurs de mesure (E1 : les TIRS aussi)
  beamT = 0; cloneCool = 0; lastManaPct = -1; // X10c : le rayon, le double et la jauge repartent NU
  sectorN = -1; sectorT = 0; // X5b : la bannière du secteur 1 se redéclenchera
  runLifeMax = 0;            // U2 §b : les crans de COQUE repartent du NET
  bossesKilled = 0; noyauxPaidW = 0; noyauxPaidB = 0; // X6a : les ◆ de la run repartent à zéro
  bossSfN = 0; noyauxPaidS = 0; bossFlawless = true;  // X13c : « SANS FAUTE » aussi
  sigSeenN = 0;                                        // …et le compteur de signatures
  resetCardRun();      // R3b : bus, cartes et évolutions repartent à zéro

  // ARB1 (v0.47.0) — L'ARBRE DU VAISSEAU EST LE SEUL ARBRE DE LA RUN : l'arbre
  // ✧ global a été VIDÉ par la migration (x6.tree = {}) → treeApply() replace
  // l'AGRÉGAT (treeFx) DE NEUTRE, puis les clés posées par arbre DU vaisseau
  // l'ÉCRASENT (dmg/crit/goldM/ailF/bossM/killC/vieB/shield0 — shield0 est lu
  // PLUS BAS, au lancement). Les multiplicateurs nav* et fx.mfx vivent DANS le
  // loadout (computeLoadout reçoit fxNav plus bas). En banc, `&navarbre=…` force
  // l'arbre en mémoire (NAVARBRE_FORCE).
  const navId = curShip().id;
  if (SPE_FORCE) x6.navSpe[navId] = SPE_FORCE; // ARB3 : `&spe=<id>` ÉQUIPE la spécialité FORCÉE (banc)
  runSpe = x6.navSpe[navId] ?? ''; // ARB6 : LA spécialité de la RUN — lue par player.js (ship.spe) et les ticks ci-dessous
  const fxNav = arbreFx(navId, NAVARBRE_FORCE ?? (x6.navArbre[navId] ?? {}));
  // ARB3 MIMÉTISME (Caméléon III) : au HASARD de la partie, le bonus DE RANG II
  // d'UNE AUTRE branche est pris AUSSI — figé ICI (l'arbre de la run ne bouge
  // plus), AVANT la copie dans treeFx et le computeLoadout.
  let mimeteNom = '';
  if (fxNav.k_mimete) {
    const bs = branchesDe(navId).filter((b) => b.id !== 'cameleon');
    if (bs.length) {
      const br = bs[Math.floor(Math.random() * bs.length)];
      mimeteNom = br.nom;
      br.rangs[1].apply(fxNav, 2); // le rang II de la branche TIRÉE AU HASARD
    }
  }
  treeApply();
  for (const k of ['dmg', 'cad', 'crit', 'bossM', 'critD', 'ailF', 'killC', 'shield0', 'revL', 'vieB'])
    if (k in fxNav) treeFx[k] = fxNav[k]; // O1 : goldM SORT de la liste (AVARICE ✧ le porte désormais) · critD ENTRE (CHANCE II)
  for (const k in treeFx) if (k.startsWith('k_')) delete treeFx[k]; // ARB5 : les DRAPEAUX de la run PRÉCÉDENTE meurent ICI — chaque partie ne porte que LES SIENS
  for (const k in fxNav) if (k.startsWith('k_')) treeFx[k] = fxNav[k]; // ARB3 : les DRAPEAUX des rangs III suivent dans treeFx (lus en combat)
  cardStats.critM = Math.max(CRIT_DMG, treeFx.critD || 0); // O1 CHANCE II — LE multiplicateur critique suit l'arbre (fixe après resetCardRun)
  if (mimeteNom) spawnPickLabel(`MIMÉTISME : ${mimeteNom}`, '#8fa3c7', ship.x, ship.y - 60); // ARB3 : LE retour visuel du tirage

  // ARB1c : le HANGAR est MORT — metaMods n'est plus lu. NEUTRE intégral :
  // vies 0 · vitesse ×1 · cadence ×1 · boucliers 0 · drops 0 · combo +0 s.
  const m = { lives: 0, speedMul: 1, fireRate: 1, shieldBonus: 0, dropBonus: 0, comboWindow: 0 };
  dropBonus = m.dropBonus + treeFx.dropB; // …qui se lisent ici, au lancement · X11c : CHASSE (arbre ✧)
  comboWindow = COMBO_WINDOW + m.comboWindow;

  // X9b — LES ARTEFACTS ◆ FUSIONNENT DANS RUN_ART, UNE FOIS ICI (jamais en
  // combat) : LAME (dégâts), FORGE (or — lu au kill), MATRICE HEX (ultime —
  // lue par pouvoirMul à CHAQUE appel), SABLIER (chrono — lu au spawn du
  // boss), CARTE STELLAIRE (vague de départ — plus bas) et NOYAU D'ORBE
  // (bouclier).
  computeRunArt(x6);

  ship.reset();                   // X14a2 : les châssis de la FLOTTE sont MORTS —
                                  // le modèle ORBiteur (l'équilibré) est LA BASE ;
                                  // les DIFFÉRENCES des six vaisseaux viennent de la
                                  // table VAISSEAUX (canon, geste, setHit plus bas).
  // X23 : MODULES PERMANENTS — un run DÉMARRE déjà avec des modules GARDÉS
  // (plus de modTime/crystalNeed : l'horloge et le compteur sont MORTS).
  ship.upSpeed *= m.speedMul; // MOTEUR : vitesse de départ gonflée
  ship.upFire *= m.fireRate;  // CANON : cadence de départ gonflée
  ship.magnet = MAGNET_BASE;  // X9d : l'AIMANT DE BASE (70 px — Vampire Survivors) ; la capsule AIMANT s'y AJOUTE
  if (m.shieldBonus > 0) {    // BOUCLIER du hangar : X16b — des boucliers AU
    ship.boucliers = Math.min(BOUCLIERS_MAX, m.shieldBonus); // DÉPART (plus d'arc long)
  }
  if (RUN_ART.shieldUnits > 0) // X9b NOYAU D'ORBE : +1 bouclier tous les 5
    ship.boucliers = Math.min(BOUCLIERS_MAX, ship.boucliers + RUN_ART.shieldUnits); // niveaux
  if (treeFx.shield0 > 0)     // X16b : le nœud ✧ donne +1 bouclier AU DÉPART
    ship.boucliers = Math.min(BOUCLIERS_MAX, ship.boucliers + treeFx.shield0);

  // X14a2 : LE VAISSEAU — sa forme (hull), SON canon/geste/PORTÉE et SES bonus
  // de maîtrise FUSIONNÉS dans la table mfx. La transformation X4c par patrons
  // se GREFFE DESSUS (syncPatronGear plus bas — dont sa teinte caméléon).
  const v = curShip();
  ship.hull = v.id;                    // la forme de base en jeu (player.draw)
  ship.gun = v.gun;                    // SON CANON — data-driven (table VAISSEAUX)
  ship.gunCol = hullColor(v, '');      // …sa COULEUR (règle d'or 2 — FLÈCHE : blanc nacré)
  ship.gunRange = v.range ?? 0;        // …sa PORTÉE de rafale (BÉLIER : la salve s'y éteint)
  ship.hullTint = '';                  // …sa teinte caméléon (syncPatronGear la pose)
  runEvo = null;                       // S3 : les évolutions meurent avec la run —
  ship.evo = ''; CRYO_HOOK.mul = 1;    // …LE CANON DE BASE REPREND SON SIÈGE
  evoShowT = 0; setEvoGain('');        // X16i : mise en scène OFF + le_gain au plancher
  ship.evoBoost = 1;                   // X16i : le renfort des cartes d'origine meurt
  ship.setHit(v.hitMul ?? 1);          // sa boîte de collision (table — défaut ×1)
  const lvl = BENCH ? (MAST_FORCE > 0 ? MAST_FORCE : MASTERY_MAX) // banc : la MAÎTRISE AU MAX (mesure stable) — `&mast=N` la force
    : mastState(x6.mastery[v.id]).lvl; // X14a3 : la MAÎTRISE reste AFFICHÉE (liseré @5 / aura @10 — ship.mastLvl)
  // ARB1 (v0.47.0) : computeLoadout reçoit le fx de l'ARBRE DU VAISSEAU (fxNav,
  // posé au lancement — plus haut dans cette fonction) : la MAÎTRISE ne l'alimente PLUS.
  const L = computeLoadout(v.id, fxNav); // modificateurs + mfx — alloué ICI, jamais en combat
  if (runSpe === 'predateur') L.mfx.markMul = 3; // ARB6 PRÉDATEUR : la CIBLE UNIQUE prend ×3 (conception)
  ship.upDmg *= L.dmg;                 // dégâts de la classe (+ maîtrises)
  ship.upDmg *= RUN_ART.dmg;           // X9b LAME ANCIENNE : ×1,1 PAR NIVEAU —
                                       // multiplicatif sur TOUT (upDmg alimente chaque tir)
  ship.upFire *= L.fire;               // …et sa cadence (FLÈCHE rapide, BLOC lent)
  if (L.speed) ship.upSpeed *= L.speed;
  if (L.upGraze > 1) ship.upGraze = L.upGraze; // G2 : VITESSE (FLÈCHE) / ÉLAN (BÉLIER) — la zone de FRÔLEMENT des rangs I/II · ABSOLU (recard sûr) et capturé par cardBase CI-DESSOUS
  ship.arcHalf = L.arcHalf;            // le déflecteur PROPRE (ORBE ±45°, BÉLIER ±40°)
  ship.retMul = L.retMul;              // la morsure de ses renvois (ORBE ×2)
  ship.ailMul = L.ailMul;              // dégâts des ailiers (RUCHE ×1,5)
  ship.actCdMul = L.actCdMul;          // la recharge de son actif (maîtrise)
  ship.mfx = L.mfx;                    // la table FIXE lue en combat
  // ARB7 FORTERESSE (spécialité BÉLIER) : l'AURA DE COQUE EST DOUBLE (+2 vies
  // plus bas — le plafond suit) et le vaisseau vaut DEUX FOIS MOINS LENT.
  if (runSpe === 'forteresse') { ship.mfx.auraR *= 2; ship.upSpeed *= 0.5; }
  ship.actT = 0;                       // …et ses horloges de geste repartent NUES
  ship.actCd = 0;
  ship.mastLvl = lvl;                  // X14a3 : la MAÎTRISE de CE run — le liseré
                                       // doré (@5) et l'aura (@10) se portent
  ship.railT = 0;                      // …les rails du TRAQUEUR se refrassent
  ship.obusN = 0;                      // …les gemmes du DÉMOLISSEUR s'éteignent
  ship.dash.on = false;                // la CHARGE est rangée
  actCd = 0;                           // …de même la recharge globale du geste
  ship.surge = 0;                      // X14a2 : surrégime, CIBLE et pistons NUS
  ship.spe = runSpe;                   // ARB6 : player.js LIT SA spécialité (shoot/draw)
  if (runSpe === 'colonie') {          // ARB7 COLONIE (spécialité PORTE-ESSAIM) : LA RUCHE
    const q0 = ship.drT[0] ?? (ship.drT[0] = { x: 0, y: 0, a: 0, cool: 0, t: 0 });
    while (ship.drT.length < 30) ship.drT.push({ x: q0.x, y: q0.y, a: 0, cool: 0, t: 0 });
    for (let i = 6; i < ship.drT.length; i++) { // LES PONDS ≥ 6 naissent NUETS — la
      const q = ship.drT[i]; q.x = 0; q.y = 0; q.a = 0; q.cool = 0.3 + i * 0.1; q.t = 0;
    }                                  // partie précédente ne survit PAS (reset ne fait que 6)
  }
  ship.gfab = 0; ship.ghx = 0; ship.ghy = 0; // ARB6 : le fantôme naît MUET
  asStk = 0; asT = 0; predK = 0; srChg = 0; srLatch = 0; // ARB6 : les horloges des spécialités repartENT NUES
  galvStk = 0; galvT = 0; lastShipPX = -1; lastShipPY = -1; DROPS.lifeMul = 1; // C2 : GALVANISÉ, la traînée et la DURÉE BUTIN repartent NU
  flipBall = null; flipT = -1;         // ARB6 FLIPPER : la bille de la run PRÉCÉDENTE est morte · ARB6b : SON DEUIL aussi — la NEVEU naît AU DÉPART (flipBallEnsure)
  ghHead = -1; ghN = 0;                // ARB6 PILOTE FANTÔME : l'anneau des positions est VIDE
  ship.marked = null;
  ordTgt = null;                       // ARB5 : la cible d'ORDRE DE MISSION meurt avec la run
  ship.armT = 0;
  // X18c : ship.orbit et ses satellites sont MORTS — les DRONES du
  // PORTE-ESSAIM vivent dans dronesTick (c'est son arme, ils restent).
  // S4 RUCHE : l'APPEL est PRÊT dès la vague 1 — l'escadrille vole ENTIÈRE
  // (plus de héros à engager) ; la jauge naît PLEINE pour les vaisseaux qui
  // offraient des ailiers gratuits (L.ailerB > 0).
  if (L.ailerB > 0) raidCharge = Math.max(raidCharge, 1);

  // X9d — LA BASE DES CHAMPS SHIP MUTÉS PAR LES CARTES (GÉOMÉTRIE, FRÉNÉSIE,
  // GLAS, CANON DE VERRE, DOUBLE CRISTAL) : le snapshot d'ICI sert au recalcul
  // TOTAL (recardAll) quand une carte est REMPLACÉE. Les bonus du hangar et du
  // vaisseau sont DÉJÀ dedans — seules les CARTES repartent de zéro.
  cardBase = { upFire: ship.upFire, upDmg: ship.upDmg, upGraze: ship.upGraze,
    glass: ship.glass }; // X16b : plus d'arcBonus — les boucliers ne se recardent pas · X23 : plus de crystalNeed (modules permanents)
  // S1 — la BASE des champs mutés par les CARTES-PORTES (PROPULSION, AIMANT,
  // TRANCHEE) : recardAll les REPOSE depuis ici — mutations ABSOLUES (école X9d).
  cardBase.upSpeed = ship.upSpeed; cardBase.magnet = ship.magnet; cardBase.upPierce = ship.upPierce || 0;
  // SAUT2a — +50 % DE DÉGÂTS AUTOMATIQUES PAR SAUT (sautsRun — remis à 0 en
  // nouvelle partie) : la BASE cardBase reste SANS ce bonus — recardAll le
  // REJOUE À LA FIN (mutations absolues, école X9d).
  if (sautsRun > 0) ship.upDmg *= 1.5 ** sautsRun;

  const lifeCap = runSpe === 'forteresse' ? MAX_LIVES + 2 : runSpe === 'kamikaze' ? MAX_LIVES + 3 : MAX_LIVES; // ARB7 FORTERESSE (+2) / KAMIKAZE (+3) : LEUR plafond SUIT la spécialité
  lives = Math.max(1, Math.min(lifeCap, ship.livesAtStart + m.lives + (v.lives ?? 0) + (fxNav.vieB ?? 0) - (RUN_HEAT.verre ? 1 : 0))); // COQUE + ORBE/VORTEX − VERRE + ARB1 (la VIE bonus de l'arbre — jamais 0)
  if (PDV) { shipHpMax = PDV_BY_HULL[ship.hull] ?? 8; shipHp = shipHpMax; pvHitDelay = 0; pvFlashT = 0; if (boxPv) boxPv.classList.remove('hidden'); } // ?pdv : la barre de PV naît pleine, profil par coque
  if (ESSAI_KIND) { lifeCapB += 4; lives = Math.max(lives, MAX_LIVES + lifeCapB); essaiT = 0; } // ESS1 : confort d'essai — 9 vies AU DÉPART (le plafond des +1 VIE suit)
  pauseHeatEl.textContent = heatPts > 0 ? `🔥 ${heatPts}` : ''; // X15a : la chaleur vit DANS LA PAUSE
  pauseHeatEl.classList.toggle('off', heatPts === 0);
  buildDirty = true;       // W2 : build NU au lancement — le calcul repart à 1
  if (BUILD_MAX) { // le build fini : modules AU MAXIMUM cristallisés (S1 : 7/5)
    for (const id in ship.mods) { ship.mods[id].lvl = MODULES[id].max; ship.mods[id].perma = true; } // la pointe
    applyBuildCards(10); // …et 10 cartes de comportement (R3b : tables CARDS)
    if (!ownedCards.has('stase')) { // X10a→X16c : STASE GARANTI au build du banc —
      const rc = CARDS.find((k) => k.id === 'stase'); // l'ancien RECUL GARANTI ; la
      if (rc) { ownedCards.set('stase', 1); rc.apply(G, 1); } // fige une base de Mesure stable entre les phases
    }
  }
  if (BENCH_IDLE) { // X16g — LA SONDE « PILOTE IMMOBILE » : TRIPLE au plafond
    const m = ship.mods.triple;        // (niveau 3) DÈS LE DÉPART — le jeu teste
    m.lvl = Math.min(MODULES.triple.max, 3); // LE MAX qu'un vrai joueur pourrait
    m.perma = true;                    // avoir : l'éventail le plus SERRÉ possible
  }
  if (CARDS_ONE) { // V2 : LA CARTE UNIQUE du banc de mesure (&cards=ID&stacks=N)
    const c = CARDS.find((k) => k.id === CARDS_ONE);
    if (c) { // X16a : `stacks` = le NIVEAU DE RARETÉ (1..3) — plus de piles
      const lvl = Math.max(1, Math.min(3, (CARDS_STACKS | 0) || 1));
      ownedCards.set(c.id, lvl);
      lastCardId = c.id; // X7d : idem au banc de mesure
      c.apply(G, lvl);
      noteCardTake(c); // S3c : le don initial du banc EST un pick — IL COMPTE pour l'évolution
    }
  }
  // X14e — LA SOURCE DE PROGRESSION FORCÉE (`&src=<id>`) : POSÉE APRÈS tout le
  // lancement (maîtrise, cartes, patrons) — une VALEUR FIXE par source, jamais
  // sauvegardée. tools/mult-check.cjs mesure le DPS AVANT/APRÈS de CHAQUE ligne.
  if (SRC_FORCE) applySrcForce(SRC_FORCE);
  syncPatronGear(false); // X4c : greffes du build NU (ou MAX du banc) — sans fête
  // X16d — `&evo=<nom>` : le banc FORCE une évolution (mesure des DEUX côtés :
  // le tir de base ET son évolution — même vaisseau, même build).
  if (EVO_FORCE) { const ev = EVOLUTIONS.find((e) => e.id === EVO_FORCE); if (ev) takeEvolution(ev, true); }
  // X9b CARTE STELLAIRE : la run COMMENCE à la vague (niveau ×2) — le début
  // facile se saute. Au banc, la vague forcée (wave=N) garde la priorité tant
  // qu'AUCUN saut n'a eu lieu ; après un saut, la CARTE STELLAIRE s'applique.
  ereReset(); // D1 : LA DA REPART DE ZÉRO — pools cuits périmés (rendu néon), décor, onKey et habillage remis à l'état de chargement
  swarm.start(ESSAI_KIND ? ESSAI_WAVE[ESSAI_KIND] // ESS1 : la partie d'essai JOUE DIRECTEMENT la vague du boss
    : BENCH ? Math.max(BENCH_WAVE0, runJumps > 0 || PRESTIGE_N > 0 ? RUN_ART.startWave : BENCH_WAVE0) : RUN_ART.startWave);
  // O1 — LE DÉPART RAPIDE APRÈS SAUT : la vague DE FORGE suit max(vague de
  // départ, jumpHsWave posé par commitSaut) — l'or qui payait ce départ est
  // MORT (les ✧ ont pris sa place — TURBO SAUT). PUIS la table FORGE_PAR_VAGUE
  // est POSÉE à cette vague (avant le secteur/décor : ils suivent LA VAGUE).
  if (jumpHsWave > 0) { swarm.wave = Math.max(swarm.wave, jumpHsWave); jumpHsWave = 0; }
  applyForge(swarm.wave);
  ereSetSector(sectorOf(swarm.wave)); // X20 : LE SECTEUR de la vague DE DÉPART est transmis AUSSI (le décor suit)
  ereOnWave(swarm.wave); // X18b : la d de la vague DE DÉPART est demandée tout de suite (le spawn announces dans 1,5 s — les images cuisent entre-temps)
  uiInstantNext = true; // D1 : le passage au néon de départ est IMMÉDIAT — PAS de transition d'ère
  syncUiEra(); // U1 : l'interface naît DÉJÀ dans l'ère de la vague de départ
  if (BENCH_STAND) standInit(); // X14d : LE STAND — build FIXE + mannequins, zéro vague
  setState('playing');
  hideOverlay();
  if (essaiBannerEl) { // ESS1 : le BANDEAU « ESSAI — <BOSS> » vit en haut du terrain…
    essaiBannerEl.style.opacity = ESSAI_KIND ? '1' : '0'; // …et MEURT à toute autre relance
    if (ESSAI_KIND) essaiBannerEl.textContent = `ESSAI — ${(BOSS_TYPES[ESSAI_KIND] ?? {}).label ?? ESSAI_KIND.toUpperCase()}`;
  }
  // HUD5 — UN RECALCUL TARDIF DES RECTANGLES : au lancement le DOM n'est pas
  // encore stabilisé (polices web, peaux d'ère, décalage sous la bande du boss)
  // — 500 ms après le départ, les 4 cases sont MESURÉES pour de bon.
  setTimeout(measureHudRects, 500);
}

/** X14d — LE STAND DE TIR (tools/stand.cjs) : le BUILD est POSÉ À LA MAIN
 *  (cristallisé — rien n'expire, aucun draft), les MANNEQUINS naissent À LA
 *  MAIN (makeEnemy + push : ni rareté, ni affixe, ni PV de vague) et occupent
 *  l'écran — le cooldown de vague n'a plus de porte, la horde ne naît JAMAIS.
 *  `px`/`py` gardent leur place : standTick les REPOSE chaque frame (la ruée
 *  du Bélier et le RECUL ne déplacent pas la mesure). */
function standInit() {
  const B = STAND_BUILDS[STAND_BUILD];
  for (const id of MODULE_ORDER) { // le build FIXE — cristallisé : rien n'expire
    const m = ship.mods[id];
    m.lvl = B[id] ?? 0; m.perma = m.lvl > 0; // X23 : plus de time/cnt — le niveau ne descend jamais
  }
  buildDirty = true; syncPatronGear(false); // les greffes du vaisseau suivent le build
  ship.x = W / 2; ship.y = STAND_Y;         // figé DÈS ICI (standTick le tient)
  standTd0 = -1; standRes = null;
  window.__standResult = null;
  window.__ship = ship; window.__swarm = swarm; // LUS PAR LA SONDE DES BORDS (§3)
  const mk = (type, x, y) => {
    const e = makeEnemy(type, x, y); // le pool a tout réécrit (init) — champ par champ
    e.px = x; e.py = y;             // sa place — reposée chaque frame par standTick
    swarm.enemies.push(e);
  };
  if (STAND_CIBLE === 'single') {
    mk('manneau', W / 2, STAND_Y - 300);           // UN gros mannequin au centre
  } else {
    // 12 PETITS en 2 rangées de 6, à 250-320 px — la 2ᵉ rangée EST DÉCALÉE
    // d'un demi-pas (ruche) : UN pilier se pose AU CENTRE, donc même la salve
    // D'UN plomb (Flèche nu) a une cible atteignable sans bouger.
    const s = (W - 180) / 5; // l'écart entre deux piliers — la rangée décalée
                             // tient toute dans [40, W−40] (la marge des bords)
    for (let r = 0; r < 2; r++)                    // rangée 0 : ±(0,5·pas) …
      for (let c = 0; c < 6; c++)
        mk('manneauS', W / 2 + (c - 2.5) * s + (r ? s / 2 : 0), STAND_Y - (250 + r * 70)); // …rangée 1 : le CENTRE compris
  }
}

/** X6a : LES ✧ ÉTOILES — 1 par vague ATTEINTE + 10 par boss TUE (+30 à la
 *  VICTOIRE), ×(1 + 20 % par point de chaleur). Versés en fin de run ; la
 *  paye est SUIVIE (victoire puis MODE INFINI : seuls les paliers suivants
 *  paient). Au banc, le disque reste VIERGE (convention A-bis).
 *  S5 : c'est LA monnaie — le grossist du saut est relicGain(). */
function payNoyaux(winBonus = 0) {
  noyauxPaidW = swarm.wave;
  noyauxPaidB = bossesKilled;
  noyauxPaidS = bossSfN; // X13c : les ✧ « SANS FAUTE » suivent la même paye
  lastNoyaux = payAmount(winBonus);
  earnEtoiles(lastNoyaux); // S5 : la bourse + le compte À VIE (x6.noyTot)
  return lastNoyaux;
}

/** X12a — LA PAYE ORDINAIRE, CALCULÉE SANS RIEN PAYER : le même nombre que
 *  payNoyaux en versera — lu par sautPlan pour PRÉVISER le récap du saut. */
function payAmount(winBonus = 0) {
  const dw = Math.max(0, swarm.wave - noyauxPaidW);
  const db = bossesKilled - noyauxPaidB;
  const ds = bossSfN - noyauxPaidS; // X13c : +1 ◆ par boss tombé SANS FAUTE
  // X13e CHALEUR « COULOIR » : les couloirs de feu serrent l'aire… et le SAUT
  // QUANTIQUE paie cette serrure — +30 % de ◆ PAR-DESSUS la chaleur.
  return Math.round((dw + 10 * db + ds + winBonus) * (1 + HEAT_PER_PT * heatPts) * (RUN_HEAT.couloir ? 1.3 : 1));
}

// ——— X9b : LE SAUT QUANTIQUE (le PRESTIGE façon TAP TITANS) ————————————————
// Dès la vague SAUT_WAVE, « ⟲ SAUT QUANTIQUE » (HUD + panneau droit) termine
// la run VOLONTAIREMENT : vague 1, or et atelier À ZÉRO — mais des ✧ ÉTOILES
// tombent, formule FIXE (vague max − 20)^1,6 × bonus du LIVRE DES ÉTOILES.
// MOURIR ne paie que DEATH_SHARE : le saut d'avance est la vraie récompense.

/** Le gain de reliques DE LA RUN COURANTE (50 % si `dead` — la mort rationne).
 *  X11c : le nœud PROSPÉRITÉ (arbre ✧) le grossit — le chaos paie les sauts. */
function sautGainFor(dead) {
  return Math.round(relicGain(swarm.wave, RUN_ART.rel) * treeFx.relicM * (dead ? DEATH_SHARE : 1));
}

/** X11b-bis : DÉPENSE des ✧ À ORDRE FIXE — fini la dilution. La LAME
 *  (dégâts) d'ABORD, puis le SABLIER (chrono des boss), puis le LIVRE DES
 *  ÉTOILES (les ✧ futurs) — et LE RESTE en round-robin (le plus petit upgrade
 *  dépensé possible, à tour de rôle). Boucle bornée par la bourse + un garde
 *  (256 achats). S5 : les ACHATS sont des NŒUDS RELIQUES de l'arbre (TREE.lv). */
function autoSpendRelics() {
  const PRIO = ['lame', 'sablier', 'livre']; // L'ORDRE DU PRESTIGE : dégâts → temps → avenir
  const buy = (a) => { TREE.pts -= artCost(a, treeLvl(a.id)); x6.pts = TREE.pts;
    TREE.lv[a.id] = treeLvl(a.id) + 1; x6.tree = TREE.lv; saveX6(x6); };
  for (let guard = 0; guard < 256; guard++) {
    let bought = false;
    for (const id of PRIO) {                 // 1. LA priorité — tant qu'elle est payable
      const a = ARTEFACTS.find((k) => k.id === id);
      if (artCost(a, treeLvl(id)) <= TREE.pts) { buy(a); bought = true; break; }
    }
    if (bought) continue;
    // 2. le RESTE : round-robin — la plus PETITE upgradedépensée possible.
    let bestI = -1, bestC = Infinity;
    for (let i = 0; i < ARTEFACTS.length; i++) {
      const c = artCost(ARTEFACTS[i], treeLvl(ARTEFACTS[i].id));
      if (c < bestC) { bestC = c; bestI = i; }
    }
    if (bestI < 0 || bestC > TREE.pts) return; // plus rien d'achetable : c'est PAYÉ
    buy(ARTEFACTS[bestI]);
  }
}

/** X12a — L'APERÇU FROID DU SAUT : LA MÊME recette que commitSaut (le gain de
 *  la course, « ×A » abandonné, « ×B » EXACT avec le gain — base à vie + LAME
 *  dépensée, et l'OR DE DÉPART RAPIDE) — sans RIEN payer ni muter. */
function sautPlan() {
  const pow0 = ship.upDmg * ship.atlDmg;     // « ×A » : LE POUVOIR qu'on abandonne
  const gain = sautGainFor(false);           // le SAUT VOLONTAIRE paie TOUT
  const runRelics = gain + payAmount();      // …plus la paye ordinaire de la run
  const powAfter = pow0 * 1.5; // SAUT2a : la partie CONTINUE — le « ×B » du saut EST SON bonus automatique (+50 % de dégâts PAR saut, sursauts compris via sautsRun). L'ancien « ×B » projetait une NOUVELLE run (relicMetaDmg) — mort avec l'ancien saut ; les ✧ du butin patienteront pour l'arbre de la PROCHAINE partie
  return { mw: swarm.wave, gain: runRelics, pow: pow0, powAfter,
    hsW: Math.max(1, Math.round(swarm.wave * JUMP_HEADSTART)) }; // O1 : le départ rapide se lit EN VAGUES de forge (l'or est mort)
}

/** X12a — LE SAUT EFFECTIF : paie les ✧ (× LIVRE), note le record, pose
 *  l'or de départ rapide. `spend` = dépenser les ✧ À ORDRE FIXE (banc/prestige)
 *  — en NŒUDS RELIQUES de l'arbre (S5). */
function commitSaut(spend = PRESTIGE_N > 0) {
  const gain = sautGainFor(false);           // le SAUT VOLONTAIRE paie TOUT

  x6.jumps = (x6.jumps ?? 0) + 1;
  // X11c — ✧ AUX SAUTS : +1 tous les 3 sauts quantiques (le nœud DESTIN du
  // CHAOS en ajoute — le chaos accrédite sa propre branche).
  const want = Math.floor(x6.jumps / 3);
  if (want > (x6.jpt ?? 0)) { grantPts((want - (x6.jpt ?? 0)) * (1 + treeFx.destin)); x6.jpt = want; }
  earnEtoiles(Math.round(gain * (treeFx.hsM ?? 1))); // S5 : la bourse + le compte À VIE · O1 TURBO SAUT ✧ — la clé hsM porte les ✧ du saut (+15 %/niveau)
  // ARB2 §3 — SAUTER EST UNE FIN DE PARTIE (la victoire) : le vaisseau paie SON
  // XP de run comme au game over, et __lastNavGain alimente le bloc « +XP »
  // (déjà ANNONCÉ par l'aperçu de doSaut — les nombres sont les mêmes).
  if (!BENCH) { payRunXp(); saveX6(x6); }
  noteBestWave();                            // le RECORD DE VAGUE se souvient ICI aussi
  runJumps++;
  runNo++;
  if (spend) autoSpendRelics();              // ◆ dépensés À ORDRE FIXE
  jumpHsWave = Math.max(1, Math.round(swarm.wave * JUMP_HEADSTART)); // O1 : le départ rapide de la run 2 se lit EN VAGUES (consommé par startOrRestart)
}

/** LE SAUT — dès la vague SAUT_WAVE, le bouton du HUD/panneau OUVRE L'OFFRE
 *  (l'écran ne paie RIEN : SAUTERpaie, PAS ENCORE rende). `quiet` = le banc
 *  ne montre PAS l'écran : il SAUTE et relance (comportement d'avant X12a). */
function doSaut(quiet = false, forced = false) { // SAUT2a — `forced` : vague 60 du cycle, l'écran SANS « PAS ENCORE »
  if (swarm.wave < SAUT_WAVE || (state !== 'playing' && !quiet)) return false;
  if (quiet) { commitSaut(true); startOrRestart(); return true; } // le banc GARDE son saut-relance (comportement de test)
  // ARB2 §3 — l'écran SAUT (la victoire) ANNONCE le XP de la run : mêmes nombres
  // que commitSaut versera AU SAUTER (l'écriture a lieu là, pas ici — « PAS ENCORE »
  // laisse la course CONTINUER et le game over paiera plus tard).
  { const cid = curShip().id;
    const xpAvant = Number(x6.navXp[cid]) || 0;
    const xpd = xpDePartie(Math.max(1, swarm.wave), bossesKilled | 0, (swarm.stationN ?? 0) | 0); // T1c : MÊME barème que payRunXp
    window.__lastNavGain = { ship: cid, xpAvant, xpApres: xpAvant + xpd.gain,
      nivAvant: niveauDe(xpAvant).niv, nivApres: niveauDe(xpAvant + xpd.gain).niv,
      detail: xpd.detail }; }
  sautForced = forced; // SAUT2a — l'écran OBLIGATOIRE se lit sans refus (« PAS ENCORE » mort)
  play('victory'); // l'accord de fête — L'OFFRE arrive, pas qu'on meurt
  setState('saut');
  showSautScreen(forced);
  return true;
}


let lastDeathRelics = 0; // …les reliques (50 %) de la dernière MORT — lu au game over
let jumpHsWave = 0;      // O1 : la VAGUE de forge du DÉPART RAPIDE de la run suivante (consommée par startOrRestart)

/** X11b-bis : un multiplicateur se LIT — « ×21,1 » (virgule française, une
 *  décimale) ; au-delà de 99, les grands nombres (K/M…) prennent le relais. */
function fmtMul(n) { return n < 99.95 ? (Math.round(n * 10) / 10).toFixed(1).replace('.', ',') : fmt(n); }

/** X22 §4b — LE FORMAT COURT DE LA BARRE DE BOSS : « 376K/443K · 89 s » —
 *  mantisse ENTIÈRE (pas de décimale, pas d'espace avant le suffixe) : le
 *  texte+ténait à 390 px de large (l'ancien « 376,3 K/442,7 K · ⏱ … » était
 *  COUPÉ — le chrono disparaissait de l'ellipsis). */
function fmtBar(n) {
  n = Math.max(0, Math.round(n));
  if (n < 1000) return String(n);
  const u = ['K', 'M', 'Md', 'T']; // mêmes crans que fmt() — sans la décimale
  let v = n, i = -1;
  while (v >= 1000 && i < u.length + 675) { v /= 1000; i++; }
  const suf = i < u.length ? u[i] : String.fromCharCode(97 + (((i - u.length) / 26) | 0)) + String.fromCharCode(97 + (i - u.length) % 26);
  return `${Math.floor(v)}${suf}`;
}

/** T1c — LE BARÈME D'XP EN UN FOYER (les DEUX paiements l'appellent) : 5 XP de
 *  PARTICIPATION pour toute partie terminée (mort OU saut) + vague ×3
 *  + boss ×12 + station ×6 (XP_PAR) + 1 par tranche de 50 ennemis tués
 *  (runKills). Renvoie le gain ET son détail — la ligne de 15 px SOUS la
 *  barre d'XP des écrans de fin (« vagues · boss · kills »).
 *  Exemple du brief : mort vague 3, 40 kills → 5 + 9 = 14 XP. */
function xpDePartie(vague, bossN, stationN) {
  const vagueXp = (vague | 0) * XP_PAR.vague, bossXp = (bossN | 0) * XP_PAR.boss;
  const staXp = (stationN | 0) * XP_PAR.station, killXp = (runKills / 50) | 0;
  const gain = XP_PAR.part + vagueXp + bossXp + staXp + killXp;
  const detail = `+${XP_PAR.part} participation · vagues ×3 (+${vagueXp})`
    + (bossXp ? ` · boss ×12 (+${bossXp})` : '') + (staXp ? ` · station ×6 (+${staXp})` : '')
    + (killXp ? ` · ${runKills} kills (+${killXp})` : '');
  return { gain, detail };
}

/** ARB1/ARB2 — L'XP DE LA RUN SE VERSE PAR VAISSEAU : barème T1c via
 *  xpDePartie (5 de participation + vague ×3 + boss ×12 + station ×6
 *  + 1/50 kills), et LE RECORD de vague avec CE vaisseau ouvre des points
 *  d'arbre (pointsMax). `window.__lastNavGain` reçoit AVANT/APRÈS + le
 *  détail — c'est LUI que lisent les écrans de fin (ARB2 §3). Le disque
 *  reste vierge au banc (l'appelant garde le `!BENCH`). */
function payRunXp() {
  const cid = curShip().id;
  const vague = Math.max(1, swarm.wave);
  const xpd = xpDePartie(vague, bossesKilled | 0, (swarm.stationN ?? 0) | 0);
  const xpAvant = Number(x6.navXp[cid]) || 0;
  x6.navXp[cid] = xpAvant + xpd.gain;
  window.__lastNavGain = { ship: cid, xpAvant, xpApres: x6.navXp[cid],
    nivAvant: niveauDe(xpAvant).niv, nivApres: niveauDe(x6.navXp[cid]).niv,
    detail: xpd.detail };
  x6.navRecord[cid] = Math.max(Number(x6.navRecord[cid]) || 0, vague);
}

/** ARB2 §3 — LE BLOC « <VAISSEAU> — +X XP » DES ÉCRANS DE FIN : la barre d'XP
 *  SE REMPLIT EN 1,2 s de xpAvant à xpApres (transition CSS — posée par double
 *  rAF pour que la valeur de départ soit peinte d'abord) ; si le niveau monte,
 *  « Niveau N ! +P point(s) d'arbre » EN GRAND + le son `upgrade` (UNE seule
 *  fois par xpApres — arbGainHeard garde du double son au retour d'ARBRE). */
let arbGainHeard = -1;
function fillArbGain(el, sound) {
  if (!el) return;
  const g = window.__lastNavGain;
  if (!g || !(g.xpApres > g.xpAvant)) { el.classList.add('hidden'); return; }
  const nom = VAISSEAUX[g.ship]?.name ?? '';
  const up = g.nivApres > g.nivAvant;
  const fAv = niveauDe(g.xpAvant).frac, fAp = niveauDe(g.xpApres).frac;
  el.innerHTML = `<div class="arb-gain-head">${nom} — +${g.xpApres - g.xpAvant} XP</div>` +
    `<span class="arb-xp arb-gain-bar"><i style="width:${(fAv * 100).toFixed(1)}%"></i></span>` +
    (g.detail ? `<div class="arb-gain-detail">${g.detail}</div>` : '') + // T1c : le détail « vagues · boss · kills » en 15 px SOUS la barre
    (up ? `<div class="arb-gain-up">Niveau <b>${g.nivApres}</b> ! +<b>${g.nivApres - g.nivAvant}</b> point${g.nivApres - g.nivAvant > 1 ? 's' : ''} d'arbre</div>` : ''); // T1c : seuls les CHIFFRES en <b> (DSEG7 au réel)
  el.classList.remove('hidden');
  const bar = el.querySelector('.arb-gain-bar i');
  requestAnimationFrame(() => requestAnimationFrame(() => { // la barre PART de xpAvant…
    bar.style.width = `${(fAp * 100).toFixed(1)}%`;         // …et COURT vers xpApres (1,2 s)
  }));
  if (up && sound && arbGainHeard !== g.xpApres) { arbGainHeard = g.xpApres; play('upgrade'); }
}

function gameOver() {
  setState('gameover');
  evtVague = null; prime = null; primePend = 0; // F2 : plus d'événement ni de prime HORS jeu
  if (!BENCH && !ESSAI_KIND && score > best) { // bench/essai : le disque reste VIERGE (aucun effet — ESS1 : pas de record)
    best = score;
    saveBest(best);
  }
  // S5 : LE SCORE PAIE EN ✧ — un crédit par tranche de 150 points, versé en
  // ÉTOILES au dixième (la proportion du hangar). Pas compté « à vie » : la
  // parité avec les anciens crédits (seuls sauts/vagues/mort/CODEX paient la base).
  lastCredits = Math.round(Math.floor(score / 150) / 10);
  earnEtoiles(lastCredits, false);
  payNoyaux(); // X6a : et LES ✧ de la run — même perdue, elle fait avancer
  // X9b : MOURIR ne paie que la MOITIÉ du saut volontaire — l'écran le DIT
  // (« saute avant de mourir »). Le disque reste vierge au banc (A-bis).
  lastDeathRelics = sautGainFor(true);
  earnEtoiles(lastDeathRelics); // S5 : la mort paie À VIE (sa moitié au porte-monnaie)
  // X10b : LA MAÎTRISE — les vagues atteintes se versent à la classe jouée.
  // Chaque niveau (1-10) débloque un bonus visible ; c'est ce qui garde le
  // CHANTIER NAVAL utile APRÈS tout débloquer. Le disque reste vierge au banc.
  if (!BENCH) {
    const cid = curShip().id;
    x6.mastery[cid] = (x6.mastery[cid] ?? 0) + Math.max(1, swarm.wave);
    payRunXp(); // ARB1/ARB2 — l'XP de la run se verse PAR vaisseau (+ record → pointsMax)
    saveX6(x6);
  }
  if (!ESSAI_KIND) noteBestWave(); // X9a : LE RECORD DE VAGUE se souvient ICI — la run est morte (ESS1 : pas de record pour l'essai)
  flushCodex(); // X6b : LE CODEX se souvient ICI — l'UNE seule écriture de la run
  if (!BENCH) pushPatronInvest(invest); // X4c : l'historique des favoris méta
  play('gameOver');
  if (!BENCH && (qDownStreak >= 3 || qUpStreak >= 3)) {
    saveQuality(qLevel); // A3/A-bis : mémorisé seulement après ≥ 3 décisions
                         // consécutives dans le même sens — fini le yo-yo disque
  }
  dbSend('mort');        // DB1 : la run est morte — elle part AU JEU (après la paye d'XP)
  if (ESSAI_KIND) essaiT = 2.5; // ESS1 : PAS d'écran de game over — le son joue sa fin, puis le TITRE revient
  else showGameOver();
}

// ——— X9a : L'INFINI — les ÉTAGES, le CHRONOMÈTRE et la VAGUE DE FARM —————————
// L'ARCHITECTE est un boss-JALON : le battre SONNE l'étage (bandeau + coffre
// doré) — la run CONTINUE. Le chrono du boss expiré → « TROP FAIBLE —
// ENTRAÎNE-TOI » : la vague se rejoue en FARM (l'or coule, l'ATELIER paie)
// jusqu'à « ⚔ AFFRONTER LE BOSS ». C'est au JOUEUR de devenir plus fort.

/** X9a : UN ÉTAGE EST TOMBÉ — bandeau, coffre doré (déjà lâché par le boss)
 *  et billet d'or grossi par étage. L'accord montant DURE : on fête sans écran. */
function floorFell(e) {
  floorsReached++;
  announce(`ÉTAGE ${floorsReached} ATTEINT`);
  // X11c — ✧ AUX ÉTAGES : chaque Architecte VAINCU la première fois (au plus
  // loin atteint À VIE — le saut ne perd rien) paie 1 point pour l'ARBRE.
  // O1 : TRÉSOR DE BOSS ✧ — coffM MULTIPLIE les ✧ versés ici (l'or du coffre
  // doré, qui payait `gift`, est MORT avec l'économie).
  const dEtg = floorsReached - (x6.etg ?? 0);
  if (dEtg > 0) { grantPts(Math.round(dEtg * (treeFx.coffM ?? 1))); x6.etg = floorsReached; }
  noteBestWave(); // LE RECORD DE VAGUE se souvient — la run CONTINUE
  play('victory'); // l'accord de X5b survit : il celebrate l'étage, pas une fin
}

/** Le chrono d'un boss est EXPIRÉ : le boss REPART, la vague passe en FARM. */
function bossTimeout(b) {
  swarm.boss = null;      // le siège se coupe net — le boss s'échappe
  b.dead = true;          // la compaction le rend AU POOL (releaseEnemy)
  drainBullets(ebullets); // ses tirs s'éteignent avec lui — arène propre
  drainOrbes();           // X10a : …ses orbes annoncées compris (arène propre)
  bossFails++;            // le rapport de banc compte les chronos RATÉS
  noteBossFight(b.timeMax * 1.5, true); // X16f-bis : un chrono raté compte ×1,5 — le régulateur BAISSE (le boss s'assouplit) · BAL-B : la FUITE est signalée au régulateur (2ᵉ argument `fuite`) · X24 : la bande symétrique paie la même durée
  bossFightClose();           // X24 : le combat MONO-CIBLE se referme — ses secondes restent au journal
  bossLogEnd(b, b.timeMax * 1.5, false); // X24 : journal — CHRONO RATÉ
  // X16c-bis — LE FILET ANTI-MUR : les échecs DE SUITE du MÊME boss comptent ;
  // au-delà de 2, le prochain affrontement (même vague) naît plus MOELLE :
  // −25 % de PV par échec supplémentaire (plafond −75 %) — le mur du DPS réel
  // ne peut PLUS être infini (mesure X16c : 7 chronos au TISSERAND vague 20).
  if (swarm.wave === bossFailWave) bossFailN++; else { bossFailWave = swarm.wave; bossFailN = 1; }
  swarm.bossFailN = bossFailN; // lu au SPAWN du prochain boss (enemies.js)
  pilotFailAt = atlTotal(); // X9a-bis : le « improve-toi » repart de ZÉRO — il
                            // faut un NOUVEL achat pour réaffronter le boss.
  swarm.farmMode = true;  // X9a : la vague courante se rejoue en boucle (or ∝ PV)
  swarm.cooldown = Math.min(swarm.cooldown, 0.9); // le farm arrive vite
  // X16c-bis : le bandeau ANNONCE LE FILET — « LE BOSS FAIBLIT » se lit avant
  // le prochain affrontement ; en dessous de 2 échecs, l'aveu simple d'avant.
  announce(bossFailN > 2 ? `LE BOSS S'AFFAIBLIT (−${25 * Math.min(3, bossFailN - 2)} %)` : 'TROP FORT POUR TOI — ENTRAÎNE-TOI', true);
  play('gameOver', 1.4, 0.5); // l'aveu, pas la mort — grave et bref
}

/** « ⚔ AFFRONTER LE BOSS » (bouton HUD / touche F) : sort du FARM, le boss
 *  revient — même vague, chrono remis à zéro (le Boss naît neuf dans spawnWave). */
function faceBoss() {
  if (!swarm.farmMode || state !== 'playing') return;
  swarm.farmMode = false;
  for (let i = 0; i < swarm.enemies.length; i++) { // le champ se dégage : tous au pool
    const e = swarm.enemies[i];
    e.dead = true; // (la compaction de fin d'update libère — zéro allocation)
    particles.burst(e.x, e.y, '#8fa3c7', 4); // la poussière du campement
  }
  swarm.enemies.length = 0;
  swarm.salveLeft = 0;   // X23 : la FILE du farm est VIDÉE — l'arène du boss
  swarm.reinforts = 0;   // naît NEUF (sinon le stream la repopulait à l'instant)
  upgOffered = true;   // pas de portes entre le farm et le boss — le coffre parle
  swarm.cooldown = swarm.cooldownMax = 1.4; // le boss arrive (bannière normale)
  play('bossWarn');    // l'alarme des paliers : LE DÉFI recommence
}

farmBtn.addEventListener('click', () => { faceBoss(); farmBtn.blur(); });

// X9b : LE SAUT QUANTIQUE — HUD ET panneau droit, MÊME action. Le gain est déjà
// affiché sur le bouton (« +N ◆ ») : le clic NE REDONNE PAS question.
sautBtn.addEventListener('click', () => { doSaut(false); sautBtn.blur(); });
sautSide.addEventListener('click', () => { doSaut(false); sautSide.blur(); });
// X9b : le fullrun pilote SON saut au mur naturel — la tuile headless l'appelle.
window.__doSaut = () => doSaut(true); // (quiet : pas de récap, ◆ dépensés)
window.__ereCur = () => ereCurrent(); // X20 : la sonde lit { wave, d, sector } — les captures X20 l'attribuent

// X16c-bis — LA SONDE DU BORD (point 2 du brief) : une zone posée À (r +
// demi-taille − 2) px du centre d'un BOSS doit le mordre PLEINEMENT ; posée à
// r + demi-taille + 14 px (bord MANQUÉ) : RIEN. La sonde tools/x16cb-edge.cjs
// lit { hit, miss } — avant X16c-bis le bord ne mordait PAS (hit = 0, le mur).
window.__edgeProbe = () => {
  const b = swarm.boss; if (!b || b.dead) return null;
  const half = Math.min(b.t.w, b.t.h) * 0.5;
  const r = ship.mfx.detoR || 60;
  const hp0 = b.hp;
  G.blastAt(b.x + r + half - 2, b.y, r, 5000, 0); // le bord est TOUCHÉ — dégâts pleins
  const hit = hp0 - b.hp;
  G.blastAt(b.x + r + half + 14, b.y, r, 5000, 0); // le bord est MANQUÉ de la zone
  const miss = (hp0 - hit) - b.hp;
  return { hit, miss, r: Math.round(r), half: Math.round(half) };
};

// ——— X9a : L'ATELIER — acheter EN JOUANT (panneau), ou en PAUSE (petit écran) —

// ——— O1 : LA FORGE SUIT LA VAGUE — plus d'économie, plus d'achat ——————————————
// La table FIXE remplace la bourse : chaque début de vague POSE les niveaux.
// Interpolation LINÉAIRE entre deux points ; au-delà de la vague 36 : canon et
// pouvoir +0,6 / vague, armement +0,5 / vague, cadence reste à SON PLAFOND
// (le plafond réel de la ligne — ATELIER.cadence.cap = 50).
const FORGE_PAR_VAGUE = [ // [vague, canon, cadence, armement, pouvoir] — ORDRE = ATELIER_ORDER
  [1, 0, 0, 0, 0], [4, 22, 22, 15, 22], [8, 45, 40, 33, 45], [11, 55, 50, 40, 56], // O1b : la 1ʳᵉ LIGNE AVAIT 4 VALEURS — TOUTES EN ONT CINQ
  [13, 63, 50, 51, 63], [16, 66, 50, 54, 68], [18, 73, 50, 58, 73], [21, 75, 50, 62, 77],
  [24, 86, 50, 71, 86], [28, 93, 50, 78, 93], [32, 96, 50, 79, 96], [36, 100, 50, 84, 101],
];

/** Les NIVEAUX de forge d'une vague (fourchette entre deux points, jamais
 *  négatifs ; au-delà de 36 les pentes FIXES du brief). */
function forgeLevelsAt(w) {
  const T = FORGE_PAR_VAGUE;
  if (w <= T[0][0]) return [T[0][1], T[0][2], T[0][3], T[0][4]];
  const last = T[T.length - 1];
  if (w >= last[0]) {
    const d = w - last[0];
    return [last[1] + 0.6 * d, last[2], last[3] + 0.5 * d, last[4] + 0.6 * d];
  }
  for (let i = 1; i < T.length; i++) {
    if (w <= T[i][0]) {
      const a = T[i - 1], b = T[i], f = (w - a[0]) / (b[0] - a[0]);
      return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f,
        a[3] + (b[3] - a[3]) * f, a[4] + (b[4] - a[4]) * f];
    }
  }
  return [last[1], last[2], last[3], last[4]]; // unreachable — la garde du banc
}

/** POSE les niveaux de forge de `w` (swarm.onWave et lancement) — exactement
 *  comme l'achat d'autrefois : `Math.max(atl[k], table)` car la table est
 *  MONOTONE (un départ après SAUT ne se fait JAMAIS écraser par onWave), puis
 *  recalcShipMul — LE poseur d'atlDmg/atlFire (armement/pouvoir se lisent à la
 *  volée via armementMul()/pouvoirMul()). SANS DOM ni son : la table pose. */
function applyForge(w) {
  const t = forgeLevelsAt(Math.max(1, w | 0));
  for (let i = 0; i < ATELIER_ORDER.length && i < t.length; i++) {
    const k = ATELIER_ORDER[i];
    // O1b : on POSE un ENTER — les effets lisent des niveaux entiers (le banc
    // voyait « 27,75 ») ; et une valeur non FINIE ne se pose JAMAIS (le trou
    // de la 1ʳᵉ ligne posait NaN à la vague 1, Math.max le figeait À VIE).
    const v = Number.isFinite(t[i]) ? Math.floor(t[i]) : 0;
    atl[k] = Math.max(atl[k], Math.min(v, ATELIER[k].cap ?? Infinity));
  }
  recalcShipMul();
}

/** S4 — POSER les multiplicateurs du vaisseau : CANON × AVARICE ✧ (la clé goldM
 *  est RECYCLÉE — O1 : l'or est mort, le nœud porte les dégâts) × pièces
 *  d'équipement × PRIME DE L'ESCADRE (✧ hex3a — REPORTÉE sur POUVOIR : une
 *  tranche de 50 niveaux de POUVOIR porte comme un « héros engagé »). LE seul
 *  poseur de ship.atlDmg/atlFire (applyForge, équipement) — la boucle chaude
 *  ne fait que LIRE. */
function recalcShipMul() {
  const hc = Math.min(5, Math.floor(atl.pouvoir / 50)); // S4 : ex-héros engagés → tranches de POUVOIR
  ship.atlDmg = canonMul() * (treeFx.goldM ?? 1) * (1 + gearFx.dmg) * (1 + treeFx.primeP * hc); // O1 : AVARICE ✧ — la clé goldM porte LES DÉGÂTS
  ship.atlFire = cadenceMul() * (1 + gearFx.fire);
  // ——— PW1 §1 : LE PALIER DE PUISSANCE — UN par dix niveaux de forge CANON
  // (la table FORGE_PAR_VAGUE le fait monter avec la vague depuis O1). Le
  // vaisseau grandit (player.js dessine ses insignes) et LES TIRS GROSSISSENT
  // (×1 → ×1,6 au palier V — la salve est étirée au tir). L'annonce ne se
  // déclenche QUE vers le HAUT (un retour en arrière — saut, équipement — ne
  // crie pas) ; le flash est un DISQUE LOCAL de 160 px (jamais plein écran).
  const pal = Math.min(4, Math.floor((atl.canon ?? 0) / 10));
  if (pal > (ship.palier | 0)) {
    announce(`PUISSANCE ${ROMAN[pal] ?? String(pal)}`);
    play('upgrade');
    spawnFlash(ship.x, ship.y - 20, 160);
  }
  ship.palier = pal;
}

/** Le total des niveaux achetés — LA mesure « improve-toi » (X9a-bis).
 *  S4 : les QUATRE lignes de la forge et les compétences comptent (le pilote
 *  du banc réaffronte le boss tant qu'il Achète QUELQUE chose). O1 : les
 *  niveaux de forge viennent de LA TABLE — la mesure survit (atlTotal lit atl). */
function atlTotal() {
  let t = 0;
  for (const k of ATELIER_ORDER) t += atl[k]; // S4 : CANON · CADENCE · ARMEMENT · POUVOIR
  for (let i = 0; i < skillLvl.length; i++) t += skillLvl[i];
  return t;
}

// O1 — buyAtelier/buyLine/buyMaxLine/autoBuyBest sont MORTS : la forge suit LA
// TABLE (applyForge) — plus de bourse, plus de tour de table, plus d'achat auto.

/** X10c — LE DPS THÉORIQUE du vaisseau (formule FIXE, mêmes calculs que le
 *  panneau « TES STATS ») : salve × cadence + DPS de l'appel d'escadrille.
 *  La FRAPPE ORBITALE paie 30 s de ça — déterministe au banc (realDps() est
 *  statistique). */
function dpsTheorique() {
  const perSec = (RATE_BY_LEVEL[ship.mods.rapid.lvl] * ship.upFire * (1 + treeFx.cad)) / (FIRE_INTERVAL * ship.s.fireMul); // X14a1 : TIR PRESSÉ (nœud ✧ universel)
  const shots = Math.min(MAX_VOLLEY, SHOTS_BY_LEVEL[ship.mods.triple.lvl]);
  const shipDps = ship.shotBaseDmg() * shots * perSec * ship.atlFire;
  // X23 — l'ÉQUIVALENTE de l'ESCADRILLE À L'APPEL : le GRAND COUP d'un appel
  // étalé sur le cycle de la jauge (pleine en RAID_CHARGE_T ÷ remplissage).
  // S4 : l'appel compte TOUJOURS — l'ultime est là dès la vague 1.
  const ailDps = (raidLump() * raidFillMul()) / RAID_CHARGE_T;
  return shipDps + ailDps;
}

/** X11c — la cible la plus forte EN EXCLUANT celles déjà choisies (FRAPPE
 *  CÉLESTE : chaque rayon prend la menace suivante). Hors boucle chaude. */
function secondStrongest(taken) {
  let best = null;
  for (const e of swarm.enemies) {
    if (e.dead || !e.solid() || taken.includes(e)) continue;
    if (!best || e.hp > best.hp) best = e;
  }
  return best;
}

/** X10c — LANCER la compétence i (touches 1-2-3-4 / bouton du panneau) : si
 *  elle est ACHETÉE et que la MANA est prête. La recharge SE VOIT (jauge).
 *  X11c : l'ARBRE ✧ n'ajoute AUCUNE touche — ses nœuds AMÉLIORENT celles-ci
 *  (FRAPPE CÉLESTE : des rayons · MAIN D'OR : ×plus · CLONE ÉTENDU : +s ·
 *  CHANT DE GUERRE : −mana). */
function trySkill(i) {
  if (state !== 'playing' || skillLvl[i] === 0) return; // pas encore achetée
  const s = SKILLS[i];
  const cost = Math.max(10, s.mana - treeFx.manaD); // X11c : CHANT DE GUERRE — plancher 10
  if (atlRun.mana < cost) return;                     // mana pas prête
  if (i > 0 && skT[i] > 0) return;                      // déjà active
  atlRun.mana -= cost;
  if (i === 0) {                                        // — FRAPPE ORBITALE
    const t = (swarm.boss && !swarm.boss.dead) ? swarm.boss : strongestEnemy();
    const dmg = dpsTheorique() * FRAPPE_SECS * (1 + 0.5 * skillLvl[0]) * PASSIVE_MUL; // X16c : la frappe tombe sur la menace la plus forte — SANS visée, passive
    beamT = BEAM_T; beamX = t ? t.x : ship.x; beamY = t ? t.y : H * 0.3;
    // X11c FRAPPE CÉLESTE : les rayons SUPPLÉMENTAIRES prennent la menace la
    // plus forte RESTANTE — chacun en PLEIN dégât (la frappe frappe PLUSIEURS).
    const picks = t ? [t] : [];
    for (let r = 0; r < treeFx.fray; r++) { const nx = secondStrongest(picks); if (!nx) break; picks.push(nx); }
    for (const p of picks) { // le rayon MORD : le plein dégât tombe sur chaque cible
      particles.burst(p.x, p.y, '#ffd166', 14);
      addDmg(dmg, true); // X16c : FRAPPE CÉLESTE = passive
      const killed = p.hit(dmg); noteDamage(dmg);
      if (killed) onEnemyKilled(p);
    }
    shake = Math.max(shake, 0.3); // la pièce SE SENT
    play('bomb', 0.8, 1);
  } else if (i === 1) { skT[1] = MIDAS_T; play('coin'); }        // MAIN D'OR
  else if (i === 2) { skT[2] = CLONE_T + treeFx.cloneS; cloneCool = 0.1; play('powerup'); } // CLONE · X11c : CLONE ÉTENDU
  else { skT[3] = CRI_T; play('bossWarn', 0.5, 1); raidCharge = 1; callRaid(); } // X23 CRI DE GUERRE — la jauge se REMPLIT PLEINE et l'APPEL part immédiat
  spawnPickLabel(`${s.name} !`, '#ffd166', ship.x, ship.y - 58, 1.2);
}

/** X10c — UN BOSS EST TOMBÉ : il lâche UNE pièce (façon Tap Titans/PoE). On
 *  garde LA MEILLEURE par emplacement ; la perdante (ou le doublon) se
 *  RECYCLE en or. Les pièces durent TOUTE la partie (le prestige gardera la
 *  meilleure de chaque emplacement — plus tard, X9b). */
function dropBossGear(e) {
  const it = rollGear(); // rareté pondérée FIXE — tables GEAR (atelier.js)
  const cur = gear[it.slot];
  const slotName = GEAR_SLOTS[it.slot].name;
  if (!cur || it.score > cur.score) {
    gear[it.slot] = it; applyGearFx(); recalcShipMul(); // les bonus se POSENT ICI
    spawnPickLabel(`${GEAR_RARE[it.rare].name} ${slotName}`, GEAR_RARE[it.rare].color,
      e.x, Math.max(60, e.y - 40), 1.6);
    play('coreHit'); // le signal du « ça lâche » — comme une capsule grosse
    if (cur) { // l'ancienne part À LA FONDERIE — O1 : recycler ne paie plus
      // d'OR, le remplacement SEUL compte (la bordée « PIÈCE RECYCLÉE » dit
      // déjà la chose dans le cas perdu ci-dessous).
    }
  } else { // déjà plus faible que l'équipée : directe à la fonderie
    spawnPickLabel('PIÈCE RECYCLÉE', '#8fa3c7', e.x, Math.max(60, e.y - 40), 1.2); // texte CUIT (l'or du montant est mort — O1)
  }
}

// O1 — les boutons de LOT (modeBtn ×1/×10/MAX) et l'interrupteur ACHAT AUTO
// sont MORTS : la forge suit LA TABLE (applyForge) — plus de clic à poser.

atelierBtn?.addEventListener('click', () => { // petit écran : OUVRE et PAUSE
  if (state === 'atelier') closeAtelier();
  else if (state === 'playing') { setState('atelier'); play('ui'); }
}); // X10d : le bouton a quitté le HUD — l'état 'atelier' survit (Échap)

function closeAtelier() { if (state === 'atelier') { setState('playing'); play('ui'); } }

/** O1 — LA FORGE VIT DANS LA PAUSE : la jauge de MANA + les COMPÉTENCES et
 *  l'ÉQUIPEMENT (renderAtelierExtras). Les lignes d'ACHAT sont MORTES — la
 *  forge suit LA TABLE (applyForge) : plus de bourse, pas de DOM à reconstruire
 *  hors pause. Signature comparée : le HTML ne se recouche QUE si le niveau,
 *  la pièce ou un ACTIF bouge (4 Hz suffit — la mana se met à jour SEULE). */
let sigAtelier = '';
function renderAtelier() {
  if (state !== 'pause' && state !== 'atelier') return; // hors pause : on n'écrit rien
  const mp = Math.round((atlRun.mana / MANA_MAX) * 100);
  if (mp !== lastManaPct) {
    lastManaPct = mp;
    manaFillEl.style.width = `${mp}%`;
    manaTxtEl.textContent = `${Math.floor(atlRun.mana)}/${MANA_MAX}`;
  }
  const sa = `${skillLvl.join('.')}|` +
    gear.map((g) => (g ? `${g.rare}:${g.score}` : '-')).join(',') +
    `|${Math.ceil(skT[1])}|${Math.ceil(skT[2])}|${Math.ceil(skT[3])}`; // compétences, pièces, actifs
  if (sa === sigAtelier) return; // rien n'a bougé : le DOM se taisera
  sigAtelier = sa;
  if (pauseAtelEl) { // PAU3 — la ligne REPLIABLE « ▸ Compétences » (et son
    // contenu) SORT DE LA PAUSE : seule la forge d'en bas du panneau OPTIONS
    // était morte. On ne garde QU'ÉQUIPEMENT (le SECOND <details> de
    // renderAtelierExtras — skillsHTML = le PREMIER .atl-sec est retiré).
    pauseAtelEl.innerHTML = renderAtelierExtras();
    pauseAtelEl.querySelector('.atl-sec')?.remove();
  }
}

// O1 — la délégation de la pause : LANCER une compétence (les touches 1-2-3-4
// passent par le même trySkill). data-sup (ACHETER) et data-max (LES LIGNES)
// sont MORTS avec la bourse.
function atelierClick(ev) {
  const sk = ev.target.closest('[data-skill]');  // LANCER (les touches 1-2-3-4 aussi)
  if (sk && !sk.disabled) { trySkill(+sk.dataset.skill); renderAtelier(); }
}
pauseAtelEl?.addEventListener('click', atelierClick); // U2c : la forge en pause LANCE comme ailleurs

// ——— S5 : LES ÉCRANS ENTRE LES PARTIES — VAISSEAUX et ARBRE —————————————
// Le CHANTIER NAVAL à quatre onglets EST MORT. L'état 'hangar' survit (le CSS
// lit body[data-state]) mais porte DEUX MODES : 'vaisseaux' (acheter un
// vaisseau en ✧ + sa maîtrise + les PACTES). ARB2 : l'ARBRE A QUITTÉ le
// panneau — il vit dans #arb-overlay (openArb, maquette d1-arbre). Les ✧ :
// solde affiché.
let hangarBack = 'title';   // où renvoie RETOUR (titre ou game over)
let hangarMode = 'vaisseaux'; // S5 : l'écran courant — 'vaisseaux' | 'arbre'

function openHangar(mode = 'vaisseaux') {
  hangarBack = state === 'gameover' ? 'gameover' : (state === 'saut' ? 'saut' : 'title');
  hangarMode = mode === 'arbre' ? 'arbre' : 'vaisseaux';
  setState('hangar');
  overlay.classList.add('hidden'); // le menu passe SOUS le panneau (flou CSS)
  if (hangarTitleEl) hangarTitleEl.textContent = 'Vaisseaux'; // ARB2 : le mode ARBRE est mort — le titre ne dit plus que VAISSEAUX
  applyHangarMode();
  renderHangar();
  play('ui');
}

function closeHangar() {
  // L'état doit être RESTAURÉ avant de ré-afficher le menu : c'est lui qui
  // décide, en CSS (body[data-state]), si le panneau hangar s'efface.
  if (chantRaf) { cancelAnimationFrame(chantRaf); chantRaf = 0; } // X10b : la démo s'arrête
  if (hangarBack === 'gameover') { setState('gameover'); showGameOver(); }
  else if (hangarBack === 'saut') { setState('saut'); showSautScreen(); } // X9b : le RÉCAP revient
  else { ereReset(); setState('title'); showMenu(); x19Apply(0, false); } // X19 : au titre, l'habillage revient au néon
  play('ui');
}

/** S5 — L'ÉCRAN SE POSE : les vaisseaux + pactes D'UN CÔTÉ. ARB2 : l'ARBRE a
 *  quitté ce panneau (#arb-overlay) — il reste le mode VAISSEAUX SEUL. */
function applyHangarMode() {
  const v = hangarMode === 'vaisseaux';
  hangarShipsEl.classList.toggle('hidden', !v);
  chantierPacteEl.classList.toggle('hidden', !v); // S5 : les PACTES vivent sur VAISSEAUX
}

function renderHangar() {
  hangarCredits.innerHTML = `✧ <b>${fmt(TREE.pts)}</b> ÉTOILES`; // S5 : LA seule monnaie méta · T1c : seul le NOMBRE peut porter DSEG7
  renderHangarShips(); // X14a2 : la grille de MAÎTRISE des six vaisseaux (achat ✧ + choix)
  renderHangarHeat();  // X6a : le pacte de chaleur (interrupteurs + 🔥)
}

// ——— ARB2 (v0.47.1) : L'ÉCRAN ARBRE DU VAISSEAU — LA MAQUETTE d1-arbre ———————
// Remplace l'écran provisoire d'ARB1c (la liste texte) : overlay FIXED inset 0
// z 40 AU-DESSUS des bornes (enfant direct de body — JAMAIS dans #stage),
// CLASSES PRÉFIXÉES arb- (le CSS des 3 ères vit dans style.css, repris de
// sprites-claude/ui-refonte/d1-arbre.html). Contenu : en-tête (portrait de
// l'ère · nom + ‹ › entre vaisseaux POSSÉDÉS · « Niveau N » + barre d'XP +
// « xp / besoin XP » · boîte points libres), rangée des 3 SPÉCIALITÉS
// (équipement UNIQUE — re-clic déséquipe · verrouillées < niveau 5), grille
// 4 colonnes communes | séparateur | 6 colonnes du vaisseau × 3 rangs (pris
// `on` / disponible `av` / bloqué — clic sur av = LE PRENDRE ; survol ou
// appui long = bulle NOM · rang · coût · TEXTE COMPLET), pied (aide +
// RENDRE LES POINTS + RETOUR). Tout tient en 1024 × 768 sans défilement ;
// < 860 px : deux rangées de 5 colonnes et l'écran DÉFILE (media query).
const ARB_COUL = ['#ff5c6c', '#4ea8ff', '#c46bff', '#ffc23a',        // les 4 communes (maquette)
  '#ff5c6c', '#ff8c1a', '#ff4d6d', '#46e3ff', '#8dff6a', '#ffe14a']; // les 6 propres (maquette)
const ARB_ROM = ['I', 'II', 'III'];

// ——— ARB9 (v0.49.1) : LA GÉOMÉTRIE DE L'ARBRE — REPRISE À LA LETTRE DU
// SCRIPT de la maquette d1-arbre2 : la RACINE (le portrait du vaisseau) en
// bas au centre, DEUX troncS vers les fourches (gauche : le Tronc commun,
// 4 branches · droite : Propre au vaisseau, 6), et chaque branche MONTRE de
// sa fourche jusqu'au nœud I, II puis III (l'hexagone-sommet). X = les 10
// colonnes de branches ; Y = les rangs (I en bas, III au sommet). ———
const ARB_X = [70, 165, 260, 355, 520, 605, 690, 775, 860, 945];
const ARB_ROOT = [512, 620], ARB_FL = [300, 560], ARB_FR = [732, 560];
const ARB_Y = [488, 370, 240];

/** ARB9 — LE RANG QUI VIENT D'ÊTRE PRIS ({ b : branche, k : index du rang })
 *  pour ANIMER sa prise au rendu suivant (le trait s'allume en 0,3 s, le
 *  nœud flash). Posé par takeArbreRank, consommé (mis à null) par renderArb. */
let arbAnim = null;

/** ARB9 — LE PLATEAU 1024 × 768 EST MIS À L'ÉCHELLE (jamais agrandi) :
 *  --arb-s = min(1, innerWidth/1024, innerHeight/768), lu par le CSS du
 *  .arb-wrap (centré). MOBILE COMPRIS : la MÊME vue, SANS défilement
 *  horizontal (le voile #arb-overlay ne déferle pas). */
const fitArb = () => {
  arbOverlay.style.setProperty('--arb-s', String(Math.min(1, window.innerWidth / 1024, window.innerHeight / 768)));
};
window.addEventListener('resize', fitArb);

let arbFrom = 'title';   // où renvoie RETOUR (titre · game over · saut)

/** ARB2 — OUVRE l'écran : le voile courant (#overlay titre / game over) cède
 *  la place ; renderArb construit LA maquette. Le bouton ARBRE et H mènent ici. */
function openArb() {
  arbFrom = state === 'gameover' ? 'gameover' : (state === 'saut' ? 'saut' : 'title');
  overlay.classList.add('hidden'); // le titre / le game over passe SOUS l'arbre
  renderArb();
  arbOverlay.classList.remove('hidden');
  play('ui');
}

/** ARB2 — RETOUR : l'écran d'où l'on vient EST RESTAURÉ (école closeHangar). */
function closeArb() {
  arbOverlay.classList.add('hidden');
  if (arbFrom === 'gameover') showGameOver(); // le GAME OVER revient (« ARBRE » y est)
  else if (arbFrom === 'title') showMenu();   // le titre SE RELIT (bandes + annonces comprises)
  play('ui');
}

/** ARB2b §2 — LA PREMIÈRE LETTRE EN MAJUSCULE AU RENDU (école U4b §5 : les TABLES
 *  gardent leur casse, c'est le RENDU qui capitalize — spécialités · nœuds · bulles). */
const maj1 = (t) => (typeof t === 'string' && t ? t.charAt(0).toUpperCase() + t.slice(1) : (t ?? ''));

/** ARB2 — LE RENDU COMPLET de #arb-overlay (en-tête · ARBRE svg + nœuds en
 *  absolu — ARB9 · spécialités + boutons · bulle). Les LISTENERS se recollent
 *  APRÈS chaque innerHTML. */
function renderArb() {
  const id = curShip().id;                            // LE vaisseau choisi (x6.ship)
  const etat = niveauDe(Number(x6.navXp[id]) || 0);   // niv + xp du niveau courant
  const pris = { ...(x6.navArbre[id] ?? {}) };        // l'arbre DÉJÀ pris du vaisseau
  const max = pointsMax(etat.niv, x6.navRecord[id]);  // points TOTAL (niveau + records)
  const dep = ptsDepenses(pris);                      // points PLACÉS
  const libres = max - dep;                           // points NON placés
  const need = xpNeed(etat.niv);                      // XP pour le niveau SUIVANT
  const spe = x6.navSpe[id] ?? '';                    // la spécialité ÉQUIPÉE ('' = aucune)
  const own = SHIP_IDS.filter(shipOwned);             // ‹ › ne circulent QUE sur les POSSÉDÉS
  const branches = branchesDe(id);                    // 4 communes + 6 propres (ordre de table)

  // ——— ARB9 : LES TRONC ET LES BRANCHES SONT DESSINÉS EN SVG (la maquette
  // d1-arbre2 les calcule de la MÊME FAÇON — mêmes courbes C/Q). Un trait
  // ALLUMÉ jusqu'au dernier rang pris, ÉTEINT au-delà ; le tronc d'un côté
  // s'allume dès qu'une branche de ce côté a AU MOINS UN RANG. En RÉEL c'est
  // un TUYAU : trait sombre épais (.arb-br) + intérieur gris qui devient ORANGE
  // allumé (.arb-br2.on — maquette .br/.br2) ; data-k = clé d'animation. ———
  const reel = document.body.classList.contains('ui-reel');
  const P = (k, d, on, c) => (reel
    ? `<path class="arb-br" d="${d}"/><path class="arb-br2${on ? ' on' : ''}" data-k="${k}" d="${d}"/>`
    : `<path class="arb-br${on ? ' on' : ''}" style="--c:${c}" data-k="${k}" d="${d}"/>`);
  const anyOn = (a, b) => branches.slice(a, b).some((x) => (Number(pris[x.id]) | 0) > 0);

  let treeSvg = '';
  treeSvg += P('tl', `M${ARB_ROOT[0]} ${ARB_ROOT[1]} C ${ARB_ROOT[0] - 60} ${ARB_ROOT[1] - 10}, ${ARB_FL[0] + 80} ${ARB_FL[1] + 40}, ${ARB_FL[0]} ${ARB_FL[1]}`, anyOn(0, 4), '#46e3ff');
  treeSvg += P('tr', `M${ARB_ROOT[0]} ${ARB_ROOT[1]} C ${ARB_ROOT[0] + 60} ${ARB_ROOT[1] - 10}, ${ARB_FR[0] - 80} ${ARB_FR[1] + 40}, ${ARB_FR[0]} ${ARB_FR[1]}`, anyOn(4, 10), '#ff5c6c');

  // ——— ARB9 : LES NŒUDS SONT DES <div> POSÉS EN ABSOLU aux coordonnées de la
  // maquette (I et II : ronds · III : hexagone plus gros, `k`), chaque branche
  // porte SON NOM au-dessus du III et le PETIT TEXTE de l'effet sous chaque
  // nœud. États : pris `on` · disponible `av` (contour pointillé qui pulse) ·
  // bloqué (gris). data-b/data-i gardent la bulle et le clic d'ARB2. ———
  let treeNodes = '';
  branches.forEach((b, i) => {
    const x = ARB_X[i], c = ARB_COUL[i];
    const f = i < 4 ? ARB_FL : ARB_FR;
    const lean = (x - f[0]) * 0.12;
    const rang = Math.max(0, Math.min(3, Number(pris[b.id]) | 0));
    treeSvg += P(`${b.id}-0`, `M${f[0]} ${f[1]} C ${f[0]} ${f[1] - 40}, ${x} ${ARB_Y[0] + 60}, ${x} ${ARB_Y[0]}`, rang >= 1, c);
    treeSvg += P(`${b.id}-1`, `M${x} ${ARB_Y[0]} Q ${x + lean} ${(ARB_Y[0] + ARB_Y[1]) / 2}, ${x} ${ARB_Y[1]}`, rang >= 2, c);
    treeSvg += P(`${b.id}-2`, `M${x} ${ARB_Y[1]} Q ${x - lean} ${(ARB_Y[1] + ARB_Y[2]) / 2}, ${x} ${ARB_Y[2]}`, rang >= 3, c);
    treeNodes += b.rangs.map((r, k) => {
      const st = k < rang ? 'on' : (k === rang && libres >= r.cout ? 'av' : '');
      const t = maj1(r.court ?? (k === 2 && r.nom ? r.nom : r.texte)); // ARB9b : le COURT sous le nœud (le texte complet vit dans la bulle) · rang III : le NOM court · ARB2b §2 : MAJUSCULE au rendu
      return `<div class="arb-node ${st}${k === 2 ? ' k' : ''}" style="left:${x}px;top:${ARB_Y[k]}px;--c:${c}" data-b="${b.id}" data-i="${k}"><div class="o">${ARB_ROM[k]}</div><div class="t">${t}</div></div>`;
    }).join('');
    treeNodes += `<div class="arb-lbl" style="left:${x}px;top:${ARB_Y[2] - 82}px">${b.nom}</div>`;
  });

  // ——— ARB9 : LE PLATEAU EST LA MAQUETTE d1-arbre2 — UN <svg> pour les
  // branches + des nœuds/noms POSÉS EN ABSOLU dans un plateau 1024 × 768
  // MIS À L'ÉCHELLE (--arb-s, cf. fitArb). La RACINE (cercle + portrait de
  // l'ère) OCCUPE LE BAS-CENTRE ; « Tronc commun » / « Propre au <vaisseau> »
  // étiquettent les deux fourches ; EN BAS les 3 spécialités + les boutons
  // EMPILÉS À DROITE ; EN HAUT le nom + ‹ › (ARB2), le niveau, la barre d'XP
  // et la boîte des points libres. ———
  arbOverlay.innerHTML = `<div class="arb-wrap">
    <svg class="arb-tree" viewBox="0 0 1024 768" aria-hidden="true">${treeSvg}</svg>
    ${treeNodes}
    <div class="arb-root"><canvas width="128" height="176"></canvas><img class="pholo" src="assets/vaisseaux/joueur-${id}-2.50.png" alt="" decoding="async"><img class="prel" src="assets/vaisseaux/joueur-${id}-4.00.png" alt="" decoding="async"></div><!-- ARB9 : LA RACINE porte le portrait de l'ère (même sprite que sa carte-titre — le CSS bascule canvas/img selon body.ui-*) -->
    <div class="arb-grp" style="left:150px">Tronc commun</div>
    <div class="arb-grp" style="left:756px">Propre à ce vaisseau</div><!-- ARB9b : le nom du vaisseau était doublon de l'EN-TÊTE -->
    <div class="arb-head">
      <div class="arb-who">
        <h1><button class="arb-arrow" type="button" data-d="-1" ${own.length > 1 ? '' : 'disabled'} title="Vaisseau précédent">‹</button><span>${VAISSEAUX[id].name}</span><button class="arb-arrow" type="button" data-d="1" ${own.length > 1 ? '' : 'disabled'} title="Vaisseau suivant">›</button></h1>
        <div class="arb-lv"><span>Niveau ${etat.niv}</span><span class="arb-xp"><i style="width:${Math.round(etat.frac * 100)}%"></i></span><span>${etat.xp} / ${need} XP</span></div>
      </div>
      <div class="arb-pts"><b>${libres}</b><span>points libres · ${dep}/${max}</span></div>
    </div>
    <div class="arb-spes">${(SPECIALITES[id] ?? []).map((s) => {
      const lock = etat.niv < NIV_SPE;                 // verrouillées SOUS le niveau 5
      const on = spe === s.id;
      return `<button class="arb-spe${on ? ' on' : ''}${lock ? ' lock' : ''}" type="button" data-spe="${s.id}"><span class="tag">${lock ? 'Niveau 5' : on ? 'équipée' : ''}</span><h3>${maj1(s.nom)}</h3><p>${maj1(s.texte)}</p></button>`; // ARB2b §2 : MAJUSCULES au rendu
    }).join('')}<span class="arb-btns"><button id="arb-return" class="key" type="button">Rendre les points</button><button id="arb-back" class="key key-b" type="button">Retour</button></span></div>
  </div>
  <div class="arb-tip hidden"></div>`; // la bulle vit HORS du plateau (fixed — le scale ne la déforme pas)

  fitArb(); // ARB9 : (re)mise à l'échelle du plateau 1024 × 768
  // ——— ARB9 : L'ANIMATION DE PRISE DU RANG — le trait jusqu'au NOUVEAU nœud
  // s'ALLUME en 0,3 s (stroke-dasharray = longueur, puis dashoffset → 0) et
  // le nœud FLASH. Les deux traits portent déjà leur classe d'ère ; seule la
  // clé data-k du segment pris est ciblée (réel : l'intérieur .arb-br2). ———
  if (arbAnim) {
    const seg = arbOverlay.querySelector(`[data-k="${arbAnim.b}-${arbAnim.k}"]`);
    if (seg) {
      const L = Math.ceil(seg.getTotalLength()) || 1;
      seg.style.strokeDasharray = `${L}`;
      seg.style.strokeDashoffset = `${L}`;
      seg.classList.add('arb-draw');
    }
    arbOverlay.querySelector(`.arb-node[data-b="${arbAnim.b}"][data-i="${arbAnim.k}"]`)?.classList.add('flash');
    arbAnim = null;
  }

  // LE PORTRAIT de l'ère : au néon, le canvas porte l'APERÇU CUIT (drawShipPreview —
  // le sprite de la carte-titre) ; holo/réel montrent leurs <img> (étapes 2.50/4.00).
  const ptCvs = arbOverlay.querySelector('.arb-root canvas');
  if (ptCvs) drawShipPreview(ptCvs.getContext('2d'), id);

  const tipEl = arbOverlay.querySelector('.arb-tip');
  /** LA BULLE : NOM · rang · coût · TEXTE COMPLET — posée PRÈS du nœud (à droite,
   *  sinon à gauche ; remontée si elle déborde en bas). */
  const showTip = (el) => {
    const b = branches.find((k) => k.id === el.dataset.b); if (!b) return;
    const i = Math.max(0, Math.min(2, Number(el.dataset.i) | 0));
    const r = b.rangs[i]; if (!r) return;
    const rangNow = Math.max(0, Math.min(3, Number(pris[b.id]) | 0));
    const etatTxt = i < rangNow ? 'PRIS' : el.classList.contains('av') ? 'DISPONIBLE' : 'BLOQUÉ';
    tipEl.innerHTML = `<h5>${b.nom} · rang ${ARB_ROM[i]} · ${r.cout} pt${r.cout > 1 ? 's' : ''}</h5><p>${r.nom ? `<b>${maj1(r.nom)} — </b>` : ''}${maj1(r.texte)}</p><span class="arb-tip-st">${etatTxt}</span>`; // ARB2b §2 : MAJUSCULES au rendu — la BULLE comprise
    tipEl.classList.remove('hidden');
    const rc = el.getBoundingClientRect();
    const tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
    let x = rc.right + 10, y = rc.top;
    if (x + tw > window.innerWidth - 8) x = Math.max(8, rc.left - tw - 10);
    if (y + th > window.innerHeight - 8) y = Math.max(8, window.innerHeight - th - 8);
    tipEl.style.left = `${x}px`; tipEl.style.top = `${y}px`;
  };
  const hideTip = () => tipEl.classList.add('hidden');

  for (const el of arbOverlay.querySelectorAll('.arb-node')) {
    el.addEventListener('click', () => { if (el.classList.contains('av')) takeArbreRank(id, el.dataset.b); });
    el.addEventListener('mouseenter', () => showTip(el));   // survol : LA bulle
    el.addEventListener('mouseleave', hideTip);
    el.addEventListener('touchstart', () => showTip(el), { passive: true }); // appui long mobile
  }
  const wrapEl = arbOverlay.querySelector('.arb-wrap'); // le listener vit SUR le wrap (remplacé à chaque rendu — jamais de doublon)
  wrapEl.addEventListener('touchstart', (e) => { // un appui HORS nœud efface la bulle
    if (!e.target.closest('.arb-node')) hideTip();
  }, { passive: true });

  const speTip = (el) => { // ARB9b : LA BULLE porte le TEXTE COMPLET de la spécialité (la carte est clippée à 2 lignes)
    const s = (SPECIALITES[id] ?? []).find((x) => x.id === el.dataset.spe); if (!s) return;
    tipEl.innerHTML = `<h5>${maj1(s.nom)}</h5><p>${maj1(s.texte)}</p>`;
    tipEl.classList.remove('hidden');
    const rc = el.getBoundingClientRect(); // posée AU-DESSUS de la carte, recentrée et mordue dans l'écran
    const tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
    let x = rc.left + Math.max(8, (rc.width - tw) / 2);
    let y = rc.top - th - 10;
    if (y < 8) y = Math.min(window.innerHeight - th - 8, rc.bottom + 10);
    tipEl.style.left = `${Math.max(8, Math.min(x, window.innerWidth - tw - 8))}px`;
    tipEl.style.top = `${y}px`;
  };

  for (const el of arbOverlay.querySelectorAll('.arb-spe')) {
    el.addEventListener('click', () => {
      if (etat.niv < NIV_SPE) return;                    // verrouillée : rien ne sonne
      x6.navSpe[id] = spe === el.dataset.spe ? '' : el.dataset.spe; // équipe / DÉSÉQUIPE (re-clic)
      if (!BENCH) saveX6(x6);
      renderArb(); play('ui');
    });
    el.addEventListener('mouseenter', () => speTip(el)); // ARB9b : survol = bulle
    el.addEventListener('mouseleave', hideTip);
  }

  for (const el of arbOverlay.querySelectorAll('.arb-arrow')) { // ‹ › : vaisseau POSSÉDÉ suivant/précédent
    el.addEventListener('click', () => { cycleShip(Number(el.dataset.d) || 0); renderArb(); });
  }

  arbOverlay.querySelector('#arb-return').addEventListener('click', returnArbrePoints);
  arbOverlay.querySelector('#arb-back').addEventListener('click', closeArb);
}

/** ARB2 — PRENDRE le rang suivant d'une branche : points LIBRES suffisent →
 *  `x6.navArbre[id][branche] = rang+1`, SAUVEGARDE, l'écran SE RELIT. */
function takeArbreRank(shipId, brId) {
  const b = branchesDe(shipId).find((k) => k.id === brId);
  if (!b) return;                                    // branche inconnue : rien ne sonne
  const pris = x6.navArbre[shipId] ?? {};
  const rang = Math.max(0, Math.min(3, Number(pris[brId]) | 0));
  const suiv = b.rangs[rang];                        // null : branche pleine
  if (!suiv) return;
  const etat = niveauDe(Number(x6.navXp[shipId]) || 0);
  const libres = pointsMax(etat.niv, x6.navRecord[shipId]) - ptsDepenses(pris);
  if (libres < suiv.cout) return;                    // pas assez de points : rien
  if (!x6.navArbre[shipId]) x6.navArbre[shipId] = {};
  x6.navArbre[shipId][brId] = rang + 1;              // LE rang est pris — ÉCRIT
  arbAnim = { b: brId, k: rang };                    // ARB9 : le trait s'allumera + le nœud flashera au rendu
  saveX6(x6); renderArb(); play('ui');
}

/** ARB2 — RENDRE LES POINTS : l'arbre du vaisseau choisi est VIDÉ
 *  (`x6.navArbre[id] = {}`), SAUVEGARDÉ — tout rentre en points libres. */
function returnArbrePoints() {
  const id = curShip().id;
  if (ptsDepenses(x6.navArbre[id]) === 0) return;    // déjà vide : rien ne sonne
  x6.navArbre[id] = {}; saveX6(x6); renderArb(); play('ui');
}

// ——— S5 : PLUS D'ONGLETS — DEUX ÉCRANS. Le mode ('vaisseaux' | 'arbre') se
// choisit aux BOUTONS DU MENU (VAISSEAUX · ARBRE ✧) ; applyHangarMode pose
// l'écran, openHangar le ouvre. Les anciens onglets MAÎTRISE / RELIQUAIRE /
// ARBRE / PACTE sont MORTS : la maîtrise et les pactes vivent sur VAISSEAUX.
// ARB1c : le reliquaire et le HANGAR sont MORTS — l'ARBRE est PAR VAISSEAU.

// ——— S5 : L'ÉCRAN VAISSEAUX (Cartes de MAÎTRISE + ACHAT) — UNE CARTE PAR
// VAISSEAU avec son APERÇU ANIMÉ (canon + geste, boucle rAF), sa MAÎTRISE en
// barre et SON PRIX EN ✧ (mêmes nombres qu'en ◆ — X14a3) : la carte verrouillée
// S'ACHÈTE AU CLIC et se CHOISIT AUSSI ; possédée, elle se CHOISIT. Le choix
// vit dans x6.ship (clé unique). Sprites CUITs blités.
const chantCvs = []; // contextes 2D des cartes ouvertes (cachés au render —
const chantIds = []; // …jamais de lecture DOM par frame)
let chantRaf = 0;    // poignée rAF de la boucle d'aperçus (0 = morte)

function renderHangarShips() {
  chantCvs.length = 0;
  chantIds.length = 0;
  hangarShipsEl.innerHTML = SHIP_IDS.map((id) => {
    const v = VAISSEAUX[id];
    const sel = x6.ship === id;
    const col = hullColor(v, '');                // règle d'or 2 (FLÈCHE : blanc nacré)
    // X14a2 LA MAÎTRISE — barre de progression + le NOM du prochain palier
    // (X10d : deux lignes lisibles ; la fiche complète se lit au survol).
    const ms = mastState(x6.mastery[id] ?? 0);
    return `
      <div class="v-card${sel ? ' sel' : ''}${shipOwned(id) ? '' : ' poor'}" data-id="${id}" style="--uc:${col}">
        <canvas width="128" height="176"></canvas>
        <span class="v-name">${v.name}</span>
        <span class="v-trait">${v.trait}</span>
        <span class="v-act"><b>${v.gesture.name}</b><br>${v.gesture.desc}</span>
        <span class="v-mast" title="${v.mast.map((m) => `${m.t} — ${m.d}`).join('\n')}"><i style="width:${Math.round(ms.frac * 100)}%"></i></span>
        <span class="v-mast-t"><b>Maîtrise ${ms.lvl}/${MASTERY_MAX}</b>${ms.lvl < MASTERY_MAX
          ? `<span class="mast-next">Prochain palier : ${v.mast[ms.lvl].t}</span>`
          : '<span class="mast-next">Vaisseau maîtresse — bonus maximal</span>'}</span>
        <button class="v-pick" type="button">${sel ? 'CHOISI'
          : shipOwned(id) ? 'CHOISIR' : `✧ ${v.price}`}</button>
      </div>`;
  }).join('');
  // Les aperçus : sprites CUITs blités + la démo animée de chaque classe.
  const cvs = hangarShipsEl.querySelectorAll('canvas');
  for (let i = 0; i < cvs.length && i < SHIP_IDS.length; i++) {
    chantCvs.push(cvs[i].getContext('2d'));
    chantIds.push(SHIP_IDS[i]);
  }
  for (const el of hangarShipsEl.querySelectorAll('.v-card')) {
    el.addEventListener('click', () => pickShipCard(el.dataset.id));
  }
  startChantierLoop(); // les aperçus n'animent que tant que l'écran est ouvert
}

/** X10b : la boucle d'aperçus ANIMÉS — un blit du sprite cuit + quelques
 *  traits de démo par carte. Elle MOURT avec l'écran (garde d'état) : le
 *  « canvas run +0 » du combat n'a rien à voir avec ce menu. */
function startChantierLoop() {
  if (chantRaf) cancelAnimationFrame(chantRaf);
  const tick = (ts) => {
    if (state !== 'hangar' || !chantCvs.length) { chantRaf = 0; return; }
    const t = ts / 1000;
    for (let i = 0; i < chantCvs.length; i++) {
      const g = chantCvs[i];
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, 128, 176);
      drawShipPreview(g, chantIds[i]); // le sprite cuit (prewarmVaisseaux)
      g.save();
      g.translate(64, 108);            // centre de la coque — LA MÊME place que la cuisson
      g.scale(2, 2);                   // la démo vit en coordonnées logiques (×2 interne)
      drawClassDemo(g, chantIds[i], t);
      g.restore();
    }
    chantRaf = requestAnimationFrame(tick);
  };
  chantRaf = requestAnimationFrame(tick);
}

/** S5 — ACHETER OU CHOISIR : verrouillée → on PAIE en ✧ (UNE seule fois) et
 *  le vaisseau se CHOISIT AUSSI (école B1) ; possédée → cliquer CHOISIT. Pas
 *  assez de ✧ : la carte frissonne et le message sous la grille dit ce qui
 *  manque pendant 2 s (mêmes écoles que le « CHOISIS TON VAISSEAU » du titre). */
let hangarLackTimer = 0;

function hangarLack(v) {
  if (!hangarLackEl) return;
  hangarLackEl.textContent = `Il te manque ${fmt(v.price - TREE.pts)} ✧ pour ${v.name}`;
  hangarLackEl.classList.remove('hidden');
  clearTimeout(hangarLackTimer);
  hangarLackTimer = setTimeout(() => hangarLackEl.classList.add('hidden'), 2000);
}

function pickShipCard(id) {
  const v = VAISSEAUX[id];
  if (!v || x6.ship === id) return; // id inconnu, ou DÉJÀ choisi : rien
  if (shipOwned(id)) {              // possédé : cliquer CHOISIT (gratuit)
    play('ui');
    x6.ship = id;                   // LA clé unique (storage.js) — la run suivante l'hérite
    saveX6(x6);
    renderHangar();                 // re-rendu : « CHOISI » à jour
    return;
  }
  if (!spendEtoiles(v.price)) {     // S5 : LE PRIX en ✧ — pas assez : le refus S'EXPLIQUE
    const el = hangarShipsEl.querySelector(`.v-card[data-id="${id}"]`);
    if (el) { el.classList.remove('deny'); void el.offsetWidth; el.classList.add('deny'); }
    hangarLack(v);
    play('land', 1.7, 0.45);        // un grondement grave (pas de bip trompeur)
    return;
  }
  x6.owned.push(id);                // LE PRIX est PAYÉ — le vaisseau EST À VOUS…
  x6.ship = id;                     // …et il se CHOISIT AUSSI (école B1)
  saveX6(x6);
  renderHangar();                   // re-rendu : déverrouillée, solde à jour
  play('coin');                     // un achat sonne comme un règlement
}

// ——— X6a : LE PACTE DE CHALEUR — la difficulté VOLONTAIRE. Chaque interrupteur
// allumé ajoute sa chaleur ; +20 % de ◆ par point. Les PV restent FIXES : on
// choisit sa peine, elle ne s'adapte jamais (règle d'or 1 respectée).
function renderHangarHeat() {
  hangarHeatNEl.textContent = `🔥 ${heatPts}`; // la chaleur EN GROS (ex. 🔥 7)
  hangarHeatEl.innerHTML = CHALEUR.map((c) => `
    <button class="heat-chip${x6.heat[c.id] ? ' on' : ''}" type="button" data-id="${c.id}">
      ${c.name} <b>+${c.pts}</b> · ${c.desc}
    </button>`).join('');
  for (const btn of hangarHeatEl.querySelectorAll('.heat-chip')) {
    btn.addEventListener('click', () => {
      x6.heat[btn.dataset.id] = !x6.heat[btn.dataset.id];
      setHeatFromFlags(x6.heat); // RUN_HEAT et heatPts suivent immédiatement
      saveX6(x6);                // …et le pacte se souvient au disque
      renderHangar();            // re-rendu : pastilles et 🔥 à jour
      play('ui');
    });
  }
}

// ——— S5 : buyHangar (les CRÉDITS) EST MORT — ARB1c : le HANGAR EST MORT AUSSI
// (ses dons passent à NEUTRE) ; l'ARBRE ✧ est PAR VAISSEAU (renderArbre).

// ——— S1 : LE CHOIX D'AMÉLIORATION EST MORTE (état 'upgrade', UPGRADES,
// renderUpgradeCards, cyclePick) — ses dons utiles sont des CARTES (cards.js).

/** S1 : pickUpgrade / applyUpgrade / grantAutoUpgrade sont MORTS — les mêmes
 *  effets vivent dans les CARTES (cards.js : SOIN, TRANCHEE, PROPULSION,
 *  AIMANT, GALVANISÉ (ex-PROXIMITÉ), BUTIN… appliquées par takeCard / recardAll). */

// ——— S1 : « CHOISIS UNE CARTE » — LE SEUL écran entre les vagues (3 cartes du
// pool, UNE prise) + le COFFRE du boss (duos / forge). L1 : le pool CONDUIT
// AUSSI LES MODULES D'ARMES (P_MOD_ROW par ligne — takeModule) et le COFFRE
// n'ajoute PLUS de « ligne module » : ses 3 cartes sont de RARETÉ RARE MINIMUM.
// Le state 'draft' fige le monde ; au banc, la prise se fait SEULE (openDraft)
// — les cartes de module comme les autres (la première ligne, au hasard du tirage).
let draftPicks = [];     // X16a2 : les lignes offertes — { card, rar, forge? } (≤ 3 + ligne coffre)
let draftSel = 0;        // ligne visée au clavier (←→↑↓ + Espace)
let draftCoffre = false; // mode coffre : l'écran porte SON titre — et n'offre que du RARE minimum (L1)
let coffreLegend = false; // X11a : PREMIÈRE victoire d'un modèle — draft en 'l'
let draftOpts = null;    // S1 : options du COFFRE ({ minRar }) — les vagues n'en ont plus
let draftMode = 'carte'; // CE QUE L'ÉCRAN OFFRE — 'carte' (vagues + coffres) | 'forge' | 'duo'
const FORGE_RAR = ['c', 'r', 'e']; // X16a2 : l'ÉCHELDE DE LA FORGE — C → R → E (rareté du niveau 1..3)

// LOOT1 — LES BONUS DE SURPLUS : quand LE POOL EST VIDE (tard dans la partie),
// l'écran garde SES 3 LIGNES grace à eux — ils ne s'épuisent JAMAIS. Une ligne
// surplus = { surplus: 'feu' | 'cadence' | 'bouclier', rar } ; `fam` nomme la
// carte de SA FAMILLE (le badge cuit et la couleur qu'elles réutilisent).
const SURPLUS = {
  feu:      { id: 'surplus-feu', name: 'SURPLUS DE FEU', fam: 'puissance', txt: '+8 % de dégâts, cumulable' },
  cadence:  { id: 'surplus-cadence', name: 'SURPLUS DE CADENCE', fam: 'cadence', txt: '+6 % de cadence, cumulable' },
  bouclier: { id: 'surplus-bouclier', name: 'BOUCLIER DE RÉSERVE', fam: 'bouclier', txt: '+1 bouclier immédiat' },
};
const SURPLUS_KEYS = ['feu', 'cadence', 'bouclier'];
let surplusRun = { feu: 0, cadence: 0 }; // LOOT1 — les SURPLUS pris : les cumuls SONT REJOUÉS par recardAll ; remis à zéro avec la partie (resetCardRun)
// X10a — LES EMPLACEMENTS PAR COULEUR (X9d) SONT ANNULÉS : plus d'écran
// « REMPLACER ? », plus de replaceCount. Une carte se PREND, point — les
// piles restent des NIVEAUX (table CARDS `max`). duoCount survit : la ligne
// des DUOS du panneau MON BUILD les compte toujours (SLOT_DUO).

const draftCardsEl = document.querySelector('#draft-cards');
const draftTitleEl = document.querySelector('#draft-title');
const draftRerollBtn = document.querySelector('#draft-reroll'); // F1 : « Relancer (R) · N »
const draftBanBtn = document.querySelector('#draft-ban');       // F1 : « Bannir : N »
const evoToast = document.querySelector('#evo-toast');
let toastTimer = 0;

/** F2 PRIME : la promesse de la cible abattue — les lignes CARTE de l'offre
 *  montent AU MOINS à RARE (les MODULES gardent leur rareté propre). */
function bumpPrimeRare() {
  if (!primeCardPend) return;
  for (const p of draftPicks) if (!p.mod && !p.surplus && p.rar === 'c') p.rar = 'r'; // LOOT1 : les SURPLUS gardent LEUR rareté (RARE au coffre, COMMUNE ailleurs)
}

function openDraft(coffre, opts = null, mode = 'carte') { // S1 : `opts` — options du COFFRE · `mode` — CE QUE l'écran OFFRE
  draftCoffre = !!coffre;
  draftOpts = opts;
  draftMode = mode;      // 'carte' | 'forge' | 'duo' — le TITRE et les LIGNES en dépendent
  draftPicks = rollScreen(mode); // S1 : les lignes — « CHOISIS UNE CARTE » (3 du pool) ou le COFFRE
  dbChoixOpen(mode);     // DB1 : la ligne de choix s'ouvre (proposées, raretés)
  bumpPrimeRare(); // F2 PRIME : l'offre gagnée est au minimum RARE
  draftSel = 0;
  if (BENCH && !REAL_CARDS) { // banc : la PREMIÈRE carte, toujours — pas d'overlay
    // W2 : takeDraftRow exige l'état 'draft' — il le faut VRAIMENT (sinon
    // l'auto-choix partait en early-return et AUCUNE carte n'entrait au banc).
    // UNE carte précise (&cards=<id>) — les drafts auto se TAISENT pour ne pas polluer.
    if (!CARDS_ONE && draftPicks.length) { setState('draft'); takeDraftRow(0); }
    setState('playing'); // S1 : plus de remise EN CHAÎNE (portes mortes) — la vague reprend
    return;
  }
  if (!draftPicks.length) { setState('playing'); return; } // S1 : plus rien à offrir (pool vidé, coffres compris) — pas d'écran mort
  renderDraft();
  setState('draft'); // le monde se fige ; la vague suivante attendra le choix
  play('ui');
}

/** Le titre dit CE QUE L'ÉCRAN OFFRE — S1 : « CHOISIS UNE CARTE » EST LE titre
 *  des fin de vague ; les COFFRES du boss gardent le leur (duos, légendaire). */
function draftTitle() {
  if (singuOpen) return 'CHOISIS UNE SINGULARITÉ'; // SAUT2b — l'écran du saut
  if (draftMode === 'duo') return 'DUO LÉGENDAIRE';        // X16a2 : le choix d'APRÈS un BOSS
  if (draftCoffre) return draftOpts?.minRar === 'l' ? 'COFFRE LÉGENDAIRE — PREMIÈRE VICTOIRE' : 'COFFRE DU BOSS';
  return 'CHOISIS UNE CARTE'; // S1 : le SEUL écran entre les vagues
}

/** LES LIGNES OFFERTES PAR LE MODE du tirage :
 *  · 'carte' → rollDraft (3 cartes DISTINCTES jamais possédées, chacune tire
 *    SA rareté) — S1 : la chance d'ÉPIQUE monte avec les vagues (+1 cran / 5),
 *    et à 1 vie ou moins UNE des lignes est ALWAYS « SOIN » (+1 vie) ;
 *  · 'forge' → jusqu'à 3 de TES cartes montables (le flag `forge` dit la row) ;
 *  · 'duo'   → les DUOS disponibles (parents possédés, jamais pris) PUIS
 *    jusqu'à 3 lignes de forge — le choix § 2 d'APRÈS un BOSS.
 * (S1 : plus de relances ✦ — le monnayage des portes est mort.) */
function rollScreen(mode, exclude = null) { // F1 : `exclude` — les ids DÉJÀ VUS (relance), évités si possible
  const ownedGet = (id) => ownedCards.get(id) ?? 0;
  // F1 — RELANCE : une ligne qui REJOUE une carte déjà vue quitte l'offre ;
  // si le filtrage la vidait, l'offre PRÉCÉDENTE tient (mieux que rien).
  const seenF = (rs) => {
    if (!exclude || !rs.length) return rs;
    const f = rs.filter((r) => !exclude.has(lootKey(r))); // LOOT1 : les surplus portent 'sur:'
    return f.length ? f : rs;
  };
  // S3 — l'OFFRE D'ÉVOLUTION EST MORTE : plus de ligne « ÉVOLUTION » sur les
  // écrans (forge/duo compris) — l'évolution se déclenche TOUT SEULE à la
  // 3ᵉ prise de sa carte d'origine (noteCardTake), sans écran ni choix.
  if (mode === 'forge') return fillLoot(seenF(sampleForge(forgeList(ownedGet))), exclude); // LOOT1 : jamais sous 3
  if (mode === 'duo') {
    const duos = duoReady(ownedGet).map((c) => ({ card: c, rar: 'l' }));
    return fillLoot(seenF(duos.concat(sampleForge(forgeList(ownedGet)))), exclude); // LOOT1 : jamais sous 3
  }
  // S1 — « CHOISIS UNE CARTE » : LA compensation des portes mortes vit ICI :
  // +1 cran de chance d'ÉPIQUE toutes les 5 vagues (plafond +20 — rollRarity).
  // L1 — LES MODULES D'ARMES SONT DU POOL : chaque ligne a P_MOD_ROW de chance
  // d'être un module DISPONIBLE (niveau < MAX — jamais deux fois le même à
  // l'écran), sinon une carte normale. « Un module dans ~1 écran sur 2 en
  // début » (P(≥1) = 1 − (1−p)³ ≈ 50 %) ; un module AU MAX quitte le pool tout
  // seul — l'offre s'amincit d'elle-même, rien à brider. Au BANC la prise se
  // fait comme les autres (la première ligne — au hasard du tirage).
  const modsAvail = MODULE_ORDER.filter((id) => ship.mods[id].lvl < MODULES[id].max
    && !bannies.has('mod:' + id)); // F1b — un MODULE BANNI quitte le pool POUR LA PARTIE (rollDraft filtre déjà les cartes)
  const modRows = [];
  for (let k = 0; k < 3 && modsAvail.length; k++) {
    if (Math.random() >= P_MOD_ROW) continue; // cette ligne restera une carte normale
    modRows.push({ mod: modsAvail.splice((Math.random() * modsAvail.length) | 0, 1)[0], rar: 'c' });
  }
  const rows = seenF(rollDraft(ownedGet, 3 - modRows.length, curShipId(), Math.min(20, (swarm.wave / 5) | 0), bannies)); // F1 : `bannies` — le pool les doit
  for (const m of modRows) rows.push(m); // modules ET cartes cohabitent dans l'écran
  if (rows.length > 1) // …mélangées : le slot d'un module ne se devine pas à sa place
    for (let k = rows.length - 1; k > 0; k--) {
      const j = (Math.random() * (k + 1)) | 0;
      [rows[k], rows[j]] = [rows[j], rows[k]];
    }
  // L1 — LE COFFRE DU BOSS n'offre plus de « ligne module » (X23, MORTES) :
  // il ouvre l'écran avec 3 cartes de RARETÉ RARE MINIMUM. S3b : le test ne
  // touche que les LIGNES CARTE — une ligne MODULE (sans .card) garde sa
  // rareté propre, renderDraft lisant la sienne en dur.
  if (draftCoffre) for (const r of rows) if (r.rar === 'c' && !r.mod) r.rar = 'r';
  // S1 § 3 : à 1 vie ou moins, UNE des 3 cartes est ALWAYS « SOIN » (+1 vie) —
  // déjà tenue : la FORGE la monte d'un cran ; neuve : elle s'offre EN COMMUNE.
  if (lives <= 1 && rows.length) {
    const soin = CARDS.find((c) => c.id === 'soin');
    const held = ownedGet('soin') | 0;
    if (soin && held < 3 && !rows.some((r) => r.card?.id === 'soin')) {
      // S3b : la DERNIÈRE ligne peut être un MODULE (sans .card) — le test
      // plantait sur `r.card.id`. On remplace de préférence une LIGNE CARTE ;
      // à défaut (que des modules), la dernière ligne quelconque — SOIN prend
      // sa place, l'affichage du module disparaît sans casser (les lignes se
      // sont déjà mélangées plus haut : aucun ordre garanti à perdre).
      let idx = rows.length - 1;
      for (let k = rows.length - 1; k >= 0; k--) if (rows[k].card) { idx = k; break; }
      rows[idx] = held > 0 ? { card: soin, rar: FORGE_RAR[held], forge: true } : { card: soin, rar: 'c' };
    }
  }
  return fillLoot(rows, exclude); // LOOT1 : TOUS les modes portent 3 lignes — cartes montables puis surplus
}

/** LOOT1 — la CLÉ d'une ligne de loot : les SURPLUS portent 'sur:<type>' (jamais
 *  un id de carte), les MODULES 'mod:<id>', les CARTES leur id. Relance, bannissement
 *  et statistiques s'en servent uniformément. */
function lootKey(r) { return r.surplus ? 'sur:' + r.surplus : (r.mod ? 'mod:' + r.mod : r.card.id); }

/** LOOT1 — L'ÉCRAN PORTE TOUJOURS 3 LIGNES (tous les modes, relance comprise —
 *  `exclude` ne le fait JAMAIS descendre sous 3). Ordre de remplissage :
 *  ① le tirage du mode (inchangé) ; ② des cartes DÉJÀ TENUES qui peuvent encore
 *  monter (LE mécanisme de l'écran forge — `forge: true` — sans doublon à
 *  l'écran) ; ③ des BONUS DE SURPLUS, ILLIMITÉS (jamais deux fois le même à
 *  l'écran ; banni = retiré POUR LA PARTIE, mais le dernier recours les repro-
 *  pose quand même — l'écran ne descend jamais sous 3). Rareté des surplus :
 *  comme une carte RARE dans le coffre, COMMUNE ailleurs. */
function fillLoot(rows, exclude = null) {
  const ownedGet = (id) => ownedCards.get(id) ?? 0;
  if (!rows || rows.length >= 3) return rows || [];
  const have = new Set(rows.map(lootKey));
  for (const r of sampleForge(forgeList(ownedGet))) { // ② les montables
    if (rows.length >= 3) break;
    const k = r.card.id;
    if (have.has(k) || (exclude && exclude.has(k))) continue;
    rows.push(r); have.add(k);
  }
  // REV-B : boucliers déjà au plafond → BOUCLIER DE RÉSERVE ne ferait RIEN — un autre surplus prend sa place.
  const sur = SURPLUS_KEYS.filter((s) => s !== 'bouclier' || ship.boucliers < BOUCLIERS_MAX)
    .sort(() => Math.random() - 0.5); // ③ les surplus — mélangés
  const put = (s) => { rows.push({ surplus: s, rar: draftCoffre ? 'r' : 'c' }); have.add('sur:' + s); };
  for (const s of sur) { // d'abord hors bannis (et hors ids déjà vus à la relance)…
    if (rows.length >= 3) break;
    if (!bannies.has('sur:' + s) && !have.has('sur:' + s) && !(exclude && exclude.has('sur:' + s))) put(s);
  }
  for (const s of sur) { // … sinon ils REMPLISSENT QUAND MÊME : 3 lignes, toujours.
    if (rows.length >= 3) break;
    if (!have.has('sur:' + s)) put(s);
  }
  return rows;
}

/** X16a2 — tire ≤ 3 cartes MONTABLES au sort ; `rar` = la rareté QUI VIENT
 *  (le niveau CIBLE de la forge), `forge: true` marque la ligne comme telle. */
function sampleForge(list) {
  const pool = [...list];       // copie : le tirage a lieu ENTRE les vagues
  const out = [];
  while (out.length < 3 && pool.length) {
    const c = pool.splice((Math.random() * pool.length) | 0, 1)[0];
    const lvl = Math.min(3, (ownedCards.get(c.id) | 0) + 1); // forgeList garantit < 3
    out.push({ card: c, rar: FORGE_RAR[lvl - 1], forge: true });
  }
  return out;
}

/** X16a2 — LA FORGE : la carte visée MONTE D'UN CRAN (C → R → E). recardAll
 *  REJOU-E tous les apply tenus à leur niveau (mutations ABSOLUES, BUS recâblé)
 *  — jamais de hook dupliqué comme le ferait un apply solitaire. */
function forgeCard(c) {
  const lvl = Math.min(3, (ownedCards.get(c.id) | 0) + 1);
  ownedCards.set(c.id, lvl);
  lastCardId = c.id; // le filet NAN nomme LA carte responsable
  if (!codexCardRun[c.id]) { codexCardRun[c.id] = true; codexDirty = true; }
  recardAll();                    // le build et les hooks suivent le niveau tenu
  syncPatronGear(true);           // la carte pèse sur ses greffes (palier ?)
  noteCardTake(c); // S3 : forger COMPTE comme une prise — à la 3ᵉ, l'évolution liée part TOUT SEUL
  const rar = RARITIES[FORGE_RAR[lvl - 1]] ?? RARITIES.e;
  spawnPickLabel(`${c.name} ${rar.short}`, rar.color, ship.x, ship.y - 40);
  play('upgrade');
}

/** X23 — la cible d'un CADEAU de cristal (coffre du boss, porte MODULE) : un
 *  module PAS ENCORE AU MAX — le plus BAS niveau d'abord (la croissance se
 *  RÉPAND). L1 : la fonction EST MORTE — sa « ligne du coffre » a disparu (le
 *  COFFRE DU BOSS ouvre l'écran avec 3 cartes de RARE MINIMUM) et les modules
 *  se prennent DANS le pool du draft : plus aucune cible de cristal à choisir. */

// ——— X8a (v0.17) : TOUTE LA PAGE + DES BONUS COMPRIS —————————————————————
// Deux PANNEAUX HTML (jamais dans le canvas) encadrent l'aire de jeu : MON
// BUILD à gauche, EFFETS ACTIFS à droite. Règles du cahier des charges :
// reconstruction DOM SEULEMENT quand quelque chose change (signatures comparées)
// et 4 fois par seconde AU PLUS pour les barres de durée — jamais par frame.
// Les icônes sont des blits de sprites PRÉ-CUITS (patrons, badges) ou des
// pastilles CSS : zéro canvas neuf dans la boucle chaude.

/** X8a — MOTS-CLÉS colorés : chaque mécanisme récurrent (table KW_STEMS,
 *  cards.js) prend sa couleur ; le GLOSSAIRE (bouton « ? ») l'explique. */
const KW_RE = /([\p{L}]+)/gu;
function kwHTML(s) {
  return s.replace(KW_RE, (w) => {
    const lw = w.toLowerCase();
    for (const [stem, cls] of KW_STEMS) if (lw.startsWith(stem)) return `<b class="kw ${cls}">${w}</b>`;
    return w;
  });
}

/** X8a — « effet actuel → effet au niveau suivant » : « Cadence : +8 % → +16 % ».
 *  La table `fx` vit dans cards.js ([ libellé, valeur par pile, unité ]).
 *  X14c2 : une carte À PALIER peut porter `fxNext(n)` — SA VRAIE ligne (le
 *  saut du palier RARE de COUP CRITIQUE n'est pas un « +6 % » de plus). */
// ——— LA FICHE DÉTAILLÉE (survol d'une carte dans un panneau ou le draft) ———
const ficheEl = document.querySelector('#fiche');
let lastFicheRow = null; // le survol ne reconstruit PAS la fiche à chaque pixel

function ficheHTMLFor(spec) {
  const cut = spec.indexOf(':');
  const kind = spec.slice(0, cut);
  const id = spec.slice(cut + 1);
  if (kind === 'duo' || kind === 'card') {
    const c = CARDS.find((x) => x.id === id);
    if (!c) return '';
    const n = ownedCards.get(c.id) ?? 0; // X16a : n = le NIVEAU DE RARETÉ tenu (0 = jamais prise)
    const rl = n >= 1 && n <= 3 ? RARITIES[['c', 'r', 'e'][n - 1]].name : '';
    // G2 : MÊME RÈGLE que l'étiquette du draft — le VAISSEAU de la carte,
    // « Légendaire » pour les duos (leurs PARENTS se citent derrière — X16a),
    // sinon sa CATÉGORIE (`cat`). L'ancienne famille du patron (« L'HEXAGONE »…)
    // ne porte plus LE TYPE. X14c1 : LA FLÈCHE se nomme dans SA table.
    const fam = c.duo ? `Légendaire — ${parentCard(c.duo[0])?.name ?? '?'} + ${parentCard(c.duo[1])?.name ?? '?'}`
      : c.per?.[0] && VAISSEAUX[c.per[0]] ? VAISSEAUX[c.per[0]].name
        : (c.cat ?? 'CARTE');
    // U4 — cardNext ne renvoie PLUS que la VALEUR : LA fiche nomme elle-même
    // la RARETÉ qui vient (RAR_ORDER[n] : n tenu 1/2 → r/e) — la FORGE montera.
    const nx = !c.duo && n > 0 ? cardNext(c, n) : '';
    const nxR = nx && c.lvls && n < 3 ? RARITIES[RAR_ORDER[n]] : null;
    return `<b class="fi-name">${c.name}</b><span class="fi-sub">${fam}${rl ? ` · ${rl}` : ''} — ${n ? `niveau ${n}/3` : 'jamais prise'}${nxR ? ` · monte en ${nxR.name} : ${nx}` : ''}</span>` +
      `<p>${kwHTML(cardText(c, Math.max(1, n)))}</p>`; // X14c1 : la fiche DIT le mot du vaisseau
  }
  const m = MODULES[id]; // module : sa fiche, avec le niveau courant
  if (!m) return '';
  return `<b class="fi-name">${m.name}</b><span class="fi-sub">module · ${PATRONS[m.patron].nom} — niveau ${ship.mods[id].lvl}/${m.max}</span><p>${kwHTML(moduleText(m, ship.hull))}</p>`; // X14c1 : idem pour les modules
}

function showFiche(row) {
  const html = ficheHTMLFor(row.dataset.fiche);
  if (!html) return;
  ficheEl.innerHTML = html;
  ficheEl.hidden = false;
  const r = row.getBoundingClientRect(); // la fiche se pose À CÔTÉ de la ligne
  const fr = ficheEl.getBoundingClientRect();
  let x = r.right + 12;
  if (x + fr.width > innerWidth - 8) x = Math.max(8, r.left - fr.width - 12);
  const y = Math.min(innerHeight - fr.height - 8, Math.max(8, r.top));
  ficheEl.style.left = `${x}px`;
  ficheEl.style.top = `${y}px`;
}

// Délégation UNIQUE : une carte de panneau, du draft ou des portes ouvre sa fiche.
// X12a : AUSSI AU TOUCUER — le clic pose la fiche comme un survol (la souris
// garde le survol ; le doigt, qui ne survole pas, touche = lit).
function ficheDeleg(e) {
  const row = e.target.closest ? e.target.closest('[data-fiche]') : null;
  if (row === lastFicheRow) return; // même ligne : la fiche est déjà posée
  lastFicheRow = row;
  if (row) showFiche(row);
  else { ficheEl.hidden = true; }
}
document.addEventListener('mouseover', ficheDeleg);
document.addEventListener('click', ficheDeleg);

// ——— LE GLOSSAIRE (bouton « ? » du draft et des panneaux) ————————————————
const glossOverlay = document.querySelector('#gloss-overlay');
document.querySelector('#gloss-body').innerHTML =
  GLOSSAIRE.map((g) => `<p class="gl-row"><b>${g.w}</b> — ${g.d}</p>`).join('');
for (const b of document.querySelectorAll('.gloss-btn'))
  b.addEventListener('click', () => { glossOverlay.hidden = false; play('ui'); });
document.querySelector('#gloss-close').addEventListener('click', () => { glossOverlay.hidden = true; play('ui'); });
glossOverlay.addEventListener('click', (e) => { if (e.target === glossOverlay) glossOverlay.hidden = true; });

// ——— O1 : LE BOUTON « FORGE » (et le tiroir qu'il ouvrait) EST MORT — la
// forge suit LA TABLE FORGE_PAR_VAGUE (applyForge). TAB ouvre BUILD ; la
// colonne droite ne garde plus que les onglets Effets / Stats.

// X23 — Appuyer sur « ESCADRILLE » = L'APPELER (la touche E fait le même geste ;
// la pulsation DORÉE dit quand la jauge est pleine — callRaid garde le reste).
if (raidBtnEl) raidBtnEl.addEventListener('click', () => callRaid());

/** Σ des niveaux de MODULES + cartes d'un patron — MÊME règle que l'écran BUILD. */
function patronInvest(pid) {
  let inv = 0;
  for (const id of MODULE_ORDER) if (MODULES[id].patron === pid) inv += ship.mods[id].lvl;
  for (const c of CARDS) {
    const n = ownedCards.get(c.id) ?? 0;
    if (n > 0 && !c.duo && c.patron === pid) inv += n;
  }
  return inv;
}

const panelBuildEl = document.querySelector('#panel-build-body');
const panelActiveEl = document.querySelector('#panel-active-body');   // X10d : onglet EFFETS
const panelStatsEl = document.querySelector('#panel-stats-body');     // X10d : onglet STATS

// ——— X10d LA COLONNE DES PATRONS —————————————————————————————————————————
// 5 grandes formes qui se REMPLISSENT de leur couleur selon l'investissement
// (palier I/II/III = remplissage 1/3, 2/3, plein) ; le liseré PULSE UNE FOIS
// au franchissement. Clic (ou survol) d'une forme → les cartes du patron
// s'ouvrent dessous. Aucune logique de jeu : la même lecture que MON BUILD.
const PAT_TIER_N = ['—', 'I', 'II', 'III'];       // paliers I/II/III (GEAR_TIERS : 2·5·9)
const patLastTier = {};                            // dernier palier VU par patron (pulse ×1)
let patInit = false;                               // 1er rendu : les paliers acquis ne PULSENT pas
let patOpen = null;                                // le patron dont les cartes sont ouvertes

/** La classe CSS de la forme d'un patron (les accents des noms français
 *  n'entrent PAS dans les classes : « carré » → sh-carre). */
function patShapeCls(forme) {
  return forme === 'carré' ? 'sh-carre' : `sh-${forme}`;
}

function renderPatronColumn() {
  let html = '';
  // X16d — L'ÉVOLUTION ACTIVE EN HAUT DU BUILD : pictogramme CUIT du nouveau
  // tir + nom + UNE phrase. Elle pèse EVO_PTS (recalcBuildPower) et tient la
  // run entière — c'est LA fierté du build, elle s'affiche la première.
  if (runEvo) {
    html += `<section class="pb-sec evo-actif" style="--uc:#ffd166"><div class="pb-head">
      <canvas class="pb-evo" width="56" height="56"></canvas>
      <span class="pb-pnom">ÉVOLUTION : ${runEvo.nom}</span></div>
      <p class="pb-evo-ph">${kwHTML(runEvo.phrase)}</p></section>`;
  }
  html += '<div id="patron-list">';
  for (const pid of PATRON_ORDER) {
    const p = PATRONS[pid];
    const inv = patronInvest(pid);
    const tier = tierOf(inv);
    let nCards = 0;
    for (const c of CARDS) if (!c.duo && c.patron === pid) nCards += ownedCards.get(c.id) ?? 0;
    // Le palier franchi depuis la dernière lecture → liseré qui PULSE UNE FOIS.
    // (Le 1er rendu n'est PAS une fête : patLastTier naît vide mais la classe
    // .pulse n'est posée que sur un franchissement VU entre deux rendus.)
    const pulse = tier > (patLastTier[pid] ?? 0) && patInit;
    if (!(pid in patLastTier) || tier > patLastTier[pid]) patLastTier[pid] = tier;
    const ifile = p.forme === 'carré' ? 'carre' : p.forme; // PAU1 : le FICHIER de l'icône (icone-patron-X.png)
    html += `<button class="pat-row${patOpen === pid ? ' sel' : ''}" type="button" data-p="${pid}">
      <img class="pat-ico${pulse ? ' pulse' : ''}" src="assets/interface/patrons/icone-patron-${ifile}.png" alt="" width="36" height="36">
      <span class="pat-meta">
        <span class="pat-name">${p.nom}</span>
        <span class="pat-style">${p.style}</span>
      </span>
      <span class="pat-count" title="cartes prises · palier"><b>${nCards}</b> ${PAT_TIER_N[tier]}</span>
    </button>`;
  }
  html += '</div>';

  // LES CARTES DU PATRON CHOISI — s'ouvrent dessous (clic ou survol d'une forme).
  if (patOpen) {
    const p = PATRONS[patOpen];
    let nCards = 0;
    const rows = [];
    for (const c of CARDS) { // cartes PRISES de ce patron — une ligne par carte
      const n = ownedCards.get(c.id) ?? 0;
      if (n === 0 || c.duo || c.patron !== patOpen) continue;
      nCards += n;
      rows.push(`<div class="pb-row" data-fiche="card:${c.id}">` +
        `<canvas class="pb-badge" data-b="${c.id}" width="52" height="52"></canvas>` +
        `<span class="pb-name">${c.name}</span><span class="pb-lv" title="rareté tenue">NIV ${n}/3</span></div>`);
    }
    for (const id of MODULE_ORDER) { // modules ACTIFS de ce patron (cristal = ◆)
      const m = ship.mods[id];
      if (MODULES[id].patron !== patOpen || m.lvl === 0) continue;
      rows.push(`<div class="pb-row" data-fiche="mod:${id}">` +
        `<i class="cap-dot" style="--uc:${MODULES[id].color}"></i>` +
        `<span class="pb-name">${MODULES[id].name}</span>` +
        `<span class="pb-lv">${m.lvl}/${MODULES[id].max}</span></div>`);
    }
    html += `<section class="pb-sec" style="--uc:${p.couleur}">
      <div class="pb-head">
        <canvas class="pb-ico" data-p="${patOpen}" width="56" height="56"></canvas>
        <span class="pb-pnom">${p.nom}</span>
        <span class="pb-count">${nCards} carte${nCards > 1 ? 's' : ''}</span>
      </div>
      ${rows.join('') || '<p class="pb-empty">aucune carte pour l\'instant</p>'}
    </section>`;
  }

  // X23 — LA SECTION « ◆ CRISTALLISÉS EST MORTE » : tout module ramassé est
  // permanent et son niveau se lit DÉJÀ à la ligne Build (pb-lv) — plus de
  // vitrine double, plus d'étiquette « cristal ».

  // LES DUOS ACTIFS — en dessous, en or (façon Hades : le duo est une fierté).
  const duos = CARDS.filter((c) => c.duo && (ownedCards.get(c.id) ?? 0) > 0);
  if (duos.length || duoCount() === 0) html += `<section class="pb-sec duos" style="--uc:var(--gold)"><h3 class="pb-h">Duos actifs (${duoCount()}/${SLOT_DUO})</h3>` +
    (duos.map((c) => `<span class="build-chip duo-ok" data-fiche="duo:${c.id}">✓ ${c.name}</span>`).join('') ||
      '<p class="pb-empty">deux cartes d\'un même dieu → un duo</p>') + '</section>';

  panelBuildEl.innerHTML = html;
  // Les icônes : BLITS des sprites pré-cuits (patron + badges), jamais un path.
  for (const cv of panelBuildEl.querySelectorAll('canvas.pb-ico'))
    drawPatronIcon(cv.getContext('2d'), 28, 28, cv.dataset.p, 46);
  for (const cv of panelBuildEl.querySelectorAll('canvas.pb-badge')) {
    const c = CARDS.find((x) => x.id === cv.dataset.b);
    if (c) drawCardBadge(cv.getContext('2d'), c, 52);
  }
  for (const cv of panelBuildEl.querySelectorAll('canvas.pb-evo')) // X16d : le pictogramme de l'évolution
    if (runEvo) drawEvoIcon(cv.getContext('2d'), runEvo.id, 56);
  patInit = true; // la colonne est POSÉE : les prochains paliers fêteront
}

// Clic : le patron bascule OUVERT / FERMÉ. Survol : la liste s'ouvre dessous
// (la direction artistique le dit — « survol/clic d'une forme »).
panelBuildEl.addEventListener('click', (ev) => {
  const r = ev.target.closest('[data-p]');
  if (!r) return;
  patOpen = patOpen === r.dataset.p ? null : r.dataset.p;
  renderPatronColumn();
  play('ui');
});
panelBuildEl.addEventListener('pointerover', (ev) => {
  const r = ev.target.closest('.pat-row');
  if (!r || r.dataset.p === patOpen) return;
  patOpen = r.dataset.p;
  renderPatronColumn();
});

// X10d — LES ONGLETS de la colonne DROITE (Atelier · Effets · Stats) :
// l'attribut data-tab decide ; le CSS n'affiche QUE le panneau posé.
const sideColREl = document.querySelector('#side-col-right');
for (const b of document.querySelectorAll('.side-tab')) {
  b.addEventListener('click', () => {
    sideColREl.dataset.tab = b.dataset.tab;
    for (const o of document.querySelectorAll('.side-tab')) o.classList.toggle('sel', o === b);
    play('ui');
  });
}

/** X10d — l'onglet EFFETS : capsules temporaires en cours (barre de durée),
 *  promesse de porte et secteur. Idem : signature d'abord (refreshPanels). */
function renderPanelEffets() {
  const fmtS = (x, n = 1) => x.toFixed(n).replace('.', ',');
  let eff = ''; // X23 : les MODULES ne sont plus des capsules — nuls qu'en
                // horloge (MIROIR, FANTÔME) et en promesses/secteur.
  if (ship.mirror > 0) // boosts de défense : mêmes barres, couleur capsule
    eff += `<div class="pa-eff" style="--uc:${POWERUPS.mirror.color}"><i class="cap-dot"></i>` +
      `<span class="pa-nom">MIROIR</span><span class="pa-bar"><i style="width:${(ship.mirror / BOOST_CAPS.mirror * 100).toFixed(0)}%"></i></span>` +
      `<span class="pa-secs num">${Math.ceil(ship.mirror)} s</span></div>`;
  if (ship.ghost > 0)
    eff += `<div class="pa-eff" style="--uc:${POWERUPS.fantome.color}"><i class="cap-dot"></i>` +
      `<span class="pa-nom">FANTÔME</span><span class="pa-bar"><i style="width:${(ship.ghost / BOOST_CAPS.ghost * 100).toFixed(0)}%"></i></span>` +
      `<span class="pa-secs num">${fmtS(ship.ghost)} s</span></div>`;
  // S1 : la PROMESSE de porte est MORTE — seul le SECTEUR reste (« pour quoi
  // on se bat » devient « où on en est »).
  const sec = SECTEURS[sectorOf(swarm.wave)];
  panelActiveEl.innerHTML = `
    <h3 class="pb-h">Capsules en cours</h3>
    ${eff || '<p class="pb-empty">aucun effet temporaire — ramasse des capsules</p>'}
    <h3 class="pb-h">Secteur</h3><p class="pa-promise"><b style="color:${sec.accent}">${sec.nom}</b> — vague ${Math.max(1, swarm.wave)}</p>`;
}

/** X10d — l'onglet STATS : les VALEURS RÉELLES lues des mêmes tables que le
 *  jeu, ATELIER compris. X10c : UN SEUL formateur court (fmt) partout — fini
 *  les « 25085,2 ●/s » ; le critique est PLAFONNÉ à 100 %, son surplus devient
 *  une ligne « +X % dégâts critiques ». */
function renderPanelStats() {
  const fx2 = (x) => x.toFixed(2).replace('.', ','); // « Vitesse ×0,95 » (décimales)
  const perSec = (RATE_BY_LEVEL[ship.mods.rapid.lvl] * ship.upFire * (1 + treeFx.cad)) / (FIRE_INTERVAL * ship.s.fireMul); // X14a1 : TIR PRESSÉ (nœud ✧ universel)
  // X23 — idem dpsTheorique : la DPS ÉQUIVALENTE de l'ESCADRILLE À L'APPEL.
  const ailDps = (raidLump() * raidFillMul()) / RAID_CHARGE_T; // S4 : compte TOUJOURS (ultime dès la vague 1)
  // X10c → X10d : la chance TOTALE de critique, PLAFONNÉE au plein.
  const cc = CRIT_CHANCE + cardStats.critC + gearFx.crit + treeFx.crit
    + (cardStats.flJugement && ship.surge >= 1 ? 0.3 : 0); // X14c1 JUGEMENT DE FER : au plafond, +30 %
  const critOver = Math.max(0, cc - 1); // le surplus devient de la PUISSANCE critique
  const stats = [
    ['Dégâts par tir', fmt(ship.s.dmg * ship.upDmg * ship.atlDmg)],
    ['Tirs par seconde', fmt(perSec * ship.atlFire)],
    ['Escadrille', `${fmt(ailDps)} dégâts/s (appel)`], // S4 : « ailiers » → L'APPEL — disponible dès la vague 1
    // O1 : « Or par seconde » est MORT (l'économie n'existe plus).
    // X10b FUSION : le panneau affiche les projectiles VISIBLES.
    ['Projectiles par tir', String(Math.min(5, Math.min(MAX_VOLLEY, SHOTS_BY_LEVEL[ship.mods.triple.lvl])))],
    ['Chance critique', `${Math.round(Math.min(1, cc) * 100)} %`],
    ...(critOver > 0 ? [['Dégâts critiques', `+${Math.round(critOver * 100)} %`]] : []),
    ['Vies', '♥'.repeat(Math.max(0, lives)) || '—'],
    ['Boucliers', ship.boucliers > 0 ? `${ship.boucliers}/${BOUCLIERS_MAX} ⬡ — arc élargi ±${DEFLECT.WIDE}°` : ship.glass ? '— (arc étroit ±20°)' : `— (arc ±${ship.arcHalf ?? DEFLECT.HALF}°)`],
    ['Vitesse', `×${fx2(ship.s.speedMul * ship.upSpeed)}`],
  ].map(([k, v]) => `<div class="pa-stat"><span>${k}</span><b>${v}</b></div>`).join('');
  panelStatsEl.innerHTML = `<h3 class="pb-h">Tes stats</h3>${stats}`;
}

// Les DEUX signatures : le DOM ne se reconstruit que si quelque chose A changé
// (prise de carte, capsule ramassée/expirée…). Les barres tournent au pas de
// 0,1 s — et refreshPanels est appelés 4 fois par seconde, JAMAIS par frame.
const PB_STATES = new Set(['playing', 'draft', 'build', 'atelier']); // X9a : l'état 'atelier' PAUSÉ doit aussi payer son rendu · S1 : 'doors'/'upgrade'/'module'/'shop' sont MORTS
let sigBuild = '';
let sigActive = '';

function refreshPanels() {
  if (!PB_STATES.has(state)) return; // panneaux cachés (titre, hangar, codex…)
  if (document.body.classList.contains('sp-open') &&
      (state === 'title' || state === 'hangar' || state === 'codex'))
    document.body.classList.remove('sp-open'); // la surcouche meurt hors du jeu
  let sb = '';
  for (const [id, n] of ownedCards) sb += `${id}${n};`;
  for (const id of MODULE_ORDER) { const m = ship.mods[id]; sb += `${m.lvl},`; } // X23 : plus de flag perma — tout est permanent
  sb += runEvo ? `evo:${runEvo.id};` : ''; // X16d : l'ÉVOLUTION tenue SIGNAURE le panneau MON BUILD
  if (sb !== sigBuild) { sigBuild = sb; renderPatronColumn(); lastFicheRow = null; }
  let sa = `${lives}|${ship.boucliers}|${ship.upDmg}|${ship.upFire}|` +
    `${swarm.wave}|`; // S1 : plus de porte promise (pendingDoor/doorKey sont MORTS) — la signature suit
  sa += `${ship.mirror.toFixed(1)}|${ship.ghost.toFixed(1)}|${cardStats.critC.toFixed(2)}`;
  // X9a-ter : les stats du panneau portent l'ATELIER (niveaux + DPS des
  // alliés) et l'OR PAR SECONDE — ils signent AUSSI le rendu.
  sa += `|${atl.canon}.${atl.cadence}.${atl.armement}.${atl.pouvoir}|`; // S4 : la forge a QUATRE lignes · O1 : « ●/s » est mort
  if (sa !== sigActive) { sigActive = sa; renderPanelEffets(); renderPanelStats(); }
  renderAtelier(); // X9a : la bourse et les niveaux — signature comparée dedans
}

setInterval(refreshPanels, 250); // X8a : le rythme MAXIMAL des panneaux (4 Hz)

function renderDraft() {
  draftTitleEl.textContent = draftTitle(); // S1 : « CHOISIS UNE CARTE » — ou le COFFRE du boss
  // Lignes CARTES : badge, nom et CADRE dans la couleur de la FAMILLE (X16a).
  // X4b DUOS : cadre BICOLOR (moitié par parent — --uc1/--uc2) et BLASON des
  // deux icônes cuites dans le badge (drawDuoBadge). X16a : la LETTRE de la
  // rareté OFFERTE colore le préfixe, le chiffre du niveau tenu est DANS la
  // phrase (cardText), et « en petit » le chiffre de la rareté SUIVANTE.
  // U2 §1 — DE VRAIES CARTES À LA SLAY THE SPIRE (maquette d1-cartes2) : la
  // gemme porte le CHIFFRE ROMAIN du niveau PROPOSÉ, le bandeau LE NOM, la
  // fenêtre d'illustration LE BADGE CUIT (recoloré selon l'ÈRE — inkOf),
  // l'étiquette LE TYPE, le cadre les VALEURS colorées (+ « → évolue en »),
  // les losanges LES CRANS de niveau. Le liséré (--rar) porte la rareté
  // offerte : commune gris · rare bleu · épique violet · légendaire or. La
  // carte visée se SOULÈVE (CSS). Les GESTES sont inchangés : mêmes classes
  // .pick-row, mêmes data-i, mêmes prises (clavier compris).
  const RAR_CLS = { c: 'rc', r: 'rr', e: 're', l: 'rl' };
  // U4b §5 — LA PREMIÈRE LETTRE EN MAJUSCULE : tout texte affiché sur une carte
  // commence par une majuscule (« le tir traverse 1 ennemi… » → « Le tir … »).
  const cap1 = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  const RAR_RIB = { c: 'Commune', r: 'Rare', e: 'Épique', l: 'Légendaire' }; // U4 §5 : LE RUBAN de rareté, en bas de carte
  // G2 (v0.49.3) : PATRON_TYPE EST MORT — « ÉCHO »/« CHAOS » sur une carte ne
  // veulent plus rien dire : le TYPE dit maintenant ce que la CARTE FAIT (cat).
  // L'encre du badge suit l'ÈRE : néon = la couleur de la FAMILLE (qui
  // rayonne), holo = le blanc projeté, réel = l'ambre des machines (d1).
  const inkOf = (fam) => (uiEraName === 'holo' ? '#e9fbff' : uiEraName === 'reel' ? '#ffb347' : fam);
  // Les crans de niveau EN LOSANGES (maquette d1) : .on = les niveaux TENUS,
  // .nx = le cran PROPOSÉ — le seul qui claque. `on` est aussi l'index .nx.
  const pipsHTML = (on, n) => { let s = ''; for (let k = 0; k < n; k++) s += `<i class="${k < on ? 'on' : k === on ? 'nx' : ''}"></i>`; return `<div class="card-pips">${s}</div>`; };
  let html = draftPicks.map((p, i) => {
    if (p.singu) { // SAUT2b — LA LIGNE SINGULARITÉ : la MÊME carte (mêmes classes,
                   // mêmes gestes), liseré LÉGENDAIRE or (.rl), gemme ✦, ruban
                   // « Unique » / « Cumulable ×N » — ni relance ni bannissement.
      const s = p.singu;
      return `
      <button class="pick-row card rl${i === draftSel ? ' sel' : ''}" type="button" data-i="${i}" style="--uc:#ffd166">
        <span class="card-gem num">✦</span>
        <div class="card-banner${s.name.length > 14 ? ' long' : ''}">${s.name}</div>
        <div class="card-art"><canvas width="144" height="144"></canvas></div>
        <div class="card-type">SINGULARITÉ</div>
        <div class="card-text"><span>${cap1(s.txt)}</span></div>
        <div class="card-rar">${s.once ? 'Unique' : singuP(s.id) ? `Cumulable ×${singuP(s.id) + 1}` : 'Cumulable'}</div>
      </button>`;
    }
    if (p.mod) { // L1 — LA ROW MODULE : le PROCHAIN niveau, dit par MOD_CARD_TEXT
                 // (modules.js — les VALEURS des tables) ; le badge EST LE glyphe
                 // de la capsule (drawModBadge), recoloré selon l'ère.
      const mk = MODULES[p.mod];
      const lvl0 = ship.mods[p.mod].lvl;   // niveau TENUS (0 : la PREMIÈRE carte)
      const next = lvl0 + 1;               // le niveau QUI VIENT — celui de la carte
      return `
      <button class="pick-row card rr ${i === draftSel ? 'sel' : ''}" type="button" data-i="${i}" style="--uc:${mk.color}">
        ${(banniesRestants > 0 && draftMode === 'carte') ? `<span class="ban-x" data-ban="${i}" title="Bannir cette ligne pour la partie (B)">✕ Bannir</span>` : ''}<!-- F1b — la croix tient SUR LES TROIS LIGNES (module MISSILE compris) tant qu'il reste un bannissement -->
        <span class="card-gem num">${ROMAN[next] ?? next}</span>
        <div class="card-banner${mk.name.length > 14 ? ' long' : ''}">${mk.name}</div>
        <div class="card-art"><canvas width="144" height="144"></canvas></div>
        <div class="card-type">ARME</div><!-- U2b §3 : les MODULES disent « ARME » -->
        <div class="card-text"><span>${kwHTML(cap1(MOD_CARD_TEXT[p.mod](next)))}</span>${pipsHTML(next - 1, mk.max)}</div><!-- U4b §5 : majuscule au rendu · REV-B : les losanges se dimensionnent sur le VRAI max du module (RAPID = 7 — les niveaux VI/VII s'affichaient à l'identique du V) -->
        <div class="card-rar">Rare</div><!-- U4 §5 : plus de « C — » ni « PERMANENT — gardé pour la run » dans le texte ; la rareté vit DANS le ruban -->
      </button>`;
    }
    if (p.surplus) { // LOOT1 — LE BONUS DE SURPLUS : une carte de BONUS — le badge
                     // cuit et la couleur de SA FAMILLE, l'étiquette « BONUS », pas
                     // d'« évolue en » : le bonus ne monte PAS, il se CUMULE.
      const sp = SURPLUS[p.surplus];
      const fam = CARDS.find((x) => x.id === sp.fam);
      const canBanS = banniesRestants > 0 && draftMode === 'carte';
      return `
      <button class="pick-row card ${RAR_CLS[p.rar] ?? 'rc'}${i === draftSel ? ' sel' : ''}" type="button" data-i="${i}" data-fiche="card:${sp.fam}" style="--uc:${cardColor(fam)}">
        ${canBanS ? `<span class="ban-x" data-ban="${i}" title="Bannir ce bonus pour la partie (B)">✕ Bannir</span>` : ''}
        <span class="card-gem num">∞</span>
        <div class="card-banner${sp.name.length > 14 ? ' long' : ''}">${sp.name}</div>
        <div class="card-art"><canvas width="144" height="144"></canvas></div>
        <div class="card-type">BONUS</div>
        <div class="card-text"><span>${cap1(sp.txt)}</span></div>
        <div class="card-rar">${RAR_RIB[p.rar] ?? 'Commune'}</div>
      </button>`;
    }
    const c = p.card;                          // X16a : le pick EST { card, rar }
    // U4 §5 — la rareté OFFERTE ne s'ÉCRIT plus dans le texte : le liseré
    // (RAR_CLS) et LE RUBAN (.card-rar) la portent déjà.
    const lvl = p.forge ? Math.min(3, (ownedCards.get(c.id) | 0) + 1) : (RAR_LVL[p.rar] ?? 1);
    // S3 — « → évolue en <NOM> » : CARTE D'ORIGINE d'une évolution DISPONIBLE
    // (ce vaisseau la porte, l'évolution n'est pas encore tenue) — à la 3ᵉ
    // prise, l'évolution partira TOUT SEULE. La mention vit DANS le cadre.
    const evoHint = !p.forge && !runEvo && (ownedCards.get(c.id) ?? 0) < 3
      ? EVOLUTIONS.find((e) => e.ship === curShipId() && e.carte === c.id)
      : null;
    // L'étiquette de type — U2b §3 : JAMAIS « undefined » (avant : curShip().nom
    // — champ INEXISTANT, les vaisseaux portent `name` → RAILS HUILÉS affichait
    // « undefined »). Ordre : le VAISSEAU PORTÉ par la carte (`per` — ses
    // exclusifs portent SON nom) · « LÉGENDAIRE » pour les DUOS, les évolutions
    // et l'or · G2 (v0.49.3) : LA CATÉGORIE de la carte (`cat` — Tir · Défense ·
    // Pouvoir · Mobilité · Contrôle · Or) : l'ancienne FAMILLE du patron (ÉCHO,
    // CHAOS…) place lieu. U4b §3 : repli « CARTE » — la pastille n'est JAMAIS vide.
    const typeLbl = ((c.duo || evoHint || p.rar === 'l') ? 'LÉGENDAIRE'
      : c.per?.[0] && VAISSEAUX[c.per[0]] ? VAISSEAUX[c.per[0]].name : '')
      || (c.cat ?? 'CARTE');
    // U4 — cardNext ne renvoie PLUS que la VALEUR du niveau suivant.
    const next = cardNext(c, lvl);             // '' quand il n'y a plus rien à monter
    // U4 §5 — LE CADRE PARLE AU JOUEUR : ligne 1 = l'EFFET, en phrase simple
    // (la RARETÉ ne s'y écrit PLUS — liseré + ruban .card-rar) ; ligne 2 =
    // « Niveau suivant : <valeur> », petite (15 px), couleur de la RARETÉ
    // SUIVANTE — seulement s'il y a un niveau suivant. Cartes ET FORGE : même format.
    const nextLine = next ? `<span class="card-next" style="color:${(RARITIES[RAR_ORDER[lvl]] ?? RARITIES.e).color}">Niveau suivant : ${next}</span>` : '';
    // F1 — BANNISSEMENT : la croix (F1b : SOUS la carte, centrée — le nom n'est
    // plus caché), sur TOUTES les lignes du pool (« CHOISIS UNE CARTE » — cartes
    // ET modules), hors forge, tant qu'il en reste.
    const canBan = banniesRestants > 0 && draftMode === 'carte' && !p.forge;
    let txt;
    if (p.forge) { // U4 — la FORGE dit l'EFFET au niveau visé ; la rareté CIBLE vit dans le ruban
      txt = kwHTML(cap1(cardText(c, lvl))); // U4b §5 : majuscule au rendu
    } else {
      txt = `${kwHTML(cap1(cardText(c, lvl)))}${runEvo && c.id === runEvo.carte ? ` <b>RENFORCE ton ${runEvo.nom} (+15 %)</b>` : ''}${evoHint ? ` <span class="pick-evo">→ évolue en ${evoHint.nom}</span>` : ''}`;
    }
    return `
      <button class="pick-row card ${RAR_CLS[p.rar] ?? 'rc'}${c.duo ? ' duo' : ''} ${i === draftSel ? 'sel' : ''}" type="button" data-i="${i}" data-fiche="${c.duo ? 'duo:' : 'card:'}${c.id}" style="--uc:${cardColor(c)}">
        ${canBan ? `<span class="ban-x" data-ban="${i}" title="Bannir cette carte pour la partie (B)">✕ Bannir</span>` : ''}<!-- F1 : la croix du bannissement — clic propre, n'intercepte PAS celui de la carte -->
        <span class="card-gem num">${ROMAN[lvl] ?? lvl}</span>
        <div class="card-banner${c.name.length > 14 ? ' long' : ''}">${c.name}</div><!-- U4 §1 : > 14 caractères → classe .long (19 px) — le nom ne se ROGNE plus -->
        <div class="card-art"><canvas width="144" height="144"></canvas></div>
        <div class="card-type">${typeLbl}</div>
        <div class="card-text"><span>${txt}</span>${nextLine}${pipsHTML(lvl - 1, 3)}</div>
        <div class="card-rar">${RAR_RIB[p.rar] ?? 'Commune'}</div><!-- U4 §5 : LE RUBAN de rareté, en bas de carte -->
      </button>`;
  }).join('');
  // L1 : la « ligne du coffre » (X23 — « ⬦ TRIPLE +1 ») EST MORTE : le COFFRE
  // DU BOSS n'ajoute plus de ligne — son écran EST fait des 3 cartes offertes
  // (RARE minimum, posées par rollScreen). Plus de bestCrystalTarget non plus.
  draftCardsEl.innerHTML = html;
  const els = [...draftCardsEl.querySelectorAll('button')];
  els.forEach((el, i) => {
    if (i < draftPicks.length) { // S3 : plus de rows ÉVOLUTION — badges modules et cartes
      const g2 = el.querySelector('canvas').getContext('2d');
      const p = draftPicks[i];
      if (p.singu) { // SAUT2b : le pictogramme de la SINGULARITÉ, cuit à la volée
        drawSinguBadge(g2, p.singu.id);
      } else {
        // U2 §1 : les icônes ACTUELLES DES CARTES, recolorées selon l'ÈRE —
        // néon : la couleur de la famille ; holo : le blanc projeté ; réel :
        // l'ambre des machines (maquette d1-cartes2). LOOT1 : un SURPLUS porte
        // le badge cuit de la carte de SA FAMILLE (dégâts / cadence / bouclier).
        const famCard = p.surplus ? CARDS.find((x) => x.id === SURPLUS[p.surplus].fam) : null;
        const ink = inkOf(p.mod ? MODULES[p.mod].color : cardColor(famCard || p.card));
        if (p.mod) drawModBadge(g2, p.mod, 144, ink); // L1 : le glyphe de la capsule
        else if (famCard) drawCardBadge(g2, famCard, 144, ink); // LOOT1 : le badge de famille
        else drawCardBadge(g2, p.card, 144, ink);
      }
    }
    el.addEventListener('click', () => takeDraftRow(i)); // souris / doigt direct
    const bx = el.querySelector('.ban-x');               // F1 : la croix NE PREND PAS la carte — elle BANNIT
    if (bx) bx.addEventListener('click', (ev) => { ev.stopPropagation(); doBan(i); });
  });
  // F1 — LA LIGNE D'OUTILS SOUS LES CARTES (langage des ères : .key comme la
  // forge) : « Relancer (R) · N » grisé à 0, « Bannir : N ». SAUT2b — l'écran de
  // SINGULARITÉ n'a NI relance NI bannissement : les deux boutons SE CACHENT.
  if (draftRerollBtn) { draftRerollBtn.hidden = singuOpen; draftRerollBtn.textContent = `Relancer (R) · ${relances}`; draftRerollBtn.disabled = relances <= 0 || singuOpen; }
  if (draftBanBtn) { draftBanBtn.hidden = singuOpen; draftBanBtn.textContent = `Bannir : ${banniesRestants}`; draftBanBtn.disabled = banniesRestants <= 0 || singuOpen; }
}

/** X16d — LE PICTOGRAMME D'UNE ÉVOLUTION (gros, dans la row du draft ; petit,
 *  en tête du panneau MON BUILD). Des FORMES CUITES À LA VOLÉE — hors boucle
 *  chaude (draft et build ne se rendent QUAND quelque chose change). */
function drawEvoIcon(g, id, S) {
  const c = g.canvas.width; // le canvas porte SA taille (144 draft · 56 build)
  g.clearRect(0, 0, c, c);
  const u = c / 144;                   // unité : tout se dessine en 144²
  g.save();
  g.scale(u, u);
  g.strokeStyle = '#ffd166'; g.fillStyle = '#ffd166';
  g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round';
  const line = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  switch (id) {
    case 'laser': // le RAYON vertical : cœur épais + halo fin
      g.globalAlpha = 0.4; g.lineWidth = 16; line(72, 130, 72, 14);
      g.globalAlpha = 1; g.lineWidth = 7; line(72, 130, 72, 14);
      break;
    case 'aiguilles': // l'ÉVENTAIL : 9 aiguilles fines sur ±35°
      for (let k = -4; k <= 4; k++) { const a = k * 0.152; line(72, 118, 72 + Math.sin(a) * 96, 118 - Math.cos(a) * 96); }
      break;
    case 'nuage': // la NUÉE : 8 micro-missiles en essaim
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.beginPath(); g.arc(72 + Math.cos(a) * 34, 72 + Math.sin(a) * 34, 8, 0, 7); g.fill(); }
      break;
    case 'misis': // le missile qui ÉLECTRISE : plomb + zigzag
      line(72, 122, 72, 60); g.lineWidth = 5;
      g.beginPath(); g.moveTo(72, 60); g.lineTo(94, 38); g.lineTo(80, 34); g.lineTo(106, 12); g.stroke();
      break;
    case 'eclairs': // l'ARC qui SAUTE : 3 maillons en zigzag
      g.beginPath(); g.moveTo(20, 116); g.lineTo(56, 74); g.lineTo(84, 92); g.lineTo(124, 30); g.stroke();
      for (const [x, y] of [[20, 116], [56, 74], [84, 92], [124, 30]]) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
      break;
    case 'glace': // le CRISTAL de gel : flocon six bras
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; line(72, 72, 72 + Math.cos(a) * 46, 72 + Math.sin(a) * 46); }
      break;
    case 'flammes': // le CÔNE de flamme : trompe + cœur
      g.beginPath(); g.moveTo(72, 126); g.lineTo(30, 22); g.lineTo(114, 22); g.closePath(); g.globalAlpha = 0.5; g.fill();
      g.globalAlpha = 1; g.beginPath(); g.moveTo(72, 126); g.lineTo(30, 22); g.lineTo(114, 22); g.closePath(); g.stroke();
      break;
    case 'ondeb': // l'ONDE : arcs concentriques qui figent
      for (const r of [26, 48, 70]) { g.beginPath(); g.arc(72, 120, r, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
      break;
    case 'dronel': // les DRONES en formation qui TIRENT : 3 hexes + rayons
      for (const dx of [-38, 0, 38]) { g.beginPath(); g.arc(72 + dx, 46, 10, 0, 7); g.fill(); line(72 + dx, 58, 72 + dx, 122); }
      break;
    case 'drono': // le KAMIKAZE : l'astre qui EXPLOSE
      g.beginPath(); g.arc(72, 72, 20, 0, 7); g.fill();
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; line(72 + Math.cos(a) * 30, 72 + Math.sin(a) * 30, 72 + Math.cos(a) * 52, 72 + Math.sin(a) * 52); }
      break;
    case 'onded': // l'ONDE DE CHOC : le double anneau qui remplace les éclats
      g.beginPath(); g.arc(72, 72, 30, 0, 7); g.stroke();
      g.globalAlpha = 0.5; g.beginPath(); g.arc(72, 72, 54, 0, 7); g.stroke();
      break;
    case 'cryo': // la BOMBE CRYO : l'étoile gelée dans son anneau
      g.beginPath(); g.arc(72, 72, 58, 0, 7); g.stroke();
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + 0.26; line(72, 72, 72 + Math.cos(a) * 36, 72 + Math.sin(a) * 36); }
      break;
    default: g.beginPath(); g.arc(72, 72, 40, 0, 7); g.stroke();
  }
  g.restore();
}

/** Valide la ligne visée : carte ou module (S3 : l'évolution ne se CHOIT
 *  plus — noteCardTake la déclenche). S1 : chaque prise compte dans
 *  `cardChoices` — la sonde __probe la lit (chx). */
function takeDraftRow(i) {
  if (state !== 'draft') return;
  const p = draftPicks[i];
  if (!p) return;
  if (p.singu) { takeSingularite(p.singu); closeDraft(); return; } // SAUT2b — la prise s'applique, la course reprend (singuOpen meurt dans closeDraft)
  cardChoices++; // S1 : un CHOIX de plus dans la partie (__probe chx)
  if (p.mod) takeModule(p.mod); // L1 : « TRIPLE III » — +1 niveau du module, PERMANENT
  else if (p.surplus) takeSurplus(p.surplus); // LOOT1 : le BONUS DE SURPLUS entre DIRECTEMENT en jeu
  else if (p.forge) forgeCard(p.card); // X16a2 : la FORGE monte LA CARTE D'UN CRAN (C → R → E)
  else takeCard(p.card, p.rar);   // X10a : la carte se PREND À SA RARETÉ OFFERTE — plus d'écran « REMPLACER ? »
  if (dbChoixCur) dbChoixCur.prise = p.mod ? 'mod:' + p.mod : (p.surplus ? SURPLUS[p.surplus].id : (p.card ? p.card.id : null)); // DB1 / LOOT1 : la PRISE de cet écran
  primeCardPend = false; // F2 : la promesse RARE est TENUE — une seule offre
  closeDraft();
}

/** F1 — RELANCE : une relance PAIE, les 3 lignes OFFERTES sont retirées et
 *  d'autres tirées (MÊME mode, MÊMES options de coffre), en évitant si possible
 *  les ids déjà vus. Pool épuisé → l'offre tient (mieux que rien). Son `ui`. */
function doReroll() {
  if (state !== 'draft' || relances <= 0 || singuOpen) return; // SAUT2b — l'écran de SINGULARITÉ ne se relance PAS
  relances--;
  if (dbChoixCur) dbChoixCur.relance++; // DB1 : une relance DE PLUS sur cet écran
  const seen = new Set(draftPicks.map(lootKey)); // LOOT1 : les surplus portent 'sur:' — la relance tire 3 nouvelles lignes
  const fresh = rollScreen(draftMode, seen);
  if (fresh.length && !draftPicks.every((p, k) => fresh[k] === p)) draftPicks = fresh;
  bumpPrimeRare(); // F2 PRIME : la relance GARDE la promesse
  draftSel = Math.min(Math.max(0, draftSel), draftPicks.length - 1);
  play('ui');
  renderDraft();
}

/** F1 — BANNISSEMENT : la carte visée (au doigt ou au B) quitte le pool POUR
 *  LA PARTIE — rollDraft la filtre désormais — et est remplacée IMMÉDIATEMENT
 *  par une autre carte tirée. Le bannissement se consomme ; à 0, les croix
 *  disparaissent (renderDraft). F1b — une LIGNE MODULE (MISSILE…) se bannit
 *  AUSSI : elle quitte le pool des modules pour la partie, et sa place est
 *  reprise par une nouvelle offre (carte OU module). */
function doBan(i) {
  if (state !== 'draft' || banniesRestants <= 0) return;
  const p = draftPicks[i];
  if (!p || p.forge || draftMode !== 'carte' || !(p.mod || p.surplus || p.card)) return; // forge/coffre : rien à bannir · LOOT1 : un SURPLUS se bannit
  banniesRestants--;
  bannies.add(p.mod ? 'mod:' + p.mod : (p.surplus ? 'sur:' + p.surplus : p.card.id)); // F1b / LOOT1 — module : clé 'mod:<id>' · surplus : clé 'sur:<type>' (jamais un id de carte)
  if (dbChoixCur && (p.surplus || p.card)) dbChoixCur.bannie = p.surplus ? SURPLUS[p.surplus].id : p.card.id; // DB1 / LOOT1 : ce qui BANNIT cet écran
  // Remplacement : hors BANNIES et hors lignes DÉJÀ À L'ÉCRAN (les deux en un
  // Set — les clés 'mod:' n'y gênent pas). Pool vide : la carte bannie tient.
  const merged = new Set(bannies);
  for (const q of draftPicks) merged.add(lootKey(q)); // LOOT1 : les surplus portent 'sur:' — ils ne gênent pas
  if (p.mod || p.surplus) { // F1b / LOOT1 — un MODULE ou un SURPLUS banni laisse sa place à UNE NOUVELLE offre
    const fresh = rollScreen(draftMode, merged);
    if (fresh.length) draftPicks[i] = fresh[0]; // jamais le module banni — rollScreen exclut merged
  } else {
    const ownedGet = (id) => ownedCards.get(id) ?? 0;
    const repl = rollDraft(ownedGet, 1, curShipId(), Math.min(20, (swarm.wave / 5) | 0), merged);
    if (repl.length) draftPicks[i] = { card: repl[0].card, rar: repl[0].rar };
  }
  draftSel = Math.min(Math.max(0, i), draftPicks.length - 1);
  play('ui');
  renderDraft();
}

draftRerollBtn?.addEventListener('click', () => doReroll()); // F1 : les boutons de la ligne d'outils
draftBanBtn?.addEventListener('click', () => doBan(draftSel));

// ——— SAUT2b : L'ÉCRAN DE SINGULARITÉ + LES PRISES + LES HORLOGES ————————————

/** SAUT2b — sautGo l'appelle APRÈS le retour en jeu (contrat SAUT2a : « il
 *  porte SON état ; sinon rien, pas d'erreur »). OUVRE l'écran sur 3 SINGULARITÉS
 *  tirées au hasard parmi les disponibles (les « une fois » prises sortent du
 *  pool ; les cumulables restent) — le MÊME écran que les cartes (mêmes lignes
 *  .pick-row, même clavier ← → + Espace/Entrée) : l'état 'draft' fige le monde,
 *  la prise (takeDraftRow → takeSingularite) le reprend. */
window.__openSingularite = () => {
  if (state !== 'playing') return; // seulement depuis le jeu — l'appel de sautGo
  const pool = SINGUS.filter((s) => !s.once || !singuP(s.id));
  if (!pool.length) return;        // plus rien du tout : pas d'écran mort
  const picks = [];
  while (picks.length < 3 && pool.length) picks.push(pool.splice((Math.random() * pool.length) | 0, 1)[0]);
  singuOpen = true;
  draftPicks = picks.map((s) => ({ singu: s })); // les lignes portent .singu — takeDraftRow lit
  draftSel = 0;
  renderDraft();          // « CHOISIS UNE SINGULARITÉ » — cartouches or, rubans lisibles
  setState('draft');      // le monde se fige ; la course reprend au CHOIX
  play('ui');
};

/** SAUT2b — UNE SINGULARITÉ EST PRISE : comptée dans `singuRun` (stats de la
 *  run), puis POSÉE. Les effets « une fois » (jumeau, echo, ultime, deflante-
 *  route, trou noir) se lisent EN DIRECT ; les instantanés s'appliquent ICI ;
 *  `multi` est REJOUÉ par recardAll, `forge` cuit dans les niveaux tenus. */
function takeSingularite(s) {
  singuRun.n[s.id] = (singuRun.n[s.id] | 0) + 1;
  lastCardId = 'singu:' + s.id; // le filet NAN nomme LA SINGULARITÉ responsable
  if (s.id === 'coeur') {       // +2 VIES MAX · SOIN COMPLET · annulation par vague
    lifeCapB += 2;
    lives = MAX_LIVES + lifeCapB; // le soin REMPLIT jusqu'au nouveau plafond
    singuCoeurW = true;          // l'annulation est prête pour CETTE vague
    particles.burst(ship.x, ship.y, '#ffd166', 24); // la gerbe dorée
    spawnPickLabel(`CŒUR D'ÉTOILE ×${singuP('coeur')}`, '#ffd166', ship.x, ship.y - 58);
  } else if (s.id === 'forge') { // TOUTES les cartes tenues montent d'un cran…
    for (const [id, lvl] of [...ownedCards]) ownedCards.set(id, Math.min(3, (lvl | 0) + 1));
    recardAll();                 // …puis UNE seule réécriture du build (école forgeCard)
    syncPatronGear(true);        // la carte pèse sur ses greffes (palier ?)
    spawnPickLabel(`FORGE COSMIQUE ×${singuP('forge')}`, '#ffd166', ship.x, ship.y - 58);
  } else if (s.id === 'multi') { // ×2 dégâts PERMANENTS — recardAll rejoue LE TOTAL
    ship.upDmg *= 2;
    spawnPickLabel(`×${fmtMul(2 ** singuP('multi'))} DÉGÂTS`, '#ffd166', ship.x, ship.y - 58);
  } else {                       // jumeau / echo / ultime / deferlante / trounoir :
    spawnPickLabel(s.name, '#ffd166', ship.x, ship.y - 58); // pris — lus en direct (horloges)
  }
  play('upgrade');               // le verre qui monte — comme la forge
}

/** SAUT2b — LE PICTOGRAMME d'une SINGULARITÉ : forme CUITA À LA VOLÉE dans le
 *  canvas de sa ligne (hors boucle chaude — même esprit que drawEvoIcon). Or
 *  néon, zéro image : des traits. */
function drawSinguBadge(g, id) {
  const c = g.canvas.width;      // le canvas porte SA taille (144 draft)
  g.clearRect(0, 0, c, c);
  const u = c / 144;             // unité : tout se dessine en 144²
  g.save();
  g.scale(u, u);
  g.strokeStyle = '#ffd166'; g.fillStyle = '#ffd166';
  g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round';
  const tri = (cx, cy, r) => { g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r * 0.9, cy + r * 0.8); g.lineTo(cx - r * 0.9, cy + r * 0.8); g.closePath(); g.stroke(); };
  switch (id) {
    case 'jumeau':               // les DEUX vaisseaux — l'un fantôme (le miroir)
      tri(46, 80, 30); g.globalAlpha = 0.45; tri(98, 80, 30); g.globalAlpha = 1;
      break;
    case 'echo':                 // la salve qui SE RÉPÈTE : trois fronts décalés
      for (let k = 0; k < 3; k++) { g.globalAlpha = 1 - k * 0.32; g.beginPath(); g.arc(46 + k * 17, 72, 30 - k * 5, -Math.PI / 2.6, Math.PI / 2.6); g.stroke(); }
      g.globalAlpha = 1;
      break;
    case 'ultime':               // l'anneau DOUBLE : deux appels, une jauge
      g.beginPath(); g.arc(58, 72, 34, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = 0.5; g.beginPath(); g.arc(88, 72, 34, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = 1;
      break;
    case 'coeur':                // le CŒUR D'ÉTOILE : l'éclat à huit branches
      for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 4; g.beginPath(); g.moveTo(72 - Math.cos(a) * 52, 72 - Math.sin(a) * 52); g.lineTo(72 + Math.cos(a) * 52, 72 + Math.sin(a) * 52); g.stroke(); }
      break;
    case 'deferlante':           // LA DÉFERLANTE : trois crêtes qui montent
      for (let k = 0; k < 3; k++) { const y = 112 - k * 34; g.beginPath(); g.moveTo(34, y); g.lineTo(72, y - 20); g.lineTo(110, y); g.stroke(); }
      break;
    case 'trounoir':             // le cœur sombre dans son anneau d'accrétion
      g.globalAlpha = 0.5; g.beginPath(); g.arc(72, 72, 46, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = 1; g.beginPath(); g.arc(72, 72, 19, 0, Math.PI * 2); g.fill();
      break;
    case 'forge':                // le diamant qui MONTE : un cran de rareté de plus
      g.beginPath(); g.moveTo(72, 50); g.lineTo(106, 84); g.lineTo(72, 118); g.lineTo(38, 84); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(52, 34); g.lineTo(72, 18); g.lineTo(92, 34); g.stroke();
      break;
    case 'multi':                // ×2 — LE CHIFFRE dit tout
      g.font = '800 74px ui-monospace, Menlo, monospace';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('×2', 72, 78);
      break;
    default: g.beginPath(); g.arc(72, 72, 40, 0, Math.PI * 2); g.stroke();
  }
  g.restore();
}

/** SAUT2b — ÉCHO TEMPOREL : les salves dont l'heure est venue sont REJOUÉES
 *  depuis la MÊME position (le POOL réserve — zéro allocation). L'anneau est un
 *  tampon PRÉ-ALLOUÉ : rien ne naît par frame. */
function singuEchoTick(wdt) {
  for (const r of ECHO_RING) {
    if (r.t <= 0) continue;
    r.t -= wdt;
    if (r.t > 0) continue;
    r.t = -1;
    const b = makeBullet(r.x, r.y, r.vy, r.color, r.dmg);
    b.vx = r.vx; b.vy = r.vy;    // LE MÊME VOL — 0,3 s plus tard, même place
    if (r.w) { b.w = r.w; b.h = r.h; }
    stampRicochet(b);            // X28 : le repasse REBONDIT comme l'original
    bullets.push(b); trimHoming();
  }
}

/** SAUT2b — les HORLOGES des SINGULARITÉS (une fois par frame, en jeu — juste
 *  après dflTick) :
 *  · CHAQUE VAGUE naissante ré-arme le CŒUR et lance DÉFERLANTE D'OUVERTURE ;
 *  · DOUBLE ULTIME : le second déclenchement tombe 1 s après le premier ;
 *  · ÉCHO TEMPOREL : les REPASSES se rejouent ;
 *  · TROU NOIR : toutes les 10 s il naît LA PLUS DENSE part — 2 s d'attraction,
 *    de morsure (5× un tir par seconde) et d'effacement des tirs ennemis. */
function singuTick(wdt) {
  const w = swarm.wave | 0;
  if (w !== singuWaveSeen) {                        // ——— UNE VAGUE NAÎT
    singuWaveSeen = w;
    singuCoeurW = true;                             // le CŒUR se ré-arme par vague
    if (singuP('deferlante') && dflT <= 0) {        // DÉFERLANTE D'OUVERTURE (15 s)
      dflT = SINGU_DEF_S; ship.dfl = true; musicDefl(true);
    }
  }
  if (singuP('ultime') && singuUltRe > 0) {         // ——— DOUBLE ULTIME : le REPASSE
    singuUltRe -= wdt;
    if (singuUltRe <= 0) { singuUltRe = -1; raidLaunch(true); }
  }
  if (singuP('echo')) singuEchoTick(wdt);           // ——— ÉCHO TEMPOREL : les salves
  if (!singuP('trounoir')) return;                  // ——— TROU NOIR
  if (trOn > 0) {
    trOn -= wdt; bhBiteT += wdt;
    const bite = bhBiteT >= BH_BITE;                // les morsures tombent PAR TICKS
    if (bite) bhBiteT -= BH_BITE;
    const dps = (swarm.shotDmg || 1) * TR_BITE;     // 5× les dégâts d'un tir / seconde
    for (const e of swarm.enemies) {                // attire + mord — zéro allocation
      if (e.dead || e.isBoss) continue;             // le BOSS reste ancré à sa loi
      const dx = trX - e.x, dy = trY - e.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > BH_R * BH_R) continue;
      const d = Math.sqrt(d2) || 1;
      e.x += (dx / d) * TR_PULL * wdt;              // VERS SON CENTRE
      e.y += (dy / d) * TR_PULL * wdt;
      if (bite && e.hit(dps * BH_BITE, true, 0)) onEnemyKilled(e);
    }
    const er2 = BH_ERASE * BH_ERASE;
    for (const b of ebullets) {                     // les tirs ennemis sont EFFACÉS
      if (b.dead) continue;                         // (la compaction les rend AU POOL)
      const dx = b.x - trX, dy = b.y - trY;
      if (dx * dx + dy * dy < er2) b.dead = true;
    }
  } else if ((trT -= wdt) <= 0 && swarm.enemies.length) {
    trT = TR_EVERY;                                 // ——— toutes les 10 s : LA PART DENSE
    let bn = -1;
    for (const e of swarm.enemies) {
      if (e.dead || (e.enterT ?? 0) > 0) continue;
      let c = 0;                                    // voisins sous ±160 px (boîte, sans tri)
      for (const o of swarm.enemies) if (!o.dead && Math.abs(o.x - e.x) < 160 && Math.abs(o.y - e.y) < 160) c++;
      if (c > bn) { bn = c; trX = e.x; trY = e.y; }
    }
    if (bn > 0) { trOn = TR_DUR; bhBiteT = 0; particles.burst(trX, trY, '#b388ff', 16); play('coreHit', 0.7, 1); }
    else trT = 1;                                   // ciel vide : on réessaie vite
  }
}

/** L1 — LA CARTE DE MODULE PRISE : +1 NIVEAU du module — PERMANENT pour la
 *  run (addModule plafonne à MODULES[id].max et crie onBuildChange — le BUILD
 *  suit). Le son est celui du VERRE qui monte : la récompense des cristaux
 *  d'autrefois (X23) — le niveau pris ne redescend JAMAIS. L1 tue au passage
 *  la « ligne du coffre » (bestCrystalTarget, MORTE) : le COFFRE DU BOSS
 *  offre maintenant 3 cartes de RARE MINIMUM — les modules se prennent DANS le
 *  pool, comme toutes les autres cartes. */
function takeModule(id) {
  const mk = MODULES[id];
  ship.addModule(id);                    // le niveau MONTE — et ne redescend jamais
  const lvl = ship.mods[id].lvl;
  play('crystal');                       // le verre qui monte (la récompense du cristal)
  spawnFlash(ship.x, ship.y, 90);
  spawnPickLabel(`${mk.name} ${ROMAN[lvl] ?? lvl}`, mk.color, ship.x, ship.y - 24);
}

/** S3 — LA PRISE D'UNE CARTE COMPTE : à la 3ᵉ prise (draft OU forge), si une
 *  ÉVOLUTION de CE vaisseau est liée à cette carte d'origine, elle SE
 *  DÉCLENCHE TOUT SEULE — plus de ligne à choisir : annonce centrale «
 *  ÉVOLUTION : <NOM> » (style DUO ACTIVÉ) + la mise en scène X16i de
 *  takeEvolution (toast EN GRAND, flashs dorés, étincelles, son LOURD). UNE
 *  SEULE évolution par run : la première atteinte — prendre ensuite l'AUTRE
 *  carte d'origine 3 fois ne la remplace PAS (garde de takeEvolution).
 *  S3c — LE COMPTEUR RATTRAPE LES SAUTS : un draft RARE/ÉPIQUE pose la carte
 *  d'un COUP à 2 ou 3 niveaux — sans ça, le total des PRISES reste sous 3 et
 *  l'évolution est morte pour cette carte (la forge s'arrête au niveau 3).
 *  Le compteur vaut donc max(NB DE PRISES, NIVEAU TENU) — toute carte qui
 *  ATTEINT SON NIVEAU PLEIN a reçu ses trois crans : l'évolution part. Le
 *  vaisseau se lit via curShipId() — LA source d'id de la mention ; le test
 *  est `n < 3` (la garde runEvo tient toujours « UNE SEULE par run »). */
function noteCardTake(c) {
  const n = Math.max((cardTakes.get(c.id) ?? 0) + 1, ownedCards.get(c.id) | 0);
  cardTakes.set(c.id, n);
  if (n < 3 || runEvo) return; // la TROISIÈME prise — et l'évolution libre
  const ev = EVOLUTIONS.find((e) => e.ship === curShipId() && e.carte === c.id);
  if (ev) { announce(`ÉVOLUTION : ${ev.nom}`); takeEvolution(ev); }
}

/** X16a : la PRISE normalisée — une carte entre À SON NIVEAU DE RARETÉ (un
 *  seul niveau, jamais de pile), apply rejoué au niveau, fêtes en plus. */
function takeCard(c, rar) {
  const lvl = RAR_LVL[rar] ?? 1; // les DUOS ('l') n'ont qu'un seul état : niveau 1
  ownedCards.set(c.id, lvl);
  lastCardId = c.id; // X7d : le filet NAN nomme LA carte responsable
  if (!codexCardRun[c.id]) { codexCardRun[c.id] = true; codexDirty = true; } // X6b : carte PRISE — drapeau pré-alloué, disque en fin de run
  buildDirty = true; // W2 : la carte ajoute ses points au build
  syncPatronGear(true); // X4c : la carte pèse sur ses greffes (palier ?)
  c.apply(G, lvl); // le hook se branche sur le BUS ici — jamais en combat
  if (c.duo) announce(`DUO ACTIVÉ : ${c.name}`); // X7a : le duo s'ANNONCE au centre
  if (cardStats.resoSyn) recalcReso(); // X6c RÉSONANCE : le mul suit les cartes SPIRALE tenues
  play('upgrade');
  checkEvolutions();
  noteCardTake(c); // S3 : la prise COMPTE — à la 3ᵉ, l'évolution liée part TOUT SEUL
}

/** LOOT1 — LA PRISE D'UN BONUS DE SURPLUS : FEU et CADENCE se CUMULENT sans fin
 *  (le compteur `surplusRun` est REJOUÉ par recardAll — rien ne se perd au
 *  remplacement d'une carte) ; le BOUCLIER saute IMMÉDIATEMENT (même code que
 *  la capsule — plafond BOUCLIERS_MAX). Banni, il quitte l'écran POUR LA PARTIE. */
function takeSurplus(s) {
  const sp = SURPLUS[s];
  if (s === 'bouclier') {
    ship.boucliers = Math.min(BOUCLIERS_MAX, ship.boucliers + 1);
    particles.burst(ship.x, ship.y + 8, POWERUPS.shield.color, 6);
    spawnPickLabel('+1 BOUCLIER', POWERUPS.shield.color, ship.x, ship.y - 52);
    play('ui');
  } else {
    surplusRun[s]++;
    recardAll(); // REV-B : le surplus doit s'appliquer IMMÉDIATEMENT (rejoue les piles tenant)
    spawnPickLabel(sp.name, cardColor(CARDS.find((x) => x.id === sp.fam)), ship.x, ship.y - 40);
    play('upgrade');
  }
}

// ——— X10a : duoCount survit (la ligne DUOS du panneau compte SLOT_DUO) — les
// emplacements par couleur, distinctCards/colorFull/openReplace/takeRepRow/
// doReplace/cancelReplace et l'écran « REMPLACER ? » sont ANNULÉS.
/** Duos tenus (leur propre ligne — SLOT_DUO maximum). */
function duoCount() {
  let n = 0;
  for (const c of CARDS) if (c.duo && (ownedCards.get(c.id) ?? 0) > 0) n++;
  return n;
}

/** X9d — RECALCUL TOTAL des effets de cartes : utility gardée (recardAll) —
 *  build (remplacement), ship / cardStats / BUS repartent des piles qui
 *  RESTENT. Les champs SHIP mutés par les cartes (GÉOMÉTRIE, FRÉNÉSIE, GLAS,
 *  CANON DE VERRE, DOUBLE CRISTAL) repartent de la BASE posée au lancement
 *  (cardBase — bonus hangar/vaisseau inclus) ; la pénalité FRÉNÉSIE « coups
 *  encaissés » se perd au recalcul (assume : c'est une vérité RECALÉE,
 *  pas un historique). Les évolutions déjà obtenues RESTENT (generosité —
 *  leur condition se reverra au prochain pick). */
function recardAll() {
  cardStats = freshCardStats();
  G.stats = cardStats; // les hooks lisent G.stats — il faut le RECÂBLER
  clearBus();          // X9d : les hooks des piles partent — les RESTAURANTS les re-poseront
  // Les GLOBALS mutés par des apply (mêmes remises à zéro que resetCardRun) :
  // sans elles, un ^= et un += s'accumuleraient sur la valeure déjà grossie.
  CONTROL_HOOK.quadW = 1;
  STRIKE_HOOK.eliteMul = 1;
  STRIKE_HOOK.execFrac = 0;
  BLEED_HOOK.d = 0;
  ship.sideW = SIDE_SHOT_W; // X4b : SALVE PARFAITE meurt avec la carte…
  ship.sideN = 0;           // X14c1 : idem resetCardRun — les champs EXCLUSIFS
  ship.multiN = 0;          // REV-B : MULTI-TIR / ESSAIMD — idem (voir resetCardRun)
  ship.composeP = false;    // repartent NUFS avant de RE-JOUER les apply tenus.
  ship.echoP = false;
  ship.evoBoost = 1;       // X16i : LE RENFORT D'ÉVOLUTION repart NU (les apply
                           // le reposent en ABSOLU — recard sûr).
  ship.megaP = false;      // (Les mutations mfx — missileN, droneBonus… — sont
  ship.megaEvery = 0;      // Q2b MÉGA-OBUS (de-mega) : la période repart NUVE.
  ship.cueSalves = 0;      //  idempotentes ou plafonnées : recardAll les sûr.)
  ship.markT = 0; ship.marked2 = null; ship.markMulX = 1; ship.jumpN = 0; // + C1 CHASSEUR
  ship.rageT = 0; ship.eggT = 0;
  ship.upFire = cardBase.upFire;
  ship.upDmg = cardBase.upDmg;
  ship.upGraze = cardBase.upGraze;
  ship.glass = cardBase.glass;
  ship.upSpeed = cardBase.upSpeed; // S1 : PROPULSION / AIMANT / TRANCHEE repartent
  ship.magnet = cardBase.magnet;   // de la BASE posée au lancement — recard sûr
  ship.upPierce = cardBase.upPierce;
  for (const [id, n] of ownedCards) { // X16a : UN apply au NIVEAU tenu (n = 1..3) —
    const c = CARDS.find((x) => x.id === id); // apply est REJOUABLE : les mutations SHIP sont ABSOLUES
    if (c) c.apply(G, n);
  }
  // LOOT1 — les SURPLUS se REJOUENT EN DERNIER (mutations ABSOLUES) : sinon un
  // remplacement de carte les ferait DISPARAÎTRE. La cadence vit dans ship.upFire
  // (le champ que lisent les cartes de cadence — cards.js).
  if (surplusRun.feu) ship.upDmg *= 1.08 ** surplusRun.feu;
  if (surplusRun.cadence) ship.upFire *= 1.06 ** surplusRun.cadence;
  if (sautsRun > 0) ship.upDmg *= 1.5 ** sautsRun; // SAUT2a : le bonus des SAUTS DE LA PARTIE est REJOUÉ EN DERNIER (mutations absolues — recard sûr)
  if (singuP('multi')) ship.upDmg *= 2 ** singuP('multi'); // SAUT2b : MULTIPLICATEUR COSMIQUE REJOUÉ EN DERNIER (mutation absolue — recard sûr)
  for (const id of evoOwned) { const ev = AUTO_EVO.find((x) => x.id === id); if (ev && ev.apply) ev.apply(G); } // X16d : la table X16a est MORTE — les évolutions de PROJECTILES ne se re-jouent pas (ship.evo tient la run)
  recalcReso(); // X6c : le mul RÉSONANCE se recale sur les piles SPIRALE restantes
  buildDirty = true; // W2 : le poids du build suit les piles
}

/** S1 : rerollDraft / passDraft sont MORTE(S) — plus de ✦ à relancer ni à
 *  patienter : UNE carte se PREND, la vague reprend. */
function closeDraft() {
  dbChoixClose();     // DB1 : l'écran se ferme — la ligne est archivée (prise OU null)
  draftPicks = []; // plus de comptoir ni de chaîne de portes — la vague reprend
  singuOpen = false; // SAUT2b — l'écran de SINGULARITÉ meurt avec SON choix
  setState('playing');
}

/** Les ÉVOLUTIONS sont des légendaires AUTO : dès que leur condition tient
 *  après un choix, elles tombent SEULES — bannière + son de verre. */
// ——— X16d : LES ÉVOLUTIONS DE PROJECTILES — LA PRISE (UNE SEULE PAR RUN) ———
// X16i — « CHACUNE EST UN VRAI PIC DE PUISSANCE » : le STAND (tools/stand.cjs,
// build MOYEN) exige chaque évolution entre ×2,0 et ×2,6 du tir qu'elle
// remplace (cible unique ET formation ; plus rien sous ×1,8). Ces constantes
// sont la vis de CE bandage — le facteur EVO_GAIN (dps.js) lit LE TABLEAU DU
// JOUR pour que le RÉGULATEUR de PV n'avale plus le gain d'une évolution.
// Les CONSTATS d'étalonnage de la FLÈCHE vivent dans player.js (AIG_*/NUAGE_*
// /GLACE_K) : la MÊME règle (UNE vis par constante, jamais de décoration).
const EVO_PTS = 0.45;        // W2 : le poids d'une évolution au BUILD (une E)
const BEAM_K = 1.9;          // LASER : ×la DPS EFFECTIVE du tir classique (evoDps)
                             // — étalonné au STAND X16i (mesure : ×2,88 à 2,1 →
                             // X16m : 1,9 donne ×2,59/×2,58 — DANS [×2,0 ; ×2,6]
                             // aux DEUX cibles) ; +12 % de morsure en vague : la
                             // sonde X16m montrait les STRAGGLERS (20 K PV) rongés
                             // à 56 PV/s — la vague 11 plafonnait à 300 s.
const BEAM_DECAY = 0.3;      // X16m : décroissance par ennemi traversé — 0,85
                             // avant (X16i « PERCE ÉSANTE »). Au STAND la GRÂCE
                             // fait entrer le VOISIN dans la colonne (n=3) : à
                             // 0,85 la somme des poids débordait la bande
                             // (×4,6) ; à 0,3 + PLANCHER 0,1 la colonne mord
                             // 1 PLEIN + les voisins à 30 % / 10 % — la forme
                             // retombe DANS [×2,0 ; ×2,6] sans toucher au K
                             // (le single, i=0, garde son poids PLEIN ×2,3).
const BEAM_FLOOR = 0.1;      // …PLANCHER à 10 % : la colonne des vagues DENSES
                             // mord toujours ses lointains (quelque chose), sans
                             // gonfler la formation du STAND au-dessus de ×2,6.
const BEAM_GRACE = 16;       // px : la marge de la colonne (le rayon élargit 26 → 52)
                             // X16m : 8 avant — au STAND la formation (12 petits
                             // en ruche) avait ses piliers à 42 px du verrou : la
                             // fenêtre ne mordait QU'UN (form = single). 16 → le
                             // VOISIN entre dans la colonne ; en vague, +8 px de
                             // chaque côté — rien à perdre.
const BEAM_TRACK = 1500;     // X16m : px/s — la VITESSE de suivi de la colonne
                             // (eased vers l'ennemi vivant le plus proche
                             // au-DESSUS — voir evoBeamTick). Assez rapide pour
                             // mordre, assez lente pour rester LISIBLE.
const BEAM_LEASH = 320;      // X16m : la Laisse — la colonne ne SORT PAS de
                             // ±320 px au-dessus du vaisseau. 140 d'abord : la
                             // sonde X16m MONTRAIT le blocage — les SENTINELLES
                             // des bords (x=560 sur 600) restaient VIVANTES 300 s
                             // (hors de reach, la vague ne finissait JAMAIS).
                             // 320 = tout l'écran : la PROIE D'ABORD (verrou) +
                             // la poursuite eased — jamais un snap.
let beamAimX = 0;            // X16m : le centre de la colonne (état du module —
                             // la visée survit aux frames, zéro allocation)
let beamInit = false;        // X16m : la 1re frame pose la colonne SOUS LA PROUE
                             // (à 0 elle GLISSAIT depuis le bord gauche et le
                             // verrou s'accrochait EN PASSANT à une cible du bord
                             // — au STAND la formation restait mordue d'UN seul
                             // pilier : form = single, ×1,78).
const BEAM_W0 = 26;          // X16i CAUSE 3 : la LARGEUR de base du rayon (une
const BEAM_W1 = 52;          // colonne de 4 px à viser n'était pas une évolution)
                             // X16m : ×~1,8 — au STAND single le dégât par
                             // ennemi ne dépend PAS de la largeur (power ×
                             // decay^i) : la formation et les vagues gagnent,
                             // le plancher de bande est INTACT.
                             // …→ BEAM_W1 au surrégime maximal (le dessin double
                             // ENCORE et blanchit — drawEvoFX).
const FLAME_K = 2.1;         // LANCE-FLAMMES : le cône mord — ÉTALONNÉ AU STAND X16i
                             // (X16i2 : la base X14d du BÉLIER était PÉRIMÉE — 78 au
                             // lieu de 477 mesurés aujourd'hui : le « ×14 » était un
                             // FANTÔME de référence. Sur LA base fraîche : ×2,35/×2,20.)
const FLAME_RANGE = 290;     // px de portée du cône… — étalonné au STAND : les
                             // mannequins vivent à 250-320 px (en REAL, l'ennemi
                             // arrive à ≤180 — le cône y dévore ; ici il DOIT
                             // porter jusque sur la cible du stand)
const FLAME_HALF = 0.2094;   // …±12° (rad)
// X23c — LE JET DE VRAI FEU : LA PLANCHE DE CLAUDE (8 frames de 176×300 côte à
// côte — buse en bas au CENTRE, jet vers le HAUT, fond transparent). L'image est
// CHARGÉE ICI (module) : aucun canvas en partie (« canvas run +0 »). Les frames
// se Jouent à 20 images/seconde ; la planche correspond déjà au cône ±12°.
const FLAME_FPS = 20;        // s⁻¹ : la cadence de la boucle SANS SAUT
const FLAME_LIT_T = 0.12;    // s : l'ALLUMAGE — le jet grandit de 30 % à 100 %
const FLAME_OUT_T = 0.15;    // s : l'EXTINCTION — le jet raccourcit et s'efface
const BURN_T = 0.25;         // s : la TEINTE orange de « ça brûle » (école du gel — discret)
const FLAME_SHEET = new Image();
FLAME_SHEET.src = 'assets/fx/flamme-sheet.png'; // préchargée au démarrage — jamais en partie
let flameLit = 0;            // X23c : la progression d'allumage du jet (0 → 1 en FLAME_LIT_T s)
let flameOutT = 0;           // X23c : l'horloge d'extinction (monte → FLAME_OUT_T = éteint)
const CONE_DECAY = 0.2;      // −80 % par ennemi SUIVANT du cône/de l'onde (école
                             // PERCE) — LE premier mord plein, le reste au poids
const ONDEB_K = 2.05;        // ONDE DE CHOC (BÉLIER) : idem FLAME_K — STAND X16i
                             // (base fraîche du Bélier : ×2,29/×2,15 — X16i2)
const ONDEB_RANGE = 270;     // px — cône d'onde (même étalonnage STAND)
                             // X16k : ONDEB_FIGE est mort — l'onde AJOUTE à la jauge (FROST.ONDE)
const ONDE_R = 135;          // X16i — ONDE DE CHOC (DÉMOLISSEUR) : rayon ×1,5
                             // (90 → 135 ; le cœur mord ×2 ci-dessous)…
const ONDE_K = 9.8;          // …×9,8 au 1er maillon : « l'onde REMPLACE les éclats
                             // sans les compenser » (X16d) — elle porte SEULE.
                             // X16i2 : étalonnée au STAND (13 donait ×3,35/×2,71 —
                             // hors bande ; 9,8 → ×2,5 single / ×2,0 form).
                             // Le gel reste (FROST.ONDE). X16k : ONDE_FIGE est mort.
const RAY_K = 0.95;          // DRONES LASER : la morsure d'un rayon (école ponte
                             // faible) — X16i2 : 0,9 donait ×1,15-1,69 (le rayon
                             // RATAIT la cible du stand + une seule colonne mordait) :
                             // 0,97 + RAY_WIDE (la grosse cible VOIT plus de drones) +
                             // le rayon qui s'ARRÊTE au 1er mort → la bande.
const RAY_WIDE = 130;        // px : la MARGE horizontale du rayon des DRONES sur
                             // les GROSSES cibles (X16i2 : en cible unique seuls les
                             // drones ALIGNÉS sous le mannequin mordait — ×1,89 ;
                             // la colonne ELARGIT la fenêtre comme AIG_MARGIN).
const RAY_LEN = 640;         // px : la portée du rayon des drones — X16i2 : 120
                             // ne PORTAIT PAS jusqu'au mannequin du stand (à 300 px) ;
                             // puis 360 laissait la MOITÉ HAUTE de l'écran hors de
                             // portée — en vague les ennemis descendent du HAUT et
                             // traversaient la colonne INTACTS (dronel −29 %). La
                             // portée couvre LA COLONNE ENTIÈRE ; au stand (250-320 px)
                             // rien ne change — c'est un pur gain de vague.
const DRONE_HOVER = 26;      // px sous sa proie : la distance de CHASSE du drone
                             // laser quand SA colonne est vide (X16i2 : en vague le
                             // rayon ne suffisait pas aux traîners latéraux).
const RAY_HITS = 3;          // morsures MAX d'un rayon par volée (X16i2 : la colonne
                             // en vague s'EMPILE ; au stand ≤2 par colonne — le tableau
                             // du stand ne bouge pas).
const KAMO_R = 50;           // X16i DRONES KAMIKAZES : RAYON DE BASE — blastAt ×1,5
                             // pour la famille BOMBES → zone FINALE 75 px (X16i2 : le
                             // ×1,5 était DOUBLÉ au call — 112 px effective en formée)
const KAMO_K = 3;            // …×3 (famille BOMBES : le cœur mord ×2 dans blastAt,
                             // couronne quadratique au bord — X16i2) — ÉTALONNÉ AU STAND
const KAMO_REB = 1.2;        // X16i : la reconstruction des kamikazes tombe de
                             // 2 s à 1,2 s — l'essaim REMOND plus vite
const CRYO_K = 2.05;         // X16i2 BOMBE CRYO : la morsure de la zone — son
                             // remplacement EST déjà une explosion ; le CŒUR ×CRYO_CORE
                             // porte la cible unique, 2,05 resserre la couronne en
                             // formée (×2,64 mesurés à 2,15) → la bande ×2…×2,6.
const CRYO_CORE = 3.4;       // X16i2 : le CŒUR de la zone cryo mord ×3,4 (au lieu
                             // de ×2) — la cible unique Y VIT (détonation SUR elle),
                             // la formée survit sur la couronne : LE levier asymétrique.
const CRYO_SHARD = 0.86;     // X16i2 : les ÉCLATS de la CRYO mordent ×0,86 — eux
                             // seuls portaient sa SUR-morsure en formée (×2,64
                             // INSENSIBLES à CRYO_K — la gerbe radiale raffle les
                             // rangées ; la cible unique, elle, vit dans le CŒUR).
const ECL_LINK = 160;        // C2b : la portée MAX d'un maillon de l'ARC ÉCLAIR —
                             // « un éclair saute sur 3 à 5 ennemis PROCHES » (la carte)
const ECL_JUMPS = 5;         // ÉCLAIRS : l'arc saute JUSQU'à 5…
const ECL_W = 0.85;          // …−15 % par saut
const ECL_K = 4;             // …×4 au 1er maillon — ÉTALONNÉ AU STAND X16i
                             // (X16d : 2,1 — « la moitié d'un tir »)
const MISIS_W = 0.22;        // MISSILES ÉLECTRIQUES : l'arc SE RÉPART sur 3 ennemis,
                             // UNE FOIS par missile (b.zaped — X16i2 : le pilonnage
                             // PERCE repeuplait les arcs à CHAQUE ennemi traversé —
                             // la formée explosait hors bande) + chute ×0,2 par saut.
const GLACE_W = 0.35;        // …et se brise en 3 éclats à 35 % au dernier rebond
                             // (la morsure de la bille elle-même : GLACE_K, player.js)
const ECL_USED = [];         // scratch des sauts D'ÉCLAIRS (réécrit — zéro GC)
const AIG_MARGIN = 440;       // px : la MARGE de collision des aiguilles fines —
                              // PORTÉE PAR LA GROSSE CIBLE. X16i2 : à ±35° la plus
                              // large aiguille passe à ~210 px du centre sur 300 :
                              // il faut une fenêtre de ±~219 px (440) pour que les
                              // 9 aiguilles touchent la grosse cible — sinon le pic
                              // plafonne à ×1,7 (6-7 aiguilles sur 9 seulement).
const AIG_SMALL = 0.22;       // …la part de la MARGE gardée par les PETITES cibles
                             // (X16m : 0,12 → 0,22 — en partie réelle les vagues
                             // sont PLEINES de petites cibles dont le corridor de
                             // 53 px ratait les aiguilles fines ; la formation du
                             // STAND est aussi en petites cibles : les deux gagnent)
                              // (28 px) — X16i2 : 0,17 à marge 440 gonflait la
                              // formée hors bande ; 0,12 conserve sa fenêtre (~35 px).
const AIG_PW = 0.18;          // le poids de l'AIGUILLE qui perce (−82 %) — école PERCE
const CONE_SLOTS = Array.from({ length: 24 }, () => ({ e: null, dy: 0 })); // pool du cône/de l'onde (zéro GC)

/** X16d GLACE — la bille de gel SE BRISE : 3 ÉCLATS (GLACE_W) vers la menace
 *  proche, ±24°. Sprites CUITs ('#9ff3ff|4x10'), plombs du POOL : zéro alloc. */
function iceBreak(b) {
  b.broken = true;
  const t = nearestEnemy(b.x, b.y);
  const baseA = t ? Math.atan2(t.y - b.y, t.x - b.x) : -Math.PI / 2;
  for (let k = -1; k <= 1; k++) {
    const a = baseA + k * 0.42; // ±24° — l'ÉVENTAIL du bris
    const s = makeBullet(b.x, b.y, Math.sin(a) * BULLET_SPEED * 0.7, ICE_COL, b.dmg * GLACE_W);
    stampRicochet(s);          // X28 — TOUT REBONDIT : les éclats de GLACE rebondissent
    s.vx = Math.cos(a) * BULLET_SPEED * 0.7;
    s.w = 4; s.h = 10;          // '#9ff3ff|4x10' CUIT (liste X16d)
    s.pierceNu = true;
    s.range = 150;              // l'éclat meurt vite — le BRIS reste local
    bullets.push(s);            // le pool a déjà réservé — zéro allocation
  }
  particles.burst(b.x, b.y, ICE_COL, 6); // le verre qui vole
}

/** Prend L'ÉVOLUTION offerte (`silent` : le banc `evo=<nom>` ne fête pas). */
function takeEvolution(ev, silent) {
  if (!ev || runEvo) return; // UNE SEULE évolution par partie : la PREMIÈRE
  runEvo = ev;               // atteinte TIENT — les autres ne la remplacent
  evoOwned.add(ev.id);       // pas (S3 : plus d'offre — noteCardTake déclenche)
  ship.evo = ev.id;
  CRYO_HOOK.mul = ev.id === 'cryo' ? 1.25 : 1; // BOMBE CRYO : +25 % sur les gelés
  bakeEvoSprites();          // le rayon et la flamme se CUITENT à LA couleur du vaisseau
  buildDirty = true;         // W2 : l'évolution pèse EVO_PTS au BUILD
  setEvoGain(ev.id);         // X16i CAUSE 4 : le RÉGULATEUR n'avale plus LE GAIN
  if (!silent) {
    // ——— X16i LA MISE EN SCÈNE (1,5 s) : flash DORÉ sur le vaisseau, nom EN
    // GRAND au centre (toast), son LOURD + secousse — PENDANT ce délai le
    // NOUVEAU tir ne frappe pas ENCORE (evoShowT gate les ticks continus).
    evoShowT = 1.5;
    toastEvo(ev.nom, ev.phrase, true);   // le nom EN GRAND (DOM — hors boucle)
    spawnFlash(ship.x, ship.y - 40, 90); // le flash doré sur LE VAISSEAU…
    spawnFlash(ship.x, ship.y - 90, 70); // …et au-DESSUS (la colonne du don)
    particles.burst(ship.x, ship.y - 40, '#ffd166', 14); // les étincelles d'or
    shake = Math.max(shake, 0.2);        // la prise SE SENT (plafond bas)
    play('pickGong');                    // le son LOURD de l'évolution
  }
}

// ——— X16d LES SPRITES CUITES DES ÉVOLUTIONS : le RAYON (5 Largeurs — X16i :
// 26 → 52 px, le SURRÉGIME l'ÉLARGIT + BLANCHIT au plafond) et les CÔNES (3
// frames de vacillement). UN gradient par FRAME est PROSCRIT : tout est cuit à
// la couleur, cache FINI par nature (les teintes du jeu sont peu nombreuses).
const EVO_BEAMS = new Map(); // couleur → [5 canvas : rayon 26→52 px cuit]
const EVO_CONES = new Map(); // couleur → [3 canvas : frames du cône (flamme/onde)]
const BEAM_WS = [26, 32.5, 39, 45.5, 52]; // X16i : les 5 largeurs CUITES du rayon
                             // (X16m : la MÊME échelle ×~1,8 que BEAM_W0/W1)
function bakeBeam(color) { // une bande verticale : cœur blanc, halo de SA couleur
  const arr = [];
  for (const w of BEAM_WS) {
    const cw = w * 2 + 36;               // la marge du halo CUIT (proportionnée)
    const ch = H;                        // la hauteur plein écran (étirée en draw)
    const cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch / 2;   // ×½ interne : l'étirement vertical noie le grain
    const g = cv.getContext('2d');
    const grad = g.createLinearGradient(0, 0, cw, 0); // le halo latéral (CUIT ICI)
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.35, color);      // X16i : le halo EMPIÉTÉ (un rayon ÉPAIS)
    grad.addColorStop(0.5, '#ffffff');
    grad.addColorStop(0.65, color);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, cw, ch / 2);
    g.fillStyle = '#ffffff';             // le CŒUR blanc du rayon
    g.fillRect(cw / 2 - w / 2, 0, w, ch / 2);
    arr.push({ img: cv, w: cw });
  }
  return arr;
}
function bakeCone(color) { // 3 frames d'un cône vers le HAUT (vacillement CUIT)
  const arr = [];
  const R = FLAME_RANGE, hw = Math.tan(FLAME_HALF) * R + 10;
  for (let f = 0; f < 3; f++) {
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(hw * 2 + 16); cv.height = R + 8;
    const g = cv.getContext('2d');
    const jx = (f - 1) * 3;              // la vacillement d'UN pixel de frame
    const grad = g.createLinearGradient(0, cv.height, 0, 0);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(cv.width / 2 - 6, cv.height);
    g.lineTo(cv.width / 2 + jx - hw * (0.92 + f * 0.05), 4);
    g.lineTo(cv.width / 2 + jx + hw * (0.92 + f * 0.05), 4);
    g.closePath();
    g.fill();
    arr.push({ img: cv, w: cv.width, h: cv.height });
  }
  return arr;
}
/** CUIT les sprites de L'ÉVOLUTION TENUE (appelé au pick + par le draw). */
function bakeEvoSprites() {
  const c1 = ship.bulletColor || COLORS.bullet; // le rayon suit LA couleur du tir
  const c2 = ship.gunCol || c1;                 // le cône suit LA couleur du canon
  if (!EVO_BEAMS.has(c1)) EVO_BEAMS.set(c1, bakeBeam(c1));
  if (!EVO_CONES.has(c2)) EVO_CONES.set(c2, bakeCone(c2));
  // X16i : au SURRÉGIME MAXIMAL le rayon DOUBLE de largeur et DEVIENT BLANC —
  // la frame blanche est CUITTE une fois pour toutes (cache FINI).
  if (!EVO_BEAMS.has('#ffffff')) EVO_BEAMS.set('#ffffff', bakeBeam('#ffffff'));
}

/** X16k-bis — PRÉCUIT AU PRÉCHAUFFAGE : TOUTES les couleurs qu'une run peut
 *  produire (teinte de tir = palette des patrons + couleur de base, coque du
 *  vaisseau, blanc du surrégime). « Canvas run +0 » EXIGÉ : drawEvoFX et
 *  takeEvolution ne créent plus JAMAIS de canvas — le palier d'un patron qui
 *  change la teinte en pleine vague ne fait que LIRE ce cache. */
function prewarmEvoSprites() {
  const cols = new Set([COLORS.bullet, '#ffffff']);
  for (const pid of PATRON_ORDER) cols.add(PATRONS[pid].couleur);
  for (const id of SHIP_IDS) cols.add(hullColor(VAISSEAUX[id], ''));
  for (const c of cols) {
    if (!EVO_BEAMS.has(c)) EVO_BEAMS.set(c, bakeBeam(c));
    if (!EVO_CONES.has(c)) EVO_CONES.set(c, bakeCone(c));
  }
}

// ——— X16i LES TICKS CONTINUS : le RAYON (LASER) et les CÔNES (flamme/onde).
// Dégâts/seconde × wdt — l'anneau du DPS RÉEL les entend comme tout tir.
/** X16i CAUSE 1 — LA LOI COMMUNE DES IMPACTS : le espérance de ce qui grossit
 *  CHAQUE plomb classique au-delà de sa morsure (COUPS CRITIQUES base+cartes,
 *  ACHARNEMENT, RÉSONANCE — la même loi que shotDmg(), sans les facteurs de
 *  SITUATION comme le CŒUR ×3 ou la portée du Brasseur). L'ÉVOLUTION lit CETTE
 *  loi : plus aucun bonus du tir classique ne lui échappe. */
function impactF() {
  let f = cardStats.resoMul !== 1 ? cardStats.resoMul : 1;
  if (cardStats.charnP) f *= 1 + Math.min(0.3, cardStats.charnT * cardStats.charnRate);
  const cc = CRIT_CHANCE + cardStats.critC + gearFx.crit + treeFx.crit
    + (cardStats.flJugement && ship.surge >= 1 ? 0.3 : 0);
  const p = Math.min(1, cc); // X10d : le surplus de chance devient de la puissance
  return f * ((1 - p) + p * cardStats.critM * (1 + Math.max(0, cc - 1)));
}

/** X16i — LA DPS EFFECTIVE DU TIR CLASSIQUE : UNE SEULE fonction que LISENT
 *  toutes les évolutions (rayon, cônes, arcs, drones) — `salveDps()` porte
 *  déjà dmgAct/CANON COMPOSÉ (player.js) ; ICI la loi des IMPACTS + le RENFORT
 *  des cartes d'origine (+15 %/exemplaire — ship.evoBoost, cards.js). */
function evoDps() { return ship.salveDps() * (ship.evoBoost ?? 1) * impactF(); }

function evoBeamTick(wdt) {
  // X16i CAUSE 2-3 : le rayon élargit 26 → 52 px au SURRÉGIME ET SA MORSURE
  // MONTE AVEC LUI (salveDps porte fireAct — la même montée que le tir).
  const w = BEAM_W0 + (BEAM_W1 - BEAM_W0) * ship.surge; // SURRÉGIME : 26 → 52 px
  const power = BEAM_K * evoDps(); // la DPS EFFECTIVE du tir classique — X16i
  // X16m — LA COLONNE A UNE PROIE : si un ennemi VIVANT est DÉJÀ dans la
  // fenêtre, on ne bouge PLUS (la morsure continue — au STAND les mannequins
  // sont à PV INFINIS : la colonne tient la sienne, le gain y est l'ANCIEN) ;
  // sinon elle GLISSE (eased, BEAM_TRACK px/s — jamais un snap) vers
  // l'ennemi vivant le plus proche au-DESSUS ; sans cible, retour sous la
  // proue. C'était LA cause du LASER faible en partie réelle (X16o −7 % ;
  // X16i « ennemis hors colonne ») : une colonne FIGÉE au-dessus du vaisseau
  // ne mordait que son flow — la poursuite PURE (v1) partait chasing les
  // bords et cassait la colonne : la PROIE D'ABORD, la poursuite ensuite.
  const halfAt = (e) => w / 2 + e.t.w / 2 + BEAM_GRACE;
  let inCol = false, tgt = null, tBest = 1e9;
  for (let i = 0; i < swarm.enemies.length; i++) {
    const e = swarm.enemies[i];
    if (e.dead || !e.solid() || e.y > ship.y - 10) continue;
    if (Math.abs(e.x - beamAimX) <= halfAt(e)) inCol = true;
    const ddx = e.x - ship.x, ddy = e.y - ship.y;
    const d2 = ddx * ddx + ddy * ddy;
    if (d2 < tBest) { tBest = d2; tgt = e; }
  }
  if (beamAimX < -900 || beamAimX > W + 900) beamAimX = ship.x; // respawn / saut
  if (!beamInit) { beamAimX = ship.x; beamInit = true; } // 1re frame : sous la proue
  const want = inCol ? beamAimX // LA PROIE D'ABORD — sinon la cible, DANS la
    : Math.max(ship.x - BEAM_LEASH, Math.min(ship.x + BEAM_LEASH, tgt ? tgt.x : ship.x)); // LAISSE
  const bst = BEAM_TRACK * wdt; // le PAS de CETTE frame
  beamAimX += Math.max(-bst, Math.min(bst, want - beamAimX));
  let n = 0;
  for (let i = 0; i < swarm.enemies.length; i++) { // la colonne : AUTOUR de beamAimX
    const e = swarm.enemies[i];
    if (e.dead || !e.solid() || e.y > ship.y - 10) continue;
    if (Math.abs(e.x - beamAimX) > w / 2 + e.t.w / 2 + BEAM_GRACE) continue;
    if (n >= BEAM_COL_MAX) break; // PERF REV-B : borné comme evoConeTick (BEAM_DECAY plancher 40 % — au-delà, la mordure compte déjà peu)
    beamCol[n++] = e;
  }
  if (!n) return;
  for (let i = 1; i < n; i++) { // TRI D'INSERTION par distance — scratch FIXE
    const e = beamCol[i]; const dy = e.y - ship.y;
    let k = i - 1;
    while (k >= 0 && (beamCol[k].y - ship.y) < dy) { beamCol[k + 1] = beamCol[k]; k--; }
    beamCol[k + 1] = e;
  }
  const sparkAll = n <= 4; // la GERBE continue : chaque ennemi mord étincelle
  for (let i = 0; i < n; i++) { // le rayon TRAVERSE : le 1er mord plein, les
    const e = beamCol[i];       // suivants au poids de BEAM_DECAY — PLAFOND É 40 %
    const d = power * Math.max(BEAM_FLOOR, Math.pow(BEAM_DECAY, i)) * wdt;
    addDmg(d, false);           // né du tir tenu — ACTIF
    if (e.hit(d, true, 0)) onEnemyKilled(e);
    if (sparkAll || i < 2) particles.burst(e.x, e.y, ship.bulletColor || COLORS.bullet, 1);
  }
}

function evoConeTick(wdt) { // flamme (K FLAME_K) ou onde (K ONDEB_K + fige 0,4 s)
  const ondeb = runEvo?.id === 'ondeb';
  const range = ondeb ? ONDEB_RANGE : FLAME_RANGE;
  const k = ondeb ? ONDEB_K : FLAME_K;
  const power = k * evoDps();           // la DPS EFFECTIVE du tir — ×k (X16i)
  const tanH = Math.tan(FLAME_HALF);
  // Le cône TRAVERSE TOUT — mais le 1er mord PLEIN, les suivants au poids de
  // CONE_DECAY (école PERCE) : collecté dans le scratch FIXE, trié par
  // distance croissante (le plus PROCHE encaisse) — zéro allocation.
  let n = 0;
  for (let i = 0; i < swarm.enemies.length && n < CONE_SLOTS.length; i++) {
    const e = swarm.enemies[i];
    if (e.dead || !e.solid()) continue;
    const dy = ship.y - e.y;               // au-DESSUS seulement
    if (dy < -e.t.h / 2 || dy > range + e.t.h / 2) continue;
    if (Math.abs(e.x - ship.x) > tanH * Math.max(dy, 30) + e.t.w / 2) continue;
    const s = CONE_SLOTS[n++];             // SLOT FIXE réécrit — zéro allocation
    s.e = e; s.dy = dy;
  }
  for (let i = 1; i < n; i++) { // TRI D'INSERTION par distance croissante
    const it = CONE_SLOTS[i]; let j = i - 1;
    while (j >= 0 && CONE_SLOTS[j].dy > it.dy) { CONE_SLOTS[j + 1] = CONE_SLOTS[j]; j--; }
    CONE_SLOTS[j + 1] = it;
  }
  for (let i = 0; i < n; i++) {
    const e = CONE_SLOTS[i].e;
    const d = power * Math.pow(CONE_DECAY, i) * wdt;
    addDmg(d, false);
    if (ondeb) e.addFrost(FROST.ONDE); // X16k : l'onde AJOUTE à la jauge — PAS de poussée
    else { // X23c — le JET MORD : petites étincelles ORANGE (les particules
             // existantes — pas de nouveau cercle) + la teinte « ça brûle ».
      e.burnT = BURN_T;
      if (i < 2) particles.burst(e.x, e.y, '#ffa14e', 1);
    }
    if (e.hit(d, true, 0)) onEnemyKilled(e);
  }
}

/** Pousse un segment d'ARC (ÉCLAIRS / MISSILES ÉLECTRIQUES) — slot FIXE. */
function arcPush(x1, y1, x2, y2) {
  const s = ARC_SLOTS[arcCur]; arcCur = (arcCur + 1) % ARC_SLOTS.length;
  s.x1 = x1; s.y1 = y1; s.x2 = x2; s.y2 = y2; s.t = 0.14;
}

/** X16d — LE DESSIN DES ÉVOLUTIONS : le RAYON du LASER, les CÔNES (flamme /
 *  onde), les rayons des DRONES et les arcs ÉCLAIRS. Des BLITS de sprites
 *  CUITs et des traits nus — JAMAIS de gradient par frame (« canvas run +0 »). */
function drawEvoFX(ctx) {
  const held = NSHOT ? false : ((state === 'playing' && fireHeld) || BENCH);
  const t = ship.time;
  if (runEvo?.id === 'laser' && held && evoShowT <= 0) { // X16i : la MISE EN SCÈNE
    // (1,5 s) précède le rayon — puis il FRAPPE. Plein écran ; le SURRÉGIME
    // l'ÉLARGIT 26 → 52 px, le plafond le BLANCHIT et le fait PULSER.
    bakeEvoSprites(); // la teinte peut avoir bougé (palier de patron) — cache FINI
    const maxed = ship.surge >= 0.98; // X16i : SURRÉGIME MAXIMAL → rayon BLANC
    const arr = EVO_BEAMS.get(maxed ? '#ffffff' : (ship.bulletColor || COLORS.bullet));
    if (arr) {
      const idx = Math.round(ship.surge * (BEAM_WS.length - 1)); // 26 → 52 px
      const s = arr[idx] ?? arr[0];
      const jx = Math.sin(t * 47) * 0.9; // X16i : le TREMBLEMENT du rayon
      ctx.globalAlpha = (maxed ? 0.9 : 0.84) + (maxed ? 0.1 : 0.16) * Math.sin(t * 24); // le PULSE
      // X16m — LE RAYON SUIT LA COLONNE (beamAimX) : INCLINÉ depuis la proue
      // vers sa visée — UNE rotation par frame, zéro canvas ; la longueur se
      // ré-ajuste (÷cos) pour couvrir le haut de l'écran même incliné.
      const len = Math.max(40, ship.y - 18);
      const aimX = (beamAimX < -900 || beamAimX > W + 900) ? ship.x : beamAimX;
      const ang = Math.atan2(aimX - ship.x + jx, len);
      ctx.save();
      ctx.translate(ship.x, ship.y - 18);
      ctx.rotate(ang);
      const l2 = len / Math.max(0.7, Math.cos(ang));
      ctx.drawImage(s.img, -s.w / 2, -l2, s.w, l2 + 6);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  } else if (runEvo?.id === 'flammes') { // ——— X23c LE JET : LA PLANCHE ANIMÉE
    if (flameLit > 0 && !NSHOT) { // il vit ALLUMÉ — puis s'éTEINT tout seul
      // L'allumage le fait grandir de 30 % à 100 % (FLAME_LIT_T) ; l'extinction
      // le RACCOURCIT et l'EFFACE (FLAME_OUT_T). Le vacillement ±4 % : une
      // sinusoïde NUE sur la hauteur — buse posée au BOUT DU CANON, jamais de
      // canvas ici (la planche est préchargée au module). Additif 'lighter' :
      // les couleurs NATURELLES du feu (jamais teintées à la coque).
      const grow = 0.3 + 0.7 * Math.min(1, flameLit);
      const outK = flameOutT > 0 ? Math.max(0, 1 - flameOutT / FLAME_OUT_T) : 1;
      const fi = ((t * FLAME_FPS) | 0) % 8;          // la frame de la boucle SANS SAUT
      const flk = 1 + 0.04 * Math.sin(t * 37);       // vacillement de longueur ±4 %
      const dh = FLAME_RANGE * grow * outK;          // hauteur = LA PORTÉE (290 px)
      const dw = dh * (176 / 300);                   // largeur PROPORTIONNELLE
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (0.72 + 0.28 * outK) * Math.min(1, flameLit * 3);
      ctx.drawImage(FLAME_SHEET, fi * 176, 0, 176, 300,
        ship.x - dw / 2, (ship.y - 16) - dh * flk, dw, dh * flk);
      ctx.restore();
    }
  } else if (runEvo?.id === 'ondeb') { // ——— L'ONDE DE CHOC GARDE SON CÔNE (X16i)
    if (held || ship.dash.on) { // l'onde vit TANT QUE le geste tient — et PENDANT la ruée
      bakeEvoSprites();
      const arr = EVO_CONES.get(ship.gunCol || COLORS.bullet);
      if (arr) {
        const f = arr[(t * 14 | 0) % 3]; // la vacillement CUITÉ (aucun path par frame)
        const sc = ONDEB_RANGE / FLAME_RANGE;
        ctx.globalAlpha = 0.5 + 0.14 * Math.sin(t * 18);
        ctx.drawImage(f.img, ship.x - f.w / 2, ship.y - 16 - f.h * sc, f.w, f.h * sc);
        ctx.globalAlpha = 1;
      }
    }
  }
  for (let i = 0; i < RAY_SLOTS.length; i++) { // ——— LES RAYONS des DRONES LASER
    const s = RAY_SLOTS[i];                    // X16i : PLUS LARGES et plus
    if (s.t <= 0) continue;                    // lumineux que le tir classique —
    ctx.globalAlpha = Math.min(1, s.t / 0.12) * 0.6; // le HALO couleur…
    ctx.strokeStyle = PATRONS.hex.couleur;
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x, s.y2); ctx.stroke();
    ctx.globalAlpha = Math.min(1, s.t / 0.12);      // …puis le CŒUR blanc.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x, s.y2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < ARC_SLOTS.length; i++) { // ——— LES ARCS (ÉCLAIRS · MISSILES ÉLECTRIQUES)
    const s = ARC_SLOTS[i];
    if (s.t <= 0) continue;
    const a = Math.min(1, s.t / 0.14);
    ctx.globalAlpha = a * 0.5;                 // le HALO (trait large, transparent)…
    ctx.strokeStyle = PATRONS.spi.couleur;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
    ctx.globalAlpha = a;                       // …puis le CŒUR blanc du éclair.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

/** L'ÉCLAIR SAUTE : du point (x,y), vers la menace la plus proche PUIS de
 *  maillon en maillon (ECL_JUMPS sauts, ×ECL_W par saut) — ÉCLAIRS (ricochet,
 *  la PARADE reste) et MISSILES ÉLECTRIQUES (traqueur, à l'impact : MISIS_W). */
function zapHop(x0, y0, dmg, jumps, decay) {
  ECL_USED.length = 0;
  let x = x0, y = y0, d = dmg;
  for (let k = 0; k < jumps; k++) {
    let best = null, bd = Infinity;
    for (let i = 0; i < swarm.enemies.length; i++) {
      const e = swarm.enemies[i];
      if (e.dead || !e.solid() || ECL_USED.includes(e)) continue;
      const dd = (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y);
      if (dd < bd) { bd = dd; best = e; }
    }
    if (!best) break; // plus de menace : l'arc s'éteint
    ECL_USED.push(best);
    arcPush(x, y, best.x, best.y);
    particles.burst(best.x, best.y, PATRONS.spi.couleur, 5);
    addDmg(d, false);           // l'arc naît du tir — ACTIF
    if (best.hit(d, true, 0)) onEnemyKilled(best);
    x = best.x; y = best.y; d *= decay;
  }
}

function checkEvolutions() {
  for (const evo of AUTO_EVO) {
    if (evoOwned.has(evo.id) || !evo.cond(G)) continue;
    evoOwned.add(evo.id);
    buildDirty = true; // W2 : l'évolution pèse 0,4 point au build
    evo.apply(G); // pose le drapeau dans stats (supernova / evoAureole)
    play('crystal');
    toastEvo(evo.name, evo.desc);
  }
}

/** Bannière d'évolution : un toast DOM, hors boucle chaude (setTimeout OK).
 *  `big` (X16i) : la MISE EN SCÈNE de la prise — le nom EN GRAND au centre. */
function toastEvo(name, desc, big) {
  evoToast.innerHTML = `<b>${name}</b><span>${kwHTML(desc)}</span>`;
  evoToast.classList.toggle('big', !!big);
  evoToast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => evoToast.classList.remove('show'), big ? 1600 : 2800);
}

function cycleDraft(delta) { // ←→↑↓ au clavier : la ligne visée boucle
  const len = draftPicks.length; // REV-B : la ligne « coffre » était MORTE (renderDraft ne construit des boutons QUE depuis draftPicks) — les flèches pointaient sur une ligne inexistante
  if (!len) return;
  draftSel = (draftSel + delta + len) % len;
  [...draftCardsEl.querySelectorAll('button')].forEach((el, i) => el.classList.toggle('sel', i === draftSel));
  play('ui');
}

// ——— ÉCRAN BUILD (TAB, R3b → X4a) : le build FIGÉ pour la lecture —
// X16a2 §3 — L'ÉCRAN BUILD SIMPLE : la LISTE de TES cartes (icône cuite, nom,
// rareté C/R/E/L en couleur, effet actuel en UNE phrase) puis les DUOS
// POSSIBLES en bas — avec leurs deux parents, grisés tant qu'ils ne sont pas
// débloqués. PLUS de jauges à points, plus de « ×N INVESTI », plus de blocs
// par patron : le build se LIT, il ne se comptabilise plus.
const buildBody = document.querySelector('#build-body');

let buildBack = 'playing'; // PAU1 : BUILD ouvert DEPUIS la pause y REVIENT (lien BUILD du menu Pause)
function openBuild(back) { buildBack = back ?? 'playing'; setState('build'); renderBuild(); play('ui'); }
function closeBuild() { if (state === 'build') { const back = buildBack; buildBack = 'playing'; setState(back); play('ui'); } }

function renderBuild() {
  refreshBuildPower(); // X1 : « PUISSANCE ×N » ci-dessous — buildPoints à jour
  const ownedGet = (id) => ownedCards.get(id) ?? 0;
  // Une ligne par carte TENUE : le badge CUIT (drawCardBadge dessine les DUOS),
  // la lettre de rareté COLORÉE (C/R/E — L pour un duo), l'effet AU NIVEAU tenu.
  const rows = [...ownedCards.entries()]
    .map(([id, lvl]) => ({ c: CARDS.find((x) => x.id === id), lvl }))
    .filter((r) => r.c)
    .map(({ c, lvl }) => {
      const rar = RARITIES[c.duo ? 'l' : FORGE_RAR[Math.max(0, Math.min(3, lvl) - 1)]] ?? RARITIES.c; // REV-B : FORGE_RAR = ['c','r','e'] porte le niveau 1..3 — le plafond 2 faisait lire « r » à une carte de niveau 3
      return `<div class="b-card" style="--uc:${cardColor(c)}">
        <canvas class="b-cico" data-i="${c.id}" width="84" height="84"></canvas>
        <span class="b-card-tx"><span class="b-card-nom"><b style="color:${rar.color}">${rar.short}</b> ${c.name}${c.duo ? ' <b class="pick-duo">DUO</b>' : ''}</span>
        <span class="b-card-eff">${kwHTML(cardText(c, c.duo ? 1 : lvl))}</span></span>
      </div>`;
    }).join('');
  // LES DUOS POSSIBLES (parents possédés ou non) : ACQUIS ✓ en or, PRÊT au
  // coffre en clair, VERROUILLÉ grisé — toujours avec SES DEUX PARENTS.
  const duos = CARDS.filter((c) => c.duo).map((c) => {
    const got = ownedGet(c.id) > 0;
    const ready = !got && (ownedGet(c.duo[0]) | 0) > 0 && (ownedGet(c.duo[1]) | 0) > 0;
    const pa = parentCard(c.duo[0]), pb = parentCard(c.duo[1]);
    const names = `${pa ? pa.name : '?'} + ${pb ? pb.name : '?'}`;
    const cls = got ? 'duo-ok' : ready ? 'duo-vu' : 'duo-lock';
    return `<span class="build-chip ${cls}" title="${names}">${c.name}${got ? ' ✓' : ready ? ' — PRÊT AU COFFRE' : ` <i>(${names})</i>`}</span>`;
  }).join('');
  buildBody.innerHTML = `
    <p class="panel-sub">PUISSANCE ×${buildPower.toFixed(2)}</p>
    <h3 class="build-h">MES CARTES (${ownedCards.size})</h3>
    ${rows || '<div class="build-row"><span class="b-tag">aucune carte pour l\'instant — la fin de vague 1 t\'en offre trois</span></div>'}
    <h3 class="build-h">DUOS LÉGENDAIRES</h3><div class="b-cards">${duos}</div>`;
  // Les icônes : blits DU badge CUIT (drawCardBadge) — le BUILD n'est pas la
  // boucle chaude, mais on reste propre (zéro path tracé ici).
  for (const cv of buildBody.querySelectorAll('canvas.b-cico')) {
    const c = CARDS.find((x) => x.id === cv.dataset.i);
    if (c) drawCardBadge(cv.getContext('2d'), c, 84);
  }
}

// Bouton de l'écran BUILD — branché ICI : la ref DOM est déclarée plus bas que
// le bloc « Boutons » général (ordre d'évaluation). S1 : les boutons du draft
// (RELANCER / PASSER — ✦ MORTS) et du comptoir sont morts avec eux.
document.querySelector('#build-close').addEventListener('click', closeBuild);

/** X16g — LE BOMBARDEMENT ANTI-IMMOBILITÉ : le « doigt posé, vaisseau
 *  IMMOBILE » ne paie plus rien. Le vaisseau qui RESTE dans un rayon de
 *  BOMB.r px pendant BOMB.t s attire une CIBLE ROUGE (pointillée, rayon
 *  BOMB.tgtR) sous ses pieds ; elle EXPLOSE BOMB.fuse s plus tard — le
 *  joueur ENCORE DEDANS perd son BOUCLIER (l'arc ouvert se referme) ou UNE
 *  VIE. Recommence tant qu'il ne bouge pas. Première apparition à la vague
 *  BOMB.wave seulement, avec UN texte d'aide par run ; jamais dans les
 *  premières secondes d'une vague, jamais hors du combat (le gate `state`
 *  de update() coupe déjà les écrans de choix — et la vague vidée se tait). */
const BOMB = { r: 70, t: 3, tgtR: 60, fuse: 1.2, wave: 3 };
let bomAX = W / 2, bomAY = H - 60; // l'ANCRE de l'immobilité (le rayon 70 px)
let bomStillT = 0;                  // secondes passées DANS le rayon
let bomWaveLast = -1, bomAge = 99;  // l'ÂGE de la vague courante (gate 3 s)
let bomTgt = null;                  // { x, y, t } — la cible dont la fuse brûle
let bomHelped = false;              // le texte d'aide est UNIQUE par run

function bomReset() {
  bomAX = W / 2; bomAY = H - 60;
  bomStillT = 0; bomWaveLast = -1; bomAge = 99;
  bomTgt = null; bomHelped = false; monoHint = false; // MONO1 : le conseil des runes se re-déclenchera à la prochaine partie
  archWallHint = false; gels.length = 0;            // BOSS1 : l'annonce des murs et les GELS repartent de zéro
  hydCabAnn = false;                                // HYDm : « Frappe le cœur quand l'Hydre se cabre » se re-déclenchera à la prochaine partie
  hydBiteAnn = false; hydBossB = null;              // HYD3b : l'aide des morsures et les traceurs repartent NU
  hydCabArmed = false; fxSaiProt = 0;               // HYDm : le cabrage et sa protection repartent NUS
  prAlignAnn = false;                               // PRI1a : le « CŒUR EXPOSÉ » se re-déclenchera à la prochaine partie
  eclOpenAnn = false;                                // ECL1 : la règle de l'Éclipse se re-déclenchera à la prochaine partie
  matGoldAnn = false;                                // MATm : la règle de l'œuf doré se re-déclenchera à la prochaine partie
}

function bomTick(wdt) {
  if (swarm.wave !== bomWaveLast) { bomWaveLast = swarm.wave; bomAge = 0; }
  else bomAge += wdt;
  if (bomTgt) { // LA FUSE BRÛLE — la zone est FIXE là où elle est née
    bomTgt.t -= wdt;
    if (bomTgt.t > 0) return;
    const dx = ship.x - bomTgt.x, dy = ship.y - bomTgt.y;
    const bite = dx * dx + dy * dy <= BOMB.tgtR * BOMB.tgtR; // « ENCORE DEDANS » ?
    particles.burst(bomTgt.x, bomTgt.y, '#ff3b3b', 22); // l'éclat de l'artillerie
    play('bomb');
    shake = Math.max(shake, 0.3);                        // la frappe SECoue
    if (bite) {
      if (PDV) { hitShip(3); } // ?pdv : la frappe d'artillerie MORD les PV (lourde — elle est téléguidée, on doit l'esquiver) ; vidée, hitShip prend bouclier puis vie
      else if (ship.boucliers > 0) { // X16b : LE BOUCLIER ENCAISSE — il saute, l'arc tient
        ship.boucliers--; bShl++; play('shieldHit');
        particles.burst(ship.x, ship.y - 30, POWERUPS.shield.color, 18);
      }
      else loseLife();                                        // …sinon UNE VIE
    }
    bomTgt = null;                       // RECOMMENCE tant qu'il ne bouge pas :
    bomAX = ship.x; bomAY = ship.y;      // une NOUVELLE ancre, 3 s pleines
    bomStillT = 0;
    return;
  }
  const dx = ship.x - bomAX, dy = ship.y - bomAY;
  if (dx * dx + dy * dy > BOMB.r * BOMB.r) { // IL BOUGE : l'ancre suit, à zéro
    bomAX = ship.x; bomAY = ship.y; bomStillT = 0;
    return;
  }
  bomStillT += wdt;
  if (bomStillT < BOMB.t || swarm.wave < BOMB.wave || bomAge < 3) return;
  if (!swarm.enemies.length && !swarm.boss) return; // vague vidée : le ciel se tait
  bomTgt = { x: ship.x, y: Math.min(ship.y + 46, H - 34), t: BOMB.fuse };
  play('ping', 0.8);                     // la cible NAÎT — un signal sec
  if (!bomHelped) { bomHelped = true; announce('Bouge ! Rester immobile attire les tirs d\'artillerie.'); }
}

/** X16g — LE DESSIN DE LA CIBLE : l'anneau FIXE du rayon qui mord (60 px,
 *  pâle — la lecture) + le cercle POINTILLÉ qui SE RESSERRE (la fuse se lit
 *  de 60 → 26 px). Zéro allocation : deux arcs par frame, quand elle vit. */
function drawBomTarget(ctx) {
  if (!bomTgt) return;
  const f = Math.max(0, bomTgt.t) / BOMB.fuse;   // 1 → 0 : la fuse
  ctx.strokeStyle = '#ff3b3b';                   // le rouge des orbes — une famille
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.4;
  ctx.beginPath();
  ctx.arc(bomTgt.x, bomTgt.y, BOMB.tgtR, 0, Math.PI * 2); // la zone qui mord
  ctx.stroke();
  const r = 26 + (BOMB.tgtR - 26) * f;           // le cercle SE RESSERRE
  ctx.globalAlpha = 0.5 + 0.5 * (1 - f);         // il s'intensite en approchant
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 6]);
  ctx.lineDashOffset = -ship.time * 26;          // le pointillé TOURNE
  ctx.beginPath();
  ctx.arc(bomTgt.x, bomTgt.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

function loseLife() {
  if (BENCH && !MORTAL) return; // bench standard : intouchable (atterrissages compris)
  if (singuP('coeur') && singuCoeurW) { // SAUT2b CŒUR D'ÉTOILE — une fois par vague, un
    singuCoeurW = false;                  // coup qui aurait coûté une vie est ANNULÉ
    particles.burst(ship.x, ship.y, '#ffd166', 24); // la gerbe dorée
    spawnPickLabel('CŒUR D\'ÉTOILE', '#ffd166', ship.x, ship.y - 58);
    play('victory', 0.9, 1);
    return;
  }
  lives--;
  // ECL1 : la « COURONNE » est MORTE — être TOUCHÉ ne casse plus RIEN ; eclTouchT n'est ni posé ni lu.
  bLineLives++; // X10a : le banc compte les vies perdues À LA LIGNE (rapport)
  dbWaveLives++; // DB1 : une vie perdue PENDANT la vague courante
  if (db.active && dbCur) dbCur.morts.push({ vague: swarm.wave | 0, t_s: +runClock.toFixed(1), cause: dbDeathCause || 'atterri', source: dbDeathSource || null, x: Math.round(ship.x), y: Math.round(ship.y) });
  shake = 0.35; // X7a : la vie perdue SECoue — « secousses réduites » l'amortit au dessin
  if (runSpe === 'kamikaze') { // ARB7 KAMIKAZE (spécialité DÉMOLISSEUR) : CHAQUE VIE
    G.blastAt(ship.x, ship.y, 240, ship.shotBaseDmg() * 6, 0); // PERDUE EST UNE
    particles.burst(ship.x, ship.y, '#ff9f43', 26);            // EXPLOSION GÉANTE
    spawnPickLabel('KAMIKAZE !', '#ff9f43', ship.x, ship.y - 58);
    boomShake(); play('bomb');                                  // (240 px — huge)
  }
  if (lives === 1) announce('DERNIÈRE VIE', true); // X7a : rouge PULSANT — la corde est tendue
  if (lives <= 0) {
    if (BENCH) { bDeaths++; lives = 1; } // &mortal : résurrection avant le game over —
    else if (treeFx.revL > 0 && !runRevived) { // X11c SECOND SOUFFLE — UNE FOIS par run
      runRevived = true; lives = treeFx.revL; announce('SECOND SOUFFLE'); play('victory', 0.6, 1);
    } else if (treeFx.k_seconde && !runSeconde) { // ARB3 SECONDE CHANCE (Coque III) — UNE FOIS :
      runSeconde = true; lives += 2; announce('SECONDE CHANCE'); play('victory', 0.6, 1);
      shake = 1; // …l'ÉCRAN EXPLOSE : secousse MAX + gerbe dorée de la coque
      particles.burst(ship.x, ship.y, '#ffd166', 24);
      particles.burst(ship.x - 90, ship.y + 60, '#ffffff', 12);
      particles.burst(ship.x + 90, ship.y - 60, '#ffffff', 12);
    } else gameOver();                   // …le banc mesure la densité, pas la mort
  }
}

/** Le vaisseau vient d'être touché — X10a : la morsure SEULE. Plus de bouclier
 *  à grignoter, plus de vie perdue ICI (les vies se perdent À LA LIGNE DU BAS
 *  — onLand) : un coup reçu coûte son COMBO, pas sa corde. Les cartes qui
 *  écoutent le BUS (ÉPINE / FRÉNÉSIE) et les ondes défensives (ÉCHO DÉFENSIF,
 *  CONTRE-ONDE) se déclenchent toujours ici. */
// ——— S2 (v0.43.7) : L'ÉLAN ET LA SURCHARGE SONT MORTES — LE POUVOIR SEUL :
// plus de crans d'ÉLAN (ship.dmgAct reste à 1 — player.js), plus de jauge de
// SURCHARGE (le frôlement garde SON score et SES cartes), plus de chevrons ni
// de pip au HUD. Le double clic ne déclenCHE PLUS QUE L'ULTIME du vaisseau
// (table ULTIMES — vaisseaux.js) ; Espace / E restent ses raccourcis clavier.
// La compensation d'élan de pvDpsMeasure (dps.js) est NEUTRE : les PV des
// ennemis ne bougent PAS de cette suppression.

/** S2 — LE DOUBLE CLIC / DOUBLE TAP : il ne déclenche PLUS QUE L'ULTIME du
 *  vaisseau (ESCADRILLE, RAYON, ORBE GÉANTE…). Espace / E restent les
 *  raccourcis clavier ; le bouton rond reste l'indicateur (et reste cliquable).
 *  Le bot du banc passe PAR ICI aussi. Renvoie true si l'ultime est parti. */
function dblAll() {
  return callRaid();     // l'ULTIME si sa jauge est pleine (X23 — inchangé)
}

// ——— BAL-B (v0.55.0) : EFFETS PÉNISANTS DES BOSS + PETITS ENNEMIS —————————
// La décision du joueur : « les 3, sur tous les boss, équilibré ». Les tirs de
// l'attaque SIGNATURE des 8 boss portent un tag `b.fx` (posé par boss.js —
// BAL-A) : TOUCHER le vaisseau ne retire PLUS de vie — l'effet EST la pénalité.
// Un seul effet ACTIF à la fois : un 2ᵉ tir le RENOUVELLE, jamais de cumul. Les
// multiplicateurs vivent sur le vaisseau (player.js lit ship.fxSpeed /
// ship.fxFire / ship.fxSpread — remis à 1/1/0 au reset). La charge du Bélier et
// l'invulnérabilité ANNULLENT l'application ; TOUT tombe à la mort du boss et au
// changement de vague. Les effets SUBIS sont journalisés (runEffets → dbBody).
// FX2 : le MEME effet déjà ACTIF n'est plus re-libellisé — il est PROLONGÉ (sa
// durée retombe à neuve) : un passage en marge d'une zone (bande / anneau) ne
// peut plus empiler « PÉTRIFIÉ » image après image. Un même danger (index dans
// bo.dangers) n'applique son effet et son libellé qu'UNE fois tant qu'il reste
// `on` ; le coup LETHAL perd UNE vie par passage (memóriaux `dangerOnce`).
// FX1 (v0.55.9) : RALENTI et ÉBLOUI rejoignent la palette ; PÉTRIFIÉ devient un
// ROOT (immobile 0,5 s — il tire toujours) ; CADRÉ est une boîte de 140 px qui
// RÉTRÉCIT à 70 en 1,2 s ; BRÛLÉ DÉPOSE 3 flaques de feu au sol qui re-brûlent.

const BALB_FX = {                 // table : nom affiché · couleur de l'effet · durée (s)
  petrif:     { nom: 'PÉTRIFIÉ',   col: '#a8b2bd', dur: 0.5 }, // FX1 : ROOT — IMMOBILE · teinte gris pierre + éclats
  infecte:    { nom: 'INFECTÉ',    col: '#7fe85c', dur: 3 },   // la jauge d'ultime perd 4 %/s · halo vert
  brule:      { nom: 'BRÛLÉ',      col: '#ff8c42', dur: 2 },   // cadence ×0,5 · flammes + FX1 : 3 FLAQUES au sol
  cadre:      { nom: 'CADRÉ',      col: '#e8f0ff', dur: 1.2 }, // FX1 : cage de 140 px QUI RÉTRÉCIT à 70 — fin OU 6 tirs
  entrave:    { nom: 'ENTRAVÉ',    col: '#39d7e6', dur: 1.5 }, // fil cyan : le vaisseau est TIRÉ vers le boss (120 px/s)
  saisi:      { nom: 'SAISI',      col: '#ff5252', dur: 0.5 }, // (Hydre) HYDm : SAISI BREF — la traîne DOUCE (60 px/s) ATTRAPE puis lâche ; elle protège (fxSaiProt)
  desoriente: { nom: 'DÉSORIENTÉ', col: '#c78bff', dur: 1.5 }, // les tirs du joueur partent à ±18°
  aveugle:    { nom: 'AVEUGLÉ',    col: '#8fa3c7', dur: 2 },   // voile noir (alpha 0,85) sauf un cercle de 130 px
  ralenti:    { nom: 'RALENTI',    col: '#57a9ff', dur: 1.5 }, // FX1 : vitesse ×0,6 · teinte bleue
  ebloui:     { nom: 'ÉBLOUI',     col: '#ffffff', dur: 0.35 }, // FX1 : flash blanc plein écran (0,5 → 0) — apaisé à 0,2
};
let fxBalKind = '';      // l'effet ACTIF ('' : aucun)
let fxBalT = 0;          // sa durée restante (s) — le renouvellement la REMET À NEUVE
let fxBalBoss = '';      // le BOSS qui l'a posé (journal de stats)
let fxBalAnn = false;    // l'annonce d'aide est UNIQUE par partie
let fxBalCageX = 0, fxBalCageY = 0, fxBalCageHit = 0; // la cage CADRÉE : sa place + les tirs qui la mangent
let fxBalSaisiI = -1;    // la gueule d'HYDRE qui traîne le vaisseau (index dans bo.bites)
let fxSaiProt = 0;       // HYDm : la protection du SAISI — la traîne ET 0,3 s après sa fin (le vaisseau est INTOUCHABLE)
let fxBalFlameT = 0;     // l'horloge des petites flammes de BRÛLÉ
let fxBalSalveT = 9;     // §2 : l'horloge des PETITS ennemis du combat de boss
let fxBalArmAnn = false; // §3 : l'annonce « ARMURE » est UNIQUE par partie
let runEffets = [];      // §1 : chaque effet SUBI { fx, boss } — envoyé avec la partie
// FX1 (v0.55.9) : EFFETS DES ZONES DE DANGER + JUICE DES GROS COUPS — tout est
// PRÉ-ALLOUÉ (flaques, mémoriaux des dangers) ; les horloges de flash vivent en
// TEMPS RÉEL (update()) comme celles du hitstop ; la punch-zoom et l'aberration
// se lisent au DESSIN (draw()), à l'école du mini-zoom du gel.
let fxDazeT = 0;         // le flash ÉBLOUI (s — alpha bornée à la lecture)
let fxPunchT = 0;        // le punch-zoom ×1,04 → 1 des GROS coups (s)
// ECL1/ECLm2 — LE FLASH D'INVERSION de l'Éclipse (bo.eclInvPing) : plein écran
// UNIQUE par inversion, ou LISÉRÉ 6 px sous « Flashs réduits » (R1.3 : l'option
// COUPE tous les flashs plein écran — plus de « ÷ 3 », le flash est OFF).
const ECL_FLASH_DUR = 0.35; // s — la retombée du flash plein écran (retombe seul)
const ECL_FLASH_A = 0.45;   // alpha de départ — JAMAIS plus fort que ça (ECLm2)
const ECL_FLASH_GAP = 1;    // s — jamais plus d'un flash plein écran par seconde
const ECL_LIS_DUR = 0.4;    // s — le liseréReducéFlash apparaît puis s'efface (alpha 0,5 max)
let eclFlashT = 0;          // s restantes (POSÉ par le signal, LU par draw() — jamais ailleurs)
let eclFlashAgo = 99;       // s depuis le DERNIER flash d'Éclipse posé (< ECL_FLASH_GAP → ignoré)
let eclLisT = 0;            // s restantes du liséré coloré (mode « Flashs réduits »)
let eclFlashCol = '#ffe2a0'; // chaud (SOLEIL) — le signal pose le violet #8c74ff (LUNE)
let fxAberrT = 0;        // l'aberration chromatique rouge −3 / bleu +3 (s)
let abRed = null, abBleu = null; // les DEUX tampons hors-frame de l'aberration (créés UNE fois)
const fxPuddles = Array.from({ length: 3 }, () => ({ x: 0, y: 0, t: 0 })); // les flaques de feu de BRÛLÉ (pool de 3)
let fxPuddleT = 0;       // l'horloge de dépôt des flaques (s)
let fxEclatT = 0;        // l'horloge des éclats de pierre de PÉTRIFIÉ (s)
const dangerOnce = new Array(8).fill(false); // un danger ne touche / n'applique qu'UNE fois par passage
const fxDiscT = new Array(8).fill(-1); // FX3 : l'horloge DES FLAQUES ('disc' non létal) — par INDEX de danger ; −1 = HORS disque (le PROPRE DEDANS rejoue)
let fxDangerBoss = null; // le boss dont les mémoriaux vivent — changer de boss les REMET À NEUF

/** FX3 — la distance d'un POINT au SEGMENT (a)-(b) : la marge de frôlement du
 *  CÔNE se mesure le long de SES DEUX BORDS (raser un bord = frôlement). Sans
 *  allocation — la projection sur le segment est bornée dans [0, 1]. */
function segDist(px, py, ax, ay, bx, by) {
  const ex = bx - ax, ey = by - ay;
  let t = ((px - ax) * ex + (py - ay) * ey) / (ex * ex + ey * ey || 1);
  t = t < 0 ? 0 : (t > 1 ? 1 : t);
  const qx = ax + ex * t - px, qy = ay + ey * t - py;
  return Math.sqrt(qx * qx + qy * qy);
}

/** BAL-B — l'effet tombe TOUT : multiplicateurs, cage, traîne et salve. */
function clearShipFx() {
  fxBalKind = ''; fxBalT = 0; fxBalBoss = ''; fxBalSaisiI = -1; fxBalFlameT = 0;
  ship.fxSpeed = 1; ship.fxFire = 1; ship.fxSpread = 0; // player.js redescend à NEUTRE
  fxBalSalveT = 9;                                    // §2 : la salve du prochain combat repaiera son compte
  for (let i = 0; i < fxPuddles.length; i++) fxPuddles[i].t = 0; // FX1 : les flaques tombent avec l'effet
}

/** FX1 — la DEMI-LARGEUR de la cage CADRÉ : 70 px au NAIL (la boîte pleine
 *  mesure 140) puis ELLE RÉTRÉCIT linéairement jusqu'à 35 (le palier de 70 px)
 *  sur SA durée — la même fonction sert au confinement (balBTick) et au dessin. */
function fxCadreHalf() {
  const p = 1 - Math.max(0, Math.min(1, fxBalT / (BALB_FX.cadre.dur || 1.2)));
  return 70 - p * 35; // 70 → 35 : Ø 140 px → Ø 70 px
}

/** BAL-B — APPLIQUER un effet pénisant : label COURT dans sa couleur, teinte /
 *  icône visible sur le vaisseau (drawBalBFx), multiplicateurs et STAT. La
 *  charge du Bélier (ship.dash.on) et l'invulnérabilité ANNULLENT. */
function applyBalBfx(kind, bo) {
  const f = BALB_FX[kind];
  if (!f) return;
  if (ship.dash.on || ship.invincible > 0) return; // la CHARGE et l'INVULNÉRABILITÉ annulent
  // FX2 — LE MÊME EFFET VIT DÉJÀ : il est PROLONGÉ (sa durée retombe À NEUVE),
  // JAMAIS re-libellisé ni re-journalisé. Un même danger ne joue qu'une fois
  // tant qu'il reste `on` (memóriaux `dangerOnce`, plus bas) — mais PLUSIEURS
  // entrées peuvent porter LE MÊME fx dans la même image (l'onde du Monolithe
  // frôle + le vaisseau FIGÉ par PÉTRIFIÉ reste dans la marge) : sans cette
  // garde, « PÉTRIFIÉ » s'EMPILE au même endroit (le libellé est SPAWNÉ à
  // chaque appel). Prolonger = une ligne, pas un nouveau label ni une nouvelle
  // stat ; l'éclat et l'annonce ne parlent QU'AUX VRAIS NOUVEAUX effets.
  if (fxBalKind === kind && fxBalT > 0) { fxBalT = f.dur; return; }
  fxBalKind = kind; fxBalT = f.dur;                // RENOUVELLEMENT — jamais de cumul
  fxBalBoss = bo ? (bo.kind ?? '-') : '-';
  runEffets.push({ fx: kind, boss: fxBalBoss });   // la stat de partie enregistre CHAQUE effet subi
  ship.fxSpeed = 1; ship.fxFire = 1; ship.fxSpread = 0; // un seul effet : les anciens tombent
  if (kind === 'petrif') ship.fxSpeed = 0;               // FX1 : ROOT — IMMOBILE (×0 player.js vmul) ; il TIRE toujours
  else if (kind === 'ralenti') ship.fxSpeed = 0.6;      // FX1 : RALENTI — la vitesse tombe à ×0,6
  else if (kind === 'brule') ship.fxFire = 2;             // cadence ×0,5 = l'intervalle DOUBLE
  else if (kind === 'desoriente') ship.fxSpread = 0.3142; // ±18° en RADIANS — la déviation se lit au tir
  if (kind === 'cadre') { fxBalCageX = ship.x; fxBalCageY = ship.y; fxBalCageHit = 0; }
  if (kind === 'brule') fxPuddleT = 0.25;                 // FX1 : la première FLAQUE dépose vite (ensuite 0,6 s)
  if (kind === 'ebloui') fxDazeT = BALB_FX.ebloui.dur;    // FX1 : LE FLASH plein écran — temps réel (update())
  spawnPickLabel(f.nom, f.col, ship.x, ship.y - 58);      // le libellé COURT à l'application
  particles.burst(ship.x, ship.y, f.col, 8);              // l'éclat de la pénalité
  if (!fxBalAnn) { // UNE annonce par partie — la règle se lit AU PREMIER effet
    fxBalAnn = true;
    announce('Le cœur des grosses attaques coûte 1 vie. Frôle les bords : ça gêne, mais ça charge ton ultime.');
  }
}

/** BAL-B — l'horloge des EFFETS (une fois par frame, APRÈS ship.update) : le
 *  compte tombe ; INFECTÉ draine la jauge d'ultime (−4 %/s) ; BRÛLÉ fume de
 *  petites flammes ET DÉPOSE ses flaques (FX1) ; CADRÉ confine le vaisseau DANS
 *  sa cage RÉTRÉCISSANTE et encaisse les tirs
 *  du joueur (6 → elle tombe) ; ENTRAVÉ/SAISI tirent le vaisseau vers leur
 *  cible (le FIL tire à 120 px/s ; la TRAÎNE du SAISI BREF n'attire qu'à
 *  60 px/s — HYDm, et la gueule d'HYDRE ne traîne que PENDANT sa TENUE). Puis
 *  §2 : la salve des PETITS ennemis du combat de boss (dès la phase 2). */
function balBTick(wdt) {
  // HYDm — LE SAISI PROTÈGE : pendant sa traîne ET 0,3 s après, le vaisseau est
  // INTOUCHABLE (aucune vie perdue — tirs, autres têtes, ennemis) : un SAISI ne
  // peut JAMAIS enchaîner sur une mort. La protection se RECHARGE chaque frame
  // de la traîne, puis retombe SEULE (elle survit à clearShipFx).
  if (fxBalKind === 'saisi') fxSaiProt = 0.3 + fxBalT;
  if (fxSaiProt > 0) { fxSaiProt -= wdt; ship.invincible = Math.max(ship.invincible, fxSaiProt); }
  if (fxBalKind) {
    if ((fxBalT -= wdt) <= 0) clearShipFx(); // l'effet est MORT — les multiplicateurs retombent
    else {
      if (fxBalKind === 'infecte') raidCharge = Math.max(0, raidCharge - 0.04 * wdt); // la jauge perd 4 %/s
      if (fxBalKind === 'brule') { // — de PETITES FLAMMES sur le vaisseau
        fxBalFlameT -= wdt;
        if (fxBalFlameT <= 0) { fxBalFlameT = 0.14; particles.burst(ship.x + (Math.random() * 18 - 9), ship.y - 6, '#ff8c42', 3); }
        fxPuddleT -= wdt; // FX1 : le vaisseau LAISSE des flaques — 3 AU TOTAL (pool)
        if (fxPuddleT <= 0) {
          fxPuddleT = 0.6; // une toutes les 0,6 s : les trois tiennent la durée de l'effet
          for (let i = 0; i < fxPuddles.length; i++) if (fxPuddles[i].t <= 0) {
            fxPuddles[i].x = ship.x; fxPuddles[i].y = ship.y + 8; fxPuddles[i].t = 2; // Ø 18 px · 2 s
            break;
          }
        }
      }
      if (fxBalKind === 'petrif') { // FX1 : de PETITS ÉCLATS de pierre sur la coque FIGÉE
        fxEclatT -= wdt;
        if (fxEclatT <= 0) { fxEclatT = 0.16; particles.burst(ship.x + (Math.random() * 22 - 11), ship.y + (Math.random() * 16 - 8), '#a8b2bd', 3); }
      }
      if (fxBalKind === 'cadre') { // FX1 : la boîte de 140 px RÉTRÉCIT — 6 tirs du joueur et elle TOMBE
        const ch = fxCadreHalf(); // la demi-largeur COURANTE (70 → 35) — recalculée sans allocation
        for (let i = bullets.length - 1; i >= 0; i--) {
          const pb = bullets[i];
          if (pb.dead || Math.abs(pb.x - fxBalCageX) > ch + 4 || Math.abs(pb.y - fxBalCageY) > ch + 4) continue;
          freeBullet(pb); // mangé par le barreau — compactBullets le retirera (+ son POOL)
          particles.burst(pb.x, pb.y, '#e8f0ff', 3);
          if (++fxBalCageHit >= 6) { clearShipFx(); break; }
        }
      }
      if (fxBalKind === 'cadre') { // FX1 : il NE PEUT PAS en sortir — la cage LE CONFINDE (elle resserre sur lui)
        const ch = fxCadreHalf();
        const m = Math.max(4, ch - Math.max(ship.halfW, ship.halfH));
        ship.x = Math.min(fxBalCageX + m, Math.max(fxBalCageX - m, ship.x));
        ship.y = Math.min(fxBalCageY + m, Math.max(fxBalCageY - m, ship.y));
      }
      if (fxBalKind === 'entrave' || fxBalKind === 'saisi') { // — LE FIL tire à 120 px/s ; la TRAÎNE du SAISI BREF n'attire qu'à 60 (HYDm)
        let tx = -9, ty = -9; // tx < 0 : plus de cible — le fil pend dans le vide
        if (fxBalKind === 'entrave') { const bo = swarm.boss; if (bo && !bo.dead) { tx = bo.x; ty = bo.y; } }
        else { const bs = hydBossB && hydBossB.bites[fxBalSaisiI]; if (bs && bs.on) { tx = bs.x; ty = bs.y; } } // sa TENUE finie : la gueule LÂCHE
        if (tx > -9) {
          const ddx = tx - ship.x, ddy = ty - ship.y;
          const dd = Math.hypot(ddx, ddy);
          // HYDm : la traîne est DOUCE (60 px/s — le fil reste à 120) et elle
          // S'ADDITIONNE au mouvement du joueur : le contrôle ne lui est JAMAIS retiré.
          const sp = fxBalKind === 'saisi' ? 60 : 120;
          if (dd > 1) { const k = Math.min(1, (sp * wdt) / dd); ship.x += ddx * k; ship.y += ddy * k; }
        }
      }
    }
  }
  // FX1 — LES FLAQUES DE FEU de BRÛLÉ : elles vieillissent SEULES (2 s, pool de
  // 3) MÊME HORS effet ; les traverser RE-BRÛLE (l'effet se renouvelle — JAMAIS
  // de vie perdue). Le saut par fxBalKind évite le re-déclenchement image après
  // image : une traversée ne re-brûle qu'UNE fois tant que BRÛLÉ tient.
  for (let i = 0; i < fxPuddles.length; i++) {
    const p = fxPuddles[i];
    if (p.t <= 0) continue;
    p.t -= wdt;
    const pdx = ship.x - p.x, pdy = ship.y - p.y;
    const prr = 9 + Math.max(ship.halfW, ship.halfH); // Ø 18 px + la coque
    if (fxBalKind !== 'brule' && pdx * pdx + pdy * pdy < prr * prr) applyBalBfx('brule', swarm.boss);
  }
  // ——— §2 : PETITS ENNEMIS PENDANT LE COMBAT DE BOSS (les 8) — dès la PHASE 2 :
  // 5 NUÉES (le type le plus faible du jeu — hp 1, points bas) toutes les 9 s,
  // 7 s en phase 3. Entrées par les CÔTÉS comme G1 (hors champ, bande haute).
  // JAMAIS plus de 8 VIVANTES en même temps : sinon la salve SAUTE. Leur kill
  // paie la Déferlante ×2 (onEnemyKilled), compte pour le combo/série normalement
  // et ne lâche PAS de capsule ; ils MEURENT SANS récompense à la mort du boss.
  const bo5 = swarm.boss;
  if (bo5 && !bo5.dead && (bo5.phaseN ?? 1) >= 2) {
    fxBalSalveT -= wdt;
    if (fxBalSalveT <= 0) {
      fxBalSalveT = (bo5.phaseN ?? 1) >= 3 ? 7 : 9;
      let viv = 0;
      for (const e of swarm.enemies) if (e.minue && !e.dead) viv++;
      for (let i = 0; i < 5 && viv + i < 8; i++) {
        const left = (i & 1) === 0; // les DEUX porte — l'école des entrées latérales (en alternance)
        const en = swarm.spawnAt('nuue', left ? -34 : W + 34, H * (0.05 + Math.random() * 0.12), -1);
        en.sideDir = left ? 1 : -1; // il traverse VERS l'intérieur (sideDir retombera à 0 une fois entré)
        en.enterT = 0.5;            // la grâce d'arrivée (ENTER_T côté enemies.js)
        en.abEnter = 0;             // le chien de garde repart À ZÉRO (X27b)
        en.minue = true;            // BAL-B §2 : le TAG qui porte la Déferlante ×2 et le SANS-capsule
      }
    }
  }
}

/** BAL-B — DESSIN des effets : l'ANNEAU-ICÔNE de la couleur propre pulse autour
 *  du vaisseau ; PÉTRIFIÉ le TEINT en gris pierre ; RALENTI (FX1) le TEINT en
 *  BLEU ; INFECTÉ sonne du HALO vert ; ENTRAVÉ tend son fil cyan vers le boss ;
 *  SAISI laisse la traîne rouge de la gueule ; CADRÉ pose sa boîte BLANCHE qui
 *  RÉTRÉCIT (FX1 : 140 → 70 px) ; AVEUGLÉ jette le voile noir — SEUL plein
 *  écran du bloc : les tirs ennemis DU CERCLE (130 px) sont REDRAWNÉS par-dessus
 *  pour rester lisibles. FX1 : les FLAQUES de feu de BRÛLÉ se dessinent ICI
 *  d'abord (elles vivent même hors effet — pool de 3, Ø 18 px). */
function drawBalBFx(ctx) {
  // FX1 — LES FLAQUES DE FEU : deux cercles par flaque (l'école des flashs de
  // kill) — le manteau orangé fixe, le cœur ARDENT qui vacille. Fondu court à la
  // venue, extinction douce ; alpha bornée — zéro allocation.
  for (let i = 0; i < fxPuddles.length; i++) {
    const p = fxPuddles[i];
    if (p.t <= 0) continue;
    const pa = Math.min(1, (2 - p.t) / 0.15, p.t / 0.4);
    const flick = Math.sin(ship.time * 9 + i * 2.1); // le vacillement du feu (aucun état)
    ctx.globalAlpha = pa * 0.4;
    ctx.fillStyle = '#ff8c42';                        // le MANTEAU orangé (Ø 18 px)
    ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = pa * (0.5 + 0.2 * flick);       // le CŒUR clair qui respire
    ctx.fillStyle = '#ffd27f';
    ctx.beginPath(); ctx.arc(p.x, p.y, 4.5 + flick, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  const fx = fxBalKind, f = BALB_FX[fx];
  if (f) {
    const pu = 0.5 + 0.3 * Math.sin(ship.time * 7); // la respiration de l'icône
    const rr = Math.max(ship.halfW, ship.halfH) + 10;
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.25 * pu;             // l'ANNEAU-ICÔNE (couleur de l'effet)
    ctx.strokeStyle = f.col;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ship.x, ship.y, rr, 0, Math.PI * 2); ctx.stroke();
    if (fx === 'petrif') { // — PÉTRIFIÉ : la TEINTE gris pierre sur la coque
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = '#a8b2bd';
      ctx.beginPath(); ctx.arc(ship.x, ship.y, rr - 3, 0, Math.PI * 2); ctx.fill();
    } else if (fx === 'ralenti') { // FX1 : RALENTI — la TEINTE bleue sur la coque
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#57a9ff';
      ctx.beginPath(); ctx.arc(ship.x, ship.y, rr - 3, 0, Math.PI * 2); ctx.fill();
    } else if (fx === 'infecte') { // — INFECTÉ : le HALO vert
      ctx.globalAlpha = 0.25 + 0.15 * pu;
      ctx.strokeStyle = '#7fe85c';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(ship.x, ship.y, rr + 7, 0, Math.PI * 2); ctx.stroke();
    } else if (fx === 'entrave') { // — ENTRAVÉ : LE FIL cyan (tireté, qui MANGE vers le boss)
      const bo = swarm.boss;
      if (bo && !bo.dead) {
        ctx.globalAlpha = 0.8;
        ctx.strokeStyle = '#39d7e6';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.lineDashOffset = -ship.time * 40;
        ctx.beginPath(); ctx.moveTo(ship.x, ship.y); ctx.lineTo(bo.x, bo.y); ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (fx === 'saisi' && hydBossB) { // — SAISI : la traîne rouge de la gueule (pendant sa TENUE)
      const bs = hydBossB.bites[fxBalSaisiI];
      if (bs && bs.on) {
        ctx.globalAlpha = 0.8;
        ctx.strokeStyle = '#ff5252';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(ship.x, ship.y); ctx.lineTo(bs.x, bs.y); ctx.stroke();
      }
    } else if (fx === 'cadre') { // FX1 : CADRÉ — la boîte de 140 px QUI RÉTRÉCIT (elle tombe à 70)
      ctx.globalAlpha = 0.55 + 0.3 * (fxBalCageHit / 6); // plus elle est MANGÉE, plus la barre VIBRE
      ctx.strokeStyle = '#e8f0ff';
      ctx.lineWidth = 3;
      const ch = fxCadreHalf();                         // la demi-largeur COURANTE (70 → 35)
      ctx.strokeRect(fxBalCageX - ch, fxBalCageY - ch, ch * 2, ch * 2);
    }
    ctx.restore();
  }
  if (fx === 'aveugle') { // — AVEUGLÉ : le voile noir (alpha 0,85) SAUF le cercle doux de 130 px
    const g = ctx.createRadialGradient(ship.x, ship.y, 92, ship.x, ship.y, 158);
    g.addColorStop(0, 'rgba(6, 9, 18, 0)');
    g.addColorStop((130 - 92) / (158 - 92), 'rgba(6, 9, 18, 0.85)'); // le bord DOUX tombe à 130 px
    g.addColorStop(1, 'rgba(6, 9, 18, 0.85)');                       // au-delà : plein voile
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < ebullets.length; i++) { // les tirs ennemis DU CERCLE restent VISIBLES
      const b = ebullets[i];
      const dx2 = b.x - ship.x, dy2 = b.y - ship.y;
      if (dx2 * dx2 + dy2 * dy2 < 130 * 130) b.draw(ctx);
    }
  }
}

// ——— PW2 (v0.52.1) : LE CŒUR DE LA DÉFERLANTE ————————————————————————————
/** PW2 — la VALEUR d'un kill : DEF_UNIT pondérée par les PV RELATIFS de la
 *  victime — ce qu'« elle pèse » face à un ORDINAIRE de SA vague (waveHpK).
 *  Un drifter paie ~1 unité, un RARE ×2,2, un tank bien plus ; PLAFOND ×6 :
 *  un boss ne paie pas la déferlante à lui seul (elle reste aux kills). */
function dflGainOf(e) {
  const rel = (e.maxHp ?? e.hp ?? 1) / Math.max(1, waveHpK(swarm.wave));
  return DEF_UNIT * Math.min(6, Math.max(0.35, rel));
}

/** PW2 — horloge de la Déferlante (une fois par frame, en jeu) :
 *  · EN DÉFERLANTE : le compte tombe et la jauge MIRROR le temps restant ;
 *  · HORS : vidage DOUX (DEF_DRAIN × DEF_SEUIL par seconde) après DEF_IDLE_S
 *    sans kill — chaque kill (onEnemyKilled) remet dflIdleT à zéro ;
 *  · PLEINE → déclenchement : DEF_DUR secondes, annonce, musique d'un cran,
 *    teinte cuite (dflCol) — ship.dfl lu par shoot() (cadence ×2). */
function dflTick(wdt) {
  if (dflT > 0) {                                  // — DÉFERLANTE EN COURS
    dflT -= wdt;
    if (dflT <= 0) {                               // — …ET SON COMPTE EST TOMBÉ
      dflT = 0; dflJ = 0; ship.dfl = false; musicDefl(false); // la musique redescend
      return;
    }
    dflJ = DEF_SEUIL * (dflT / DEF_DUR);           // la jauge dit le TEMPS RESTANT
    return;
  }
  if (dflJ <= 0) return;
  dflIdleT += wdt;                                 // — HORS : le vidage DOUX
  if (dflIdleT >= DEF_IDLE_S) dflJ = Math.max(0, dflJ - DEF_SEUIL * DEF_DRAIN * wdt);
  if (dflJ < DEF_SEUIL) return;
  // — PLEINE → LA DÉFERLANTE (6 s). Teinte CUITA ICI (pas par image), gerbe
  // du pool, annonce. Zéro allocation : tout vit déjà.
  dflCol = hullColor(VAISSEAUX[curShipId()], '');
  dflT = DEF_DUR; dflIdleT = 0; ship.dfl = true; musicDefl(true);
  particles.burst(ship.x, ship.y + 10, dflCol, 24);
  announce('DÉFERLANTE !'); play('victory', 1.2, 0.7);
}

/** PW2 — la morsure du CONTACT : ANNULÉE pendant la déferlante (« intouchable
 *  au CONTACT seulement » — les tirs ennemis mordent toujours plus bas). */
function contactHurt() { if (dflT <= 0) hitShip(); }

function hitShip(dmg = 1) {
  bossFlawless = false; // X13c : ENCAISSER tue le « SANS FAUTE » du boss en cours
  dbWaveHits++;         // DB1 : une MORsure de plus — comptée dans la vague courante
  if (BENCH && !MORTAL) return; // bench standard : invincible — &mortal encaisse pour de vrai
  if (PDV) { // ?pdv — LE COUP MORD LA BARRE DE PV ; vidée, il coûte une vie
    shipHp -= dmg; pvHitDelay = PDV_REGEN_DELAY; pvFlashT = 0.25;
    if (shipHp <= 0) { // la barre crevée : un BOUCLIER saute à la place d'une vie (X16b), sinon UNE VIE — puis elle se refait
      shipHp = shipHpMax;
      if (ship.boucliers > 0) { ship.boucliers--; bShl++; play('shieldHit'); particles.burst(ship.x, ship.y - 30, POWERUPS.shield.color, 22); }
      else { dbDeathCause = 'missile'; dbDeathSource = 'tir'; loseLife(); }
    }
  }
  for (let i = 0; i < BUS.hurt.length; i++) BUS.hurt[i](); // R3b : ÉPINE / FRÉNÉSIE
  if (treeFx.thorn > 0) { // X11c ÉPINE ASTRALE — le rempart a des dents : l'agneau mord
    const t = nearestEnemy(ship.x, ship.y); // X16c : les ÉPINES sont passives
    const th = treeFx.thorn * PASSIVE_MUL;
    if (t) { addDmg(th, true); const k = t.hit(th, true, 0); if (k) onEnemyKilled(t); }
  }
  if (cardStats.echoRing) shieldRing(); // X4b ÉCHO DÉFENSIF : 12 tirs en rayon
  for (let i = 0; i < cardStats.ripN; i++) // X6c CONTRE-ONDE : une onde par pile
    G.blastAt(ship.x, ship.y, 105 + i * 25, 3);
  ship.hurt();                    // l'invulnérabilité + le flash (player.js)
  play('hurt');
}

/** X13c — LA MORSURE D'UNE SIGNATURE : le combo tombe À ZÉRO, RIEN d'autre —
 *  les vies se perdent À LA LIGNE DU BAS, jamais ici (règle d'or de la phase).
 *  La punition est PROPORTIONNÉE et se SOLDE : le canon tire à 50 % pendant
 *  SIGS.hitT s (player.js sigT) — plus aucune perte de bonus durable. */
function sigBite() {
  combo = 0; comboT = Math.min(comboT, 0.35); // la chaîne CASSE (fenêtre courte)
  ship.sigT = SIGS.hitT;                      // …le canon à 50 % (cadence ×2)
  bossFlawless = false;                       // « SANS FAUTE » se paie au millimètre
  particles.burst(ship.x, ship.y, '#ff9f43', 8); // l'étincelle de la morsure
}

/** Applique un bonus ramassé (armes/bouclier côté Ship, vie & bombe ici).
 *  S1/S3 : chaque ramassage SONNE par FAMILLE et fait naître son ÉTIQUETTE —
 *  « TRIPLE III → IV » dans la couleur du module (atlas pré-cuit). */
function applyPowerType(type, px = 0, py = 0) {
  const meta = POWERUPS[type]; // couleur + famille (S3)
  ship.pickT = 0.3;            // X16j — la TEINTE BRÈVE du ramassage (drawShipHull)
  // X8a — LE TEXTE DE LA CAPSULE : 1,5 s en petit AU-DESSUS DU VAISSEAU
  // (« RAPIDE : tu tires 15 % plus vite — 20 s »). Phrases CUITES (cache
  // levelLabel) ; pour un module, la phrase lit le niveau QUI VIENT d'être pris.
  // X15a : les PHRASES de capsule (non-modules) restent AU-DESSUS DU VAISSEAU ;
  // UN MODULE, lui, ne montre plus que SON NOM — 1 s au ramassage (ci-dessous).
  if (CAP_TEXT[type] && !MODULES[type]) {
    const capTr = CAP_TR[type] && CAP_TR[type][ship.hull]; // X14c1 : la capsule DIT le mot du vaisseau (famille T)
    spawnPickLabel(capTr ?? CAP_TEXT[type](), meta.color, ship.x, ship.y - 52, 1.5);
  }
  if (type === 'coffre') { // R3b : LE coffre du boss — gong + étiquette, puis draft
    play('pickGong');
    spawnPickLabel(meta.label, meta.color, px, py - 26);
    // X16a2 § 2 — APRÈS un BOSS : si un DUO est disponible (deux parents
    // possédés, duo jamais pris), le choix se porte entre CE DUO et une forge.
    // Sinon : L1 — le coffre normal ouvre « CHOISIS UNE CARTE » avec 3 cartes
    // de RARETÉ RARE MINIMUM (rollScreen les pose) — la « ligne module » de
    // X23 est MORTE : les modules se prennent DANS le pool. Puis le cycle reprend.
    const duos = duoReady((id) => ownedCards.get(id) ?? 0);
    openDraft(true, duos.length ? null : (coffreLegend ? { minRar: 'l' } : null), duos.length ? 'duo' : 'carte');
    coffreLegend = false; // le drapeau meurt avec son coffre
    return;
  }
  if (type === 'life') {
    play('pickGong', 1.25); // les RARES sonnent gong grave (S3.6)
    spawnPickLabel(meta.label, meta.color, px, py - 26);
    if (PDV) { shipHpMax += 2; shipHp = shipHpMax; } // ?pdv : +2 PV MAX (barre pleine) — bonus de PV du prototype
    if (lives < MAX_LIVES + lifeCapB) lives = Math.min(MAX_LIVES + lifeCapB, lives + 1); // SAUT2b : le plafond SUIT les +2 VIES du CŒUR D'ÉTOILE
    else score += 200; // vies au max : compensé en points
    return;
  }
  if (type === 'bomb') { // instantané : ne prend pas la place d'une arme
    play('pickGong', 1.4);
    spawnPickLabel(meta.label, meta.color, px, py - 26);
    bombBlast();
    return;
  }
  // Boosts temporaires : des minuteries côté vaisseau, pas des armes. Un
  // re-ramassage AJOUTE sa durée (plafonnée) : on peut vraiment s'empiffrer.
  if (type === 'mirror') { // DÉFENSE → son cristallin (S3.6)
    if (PDV) { // ?pdv — PAS D'EMPILEMENT : actif ou en recharge, la capsule donne +1 PV au lieu d'un renvoi permanent
      if (ship.mirror > 0 || pvMirrorCd > 0) {
        if (shipHp < shipHpMax) shipHp = Math.min(shipHpMax, shipHp + 1);
        spawnPickLabel('MIROIR — RECHARGE', POWERUPS.mirror.color, px, py - 26); play('pickGlass');
        return;
      }
      ship.mirror = PDV_MIRROR_CAP; // UNE fenêtre de 8 s, puis cooldown (pvTick)
      spawnPickLabel(meta.label, meta.color, px, py - 26); play('pickGlass');
      return;
    }
    play('pickGlass');
    spawnPickLabel(meta.label, meta.color, px, py - 26);
    ship.mirror = Math.min(BOOST_CAPS.mirror, ship.mirror + DEFLECT.MIR_T); return; // X10a : renvoi TOTAL (8 s par capsule, cumulables)
  }
  if (type === 'ghost') {
    play('pickGlass', 1.1);
    spawnPickLabel(meta.label, meta.color, px, py - 26);
    ship.ghost = Math.min(BOOST_CAPS.ghost, ship.ghost + 5); return;    // intangibilité
  }
  if (MODULES[type]) { // ——— MODULE D'ARME : niveau +1 — X23 PERMANENT (gardé
    const before = ship.mods[type].lvl; // pour la run ; horloge et cristal MORTS).
    // X16g : CAPSULE AU-DELÀ DU MAX → DE L'OR. TRIPLE plafonne à 3 (l'éventail
    // ne doit plus couvrir l'écran) : le surplus se PAIE en orbes — comme la
    // capsule VIE pleine (vies au max : +200 pts), le ramassage rend quelque
    // chose. X23 : rien à « refléchir », rien à cristalliser — le niveau monte
    // et RESTE.
    const auMax = before >= MODULES[type].max;
    ship.addModule(type);
    const after = ship.mods[type].lvl;
    // L'ÉTIQUETTE du palier (S1) : « TRIPLE », puis « TRIPLE I → II »… —
    // dans la COULEUR du module, sprite CUIT au chargement (jamais en partie).
    // X15a : LE NOM SEUL, 1 s AU-DESSUS DU VAISSEAU — plus de palier romain,
    // plus d'étiquette sous la capsule (l'icône suffit).
    spawnPickLabel(MODULES[type].name, meta.color, ship.x, ship.y - 52, 1);
    if (after > before) {
      // ARMES → métal ; la hauteur MONTE avec le niveau (S1) : chaque palier
      // s'entend. rate ≤ ~1,5 — le timbre reste celui du métal.
      play('pickMetal', 1 + (after - 1) * 0.07);
    }
    if (after === before || auMax) { // O1 : AU-DELÀ DU MAX, l'or payait le
      // surplus — il ne paie plus RIEN (l'économie est morte).
    }
    return;
  }
  // 'shield' (DÉFENSE → cristallin) et le reste : Ship.applyPower.
  play('pickGlass', type === 'shield' ? 1 : 0.9);
  spawnPickLabel(meta.label, meta.color, px, py - 26);
  ship.applyPower(type);
}

// ——— POPUPS DE RAMASSAGE (S1/S3.6) : objets POOLÉS round-robin, SPRITES CUIT
// au chargement (levelLabel) — le ramassage fait naître un « TRIPLE III → IV »
// qui s'envole et s'éteint, zéro allocation par frame.
const PICK_LABEL_LIFE = 1.1; // durée de vie d'une étiquette (s)
const pickLabels = [];       // { img, w, h, x, y, t, life } — pré-alloué ICI
for (let i = 0; i < 6; i++) pickLabels.push({ img: null, w: 0, h: 0, x: 0, y: 0, t: 0, life: PICK_LABEL_LIFE });
let pickLabelHead = 0;       // round-robin : le plus vieux est ÉCRASÉ, jamais alloué

function spawnPickLabel(text, color, x, y, life = PICK_LABEL_LIFE) { // X8a : `life` — les PHRASES de capsule vivent 1,5 s
  const s = levelLabel(text, color); // cache : cuit au chargement ou une fois
  const L = pickLabels[pickLabelHead];
  pickLabelHead = (pickLabelHead + 1) % pickLabels.length;
  L.img = s.img; L.w = s.w; L.h = s.h;
  // X10d BUG FIX 1 — RECADRAGE DANS L'AIRE : l'ancienne garde (46 px) ignorait
  // la LARGEUR de l'étiquette — une phrase longue déborderait à gauche. On
  // clampe par MOITIÉ de largeur : plus jamais de texte coupé hors du canvas.
  L.x = Math.max(L.w / 2 + 6, Math.min(W - L.w / 2 - 6, x));
  L.y = y; // la position DEMANDÉE — la file d'empilement compare d'ici
  // X10d BUG FIX 2 — JAMAIS DEUX ÉTIQUETTES AU MÊME ENDROIT : si une étiquette
  // vivante chevauche la zone, on EMPILE la nouvelle au-dessus (les annonces
  // « FRAPPE ORBITALE ! » en double se lisent enfin, l'une sous l'autre).
  for (let pass = 0; pass < 3; pass++) {
    let clash = false;
    for (let i = 0; i < pickLabels.length; i++) {
      const O = pickLabels[i];
      if (O === L || O.t <= 0) continue;
      if (Math.abs(O.x - L.x) < (O.w + L.w) / 2 && Math.abs(O.y - L.y) < O.h + 4) {
        L.y = O.y - O.h - 4; // empile au-dessus de la concurrente
        clash = true;
        break;
      }
    }
    if (!clash) break;
  }
  L.t = life;
  L.life = life;
}

/** Horloges des étiquettes — en TEMPS RÉEL (comme les popups, jamais gelées). */
function tickPickLabels(dt) {
  for (let i = 0; i < pickLabels.length; i++) {
    if (pickLabels[i].t > 0) pickLabels[i].t -= dt;
  }
}

// ——— X12a LES ÉTIQUETTES D'ENNEMIS : SEULS les ÉLITES (rareté > 0) et le
// BOSS / MINI-BOSS PORTENT UN NOM — et JAMAIS plus de TROIS à l'écran : les
// TROIS PLUS PROCHE(S) du vaisseau (la vague 41 saturait l'aire de noms). Le
// choix se pose UNE FOIS par frame (update, après swarm.update) ; le MUET de
// 2 s puis les deux FONTUS vivent dans Enemy.update (lbl → lblA). Zéro GC.
const lblTrio = [null, null, null]; // les trois porteurs du frame — réécrit à vie
const lblD3 = [0, 0, 0];            // leurs distances AU VAISSEAU (au carré)
function pickEnemyLabels() {
  const sx = ship.x, sy = ship.y;
  for (let i = 0; i < 3; i++) lblTrio[i] = null;
  for (const e of swarm.enemies) {
    if (e.dead || !(e.rarity > 0 || e.isBoss || e.t.behavior === 'colosse')) continue;
    const d = (e.x - sx) * (e.x - sx) + (e.y - sy) * (e.y - sy);
    if (lblTrio[2] && d >= lblD3[2]) continue; // déjà trois — et lui est plus loin
    let k = 2; // insertion TRIÉE (le plus proche d'abord — un shift par slot)
    while (k > 0 && (!lblTrio[k - 1] || d < lblD3[k - 1])) {
      lblTrio[k] = lblTrio[k - 1]; lblD3[k] = lblD3[k - 1]; k--;
    }
    lblTrio[k] = e; lblD3[k] = d;
  }
  for (const e of swarm.enemies) { // le RESTE se tait — l'éviction se LIT en fondu
    let on = false;
    for (let i = 0; i < 3; i++) if (lblTrio[i] === e) { on = true; break; }
    e.lbl = on ? 1 : 0;
  }
}

/** Rend les étiquettes : drawImage pur, fondu de sortie +envol léger. */
function drawPickLabels() {
  if (state !== 'playing') return; // X12a : masquées dès qu'un écran/menu est ouvert
  for (let i = 0; i < pickLabels.length; i++) {
    const L = pickLabels[i];
    if (L.t <= 0) continue;
    const life = L.t / (L.life || PICK_LABEL_LIFE); // 1 → 0
    ctx.globalAlpha = Math.min(1, L.t / 0.3); // fondu de sortie
    ctx.drawImage(L.img,
      L.x - L.w / 2, L.y - (1 - life) * 30 - L.h / 2, // s'envole en mourant
      L.w, L.h);
  }
  ctx.globalAlpha = 1;
}

syncUiEra(); // U3 : L'ÈRE DES MENUS SE POSE AU CHARGEMENT — elle suit le RECORD du joueur
showMenu(); // écran d'accueil au chargement

// ——— S2 : LA VERSION se lit dans l'écran BUILD et les résumés (et, depuis
// X12a, dans la PAUSE — syncHud l'y écrit). Écrits UNE FOIS au chargement :
// ce sont des constantes, pas du HUD vivant. Plus de #menu-ver ni #hud-ver :
// X12a — les écrans (titre, saut) n'affichent QUE la version de leur écran.
document.querySelector('#build-ver').textContent = VER_TXT; // écran BUILD (= pause TAB)

// ——— HUD (écrit seulement si la valeur change)
const hudCache = {};
function setText(el, key, val) {
  if (hudCache[key] !== val) { hudCache[key] = val; el.textContent = val; }
}
// X10d — LA PAUSE porte score · record · version (le HUD ne les garde plus).
const verCache = { v: '' };
// ——— X13b LA BANDE DU BOSS EST LE PREMIER PLAN DE L'AIRE ————————————————
// Son bas (+ 24 px) devient UI_TOP.text : AUCUN texte (bulle codex, étiquette
// d'ennemi) n'y entre plus. La bande est OPAQUE et au premier plan côté CSS ;
// ici on protège sa zone — mesurée AU DOM (elle grandit avec l'écran).
let bandLive = false, bandBoss = null, bandUrg = false;
let bandArm = false, bandVuln = false; // BAL-B §3 : l'état ARMURE / VULNÉRABLE de la bande — les classes ne bougent QU'AU CHANGEMENT (le CSS transitionne en 0,15 s)
function measureBand() {
  if (!bandLive) { UI_TOP.text = 44; return; }
  const cr = canvas.getBoundingClientRect();
  const sr = bossStripEl.getBoundingClientRect();
  if (cr.height > 0) UI_TOP.text = (sr.bottom - cr.top) * (H / cr.height) + 24;
}
/** X13b : LES ENCOCHES DE PHASE dans la piste de la bande — gradation posée
 *  UNE fois par boss (un cran blanc par seuil : la barre raconte les phases).
 *  X21 : la piste ne porte PLUS les segments multicolores — sa couleur UNIE
 *  (la barre SUIVANTE) est posée par paintBossBarNow ; les encoches BLANCHES
 *  des phases restent PAR-DESSUS, lisibles sur toute la piste. */
function setBandNotches(phaseAt) {
  let notch = 'linear-gradient(90deg, transparent';
  for (const p of phaseAt) { // X13b : un cran blanc par seuil de phase
    const q = Math.max(0.4, Math.min(99.6, p * 100));
    notch += `, #fff ${q - 0.4}%, #fff ${q + 0.4}%, transparent ${q + 0.4}%`;
  }
  bossBarEl.style.backgroundImage = `${notch})`;
}

/** X21 — LA BARRE COURANTE EN UNE SEULE COULEUR : le REMPLISSAGE porte la
 *  couleur de la barre QUI SE TAIT, et le fond derrière elle porte LA COULEUR
 *  DE LA BARRE SUIVANTE (unie — plus de dégradé arc-en-ciel ; la capture
 *  x16n-barres demandait « lisible »). Repeint AU CHANGEMENT SEUL (nouveau
 *  boss, barre vidée, chrono urgent) — jamais par frame. Le repère : segment
 *  k ↔ palette [(N-1-k) % 6] — la droite (première vidée) est ROUGE, comme
 *  X16n. Le chrono urgent force tout en rouge (l'école X13b). */
function paintBossBarNow(lb, urg) {
  const N = Math.max(1, lb.nBars);
  const f = Math.min(1, Math.max(0, lb.hp / Math.max(1, lb.maxHp)));
  const k = Math.min(N - 1, Math.max(0, Math.ceil(f * N) - 1)); // segment EN COURS
  const col = (j) => BOSS_BAR_COLORS[(N - 1 - Math.max(0, j)) % BOSS_BAR_COLORS.length];
  bossFillEl.style.backgroundColor = urg ? '#ff5c4d' : col(k);
  const nb = k > 0 ? col(k - 1) : col(0); // la SUIVANTE — sinon LA MÊME en fondu
  bossBarEl.style.backgroundColor = urg ? '#ff5c4d40' : `${nb}66`;
}

/** X27 — LES ICÔNES DES TRAITS DU BOSS : une petite icône CUITe par trait, à
 *  droite de la barre de vie (le nom les ÉCRIT aussi — la barre les MONTRRE).
 *  Le dataURL est CACHÉ par trait (5 au plus pour toute la run) et le DOM ne
 *  se réécrit QU'AU NOUVEAU BOSS — zéro canvas, zéro string par frame. */
const traitIconURL = new Map(); // clé → dataURL (cuit UNE fois par trait)
function paintTraitIcons(b) {
  let html = '';
  for (let i = 0; i < b.traitN; i++) {
    const k = b.traits[i];
    let u = traitIconURL.get(k);
    if (!u) { u = traitIconOf(k).img.toDataURL(); traitIconURL.set(k, u); }
    html += `<img src="${u}" alt="${k}">`;
  }
  bossTraitsEl.innerHTML = html; // `:empty` (CSS) tait la rangée sans trait
}

/** X26 — LES PIÈCES SE LIT : liens fins cœur→pièces VIVANTES, voile hexagonal
 *  tant qu'un BOUCLIER-piece tient, LE SPRITE CUIT DE LEUR TYPE (X26c : les
 *  sprites-claude 3D par étape — la même chaîne que les ennemis et les boss,
 *  pool cuit par eres.js — et l'art NÉON de l'ère 1 en repli) + mini-barre de
 *  vie fine au premier coup reçu + FLASH au coup ; « OUVERT » au-dessus du boss
 *  (C3) et les textes de destruction B4 (pool préalloué — X26c : ils MOURRENT
 *  VRAIMENT, horloge en temps réel). Que des traits nus et des BLITS de
 *  sprites cuits — JAMAIS de gradient par frame (« canvas run + 0 »). L'ancienne
 *  lecture X16n du bouclier à générateurs est MUTÉE ici. */
const POP_N = 2;              // X26c : AU PLUS DEUX textes « DÉTRUIT » à l'écran — le plus vieux est ÉCRASÉ
const BOSS_POP_LIFE = 1.2;    // X26c : il monte de 24 px en 1,2 s en s'estompant, PUIS il est retiré
const bossPops = Array.from({ length: POP_N }, () => ({ x: 0, y: 0, t: 0, k: 'C' }));
let bossPopI = 0;
function bossPop(x, y, k) { // X26c : un slot Tourne ; L'ART est cuit par type (piecePopArt)
  const p = bossPops[bossPopI];
  bossPopI = (bossPopI + 1) % POP_N;
  p.x = x; p.y = y; p.k = k; p.t = BOSS_POP_LIFE;
}
/** X26c — LE BUG DES TEXTES IMMORTELS : l'ancienne horloge'était `benchT`, qui
 *  N'AVANCE QU'EN BANC — hors banc elle restait GELÉE à 0, l'âge ne se
 *  décomptait JAMAIS et le texte restait à l'écran pour toujours. Maintenant :
 *  la même horloge EN TEMPS RÉEL que les étiquettes (tickPickLabels). */
function tickBossPops(dt) {
  for (let i = 0; i < POP_N; i++) if (bossPops[i].t > 0) bossPops[i].t -= dt;
}

// REV-B : les 8 boss À MÉCANIQUE — leur fenêtre se lit AU JEU (mur, têtes…) :
// plus d'étiquette « OUVERT » pour eux (la lueur reste).
const BOSS_MECA = ['monolith', 'matriarcha', 'chimere', 'architecte', 'tisserand', 'hydre', 'prisme', 'eclipse'];

function drawBossPieces(c) {
  const bo = swarm.boss;
  if (!bo || bo.dead) return;
  const pu = 0.5 + 0.2 * Math.sin(bo.time * 4);
  // — LIENS : du cœur aux pièces VIVANTES (traits fins, pulse léger).
  c.globalAlpha = 0.3 + 0.25 * pu;
  c.strokeStyle = '#bfe9ff';
  c.lineWidth = 1.5;
  for (let i = 0; i < bo.pieces.length; i++) {
    const p = bo.pieces[i];
    if (!p || p.hp <= 0) continue;
    c.beginPath(); c.moveTo(bo.x, bo.y); c.lineTo(p.x, p.y); c.stroke();
  }
  // — LE VOILE hexagonal sur la coque : tant qu'AU MOINS UN BOUCLIER-piece vit
  // (X26 B2 — le cœur ne prend que 40 % : c'est LUI que le voile protège).
  if (bo.bOn > 0) {
    const S = bo.t.w * 0.62; // le voile couvre la coque sans l'étouffer
    c.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = Math.PI / 6 + (Math.PI * 2 * k) / 6;
      const x = bo.x + Math.cos(a) * S, y = bo.y + Math.sin(a) * S;
      if (k === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
    c.globalAlpha = 0.1 + 0.06 * pu;
    c.fillStyle = '#bfe9ff';
    c.fill();
    c.globalAlpha = 0.4 + 0.2 * pu;
    c.lineWidth = 1;
    c.stroke();
  }
  // — LES PIÈCES : LE SPRITE CUIT DE LEUR TYPE (X26c) — le pool réaliste d'
  // eres.js (mêmes étapes, même fondu holo→réel que les ennemis) ; en ère néon
  // (d < 2, pool jamais cuit) l'ART NÉON simple du type prend le relais (même
  // trait et même lueur que les ennemis néon). UN SEUL blit dans les deux cas,
  // flash au coup (la silhouette blanche du pool si elle existe) + mini-barre.
  for (let i = 0; i < bo.pieces.length; i++) {
    const p = bo.pieces[i];
    if (!p || p.hp <= 0) continue;
    const col = PIECE_COLS[p.k] ?? '#bfe9ff';
    const ep = ereShip(PIECE_FILE[p.k]); // null : ère néon ou cuisson pas encore faite
    const pmix = ep ? ereFadeMix() : 1;  // D1 — le fondu enchaîné DES PIÈCES aussi
    const real = !!(ep && pmix >= 1); // la même école que Enemy.draw
    const na = pieceNeonArt(p.k);          // { img, S } — l'art néon (toujours cuit)
    const src = real ? ep.n : na.img;      // le canvas QUI PARLE
    const dS = real ? ep.S : na.S;         // sa taille de blit
    c.globalAlpha = 1;
    c.drawImage(src, p.x - dS / 2, p.y - dS / 2, dS, dS);
    if (ep && pmix < 1) { // D1 — FONDU ENCHAÎNÉ (6 s) : l'ANCIEN sprite (oldPool)
      // s'efface sous alpha 1 − mix, le NOUVEAU apparaît sous alpha mix.
      const po = ereShipOld(PIECE_FILE[p.k]);
      if (po) {
        c.globalAlpha = 1 - pmix;
        c.drawImage(po.n, p.x - po.S / 2, p.y - po.S / 2, po.S, po.S);
      }
      c.globalAlpha = pmix;
      c.drawImage(ep.n, p.x - ep.S / 2, p.y - ep.S / 2, ep.S, ep.S);
      c.globalAlpha = 1;
    }
    if (p.flash > 0) { // X26 B4 : le FLASH AU COUP (pieceHit le pose à 0,12 s)
      c.globalAlpha = Math.min(1, p.flash * 8);
      if (real && ep.wht) c.drawImage(ep.wht, p.x - dS / 2, p.y - dS / 2, dS, dS); // la silhouette blanche du pool
      else { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(p.x, p.y, 16, 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = 1;
    }
    // X26c : LA MINI-BARRE — fine (3 × 36 px), SANS contour blanc, couleur du
    // type à 70 % ; elle n'apparaît QU'APRÈS le premier coup reçu.
    if (p.hp < p.maxHp) {
      const frac = Math.max(0, p.hp / p.maxHp);
      c.globalAlpha = 0.7;
      c.fillStyle = '#131a36'; // le rail sombre discret — jamais de blanc
      c.fillRect(p.x - 18, p.y - 32, 36, 3);
      c.fillStyle = col;
      c.fillRect(p.x - 18, p.y - 32, 36 * frac, 3);
      c.globalAlpha = 1;
    }
  }
  // — X26 C3 : « OUVERT » au-dessus du boss — la fenêtre se lit SANS sonde.
  if (bo.openState === 2) {
    // REV-B : les 8 boss À MÉCANIQUE lisent leur fenêtre AU JEU (mur du Monolithe,
    // têtes de l'Hydre…) — le texte « OUVERT » les EMBROUILLAIT : plus d'étiquette
    // pour eux, LA LUEUR reste. Les autres boss gardent leur étiquette.
    const noLabel = BOSS_MECA.includes(bo.kind); // REV-B — voir la table au-dessus de drawBossPieces
    c.font = 'bold 15px monospace';
    c.textAlign = 'center';
    if (bo.kind === 'eclipse') { // BX8 — SA fenêtre S'APPELLE : « COURONNE » (la frontière tenue 3 s)
      if (!noLabel) { c.fillStyle = '#ffe9a3'; c.fillText('COURONNE ×3', bo.x, Math.max(UI_TOP.text + 20, bo.y - bo.t.h * 0.62 - 14)); }
      c.strokeStyle = '#ffcf5c'; // …et l'anneau d'or ENTOURLE le vaisseau — là où la puissance se joue (la LUEUR tient)
      c.globalAlpha = 0.8; c.lineWidth = 2;
      c.beginPath(); c.arc(ship.x, ship.y, 30 + Math.sin(runClock * 6) * 2.5, 0, Math.PI * 2); c.stroke();
      c.globalAlpha = 1;
    } else if (!noLabel) {
      c.fillStyle = '#ffd166';
      c.fillText('OUVERT', bo.x, Math.max(UI_TOP.text + 20, bo.y - bo.t.h * 0.62 - 14));
    }
    c.textAlign = 'left';
  }
  // — X26 B4/c : les textes de destruction (1,2 s — ils MONTENT de 24 px en
  // s'estompant, puis le slot se vide ; pool préalloué + art cuit par type).
  for (let i = 0; i < POP_N; i++) {
    const p = bossPops[i];
    if (p.t <= 0) continue;
    const age = BOSS_POP_LIFE - p.t; // l'âge écoulé : 0 → 1,2 s
    c.globalAlpha = Math.min(1, p.t / 0.35); // fondu de sortie (la fin seulement)
    const a = piecePopArt(p.k); // le label CUIT (13 px, couleur douce du type)
    c.drawImage(a.img, p.x - a.w / 2, p.y - (age / BOSS_POP_LIFE) * 24 - a.h / 2, a.w, a.h);
  }
  c.globalAlpha = 1;
  c.textAlign = 'left';
}
// ——— U1 (v0.46.0) : LES TROIS ÈRES DE L'INTERFACE (« borne verticale ») ———
// La classe de <body> porte l'ère en cours : ui-neon · ui-holo · ui-reel —
// LUE DANS la « d » de la vague (eres.js) : d < 2 → néon ; 2 ≤ d < 3 →
// hologramme ; d ≥ 3 → réel. D1 (v0.49.9) : le changement de classe est
// IMMÉDIAT et la CSS INTERPOLE 3 S (background/color/border-color/box-shadow/
// filter des éléments du HUD — style.css) : l'ancien FONDU D'1 S (opacity,
// .ui-swap) est MORT. Au LANCEMENT de partie (uiInstantNext), .ui-no-xfade
// coupe la transition : le néon de départ est immédiat. ZÉRO travail par
// frame — UNE classe posée, le CSS fait le reste (« canvas run + 0 »).
// GRAPHISMES CLASSIQUES ⇒ d = 0 ⇒ néon partout (la règle des vaisseaux s'y applique).
// U3 : les DÉCLARATIONS de l'ère (UI_ERAS · uiEraName · uiEraPainted ·
// uiEraForce · uiEraTimer) et L'ÈRE DU RECORD (uiEraOfRecord) vivent
// AU-DESSUS de setState — le hook d'état les lit dès le premier changement.

/** L'ère d'interface du réalisme `d` — LES TROIS PORTES du brief U1. */
function uiEraOfD(d) { return d < 2 ? 'neon' : (d < 3 ? 'holo' : 'reel'); }

/** L'ère de la vague en cours — ere.js REPOND sa d (ou l'ère 1 si CLASSIQUE). */
function uiEraOfWave() { return ereEnabled() ? uiEraOfD(ereCurrent().d) : 'neon'; }

/** Pose l'ère sur <body>. D1 : PLUS DE FONDU JS — le changement de classe est
 *  IMMÉDIAT et la CSS INTERPOLE 3 S (voir le bloc U1 ci-dessus). `instant`
 *  (chargement, hook) OU uiInstantNext (LANCEMENT de partie : le néon de
 *  départ est immédiat) posent .ui-no-xfade le temps d'un recadrage : AUCUNE
 *  transition. */
function setUiEra(name, instant = false) {
  if (!UI_ERAS.includes(name)) return;
  uiEraName = name;
  const snap = instant || uiInstantNext; // D1 : lancement de partie — SANS transition
  uiInstantNext = false;
  clearTimeout(uiEraTimer);
  document.body.classList.toggle('ui-no-xfade', snap);
  if (snap) uiEraTimer = setTimeout(() => document.body.classList.remove('ui-no-xfade'), 80);
  document.body.classList.remove('ui-neon', 'ui-holo', 'ui-reel');
  document.body.classList.add('ui-' + name);
  uiEraPainted = name;
}

/** L'ère de l'instant : le hook FORCÉ ; sinon, aux ÉTATS DE MENU (titre ·
 *  game over · vaisseaux/arbre · saut) l'ère du RECORD (U3), ailleurs la d
 *  de la vague en cours. */
function syncUiEra() {
  setUiEra(uiEraForce || (MENU_ERAS_STATES.has(state) ? uiEraOfRecord() : uiEraOfWave()), !!uiEraForce);
}
document.body.classList.add('ui-neon'); // l'ère par défaut, dès le chargement

/** HOOK pour Claude : window.__uiEra('neon'|'holo'|'reel') FORCE l'ère de
 *  l'interface pour les captures (immédiat) ; window.__uiEra(null) rend la
 *  main à la vague. Sans argument : LA SONDE — elle renvoie l'ère peinte. */
window.__uiEra = (nom) => {
  if (typeof nom === 'string') uiEraForce = UI_ERAS.includes(nom) ? nom : null;
  else if (nom === null) uiEraForce = null;
  syncUiEra();
  return uiEraPainted;
};

/** HOOK D1 : window.__eraState() — LA DA D'UN COUP D'ŒIL (bancs, captures) :
 *  { d, wave, ui : l'ère PEINTE sur <body>, decor : le secteur du décor
 *  AFFICHÉ (−1 : aucune bande) }. */
window.__eraState = () => {
  const ec = ereCurrent();
  return { d: ec.d, wave: swarm.wave, ui: uiEraPainted, decor: ec.decorS };
};

function syncHud() {
  // HUD1 — LA BORNE GAUCHE DIT TOUT : SCORE · LA VAGUE RÉELLE de la partie (le
  // GRAND CHIFFRE est swarm.wave — « 21 », plus jamais un simple n/16) · L'ÉTAGE
  // + LE NOM DU SECTEUR (table SECTEURS, école X9a) · le drapeau ⚑ FARM. LA BARRE
  // reste la progression DANS l'étage (l'approche de l'Architecte). Écrits au
  // changement seul (setText garde par clé — zéro DOM par frame).
  setText(hudScoreEl, 'sc', fmt(score));
  const wpos = ((Math.max(1, swarm.wave) - 1) % FINAL_WAVE) + 1;
  setText(hudWaveN, 'w', `${Math.max(1, swarm.wave)}${swarm.farmMode ? ' ⚑' : ''}`);
  // UI4 : LA PROGRESSION dans l'étage — largeur posée AU POURCENT ENTIER SEUL
  const wpct = Math.round((wpos / FINAL_WAVE) * 100);
  if (hudWaveFill && verCache.wf !== wpct) { verCache.wf = wpct; hudWaveFill.style.width = `${wpct}%`; }
  // UI4 : la carte PUISSANCE — palier (paliers du vaisseau, canon/10) + niveaux forge
  if (hudPwEl) {
    const pwPal = Math.max(0, Math.min(3, Math.floor((atl.canon ?? 0) / 10)));
    setText(hudPwEl, 'pw', `Palier ${PW_ROMAN[pwPal]}`);
    setText(hudPwDetailEl, 'pwd', `Canon ${atl.canon} · Cadence ${atl.cadence}`);
    // PAU1 — les SEGMENTS cyan de la section PARTIE (menu Pause) : au changement seul.
    if (pwSegSig !== `${atl.canon}|${atl.cadence}`) {
      pwSegSig = `${atl.canon}|${atl.cadence}`;
      fillPwSegs(pwCanonSegEl, atl.canon);
      fillPwSegs(pwCadenceSegEl, atl.cadence);
    }
  }
  // HUD1 — LA LIGNE DU SECTEUR DIT L'ÉTAGE : « Étage N · <secteur> » (N = floorOf
  // du 1072) ; « · ENTRAÎNEMENT » tient en mode farm. SAUT2a : sous le GRAND
  // CHIFFRE, la ligne devient « Cycle N · Étage E · <secteur> » — le cycle ne
  // s'affiche QU'AUX CYCLES ≥ 2 (la boucle quantique est là, ou pas).
  setText(hudSectorEl, 'sec', (cycleN >= 2 ? `Cycle ${fmt(cycleN)} · ` : '') + `Étage ${floorOf(Math.max(1, swarm.wave))} · ${SECTEURS[sectorOf(Math.max(1, swarm.wave))].nom}` + (swarm.farmMode ? ' · ENTRAÎNEMENT' : ''));
  // U1 — LA COQUE SE LIT EN SILHOUETTES DE VAISSEAU (les cœurs sont morts) :
  // UNE silhouette par vie (plafond 6 — au-delà, un « ×N »), puis les
  // BOUCLIERS en hexagones ⬢⬡ (X16b). Écrit AU CHANGEMENT SEUL (mêmes
  // signatures qu'avant — cœurs + boucliers) : zéro DOM par frame.
  // U2 §b — UNE SILHOUETTE DE VAISSEAU PAR VIE, comme la maquette d1-borne :
  // PLEINE = vie restante, ÉTEINTE (class .off — l'ère l'éteint) = perdue.
  // Le nombre de crans suit le PLUS HAUT atteint dans la run (runLifeMax) :
  // une vie perdue s'ÉTEINT au lieu de disparaître. Plafond 6 — au-delà,
  // un « ×N » (école X15a). Écrit AU CHANGEMENT SEUL, comme avant.
  if (lives > runLifeMax) runLifeMax = lives;
  const slots = Math.min(6, Math.max(lives, runLifeMax));
  const shSig = `${lives}|${ship.boucliers}|${slots}`;
  if (hudCache.sh !== shSig) {
    hudCache.sh = shSig;
    let h = '';
    for (let i = 0; i < slots; i++)
      h += `<svg${i < lives ? '' : ' class="off"'} viewBox="0 0 24 26" aria-hidden="true"><path d="M12 2L22 24L12 18L2 24Z"/></svg>`;
    if (lives > 6) h += `<i class="hs">×${lives}</i>`;
    for (let i = 0; i < BOUCLIERS_MAX; i++)
      h += i < ship.boucliers ? '<i class="hs on">⬢</i>' : '<i class="hs">⬡</i>';
    hudLives.innerHTML = h;
  }
  if (PDV) updatePvHud(); // ?pdv : la barre de PV suit les PV (largeur + couleur), DA d'ère

  // O1 — la case OR du HUD est MORTE (l'économie n'existe plus).

  // X18c — LES CAPSULES ACTIVES DANS LA BARRE DU HAUT : de petites ICÔNES à
  // compte à rebours, À DROITE DE L'OR — elles ont quitté les couronnes
  // concentriques autour du vaisseau (« illisible »). Réécrites AU CHANGEMENT
  // SEUL (signature = couleurs + secondes entières) : zéro DOM par frame.
  if (state === 'playing') {
    // PERF REV-B : la signature se calcule SANS tableau ni objets (l'ancienne
    // version allouait `caps`, ses {c,s,n} et la chaîne À CHAQUE image alors
    // qu'on n'ÉCRIT qu'au changement — garde par valeur, comme setText).
    // X23 : les MODULES ont quitté la barre du haut — ne restent que les VRAIES
    // minuteries (MIROIR, FANTÔME).
    const mS = ship.mirror > 0 ? Math.ceil(ship.mirror) : 0;
    const gS = ship.ghost > 0 ? Math.ceil(ship.ghost) : 0;
    const sig = (mS ? POWERUPS.mirror.color + mS : '') + '|' + (gS ? POWERUPS.fantome.color + gS : '');
    if (sig !== capsSig) {
      capsSig = sig;
      const nCaps = (mS ? 1 : 0) + (gS ? 1 : 0);
      let h = '';
      if (mS) h += `<i class="hud-cap" style="--uc:${POWERUPS.mirror.color}" title="MIROIR">${mS}s</i>`;
      if (gS) h += `<i class="hud-cap" style="--uc:${POWERUPS.fantome.color}" title="FANTÔME">${gS}s</i>`;
      hudCapsEl.classList.toggle('hud-off', nCaps === 0);
      if (capsBoxEl) capsBoxEl.classList.toggle('hidden', nCaps === 0); // U1 : la BOÎTE se tait avec elles
      hudCapsEl.innerHTML = h;
      measureHudRects(); // HUD3 : la case vague GROSSE avec ses capsules — le rectangle bouge
    }
  } else if (capsSig !== '') { // hors jeu : la rangée se tait
    capsSig = '';
    hudCapsEl.classList.add('hud-off');
    if (capsBoxEl) capsBoxEl.classList.add('hidden'); // U1 : …et sa boîte
    hudCapsEl.innerHTML = '';
  }

  // X10d — LA BANDE DU BOSS DANS l'aire : nom · barre fine · chrono. Écrits au
  // pas du HUD ; la largeur de la barre ne bouge qu'AU POURCENT ENTIER.
  const lb = state === 'playing' ? swarm.boss : null;
  const live = lb && !lb.dead;
  if (live !== bandLive) { // X13b : la zone de texte suit la bande — UNE fois
    bandLive = live;
    bossStripEl.classList.toggle('hidden', !live);
    measureBand();
    measureHudRects(); // HUD3 : vague/score se DÉCALENT sous la bande — les rectangles bougent
  }
  if (live) {
    setText(bossNameEl, 'bn', lb.nameFull); // X27 : le nom PORTE ses traits (« LA CHIMÈRE · TÉLÉPORTEUSE ») — pré-construit au spawn
    setText(bossInfoEl, 'bi', `${Math.max(1, lb.phaseN ?? 1)} / 3 · ${Math.max(0, Math.ceil(lb.timeLeft))} s`); // UI4 : LA PHASE et LE CHRONO — la vie vit dans LA BARRE (maquette d3-moderne)
    const pct = Math.round((lb.hp / lb.maxHp) * 200); // ×2 : pas de réécriture par pixel
    if (verCache.v !== `b${pct}`) { verCache.v = `b${pct}`; bossFillEl.style.width = `${pct / 2}%`; }
    // X13b : encoches de phase (UNE gradation par boss) + chrono qui ROUGIT
    // dans les 10 dernières secondes (classe .urgent — le CSS pulse).
    const urg = lb.timeLeft <= 10;
    // X21 — LA BARRE SE REPEINT AU CHANGEMENT SEUL : nouveau boss, barre
    // VIDÉE (brkN) ou chrono urgent — UNE couleur pleine, jamais par frame.
    if (bandBoss !== lb || hudCache.bars2 !== lb.brkN || bandUrg !== urg) {
      if (bandBoss !== lb) { bandBoss = lb; setBandNotches(lb.phaseAt); paintTraitIcons(lb); } // X27 : les icônes se posent AU NOUVEAU BOSS seul
      hudCache.bars2 = lb.brkN;
      paintBossBarNow(lb, urg);
    }
    if (urg !== bandUrg) { bandUrg = urg; bossStripEl.classList.toggle('urgent', urg); }
    // X16n — LE COMPTEUR « ×N » DES BARRES : décroît à chaque barre vidée
    // (brkN) ; écrit AU CHANGEMENT SEUL (zéro DOM par frame).
    const barsLeft = Math.max(1, lb.nBars - lb.brkN);
    if (hudCache.bars !== barsLeft) { hudCache.bars = barsLeft; bossBarsEl.textContent = `×${barsLeft}`; }
    // BAL-B §3 — L'ARMURE SE LIT SUR LA BARRE : bo.armorOn → bouclier gris +
    // piste grisée (classe .armor) ; la fenêtre OUVERTE (openState === 2) →
    // barre DORÉE + « VULNÉRABLE ×3 » (classe .vuln). Les classes ne bougent
    // QU'AU CHANGEMENT SEUL — le CSS les fait TRANSITIONNER en 0,15 s. Et
    // l'ARMURE est ANNONCÉE une seule fois par partie, au premier boss.
    const arm = lb.armorOn === true;
    if (bandArm !== arm) { bandArm = arm; bossStripEl.classList.toggle('armor', arm); }
    const vuln2 = lb.openState === 2;
    if (bandVuln !== vuln2) { bandVuln = vuln2; bossStripEl.classList.toggle('vuln', vuln2); }
    if (!fxBalArmAnn) { fxBalArmAnn = true; announce('Les boss ont une armure : déclenche leur point faible pour les blesser vraiment'); }
  } else if (bandBoss) { bandBoss = null; bandUrg = false; bossStripEl.classList.remove('urgent', 'armor', 'vuln'); bandArm = false; bandVuln = false; bossTraitsEl.innerHTML = ''; } // X27 : la rangée d'icônes meurt avec le boss · BAL-B §3 : l'état d'armure tombe aussi

  // X10d — la PAUSE dit SCORE · RECORD · VERSION (plus nulle part ailleurs).
  if (state === 'pause')
    setText(pauseStatsEl, 'ps', `Score ${fmt(score)} / Record ${fmt(Math.max(best, score))} / Vague ${Math.max(1, swarm.wave)} / Version ${VER_TXT}`); // PAU1 : séparateurs « / » de la maquette lot13

  // X9a : LE DÉFI n'apparaît qu'en vague de FARM, en jeu (garde du DOM : le
  // toggle ne part qu'AU CHANGEMENT — jamais par frame). X10d : bouton ET
  // conseil vivent dans UN SEUL bandeau opaque (#farm-zone).
  const fb = swarm.farmMode && state === 'playing';
  if (fb !== farmShown) {
    farmShown = fb;
    farmZoneEl.classList.toggle('hidden', !fb);
  }
  // X9a-bis — LA BOUCLE D'ENTRAÎNEMENT : dès qu'une amélioration a été achetée
  // depuis l'échec, le DÉFI clignote doucement (classe .hot — CSS) : « va te
  // renforcer à l'ATELIER, puis réaffronte le boss ».
  const hot = fb && atlTotal() > pilotFailAt;
  if (hot !== pilotFarmHot) { pilotFarmHot = hot; farmBtn.classList.toggle('hot', hot); }

  // X9b/X11b-bis — LE SAUT QUANTIQUE : le bouton N'APPARAÎT QU'à la vague
  // SAUT_SHOW_WAVE (40 — en dessous, le gain est ridicule) ; le label porte le
  // gain AFFICHÉ D'AVANCE (« +38 ◆ ») — la tentation se lit.
  const saut = !ESSAI_KIND && swarm.wave >= SAUT_SHOW_WAVE && (state === 'playing' || state === 'pause'); // PAU1 : le bouton SAUT du menu Pause aussi — visible dès que le saut EST possible · ESS2 : en ESSAI, JAMAIS de saut — ni bouton (sautBtn/sautSide), ni offre auto de la vague 40 (REV-B : doSaut n'est plus appelé), ni PULSE de stagnation
  if (saut) {
    // X15a : le bouton du HUD DIT CE QU'IL FAIT — « ⟲ RECOMMENCER PLUS FORT »
    // (son texte vit dans index.html, il ne se réécrit plus). Le gain chiffré
    // (« +N ◆ ») se lit au TIROIR, où la place ne manque pas.
    setText(sautSide, 'sautS', `SAUT QUANTIQUE +${fmt(relicGain(swarm.wave, RUN_ART.rel))} ✧`); // S5 : les ✧ ÉTOILES · PAU1 : l'icône » vient du CSS (maquette lot13)
  }
  if (saut !== sautShown) {
    sautShown = saut;
    sautBtn.classList.toggle('hidden', !saut);
    sautSide.classList.toggle('hidden', !saut);
  }
  // REV-B : à la vague 40 DU CYCLE, l'offre s'ouvre TOUT SEULE (une seule fois —
  // « Pas encore » la referme et le bouton reste ; sautAutoCycle ne se rearme
  // qu'avec le cycle suivant, posé par sautGo/startOrRestart).
  if (saut && state === 'playing' && sautAutoCycle !== cycleN) {
    sautAutoCycle = cycleN;
    doSaut(false);
  }
  // SAUT2a — LE RAPPEL DISCRET (vagues 40-59 du cycle) : « Saut obligatoire à
  // la vague 60 » vit DANS la case Vague (#hud-saut-hint — classe .cap-sec).
  const hintOn = !ESSAI_KIND && swarm.wave >= SAUT_SHOW_WAVE && swarm.wave < SAUT_FORCE_WAVE; // ESS2 : le rappel « saut obligatoire à la vague 60 » se TAIT en essai
  if (hudSautHintEl && hintOn !== hudHintShown) { hudHintShown = hintOn; hudSautHintEl.classList.toggle('hidden', !hintOn); }
  // SAUT2a — LE SAUT FORCÉ : la vague 60 est NÉE (swarm.onWave a posé
  // sautForcePend) → l'écran OBLIGATOIRE s'ouvre dès que le jeu peut le
  // montrer (état 'playing') ; un saut volontaire fait repartre la vague à 1 —
  // l'attente est alors ANNULÉE (le cycle suivant la posera de nouveau).
  if (sautForcePend && swarm.wave < SAUT_FORCE_WAVE) sautForcePend = false;
  if (sautForcePend && state === 'playing' && swarm.wave >= SAUT_FORCE_WAVE) { sautForcePend = false; doSaut(false, true); }
  // X11b-bis : LE PILOTE/LE JOUEUR STAGNE (deux chronos de boss RATÉS DE SUITE —
  // un boss tombé les remet à zéro) → le bouton pulse UNE FOIS (classe .stall,
  // animation à ITERATION UNIQUE) : « saute, tu ne progresses plus ». La classe
  // meurt avec la stagnation — elle se redéclenchera au prochain mur.
  const stalled = saut && bossFails >= 2;
  if (stalled !== sautStalled) {
    sautStalled = stalled;
    sautBtn.classList.toggle('stall', stalled);
    sautSide.classList.toggle('stall', stalled);
  }

  // Pastille COMBO : apparaît dès ×2, pulse à chaque palier franchi.
  // U1 → HUD2 : le ×N vit dans la boîte SÉRIE de la PAUSE (section « Partie » —
  // mêmes classes .off/.pop/.popB, l'école X15a tient) ; en PAUSE il RESTE
  // LISIBLE — la chaîne gelée se lit figée, le jeu la cache seul.
  const mult = comboMult();
  hudCombo.classList.toggle('off', mult < 2 || (state !== 'playing' && state !== 'pause'));
  if (hudCache.combo !== mult) {
    hudCache.combo = mult;
    hudCombo.textContent = `×${mult}`;
    // Relance de l'animation par ALTERNANCE de deux classes jumelles :
    // le reflow forcé (offsetWidth) de la version précédente grippait la
    // frame à chaque palier de combo — soit en pleine rafale de kills.
    hudCombo.classList.toggle('pop');
    hudCombo.classList.toggle('popB');
  }

  // U1 — LA BARRE SÉRIE À LA IKARUGA : le temps de chaîne RESTANT (la
  // fenêtre comboT). Écrit au pas de 5 % SEUL — une height par palier, jamais
  // par frame ; la barre meurt avec la chaîne (0 %).
  const serPct = comboT > 0 && state === 'playing' ? Math.max(0, Math.min(1, comboT / Math.max(0.01, comboWindow))) : 0;
  const ser5 = Math.round(serPct * 20); // 0…20 — pas de 5 %
  if (hudCache.ser !== ser5) {
    hudCache.ser = ser5;
    serieBarEl.style.width = `${ser5 * 5}%`; // UI4 : la série est une barre HORIZONTALE sous le ×N
  }

  // U1 — LA JAUGE DU POUVOIR : 4 cases qui s'allument avec raidCharge (le
  // remplissage de l'ultime — X23). Pleine → la zone passe en PRÊT (.ready —
  // le CSS fait CLIGNOTER doucement). Écrit au changement seul (4 + 1 états).
  const uOn = Math.min(4, Math.floor(raidCharge * 4 + 1e-6));
  const uReady = raidCharge >= 1;
  const uSig = `${uOn}|${uReady ? 1 : 0}`;
  if (hudCache.ult !== uSig) {
    hudCache.ult = uSig;
    for (let i = 0; i < ultCellsEl.length; i++) ultCellsEl[i].classList.toggle('on', i < uOn);
    if (ultBoxEl) ultBoxEl.classList.toggle('ready', uReady && state === 'playing');
  }

  // U1 — LES ARMES : une ligne PAR module tenu (nom + niveau) ; la signature
  // ne bouge qu'À UN ACHAT DE NIVEAU — le DOM se tait le reste du temps.
  let mSig = '';
  for (const id of MODULE_ORDER) { const m = ship.mods[id]; if (m && m.lvl > 0) mSig += id + m.lvl + '|'; }
  if (hudCache.mods !== mSig) {
    hudCache.mods = mSig;
    let rows = '';
    for (const id of MODULE_ORDER) {
      const m = ship.mods[id];
      if (m && m.lvl > 0) rows += `<div title="${MODULES[id].name}"><span>${MOD_ABBR[id] ?? MODULES[id].name.slice(0, 3)}</span><b class="num">${m.lvl}</b></div>`; // PAU2 : abréviation courte + niveau — plus de tuile « PER… »
    }
    hudModsEl.innerHTML = rows || '<p class="cap">Aucune arme</p>'; // U4 §8 : la case des armes vides dit SIMPLEMENT « Aucune arme »
  }

  // O1 — le compteur d'achats du FORGE (nBuy) est MORT : la forge suit LA
  // TABLE — il n'y a plus rien à pouvoir dans une bourse.

  // U2 §4 — LES ANNONCES VIVENT DANS LE DOM : la file (annQueue → annCur,
  // déjà UNE À LA FOIS) débite dans #announce, EN HAUT DU TERRAIN ; la
  // bannière n'est réécrite qu'AU CHANGEMENT d'annonce (garde de cache —
  // zéro DOM par frame) et le CSS d'ÈRE la habille + la fait faner. Le
  // chevauchement « Bouge ! » / titre de secteur est mort : le bandeau du
  // secteur reste CUIT à H × 0,24, l'annonce vit au-dessus (ou sous la
  // bande du boss via :has — CSS).
  const annSig = state === 'playing' && annT > 0 && annCur ? `${annCur.red ? 'r' : ''}|${annCur.txt}` : '';
  if (hudCache.an !== annSig) {
    hudCache.an = annSig;
    if (annSig) {
      const bar = annSig.indexOf('|');
      announceEl.classList.toggle('red', annSig.slice(0, bar) === 'r');
      announceTEl.textContent = annSig.slice(bar + 1);
      announceEl.classList.remove('show'); // relance du fondu — UNE fois, au changement
      void announceEl.offsetWidth;
      announceEl.classList.add('show');
    } else {
      announceEl.classList.remove('show');
    }
  }

  // HUD4 — LE TEST PAR IMAGE : vaisseau, boîte du boss (élargie) et ses têtes
  // contre les 4 cases ; .hud-fade ne bouge QU'AU CHANGEMENT d'état (quelques
  // distances au carré — rien d'autre ne coûte, zéro écriture DOM par frame).
  hudFadeTick();
}

/** Multiplicateur de combo : +1 tous les deux kills, plafonné à ×8. */
function comboMult() {
  return Math.min(COMBO_MAX, 1 + Math.floor(combo / 2));
}

/** Frôler ou dévorer ENTRETIENT la chaîne : demi-fenêtre rafraîchie, jamais gonflée. */
function maintainCombo() {
  if (combo > 0) comboT = Math.max(comboT, comboWindow * 0.5);
}

/** Score flottant : le gain s'envole et s'éteint (lecture immédiate du combo). */
// ——— SCORES FLOTTANTS : objets poolés (popPool) + ATLAS DE CHIFFRES pré-cuit.
// L'ancienne version cuisait UN canvas par texte affiché (cache LRU) : chaque
// nouveau score « +137 » déclenchait une rasterisation en plein combat — le
// premier vrai coupable des freezes. Désormais : UN atlas par couleur, cuit au
// chargement (buildPopAtlases), et un score se compose à l'affichage par de
// simples drawImage découpés dans l'atlas — divisions entières pour extraire
// les chiffres, JAMAIS de toString ni de createElement par frame. Le « +N »
// fusionne dans le plus vieux au-delà de POP_MAX : la valeur stockée restant
// un NOMBRE, fusionner ne recrée plus rien.
const POP_LIFE = 0.9; // durée de vie d'un popup (s) — doit matcher le rendu
const POP_MAX = 24;   // plafond de popups vivantes
const POP_FONT = '700 15px ui-monospace, Menlo, monospace';
// X9a — LES GRANDS NOMBRES AU-DESSUS DES KILLS : l'atlas porte les chiffres,
// la virgule décimale (1,2 K), l'espace, le « + », les suffixes K M T — et
// les lettres a-z des crans aa…zz (Md = M + d, tout est dedans).
const POP_GLYPHS = '0123456789,+ KMTabcdefghijklmnopqrstuvwxyz';
const POP_GIDX = {}; // caractère → index de cellule (cuit UNE fois au chargement)
for (let i = 0; i < POP_GLYPHS.length; i++) POP_GIDX[POP_GLYPHS[i]] = i;
const POP_COLORS = ['#ffffff', '#ffd166', '#bff3ff', '#ff6b4d']; // blanc · élite or · GLOBULE · CRITIQUE (X4b)
const popAtlases = [];            // { cv, adv (pas logique), cellW, ch } par couleur
const popPool = [];               // objets recyclés { n, x, y, ci, t }

/** Cuit les 4 atlas de couleurs au chargement : plus aucun canvas en combat. */
function buildPopAtlases() {
  const m = document.createElement('canvas').getContext('2d'); // brouillon de mesure
  m.font = POP_FONT;
  let gw = 0; // largeur d'un glyphe : la police MONO est uniforme, on take le max
  for (const ch of POP_GLYPHS) gw = Math.max(gw, m.measureText(ch).width);
  const adv = Math.ceil(gw) + 2; // PAS de rendu entre deux glyphes (juste l'air)
  const pad = 9;                 // marge du halo — CUIT dans chaque cellule
  const cellW = adv + pad * 2;   // largeur de cellule (source ET rendu : ×1)
  const ch = 25;                 // hauteur de cellule (glyphe + halo, ×1)
  for (const color of POP_COLORS) {
    const cv = document.createElement('canvas');
    cv.width = cellW * POP_GLYPHS.length * 2; // ×2 interne : net sur écran Retina
    cv.height = ch * 2;
    const g = cv.getContext('2d');
    g.scale(2, 2);
    g.font = POP_FONT; // redimensionner un canvas efface la police : on la remet
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = color;
    g.shadowBlur = 8; // cuit UNE fois : le flou n'est jamais recalculé
    g.fillStyle = color;
    for (let i = 0; i < POP_GLYPHS.length; i++) {
      const cx = cellW * i + cellW / 2;
      g.fillText(POP_GLYPHS[i], cx, ch / 2);
      g.fillText(POP_GLYPHS[i], cx, ch / 2); // second passage : un halo plus riche
    }
    popAtlases.push({ cv, adv, cellW, ch });
  }
}

/** Index d'atlas d'une couleur de score (la palette POP_COLORS est close). */
function popColorIdx(color) {
  const i = POP_COLORS.indexOf(color ?? '#ffffff');
  return i < 0 ? 0 : i; // couleur inconnue → atlas blanc (jamais atteinte)
}

function popup(n, x, y, color, big = false) {
  if (!Number.isFinite(n)) return; // ARB3b : l'atlas ne connaît que des CHIFFRES — un TEXTE (ex. « +2 % ») n'entre JAMAIS : on ne affiche RIEN (le texte vit dans spawnPickLabel)
  if (popups.length >= POP_MAX) { // plafond : fusionne dans la popup qui S'ÉTEINT
    let old = popups[0];          // le plus vite (swap-and-pop peut tout
    for (let i = 1; i < popups.length; i++) // brouiller l'ordre : on scanne)
      if (popups[i].t < old.t) old = popups[i];
    old.n += n; // l'atlas ne connaît que des chiffres : fusionner ne recuit rien
    old.t = POP_LIFE;
    return;
  }
  const p = popPool.pop() ?? {}; // objet recyclé : zéro allocation par kill
  p.n = n;
  p.x = Math.max(34, Math.min(W - 34, x));
  p.y = y;
  p.ci = popColorIdx(color);
  p.packet = false; // popup ordinaire : il ne continuera pas d'avaler des points
  p.big = big;      // X4b COUP CRITIQUE : le chiffre ROUGE sort PLUS GROS (×1,5)
  p.t = POP_LIFE;
  popups.push(p);
}

/**
 * B — Points des NUÉEs : PAS de popup individuel (une nuée = 6 points, une
 * rafale en chaînerait trente : trente « +N » serait de la bruiture). Les
 * points se CUMULENT dans un seul « +N » par paquet — fusion si la popup
 * existante est à moins de 60 px ET dans sa fenêtre de 0,3 s ; sinon un
 * nouveau popup « paquet » naît et continuera d'avaler les kill voisins.
 */
function popupPacket(n, x, y) {
  for (let i = 0; i < popups.length; i++) {
    const p = popups[i];
    if (!p.packet) continue;
    const age = POP_LIFE - p.t; // âge du popup : la fenêtre de fusion
    if (age <= 0.3 && Math.abs(p.x - x) < 60 && Math.abs(p.y - y) < 60) {
      p.n += n;       // absorbé : la valeur grossit, la fenêtre se rafraîchit
      p.t = POP_LIFE; // (le paquet vit tant que la nuée tombe)
      return;
    }
  }
  const p = popPool.pop() ?? {}; // nouveau popup paquet (objet recyclé)
  p.n = n;
  p.x = Math.max(34, Math.min(W - 34, x));
  p.y = y;
  p.ci = popColorIdx('#ffffff'); // les nuées sont blanches : un seul atlas
  p.packet = true;
  p.big = false;     // X4b : les paquets de nuées ne critiquent jamais
  p.t = POP_LIFE;
  popups.push(p);
}

/** Affiche un popup « +N » : glyphes découpés dans l'atlas (zéro toString).
 *  X9a : la valeur passe par fmt() (« +1,2 K ») — le STRING est mémorisé PAR
 *  VALEUR (p.fn/p.fs) : seules les fusions/changements de score recuisent. */
function drawPopup(p) {
  const a = popAtlases[p.ci];
  if (p.fn !== p.n) { p.fs = fmt(p.n); p.fn = p.n; }
  const txt = p.fs;

  const life = Math.max(0, Math.min(1, p.t / POP_LIFE)); // 1 → 0 sur sa durée
  const scl = (0.86 + life * 0.14) * (p.big ? 1.5 : 1); // X4b : le CRITIQUE est GROS
  const adv = a.adv * scl;          // pas de rendu entre glyphes (à l'échelle)
  const nG = txt.length + 1;        // « + » compris : le plus large possible
  const left = p.x - (nG * adv) / 2; // centrage : la colonne du « + » d'abord
  const yMid = p.y - 16 - (1 - life) * 42; // le « +N » s'envole en mourant
  ctx.globalAlpha = Math.min(1, p.t / 0.3); // fondu de sortie
  for (let c = nG - 1; c >= 0; c--) {
    // X10d BUG FIX : l'atlas s'assemble DANS L'ORDRE DU TEXTE — colonne 0
    // porte le « + », les colonnes suivantes portent txt[0], txt[1]… Avant,
    // la boucle lisait txt en sens inverse : « +3,1 K » sortait « +K 1,3 ».
    const gi = c === 0 ? POP_GIDX['+'] : POP_GIDX[txt[c - 1]];
    const xC = left + (c + 0.5) * adv;         // centre d'encre de cette colonne
    ctx.drawImage(a.cv, gi * a.cellW * 2, 0, a.cellW * 2, a.ch * 2, // source ×2
      xC - (a.cellW * scl) / 2, yMid - (a.ch * scl) / 2, a.cellW * scl, a.ch * scl);
  }
}

// ——— X7a CHIFFRES DE DÉGÂTS : pool de 64 slots PRÉ-ALLOUÉS, atlas CUITs ———
// Un chiffre naît quand un ennemi MORD (HIT_HOOK.num → Enemy.hit) ; les dégâts
// du MÊME ennemi se REGROUPENT tant que les impacts se suivent à 0,15 s (le
// chiffre grossit au lieu de spammer) ; COULEUR = patron du tir (blanc si
// neutre), JAUNE plus gros avec « ! » pour un critique. Zéro fillText, zéro
// allocation : les slots sont réécrits en CIRCULATION (dmgHead), comme flashes.
const DMG_N = 64;                 // pool entier — jamais plus de 64 chiffres vivants
const DMG_LIFE = 0.7;             // vie d'un chiffre (s)
const DMG_GROUP_T = 0.4;          // fenêtre de regroupement par ennemi (s) — X10a :
                                  // 0,15 → 0,4 (le retour joueur : « ça spame » —
                                  // une rafale ne fait plus QU'UN chiffre qui grossit)
const DMG_CRIT_CI = 6;            // index de l'atlas JAUNE du critique

const DMG_GREY = '#9fb0c3';       // le gris « blindé » — la même école que l'étincelle d'armure
// X9a : mêmes charset que les popups — virgule, espace, K M T et a-z (les
// dégâts de l'infini se lisent « 12,4 K » comme le reste du jeu).
const DMG_GLYPHS = '0123456789!, KMTabcdefghijklmnopqrstuvwxyz';
const DMG_GIDX = {}; // caractère → index de cellule (cuit UNE fois au chargement)
for (let i = 0; i < DMG_GLYPHS.length; i++) DMG_GIDX[DMG_GLYPHS[i]] = i;
const DMG_FONT = '700 13px ui-monospace, Menlo, monospace'; // « petits nombres »
const DMG_COLORS = ['#ffffff', PATRONS.tri.couleur, PATRONS.cer.couleur,
  PATRONS.car.couleur, PATRONS.hex.couleur, PATRONS.spi.couleur]; // blanc + 5 patrons
const dmgAtlases = [];            // { cv, adv, cellW, ch } — CUITs au chargement
const dmgSlots = [];              // 64 slots { e, v, x, y, ci, crit, t, pop } pré-alloués ICI
for (let i = 0; i < DMG_N; i++) dmgSlots.push({ e: null, v: 0, x: 0, y: 0, ci: 0, crit: false, t: 0, pop: 0 });
let dmgHead = 0;                  // curseur circulaire : un slot vivant est ÉCRASÉ
let dmgCi = 0;                    // atlas du tir COURANT (posé par shotDmg, blanc sinon)

/** Cuit les 7 atlas de chiffres au chargement — même école que buildPopAtlases. */
function buildDmgAtlases() {
  const m = document.createElement('canvas').getContext('2d'); // brouillon de mesure
  m.font = DMG_FONT;
  let gw = 0; // largeur d'un glyphe : la police MONO est uniforme, on take le max
  for (const ch of DMG_GLYPHS) gw = Math.max(gw, m.measureText(ch).width);
  const adv = Math.ceil(gw) + 2; // PAS de rendu entre deux glyphes (juste l'air)
  const pad = 8;                 // marge du halo — CUIT dans chaque cellule
  const cellW = adv + pad * 2;   // largeur de cellule (source ET rendu)
  const chh = 21;                // hauteur de cellule (glyphe + halo)
  const colors = [...DMG_COLORS, '#ffd166', DMG_GREY]; // … PLUS le JAUNE du critique et le GRIS des verrous X16h
  for (const color of colors) {
    const cv = document.createElement('canvas');
    cv.width = cellW * DMG_GLYPHS.length * 2; // ×2 interne : net sur écran Retina
    cv.height = chh * 2;
    const g = cv.getContext('2d');
    g.scale(2, 2);
    g.font = DMG_FONT; // redimensionner un canvas efface la police : on la remet
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = color;
    g.shadowBlur = 7; // cuit UNE fois : le flou n'est jamais recalculé
    g.fillStyle = color;
    for (let i = 0; i < DMG_GLYPHS.length; i++) {
      const cx = cellW * i + cellW / 2;
      g.fillText(DMG_GLYPHS[i], cx, chh / 2);
      g.fillText(DMG_GLYPHS[i], cx, chh / 2); // second passage : un halo plus riche
    }
    dmgAtlases.push({ cv, adv, cellW, ch: chh });
  }
}

/** Index d'atlas d'une couleur de tir : patron connu sinon BLANC (neutre). */
function dmgColorIdx(color) {
  const i = DMG_COLORS.indexOf(color ?? '#ffffff');
  return i < 0 ? 0 : i; // couleur inconnue (missiles roses…) → atlas blanc
}

/** Un ennemi vient de MORDRE : le chiffre groupé (même ennemi ≤ 0,4 s) grossit.
 *  X10a — LE GATE « IMPORTANTES » (défaut) : seuls les CRITIQUES, les ÉLITES
 *  (affixes) et les BOSS affichent un chiffre ; « TOUS » ouvre tout, « AUCUN »
 *  tout éteint. Lu ICI — une seule passe au moment du hit, jamais au dessin. */
function dmgNum(e, d, ci = 0) {
  if (dmgMode === 'importants' && ci !== DMG_CRIT_CI && !e.rarity && !e.isBoss) return;
  const v = Math.max(1, Math.round(d));
  for (let i = 0; i < DMG_N; i++) { // regroupement : UN chiffre vivant par ennemi
    const s = dmgSlots[i];
    if (s.e === e && s.t > DMG_LIFE - DMG_GROUP_T) {
      s.v += v;                     // la valeur grossit…
      s.t = DMG_LIFE;               // …et la fenêtre se rafraîchit (école packets)
      if (ci === DMG_CRIT_CI && !s.crit) { s.crit = true; s.ci = ci; } // un critique herra TOUT
      return;
    }
  }
  const s = dmgSlots[dmgHead];      // sinon : NOUVEAU chiffre (slot en circulation)
  s.e = e;
  s.v = v;
  s.x = Math.max(24, Math.min(W - 24, e.x));
  s.y = Math.max(30, e.y - 16);     // au-dessus de la tête — jamais sous le HUD
  s.ci = ci;
  s.crit = ci === DMG_CRIT_CI;
  s.pop = v >= 500 ? 1 : 0;         // PW1 §4 : un GROS coup « pop » (×1,4 puis retour)
  s.t = DMG_LIFE;
  dmgHead = (dmgHead + 1) % DMG_N;
}

/** Affiche les chiffres vivants : glyphes découpés dans l'atlas (zéro toString).
 *  X9a : la valeur passe par fmt() (« 12,4 K ! ») — STRING mémorisé PAR VALEUR
 *  (s.fn/s.fs/s.fc) : le regroupement grossit s.v, la trace se recuit au pire. */
function drawDmgNums() {
  for (let i = 0; i < DMG_N; i++) {
    const s = dmgSlots[i];
    if (s.t <= 0) continue;
    const a = dmgAtlases[s.ci];
    if (s.fn !== s.v || s.fc !== s.crit) { s.fs = fmt(s.v) + (s.crit ? '!' : ''); s.fn = s.v; s.fc = s.crit; }
    const txt = s.fs;
    const life = s.t / DMG_LIFE;    // 1 → 0 : le chiffre meurt
    // PW1 §4 — LES CHIFFRES GROSSISSENT : avec la vague (×0,9 → ×1,4) et avec
    // LEUR PROPRE Poids (au-delà de 3 caractères — les « 1 K », « 1 M »…), plus
    // le « pop » ×1,4 des gros coups qui REVIENT (s.pop vieillit à wdt).
    const waveG = 0.9 + Math.min(0.5, swarm.wave * 0.02);
    const digG = 1 + Math.max(0, txt.length - 3) * 0.15;
    const sc = (s.crit ? 1.45 : 1) * (0.88 + life * 0.12) * (ship.upDmg > 1 ? 1.3 : 1)
      * waveG * digG * (1 + s.pop * 0.4); // critique : GROS · C2 PUISSANCE : TOUS les chiffres GRANDissent
    const nG = txt.length;          // « ! » déjà dedans — le plus large possible
    const adv = a.adv * sc;
    const left = s.x - (nG * adv) / 2; // centrage sur l'encre
    const yMid = s.y - (1 - life) * 30; // il S'ENVOLE en s'éteignant
    ctx.globalAlpha = Math.min(1, s.t / 0.28); // fondu de sortie
    for (let c = nG - 1; c >= 0; c--) {
      // Colonne la PLUS À DROITE = le DERNIER caractère (le « ! » d'un critique
      // clôt la chaîne) — puis on remonte vers le PLUS significatif.
      const gi = DMG_GIDX[txt[c]];
      const xC = left + (c + 0.5) * adv; // centre d'encre de cette colonne
      ctx.drawImage(a.cv, gi * a.cellW * 2, 0, a.cellW * 2, a.ch * 2, // source ×2
        xC - (a.cellW * sc) / 2, yMid - (a.ch * sc) / 2, a.cellW * sc, a.ch * sc);
    }
  }
  ctx.globalAlpha = 1;
}

// ——— Mise à jour

// ARC2 : position du vaisseau AVANT son déplacement de l'image (écrite juste avant
// swarm.update dans chaque frame) — les murs de l'Architecte repoussent DE CE CÔTÉ-LÀ.
let shipPrevX = 0;
let shipPrevY = 0;

/**
 * X13e — LE JUGE DES ZONES : une passe par frame, que des scalaires. Il
 *  · résout la zone ZONE_BOSS du boss vivant (l'Architecte relaie SA chaîne) ;
 *  · fait respirer les horloges : SURCHAUFFE (<140 px d'un ennemi → tirs
 *    ×1,5 — lu dans shotDmg), SOL ÉLECTRIFIÉ ;
 *  · pousse la bande-piston du MONOLITHE (les générateurs la repoussent, le
 *    contact coque × plafond coûte son combo — la CHARGE la TRAVERSE) ;
 *  · teste les murs de feu de l'HYDRE (traverser = combo à 0 ; une tête coupée
 *    OUVRE son mur jusqu'à la repousse) — ZON2 : le miroir du PRISME (RENVOI
 *    des orbes touchant la ligne) est MORT ;
 *  · paie les contacts coque × coque (recul de 40 px + combo à 0 + 0,6 s
 *    d'invuln — sauf Bélier/charge) et coque × mine du CHAMP DE MINES
 *    (recul + un peu d'or ● — la contrainte se paie dans les deux sens) ;
 *  · souffle le vaisseau sous le VENT (40 px/s — jamais pendant la CHARGE).
 * Zéro allocation : pools lus en place, un seul scan d'ennemis pour tout.
 */
function tickZones(wdt) {
  const bo = swarm.boss;
  // ——— La zone du boss VIVANT (l'Architecte enchaîne SON étage, phase par phase).
  zoneKind = null;
  if (bo && !bo.dead) {
    const z = ZONE_BOSS[bo.kind];
    if (z) zoneKind = z; // BX4 : l'Architecte n'a plus de chaîne — sa salle EST ses murs (boss.js)
  }

  // ——— SURCHAUFFE : un seul scan — l'ennemi le plus PROCHE à moins de surchR.
  zoneSur = false;
  const sr2 = ZONES.surchR * ZONES.surchR;
  for (let i = 0; i < swarm.enemies.length && !zoneSur; i++) {
    const e = swarm.enemies[i];
    if (e.dead) continue;
    const dx = e.x - ship.x, dy = e.y - ship.y;
    if (dx * dx + dy * dy < sr2) zoneSur = true;
  }

  // ——— LA BANDE D'OR EST MORTE (X14a1) : plus de cycle 8 s / 20 s — le
  // tiers haut n'appartient qu'au BOSS et à sa bande. L'horloge vit toujours
  // (elle fait PULSER le piston et le feu du couloir).
  zoneClk += wdt;

  const esqing = ship.dash.on; // X14a1 : la CHARGE du Bélier seule TRAVERSE tout

  // ——— LE MONOLITHE PISTON : la bande descend (gravité), les générateurs la
  // repoussent de 8 % d'elle ; toucher le plafond Pousse + combo à 0 (cd).
  if (zoneKind === 'piston' && bo) {
    const maxH = PISTON.maxF * H;
    // MONO1 — PHASE 3 : le mur descend ×1,6 plus vite dès la phase 3.
    pistonH = Math.min(maxH, pistonH + PISTON.down * ((bo.phaseN ?? 1) >= 3 ? 1.6 : 1) * wdt);
    // BX1 — la rune allumée du MONOLITHE fait REMONTER le mur : boss.runeHit
    // pose monoPush (fraction) ; on le paie ici et on remet à 0.
    if (bo.kind === 'monolith' && bo.monoPush > 0) {
      pistonH = Math.max(MONO_MIN_H, pistonH - maxH * bo.monoPush); // MONO1 : une rune allumée fait reculer le mur — jamais sous 120
      particles.burst(W / 2, pistonH, '#35e0ff', 10); // le mur remonte — étincelle cyan
      bo.monoPush = 0;
    }
    if (bo.kind === 'monolith') bo.monoBandY = pistonH; // le mur EST ici : les runes vivent sur son bord
    if (!monoHint) { monoHint = true; announce('Tire sur les runes allumées : le mur recule'); } // MONO1 — UNE fois par run, file d'annonces U2
    if (pistonCd > 0) pistonCd -= wdt;
    // Les générateurs se paient EN Tir : un plomb qui les frappe repousse la bande.
    // MONO1 — le Monolithe n'a PLUS de générateurs : SA mécanique, ce sont les runes (monoPush).
    if (bo.kind !== 'monolith') for (let g = 0; g < 2; g++) {
      const gx = W * (g ? 1 - PISTON.genF : PISTON.genF), gy = pistonH - 26;
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        if (b.pooled || b.dead) continue;
        if (Math.abs(b.x - gx) < PISTON.genR && Math.abs(b.y - gy) < PISTON.genR) {
          pistonH = Math.max(MONO_MIN_H, pistonH - maxH * PISTON.pushF); // 8 % de la bande PLEINE
          particles.burst(gx, gy, bo.accent, 6);
          play('ping');
          if (b.pierce === 0) { freeBullet(b); break; } // le plomb s'y use — école des mines
        }
      }
    }
    // Coque × plafond : repoussé vers le BAS + combo à 0 (l'esquive passe).
    if (!esqing && ship.y - ship.halfH < pistonH + 8) {
      ship.y = pistonH + 8 + ship.halfH; // la gravité a le dernier mot
      if (pistonCd <= 0) {
        pistonCd = PISTON.cd;
        combo = 0; comboT = Math.min(comboT, 0.35);
        particles.burst(ship.x, ship.y - ship.halfH, bo.accent, 8);
        play('tonk');
      }
    }
  }

  // ——— BOSS1 : LES MURS DE L'ARCHITECTE ARRÊTENT AUSSI LE VAISSEAU — les
  // barres qui POP stoppaient déjà les tirs ; maintenant la coque (rayon
  // ship.halfH) est repoussée hors de la craie ACTIVE (state ≥ 1) du côté OÙ
  // ELLE ÉTAIT : barre verticale en x, arc d'anneau radialement. Pas de dégâts
  // — juste un mur. La charge du Bélier (esqing) traverse, comme le piston.
  // ARCH3b : les segs ORIENTÉS (x0,y0 → x1,y1) sont repoussés le long de LA
  // NORMALE du segment, du côté de shipPrevX/Y — traverser le seg coûte sa place.
  // ARC2 : ce côté se lit sur shipPrevX/Y (position D'AVANT) — un vaisseau rapide
  // qui atterrit de l'AUTRE côté ne traverse plus : il revient DU SIEN.
  if (bo && bo.kind === 'architecte' && !bo.dead && !esqing) {
    const halfT = 6.5 + ship.halfH; // ARCH_WALL_T (13 px, boss.js — non exporté) + la coque
    let blocked = false;
    for (let i = 0; i < bo.walls.length; i++) { const w = bo.walls[i];
      if (w.state < 1) continue; // la craie ANNONCÉE ne mord pas — même règle que wallAt
      if (w.kind === 'v') {
        // ARC2 — le côté se lit sur shipPrevX : un vaisseau rapide qui atterrit DE
        // L'AUTRE CÔTÉ (ou TRAVERSE la barre entière) revient du côté d'AVANT.
        if (ship.y >= w.y0 - ship.halfH && ship.y <= w.y1 + ship.halfH) { // y dans la barre (position après)
          const lo = w.x - halfT, hi = w.x + halfT;
          const inBand = ship.x >= lo && ship.x <= hi; // il AT Territ dans la craie
          const wentThrough = (shipPrevX < lo && ship.x > hi) || (shipPrevX > hi && ship.x < lo); // …ou la traverse TOUTE
          if (inBand || wentThrough) {
            const prevIn = shipPrevX >= lo && shipPrevX <= hi; // IL ÉTAIT DANS la craie (y apparu) → règle actuelle
            const side = prevIn ? (ship.x >= w.x ? 1 : -1) : (shipPrevX < w.x ? -1 : 1); // le côté de shipPrevX
            ship.x = w.x + side * halfT;
            blocked = true;
          }
        }
      } else if (w.kind === 'seg') { // ARCH3b — le SEGMENT orienté : distance du vaisseau
        // au TRAIT ; dedans la bande (6,5 + coque) → repoussé le long de la NORMALE
        // du côté OÙ shipPrevX/Y ÉTAIT ; si [prev → actuel] LE TRAVERSE, retour de l'AVANT.
        const dx = w.x1 - w.x0, dy = w.y1 - w.y0;
        const l2 = dx * dx + dy * dy || 1; // segment dégénéré : traité comme un point
        const L = Math.sqrt(l2);
        let t = ((ship.x - w.x0) * dx + (ship.y - w.y0) * dy) / l2; // projection du vaisseau
        t = t < 0 ? 0 : t > 1 ? 1 : t; // bornée au segment — les bouts comptent aussi
        const cx = w.x0 + dx * t, cy = w.y0 + dy * t; // le point du trait LE PLUS PROCHE
        let pt = ((shipPrevX - w.x0) * dx + (shipPrevY - w.y0) * dy) / l2; // …et D'AVANT
        pt = pt < 0 ? 0 : pt > 1 ? 1 : pt;
        const pcx = w.x0 + dx * pt, pcy = w.y0 + dy * pt;
        const sdNow = ((ship.x - cx) * dy - (ship.y - cy) * dx) / L; // signe du produit vectoriel APRÈS
        const sdPrev = ((shipPrevX - pcx) * dy - (shipPrevY - pcy) * dx) / L; // …et AVANT le déplacement
        const dist = Math.hypot(ship.x - cx, ship.y - cy); // distance au segment (position après)
        const pdist = Math.hypot(shipPrevX - pcx, shipPrevY - pcy);
        const prevIn = pdist <= halfT; // IL ÉTAIT DANS la craie (y apparu) → règle actuelle
        const wentThrough = !prevIn && sdNow !== 0 && sdPrev !== 0 && sdNow * sdPrev < 0; // LE TRAVERSE TOUT → retour d'AVANT
        if (dist <= halfT || wentThrough) {
          const side = prevIn ? (sdNow !== 0 ? Math.sign(sdNow) : -1) // dedans : le côté actuel
            : (sdPrev !== 0 ? Math.sign(sdPrev) : -1); // sinon LE CÔTÉ DE SHIPPREVX/Y
          const nx = dy / L, ny = -dx / L; // la NORMALE unitaire du segment
          ship.x = cx + nx * side * halfT; // repoussé perpendiculairement au trait
          ship.y = cy + ny * side * halfT;
          blocked = true;
        }
      } else { // arc d'anneau : repoussé RADIALEMENT (dedans ↔ dehors)
        const dx = ship.x - w.cx, dy = ship.y - w.cy;
        const d2 = dx * dx + dy * dy;
        if (d2 === 0) continue; // exactement au centre : aucun côté — rien à faire
        const d = Math.sqrt(d2);
        const pd = Math.hypot(shipPrevX - w.cx, shipPrevY - w.cy); // ARC2 : distance au centre D'AVANT
        const prevIn = Math.abs(pd - w.r) <= halfT; // IL ÉTAIT dans la bande (y apparu) → règle actuelle
        const wentThrough = !prevIn && (pd < w.r) !== (d < w.r); // a franchi l'anneau → repoussé du côté d'AVANT
        if (Math.abs(d - w.r) > halfT && !wentThrough) continue; // hors de la bande — rien à faire
        let a = Math.atan2(dy, dx) - w.a0; // l'angle DANS la part du segment
        a -= Math.PI * 2 * Math.floor(a / (Math.PI * 2));
        if (a > w.a1 - w.a0) continue; // hors de la part tracée — rien à faire
        const rd = w.r + ((prevIn ? d : pd) >= w.r ? halfT : -halfT); // dedans reste dedans, dehors reste dehors — côté D'AVANT
        ship.x = w.cx + (dx / d) * rd;
        ship.y = w.cy + (dy / d) * rd;
        blocked = true;
      }
    }
    if (blocked && !archWallHint) { archWallHint = true; announce('Les murs de l\'Architecte bloquent tout : tirs et vaisseau'); }
  }

  // ZON2 : LE PRISME MIROIR EST MORT — la règle qui RENVOYAIT les orbes touchant
  // la ligne n'a plus de ligne : le Prisme ne tire plus d'orbes depuis PRI1a.

  // ——— LE CONTACT COQUE × COQUE (l'aire est libre : on se FRELE) — un seul par
  // frame : combo à 0, recul de ZONES.pushK px, invuln de ZONES.invK s. Le
  // Bélier (aura + charge) ne se fait PAS repousser (X14a1 : l'esquive qui
  // s'y joignait est morte).
  if (ship.invincible <= 0 && ship.ghost <= 0 &&
      !ship.dash.on && ship.hull !== 'belier') {
    for (let i = 0; i < swarm.enemies.length; i++) {
      const e = swarm.enemies[i];
      if (e.dead || !e.solid()) continue; // les nuées se traversent (école SALVE)
      const hw = (e.isBoss ? e.t.size * 0.42 : e.t.w * 0.5) + ship.halfW;
      const hh = (e.isBoss ? e.t.size * 0.42 : e.t.h * 0.5) + ship.halfH;
      const dx = ship.x - e.x, dy = ship.y - e.y;
      if (Math.abs(dx) < hw * 0.85 && Math.abs(dy) < hh * 0.85) {
        combo = 0; comboT = Math.min(comboT, 0.35);
        const d = Math.hypot(dx, dy) || 1; // le recul Pousse LOIN du corps
        ship.x += (dx / d) * ZONES.pushK;
        ship.y += (dy / d) * ZONES.pushK;
        ship.invincible = Math.max(ship.invincible, ZONES.invK);
        particles.burst(e.x + dx * 0.6, e.y + dy * 0.6, '#cfe3ff', 8);
        play('tonk');
        break; // un contact par frame — jamais de grignotage
      }
    }
  }

  // ——— LE CHAMP DE MINES : coque × mine = combo à 0 + recul… et un peu d'or ●
  // (la morsure se paie DANS LES DEUX SENS — la contrainte chaude rapporte).
  if (RUN_HEAT.mines && ship.invincible <= 0 && ship.ghost <= 0 && !esqing) {
    const ms = swarm.mines;
    for (let k = 0; k < ms.length; k++) {
      const m = ms[k];
      if (!m.live) continue;
      const dx = ship.x - m.x, dy = ship.y - m.y;
      if (Math.abs(dx) < 20 + ship.halfW && Math.abs(dy) < 22 + ship.halfH) {
        m.live = false; // la mine saute SUR la coque — pas d'anneau cette fois
        combo = 0; comboT = Math.min(comboT, 0.35);
        const d = Math.hypot(dx, dy) || 1;
        ship.x += (dx / d) * ZONES.pushK; ship.y += (dy / d) * ZONES.pushK;
        // O1 : le contact de mine payait +20 % d'un kill en or — mort.
        particles.burst(m.x, m.y, '#aaff33', 10);
        play('ping');
        break; // une mine par frame
      }
    }
  }

  // ——— LE SOL ÉLECTRIFIÉ : une bande de 60 px balaie l'aire du BAS vers le
  // HAUT (9 s le cycle). La toucher coûte son combo (cd 1,2 s) — l'esquive passe.
  if (modVague && modVague.id === 'sol') {
    solT += wdt;
    if (solCd > 0) solCd -= wdt;
    const span = H + 60;
    solY = H + 30 - ((solT % 9) / 9) * span; // du sol au plafond, sans marche
    if (solCd <= 0 && !esqing && Math.abs(ship.y - solY) < 30 + ship.halfH) {
      solCd = 1.2;
      combo = 0; comboT = Math.min(comboT, 0.35);
      particles.burst(ship.x, solY, '#7ab8ff', 10);
      spawnPickLabel('⚡ SOL !', '#7ab8ff', ship.x, ship.y - 38);
      play('tonk');
    }
  }

  // ——— LE VENT : 40 px/s de souffle latéral sur la coque — JAMAIS pendant une
  // ruée (l'esquive gouverne). Le player clampera X au prochain frame.
  if (modVague && modVague.id === 'vent' && !esqing) ship.x += ventDir * 40 * wdt;

  // ——— X27 GRAVITÉ (trait du boss) : pendant l'aspiration, le vaisseau GLISSE
  // vers le boss (60 px/s) — il RÉSISTE en se déplaçant (le pilotage porte
  // plus que la force). L'annonce (anneaux qui se resserrent + son) vit côté
  // boss.js ; ici seule la FORCE. Gravité X4b (carte) : autre histoire, plus bas.
  {
    const gb = swarm.boss;
    if (gb && !gb.dead && gb.gravState === 2) {
      const gdx = gb.x - ship.x, gdy = gb.y - ship.y;
      const gd = Math.hypot(gdx, gdy) || 1; // zéro division : le point-blank reste stable
      ship.x += (gdx / gd) * BTR.GR_FORCE * wdt;
      ship.y += (gdy / gd) * BTR.GR_FORCE * wdt;
    }
  }

  // ——— COULOIR (chaleur) : les colonnes de feu CREUSENT le passage — la coque
  // tient DEDANS (le dessin les pose à 74 px et W−96 px ; la règle est celle-là).
  if (RUN_HEAT.couloir) {
    const lo = 96 + ship.halfW, hi = W - 96 - ship.halfW;
    if (ship.x < lo) ship.x = lo; else if (ship.x > hi) ship.x = hi;
  }
}

function update(dt) {
  // Décor & effets : vivants même sur les menus, jamais gelés (temps réel).
  // DEC1 — le rythme du décor : vague dans le cycle, boss EN COMBAT, Déferlante ACTIVE
  bg.setPace(((Math.max(1, swarm.wave) - 1) % PROGRESSION.cycle) + 1, !!swarm.boss && !swarm.boss.dead, dflT > 0);
  bg.update(dt);
  particles.update(dt);
  if (shake > 0) shake -= dt;
  if (evoShowT > 0) evoShowT -= dt;               // X16i : la mise en scène tombe
  if (boomShakeT > 0) boomShakeT -= dt;           // X16m : l'horloge commune des explosions
  for (let i = 0; i < BOOM_SLOTS.length; i++) {   // X16i : les ondes CUITS qui s'effacent
    const s = BOOM_SLOTS[i];
    if (s.t > 0) s.t -= dt;
  }

  // Horloges d'UI en temps réel : popups, hitstop, fenêtre de rafale…
  tickPickLabels(dt); // S1/S3 : les étiquettes de ramassage vivent en temps réel
  tickBossPops(dt);   // X26c : les textes « DÉTRUIT » des pièces aussi (le bug : benchT gelé hors banc)
  for (let i = popups.length - 1; i >= 0; i--) {
    const p = popups[i];
    p.t -= dt;
    if (p.t <= 0) { // swap-and-pop : le dernier élément SAUTE au trou, aucun
      popPool.push(p); // décalage du reste (l'indice supérieur est déjà passé)
      const last = popups.pop();
      if (i < popups.length) popups[i] = last;
    }
  }
  for (let i = 0; i < flashes.length; i++) { // flashs locaux de kill (R1.3) : 80 ms
    if (flashes[i].t > 0) flashes[i].t -= dt; //pool pré-alloué : rien n'est retiré
  }
  for (let i = 0; i < jumpFlashes.length; i++) { // X16c : la flash du SAUT (0,12 s)…
    if (jumpFlashes[i].t > 0) jumpFlashes[i].t -= dt;
    if (jumpTrails[i].t > 0) jumpTrails[i].t -= dt; // …et sa traînée montante
  }
  if (hitT > 0) { // horloges du hitstop en TEMPS RÉEL (pas wdt) : gel puis
    hitT -= dt;   // remontée — leur durée annoncée est respectée même quand
    if (hitT <= 0) { hitT = 0; rampT = HIT_RAMP; } // le gel vient de finir
  }               // → la remontée ease-out s'ouvre maintenant.
  if (rampT > 0) rampT -= dt;
  if (hitCd > 0) hitCd -= dt;
  if (eliteHitCd > 0) eliteHitCd -= dt; // R1.3 : le droit à geler de l'élite
  if (fxDazeT > 0) fxDazeT -= dt;   // FX1 : ÉBLOUI — temps RÉEL (le flash ne se fige pas au hitstop)…
  if (fxPunchT > 0) fxPunchT -= dt; // …comme le punch-zoom et l'aberration des GROS coups (draw() les lit)
  if (eclFlashT > 0) eclFlashT -= dt; // ECL1 : le flash d'inversion retombe seul — TEMPS RÉEL (draw() ne se fige pas au hitstop)
  if (eclLisT > 0) eclLisT -= dt;     // ECLm2 : le liséré « Flashs réduits » s'efface aussi au TEMPS RÉEL
  eclFlashAgo += dt;                  // ECLm2 : l'horloge du flash plein écran (< 1 s → le suivant est ignoré)
  if (fxAberrT > 0) fxAberrT -= dt;
  if (bossSlowT > 0) bossSlowT -= dt; // BX0 : le ralenti de mort (TEMPS RÉEL)
  if (bDeathFx) { // BX0 : les TROIS explosions en chaîne — aux couleurs du boss
    bDeathFx.t += dt;
    while (bDeathFx.step < 3 && bDeathFx.t >= BOSS_DEATH_AT[bDeathFx.step]) {
      const off = BOSS_DEATH_OFF[bDeathFx.step];
      const col = bDeathFx.da ? bDeathFx.da.pal[bDeathFx.step] : '#ffffff';
      particles.burst(bDeathFx.x + off[0], bDeathFx.y + off[1], col, 26); // SA couleur
      particles.burst(bDeathFx.x + off[0] * 0.4, bDeathFx.y + off[1] * 0.4, '#ffffff', 8); // …et son cœur blanc
      play('killBig');
      shake = Math.max(shake, 0.38 + 0.16 * bDeathFx.step); // la troisième frappe le plus fort
      bDeathFx.step++;
    }
    if (bDeathFx.t > 1.6) bDeathFx = null; // fissures + chaîne terminées : l'arène respire
  }
  if (killWin > 0) { killWin -= dt; if (killWin <= 0) recentKills = 0; }
  // PW1 §2/§4 : la fenêtre de mêlée (le « ×N »), l'onde du balayage, son
  // ralenti et le récapitulatif vieillissent en TEMPS RÉEL — l'UI ne se fige
  // pas avec le monde.
  if (chainWinT > 0) chainWinT -= dt;
  if (sweepT > 0) sweepT -= dt;
  if (sweepSlowT > 0) sweepSlowT -= dt;
  if (waveRecT > 0) waveRecT -= dt;
  if (comboT > 0) { // la chaîne meurt sans kill dans sa fenêtre
    comboT -= dt;
    if (comboT <= 0) { combo = 0; comboT = 0; }
  }

  // ——— X18B : LES HORLOGES DU RÉALISME + LE SAUT QUANTIQUE —————————————
  // ereUpdate : le fondu néon → hologramme (2 s de la vague 9). Le SAUT :
  // 1,6 s de PAUSE LOGIQUE — le monde attend (décor et étoiles vivent encore :
  // c'est un événement du CIEL), puis la vague suivante repart en ÈRE 1.
  ereUpdate(dt);
  // X16m — LA CUISSON ÉTAGÉE : ~4 ms de cuisson PAR IMAGE en vague (l'ancien
  // sprite tient lieu jusqu'au nouveau — ereShip), budget LARGE pendant la
  // respiration (le champ y est vide : le précuit de la vague suivante se paie
  // ici, erePrebake). Plus AUCUNE image ne porte tout le spawn du début de
  // vague — les « petits freezes » du joueur ont leur horloge ici.
  ereBakeTick(swarm.breath ? 12 : 4);
  if (sautT > 0) { sautT -= dt; if (sautT <= 0) sautT = 0; return; }

  // X29 — LE GARDE DU DRAFT INVISIBLE (B, cas 5) : en état 'draft', le joueur
  // peut voir un terrain VIDE — « Choisis une carte » CACHÉ (display:none,
  // hors fenêtre, opacité ~0) : rien ne bouge, on croit être bloqué vague.
  // Au-delà d'1 s invisible : abDraftShow() REND L'ÉCRAN (display inline ôté,
  // classes retirées, display forcé en dernier recours) + log 'garde-draft'.
  // S'il reste invisible 1 s plus tard : on PREND LA PREMIÈRE CARTE pour lui
  // et setState('playing') — la partie reprend toujours. (Avant le `return` du
  // gel : l'état 'draft' n'arrive JAMAIS ici sinon.)
  if (state === 'draft') {
    draftT += dt;
    const visible = abDraftVisible();
    if (visible) { draftT = 0; draftFixT = 0; } // l'écran parle : rien à faire
    else if (draftT > 1) {                      // plus d'1 s invisible : RÉPARER
      if (draftFixT === 0) { // première tentative — une seule fois par épisode
        abDraftShow();
        console.warn('garde-draft', swarm.wave, 'cartes invisibles → affichage forcé');
        window.__stuckLog.push({ vague: swarm.wave, garde: 'draft', etat: { state, upgOffered, picks: draftPicks.length, avant: 'invisible' } });
        if (window.__stuckLog.length > 400) window.__stuckLog.shift();
      }
      draftFixT += dt;
      if (draftFixT >= 1) { // toujours invisible après la réparation : ON CHOISIT
        console.warn('garde-draft', swarm.wave, 'cartes toujours invisibles → 1ʳᵉ carte prise');
        window.__stuckLog.push({ vague: swarm.wave, garde: 'draft', etat: { state, upgOffered, picks: draftPicks.length, apresReparation: 'toujours invisible' } });
        if (window.__stuckLog.length > 400) window.__stuckLog.shift();
        takeDraftRow(0);      // la première ligne (closeDraft → setState('playing'))
        setState('playing');  // …et si draftPicks était vide : la partie reprend quand même
        draftT = 0; draftFixT = 0;
      }
    }
  } else { draftT = 0; draftFixT = 0; }

  if (state !== 'playing') return;

  // Vague vidée : on propose les améliorations, le monde se fige. La bannière
  // « VAGUE n+1 » s'annoncera au retour du joueur. W2 : les CAPSULES RESTANTES
  // ne bloquent plus l'offre — sinon une seule capsule laissée au sol faisait
  // spawnner la vague suivante (1,6 s) avant son expiration et PERDAIT le choix
  // (le vrai visage du « bp figé à 1 » des runs). Le monde se fige, le choix
  // s'ouvre ; les capsules attendent patiemment la reprise.
  // X2a : `!swarm.boss` rend l'invariance EXPLICITE — le boss vit DANS
  // swarm.enemies (enemies.js spawnWave), donc ce gate ne peut déjà pas
  // s'ouvrir tant que le boss vit ; le drapeau verrouille la règle pour la
  // suite (boucliers frontaux, mini-boss COLOSSE…).
  // X23b — LE MÊME SEUIL QU'ENEMIES.JS : **L'ÉCRAN VIDE** (plus rien — ni
  // vivant, ni en file). Le chevauchement X23 (≤ 25 %) est MORT : LE CHOIX
  // s'ouvre sur champ vide, puis LE SOUFFLE (startBreath : ≈ 2 s ordinaire /
  // 6 s post-boss, l'or AIMANTÉ), les ÉCRANS, la bannière « VAGUE n » — et
  // l'entrée EN BLOC de la vague suivante (≈ 3 s, stream au fil des morts).
  if (!upgOffered && !swarm.boss && swarm.cooldown <= 0) {
    // X27b — LE COMPTEUR ne compte plus que des ennemis VIVANTS et réellement
    // dans la horde : une entrée morte oubliée dans le tableau (le compactage
    // de fin d'update n'est pas encore passé) ne tient plus la vague en otage.
    let living = 0;
    for (const e of swarm.enemies) if (!e.dead) living++;
    // P1 — LE MÊME SEUIL QU'ENEMIES.JS, JUSQU'AUX NAISSANCES EN ATTENTE : les
    // sauts hyperespace en vol (jumpQ — jusqu'à 10 ennemis prêtés aux files)
    // et la STATION en approche (colossePend) tiennent LA VAGUE : le souffle
    // ne s'ouvre plus sur un champ qui va encore « se repeupler » (le
    // chevauchement X23 ne revient PAS par cette porte — sonde sch > 0 → 0).
    let jumpPend = 0;
    for (const q of swarm.jumpQ) for (const a of q.acts) if (a.type) jumpPend++;
    const leftover = living + swarm.salveLeft + swarm.reinforts + jumpPend + (swarm.colossePend > 0 ? 1 : 0);
    if (leftover === 0) {
      upgOffered = true; // une proposition par vague terminée — jamais en boucle
      startBreath();     // X23b : souffle COURT (WAVE_T ≈ 2 s) puis les ÉCRANS — post-BOSS : 6 s
      return;
    }
  }

  // X27b — LE CHIEN DE GARDE (retour joueur : « Avec le Traqueur j'arrive
  // vague 11 mais plus aucun ennemi ne pop et je reste comme ça de manière
  // infinie »). ACTIF dès que la vague est ENTIÈREMENT apparue (plus rien à
  // faire naître — salves et renforts vides) et qu'AUCUN BOSS ne vit :
  //   · l'horloge « sans mort » (stuckT) avance — remise à zéro À CHAQUE kill
  //     (onEnemyKilled) ; elle meurt dès que le garde se désactive ;
  //   · à STUCK_TELL_T (10 s — X29) : tout ennemi vivant dont le centre est HORS DE
  //     L'AIRE (x < 0, x > W, y < 0, y > H) ou en entrée depuis plus de
  //     STUCK_ENTER_T (10 s) est REPLACÉ dans l'aire (x borné à [40, W − 40],
  //     y = 120) et RENDU TIRABLE (grace d'entrée tuée, intangibilité coupée) ;
  //   · à STUCK_FORCE_T (18 s — X29) : tous les non-boss restants MEURENT — le chemin
  //     du saignement (e.dead + onEnemyKilled) : explosion normale, or compris.
  // Chaque intervention écrit console.warn("anti-blocage", vague, liste) et
  // pousse la même chose dans window.__stuckLog — LA VRAIE CAUSE s'y lit.
  // Déclenchement au FRANCHISSEMENT de seuil : une fois par épisode (un kill
  // réarme l'horloge). Sonde : `stk2` = secondes sans mort.
  const waveFullyOut = !upgOffered && !(swarm.boss && !swarm.boss.dead)
    && swarm.salveLeft === 0 && swarm.reinforts <= 0;
  if (waveFullyOut) {
    const prevT = stuckT;
    stuckT += dt;
    for (const e of swarm.enemies) { // l'horloge « en entrée depuis » du garde
      if (e.dead || e.isBoss) continue;
      if ((e.enterT ?? 0) > 0) e.abEnter = (e.abEnter || 0) + dt;
      else e.abEnter = 0;
    }
    if (prevT < STUCK_TELL_T && stuckT >= STUCK_TELL_T) {
      const liste = []; // 15 s — replacer dans l'aire & rendre tirable
      for (const e of swarm.enemies) {
        if (e.dead || e.isBoss) continue;
        const horsAire = e.x < 0 || e.x > W || e.y < 0 || e.y > H;
        if (!horsAire && (e.abEnter || 0) <= STUCK_ENTER_T) continue; // normal
        liste.push(abStuckEntry(e));
        e.x = Math.min(Math.max(e.x, 40), W - 40); // x borné à l'aire
        e.y = 120;                                 // …et dans la portée des tirs
        e.enterT = 0;                              // grace d'entrée : MORTE
        e.abEnter = 0;
        if (e.spGhost) e.spGhost = false;          // SPECTRAL : rendu tangible
        if (e.phT !== undefined) e.phT = 0;        // PHANTOME : phase SOLIDE
      }
      if (liste.length) abStuckLog(liste);
    }
    if (prevT < STUCK_FORCE_T && stuckT >= STUCK_FORCE_T) {
      const liste = []; // 18 s — le couperet : tous les non-boss meurent
      const coupe = swarm.enemies.filter((e) => !e.dead && !e.isBoss); // X29 C : sur une COPIE filtrée — les morts peuvent en faire naître (splits, sauts)
      for (const e of coupe) {
        liste.push(abStuckEntry(e));
        e.dead = true; onEnemyKilled(e); // le chemin du saignement : explosion + or
      }
      if (liste.length) abStuckLog(liste);
    }
  } else if (stuckT !== 0) stuckT = 0; // vague en cours / boss vivant : horloge morte

  // X29 — LE GARDE DE PROGRESSION (A) : deuxième chien de garde, indépendant
  // du chien X27b ci-dessus (retour joueur : « vague 11 bloquée — plus d'ennemi
  // mais impossible de passer à la suivante », DEUXIÈME fois). Le chien est
  // AVEUGLE dès que salveLeft/reinforts restent > 0 sans naissances — celui-ci
  // ACTIF dès que l'état est 'playing' (on est après le `return` du gel, donc
  // garanti) et qu'AUCUN BOSS VIVANT n'est là :
  //   · l'horloge progT avance de dt — remise à zéro À CHAQUE kill
  //     (onEnemyKilled) et À CHAQUE changement de vague (swarm.onWave) ;
  //   · à PROG_LIFT_T (6 s) : un ennemi vivant TANGIBLE garé SOUS le vaisseau
  //     (y > ship.y − 10 — cas 6) est REMONTÉ à y = 120 : les tirs montent,
  //     sinon il est intouchable et la vague ne finit jamais ;
  //   · à PROG_FORCE_T (20 s) SANS AUCUN KILL : fin de vague FORCÉE quel que
  //     soit le compteur — les VIVANTS non-boss meurent TOUJOURS sur une COPIE
  //     filtrée (les morts peuvent en faire naître), salveLeft/reinforts/
  //     jumpQ/colossePend tombent à zéro (cas 1 et 2), le boss fantôme (mort
  //     ou hors liste) est effacé (cas 3), et un souffle fini appelle
  //     endBreath() — les écrans s'ouvrent (cas 4).
  // Chaque intervention : console.warn('garde-progression', …) + __stuckLog
  // avec l'INSTANTANÉ COMPLET (progSnapshot). Sonde : `prg` = progT.
  const bossVivantX29 = swarm.boss && !swarm.boss.dead && swarm.enemies.includes(swarm.boss);
  if (state === 'playing' && !bossVivantX29) {
    const prevP = progT;
    progT += dt;
    if (prevP < PROG_LIFT_T && progT >= PROG_LIFT_T) {
      const liste = []; // 6 s — l'ennemi SOUS le vaisseau remonte dans la portée
      for (const e of swarm.enemies) { // cas 6 : tangible, mais intouchable d'en bas
        if (e.dead || e.isBoss || !(e.y > ship.y - 10)) continue;
        liste.push(abStuckEntry(e));
        e.y = 120; // …au-dessus du vaisseau : les tirs montent, il devient reachable
      }
      if (liste.length) progLog(`dessous ×${liste.length} — remontés à y=120`, liste);
    }
    if (prevP < PROG_FORCE_T && progT >= PROG_FORCE_T) {
      // 20 s SANS AUCUN KILL : la vague se termine de FORCE — TOUJOURS sur une
      // copie filtrée (jamais for…of direct : onEnemyKilled peut EN FAIRE NAÎTRE).
      const vivants = swarm.enemies.filter((e) => !e.dead && !e.isBoss);
      progLog(`fin forcée — ${vivants.length} vivant(s) tué(s), compteurs remis à zéro`,
        vivants.map(abStuckEntry));
      for (const e of vivants) { e.dead = true; onEnemyKilled(e); } // le saignement : explosion + or
      swarm.salveLeft = 0; swarm.reinforts = 0; // les files mentent : elles se vident
      if (swarm.jumpQ) swarm.jumpQ.length = 0;   // …les sauts dont les acts ne tombent jamais
      swarm.colossePend = 0;                     // …la station qui n'arrivera plus
      if (swarm.boss && (swarm.boss.dead || !swarm.enemies.includes(swarm.boss))) swarm.boss = null; // fantôme
      if (swarm.breath && breathT <= 0) endBreath(); // souffle commencé et figé → les ÉCRANS
      progT = 0;
    }
  } else if (progT !== 0) progT = 0; // boss vivant / hors jeu : horloge morte

  // X9d LA RESPIRATION (temps RÉEL : le souffle ne se fige pas au hitstop) —
  // plus d'ennemis, le monde tourne : tout le butin de l'écran est AIMANTÉ
  // vers la coque (BREATH.MAG_K — approche exponentielle douce, ≤ 0,8 s). À
  // zéro : les écrans (vague normale — endBreath ouvre le draft) ou la bannière
  // de vague (post-boss : enemies.js reprend la main). ESPACE / clic : passer.
  if (breathT > 0) {
    breathT -= dt;
    if (breathT <= 0) endBreath();
  }

  // Temps du MONDE : le gel est un VRAI ×0 (A-bis) ; la sortie s'étale en
  // ease-out ×0,5 → ×1 sur HIT_RAMP. L'UI (popups, shake, horloges ci-dessus)
  // reste en temps réel.
  let ts = 1;
  if (hitT > 0) ts = 0; // le monde se retient — c'est LE hitstop
  else if (rampT > 0) {
    const u = 1 - rampT / HIT_RAMP;       // 0 → 1 : remontée écoulée
    ts = 0.5 + 0.5 * (1 - (1 - u) * (1 - u)); // ease-out : ×0,5 → ×1
  }
  if (bossSlowT > 0 && !reducedFlash) ts = Math.min(ts, 0.3); // BX0 : la MORT AU RALENTI (hors « Flashs réduits »)
  if (sweepSlowT > 0 && !reducedFlash) ts = Math.min(ts, 0.5); // PW1 §2 : le balayage de fin de vague ralentit ×0,5 (garde-fou §6)
  const wdt = dt * ts;

  // Joueur — en BENCH l'autopilote prend la place du doigt : il VISLE (suit
  // l'ennemi le plus proche au-dessus de la coque — ce qu'un vrai joueur fait)
  // et la gâchette reste enfoncée ; clavier ignoré (NOKEYS). Sans visée, le vol
  // sinusoïdal ne balayait que quelques colonnes et les vagues s'étiraient.
  if (BENCH) {
    let bx = null;
    let bty = ship.y - 400; // altitude de la cible (pour le temps de vol)
    if (BENCH_AIM) {
      // O1 : l'ACHAT AUTO est MORT — le pilote ne lance que LES COMPÉTENCES
      // prêtes (section update, BENCH_AIM) ; la forge suit LA TABLE.
      // X9a-bis : il RETENTE le boss — vague de FARM TERMINÉE (champ vide) ET
      // au moins 1 niveau acheté depuis l'échec → « ⚔ AFFRONTER LE BOSS ».
      if (swarm.farmMode && state === 'playing' && swarm.enemies.length === 0 &&
          atlTotal() > pilotFailAt) faceBoss();
      // S2 : l'APPEL DE L'ULTIME du bot a quitté ce bloc — il est COMMON à tous
      // les bancs plus bas (l'ancienne SURCHARGE auto y vivait aussi).
      // T-bis `&aim` : le banc MEASURE — il se place SOUS SA CIBLE…
      // X10a : …SAUF si une ORBE DESCEND dans la bande du déflecteur (320 px
      // au-dessus de la coque) : se placer dessous, c'est la RENVOYER en tir
      // doré — le geste d'adresse que le banc joue comme un vrai joueur.
      const orbP = liveOrbes(); // pool fixe — scan sans allocation
      let orbX = null, orbY = -1;
      for (let i = 0; i < orbP.length; i++) {
        const o = orbP[i];
        if (!o.live || o.vy <= 0) continue;                      // qui DESCEND
        if (o.y < ship.y - 320 || o.y > ship.y - 40) continue;   // la bande utile
        if (o.y > orbY) { orbY = o.y; orbX = o.x; }              // la plus BASSE
      }
      // X28 FLIPPER — L'ORBE GÉANTE passe DEVANT : descend-elle ? le BOT se
      // place dessous pour LA RATTRAPer (+2 s de vie, +10 % de dégâts).
      if (raidOn && ultiKind === 'ricochet' && ultVY > 0) orbX = Math.max(40, Math.min(W - 40, ultBX));
      const b = swarm.boss;
      if (orbX !== null) { bx = orbX; bty = ship.y - 120; } // sous l'orbe : l'arc l'attrape
      else if (b && !b.dead) {
        // X26 — LES SOUS-CIBLES SONT PRIORITAIRES POUR LE BANC : les pylônes
        // du TISSERAND (ancrés LOIN du corps — le banc sous le boss ne les
        // croisait JAMAIS : 4 × 5 % de vie gaspillées) puis les PIÈCES du
        // bouclier (tant qu'un BOUCLIER tient, le cœur ne mord qu'à 40 %). Le
        // pilote casse d'abord l'ancre la plus basse, comme un joueur qui apprend
        // le gimmick (même école que les plaies cautérisées de l'Hydre, X16m).
        // X26 C4 : il ne vise PAS les ouvertures — l'ultime part dès la jauge
        // pleine (le double clic plus haut), quel que soit l'état du boss.
        let tg = null;
        for (let pi = 0; pi < b.pylons.length; pi++) { const p = b.pylons[pi]; if (p && p.live) { tg = p; break; } }
        if (!tg) for (let gi = 0; gi < b.pieces.length; gi++) { const pc = b.pieces[gi]; if (pc && pc.hp > 0) tg = pc; }
        if (tg) { bx = tg.x; bty = tg.y; }
        else {
          // X11a : le PILOTE vise là où le boss MORD — l'Éclipse le dit par son
          // propre aimOff (le disque CLAIR), l'Hydre par sa tête la plus basse.
          bx = b.x + (b.aimOff ?? 0); // sous le boss : son cœur est la reward de celui qui vise
          bty = b.y;
        }
      } else {
        let by = -1;
        let be = null;
        let bcol = null; // X7c : le COLOSSE PRIME — c'est LA menace du joueur
        for (let i = 0; i < swarm.enemies.length; i++) {
          const e = swarm.enemies[i];
          if (e.dead || e.y > ship.y - 30) continue; // au-dessus de la coque
          if (!bcol && e.t.behavior === 'colosse') bcol = e;
          if (e.y > by) { by = e.y; be = e; } // le plus BAS d'abord
        }
        const tgt = bcol ?? be; // X7c : le mini-boss est visé comme un boss
        if (tgt) {
          bx = tgt.x;
          bty = tgt.y;
          // X5a : le COLOSSE se casse aux CANONS d'abord (corps à ×0,5 tant
          // qu'ils vivent) — le banc MIRE COMME UN JOUEUR : il vise un canon
          // VIVANT du mini-boss au lieu d'empiler le plomb sur le corps.
          if (tgt.c1 && tgt.c2) {
            const off = tgt.t.w * COLOSSE_CANNON_X;
            if (tgt.c1.hp > 0) bx = tgt.x - off;
            else if (tgt.c2.hp > 0) bx = tgt.x + off;
          }
        }
      }
      // X9a-bis : plus de TIR DANS LE VIDE — s'il ne reste QUE des ennemis
      // hors de portée (SENTINELLE postée en haut, COMÈTE hors écran…), le
      // pilote se place SOUS le plus PROCHE horizontalement : il finit toujours
      // par mordre (et la descente forcée des muets referme la vague).
      if (bx === null) {
        let bd = Infinity;
        for (let i = 0; i < swarm.enemies.length; i++) {
          const e = swarm.enemies[i];
          if (e.dead) continue; // tout ennemi VIVANT compte — boss compris
          const d = Math.abs(e.x - ship.x); // le plus PROCHE horizontalement
          if (d < bd) { bd = d; bx = e.x; bty = e.y; }
        }
      }
      // T-bis : le banc ANTCIPE — il vise là où la cible SERA à l'arrivée du
      // plomb (temps de vol = distance / 540 px/s). Sans anticipation, le
      // balayage filait sous les tirs : on mesurait la nullité du bot, pas
      // celle d'un joueur qui MET DU TEMPS À VISER. Vitesse lissée (0,25).
      // T-bis : le banc ANTCIPE — il vise là où la cible SERA à l'arrivée du
      // plomb (temps de vol = distance / 540 px/s). V1 : pour le BOSS la
      // prévision est SINUSOÏDALE (forme close d'un oscillateur à ω = SWEEP_W)
      // — le lead linéaire voleait large au virage (vol ≈ quart de période).
      // Pour les ennemis (lents, proches) : lead linéaire suffit. Vitesse
      // lissée (0,35), clamp ±460 px.
      let aimW = 0; // ω de l'oscillation visée (0 = lead linéaire)
      if (bx !== null) {
        const b = swarm.boss;
        aimW = BENCH_AIM && b && !b.dead ? (SWEEP_W[b.kind] ?? 0) : 0;
        if (aimLastX !== null && dt > 0.001) {
          aimVel += ((bx - aimLastX) / dt - aimVel) * 0.35;
        }
        aimLastX = bx;
        const flight = Math.max(0, (ship.y - bty)) / BULLET_SPEED;
        let lead;
        if (aimW > 0.01) {
          // x(t+τ) = C + (x−C)·cos(ωτ) + (v/ω)·sin(ωτ), C = centre de l'arène.
          const a = aimW * flight;
          lead = (bx - W / 2) * (Math.cos(a) - 1) + (aimVel / aimW) * Math.sin(a);
        } else {
          lead = aimVel * flight;
        }
        bx += Math.max(-460, Math.min(460, lead)); // anticipation bornée
        // X9a : LA SALVE PAIRE EST CORRIGÉE côté joueur (tout éventail porte un
        // tir à 0° — player.js) : le banc visait décalé pour rattraper un tir
        // central MORT (X7d). La compensation MEURT — le banc vise AU CENTRE,
        // et son plomb de 0° tombe SUR la cible.
      }
    } else {
      let bd = Infinity;
      for (let i = 0; i < swarm.enemies.length; i++) {
        const e = swarm.enemies[i];
        if (e.dead || e.y > ship.y - 30) continue; // seuls les ennemis AU-DESSUS comptent
        const d = (e.x - ship.x) * (e.x - ship.x) + (e.y - ship.y) * (e.y - ship.y);
        if (d < bd) { bd = d; bx = e.x; } // la menace la plus proche : on l'aligne
      }
    }
    pointer.x = BENCH_IDLE ? W / 2 : (bx ?? (W / 2 + Math.sin(benchT * 1.35) * (W / 2 - 60))); // X16g `idle` : IMMOBILE au centre — sinon : sinusoïde
    // X14a1 — le pilote RESTE bas : la bande d'OR est MORTE, il n'y a plus
    // de montée « ×2 ● » à aller chercher. H − 70 : la bande de vol du joueur.
    pointer.y = H - 70;
    // X21 — L'ESQUIVE MINIMALE DU PILOTE : le bot ne prend plus tout en pleine
    // face. Il s'écarte du tir ennemi le PLUS PROCHE qui ARRIVE dans sa colonne
    // (± 78 px, ≤ 270 px au-dessus de la coque) — un pas sur le côté, jamais
    // une teleportation. (S2 : l'ÉLAN est mort — le geste reste, il fait vivant.)
    if (!BENCH_IDLE && state === 'playing') {
      let thr = null;
      for (let i = 0; i < ebullets.length; i++) {
        const b = ebullets[i];
        if (!(b.vy > 30) || b.y > ship.y - 24 || ship.y - b.y > 270) continue;
        if (Math.abs(b.x - pointer.x) > 78) continue; // hors de la colonne
        if (!thr || b.y > thr.y) thr = b;             // le plus PROCHE de la coque
      }
      if (thr) pointer.x = Math.max(40, Math.min(W - 40, thr.x + (thr.x >= pointer.x ? -96 : 96)));
    }
    // S2 — LE BOT DES BANC APPELLE L'ULTIME dès que la jauge est pleine : TOUS
    // les bancs (le geste du DOUBLE CLIC → callRaid), pas seulement &aim ; la
    // SURCHARGE qui s'auto-déclenchait ici est MORTE. Boss et écrans chargés
    // D'ABORD — sinon toujours (les gardes de callRaid évitent le doublon).
    if (!BENCH_IDLE && raidCharge >= 1 && !raidOn && raidPend <= 0) dblAll();
    pointer.active = true; // T-bis : LE pointeur autopilote compte — sinon le
                           // vaisseau reste figé au centre et rate tout (bug T)
    pointer.fly = BENCH_AIM; // X9a-bis : vol vers la cible à la VITESSE NORMALE
                             // du vaisseau (comme un joueur au clavier) — fini
                             // le lissage qui « téléportait » la coque.
    // X14a1 : LE PILOTE SIMULE LA GÂCHETTE — un vrai joueur ne tire QUE sous
    // le bouton ENFONCÉ. X14a2 : pilotGun CYCLE la gâchette pour les vaisseaux
    // au BORD (leur geste VIT du relâchement). Plus d'esquive à simuler
    // (X13b morte) : les signatures MORDENT le banc comme n'importe quel joueur.
    pilotGun(wdt);
    // X14d — LE STAND : le pilote VISE LA CIBLE (pas l'horizon) — la ruée du
    // Bélier part VERS les mannequins, la CIBLE du Traqueur se pose dessus.
    // Le vaisseau, lui, est FIGÉ plus bas (standTick) : seule la visée bouge.
    if (BENCH_STAND && STAND_PIN && state === 'playing') {
      pointer.x = W / 2;
      pointer.y = STAND_Y - (STAND_CIBLE === 'single' ? 300 : 285);
    }
  }

  // X14a2 — LES BORDS DU CLIC GAUCHE : l'appui et le relâchement sont DÉRIVÉS
  // une fois par frame de la gâchette (les gestionnaires d'événements ne font
  // que tenir/lâcher fireHeld), puis CONSUMÉS par shipGestures — le geste du
  // VAISSEAU EN COURS, data-driven (table). Zéro allocation.
  firePressE = fireHeld && !prevFireHeld;
  fireRelE = !fireHeld && prevFireHeld;
  prevFireHeld = fireHeld;
  if (state === 'playing') shipGestures();

  ship.update(wdt, BENCH ? { keys: NOKEYS, pointer } : { keys, pointer });
  if (grazeLblT > 0) grazeLblT -= wdt; // F1 : le label « JUSTESSE » se relâche (1/s max)
  // C2 — les horloges EFFET de la frame : GALVANISÉ (5 s) et les TRAITES d'effet.
  if (galvT > 0) { galvT -= wdt; if (galvT <= 0) { galvT = 0; galvStk = 0; } }
  for (let i = 0; i < FXL_N; i++) if (fxLines[i].t > 0) fxLines[i].t -= wdt;
  // C2 JUGEMENT DE FER : le drapeau du ROUGEAI (player.draw le lit) — posé ICI,
  // une fois par frame, là où cardStats et le surrégime sont sous la main.
  ship.judgeGlow = !!(cardStats.flJudge && ship.surge >= 0.98);
  // C2 PROPULSION : LA TRAÎNÉE — une étincelle derrière le vaisseau EN MOUVEMENT
  // (pool de particules recyclé — zéro allocation ; le seuil la coupe à l'arrêt).
  if (cardStats.propP && lastShipPX >= 0) {
    const pvx = ship.x - lastShipPX, pvy = ship.y - lastShipPY;
    if (pvx * pvx + pvy * pvy > 1.2) {
      const tp = particles.pool.pop() ?? {};
      tp.x = ship.x - pvx * 3; tp.y = ship.y - pvy * 3 + 6; // DERRIÈRE la coque
      tp.vx = -pvx * 8 + (Math.random() - 0.5) * 14; tp.vy = -pvy * 8 + (Math.random() - 0.5) * 14;
      tp.size = 1.4 + Math.random() * 1.6; tp.life = 0.32; tp.max = 0.32;
      tp.color = PATRONS.hex.couleur; // la couleur VITESSE du patron de PROPULSION
      particles.items.push(tp);
    }
  }
  lastShipPX = ship.x; lastShipPY = ship.y;
  // ——— ARB6 : les deux spécialités qui VIVENT du mouvement —————
  if (runSpe === 'flipper' && ship.gun === 'bille') flipBallEnsure(wdt); // ARB6b FLIPPER : LA bille est GARANTIE — jamais née, morte ou recyclée par le POOL, flipBallEnsure la fait RE_naître (1 s de deuil) au-dessus du vaisseau
  if (runSpe === 'pilote-fantome') {      // PILOTE FANTÔME : l'ANNEAU échantillonne la course…
    ghHead = (ghHead + 1) % GH_N; if (ghN < GH_N) ghN++;
    ghX[ghHead] = ship.x; ghY[ghHead] = ship.y; ghT[ghHead] = runClock;
    ship.gfab = 0;                        // …le double lit L'ÉCHANTILLON VIEILLEMENT de 1 s — sinon RIEN (run < 1 s)
    for (let k = 1; k <= ghN; k++) {
      const gi = (ghHead - k + GH_N * 2) % GH_N;
      if (runClock - ghT[gi] >= 1) { ship.ghx = ghX[gi]; ship.ghy = ghY[gi]; ship.gfab = 1; break; }
    }
  } else if (ship.gfab) { ship.gfab = 0; } // …et il s'EFFACE dès que la spécialité change de run
  bomTick(wdt); // X16g : l'artillerie anti-immobilité (temps MONDE — le hitstop la retient)

  // X14d — LE STAND DE TIR : vaisseau FIGÉ au centre-bas (sa RUÉE vit son vol —
  // le pin cède tant qu'elle court), mannequins REPOSÉS sur leur place (ruée,
  // RECUL et poussées ne déplacent pas la mesure) et CHRONOMÈTRE : rodage
  // STAND_WARM hors mesure, puis STAND_S secondes COMPTÉES — le DPS = dégâts
  // infligés / fenêtre. Un seul résultat, publié une fois (window.__standResult).
  if (BENCH_STAND && state === 'playing') {
    if (STAND_PIN) ship.x = W / 2;
    if (!ship.dash.on) ship.y = STAND_Y;
    for (let i = 0; i < swarm.enemies.length; i++) {
      const e = swarm.enemies[i];
      if (!e.dead && e.px !== undefined) { e.x = e.px; e.y = e.py; e.baseX = e.px; }
    }
    if (standTd0 < 0) { if (benchT >= STAND_WARM) standTd0 = totalDamage(); }
    else if (!standRes && benchT >= STAND_WARM + STAND_S) {
      standRes = { ship: BENCH_SHIP ?? 'fleche', build: STAND_BUILD, cible: STAND_CIBLE,
        dps: +((totalDamage() - standTd0) / STAND_S).toFixed(2), done: true };
      window.__standResult = standRes; // lu par tools/stand.cjs — UNE FOIS par run
      console.log(`STAND ${standRes.ship} ${standRes.build} ${standRes.cible} → DPS ${standRes.dps}`);
    }
  }

  // X14a1 — LE TIR N'EST PLUS AUTOMATIQUE : il ne vit QUE sous le bouton
  // ENFONCÉ (clic GAUCHE maintenu · Espace au clavier · doigt posé — fireHeld).
  // Le banc pose fireHeld = true plus haut : son pilote tire EN PERMANENT.
  // ACHARNEMENT (X4b) et les sondes lisent toujours `firing`.
  const firing = NSHOT ? false : ((state === 'playing' && fireHeld) || BENCH); // X4b : ACHARNEMENT LIT ça · X16c NSHOT : le banc SANS TIR
  if (firing) {
    // ARB6 SILENCE RADIO (TRAQUEUR) : EN MOUVEMENT le canon SE TAIT ; IMMOBILE
    // il CHARGE un missile lourd — jusqu'à ×6 dégâts en 2 s (srChg mord dmgAct,
    // lu par shoot()). Le label « MISSILE LOURD » dit la charge pleine.
    let srSkip = false;
    if (runSpe === 'silence-radio' && ship.gun === 'missile') {
      if (Math.abs(ship.pvx) + Math.abs(ship.pvy) > 40) { srChg = 0; srLatch = 0; ship.dmgAct = 1; srSkip = true; }
      else {
        srChg = Math.min(1, srChg + wdt / 2);
        ship.dmgAct = 1 + 5 * srChg; // ×1 → ×6 en 2 s immobile
        if (srChg >= 1 && !srLatch) {
          srLatch = 1; // le retour visuel : label + gerbe à la proue (UNE fois)
          spawnPickLabel('MISSILE LOURD ×6', PATRONS.tri.couleur, ship.x, ship.y - 58);
          particles.burst(ship.x, ship.y - 24, PATRONS.tri.couleur, 6);
        }
      }
    } else if (ship.dmgAct !== 1) ship.dmgAct = 1; // …et le canon reprend SA loi
    ship.aimTx = pointer.x;              // ARB7 MORTIER : le CURSEUR du tir — l'obus
    ship.aimTy = pointer.y;              // vole en cloche VERS ICI (player.js le lit)
    const shots = srSkip ? [] : ship.shoot(); // 1 tir… ou 15 avec TRIPLE lv5 (R3a)
    if (ship.fxSpread > 0) for (const sb of shots) { // BAL-B DÉSORIENTÉ : chaque tir part avec une déviation ALÉATOIRE de ±`fxSpread` (18° — radians)
      const da = (Math.random() * 2 - 1) * ship.fxSpread;
      const cs = Math.cos(da), sn = Math.sin(da);
      const sbvx = (sb.vx || 0) * cs - (sb.vy || 0) * sn;
      sb.vy = (sb.vx || 0) * sn + (sb.vy || 0) * cs;
      sb.vx = sbvx;
    }
    // C1 VOLÉE (fl-volee, FLÈCHE) : une salve sur E part en ÉVENTAIL DE TROIS —
    // les ailes rejoignent la salve au POIDS des côtés (école sideW, comme
    // ESSAIMD). C1 POINTE DE DIAMANT (fl-diamant) : au plafond du surrégime,
    // chaque plomb PERCE N ennemis de PLUS (la percée se lit AU TIR).
    const volE = ship.gun === 'salve' ? (cardStats.flVoleeE | 0) : 0;
    if (volE > 0 && shots.length > 0 && ++voleeShotN % volE === 0) {
      // C2 VOLÉE : l'éventail passe à CINQ — deux AILES par côté (±16° et ±29°)
      // plus la salve centrale. Le POOL a réservé : zéro allocation.
      for (const sgn of [-1, 1]) {
        for (const aw of [0.28, 0.5]) { // ±16° et ±29° — l'AILE de la VOLÉE
          const a = sgn * aw;
          const b = makeBullet(ship.x + Math.sin(a) * 9, ship.y - 20,
            -BULLET_SPEED * Math.cos(a), ship.bulletColor);
          b.vx = Math.sin(a) * BULLET_SPEED;
          b.dmg = shots[0].dmg * ship.sideW; // au POIDS des côtés — la rule X1
          b.pierceNu = true;                 // comme la salve : les NUÉEs se fendent
          shots.push(b);                     // le POOL a réservé — zéro allocation
        }
      }
    }
    if (ship.gun === 'salve' && ship.surge >= 1) {
      const diam = cardStats.flDiamant | 0;
      if (diam > 0) for (const b of shots) b.pierce = (b.pierce | 0) + diam;
    }
    // ——— PW2 : LA DÉFERLANTE PERCE — chaque plomb transperce +2 ennemis DE
    // PLUS (s'AJOUTE au PERCE des cartes et à POINTE DE DIAMANT : b.pierce est
    // lu par la collision ; le pool a déjà réservé — zéro allocation).
    if (dflT > 0 && shots.length) for (const b of shots) b.pierce = (b.pierce | 0) + 2;
    // ARB3 TIR PERÇANT (Précision III) : chaque 5ᵉ SALVE TRAVERSE TOUT — la
    // gerbe blanche à la proue dit QUELLE salve est celle-là (le pool réserve).
    if (treeFx.k_perce5 && ship.gun === 'salve' && shots.length && ++perce5N % 5 === 0) {
      for (const b of shots) b.pierce = Math.max(b.pierce | 0, 9); // elle traverse la horde
      particles.burst(ship.x, ship.y - 24, '#ffffff', 6);
    }
    // ARB3 SALVE PROGRAMMÉE (Verrouillage III) : maintenir l'appui CHARGE une
    // volée de 8 missiles sur la CIBLE marquée (toutes les 2,5 s — pools makeBullet
    // et trimHoming : zéro allocation). La charge se paie EN continu.
    if (treeFx.k_salve8 && ship.gun === 'missile' && (vol8T += wdt) >= 2.5) {
      vol8T = 0;
      const tgt8 = ship.marked && !ship.marked.dead ? ship.marked : nearestEnemy(ship.x, ship.y);
      const d8 = ship.shotBaseDmg() * 0.8; // la volée mord un PEU moins fort
      for (let k = 0; k < 8; k++) {
        const b8 = makeBullet(ship.x + (k - 3.5) * 14, ship.y - 14,
          -BULLET_SPEED * 0.52, PATRONS.tri.couleur, d8);
        b8.w = 6; b8.h = 14;               // la clé des missiles — DÉJÀ CUITA
        b8.homing = true; b8.tgt = tgt8;   // TOUTES sur la cible marquée
        b8.hold = true;                    // L2 : SALVE PROGRAMMÉE — cible FIXE (jamais de « plus proche du projectile »)
        b8.life = ship.mfx.missileLife ?? 2.5;
        b8.pierceNu = true;
        bullets.push(b8); trimHoming();    // le pool a déjà réservé — zéro allocation
      }
      spawnPickLabel('SALVE !', PATRONS.tri.couleur, ship.x, ship.y - 58);
    }
    // ——— G2 L'ÉCHO CARTE MARCHE ENFIN : `cardStats.echoC` (carte ÉCHO) EST LU
    // À CHAQUE tir du joueur — avec sa probabilité, un plomb part EN DOUBLE : le
    // JUMEAU (mêmes dégâts, +7 px de côté, couleur claire + halo) brille à côté
    // de son jumeau. FEU NOURRI (duo) : les jumeaux font écho À LEUR TOUR. Les
    // jumeaux REJOIGNENT la salve : stampRicochet + push plus bas, comme tout.
    if ((cardStats.echoC ?? 0) > 0 && shots.length) for (const s of shots.slice()) echoPair(s, 1, shots);
    if (shots.length) { play(SHOT_BY_PATRON[dominantPatron] ?? 'shoot'); lastShotDmg = shots[0].dmg; shotRateN += shots.length; shotFired = true; } // X7d : sonde · X10e : la SIGNATURE de tir du patron dominant
    // ——— PW1 §1 : LES TIRS GROSSISSENT AVEC LA PUISSANCE — ×1 au palier I
    // jusqu'à ×1,6 au palier V (+ une PETITE TRAÎNÉE — dessinée par projectiles.js).
    // La clé de sprite « couleur|w|h » est CUITA par palier : le pool et les
    // caches n'allouent RIEN de plus (5 paliers = 5 variantes par couleur).
    const pwGrow = 1 + (ship.palier | 0) * 0.15;
    if (pwGrow > 1 && shots.length) for (const b of shots) {
      if (b.tag === 'flipper') continue; // LA BILLE du Flipper a SA loi (30 px)
      b.w = Math.round(b.w * pwGrow);
      b.h = Math.round(b.h * pwGrow);
      b.trail = 1;
    }
    for (const b of shots) { stampRicochet(b); bullets.push(b); } // X28 — TOUT REBONDIT (Ricochet)
    // ARB6 PILOTE FANTÔME : LE DOUBLE tire AVEC nous — 50 % des dégâts, depuis
    // SA position rejouée (ship.ghx/ghy — l'anneau vit plus haut, après ship.update).
    if (runSpe === 'pilote-fantome' && ship.gfab && shots.length) {
      const ghb = makeBullet(ship.ghx, ship.ghy - 20, -BULLET_SPEED * 0.94, '#cfd9ff', shots[0].dmg * 0.5);
      ghb.pierceNu = true; // comme la salve : les NUÉEs se fendent
      bullets.push(ghb);   // le POOL a réservé — zéro allocation
    }
    // ARB7 MÈRE-PORTEUSE (spécialité PORTE-ESSAIM) : LE GROS DRONE COPIE le tir
    // À 100 % — chaque plomb de la salve repart DE SA position (même vitesse,
    // même poids, même rebond : le double exact). Le POOL a réservé — zéro allocation.
    if (runSpe === 'mere-porteuse' && shots.length) {
      const d0 = ship.drones[0];         // LE seul drone de la spécialité (droneCount → 1)
      if (d0) for (const s of shots) {
        const vyS = s.vy || -BULLET_SPEED * 0.9; // à défaut : vers le HAUT comme la salve
        const mb = makeBullet(d0.x, d0.y - 14, vyS, ship.gunCol, s.dmg);
        mb.vx = s.vx || 0; mb.vy = vyS;
        if (s.w) { mb.w = s.w; mb.h = s.h; } // le MÊME plomb — même sprite cuit
        stampRicochet(mb);                    // X28 : le plomb COPIÉ rebondit comme l'original
        mb.pierceNu = true;
        bullets.push(mb); trimHoming();
      }
    }
    // ——— SAUT2b VAISSEAU JUMEAU : le DOUBLE en miroir (x' = W − x) tire LES MÊMES
    // SALVES AU MOMÊME INSTANT — vol miroir (vx renversé), MÊMES dégâts, même
    // sprite cuit. Le POOL a réservé : zéro allocation. Il ne prend PAS de coups
    // (double VISUEL — sa dessine plus bas, à alpha ≤ 0,5).
    if (singuP('jumeau') && shots.length) for (const s of shots) {
      const jvy = s.vy || -BULLET_SPEED * 0.9; // à défaut : vers le HAUT comme la salve
      const jb = makeBullet(W - s.x, s.y, jvy, s.color, s.dmg);
      jb.vx = -(s.vx || 0); jb.vy = jvy;       // le vol EN MIROIR
      if (s.w) { jb.w = s.w; jb.h = s.h; }     // le MÊME plomb — même sprite cuit
      if (s.trail) jb.trail = 1;
      jb.homing = s.homing; jb.tgt = s.tgt; jb.life = s.life; // les guidés suivent LA MÊME proie
      jb.pierceNu = s.pierceNu;
      stampRicochet(jb);                       // X28 : le plomb COPIÉ rebondit comme l'original
      bullets.push(jb); trimHoming();
    }
    // ——— SAUT2b ÉCHO TEMPOREL : la salve est ENFILÉE pour son REPASSE — rejouée
    // 0,3 s plus tard DEPUIS LA MÊME POSITION (slots pré-alloués : zéro alloc).
    if (singuP('echo') && shots.length) for (const s of shots) {
      const r = ECHO_RING[(echoRingI = (echoRingI + 1) % ECHO_RING.length)];
      r.t = SINGU_ECHO_D; r.x = s.x; r.y = s.y;
      r.vx = s.vx || 0; r.vy = s.vy || -BULLET_SPEED * 0.9;
      r.dmg = s.dmg; r.color = s.color || '#aefcf6';
      r.w = s.w || 6; r.h = s.h || 14;
    }
    if (ship.gun === 'missile') trimHoming(); // X14a2 : les missiles REJOINDENT le plafond des guidés
    for (let i = 0; i < BUS.shot.length; i++) BUS.shot[i](shots.length); // cartes qui écoutent LE TIR
  } else if (treeFx.k_salve8 && vol8T > 0) {
    // ARB3 SALVE PROGRAMMÉE : relâcher l'appui DÉCHARGE la volée (la charge se
    // refait EN continu — maintenir, c'est charger).
    vol8T = Math.max(0, vol8T - wdt * 2);
  }

  // Mise à jour des tirs : AUCUN retrait ici — un tir mort/libéré/transféré
  // n'est retiré que par la compaction unique de fin d'update (compactBullets).
  // Les boucles de collision peuvent ainsi marquer sans jamais décaler le
  // tableau sous leurs pieds.
  blastFrameN = 0; // X16c : le budget d'explosions de l'IMAGE repart NU (BLAST_FRAME_CAP)
  ship.obusN = 0; // X14a3 : le compteur D'OBUS EN VOL repart NU chaque frame…
  for (let i = 0; i < bullets.length; i++) {
    const b = bullets[i];
    if (b.tag === 'arc') { // X16d ÉCLAIRS : l'ARC est CONSOMMÉ sur place — il
      zapHop(b.x, b.y, b.dmg * ECL_K * (ship.evoBoost ?? 1) * impactF(), ECL_JUMPS, ECL_W); // SAUTE d'ennemi en ennemi · X16i : la loi commune
      freeBullet(b);       // (la PARADE du RICOCHET reste : c'est un autre geste)
      continue;
    }
    if (b.tag === 'obus' && !b.dead) ship.obusN++; // …les gemmes de la coque
                                                   // du DÉMOLISSEUR le lisent
    if (b.tag === 'flipper') { flipBallTick(b, wdt); continue; } // ARB6 FLIPPER : la bille PERMANENTE a SON propre tick (4 bords, ennemis, RENVOIS)
    if (b.homing && HOMO_OFF) steerHoming(b, wdt); // &nolife : la mesure de l'AVANT
    else if (b.homing) {
      // X13f — L'ÉTOILE CHERCHEUSE A UNE DURÉE DE VIE : steerHoming la
      // réoriente sans cesse (6 rad/s) ; sans horloge elle ORBITAIT la menace
      // indéfiniment (« j'ai l'impression qu'elles ne partent jamais »). À
      // HOMO_FADE de la fin : le fondu d'adieu (une étincelle) — puis le POOL.
      b.life -= wdt;
      // ARB6 NID DE FRELONS : le missile NE S'ARRÊTE QU'À LA MORT DE SA CIBLE.
      if (b.nid && b.tgt && b.tgt.dead) { freeBullet(b); continue; }
      if (b.dying > 0) {
        b.dying -= wdt;
        if (b.dying <= 0) freeBullet(b); // éteinte : la compaction la recyclera
      } else if (treeFx.k_retour && b.life <= HOMO_FADE && !b.retN) {
        // ARB3 RETOUR À LA BASE (Autonomie III) : le missile qui RATE revient à
        // la coque ; arrivé, il REPART sur la menace la plus proche (UNE seule
        // fois — le 2ᵉ ratage l'éteint comme avant).
        b.retN = 1;
        const dxR = ship.x - b.x, dyR = ship.y - b.y;
        const ddR = Math.hypot(dxR, dyR) || 1;
        const spR = BULLET_SPEED * 0.52; // SA vitesse de croisière
        if (ddR < 34) {                  // ARRIVÉ : il REPART vers le HAUT
          b.retN = 2;
          b.life = ship.mfx.missileLife ?? 2.5; // une vie FRAÎCHE pour la route
          b.tgt = nearestEnemy(ship.x, ship.y);
          b.vx = 0; b.vy = -spR;
          particles.burst(b.x, b.y, PATRONS.tri.couleur, 3); // son rallumage SE VOIT
        } else {                         // EN RETOUR : cap sur la coque
          b.vx = (dxR / ddR) * spR; b.vy = (dyR / ddR) * spR;
        }
      } else if (b.life <= HOMO_FADE) {
        b.dying = HOMO_FADE;
        particles.burst(b.x, b.y, PATRONS.spi.couleur, 3); // la petite étincelle
      } else {
        steerHoming(b, wdt); // bonus MISSILE : trajectoire guidée
      }
    }
    // ARB7 MORTIER (spécialité DÉMOLISSEUR) : l'obus POSÉ au tir VOLÉ EN CLOCHE
    // vers le point visé (b.tx/b.ty) — l'ARRIVÉE EST la pleine détonation.
    if (b.tag === 'obus' && b.lob && !b.dead) { mortierStep(b, wdt); continue; }
    b.update(wdt);
    // X14a2 RICOCHET : la bille REBONDIT sur les BORDS LATÉRAUX (le haut
    // reste une sortie — l'ennemi d'en haut paie). Chaque rebond MORD sa
    // réserve (b.wb) — comme les rebonds d'ennemi, elle s'éteint au bout.
    if (b.wb > 0 && !b.pooled) {
      const r = b.w * 0.5 + 1;
      if ((b.x < r && b.vx < 0) || (b.x > W - r && b.vx > 0)) {
        b.vx = -b.vx;
        b.wb--;
        particles.burst(b.x, b.y, PATRONS.cer.couleur, 2); // l'étincelle du CERCLE
        // C1 BORD AIMANTÉ (ri-bord) : la bille qui REBOND sur un BORD mord
        // PLUS — +10/20/30 % par rebond, cumul plafonné à 3 (b.bordN).
        if (cardStats.riBord && b.tag === 'bille' && b.bordN < 3) {
          b.bordN++;
          b.dmg *= 1 + cardStats.riBord;
        }
        // ARB4 BILLARD (rebonds III) : chaque rebond de BORD GROSSE la morsure
        // de +20 % (l'autre moitié des rebonds — ENNEMI — vit plus bas).
        if (treeFx.k_billard && b.tag === 'bille') b.dmg *= 1.2;
        // ARB4 BANDE ÉLASTIQUE (bandes III) : chaque bille qui touche un bord
        // GROSSIT — ×1,25 par rebond, plafond ×3 (la lisibilité tient).
        if (treeFx.k_elastique && b.tag === 'bille' && b.w < 18) {
          b.w = Math.min(18, b.w * 1.25);
          b.h *= 1.25;
        }
        if (b.ice && b.rich + b.wb <= 0) { iceBreak(b); freeBullet(b); } // X16d GLACE : au DERNIER rebond, la bille SE BRISE en 3 éclats
      }
    }
    // ARB6 RÉTRO-FUSÉE / PACHINKO : le tir qui TOMBE rebondit sur le BAS de
    // l'aire (b.bot) — l'étincelle dit le rebond, puis il passe et s'éteint.
    if (b.bot > 0 && !b.pooled && b.vy > 0) {
      const rb = b.h * 0.5 + 1;
      if (b.y > H - rb) {
        b.vy = -b.vy;
        b.bot--;
        particles.burst(b.x, H - rb, b.color ?? '#aefcf6', 2); // le rebond SE VOIT
      }
    }
    // ARB4 AIMANT (billes III) : la bille qui A ÉPUISÉ ses rebonds (« fin de
    // course ») DEMI-TOUR et REVIENT vers la coque — trajectoire recourbée,
    // RIEN ne naît (zéro allocation). L'ATTRAPER recharge 5 % de jauge.
    if (b.tag === 'bille' && b.mag && !b.pooled && !b.dead) {
      if (!b.mgoing && b.rich + b.wb <= 0) b.mgoing = 1; // FIN DE COURSE : demi-tour
      if (b.mgoing) {
        const dxm = ship.x - b.x, dym = (ship.y - 18) - b.y;
        const dm2 = dxm * dxm + dym * dym;
        if (dm2 < 900) {                    // ATTRAPÉE (< 30 px) : +5 % de jauge
          raidCharge = Math.min(1, raidCharge + 0.05 * ultFF());
          particles.burst(b.x, b.y, PATRONS.cer.couleur, 4); // l'étincelle du rattrapage
          freeBullet(b);                    // recyclée par la compaction
        } else {
          const dm = Math.sqrt(dm2) || 1;
          const spm = Math.hypot(b.vx, b.vy) || BULLET_SPEED;
          const kM = Math.min(1, 5 * wdt);  // la courbure VERSTE la coque — douce
          b.vx += ((dxm / dm) * spm - b.vx) * kM;
          b.vy += ((dym / dm) * spm - b.vy) * kM;
        }
      }
    }
    // ARB4 EFFET RÉTRO (contrôle III) : le clic MAINTENU COURBE les billes vers
    // le curseur — la vitesse tourne jusqu'à 2,6 rad/s (la courbe SE VOIT).
    if (treeFx.k_retro && fireHeld && b.tag === 'bille' && !b.pooled && !b.dead) {
      const txp = (pointer.x ?? ship.x) - b.x, typ = (pointer.y ?? ship.y - 120) - b.y;
      if (txp * txp + typ * typ > 400) {    // loin du curseur : il faut un cap
        const cur = Math.atan2(b.vy, b.vx);
        let dif = Math.atan2(typ, txp) - cur;
        while (dif > Math.PI) dif -= 2 * Math.PI;
        while (dif < -Math.PI) dif += 2 * Math.PI;
        const mxr = 2.6 * wdt;              // le PAS DE COURBURE de la frame
        if (dif > mxr) dif = mxr; else if (dif < -mxr) dif = -mxr;
        const spdC = Math.hypot(b.vx, b.vy);
        const na = cur + dif;
        b.vx = Math.cos(na) * spdC; b.vy = Math.sin(na) * spdC;
        if ((retroT -= wdt) <= 0) {         // L'INDICE VISUEL : une étincelle toutes
          retroT = 0.2;                     // les 5 par seconde — pas une pluie
          particles.burst(b.x, b.y, PATRONS.cer.couleur, 1);
        }
      }
    }
    if (b.pulse && !b.pooled) { // DÉMOLISSEUR : l'obus PULSE EN VOL — il ALTERNE
      b.pt += wdt;              // ses DEUX sprites CUITs (9×18 ↔ 12×24) ; le
      if (b.pt >= 0.18) {       // PULSE SE LIT (~5,5 Hz) — zéro path par frame
        b.pt = 0;
        if (b.w === 9) { b.w = 12; b.h = 24; } else { b.w = 9; b.h = 18; }
      }
    }
    // C1 OBUS GRAVITIQUES (de-gravite) : l'obus ATTIRE les ennemis dans son
    // champ (40-80 px) AVANT d'exploser — la horde SE RASSEMBLE sous l'onde.
    if (b.tag === 'obus' && !b.dead && cardStats.deGrav) {
      const gR = cardStats.deGrav, gR2 = gR * gR;
      const pull = Math.min(0.14, 2.6 * wdt); // doux : le vol RESTE lisible
      for (const e of swarm.enemies) {
        if (e.dead || e.isBoss || !e.solid()) continue; // le BOSS ne se colle pas
        const gx = b.x - e.x, gy = b.y - e.y;
        const gd2 = gx * gx + gy * gy;
        if (gd2 > gR2 || gd2 < 4) continue; // au contact : déjà PRISE
        e.x += gx * pull; e.y += gy * pull; // vers l'obus — sans le soulever
      }
    }
  }

  // ARB4 CARAMBOLAGE (choc III) : deux BILLES qui se TOUCHENT EXPLOSENT — la
  // zone mord autour du point de contact (G.blastAt : onde + éclats + son),
  // puis les deux账单 retournent au POOL. Double boucle d'INDEX sur le pool
  // EXISTANT : zéro allocation — et le tag 'bille' filtre tout le reste des tirs.
  if (treeFx.k_cara && bullets.length > 1) {
    const nCar = bullets.length;
    for (let i = 0; i < nCar; i++) {
      const b1 = bullets[i];
      if (b1.tag !== 'bille' || b1.dead || b1.pooled) continue;
      for (let j = i + 1; j < nCar; j++) {
        const b2 = bullets[j];
        if (b2.tag !== 'bille' || b2.dead || b2.pooled) continue;
        const dxc = b1.x - b2.x, dyc = b1.y - b2.y;
        const crC = (b1.w + b2.w) * 0.5 + 6; // le CONTACT des deux anneaux
        if (dxc * dxc + dyc * dyc > crC * crC) continue;
        const mx = (b1.x + b2.x) / 2, my = (b1.y + b2.y) / 2;
        G.blastAt(mx, my, 70, ship.shotBaseDmg() * 1.5, 0); // l'explosion MORD (geste du joueur)
        particles.burst(mx, my, PATRONS.cer.couleur, 8);    // …et ça SE VOIT
        freeBullet(b1); freeBullet(b2);                     // les deux账单 sont au POOL
        break;                                              // b1 consommée : la suite jugera sa rencontre
      }
    }
  }

  // X16d — les TRACES des évolutions S'EFFACENT (arcs et rayons : horloges
  // NUES des pools FIXE — la boucle chaude n'alloue RIEN).
  for (let i = 0; i < ARC_SLOTS.length; i++) if (ARC_SLOTS[i].t > 0) ARC_SLOTS[i].t -= wdt;
  for (let i = 0; i < RAY_SLOTS.length; i++) if (RAY_SLOTS[i].t > 0) RAY_SLOTS[i].t -= wdt;

  // X13f — L'INTENSITÉ DYNAMIQUE de la musique lit le COMBO (le LEAD n'entre
  // qu'au-delà de ×10) et l'ÉNERVEMENT du boss (X13a : les HATS s'ouvrent).
  // Des affectations nues dans audio.js — zéro allocation par frame.
  musicDynamics(combo, !!(swarm.boss && !swarm.boss.dead && swarm.boss.enraged),
    swarm.boss && !swarm.boss.dead ? swarm.boss.hp / swarm.boss.maxHp : 1); // X17 : ≤ 50 % de vie → le BREAK s'arme

  // X4b CHAMP DE GRAVITÉ : dans son rayon les tirs ennemis RALENTISSENT —
  // la zone se teste PAR tir (dist²), seulement si la carte est possédée.
  const gR2 = swarm.gravR > 0 ? swarm.gravR * swarm.gravR : -1;
  const gravShotF = cardStats.magF || GRAV_SHOT_F; // AIM1 : facteur des TIRS ENNEMIS — la carte CHAMP MAGNÉTIQUE peut le porter (magF), sinon 0,65. UNE seule const, PAS dans la boucle.
  if (gR2 < 0) {
    for (let i = 0; i < ebullets.length; i++) ebullets[i].update(wdt);
  } else {
    for (let i = 0; i < ebullets.length; i++) {
      const eb = ebullets[i];
      const dx = eb.x - ship.x;
      const dy = eb.y - ship.y;
      eb.update(dx * dx + dy * dy < gR2 ? wdt * gravShotF : wdt); // AIM1 : GRAV_SHOT_F → la const gravShotF (carte-portée)
    }
  }

  // BX4 — LES MURS de l'ARCHITECTE sont SOLIDES pour SES tirs AUSSI (« les
  // siens comme les tiens », la conception) : un tir qui touche la craie s'y
  // ÉTEINT en une étincelle blanche. freeBullet le recolle au POOL (la
  // compaction retirera) — zéro allocation. Les autres boss : wallAt rend
  // null (pool DORMANT) — le test coûte cinq comparaisons.
  const abw = swarm.boss;
  if (abw && !abw.dead) {
    for (let i = ebullets.length - 1; i >= 0; i--) {
      const eb = ebullets[i];
      if (abw.wallAt(eb.x, eb.y)) { particles.burst(eb.x, eb.y, '#dfe9ff', 3); freeBullet(eb); }
    }
  }

  // ——— X10a LES ORBES : annonces → départs (sous PLAFOND) → chute. Le plafond
  // monte à 8 quand un BOSS vit ; le CHAMP DE GRAVITÉ (carte car) RALENTIT les
  // orbes comme les tirs. Zéro allocation : le scratch gravZone est réécrit.
  {
    const cap = swarm.boss && !swarm.boss.dead ? ORBE.CAP_BOSS : ORBE.CAP;
    if (gR2 >= 0) { gravZone.f = gravShotF; gravZone.x = ship.x; gravZone.y = ship.y; gravZone.r2 = gR2; tickOrbes(wdt, cap, gravZone); } // AIM1 : la MÊME const aux orbes
    else tickOrbes(wdt, cap);
  }

  swarm.playerX = ship.x; // suivi du vaisseau (raiders, tourelles)
  swarm.playerY = ship.y; // X4b : le CHAMP DE GRAVITÉ se centre sur la coque
  swarm.shotDmg = ship.s.dmg * ship.upDmg; // X9d : la barre de vie des ennemis se compare aux PV D'UN tir
  // X4b CHAMP DE GRAVITÉ (carte car) : ennemis −25 % dans le rayon ;
  // BASTION GELÉ (duo cer+car) DOUBLE le rayon tant que le bouclier est PLEIN.
  if (cardStats.gravOn) {
    const plein = ship.boucliers > 0; // X16b : BASTION GELÉ double tant qu'un bouclier tient
    swarm.gravR = (cardStats.magR || GRAV_R) * (cardStats.gravX2 && plein ? 2 : 1); // AIM1 : la carte CHAMP MAGNÉTIQUE porte SON rayon (magR) — GRAV_R sinon
    swarm.gravF = GRAV_ENEMY_F;
  } else {
    swarm.gravR = 0; // garde-fou : le champ meurt avec la run (déjà remis à 0)
  }
  const bmBr = swarm.boss; // ARB5 BRISE-BLINDAGE : l'horloge de la bulle TOMBÉE
  if (bmBr && !bmBr.dead && bmBr.briseT > 0) bmBr.briseT -= wdt; // coule ICI (boss.js la LIT)
  shipPrevX = ship.x; shipPrevY = ship.y; // ARC2 : la position AVANT le déplacement du vaisseau — les murs repoussent de là
  swarm.update(wdt);

  // ——— BX0 CARTE-TITRE À L'ARRIVÉE : un NOUVEAU boss sur l'écran ouvre sa
  // carte (2,2 s) ; il est INVULNÉRABLE pendant qu'elle tient (le jeu continue
  // derrière — la présentation ne fige RIEN). bossCardSeen anti-rejeu.
  // BX0b : SI le bandeau de secteur joue ENCORE (la vague du boss change de
  // secteur), IL PASSE D'ABORD — la carte attend ses 1,2 s puis s'ouvre.
  if (swarm.boss && bossCardSeen !== swarm.boss) {
    bossCardSeen = swarm.boss;
    if (BOSS_DA[swarm.boss.kind]) {
      const shown = SECTOR_T - sectorT;              // s déjà jouées du bandeau
      if (sectorT > 0 && shown < BOSS_CARD_SECT) {   // le secteur annonce → la carte attend
        bossCardWait = BOSS_CARD_SECT - shown;
        // la garde couvre l'attente PUIS la carte — le boss reste invulnérable
        swarm.boss.invulnT = Math.max(swarm.boss.invulnT ?? 0, BOSS_CARD_SECT + BOSS_CARD_T);
      } else startBossCard();                        // la carte s'ouvre MAINTENANT
    }
  } else if (!swarm.boss) { bossCardSeen = null; bossCardWait = 0; }
  if (bossCardWait > 0) {                            // BX0b : le compte à rebours de la carte qui attend
    bossCardWait -= dt;
    if (bossCardWait <= 0 && swarm.boss === bossCardSeen) startBossCard();
  }
  if (bossCardT > 0) bossCardT -= dt; // la carte vit en TEMPS RÉEL

  // ——— F2 CHASSE À LA PRIME : L'ÉLITE DORÉE. Elle naît 3 s APRÈS le début de
  // sa vague, zigzague LENTEMENT dans la moitié haute et S'ÉCHAPPE par le haut
  // au bout de PRIME_T s (compte à rebours sous ses pieds — dessiné plus bas).
  // Tuée : 200 × vague en or + la prochaine offre ≥ RARE (primeCardPend).
  // ÉCHAPPÉE : RIEN (« PRIME ÉCHAPPÉE »). Elle ne bloque JAMAIS la fin de
  // vague : si tout le reste est mort, elle s'échappe TOUT DE SUITE.
  if (primePend > 0) {
    primePend -= wdt;
    if (primePend <= 0 && !prime) {
      prime = makeEnemy('zigzag', W / 2, H * 0.45); // naît DANS la moitié haute
      prime.rarity = 3;                             // rareté CHAMPION — mais SON or et SA carte sont F2
      prime.hp = prime.maxHp = Math.max(1, Math.ceil(prime.t.hp * waveHpK(swarm.wave) * 4)); // ×4 d'un ordinaire de la vague
      prime.primeT = PRIME_T;
      prime.isPrime = true;
      prime.ph = Math.random() * Math.PI * 2;       // la phase de son zigzag lui est propre
      swarm.enemies.push(prime);
    }
  }
  if (prime && !prime.dead) {
    prime.primeT -= wdt;
    const el = PRIME_T - prime.primeT;              // secondes écoulées depuis sa naissance
    prime.x = W / 2 + Math.sin(el * 1.05 + prime.ph) * (W * 0.3); // le zigzag LENT
    prime.y -= ((H * 0.45 + 70) / PRIME_T) * wdt;   // la montée vers le HAUT — elle reste dans la moitié haute
    let autres = 0;                                 // « tout le reste est mort » ?
    for (const e of swarm.enemies) if (!e.dead && e !== prime) autres++;
    if (prime.primeT <= 0 || (autres === 0 && swarm.salveLeft <= 0 && swarm.reinforts <= 0)) {
      prime.primeEsc = true;
      prime.dead = true; // compactée en fin d'update — JAMAIS de kill payé (onEnemyKilled n'est pas appelé)
      announce('PRIME ÉCHAPPÉE');
    }
  }

  // ——— X27 MIROIR (trait) : le compteur du boss se vide en BILLES VIOLETTES —
  // 180 px/s vers le vaisseau (LENTE, esquivable), dégât d'un tir ennemi
  // normal. Plafond : 6 billes à l'écran — le surplus attend côté boss.
  {
    const bm = swarm.boss;
    if (bm && !bm.dead && bm.mirPend > 0) {
      let nbm = 0; // les billes VIVANTES de l'écran — la sonde bmr les compte pareil
      for (let i2 = 0; i2 < ebullets.length; i2++) if (ebullets[i2].mb) nbm++;
      while (bm.mirPend > 0 && nbm < BTR.MIR_CAP) {
        bm.mirPend--;
        const mdx = ship.x - bm.x, mdy = ship.y - (bm.y + 12); // naît SOUS la coque
        const md = Math.hypot(mdx, mdy) || 1;
        const rbm = makeBullet(bm.x, bm.y + 12, (mdy / md) * BTR.MIR_SPEED, '#c17aff');
        rbm.vx = (mdx / md) * BTR.MIR_SPEED; // la bille VA vers le vaisseau — esquivable
        rbm.w = 6; rbm.h = 6;                // bille ronde — le sprite '#c17aff' 6×6 est DÉJÀ CUIT (X2d)
        rbm.eb = true;                       // tir ENNEMI : la morsure normale se paie (hitShip)
        rbm.mb = true;                       // X27 : la sonde bmr les compte ici
        ebullets.push(rbm);                  // recyclé du POOL : zéro new, zéro GC
        nbm++;
      }
    }
  }

  pickEnemyLabels(); // X12a : le TRIO d'étiquettes — ÉLITES/BOSS les plus proches du vaisseau
  if (swarm.skipFlag) { swarm.skipFlag = false; announce('SAUT DE VAGUE !'); } // X11c : le nœud ✧ du CHAOS annonce SA PROMESSE

  // ——— X11a LE TISSERAND : un FIL de soie FRÔLÉ RAPPORTE (TIS0) — ralenti bref
  // et crédit d'ultime, UNE fois par passage (drapeau PAR fil ; la cadence
  // anti-réitération filCd côté boss est conservée). Puis L'HYDRE : un orbe
  // RENVROYÉ (ou un simple tir) qui touche une plaie ouverte la CAUTÉRISE
  // — la repousse meurt dans l'œuf. Tests au point, zéro allocation.
  const bb11 = swarm.boss;
  if (bb11 && !bb11.dead) {
    if (bb11.kind === 'tisserand') { // TIS0 : plus de porte filCd ici — le drapeau PAR FIL fait foi
      const P = bb11.pylons, FILS = X11A.tiss.fils;
      const FR = X11A.tiss.filR * X11A.tiss.filR;
      if (tissBossB !== bb11) { tissBossB = bb11; for (let i = 0; i < tissGraze.length; i++) tissGraze[i] = false; } // autre métier : les drapeaux repartent NU
      while (tissGraze.length < FILS.length) tissGraze.push(false); // un drapeau PAR fil — zéro allocation au repos
      let crossed = 0, grazeF = -1; // BX5 : 0 rien · 1 un FIL du métier · 2 le mur du COCON — TIS0 : grazeF = un fil frôlé qui PEUT payer
      for (let f = 0; f < FILS.length; f++) { // X14a1 : la soie mord TOUJOURS (l'esquive qui la traversait est morte)
        const a = P[FILS[f][0]], b2 = P[FILS[f][1]];
        if (!a.live || !b2.live) { tissGraze[f] = false; continue; } // nœud abattu : SON fil n'existe plus
        // distance point-segment au vaisseau (le fil est une corde tendue)
        const ex = b2.x - a.x, ey = b2.y - a.y;
        const tt = Math.max(0, Math.min(1, ((ship.x - a.x) * ex + (ship.y - a.y) * ey) / (ex * ex + ey * ey)));
        const ddx = ship.x - (a.x + ex * tt), ddy = ship.y - (a.y + ey * tt);
        if (ddx * ddx + ddy * ddy < FR) { // DANS la bande du fil : CROISÉ, la soie mord
          crossed = 1;
          if (grazeF < 0 && !tissGraze[f]) grazeF = f; // TIS0 : un fil JAMAIS payé ce passage paie — jamais deux dans une frame
        } else tissGraze[f] = false; // SORTI de sa bande : le passage est clos — la prochaine traversée re-paiera
      }
      // BX5 — PHASE 3 : le mur du COCON mord aussi (l'anneau TRAVERSE le vaisseau).
      if (!crossed && bb11.cocOn && bb11.cocBrk <= 0) {
        const cdx = ship.x - W / 2, cdy = ship.y - H * 0.45;
        if (Math.abs(Math.hypot(cdx, cdy) - bb11.cocR) < X11A.tiss.filR) crossed = 2;
      }
      if (crossed === 2 && bb11.filCd <= 0) { // LE COCON mord TOUJOURS comme avant — combo cassé, morsure pleine
        bb11.filCd = 0.9; // (le boss décrémente filCd dans tickWeave)
        combo = 0; comboT = Math.min(comboT, 0.35); // la chaîne CASSE (fenêtre courte)
        ship.filT = 1.5; // X13e : ×0,5 de vitesse pendant 1,5 s (FIL_SLOW_W, player.js)
        play('tonk');
        particles.burst(ship.x, ship.y, '#9df0b8', 6); // ESS1 : le libellé « COCON ! » est RETIRÉ (il double l'annonce du cocon) — l'EFFET reste (combo, ralenti, son, grains)
      } else if (grazeF >= 0 && bb11.filCd <= 0) { // TIS0 — fil FRÔLÉ (dans filR, sans contact plein) : le frôlement RAPPORTE
        tissGraze[grazeF] = true; // UNE prise par passage — le drapeau ne retombe qu'à la sortie de sa bande
        bb11.filCd = 0.9; // la cadence d'antan (le boss décrémente filCd dans tickWeave)
        ship.filT = 0.8; // TIS0 : ralenti BREF via le MÊME mécanisme (FIL_SLOW_W, player.js)
        raidCharge = Math.min(1, raidCharge + 0.02 * ultFF()); // le CRÉDIT de frôlement (ultime), comme les autres (F1)
        play('graze'); // le tintement du GRAZE — la soie PAIE : PLUS de combo cassé, le frôlement rapporte
        spawnPickLabel('FRÔLE !', '#9df0b8', ship.x, ship.y - 40); // TISM : le frôlement PAIE (TIS0) — « FIL ! » est remplacé
      } // TIS0 : un fil DÉJÀ payé ce passage ne mord pas — on le TRAVERSE sans prix
    } else if (bb11.kind === 'hydre') {
      // Les orbes qui rentrent sur une plaie la scellent (la déflectrice joue).
      const orbs = liveOrbes();
      for (let o = 0; o < orbs.length; o++) {
        const ob = orbs[o];
        if (!ob.live) continue;
        for (let hI = 0; hI < 3; hI++) {
          const h = bb11.heads[hI];
          if (h.alive || h.cauter) continue;
          const hx = bb11.x + h.ox, hy = bb11.y - bb11.t.h * 0.42 + 6;
          const ddx = ob.x - hx, ddy = ob.y - hy;
          if (ddx * ddx + ddy * ddy < 26 * 26) { // l'orbe RENTRE : plaie scellée
            h.cauter = true;
            play('pickGlass');
            particles.burst(hx, hy, '#ffd166', 8);
            // HYDm — MUET : le « CAUTÉRISÉ » des orbes est mort avec la plaie (HYD4a) — le bloc se neutralise seul si les champs disparaissent
          }
        }
      }
    }
  }

  // X2c LA SENTINELLE — RAYON : si le vaisseau est SUR la ligne figée pendant
  // les SIGHT_FIRE s, il mord UNE fois par tir (hitShip : bouclier puis vie).
  // Test point-droite : perpendiculaire |dx·sin(a) − dy·cos(a)| < 14 px, et
  // dans le sens du rayon (projection > −20). Zéro allocation, garde par type.
  for (let i = 0; i < swarm.enemies.length; i++) {
    const e = swarm.enemies[i];
    if (e.dead || e.t.behavior !== 'sight' || e.sgState !== 3 || e.sgHit) continue;
    const dx = ship.x - e.x, dy = ship.y - e.y;
    const ca = Math.cos(e.sgA), sa = Math.sin(e.sgA);
    if (Math.abs(dx * sa - dy * ca) < 14 && dx * ca + dy * sa > -20 &&
        ship.invincible <= 0 && ship.ghost <= 0) {
      e.sgHit = true; // un rayon, une morsure — pas de grignotage par frame
      hitShip();
    }
  }

  // X13e — LE JUGE DES ZONES tourne ici : après le monde (swarm.update), avant
  // les comptes de tir — il lit l'état VIVANT de l'aire (pools, boss, mines).
  tickZones(wdt);

  // PW2 — l'horloge de LA DÉFERLANTE tourne ici (jauge aux kills, vidage doux,
  // déclenchement à pleine jauge) — la SONDE lit `dfl`/`dfa`.
  dflTick(wdt);
  pvTick(wdt); // ?pdv : regen de la barre de PV hors danger
  balBTick(wdt); // BAL-B : l'horloge des effets pénalisants + la salve des PETITS ennemis du combat de boss (§2)

  // SAUT2b — les horloges des SINGULARITÉS tournent ici (ré-armements de vague,
  // REPASSES d'ÉCHO TEMPOREL, second déclenchement de DOUBLE ULTIME, TROU NOIR).
  singuTick(wdt);

  // V1 — LE BOSS MUET (bench) : 8 s sans AUCUN dégât alors qu'on tire →
  // __lastError (phase/x/y/invuln). Le jour où un boss redevient
  // intouchable, le harness le DIT au lieu de mesurer un TTK fantôme.
  if (BENCH && swarm.boss && !swarm.boss.whineLogged && swarm.boss.noHitT > 8) {
    const b = swarm.boss;
    window.__lastError = `boss muet — vague ${swarm.wave} · phase ${b.phaseN}` +
      ` · x ${Math.round(b.x)} y ${Math.round(b.y)} · invuln ${b.invulnT.toFixed(1)}`;
    b.whineLogged = true; // une fois par boss : le log reste LISIBLE
  }

  // ——— T2 : L'ANNEAU DE DPS tourne (1 case/s) ; X1 : plus de powerScale —
  // buildPower ne se rafraîchit qu'À DEMANDE (écran BUILD, F3 : refreshBuildPower).
  tickDmgRing(wdt);
  shotRateT += wdt; // X7d : la cadence EFFECTIVE se relève à la seconde
  if (shotRateT >= 1) { shotRate = shotRateN / shotRateT; shotRateN = 0; shotRateT = 0; }
  refreshBuildPower(); // X1 : ne fait RIEN sauf si buildDirty (garde-fou outils/probe)

  // ——— T4 : le BOSS signale ses passages de phase et sa RAGE (drapeaux
  // one-shot posés dans hit() — consommés ici, une seule fois).
  const bo = swarm.boss;
  if (bo) {
    // X7a : LE DEMI-PALIER s'annonce UNE fois par boss (« BOSS — 50 % »).
    if (!bossHalf && bo.hp / bo.maxHp <= 0.5) { bossHalf = true; announce('BOSS — 50 %'); }
    if (bo.phaseBurst) { // transition : onde qui SOUFFLE les tirs ennemis…
      bo.phaseBurst = false;
      drainBullets(ebullets); // …l'écran se vide : la place de lire la phase
      drainOrbes();           // X10a : les orbes annoncées s'effacent AUSSI
      // X5b/X7a : le changement de phase SE GÈLE (80 ms) et la secousse est
      // FORTE (0,55 pour le trio, 0,85 pour l'Architecte) — la phase se SENT.
      hitstop(0.08, bo.isFinal ? 0.1 : 0.07);
      shake = Math.max(shake, bo.isFinal ? 0.85 : 0.55);
      play('bossWarn', bo.isFinal ? 0.62 : 1); // l'annonce passe déjà par la gorge
      musicPhase(bo.phaseN ?? 1);   // X10e : la couche épique SERRE à chaque phase
      particles.burst(bo.x, bo.y, bo.accent ?? '#ffffff', 18); // BX0 : le FLASH DE SA COULEUR D'ACCENT — la phase neuve se VOIT
      // O1 : le plafond d'or DU bouclier (shieldGoldLeft) est mort avec l'économie.
    }

    // ——— X16N : LES SIGNAUX DES BARRES ET DU BOUCLIER ————————————————
    if (bo.barPend > 0) { // UNE BARRE DE VIE EST VIDÉE — éclat sur la coque
      const nBar = bo.barPend; bo.barPend = 0; // et son SEC
      bo.flash = Math.max(bo.flash ?? 0, 0.16); // (l'éclat existe déjà : flash)
      for (let i = 0; i < nBar; i++) {
        play('enemyHit', 1.75 + 0.06 * i); // petit son sec — la barre CRAQUE
        for (let cn = 0; cn < 3 + ((Math.random() * 3) | 0); cn++) // O1 : les pièces d'or ont quitté la pluie — les ÉTINCELLES restent
          particles.burst(bo.x + (Math.random() - 0.5) * bo.t.w,
            bo.y - bo.t.h * 0.2 + Math.random() * 14, '#ffd166', 3);
      }
    }
    if (bo.shieldPop) { // LE DERNIER BOUCLIER-PIÈCE EST TOMBÉ : le voile ÉCLATE
      bo.shieldPop = false; // — onde lumineuse, son LOURD ; le corps mord plein.
      particles.burst(bo.x, bo.y, '#bfe9ff', 26);
      shake = Math.max(shake, 0.35);
      play('tonk', 0.55, 1); // le grave du square : la rupture du bouclier
    }
    // X26 B4 — UNE PIÈCE EST TOMBÉE : explosion MOYENNE + 3 % de l'or du boss
    // + le PETIT TEXTE de son type. Le signal vient de Boss.pieceHit (killPend).
    for (let pi = 0; pi < bo.pieces.length; pi++) {
      const p = bo.pieces[pi];
      if (!p || !p.killPend) continue;
      p.killPend = false;
      // P1 SURVOLTAGE : la pièce TOMBÉE verse sa part à la jauge d'appel.
      if (cardStats.surP > 0) { raidCharge = Math.min(1, raidCharge + cardStats.surP * ultFF()); sparkToGauge(p.x, p.y); } // C2 : l'étincelle FILE vers la jauge · SAUT2b : ×2
      const col = PIECE_COLS[p.k] ?? '#bfe9ff';
      particles.burst(p.x, p.y, col, 14); // une explosion moyenne — pas le grand feu du bouclier
      // O1 : la pièce ne versait plus 3 % de l'or du boss — le signal VISUEL seul.
      play('enemyHit', 1.5 + 0.1 * pi); // le claquier sec d'une ancre qui casse
      shake = Math.max(shake, 0.22);
      bossPop(p.x, p.y - 30, p.k); // X26c : le texte CUIT de son type — il MEURT en 1,2 s
      if (treeFx.k_brise) { // ARB5 BRISE-BLINDAGE (Démolition III) : la pièce
        bo.briseT = 3;      // TOMBÉE fait TOMBER le bouclier du boss 3 s — les
        spawnPickLabel('BRISE-BLINDAGE', '#bfe9ff', bo.x, bo.y - 54); // morsures passent pleines (Boss.hit)
        particles.burst(bo.x, bo.y, '#bfe9ff', 10);
      }
    }
    if (bo.telePing) { // X26 C2 — l'OUVERTURE S'ANNONCE (0,8 s avant) : un son COURT réutilisé
      bo.telePing = false;
      play('ping', 1.6); // le halo blanc-or pulse déjà côté boss.js (CUIT au prewarm)
    }
    if (bo.eclAnn) { // BX8 — l'anneau se FERME : JOUR et NUIT vont S'INVERTER (la frontière tourne déjà)
      bo.eclAnn = false;
      spawnPickLabel('INVERSION !', '#ffcf5c', bo.x, bo.y - 64);
      play('ping', 1.3); // plus grave dans l'usage : l'éclipse se ENTEND
    }
    if (bo.eclInvPing) { // ECL1/ECLm2 — L'INVERSION jour↔nuit : LE GRAND moment (l'ancien bloc « COURONNE » est mort)
      bo.eclInvPing = false;
      const warm = !!bo.eclSun; // APRÈS l'inversion : bo.eclSun vrai → le JOUR vient de gagner
      spawnPickLabel(warm ? 'JOUR !' : 'NUIT !', warm ? '#ffd166' : '#c17aff', bo.x, bo.y - 64);
      fxPunchT = Math.max(fxPunchT, 0.25);        // le « punch zoom » de la bascule — même geste qu'un GROS coup
      play('bossWarn', 1.35, 1);                  // l'inversion S'ENTEND — un monde bascule
      if (reducedFlash) { // R1.3 « Flashs réduits » : AUCUN flash plein écran — juste le liséré 6 px
        eclLisT = ECL_LIS_DUR;
        eclFlashCol = warm ? '#ffe2a0' : '#8c74ff';
        eclFlashAgo = 0;
      } else if (eclFlashAgo >= ECL_FLASH_GAP) { // UN SEUL flash plein écran par seconde : les autres sont IGNORÉS
        eclFlashT = ECL_FLASH_DUR;                  // dessiné après la nuit X13c — alpha 0,45 → 0 en 0,35 s
        eclFlashCol = warm ? '#ffe2a0' : '#8c74ff'; // chaud (soleil) · violet — JAMAIS blanc pur
        eclFlashAgo = 0;
      }
    }
    if (bo.eclOpenPing) { // ECL1 — l'ÉCLIPSE COMMENCE : le cœur est À NU pendant qu'elle dure
      bo.eclOpenPing = false;
      if (!eclOpenAnn) { // UNE seule fois par partie — la règle unique s'explique à sa première venue
        eclOpenAnn = true;
        announce('Frappe le cœur pendant l\'éclipse');
      }
      spawnPickLabel('ÉCLIPSE ×3 !', '#ffd166', bo.x, bo.y - 70); // MÊME couleur que le « CŒUR EXPOSÉ » du Prisme
      play('killBig', 1.5, 1); // MÊME son que le Prisme — la punition SE CÉLÈBRE
      particles.burst(bo.x, bo.y, '#ffd166', 18); // …et ça se VOIT (l'or de la couronne)
      shake = Math.max(shake, 0.4); // …et ça se SENT comme au Prisme
    }
    if (bo.monoAnn) { // BX1 — une rune s'allume sur le mur du Monolithe : annonce CLAIR et court
      bo.monoAnn = false;
      play('ping', 1.9); // les glyphes cyan PULSENT déjà côté boss.js (drawMonolith)
    }
    if (bo.chiAnn) { // BX3 — la prochaine tête de la chimère S'ÉVEILLE : l'œil clignote déjà côté boss.js (drawChimere)
      bo.chiAnn = false;
      play('ping', 2.1); // plus haut que la rune : l'éveil se ENTEND
    }
    if (bo.chiHeartAnn) { // BX3 — PHASE 3 : les têtes se replient, le CŒUR À NU s'ouvre (la surprise)
      bo.chiHeartAnn = false;
      spawnPickLabel('LE CŒUR À NU — TROIS RUGISSEMENTS !', '#ffcf5c', bo.x, bo.y - 70);
      play('bossWarn', 1.4, 1); // la bête change de forme — ça s'annonce
    }
    if (bo.archEraseAnn) { // BX4 — PHASE 3 de l'ARCHITECTE : IL EFFACE TOUT (la surprise se lit)
      bo.archEraseAnn = false;
      spawnPickLabel('IL EFFACE TOUT — LES PLANS REVIENNENT', '#ffffff', bo.x, bo.y - 70);
      play('bossWarn', 1.3, 1); // le calque part — la salle est NU
    }
    if (bo.hydHelp) { // HYDm — MUET : « TIRE SUR LA PLAIE ! » est MORT (nouvelle règle : le CABRAGE) — le signal se paie ici sans RIEN annoncer ; le champ disparaîtra côté boss.js (HYD4a), la garde le neutralise
      bo.hydHelp = false;
    }
    if (bo.hydCabPing) { // HYD4a — L'HYDRE SE CABRE : les 3 têtes se DRESSENT, le cœur toxique s'illumine (1,0 s)
      bo.hydCabPing = false;
      hydCabArmed = true; // la fenêtre « CŒUR EXPOSÉ ×3 ! » s'ARME — openState = 2 pendant le cabrage la déclenchera (bloc hydre, plus bas)
      if (!hydCabAnn) { // UNE seule fois par partie — la NOUVELLE règle unique s'explique à sa première venue
        hydCabAnn = true;
        announce('Frappe le cœur quand l\'Hydre se cabre');
      }
      spawnPickLabel('ELLE SE CABRE !', '#7dff4a', bo.x, bo.y - 70); // le VERT toxique de la DA
      play('bossWarn', 1.05, 0.7); // l'annonce se ENTEND — discrète sous la rafale
    }
    if (bo.matGoldPing) { // MATm — LA MATRIARCHA POND L'ŒUF DORÉ : la RÈGLE UNIQUE s'expose
      bo.matGoldPing = false;
      if (!matGoldAnn) { // UNE seule fois par partie — la nouvelle règle s'explique à sa première venue
        matGoldAnn = true;
        announce('Casse l\'œuf doré pour l\'exposer');
      }
      spawnPickLabel('ŒUF DORÉ !', '#ffd166', bo.x, bo.y - 70); // l'or de la Matriarcha — MÊME couleur que le Prisme et l'Éclipse
      play('bossWarn', 1.15, 0.8); // la ponte se ENTEND — discrète sous la rafale
    }
    if (bo.matOpenPing) { // MATm — L'ŒUF DORÉ EST CASSÉ : la Matriarcha est EXPOSÉE (×3, 2,5 s)
      bo.matOpenPing = false;
      spawnPickLabel('EXPOSÉE ×3 !', '#ffd166', bo.x, bo.y - 70); // MÊME couleur que « CŒUR EXPOSÉ ×3 ! » du Prisme
      play('killBig', 1.5, 1); // MÊME son que « CŒUR EXPOSÉ ×3 ! » — la punition SE CÉLÈBRE
      particles.burst(bo.x, bo.y, '#ffd166', 18); // …et ça se VOIT (l'or de l'œuf)
      shake = Math.max(shake, 0.4); // …et ça se SENT comme au Prisme
    }
    if (bo.matGoldHatch) { // MATm — L'ŒUF DORÉ ÉCLOT en élite : il n'a PAS été cassé à temps
      bo.matGoldHatch = false;
      spawnPickLabel('ÉCLOSION !', '#ff9f43', bo.x, bo.y - 70); // l'orange de l'éclosion
      play('bossWarn', 1.3, 1); // une élite rejoint la ruche — ça s'annonce
    }
    if (bo.archGhAnn) { // BX4 — un PLAN FANTÔME de l'étage revient (son contour naît)
      bo.archGhAnn = false;
      play('ping', 1.7); // plus haut que la rune : le calque SE POSE
    }
    if (bo.tissFallPing) { // TISM — LES 3 NŒUDS COUPÉS : le Tisserand TOMBE (barre dorée) — la punition ×3 SE LIT
      bo.tissFallPing = false;
      if (!tissNodeAnn) { // TISM : UNE seule fois par partie — la règle s'explique à sa première venue
        tissNodeAnn = true;
        announce('Coupe les 3 nœuds pour le faire tomber');
      }
      spawnPickLabel('IL TOMBE ×3 !', '#ffd166', bo.x, bo.y - 70); // MÊME couleur que « CŒUR EXPOSÉ ×3 ! » du Prisme
      play('killBig', 1.5, 1); // MÊME son que « CŒUR EXPOSÉ ×3 ! » — la punition SE CÉLÈBRE
      particles.burst(bo.x, bo.y, '#ffd166', 18); // …et ça se VOIT (l'or de la chute)
      shake = Math.max(shake, 0.4); // …et ça se SENT comme au Prisme
    }
    if (bo.tissCocPing) { // TISM — LES 2 NŒUDS DORÉS DU COCON coupés : la surprise paie (×3)
      bo.tissCocPing = false;
      spawnPickLabel('COCON BRISÉ ×3 !', '#ffd166', bo.x, bo.y - 70); // l'or du métier — MÊME couleur que « IL TOMBE ×3 ! »
      play('killBig', 1.5, 1); // la soie DÉCOURT — l'éclat est un GRAND moment
      particles.burst(bo.x, bo.y, '#ffd166', 18); // …et ça se VOIT
    }
    if (bo.nuAnn) { // BX6 — CORPS NU : TROIS plaies cautérisées — la punition ×2 SE LIT
      bo.nuAnn = false;
      spawnPickLabel('CORPS NU ×2 !', '#b8ff4d', bo.x, bo.y - 70);
      play('killBig', 1.45, 1); // les trois plaies SONT scellées — l'éclat paie
      particles.burst(bo.x, bo.y - 30, '#b8ff4d', 16); // l'acide lime de la DA
      shake = Math.max(shake, 0.35); // …et ça se SENT (l'anneau pulse côté boss.js)
    }
    if (bo.prSurAnn) { // BX7 — PRI1a : alignement des facettes — le cœur est exposé (la SURCHARGE claire/sombre est MORTE)
      bo.prSurAnn = false;
      if (!prAlignAnn) { // PRI1a : UNE seule fois par partie — la mécanique nouvelle s'explique à sa première venue
        prAlignAnn = true;
        announce('Frappe le cœur quand les facettes s\'alignent');
      }
      spawnPickLabel('CŒUR EXPOSÉ ×3 !', '#ffd166', bo.x, bo.y - 70); // MÊME couleur · MÊME son que l'ancienne SURCHARGE
      play('killBig', 1.5, 1); // le verre BLANC se rompt — la punition SE LIT
      particles.burst(bo.x, bo.y, '#ffffff', 18); // le faisceau blanc de la DA
      shake = Math.max(shake, 0.4); // …et ça se SENT (l'anneau doré pulse côté boss.js)
    }
    if (bo.prPing) { // BX7 — l'anneau cristallin est ANNONCÉ (0,7 s avant sa salve)
      bo.prPing = false;
      play('ping', 1.5); // le verre TINE — l'attaque se ENTEND
    }
    if (bo.gravPing) { // X27 — l'ASPIRATION GRAVITÉ s'annonce (0,8 s avant)
      bo.gravPing = false;
      play('bossWarn', 1.25, 0.6); // les anneaux dorés SE RESSERRENT déjà côté boss.js (CUITS en traits)
    }
    if (bo.shieldAbs > 0) { // O1 : les 75 % absorbés se CONVERTISSENT EN OR —
      bo.shieldAbs = 0;    // l'or est mort : l'absorption ne paie plus RIEN
      // S2 : le crochet X21 (jauge de surcharge d'esquive) est MORT avec elle —
      // SHIELD_HOOK.onShieldAbsorb reste NULL (boss.js) et n'est plus appelé.
    }
    if (bo.ragePulse) { // RAGE : un petit tremblement — ça se sent, ça floute pas
      bo.ragePulse = false;
      shake = Math.max(shake, 0.1); // un battement de cœur toutes les RAGE_PULSE
      if (++ragePulseN % 3 === 0) play('bossWarn', 0.7, 0.9); // …et un grogne
      // PROFOND toutes les ~1,7 s : la rage s'ENTEND (rate 0,7 = voix du bas).
    }

    // ——— HYD3b : LA MORSDURE DE L'HYDRE TOUCHE LE VAISSEAU. Les têtes lisent
    // LE POOL bo.bites (HYD3a : { on, x, y, r, phase } par tête — réécrit côté
    // boss.js, JAMAIS recopié). Une morsure mord UNE fois (drapeau par tête) ;
    // l'ESQUIVE paie comme un frôlement « de justesse » (+4 % — GRAZE).
    if (bo.kind === 'hydre') {
      const bites = bo.bites;
      if (hydBossB !== bo || hydBitN !== bites.length) { // autre affrontement : les traceurs repartent NU
        hydBossB = bo; hydBitN = bites.length;
        hydPrevOn.length = 0; hydHitDone.length = 0; hydNear.length = 0; hydSaiDone.length = 0;
        for (let i = 0; i < bites.length; i++) { hydPrevOn.push(false); hydHitDone.push(false); hydNear.push(false); hydSaiDone.push(false); }
        hydStunLbl.length = 0; // HYD10 : les drapeaux « TÊTE ÉTOURDIE » repartent NU (autre affrontement)
        for (let i = 0; i < bites.length; i++) hydStunLbl.push(false);
        hydCabArmed = false; // HYDm : le prochain cabrage ARMERA sa propre fenêtre « CŒUR EXPOSÉ »
      }
      if (hydCabArmed && bo.openState === 2) { // HYD4a — le cœur toxique s'illumine PENDANT le cabrage : la fenêtre ×3 est OUVERTE (2,0 s)
        hydCabArmed = false;
        spawnPickLabel('CŒUR EXPOSÉ ×3 !', '#ffd166', bo.x, bo.y - 70); // MÊME couleur que le Prisme et l'Éclipse
        play('killBig', 1.5, 1); // MÊME son que le Prisme — la punition ×3 SE CÉLÈBRE
        particles.burst(bo.x, bo.y, '#ffd166', 18); // …et ça se VOIT (l'or du cœur)
        shake = Math.max(shake, 0.4); // …et ça se SENT (l'école des grandes fenêtres)
      }
      if (bo.biteAim) { // une tête SE MET EN VISÉE — le son d'annonce le plus DISCRET
        bo.biteAim = false;
        play('ping', 0.8); // le ping GRAVE : l'annonce ne couvre jamais la rafale
        if (!hydBiteAnn) { // UNE seule fois par partie — l'aide des morsures
          hydBiteAnn = true;
          announce('Les têtes mordent : esquive la ligne rouge — la frôler charge ton ultime');
        }
      }
      if (bo.biteSnap) { // LA GUEULE CLAQUE — une PETITE secousse + un son court GRAVE
        bo.biteSnap = false;
        shake = Math.max(shake, 0.25);
        play('tonk', 0.8); // le grave du square (audio.js) : la rupture du claquement
        for (let i = 0; i < bites.length; i++) { // SEULE la tête qui vient de CLAQUER (phase 3)
          const bs = bites[i];
          if (!bs.on || bs.phase !== 3) continue;
          const dxn = bs.x - ship.x, dyn = bs.y - ship.y;
          hydNear[i] = dxn * dxn + dyn * dyn < 60 * 60; // « au claquement » : à moins de 60 px ?
        }
      }
      for (let i = 0; i < bites.length; i++) {
        const bs = bites[i];
        // HYD10 : l'étourdissement d'UNE tête COMPTÉ — dès que SON horloge (stunT,
        // boss.js) retombe à zéro, le drapeau « TÊTE ÉTOURDIE » tombé lui aussi :
        // le prochain étourdissement affichera SON propre label.
        const hs = bo.heads && bo.heads[i]; // bites[i] ↔ heads[i] (pool alloué ensemble — HYD3a)
        if (hs && !(hs.stunT > 0)) hydStunLbl[i] = false;
        if (bs.on && !hydPrevOn[i]) { hydHitDone[i] = false; hydSaiDone[i] = false; } // une morsure NEUVE : les drapeaux retombent
        if (bs.on) { // — LA GUEULE MORDE : collision gueule ↔ vaisseau
          const dx = bs.x - ship.x, dy = bs.y - ship.y;
          const rr = bs.r + ship.halfH * 0.8; // la mâchoire (petite tête × 0,7 déjà cuite côté boss.js)
          const rr2 = dx * dx + dy * dy;
          if (!hydHitDone[i] && !ship.dash.on && ship.invincible <= 0 && ship.ghost <= 0) {
            if (rr2 < rr * rr) { // — LE CONTACT (le cœur de la gueule) : 1 vie + l'invulnérabilité NORMALE…
              hydHitDone[i] = true; // UNE morsure, UNE MORSDURE — pas de grignotage par frame
              contactHurt();        // MÊME fonction que le contact d'ennemi : bouclier puis vie (PW2)
              spawnPickLabel('CROQUÉ !', '#ff5252', ship.x, ship.y - 58);
              // HYDm : plus de traîne après un CONTACT — la vie est déjà le prix.
            } else if (!hydSaiDone[i] && rr2 < (rr + HYD_SAI_M) * (rr + HYD_SAI_M)) { // — LE FRÔLEMENT (dans la marge, sans contact) : SAISI BREF
              hydSaiDone[i] = true; // UNE prise par morsure — la traîne DOUCE (60 px/s · 0,5 s) et protège (fxSaiProt)
              applyBalBfx('saisi', bo); fxBalSaisiI = i;
              raidCharge = Math.min(1, raidCharge + 0.02 * ultFF()); // le CRÉDIT de frôlement (ultime), comme les autres (F1)
              play('graze'); // le tintement du GRAZE — c'est un frôlement qui paie. Le joueur GARDE le contrôle : la traîne s'ADDITIONNE à son mouvement, elle ne le remplace pas
            }
          }
        } else if (hydPrevOn[i]) { // — LA MORSDURE SE TERMINE : esquive ou rien
          if (!hydHitDone[i] && hydNear[i]) { // frôlée sans être MANGÉE — le prix du frôlement
            spawnPickLabel('ESQUIVE !', '#ffd166', ship.x, ship.y - 58);
            raidCharge = Math.min(1, raidCharge + 0.04 * ultFF()); // +4 % — comme un frôlement « de justesse »
            play('graze'); // le tintement du GRAZE paie l'esquive
          }
        }
        hydPrevOn[i] = bs.on;
      }
    } else if (hydBossB) hydBossB = null; // plus d'Hydre : les traceurs retombent à zéro au prochain affrontement

    // ——— X13c LES SIGNAUX DU BOSS : chaque drapeau se LIT une fois, ici. Le
    // boss ne joue RIEN (son école : le jus vit côté main).
    if (bo.sigTele) { // la signature S'ANNONCE — son nom + sa gorge
      bo.sigTele = false;
      sigSeenN++; // X13c : le banc mesure le RYTHME des signatures
      const lx = Math.max(80, Math.min(W - 80, bo.x));
      const ly = Math.max(UI_TOP.text + 34, bo.y + 76);
      spawnPickLabel(SIG_NAME[bo.sigKind] + ' !', bo.accent, lx, ly, 1.5);
      play('bossWarn', 0.85, 1);
    }
    if (bo.sigBite) { // morsure PROPRE (kamikaze, filet) — même punition qu'un tir
      bo.sigBite = false;
      sigBite();
      if (bo.sigKind === 'toile') ship.filT = 2; // LE filet attrapé : ralenti 2 s
      play('hurt');
    }
    if (bo.kamPop) { // deux kamikazes SE PERCUTENT — l'esquive les PAIE
      bo.kamPop = false;
      particles.burst(bo.kamPopX, bo.kamPopY, '#ffd166', 14);
      play('pop', 0.9, 1);
    }
    if (bo.escortCall) { // une ESCORTE ▼ arrive — l'annonce du renfort
      bo.escortCall = false;
      const lx = Math.max(80, Math.min(W - 80, bo.x));
      const ly = Math.max(UI_TOP.text + 34, bo.y + 100);
      spawnPickLabel('ESCORTE ▼', '#cfe3ff', lx, ly, 1.5);
      play('wave', 1.15, 0.6); // la bannière des vagues — chez le boss aussi
    }
  }

  // ——— R3b : le tick des CARTES — uniquement si au moins une en réclame un.
  // X10a : MIROIR PERMANENT n'allume plus une aura — il ÉLARGIT l'ARC du
  // déflecteur à ±50° POUR TOUJOURS et double la morsure du renvoi : les deux
  // se lisent directement dans `cardStats.mirrorPerm` (collision des orbes).
  // X4b ACHARNEMENT : le compteur ne monte QU'EN TRAIN DE TIR (les vagues
  // sans doigt ne paient pas) ; le cap +30 % se lit dans shotDmg. Le plafond
  // de 10 s garde la valeur propre (l'excès ne servirait de toute façon à rien).
  if (cardStats.charnP && firing) cardStats.charnT = Math.min(10, cardStats.charnT + wdt);
  // X4b ENTROPIE / TROU NOIR : horloges + aspiration des vortex (3 slots).
  if (cardStats.vortexOn || cardStats.blackHole) vortexTick(wdt);
  if (cardStats.orbCount > 0 || cardStats.sillage || BLEED_HOOK.d > 0 ||
      cardStats.vorN > 0 || ship.gear.hexBase + cardStats.droneN > 0) cardTick(wdt); // X6c : saignée, drones, VORTEX

  // ——— X14a2 LES HORLOGES DU GESTE : la recharge (actCd), la fenêtre active
  // (ship.actT — l'anneau de player.draw lit CES champs), le SURRÉGIME de LA
  // FLÈCHE qui MONTE en tenant, les PISTONS du BÉLIER qui s'ARENT — puis le
  // CORPS À CORPS (aura + ruée) et l'ARTILLERIE des drones. Zéro allocation :
  // des compteurs et des passes courtes. ————————————————————————————————————
  if (actCd > 0) actCd = Math.max(0, actCd - wdt);
  if (ship.actT > 0) ship.actT = Math.max(0, ship.actT - wdt);
  // X14c1 : les horloges des EXCLUSIFS — CIBLE TENACE (la marque pourrit 1 s
  // après le relâchement), RAGE DE BÉLIER, MÈRE RUCHE (la ponte double).
  if (ship.markT > 0) { ship.markT -= wdt; if (ship.markT <= 0 && !fireHeld) { ship.marked = null; ship.marked2 = null; } }
  if (ship.rageT > 0) ship.rageT = Math.max(0, ship.rageT - wdt);
  if (beBlindeT > 0) beBlindeT -= wdt; // C1 COQUE RENVOYEUSE : l'horloge du renvoi
  if (ship.eggT > 0) ship.eggT = Math.max(0, ship.eggT - wdt);
  if (ramT > 0) ramT -= wdt; // l'horloge du PERCUTÉ (BÉLIER)
  ship.actCd = actCd;        // …l'anneau de recharge (player.draw) lit CES champs
  if (ship.railT > 0) ship.railT = Math.max(0, ship.railT - wdt); // X14a3 : les rails se refrassent
  if (ship.gun === 'salve' && runSpe === 'as-manche') { // ARB6 AS DU MANCHE : PAS DE SURRÉGIME — la cadence MORD les FRÔLEMENTS (+10 %/pile, ×5, fenêtre 3 s)
    if (asT > 0) { asT -= wdt; if (asT <= 0) { asT = 0; asStk = 0; } } // la pile S'ÉTEINT
    ship.surge = 0; surgeHoldT = 0; surgeHeldWas = fireHeld;
    ship.fireAct = 1 + 0.1 * asStk; // ×1 → ×1,5 au bout de 5 frôlements tenus
  } else if (ship.gun === 'salve') { // SURRÉGIME : la cadence MONTE en tenant (surgeT s
    // X14c1 : RAILS HUILÉS (plafond en 2 s au lieu de 3) · DOUBLE DÉTENTE (le
    // relâchement garde la moitié) · JUGEMENT DE FER (un cran par seconde).
    if (fireHeld) {
      // Q2b RAILS HUILÉS (fl-rails) : stats.flRailsT pose le PLAFOND du
      // surrégime (2,5/2/1,5 s) — MIN avec la valeur du vaisseau SEULEMENT si
      // la carte est PRISE (flRailsT > 0 ; 0 = NEU — pas de plafond posé).
      const railsT = cardStats.flRailsT > 0 ? Math.min(ship.mfx.surgeT, cardStats.flRailsT) : ship.mfx.surgeT;
      ship.surge = Math.min(1, ship.surge + wdt / railsT);
      surgeHoldT = 0; // C1 SANG-FROID : la prise REPART NUVE
    } else {
      // C1 SANG-FROID (fl-sangfroid) : relâcher le tir GARDE le surrégime
      // (0,5-1,5 s) AVANT qu'il ne retombe — l'horloge se pose à la descente.
      if (surgeHeldWas && cardStats.flSangfroid) surgeHoldT = cardStats.flSangfroid;
      // ARB3 NE RETOMBE PAS (Surrégime III) : relâcher DIVISE le surrégime par
      // 2 AU LIEU de le remettre à zéro — il TIENT à ce palier (plus de chute).
      else if (surgeHeldWas && treeFx.k_retombe && surgeHoldT <= 0) {
        ship.surge *= 0.5; surgeHoldT = 1e9; // le palier tiendra jusqu'à la PRISE suivante
        particles.burst(ship.x, ship.y + 14, '#e8f0ff', 3); // …le relâchement SE VOIT
      }
      if (surgeHoldT > 0) surgeHoldT -= wdt; // IL TIENT
      else if (ship.surge > 0) ship.surge = Math.max(cardStats.flDetente ? 0.5 : 0,
        ship.surge - wdt * (cardStats.flJugement ? 1 / 3 : 2)); // LE PLAFOND
    }
    surgeHeldWas = fireHeld;
    ship.fireAct = 1 + (ship.mfx.surgeMax - 1) * ship.surge; // ×1 → ×surgeMax
  } else { ship.fireAct = 1; surgeHoldT = 0; surgeHeldWas = false; } // autres canons : cadence NUE
  // S2 : ship.dmgAct RESTE À 1 (player.js) — l'ÉLAN qui l'écrivait chaque frame
  // est MORT. Canon, salveDps (les évolutions), drones, ailiers et explosions
  // lisent CE champ : ils le trouvent à 1 (X14a2 respecté : le surrégime ne
  // porte que la CADENCE — inchangé).
  if (ship.gun === 'rafale') { // PISTONS : le maintien ARME la CHARGE (armT s) —
    if (fireHeld && !ship.dash.on) ship.armT = Math.min(1, ship.armT + wdt / ship.mfx.armT);
    else if (!ship.dash.on) ship.armT = 0; // relâcher trop tôt : ils SE DÉTENDENT
    belierTick(wdt); // l'aura broie + la ruée mord (le dash est POSÉ au relâchement)
  } else ship.armT = 0; // pas son canon : les pistons dorment
  if (ship.gun === 'essaim') dronesTick(wdt); // l'artillerie des DRONES (pool fixe)
  // X16d — LES TIRS CONTINUS DES ÉVOLUTIONS : le RAYON du LASER (FLÈCHE) et
  // les CÔNES du BÉLIER (lance-flammes / onde) frappent TANT QUE LE GESTE
  // TIENT — et le cône du Bélier mord PENDANT la ruée aussi (la CHARGE reste).
  // X16i : la MISE EN SCÈNE de la prise (evoShowT) précède le nouveau tir.
  if (runEvo?.id === 'laser' && firing && evoShowT <= 0) evoBeamTick(wdt);
  else if ((runEvo?.id === 'flammes' || runEvo?.id === 'ondeb') && (firing || ship.dash.on)
    && evoShowT <= 0) evoConeTick(wdt);
  // X23c — LA VIE DU JET : allumé par le geste (ou la ruée), il GRANDIT de
  // 30 % à 100 % en FLAME_LIT_T s ; relâché, il S'ÉTEINT en FLAME_OUT_T s
  // (raccourcit + s'efface — lu par drawEvoFX). La hitbox ne bouge PAS.
  if (runEvo?.id === 'flammes') {
    if (firing || ship.dash.on) { flameLit = Math.min(1, flameLit + wdt / FLAME_LIT_T); flameOutT = 0; }
    else if (flameLit > 0) { flameOutT += wdt; if (flameOutT >= FLAME_OUT_T) { flameLit = 0; flameOutT = 0; } }
  } else if (flameLit !== 0) { flameLit = 0; flameOutT = 0; } // plus de FLAMMES : le jet meurt

  // ——— X22 L'ESCADRILLE EN PIQUÉ : plus de tir FORMÉ — les héros débloqués
  // traversent l'écran par passages (raidTick : horloge, annonce, couloirs et
  // plombs passifs). Le dégât MORD l'anneau de DPS (c'est de l'artillerie).
  // Le CLONE (compétence) n'est PAS concerné — il tire SON double. ——————————
  raidTick(wdt);

  // ——— X10c : LA MANA, les horloges de compétence et ACHAT AUTO ——————————
  // La mana se recharge avec le TEMPS (MANA_REGEN/s — FIXE). Le pilote du banc
  // (`aim`) utilise ACHAT AUTO et lance les compétences dès qu'elles sont
  // prêtes (spec X10c) ; l'interrupteur du joueur achète, lui aussi. Le « coin »
  // est LIMITÉ (pilotCoinAt) — jamais à 60 Hz. Zéro allocation : compteurs.
  // X13e REPLI : dans le dixième BAS l'aire est CALME… mais la mana ne monte
  // PLUS (le repos se paie — l'indicateur du HUD le barré dit pourquoi).
  if (atlRun.mana < MANA_MAX && ship.y <= H * ZONES.repliF)
    atlRun.mana = Math.min(MANA_MAX, atlRun.mana + MANA_REGEN * treeFx.manaMul * wdt); // X11c : MÉDITATION
  if (skT[1] > 0) skT[1] -= wdt; // MAIN D'OR
  // O1 — la MAIN D'OR porte LES DÉGÂTS (l'or qu'elle multipliait est mort) :
  // ×2 pendant sa durée, +½ par niveau de compétence et par niveau du nœud ✧.
  ship.midasK = skT[1] > 0 ? 2 + 0.5 * (skillLvl[1] + (treeFx.midasX ?? 0)) : 1;
  if (skT[2] > 0) skT[2] -= wdt; // CLONE
  if (skT[3] > 0) skT[3] -= wdt; // CRI DE GUERRE
  if (beamT > 0) beamT -= wdt;   // le rayon de la FRAPPE s'éteint
  if (BENCH_AIM) for (let i = 0; i < SKILLS.length; i++) trySkill(i); // O1 : le pilote lance dès que la mana prête (l'achat auto est mort)
  // X9b — `prestige=N` : le banc SIMULE N sauts quantiques (silencieux, ◆
  // dépensés À ORDRE FIXE — autoSpendRelics X11b-bis) dès la vague d'ouverture.
  if (BENCH && PRESTIGE_N > runJumps && state === 'playing' && swarm.wave >= SAUT_WAVE)
    doSaut(true); // → runJumps++ ; la course RECOMMENCE, plus forte
  if (skT[2] > 0) { // — CLONE : le double tire AVEC toi (horloge propre, pool de plombs)
    cloneCool -= wdt;
    if (cloneCool <= 0) {
      cloneCool = CLONE_CD;
      const t2 = strongestEnemy(); // visée comme l'ESSAIM — la menace la plus forte
      const cdmg = ship.shotBaseDmg() * (0.6 + 0.2 * skillLvl[2]) * PASSIVE_MUL; // le canon du double suit LE TIEN · X16c : le CLONE vise tout seul — passive
      const cx = ship.x - 38, cy = ship.y + 6;
      const cb = makeBullet(cx, cy, -BULLET_SPEED, ship.bulletColor, cdmg);
      stampRicochet(cb);       // X28 — TOUT REBONDIT : le plomb du CLONE rebondit
      if (t2) {
        const aa = Math.atan2(t2.y - cy, t2.x - cx);
        cb.vx = Math.cos(aa) * BULLET_SPEED;
        cb.vy = Math.sin(aa) * BULLET_SPEED;
      }
      cb.pierceNu = true; // comme la salve : les NUÉEs ne filtrent rien
      cb.ps = true;       // X16c : tir PASSIF (le double du CLONE)
      bullets.push(cb);
      noteDamage(cdmg);
    }
  }

  // ——— X2d : les horloges des BANDEAUX — « COLOSSE » et la file du CODEX
  // (une bannière à la fois, 2 s chacune ; les files meurent avec la partie).
  if (colosseT > 0) colosseT -= wdt;
  if (sectorT > 0) sectorT -= wdt; // X5b : le bandeau « SECTEUR n — NOM »
  // X9a LE CHRONOMÈTRE DE BOSS : le temps du boss tombe SOUS sa barre de vie
  // (dessin plus bas). Expire → le boss REPART : vague de FARM en boucle.
  const liveBoss = swarm.boss;
  if (liveBoss && !liveBoss.dead) {
    liveBoss.timeLeft -= wdt;
    // X16f — L'INVULNÉRABILITÉ DE PHASE COULE AUSSI EN TEMPS RÉEL : un boss
    // FIGÉ (STASE, ck=0 dans le temps local) ne dérémentationnait JAMAIS son
    // invulnT — l'onde de la phase 2 (66 % des PV) le rendait INTOUCHABLE
    // POUR TOUJOURS (mesure x16f-probe : plateau de dégâts ~20/s jusqu'au
    // chrono, puis farm en boucle). Le chrono et l'intangibilité partagent
    // LA MÊME horloge réelle : 1,2 s d'onde restent 1,2 s d'onde.
    if (liveBoss.invulnT > 0) liveBoss.invulnT -= wdt;
    if (liveBoss.timeLeft <= 0) bossTimeout(liveBoss);
  }
  if (codexT > 0) codexT -= wdt;
  // X13b : pendant un COMBAT DE BOSS, PAS de bulle codex — la bande du boss et
  // son combat se lisent seuls ; la file attendra la fin du siège.
  else if (codexQueue.length && !(swarm.boss && !swarm.boss.dead)) { codexCur = codexQueue.shift(); codexT = CODEX_T; }
  // X7a ANNONCES : une À LA FOIS — la file débite ici (3 max, voir announce).
  if (annT > 0) annT -= wdt;
  else if (annQueue.length) { annCur = annQueue.shift(); annT = ANN_T; }
  // X7a CHIFFRES DE DÉGÂTS : ils vieillissent en TEMPS DE JEU — le hitstop
  // les gèle avec le monde (le gel se voit À TRAVERS les chiffres).
  for (let i = 0; i < DMG_N; i++) { const s = dmgSlots[i]; if (s.t > 0) s.t -= wdt; if (s.pop > 0) s.pop = Math.max(0, s.pop - wdt * 3.5); } // PW1 §4 : le « pop » des gros coups REVIENT en ~0,3 s

  // ——— X2d LES MINES : un tir les DÉTRUIT (1 PV) avant la fuse — le pool
  // fait la boucle (16 slots nus) ; les tirs PERÇANTS en nettoyent plusieurs.
  {
    const ms = swarm.mines;
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      if (b.pooled || b.dead || b.tag === 'flipper') continue; // déjà consommé ce coup-ci — et LA BILLE DU FLIPPER TRAVERSE (flipBallTick la défend)
      for (let k = 0; k < ms.length; k++) {
        const m = ms[k];
        if (!m.live) continue;
        if (Math.abs(b.x - m.x) < 12 && Math.abs(b.y - m.y) < 14) {
          m.live = false; // neutralisée : PAS d'anneau — la contre-attaque paie
          particles.burst(m.x, m.y, '#aaff33', 8);
          play('ping');
          if (b.pierce === 0) { freeBullet(b); break; } // le plomb s'y use
        }
      }
    }
  }

  // ——— X27 ESCORTE (trait) : les escorteurs EN ORBITE avalent les tirs du
  // joueur AVANT la horde — leur vie (1,5 % de celle du boss) ne touche PAS
  // la barre ; un escorteur tombé revient 8 s plus tard (côté boss.js).
  {
    const be = swarm.boss;
    if (be && !be.dead && be.trESC && be.phase === 'fight') {
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        if (b.pooled || b.dead || b.tag === 'flipper') continue; // déjà consommé ce coup-ci — et LA BILLE DU FLIPPER TRAVERSE (flipBallTick la défend)
        for (let k = 0; k < be.bEsc.length; k++) {
          const s2 = be.bEsc[k];
          if (!s2.alive) continue;        // le mort revient (boss.js) — pas une cible
          const ddx = b.x - s2.x, ddy = b.y - s2.y;
          if (ddx * ddx + ddy * ddy > BTR.ESC_HIT_R2) continue;
          s2.hp -= shotDmg(b, be);        // le plomb MORD l'escorte — JAMAIS la barre
          s2.flash = 0.1;                 // flash au coup — même école que les pièces
          particles.burst(s2.x, s2.y, '#7ab8ff', 4);
          play('ping');
          if (s2.hp <= 0) { // détruit : il REVIENDRA — pas d'or, pas de vie retirée au boss
            s2.alive = false; s2.rt = BTR.ESC_BACK; be.escAlive--;
            particles.burst(s2.x, s2.y, '#bfe9ff', 10);
            play('enemyHit');
          }
          if (b.pierce === 0) { freeBullet(b); break; } // consommé par l'escorte — la lance, non
        }
      }
    }
  }

  // — Collisions projectile × ennemi (AABB indulgente ~15 %)
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    if (b.tag === 'flipper') continue; // ARB6b : LA BILLE DU FLIPPER se mord ELLE-MÊME (flipBallTick) — la horde ne la CONSOMME plus
    if (b.pooled || b.dead) continue; // REV-B : plomb DÉJÀ CONSOMMÉ plus tôt dans la frame (MINES, ESCORTE…) — sa mort est DIFFÉRÉE à compactBullets ; ne pas le mordre ENCORE
    for (let j = swarm.enemies.length - 1; j >= 0; j--) {
      const e = swarm.enemies[j];
      if (e.dead) continue; // déjà mourant : compacté en fin d'update, pas revu

      // X11a — LES SOUS-PARTIES DES NOUVEAUX BOSS mordent AVANT LA BOÎTE :
      // pylônes ANCRÉS hors de la boîte, têtes et plaies de l'Hydre au-dessus
      // du corps, faux reflets flanqués du Prisme, disque SOMBRE de l'Éclipse.
      // Le dégât voyage dans shotDmg (le plomb plein) ; subHit ne joue rien —
      // les effets (sons, étincelles) se posent ici. Zéro allocation.
      if (e.subHit) {
        const sub = e.subHit(b.x, b.y, shotDmg(b, e));
        if (sub !== BSUB.NONE) {
          if (sub === BSUB.PYLON || sub === BSUB.PYLON_KILL) { // BX5 : le NŒUD du métier mord — TOUTE source coupe la soie
            play(sub === BSUB.PYLON ? 'ping' : 'killBig', sub === BSUB.PYLON ? 1.4 : 0.9, 1);
            particles.burst(b.x, b.y, '#9df0b8', sub === BSUB.PYLON ? 4 : 12);
            if (sub === BSUB.PYLON_KILL) spawnPickLabel('NŒUD COUPÉ — 6 %', '#9df0b8', b.x, b.y - 24);
          } else if (sub === BSUB.GEN) { play('ping', 1.3); particles.burst(b.x, b.y, '#bfe9ff', 4); } // X16n : le GÉNÉRATEUR ENCAISSE (étincelle cyan pâle)
          else if (sub === BSUB.RUNE) { play('ping', 1.6); particles.burst(b.x, b.y, '#35e0ff', 12); } // BX1 : la RUNE ALLUMÉE a mordu — ×2 + fissure ×3 sur tout le mur · REV-B : plus de label « FISSURE ×3 » ici — boss.js affiche déjà un « ×3 » unique sur le mur
          else if (sub === BSUB.MUR) { play('tonk', 1.35); particles.burst(b.x, b.y, '#dfe9ff', 5); } // BX4 : la CRAIE s'écaille — le mur de l'ARCHITECTE ENCAISSE
          else if (sub === BSUB.MUR_MORT) { // BX4 : le mur est TOMBÉ — et s'il tombait PENDANT SON TRACÉ…
            play('killBig', 1.25, 1); particles.burst(b.x, b.y, '#ffffff', 14);
            if (e.archMiss) { spawnPickLabel('TRAIT RATÉ ×3 !', '#ffd166', b.x, b.y - 24); e.archMiss = false; } // la punition SE LIT (or)
            else spawnPickLabel('MUR ABAISSÉ', '#dfe9ff', b.x, b.y - 24); // hors tracé : la brèche est simple
          }
          else if (sub === BSUB.OEUFS) { play('pickGlass', 1.15); particles.burst(b.x, b.y, '#ff7bb0', 5); } // BX2 : la coquille ROSE s'écausse
          else if (sub === BSUB.OEUFS_MORT) { // BX2 : l'ŒUF ÉCLATE — et la punition se lit
            play('killBig', 1.5, 1); particles.burst(b.x, b.y, '#ffd1e8', 14);
            if (e.openState !== 2) spawnPickLabel('ŒUF CASSÉ', '#ff9fc6', b.x, b.y - 24); // TXT7 — pas de « ŒUF CASSÉ » sur l'ŒUF DORÉ : openState === 2, la fenêtre s'ouvre dans la même frame (son + particules gardés)
          }
          else if (sub === BSUB.CH_TETE) { // BX3 : la tête ÉVEILLÉE de la chimère a mordu — les GRANDS moments seulement (pas le spam des morsures)
            play('coreHit', 1.2); particles.burst(b.x, b.y, '#ffcf5c', 8);
            if (e.chiBrutal || e.chiBrkI) {
              spawnPickLabel(e.chiBrutal ? 'POINT FAIBLE ×2 !' : 'TÊTE BRISÉE !', '#ffcf5c', b.x, b.y - 26);
              e.chiBrutal = false; e.chiBrkI = 0; // consommés — le label ne se répète pas
            }
          }
          else if (sub === BSUB.TETE) { // BX6 : le sang vert de l'Hydre · HYDm : une tête MORDUE (sa morsure en cours) est ÉTOURDIE — ×2 + repli 3 s côté boss.js : libellé COURT, PAS de barre dorée
            play('coreHit'); particles.burst(b.x, b.y, '#5ad63e', 6);
            const hb = swarm.boss; // la gueule PROCHE du tir est en MORSDURE — c'est ELLE qui mord
            if (hb && hb.bites) for (let i = 0; i < hb.bites.length; i++) {
              const bs = hb.bites[i];
              if (!bs.on) continue;
              const tdx = b.x - bs.x, tdy = b.y - bs.y;
              if (tdx * tdx + tdy * tdy < (bs.r + HYD_SAI_M) * (bs.r + HYD_SAI_M)) { // HYD10 : « TÊTE ÉTOURDIE » UNE FOIS par étourdissement — au moment où la tête DEVIENT étourdie (drapeau PAR tête hydStunLbl ; retombé par le bloc HYD3b quand stunT atteint zéro — plus d'empilement tir après tir)
                const h = hb.heads && hb.heads[i]; // bites[i] ↔ heads[i] (pool alloué ensemble — HYD3a)
                if ((!h || h.stunT > 0) && !hydStunLbl[i]) { hydStunLbl[i] = true; spawnPickLabel('TÊTE ÉTOURDIE', '#a5c39b', b.x, b.y - 24); }
                break; }
            }
          }
          else if (sub === BSUB.PLAIE) { play('pickGlass'); particles.burst(b.x, b.y, '#ffd166', 8); } // HYDm — MUET : plus de libellé « CAUTÉRISÉ » (le champ mourra côté boss.js, HYD4a) — le jus reste
          else if (sub === BSUB.FAUX) { play('tonk'); particles.burst(b.x, b.y, '#9ff3ff', 8); }
          else if (sub === BSUB.REFLET) { play('tonk', 1.25); particles.burst(b.x, b.y, '#ffffff', 6); } // BX7 : la facette CLAIR RENVOIE — le rayon coloré naît côté boss
          else if (sub === BSUB.FACETTE) { play('pickGlass', 1.35); particles.burst(b.x, b.y, e.accent || '#ffd166', 10); } // BX7 : la facette SOMBRE ABSORBE — ×2, la série avance
          else if (sub === BSUB.RAYBLOQ) { play('tonk', 1.7); particles.burst(b.x, b.y, '#b48cff', 4); } // BX7 : le RAYON des jumeaux BLOQUE le tir
          else if (sub === BSUB.VOILE) { continue; } // BX7 ph.3 : la facette N'EXISTE PAS — le tir TRAVERSE (ni consommé, ni boîte)
          else { play('tonk'); particles.burst(b.x, b.y, '#3a3560', 4); } // SOMBRE : il n'a RIEN pris
          gelTouch(e, b);
          // Q1 (v0.49.4) — LE CHEMIN FAUTIF DU BOSS FANTÔME : une PIÈCE
          // (pieceHit → book) ou un PYLÔNE (this.hit de la fee, TISSERAND) peut
          // TUER le boss ICI — dead = true sans que personne ne paie sa fin.
          // Le TISSERAND des journaux (vagues 22 et 66 : dead:true,
          // dansListe:false) tombait ainsi SANS onEnemyKilled : swarm.boss
          // restait MORT dans la référence, le compactage l'ôtait de la liste
          // sans la toucher, et la porte `!this.boss` (salves, sauts, vagues)
          // restait BLOQUÉE — seul le garde X29 débloquait.
          if (e.isBoss && e.dead) onEnemyKilled(e); // la MÊME fin de boss : trophée, coffre, souffle…
          if (b.pierce > 0) b.hitArr.push(e); // la lance glisse dans les détroits
          else { freeBullet(b); break; }      // consommé par la pièce (retrait différé)
          continue;
        }
      }

      // BXAc — LE MUR « EST » LA BANDE : sa boîte de collision va de y = 0 AU
      // bord bas de la bande-piston (monoBandY), sur TOUTE la largeur : quand
      // la bande descend le mur s'allonge — un tir qui touche LE MUR mord le
      // boss, là où il touche la façade. Pas de ×0,85 : c'est LA bande DESSINÉE.
      let cyB = e.y; // centre vertical du test — le MUR n'est PAS centré sur son corps
      let hw, hh;    // demi-largeur / demi-hauteur de la boîte de collision
      if (e.isBoss && e.kind === 'monolith') {
        hw = W / 2 + b.w / 2; // pleine largeur — tout plomb au droit du mur mord
        hh = (e.monoBandY ?? MONO_WALL_H) / 2 + b.h / 2; // de y = 0 au bord bas mobile (monoBandY)
        cyB = (e.monoBandY ?? MONO_WALL_H) / 2; // ancrée en HAUT : le mur pousse vers le bas avec la bande
      } else {
        hw = ((e.t.w + b.w + (b.aig ? AIG_MARGIN * (e.t.w > 56 ? 1 : AIG_SMALL) : 0)) / 2) * 0.85; // X16d : la marge des AIGUILLES fines suit LA GROSSEUR de la cible (sinon le corridor les ratait)
        hh = ((e.t.h + b.h) / 2) * 0.85;
      }
      if (Math.abs(b.y - cyB) >= hh) continue;
      // V1 — LA SCISSION A SA HITBOX : la Chimère ph3 présente DEUX boîtes
      // (une par moitié, même largeur) ; on teste la distance à la PLUS PROCHE
      // — un tir sur une moitié compte pour la barre commune (e.hit). Avant :
      // les deux triangles dérivent à ±58 px pendant que la boîte restait au
      // centre → les tirs passaient ENTRE les moitiés. Le cœur, lui, reste
      // au centre (la reward du ×3 ne bouge pas).
      const dx = (e.isBoss && (e.splitL !== 0 || e.splitR !== 0))
        ? Math.min(Math.abs(b.x - e.x - e.splitL), Math.abs(b.x - e.x - e.splitR))
        : Math.abs(b.x - e.x);
      // X7c — LE CANON SE TESTE AVANT LA BOÎTE DU CORPS : ses triangles vivent
      // à ±56 px du centre, HORS de la boîte (hw ≈ 43) — avant, seul un fil de
      // ~4 px mordait et la visée « sous le canon » ratait TOUT (dps ≈ 0).
      const cannonBite = e.t.behavior === 'colosse' && colosseCannonHit(b, e);
      if (dx < hw || cannonBite) {

        // PHANTÔME : en phase fantôme, il laisse passer les tirs (silencieux).
        if (!e.solid()) continue;

        // Cœur fragile du boss : y viser rapporte ×3 (les deux branches).
        // X11a : le cœur PORTE son décalage (l'Éclipse le met sur le CLAIR).
        const core = e.isBoss && Math.hypot(b.x - e.x - (e.coreOffX ?? 0), b.y - e.y) < (e.coreR ?? 0);

        // X2b BOUCLIER FRONTAL (BASTION) : l'arc de demi-cercle orienté vers le
        // BAS ne laisse passer QUE ce qui mérite de passer — ricochets PRISME
        // (`bounced`), missiles GUIDÉS (`homing`) et tirs arrivant de CÔTÉ
        // (|vx| trop grand vs. la verticale : angle > ±60°). Un tir bloqué
        // flamboie l'arc (« tonk ») sans faire de dégât. X9a-bis : l'ARC
        // ENCAISSE — chaque tir frontal le fissure (3 états CUITs) ; au 6e il
        // SE BRISE (éclat + verre) et le Bastion devient vulnérable de face.
        const blocked = e.t.frontShield && e.arcHp > 0 && !b.homing && !b.bounced &&
          b.vy < 0 && Math.abs(b.vx) <= -b.vy * SHIELD_TAN60;

        // X2c LE LIEN DU TISSEUR : allié RELIÉ → INVULNÉRABLE — le tir REBONDE
        // avec une étincelle violette. La parade : tuer le tisseur D'ABORD.
        if (e.linked) {
          particles.burst(b.x, b.y, '#b06cff', 3); // étincelle du lien
          play('ping');
          if (b.pierce > 0) b.hitArr.push(e); // la lance glisse sans mordre
          else { freeBullet(b); break; }      // consommé par le lien (retrait différé)
        } else if (e.t.behavior === 'reflect' && e.mirrorDown) {
          // X2d LE REFLET : la face miroir est vers le BAS (±50°) → RENVOI —
          // le tir redevient ENNEMI (argent, vitesse conservée) et retombe.
          // Le dos et les côtés restent vulnérables PLEIN POTAGE.
          particles.burst(b.x, b.y, '#cfd8e6', 4); // étincelle d'argent
          play('tonk');                            // le « clink » du miroir
          const rb = makeBullet(b.x, b.y, Math.abs(b.vy)); // renvoyé vers le BAS
          rb.vx = b.vx;        // l'angle d'attaque se lit : il repart retourné
          rb.color = '#cfd8e6'; // argent : ce tir est ENNEMI maintenant
          rb.eb = true;        // X13f : …orbe cuite comme tous les tirs ennemis
          ebullets.push(rb);   // recyclé du POOL : zéro new, zéro GC
          freeBullet(b); break; // le tir d'origine est consommé (retrait différé)
        } else if (cannonBite) {
          // X2d LE COLOSSE : un CANON a mordu — il encaisse PLEIN (la garde
          // ×0,5 est au corps). Tant qu'un canon vit, le corps attend.
          if (b.pierce > 0) b.hitArr.push(e); // la lance glisse dans le détroit
          else { freeBullet(b); break; }      // consommé par le canon (retrait différé)
        } else if (blocked) {
          e.shieldFlash = SHIELD_FLASH_T; // flash 0,1 s — pur juice lisible
          play('tonk');
          particles.burst(b.x, b.y, '#bfe9ff', 4); // étincelle cyan pâle
          e.arcHp--; // X9a-bis : l'arc Encaisse — au 6e tir, il SE BRISE
          if (e.arcHp <= 0) { // …éclat de verre + le son du cristal qui craque
            play('pickGlass');
            particles.burst(e.x, e.y - 8, '#bfe9ff', 12);
          }
          if (b.pierce > 0) b.hitArr.push(e); // la LANCE traverse sans mordre
          else { freeBullet(b); break; }      // consommé par l'arc (retrait différé)
        } else if (b.pierce > 0) {
          // Lance : transperce sans s'arrêter, mais ne frappe chaque ennemi
          // qu'une seule fois (hitArr) et se brise après 3 impacts.
          if (b.hitArr.includes(e)) continue;
          b.hitArr.push(e);
          const dd0 = shotDmg(b, e); // X1 : le 1er touché prend le PLEIN…
          const killed = e.hit(dd0);
          addDmg(dd0, b.ps ? 1 : 0); // X16c : la sonde par source (b.ps = tir passif)
          if (b.det && b.det === detId) { // X16c : l'ÉCLAT compte pour SA détonation
            detHits++;
            const ddx = e.x - b.detX, ddy = e.y - b.detY;
            const dd2 = Math.max(0, Math.hypot(ddx, ddy) - Math.min(e.t.w, e.t.h) * 0.5); // X16c-bis : jusqu'AU BORD
            if (dd2 > detDist) detDist = dd2;
          } // X16c : le RECUL est mort — la lance transperce SANS repousser
          if (core) { particles.burst(b.x, b.y, '#ffd166', 8); play('coreHit'); }
          else if (!killed) { particles.burst(b.x, b.y, e.t.color, 5); play('enemyHit'); }
          if (killed) { onEnemyKilled(e); } // dead = true ; compacté plus bas
          if (killed && b.ret && cardStats.epineP) // Q2a ÉPINE : le tir RENVOYÉ qui tue fait EXPLOSER l'ennemi — zone 60 px
            G.blastAt(e.x, e.y, 60, ship.shotBaseDmg() * ship.dmgAct, 0);
          if (killed && b.homing && treeFx.k_frag) fragMini(b, e); // ARB3 FRAGMENTATION (la lance aussi : un missile PERCEUR qui tue)
          gelTouch(e, b); // X4b GEL : la lance ralentit AUSSI (par ennemi traversé)
          staseTouch(e); // X16c STASE : chaque coup peut FIGER l'ennemi
          if (b.twin && !b.nue && cardStats.nueeP) { b.nue = 1; G.zapChain(b.x, b.y, ship.shotBaseDmg() * 0.4, 2, cardStats.glaceeP); } // G2 NUÉE : l'ÉCHO qui touche lance TOUJOURS un éclair (40 %) — UNE fois
          if (b.zapJ && !b.zaped) { b.zaped = 1; zapHop(b.x, b.y, b.dmg * MISIS_W / (b.zapJ || 3) * (ship.evoBoost ?? 1), b.zapJ, 0.2); } // X16d MISSILES ÉLECTRIQUES : l'éclair SE RÉPART sur 3 · X16i : RENFORT · X16i2 : UNE FOIS par missile + chute ×0,3 par saut
          if (critNow && cardStats.critBlast) G.blastAt(e.x, e.y, FRAG_R, FRAG_DMG, 0); // X4b duo · X16c : né du tir — ACTIF
          if (cardStats.flMig && ship.surge > 0) G.zapNearest(e.x, e.y, b.dmg * 0.5); // X14c1 RICOCHET DE SALVE : le second touché (50 %)
          if (b.boom) { obusContact(b, e.x, e.y); freeBullet(b); break; } // X16e : l'obus qui TOUCHE EXPLOSE PLEINEMENT ici — zone detoR + MÊMES éclats que le relâchement, UNE seule fois, puis DISPARAÎT · X10b/X14c1/X14d : la petite zone EST LA pleine détonation
          b.dmg *= (b.aig ? AIG_PW : PERCE_DMG_W); // …puis chaque ennemi TRAVERSÉ coûte son poids (X1 — et l'AIGUILLE est FRAGILE : −65 %)
          b.pierce--;
          if (b.pierce <= 0) {
            particles.burst(b.x, b.y, b.color, 6); // la lance se brise (AVANT recyclage :
            freeBullet(b);                         // b.x/b.y/color doivent être lus vivants)
            break; // ← le retrait est Différé à compactBullets ; sinon la boucle
                    // ennemis continuerait sur un tir déjà libéré (double free)
          }
        } else {
          const dd0 = shotDmg(b, e);
          const killed = e.hit(dd0);
          addDmg(dd0, b.ps ? 1 : 0); // X16c : la sonde par source (b.ps = tir passif)
          if (b.det && b.det === detId) { // X16c : l'ÉCLAT compte pour SA détonation
            detHits++;
            const ddx = e.x - b.detX, ddy = e.y - b.detY;
            const dd2 = Math.max(0, Math.hypot(ddx, ddy) - Math.min(e.t.w, e.t.h) * 0.5); // X16c-bis : jusqu'AU BORD
            if (dd2 > detDist) detDist = dd2;
          } // X16c : le RECUL est mort — le plomb mord SANS repousser
          if (core) { particles.burst(b.x, b.y, '#ffd166', 8); play('coreHit'); }
          else if (!killed) { particles.burst(b.x, b.y, e.t.color, 5); play('enemyHit'); }
          if (killed) onEnemyKilled(e); // score, effets, splits & drops (boss inclus)
          if (killed && b.ret && cardStats.epineP) // Q2a ÉPINE : le tir RENVOYÉ qui tue fait EXPLOSER l'ennemi — zone 60 px
            G.blastAt(e.x, e.y, 60, ship.shotBaseDmg() * ship.dmgAct, 0);
          if (killed && b.homing && treeFx.k_frag) fragMini(b, e); // ARB3 FRAGMENTATION : le missile qui tue ÉCLATE en 2 minis
          gelTouch(e, b); // X4b GEL : le plomb touché pose son ralentissement
          staseTouch(e); // X16c STASE : chaque coup peut FIGER l'ennemi
          if (b.twin && !b.nue && cardStats.nueeP) { b.nue = 1; G.zapChain(b.x, b.y, ship.shotBaseDmg() * 0.4, 2, cardStats.glaceeP); } // G2 NUÉE : l'ÉCHO qui touche lance TOUJOURS un éclair (40 %) — UNE fois
          if (b.ice) e.addFrost(FROST.GLACE); // X16k GLACE : la bille de gel AJOUTE à la jauge de ce qu'elle touche
          if (b.zapJ && !b.zaped) { b.zaped = 1; zapHop(b.x, b.y, b.dmg * MISIS_W / (b.zapJ || 3) * (ship.evoBoost ?? 1), b.zapJ, 0.2); } // X16d MISSILES ÉLECTRIQUES : à l'impact, un éclair SE RÉPART sur 3 · X16i : RENFORT · X16i2 : UNE FOIS par missile + chute ×0,3 par saut
          if (critNow && cardStats.critBlast) G.blastAt(e.x, e.y, FRAG_R, FRAG_DMG, 0); // X4b duo · X16c : né du tir — ACTIF
          if (cardStats.flMig && ship.surge > 0) G.zapNearest(e.x, e.y, b.dmg * 0.5); // X14c1 RICOCHET DE SALVE : le second touché (50 %)
          if (b.boom) { obusContact(b, e.x, e.y); freeBullet(b); break; } // X16e : l'obus qui TOUCHE EXPLOSE PLEINEMENT ici — zone detoR + MÊMES éclats que le relâchement, UNE seule fois, puis DISPARAÎT · X10b/X14c1/X14d : la petite zone EST LA pleine détonation

          // PRISME : le tir rebondit vers l'ennemi suivant au lieu de mourir —
          // R3a : `rich` est un COMPTEUR porté par le tir (niveau du module),
          // plus un booléen global au vaisseau.
          if (b.rich > 0 && b.pierce === 0) {
            const nxt = ricochetTarget(b, e);
            if (nxt) {
              b.rich--;
              const wasBounced = b.bounced; // X14c1 BILLARD : le guidage vient APRÈS un rebond
              b.bounced = true;    // X2b : marqué « rebondi » — il passera les boucliers
              if (cardStats.riBille2) { // X14c1 BILLE ÉCHO : la mini du rebond — 30 %, guidée
                const mb = makeBullet(b.x, b.y, -BULLET_SPEED * 0.5, PATRONS.cer.couleur, b.dmg * 0.3);
                mb.w = 6; mb.h = 12;   // '#2f7bff|6x12' — CUIT comme sa mère
                stampRicochet(mb);     // X28 — TOUT REBONDIT : la mini de BILLE ÉCHO rebondit
                mb.homing = true; mb.tgt = nxt; mb.life = 1.2;
                bullets.push(mb); trimHoming(); // le pool a déjà réservé — zéro allocation
              }
              // X14d : `b.prw` — la BILLE du RICOCHET mord `+10 %/niveau PRISME`
              // de PLUS à chaque rebond (table MODULE_GUN) ; les autres tirs
              // gardent la loi de X1 (70 %) ou la carte REBOND RICHE (80 %).
              b.dmg *= (cardStats.riRiche ? 0.8 : PRISME_DMG_W) * (b.prw ?? 1); // X14c1 REBOND RICHE : 80 % — sinon les 70 % de X1
              if (treeFx.k_billard && b.tag === 'bille') b.dmg *= 1.2; // ARB4 BILLARD (rebonds III) : chaque rebond GROSSE la bille de +20 % — celui-ci est d'ENNEMI
              if (cardStats.riBillard && wasBounced) { b.homing = true; b.tgt = null; } // X14c1 BILLARD : guidé comme un missile
              if (!b.tag) b.color = PATRONS.hex.couleur; // X4a : le ricochet porte la COULEUR de son patron — sauf LA BILLE du RICOCHET, qui garde SON BLEU
              const sp = Math.hypot(b.vx, b.vy);
              const a = Math.atan2(nxt.y - b.y, nxt.x - b.x);
              b.vx = Math.cos(a) * sp;
              b.vy = Math.sin(a) * sp;
              if (b.ice && b.rich + b.wb <= 0) { iceBreak(b); freeBullet(b); } // X16d GLACE : au DERNIER rebond, la bille SE BRISE en 3 éclats (35 %)
              break; // le tir poursuit sa vie : l'ennemi suivant viendra
            }
          }
          // B : tir de BASE vs NUÉE — s'il reste des nuées à déchirer (max 4),
          // le tir ne s'arrête PAS : il poursuit sur l'ennemi suivant de ce
          // passage (le nuage se fend comme du papier, satisfaction comprise).
          if (b.pierceNu && e.t.chain && b.nuKills < 4) {
            b.nuKills++;
            continue; // j descend : le tir garde sa vie, la prochaine nuée paiera
          }

          // X14d — PRISME × TRAQUEUR : le missile EMPORTÉ par l'impact crache
          // ses ÉCLATS (1 par niveau, vers la menace la plus proche — 40 %).
          if (b.shards > 0) missileShards(b);
          if (b.ice && !b.broken) iceBreak(b); // X16d GLACE : la bille qui MEURT ici (plus de rebond) SE BRISE aussi

          if (!b.mgoing) freeBullet(b); // consommé au premier impact : retiré par compactBullets · ARB4 AIMANT : en RETOUR vers la coque, elle ne se Consomme PLUS (elle BALAIE)
          break;
        }
      }
    }
  }

  // — Collision ennemi × vaisseau (sauf invincibilité ou phase FANTÔME)
  if (ship.invincible <= 0 && ship.ghost <= 0) {
    // ARB4 INARRÊTABLE (élan III) : à PLEINE VITESSE — ruée EN COURS ou vol
    // rapide (≥ 480 px/s mesurés sur la frame : ship.pvx/pvy) — le contact ne
    // mord PAS la coque. La lecture : une étincelle VERTE à la proue.
    const pleinV = treeFx.k_inarre && (ship.dash.on || Math.abs(ship.pvx) + Math.abs(ship.pvy) > 480);
    for (let j = swarm.enemies.length - 1; j >= 0; j--) {
      const e = swarm.enemies[j];
      if (e.dead) continue;
      if (Math.abs(e.x - ship.x) < ((e.t.w / 2 + ship.halfW)) * 0.8 &&
          Math.abs(e.y - ship.y) < ((e.t.h / 2 + ship.halfH)) * 0.8) {
        if (e.isBoss || e.t.behavior === 'colosse') { // ni boss NI COLOSSE : le contact ne les efface pas — ils encaissent et rendent la monnaie
          particles.burst(e.x, e.y + 24, e.t.color, 16);
          if (pleinV) particles.burst(ship.x, ship.y + 24, '#7cc914', 4); // ARB4 INARRÊTABLE : le contact GLISSE
          else contactHurt(); // le bouclier peut encaisser à la place d'une vie — PW2 : PAS en déferlante
          break;
        }
        if (ship.hull === 'belier') { // X10b LE PERCUTÉ : le bélier PERCUTE —
          if (ramT <= 0) {            // l'ennemi mord en retour, mais le COMBO
            ramT = RAM_TICK;          // TIENT (pas de hitShip : c'est lui qui punissait)
            const dmg = ship.shotBaseDmg() * RAM_MUL * ship.mfx.ramMul;
            particles.burst(e.x, e.y, PATRONS.spi.couleur, 6); // l'éclat de la corne
            play('enemyHit');
            if (e.hit(dmg, true, 0)) { // percé : ça tombe
              onEnemyKilled(e);
              // ARB4 BROYEUR (brutalité III) : l'ennemi tué au contact EXPLOSE.
              if (treeFx.k_broyeur) G.blastAt(e.x, e.y, 80, ship.shotBaseDmg() * 1.5, 0);
            }
          } else if (treeFx.k_epines) {
            // ARB4 ÉPINES (blindage III) : PERCUTÉ EN RECHARGE — l'ennemi qui
            // TOUCHE la coque prend 300 % du plein canon (et les épines percent).
            const dE = ship.shotBaseDmg() * 3;
            particles.burst(e.x, e.y, PATRONS.spi.couleur, 5);
            play('enemyHit');
            if (e.hit(dE, true, 0)) { // percé par les épines : ça tombe
              onEnemyKilled(e);
              if (treeFx.k_broyeur) G.blastAt(e.x, e.y, 80, ship.shotBaseDmg() * 1.5, 0); // BROYEUR aussi
            }
          }
          break; // un ennemi par frame — la horde cède sous la pointe
        }
        e.dead = true; // l'ennemi explose sur le vaisseau (compacté plus bas)
        particles.burst(e.x, e.y, e.t.color, 20);
        if (pleinV) particles.burst(ship.x, ship.y + 18, '#7cc914', 4); // ARB4 INARRÊTABLE
        else contactHurt(); // le bouclier peut encaisser à la place d'une vie — PW2 : PAS en déferlante
        break;
      }
    }
  }

  // — Tir ennemi × vaisseau : dévoré par un satellite, impact… ou GRAZE.
  for (let i = ebullets.length - 1; i >= 0; i--) {
    const b = ebullets[i];

    // X18c : l'ORBITEUR est MORT — son satellite qui absorbe les tirs a quitté
    // le vaisseau (RIEN ne tourne plus autour). Le MIROIR et le GRAZE restent.

    // MIROIR (capsule — X10a) : tout tir qui entre dans l'aura repart en sens
    // inverse — À NOUS. Plus de charges : la capsule DURE sa durée (DEFLECT.MIR_T,
    // cumulable). L'ARC du déflecteur, lui, ne teste que les ORBES (ci-dessous).
    if (ship.mirror > 0) {
      const dx = b.x - ship.x;
      const dy = b.y - ship.y;
      const d = Math.hypot(dx, dy);
      if (d < MIRROR_R && d > 0.5) {
        const sp = Math.hypot(b.vx, b.vy) || 200;
        b.vx = (dx / d) * sp; // direction : du vaisseau vers le tir, en partant
        b.vy = (dy / d) * sp;
        b.color = '#aefcf6';  // cyan joueur : ce tir est NÔTRE maintenant
        b.moved = true;       // transféré : compactBullets le retirera d'ebullets
        bullets.push(b);      // SANS le recycler — il repart vers les ennemis
        play('deflect');      // X10a : le même « ding » que l'orbe renvoyée
        continue;
      }
    }

    // Graze : le tir passe à portée de coque sans nous toucher — une seule
    // fois par tir, étincelles blanches à la clé (école Touhou/Ikaruga).
    // RÉSONANCE élargit la zone ; frôler entretient le combo sans le gonfler.
    // F1 — LE FRÔLEMENT PAIE : chaque frôlement remplit la JAUGE D'ULTIME
    // (2 %, 4 % à MOITIÉ du rayon — « de justesse »), hors multiplicateurs
    // Pouvoir ; l'arc blanc flashe 0,15 s autour de la coque. GRAZE_R (36)
    // × upGraze reste > 2 × la boîte réelle du vaisseau (14 × hitMul ≤ 1,25
    // × 0,9 ≈ 16 px) — la zone couvre largement la collision.
    {
      const gRad = GRAZE_R * ship.upGraze;
      const gDist = Math.hypot(b.x - ship.x, b.y - ship.y);
      if (!b.grazed && gDist < gRad) {
        b.grazed = true;
        score += GRAZE_POINTS;
        maintainCombo();
        if (PDV && shipHp < shipHpMax) shipHp = Math.min(shipHpMax, shipHp + PDV_GRAZE_HEAL); // ?pdv : frôler recharge la barre — l'esquive reste le meilleur jeu
        const gzJust = gDist < gRad / 2;                  // F1 : frôlement « DE JUSTESSE »
        grazeN++;                                         // F1 : compteur de partie (__probe gz)
        raidCharge = Math.min(1, raidCharge + (gzJust ? 0.04 : 0.02) * ultFF()); // F1 : la jauge se remplit — SANS le multiplicateur Pouvoir · SAUT2b : ×2
        ship.grazeArcT = 0.15;                            // F1 : l'arc blanc autour de la coque
        particles.burst(b.x, b.y, '#ffffff', gzJust ? 10 : 6); // F1 : plus de blancheur (3 → 6, 10 en justesse)
        if (gzJust && grazeLblT <= 0) { spawnPickLabel('JUSTESSE', '#ffffff', ship.x, ship.y - 64); grazeLblT = 1; } // F1 : 1 label max par seconde
        // C2 — GALVANISÉ (ex-PROXIMITÉ) : le frôlement ARME. Une pile de plus
        // (max 15), la fenêtre de 5 s se RAFRAÎCHIT ; shotDmg la MONNAIE.
        if (cardStats.galvP) { galvT = 5; if (galvStk < 15) galvStk++; }
        play('graze');
      // ARB6 AS DU MANCHE : le tir FRÔLÉ paie en CADENCE — +10 % la pile (×5 max,
      // fenêtre 3 s RAFRAÎCHIE à chaque frôlement). Le label dit la pile.
      if (runSpe === 'as-manche' && ship.gun === 'salve') { // REV-B : la spécialité de run n'a D'EFFET que sur son canon — l'extinction (fireAct) est gatée 'salve', sans la même garde les labels s'affichaient sans effet
        asT = 3; // la fenêtre se rafraîchit TOUJOURS (même au plafond)
        if (asStk < 5) { asStk++; spawnPickLabel(`CADENCE ×${asStk}`, '#e8f0ff', ship.x, ship.y - 52); }
      }
      // S2 : la jauge de SURCHARGE se remplissait ici (2-3 % par tir frôlé) — MORTE.
      for (let i = 0; i < BUS.graze.length; i++) BUS.graze[i](b); // cartes (R3b) — X4b : RIPOSTE lit LE tir frôlé
      } // F1 : fin du if-graze
    }   // F1 : fin du bloc GRAZE (portée calculée UNE fois, partagée par le if)

    if (ship.invincible <= 0 && ship.ghost <= 0 && // X14a1 : la morsure mord (l'esquive qui traversait les tirs est morte)
        Math.abs(b.x - ship.x) < (b.w / 2 + ship.halfW) * 0.9 &&
        Math.abs(b.y - ship.y) < (b.h / 2 + ship.halfH) * 0.9) {
      if (b.fx && BALB_FX[b.fx]) { // BAL-B — un tir PORTEUR D'EFFET ne retire PAS de vie : sa pénalité EST l'effet (le 2ᵉ RENOUVELLE, jamais de cumul)
        freeBullet(b); // retiré par compactBullets
        particles.burst(b.x, b.y + 6, BALB_FX[b.fx].col, 8); // l'éclat de la couleur de l'effet
        applyBalBfx(b.fx, b.owner && b.owner.isBoss ? b.owner : swarm.boss);
        if (PDV) hitShip(1); // ?pdv : un tir À EFFET mord AUSSI les PV (petit chip) — aucun projectile n'est gratuit
      } else {
        // X3b VAMPIRIQUE : SON tir a mordu le vaisseau → il regagne 20 % de ses
        // PV MAX (la morsure se paie : esquiver l'affame, le toucher le nourrit).
        const o = b.owner;
        if (o && o.aVampire && !o.dead) {
          o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.2);
          particles.burst(o.x, o.y, '#ff4d9e', 6); // la goutte du Sang
        }
        freeBullet(b); // retiré par compactBullets
        particles.burst(b.x, b.y + 6, POWERUPS.shield.color, 8); // S3 : impact de bouclier
        if (b.sig) sigBite(); // X13c : la signature mord — combo + canon à 50 %
        hitShip(pdvDmgOf(b)); // ?pdv : dégâts selon la taille du tir (défaut 1 hors pdv)
      }
    }
  }

  // ——— FX1 LES ZONES DE DANGER DES BOSS : un boss VIVANT peut exposer bo.dangers
  // (pool de ≤ 8 entrées — contrat MONO3) : 'ring' (onde circulaire en expansion,
  // rayon courant r, épaisseur w — FX5 : trou angulaire NOTCH0→NOTCH1, on Y PASSE),
  // 'band' (bande d'écrasement avec ENCOCHE sûre
  // entre notch0 et notch1 en x — 0 si pas d'encoche), 'beam' (laser : segment
  // (x0,y0)-(x1,y1) d'épaisseur w). FX3 : deux kinds de PLUS — 'disc' (DISQUE
  // centré (x, y) de rayon r : la FLAQUE au sol — lethal faux EN GÉNÉRAL) et
  // 'cone' (CÔNE : sommet (x, y), direction ang — 0 = droite, π/2 = bas —
  // demi-ouverture spread, longueur len ; le CŒUR est dedans). FX4 : 'spiral'
  // (SPIRALE : 1 à 6 bras enroulés autour du centre (x, y) — ang les fait
  // tourner, curl les enroule du rayon r au rayon len ; un bras = une courbe
  // θ(ρ) = ang + k·2π/arms + curl·(ρ−r)/(len−r) ; le CŒUR est À ≤ w/2 d'un
  // tracé). Mêmes règles :
  // lethal = cœur qui touche, graze = marge (fx + frôlement). La FLAQUE NON
  // LÉTALE excepte « UNE fois par passage » : DEDANS, elle applique son fx et
  // LE RÉ-APPLIQUE toutes les 0,6 s tant qu'on y reste (horloge fxDiscT — FX2
  // prolonge l'effet sans libellé répété). DÉQUERCHÉ ICI sans allocation ; le
  // DESSIN des zones reste à boss.js (son pool, ses formes). Test au CENTRE du
  // vaisseau (« calculs simples ») : le CŒUR d'une zone ouverte (lethal) = touché
  // COMME UN TIR — bouclier puis vie, invulnérabilité habituelle, la CHARGE du
  // Bélier rend INTOUCHABLE. Le FRÔLEMENT (vraiment hors zone, à moins de
  // `graze` px du bord) applique son effet fx et compte comme un frôlement de
  // tir (jauge d'ultime, arc blanc — école F1). UN PASSAGE = UNE FOIS : mémorisé
  // par index jusqu'à ce que `on` redevienne faux (nouveau boss → mémoriaux NEUFS).
  {
    const dbo = swarm.boss;
    if (dbo && !dbo.dead) {
      // FX1 §3 — LE JUICE DES COUPS DU BOSS : bo.fxHit est un DRAPEAU à usage
      // unique — LU ICI PUIS REMIS À 0. 1 = coup moyen (gel 40 ms + secousse
      // 0,25 + flash local léger) ; 2 = GROS coup (gel 90 ms + secousse 0,6 +
      // PUNCH-ZOOM ×1,04 qui revient en 0,25 s + ABERRATION chromatique 0,2 s).
      // « Secousses réduites » : ni zoom ni aberration, secousse ÷3 — « Flashs
      // réduits » coupe déjà la flash locale (spawnFlash) et le mini-zoom.
      if (dbo.fxHit) {
        const big = dbo.fxHit >= 2;
        hitstop(big ? 0.09 : 0.04, 0); // le gel — flash plein écran réservée aux vrais élans
        const amp = big ? 0.6 : 0.25;
        shake = Math.max(shake, reducedShake ? amp / 3 : amp); // X7a au triple
        if (!big) spawnFlash(ship.x, ship.y, 80);              // la flash locale LÉGÈRE du coup moyen
        else if (!reducedShake) { fxPunchT = 0.25; fxAberrT = 0.2; } // le GROS coup se REGARDE
        dbo.fxHit = 0;                                          // une lecture — une remise à zéro
      }
      const dng = dbo.dangers;
      if (dng && dng.length) {
        if (fxDangerBoss !== dbo) { fxDangerBoss = dbo; dangerOnce.fill(false); fxDiscT.fill(-1); } // un autre boss : REJOUER
        for (let i = 0; i < dng.length && i < dangerOnce.length; i++) {
          const dn = dng[i];
          if (!dn.on) { dangerOnce[i] = false; fxDiscT[i] = -1; continue; } // la zone s'éteint : le PROCHAIN passage repart
          const flaque = dn.kind === 'disc' && !dn.lethal; // FX3 — LA FLAQUE (disque NON létal) : pas une morsure, un LIEU qui mord
          if (!flaque && dangerOnce[i]) continue;           // déjà touché / frôlé PENDANT ce passage — la FLAQUE, elle : son DEDANS se ré-évalue (toutes les 0,6 s)
          let ins = false, bd = 9e9; // dans le CŒUR ? distance au bord (0 ou moins si dedans) ?
          if (dn.kind === 'ring') { // L'ANNEAU : anneau centré de rayon courant r, épaisseur w
            const ddx = ship.x - dn.x, ddy = ship.y - dn.y;
            const dd = Math.sqrt(ddx * ddx + ddy * ddy);
            const ri = dn.r - dn.w / 2, ro = dn.r + dn.w / 2;
            ins = dd >= ri && dd <= ro;                     // DANS la bande de l'onde
            bd = Math.max(ri - dd, dd - ro, 0);             // hors bande : au bord le PLUS proche
            if (dn.notch1 > dn.notch0) {                    // FX5 — LE TROU DU PRISME : notch0/notch1 = angles du trou (rad) — DEDANS, on PASSE
              const a = Math.atan2(ddy, ddx);               // l'angle DU VAISSEAU autour du centre
              const m = (dn.notch0 + dn.notch1) / 2;        // le milieu du trou
              const h = (dn.notch1 - dn.notch0) / 2;        // sa demi-ouverture
              const dA = a - m;                             // l'écart au milieu du trou…
              const delta = Math.abs(Math.atan2(Math.sin(dA), Math.cos(dA))); // …ramené dans [0, π]
              if (delta <= h) {                             // DANS le trou : ni coup…
                ins = false;                                 // …le passage est SÛR
                bd = (h - delta) * dd;                      // …et on frôle SEULEMENT en rasant un BORD du trou (px)
              }                                             // HORS trou : rien ne change — l'anneau tue comme avant
            }
          } else if (dn.kind === 'band') { // LA BANDE : rectangle (x0,y0)-(x1,y1) — l'encoche SAUVE
            const dx = Math.max(dn.x0 - ship.x, ship.x - dn.x1, 0);
            const dy = Math.max(dn.y0 - ship.y, ship.y - dn.y1, 0);
            bd = Math.sqrt(dx * dx + dy * dy);              // 0 : le point EST dans (ou sur) le rectangle
            ins = bd === 0;
            if (ins && dn.notch1 > dn.notch0) {             // l'ENCOCHE SÛRE (absente si notch0 = notch1 = 0)
              const n0 = Math.min(dn.notch0, dn.notch1), n1 = Math.max(dn.notch0, dn.notch1);
              if (ship.x >= n0 && ship.x <= n1) ins = false; // dans l'encoche : ni coup NI frôlement
            }
          } else if (dn.kind === 'disc') { // FX3 — LE DISQUE : la flaque au sol, centrée (x, y) de rayon r
            const ddx = ship.x - dn.x, ddy = ship.y - dn.y;
            const dd2 = ddx * ddx + ddy * ddy;              // au CARRÉ — le cœur ne paie PAS de racine
            ins = dd2 <= dn.r * dn.r;                       // DEDANS le disque (le CŒUR des autres kinds)
            bd = Math.sqrt(dd2) - dn.r;                     // hors disque : la distance au bord (≤ 0 dedans — école ring)
          } else if (dn.kind === 'cone') { // FX3 — LE CÔNE : sommet (x, y), direction ang, demi-ouverture spread, longueur len
            const ca = Math.cos(dn.ang), sa = Math.sin(dn.ang); // 0 = droite · π/2 = bas (le répertoire du canvas)
            const vx = ship.x - dn.x, vy = ship.y - dn.y;   // DU SOMMET au vaisseau
            const along = vx * ca + vy * sa;                // la projection SUR L'AXE du cône
            const lat = -vx * sa + vy * ca;                 // l'offset LATÉRAL au bord
            const th = dn.spread >= Math.PI / 2 ? 1e9 : Math.tan(dn.spread); // demi-ouverture ≥ droit → le cône est une DEMI-BANDE
            ins = along >= 0 && along <= dn.len && Math.abs(lat) <= th * along; // le CŒUR : entre les DEUX bords, devant la gueule
            bd = ins ? -1 : Math.min(                       // le FRÔLEMENT se mesure le long des DEUX BORDS (raser un bord = frôler)
              segDist(ship.x, ship.y, dn.x, dn.y, dn.x + dn.len * Math.cos(dn.ang - dn.spread), dn.y + dn.len * Math.sin(dn.ang - dn.spread)),
              segDist(ship.x, ship.y, dn.x, dn.y, dn.x + dn.len * Math.cos(dn.ang + dn.spread), dn.y + dn.len * Math.sin(dn.ang + dn.spread)));
          } else if (dn.kind === 'spiral') { // FX4 — LA SPIRALE : 1 à 6 bras enroulés autour du centre (x, y) — ang les fait tourner, curl les enroule du rayon r au rayon len
            const sx = ship.x - dn.x, sy = ship.y - dn.y;    // DU CENTRE au vaisseau
            const rhoS = Math.sqrt(sx * sx + sy * sy);       // la distance au centre — LA seule racine du test
            if (rhoS < dn.r || rhoS > dn.len + dn.graze) {   // avant le trou du centre, après la fin : DEHORS
              ins = false; bd = 1e9;                         // ni morsure NI frôlement
            } else {
              const dl = dn.len - dn.r || 1e-6;              // l'enroulement paie (len > r — le contrat)
              const shipA = Math.atan2(sy, sx);              // l'ANGLE du vaisseau autour du centre
              const hw = dn.w / 2;                           // la moitié de l'épaisseur d'un bras
              let dArm = 1e9;                                // distance au bras LE PLUS PROCHE (l'arc)
              for (let k = 0; k < dn.arms; k++) {            // les bras en BOUCLE — zéro allocation
                const thB = dn.ang + k * 2 * Math.PI / dn.arms
                  + dn.curl * (rhoS - dn.r) / dl;            // θ(ρs) = ang + décalage du bras k + enroulement
                let dd = shipA - thB;                        // l'écart angulaire δ
                dd = Math.atan2(Math.sin(dd), Math.cos(dd)); // …ramené DANS [−π, π]
                const d = Math.abs(dd) * rhoS;               // distance au bras ≈ |δ| × ρs (l'arc)
                if (d < dArm) dArm = d;                      // LE bras le plus proche tranche
              }
              ins = dArm <= hw;                              // CŒUR : à ≤ w/2 d'un tracé
              bd = dArm - hw;                                // marge : ≤ 0 dedans (école ring) — frôlement à ≤ w/2 + graze
            }
          } else { // LE LASER ('beam') : le segment (x0,y0)-(x1,y1) d'épaisseur w
            const ex = dn.x1 - dn.x0, ey = dn.y1 - dn.y0;
            const L2 = ex * ex + ey * ey || 1;              // segment NOURRI : pas de division par zéro
            let t = ((ship.x - dn.x0) * ex + (ship.y - dn.y0) * ey) / L2;
            t = t < 0 ? 0 : (t > 1 ? 1 : t);               // la projection SUR le segment
            const px = dn.x0 + ex * t - ship.x, py = dn.y0 + ey * t - ship.y;
            bd = Math.sqrt(px * px + py * py) - dn.w / 2;  // au-delà de la peau du laser
            ins = bd <= 0;                                  // DANS le cœur du faisceau
          }
          if (flaque && ins) { // FX3 — DEDANS LA FLAQUE : « dedans » APPLIQUE l'effet, PUIS LE RÉ-APPLIQUE toutes les 0,6 s tant qu'on y reste — sans libellé répété (FX2 : le même effet ACTIF est PROLONGÉ, jamais re-libellisé)
            if (fxDiscT[i] < 0) { fxDiscT[i] = 0.6; if (dn.fx) applyBalBfx(dn.fx, dbo); } // le PROPRE DEDANS joue DÈS L'ARRIVÉE
            else if ((fxDiscT[i] -= wdt) <= 0) { fxDiscT[i] = 0.6; if (dn.fx) applyBalBfx(dn.fx, dbo); } // …puis toutes les 0,6 s
          } else if (ins && dn.lethal) { // LE CŒUR : touché COMME UN TIR — une seule fois par passage
            dangerOnce[i] = true;
            if (ship.dash.on || ship.invincible > 0 || ship.ghost > 0) continue; // Bélier INTOUCHABLE — invuln habituelle
            particles.burst(ship.x, ship.y + 6, '#ff9f43', 8); // l'éclat de la morsure (école des tirs)
            hitShip();                                          // bouclier puis vie — le reste est déjà dans hitShip()
          } else if (dn.graze > 0 && bd > 0 && bd <= dn.graze) { // LE FRÔLEMENT : hors zone, à portée du bord
            dangerOnce[i] = true;
            score += GRAZE_POINTS;          // comme le frôlement de tir existant (F1)
            maintainCombo();                // il ENTRETIENT la chaîne sans la gonfler
            grazeN++;                       // le compteur de partie (__probe gz)
            raidCharge = Math.min(1, raidCharge + 0.02 * ultFF()); // la jauge d'ultime MONTE — SANS le multiplicateur Pouvoir
            ship.grazeArcT = 0.15;          // l'arc blanc autour de la coque
            play('graze');
            if (dn.fx) applyBalBfx(dn.fx, dbo); // …et son EFFET (s'il n'est pas vide — la table tranche)
          }
          if (flaque && !ins) fxDiscT[i] = -1;  // FX3 — on SORT de la flaque : un NOUVEAU DEDANS rejouera (la MARGE, elle, reste UNE fois par passage)
        }
      }
    }
  }

  // ——— X10a ORBE × vaisseau : LE DÉFLECTEUR attrape, la coque encaisse.
  // Le pool FIXE d'orbes (24 slots) se boucle ici — zéro allocation. Un satellite
  // prêt AVALE l'orbe (école orbiteur) ; sinon l'ARC la renvoie en tir doré ;
  // hors arc, elle coûte son COMBO (pas une vie — les vies se perdent à la ligne).
  {
    const orbArr = liveOrbes(); // pool fixe lu en place — jamais recopié
    const gR2b = GRAZE_R * ship.upGraze; // zone de frôlement (carrée plus bas)
    for (let i = 0; i < orbArr.length; i++) {
      const o = orbArr[i];
      if (!o.live) continue;
      const dx = o.x - ship.x, dy = o.y - ship.y;
      const d2 = dx * dx + dy * dy;

      // X18c : l'ORBITEUR est MORT — plus de satellite qui AVALE les orbes
      // (RIEN ne tourne plus autour du vaisseau). GRAZE et ARC restent dessous.

      // Graze : l'orbe passe à PORTÉE de coque sans nous toucher — une seule
      // fois, et les cartes qui écoutent le BUS (CONTRE-ONDE DE GRAZE…) l'entendent.
      if (!o.grazed && d2 < gR2b * gR2b) {
        o.grazed = true;
        score += GRAZE_POINTS;
        // X14a1 : le graze ordinaire entreteint la chaîne — le bonus d'esquive
        // (+1 combo et DASH_MANA de mana) est MORT avec la ruée.
        maintainCombo();
        const ozJust = Math.sqrt(d2) < gR2b / 2;          // F1 : « DE JUSTESSE » pour l'orbe aussi
        grazeN++;                                         // F1 : compteur de partie (__probe gz)
        raidCharge = Math.min(1, raidCharge + (ozJust ? 0.04 : 0.02) * ultFF()); // F1 : la jauge d'ultime se remplit · SAUT2b : ×2
        ship.grazeArcT = 0.15;                            // F1 : l'arc blanc autour de la coque
        particles.burst(o.x, o.y, '#ffffff', ozJust ? 10 : 6);
        if (ozJust && grazeLblT <= 0) { spawnPickLabel('JUSTESSE', '#ffffff', ship.x, ship.y - 64); grazeLblT = 1; }
        play('graze');
        // S2 : l'ORBE frôlée remplissait AUSSI la jauge de SURCHARGE — MORTE.
        for (let k = 0; k < BUS.graze.length; k++) BUS.graze[k](o);
      }

      // LE DÉFLECTEUR : l'orbe ATTRAPÉE par l'arc REPART en tir doré — bien se
      // placer DEVIENT le geste d'adresse (×RET_MUL un plomb du joueur). La
      // capsule MIROIR renvoie TOUTE orbe, même hors arc ; MIROIR PERMANENT
      // ouvre l'arc à ±50° pour toujours (morsure ×2 — returnOrbe).
      const d = Math.sqrt(d2);
      if (d < DEFLECT_R + ORBE.R && d > 0.5) {
        const wide = ship.boucliers > 0 || cardStats.mirrorPerm; // X16b : arc élargi tant qu'un bouclier tient
        // X10b : l'arc de base est PROPRE à la classe (ORBE ±45°, BÉLIER ±40°).
        // X11c : ARC LARGE (arbre ✧) ouvre l'arc de TOUJOURS +6°/niveau.
        const halfDeg = (wide ? DEFLECT.WIDE : (ship.glass ? DEFLECT.GLAS : ship.arcHalf)) + treeFx.arcD;
        let da = Math.atan2(dy, dx) + Math.PI / 2; // 0 quand l'orbe est DROSSUS
        if (da > Math.PI) da -= Math.PI * 2; else if (da < -Math.PI) da += Math.PI * 2;
        // La marge angulaire de l'orbe elle-même (son rayon vu du vaisseau) —
        // une orbe qui EFFLEURE la butée compte comme ATTRAPÉE. X14a2 PARADE
        // (RICOCHET) : le bouclier PLEIN renvoie TOUTE orbe, hors arc compris.
        const parade = ship.gun === 'bille' && ship.actT > 0;
        if (Math.abs(da) <= halfDeg * Math.PI / 180 + Math.atan2(ORBE.R, d) ||
            ship.mirror > 0 || parade ||
            (cardStats.cueP && ship.cueSalves > 0)) { // X14c1 COUP DE QUEUE : TOUTE orbe touchée repart
          returnOrbe(o); // ×10 — la morsure TOTALE du déflecteur (RET_MUL)
          if (parade) { // PARADE RÉUSSIE : +5 MANA — et la suite est IMMÉDIATE
            atlRun.mana = Math.min(MANA_MAX, atlRun.mana + (cardStats.riMane ? 8 : PARADE_MANA)); // X14c1 PARADE GÉNÉREUSE : +8
            if (cardStats.cueP) ship.cueSalves = 3; // X14c1 COUP DE QUEUE : 3 billes ×2 + tout renvoi
            actCd = 0; // (l'orbite des orbes impose le rythme : relâcher, réappuyer)
          }
          continue;
        }
      }

      // HORS ARC : la coque ENCAISSE — combo à zéro + invuln 1 s (DEFLECT),
      // BUS.hurt pour les cartes qui écoutent la morsure. VAMPIRIQUE se nourrit.
      if (ship.invincible <= 0 && ship.ghost <= 0 && // X14a1 : la coque ENCAISSE les orbes (l'esquive qui les traversait est morte)
          Math.abs(dx) < (ORBE.R + ship.halfW) * 0.9 &&
          Math.abs(dy) < (ORBE.R + ship.halfH) * 0.9) {
        const ow = o.owner;
        if (ow && ow.aVampire && !ow.dead) {
          ow.hp = Math.min(ow.maxHp, ow.hp + ow.maxHp * 0.2);
          particles.burst(ow.x, ow.y, '#ff4d9e', 6); // la goutte du Sang
        }
        streak = 0;      // X10a : l'orbe reçue BRISE la série — c'est sa punition
        bossFlawless = false; // X13c : …et le « SANS FAUTE » du boss avec elle
        bOrbeRec++;      // …et le banc compte les orbes REÇUES
        o.live = false;
        particles.burst(o.x, o.y + 6, '#ff6a6a', 8); // l'éclat rouge du bouclier perdu
        for (let k = 0; k < BUS.hurt.length; k++) BUS.hurt[k](); // ÉPINE / FRÉNÉSIE
        ship.invincible = Math.max(ship.invincible, DEFLECT.INVULN);
        play('hurt');
        // Q2a MIROIR : la morsure REND LA MONNAIE — avec mirrorP (25/50/100 %),
        // UN plomb du joueur REPART vers son tireur (ou l'ennemi le plus
        // proche), aux dégâts d'un tir de base. Un déflecteur OFFENSIF.
        if (cardStats.mirrorP > 0 && Math.random() < cardStats.mirrorP) {
          const tgt = ow && !ow.dead ? ow : nearestEnemy(ship.x, ship.y);
          if (tgt) {
            const am = Math.atan2(tgt.y - ship.y, tgt.x - ship.x);
            const nb = makeBullet(ship.x, ship.y - 6, Math.sin(am) * BULLET_SPEED,
              COLORS.bullet, ship.shotBaseDmg() * ship.dmgAct * 3); // C2 MIROIR : le renvoi mord ×3
            nb.vx = Math.cos(am) * BULLET_SPEED; // la loi du plomb : vx posé À LA MAIN
            nb.pierceNu = true;                  // un tir de BASE traverse les NUÉEs
            bullets.push(nb);                    // le pool a déjà réservé — zéro allocation
            spawnFxLine(ship.x, ship.y - 6, tgt.x, tgt.y, '#ffffff', 0.15, false); // C2 : LE TRAIT BLANC qui repart vers le tireur
          }
        }
      }
    }
  }

  // — Bonus × vaisseau (ramassés en survolant ; AIMANT les attire de loin)
  for (let i = powerups.length - 1; i >= 0; i--) {
    const p = powerups[i];
    if (p.mag) { // X9d RESPIRATION : l'AIMANT TOTAL prend le relais — approche
      p.time += wdt;                    // exponentielle douce vers la coque (≤ 0,8 s)
      const k = Math.min(1, wdt * BREATH.MAG_K);
      p.x += (ship.x - p.x) * k;
      p.y += (ship.y - p.y) * k;
      p.baseX = p.x; // le flottement latéral ne doit plus lutter contre l'aimant
    } else p.update(wdt, ship); // L1 : chute de 0,4 s puis ENVOL vers la coque — le joueur n'a plus à aller les chercher
    if (!p.mag && ship.magnet > 0) { // attraction douce : le bonus glisse vers le vaisseau
      const d = Math.hypot(p.x - ship.x, p.y - ship.y);
      const magnetR = ship.magnet + (ship.mfx?.pollenR ?? 0); // O1 POLLEN I : les DRONES ATTAIRENT (rayon +60 px)
      if (d < magnetR && d > 1) {
        const pull = Math.min(d, 240 * wdt); // AIMANT : en X comme en Y — le
        p.baseX += ((ship.x - p.baseX) / d) * pull; // « flotter » du loot se
        p.y += ((ship.y - p.y) / d) * pull;         // negocie vers la coque
      }
    }
    if (Math.abs(p.x - ship.x) < 26 && Math.abs(p.y - ship.y) < 30) {
      applyPowerType(p.type, p.x, p.y); // S1/S3 : son par FAMILLE + étiquette de nom
      if (p.champLvl && MODULES[p.type]) applyPowerType(p.type, p.x, p.y); // X3.3 : capsule du CHAMPION → module niveau +2
      particles.burst(p.x, p.y, p.t.color, 14);
      powerups.splice(i, 1);
    } else if (p.dead) {
      powerups.splice(i, 1);
    }
  }

  // Le butin de boss se DRAINE avant la compaction : un boss mort dans la même
  // frame que son dernier saignement doit encore déposer ses bonus (la BOMBE,
  // plus haut, peut aussi faire saigner un boss — drainée comme il faut).
  tickBooms(wdt); // X3.2 : les anneaux EXPLOSIF partent 0,4 s après la mort
  drainBossDrops();

  // ——— COMPACTAGE UNIQUE des ennemis morts (swap-and-pop, une passe par
  // frame) : les kills ne « déplacent » plus le tableau en pleine boucle de
  // collision — et chaque cadavre part AU POOL (releaseEnemy : garde anti
  // double recyclage, le boss en dehors). Après bombes/chaînes/drainage.
  {
    const arr = swarm.enemies;
    for (let i = arr.length - 1; i >= 0; i--) {
      if (arr[i].dead) {
        releaseEnemy(arr[i]); // recyclé : la prochaine vague ne ré-alloue rien
        const last = arr.pop();
        if (i < arr.length) arr[i] = last;
      }
    }
  }

  // ——— COMPACTAGE UNIQUE des tirs (A6) : morts, libérés et transférés MIROIR
  // sortent du tableau d'un swap-and-pop — ebullets AVANT bullets (un tir mi-
  // roir quitte d'abord son ancien tableau, puis survit côté joueur). Aucun
  // splice en pleine boucle de collision : plus de décalages en cascade.
  compactBullets(ebullets);
  compactBullets(bullets);

  // X10b HIÉRARCHIE : au-delà de 40 projectiles, les impacts se TAISSENT —
  // la place visuelle reste aux ORBES et aux rayons fusionnés (densité ×0,5).
  particles.setScale(bullets.length + ebullets.length > 40 ? 0.5 : 1);

  // ——— Un seul « kill » PAR FRAME (A5) : le volume monte de ×1 à ×1,4 avec
  // la rafale courante — l'effet de groupe remplace l'empilement des voix.
  // L'anti-spam du synthétiseur (ms) fait le reste tout seul.
  if (killsSfx > 0) {
    // PW1 §5 — le pitch MONTE avec la SÉRIE (généralisé des nuées au « kill »
    // groupé) ; le volume continue de monter avec la rafale de la frame.
    play('kill', Math.min(1.5, 1 + Math.max(0, streak - 1) * 0.02), Math.min(1.4, 1 + (killsSfx - 1) * 0.13));
    killsSfx = 0;
  }
  killsF = 0; // le compteur de frame retombe : la rafale suivante repart à zéro
}

/** Boss : fait tomber les bonus promis aux paliers de vie franchis (boss.js). */
function drainBossDrops() {
  for (const e of swarm.enemies) {
    if (!e.isBoss || e.pendingDrops <= 0) continue;
    const n = e.pendingDrops;
    for (let k = 0; k < n; k++) { // éventail : les losanges retombent espacés
      const a = Math.PI / 2 + (k - (n - 1) / 2) * 0.55;
      powerups.push(new PowerUp(e.x + Math.cos(a) * 46, e.y + Math.sin(a) * 20));
    }
    e.pendingDrops = 0;
    capsThisWave++; // T1 : le palier à 50 % compte comme capsule de la vague
    particles.burst(e.x, e.y + 26, '#ffd166', 14);
    play('coreHit'); // le signal sonore du « ça lâche »
  }
}

/** Dégâts effectifs d'un tir : Brasseur ×2 de près, CŒUR du boss ×3 (ça se cumule). */
let critNow = false; // X4b : le tir courant vient de CRITIQUER — lu après e.hit (FRAGMENTATION)

function shotDmg(b, e) {
  // X10a : les compteurs du banc — IMPACTS sur le BOSS et, parmi eux, les tirs
  // DE FACE (montants vers sa coque). Lecture : window.__bench + __probe.
  if (e.isBoss) { bBossHit++; if (b.vy < 0) bBossFace++; }
  let d = b.dmg; // déjà grossi par PUISSANCE (player.js)
  // X13e SURCHAUFFE : près d'un ennemi (< 140 px), le canon MORD ×1,5 — la
  // zone se lit sur `zoneSur` (un scan par frame dans tickZones, JAMAIS ici).
  if (zoneSur) d *= ZONES.surchD; // …cumule avec l'aura du Bélier (× ci-dessous)
  // X11c — les nœuds de la LAME : COUP MORTEL (un tir tue net un non-boss),
  // EXÉCUTION (les mourants s'inclinent) et DERNIER REMPART (la dernière vie
  // se bat). Une comparaison par impact — la boucle DESSIN ne paie RIEN.
  if (treeFx.killC > 0 && !e.isBoss && Math.random() < treeFx.killC) d = Math.max(d, e.hp);
  // ARB3 COUP DE GRÂCE (Canon III) : les ennemis SOUS 20 % de vie meurent au
  // PROCHAIN TIR — le dégât MORD LA VIE RESTANTE (+ l'étincelle blanche du geste).
  if (treeFx.k_grace && !e.isBoss && e.hp <= e.maxHp * 0.2) {
    d = Math.max(d, e.hp);
    particles.burst(e.x, e.y - 6, '#ffffff', 4);
  }
  // ARB3 TROPHÉE DE CHASSE (Chasse III) : chaque élite tuée donne +2 % de
  // dégâts POUR LA PARTIE (tropheeN — compté dans onEnemyKilled).
  if (tropheeN > 0) d *= 1 + 0.02 * tropheeN;
  if (treeFx.execM !== 1 && e.hp <= e.maxHp * 0.25) d *= treeFx.execM;
  // Q2a BOURREAU (duo puissance+gel) : un ennemi RALENTI/GELÉ s'incline —
  // +50 % de dégâts. La jauge frost X16k : > 0 = déjà ralenti (palier 1).
  if (cardStats.bourreauP && e.frost > 0) d *= 1.5;
  // Q2b JUGEMENT DE FER (fl-jugement) : au PLAFOND du surrégime, le plomb mord
  // +10/20/30 % (stats.flJudge — NU à 0 : la multiplication ne part jamais).
  if (cardStats.flJudge && ship.surge >= 0.99) d *= 1 + cardStats.flJudge;
  // C2 GALVANISÉ : les frôlements ARMENT — chaque pile (max 15, fenêtre 5 s)
  // ajoute galvP à la morsure. La carte EST le frôlement qui paie en dégâts.
  if (galvStk > 0 && galvT > 0) d *= 1 + galvStk * cardStats.galvP;
  if (treeFx.lastM !== 1 && lives === 1) d *= treeFx.lastM;
  if (e.isBoss) d *= treeFx.bossM; // X11c : FUREUR DES LAMES — S4 : l'ex-FAUCHEUSE (dégâts aux boss) est MORTE
  if (ship.s.hot && Math.hypot(e.x - ship.x, e.y - ship.y) < CLOSE_RANGE) d *= 2;
  if (e.isBoss && e.coreR && Math.hypot(b.x - e.x, b.y - e.y) < e.coreR) d *= 3;
  // X4b ACHARNEMENT : +6 %/s en train de TIRER sans être touché (le
  // compteur se remplit dans update(), cap +30 %). Un coup reçu le remet à
  // zéro (hook hurt de la carte) — l'acharnement PUNIT d'être propre.
  if (cardStats.charnP) d *= 1 + Math.min(0.3, cardStats.charnT * cardStats.charnRate);
  if (cardStats.resoMul !== 1) d *= cardStats.resoMul; // X6c RÉSONANCE : +3 %/carte SPIRALE
  // X7a COUPS CRITIQUES : la BASE (8 % ×2 — table cards.js) est pour TOUT LE
  // MONDE ; les cartes TRIANGLE la gonflent (COUP CRITIQUE +4 %/pile, ŒIL DU
  // PRÉDATEUR +8 % et ×2,5). FRAGMENTATION (duo tri+spi) fait détonner le
  // critique. Le chiffre prend LA COULEUR du tir (dmgCi — blanc si neutre).
  critNow = false;
  dmgCi = dmgColorIdx(b.color);
  // X10d : la chance critique est PLAFONNÉE à 100 % — le SURPLUS ne se perd
  // pas, il devient de la puissance : « +X % dégâts critiques » (ligne de
  // stat séparée dans l'onglet Stats). Fini les « 108 % » qui mentent.
  const ccTot = CRIT_CHANCE + cardStats.critC + gearFx.crit + treeFx.crit
    + (cardStats.flJugement && ship.surge >= 1 ? 0.3 : 0); // X14c1 JUGEMENT DE FER : au plafond, +30 %
  if (Math.random() < Math.min(1, ccTot)) { // X10c : L'ŒIL et les pièces gonflent le critique
    d *= cardStats.critM * (1 + Math.max(0, ccTot - 1)); // le surplus → dégâts critiques
    critNow = true; // lu après e.hit : FRAGMENTATION + chiffre JAUNE « ! »
  }
  // X7d — LE FILET NAN : un multiplicateur fêlé (NaN/Infinity) rendait le
  // plomb MORT — c'est le « boss muet » du fullrun X7c. On remet LE PLOMB
  // au plein canon, et la clé fautive + sa carte sont NOMMÉES dans
  // __lastError (une seule fois par run — le filet diagnostique, pas masqué).
  if (!Number.isFinite(d)) { d = ship.s.dmg * ship.upDmg; nanError('dégât de tir'); }
  // Q1 (v0.49.4) : TOUT ENNEMI TOUCHÉ par le joueur réarme les DEUX gardes —
  // progT (X29) ET stuckT (X27b). Le garde de progression ne doit PLUS tuer un
  // ennemi qu'on est EN TRAIN de vider (tank 286 K PV, sentinelle 1,5 M, la
  // « fourche » 71 M) : il ne force la fin que si PERSONNE n'est touché pendant
  // sa durée — LE VRAI blocage (ennemi intouchable, invisible ou compteur fantôme).
  if (d > 0 && !e.dead) { progT = 0; stuckT = 0; }
  return d;
}

/** X4b GEL (module) + X16a GEL (carte) — X16k : le tir AJOUTE À LA JAUGE
 *  (FROST.GEL, à peine plus lent) — la carte tenue suffit comme le module ;
 *  c'est la jauge qui RALENTIT progressivement (table FROST dans constants.js). */
function gelTouch(e, b) { // Q2a : le tir voyage JUSQUE ICI — QUADRILLAGE lit SON drapeau
  const lvl = ship.mods.gel.lvl; // module TEMPORAIRE : l'horloge vit côté Ship
  const gf = cardStats.gelF ?? 1; // X16a GEL (CARTE) : le facteur de la RARETÉ tenue — la carte seule suffit
  if (lvl <= 0 && gf >= 1) return;
  // Q2a QUADRILLAGE (duo gel+multitir) : la DURÉE se lit sur LA JAUGE — un tir
  // « en plus » (b.extra, posé par player.js) VERSE LE DOUBLE de gel : la fonte
  // MELT étant constante, le ralentissement tient 2× plus longtemps.
  const qmul = b && b.extra && ship.quadP ? 2 : 1;
  e.addFrost(FROST.GEL * qmul); // un tir GEL touché : +0,12 de jauge — ni figeaison ni cumul « plus fort »
  // C2 GEL : la PROFONDEUR promise au texte (−30/45/60 %) est ATTEINTE dès le
  // tir gelé — la jauge porte au RALENTIMENT visé (vitesse = 1 − MUL × frost).
  if (gf < 1) e.addFrost(Math.max(0, (1 - gf) / FROST.MUL - e.frost));
}

/** X16c STASE (carte verte — ex-RECUL) : chaque coup a sa chance d'AJOUTER
 *  franc à la jauge (FROST.STASE). Lue par la boucle des tirs ; MIROIR GELÉ
 *  (duo stase+miroir) gèle SON CÔTÉ via returnOrbe, et CHAÎNE GLACÉE (duo
 *  stase+éclair) teinte chaque maillon via zapChain. */
function staseTouch(e) {
  const p = cardStats.staseP ?? 0;
  if (p > 0 && Math.random() < p) { e.addFrost(FROST.STASE); e.staseT = 1.2; } // C2 : la figéaison DURE — le cristal de glace (enemies.js) la porte 1,2 s
}

/** X4b ÉCHO DÉFENSIF (duo cer+hex) : chaque bouclier PERDU crache un anneau
 *  de 12 tirs du joueur — la défense rend la monnaie. Pool de tirs : zéro GC. */
/** X10a — UNE ORBE ATTRAPÉE par le déflecteur REPART : un seul tir ALLIÉ doré,
 *  GROS (sprite '#ffd700|8x16' CUIT), très puissant — DEFLECT.RET_MUL fois un
 *  plomb du joueur (MIROIR PERMANENT : ×2). RIPOSTE : elle se DIVISE en 3 éclats
 *  dorés en éventail — la morsure TOTALE grimpe à ×1,5. Zéro allocation : les
 *  plombs viennent du POOL, le rayon vient de la menace PROCHE. */
function returnOrbe(o) {
  const t = nearestEnemy(o.x, o.y);
  const baseA = t ? Math.atan2(t.y - o.y, t.x - o.x) : -Math.PI / 2;
  // X14a2 : `retMul` porte RENVOI LOURD — les paliers (+0,5) s'additionnent
  // ICI. La PARADE du RICOCHET donne son mana À L'ATTRAPAGE (zone des orbes).
  let dmg = ship.shotBaseDmg() * DEFLECT.RET_MUL * ship.retMul;
  if (cardStats.riMane && ship.actT > 0) dmg *= 1.2; // X14c1 PARADE GÉNÉREUSE : ×10 → ×12 en fenêtre de parade
  if (cardStats.mirrorPerm) dmg *= DEFLECT.MIR_PERM; // l'arc permanent herra double
  bOrbeRet++; // X10a : le banc compte les orbes RENVOYÉES
  const split = cardStats.riposteP; // RIPOSTE : ÷3 éclats (total ×1,5)
  const share = split ? (dmg * 1.5) / 3 : dmg;
  for (let i = 0; i < (split ? 3 : 1); i++) {
    const a = baseA + (i - ((split ? 3 : 1) - 1) / 2) * 0.3; // éventail serré
    const b = makeBullet(o.x, o.y, Math.sin(a) * BULLET_SPEED, '#ffd700', share);
    stampRicochet(b);          // X28 — TOUT REBONDIT : l'orbe RENVOYÉE rebondit…
    b.tag = 'bille';           // …et garde SON OR (la loi X4a ne la colore pas)
    b.ret = 1;                 // Q2a ÉPINE : CE tir EST le renvoi (RIPOSTE compris) — s'il tue, l'ennemi EXPLOSE
    b.vx = Math.cos(a) * BULLET_SPEED;
    b.w = 8; b.h = 16;   // le sprite doré est CUIT (BULLET_SPRITE_LIST) — « canvas run +0 »
    b.pierceNu = true;   // comme la salve : les NUÉEs ne filtrent rien
    bullets.push(b);
  }
  // C1 CONTRE PARFAIT (ri-contre) : une parade RÉUSSIE — la fenêtre de parade
  // est OUVERTE (ship.actT) — LÂCHE un éventail de N billes EN PLUS du renvoi.
  if (cardStats.riContre && ship.actT > 0) {
    const nc = cardStats.riContre | 0; // [3, 5, 8]
    for (let i = 0; i < nc; i++) {
      const a2 = baseA + (i - (nc - 1) / 2) * 0.24; // l'éventail AUTOUR du renvoi
      const b = makeBullet(o.x, o.y, Math.sin(a2) * BULLET_SPEED * 0.8, '#ffd700', dmg * 0.5);
      stampRicochet(b);           // X28 — TOUT REBONDIT : les billes offertes aussi
      b.tag = 'bille';            // …et gardent l'OR du renvoi (la loi X4a)
      b.vx = Math.cos(a2) * BULLET_SPEED * 0.8;
      b.w = 6; b.h = 12;          // le sprite CUIT des billes (X14a3)
      b.pierceNu = true;          // comme la salve : les NUÉEs se fendent
      bullets.push(b);            // le pool a déjà réservé — zéro allocation
    }
  }
  o.live = false;
  if (cardStats.mirrorFreeze && o.owner && !o.owner.dead) // X16k MIROIR GELÉ : le tir renvoyé AJOUTE à la jauge de son tireur
    o.owner.addFrost(FROST.MIROIR);
  particles.burst(o.x, o.y, '#ffd700', 10); // l'étincelle du renvoi
  play('deflect');                          // le « ding » qui monte (audio.js)
}

function shieldRing() {
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const b = makeBullet(ship.x, ship.y - 6, 0, COLORS.bullet);
    stampRicochet(b);          // X28 — TOUT REBONDIT : l'anneau de bouclier rebondit
    b.vx = Math.cos(a) * 420;
    b.vy = Math.sin(a) * 420;
    b.dmg = ship.s.dmg * ship.upDmg * 0.8; // l'anneau mord, mais pas comme le canon
    b.pierceNu = true;                     // comme la salve : il déchire les NUÉEs
    bullets.push(b); // le pool a déjà réservé (makeBullet) — zéro allocation
  }
  play('ping');
}

/** X2d — LE COLOSSE / X22 LA STATION : un tir mord-il UN de ses canons ou une
 *  de ses BAIES ? Boîtes PROPRES aux deux triangles latéraux (le même écart que
 *  le dessin, COLOSSE_CANNON_X) et aux deux trappes sous la coque (X22 :
 *  COLOSSE_BAY_X). Le canon/la baie encaisse PLEIN — la garde ×0,5 est au CORPS
 *  (X7c) : casser les DEUX canons arrête ses tirs, casser les DEUX baies étouffe
 *  ses lâchers (÷4) — c'est LA parade qui ouvre le siège. */
function colosseCannonHit(b, e) {
  const off = e.t.w * COLOSSE_CANNON_X;
  for (let k = 0; k < 2; k++) {
    const c = k === 0 ? e.c1 : e.c2;
    if (c.hp <= 0) continue; // la souche ne mord plus
    const cx = e.x + (k === 0 ? -off : off);
    if (Math.abs(b.x - cx) < 17 && Math.abs(b.y - e.y) < 20) {
      const d = shotDmg(b, e);
      c.hp -= d;
      addDmg(d, false); // X16c : les canons du Colosse mordent AVEC LES TIRS du joueur — ACTIF
      noteDamage(d); // le DPS réel entend AUSSI les canons (c'est du Colosse)
      if (c.hp <= 0) { // LE CANON TOMBÉ : le siège s'ouvre, ça se VOIT et s'entend
        particles.burst(cx, e.y, e.t.color, 18);
        spawnFlash(cx, e.y, 70);
        shake = Math.max(shake, 0.35);
        play('killBig', 0.8, 1);
      } else {
        particles.burst(b.x, b.y, e.t.color, 4);
        play('enemyHit');
      }
      return true;
    }
  }
  // X22 LES BAIES DE LANCEMENT — sous la coque : chaque baie cassée REDUIT DE
  // MOITIÉ le rythme des lâchers (le manager lit b1.hp/b2.hp).
  const boff = e.t.w * COLOSSE_BAY_X;
  for (let k = 0; k < 2; k++) {
    const bay = k === 0 ? e.b1 : e.b2;
    if (bay.hp <= 0) continue; // la souche ne lâche plus
    const bx = e.x + (k === 0 ? -boff : boff);
    const by = e.y + e.t.h / 2 - 7; // la trapes est SOUS la coque (le dessin la lit ici)
    if (Math.abs(b.x - bx) < 15 && Math.abs(b.y - by) < 12) {
      const d = shotDmg(b, e);
      bay.hp -= d;
      addDmg(d, false); // ACTIF comme les canons — la baie est une pièce de la station
      noteDamage(d);
      if (bay.hp <= 0) { // LA BAIE TOMBÉE : la trapes se noircit — ça se VOIT
        particles.burst(bx, by, e.t.color, 14);
        spawnFlash(bx, by, 56);
        shake = Math.max(shake, 0.3);
        play('killBig', 0.75, 1);
      } else {
        particles.burst(b.x, b.y, e.t.color, 4);
        play('enemyHit');
      }
      return true;
    }
  }
  return false;
}

/** Un ennemi vient de mourir : combo, score flottant, effets, splits & drops.
 *  `depth` > 0 = tué par la réaction en chaîne d'une NUÉE (pitch qui monte). */
const PENTA = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3]; // pentatonique majeure : la chaîne CHANTE

function onEnemyKilled(e, depth = 0) {
  killsF++; // tous les kills de la frame — le diviseur de particules se lit dessus
  stuckT = 0; // X27b — l'horloge « sans mort » du chien de garde repart À ZÉRO
  progT = 0;  // X29 — …et celle du GARDE DE PROGRESSION AUSSI (chaque kill le réarme)
  // PW2 — LA DÉFERLANTE SE REMPLIT AUX KILLS : chaque mort réarme le vidage
  // doux et verse sa part (pondérée par les PV RELATIFS) — JAMAIS pendant une
  // déferlante en cours (la jauge mirror alors le temps restant).
  dflIdleT = 0;
  if (dflT <= 0 && dflJ < DEF_SEUIL) dflJ = Math.min(DEF_SEUIL, dflJ + dflGainOf(e) * (e.minue && swarm.boss && !swarm.boss.dead ? 2 : 1)); // BAL-B §2 : pendant le combat de boss, les PETITS verseient la Déferlante ×2 PLUS que d'habitude
  e.killSeq = ++killSeqN; // ARB5 : l'HORLOGATAGE des morts — la CHAÎNE (Réaction III) relit ces horodatages
  if (treeFx.k_jackpot && killSeqN % 40 === 0) { // O1 CHANCE III « JACKPOT » : chaque
    powerups.push(new PowerUp(e.x, e.y));        // 40ᵉ ennemi tué lâche UNE capsule
    capsThisWave++;                              // GARANTIE (le pool des bonus immédiats)
    spawnPickLabel('JACKPOT', '#ffd166', e.x, e.y - 30);
  }
  if (treeFx.k_reine && ship.gun === 'essaim') eggDrone(e.x, e.y); // ARB5 REINE (Drones III) : 10 % PONDENT
  if (runSpe === 'colonie' && ship.gun === 'essaim') eggDrone(e.x, e.y, 1); // ARB7 COLONIE : UN kill = UNE ponte faible (8 s, 30 max)
  // L2 INTERCEPTÉ ! — le LANCIER tombé PENDANT son annonce (états 1 ou 2 :
  // FIGÉ) se paie TRÈS : +4 % de jauge d'ultime ici (plafond 1), et SON BUTIN
  // paie ×3 au feedLoot plus bas (l'or ● est mort — O1 : le butin, ce sont
  // les unités de loot qui lâchent les capsules).
  const inter = e.t.behavior === 'charge' && (e.chState === 1 || e.chState === 2);
  if (inter) {
    spawnPickLabel('INTERCEPTÉ !', '#ffd166', e.x, e.y - 40); // l'or du lancier — sa couleur
    raidCharge = Math.min(1, raidCharge + 0.04 * ultFF()); // plafond 1 — comme SURVOLTAGE · SAUT2b : ×2
  }
  // ARB6 PRÉDATEUR (spécialité TRAQUEUR) — L2 : la chasse PAIE SUR LA CIBLE.
  // predK ne compte QUE les kills de la CIBLE MARQUÉE (e === ship.marked —
  // testé ICI, AVANT les TRANSFERTS de marque plus bas : PROPAGATION/CHASSEUR
  // et la CONTAGIEUSE). Le label, l'éclat et le son ne parlent QUE si un
  // bouclier a RÉELLEMENT été ajouté (sous BOUCLIERS_MAX — plus de « +1 » au
  // plafond, ni pour les kills hors cible : la plainte du joueur est close).
  if (runSpe === 'predateur' && e === ship.marked && ++predK % 10 === 0) {
    if (ship.boucliers < BOUCLIERS_MAX) {
      ship.boucliers++;
      particles.burst(ship.x, ship.y + 8, POWERUPS.shield.color, 6);
      spawnPickLabel('+1 BOUCLIER', POWERUPS.shield.color, ship.x, ship.y - 52);
      play('ui');
    }
  }
  // X14c1 PROPAGATION (TRAQUEUR) : la CIBLE TUÉE reporte sa marque sur l'ennemi
  // le plus proche — le nouveau transfert mord ×1,5 (markMulX pondère markMul).
  if (e === ship.marked && cardStats.trPropag) {
    ship.marked = nearestEnemy(ship.x, ship.y);
    ship.markMulX = 0.75; // ×2 × 0,75 = ×1,5
  }
  // C1 CHASSEUR (tr-chasseur, TRAQUEUR) : SANS PROPAGATION, la marque de la
  // cible TUÉE SAUTE sur l'ennemi le plus proche — jusqu'à N sauts (le
  // compteur meurt à la nouvelle marque, comme markMulX).
  else if (e === ship.marked && cardStats.trChasseur && (ship.jumpN | 0) < cardStats.trChasseur) {
    const nxt = nearestEnemy(ship.x, ship.y);
    if (nxt && nxt !== e) { ship.marked = nxt; ship.jumpN = (ship.jumpN | 0) + 1; }
    else ship.marked = null; // plus personne (ou déjà prise) : la marque s'éteint
  }
  // ARB3 MARQUE CONTAGIEUSE (Marque III) : la cible marquée MEURT → la marque
  // SAUTE sur l'ENNEMI LE PLUS SOLIDE (le plus de vie max) — SANS LIMITE de sauts.
  else if (e === ship.marked && treeFx.k_marque) {
    let sol = null;
    for (const t of swarm.enemies) {
      if (t.dead || t === e || !t.solid()) continue;
      if ((t.maxHp ?? 0) > (sol?.maxHp ?? 0)) sol = t;
    }
    ship.marked = sol; // null si la horde est vide : la marque s'éteint
    if (sol) { particles.burst(sol.x, sol.y, PATRONS.tri.couleur, 4); play('ui'); }
  }
  // P1 SURVOLTAGE : chaque ÉLITE ou CHAMPION tombé verse SA part à la jauge
  // d'appel (5/8/12 % — carte lue au KILL ; les pièces de boss paient dans
  // leur boucle killPend plus bas, le colosse a rarity = 0 : hors compte).
  if (e.rarity >= 1 && !e.isBoss && cardStats.surP > 0) { raidCharge = Math.min(1, raidCharge + cardStats.surP * dflUltF() * ultFF()); sparkToGauge(e.x, e.y); } // C2 : l'étincelle FILE vers la jauge · PW2 : ×2 en déferlante · SAUT2b : DOUBLE ULTIME ×2
  // C2 SURVOLTAGE : chaque kill NORMAL verse sa part (+0,5 %) — SANS étincelle
  // (le feu d'artifice reste réservé aux ÉLITES et aux pièces : lisibilité).
  else if (cardStats.surN && !e.rarity && !e.isBoss) raidCharge = Math.min(1, raidCharge + cardStats.surN * dflUltF() * ultFF()); // PW2 : ×2 en déferlante · SAUT2b : DOUBLE ULTIME ×2
  // ARB3 TROPHÉE DE CHASSE (Chasse III) : chaque ÉLITE ou CHAMPION tombé donne
  // +2 % de dégâts POUR LA PARTIE (mordu dans shotDmg — le chiffre monte au kill).
  if (treeFx.k_trophee && e.rarity >= 1 && !e.isBoss) {
    tropheeN++; spawnPickLabel('+2 %', '#ff9f43', e.x, e.y - 40); // ARB3b : du TEXTE → spawnPickLabel — le popup ne formate que des NOMBRES
    spawnPickLabel(`TROPHÉE ×${tropheeN}`, '#ff9f43', e.x, e.y - 62);
  }
  // X13d LE TTK ENEMY : les ennemis ORDINAIRES tués PAR LES TIRS paient leur
  // durée de vie (clock − birthC) dans la moyenne de la vague — boss, escortes
  // et colosses hors compte ; les ATERRIS (ligne de survol) ne passent JAMAIS
  // par ici : ils sont exclus par construction. La sonde `kt` porte ttPrev.
  if (e.birthC !== undefined && !e.isBoss && !e.escort && e.t.behavior !== 'colosse') {
    swarm.ttSum += Math.max(0, swarm.clock - e.birthC); swarm.ttN++;
    // X16f-bis — LE TTK SOUS LE FEU (premier dégât → mort) : ce que le joueur
    // RÈGLE vraiment, hors entrée/attente. La MÉDIANE de vague (≥ 8 morts)
    // règle REGUL.k en fin de vague (enemies.js — spawnWave). HORS COMPTE :
    // boss, escortes, colosses… ET ÉLITES/CHAMPIONS (l'ENNEMI ORDINAIRE règle
    // la cible — un champion ×7+affixes traîne la médiane à lui seul) ; les
    // sorties de l'écran (comètes, lanciers) et les ATERRIS ne passent jamais
    // ici non plus.
    if (e.dmgAge >= 0 && !e.rarity && !evtVague) swarm.ufList.push(Math.max(0, (swarm.clock - e.birthC) - e.dmgAge)); // F2 : la vague ÉVÉNEMENT sort de la MÉDIANE TTK — le régulateur (REGUL) ne la juge pas
  }
  // X6b CODEX : le « tué » par type — drapeau PRÉ-ALLOUÉ (les boss n'ont pas de
  // `type` : leur entrée vit dans l'onglet BOSS, jamais dans les kills).
  runKills++;                    // T1c : CHAQUE ennemi tombé compte pour l'XP /50 de la run
  if (e.type !== undefined && codexKillRun[e.type] !== undefined) { codexKillRun[e.type]++; codexDirty = true; }
  combo++;            // la chaîne monte…
  streak++;           // X7a : la SÉRIE monte avec les kills (elle se brise à hitShip)
  if (streak > waveBestStreak) waveBestStreak = streak; // PW1 §4 : le record de série se note en direct
  comboT = comboWindow; // …et sa fenêtre se rouvre à fond
  const fat = e.fatMul(); // GLOBULE : le retard rapporte (×1 → ×3)
  const base = e.t.points * (e.rarity ? ELITES[e.rarity].ptsMul : 1) * fat; // X3.3 : les points suivent la table
  // R3b : les VAGUES DE RÉCOLTE paient ×1,6 — deux fois moins solides, deux
  // fois plus nombreuses : la jauge et le combo dérivent de satisfaction.
  const gained = Math.round(base * swarm.wave * comboMult() * streakMul() * (swarm.harvest ? 1.6 : 1)); // X7a : la série gonfle le score
  score += gained;
  // T1 : la jauge reçoit des UNITÉS (pas des points) × CHANCEUX/MAGASIN —
  // ces derniers ne multiplient QUE les unités de loot, jamais le score.
  // O1 : ÉTOILE FILANTE ✧ — luckyP DOUBLE DÉSORMAIS LES UNITÉS DE LOOT (le
  // « ciel tombe en capsules » remplace le « ciel tombe en pièces »).
  if (!e.minue) feedLoot(e.x, e.y, lootUnitsOf(e) * (inter ? 3 : 1) * cardStats.lootMul * (1 + dropBonus) // BAL-B §2 : les PETITS du combat de boss ne lâchent PAS de capsule
    * (treeFx.luckyP > 0 && Math.random() < treeFx.luckyP ? 2 : 1)); // L2 : le lancier INTERCEPTÉ paie son butin ×3

  // O1 — l'OR ● des kills est MORT (goldPerKill, BOSS_GOLD_MUL, ELITE_GOLD_MUL,
  // SIGS.gold, RUN_ART.gold, gearFx.gold, les ×3/×2 des événements…) : la forge
  // suit LA TABLE FORGE_PAR_VAGUE (applyForge à chaque début de vague).
  // F2 PRIME : la cible dorée ABATTUE paie « Carte ≥ RARE + jauge d'ultime
  // pleine » (primeCardPend garde la promesse de la carte).
  if (e.isPrime) {
    primeCardPend = true;
    raidCharge = 1; // O1 : la jauge SE REMPLIT PLEINE (les « 200 × vague en or » sont morts)
    spawnPickLabel('PRIME ABATTUE', '#ffd166', e.x, e.y - 64);
  }
  // X13c LES ESCORTES lâchent AUSSI DU MANA (l'or ● suit déjà la vague via la
  // jauge) — chaque renfort abattu nourrit la poche des compétences.
  if (e.escort) atlRun.mana = Math.min(MANA_MAX, atlRun.mana + ESCORTE.manaKill);

  // U2 : VAGUE 1 — la première capsule est PROMISE après FIRST_CAP_KILLS kills.
  // L1 : ce n'est plus un MODULE D'ARME (ils sont des CARTES) — c'est l'un des
  // trois bonus immédiats, et la promesse tient TOUJOURS. Si la jauge en a déjà
  // lâché une (élite tôt), elle est tenue ; sinon on la tient nous-mêmes.
  // Zéro allocation : la garde est morte dès que firstCapKept est vrai.
  killsThisWave++;
  if (swarm.wave === 1 && !firstCapKept) { // la promesse ne vit qu'à la vague 1
    if (capsThisWave > 0) firstCapKept = true; // la jauge en a lâché une : tenue
    else if (killsThisWave >= FIRST_CAP_KILLS) { // … sinon on la TIENT nous-mêmes
      powerups.push(new PowerUp(e.x, e.y)); // L1 : BOMBE / +1 VIE / BOUCLIER — la capsule VOLERA vers la coque
      capsThisWave++;
      firstCapKept = true;
    }
  }

  // B : les NUÉEs cumulent dans un popup PAQUET ; le reste en « +N » classique.
  if (e.t.chain) popupPacket(gained, e.x, e.y);
  else popup(gained, e.x, e.y, e.rarity ? ELITES[e.rarity].color : fat >= 2 ? '#bff3ff' : '#ffffff'); // X3.4 : le score DANSE dans la couleur de la rareté

  // R3b : ✦ des rares MORTS (S1) — le BUS de kill reste ; l'économie ✦ est morte.
  for (let i = 0; i < BUS.kill.length; i++) BUS.kill[i](e.x, e.y, e); // X16a : le BUS porte L'ENNEMI tué (DÉTONATEUR lit ses PV max)
  // X6c COQUILLE : le BUS « boss » ne réveille que les cartes qui l'écoutent.
  if (e.isBoss) {
    // X11b : un boss TOMBÉ remet les chronos ratés À ZÉRO — le mur compte des
    // RATÉS DE SUITE (3 échecs SANS qu'aucun boss ne tombe entre-temps), pas un
    // cumul de run : les 2 échecs du MONOLITH (vague 5, le temps que le DPS
    // monte) ne doivent pas condamner la run à sa première timeout de la vague 60.
    bossFails = 0;
    bossFailWave = 0; bossFailN = 0; swarm.bossFailN = 0; // X16c-bis : le FILET meurt avec le boss tombé
    clearShipFx();                                     // BAL-B : les effets pénalisants MOURRENT avec le boss
    for (const t of swarm.enemies) if (t.minue && !t.dead) { t.dead = true; } // BAL-B §2 : les PETITS du combat DISPARAISSENT — SANS récompense (aucun onEnemyKilled)
    for (let i = 0; i < BUS.boss.length; i++) BUS.boss[i](e.x, e.y);
    if (ESSAI_KIND) essaiT = 4; // ESS1 : VICTOIRE — le titre revient (le souffle et le coffre respirent 4 s)
  }

  // Particules À L'ÉCHELLE DE LA FOULE (B) : à 90 ennemis, 18 grains par kill
  // noierait le budget — une NUÉE n'émet que 4 grains (la chaîne peint assez),
  // et au-delà du 6e kill de la frame, chaque burst supplémentaire est divisé
  // par deux (jusqu'à ÷16 : les rafales restent lisibles, jamais souilles).
  let pn = e.isBoss ? 56 : e.rarity ? ELITES[e.rarity].parts : 18; // X3.3 : l'explosion GROSSE avec la rareté
  if (e.t.chain) pn = 4;
  else { const over = killsF - 6; if (over > 0) pn = Math.max(3, pn >> Math.min(4, over)); }
  // PW1 §2 — L'EXPLOSION SUIT LES PV MAX : un tank éclate EN GROS (jusqu'à
  // ×3,4), une nuée en petit pop. Le pool borne déjà les grains ; le plafond
  // garde la rafale lisible (64 · boss : 96). Une nuée n'émet que ses 4.
  if (!e.t.chain) {
    const hpF = 1 + Math.min(2.4, Math.log10(Math.max(1, e.maxHp ?? 99)) * 0.55);
    pn = Math.min(e.isBoss ? 96 : 64, Math.round(pn * hpF));
    if ((e.maxHp ?? 0) >= 150 && !reducedFlash)
      killRing(e.x, e.y, Math.min(130, 26 + Math.log10(Math.max(1, e.maxHp)) * 48)); // l'anneau à SA taille
  }
  // X3.3 : l'explosion PREND LA COULEUR de la rareté — un Champion en ROUE
  // rouge, un Rare en orange, un Magique en bleu : chacune se reconnaît.
  particles.burst(e.x, e.y, e.rarity ? ELITES[e.rarity].color : e.t.color, pn);

  // FLASH LOCAL (R1.3) : une étincelle à la taille de la victime remplace
  // l'ancien plein écran — pas de blanchiment, même à 90 kills à la seconde.
  // Les NUÉEs en garde : leur rafale brille déjà de particules et de pops.
  // PW1 §2 : le disque suit les PV MAX comme l'explosion (les gros éclatent
  // GRAND — le plafond de spawnFlash est monté à 240 px pour ça).
  if (!e.t.chain) {
    const hpFs = e.isBoss ? 1.6 : 1 + Math.min(2, Math.log10(Math.max(1, e.maxHp ?? 99)) * 0.5);
    const fs = Math.max(e.t.w, e.t.h) * (e.isBoss ? 1.6 : 2.4) * hpFs;
    spawnFlash(e.x, e.y, fs);
  }

  // HITSTOP (A4/A-bis/R1.3) : le gel reste, mais plus AUCUN flash plein écran
  // pour les rares et les rafales (leur disque local suffit). X7a : la mort
  // d'une ÉLITE gèle 40 ms — une seule fois toutes les 1,5 s (au-delà, c'est
  // un battement de cil). PW1 §2 — HIT-STOP GRADUÉ : l'ÉLITE gèle 30 ms, le
  // CHAMPION (mini-boss) 60 ms + flash discret ; JAMAIS sur les petits.
  recentKills++; killWin = 0.45;
  // PW1 §2 — LES MORTS EN CHAÎNE : la fenêtre de 1 s se rafraîchit à chaque
  // kill ; le « ×N » flottant naît au BARYCENTRE de la mêlée (lissé, sans
  // allocation) et grossit au dessin (draw — plus bas).
  if (chainWinT <= 0) { chainN = 0; chainCX = e.x; chainCY = e.y; }
  else { chainCX += (e.x - chainCX) * 0.25; chainCY += (e.y - chainCY) * 0.25; }
  chainN++;
  chainWinT = 1; // « la même seconde » : une fenêtre de 1 s, rafraîchie à chaque mort
  if (!e.isBoss && e.rarity >= 2 && eliteHitCd <= 0) {
    const champ = e.rarity === 3; // le CHAMPION est un mini-boss : il gèle PLUS
    hitstop(champ ? 0.06 : 0.03, champ ? 0.1 : 0);
    eliteHitCd = champ ? 0.8 : 1.5; // le champion se paie plus souvent (0,8 s)
  }
  if (recentKills >= 4) { hitstop(0.035, 0); recentKills = 0; }

  // X3.3 : SON et TROPHÉE par rareté — Magique clochette, Rare cœur qui
  // claque, Champion LE grand boom. L'explosion a déjà pris sa couleur plus
  // haut ; le CHAMPION lâche en plus une capsule GARANTIE de rang supérieur.
  // PW1 §5 : CHAQUE ÉLITE a son GROS BOUM GRAVE (le rate monte avec la rareté).
  if (e.rarity >= 1 && !e.isBoss) play('boom', 0.85 + e.rarity * 0.12, e.rarity >= 3 ? 1 : 0.65);
  if (e.rarity === 1) play('ping', 1.6, 1);
  else if (e.rarity === 2) play('coreHit');
  else if (e.rarity === 3 && !e.isBoss) {
    play('killBig', 0.95, 1); // plus gros que le « kill » groupé : il en est un
    const pu = new PowerUp(e.x, e.y + 14); // capsule GARANTIE — comptée comme
    pu.champLvl = true;                    // capsule de la vague (X3.0, cf. ici
    powerups.push(pu);                     // même si le plafond paraît atteint)
    capsThisWave++;
  }
  if (e.aExplosif) queueBoom(e.x, e.y); // X3.2 : l'anneau EXPLOSIF part 0,4 s plus tard

  if (e.type === 'colosse') { // X22 LA STATION TOMBE — grosse explosion, ×8 de loot ET UN COFFRE
    colosseLastTtk = runClock - colosseSpawnT; // X7c : la DURÉE DU SIÈGE (bench)
    colosseTtkLog.push(+colosseLastTtk.toFixed(1)); // X22 : chaque STATION tombe paie son TTK au journal
    powerups.push(new PowerUp(e.x, e.y, 'coffre')); // X22 : son coffre DE MODULES — la station paie sa taille
    particles.burst(e.x, e.y, e.t.color, 30); // X22 : LA GROSSE explosion — la coque se fend en deux
    particles.burst(e.x, e.y, '#f2e8ff', 16);
    spawnFlash(e.x, e.y, 120);
    hitstop(0.09, 0.07);     // une battre de cil pour la station…
    shake = Math.max(shake, 0.55); // …qui s'effondre
    play('killBig');         // le même boom que les boss — il en est un en petit
    return;                  // (le « kill » groupé de fin n'a plus rien à dire)
  }

  if (e.isBoss) {
    swarm.boss = null;
    bossDeathStart(e); // BX0 : LA MORT SPECTACULAIRE — ralenti, chaîne d'explosions, fissures, étincelles
    // PW1 §2 : le gel de 120 ms + flash du boss vit DÉJÀ plus bas dans ce bloc
    // (« l'écrasement du boss SE REGARDE ») — rien à ajouter ici.
    e.paid = true; // Q1 : ce boss A PAYÉ sa fin (trophée, coffre…) — le filet anti-fantôme d'enemies.js ne paiera pas deux fois
    bossHalf = false; // X7a : le « BOSS — 50 % » se redéclenchera au prochain boss
    bossesKilled++; // X6a : ◆ +10 par boss TUE (le mini-boss COLOSSE ne compte pas)
    // P1 LE TROPHÉE DE BOSS : +10 % de dégâts POUR LA RESTE de la partie,
    // CUMULABLE (TROPHY.n — dps.js) et HORS MESURE des PV ennemis
    // (pvDpsMeasure divise par trophyMul : les vagues hautes ne rattrapent
    // PLUS le trophée — la progression SE SENT). Le label LE DIT à sa mort.
    TROPHY.n++;
    spawnPickLabel('Trophée +10 %', '#ffd166', e.x, Math.max(60, e.y - 48), 2.2);
    // X13c « SANS FAUTE » : le boss est tombé SANS que la coque encaisse —
    // +1 ✧ (la paye le versera) et l'étincelle du mérite. O1 : son « or ×1,5 »
    // (SIGS.gold) est mort avec l'économie — le geste reste.
    if (bossFlawless) {
      bossSfN++;
      spawnPickLabel('SANS FAUTE — +1 ✧', '#f2ecff', e.x, Math.max(60, e.y - 48), 2.2);
    }
    // X11a — LA PREMIÈRE VICTOIRE D'UN MODÈLE : coffre LÉGENDAIRE (le drapeau
    // filtre le prochain draft en 'l') + 1 point ✧ gravé au codex (arbre futur).
    const firstEver = !codexX6b.bosses.includes(e.kind);
    if (!codexBossRun[e.kind]) { codexBossRun[e.kind] = true; codexDirty = true; } // X6b : boss vaincu — drapeau pré-alloué, disque en fin de run
    bossLastTtk = runClock - bossSpawnT; // T4 : la DURÉE DE COMBAT du boss
    noteBossFight(bossLastTtk);           // X23b-BIS : LE RÉGULATEUR paie la durée réelle (cible BOSS_FIGHT_TARGET — plancher bossK 0,3 X24 ; hors bande 70-120 s il monte OU descend au même pas)
    bossFightClose();                     // X24 : le combat MONO-CIBLE se referme — ses secondes restent au journal
    bossLogEnd(e, bossLastTtk, true);     // X24 : journal — MORT
    hitstop(0.12, 0.1);                    // l'écrasement du boss SE REGARDE…
    shake = Math.max(shake, 0.55); // …et se sent (gel long + LE seul plein flash, 10 %)
    play('killBig');
    musicEndBoss(); // X10e : retour EN FONDU à l'ambiance — sur l'accord final
    // R3b trophée : LE COFFRE du boss — draft épique+légendaire + cristallisation.
    // Le bonus des paliers est tombé EN COURS (boss.js à 50 %, drainBossDrops) :
    // le coffre est LE drop de fin, pas une aubaine double. T1 : il compte
    // comme capsule de la vague (il est GROS, durable et attiré — assumé).
    powerups.push(new PowerUp(e.x, e.y, 'coffre')); // X9a : coffre DORÉ — l'étage se paie
    capsThisWave++;
    if (firstEver) { // X11a — sa PREMIÈRE peau tombe : le coffre passe LÉGENDAIRE + ✧
      coffreLegend = true; // (applyPowerType lit et éteint le drapeau)
      codexX6b.stars = (codexX6b.stars ?? 0) + 1; // …le point ✧ pour l'arbre FUTUR
      spawnPickLabel('✧ +1 — PREMIÈRE VICTOIRE', '#f2ecff', e.x, e.y - 64, 2.2);
    }
    // X9a — L'ARCHITECTE EST UN BOSS-JALON : le battre SONNE l'étage (bandeau
    // + billet d'or) — mais la run CONTINUE : plus de cooldown 99 s, plus
    // d'écran. La vague suivante arrive comme les autres.
    dropBossGear(e); // X10c : CHAQUE boss lâche UNE pièce (meilleure gardée, autres recyclées)
    if (e.kind === 'architecte') floorFell(e);
    return;
  }

  // SON (B) : la NUÉE « piq » — pop court et aigu, dont le pitch MONTE d'un
  // cran pentatonique à chaque maillon de chaîne (la rafale des nuées chante
  // au lieu de crier). Les autres nourrissent le « kill » groupé par frame.
  // Et C'EST ICI que la réaction s'allume (R1) : une nuée morte AMORCE la file
  // de chaîne à sa position — sans cette graine, la détonation n'aurait jamais
  // de premier maillon (bug foundé en R1 : la chaîne ne partait que… jamais).
  if (e.t.chain) { play('pop', PENTA[depth % PENTA.length], 1); swarm.queueChain(e.x, e.y, 0); }
  else killsSfx++; // flushé en fin d'update : un seul son, au volume croissant
  if (e.t.splitInto) { // le splitter éclate en deux éclats plus vifs
    swarm.addAt(e.t.splitInto, e.x - 14, e.y);
    swarm.addAt(e.t.splitInto, e.x + 14, e.y);
  }
  if (e.t.bulge) { // le GLOBULE éclate en anneau de balles — gros = plus de balles
    const n = fat >= 2.5 ? (e.rarity >= 2 ? 10 : 8) : 6;
    for (let k = 0; k < n; k++) {
      const a = (Math.PI * 2 * k) / n + e.time; // l'angle hérite de sa phase : jamais deux anneaux identiques
      const rb = makeBullet(e.x, e.y, Math.sin(a) * 135, e.t.color);
      rb.vx = Math.cos(a) * 135;
      rb.w = rb.h = 5; // billes, comme les anneaux des boss
      ebullets.push(rb);
    }
  }
  // Drop (R2.2) : plus de chance par ennemi — la JAUGE a déjà versé sa part ;
  // seules les vieilles élites-garanties ont disparu au profit du ×5 ci-dessus.
}

/** X28 — TOUT REBONDIT : quand LE RICOCHET tient la coque (canon 'bille'),
 *  CHAQUE tir du joueur — missiles GUIDÉS, spirales des cartes, plombs des
 *  drones, mini de BILLE ÉCHO — porte LE MÊME budget de rebonds que les
 *  billes (mfx.bounceN + bonus PERCE, player.js ~492) : bords de l'aire
 *  (b.wb) ET ennemi en ennemi (b.rich), avec la morsure PRISME des billes
 *  (b.prw). Les billes elles-mêmes sont déjà réglées : NON ré-étampillées. */
function stampRicochet(b) {
  if (ship.gun !== 'bille' || !(ship.mfx.bounceN > 0)) return;
  if (b.rich || b.wb) return; // LA BILLE — déjà réglée par player.js
  const mods = ship.mods ?? {};
  const rc = ship.mfx.bounceN + MODULE_GUN.perce.bille.bouncePerLvl * (mods.perce?.lvl ?? 0);
  b.rich = rc;                // rebonds D'ENNEMI EN ENNEMI (ricochetTarget)
  b.wb = rc;                  // …et rebonds sur les BORDS de l'aire
  b.prw = 1 + MODULE_GUN.prisme.bille.dmgPerLvl * (mods.prisme?.lvl ?? 0);
}

/** Cible du rebond PRISME : l'ennemi vivant le plus proche que le tir n'a pas encore touché. */
function ricochetTarget(b, exclude) {
  b.hitArr.push(exclude); // la cible actuelle compte comme « visitée »
  let best = null;
  let bd = Infinity;
  for (const e of swarm.enemies) {
    if (e.dead || b.hitArr.includes(e)) continue;
    const d = (e.x - b.x) ** 2 + (e.y - b.y) ** 2;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

/** ARB6 FLIPPER (spécialité RICOCHET) — LA BILLE PERMANENTE. ARB6b : ELLE NE
 *  SE PERD PLUS JAMAIS. La règle (game designer) : dès le début de la partie,
 *  après chaque perte de vie, et si elle disparaît POUR N'IMPORTE QUELLE RAISON
 *  (mine, hors aire, POOL recyclé…), UNE bille de 30 px repose TOUJOURS au-dessus
 *  du vaisseau — flipBallEnsure la contrôle chaque frame et la fait renaître
 *  (1 s de deuil : flipT). MURS gauche, droite et HAUT + morsure ennemie ; le BAS
 *  n'est PAS un mur : sous la table (y > H) elle meurt et renaît — vitesse de
 *  départ, bonus de renvoi PERDUS. Dégâts : 3× le tir de base du vaisseau ;
 *  chaque RENVOI (mur ou ennemi) mord +10 %, plafond ×4. Le contact du vaisseau
 *  la renvoie vers le HAUT et l'ACCÉLÈRE (+8 %, plafond ×2,5). Zéro allocation —
 *  le tir vient du POOL (makeBullet). */
const FLIP_V0 = BULLET_SPEED * Math.hypot(0.5, 0.7); // px/s (~465) — SA vitesse de départ (diagonale 0,5 / −0,7)
const FLIP_CAP = FLIP_V0 * 2.5;                       // px/s (~1161) — plafond de l'accélération du contact coque (règle ×2,5)
const FLIP_REN_MAX = 4;                               // ×4 — plafond du bonus de RENVOI (règle ARB6b)
const FLIP_RESPAWN_T = 1;                             // s — le deuil avant la renaissance au-dessus du vaisseau (règle ARB6b)

/** La loi du RENVOI : +10 % de dégâts par rebond (mur ou ennemi), plafond ×4. */
function flipRenvoi(b) {
  b.ren = (b.ren ?? 0) + 1;
  b.dmg = ship.shotBaseDmg() * 3 * Math.min(1 + 0.1 * b.ren, FLIP_REN_MAX);
}

/** ARB6b — LA GARANTIE D'EXISTENCE : vivante → RIEN. Morte, recyclée ou jamais
 *  née → renaissance (LA PREMIÈRE cette frame — flipT < 0 ; les autres après
 *  FLIP_RESPAWN_T). Le test lit le TAG : un tir recyclé par le POOL (réémis
 *  comme plomb ennemi) ne porte PLUS « flipper » — le deuil le rattrape. */
function flipBallEnsure(wdt) {
  if (flipBall !== null && flipBall.tag === 'flipper' && !flipBall.dead && !flipBall.pooled) return; // ELLE VIT
  if (flipBall !== null && flipT <= 0) flipT = FLIP_RESPAWN_T; // MOURUE : le deuil compte
  flipT -= wdt;                                          // …le décompte (jamais née : < 0 → naît MAINTENANT)
  if (flipT > 0) return;
  flipBall = makeBullet(W / 2, ship.y - 150, -BULLET_SPEED * 0.7, PATRONS.cer.couleur, ship.shotBaseDmg() * 3);
  flipBall.w = 30; flipBall.h = 30;                      // ÉNORME — plus grosse que TOUTE bille (règle ARB6b)
  flipBall.tag = 'flipper';                              // SON propre tick + SON rendu (cercle plein + halo)
  flipBall.vx = BULLET_SPEED * 0.5;                      // diagonale : le billard commence
  flipBall.ren = 0;                                      // les bonus de renvoi sont PERDUS à chaque renaissance
  flipT = -1;                                            // armé : la prochaine mort relancera le deuil
  bullets.push(flipBall);                                // ELLE COMPTE DANS bullets (règle ARB6b — la sonde sh la porte)
  spawnPickLabel('FLIPPER !', PATRONS.cer.couleur, W / 2, ship.y - 170); // le retour visuel de la naissance
}

function flipBallTick(b, wdt) {
  b.update(wdt); // la trajectoire vit dans le POOL comme les autres tirs
  if (b.y > H) { freeBullet(b); return; } // SOUS LA TABLE : le deuil — renaissance 1 s plus haut (flipBallEnsure)
  const r = b.w * 0.5 + 2;
  if ((b.x < r && b.vx < 0) || (b.x > W - r && b.vx > 0)) {
    b.vx = -b.vx;
    flipRenvoi(b);                                       // le MUR paie en morsure (+10 %, plafond ×4)
    particles.burst(b.x, b.y, PATRONS.cer.couleur, 2); // l'étincelle du CERCLE
  }
  if (b.y < r && b.vy < 0) {                             // LE HAUT — le seul mur du BAS restant (règle ARB6b)
    b.vy = -b.vy;
    flipRenvoi(b);
    particles.burst(b.x, b.y, PATRONS.cer.couleur, 2);
  }
  // LE RENVOI DU VAISSEAU : la coque la repousse VERS LE HAUT — et elle ACCÉLÈRE
  // (+8 %/contact, plafond ×2,5 — FLIP_CAP). Ses dégâts (renois) SURVIVENT.
  const dxs = b.x - ship.x, dys = b.y - (ship.y - 6);
  const ds2 = dxs * dxs + dys * dys;
  const hitR = r + Math.max(ship.halfW, ship.halfH);
  if (ds2 < hitR * hitR && ds2 > 1) {
    const ds = Math.sqrt(ds2);
    let nx = dxs / ds, ny = dys / ds;
    if (ny > 0) ny = -ny;                                // TOUJOURS renvoyée vers le HAUT (règle ARB6b)
    const nl = Math.hypot(nx, ny) || 1;
    const sp = Math.min((Math.hypot(b.vx, b.vy) || FLIP_V0) * 1.08, FLIP_CAP);
    b.vx = (nx / nl) * sp; b.vy = (ny / nl) * sp;
    b.x = ship.x + (nx / nl) * hitR; b.y = (ship.y - 6) + (ny / nl) * hitR; // dehors, sans coller
    particles.burst(b.x, b.y, PATRONS.cer.couleur, 5); // le renvoi SE VOIT
    play('deflect');            // le même « ding » que l'orbe renvoyée
  }
  // LA MORSURE ENNEMI : un ennemi par frame — la bille REPOND dedans (et le
  // RENVOI mord : +10 %, plafond ×4 — flipRenvoi).
  let ate = false; // BX5 : la horde a-t-ELLE mordu ? (sinon, les NŒUDS — plus bas)
  for (let j = swarm.enemies.length - 1; j >= 0; j--) {
    const e = swarm.enemies[j];
    if (e.dead) continue;
    const dx = b.x - e.x, dy = b.y - e.y;
    const rr = r + Math.max(e.t.w, e.t.h) * 0.5;
    if (dx * dx + dy * dy > rr * rr) continue;
    const d = shotDmg(b, e);   // la loi commune (critiques, bossM, trophées…)
    const killed = e.hit(d, true, 0);
    addDmg(d, 0);              // …le compteur de dégâts la paie aussi
    if (killed) onEnemyKilled(e);
    const dd = Math.hypot(dx, dy) || 1;
    const sp2 = Math.hypot(b.vx, b.vy) || BULLET_SPEED * 0.9;
    b.vx = (dx / dd) * sp2; b.vy = (dy / dd) * sp2; // elle REPOND vers l'extérieur
    flipRenvoi(b);                                       // la morsure ENNEMIE est un RENVOI
    particles.burst(e.x, e.y, PATRONS.cer.couleur, 3);
    play('enemyHit');
    ate = true;
    break; // un ennemi par frame — la horde cède, l'accélération non
  }
  // BX5 — LA BILLE COUPE les NŒUDS du TISSERAND ELLE-MÊME (priorité mesure :
  // les pylônes vivent HORS de la boîte du boss — anti-réitération par nCd).
  // BX6 : elle MORD AUSSI les TÊTES de l'HYDRE (même garde 0,3 s).
  if (b.nCd > 0) b.nCd -= wdt;
  else {
    const bo2 = swarm.boss;
    if (!ate && bo2 && !bo2.dead) {
      const bite = (bo2.nodeBite && bo2.nodeBite(b.x, b.y, r + 4))
        || (bo2.headBite && bo2.headBite(b.x, b.y, r + 4))
        || (bo2.facetBite && bo2.facetBite(b.x, b.y, r + 4)); // BX7 : elle MORD AUSSI les FACETTES du PRISME
      if (bite) {
        b.nCd = 0.3; // une morsure toutes les 0,3 s — la bille ne râpe PAS la pièce
        particles.burst(b.x, b.y, '#9df0b8', 4);
        play('ping', 1.4);
      }
    }
  }
}

/** X6c : un tir de DRONE — plomb cyan vers la cible (fraction du plein canon,
 *  grossie par RELAIS/OVERCLOCK). Le pool a déjà réservé : zéro allocation. */
function droneShot(x, y, t, dm) {
  const b = makeBullet(x, y, 0, PATRONS.hex.couleur);
  stampRicochet(b);            // X28 — TOUT REBONDIT : le plomb du drone rebondit
  // G1 : t = l'ennemi VIVANT LE PLUS PROCHE à ≤ 420 px (ou NULL) — seule la
  // DIRECTION change, la vitesse EST la même (420 px/s) ; sans proie à portée :
  // TOUT DROIT VERS LE HAUT (−π/2).
  const a = t ? Math.atan2(t.y - y, t.x - x) : -Math.PI / 2;
  b.vx = Math.cos(a) * 420;
  b.vy = Math.sin(a) * 420;
  b.dmg = ship.s.dmg * ship.upDmg * DRONE_DMG_F * dm;
  bullets.push(b);
}

/** R3b : LE tick des cartes mécaniques — orbes en orbite & aura de SILLAGE.
 *  N'appelé que si une carte les réclame (garde côté update). */
function cardTick(dt) {
  const S = cardStats;

  // ORBITALES : orbent autour de la coque et BROYENT au contact — UN cooldown
  // par orbe (ce ne sont pas des foreuses : chaque orbe respire).
  if (S.orbCount > 0) {
    const dmg = (S.evoAureole ? 4 : 2) * PASSIVE_MUL; // AURÉOLE : les orbes deviennent des lames · X16c : orbitales = passives
    const reach = S.evoAureole ? 24 : 18;  // …et portent plus loin
    for (let k = 0; k < S.orbCount; k++) {
      const o = ORB_SLOTS[k];
      if (o.cd > 0) o.cd -= dt;
      const a = ship.time * ORB_SPIN * (S.orbSpin ? RESSAC_W : 1) + (k / S.orbCount) * Math.PI * 2; // phase stable · X6c RESSAC
      o.x = ship.x + Math.cos(a) * ORB_R;
      o.y = ship.y + Math.sin(a) * ORB_R;
      // X4b NUÉE D'ORBES (duo hex+spi) : chaque orbe CRACHE une petite
      // spirale pourchasseuse toutes les 2 s — horloge PROPRE par orbe.
      if (S.orbSpiral && (o.ft -= dt) <= 0) {
        o.ft = ORB_SPIRAL_T;
        G.fireSpiral(o.x, o.y);
      }
      if (o.cd > 0) continue;
      for (const e of swarm.enemies) {
        if (e.dead || !e.solid()) continue;
        if (Math.abs(e.x - o.x) < e.t.w / 2 + reach &&
            Math.abs(e.y - o.y) < e.t.h / 2 + reach) {
          particles.burst(o.x, o.y, S.evoAureole ? '#ffd166' : '#7fe9ff', 5);
          play('enemyHit');
          addDmg(dmg, true); // X16c : les ORBITALES broient sans visée — passives
          if (e.hit(dmg, true, 0)) onEnemyKilled(e); // dead = true ; compacté plus bas · X7a : chiffre BLANC
          o.cd = 0.5;
          break; // un orbe, une proie par tick de recharge
        }
      }
    }
  }

  // SILLAGE : l'aura de coque BRÛLE ce qui la frôle — ticks toutes les 0,3 s.
  if (S.sillage && (sillageT -= dt) <= 0) {
    sillageT = 0.3;
    for (const e of swarm.enemies) {
      if (e.dead || !e.solid()) continue;
      const dx = e.x - ship.x;
      const dy = e.y - ship.y;
      if (dx * dx + dy * dy < 50 * 50) { // l'aura déborde légèrement la coque
        particles.burst(e.x, e.y, '#ff8a5c', 3);
        addDmg(PASSIVE_MUL, true); // X16c : le SILLAGE est une aura — passive
        if (e.hit(PASSIVE_MUL, true, 0)) onEnemyKilled(e); // X7a : le SILLAGE est NEUTRE → BLANC
      }
    }
  }

  // X6c HÉMORRAGIE : la saignée COULE — dégâts par-seconde tant que la fuse
  // du dernier tir tient (BLEED_HOOK pose bleedT à chaque impact — hit()).
  if (BLEED_HOOK.d > 0) {
    for (const e of swarm.enemies) {
      if (e.dead || e.bleedT <= 0) continue;
      e.bleedT -= dt;
      e.hp -= BLEED_HOOK.d * dt;
      if (e.hp <= 0 && !e.dead) { e.dead = true; onEnemyKilled(e); }
    }
  }

  // ARB3 RAYON BRÛLANT (Rayon III) : les ennemis traversés par le RAYON de
  // l'ultime BRÛLENT 3 s — le feu mord 25 % du tir PAR SECONDE (école
  // HÉMORRAGIE ; e.burnS est posé par ultiRayTick).
  if (treeFx.k_raybr) {
    const brD = ship.shotBaseDmg() * 0.25;
    for (const e of swarm.enemies) {
      if (e.dead || !(e.burnS > 0)) continue;
      e.burnS -= dt;
      e.hp -= brD * dt;
      // REV-B : la TEINTE de feu — un burst PAR PALIER de 0,3 s (le modulo restait
      // VRAI toute la fenêtre → burst PAR FRAME). On suit le dernier palier vu.
      const bt = (e.burnS * 10) | 0;
      if (e.burnT !== bt && e.burnS > 0) { e.burnT = bt; particles.burst(e.x, e.y - 6, '#ffa14e', 1); }
      if (e.hp <= 0 && !e.dead) { e.dead = true; onEnemyKilled(e); }
    }
  }

  // ARB3 SILLAGE (Vitesse III) : en déplacement RAPIDE, le vaisseau laisse une
  // TRAÎNÉE qui BLESSE — morsure toutes les 0,3 s autour de la coque (la vitesse
  // RÉELLE lit ship.pvx/pvy — posée par player.update). L'aura déborde 64 px.
  if (treeFx.k_sillage && Math.abs(ship.pvx) + Math.abs(ship.pvy) > 260 && (trailT -= dt) <= 0) {
    trailT = 0.3;
    particles.burst(ship.x, ship.y + 12, '#e8f0ff', 3); // la traînée LUIT derrière
    const dTr = ship.shotBaseDmg() * 0.35;
    for (const e of swarm.enemies) {
      if (e.dead || !e.solid()) continue;
      const dx = e.x - ship.x, dy = e.y - ship.y;
      if (dx * dx + dy * dy < 64 * 64) {
        particles.burst(e.x, e.y, '#e8f0ff', 2);
        addDmg(dTr, true); // passif — c'est le VAISSEAU qui mord en passant
        if (e.hit(dTr, true, 0)) onEnemyKilled(e);
      }
    }
  }

  // X6c LES DRONES (patron HEXAGONE) : ils orbitent la coque et TIRENT — un
  // cooldown PAR drone (école orbes), cible = la menace proche ou l'ÉLITE
  // (BALISE). Cadence/dégâts lus dans cardStats ; SLOTS pré-alloués, zéro
  // objet en combat. Le drone de RUCHE (hexBase) COMpte comme un drone.
  const dn = Math.min(DRONE_CAP, ship.gear.hexBase + S.droneN);
  if (dn > 0) {
    const rate = S.droneRate * (S.ocP ? OC_W : 1); // CÂBLAGE / OVERCLOCK
    const dm = S.droneDMul * (S.ocP ? OC_W : 1);   // RELAIS / OVERCLOCK
    for (let k = 0; k < dn; k++) {
      const d = DRONE_SLOTS[k];
      if (d.cd > 0) d.cd -= dt;
      const a = ship.time * DRONE_SPIN + (k / dn) * Math.PI * 2;
      d.x = ship.x + Math.cos(a) * DRONE_R;
      d.y = ship.y + Math.sin(a) * DRONE_R;
      if (d.cd > 0) continue;
      // G1 : vise le PLUS PROCHE à ≤ 420 px (BALISE : l'ÉLITE d'abord) ; sans
      // proie à portée, le drone tire TOUT DROIT VERS LE HAUT (fin du feu retenu).
      const t = nearestEnemy(d.x, d.y, S.balise, DRONE_AIM_R);
      droneShot(d.x, d.y, t, dm);
      d.cd = DRONE_CD / rate;
    }
  }

  // X6c VORTEX (carte SPIRALE) : le battement — toutes les 10 s ÷ piles, un
  // trou noir naît DEVANT le vaisseau (2 s d'aspiration, pool VOR_SLOTS).
  if (S.vorN > 0 && (vorPulseT -= dt) <= 0) {
    vorPulseT = VOR_CARD_T / S.vorN;
    spawnVortex(ship.x, ship.y - 60, 2);
    play('coreHit'); // l'aspiration S'ENTEND (école vortex d'ENTROPIE)
  }
}

/** Bonus BOMBE : onde de choc instantanée qui martèle tout l'écran (4 dégâts). */
function bombBlast() {
  shake = Math.max(shake, 0.5);
  play('bomb');
  particles.burst(ship.x, ship.y - 70, '#ffffff', 26);
  // Longueur figée : les éclats du splitter naissent PENDANT la boucle et
  // restent intacts (comme l'ancienne itération en sens inverse).
  const n = swarm.enemies.length;
  for (let j = 0; j < n; j++) {
    const e = swarm.enemies[j];
    if (e.dead) continue; // déjàmort cette frame : pas deux fois la même bombe
    particles.burst(e.x, e.y, e.t.color, 10);
    const bd4 = 4 * PASSIVE_MUL * ship.dmgAct; // X16c : la bombe martèle TOUTE l'écran sans visée — passive (S2 : l'ÉLAN qui la portait est mort — ship.dmgAct vaut 1)
    addDmg(bd4, true);
    if (e.hit(bd4, true, 0)) onEnemyKilled(e); // dead = true ; compacté en fin d'update · X7a : chiffre BLANC
  }
}

/** Missile guidé — L2 (TRAQUEUR) : CHAQUE missile vise, À CHAQUE IMAGE,
 *  l'ennemi VIVANT LE PLUS PROCHE DE LUI — via la grille de la horde
 *  (swarm.nearest : JAMAIS une boucle sur tous les ennemis par missile et
 *  par image). EXCEPTIONS à cible FIXE : la SALVE PROGRAMMÉE (b.hold —
 *  Verrouillage III), le NID DE FRELONS (b.nid) et les missiles tirés PENDANT
 *  une MARQUE ACTIVE (b.hold — posé au tir dans player.js). Si la cible fixe
 *  MEURT, la proie la plus proche reprend ; sans proie : X13f — l'étoile file
 *  TOUT DROIT VERS LE HAUT et SORT de l'écran (elles s'accumulaient). */
function steerHoming(b, dt) {
  // La cible posée AU TIR commande TANT QU'ELLE VIT (salve · nid · marque
  // active) — sinon « le plus proche du PROJECTILE », recalculé par la grille.
  const fx = b.tgt && !b.tgt.dead && (b.hold || b.nid);
  const best = fx ? b.tgt : swarm.nearest(b.x, b.y);
  const sp = Math.hypot(b.vx, b.vy) || 470;
  if (!best || !Number.isFinite(best.x) || !Number.isFinite(best.y)) {
    if (HOMO_OFF) return; // &nolife : l'AVANT gardait cap — elle ORBITAIT
    b.vx = 0; // X7c : une cible empoisonnée (NaN) ne guide plus rien…
    b.vy = -sp; // …et sans proie, l'étoile part VERS LE HAUT (elle sort)
    return;
  }
  // X7c : une cible DÉJÀ empoisonnée (coordonnée NaN) ne doit pas transmettre
  // son venin au plomb — sinon tout le build guidé meurt en même qu'elle.

  const cur = Math.atan2(b.vy, b.vx);
  let want = Math.atan2(best.y - b.y, best.x - b.x) - cur;
  while (want > Math.PI) want -= Math.PI * 2; // plus court chemin angulaire
  while (want < -Math.PI) want += Math.PI * 2;
  const turn = Math.max(-6 * dt, Math.min(6 * dt, want)); // 6 rad/s max
  b.vx = Math.cos(cur + turn) * sp;
  b.vy = Math.sin(cur + turn) * sp;
}

/** X13f : PLAFOND des étoiles chercheuses — HOMO_CAP (24) vivantes au MAX, la
 *  plus VIEILLE s'éteint IMMÉDIATEMENT (fondu + étincelle, sans attendre sa
 *  frame). Appelées aux naissances seulement (fireSpiral / ESSAIM) — jamais
 *  par frame. `&nolife` l'ôte (la mesure de l'AVANT). */
function trimHoming() {
  if (HOMO_OFF) return;
  let n = 0;
  for (const b of bullets) if (b.homing && !b.dying && !b.pooled) n++;
  for (let i = 0; i < bullets.length && n > HOMO_CAP; i++) {
    const b = bullets[i]; // le POOL recycle en round-robin : l'ordre ≈ l'âge
    if (b.homing && !b.dying && b.life > HOMO_FADE) {
      b.life = HOMO_FADE;
      b.dying = HOMO_FADE; // le fondu COMMENCE ici — le plafond mord à la source
      particles.burst(b.x, b.y, PATRONS.spi.couleur, 2);
      n--;
    }
  }
}

/** X13f : étoiles chercheuses VIVANTES (sonde du banc — la mesure avant/après) ;
 *  les étoiles en FONDU d'adieu ne comptent plus (elles sortent en 0,2 s). */
function homoN() {
  let n = 0;
  for (const b of bullets) if (b.homing && !b.pooled && !b.dying) n++;
  return n;
}

/** X13f : les objets DESSINÉS du décor + du combat (la STABILITÉ se mesure —
 *  ils doivent rester bornés à 0 s comme à 120 s : pools et tuiles CUITES). */
function fondObjs() {
  return bg.stars.length + particles.items.length + bullets.length + ebullets.length;
}

// ——— X13e : LES SPRITES DES ZONES, CUITs AU CHARGEMENT (« canvas run +0 ») —
// bande striée du PISTON (tuile → motif), voile du BROUILLARD, mur de feu de
// l'HYDRE, colonne des COULOIRS (chaleur), bande du SOL ÉLECTRIFIÉ et flèche
// du VENT. Le dessin ne fait que des BLITS. ZON2 : la demi-ombre de L'ÉCLIPSE
// (X13E.shadow / X13E.S) est MORTE — vestige figé de l'Éclipse.
const X13E = { pat: null, fog: null, col: null, sol: null, arrow: null };

function bakeX13e() {
  // — La tuile striée de la bande-piston (le motif se répète : un fillRect suffit).
  {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 48;
    const g = cv.getContext('2d');
    g.fillStyle = 'rgba(10, 8, 24, 0.78)';       // la nuit du MONOLITHE…
    g.fillRect(0, 0, 48, 48);
    g.strokeStyle = 'rgba(176, 108, 255, 0.34)'; // …striée de l'ACCENT violet.
    g.lineWidth = 3;
    for (let k = -48; k < 96; k += 16) {
      g.beginPath(); g.moveTo(k, 48); g.lineTo(k + 48, 0); g.stroke();
    }
    X13E.pat = ctx.createPattern(cv, 'repeat'); // UN motif pour toute la bande.
  }
  // — Le voile du BROUILLARD : demi-écran, dense au bord qui meurt vers l'aire.
  {
    const cv = document.createElement('canvas');
    cv.width = W / 2; cv.height = H;
    const g = cv.getContext('2d');
    const gr = g.createLinearGradient(0, 0, W / 2, 0);
    gr.addColorStop(0, 'rgba(16, 22, 40, 0.88)');
    gr.addColorStop(1, 'rgba(16, 22, 40, 0.30)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W / 2, H);
    X13E.fog = cv;
  }

  // — La colonne des COULOIRS (chaleur) : la même école, plus mince et ROUGE.
  {
    const w = 22;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = H;
    const g = cv.getContext('2d');
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255, 77, 77, 0)');
    gr.addColorStop(0.5, 'rgba(255, 77, 77, 0.8)');
    gr.addColorStop(1, 'rgba(255, 77, 77, 0)');
    g.fillStyle = gr;
    for (let y = 0; y < H; y += 8) g.fillRect(2 + Math.sin(y * 0.17) * 3, y, w - 6, 7);
    X13E.col = cv;
  }
  // ZON2 : la demi-ombre de L'ÉCLIPSE est MORTE — plus de X13E.shadow ni de
  // X13E.S (bo.eclA / bo.eclDaySign restent dans boss.js, mais ne sont plus lus).
  // — La bande du SOL ÉLECTRIFIÉ : 60 px d'arc-bleu qui balaie l'aire.
  {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = 60;
    const g = cv.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 60);
    gr.addColorStop(0, 'rgba(122, 184, 255, 0)');
    gr.addColorStop(0.5, 'rgba(122, 184, 255, 0.5)');
    gr.addColorStop(1, 'rgba(122, 184, 255, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, 60);
    g.strokeStyle = 'rgba(234, 255, 251, 0.9)'; // le CORE électrique — net.
    g.lineWidth = 2;
    g.beginPath();
    for (let x = 0; x <= W; x += 24) g.lineTo(x, 30 + (x / 24 % 2 ? -5 : 5)); // le zigzag
    g.stroke();
    X13E.sol = cv;
  }
  // — La flèche du VENT : un chevron qui traverse l'aire (le sens se mirror).
  {
    const cv = document.createElement('canvas');
    cv.width = 40; cv.height = 16;
    const g = cv.getContext('2d');
    g.strokeStyle = 'rgba(174, 252, 246, 0.9)';
    g.lineWidth = 3;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(4, 2); g.lineTo(20, 8); g.lineTo(4, 14); g.stroke();
    g.beginPath(); g.moveTo(20, 2); g.lineTo(36, 8); g.lineTo(20, 14); g.stroke();
    X13E.arrow = cv;
  }
}

/** DESSIN des couches de zone (sous les entités) — que des blits et deux
 *  traits. La lecture d'abord : chaque contrainte se VOIT avant de mordre. */
function drawZoneLayers() {
  const bo = swarm.boss;
  // ——— COULOIR (chaleur) : les colonnes de feu serrent le passage.
  if (RUN_HEAT.couloir && X13E.col) {
    ctx.globalAlpha = 0.8;
    ctx.drawImage(X13E.col, 74, 0);
    ctx.drawImage(X13E.col, W - 96, 0);
    ctx.globalAlpha = 1;
  }
  // ——— LA BANDE D'OR EST MORTE (X14a1) : le tiers haut n'est plus une zone
  // de récompense — plus de blit, plus d'étiquette « ● ×2 ».
  // ——— X15a : LA LIGNE DU REPLI EST MORTE — UNE seule ligne pointillée reste
  // en bas de l'aire : CELLE DES VIES (rouge pâle, plus bas). Le repli se lit
  // AU VAISSEAU qui s'y repose (la mana y meurt), pas à une ligne de plus.
  // ——— LE MONOLITHE PISTON : la bande striée + ses DEUX générateurs.
  if (zoneKind === 'piston' && bo && !bo.dead) {
    // BXAc : LE MUR EN IMAGE REMPLACE les hachures — le mur dessinée par
    // Boss.draw occupe déjà [0 .. pistonH] sur toute la largeur ; seules ses
    // hachures SAUTENT, le LISÉRÉ CYAN du bord bas reste (la DA du Monolithe).
    if (bo.kind !== 'monolith') {
      ctx.fillStyle = X13E.pat;
      ctx.fillRect(0, 0, W, pistonH);
    }
    ctx.strokeStyle = bo.kind === 'monolith' ? '#35e0ff' : bo.accent; // liseré cyan du MUR · arête d'accent ailleurs
    ctx.lineWidth = 6; ctx.globalAlpha = 0.25;
    ctx.beginPath(); ctx.moveTo(0, pistonH); ctx.lineTo(W, pistonH); ctx.stroke();
    ctx.lineWidth = 2; ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.moveTo(0, pistonH); ctx.lineTo(W, pistonH); ctx.stroke();
    // MONO1 — plus de générateurs dessinés pour le Monolithe : les runes ALUMÉES
    // vivent sur la face du mur (Boss.draw — boss.js). Le liseré CYAN reste seul.
    if (bo.kind !== 'monolith') for (let g = 0; g < 2; g++) {   // les générateurs PULSENT (la bande se repousse).
      const gx = W * (g ? 1 - PISTON.genF : PISTON.genF), gy = pistonH - 26;
      const pu = 0.75 + 0.25 * Math.sin(zoneClk * 5 + g * Math.PI);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#0b1020';
      ctx.beginPath(); ctx.arc(gx, gy, PISTON.genR * 0.62, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = bo.accent;
      ctx.lineWidth = 2.5 * pu;
      ctx.beginPath(); ctx.arc(gx, gy, PISTON.genR * 0.62, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = pu;                     // …le cœur du générateur bat.
      ctx.fillStyle = bo.accent;
      ctx.beginPath(); ctx.arc(gx, gy, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ——— ZON2 : L'ÉCLIPSE OMBRE et le PRISME MIROIR sont MORTS — l'ombre de
  // demi-écran (FIGÉE depuis ECL1 : bo.eclA ne poste plus) et la ligne de
  // reflet + REFLET FANTÔME du vaisseau n'ont plus d'arène : plus de bloc,
  // plus de blit X13E.shadow.
  // ——— LE SOL ÉLECTRIFIÉ : la bande qui balaie (solY vit dans tickZones).
  if (modVague && modVague.id === 'sol' && X13E.sol) {
    ctx.globalAlpha = 0.9;
    ctx.drawImage(X13E.sol, 0, solY - 30);
    ctx.globalAlpha = 1;
  }
  // ——— LE VENT : les flèches traversent l'aire dans SON sens (le mirror est
  // un scale — le sprite, lui, reste CUIT une fois).
  if (modVague && modVague.id === 'vent' && X13E.arrow) {
    ctx.globalAlpha = 0.3;
    for (let i = 0; i < 5; i++) {
      const lx = ((swarm.clock * 150 + i * 227) % (W + 90)) - 45; // le flux défile.
      const ly = 120 + i * 145;
      if (ventDir > 0) ctx.drawImage(X13E.arrow, lx, ly);
      else { ctx.save(); ctx.translate(lx + 40, ly); ctx.scale(-1, 1); ctx.drawImage(X13E.arrow, 0, 0); ctx.restore(); }
    }
    ctx.globalAlpha = 1;
  }
}

// ——— X18b LE SAUT QUANTIQUE (le sceau des cycles de 40 vagues) —————————
// Cinématique automatique de 1,6 s — le jeu y est EN PAUSE LOGIQUE (rien ne
// change dans les chiffres du jeu) : un léger glitch RVB l'ouvre (0,3 s), tous
// les vaisseaux SE PLIENT en traits lumineux vers leur centre, un flash blanc
// (0,15 s) le scelle — puis la vague suivante démarre en ÈRE 1 (formes néon).
// Le bandeau « SAUT QUANTIQUE » tient 1,2 s. Les options FLASH et SECOUSSES le
// rendent DOUX si réduites (mêmes points de lecture que partout ailleurs).
const SAUT_DUR = 1.6;   // durée totale de la cinématique (s)
const SAUT_GLITCH = 0.3; // …dont le glitch RVB (s)
const SAUT_FLASH = 0.15; // …dont le flash blanc qui scelle (s)
const SAUT_BANNER = 1.2; // durée du bandeau (s)
let sautT = 0;             // s restantes de cinématique (0 : pas de saut)
let sautBannerSpr = null;  // le bandeau CUIT (« SAUT QUANTIQUE » — pré-cuit au chargement)

function startSaut() {
  sautT = SAUT_DUR;
  shake = Math.max(shake, 0.5); // le SAUT secoue — « SECOUSSES réduites » l'amortit déjà (×0,35)
  play('victory', 0.55, 1);     // l'accord du pliage — ni score ni chiffre n'y touchent
}

/** Le dessin de la cinématique (APRÈS le monde figé, AVANT la vignette). */
function drawSautOverlay() {
  const t = SAUT_DUR - sautT;            // écoulé depuis le déclenchement
  const soft = reducedFlash ? 0.45 : 1;  // « Flashs réduits » : la version douce
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // hors shake : l'effet EST le tremblement

  // ——— 1. LE GLITCH RVB (0,3 s) : tranches décalées + doubles fantômes —
  if (t < SAUT_GLITCH) {
    const k = 1 - t / SAUT_GLITCH;       // le glitch meurt en se fissurant
    const seed = Math.floor(t * 42);     // re-graine ~24 fois : ça CRACQUE
    const cv = ctx.canvas;
    for (let i = 0; i < 6; i++) {        // six tranches horizontales déplacées
      const y = (seed * 37 + i * 173) % H;
      const bh = 12 + ((seed * 53 + i * 91) % 42);
      const dx = (((seed * 71 + i * 29) % 23) - 11) * k * soft;
      ctx.drawImage(cv, 0, y * dpr, W * dpr, bh * dpr, dx, y, W, bh);
    }
    ctx.globalCompositeOperation = 'lighter'; // LE décalage RVB : deux fantômes
    ctx.globalAlpha = 0.14 * k * soft;        // qui s'additionnent en franges
    const gx = 4 * k * soft;
    ctx.drawImage(cv, 0, 0, cv.width, cv.height, gx, 0, W, H);
    ctx.drawImage(cv, 0, 0, cv.width, cv.height, -gx, gx * 0.4, W, H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  // ——— 2. LE PLIAGE : chaque vaisseau se REPLIE en trait lumineux vers le
  // centre (le boss vit DANS swarm.enemies ; le joueur rejoint son essaim).
  const fold = Math.min(1, Math.max(0, (t - 0.25) / 1.0)); // 0 → 1 (fin ≈ flash)
  if (fold > 0) {
    const CX = W / 2, CY = H * 0.42; // le point de repli — au-dessus du milieu
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineWidth = 2;
    const streak = (x, y, col) => {   // UN trait par vaisseau — zéro allocation
      const dx = CX - x, dy = CY - y;
      ctx.strokeStyle = col;
      ctx.globalAlpha = (0.3 + 0.55 * fold) * soft;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx * fold, y + dy * fold);
      ctx.stroke();
    };
    for (const e of swarm.enemies) {
      if (e.dead) continue; // les morts du cycle achevé ne reviennent pas —
      streak(e.x, e.y, e.t ? e.t.color : '#b06cff'); // mais les naissants (markT) OUI : ce sont EUX qu'on replie
    }
    if (lives > 0) streak(ship.x, ship.y, COLORS.player); // le joueur rejoint son essaim
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  // ——— 3. LE FLASH BLANC (0,15 s) : le pliage est ACHEVÉ — l'écran blanchit.
  if (t > SAUT_DUR - SAUT_FLASH) {
    const fk = Math.sin(Math.PI * (t - (SAUT_DUR - SAUT_FLASH)) / SAUT_FLASH); // 0→1→0
    ctx.globalAlpha = fk * 0.92 * soft; // « Flashs réduits » : un blanchiment doux
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  // ——— 4. LE BANDEAU « SAUT QUANTIQUE » (1,2 s) — CUIT, donc un seul blit.
  if (sautBannerSpr && t > 0.1 && t < 0.1 + SAUT_BANNER) {
    const a = Math.min(1, (t - 0.1) / 0.2, (0.1 + SAUT_BANNER - t) / 0.3);
    const L = sautBannerSpr; // { img, w, h } — levelLabel (halo cuit compris)
    ctx.globalAlpha = Math.max(0, a);
    const k2 = 2.4; // agrandi : c'est LE bandeau de la cinématique
    ctx.drawImage(L.img, W / 2 - (L.w * k2) / 2, H * 0.34 - (L.h * k2) / 2, L.w * k2, L.h * k2);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

// ——— Rendu
function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, W, H);

  // Screen shake : décale le monde (fond inclus), pas la vignette.
  // X7a : « secousses réduites » AMORTIT l'amplitude (×0,35) — un seul point
  // de lecture, toutes les secousses du jeu la respectent.
  let sx = 0, sy = 0;
  if (shake > 0) {
    const amp = reducedShake ? shake * 0.35 : shake;
    sx = (Math.random() - 0.5) * amp * 26;
    sy = (Math.random() - 0.5) * amp * 26;
  }
  ctx.translate(sx, sy);

  // Mini-zoom de 1 % pendant un hitstop (A4) : centré écran, il decroît avec
  // le freeze — l'impact se voit MÊME sans son. Un seul scale, une seule fois.
  // R1.3 : coupé par « Flashs réduits » ; le ratio est gardé (hitDur > 0).
  if (hitT > 0 && !reducedFlash && hitDur > 0) {
    const z = 1 + 0.01 * alpha(hitT / hitDur);
    ctx.translate(W / 2, H / 2);
    ctx.scale(z, z);
    ctx.translate(-W / 2, -H / 2);
  }

  // FX1 — LE PUNCH-ZOOM des GROS coups (boss.fxHit = 2) : le terrain grossit à
  // ×1,04 puis REVIENT en 0,25 s — même école que le mini-zoom du hitstop (centré
  // écran, ease-out sur son horloge) ; « Flashs réduits » le coupe, et « secousses
  // réduites » ne pose même pas le drapeau (côté fxHit).
  if (fxPunchT > 0 && !reducedFlash) {
    const z = 1 + 0.04 * alpha(fxPunchT / 0.25);
    ctx.translate(W / 2, H / 2);
    ctx.scale(z, z);
    ctx.translate(-W / 2, -H / 2);
  }

  bg.drawWorld(ctx); // nébuleuses, filante, étoiles scintillantes

  // ——— BX0 LE VOILE D'ARÈNE : pendant TOUT le combat de boss, l'aire est
  // teintée de SA teinte (rectangle plein alpha 0,08, SOUS les entités — le
  // ciel change avec le gardien). Les marges suivent la secousse.
  const bDa = swarm.boss && !swarm.boss.dead ? BOSS_DA[swarm.boss.kind] : null;
  if (bDa) {
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = bDa.teinte;
    ctx.fillRect(-60, -60, W + 120, H + 120);
    ctx.globalAlpha = 1;
  }
  // ——— BX0 · H3D5 : LA MORT EN SPRITE — sous `hyd3d`, le CADAVRE 3D d'Hydre
  // s'affaisse PENDANT que les explosions chainent : cellule n de hydre-mort
  // (12 images/s → 2 s, UNE FOIS), le pivot bodyCenter posé sur la mort, À LA
  // MÊME échelle que le corps. DESSINÉ AVANT les explosions : elles passent
  // par-dessus. Alpha plein jusqu'à 1,6 s puis fondu à 0 en 2 s. RÈGLE HYD7 :
  // save/restore appariés, aucun return entre eux.
  if (HYD3D_M && bDeathFx && bDeathFx.kind === 'hydre' && vfxReady('hydre-mort') && bDeathFx.t < 2) {
    const hIm = vfxImg('hydre-mort'); // le kit la garantit chargée — repli : les effets seuls tiennent
    if (hIm) {
      const hK = 360 / 512;                                   // MÊME échelle que le corps (HYD3D_SCALE de boss.js)
      const hCell = Math.min(23, Math.floor(bDeathFx.t * 12)); // 12 images/s — UNE FOIS, jamais de boucle
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';            // le corps EST là — PAS additive
      ctx.globalAlpha = bDeathFx.t < 1.6 ? 1 : Math.max(0, 1 - (bDeathFx.t - 1.6) / 0.4); // fondu 1,6 s → 2 s
      ctx.drawImage(hIm, hCell * 512, 0, 512, 512,
        bDeathFx.x - 256 * hK, bDeathFx.y - 253.8 * hK, 512 * hK, 512 * hK); // pivot bodyCenter posé sur la mort
      ctx.restore();
    }
  }

  // BX0 LES FISSURES LUMINEUSES : la mort du boss ouvre des lignes qui
  // PARTENT DU CENTRE — elles grandissent en 0,5 s puis s'effacent (1,6 s).
  if (bDeathFx) {
    const fu = Math.min(1, bDeathFx.t / 0.5);
    const fFade = bDeathFx.t < 1.1 ? 1 : Math.max(0, 1 - (bDeathFx.t - 1.1) / 0.5);
    const fR = 40 + fu * 320; // la longueur qui grandit
    ctx.save();
    ctx.globalAlpha = alpha(0.7 * fFade);
    ctx.strokeStyle = bDeathFx.da ? bDeathFx.da.pal[2] : '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let fi = 0; fi < FISS_ANG.length; fi++) { // table PRÉ-ALLOUÉE — zéro allocation
      const fa = FISS_ANG[fi];
      ctx.moveTo(bDeathFx.x, bDeathFx.y);
      ctx.lineTo(bDeathFx.x + Math.cos(fa) * fR, bDeathFx.y + Math.sin(fa) * fR);
    }
    ctx.stroke();
    ctx.restore();
  }

  // X15a : LA LIGNE DES VIES — LA seule ligne pointillée de l'aire : si un
  // ennemi la touche, tu perds une vie. Rouge PÂLE, un peu plus visible.
  ctx.strokeStyle = 'rgba(255, 138, 138, 0.4)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 10]);
  ctx.beginPath();
  ctx.moveTo(0, H - 24);
  ctx.lineTo(W, H - 24);
  ctx.stroke();
  ctx.setLineDash([]);

  // X13e — LES COUCHES DE ZONE (bandes et murs) se DESSINENT
  // SOUS les entités : chaque contrainte se lit avant de mordre.
  drawZoneLayers();

  // X13a : les LIGNES DE VISÉE pointillées sont MORTES — l'annonce de tir vit
  // SUR le tireur (coque rouge + anneau), dessinée AU-DESSUS des coques plus bas.

  // Entités.
  for (const p of powerups) {
    // S3.5 : la PASTILLE montre le niveau QUI VIENT — recalculée ici (l'état du
    // module peut avoir changé depuis le spawn) ; zéro allocation, un min().
    if (p.t.fam === 'arme') {
      const m = ship.mods[p.type];
      p.nextLvl = (m.lvl > 0 || m.perma) ? Math.min(MODULES[p.type].max, m.lvl + 1) : 0;
    } else {
      p.nextLvl = 0;
    }
    p.draw(ctx);
  }
  for (const b of ebullets) b.draw(ctx);

  // AIM1 — LE CHAMP MAGNÉTIQUE SE VOIT : cercle autour du vaisseau, rayon = le
  // champ RÉEL (swarm.gravR — ×2 avec BASTION GELÉ). UNE seule construction de
  // chemin : stroke (alpha 0,22) PUIS fill (0,06 — teinte ≤ le garde-fou 0,12)
  // sur le MÊME chemin — zéro allocation par image. globalAlpha RESTAURÉ après.
  if (swarm.gravR > 0 && state === 'playing') {
    const gaBack = ctx.globalAlpha; // la valeur d'avant — on la REND
    ctx.strokeStyle = '#7fd8ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, swarm.gravR, 0, Math.PI * 2);
    ctx.globalAlpha = 0.22; // le TRAIT du champ
    ctx.stroke();
    ctx.fillStyle = '#7fd8ff';
    ctx.globalAlpha = 0.06; // le REMPLISSAGE — même couleur, teinte ≤ 0,12
    ctx.fill();
    ctx.globalAlpha = gaBack; // restauré — le dessin d'après ne voit RIEN
  }

  for (const b of bullets) b.draw(ctx);
  drawOrbes(ctx); // X10a : les ORBES sont les objets VIFS de l'écran — au-dessus

  // ORBITALES (R3b) : néon DOUBLE TRAIT comme les boucliers — halo large
  // faible alpha puis trait net (chemin réutilisé), zéro shadowBlur. Les orbes
  // en recharge s'éteignent (le joueur VOIT la dévoration disponible).
  if (cardStats.orbCount > 0) {
    ctx.strokeStyle = cardStats.evoAureole ? '#ffd166' : '#7fe9ff'; // AURÉOLE : or
    for (let k = 0; k < cardStats.orbCount; k++) {
      const o = ORB_SLOTS[k];
      const ready = o.cd <= 0;
      ctx.globalAlpha = ready ? 1 : 0.35;
      const r = cardStats.evoAureole ? 6 : 4.5;
      ctx.beginPath();
      ctx.arc(o.x, o.y, r + 2.5, 0, Math.PI * 2);
      ctx.globalAlpha = (ready ? 1 : 0.35) * 0.25;
      ctx.lineWidth = 5;
      ctx.stroke();          // halo large…
      ctx.globalAlpha = ready ? 1 : 0.35;
      ctx.lineWidth = 2;
      ctx.stroke();          // …puis le trait net (même chemin)
      ctx.beginPath();       // le cœur plein de l'orbe
      ctx.arc(o.x, o.y, r * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // X6c LES DRONES : le glyphe HEXAGONE PRÉ-CUIT (drawPatronIcon — école
  // VORTEX), un blit par drone vivant. Les slots non positionnés dorment
  // (reset de run ou aucune carte drone — le dessin coûte RIEN dans ce cas).
  const dnD = Math.min(DRONE_CAP, ship.gear.hexBase + cardStats.droneN);
  for (let k = 0; k < dnD; k++) {
    const d = DRONE_SLOTS[k];
    if (!d.x && !d.y) continue; // jamais orbitalisé (fin de run, reset…)
    drawPatronIcon(ctx, d.x, d.y, 'hex', 22);
  }

  // SILLAGE (R3b) : l'aura de la coque — anneau pointillé qui tourne, pulse.
  if (cardStats.sillage) {
    ctx.strokeStyle = '#ff8a5c';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 8]);
    ctx.lineDashOffset = -ship.time * 30;
    ctx.globalAlpha = 0.5 + Math.sin(ship.time * 6) * 0.15;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 50, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  // X4b VORTEX (ENTROPIE / TROU NOIR) : le glyphe SPIRALE PRÉ-CUIT qui tourne
  // sur lui-même et se fond — un blit par slot vivant, jamais un path.
  for (const v of VOR_SLOTS) {
    if (v.t <= 0) continue;
    const a = Math.min(1, v.t * 2.5);       // le fondu de sortie tient la promesse
    const sz = VOR_R * 2 * (0.55 + 0.45 * a); // il RESSEMBLE pendant sa vie
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.rotate(-ship.time * 5);             // l'aspiration SE VOIT
    ctx.globalAlpha = a * 0.8;
    drawPatronIcon(ctx, 0, 0, 'spi', sz);
    ctx.restore();
  }

  // X4b STASE : les CARRÉS DE LUMIÈRE qui s'étendent (contour + voile pâle) —
  // deux primitives par slot, zéro sprite (l'école des flashs de kill).
  for (const s of SQ_SLOTS) {
    if (s.t <= 0) continue;
    const p = 1 - s.t / SQ_T;               // 0 → 1 : la lumière S'ÉTEND
    const half = 26 + (s.r - 12) * p * p;   // ease-in : la détente se lit
    ctx.globalAlpha = (1 - p) * 0.75;
    ctx.strokeStyle = '#baf7c4';            // le vert pâle du contrôle (LE CARRÉ)
    ctx.lineWidth = 2.5;
    ctx.strokeRect(s.x - half, s.y - half, half * 2, half * 2);
    ctx.globalAlpha = (1 - p) * 0.07;
    ctx.fillStyle = '#baf7c4';
    ctx.fillRect(s.x - half, s.y - half, half * 2, half * 2);
  }
  ctx.globalAlpha = 1;

  drawLinks(ctx, swarm); // X2c : les liens du tisseur SOUS les coques (ondoyants)
  drawMines(ctx, swarm); // X2d : les mines du MINEUR, elles aussi sous les coques
  drawBooms(ctx);        // X3.2 : les cercles qui se contractent (affixe EXPLOSIF)
  // X3b AURA DE HÂTE : le cercle CUIT sous les porteurs — un blit par porteur,
  // jamais un arc recalculé (l'upload a eu lieu au prewarm). X23c — le DISQUE
  // n'est PLUS dessiné sous les ennemis et les élites (l'effet de jeu reste :
  // auraB +30 % dans enemies.js) ; SEULS les BOSS le gardent.
  for (const e of swarm.enemies) {
    if (!e.dead && e.isBoss && e.aAura && auraSpr.img)
      ctx.drawImage(auraSpr.img, e.x - auraSpr.S / 2, e.y - auraSpr.S / 2, auraSpr.S, auraSpr.S);
  }
  resetNameRects(); // X10d : la grille des NOMS d'ennemis se vide une fois par frame
  resetDrawProbe(); // X18c : la SONDE DES COQUES recompte à chaque frame (esr/esn — réaliste vs néon de repli)
  // X13e BROUILLARD : dans le voile, les ennemis sont À PEINE VISIBLES — mais
  // les ANNONCES DE TIR (anneaux, étiquettes) se lisent AU-DESSUS : la nuit
  // n'aveugle que les coques, jamais les promesses.
  const veilOn = !!(modVague && modVague.id === 'brouillard');
  for (const e of swarm.enemies) {
    if (!e.dead) {
      ctx.globalAlpha = veilOn && ((e.x < W / 2) === veilLeft) ? 0.3 : 1;
      e.draw(ctx); // morts : déjà compactés, garde par sécurité
    }
  }
  ctx.globalAlpha = 1;
  if (veilOn && X13E.fog) ctx.drawImage(X13E.fog, veilLeft ? 0 : W / 2, 0); // le voile lui-même…
  // ——— F2 LES VAGUES ÉVÉNEMENTS AU-DESSUS DES COQUES :
  // BLACK-OUT — le voile noir (alpha 0,92) SAUF le cercle de lumière (170 px,
  // dégradé radial doux) autour du vaisseau ; les tirs ennemis et les « yeux »
  // des coques sont REDDESSINÉS par-dessus (points lumineux) ;
  // PRIME — l'anneau doré qui respire, le ▼ « PRIME » au-dessus et le compte à
  // rebours sous ses pieds.
  if (evtVague) {
    ctx.save();
    const evId = evtVague.id;
    if (evId === 'blackout') {
      // Le dégradé RADIAL se PADDE avec son dernierarrêt : au-delà de 170 px,
      // le voile est PLEIN (alpha 0,92) sans second rect.
      const g = ctx.createRadialGradient(ship.x, ship.y, 40, ship.x, ship.y, 170);
      g.addColorStop(0, 'rgba(3, 5, 12, 0)');
      g.addColorStop(0.72, 'rgba(3, 5, 12, 0.6)');
      g.addColorStop(1, 'rgba(3, 5, 12, 0.92)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // Les LUMIERS SURVIVENT au noir : les « yeux » des coques…
      for (const e of swarm.enemies) {
        if (e.dead) continue;
        ctx.fillStyle = e.t.color || '#fff';
        ctx.fillRect(e.x - 2, e.y - 7, 4, 4);
      }
      // …et les tirs ennemis (dessinÉS SOUS le voile plus haut — redessinés ici).
      ctx.fillStyle = '#9fdcff';
      for (const b of ebullets) { if (!b.dead) ctx.fillRect(b.x - 1.5, b.y - 1.5, 3, 3); }
    } else if (evId === 'prime' && prime && !prime.dead) {
      const r = Math.max(prime.t.w, prime.t.h) / 2 + 6;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(prime.x, prime.y, r + Math.sin(ship.time * 6) * 2, 0, Math.PI * 2); // l'anneau RESPIRE
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.textAlign = 'center';
      ctx.font = '700 13px ui-monospace, Menlo, monospace';
      ctx.fillText('▼ PRIME', prime.x, prime.y - r - 10);                                  // le marqueur AU-DESSUS
      ctx.fillText(String(Math.max(0, Math.ceil(prime.primeT))), prime.x, prime.y + r + 16); // le COMPTE À REBOURS
    }
    ctx.restore();
  }
  drawBossPieces(ctx); // X26 : les pièces (pictos CUITs + liens) et « OUVERT » — AU-DESSUS des coques
  drawOrbeRings(ctx); // X13a : l'anneau rouge qui se resserre SUR le tireur qui va tirer
  drawBomTarget(ctx); // X16g : la cible de l'artillerie — SOUS le vaisseau (il la porte)
  ship.draw(ctx);
  // ——— SAUT2b VAISSEAU JUMEAU (JUM1) : le DOUBLE en MIROIR HORIZONTAL (x' = W − x,
  // repère retourné — la technique DE LA zone PRISME MIROIR) qui REJOUÉ LE VRAI
  // RENDU DU VAISSEAU à alpha 0,75 + halo '#9ff0ff' : il SE VOIT enfin. Il ne prend
  // PAS de coups — c'est un double VISUEL qui tire les MÊMES salves (plus haut, x' = W − x).
  if (singuP('jumeau')) {
    // JUM1 — le jumeau C'EST LE VRAI VAISSEAU en miroir : ship.draw(ctx) dans le
    // repère retourné (x' = W − x, même y). Pas de fantôme générique : les
    // ailerons lumineux, la traînée du PALIER et le HALO sont LES SIENS.
    // draw n'a pas d'effet de bord (juste un lazy `this._aura ??=` one-shot) →
    // pas de paramètre ghost. Zéro allocation par image.
    const jOff = Math.abs(W / 2 - ship.x) < 30 ? (ship.x <= W / 2 ? -60 : 60) : 0; // au CENTRE les deux se superposent : le jumeau décale de 60 px vers le côté opposé (en miroir : translate(jOff) donne W − x − jOff, donc −60 pousse le double vers la DROITE quand le vaisseau est à gauche)
    ctx.save();
    ctx.globalAlpha = 0.75;                       // visible — pas un fantôme à 0,36
    ctx.shadowColor = '#9ff0ff';                  // fin contour lumineux (le halo du double)
    ctx.shadowBlur = 12;                          // remis à 0 après le restore (état sauvegardé) + ici
    ctx.translate(W, 0); ctx.scale(-1, 1);        // le miroir : W − x
    if (jOff) ctx.translate(jOff, 0);             // décale le jumeau en MONDE de W − x − jOff
    ship.draw(ctx);                               // LE VRAI vaisseau, même rendu que plus haut
    ctx.restore();
    ctx.shadowBlur = 0;
  }
  // ——— SAUT2b TROU NOIR : cœur sombre, anneau d'accrétion qui TOURNE et le rayon
  // d'effacement (120 px) — alpha ≤ 0,5 : les tirs ennemis restent lisibles.
  // Zéro allocation par image (quatre tracés, pas de canvas neuf).
  if (trOn > 0) {
    const f = Math.max(0, Math.min(1, trOn / 0.3, (TR_DUR - trOn) / 0.25)); // fanage entrée/sortie
    ctx.save();
    ctx.globalAlpha = 0.5 * f;
    ctx.fillStyle = '#160a26';
    ctx.beginPath(); ctx.arc(trX, trY, 24, 0, Math.PI * 2); ctx.fill();      // le CŒUR
    ctx.strokeStyle = '#b388ff';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 9]);
    ctx.lineDashOffset = -ship.time * 34;           // l'anneau TOURNE
    ctx.beginPath(); ctx.arc(trX, trY, 62, 0, Math.PI * 2); ctx.stroke();    // l'accrétion
    ctx.globalAlpha = 0.28 * f;
    ctx.beginPath(); ctx.arc(trX, trY, BH_ERASE, 0, Math.PI * 2); ctx.stroke(); // le rayon qui efface
    ctx.setLineDash([]);
    ctx.restore();
  }
  drawBalBFx(ctx); // BAL-B : anneaux/teintes/fils/cage des effets pénalisants + voile AVEUGLÉ (les tirs ennemis du cercle y sont redrawnés)
  // ——— PW2 : LA JAUGE DE DÉFERLANTE — FINE, SOUS le vaisseau. Pleine avant le
  // déclenchement (elle vide PUIS mirror les 6 s de déferlante) ; deux fillRect,
  // zéro allocation par image (la couleur est CUITA au déclenchement).
  if (state === 'playing' && dflJ > 0.5) {
    const gw = 46, gh = 3;
    const gx = ship.x - gw / 2, gy = ship.y + Math.max(ship.halfH, 14) + 8;
    ctx.save();
    if (dflT > 0) { // en déferlante : la jauge DIT le temps restant, elle fane
      ctx.globalAlpha = 0.5 + 0.4 * Math.min(1, dflT / DEF_DUR);
      ctx.fillStyle = dflCol;
    } else {        // hors : le rail sombre + le remplissage aux kills
      ctx.globalAlpha = 0.3; ctx.fillStyle = '#0d1420';
      ctx.fillRect(gx - 1, gy - 1, gw + 2, gh + 2);
      ctx.globalAlpha = 0.9; ctx.fillStyle = dflCol;
    }
    ctx.fillRect(gx, gy, gw * Math.min(1, dflJ / DEF_SEUIL), gh);
    ctx.restore();
  }
  // PW2 §3 : LA TEINTE — l'écran se colore LÉGÈREMENT de celle du vaisseau
  // pendant les 6 s (alpha ≤ 0,12 : les tirs ennemis restent lisibles — §6).
  if (state === 'playing' && dflT > 0) {
    const a = 0.12 * Math.min(1, (DEF_DUR - dflT) / 0.35) * Math.min(1, dflT / 0.6);
    if (a > 0.004) { ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = dflCol; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  }
  drawFxLines(ctx); // C2 : les arcs d'ÉCLAIR et les traits de MIROIR traversent la horde
  // C2 GALVANISÉ : le compteur « ×N » DISCRET sous le vaisseau — les piles de
  // dégâts des frôlements (max 15, fenêtre 5 s). Le bleu glacier dit le GEL qui arme.
  if (galvStk > 0 && galvT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, galvT / 0.6) * 0.9; // la sortie fane avec la fenêtre
    ctx.fillStyle = '#8fd3ff';
    ctx.font = '700 12px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`×${galvStk}`, ship.x, ship.y + Math.max(ship.halfH, 14) + 26);
    ctx.restore();
  }
  if (ship.marked && !ship.marked.dead) drawMark(ctx, ship.marked.x, ship.marked.y, ship.time); // X14a2 : le réticule TOURNE sur la CIBLE (sprite cuit)
  if (ship.gun === 'essaim') drawDrones(ctx, ship); // …et les DRONES du PORTE-ESSAIM là où ils volent
  if (ordTgt && !ordTgt.dead) { // ARB5 ORDRE DE MISSION : le RING de la cible
    ctx.strokeStyle = PATRONS.hex.couleur;           // POSÉE — le joueur VOIT l'ordre
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ordTgt.x, ordTgt.y, 16 + (ordTgt.t.w || 30) / 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (runEvo) drawEvoFX(ctx); // X16d : le rayon, les cônes, les rayons et les arcs de L'ÉVOLUTION
  // X13e SURCHAUFFE : le liseré ORANGE dit « le canon mord ×1,5 » — un arc,
  // jamais un flou (l'école double-trait allégée : une passe suffit ici).
  if (zoneSur && state === 'playing') {
    ctx.globalAlpha = 0.45 + 0.18 * Math.sin(ship.time * 8);
    ctx.strokeStyle = '#ff9f43';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(ship.x, ship.y, 36, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // X22 : L'ESCADRILLE — plus RIEN ne vole autour du vaisseau. Avant le piqué :
  // de PETITES FLÈCHES aux couleurs de patron au bord d'où elle ARRIVE (pulse,
  // 0,5 s). Pendant : les héros en V TRAVERSENT l'écran — les sprites cuits
  // blités, orientés selon l'axe (haut / traverse). Zéro allocation.
  // X24 : les flèches ne promettent PLUS QUE l'ESCADRILLE (toujours le BAS) ;
  // les autres ultimes promettent un HALO qui pulse sur la coque.
  if (raidAnnT > 0 && !raidOn) {
    const pu = 0.4 + 0.55 * Math.abs(Math.sin((RAID_ANNOUNCE - raidAnnT) * 16));
    if (ultiPlan === 'fleche') {
      ctx.globalAlpha = pu;
      for (let i = 0; i < AILIER_SLOTS; i++) { // S4 : les CINQ promettent l'appel
        ctx.fillStyle = AILER_COLORS[i];
        // X24 : PAR LE BAS — triangles qui PUSSENT vers le haut (côtés MORTS)
        const ax = raidLane[i];
        ctx.beginPath(); ctx.moveTo(ax - 6, H - 8); ctx.lineTo(ax + 6, H - 8); ctx.lineTo(ax, H - 21); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else { // ——— l'autre ultime naît SUR la coque : un halo à SA couleur
      ctx.globalAlpha = pu;
      ctx.strokeStyle = (ULTIMES[ultiPlan] ?? ULTIMES.fleche).color;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(ship.x, ship.y, 44 + 12 * pu, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  if (raidOn) {
    if (ultiKind === 'fleche') { // X24 : l'ESCADRILLE se dessine en V montant
      for (let i = 0; i < AILIER_SLOTS; i++) { // S4 : les CINQ se dessinent À CHAQUE appel
        // X24b — LA TRAÎNÉE DE RÉACTEUR : disques décroissants SOUS le héros
        // (il vole vers le HAUT), dans LA couleur de son patron — zéro allocation.
        for (let k = 3; k >= 1; k--) {
          ctx.globalAlpha = Math.max(0, 0.26 - k * 0.07);
          ctx.fillStyle = AILER_COLORS[i];
          ctx.beginPath(); ctx.arc(raidX[i], raidY[i] + 8 + k * 12, Math.max(0.6, 7 - k * 1.6), 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        drawAilerAt(ctx, i, raidX[i], raidY[i], 1.6); // X24b : À L'ÉCHELLE ×1,6 — « les ULTIMES doivent être LISIBLES »
      }
    } else drawUltiFX(ctx);       // X24 : RAYON · ORBE · NOVA · NUÉE · BOMBE
  }
  // ARB3 FORMATION (Escadrille III) : après le passage, la section RESTE en V
  // autour du vaisseau (les traçants partent de MÊME — raidShotsTick).
  if (!raidOn && raidFormT > 0 && ultiKind === 'fleche') {
    for (let i = 0; i < AILIER_SLOTS; i++) drawAilerAt(ctx, i, raidX[i], raidY[i], 1.2);
  }
  // E1 — LES TRAÇANTS DE L'ESCADRILLE : traits FINS de la couleur de l'ailier,
  // blités sur le pool PRÉALLOUÉ (zéro alloc) — ils volent MÊME dans la queue
  // de sortie du passage (raidShotsTick les fait monter jusqu'en haut).
  if (raidShotN > 0) {
    ctx.globalAlpha = 0.85;
    for (let s = 0; s < ULTI_SHOT_SLOTS; s++) {
      if (!raidShotOn[s]) continue;
      ctx.fillStyle = AILER_COLORS[raidShotO[s]];
      ctx.fillRect(raidShotX[s] - 1, raidShotY[s] - 8, 2, 16);
    }
    ctx.globalAlpha = 1;
  }
  if (skT[2] > 0) drawClone(ctx, ship.x - 38, ship.y + 6, ship.time); // X10c : le CLONE — un ÉCHO blafard
  if (beamT > 0) drawBeam(ctx, beamX, beamY, beamT / BEAM_T);         // X10c : la FRAPPE ORBITALE — le rayon du ciel
  particles.draw(ctx);

  // ——— X13c TOTALITÉ : L'ÉCLIPSE assombrit l'écran 3 s. UN voile (fillRect —
  // zéro allocation, marge ±30 px pour le shake), puis SEULES LES ORBES
  // RALLUMENT : drawOrbes/drawOrbeRings repassent par-dessus la nuit. Le
  // combat reste lisible — c'est LA leçon d'adresse de la signature.
  {
    const bd = swarm.boss;
    if (bd && !bd.dead && bd.sigDark > 0) {
      const T = SIG_GEO.totalite.darkT;
      // Fondu : 0,4 s à la montée · tenu · 0,6 s à la descente — jamais de marche.
      const f = Math.min(1, (T - bd.sigDark) / 0.4, bd.sigDark / 0.6);
      ctx.globalAlpha = Math.max(0, 0.62 * f);
      ctx.fillStyle = '#04060e';
      ctx.fillRect(-30, -30, W + 60, H + 60);
      ctx.globalAlpha = 1;
      drawOrbes(ctx);       // les orbes brillent SEULES dans la nuit…
      drawOrbeRings(ctx);   // …annonces comprises (celles qui pendent chez les tireurs)
    }
  }

  // ——— ECL1/ECLm2 LE FLASH D'INVERSION : plein écran UNIQUE par inversion
  // (fillRect — zéro allocation, marge ±30 px comme les autres voiles), chaud
  // #ffe2a0 (SOLEIL) ou violet #8c74ff (LUNE) — jamais blanc pur. Alpha 0,45 → 0
  // en 0,35 s. Sous « Flashs réduits » (R1.3) : AUCUN flash plein écran — le
  // signal a posé le LISÉRÉ au lieu du flash. Dessiné PAR-DESSUS la nuit X13c.
  if (eclFlashT > 0) {
    ctx.globalAlpha = alpha(ECL_FLASH_A * (eclFlashT / ECL_FLASH_DUR));
    ctx.fillStyle = eclFlashCol;
    ctx.fillRect(-30, -30, W + 60, H + 60);
    ctx.globalAlpha = 1;
  } else if (eclLisT > 0) { // ECLm2 — le liséré coloré 6 px : monte vite (0,1 s), s'efface sur la reste des 0,4 s
    const p = eclLisT / ECL_LIS_DUR;              // 1 (posé) → 0 (éteint)
    const k = p >= 0.75 ? (1 - p) / 0.25 : p / 0.75; // aplati à 0,5 pendant la montée, puis retombe
    ctx.globalAlpha = alpha(0.5 * k);             // alpha 0,5 MAX (borné par l'helper alpha())
    ctx.fillStyle = eclFlashCol;
    ctx.fillRect(0, 0, W, 6);                      // bord HAUT du terrain
    ctx.fillRect(0, H - 6, W, 6);                  // bord BAS
    ctx.fillRect(0, 0, 6, H);                      // bord GAUCHE
    ctx.fillRect(W - 6, 0, 6, H);                  // bord DROIT
    ctx.globalAlpha = 1;
  }

  // FLASHS LOCAUX DE KILL (R1.3) : les disques dégradés pré-cuits, étirés à
  // la taille voulue — alpha 0,5 → 0 en FLASH_DUR. Zéro flou temps réel :
  // c'est un drawImage par étincelle, et le pool ne tourne jamais.
  if (flashSprite && !reducedFlash) {
    for (let i = 0; i < flashes.length; i++) {
      const f = flashes[i];
      if (f.t <= 0) continue;
      ctx.globalAlpha = alpha(0.5 * (f.t / FLASH_DUR));
      const h2 = f.size / 2;
      ctx.drawImage(flashSprite, f.x - h2, f.y - h2, f.size, f.size);
    }
    ctx.globalAlpha = 1;
  }

  // ——— PW1 §2 LE BALAYAGE DE FIN DE VAGUE + LES MORTS EN CHAÎNE ————————
  // L'onde blanche GRANDIT depuis le vaisseau et s'éteint en ≤ 0,55 s (la
  // garde-fou §6 : la teinte plein écran reste ≤ 0,12). Le « ×N » de la mêlée
  // naît POP et grossit avec la série — néon double-trait comme les bandeaux
  // (une seule passe de tracé par frame, le centre suit la mêlée).
  if (sweepT > 0) {
    const p = 1 - sweepT / SWEEP_T;             // 0 → 1 : l'onde MÛR
    const r = 30 + p * Math.max(W, H) * 0.72;   // elle balaie TOUTE l'aire
    ctx.globalAlpha = (1 - p) * 0.4;            // l'anneau — il s'amincit
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4 - 3 * p;
    ctx.beginPath(); ctx.arc(sweepX, sweepY, r, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = (1 - p) * 0.12;           // la teinte : le garde-fou §6 (≤ 0,12)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-30, -30, W + 60, H + 60);
    ctx.globalAlpha = 1;
  }
  if (chainWinT > 0 && chainN >= 4) {           // §2 : le compteur flottant « ×12 »
    const ca = Math.min(1, chainWinT / 0.3);    // il s'efface dans ses 0,3 dernières dixièmes
    const cpop = Math.min(1, (1 - chainWinT) * 8); // …et il POP à la naissance
    const csize = (17 + Math.min(34, chainN * 1.5)) * (0.92 + cpop * 0.3);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${csize | 0}px ui-monospace, Menlo, monospace`;
    ctx.lineJoin = 'round';
    ctx.globalAlpha = ca * 0.35;
    ctx.strokeStyle = '#45f7e8';                // le halo : large et faible…
    ctx.lineWidth = csize * 0.18;
    ctx.strokeText(`×${chainN}`, chainCX, chainCY);
    ctx.globalAlpha = ca;                       // …puis l'arête nette par-dessus
    ctx.fillStyle = '#eafffb';
    ctx.fillText(`×${chainN}`, chainCX, chainCY);
    ctx.restore();
  }

  // X16i — LES ONDES LUMINEUSES DES EXPLOSIONS (famille BOMBES : Démolisseur,
  // kamikazes) : un anneau doré À CŒUR BLANC qui grandit et s'amincit en
  // s'efface — traits nus sur pool FIXE (l'école des RAY/ARC : zéro alloc).
  for (let i = 0; i < BOOM_SLOTS.length; i++) {
    const s = BOOM_SLOTS[i];
    if (s.t <= 0) continue;
    const p = 1 - s.t / BOOM_DUR;               // 0 → 1 : l'onde MÛR
    const r = s.r * (0.4 + 0.7 * p);            // elle GRANDIT
    ctx.globalAlpha = (1 - p) * 0.85;           // le HALO doré…
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3.5 - 2.5 * p;
    ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = (1 - p) * 0.6;            // …puis le CŒUR blanc qui le suit.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(s.x, s.y, r * 0.72, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // X16c LE SAUT HYPERESPACE — l'ANNONCE (anneau blanc-bleu qui grandit
  // 0 → 40 px + 4 traits de lumière convergents), la FLASH d'arrivée et la
  // TRAÎNÉE montante. Sprites CUITs (prewarmJumpFX) — des drawImage, zéro GC.
  if (jumpFX.ring && swarm.jumpQ.length) {
    for (const q of swarm.jumpQ) {
      const p = 1 - Math.max(0, q.t) / q.dur; // 0 → 1 : l'annonce MÛR
      const ease = p * (2 - p);               // accélération douce
      const rad = 6 + (JUMP.rMax - 6) * ease; // l'anneau grandit vers 40 px
      ctx.globalAlpha = 0.35 + 0.6 * ease;
      const s = (rad / JUMP.rMax) * 96;       // le sprite est CUIT à 96 px
      ctx.drawImage(jumpFX.ring, q.x - s / 2, q.y - s / 2, s, s);
      // 4 traits CONVERGENTS : ils partent de loin, TOURNENT en rentrant au centre
      const rr = (1 - ease) * 70 + rad;
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4 + p * 1.3;
        const rx = q.x + Math.cos(a) * rr, ry = q.y + Math.sin(a) * rr;
        ctx.globalAlpha = 0.25 + 0.75 * ease;
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(a - Math.PI / 2); // la pointe du trait VERS le centre
        ctx.drawImage(jumpFX.ray, -4, -12, 8, 24);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }
  for (const f of jumpFlashes) { // la FLASH blanche de l'arrivée (0,12 s)
    if (f.t <= 0 || !flashSprite) continue;
    ctx.globalAlpha = Math.min(1, f.t / JUMP_FLASH_DUR);
    ctx.drawImage(flashSprite, f.x - 36, f.y - 36, 72, 72);
  }
  ctx.globalAlpha = 1;
  for (const tr of jumpTrails) { // la traînée montante qui s'efface
    if (tr.t <= 0) continue;
    const a = tr.t / JUMP_TRAIL_T;
    ctx.globalAlpha = a * 0.8;
    ctx.fillStyle = '#bfe9ff';
    const hgt = 30 * (1 - a) + 8; // elle MONTE en s'étirant…
    ctx.fillRect(tr.x - 1.5, tr.y - hgt - (JUMP_TRAIL_T - tr.t) * 60, 3, hgt); // …puis s'efface
  }
  ctx.globalAlpha = 1;

  // Scores flottants : atlas de chiffres (A1) — chaque glyphe est un drawImage
  // découpé dans l'atlas pré-cuit. Zéro fillText, zéro rasterisation en combat.
  for (const p of popups) drawPopup(p);
  ctx.globalAlpha = 1;

  // X7a CHIFFRES DE DÉGÂTS : même école — des drawImage dans l'atlas CUIT,
  // option « # CHIFFRES » (menu). Le pool de 64 tourne en circulation.
  if (dmgMode !== 'aucun') drawDmgNums(); // X10a : l'interrupteur a TROIS états

  // ÉTIQUETTES DE RAMASSAGE (S1/S3) : « TRIPLE III → IV » et compagnie —
  // sprites cuits au chargement, pool pré-alloué : encore que des drawImage.
  drawPickLabels();

  // FX1 — L'ABERRATION CHROMATIQUE des GROS coups (boss.fxHit = 2) : le canvas
  // REDÉSSINÉ décalé — rouge à −3 px / bleu à +3 px sous 'lighter', alpha 0,25
  // qui s'éteint dans ses 0,2 s. Les DEUX tampons vivent HORS FRAME (créés une
  // fois, recyclés — recréés seulement si le terrain change de taille) : zéro
  // allocation par image. La teinte se cuit en 'multiply' (canal ROUGE PUR /
  // BLEU PUR) ; le shake et le punch sont REMIS À NU (le décalage EST l'effet).
  if (fxAberrT > 0 && !reducedShake && !reducedFlash) { // les DEUX options la coupent (école X7a)
    const cw = ctx.canvas.width, chh = ctx.canvas.height; // le bitmap en PIXELS RÉELS
    if (!abRed || abRed.width !== cw) { abRed = document.createElement('canvas'); abRed.width = cw; abRed.height = chh; }
    if (!abBleu || abBleu.width !== cw) { abBleu = document.createElement('canvas'); abBleu.width = cw; abBleu.height = chh; }
    const rc2 = abRed.getContext('2d'), bc2 = abBleu.getContext('2d');
    rc2.globalCompositeOperation = 'source-over'; // la bitmap entière…
    rc2.drawImage(ctx.canvas, 0, 0);
    rc2.globalCompositeOperation = 'multiply';    // …puis LE CANAL SEUL (rouge pur)
    rc2.fillStyle = '#ff0000'; rc2.fillRect(0, 0, cw, chh);
    bc2.globalCompositeOperation = 'source-over';
    bc2.drawImage(ctx.canvas, 0, 0);
    bc2.globalCompositeOperation = 'multiply';
    bc2.fillStyle = '#0040ff'; bc2.fillRect(0, 0, cw, chh); // bleu franc : la séparation SE VOIT
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);       // hors shake et hors punch : le décalage seul
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.25 * Math.max(0, fxAberrT / 0.2); // il s'éteint dans ses 0,2 s
    ctx.drawImage(abRed, -3, 0, W, H);            // le ROUGE à −3 px
    ctx.drawImage(abBleu, 3, 0, W, H);            // le BLEU à +3 px
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.restore();                                // le transform du monde revient (vignette / HUD)
  }

  // FLASH BLANC PLEIN ÉCRAN (R1.3) : RÉSERVÉ À LA MORT DU BOSS — 10 % maximum,
  // alpha borné par `alpha()` (un NaN serait ignoré par le canvas et l'ancien
  // alpha 1 blanchirait tout l'écran : c'était LE flash total du joueur).
  // Transform remis à nu : le flash ne tremble pas avec le shake.
  if (hitT > 0 && hitFlash > 0) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = alpha(hitFlash * (hitDur > 0 ? hitT / hitDur : 0));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  // FX1 — LE FLASH ÉBLOUI : blanc PLEIN écran, alpha 0,5 → 0 en 0,35 s. « RÉDUIRE
  // LES FLASHS » l'apaise à 0,2 — JAMAIS coupé : c'est LA pénalité de l'effet.
  if (fxDazeT > 0) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);       // hors shake : le flash ne tremble pas
    ctx.globalAlpha = alpha((reducedFlash ? 0.2 : 0.5) * (fxDazeT / BALB_FX.ebloui.dur));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  // ——— PW1 §4 LE RÉCAPITULATIF DE FIN DE VAGUE : 1,5 s, EN BAS DU TERRAIN,
  // DISCRET (gris d'interface, jamais au centre — la salle respire). Il se lit
  // PENDANT le souffle ; son texte est CUIT UNE FOIS par vague (startBreath).
  if (waveRecT > 0 && waveRecTxt) {
    const ra = Math.min(1, (1.5 - waveRecT) / 0.2, waveRecT / 0.3); // entrée 0,2 s · sortie 0,3 s
    ctx.save();
    ctx.globalAlpha = alpha(ra) * 0.8; // discret : le garde-fou §6 ne blanchit rien
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 17px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#8fa3c7';
    ctx.fillText(waveRecTxt, W / 2, H - 56);
    ctx.restore();
  }

  // X9d COMPTE À REBOURS POST-BOSS : « VAGUE n DANS 3… » — la RESPIRATION se
  // lit au centre (la salle est calme, le butin arrive vers la coque). Le n se
  // SAUTE d'ESPACE / CLIC. Recette néon double-trait des autres bandeaux.
  if (state === 'playing' && breathT > 0 && breathBoss) {
    const secs = Math.max(1, Math.ceil(breathT)); // « 3… 2… 1 » — jamais de « 0 » affiché
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 40px ui-monospace, Menlo, monospace';
    ctx.lineJoin = 'round';
    const label = `VAGUE ${swarm.wave + 1} DANS ${secs}`;
    ctx.strokeStyle = '#45f7e8'; // le halo : large et faible…
    ctx.lineWidth = 9;
    ctx.globalAlpha = 0.35;
    ctx.strokeText(label, W / 2, H * 0.4);
    ctx.globalAlpha = 1;         // …puis l'arête nette par-dessus
    ctx.fillStyle = '#eafffb';
    ctx.fillText(label, W / 2, H * 0.4);
    ctx.font = '700 15px ui-monospace, Menlo, monospace'; // le rappel du saut
    ctx.globalAlpha = 0.55 + 0.2 * Math.sin(swarm.clock * 6); // pulse lent (horloge du manager)
    ctx.fillStyle = '#8fa3c7';
    ctx.fillText('ESPACE / CLIC — PASSER · RÉCUPÈRE LE BUTIN', W / 2, H * 0.4 + 42);
    ctx.restore();
  }

  // Bannière "VAGUE n" pendant les transitions : fondu d'entrée/sortie.
  // Sur un palier boss, le nom du modèle s'affiche en dessous.
  // A6 : l'ombre à shadowBlur 26 par frame laisse place au NÉON DOUBLE TRAIT —
  // strokeText large et faible (lineJoin arrondi) puis le texte net. Cuit par
  // personne, recalculé par personne : le texte n'est tracé qu'une fois.
  if (state === 'playing' && swarm.showBanner) {
    const dur = Math.max(0.1, swarm.cooldownMax);
    // (dur-cooldown)/0.25 = fondu d'entrée ; cooldown/0.4 = fondu de sortie.
    const alpha = Math.max(0, Math.min(1, (dur - swarm.cooldown) / 0.25, swarm.cooldown / 0.4));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 46px ui-monospace, Menlo, monospace';
    ctx.lineJoin = 'round';
    // X13e : une vague MODIFIÉE porte SON NOM dans la bannière (« VAGUE 23 —
    // BROUILLARD ») — la contrainte s'annonce AUSSI visuellement. F2 : une vague
    // ÉVÉNEMENT porte SON NOM de la MÊME façon (« VAGUE 23 — RUÉE »).
    const evName = evtVague ? evtVague.name : modVague ? modVague.name : '';
    const vtxt = `VAGUE ${swarm.wave}` + (evName ? ` — ${evName}` : '');
    // Halo : stroke large faible alpha du MÊME chemin (tracé une fois)…
    ctx.strokeStyle = '#45f7e8';
    ctx.lineWidth = 9;
    ctx.globalAlpha = alpha * 0.35;
    ctx.strokeText(vtxt, W / 2, H * 0.4);
    // …puis l'arête nette par-dessus.
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#eafffb';
    ctx.fillText(vtxt, W / 2, H * 0.4);
    if (swarm.wave % BOSS_EVERY === 0 || swarm.wave % FINAL_WAVE === 0) { // X9a : chaque palier — et l'Architecte de CHAQUE étage — porte SON nom
      const bi = bossInfoFor(swarm.wave);
      // X27 : le boss porte SES TRAITS dans la bannière (« LA CHIMÈRE ·
      // TÉLÉPORTEUSE · MIROIR ») — les affixes X3b sont morts, l'étage a dit.
      let blabel = bi.label;
      const btb = swarm.boss; // null-safe : bannière ET boss mort
      if (btb && btb.traitN) blabel += ' · ' + btb.traitLabel;
      ctx.font = '700 19px ui-monospace, Menlo, monospace';
      ctx.strokeStyle = bi.color;
      ctx.lineWidth = 5;
      ctx.globalAlpha = alpha * 0.4;
      ctx.strokeText(blabel, W / 2, H * 0.4 + 52);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = bi.color;
      ctx.fillText(blabel, W / 2, H * 0.4 + 52);
    }
    ctx.restore();
  }

  // X2d : BANDEAU « COLOSSE » — la même recette néon double-trait que
  // « VAGUE n », en violet miniature, au MILIEU de l'écran (son arrivée est
  // une promesse : elle se lit avant la première salve).
  if (state === 'playing' && colosseT > 0) {
    const a = Math.max(0, Math.min(1, (COLOSSE_BANNER_T - colosseT) / 0.25, colosseT / 0.4));
    ctx.save();    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 40px ui-monospace, Menlo, monospace';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#c17aff'; // la famille du mini-boss — une couleur
    ctx.lineWidth = 9;
    ctx.globalAlpha = a * 0.35;  // le halo : large et faible…
    ctx.strokeText('STATION', W / 2, H * 0.5); // X22 : le COLOSSE est une STATION — le nom à l'écran suit
    ctx.globalAlpha = a;         // …puis l'arête nette par-dessus
    ctx.fillStyle = '#f2e8ff';
    ctx.fillText('STATION', W / 2, H * 0.5);
    ctx.restore();
  }

  // X5b : BANDEAU D'ENTRÉE DE SECTEUR — « SECTEUR n — NOM », au DESSUS de la
  // bannière de vague (H × 0,24) : la structure d'UN ÉTAGE se lit avant d'y
  // entrer. X9a : au-delà de l'étage 1, le bandeau porte SON ÉTAGE (les
  // secteurs bouclent — sans ça, on croirait revivre ses premiers pas).
  // X11b : la taille porte `sectorFont` — BORNÉE À L'AIRE au déclenchement
  // (fitSectorBanner) : plus de « CTEUR 1 — … · ÉTAGE » coupé aux deux bords.
  // BX0b : PENDANT la carte-titre, le bandeau de secteur n'est PAS
  // affiché (soit il est déjà passé — 1,2 s devant la carte — soit l'étage
  // boucle pendant qu'elle joue) : les deux textes ne se superposent JAMAIS.
  if (state === 'playing' && sectorT > 0 && sectorN >= 0 && bossCardT <= 0) {
    const s = SECTEURS[sectorN];
    const fl = floorOf(swarm.wave);
    const stxt = `SECTEUR ${sectorN + 1} — ${s.nom}` + (fl > 1 ? ` · ÉTAGE ${fl}` : '');
    const a = Math.max(0, Math.min(1, (SECTOR_T - sectorT) / 0.25, sectorT / 0.4));
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${sectorFont}px ui-monospace, Menlo, monospace`;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = s.accent;
    ctx.lineWidth = 8;
    ctx.globalAlpha = a * 0.35; // le halo : large et faible…
    ctx.strokeText(stxt, W / 2, H * 0.24);
    ctx.globalAlpha = a;        // …puis l'arête nette par-dessus
    ctx.fillStyle = '#f4f8ff';
    ctx.fillText(stxt, W / 2, H * 0.24);
    ctx.restore();
  }

  // U2 §4 — LES ANNONCES CENTRALES ne sont plus CUITES ici : le DOM
  // (#announce) porte le texte, habillé par l'ÈRE. La file d'attente
  // (annQueue → annCur) garantit UNE annonce À LA FOIS, EN HAUT DU TERRAIN :
  // le chevauchement « Bouge ! » / titre de secteur est mort — le bandeau du
  // secteur reste CUIT à H × 0,24, l'annonce vit au-dessus (ou sous la bande
  // du boss via :has — CSS). Le pont DOM vit dans syncHud (garde de cache).

  // X2d LE CODEX : PREMIÈRE rencontre d'un type (ou d'un affixe, X15a) —
  // bannière de 2,5 s EN HAUT : nom (cyan d'interface) + la phrase utile.
  // File à débit lent : une à la fois. Sans bloquer le jeu.
  // X11a : la phrase RETOURN À LA LIGNE (mot près du centre), largeur BORNÉE à
  // l'aire de jeu — plus de « …contourne-le par les côt… » coupé à droite.
  if (state === 'playing' && codexT > 0 && codexCur) {
    const a = Math.max(0, Math.min(1, (CODEX_T - codexT) / 0.25, codexT / 0.4));
    const txt = AFFIX_BANNER[codexCur] ?? ENEMY_CODEX[codexCur]; // « NOM — phrase »
    const cut = txt.indexOf(' — ');
    ctx.save();
    ctx.globalAlpha = a * 0.92;
    const MAXW = W - 84; // la pastille respire : marge 30 px de chaque côté
    ctx.font = '400 13px ui-monospace, Menlo, monospace';
    const phrase = txt.slice(cut + 3);
    let line2 = null; // une seule ligne par défaut — une deuxième si besoin
    if (ctx.measureText(phrase).width > MAXW) {
      let best = -1, bestd = 1e9; // la coupure AU MOT du milieu : rien d'arbitraire
      for (let k = 10; k < phrase.length - 8; k++) {
        if (phrase[k] !== ' ') continue;
        const d = Math.abs(ctx.measureText(phrase.slice(0, k)).width - MAXW / 2);
        if (d < bestd) { bestd = d; best = k; }
      }
      if (best > 0) line2 = phrase.slice(best + 1);
    }
    const pillH = line2 ? 68 : 52; // la pastille grandit avec le texte
    // X13b : la bulle naît SOUS la bande du boss (UI_TOP = bas de la bande +
    // 24 px) — aucun texte dans sa zone.
    const y0 = UI_TOP.text;
    ctx.fillStyle = '#0a1020';         // pastille de lecture — sans flou
    ctx.fillRect(30, y0, W - 60, pillH);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 16px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#45f7e8';         // le cyan d'interface : c'est un apprentissage
    ctx.fillText(txt.slice(0, cut), W / 2, y0 + (line2 ? 14 : 16));
    ctx.font = '400 13px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#cfe3ff';
    if (line2) { // phrase en DEUX lignes — chaque une tient dans l'aire
      ctx.fillText(phrase.slice(0, phrase.length - line2.length - 1), W / 2, y0 + 32);
      ctx.fillText(line2, W / 2, y0 + 50);
    } else {
      ctx.fillText(phrase, W / 2, y0 + 38);
    }
    ctx.restore();
  }

  // X13b : LA Jauge canvas du boss EST MORTE — la BANDE DOM (#boss-strip :
  // nom · barre · chrono, opaque, premier plan) porte tout, encoches de phase
  // comprises (setBandNotches). Rien ne la recouvre plus : les textes de
  // l'aire naissent sous UI_TOP (bas de la bande + 24 px).

  // X15a : LES INDICATEURS DE ZONE SONT MORTS — deux pastilles isolées sur le
  // bord droit, comprises de personne sans explication. La SURCHAUFFE se lit à
  // SA bande ; le REPLI, au vaisseau qui s'y repose. Rien à signaler ici.

  // Vignettage par-dessus, sans le shake.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // X18b : la cinématique du SAUT QUANTIQUE se pose sur le monde FIGÉ —
  // avant la vignette, elle est le dernier événement du ciel.
  if (sautT > 0) drawSautOverlay();

  drawBossCard(); // BX0 : la carte-titre — au-DESSUS du monde, sous le HUD DOM

  bg.drawOverlay(ctx);
} // U2 §f : syncHud quitte draw() — il vit dans frame(), ci-dessous

// ——— Boucle principale (delta time borné pour éviter les sauts après un onglet inactif)

// Overlay debug (F3) : anneaux des DBG_RING dernières mesures — INTERVALLE
// brut (FPS réel) et TRAVAIL effectif (celui que juge la qualité adaptative).
// Une seule fenêtre, zéro allocation. Juge de paix du freeze : « canvas +N »
// doit tenir à 0 ; le p90 affiché vient du CACHE de la décision — F3 ne trie
// plus RIEN par frame.
const DBG_RING = Q_RING;
const dbg = { on: false, ms: new Float32Array(DBG_RING), work: new Float32Array(DBG_RING), i: 0, n: 0 };

function drawDebug() {
  if (!dbg.on) return;
  // Les stats viennent du cache `qStats` (rafraîchi à chaque décision de
  // qualité, ~30 frames) : F3 affiche, il ne mesure plus.
  refreshBuildPower(); // X1 : la ligne « PUISSANCE » ci-dessous dit le build à jour
  const fps = qStats.rawAvg > 0 ? (1000 / qStats.rawAvg).toFixed(0) : '--';
  const p90s = qStats.wP90 >= 0 ? qStats.wP90.toFixed(2) : '--';
  const lines = [
    `FPS ${fps} · intervalle moy ${qStats.rawAvg.toFixed(1)} / pire ${qStats.rawWorst.toFixed(0)} ms`,
    `travail moy ${qStats.wAvg.toFixed(2)} · p90 ${p90s} · pire ${qStats.wWorst.toFixed(2)} ms`,
    `ennemis ${swarm.enemies.length} · tirs ${bullets.length}/${ebullets.length}`,
    `particules ${particles.items.length} · popups ${popups.length} · voix ${voiceCount()} · musique ${musicNodes()} (pic ${musicPeak()})`,
    `jauge ${Math.round(lootFill)}/${Math.round(lootNext())} · capsules vague ${capsThisWave}/${lootRow(Math.max(1, swarm.wave)).plafond} (moy ${(capsSum + capsThisWave) / (wavesCounted + 1)} par vague, en cours comprise)`,
    `PUISSANCE ×${buildPower.toFixed(2)} (détail : modules ${buildDetail.mod.toFixed(2)} · amélios ${buildDetail.up.toFixed(2)} · cartes ${buildDetail.card.toFixed(2)}) · DPS réel ${realDps().toFixed(1)}`,
    `modules ${MODULE_ORDER.map((id) => { const m = ship.mods[id]; return `${MODULES[id].name.slice(0, 2)}${m.lvl}`; }).join(' ')}`,
    `choix R3b · ${ownedCards.size} carte(s) · orbes ${cardStats.orbCount}${cardStats.sillage ? ' · sillage' : ''}`,
    `canvas run +${cvMade - cvAtRun} · total ${cvMade} (doit tenir à 0)`,
    `qualité Q${qLevel} (dpr ×${DPR_STEPS[qLevel]})${qPending ? ' · DPR en attente' : ''}`,
    VER_TXT, // S2 : la version du build, dans l'overlay F3 aussi
  ];
  if (errCount) { // R1.1 : le filet ne masque rien — la frame cassée est visible
    lines.push(`⚠ erreurs de frame ${errCount} · ${(window.__lastError || '').slice(0, 72)}`);
  }
  if (BENCH) { // bench : suivi courant (le rapport des 60 s part en console.table)
    lines.push(`BENCH vague ${BENCH_WAVE0} · max ${bMaxEn} en / ${bMaxSh} tirs / ${bMaxPa} part` +
      (benchDone ? ' · ✓ 60 s publiées' : ` · ${Math.floor(benchT)}s/60`));
  }
  ctx.save(); // hors shake, sous le HUD DOM : l'overlay ne bouge jamais
  ctx.setTransform(dpr, 0, 0, dpr, 12, H - 12 - lines.length * 14);
  ctx.font = '600 12px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(10, 16, 34, 0.72)';
  ctx.fillRect(-8, -16, 315, lines.length * 14 + 10);
  ctx.fillStyle = '#8efcf2';
  for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], 0, i * 14);
  ctx.restore();
}

let last = performance.now();

/** Rapport BENCH : console.table (F3 suit en live). Disque vierge. `sec` paramètre la durée (?sec=N). */
function benchReport() {
  benchDone = true;
  computeQStats(); // stats fraîches : le p90 du travail est re-trié ici, une fois
  const fps = qStats.rawAvg > 0 ? 1000 / qStats.rawAvg : 0;
  const row = {
    version: `v${GAME_VERSION}`, // S2 : chaque rapport dit SA version
    vaisseau: BENCH_SHIP ?? x6.ship, // X6a : la config mesurée (bench `ship=ID`)
    chaleur: heatPts,                // …et sa CHALEUR (`heat=N` — glouton, 0..9)
    vague: BENCH_WAVE0,
    duree_s: Math.round(benchT),
    fps_moyen: +fps.toFixed(1),
    travail_p90_ms: +(qStats.wP90 >= 0 ? qStats.wP90 : -1).toFixed(2),
    travail_pire_ms: +qStats.wWorst.toFixed(2),
    ennemis_max: bMaxEn,
    tirs_max: bMaxSh,
    orbes_max: bMaxOr,               // X10a : orbes vivantes + tirs EN FILE au max
    particules_max: bMaxPa,
    canvas_run: cvMade - cvAtRun,
    noeuds_musique: musicNodes(),      // X10e : la polyphonie musicale est-elle STABLE ?
    pic_noeuds_musique: musicPeak(),   // …et son pic sur toute la mesure ?
    tirs_homing: homoN(),              // X13f : étoiles chercheuses VIVANTES (plafond 24 — mesure avant/après)
    objets_fond_2s: benchObj0,         // X13f : objets dessinés à ~2 s…
    objets_fin: fondObjs(),            // …et à la fin du banc — ils doivent être STABLES (pools + tuiles cuites)
    capsules_vague: +((capsSum + capsThisWave) / (wavesCounted + 1)).toFixed(2), // T1 : vague courante incluse
    capsules_par_vague: capsLog.slice(0, 30), // U3 : le DÉTAIL par vague terminée
    duree_boss_s: bossSeen && bossLastTtk > 0 ? +bossLastTtk.toFixed(1) : null, // T4 : TTK du boss
    duree_colosse_s: colosseSeen && colosseLastTtk > 0 ? +colosseLastTtk.toFixed(1) : null, // X7c : TTK du mini-boss — X22 : la STATION (même chrono)
    stn: swarm.stationN | 0,                              // X22 : stations APPARUES (total de la run)
    stk: swarm.station ? swarm.station.kidMax | 0 : 0,     // X22 : MAX de petits lâchés VIVANTS (cible ≤ 9)
    ctl: colosseTtkLog,                                    // X22 : LE JOURNAL des TTK de station (moyenne au rapport)
    escortes_lachées: swarm.escortN,   // X13c : renforts des boss tombés sur l'aire (mesure du dilemme)
    boss_sans_faute: bossSfN,          // X13c : …dont ceux vaincus SANS FAUTE (+50 % or, +1 ◆)
    signatures_vues: sigSeenN,         // X13c : …et le nombre de SIGNATURES annoncées (mesure)
    // X9a — LA RUN INFINIE mesurée : vague atteinte, étages tombés, chronos de
    // boss RATÉS et niveaux de forge au moment du rapport. O1 : or_gagne est
    // MORT (l'économie n'existe plus — la forge suit LA TABLE).
    vague_atteinte: swarm.wave,
    etages_tombes: floorsReached,
    chronos_boss_rates: bossFails,
    atelier: `canon ${atl.canon} · cadence ${atl.cadence} · armement ${atl.armement} · pouvoir ${atl.pouvoir}`, // S4 : la forge a QUATRE lignes
    dps_reel: +realDps().toFixed(1),      // T2 : STATISTIQUE (ne pilote plus rien)
    build: +buildPower.toFixed(2),        // X1 : puissance du build (AFFICHAGE SEUL)
  };
  if (MORTAL) row.morts_banc = bDeaths;         // &mortal : résurrections
  if (ownedCards.size) row.cartes = ownedCards.size; // R3b : cartes du build de banc
  // X10a — LES RETOURS JOUEUR MESURÉS : le déflecteur travaille-t-il ? est-ce
  // que le banc MORD le boss (et DE face) ? et les vies ne se perdent plus
  // QU'à la ligne — le rapport le DIT.
  row.orbes_renvoyees = bOrbeRet;
  row.orbes_recues = bOrbeRec;
  row.tirs_boss = bBossHit;
  row.tirs_face_boss = bBossFace;
  row.vies_ligne = bLineLives;
  if (errCount) row.erreurs = errCount;          // le banc JUGE ses frames
  if (benchErr) row.premiere_erreur = benchErr;  // …et la première tuera le banc
  console.table([row]);
  window.__bench = row; // le harness headless lit le rapport ici (pas de scraping)
}

// Sonde de diagnostic pour le harness : état courant du banc, sans scraping DOM.
// X5b : l'INDEX DES VIVANTS — « qui traîne ? » se lit dans la sonde (le banc
// qui rame à une vague se diagnostique ici). Alloué par APPEL de sonde (0,5 s) :
// jamais dans la frame chaude.
const probeKinds = () => {
  const m = {};
  for (let i = 0; i < swarm.enemies.length; i++) {
    const e = swarm.enemies[i];
    const k = `${e.kind ?? e.type ?? '?'}${e.dead ? '†' : ''}${e.rarity ? ':' + e.rarity : ''}`;
    m[k] = (m[k] ?? 0) + 1;
  }
  return m;
};

// X7d — LE DRAPEAU NAN : 1 si UNE valeur clé est NaN/Infinity (vaisseau x/y,
// boss x/y/hp, dégât du dernier tir, multiplicateurs de cartes). `nanKey`
// porte la clé fautive — lecture APRÈS l'appel. Alloué par appel de sonde.
const probeNaN = () => {
  const bad = (v) => !Number.isFinite(v);
  if (bad(ship.x)) { nanKey = 'ship.x'; return 1; }
  if (bad(ship.y)) { nanKey = 'ship.y'; return 1; }
  const b = swarm.boss;
  if (b && bad(b.x)) { nanKey = 'boss.x'; return 1; }
  if (b && bad(b.y)) { nanKey = 'boss.y'; return 1; }
  if (b && bad(b.hp)) { nanKey = 'boss.hp'; return 1; }
  if (shotFired && bad(lastShotDmg)) { nanKey = 'lastShotDmg'; return 1; }
  for (const k in cardStats) { // les multiplicateurs de cartes, un par un
    const v = cardStats[k];
    if (typeof v === 'number' && bad(v)) { nanKey = k; return 1; }
  }
  nanKey = '-';
  return 0;
};

/** X7d — le filet NAN ne parle QU'UNE fois : la clé fautive et LA CARTE
 *  responsable atterrissent dans __lastError (diagnostic, pas masque). */
function nanError(where) {
  if (nanGuarded) return;
  nanGuarded = true;
  probeNaN(); // remplit nanKey (la clé est peut-être déjà réparée d'ici → '-')
  window.__lastError = `nan — ${where} · clé ${nanKey} · carte ${lastCardId}`;
}

// X8a : sonde de capture (tools/x8a-shot.cjs) — ouvre un draft depuis la console.
// X16a2 : `mode` choisit CE QUE L'ÉCRAN OFFRE ('carte' | 'forge' | 'duo') —
// tools/x16a2-shot.cjs capture LE RYTHME depuis la console.
window.__openDraft = (mode) => { if (state === 'playing') openDraft(false, null, mode ?? 'carte'); };
window.__reroll = () => { if (state === 'draft') doReroll(); }; // F1 : agit comme le bouton « Relancer »
window.__ban = (i) => { if (state === 'draft') doBan(i ?? draftSel); }; // F1 : agit comme la croix / le Bannir
window.__openBuild = () => { if (state === 'playing') openBuild(); }; // X16a2 : sonde de capture — l'écran BUILD

// X29 E — LE HOOK DE TEST du game designer : `__stuckSim(cas)` FABRIQUE chaque
// cas de blocage pour voir le garde travailler (chaque renvoi décrit ce qui a
// été posé — la console confirme). Cas : 'immortels' · 'salve' · 'boss' ·
// 'dessous' · 'draft'. Attends `window.__stuckLog` après coup (journal borné).
window.__stuckSim = (cas) => {
  const killAll = () => { // le chemin du saignement, TOUJOURS sur une copie
    for (const e of swarm.enemies.slice()) if (!e.dead && !e.isBoss) { e.dead = true; onEnemyKilled(e); }
  };
  if (cas === 'immortels') { // cas intouchable : la vague ne peut PLUS finir
    let n = 0;
    for (const e of swarm.enemies) if (!e.dead && !e.isBoss) { e.hp = e.maxHp = 1e15; n++; }
    return `immortels : ${n} ennemi(s) à 1e15 PV — les gardes doivent tout débloquer`;
  }
  if (cas === 'salve') {     // cas 1 : le flux bouché par des MORTS non compactés
    killAll();               // …et salveLeft qui ne fait plus naître personne
    swarm.salveLeft = 30;
    for (let k = 0; k < 40; k++) swarm.enemies.push({ dead: true, kind: 'cadavre', hp: 0, maxHp: 1, x: W / 2, y: H / 2, enterT: 0 });
    return 'salve : tout tué + salveLeft=30 + 40 faux morts dans swarm.enemies';
  }
  if (cas === 'boss') {      // cas 3 : le boss fantôme reste swarm.boss après sa mort
    killAll();
    swarm.boss = { dead: true, kind: 'fantome' };
    return 'boss : fantome mort posé dans swarm.boss + écran tué — le garde doit l\'effacer';
  }
  if (cas === 'dessous') {   // cas 6 : un vivant GARÉ SOUS le vaisseau (tirs montent)
    const e = swarm.enemies.find((x) => !x.dead && !x.isBoss) || swarm.spawnRandom(0);
    if (!e) return 'dessous : aucun ennemi disponible pour le test';
    e.y = ship.y + 40;       // sous la coque : hors de portée des tirs qui montent
    if ('enterT' in e) e.enterT = 0; // pas de grace d'arrivée : le fixture doit mordre
    return `dessous : ${e.kind ?? '?'} déplacé à y=${Math.round(e.y)} (ship.y=${Math.round(ship.y)})`;
  }
  if (cas === 'draft') {     // cas 5 : l'écran de cartes OUVERT mais CACHÉ
    openDraft(false, null, 'carte');
    const ov = document.querySelector('#draft-overlay');
    if (ov) ov.style.display = 'none'; // le voile part : l'état 'draft' reste muet
    return `draft : écran ouvert puis CACHÉ (display none) — le garde doit le réparer ou choisir`;
  }
  return `__stuckSim : cas « ${cas} » inconnu (immortels | salve | boss | dessous | draft)`;
};

// X15a : sonde de capture (tools/x15a-shot.cjs) — sème n CAPSULES à l'écran :
// au banc, la jauge de loot déborde si rarement que les captures n'auraient
// jamais montré le loot. N'agit QUE depuis la console des outils.
window.__seedCaps = (n = 3) => {
  for (let i = 0; i < n; i++) powerups.push(new PowerUp(W * (0.28 + 0.22 * i), H * 0.42));
};

// X18c — LA CAPTURE DU VAISSEAU : 2 capsules actives (MIROIR + BOUCLIER → deux
// icônes à compte à rebours dans la barre du haut). S4 : les 5 ailiers volent
// À CHAQUE appel — plus de « héros engagés » à poser.
window.__x18caps = () => { ship.mirror = 9; }; // X16b : l'arc n'a plus de chronomètre — les boucliers se lisent au HUD
window.__x16b = (n) => { ship.boucliers = Math.min(BOUCLIERS_MAX, n ?? BOUCLIERS_MAX); }; // X16b : forcer des boucliers (captures + banc)
window.__x16bLand = () => swarm.onLand({ x: ship.x, t: { color: '#ffffff' } }); // X16b : faire ATERRIR un ennemi au bas (banc)
window.__x22heroes = (lvl) => { atl.pouvoir = lvl; recalcShipMul(); }; // S4 : le STAND pose LE MÊME build de POUVOIR (mesure avant/après l'escadrille)
window.__x22dbg = () => ({ // X22→X23 : la PORTEE de l'escadrille À L'APPEL — lue par tools/x22-ailstand.cjs
  fireMul: raidFillMul(), dmgA: armementMul() * ship.ailMul * PASSIVE_MUL * ship.dmgAct,
  lump: Math.round(raidLump()), fillMul: raidFillMul(), charge: +raidCharge.toFixed(2),
  calls: raidCalls, rdmg: Math.round(raidDmg), raidOn, en: swarm.enemies.length,
});
window.__x18hero5 = () => { raidCharge = Math.max(raidCharge, 1); }; // S4 : l'APPEL est PRÊT — les héros sont MORTS, la jauge se remplit SANS condition
// X24 — LES DEUX HOOKS DES ULTIMES (captures de Claude) : __ultiTest(id) REMPLIT
// la jauge et déclenche l'ultime DU VAISSEAU `id` (force la forme — table
// ULTIMES) ; __ultiStat() rend { id, appels, degats, tirs } — les compteurs de la
// partie (même journal que le bouton : raidCalls / raidDmg).
window.__ultiTest = (id) => {
  if (id && !ULTIMES[id]) return false;       // id inconnu : la table tranche
  if (raidOn || raidPend > 0) return false;   // un ultime vole déjà : attendre
  raidCharge = 1;                             // la jauge se REMPLIT PLEINE…
  ultiForce = id ?? curShipId();              // …et l'ultime FORCÉ part
  return callRaid();
};
window.__ultiStat = () => ({ id: curShipId(), appels: raidCalls, degats: Math.round(raidDmg), tirs: raidShots /* E1 : tirs d'escadrille TOUCHANT */, rattrapages: ultCatchN });

window.__probe = () => ({ t: benchT, state, st: state, chx: cardChoices, rl: relances, ban: banniesRestants /* F1b : la clé des bannissements s'appelle BAN — l'ancienne bn (phase BOSS, plus bas) EST GARDÉE */, bnl: [...bannies], gz: grazeN, ech: echoTwinN, /* G2 : les tirs DOUBLÉS de la partie (carte ÉCHO) · S1 : les CHOIX faits dans la partie · F1 : relances, bannissements restants + ids bannis, frôlements */ gel: gels.slice(-10), /* BOSS1 : les 10 derniers GELS (> 120 ms) */ hidden: document.hidden, wave: swarm.wave, br: +breathT.toFixed(1), bb: breathBoss ? 1 : 0, swb: swarm.breath ? 1 : 0, upg: upgOffered ? 1 : 0, en: swarm.enemies.length, eg: swarm.enemies.reduce((n, e) => n + (!e.dead && (e.enterT ?? 0) <= 0 && e.fCk !== undefined && (e.x < e.t.w / 2 + 5 || e.x > W - e.t.w / 2 - 5) ? 1 : 0), 0) /* X16k SONDE BORDS : ennemis VIVANTS déjà entrés dont la coque déborde de l'aire — attendu 0 */, pu: powerups.length /* X15a : les capsules à l'écran (captures) */, ho: homoN(), su: +ship.surge.toFixed(2), /* S2 : el/sr/swv/sc sont MORTS (ÉLAN + SURCHARGE) */ eb: ebullets.length, wz: swarm.waveSize | 0, sp: swarm.salvePer | 0, sl0: swarm.salveLeft | 0, mk: ship.marked ? 1 : 0, oc: contactDets | 0, dn: ship.droneN | 0, at: +(ship.actT || 0).toFixed(2), ar: +(ship.armT || 0).toFixed(2), obn: ship.obusN | 0, dout: (ship.drones || []).reduce((n, d) => n + (d.out ? 1 : 0), 0), ch: ship.dash.on ? 1 : 0, rg: +(ship.railT || 0).toFixed(2), pd: particles.items.length, lb: swarm.enemies.reduce((n, e) => n + (e.lblA > 0.05 ? 1 : 0), 0), lc: swarm.enemies.reduce((n, e) => n + (e.rarity > 0 || e.isBoss ? 1 : 0), 0), ek: probeKinds(), sh: bullets.length, fb: flipBall !== null && !flipBall.dead && !flipBall.pooled && flipBall.tag === 'flipper' ? 1 : 0 /* ARB6b : la bille du FLIPPER VIT-ELLE ? (sh la compte DÉJÀ dans bullets — fb la nomme) */, ro: +shotRate.toFixed(1), sd: shotFired ? +lastShotDmg.toFixed(2) : -9, nan: probeNaN(), nk: nanKey, ht: +hitT.toFixed(3), rt: +rampT.toFixed(3), bsi: swarm.boss ? `${swarm.boss.dead ? '†' : ''} fg=${(+swarm.boss.frost).toFixed(2)} sf=${(+(swarm.boss.fCk ?? 1)).toFixed(2)} y=${String(swarm.boss.y)} inSw=${swarm.enemies.includes(swarm.boss)}` : '-', ba: swarm.boss && !swarm.boss.dead ? ([swarm.boss.aBlind && 'BLINDÉ', swarm.boss.aBouclier && 'BOUCLIER', swarm.boss.aPlastron < 1 && 'PLASTRON', swarm.boss.aHatif && 'HÂTIF'].filter(Boolean).join('+') || 'NU') : '-', btr: swarm.boss && !swarm.boss.dead ? (swarm.boss.traitN ? swarm.boss.traits.join('+') : '—') : '-' /* X27 : les TRAITS du boss courant — ex. « ESCORTE+MIROIR » », bes: swarm.boss && !swarm.boss.dead ? (swarm.boss.escAlive | 0) : 0 /* X27 : les escorteurs VIVANTS (trait ESCORTE) */, bmr: ebullets.reduce((n3, eb3) => n3 + (eb3.mb ? 1 : 0), 0) /* X27 : les billes MIROIR à l'écran */, cd: [...ownedCards.entries()].map(([id, n]) => `${id}×${n}`).join(','), md: Object.entries(ship.mods).filter(([, m]) => m.lvl > 0).map(([id, m]) => `${id}${m.lvl}`).join(','), dps: +realDps().toFixed(1), td: Math.round(totalDamage()), kt: swarm.ttPrev, dk: +REGUL.k.toFixed(2), dbk: +REGUL.bossK.toFixed(2), tro: TROPHY.n, rk: +(REGUL.k).toFixed(2) /* P1 : `tro` = les TROPHÉES de boss de la partie · `rk` = REGUL.k ARRONDI (la valeur du régulateur, demandée par le brief P1) */, um: swarm.ufMed, rdl: Math.round(refDpsLisse(swarm.wave)) /* DIF1 : la table DE RÉFÉRENCE LISSÉE de la vague courante — deux vagues voisines ne peuvent différer que de ≤ ×1,18 */, btk: +bossLastTtk.toFixed(1), bp: +buildPower.toFixed(2), bd: [+buildDetail.mod.toFixed(2), +buildDetail.up.toFixed(2), +buildDetail.card.toFixed(2)], dirty: buildDirty, bb2: +swarm.buildPower.toFixed(2), bm: swarm.boss ? Math.round(swarm.boss.maxHp) : 0, bm0: swarm.boss ? Math.round(swarm.boss.hpX23b0) : 0 /* X24 : la vie 0.36.0 de référence — le plancher est passé à ×1 (l'ancien ×3 dépassait la puissance réelle) */, bdps: +bossDps().toFixed(1) /* X23b-BIS : LE DPS mesuré (fenêtre ~60 s) — la référence du ratio de progression */, bsb: Math.round(bossBaseDps()) /* X24 : LA BASE MONO-CIBLE qui fixe les PV du boss (dégâts aux boss ÷ secondes de combat × ratio borné) */, bh: swarm.boss ? Math.round(swarm.boss.hp) : 0, bn: swarm.boss ? swarm.boss.phaseN : 0, bk: swarm.boss ? swarm.boss.kind : '-', by: swarm.boss ? Math.round(swarm.boss.y) : -9, bph: swarm.boss ? (swarm.boss.phaseN ?? '-') : '-' /* BX0 : la PHASE 1/2/3 du boss — l'ancien état 'enter'/'fight' se lit dans bsi */, bf: swarm.boss ? +(swarm.boss.frost ?? 0).toFixed(2) : 0, sx: Math.round(ship.x), sy: Math.round(ship.y), dp: dominantPatron || '-', bx: swarm.boss ? Math.round(swarm.boss.x) : -1, lf: Math.round(lootFill), ln: Math.round(lootNext()), le: Math.round(swarm.lootExpected || 0), cw: capsThisWave, cl: capsLog.slice(), fl: floorsReached, bf0: bossFails, fa: swarm.farmMode ? 1 : 0, /* O1 : of/og (bourse et or gagné) sont MORTS — la forge suit LA TABLE ; `al` reste */ al: `${atl.canon}/${atl.cadence}/${atl.armement}/${atl.pouvoir}`, /* S4 : la 4ᵉ ligne est POUVOIR */ bl: swarm.boss && !swarm.boss.dead ? Math.ceil(swarm.boss.timeLeft) : -1, sk: sectorN, ob: orbeCount() + orbePending(), oa: orbePending(), bs: `${bBossHit}/${bBossFace}`, ol: `${bOrbeRet}/${bOrbeRec}`, ll: bLineLives, bc: ship.boucliers, lv: lives, bsh: bShl, sg: swarm.boss && !swarm.boss.dead ? `${swarm.boss.sigKind}:${swarm.boss.sigState}` : '-', esc: swarm.enemies.reduce((n, e) => n + (e.escort && !e.dead ? 1 : 0), 0), escn: swarm.escortN, err: errCount, rn: runNo, jm: runJumps, cy: cycleN /* SAUT2a : le cycle EN COURS */, srt: sautsRun /* …et les sauts DE LA partie — sautsRun porte le bonus ×1,5 */, sgu: JSON.stringify(singuRun.n) /* SAUT2b : les SINGULARITÉS tenues (id → prises) */, mz: modVague ? modVague.id : '-', ev: evtVague ? evtVague.id : '-', evr: evRN, prm: prime && !prime.dead ? Math.round(prime.hp) : -1 /* F2 : l'événement courant, les réussites de la run, la vie de la PRIME (-1 si aucune) */, zs: zoneSur ? 1 : 0, zk: zoneKind ?? '-', zn: Math.round(pistonH), sj: +sautT.toFixed(2), ed: +ereCurrent().d.toFixed(2), rb: +ereBakedFrac().toFixed(2), dpa: Math.round(dmgAct), dpp: Math.round(dmgPas), bhm: bhmMax, bdm: Math.round(bdmMax), bt: bDeaths | 0, svl: swarm.salveLeft | 0, jpn: swarm.jumpQ ? swarm.jumpQ.length : 0, bmt: bomTgt ? 'T' + bomTgt.t.toFixed(1) : (bomStillT > 0.04 ? String(+bomStillT.toFixed(1)) : '·'), esr: drawProbe.real, esn: drawProbe.neon, stk2: +stuckT.toFixed(1) /* X27b : SECONDES SANS MORT — l'horloge du chien de garde (remise à zéro à chaque kill) */, ws: waveStuckWave /* X16o : vague PLAFONNÉE (&waveT) — 0 = aucune */, wl: benchWaveLog /* X16o : vague → durée de NETTOYAGE (s de jeu), aux transitions exactes */, x23: x23Stats /* X23 : vague → { noT (s sans ennemi TIRABLE), avgEn (ennemis MOYENS à l'écran) } */, gn: swarm.boss ? swarm.boss.piecesOn : 0 /* X26 : PIÈCES VIVANTES (tous types) — l'ancienne sonde gn des générateurs X16n */, gs: swarm.boss ? Math.round(swarm.boss.pieces.reduce((s, p) => s + (p && p.hp > 0 ? p.hp : 0), 0)) : -1 /* X26 : vie TOTALE des pièces */, bpc: swarm.boss && !swarm.boss.dead ? ['C', 'B', 'R', 'I'].map((K) => K + swarm.boss.pieces.reduce((n, p) => n + (p && p.hp > 0 && p.k === K ? 1 : 0), 0)).join('') : '-' /* X26 : pièces VIVANTES par type — ex. « C1B1R0I1 » */, bop: swarm.boss && !swarm.boss.dead ? (swarm.boss.openState === 2 ? 1 : swarm.boss.openState === 1 ? 2 : 0) : 0 /* X26 : FENÊTRE D'OUVERTURE — 1 OUVERT · 2 annonce · 0 muet */, brk: swarm.boss ? swarm.boss.brkN : -1 /* X16n : barres de vie DÉJÀ VIDÉES */, nbr: swarm.boss ? swarm.boss.nBars : 0 /* X16n : nombre de barres du boss en cours */, sgt: swarm.boss && !swarm.boss.dead ? +swarm.boss.shieldT.toFixed(1) : -1 /* X16n : secondes passées SOUS bouclier (0 quand aucun) */, bsl: bossSecLog /* X16n : LE JOURNAL PAR SECONDE DE JEU — { d, f } : dégât mordu (corps + générateurs) et tir actif */, stn: swarm.stationN | 0 /* X22 : stations APPARUES (total de run) */, stk: swarm.station ? swarm.station.kidMax | 0 : 0 /* X22 : MAX de petits lâchés VIVANTS (cible ≤ 9) */, ctl: colosseTtkLog /* X22 : LE JOURNAL des TTK de station — la moyenne se lit au rapport */, rdx: raidOn ? 1 : 0 /* X22 : un PIQUÉ est en cours (captures) */, rga: +raidCharge.toFixed(2) /* X23 : la JAUGE D'APPEL */, rcl: raidCalls /* …ses APPELS de la partie */, rdg: Math.round(raidDmg) /* …les DÉGÂTS qu'ils ont versés */, stt: swarm.station && !swarm.station.dead ? +swarm.station.kidT.toFixed(2) : -1 /* X22 : l'horloge des lâchers de la STATION (< 0,5 = les trappes soufflent) */, skn: swarm.station ? swarm.station.kids.length : -1 /* X22 : petits VIVANTS lâchés par la station */, rcx: raidOn ? Math.round(raidX[2] ?? -1) : -1 /* X22 : le chef de meute EN VOL (captures) */, rcy: raidOn ? Math.round(raidY[2] ?? -1) : -1, sty: swarm.station && !swarm.station.dead ? Math.round(swarm.station.y) : -1, shp: swarm.station ? [swarm.station.hp | 0, swarm.station.maxHp | 0] : null /* X22 : la STATION en place (captures) */, bbn: swarm.enemies.reduce((n, e) => n + (e.isBoss && !e.dead ? 1 : 0), 0) /* X23b : BOSS VIVANTS à l'écran — LE MAX DOIT TOUTJOURS ÊTRE 1 */, bnk: swarm.enemies.filter((e) => e.isBoss && !e.dead).map((e) => e.kind).join('+') || '-' /* X23b : les kinds des boss vivants (les « fantômes » se lisent) */, sch: swarm.spawnChk /* X23b : [vague, restants] AU SPAWN de chaque vague — 0 partout = écran vide avant la suivante */, prg: +progT.toFixed(1) /* X29 : SANS KILL — l'horloge du garde de progression (franchit PROG_FORCE_T = 20 → fin forcée) */, dfl: +dflJ.toFixed(1) /* PW2 : LA JAUGE de déferlante (0..DEF_SEUIL — pendante = temps restant pendant les 6 s) */, dfa: dflT > 0 ? 1 : 0 /* PW2 : la déferlante est-elle ACTIVE ? */, hf: hudOvEls.map((el, i) => (hudFadeOn[i] && el ? el.id.slice(1) : '')).filter(Boolean).join('+') || '-' /* HUD5 : LA LISTE DES CASES EFFACÉES (ids des coins .hud-ov portant .hud-fade — « hud-tl+hud-bl », « - » si aucune) */ });

// X21 — SONDE ESQUIVE : le PLUS GRAND passage libre (px) à travers les tirs
// ennemis de l'écran. La coque du vaisseau en cours (ship.halfW × 2) doit y
// tenir AVEC 8 px de marge. Les KAMIKAZES de la NUÉE comptent (rayon 20 px) ;
// le filet se referme sur son trou (toilR = diamètre lu par le banc).
window.__x21gap = () => {
  const iv = [];
  for (let i = 0; i < ebullets.length; i++) {
    const b = ebullets[i];
    if (Number.isFinite(b.x)) { const hw = (b.w || 12) / 2; iv.push([b.x - hw, b.x + hw]); }
  }
  const bo = swarm.boss && !swarm.boss.dead ? swarm.boss : null;
  if (bo) for (const k of bo.kam ?? []) if (k.on && Number.isFinite(k.x)) iv.push([k.x - 20, k.x + 20]);
  iv.sort((a, b) => a[0] - b[0]);
  let cur = 0, best = 0; // « cur » = bord droit du passage ; les BORDS comptent
  for (const [a0, a1] of iv) {
    if (a0 > cur) best = Math.max(best, a0 - cur); // le trou AVANT ce tir
    if (a1 > cur) cur = a1;
  }
  best = Math.max(best, W - cur); // …et le bord DROIT
  return { gap: Math.round(best), hull: ship.halfW * 2, n: iv.length,
    sig: bo ? (bo.sigKind ?? '') : '', sg: bo ? String(bo.sigState ?? '') : '',
    kam: bo ? (bo.kam ?? []).filter((k) => k.on).length : 0,
    toil: bo && Number.isFinite(bo.toilR) ? Math.round(bo.toilR * 2) : -1 };
};
// S2 : window.__sur EST MORT — la SURCHARGE qu'il déclenchait n'existe plus. // X16h : `bm` était DÉFINI DEUX FOIS (le maxHp du boss PUIS la cible de bombardement — la dernière gagnait) : le SUIVI DES BOSS de fullrun (p.bm > 0 / === 0) ne tirait JAMAIS — la cible s'appelle `bmt` désormais (tools/x16g-probe.cjs suit) · X18c : `esr`/`esn` — ennemis dessinés en SPRITE RÉALISTE cuit vs en NÉON de repli à la DERNIÈRE frame (les bancs exigent esn=0 après 3 s de vague, d ≥ 2) // X13e : `mz` (modificateur de vague) · `zs` (SURCHAUFFE allumée — X14a1 : la BANDE D'OR et ses champs `zo`/`eq`/`ecq` sont MORTS) · `zk`+`zn` (zone de boss + hauteur du piston — captures et banc) · `esc`/`escn` (escortes vivantes / lâchées — captures + banc) · X9b : `rn`/`jm` suivent le SAUT (fullrun) · X13f : `ho`/`pd` — étoiles chercheuses VIVANTES et particules (mesure de STABILITÉ des accumulations) · X18b : `sj` (cinématique du SAUT QUANTIQUE en cours) + `ed`/`rb` (réalisme d de la vague et FRACTION cuite — bancs et captures)

window.__swarm = swarm; // X16c : la horde est LUE par les bancs de diagnostic (x16c-stall.cjs) — `const swarm`, jamais réassigné
window.__ship = ship; // X16j : LUs par les captures (`const ship` — jamais réassigné ; la copie du STAND ne suffisait pas)
window.__heroes = []; // S4 : les héros sont MORTS — hook vide (les captures lisaient les 5 niveaux)
window.__ebullets = ebullets; // X16j : LUS par la SONDE DU BOSS GELÉ (compter ses tirs)
// X23c — LA SONDE DE LA VIE DES BOSS : au SPAWN, la vie (mh) et LE DPS mesuré
// JUSTE AVANT (bdps — fenêtre 60 s ; rdps — la fenêtre 20 s de realDps) sont
// FIGÉS ensemble. Deux parties identiques (avec / sans ACHAT AUTO) → le rapport
// mh(A)/mh(B) doit suivre bdps(A)/bdps(B) à ±20 %, et rdps > 0 au spawn.
window.__bossHp = () => ({
  w: swarm.wave, mh: swarm.boss?.maxHp ?? 0, x0: swarm.boss?.hpX23b0 ?? 0,
  bdps: +bossDps().toFixed(2), rdps: +realDps().toFixed(2),
  k: +(REGUL.bossK ?? 1).toFixed(3), // O1 : ab (achat auto) et or sont MORTS
});
// X23c — les CAPTURES ouvrent le panneau FORGE à la main (docs/x23c-forge.png).
window.__openAtelier = () => { if (state !== 'atelier') setState('atelier'); };
// X23c — LA GÂCHETTE + LA LARGEUR LUES PAR LES TESTS PUPPETEER (le relâchement
// HORS du canvas doit rendre fireHeld FALSE — point 4 du brief ;
// tools/x23c-mouse.cjs suit le vaisseau avec sx/sy de la SONDE + W ici).
window.__fire = () => ({ f: fireHeld, W });
window.__x16d = () => ({ runEvo: runEvo ? runEvo.id : '', shipEvo: ship.evo, force: EVO_FORCE /* S3c : LES PRISES se lisent — cardTakes (id:n) */ , takes: [...cardTakes.entries()].map(([i, n]) => `${i}:${n}`).join(' ') }); // X16d : sonde du DIAGNOSTIC

window.__musicEndBoss = () => musicEndBoss(); // X16h : sonde — rendre la main au mode vague entre deux annonces

// X16h — LA SONDE MUSICALE DES BOSS (tools/x16h-probe.cjs) : `__musicAnnounce()`
// déclenche l'ANNONCE du boss (musicBoss(true), comme swarm.onWave) et résout
// quand le mode COMMITE — loggue le mode + l'horodatage (Δ ms annonce → 'boss').
// Garde-fou 6 s : sinon la promesse pend à jamais si le scheduler dort.
window.__musicAnnounce = () => new Promise((resolve) => {
  const t0 = performance.now();
  musicBoss(true, false);
  const iv = setInterval(() => {
    const st = musicState();
    if (st.mode === 'boss' || performance.now() - t0 > 6000) {
      clearInterval(iv);
      resolve({ dt: +(performance.now() - t0).toFixed(0), mode: st.mode, bpm: st.bpm });
    }
  }, 16);
});

// X13f — LE BANC DE MESURE DES ÉTOILES : `__starBurst(n)` crache n étoiles
// chercheuses (école fireSpiral) — l'outil X13f compte les survivantes à 60 s
// AVANT (orbitaient sans fin) et APRÈS (durée de vie + plafond 24).
window.__starBurst = (n = 8) => {
  for (let i = 0; i < n; i++) G.fireSpiral(ship.x + ((i % 3) - 1) * 46, ship.y - 70);
};
// X13f — LE CAPTEUR DU BANC : `__capture(s)` enregistre la sortie du bus
// maître (après le limiteur) et renvoie un WAV mono 16-bit EN BASE64 —
// tools/x13f-audio.cjs n'a plus qu'à l'écrire (docs/x13f-*.wav).
window.__capture = async (secs) => {
  const r = await capture(secs);
  if (!r) return null;
  const { buf, rate } = r;
  const n = buf.length;
  const ab = new ArrayBuffer(44 + n * 2);
  const dv = new DataView(ab);
  const ws = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  ws(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); ws(8, 'WAVE'); ws(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true);
  dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  ws(36, 'data'); dv.setUint32(40, n * 2, true);
  let o = 44;
  for (let i = 0; i < n; i++) { // PCM 16-bit clampé — le direct de ce qui s'ENTEND
    const v = Math.max(-1, Math.min(1, buf[i]));
    dv.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
    o += 2;
  }
  const bytes = new Uint8Array(ab);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
window.__mstate = musicState; // X13f : l'état du séquenceur (diagnostic des captures)
window.__setVol = (v) => setMusicVol(v); // X13f : mesurer le niveau musique NU
// X17 — LE RENDU HORS LIGNE DU BANC : `__renderOff(s, mode, hp)` rend UN
// extrait de musique dans un OfflineAudioContext et renvoie son WAV mono
// 16-bit EN BASE64 (tools/x17a-audio.cjs n'a plus qu'à l'écrire).
window.__renderOff = async (secs, mode, hp) => {
  const r = await renderMusicOff(secs, mode, { hp });
  if (!r) return null;
  const { buf, rate } = r;
  const n = buf.length;
  const ab = new ArrayBuffer(44 + n * 2);
  const dv = new DataView(ab);
  const ws = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  ws(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); ws(8, 'WAVE'); ws(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true);
  dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  ws(36, 'data'); dv.setUint32(40, n * 2, true);
  let o = 44;
  for (let i = 0; i < n; i++) { // PCM 16-bit clampé
    const v = Math.max(-1, Math.min(1, buf[i]));
    dv.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
    o += 2;
  }
  const bytes = new Uint8Array(ab);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

// S1 : crochet de CAPTURE (tools/x5a-shot.cjs) — ouvre l'écran « CHOISIS UNE
// CARTE » à la vague N sans jouer le run jusqu'au bout (la chance d'épique
// monte avec les vagues — la capture voit le tirage réel de cette vague).
window.__openDraftAt = (wave) => { swarm.wave = wave; upgOffered = true; openDraft(false, null, 'carte'); };

// X5b : crochets de CAPTURE / de banc (tools/x5b-shot.cjs) —
//   __jumpTo(w)  : saute DÉLIBÉRÉMENT à la vague w (le boss de secteur naît
//                  sans jouer les vagues précédentes ; la bannière passe) ;
//   __woundBoss(f) : blesse le boss vivant à la fraction f de ses PV — la
//                  capture VICTOIRE n'attend pas un TTK complet.
window.__jumpTo = (w) => {
  for (const e of swarm.enemies) releaseEnemy(e); // comme swarm.start : tout au pool
  swarm.enemies.length = 0;
  swarm.boss = null;
  drainBullets(ebullets);
  drainOrbes();             // X10a : l'arène des orbes saute avec la vague
  powerups.length = 0;
  swarm.wave = w - 1;                 // la transition de vague fera le reste
  swarm.cooldown = swarm.cooldownMax = 1.2;
  upgOffered = true;                  // pas de choix rejoué entre deux crochets
};
window.__woundBoss = (f) => { if (swarm.boss) swarm.boss.hp = Math.max(1, swarm.boss.maxHp * f); };
// X13d — LE CAPTEUR DE FORMATION : la HAUTEUR MÉDIANE (y) des ennemis EN VOL —
// les marqueurs ▼ (markT > 0, pas encore entrés) sont exclus. La capture de la
// vague 20 (docs/x13d-vague20.png) tire quand la moyenne est descendue DANS
// l'aire : « une formation LISIBLE qui descend », jamais un écran vide.
window.__mid = () => {
  let n = 0;
  const ys = [];
  for (const e of swarm.enemies) {
    if (e.dead || e.markT > 0) continue;
    ys.push(e.y); n++;
  }
  if (!n) return -1;
  ys.sort((a, b) => a - b);
  return Math.round(ys[ys.length >> 1]);
};
// O1 : __grantOr est MORT (plus de bourse) — et les hooks des CAPTURES gardent
// SEUL trySkill (lancer 1-2-3-4), caler la MANA et équiper une pièce de boss.
window.__x10c = {
  trySkill,
  setMana: (n) => { atlRun.mana = n; }, // la jauge se remplit à la demande (capture)
  giveGear: () => { // une pièceéquippée brute — comme un boss qui vient de tomber
    const it = rollGear(); gear[it.slot] = it; applyGearFx(); recalcShipMul(); return it;
  },
};

// X9d — les hooks des CAPTURES (docs/x9d-*.png) : donner une carte au build
// (comme un pick, sans écran), forcer le miroir à N charges, et ouvrir un
// draft D'UNE carte précise (le hasard du tirage n'y entre pas).
window.__giveCard = (id, n = 1) => {
  const c = CARDS.find((k) => k.id === id);
  if (!c) return;
  const lvl = Math.max(1, Math.min(3, (n | 0) || 1)); // X16a : n = le NIVEAU DE RARETÉ (C/R/E)
  ownedCards.set(c.id, lvl); lastCardId = id; c.apply(G, lvl);
  buildDirty = true; syncPatronGear(false);
  noteCardTake(c); // S3c : la capture EST un pick (« comme un pick, sans écran ») — ELLE COMPTE pour l'évolution
};
window.__mirrorAt = (s) => { ship.mirror = s ?? DEFLECT.MIR_T; }; // X10a : la capsule MIROIR (durée en s)
window.__setMod = (id, l) => { const m = ship.mods[id]; if (m) { m.lvl = Math.min(l, MODULES[id].max); m.perma = true; buildDirty = true; } }; // X10a : capturer une salve FUSIONNÉE — X23 : le niveau est POSÉ et GARDÉ (modules permanents)
window.__draftOne = (id) => {
  if (state !== 'playing') return;
  const c = CARDS.find((k) => k.id === id);
  if (!c) return;
  draftPicks = [{ card: c, rar: c.duo ? 'l' : 'c' }]; draftSel = 0; // X16a : le pick EST { card, rar }
  renderDraft(); setState('draft'); play('ui');
};

/** Filet de sécurité R1.1 : une exception dans update/draw ne tue JAMAIS la
 *  boucle rAF (le « crash » du joueur = jeu figé pour toujours). L'erreur est
 *  comptée (visible F3), gardée dans window.__lastError, jetée en console ;
 *  le contexte est remis nu (transform, alpha, composite, save() qui fuient).
 *  En ?bench l'erreur ARRÊTE le banc et part dans son rapport : le filet
 *  diagnostique, il ne masque pas. */
function frameError(err) {
  errCount++;
  window.__lastError = `v${GAME_VERSION} — ${String((err && err.stack) || err)}`; // S2 : la version dans les rapports de crash
  console.error('[GEO SWARM] frame cassée :', err);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 32; i++) ctx.restore(); // restore en pile vide = no-op : filet borné
  if (BENCH && !benchDone) { benchErr = window.__lastError; benchReport(); }
}

/** X16o — LE GARDIEN DE VAGUE (BENCH) : date chaque vague nouvelle, JOURNALISE
 *  sa durée exacte dans `benchWaveLog` (sonde `wl`) et, quand sa DURÉE DE JEU
 *  dépasse BENCH_WAVE_T, la compte « ÉCHEC (bloquée) » (`waveStuckWave`, sonde
 *  `ws`) et ARRÊTE le banc — c'est la limite qui manquait aux parties sans fin
 *  (2 515 s de jeu pour UNE vague, Ricochet). Appelé par frame() ET nrStep(). */
function benchWaveWatch() {
  // X23 — la mesure du joueur : par vague, le TEMPS SANS ENNEMI TIRABLE et les
  // ennemis MOYENS à l'écran (les cibles des retours : < 1 s et ≥ 10 dès la
  // vague 5). Tirable = VIVANT, NÉ (plus de marqueur ▼) et À L'ÉCRAN.
  if (BENCH && state === 'playing' && x23LastBt >= 0) {
    const dtw = Math.max(0, benchT - x23LastBt);
    let shoot = 0;
    for (let i = 0; i < swarm.enemies.length; i++) {
      const e = swarm.enemies[i];
      if (!e.dead && e.markT <= 0 && e.y > -10 && e.y < H + 10) shoot++;
    }
    x23Span += dtw;
    if (shoot === 0) x23NoT += dtw;
    x23EnSum += shoot * dtw;
  }
  if (BENCH) x23LastBt = benchT;
  if (swarm.wave !== waveSeenNo) {
    if (waveSeenNo && benchWaveLog[waveSeenNo] === undefined) benchWaveLog[waveSeenNo] = +(benchT - waveSeenT0).toFixed(1);
    if (waveSeenNo && BENCH) x23Stats[waveSeenNo] = { noT: +x23NoT.toFixed(2), avgEn: +(x23EnSum / Math.max(0.001, x23Span)).toFixed(1) };
    if (BENCH) { x23NoT = 0; x23EnSum = 0; x23Span = 0; }
    waveSeenNo = swarm.wave; waveSeenT0 = benchT;
  }
  if (!waveStuckWave && state === 'playing' && benchT - waveSeenT0 > BENCH_WAVE_T) {
    waveStuckWave = swarm.wave;
    if (benchWaveLog[waveStuckWave] === undefined) benchWaveLog[waveStuckWave] = +(benchT - waveSeenT0).toFixed(1);
    if (BENCH && x23Stats[waveStuckWave] === undefined) x23Stats[waveStuckWave] = { noT: +x23NoT.toFixed(2), avgEn: +(x23EnSum / Math.max(0.001, x23Span)).toFixed(1) };
    benchReport(); // même sortie que l'échéance : le rapport part, `ws` dit POURQUOI
  }
  benchBossSecWatch(); // X16n : la sonde « chaque seconde mord » vit sous le même toit
}

// ——— X16N — LA SONDE « CHAQUE SECONDE MORD » : LE JEU journalise, par seconde
// de JEU (benchT), ce que le COMBAT a mordu — CORPS + GÉNÉRATEURS (le bouclier
// se mord LUI-MÊME pendant les ondes de phase, où le corps est intangible) —
// et si le joueur TIRAIT. École `wl` (X16o) : à ×750 de simulation, les sondes
// EXTERNES sautaient des secondes entières. Un BOSS neuf repart de zéro ;
// `bsl` (probe) porte le journal : [{ d, f }, …] — une entrée par seconde.
const bossSecLog = [];
let bsSecK = -1, bsAcc = 0, bsFire = false, bsPrev = -1;
function benchBossSecWatch() {
  const bo = swarm.boss;
  if (!bo || bo.dead) { bsPrev = -1; return; }
  if (bo.secInit !== true) { // un BOSS NOUVEAU : le journal repart de zéro
    bo.secInit = true;
    bossSecLog.length = 0; bsAcc = 0; bsFire = false; bsPrev = -1;
    bsSecK = Math.floor(benchT);
  }
  const tot = bo.hp; // X26 : les dégâts des pièces plombent DÉJÀ la barre du boss — UNE seule source à mesurer
  if (bsPrev >= 0 && tot < bsPrev) bsAcc += bsPrev - tot; // le dégât de CETTE seconde
  if (bullets.length > 0 || shotFired) bsFire = true;     // le joueur tire-t-il ?
  bsPrev = tot;
  const k = Math.floor(benchT);
  if (k !== bsSecK) { // la seconde tourna : elle porte SON dégât
    bossSecLog.push({ d: Math.round(bsAcc), f: bsFire });
    bsSecK = k; bsAcc = 0; bsFire = false;
  }
}

// ——— X16o — LA BOUCLE « SIMULATION SEULE » (&norender) : PAS de requestAnimationFrame,
// PAS de draw(). Un MessageChannel enchaîne des paquets d'updates à dt FIXE (1/60 s)
// — ~12 ms de simulation par paquet, PUIS on rend la main (macrotache) pour que
// __probe et puppeteer puissent lire. benchT avance du TEMPS SIMULÉ : le jeu est
// IDENTIQUE (mêmes règles, même dt), seul le dessin disparaît. Les cuissons sont
// toutes AU CHARGEMENT ; frameError reste le filet (une erreur ARRÊTE le banc).
const NR_DT = 1 / 60;        // dt fixe — exactement celui d'une image rendue à 60 Hz
const NR_BUDGET_MS = 12;     // budget de SIMULATION par cedure (ms réelles)
let nrPort = null;           // le port2 du canal — posté à chaque cedure

function nrStep() {
  const t0 = performance.now();
  try {
    do {
      if (state === 'playing') { benchT += NR_DT; runClock += NR_DT; }
      update(NR_DT);
    } while (performance.now() - t0 < NR_BUDGET_MS && !benchDone);
  } catch (err) { frameError(err); } // le filet : benchErr + benchReport, puis repos
  if (BENCH) {
    // les maxima du banc + le gardien de vague — EXACTEMENT ce que frame()
    // fait par image rendue (la sonde et le rapport doivent lire la même chose).
    if (!benchObj0 && benchT >= 2) benchObj0 = fondObjs();
    if (swarm.enemies.length > bMaxEn) bMaxEn = swarm.enemies.length;
    const shN = bullets.length + ebullets.length;
    if (shN > bMaxSh) bMaxSh = shN;
    const ob = orbeCount() + orbePending();
    if (ob > bMaxOr) bMaxOr = ob;
    if (particles.items.length > bMaxPa) bMaxPa = particles.items.length;
    benchWaveWatch();
    if (!benchDone && benchT >= BENCH_SEC && state !== 'gameover') benchReport();
  }
  // Le banc SE REPOSE : game over, vague PLAFONNÉE (&waveT) ou arrêt posé par
  // l'outil (`__nrStop`). PAS sur benchDone — comme frame(), l'échéance `sec`
  // PUBLIE son rapport mais la simulation continue (les bancs à budget PROPRE
  // — boss-check, x16i-wave — jouent bien au-delà de la sec par défaut).
  if (state === 'gameover' || waveStuckWave || window.__nrStop) return;
  nrPort.postMessage(0); // une macrotache : la page respire, les sondes passent
}

function startNrLoop() {
  const ch = new MessageChannel();
  ch.port1.onmessage = () => nrStep();
  nrPort = ch.port2;
  nrPort.postMessage(0);
}

function frame(now) {
  requestAnimationFrame(frame); // R1.1 : PLANIFIÉ EN PREMIER — survit à une frame cassée
  const dt = Math.min(0.033, (now - last) / 1000);
  const raw = now - last; // mesure BRUTE (avant bornage) : le FPS réel de F3
  last = now;

  if (BENCH && state === 'playing') benchT += dt; // horloge du bench (temps de jeu)
  // X9a : plus d'écran VICTOIRE — la bench ne se fige plus jamais en cours
  // de run (le farm et les étages jouent EN JOUANT : l'horloge suit).
  if (state === 'playing') runClock += dt;        // T4 : horloge de jeu (TTK boss)
  if (ESSAI_KIND && essaiT > 0) { // ESS1 : le compte à rebours du RETOUR AU TITRE (victoire OU game over — les deux états suivent)
    essaiT -= dt; if (essaiT <= 0) { essaiT = 0; essaiToTitle(); }
  }

  const t0 = performance.now();
  try {
    update(dt);
    // X16j — ACCÉLÉRATION DES BANCS (&speed=N) : N mises à jour de simulation
    // par image, UN seul rendu. benchT et runClock avancent de N × dt ; si
    // l'état change en cours (cartes, portes, game over), la boucle s'arrête
    // — le harness rattrape sur une image réelle. Le jeu hors banc n'est pas
    // touché (BENCH_SPEED = 1), la musique reste en temps réel.
    for (let k = 1; BENCH && state === 'playing' && k < BENCH_SPEED; k++) {
      benchT += dt; runClock += dt;
      update(dt);
    }
    draw();
  } catch (err) {
    frameError(err); // la frame saute, la boucle vit
  }
  syncHud(); // U2 §f : LE HUD suit le score réel dans TOUS les états (jeu,
             // banc, draft, pause) — il vivait dans draw(), sauté par toute
             // frame cassée avant sa ligne ; la garde de cache tient.
  // ——— TEMPS DE TRAVAIL (A-bis) : c'est LUI que juge la qualité adaptative —
  // ce que update+draw font réellement vibrer, pas l'intervalle entre deux
  // frames (un appareil plafonné à 30 Hz affiche 33 ms de « repos »).
  const work = performance.now() - t0;

  if (!document.hidden) { // onglet masqué : ses mesures mentiraient (rAF gelé)
    dbg.ms[dbg.i] = raw;   // l'intervalle brut : FPS réel affiché par F3
    dbg.work[dbg.i] = work; // le travail effectif : jugé par la qualité
    dbg.i = (dbg.i + 1) % DBG_RING;
    if (dbg.n < DBG_RING) dbg.n++; // le « n » de stats se remplit, puis reste plein
    dbPerfTick(raw);      // DB1 : un échantillon de perf TOUTES LES 30 s DE JEU
    dbLiveTick(raw);      // LIVE1 : l'INSTANTANÉ de la run en cours toutes les 15 s DE JEU
  }

  // BOSS1 — ENREGISTREUR DE GELS : un intervalle RÉEL > 120 ms entre deux
  // images est un FREEZE chez le joueur (« il y a des gros freeze parfois » —
  // Claude ne le reproduit pas : on LE MESURE chez lui). Pas en pause (state),
  // pas pendant un hitstop VOULU (hitT), onglet visible. Borne : GELS_MAX.
  if (!document.hidden && state === 'playing' && hitT <= 0 && raw > GEL_MS && gels.length < GELS_MAX) {
    const gb = swarm.boss && !swarm.boss.dead ? swarm.boss : null;
    gels.push({ t: +runClock.toFixed(1), ms: Math.round(raw), vague: swarm.wave | 0,
      boss: gb ? gb.kind : '-', phase: gb ? (gb.phaseN | 0) : 0,
      ennemis: swarm.enemies.length | 0, tirsEnnemis: ebullets.length | 0,
      particules: particles.items.length | 0, musique: musicState().mode || '-' });
  }

  if (BENCH && state === 'playing') { // maxima du bench + rapport à échéance
    if (!benchObj0 && benchT >= 2) benchObj0 = fondObjs(); // X13f : la photo à ~2 s
    if (swarm.enemies.length > bMaxEn) bMaxEn = swarm.enemies.length;
    const sh = bullets.length + ebullets.length;
    if (sh > bMaxSh) bMaxSh = sh;
    const ob = orbeCount() + orbePending(); // X10a : orbes VIVANTES + tirs EN FILE
    if (ob > bMaxOr) bMaxOr = ob;
    if (particles.items.length > bMaxPa) bMaxPa = particles.items.length;
    benchWaveWatch(); // X16o : le plafond PAR VAGUE vaut AUSSI en mode rendu
  }
  // X9a : plus de VICTOIRE pour figer le banc — la course est INFINIE, le
  // rapport part à son échéance (BENCH_SEC) ou au game over, rien d'autre.
  if (BENCH && !benchDone && benchT >= BENCH_SEC && state !== 'gameover') benchReport();

  // QUALITÉ ADAPTATIVE SANS YO-YO (A3/A-bis) : décision toutes les ~30 frames
  // sur le p90 du TRAVAIL. Descente possible en plein jeu ; montée réservée
  // aux menus ; mémorisation au game over seulement après ≥ 3 décisions dans
  // le même sens (voir qualityDecision / gameOver).
  if (dbg.n === DBG_RING && ++qTick >= 30) { qTick = 0; qualityDecision(); }

  if (dbg.on) drawDebug();
}

// ——— PRÉ-CUISSON (A2) : TOUS les sprites du jeu sont cuits AU CHARGEMENT,
// avant la première frame — coques d'ennemis (types × élite × fantôme), tirs
// (chaque combinaison couleur×taille de la liste centralisée), bosses, médailles
// et atlas de chiffres des scores. Chaque brouillon est ensuite DRAWN une fois
// sur un scratch : l'upload GPU a lieu ici, jamais en plein combat. Conséquence
// mesurable : le compteur F3 « canvas run +N » reste à 0 pendant une partie.
buildPopAtlases();
buildDmgAtlases(); // X7a : les atlas de chiffres de dégâts (blanc + 5 patrons + JAUNE)
buildAnnSprite();  // X7a : le panneau PRÉ-CUIT des annonces centrales
prewarmEnemySprites();
// X13c : les BILLES DES SIGNATURES rejoignent la liste CUITTE avant la cuisson —
// chaque accent de phase × les tailles des formes (6/7/9), « canvas run +0 ».
addBulletSprites(SIG_BULLETS);
// X16d — LES TIRS DES ÉVOLUTIONS sont CUITs ICI aussi : les AIGUILLES fines
// (toutes les teintes du joueur), la bille de GLACE, ses ÉCLATS et les
// MICRO-MISSILES — « canvas run +0 » quand une évolution transforme le canon.
addBulletRects([
  ...FUSION_COLORS.map((c) => [c, 2, 16]), // l'aiguille fine de l'ÉVENTAIL D'AIGUILLES
  [ICE_COL, 6, 12],                        // la bille de GLACE (RICOCHET)
  [ICE_COL, 4, 10],                        // ses ÉCLATS du dernier rebond
  ['#ff4d4d', 4, 8],                       // les MICRO-MISSILES de la NUÉE (TRAQUEUR)
]);
prewarmBulletSprites();
{ // BX0 : les formes de tirs des 8 boss sont CUITES au chargement — la palette
  // de BOSS_DA ET les accents des phases (leurs billes portent l'accent).
  const shotCols = [];
  for (const k in BOSS_DA) { const d = BOSS_DA[k]; shotCols.push(d.pal[0], d.pal[1], d.pal[2]); }
  for (const k in ACCENTS) shotCols.push(...ACCENTS[k]);
  prewarmShotStyles(shotCols);
}
prewarmOrbeSprites(); // X10a : le sprite CUIT des orbes (halo rouge, contour noir)
prewarmBossSprites();
bakeX13e();          // X13e : les SPRITES DES ZONES (bande-piston, voile, murs de
                     // feu, colonnes, demi-ombre, sol, flèches) — blits seuls en combat.
// X11a : les étiquettes des sous-parties sont CUITES elles aussi (« canvas
// run +0 » — la cache des labels est finie par nature, autant la remplir ici).
for (const [tx, tc] of [['PYLÔNE ABATTU — 5 %', '#5cffb0'], ['FRÔLE !', '#9df0b8'],
  ['IL TOMBE ×3 !', '#ffd166'], ['COCON BRISÉ ×3 !', '#ffd166'],
  ['MUR !', '#ff7a45'], ['⚡ SOL !', '#7ab8ff']]) levelLabel(tx, tc); // TISM : « FIL ! » devient FRÔLE · ESS1 : « COCON ! » RETIRÉ (double l'annonce) — IL TOMBE/COCON BRISÉ CUITES ICI
// X13c : les étiquettes des SIGNATURES (chaque nom × chaque teinte de phase —
// la table SIG_LABELS), « ESCORTE ▼ » et « SANS FAUTE » sont CUITES ICI aussi :
// le combat ne fera que chercher dans la cache (« canvas run +0 »).
for (const [tx, tc] of SIG_LABELS) levelLabel(tx, tc);
levelLabel('ESCORTE ▼', '#cfe3ff');
levelLabel('SANS FAUTE — +1 ✧', '#f2ecff');
prewarmPowerSprites(); // S3 : sprites-familles + faisceaux par type + anneaux/pastilles
prewarmModuleSprites(); // les cristaux cristallisés (R3.2) + niveaux romains (S1)
prewarmPatronIcons(); // X4a : les 5 icônes de patron (BUILD, coins du draft)
prewarmPatronGears(); // X4c : les greffes du vaisseau (patrons × paliers)
prewarmVaisseaux();   // X14a2 : les 6 aperçus + les coques de combat (+ variants caméléon), le réticule et les drones
erePrewarm();         // X18b : les POOLS réalistes (ennemis × boss × joueur × gestes) + anneaux d'affixe — tous les canvas naissent ICI, les vagues ne font plus que REPEINDRE
sautBannerSpr = levelLabel('SAUT QUANTIQUE', '#e8ecff'); // X18b : le bandeau du SAUT est CUIT ici (blit seul en cinématique)
prewarmCodex();       // X6b : les sprites du CODEX (formes + silhouettes) — le panneau blit
bakeSectorTints();    // X9a : les TEINTES des secteurs × PALIERS D'ÉTAGE (décor = un drawImage par frame)
bakeRelicIcons();     // X9b : les ICÔNES des 7 ARTEFACTS — dataURLs en cache (le RELIQUAIRE blit, jamais un path)
bakeTreeIcons();      // X11c : les 5 FORMES de patron de l'ARBRE ✧ — icônes CUITES (l'onglet ARBRE blit, jamais un path)
prewarmAtelierSprites(); // X9a : les 5 AILIERS (un par couleur de patron) — blits seuls en combat
prewarmEvoSprites();    // X16k-bis : les RAYONS et CÔNES des évolutions (toutes teintes) — « canvas run +0 »
// ÉTIQUETTES DE RAMASSAGE (S1/S3.6) : TOUS les textes possibles sont cuits
// ici — chaque palier de chaque module (« TRIPLE III → IV »…) et chaque nom
// de défense/rare. Le ramassage en combat ne fera que chercher dans ce cache.
for (const id of MODULE_ORDER) {
  for (let l = 1; l <= MODULES[id].max; l++) {
    levelLabel(l === 1 ? MODULES[id].name : `${MODULES[id].name} ${ROMAN[l - 1]} → ${ROMAN[l]}`,
      MODULES[id].color);
  }
}
for (const t in POWERUPS) if (!MODULES[t]) levelLabel(POWERUPS[t].label, POWERUPS[t].color);
// X8a : les PHRASES de capsule (CAP_TEXT) sont cuites elles aussi — chaque
// niveau des modules ET les phrases fixes. Le ramassage ne fera que chercher.
for (const t in POWERUPS) {
  if (!CAP_TEXT[t]) continue;
  if (MODULES[t]) { for (let l = 1; l <= MODULES[t].max; l++) levelLabel(CAP_TEXT[t](l), POWERUPS[t].color); }
  else levelLabel(CAP_TEXT[t](), POWERUPS[t].color);
  if (CAP_TR[t]) for (const s in CAP_TR[t]) levelLabel(CAP_TR[t][s], POWERUPS[t].color); // X14c1 : les traductions sont CUITES elles aussi
}
// S1 : les étiquettes « +N ✦ » des portes et celle de la bourse sont MORTES
// avec l'économie ✦ (PORTES/BOURSE D'OR cuites ici autrefois).
// X10c : les étiquettes des COMPÉTENCES et des PIÈCES sont cuites ICI —
// le pilote les lance sans mesure (la cache de levelLabel est finie par
// nature : mieux la remplir AVANT la run — « canvas run +0 » compris).
for (const s of SKILLS) levelLabel(`${s.name} !`, '#ffd166');
for (const gr of GEAR_RARE) for (const gs of GEAR_SLOTS) levelLabel(`${gr.name} ${gs.name}`, gr.color);
levelLabel('PIÈCE RECYCLÉE', '#8fa3c7');            // le doublon part à la fonderie
levelLabel('+1 VIE', '#ff7eb6');                   // (« canvas run +0 »)
levelLabel('+1 BOUCLIER', '#ff7eb6');
// S1 : les étiquettes « +CADENCE » etc. du bonus AUTO sont mortes (UPGRADES).
buildFlashSprite(); // le disque de kill (R1.3) rejoint la pré-cuisson : canvas run +0
prewarmJumpFX();    // X16c : l'anneau et le trait du SAUT HYPERESPACE sont CUITs ici
particles.setBudget(PART_BUDGETS[qLevel]); // la qualité mémorisée s'applique tout de suite

// X16o : la boucle de DÉMARRAGE — `&norender` (banc) vit SANS requestAnimationFrame
// (MessageChannel, paquets de simulation) ; le jeu normal garde rAF + draw().
if (STATS_SEND) dbFlushAttente(); // DB1 : les runs EN ATTENTE repartent AVANT la première partie
if (NORENDER) startNrLoop(); else requestAnimationFrame(frame);

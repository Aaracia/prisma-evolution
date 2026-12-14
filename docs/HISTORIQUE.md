# Geo Swarm — Historique de développement

> Journal complet des jalons (M0→M8, P0→P1) et des phases (PHASE X…), de la version actuelle vers les origines. Déplacé hors du README le 14/12/2026 pour l'alléger — aucun contenu supprimé.

## 🗺️ Roadmap

- **M0** — Squelette : boucle rAF, vaisseau pilotable (clavier + souris), tirs. ✅
- **M1** — Vagues d'ennemis, collisions, score/vies/game over + record. ✅
- **M2** — Bonus de tir (triple/rapide/perce), bouclier, tanks qui ripostent. ✅
- **M3** — Boss de palier (Monolithe/Matriarcha/Chimère), splitter, raider,
  tourelle, missile guidé, bombe. ✅
- **M3½** — Flotte au choix (Éclair/Orbiteur/Braseur) avec cartes animées,
  mémorisation du choix + mécanique graze. ✅
- **M4** — Sons WebAudio procéduraux (touche M), combo ×8, choix d'améliorations
  entre les vagues (8 au pool), élites à halo, cœurs fragiles des boss, juice
  complet (flash, slow-motion, scores flottants) et hangar méta-progression. ✅
- **M5** — Trio d'ennemis inspiré de nos recherches (Globule risqué/richard,
  Phantôme à phases, Fourche à éventails) + trio de boosts (Miroir, Prisme,
  Fantôme), écran d'amélioration refondu en grandes lignes lisibles. ✅
- **M6** — Boss fiabilisés (crash du butin corrigé, la collision ne les
  efface plus), **butin à 75/50/25 % de leurs PV** et mort en éventail ;
  boosts & améliorations cumulables **en profondeur** (durées doublées,
  re-ramassage qui prolonge, plafonds des améliorations ×2). ✅
- **M7** — Fluidité & lisibilité : particules en **pool recyclé** (plus de
  pause GC à chaque kill), halos des tirs **pré-rendus** (drawImage au lieu
  d'un flou par tir), et **couronnes de temps restant** autour du vaisseau
  pour chaque boost actif. ✅
- **M8** — Inspo Geometry Wars / Ikaruga / Steredenn : **Comète** (traversée
  latérale à grazer) & **Orbe** (danse lisible), vagues plus denses (jusqu'à
  26 ennemis) et **renforts aléatoires en pleine vague** ; pool de
  projectiles + combo HUD sans reflow forcé — fin des à-coups à la mort des
  splitters & raids. ✅
- **P0** — Overlay de mesure (**F3** ou `` ` ``) : FPS, ms/frame (moyenne &
  pire sur 60 frames), comptages ennemis/tirs/particules/popups/voix.
  Correctif du double-free des tirs percants (garde `pooled`). ✅
- **P1** — Piste de perf EN PROFONDEUR, mesurée au F3 : coques d'ennemis &
  de boss **pré-rendues en sprites** (drawImage au lieu d'un flou par frame),
  médailles de bonus pré-rendues (+ glyphe vectoriel, couronne tournante),
  scores flottants **poolés + textes en cache LRU**, particules **swap-and-pop
  groupées par couleur**, SFX **pré-rendus en buffers WebAudio** (plafond de
  12 voix prioritaires), kills par **drapeau `dead` + compactage unique**,
  zéro allocation dans la boucle chaude (hitArr recyclé, slots de réservoirs
  sur le vaisseau, pool de tirage par vague), et **qualité adaptative**
  (dpr + budget de particules, mémorisée). ✅
- **PHASE A** — Chasse aux freezes (diagnostic utilisateur : les pauses
  survivaient à P1) : **atlas de chiffres pré-cuits** pour les scores (plus
  aucun canvas créé par kill, fusion de popups sans recuisson), **pré-cuisson
  complète** au chargement (ennemis × élite × fantôme, tirs, boss, médailles —
  chaque sprite est uploadé au GPU une fois), **qualité adaptative sans yo-yo**
  (décision sur le p90 des 120 dernières frames, DPR jamais recalculée en plein
  jeu, mémoire écrite uniquement au game over, resize debouncé), **vrai
  hitstop** (flash blanc 15 % + mini-zoom 1 %, ease-out ×0,5→×1, max un par
  0,6 s — l'ancien slow-motion à ×0,3 est mort), **audio** (un seul buffer de
  bruit partagé, pré-rendu étalé, voix comptées par horodatage et plus via
  `onended`, un « kill » groupé par frame au volume croissant), et nettoyage
  final : compaction unique des tirs, popups swap-and-pop, `draw()` en un seul
  save/restore (ennemis/boss/médailles), néon **double trait** partout où un
  `shadowBlur` restait (boucliers, satellites, coques, bannière VAGUE, barre
  du boss). Le F3 gagne **p90** et le juge de paix : **« canvas run +N » doit
  tenir à 0**. ✅
- **PHASE A-bis** — Corrections de tir après playtest : la qualité adaptative
  juge le **temps de TRAVAIL** (performance.now autour de update+draw) au lieu
  de l'intervalle entre frames — fini la descente intempestive vers Q2 sur un
  appareil plafonné à 30 Hz ; décision sur le **p90 du travail** (cache `qStats`,
  F3 ne trie plus rien par frame), mesures de l'onglet masqué ignorées,
  sauvegarde seulement après **≥ 3 décisions consécutives** dans le même sens.
  Le hitstop devient un **vrai gel en deux phases** (gel ×0 de 35/120 ms, puis
  remontée ease-out ×0,5→×1 sur 0,15 s) ; le flash plein écran 15 % est réservé
  aux **élites et boss**, les rafales ne font qu'un mini-flash 6 % + zoom.
  Et surtout : **mode BENCH** (`?bench`, `&wave=N`) — vaisseau invincible en vol
  sinusoïdal, tir continu, améliorations auto, rapport des 60 s en
  `console.table` (FPS moyen, p90/pire du travail, maxima ennemis/tirs/
  particules, canvas run) sans AUCUN effet sur le disque. ✅
- **PHASE B** — La densité assumée : `waveSize = min(12 + vague×4, 90)`,
  **renforts en paquets continus** (escouades ≤ 3 toutes les ~2 s), table
  **FORMATIONS** data-driven (cascade, V convergeante, grille) — la vague arrive
  avec une silhouette. **POOL d'ennemis** (cap 160, `init()` remplit TOUS les
  champs — élite/dir/boids/`link`, garde anti double recyclage). **NUÉE**
  (depuis la vague 2) : volée boids pilotée **exclusivement par la grille
  spatiale de 48 px** (9 cellules, ≤ 8 voisins — jamais de double boucle), qui
  se déchire en **réaction en chaîne** (file d'événements PRÉ-ALLOUÉE de 256
  entrées, ≤ 40 maillons/frame, rayon 40 px) avec **pop court et aigu** dont le
  pitch monte en **pentatonique**. Côté joueur : cadence **+20 %** et les tirs de
  base **traversent les NUÉEs** (jusqu'à 4). Lisibilité de foule : particules à
  l'échelle (NUÉE = 4 grains, bursts ÷2 au-delà du 6e kill de la frame) et
  popups **paquet** (les points des NUÉEs se cumulent par proximité, un seul
  « +N »). ✅
- **PHASE R1** — Stabilité & juice après playtest. Le « crash » de la vague 14 :
  une exception tuait la boucle rAF — le **filet R1.1** planifie désormais
  `requestAnimationFrame` EN PREMIER, entoure update/draw d'un try/catch, remet
  le contexte à nu (transform/alpha/composite/save() borné), compte les erreurs
  (visible F3, `window.__lastError`) et **arrête le banc en le signalant**.
  Le banc gagne `&mortal` (coups réels, résurrection avant le game over) et
  `&cards` (vraies cartes cliquées par le harness), plus `?sec=N` ; le test
  `tools/stability.cjs` joue les vagues 13/14/16/19 × 120 s en ces modes.
  La réaction en chaîne des NUÉEs, jamais amorcée (bug R1 : `queueChain` sans
  graine), mord maintenant des cibles légitimes (1 PV / NUÉEs, fantômes hors
  jeu). Le flash « tout blanc » : `alpha()` borné (un NaN laissait l'alpha 1
  peindre l'écran), flash **local** en disque pré-cuit (60-90 px, 80 ms) à la
  place du plein écran, réservé au **boss** (10 %), gel d'élite plafonné à
  1/1,5 s, et un interrupteur **« ✦ FLASH »** (méorisé) coupe flashs + zoom. ✅
- **PHASE R2** — Le loot se lit : **capsule blanc/or 28×18** (liseré doré,
   glyphe enlumine de sa couleur) avec **faisceau lumineux** montant — blanc et
   or réservés au loot (tourelle passée en `#9fb4d8`). Le butin **FLOTTTE**
   (40 px/s, oscillation propre), clignote 2 s puis s'évapore (8 s) ; l'AIMANT
   le nège en X comme en Y. Fin du DROP_CHANCE : une **jauge de loot**
   (seuil 400 × 1,12^vague, ~2-4 capsules/vague) se remplit à chaque kill —
   les élites la remplissent **×5**, les paliers de vie du boss lâchent 1
   capsule, BOMBE & +1 VIE passent en poids ÷3. ✅
- **PHASE R3a** — Le build roguelite : cinq **MODULES d'armes cumulables**
   (`modules.js`, table data-driven) aux **niveaux 1-5** — TRIPLE (+2 tirs),
   RAPIDE (+25 % cadence), PERCE (+1 transpercé, se cumule avec TRANCHEE),
   MISSILE (guidé tous les N tirs, N 8→3), PRISME (**+1 ricochet porté par le
   tir** — compteur `rich`, adieu au boost global) — tous actifs EN MÊME TEMPS,
   salve bornée à **15 tirs**. Un module ramassé dure 20 s ; ramassé **3 fois**
   il se **CRISTALLISE** (son de verre, éclat) et un **cristal facetté orbitant**
   (taille = niveau, sprite pré-cuit) scelle le module pour la run. Le banc
   gagne `&build=max` (build fini : modules lv5 cristallisés) —
   `?bench&wave=16&build=max` : 254 tirs max à l'écran, p90 < 1 ms. ✅
- **PHASE R3b** — Le roguelite complet : **DRAFT de 15 cartes de
   comportement** (`cards.js`, tables data-driven + BUS d'événements
   PRÉ-ALLOUÉ kill/graze/shot/wave/hurt — les hooks se branchent au PICK, le
   combat boucle sur une longueur), 4 RARETÉS pondérés, **RELANCES ✦** (la
   monnaie des relancés), PASSER rémunéré. Le **COFFRE du boss** (drop de fin)
   ouvre un draft épique+légendaire avec la ligne **cristalliser**. ÉVOLUTIONS
   auto (SUPERNOVA, AURÉOLE) + bannière dorée. **TAB : écran BUILD** figé
   (modules ◆, chips de cartes, évolutions, ✦) et **résumé de run** au game
   over. La difficulté suit le DPS estimé dès la vague 10 (PV × jusqu'à 2,4) ;
   **vagues de RÉCOLTE** toutes les 6 (×2 ennemis fragiles ×1,6 points).
   `&build=max` du banc applique désormais de vraies cartes. ✅
- **PHASE S** — v0.8.0 : la réponse au retour « j'aime pas du tout l'aspect
   des boosts ». **S3 — refonte des bonus** : le type se lit à la FORME et à
   la COULEUR DE FOND, à 2 m — ARMES en hexagones pleins qui TOURNENT,
   DÉFENSE en bulles qui PULSENT, RARES en étoiles à anneau doré tournant,
   COFFRE or ×1,5 ; glyphe blanc GROS, faisceau coloré PAR TYPE, pastille du
   niveau qui vient sur les modules actifs, popup de nom dans la couleur +
   son par famille (métal / cristal / gong). Palette revue : une couleur par
   bonus, répercutée modules/cristaux/couronnes/HUD. **S1 — montée longue** :
   TRIPLE et RAPIDE grimpent au niveau 7 (9 tirs, cadence ×2,5, plancher
   45 ms) ; chaque capsule identique regonfle le niveau ET repasse l'horloge
   à 20 s ; palier annoncé en ROMAINS (« TRIPLE III → IV ») avec un son qui
   monte. **S2 — version visible** : `GAME_VERSION`/`BUILD_DATE` (une source,
   package.json synchronisé), affichées au HUD / menu / BUILD / F3 / game
   over + console.info + rapports de crash. ✅
- **PHASE T** — v0.9.0 : l'équilibrage HONNÊTE, mesurée en jeu.
   **T1 — le loot se compte en UNITÉS** (table `LOOT_UNITS`) : la jauge
   reçoit 1 par ennemi, 0,25 par NUÉE (la chaîne paiera), 4 par ÉLITE,
   ×0,4 en vague de récolte ; CHANCEUX et MAGASIN ne multiplient plus que
   ces unités-là. Le seuil vient du **budget de loot de la vague** (esperance
   pondérée du pool × taille + renforts) divisé par sa CIBLE (2 capsules
   jusqu'à la vague 9, puis 1,5), avec un **plafond dur de 3 capsules par
   vague** (au-delà, la jauge se vide). Le boss ne lâche PLUS qu'un seul
   bonus (à 50 % de ses PV) ; son COFFRE devient un vrai trophée :
   **×1,5 les autres bonus** (68×40), **jamais d'évaporation**, attiré par
   l'AIMANT. F3 et le banc gagnent « capsules/vague » (courante + moyenne).
   **T2 — le DPS RÉEL** (`dps.js`) : anneau PRÉ-ALLOUÉ de 20 cases d'une
   seconde, tous dégâts confondus (salves, orbes, sillage, cœur ×3…),
   moyenne glissante zéro allocation, **pré-amorcé au lancement** sur
   l'estimation du vaisseau (calibrée ×0,6 au banc — un boss né à la
   seconde 2 ne mesure plus un anneau vide). `powerScale = lissé(DPS réel /
   DPS attendu)` — courbe mesurée au banc sans build (`tools/measure-dps.cjs`),
   lissage ≤ 3 %/s, bornes [0,8 ; 4]. Il remplace l'estimation S1.
   **T3 — la croissance est CONTINUE** : PV = base × (1 + 7 % × (vague−1))
   × powerScale dès la vague 3 — plusaucune marche à la vague 10 ; les
   vagues de récolte ne sont plus JAMAIS collées à un boss.
   **T4 — les boss ont trois phases** (encoches 66 %/33 % sur la barre de
   vie) : chaque passage déclenche une **onde de choc** (1,2 s
   d'invulnérabilité, tirs ennemis soufflés, couleur d'ACCENT qui change)
   et AJOUTE une attaque — MONOLITHE : laser balayant annoncé par une ligne
   fine 0,7 s avant (phase 3 : éventail + laser) ; MATRIARCHA : NUÉES (6-10)
   au couvain, puis double anneau décalé ; CHIMÈRE : salves visées de 3
   tirs, puis **scission** en deux triangles qui balayent chacun de leur
   côté. Phase 3 = **RAGE** (cadence ×1,3, tremblements, cœur au rouge).
   Dès le palier 2 (vague ≥ 10), chaque modèle **emprunte** l'attaque
   signature d'un autre (anneaux ↔ salves ↔ rayon). Et le boss **TIENT** :
   PV = max(formule, DPS réel × durée cible 25 s +6 s/palier, cap 55 s).
   Le banc mesure la **durée de combat du boss** (`duree_boss_s`). ✅
- **PHASE T-bis** — v0.9.1 : la difficulté juge le BUILD, plus l'adresse du
   joueur (diagnostic : `DPS_ATTENDU` avait été mesuré sur le BOT du banc —
   un sinusoïde qui rate tout ; un vrai joueur qui vise touchait ×3-4 et
   encontrait des ennemis ×3-4 : le jeu punissait son propre talent, et la
   boucle « tanky → cible garantie → plus de dégâts » divergeait vers la
   borne 4). **La puissance devient THÉORIQUE** : chaque carte porte un champ
   `power` (fraction de DPS) dans `cards.js` ; `buildPower = dpsThéorique
   (modules × PERCE × PRISME × cartes) / même vaisseau NU même hangar`, et
   `powerScale = buildPower^0,6` lissé à 3 %/s, borné **[1 ; 4]** — sans
   bonus, les ennemis sont NORMAUX. Le DPS réel mesuré (dps.js) redevient une
   STATISTIQUE (F3 « build ×N · échelle ×M · DPS réel X », lignes `dps_reel`
   / `echelle` / `build` du banc) — il ne pilote plus AUCUN calcul.
   **Boss** : `maxHp = formule × buildPower^0,75` (formule calibrée sur le
   canon nu qui vise : ~116 PV au boss 1 ≈ 30 s à 4,6 dég/s effectifs,
   +6 s/palier, cap 55 s ; build plafonné à ×60). **Banc `&aim`** : le bot se
   place SOUS sa cible (boss prioritaire) et ANTCIPE son déplacement (temps
   de vol du plomb) — il mesure enfin le TTK d'un joueur qui vise. Bug de
   tranchée foundé au passage : le pointeur autopilote n'était jamais `active`
   → le vaisseau du banc restait FIGÉ au centre depuis A-bis. ✅
- **PHASE U** — v0.9.2 : le DÉBUT de run se construit (retour joueur : « les
   bonus au début, c'est vraiment compliqué — le build ne démarre jamais »).
   **U1 : courbe de loot dégressive** — table `LOOT_CURVE` data-driven en tête
   de `main.js` : vagues 1-4 cible **4** capsules/vague (plafond 5) · 5-9 →
   **3** (4) · 10-14 → **2** (3) · 15+ → **1,5** (3) ; le boss garde son
   palier à 50 % et son coffre. Chaque ligne porte aussi un `fill` : une vague
   s'arrête avant que tous les renforts n'aient été tués (budget consommé à
   ~75-85 % aux vagues denses — mesuré au banc), le seuil se cale donc sur
   `budget × fill / cible` pour que la table donne le VRAI nombre de capsules.
   Le rapport de banc imprime désormais `capsules_par_vague` (le détail). **U2 : un départ qui lance le build** —
   vague 1 : première capsule PROMISE après 6 kills, toujours un MODULE D'ARME
   (jamais bombe/vie/défense) · vagues 1-4 : ≥ **70 %** de capsules = modules
   d'arme (biais du tirage, `randomPowerType(armeBias)` dans `powerups.js`) ·
   modules temporaires à **30 s** jusqu'à la vague 6 puis 20 s (`MODULE_TIME_EARLY`,
   porté par `ship.modTime`) · cristallisation en **2 ramassages** jusqu'à la
   vague 6 puis 3 (`CRYSTAL_NEED_EARLY` — DOUBLE CRISTAL garde son 2 pour
   toujours) · premier DRAFT de cartes dès la fin de la vague **2**, puis une
   vague sur deux (`FIRST_DRAFT_WAVE` / `DRAFT_EVERY_WAVES`). ✅
- **PHASE V** — v0.9.3 : la partie complète a raison des tests à vague fixe
   (retour joueur au banc `&wave=1&aim` : boss 10 en **12 s**, boss 15 en
   **195 s** quasi intouchable, `bp` figé à 1 tandis que le DPS réel monte
   à ~90). **V1 — le boss muet** : la SCISSION de la Chimère présente ses
   DEUX boîtes (distance au plus proche — un tir sur une moitié compte pour la
   barre commune, le cœur reste au centre) ; la visée du banc passe en
   **prévision sinusoïdale** (forme close `x·cos(ωτ) + (v/ω)·sin(ωτ)` avec
   `SWEEP_W` data-driven dans boss.js — le lead linéaire volait large au
   virage : DPS du bot ×2 après correctif) ; garde-fou `noHitT` — 8 s sans
   dégât pendant qu'on tire → `window.__lastError` (phase/x/y/invuln).
   **V2 — buildPower voit la vraie puissance** : modules TEMPORAIRES comptés
   à 50 % de leur niveau (`dpsEstimate(tempW)` — PERCE/PRISME sur la même
   brique), TRANCHEE au numérateur (`TRANCHEE_W`, figée dans `bareRef`),
   dégâts des CHAÎNES de nuées dehors de l'anneau DPS (`hit(dmg, note)`),
   `power` des cartes MESURÉS carte par carte (`tools/card-power.cjs`, flag
   `&cards=ID` — drafts auto suspendus) : DÉTONATEUR +0,24/pile et CANON DE
   VERRE +0,38 ressortent au-dessus du bruit de la mesure ; les autres
   cartes passent sous le seuil → plancher 0,05 (tableau complet dans
   `card-power.json`). Les dégâts des CHAÎNES de nuées sortent de l'anneau
   DPS (`hit(dmg, note)`), et garde-fou du boss :
   `bpBoss = max(bp, min(55, DPS réel 20 s / BOSS_DPS_REF))` — seulement à
   la hausse. `BOSS_BP_EXP` → **1** (linéaire) : avec le garde-fou, la durée
   de combat DÉSICE la puissance montrée (TTK ≈ durée cible). **V3** :
   `tools/fullrun.cjs` — la partie complète instrumentée (rapport par boss :
   bp au spawn, PV max, TTK, DPS début/fin ; bandes 20-35 / 28-45 / 35-60 s,
   plafond 70 s). Les mesures ont montré que le ratio TTK/durée n'est pas
   constant (boss 10 : la puissance DOUBLE pendant le combat → ratio 0,6) :
   les durées cibles deviennent une table MESURÉE par palier
   (`BOSS_TTK_BY_INDEX = [26, 58, 40]` s) — le boss 1 ne se noie plus dans
   son propre rivage. ✅
- **PHASE W** — v0.9.4 : la SIMPLICITÉ bat la calibration — tout ce qui
   tenait au DPS réel part, le build parle en POINTS FIXES. **W1 — retirer** :
   l'horloge du combat (la barre qui se remplissait = le jeu triche), le
   garde-fou `max(bp, DPS réel/4,6)`, les mesures de cartes (du bruit : le DPS
   au banc est limité par le NOMBRE d'ennemis, pas par la carte). Le DPS réel
   redevient UNE statistique — il ne pilote plus rien. **W2** : `buildPower =
   1 + Σ points` — modules cristallisés +0,15/niveau, temporaires actifs
   +0,07/niveau ; CADENCE/PUISSANCE +0,10/niveau, TRANCHEE +0,06/niveau ;
   cartes en table FIXE (`BUILD_POINTS` : canon 0,5 · echo 0,25 · deto/frenesie/
   glas/surcharge 0,2 … évolutions +0,4) ; recalcul seulement quand le build
   change (`ship.onBuildChange` : ramassage/cristal/expiration, carte,
   amélioration). Le hangar ne compte pas. **W3** : ennemis `powerScale =
   min(3, bp^0,6)` lissé comme avant ; boss `maxHp = BOSS_BASE_HP[palier] ×
   min(6, bp)^0,9`, FIGÉ au spawn — `BOSS_BASE_HP = [180, 690, 750]` (table
   recalibrée UNE fois au fullrun : ×1,4 / ×2,3 / ×1,45 — le DPS réel grimpe
   vite entre les vagues 5→10), +40 % par palier au-delà du troisième. Les phases, la rage et la scission à deux hitbox (V1)
   restent. Deux FUITES Economy refermées au passage (trouvées en sonde —
   c'est le vrai visage du « bp figé à 1 » des runs passées) : une capsule
   restante en fin de vague faisait spawnner la suivante avant l'offre
   d'amélioration (gate `powerups.length === 0` retiré), et l'auto-choix du
   banc partait en early-return d'état (jamais d'upgrade ni de draft au
   banc). **W4** : F3 affiche le détail `build ×N (modules · amélios ·
   cartes)` ; bandes fullrun 18-40 / 25-60 / 30-75 s, jamais > 90 s —
   TENUES SUR LES 3 RUNS RECALIBRÉES (boss 5 : 21-33 s · boss 10 : 33-49 s
   · boss 15 : 35-68 s, zéro erreur). ✅
- **PHASE X16m** — v0.32.1 : « L'HYDRE SE SOUVIENT — LE LASER MORD » — six
      chantiers :
      **⓪ HYDRE QUASI INVINCIBLE** — le sprite réaliste MASQUAIT tout : les
      sous-pieces se dessinent désormais SOUS les ebs (+ disques Éclipse par-
      dessus) — têtes, barres et PLAIES lisibles ; `noteDamage` sur les dégâts
      de tête (la plaie se referme sous le feu — la vie figée 40 s du design-
      er) ; le PILOTE AUTOMATIQUE vise les plaies OUVERTES (cautérisation —
      codex : « une tête repousse en DEUX après 8 s — cautérisez la plaie ») ;
      la repousse = `h.small` (hp ÷2, lisible au dessin). Captures :
      docs/x16m-hydre-a…d.png — spawn lisible (a), plaie ouverte (b : `P0.0`),
      REPousse en deux petites têtes (c/d : `Vs`) filmée en sonde forcée —
      le bot cautérise tout : c'est LE correctif qui marche.
      **① ZONE LASER INVERSÉE** — sonde `LASER_LOG`/`logLaser` (annonces
      `['A',a0,a1]` / tirs `['F',angle]`) + correctif arc min/max ;
      `tools/x16m-laser.cjs` : 4 boss × 20 annonces — monolithe 155 tirs ✓,
      architecte 160 ✓, chimère 112 (budget) — **0 tir HORS ZONE** partout ;
      captures x16m-laser-a/b.png (balayage visible ~0,9 ↔ ~2,3 rad).
      **② À-COUPS AU SPAWN DES VAGUES** — cuisson ÉTAGÉE : `bakeQ`/`queueBake`
      /`ereBakeTick` (~4 ms par vague — 12 ms de respiration) branchée après
      `ereUpdate` ; la respiration pré-cuit LA vague suivante (`erePrebake`) ;
      `ereOnWave` idempotent (`onKey = vague|d0`) + l'ANCIEN sprite tenu
      pendant la cuisson (jamais de thrash). Banc d'à-coups (`tools/x16m-stall.cjs`,
      vague 10, speed 4) : pire image par transition **66,7 → 50,0 ms**,
      images >50 ms **×4 → ×0**, pire cuisson 3,4 ms (avant : jusqu'à
      9 images >33 ms sur une seule transition).
      **③ DURCISSEMENT PV / ÉQUILIBRAGE** — `pvDpsMeasure = realDps/√EVO_GAIN`
      (compensation PARTIELLE : « le jeu ne doit pas devenir trop simple ») +
      les constantes 7 s/100 s : TTK ennemi vague-5 = **3,62 → 7,85 s** ≈
      « TTK ≈ 7 s » du designer ✓ ; le mur de la vague-5 tombe **59 → 10**
      (coût du durcissement — rapporté) ; les vagues ordinaires 11-20 de la
      base sont RE-mesurées : **116 → 189…300 s** (le banc gardait un base
      PÉRIMÉ — `FORCE_BASE` referme la fuite).
      **④ SCOUSSE ÉCRAN OBUS** — `boomShake` commune : une seule source pour
      la secousse des obus (plus de duplicates aux appelsants).
      **⑤ TROIS ÉVOLUTIONS FAIBLES** — bande stand [×2,0 ; ×2,6] : **LASER** a
      désormais une PROIE (verrou d'abord — `beamInit` sous la proue : la
      colonne glissait depuis x=0 et s'accrochait EN PASSANT à une cible du
      bord — puis poursuite eased) ; largeur ×1,8 (26 → 52 px, `BEAM_WS` à la
      même échelle) ; GRACE 16 + DECAY 0,3 / FLOOR 0,1 (le voisin mord à
      30 %/10 % — la formation du stand rentrait dans la bande) ; LAISSE sur
      tout l'écran (les SENTINELLES de bord figeaient la vague 11 300 s —
      sonde) ; K 1,9 (les stragglers 20 K PV étaient rongés à 56 PV/s) →
      stand **×2,59 / ×2,58 ✓** ; **AIGUILLES** : ±35° rendus + AIG_SMALL
      0,22 + AIG_W 0,6 → **×2,45 / ×2,20 ✓** ; l'ONDE DU BÉLIER mord en
      vague. **Tableau final des 12 évolutions (base fraîche, même run)** :
      laser **−46,2 %** · aiguilles **−45,7 %** · ondeb **−67,7 %** — les
      trois cibles ≥ −35 % ✓ ; en WAVE_T=900 (sans coupure) : laser −53,7 % ·
      ondeb −59,1 %. EVO_GAIN recalés (laser 2,58 · aiguilles 2,33).
      Vérifications : `node --check` ✓ ; stability 30 à SPEED=1 → **60 fps,
      canvas_run +0, 0 erreur** (4 vagues) ; boss-stability → **0 erreur /
      16 passages de boss gelé** ; captures ✓. GAME_VERSION 0.32.1
      (constants.js · package.json). ✅
- **PHASE U3b** — v0.46.5 : « LES MENUS TIENNENT ENFIN DANS L'ÉCRAN »
      (constat `u3-constat.png`). **§1 — L'ÉCRAN-TITRE SORT DE `#stage`** :
      `#overlay` devient ENFANT DIRECT DE BODY en `position: fixed` (école U2c
      — le clip-path de `.ch` l'emprisonnait dans la colonne du terrain :
      titre rogné en haut, cartes qui débordent, rangée JOUER par-dessus) ; au
      titre le voile est TRANSPARENT (le décor vit derrière, éclairci comme le
      `.play` de la maquette) et tout s'empile DANS LE FLUX depuis le haut —
      « GEO SWARM » ENTIER, grille 3 × 2, UNE rangée JOUER (2/3) + ARBRE ✧
      (1/3), 1024 × 768 sans chevauchement. **§2 — MODE MENU des bornes
      latérales** (maquette `d1-titre`) : à gauche ÉTOILES · RECORD (*vague
      atteinte*) · SAUTS QUANTIQUES, à droite PACTES (la case ouvre l'écran
      Vaisseaux) · CODEX · OPTIONS (ouvre la pause — REPRENDRE rend le titre) ;
      le HUD de partie reprend au lancement. Le bouton VAISSEAUX du titre est
      MORT (on est déjà dessus). **§3 — CARTES À LA LETTRE** : ≈ 176 × 236 px,
      NOM ≥ 19 px sur UNE ligne (espacement des lettres réduit, jamais de
      troncature), PORTRAIT 92 px, « Ultime : X » (le nom, rien d'autre), UNE
      phrase courte (`blurb` dans `vaisseaux.js`) ; le prix ✧ = gemme dans le
      coin ; gestes/évolutions toujours en info-bulle au survol. **§4 — ARBRE
      ✧ AU-DESSUS DES BANDES** (z 40, comme le draft U2c) : les 5 colonnes
      ENTIÈRES, centrées dans la fenêtre, défilement vertical interne. **§5 —
      L'ÈRE DES MENUS lit LE RECORD DE VAGUE** (`bestWave` de
      `geo-swarm-victoire`, mis à jour en fin de partie) : < 9 néon · d ∈ [2,3[
      holo · au-delà réel. GAME_VERSION 0.46.5 (constants.js · package.json).
      Tests à faire par Claude — aucun banc, aucune capture.
- **PHASE U3** — v0.46.4 : « REFONTE DE L'INTERFACE, PARTIE 3 — LES MENUS
      (TITRE + VAISSEAUX · ARBRE ✧ · GAME OVER) PARLENT LE LANGAGE DES ÈRES »
      (maquette `d1-titre`). **L'ÉCRAN-TITRE = LA MAQUETTE** : six cartes
      vaisseaux au BANDEAU DU NOM en haut (l'ordre flex se retourne — le DOM
      de B1/S5 ne bouge PAS), PORTRAIT de l'ère (`joueur-<id>-2.50.png` au
      holo · `-4.00.png` au réel — l'ère néon GARDE l'aperçu animé actuel, la
      démo canvas dort dans les autres ères), « Ultime : X », phrase ≥ 15 px,
      prix ✧ dans une PASTILLE si verrouillé, carte choisie SOULEVÉE ; gros
      bouton JOUER (22 px) + touches secondaires de l'ère. **LOGIQUE INTACTE**
      (achat = sélection · « il te manque N ✧ » · info-bulle gestes/évolutions
      au survol ou second appui). **L'ÈRE DES MENUS SUIT LE RECORD**
      (`uiEraOfRecord`) : vague < 9 → `ui-neon` · la d du record entre 2 et 3
      (exclu) → `ui-holo` · au-delà (d ≥ 3, ou un cycle de 40 vagues ENTIER
      traversé) → `ui-reel` — le hook `setState` relit l'ère à CHAQUE changement
      d'état (titre · game over · hangar · saut) : l'interface MÛRIT avec la
      progression. **ARBRE ✧ ET GAME OVER — MÊME LANGAGE** : voile et panneaux
      de l'ère, titre ≥ 34 px, textes ≥ 15 px (noms de nœuds compris — la
      césure X13a les garde entiers), boutons maquette (AMÉLIORER = touche
      primaire, RETOUR/RÉINITIALISER = secondaires) ; l'arbre défile DANS son
      panneau. **1024 × 768 SANS DÉFILEMENT** (la place de la rangée absolue
      JOUER est réservée — 96 px) ; **mobile portrait : grille de vaisseaux en
      DEUX COLONNES** (titre ET écran VAISSEAUX). §5 — correctifs v0.46.3 : le
      cadre de texte des CARTES ne coupe plus LE HAUT du texte long (aligné en
      haut, aucun overflow caché — la carte grandit jusqu'à 400 px) · la case
      de niveau de la FORGE n'affiche QUE LE NOMBRE (« niv. 0... » tronqué —
      mort). GAME_VERSION 0.46.4 (constants.js · package.json). Tests à faire
      par Claude — aucun banc, aucune capture.
- **PHASE U2c** — v0.46.3 : « LES CARTES SORTENT DE LA COLONNE + LA FORGE À
      4 LIGNES » (constat `u2b-constat.png`). **L'ÉCRAN « CHOISIS UNE CARTE »
      SORT DU TERRAIN** : il était ENFANT de `#stage`, dont la classe `.ch`
      (clip-path + isolation) piégeait le voile `fixed` dans la colonne — les
      cartes de 236 px restaient COUPÉES par les bornes latérales (la moitié
      seulement visible). L'écran devient un enfant DIRECT de `body`, en
      `fixed; inset: 0` AU-DESSUS des bornes et du HUD (z 40 > 7) : les
      **3 cartes de 236 px sont ENTIÈRES et centrées dans la fenêtre** en
      1024 × 768 (3 × 236 + 2 × 26 = **760 px**) ; l'observateur `.pick-row`
      suit sur `body`. **FORGE = LA MAQUETTE `d1-forge`** : elle GLISSE depuis
      la droite **≥ 861 px** (le seuil « mobile » de U1 — plus 1400), au-dessus
      du panneau droit, et ne contient QUE le titre « Forge », l'or disponible,
      les **4 lignes** (CANON · CADENCE · ARMEMENT · POUVOIR : nom, effet
      court, niveau, bouton prix, bouton MAX) et l'interrupteur **ACHAT AUTO**
      (le lot ×1/×10/MAX est MORT — le MAX de chaque ligne paie). **LA SECTION
      PATRONS (+ les duos) ET LE RESTE DE LA FORGE** (MANA, SAUT QUANTIQUE,
      COMPÉTENCES, ÉQUIPEMENT) **QUITTENT le jeu pour la PAUSE**, sous les
      commandes — « elle reste consultable » (mêmes nœuds DOM, mêmes handlers ;
      `renderAtelierExtras` alimente `#pause-atel-body`). **≤ 860 px** : le
      tiroir du bas reste, avec LE MÊME CONTENU — **forge seule**. GAME_VERSION
      0.46.3 (constants.js · package.json). U3 prendra 0.46.4.
- **PHASE U2b** — v0.46.2 : « CORRECTIFS DE L'ÉCRAN DE CARTES, FORGE, PAUSE »
      (constat `u2-constat.png`). **L'ÉCRAN « CHOISIS UNE CARTE » OCCUPE
      TOUTE LA FENÊTRE** : le voile passe en `fixed` (il était ENFERMÉ dans
      `#stage` — les cartes de 236 px s'écrasaient à ~80 px dans la colonne
      du terrain, textes coupés en plein mot) ; ≥ 800 px de large : cartes
      PLEINES **236 × 340** centrées sur la fenêtre, débordant sur les bandes
      comme la maquette · en dessous : réduction PROPORTIONNELLE, **jamais
      sous 150 px** · portrait étroit : UNE colonne + défilement. **TEXTES** :
      le nom ≥ 20 px sur une ou deux lignes, JAMAIS tronqué, la gemme dégagée
      (marge à gauche du bandeau) ; le cadre ≥ 16 px GRANDE la carte en
      hauteur **jusqu'à 400 px** (fin de l'`aspect-ratio` esclave).
      **ÉTIQUETTE DE TYPE** : plus JAMAIS « undefined » (`curShip().nom` —
      champ inexistant) : le vaisseau PORTÉ par la carte (`per`) donne SON
      nom (« LA FLÈCHE »…) · les modules disent « ARME » · duos/évolutions/or
      → « LÉGENDAIRE » · le reste : famille du patron, puis « SOUTIEN ».
      **FORGE** : la touche ouvre TOUJOURS le panneau, même à 0 achat possible
      (le chiffre n'est qu'une information) — et son seuil de tiroir suit la
      maquette (**1400 px**, plus 861 : entre les deux, la capture était
      vide). **PAUSE** : ÉCHAP (en jeu ET au draft) + clic droit l'ouvrent
      comme avant U1 ; la touche PAUSE du panneau marche aussi — `pauseFrom`
      mémorise d'où vient la pause, la reprise REND le draft. GAME_VERSION
      0.46.2 (constants.js · package.json). U3 prendra 0.46.3.
- **PHASE U2** — v0.46.1 : « REFONTE DE L'INTERFACE, PARTIE 2 — CHOIX DE
      CARTE · FORGE · PAUSE · ANNONCES » (maquettes `d1-cartes2.*` et
      `d1-forge.*`). **L'ÉCRAN DE CARTE** redevient de VRAIES CARTES à la
      Slay the Spire : gemme du niveau PROPOSÉ (chiffre romain), bandeau du
      nom, fenêtre d'illustration avec LE BADGE CUIT recoloré selon l'ère
      (néon = la famille · holo = blanc projeté · réel = ambre), étiquette
      de type (Arme / Soutien / nom du vaisseau / Légendaire), cadre ≥ 16 px
      aux VALEURS colorées avec « → évolue en <NOM> », crans de niveau EN
      LOSANGES et LISERÉ DE RARETÉ (commune gris · rare bleu · épique violet
      · légendaire or) ; 236 × 340 px sur grand écran, réduites AU RATIO
      ensuite ; la carte visée se soulève (translateY −18 px, scale 1,04).
      **LA FORGE** est un panneau qui GLISSE depuis la droite par-dessus la
      borne : 4 lignes comme la maquette (nom + effet, niveau en grand, prix)
      et l'interrupteur d'ACHAT AUTO ; les mêmes actions qu'aujourd'hui.
      **LA PAUSE** parle le même langage que l'ère : titre ≥ 34 px, REPRENDRE
      et QUITTER en touches pleines, volume MUSIQUE **et EFFETS** (mémorisé),
      son on/off. **LES ANNONCES** (bannière de secteur, nouvel ennemi,
      « Bouge ! », « Élite rare ! »…) vivent DANS LE DOM : plus petites, EN
      HAUT DU TERRAIN, file d'attente — UNE À LA FOIS, jamais superposées ;
      le chevauchement « Bouge ! » / titre de secteur est mort. **CORRECTIFS
      HUD U1** (captures des 3 ères + mobile) : case OR jamais vide (l'or
      courant, garde de cache tenue) · silhouettes de coque PLEINE = vie
      restante / ÉTEINTE = perdue, jusqu'au plus-haut atteint de la run ·
      touche PAUSE pleine largeur du panneau comme FORGE (plus de « PAUS »
      rogné) · l'ancien bouton ROND de l'ultime caché sur grand écran (il
      reste au mobile ≤ 860 px, où il sert au toucher) · VRAIE barre SÉRIE à
      la Ikaruga (≥ 160 px, monte avec la chaîne) et ×N ≥ 30 px · le SCORE
      suit le score réel dans tous les états (syncHud vit dans frame(), plus
      dans draw()). RIEN SOUS 15 px sur l'écran 1024 × 768 ; textes des
      cartes et de la forge ≥ 16 px ; titres ≥ 34 px. Performance : DOM +
      gardes de cache (une écriture au changement seul) — « canvas run + 0 ».
      GAME_VERSION 0.46.1 (constants.js · package.json).
- **PHASE U1** — v0.46.0 : « REFONTE DE L'INTERFACE, PARTIE 1 — LE HUD
      BORNE VERTICALE » (direction **D1** du game designer, maquettes
      `sprites-claude/ui-refonte/d1-borne.*`). La barre du haut est MORTE :
      **les deux bandes latérales SONT le HUD** — le terrain reste au centre.
      **Borne gauche** : SCORE · VAGUE (n/16 DANS l'étage + LE NOM du secteur,
      drapeau ⚑ en FARM) · COQUE (les vies en **silhouettes de vaisseau** —
      les cœurs ♥ sont morts ; boucliers ⬢⬡ conservés) · OR. **Borne droite** :
      JAUGE DU POUVOIR en 4 cases qui s'allument (LE NOM de l'ultime du
      vaisseau + « double clic » — pleine, la zone passe en **PRÊT** et
      clignote doucement) · SÉRIE (le ×N combo + la **barre verticale à la
      Ikaruga** — le temps de chaîne) · ARMES (une ligne par module tenu, nom +
      niveau) · **FORGE** (le bouton qui porte LE NOMBRE D'ACHATS POSSIBLES —
      ex-« AMÉLIORER ») · PAUSE. Le bouton SON va dans la MENU PAUSE ; le SAUT
      QUANTIQUE reste un bouton du panneau (vague 40). **LES TROIS ÈRES** : la
      classe de `<body>` vaut `ui-neon` · `ui-holo` · `ui-reel` selon la « d »
      de la vague (eres.js — d < 2 néon · 2 ≤ d < 3 holo · d ≥ 3 réel),
      changée AU DÉBUT DE VAGUE avec un **fondu d'1 s** (opacity) ; le CSS de
      d1.css est repris, classes préfixées. **POLICES** : Oxanium (néon/holo) ·
      Saira Condensed (réel) · DSEG7 Classic (chiffres LCD de l'ère réelle —
      jsdelivr) — toutes avec repli système (lecture hors ligne préservée).
      **Tailles** : aucun texte du HUD sous 15 px, chiffres ≥ 30 px. **Étroit
      (≤ 860 px)** : les panneaux se replient en DEUX BANDES FINES au-dessus /
      en dessous du terrain (mêmes infos, en plus petit). Les colonnes
      Patrons/Atelier passent derrière les bornes et leur seuil bouge 1200 →
      **1400 px** (en dessous, elles vivent dans le tiroir FORGE/TAB).
      Performance : DOM + gardes de cache (une écriture au changement seul),
      seule animation continue = une opacity — « canvas run + 0 ». HOOK :
      `window.__uiEra('neon'|'holo'|'reel')` force l'ère des captures
      (`null` = la vague reprend la main). Les annonces au centre (bannières)
      arrivent en U2. GAME_VERSION 0.46.0 (constants.js · package.json).
- **PHASE S5** — v0.45.0 : « ENTRE LES PARTIES — VAISSEAUX + ARBRE, UNE SEULE
      MONNAIE » — le CHANTIER NAVAL à quatre onglets EST MORT. **DEUX ÉCRANS
      entre les parties** (boutons du menu) : **VAISSEAUX** — acheter un
      vaisseau en ✧ (MÊMES nombres qu'en ◆ : Flèche 0 · Traqueur 40 · Ricochet
      60 · Bélier 80 · Porte-essaim 120 · Démolisseur 150), sa MAÎTRISE en
      barre (inchangée — elle monte en jouant) et les interrupteurs des
      **PACTES DE CHALEUR** (restent avant la partie, ici) ; **ARBRE ✧** —
      l'arbre actuel (31 nœuds) PLUS deux rangées de NŒUDS : **RELIQUES**
      (les artefacts — niveaux illimités, coût × growth) et **HANGAR** (les
      achats permanents — max table). **UNE SEULE MONNAIE MÉTA : les ✧
      ÉTOILES** — le saut quantique et la mort en versent (MÊMES montants
      qu'en ◆, mort = 50 %) ; vagues, boss et CODEX paient pareil ; le score
      paie en ✧ au dixième. Les rangées Reliques/Hangar se paient aussi en ✧
      (les anciens credits se lisent au dixième). **MIGRATION** (storage.js) :
      ✧ = pts + ◆ + crédits/10 (arrondi) ; artefacts (`art`) et achats hangar
      (`lv`) deviennent des nœuds DÉJÀ ACQUIS (mêmes id — aucune collision) ;
      les vieilles clés « geo-swarm-x6 » et « geo-swarm-meta » sont en
      LECTURE SEULE (gardées sur le disque, jamais réécrites — LA nouvelle
      clé est « geo-swarm-etoiles ») ; une vieille sauvegarde se charge
      TOUJOURS, sans exception. RÉINITIALISER l'arbre rend les ✧ des branches
      (gratuit la 1ʳᵉ fois, puis 10 ✧) — les rangées Reliques/Hangar, achats
      permanents, ne se réinitialisent pas. SUPPRIMÉ : les onglets MAÎTRISE /
      RELIQUAIRE / ARBRE / PACTE du chantier, les CRÉDITS (monnaie),
      renderReliquaire · buyArtifact · buyHangar, les champs `x6.noyaux` /
      `x6.art` / `meta.credits` de la sauvegarde. Le banc (?bench) est
      AUTOMATIQUE comme avant — l'auto-dépense du prestige achète des NŒUDS
      RELIQUES. Vérifications : `node --check` sur chaque fichier modifié ✓ ;
      `JSON.parse(package.json)` ✓. Tests à faire par Claude (vieille sauve,
      achats ✧, rangées de l'arbre). GAME_VERSION 0.45.0
      (constants.js · package.json).
- **PHASE S4** — v0.44.6 : « LA FORGE — TROIS LIGNES + LE POUVOIR (PLUS DE HÉROS) »
      — les CINQ ailiers-héros sortent de l'interface : niveaux ×1,075, paliers
      10/25/…/800 et effets passifs (dégâts aux boss, or, critique, perforation…)
      MORTS. **La forge a QUATRE lignes** : CANON · CADENCE · ARMEMENT (inchangés)
      et **POUVOIR** — or ●, niveaux illimités, MÊME courbe de coût que CANON
      (base 10 / ×1,07) : chaque niveau = **+4 % de dégâts de l'ultime**, et tous
      les 10 niveaux la jauge d'appel se remplit **5 % plus vite** (plafond ×2 —
      niveau 200). `raidLump` / `raidFillMul` / le pot boss lisent DÉSORMAIS
      POUVOIR (`pouvoirMul` + `armementMul`, atelier.js). Compensation « FAIS
      SIMPLE » : **l'effet PAR NIVEAU du CANON ×1,15** (+30 % → +34,5 %). L'ultime
      n'exige plus de héros débloqués : le **bouton ESCADRILLE est visible dès la
      vague 1** et les CINQ ailiers volent à CHAQUE appel (`AILIER_SLOTS = 5`).
      Effets héros REPORTÉS sur POUVOIR (texte mis à jour) : MATRICE HEX ◆
      (« ultime ×1,2ⁿ »), MARCHÉ NOIR ✧ (−3 %/niveau sur POUVOIR), AILIERS
      RENFORCÉS / CADENCE D'ESCADRE (dégâts et jauge de l'ultime), PRIME DE
      L'ESCADRE (une tranche de 50 niveaux de POUVOIR = un « héros engagé »),
      les DRONES (+1 par tranche de 25 niveaux de POUVOIR) et la carte ESCADRILLE
      ÉLARGIE (elle ne monte plus des rangs — +15 % de budget par niveau).
      **L'ACHAT AUTO** (allumé au début de CHAQUE partie) RÉPARTIT entre les
      quatre lignes en tour de table — **POUVOIR UNE FOIS SUR QUATRE**. SUPPRIMÉ :
      AILIERS · HERO_BASE/HERO_GROWTH · AILIER_PALIERS · heroLvl/heroFx/
      heroPierce · applyHeroFx · payHero · toggleHeroPal (section « Héros » du
      panneau). Vérifications : `node --check` sur chaque fichier modifié ✓ ;
      banc automatique INTACT ; sauvegardes — l'atelier est PAR PARTIE (rien à
      migrer). Tests à faire par Claude. GAME_VERSION 0.44.6
      (constants.js · package.json).
- **PHASE S3c** — v0.44.5 : « CORRECTIF — L'ÉVOLUTION NE SE DÉCLENCHE JAMAIS »
      — au test de Claude (LA FLÈCHE × CADENCE), la mention « → évolue en
      LASER » s'affichait mais la 3ᵉ prise ne partait rien. **TROIS FUITES du
      compteur, trois bouchées** : (1) `__giveCard` (la capture « comme un
      pick, sans écran ») et le don initial du banc `&cards=ID` posaient la
      carte SANS passer par `noteCardTake` — les deux comptent désormais ;
      (2) un draft RARE/ÉPIQUE pose la carte d'UN COUP à 2 ou 3 niveaux — le
      total des prises restait sous 3 et la forge (capée au niveau 3) ne
      rattrapait plus : le compteur vaut `max(nb de prises, NIVEAU TENU)` —
      toute carte qui atteint son niveau plein a reçu ses trois crans ;
      (3) le test passe de `n !== 3` à `n < 3`. AU PASSAGE : la comparaison
      des évolutions (mention `evoHint` + `noteCardTake`) lit `curShipId()`
      — LA source d'id du vaisseau méta, au lieu de `ship.hull` (posé à
      startRun seulement). LA SONDE `__x16d` expose `takes` (id:n) — le
      diagnostic se lit sans re-brancher. `checkEvolutions` : RIEN À
      CORROGER (AUTO_EVO est la table MORTE de X16d — vide, sans comparaison
      de vaisseau). Repro headless : tools/s3c-*.cjs (draft+forge,
      __draftOne ×3, __giveCard ×3, banc auto). GAME_VERSION 0.44.5
      (constants.js · package.json). ✅
- **PHASE S3b** — v0.44.4 : « CORRECTIF — L'ÉCRAN DE CARTE PLANTE À 1 VIE »
      — `rollScreen` (main.js) : à 1 vie ou moins, le test « SOIN déjà offert »
      (`rows.some((r) => r.card.id === 'soin')`) plantait en TypeError dès
      qu'une des lignes était un MODULE (les lignes module n'ont pas de `.card`)
      : `r.card?.id` protège le test, et la substitution de SOIN vise désormais
      une **ligne carte** (la dernière ; à défaut — que des modules à l'écran —
      la dernière ligne quelle qu'elle soit, sans casser l'affichage : les
      lignes sont déjà mélangées, aucun ordre garanti à perdre). Au passage, la
      promotion `c → r` du COFFRE DU BOSS ne touche plus que les lignes carte
      (une ligne module garde sa rareté propre). `renderDraft`, la prise de
      carte et le clavier testaient déjà `p.mod` avant tout accès `.card` —
      rien d'autre à protéger. GAME_VERSION 0.44.4 (constants.js · package.json).
      Vérifications : `node --check` ✓ ; pas de banc (Claude les fait). ✅
- **PHASE S3** — v0.44.3 : « LES ÉVOLUTIONS DEVIENNENT LE SOMMET D'UNE CARTE »
      — le système à part EST MORT : **plus de ligne « ÉVOLUTION » à choisir**
      (ni forge, ni draft — `evoOffer`, sa row dorée et son pictogramme sont
      supprimés) — l'évolution SE DÉCLENCHE TOUT SEULE quand le joueur prend
      sa carte d'origine **pour la 3ᵉ fois** avec le vaisseau qui la porte
      (`cardTakes` + `noteCardTake`, main.js — le draft ET la forge comptent
      comme des prises). À l'écran : l'ANNONCE « ÉVOLUTION : <NOM> » (style
      `announce`, comme DUO ACTIVÉ) + la mise en scène X16i déjà prête
      (toast EN GRAND, flashs dorés, étincelles, son LOURD). **UNE SEULE
      évolution par run** — la première atteinte ; prendre ensuite l'AUTRE
      carte d'origine 3 fois ne la remplace PAS (garde `takeEvolution`, simple).
      SUR l'écran de choix, les cartes d'origine mènent à une évolution
      disponible portent la mention **« → évolue en <NOM> »** (`.pick-evo`,
      doré, sous le texte — `evoHint`). MORT : `evoOffer` et toute sa chaîne ;
      GARDÉ : EVO_GAIN (dps.js) tel quel pour l'équilibrage, le renfort +15 %
      des cartes d'origine (evoRenfort), la démo du titre (évolutions listées
      en info-bulle — inchangée), le banc `&evo=` (force l'évolution en
      silence). Sauvegardes : rien de persistant ne changeait — RIEN à
      convertir, une ancienne sauvegarde se charge sans erreur. Le banc reste
      AUTOMATIQUE (`openDraft` prend la 1ʳᵉ ligne seul — jamais de blocage).
      Vérifications : `node --check` ✓ ; pas de banc, pas de capture (Claude
      les fait). GAME_VERSION 0.44.3 (constants.js · package.json) — le nº
      0.43.2 était RÉSERVÉ à S3 mais la file (E1…P1) l'a livré : S3 prend le
      prochain libre, comme S2. ✅
- **PHASE P1** — v0.44.2 : « VAGUES HAUTES : recharge d'ultime, dégâts qui se
      sentent, vagues qui ne se chevauchent plus » — retour joueur (partie
      jusqu'à la vague 32) : « certaines vagues arrivaient alors que la
      précédente n'était pas totalement clean » + « j'aimerais des boosts qui
      réduisent le temps de recharge des ultis » + « soit un moyen d'augmenter
      mes dégâts, soit une nouvelle mécanique ». **① RÉGULATEUR ADOUCI** (le
      joueur doit SENTIR ses gains) — `UF_TTK_TARGET` 5 → **4 s** ; la montée
      ne compense plus que **LA MOITIÉ de l'écart** : `clamp(√ratio ; 0,8 ;
      1,15)` quand la médiane est sous la cible (la borne haute mesurée ×1,35
      EST MORTE), la descente garde `clamp(ratio ; 0,75 ; 1)` ; **PLAFOND PAR
      VAGUE** `REGUL.k ≤ 1 + 0,12 × (vague − 1)` : avant, tout gain de dégâts
      du joueur était rattrapé en 2-3 vagues par la vie des ennemis (aucun
      plafond) — il ne sentait JAMAIS sa progression. Plancher 1 intact (la
      table fixe reste le plancher). INTERDIT DU BRIEF respecté : rien n'est
      réglé pour le bot des bancs. **② TROPHÉES DE BOSS** (progression qui se
      sent) — chaque boss tué : **+10 % de dégâts** pour le RESTE de la
      partie, CUMULABLE (`TROPHY`/`trophyMul`, dps.js — `Enemy.hit`,
      `Boss.hit` et `pieceHit` mordent dedans) ; label **« Trophée +10 % »**
      affiché à sa mort (`spawnPickLabel`). Le bonus **n'entre PAS dans la
      mesure qui fixe la vie des ennemis** : `pvDpsMeasure` divise par
      `trophyMul()` — même traitement qu'EVO_GAIN (la compensation vit dans la
      mesure), en exclusion PLAINE (÷T, pas ÷√T) : les vagues hautes ne
      rattrapent plus le trophée. Remis à 0 par `resetDmgRing`. **③ TROIS
      CARTES DE RECHARGE D'ULTIME** (pool COMMUN, tous vaisseaux — cards.js ;
      les raretés du brief sont les trois niveaux `lvls`, la rareté offerte se
      tirant au sort comme partout) : **RECHARGE** (commune — hex) la jauge
      d'ultime se remplit **+12 / +20 / +30 %** plus vite (`cardStats.ulF`, lu
      au remplissage hors plafond atelier) · **SURVOLTAGE** (rare — spi) chaque
      élite ou pièce de boss détruite verse **5 / 8 / 12 %** (`cardStats.surP`,
      lu au kill d'élite et dans la boucle `killPend` des pièces) · **RAPPEL**
      (épique — car) fin d'ultime : **20 / 30 / 40 %** de chance que la jauge
      reparte à **50 %** (`cardStats.rapC`, tiré à la sortie `raidOn = false`).
      Même format que les autres cartes, textes ≤ 14 mots, BADGES dédiés
      (jauge+flèche · foudre · arc de retour). **④ VAGUES QUI SE CHEVAUCHENT —
      LA CAUSE** : la porte de fin de vague comptait `vivants + salveLeft +
      renforts`, mais **le saut hyperespace (`_hyperJump`) PRÊTE jusqu'à 10
      ennemis aux files et les FAIT NAÎTRE `JUMP.dur` (1 s) plus tard depuis
      `jumpQ`** — invisibles pour la porte, ils naissaient DANS la vague
      suivante (le cooldown post-nettoyage = 1 s ≈ `JUMP.dur` : la course se
      jouait à chaque fois ; la sonde `sch` portait leurs restants > 0). Idem
      **la STATION** (`colossePend`, 6 s) : le champ se vidait avant son
      largage → elle tombait au milieu de la vague SUIVANTE. Correctif : LES
      DEUX PORTES (la branche `cleared` d'enemies.js ET le gate du souffle de
      main.js — « le même seuil qu'enemies.js ») comptent maintenant les
      naissances en attente (`jumpQ` : actes `{ type }`) + `colossePend` — la
      vague suivante ne démarre QUE quand il ne reste **personne à naître**. Le
      chien de garde X27b (ramener/tuer — il ne fait pas naître), le mode farm
      (`living === 0`, relances non journalisées — X23b-BIS) et les vagues à
      modificateur sont INTACTS ; les mines (CHAMP DE MINES, fuse 7 s) ne sont
      pas des ennemis : elles ne tiennent pas la vague. **⑤ ÉCRAN-TITRE** (vu
      par Claude après B1) — avec les textes agrandis l'écran ne tenait plus en
      1024 × 768 (titre rogné en haut, JOUER sous le bord) : il tient **SANS
      défilement** — aperçus de vaisseau **60 → 44 px** (`.ship-card canvas`
      height-driven, `width:auto` garde le ratio 128 × 176), cartes et grille
      resserrées (gap 9 → 6, paddings), rangée **JOUER / CHANTIER NAVAL /
      CODEX collée en bas du panneau** (`#menu-btns` absolute bottom + place
      réservée par `padding-bottom`). Les tailles de texte de B1 RESTENT.
      **⑥ SONDE** — `__probe` gagne **`tro`** (nombre de trophées) et **`rk`**
      (`REGUL.k` arrondi). Vérifications : `node --check` ✓ ; pas de banc, pas
      de capture (Claude les fait). GAME_VERSION 0.44.2 (constants.js ·
      package.json). ✅
- **PHASE B1** — v0.44.1 : « CHOISIR SON VAISSEAU SANS ERREUR + TEXTES PLUS
      GROS » — retour joueur : « je ne peux pas choisir les vaisseaux sur l'écran
      d'accueil » + « j'aimerais que tous les textes soient plus gros ».
      **① L'ACHAT SÉLECTIONNE** — `pickPickerCard` appelait `buildShipPicker`
      puis repartait SANS `selectShip` : payer un vaisseau le déverrouillait
      mais le joueur devaient recliquer. Désormais : achat → re-rendu →
      `selectShip(id)` + flash doré `.ship-card.bought` (l'achat SE VOIT).
      **② LE REFUS S'EXPLIQUE** — pas assez de ◆ : le frisson `.deny` reste,
      et « Il te manque N ◆ pour <NOM> » s'affiche 2 s sous la grille
      (`.pick-lack` ; `pickLack`). Le prix d'une carte verrouillée passe à
      18 px (`.ship-price`). **③ LE SOLDE DE ◆** — en haut de l'écran-titre
      (`.pick-balance`, 21 px) : rendu par `buildShipPicker`, RAFRAÎCHI à
      chaque retour au titre par `showMenu` (retour de run compris) ; le
      doublon dans `overlaySub` est mort. **④ RIEN SOUS 15 PX sur l'écran-
      titre** — nom ≥ 20 px, trait ≥ 16 px, geste/évolutions/ultime/aide ≥ 15
      px ; pour que la carte tienne : LE GESTE et LES ÉVOLUTIONS passent dans
      une INFOBULLE (`.ship-tip` : au survol ; second appui sur mobile via
      `.tip-on`, bascule dans `pickPickerCard`) — la carte ne garde que NOM ·
      TRAIT · ULTIME. **⑤ Vérifié par lecture du code** : flèches ← → (`cycleShip`)
      et clic sur un vaisseau possédé appellent bien `selectShip` (anneau doré
      + bip). `#overlay` gagne `overflow-y: auto` — les textes gros défilent
      plutôt que de rogner. Vérifications : `node --check` ✓ ; pas de banc,
      pas de capture (Claude les fait). GAME_VERSION 0.44.1 (constants.js ·
      package.json). ✅
- **PHASE S2b** — v0.43.8 : « LE JEU DÉMARRE ENCORE » — CORRECTIF URGENT après
      les tests de Claude sur la v0.43.7 : au chargement, `pageerror: elMo is
      not defined` et l'écran-titre restait figé. Cause : `resetDmgRing()` (dps.js)
      écrivait encore `elMo = 1;` — la variable est morte avec l'ÉLAN en S2, et
      dans un module (mode strict) l'affectation à une variable non déclarée
      lance une `ReferenceError` dès le premier reset de partie. La ligne est
      SUPPRIMÉE (aucun autre usage d'`elMo`/`setElMo`/`elLvl`/`surCd…` ne restait
      dans `src/` — que des commentaires). Vérifié aussi : `#hud-el` / `#hud-sur`
      sont bien absents de index.html et du CSS (commentaires only, rien lu par le
      JS). BONUS : le rappel du bouton ULTIME naît avec un texte **VIDE** (main.js)
      au lieu de « Double-clic : ESCADRILLE » — il est posé par `ultiHudLabel`
      avec le nom de l'ultime du vaisseau au lancement de partie. Vérifications :
      `node --check` ✓ ; pas de banc, pas de capture (Claude les fait).
      GAME_VERSION 0.43.8 (constants.js · package.json). ✅
- **PHASE S2** — v0.43.7 : « LE POUVOIR SEUL : PLUS DE SURCHARGE NI D'ÉLAN » —
      le chantier de SIMPLIFICATION (le joueur se perd dans les bonus) : en jeu,
      LE POUVOIR = **LE DOUBLE CLIC** — et il ne déclenche PLUS QUE L'ULTIME du
      vaisseau (ESCADRILLE · RAYON · ORBE GÉANTE… — table ULTIMES). **MORTES** :
      la SURCHARGE X21 (jauge de frôlement, onde qui efface les tirs — plus de
      `trySurcharge`, ni jauge HUD, ni remplissage au frôlement/absorption ;
      `SHIELD_HOOK` reste NULL) et l'ÉLAN X21 (cinq crans d'esquive +50 % — plus
      de `elMul`/`gainElan`/`loseElan`/`elTick`, ni chevrons HUD ; `ship.dmgAct`
      reste à 1 et la compensation d'élan de `pvDpsMeasure` (dps.js) devient
      NEUTRE : **les PV des ennemis ne bougent pas** de cette suppression). Le
      double clic (`dblAll`), la touche E et le bouton rond appellent l'ultime ;
      **LE BOT DES BANC L'APPELE CHAQUE FOIS QUE LA JAUGE EST PLEINE — TOUS les
      bancs** (l'appel sortait du bloc `&aim`, là où la surcharge auto vivait).
      **BUG CORRIGÉ** : le rappel « Double-clic : … » porte LE NOM DE L'ULTIME DU
      VAISSEAU COURANT (`ultiHudLabel` — il disait « ESCADRILLE » pour un
      Ricochet dont l'ultime est ORBE GÉANTE). Les sondes `el`/`sr`/`swv`/`sc`,
      `window.__sur` et les lignes « X21 ÉLAN/SURCHARGES » de fullrun sont
      MORTES ; les sauvegardes ne portaient ni l'un ni l'autre (rien à convertir).
      Vérifications : `node --check` ✓ ; pas de banc, pas de capture (Claude les
      fait). GAME_VERSION 0.43.7 (constants.js · package.json) — le nº 0.43.1
      était RÉSERVÉ à S2 mais S1b l'a pris (puis E1…C1 : la file a livré jusqu'à
      0.43.6) ; S2 prend le prochain libre, comme L1 l'avait fait. ✅
- **PHASE C1** — v0.43.6 : « QUATRE CARTES DE PLUS PAR VAISSEAU » — retour
      joueur : « J'aimerais avoir des boosts dédiés au vaisseau que j'utilise
      dans la run courante ». Chaque vaisseau passait de 2 à **6 CARTES
      EXCLUSIVES** (24 au total — cards.js) : LA FLÈCHE **VOLÉE** (1 salve sur
      10/7/5 part en éventail de trois, au poids des côtés) · **ESCADRILLE
      ÉLARGIE** (l'ultime ajoute +1/+2/+3 ailiers — les slots héros non possédés
      se lèvent, plafond des 5 rangs — et son budget monte de 15 % par ailier) ·
      **SANG-FROID** (relâcher le tir garde le surrégime 0,5-1,5 s) · **POINTE
      DE DIAMANT** (au plafond du surrégime, les tirs percent +1/2/3 ennemis) ;
      LE TRAQUEUR **SALVE DOUBLE** (+1-3 missiles par salve) · **RAYON
      CONCENTRÉ** (colonne +15-50 %, morsure +0,5-1,5 s) · **MARQUE PROFONDE**
      (la cible marquée prend ×2,3-×3 au lieu de ×2) · **CHASSEUR** (la marque
      saute sur la plus proche, 1-3 sauts) ; LE RICOCHET **BILLES JUMELLES**
      (1 salve sur 4/3/2 part en deux) · **FLIPPER** (rattrapages +3-5 s et
      +15-25 %) · **CONTRE PARFAIT** (parade réussie → éventail de 3/5/8
      billes) · **BORD AIMANTÉ** (+10-30 % par rebond de bord, max 3) ; LE
      BÉLIER **PISTONS RAPIDES** (charge armée en 0,8-0,5 s, recharge
      1,6-1 s) · **NOVA ÉLARGIE** (+80-240 px ; au niveau 3 un TROISIÈME front)
      · **TRAÎNÉE ARDENTE** (la charge laisse un feu de 1-2 s qui mord au pas
      de l'aura) · **COQUE RENVOYEUSE** (l'aura renvoie une orbe, 1 toutes les
      6/4/2,5 s) ; LE PORTE-ESSAIM **NUÉE DENSE** (+4/8/12 drones à l'ultime —
      les pools passent à 28) · **ESSAIM RAPIDE** (+15-45 % vitesse ET cadence)
      · **FRAPPE GROUPÉE** (drones sur la même cible : +10 % chacun, plafond
      ×1,5-2,2) · **DRONES RELAIS** (ponte réglée à 1,2/0,9/0,6 s) ; LE
      DÉMOLISSEUR **SUPERBOMBE** (onde +60-180 px et 1-3 répliques) ·
      **CHARGEUR** (5+N obus en vol avant la détonation groupée) · **RÉACTION
      EN CHAÎNE** (les tués de la détonation explosent à leur tour — 30-60 %,
      UNE génération) · **OBUS GRAVITIQUES** (attirent les ennemis à 40-80 px).
      **TIRAGE** : `rollDraft` promet UNE carte du vaisseau piloté dans ~1 écran
      sur 3 (tant qu'il en reste à monter) — les autres vaisseaux ne sont jamais
      proposés. Toute valeur neuve vit dans G.stats (ou `mfx` pour les canons —
      l'équivalent existant), LUE là où l'effet se produit ; les visuels
      réutilisent étincelles/ondes/flashs (« canvas run +0 »). Hook du banc :
      `window.__giveCard(id, niveau)` (existait déjà). Vérifications :
      `node --check` ✓ sur les 4 fichiers touchés ; pas de banc, pas de capture.
      GAME_VERSION 0.43.6 (constants.js · package.json). ✅
- **PHASE L1** — v0.43.4 : « LE LOOT DES VAGUES : LES ARMES DEVIENNENT DES CARTES » —
      le choix du joueur pour le loot : « A — armes en cartes ». Les 6 **MODULES
      D'ARMES ne tombent plus** en capsule : ils sont devenus des **CARTES du pool
      « CHOISIS UNE CARTE »** (« TRIPLE », « RAPIDE », « PERCE », « MISSILE »,
      « PRISME », « GEL » — COMMUNES). Prendre la carte = **+1 niveau du module,
      PERMANENT** (plafond DATA-DRIVEN : `MODULES[id].max` — TRIPLE 3 · RAPIDE 7 ·
      les quatre autres 5) ; le texte de la carte dit ce que fait le **PROCHAIN**
      niveau (`MOD_CARD_TEXT`, modules.js — les valeurs LUES dans ses tables, plus
      aucun « 20 s ») ; un module AU MAX QUITTE le pool tout seul. Poids du tirage
      `P_MOD_ROW = 1 − ∛½` par ligne : **un module apparaît dans ~1 écran sur 2 en
      début de partie** (P(≥ 1) = 50 %), jamais deux à l'écran ; badge = LE glyphe
      de la capsule (`drawTypeGlyph`/`drawModBadge` — jamais recopié). DANS LES
      VAGUES il ne tombe plus que **l'OR** (inchangé) et, RAREMENT, les trois bonus
      IMMÉDIATS **BOMBE · +1 VIE · BOUCLIER** (poids actuels 3/2/16) — `LOOT_CURVE`
      recalée ≈ **½ capsule par vague** (« 1 capsule toutes les 2 vagues », plafond
      dur conservé) ; la promesse de la vague 1 survit (première capsule garantie
      après 6 kills). **MIROIR** (la carte existe déjà dans le pool) et **FANTÔME**
      ne tombent plus. Toutes les capsules **VIENNENT TOUTES SEULES** : 0,4 s après
      leur apparition elles filent vers le vaisseau (accélération douce 2400 px/s²,
      plafond ~600 px/s) et se ramassent AU CONTACT — le joueur n'a plus à aller
      les chercher sous le feu. **LE COFFRE DU BOSS** ouvre l'écran de choix avec 3
      cartes de **RARETÉ RARE MINIMUM** (la « ligne module » X23 et
      `bestCrystalTarget` sont MORTES ; le coffre légendaire de la première victoire
      garde SON titre). Textes de ramassage mis à jour (CAP_TEXT sans modules, plus
      aucun « 20 s »). Au banc : les cartes de module se prennent comme les autres
      (première ligne — hasard du tirage) ; `&build=max` donne toujours les modules
      AU MAX (posé au lancement — inchangé). Vérifications : `node --check` ✓ ; pas
      de banc, pas de capture (Claude les fait). GAME_VERSION 0.43.4 (constants.js ·
      package.json) — le nº 0.43.4 était RÉSERVÉ à L1 ; M1 (passé avant) avait pris
      le 0.43.5. ✅
- **PHASE M1** — v0.43.5 : « TURBO, LE NOUVEAU THÈME DES VAGUES » — retours
      joueur : « Le thème principal ne va pas avec le type de jeu » puis « je veux
      des musiques plus rock ». Le game designer a composé TURBO (hard rock, mi
      mineur, 150 BPM — sons-claude/theme4.js) et le joueur l'a choisi. **PORTÉ
      TEL QUEL** dans src/music-gtr.js : `riff()`/`beatRock()` + le morceau
      `turbo` (bpm 150, bars 16 — setup/bar ; les gains d'ampli 4/4/5/5 sont
      ceux du fichier source = MÊME VOLUME PERÇU que l'ancien héroïque). TURBO
      **remplace HÉROÏQUE et HÉROÏQUE2** partout où le morceau des vagues est
      choisi (secteurs, intensité « hot », reprise après un boss) ; boss, calme
      et final ne changent pas. Les transitions existantes (roulement vague →
      boss, accord de victoire, fondu calme → vague) sont GARDÉES : elles
      s'appliquent maintenant à TURBO (démo `transitions` recalée à 150 BPM).
      Son intro (mesures 0-1, riff seul) ne joue qu'au **premier lancement
      d'une partie** et **après un calme** ; sinon la vague reprend à la mesure 2
      (`skipIntro` sur les reprises d'après boss). Cache de cordes : les notes
      de TURBO sont pré-calculées (`seedKeys`), aucun calcul pendant le jeu. Le
      rendu hors-ligne `renderMusicSlice('wave')` rend TURBO. Vérifications :
      `node --check` ✓ ; pas de banc, pas de capture (Claude les fait).
      GAME_VERSION 0.43.5 (constants.js · package.json). ✅
- **PHASE SON1** — v0.43.3 : « LES MUSIQUES QUI SE CHEVAUCHENT » — retour joueur :
      « Il y a parfois des problèmes de son : les musiques se chevauchent. »
      **LES CAUSES TROUVÉES** : ① `musicBoss(true)` appelé DEUX FOIS par la vague
      d'arche du boss (swarm.onWave + l'annonce `__musicAnnounce`) : le morceau
      était halté et RELANCÉ pendant qu'il sonnait ; ② après `endBoss`, la vague
      suivante passait `musicSector` alors que `victoryAt` pendait encore → un
      DEUXIÈME morceau démarrait par-dessus l'accord de LA MAJEUR ; ③ les fondus
      `bascule` (1,8 s SORTANTS sans fondu d'entrée) et les transitions à fill
      (`haltWithFill`, queue de cordes laissée sonner 4,2 s) faisaient entendre
      deux morceaux EN MÊME TEMPS ; ④ titre/pause/game over/saut quantique
      relançaient un morceau sans couper le précédent. **LA RÈGLE UNIQUE** :
      `enterPiece()` est LE seul chemin d'entrée d'un morceau — fondu SORTANT de
      0,6 s du précédent (ses notes planifiées après ce fondu sont annulées :
      halt + pend null + coup propre), PUIS l'entrant sur sa mesure 0 ; une
      transition en cours (victoire) est annulée par tout nouveau changement ;
      redemander le MÊME morceau → dédup (rien ne repart). Les MORCEAUX sont
      INTACTES (le game designer refera le thème principal). Sonde de contrôle :
      `window.__musicState()` = { actif, enFondu: [clés], notesPlanifiées }.
      Vérifications : `node --check` ✓ ; pas de banc, pas de capture (Claude les
      fait). GAME_VERSION 0.43.3 (constants.js · package.json). ✅
- **PHASE E1** — v0.43.2 : « L'ESCADRILLE DE LA FLÈCHE TIRE VRAIMENT » — retour
      joueur : « les vaisseaux apparaissent et détruisent la map sans rien » —
      les morsures (raidCool / RAID_BITE_T) infligeaient des dégâts SANS AUCUN
      tir visible. **CHACUN DES AILIERS EN VOL TIRE** des projectiles VISIBLES
      depuis son nez : 2 tirs FINS côte à côte (couleur AILER_COLORS, cadence
      8 tirs/s par ailier, 900 px/s vers le HAUT), SANS REBOND (même Ricochet)
      — ils traversent l'écran jusqu'en haut. Les dégâts PASSENT PAR CES TIRS :
      un tir qui touche un ennemi non-boss le TUER (règle 1 reste) ; une grosse
      cible (boss · station) reçoit SA part du budget FIGÉ au lancement
      (`raidShotPart` = pot ÷ tirs prévus, plafonnée sur le pot restant comme
      aujourd'hui) ; une petite étincelle de la couleur de l'ailier marque
      chaque touche. Les morsures invisibles sont MORTES (`raidCool`/`RAID_BITE_T`
      supprimés de main.js). Pool de projectiles PRÉALLOUÉ (96 slots —
      « canvas run +0 », aucun objet créé par image, queue de vol terminée hors
      passage) ; `__ultiStat` garde degats/appels et gagne **tirs** (nombre de
      tirs d'escadrille touchant). Vérifications : `node --check` ✓ ; pas de
      banc, pas de capture (Claude les fait). GAME_VERSION 0.43.2
      (constants.js · package.json). ✅
- **PHASE S1b** — v0.43.1 : « LE SOUFFLE ENTRE LES VAGUES EST RESTAURÉ » — tests
      Claude de la v0.43.0 : l'écran « CHOISIS UNE CARTE » est beau et marche,
      MAIS chaque fin de vague cassait la frame (« frame cassée : ReferenceError:
      startBreath is not defined ») — `startBreath`/`endBreath` sont MORTES avec
      les portes de S1 alors qu'elles sont LE SOUFFLE entre deux vagues ; en banc
      (vagues 2 à 8) une seule carte avait été proposée (`chx` = 1) au lieu d'une
      par vague. **RESTAURÉES** dans `main.js` : `startBreath` (souffle ≈ 2 s
      ordinaire / 6 s POST-BOSS avec compte à rebours, drapeau `swarm.breath` qui
      fige la transition de vague — enemies.js, AIMANT TOTAL du butin `p.mag`,
      PRÉCUIT de la vague suivante payé dans le souffle via `erePrebake` — X16m)
      et `endBreath` (débloque enemies.js : bannière « VAGUE n » + entrée en
      bloc). Le flux : vague normale → souffle → « CHOISIS UNE CARTE » → vague
      suivante ; après un BOSS → souffle post-boss → le coffre aimanté ouvre SON
      draft (pas de carte) → vague suivante. Détection post-boss : vague %
      BOSS_EVERY ou % FINAL_WAVE, HORS FARM (un boss qui a fui ne paie pas de
      coffre). Vérifications : `node --check` ✓ ; pas de banc, pas de capture
      (Claude les fait). GAME_VERSION 0.43.1 (constants.js · package.json). ✅
- **PHASE S1** — v0.43.0 : « UN SEUL ÉCRAN DE CHOIX ENTRE LES VAGUES » — retour
      joueur : « le vrai jeu se perd dans les bonus (15 systèmes, 5 monnaies) ».
      Le chantier de SIMPLIFICATION fait SON premier écran : après CHAQUE vague
      normale, UN seul écran « **CHOISIS UNE CARTE** » — 3 cartes tirées du pool
      de `cards.js` (raretés comme aujourd'hui), UNE prise par vague. **MORTS** :
      les PORTES X5a (patron/amélioration/module/éclats/défi), la BOUTIQUE X5b,
      les éclats ✦ (la monnaie de porte), la porte défi, les améliorations
      AUTOMATIQUES (`AUTO_UPG_EVERY`), le draft bonus du départ
      (`EARLY_DRAFT_WAVES`) et le cycle carte/forge/butin X16a2. **Leur puissance
      compensée** : la rareté monte — +1 cran de chance d'ÉPIQUE toutes les 5
      vagues (`rollRarity(luck)`, pris sur la commune, plafond +20). **Les dons
      utiles d'UPGRADES deviennent des CARTES COMMUNES** (même effet, texte ≤ 10
      mots) : SOIN (ex-'vie', +1 vie — **garanti dans les 3 cartes à ≤ 1 vie**),
      TRANCHEE, PROPULSION, AIMANT, PROXIMITÉ (ex-RÉSONANCE) et BUTIN (le don
      MAGASIN du hangar redescendu en run) ; les doublons (CADENCE, PUISSANCE)
      sortent — la table UPGRADES meurt (SEUL le HANGAR survit, inchangé : les
      PACTES se choisissent toujours AVANT la partie). `recardAll` recarde
      PROPULSION/AIMANT/TRANCHEE depuis la BASE (`cardBase` élargi). Le coffre du
      boss (duos/légendaire/cristalliser) est INCHANGÉ ; au banc, l'écran se
      choisit SEUL (première carte) — il ne bloque jamais. `__probe` : **`chx`**
      = nombre de choix faits dans la partie (remplace `dg`). Sauvegardes :
      l'ancien localStorage se charge sans erreur (✦, portes et Shop n'étaient
      pas mémorisés ; le codex ignore les ids inconnus comme d'habitude).
      Vérifications : `node --check` sur chaque fichier modifié ✓ ; JSON ✓ ; pas
      de banc, pas de capture (Claude les fait). GAME_VERSION 0.43.0
      (constants.js · package.json). ✅
- **PHASE X26c** — v0.42.1 : « PIÈCES DE BOSS : TEXTES QUI RESTENT + VISUEL DANS LA DA » — retour joueur :
      « Les textes BOUCLIER DÉTRUIT / CANON DÉTRUIT restent sur l'écran… et ils
      ressortent par rapport aux graphismes. » **① LE BUG** : l'horloge des
      textes était `benchT` — qui N'AVANCE QU'EN BANC ; hors banc elle restait
      GELÉE, l'âge ne se décomptait jamais → le texte vivait pour toujours.
      Désormais `tickBossPops(dt)` (même horloge TEMPS RÉEL que les étiquettes) :
      le texte monte de 24 px en 1,2 s en s'estompant, PUIS le slot se vide ;
      pool ramenée de 8 à **2** (au plus deux textes à l'écran).
      **② LE STYLE** : plus de `bold 12px monospace` criard — la police des
      dégâts (`700 13px ui-monospace`), contour + légère ombre sombre à l'école
      des étiquettes, couleur du type ADoucie (mélangée au bleu acier — plus de
      blanc pur ni de néon plein). Les 4 textes sont CUITs au prewarm
      (`piecePopArt`) : le combat ne fait qu'un blit (« canvas run + 0 »).
      **③ LES SPRITES** : les pièces rendues en 3D par le game designer
      (sprites-claude — même métal, mêmes détails, accent coloré par type) sont
      copiées dans `assets/vaisseaux/` et chargée par **eres.js EXACTEMENT comme
      les ennemis** (même pool cuit, mêmes étapes 2.00→4.00 selon la d de la
      vague, même fondu holo→réel + liseré/ombre dans la couleur du type) —
      52 px de diamètre à l'écran. Ère néon (d < 2) : art simple cuit dans LE
      style néon des ennemis (trait 2 px, halo E_BLUR) — canon = rond + deux
      fûts, bouclier = hexagone + anneau, réacteur = capsule + tuyère,
      invocateur = hexagone + trois baies. Les PICTOGRAMMES X26b (anneau épais +
      symbole blanc) SONT SUPPRIMÉS. Mini-barre de vie : 3 × 36 px, sans contour
      blanc, couleur du type à 70 %, visible APRÈS le premier coup reçu.
      Vérifications : `node --check` ✓ ; pas de banc, pas de capture.
      GAME_VERSION 0.42.1 (constants.js · package.json). ✅
- **PHASE X28** — v0.42.0 : « LE RICOCHET — TOUT REBONDIT + L'ORBE-FLIPPER » — retour joueur :
      « J'aimerais que TOUS les projectiles fassent des ricochets… si mon vaisseau
      touche [l'orbe], elle rebondit dessus et ça augmente sa durée sur le terrain. »
      **A — TOUT REBONDIT** : `stampRicochet` (main.js) donne à CHAQUE tir du
      joueur sous LE RICOCHET le budget des billes — `mfx.bounceN` + bonus PERCE,
      bords (b.wb) ET ennemi en ennemi (b.rich), morsure PRISME (b.prw) : missiles
      guidés, spirales de cartes, plombs de drones, mini de BILLE ÉCHO compris
      (les billes, déjà réglées par player.js, ne sont pas ré-étampillées).
      Exceptions conservées : rayons/lasers continus, auras, explosions de zone.
      Trait mis à jour : « Tous tes tirs rebondissent sur les bords et les ennemis. »
      **B — L'ORBE-FLIPPER** : le bord BAS n'est plus un mur (l'orbe qui en sort
      met fin à l'ultime) ; le VAISSEAU est une RAQUETTE — cercle × boîte (halfW /
      halfH), l'angle du rebond dépend du point d'impact (centre = vertical, bord =
      60°), AUCUN dégât pour le vaisseau. Chaque rattrapage : +2 s de vie
      (`ultiDur` dynamique, plafond 25 s), +10 % de dégâts sur la suite (plafond
      +100 %), flash + son ; PARADE active → rattrapage PARFAIT (vitesse ×1,3 —
      garde-fou : vitesse de vol ramenée à ~520 px/s, +25 %, flash doré). Contre
      un boss : +25 % du pot initial au budget par rattrapage (plafond ×3). Le
      morsier se verse ÉTALE sur la vie COURANTE ; `__ultiStat` ajoute
      `rattrapages`. Bot des bancs : il se place sous l'orbe géante qui descend.
      Vérifications : `node --check` ✓ ; pas de banc, pas de capture.
      GAME_VERSION 0.42.0 (constants.js · package.json). ✅
- **PHASE X27b** — v0.41.1 : « ANTI-BLOCAGE DE VAGUE » — retour joueur :
      « Avec le Traqueur j'arrive vague 11 mais plus aucun ennemi ne pop et je
      reste comme ça de manière infinie » — la vague suivante attend un écran
      VIDÉ, et un ennemi coincé (centre HORS DE L'AIRE, entrée sans fin, ou
      INTANGIBLE) la tenait en otage. **LE CHIEN DE GARDE** (main.js — update)
      tourne dès que la vague est ENTIÈREMENT apparue (plus rien à faire naître)
      et qu'AUCUN BOSS ne vit : horloge « sans mort » (remise à zéro À CHAQUE
      kill) ; **15 s** → tout ennemi hors de l'aire ou en entrée depuis plus de
      10 s est REPLACÉ dans l'aire (x borné à [40, W − 40], y = 120) et RENDU
      TIRABLE ; **25 s** → tous les non-boss restants MEURENT (explosion
      normale, or compris). Chaque intervention : `console.warn("anti-blocage", …)`
      + `window.__stuckLog` (la vraie cause s'y lit) ; sonde `__probe stk2`.
      Le compteur de fin de vague (main.js ET enemies.js) ne compte plus que des
      ennemis VIVANTS — plus d'entrée morte oubliée dans le tableau.
      Vérifications : `node --check` sur main.js / enemies.js / constants.js ✓ ;
      pas de banc, pas de capture. GAME_VERSION 0.41.1 (constants.js · package.json). ✅
- **PHASE X27** — v0.41.0 : « VARIANTES DE BOSS PAR ÉTAGE — DES TRAITS DE
      COMPORTEMENT » — retour joueur : « les boss qui reviennent aux étages
      suivants se jouent pareil ». Chaque boss tire au SPAWN des traits selon
      son étage : **0 à l'étage 1 · 1 à l'étage 2 · 2 différents dès l'étage
      3** (l'Architecte suit la même règle). **CINQ TRAITS** :
      **ESCORTE** (4 escorteurs en orbite — rayon 95 px, un tour / 6 s — qui
      AVALENT les tirs du joueur ; vie = 1,5 % de la vie MAX du boss, retour
      8 s après leur chute ; les tuer ne retire RIEN au boss) ·
      **TÉLÉPORTEUR** (toutes les 9 s, JAMAIS pendant une ouverture : un
      fantôme translucide montre la destination 0,7 s avant, puis le boss y
      saute — flash ; les pièces suivent) · **MIROIR** (hors ouverture, 1 tir
      du joueur sur 6 qui touche le CŒUR repart en bille violette LENTE —
      180 px/s, dégât d'un tir ennemi normal, plafond 6 à l'écran) ·
      **FURIE** (+20 % de cadence PAR pièce détruite, cumulable — la teinte
      rouge CROÎT à chaque pièce) · **GRAVITÉ** (toutes les 14 s, 3 s
      d'aspiration à 60 px/s annoncées 0,8 s avant par des anneaux qui se
      resserrent — le vaisseau RÉSISTE en se déplaçant). JAMAIS de SCISSION :
      le joueur déteste les boss en double. Les anciens affixes de boss
      (`_giveBossAffix`) sont **MORTS** — remplacés par les traits (les
      affixes des ennemis normaux ne changent pas). **LISIBILITÉ** : le nom
      porte ses traits dans la bannière d'entrée ET la barre de vie (« LA
      CHIMÈRE · TÉLÉPORTEUSE · MIROIR », accordé au féminin via `fem` dans
      BOSS_TYPES) + une icône CUITe par trait à droite de la piste. **BANC** :
      `&btrait=ESCORTE,MIROIR` force les traits sur tout boss ; sonde
      `__probe btr/bes/bmr` (traits · escorteurs vivants · billes miroir) ;
      `__bossLog` journalise les traits. « Canvas run + 0 » : escorteur,
      fantôme (coque cuite), anneaux (traits nus) et icônes CUITs au prewarm ;
      slots bEsc préalloués, billes recyclées du POOL de projectiles.
      Vérifications : `node --check` sur boss.js / main.js / enemies.js /
      projectiles.js ✓ ; pas de banc, pas de capture. GAME_VERSION 0.41.0
      (constants.js · package.json). ✅
- **PHASE X26b** — v0.40.1 : « FINITIONS DES BOSS VIVANTS » — tests Claude de
      la v0.40.0 (Monolithe, vague 5, partie depuis la vague 3) : le combat
      MARCHE (annonce + ouverture, 4 ouvertures, 66 % des dégâts pendant les
      ouvertures, mort en 80 s, 0 erreur) mais DEUX défauts. ① **LE NOMBRE DE
      PIÈCES TENAIT PAS SA PROMESSE** : `deployPieces` calculait n = étage —
      **UNE SEULE pièce (un CANON) à l'étage 1** (`__bossLog pieces "1/1"`,
      `__probe bpc "C1B0R0I0"`) alors que la table promet **2 à l'étage 1,
      3 au 2, 4 dès le 3** → `n = min(4, étage + 1)` ; chaque boss porte AU
      MOINS un CANON et un BOUCLIER (l'ordre `PIECE_MIX` place C puis B en tête
      — dorénavant VRAI à tous les étages). ② **LES PIÈCES ÉTAIENT ILLISIBLES**
      (petit disque au bord de la coque) — nouveau `pieceArtOf` : **rayon
      22 px**, anneau épais de la couleur du type, SYMBOLE lisible au centre
      (CANON = deux traits · BOUCLIER = arc · RÉACTEUR = flamme · INVOCATEUR =
      trois points), **mini-barre de vie 40 px** au-dessus ; le nœud hexagonal
      du dessin fusionne dans l'art — UN SEUL blit par pièce (« canvas run +0 »
      tenu, CUIT au prewarm comme avant) ; `PIECE_R` (morsure) aligné à 22.
      Vérifications : `node --check` sur boss.js / main.js ✓ ; pas de banc,
      pas de capture. GAME_VERSION 0.40.1 (constants.js · package.json). ✅
- **PHASE X26** — v0.40.0 : « DES BOSS VIVANTS — PIÈCES À CASSER, FENÊTRES
      D'OUVERTURE, COMBATS PLUS COURTS » — retour joueur : « À partir du
      niveau 20, les boss sont juste de gros sacs de points de vie sans
      intérêt » (combat trop long, seul le DPS compte). **PARTIE A — combats
      plus courts, plus dangereux** : ① `BOSS_FIGHT_TARGET` **90 → 50 s**,
      régulateur symétrique recalé — la bande suit la cible (**40-65 s**, hors
      d'elle : bossK ×clamp(50/durée, 0,5, 2), plancher 0,3 · plafond 3,
      inchangés) ; ② **plafond absolu X25 : 120 → 75 s** de DPS joueur (garde
      `base × 75` ALSO ; le garde-fou du PIC DE RUN ×0,7 est GARDÉ) ; ③ chaque
      nouvelle phase **AJOUTE une attaque** (table `PHASE_LEARN` — un anneau
      lent d'accent ou des nuées, motifs Matriarcha réutilisés et adaptés) au
      lieu de seulement accélérer ; la dernière phase COUMINE c'est à présent
      **SOUS 15 %** de vie (`PHASE_AT [0.66, 0.33 → 0.66, 0.15]`, comme le
      dernier seuil de l'Architecte) — **RAGE : cadence ×1,4** (1,3 → 1,4) et
      la coque **PULSE DE ROUGE**. **PARTIE B — LES PIÈCES** : le système des
      générateurs X16n (`this.gens`/`gensOn`, absorption 0,25) **MUTE** — un
      seul système : `this.pieces`. **2 pièces à l'étage 1, 3 au 2, 4 à
      partir du 3** (ancres fixes `PIECE_OFF` étendue à 4), quatre types par
      modèle (`PIECE_MIX` — chaque boss porte AU MOINS un CANON et un
      BOUCLIER) : **CANON** (rouge — porte une attaque `CARRY`, sa chute
      l'éTEINT pour la fin du combat) · **BOUCLIER** (cyan — tant qu'un vit, le
      cœur ne prend que **40 %**, les 60 % restent convertis en or comme X16n)
      · **RÉACTEUR** (orange — balayage ×1,3 ; tombé : le boss RALENTIT et
      TREMBLE) · **INVOCATEUR** (violet — 3 petits ennemis / 12 s). Vie d'une
      pièce : **7 % de la vie MAX** ; ses dégâts **PLOMBENT dans la barre du
      boss** (`book()` factorisé — hit et pieceHit partagent paliers/barres/
      phases ; détruire toutes les pièces ≈ 7 % × n). Lisibilité : pictogramme
      CUIT au prewarm par type, mini-barre, flash au coup ; destruction =
      explosion moyenne + **3 % de l'or du boss** + texte « CANON DÉTRUIT »
      (pool préalloué, 8 slots). Les tirsvoyagent vers les pièces comme les
      générateurs (subHit) ; **l'ultime touche PIÈCES ET CŒUR** (`ultiHit`).
      **PARTIE C — LES FENÊTRES D'OUVERTURE** : le boss s'OUVRE toutes les
      **12 s (ph.1) / 10 s (ph.2) / 8 s** ensuite — premier cycle **6 s après
      l'arrivée** ; annonce **0,8 s** avant (halo blanc-or CUIT pulsé + son
      court réutilisé `ping`) ; ouverture **3 s** : cœur **×3** (ultimes
      compris, par-dessus le bouclier), le boss **NE TIRE PLUS** (fire/laser/
      salves/anneaux/attaques apprises se FIGENT), texte « OUVERT » au-dessus
      de sa coque. Le bot des bancs ne vise pas les ouvertures (l'ultime part
      dès la jauge pleine — déjà le cas, X23c). **Journal & hooks** :
      `__bossLog` += `{ pieces: détruites/total, ouvertures, partOuverture }` ;
      `__probe` += **bpc** (pièces vivantes par type — « C1B1R0I1 ») et **bop**
      (1 ouvert · 2 annonce · 0 muet) ; `gn`/`gs` lisent désormais les pièces.
      « Canvas run +0 » tenu : pictogrammes et halo CUITS au prewarm
      (`pieceArtOf`/`coreHaloArt`), tableaux préalloués. INTERDIT respecté :
      RIEN n'est réglé pour le bot (bien plus faible que le joueur).
      Vérifications : `node --check` sur boss.js / dps.js / main.js /
      constants.js ✓ ; pas de banc, pas de capture. GAME_VERSION 0.40.0
      (constants.js · package.json). ✅
- **PHASE X24c** — v0.39.2 : « FINITIONS ULTIMES + GARDE-FOU DU PLAFOND BOSS »
      (X25 : plafond absolu des boss) — vague 6 de Claude : Flèche 57 K ·
      Traqueur 74 K · Ricochet 30 K · Porte-Essaim 22 K · Démolisseur 5,7 K —
      mais **BÉLIER À 0** (zéro dégât !). ① **NOVA MORD SON FRONT** — X24b
      COLLECTAIT les ennemis traversés puis ne RULEAIT qu'à l'étape FINALE :
      les mordus de mid-course portaient déjà leur tag, la passe finale ne
      collectait plus que la bande du dernier tick (souvent vide) → zéro dégât.
      Le front mord DÉSORMAIS sa BANDE à chaque tick (tout ennemi dont la
      distance au centre est entre rayon − 40 et + 40) ; RAYON MAX **380 →
      520 px** (les ennemis sont souvent en haut de l'écran). ② **BOMBE SANS
      CIBLE SOURIS** — le vaisseau SUIT la souris : viser la souris faisait
      EXPLOSER la bombe sur le joueur. La cible est TOUJOURS le groupe LE PLUS
      DENSE (`ultiDensestTarget` : centre du cercle de 300 px contenant le plus
      d'ennemis vivants — BOSS · STATION comptent ×5), sinon 260 px au-dessus ;
      onde **300 → 340 px**. ③ **POT BOSS ×2** — l'ultime contre un boss verse
      désormais 2 × RAID_HIT_S × bossBaseDps() × héros ≈ **20 s de dégâts**
      (« les ultimes doivent faire BEAUCOUP »). ④ **GARDE-FOU DU PLAFOND (X25)**
      — un boss naissant avec une fenêtre VIDE mesurait ~1 DPS → 120 PV :
      `dps.js` garde un **PIC DE RUN** (plus haut bossDps() vu, mis à jour au
      tick, remis à 0 par resetDmgRing) ; le plafond absolu lit max(bossDps,
      realDps mesuré, **0,7 × picDeRun**) et ne s'applique QUE si ce DPS ≥ 5 %
      de bossBaseDps() — sinon maxHp est GARDÉ sans plafond, sauf au-delà de
      **base × 120** (cette garde le borde, plancher compris). « Canvas run +0 »
      tenu (tampons préalloués, zéro allocation en vol). GAME_VERSION 0.39.2
      (constants.js · package.json). ✅
- **PHASE X24b** — v0.39.1 : « LES ULTIMES DOIVENT ÊTRE PUISSANTS ET LISIBLES » —
      la vague 6 de Claude trouvait des ultimes RIDICULES (1 à 16 points au
      total, AUCUN ennemi tué — le plafond de part ~12 % écrasait le budget en
      début de partie) ; un ultime doit se SENTIR. ① **PUISSANCE (tous)** —
      le plafond EST MORT (`raidLaunch`) : `raidBudget` n'est plus que la part
      des GROSSES CIBLES (boss · station) = RAID_HIT_S × `bossBaseDps()` ×
      heroFx.allAil × (1 + 0,4 %/niveau), RÉPARTIE sur la durée — « pas plus »
      (`ultiPay` borne) ; tout ennemi NON-boss touché MEURT (`ultiKill` : dégât
      = sa vie restante, par le MÊME chemin — stats/or/morts comptent) ; jauge
      RAID_CHARGE_T = 26 s GARDÉE. ② **NOVA** — fronts EN ARC, 2 passes
      ('lighter' : large orange-rouge alpha 0,5 puis fin jaune-blanc), rayon
      0 → 380 px en 0,8 s + fonde en fin de course ; l'anneau cuit passe à
      760 × 760 FOND TRANSPARENT (atelier.js — plus de carré sombre).
      ③ **BOMBE** — sphère lumineuse 14 px (couleur du vaisseau) + traînée ;
      cible = la souris dans l'aire, sinon le groupe LE PLUS DENSE
      (`ultiDensestTarget`), sinon 260 px au-dessus ; flash LOCAL (disque blanc
      de 300 px en 0,25 s — plus d'écran voilé), onde de choc blanc-violet
      0 → 300 px en 0,4 s, secousse forte, étincelles. ④ **ESCADRILLE** —
      ailiers À L'ÉCHELLE ×1,6 (`drawAilerAt(…, sc)`) + traînée de réacteur ;
      chacun MITRAILLE son couloir (rigole 140 px) : tout NON-boss y touché
      MEURT. ⑤ **BOUTON HUD** — un GLYPHE par ultime (SVG inline + CSS
      `data-ult`) : chevrons · trait vertical · cercle · anneau · trois points
      · cercle à mèche. « Canvas run +0 » tenu, tableaux préalloués.
      GAME_VERSION 0.39.1 (constants.js · package.json). ✅
- **PHASE X24** — v0.39.0 : « UN ULTIME PAR VAISSEAU + BOSS RÉÉQUILIBRÉS » —
      ① **LA VIE DES BOSS** (`dps.js`/`boss.js`) : `BOSS_FIGHT_TARGET` 100 →
      **90 s** ; régulateur `bossK` **SYMÉTRIQUE** (hors bande 70-120 s :
      ×clamp(90/durée, 0,5, 2) — plancher **0,3**, plus de plafond) ; la base
      des PV devient **MONO-CIBLE** (`bossBaseDps` : dégâts infligés AUX BOSS ÷
      secondes de LEURS combats × ratio de progression borné 0,5-4 — avant le
      premier boss : bossDps × 0,6) ; plancher **×3 → ×1** `hpX23b0`. Journal
      `window.__bossLog` (+ console.info) à chaque fin de boss.
      ② **UN ULTIME PAR VAISSEAU** (table `ULTIMES`, vaisseaux.js) : l'appel
      d'escadrille X23 devient l'ULTIME — jauge, double clic, bouton HUD (au
      NOM + la couleur de l'ultime), touche E et budget `raidLump()` (plafond
      ~12 %) GARDÉS ; chaque vaisseau le dépense à sa façon : **FLÈCHE =
      ESCADRILLE** (pop TOUJOURS par le BAS — entrées latérales MORTES),
      **TRAQUEUR = RAYON** (colonne 70 px qui suit le vaisseau), **RICOCHET =
      ORBE GÉANTE** (60 px de rayon, rebondit 4 s), **BÉLIER = NOVA** (deux
      fronts de feu jusqu'à 380 px — dégradé aux couleurs de la flamme, cuit
      au prewarm), **PORTE-ESSAIM = NUÉE** (16 drones, ≥ 4 au boss),
      **DÉMOLISSEUR = GROSSE BOMBE** (vers la souris, onde 300 px à dégâts
      décroissants). Hooks `window.__ultiTest(id)` / `__ultiStat()`. Sonde
      `bsb` ajoutée. GAME_VERSION 0.39.0 (constants.js · package.json). ✅
- **PHASE X20c** — v0.38.2 : « DÉCORS FIXES » — le même défaut qu'au Seuil
      (objet central collé à son reflet) frappait LE NOYAU (trou noir capté
      deux fois à la jointure du miroir, capture à 30 s) et LA CEINTURE
      (planète annelée collée au bord haut de l'image). Table `DECOR_DRIFT`
      dans `eres.js` passée à **[0, 4, 0, 0]** (px/s) : Ceinture · Noyau ·
      Seuil FIXES à (0, 0) — objet central UNE seule fois, seul le champ
      d'étoiles défile par-dessus ; LA RUCHE SEULE dérive à 4 px/s (parois
      d'alvéoles sur les côtés — seul décor qui défile proprement). Rien
      d'autre ne change. GAME_VERSION 0.38.2 (constants.js · package.json). ✅
- **PHASE X20b** — v0.38.1 : « LE SEUIL SANS ANNEAU EN DOUBLE » — au Seuil
      (decor-s4), la dérive collait l'anneau en haut de l'image à SON reflet
      (deux anneaux miroir). Table `DECOR_DRIFT = [4, 4, 4, 0]` (px/s) dans
      `eres.js`, posée à la cuisson en propriété `.drift` sur chaque bande (une
      simple affectation — zéro allocation) : secteurs 1-3 inchangés (dérive
      miroir conservée), LE SEUIL FIXE — image à (0, 0), anneau UNE seule fois,
      seul le champ d'étoiles défile par-dessus. `background.js` calcule
      l'offset PAR BANDE (`bandOff`) : chaque bande garde SA dérive pendant le
      fondu de 2 s (Noyau → Seuil). Rien d'autre ne change (« canvas run +0 »
      intact, pool de 2 bandes, holo, voile). GAME_VERSION 0.38.1 (constants.js
      · package.json). ✅
- **PHASE X20** — v0.38.0 : « UN DÉCOR PAR SECTEUR » (retour joueur : « des
      décors plus jolis et originaux, là ils sont très basiques ») — les 4
      nouveaux fonds de Claude (`sprites-claude/out/decor2/secteur1…4.png`,
      copiés en `assets/vaisseaux/decor-s1…4.png`) prennent la place des
      decor-ere* (qui restent sur le disque, NON chargés) : dès que d ≥ 2
      (vague 9+), le décor affiché est celui du SECTEUR de la vague — La
      Ceinture (géante gazeuse annelée) · La Ruche (alvéoles bio-métalliques)
      · Le Noyau (trou noir et disque d'accrétion) · Le Seuil (la porte-anneau
      des Anciens). `main.js` TRANSMET le secteur (`ereSetSector` — la table
      SECTEURS reste sa) ; `eres.js` cuit. Ère HOLOGRAMME (d ∈ [2,3]) :
      traitement CUIT UNE FOIS par secteur (`HOLO` — désaturé, teinté cyan
      #6fd0ff, lignes de balayage tous les 3 px, luminosité ≈ 60 %) mélangé
      vers l'image réelle selon d − 2 ; d ≥ 3 : l'image réelle. Changement de
      secteur : fondu de 2 s entre DEUX bandes cuites du pool (≤ 2 bandes —
      « canvas run +0 » intact ; aucun recuit en plein combat). Voile X18c
      REVU : voile sombre 0,45 → **0,25** · contraste 0,78 → **0,9** (`VEIL` —
      ces décors assombrissent déjà le couloir). Dérive 4 px/s en bande
      miroir conservée ; le champ d'étoiles procédural reste par-dessus avec
      **40 % d'étoiles en moins** sous décor (`k60`, réparti uniformément).
      Sonde `window.__ereCur()` → { wave, d, sector }. Tests CLAUDE :
      captures `tools/x20-shot.cjs` (docs/x20-decor-s1…4.png — holo pur, mix,
      réel ×2) + `tools/stability.cjs` (canvas run +0). GAME_VERSION 0.38.0
      (constants.js · package.json).
- **PHASE X17c** — v0.37.0 : LA MUSIQUE GUITARE COMPOSÉE PAR CLAUDE INTÉGRÉE
      — le moteur **Karplus-Strong** + les **5 morceaux** de sons-claude/
      (heroique, heroique2, boss, calme, final) sont portés **tels quels** dans
      le nouveau `src/music-gtr.js` ; TOUTE la musique X17b (guitares
      synthétiques, drop D/C, blast beats) est supprimée. Ordonnanceur temps
      réel (~0,25 s d'avance) + transitions validées par le joueur (fill →
      boss sur le temps fort, cassure < 50 % de vie, accord de LA à la
      victoire, fons 1,8 / 1,2 / 0,6 s). Mix anti-saturation : −6 dB +
      compresseur-limiteur (seuil −3, ratio 12) → plus d'écrêtage. Cordes
      pré-calculées par paquets ≤ 3 ms + éviction du cache ; hook de banc
      `window.__musicBench` (AnalyserNode sur la destination). GAME_VERSION
      0.37.0 (constants.js · package.json). Verifs : `node --check` ✓ ; les
      tests (pic/RMS, transitions, boss-check) appartiennent au banc Claude.
- **PHASE X23c** — v0.36.2 : SIX RETOUCHES (retour joueur) — ① FORGE :
      **ACHAT AUTO ALLUMÉ au départ de CHAQUE partie** (joueur ET banc ; le
      bouton du panneau suit immédiatement — le joueur peut l'éteindre, la
      partie suivante le rallume). ② **LA VIE DES BOSS SUIT LES ACHATS DE LA
      FORGE** — vérifié par sonde (`tools/x23c-probe.cjs` : deux parties
      identiques au boss 10, l'une `&buy=0` sans achat) : le rapport de vie
      suit le DPS mesuré juste avant (bossDps 60 s) à ±20 %, plancher ×3
      X23b INTACT, DPS vivant au spawn. ③ **PLUS DE CERCLES** autour des
      ennemis ordinaires et élites : anneau de rareté (cuit néon ENEMIES.js
      + `ereRing` réaliste → **`ereTint`** — teinte de coque dans la couleur
      de l'affixe, école du gel), disque d'AURA DE HÂTE (les BOSS le gardent),
      bulle du BOUCLIER → **bref liseré** (BUBBLE_LIZ_T 0,15 s) quand elle
      encaisse, anneau de flash → pop d'échelle, halo du TISSEUR mort ;
      l'élite se lit au liséré/à la teinte + son étiquette. ④ **LA SOURIS
      MANDATE PARTOUT** — pointermove écoute WINDOW, la position est BORNÉE à
      l'aire : hors de l'écran le vaisseau va au bord le plus proche et GLISSE
      (fin de la stagnation X13b) ; setPointerCapture pendant le maintien,
      relâchement hors du canvas = tir coupé. ⑤ **LE JET DU BÉLIER REFait** —
      la planche de Claude (assets/fx/flamme-sheet.png, 8 × 176×300) animée à
      20 i/s en ADDITIF ('lighter', couleurs naturelles), buse au canon,
      hauteur = FLAME_RANGE (290 px) : allumage 0,12 s (30 → 100 %),
      vacillement ±4 %, extinction 0,15 s ; étincelles orange + teinte de
      brûlure (ereBurn) sur les mordus ; hitbox et dégâts INCHANGÉS —
      l'onde de choc ONDEB garde son cône. ⑥ **ESCADRILLE AU DOUBLE CLIC** —
      le double clic / double tap (dblAll) envoie TOUT CE QUI EST PRÊT :
      surcharge ET escadrille ensemble si les deux jauges sont pleines ;
      Espace / E inchangés, le bouton rond reste INDICATEUR et cliquable ;
      rappel « Double-clic : ESCADRILLE » (2 s, 3 premières fois) ; le bot du
      banc passe par dblAll. Tests CLAUDE : `x23c-probe.cjs`,
      `x23c-mouse.cjs`, `x23c-dbl.cjs`, captures `x23c-shot.cjs`
      (docs/x23c-forge.png · x23c-ennemis.png · x23c-flamme.png).
     GAME_VERSION 0.36.2 (constants.js · package.json).
- **PHASE X23b** — v0.36.1 (REPRISE GAME DESIGNER : ④ RECALÉ sur le DPS
      RÉEL du joueur — les boss mouraient trop vite) : « UN SEUL BOSS, DES
      VAGUES QUI SOUFFLENT,
      L'ESCADRILLE EN BOUTON ROND » — retours joueurs sur X23 : « les boss se
      dupliquent », « les transitions ont disparu — tout se chevauche » ·
      « trop d'ennemis à l'écran, c'est illisible » · « les boss des paliers
      durent une éternité ». **① UN SEUL BOSS À LA FOIS** — garde dans
      spawnWave : AUCUN nouveau Boss si un boss VIVANT est déjà dans la liste
      (cause du doublon : le chevauchement X23 relançait spawnWave sur un
      palier pendant que l'ancien boss restait à l'écran — et une vague de
      palier ne pose PLUS son waveSize, le seuil « ≤ 25 % » se lisait sur une
      valeur STALE) ; banc sonde 30 parties (Flèche + Ricochet, jusqu'à la
      vague 26) : BOSS VIVANTS MAX MESURÉ **1 avant et après** ; les copies
      « fantômes » (têtes/sous-pièces de l'Hydre) ne sont pas des Boss.
      **② LES TRANSITIONS D'AVANT REVANNENT** — le seuil « ≤ 25 % » est
      MORT (il faisait entrer la suivante avec ~50 traînards, parfois un boss
      entier) : la vague n'avance que sur écran VIDÉ (plus rien, ni vivant ni
      en file — MÊME seuil dans enemies.js et le gate d'écrans de main.js) ;
      puis souffle COURT restauré (BREATH.WAVE_T = 2 s : tout l'or de l'écran
      AIMANTÉ, la vague suivante pré-cuite par erePrebake) + bannière
      « VAGUE n » qui annonce l'entrée EN BLOC (≈ 3 s — groupes
      WAVE_GROUP_STEP ; au-delà du plafond, le stream au fil des morts tient
      le reste). Le souffle POST-BOSS (6 s + compte à rebours) n'a JAMAIS
      bougé ; le signal X9a de FARM survit. **③ ÉCRAN LISIBLE** —
      ONSCREEN_MAX 50 → **30** ; ENEMY_MIN_TTK et UF_TTK_TARGET 7 → **5 s** ;
      WAVE_CLEAR_TARGET recalé (levier itéré MESURÉ) ; les tranches du banc
      ne comptent PLUS les paliers (leur propre tableau : boss-check) +
      agrégat noT « le trou entre deux vagues ordinaires ». **④ BOSS SUR LE
      DPS RÉEL DU JOUEUR** — second retour après mesure : « les boss meurent
      encore BEAUCOUP trop vite — augmente leur vie de manière DRASTIQUE ».
      La leçon : **LE BOT DES BANCS EST BIEN PLUS FAIBLE qu'un vrai joueur** —
      la vie des boss ne se cale PLUS sur lui (la table X23b initiale,
      abaissée pour que le bot tue les boss, est ANNULÉE). maxHp = LE DPS
      MESURÉ (`bossDps` — fenêtre glissante ~60 s de combat, TOUT compris :
      évolutions, élan, escadrille, modules — SANS compensation √gain ni
      ÷élan) × BOSS_FIGHT_TARGET (60 → **100 s**) × la forme — PLATE À 1
      (seul ajustement « mécanique » : l'ŒIL du Tisserand masque le DPS
      effectif, ×1,3). PLANCHER : jamais moins de **×3 la vie 0.36.0** du
      boss (forme X16f recomposée depuis les ancrages documentés — `hpX23b0`,
      lu par la sonde). REGUL.bossK : plancher **1** (plus 0,5) ; MONTÉE
      ×min(2, 100/durée) si le boss tombe en < 80 s ; descente ×0,9 MAX par
      combat au-delà de 140 s. Chronos : BOSS_TIME **120 → 180 s** /
      ARCHITECTE **150 → 210 s** ; le filet anti-mur (−25 %/échec) reste TEL
      QUEL. Le bot n'est recalé sur RIEN (il atteindra le chrono — assumé).
      Barres X16n inchangées (6 au boss 5, +2 par boss, plafond 30,
      Architecte ×1,5) — chaque barre porte donc PLUS de vie. **⑤
      ESCADRILLE EN BOUTON ROND** — l'appel SORT de la barre
      du HUD : bouton « ✈ » ROND (64 px) en BAS À DROITE de l'aire, avec
      ANNEAU DE CHARGE (SVG : l'anneau se remplit avec la jauge ; DORÉ
      PULSANT quand elle est pleine) ; touche E et câblage callRaid
      INCHANGÉS ; rien ne déborde à 390 px comme en plein écran.
      Vérifications : node --check ✓ ; loadcheck (0 erreur) ✓ ; stability 30 à
      SPEED=1 (60 fps, 0 erreur) ✓ ; boss-stability (0 erreur) ✓ ; banc sonde
      30 parties (`WAVE_T=2400` — les paliers durent ~500 s de jeu, le plafond
      par vague du banc est devenu un knob) : écran vide OUI ×30 (0 violation),
      densité moyenne 20-30 ✓, tranches 34-43 s (cible 30-50) ✓, jusqu'à la
      vague 26 : 29/30 ✓ ; sonde « JOUEUR FORT »
      (`tools/x23b-stand.cjs`) : durée estimée ≥ 90 s ET rapport ≥ ×3 en
      0.36.0 sur les boss 5/10/15/20/25 ✓ ; captures docs/x23b-hud.png et
      docs/x23b-vague.png. GAME_VERSION 0.36.1 (constants.js · package.json).
      ✅
- **PHASE X23** — v0.36.0 : « PLUS DE VAGUES DANS LA VAGUE, ESCADRILLE À
      L'APPEL, MODULES PERMANENTS » — retour joueur : « le principe de vague
      dans les vagues, j'aime pas ça : on attend le spawn à chaque fois » ·
      « les escadrons alliés qui pop parfois ne servent à rien » · « la triple
      disparaît au bout d'un moment ». **① UNE VAGUE = UNE SEULE ARRIVÉE, et
      ça s'enchaîne** — les salves à minuterie (WAVE_SALVE_T, SALVE_PACK_DIV,
      EMPTY_FORCE_T — X21/X22) sont MORTES : toute la vague entre en ≈ 3 s (2-3
      groupes très rapprochés — `WAVE_GROUP_STEP`) et, au-delà d'ONSCREEN_MAX
      (50, plafond de sécurité inchangé), le reste entre AU FIL DES MORTS
      (porte immédiate, pas de minuterie) ; ENCHAÎNEMENT PAR CHEVAUCHEMENT — la
      vague suivante commence à entrer dès qu'il reste ≤ 25 % des ennemis (le
      gate d'écrans de main.js se déclenche au MÊME seuil) ; BREATH.WAVE_T (2 s)
      est mort — le souffle post-BOSS (6 s) reste ; WAVE_CLEAR_TARGET : **LA
      MASSE paie la DURÉE** — itéré mesuré (220 ≈ 21 s · 460-520 ≈ 28-59 s de
      médiane) → **600** retenu : tranches 1-20 MESURÉES 34-55 s (cible 35-60 ;
      au lieu de 60-120), TTK individuel ≈ 7 s INTACT (REGUL compense) ; en
      FARM le stream est GELÉ
      et la vague se rejoue sur champ VIDE — LE signal X9a (« camp vide », que
      le bot et la touche F attendent) survit, et « AFFRONTER LE BOSS » dégage
      la file (salveLeft/reinforts remis à zéro). **② ESCADRILLE :
      c'est le joueur qui l'appelle** — plus aucun passage automatique (RAID_*,
      raidT morts) : une JAUGE D'APPEL se remplit avec les DÉGÂTS infligés
      (pleine ≈ 26 s de jeu itéré — vise ≈ 2 appels par vague ordinaire ;
      ×1,25 pendant les boss) ; pleine → bouton « ✈ ESCADRILLE » dans le HUD
      (à côté d'AMÉLIORER, gros et tactile) + touche E : les héros débloqués
      annoncent leur couloir (0,5 s) puis piquent en V sur toute la hauteur —
      ils EFFACENT les tirs ennemis sur leur passage et versent LE GRAND COUP
      (≈ 10 s du DPS réel du joueur — `RAID_HIT_S` itéré depuis 6 ; réparti sur
      les ennemis touchés ; 50 % sur un boss) — PLAFOND DE PART : la morsure se
      plafonne (cap ≈ 12 % du TOTAL de la run, plancher 10 % — jamais nulle) :
      MESURÉ 12,5 % sur les DEUX vaisseaux, ≈ 2,0 appels/vague (Flèche).
      Niveaux / rôles / paliers de l'Atelier GARDÉS : ils renforcent la frappe
      (palier 100 ×2, palier 200/MATRICE) et raccourcissent le remplissage
      (BATTEUR +3 %/niveau, palier 800 ×2 — `raidFillMul`) ; avant tout héros
      débloqué : bouton absent ; le bot du banc l'appelle dès que la jauge est
      pleine. **③ MODULES PERMANENTS** — le compte à rebours (MODULE_TIME,
      modTime, m.time), le compteur cnt, la cristallisation (crystalNeed,
      CRYSTAL_NEED*, crystallize) et tout ce qui les affiche (étiquettes
      « cristal », section ◆ Cristallisés, lignes Build temporaires) sont
      MORTS : tout module ramassé est GARDÉ pour la partie, le niveau ne
      redescend JAMAIS ; ce qui DONNAIT un cristal (coffre de boss, porte
      MODULE) donne +1 niveau dans un module pas encore au max (sinon de l'or) ;
      les capsules au-delà du max restent converties en or. Vérifications :
      node --check ✓ ; stability 30 à SPEED=1 (0 erreur, 60 fps, canvas_run +0)
      ✓ ; boss-stability (0 erreur) ✓ ; fullrun Flèche et Ricochet, vagues 1-20
      (tableaux plus bas) ; captures docs/x23-vague.png et
      docs/x23-escadrille.png. GAME_VERSION 0.36.0 (constants.js · package.json).
- **PHASE X17b** — v0.35.0 : « TOUTE LA MUSIQUE PASSE AU ROCK MÉTAL » —
      retour joueur : « revoies L'ENTIÈRETÉ des musiques pour qu'elles soient
      plus du style rock métal » (X17 avait posé des riffs, le son restait
      doux : tanh blanchi, nappes d'ambiance). **REFONTE COMPLÈTE des voix**
      (`src/audio.js` seul — l'API du jeu ne bouge pas) :
      **① LA GUITARE MÉTAL** — chaque note = 2 scies désaccordées ±7 cents
      PAR CANAL, guitare **DOUBLÉE** (pano ±0,8, décalage 8 ms entre les
      pistes) ; passe-haut 90 Hz → pré-gain ×40 → **saturation DURE
      asymétrique en 2 étages** (WaveShaper '4x', courbes cuites UNE fois) →
      **simulation de baffle** sur le bus (creux −5 dB à 500 Hz, bosse +4 dB
      à 2,5 kHz, passe-bas 5,5 kHz — 1,2 kHz en palm-mute 60-90 ms). Power
      chords = fondamentale + quinte + octave. **Accordage grave : drop D**
      (ré ≈ 73 Hz — vagues et boss), **drop C** (do ≈ 65 Hz — Architecte).
      **② BASSE distordue** qui suit la guitare à l'octave (saturation légère
      + sub PROPRE sous 120 Hz). **③ BATTERIE** : grosse caisse avec CLIC de
      batte (bruit 3-5 kHz, 5 ms + corps sinus 55 Hz — la double pédale en
      doubles croches reste NETTE), caisse claire claquante (corps 200 Hz +
      bruit), cymbales brillantes, **compression par bus** ; compresseur de
      **bus maître doux**, MUS_DUCK conservé mais mur PLEIN et LARGE.
      **④ LES MODES** — VAGUES : 170 BPM, palm-mutes en DOUBLES CROCHES +
      accents power chords, **4 variations qui tournent**, un cran / 10 vagues
      (ride → crash, plus de double pédale, **lead harmonisé à la tierce**).
      BOSS : 190 BPM, **blast beat d'ouverture (2 mesures)**, riff galopant +
      lead saturé, **nappe = accord de guitare TENU** (chœur/cuivres morts),
      **solo à 2 voix sous 50 %**, **break half-time** (accords tenus),
      reprise plus rapide. ARCHITECTE : drop C, **150 BPM très lourd puis
      200 BPM** en dernière phase (musicPhase). CALME (menu/titre/atelier/
      respiration) : **96 BPM, rock lourd et posé** — tenues saturées +
      **arpège en son clair** (même chaîne, pré-gain ×3) + half-time léger ;
      chaque secteur garde sa gamme. **⑤ BANC** : `tools/x17b-audio.cjs` rend
      20 s × 5 modes HORS LIGNE (`docs/x17b-*.wav`) et MESURE RMS, pic,
      facteur de crête (< 12 dB — le métal se lit) et énergie 1-5 kHz ;
      stability 30 s, zéro erreur, 60 fps tenus. GAME_VERSION 0.35.0
      (constants.js · package.json). ✅
- **PHASE X22** — v0.34.0 : « L'ÉCRAN VIT, LA MEUTE PIQUE, LA STATION TIENT »
      — trois retours joueur tenus d'une seule main :
      **① DENSITÉ D'ÉCRAN** — le duel creusait un DÉSERT entre les salves
      (18 s de pas = écran vide). `WAVE_SALVE_T` 18 → **6 s** (+0-2 aléa →
      ≤ 8 s), `ONSCREEN_MAX` 30 → **50**, nouveau `SALVE_PACK_DIV = 4` (une
      salve ≈ ONSCREEN_MAX/4 — le PAQUET stream la vague au lieu d'un bloc
      qui la vide) et `EMPTY_FORCE_T = 4` (JAMAIS plus de 4 s sans ennemi
      tirable — l'ancien seuil = une salve entière). La durée des tranches ne
      se paie plus en TEMPS MORTS mais en NOMBRE : `WAVE_N_MUL` 1,6 → **2,5**
      (×3 MESURÉ TROP LOIN — tranche 16-20 à 150 s ; ×2,5 tient la cible) —
      le régulateur garde le TTK ≈ 7 s INTACT. Et l'ÉLAN du banc IMMOBILE :
      le bas qui PASSE coûte désormais UN CRAN (`loseElan` au `onLand`) —
      sans la menace continue ferait plafonner l'ÉLAN à 5 (3,91 mesuré —
      cible ≤ 2 de moyenne). Mesures fullrun SPEED=4 : ennemis moyens à
      l'écran **15,8-18** flé / **10,3-16,5** rico (cible ≥ 8 ✓✓ — et déjà
      ≥ 10 en vagues 1-4) ; tranches 1-5 / 6-10 / 11-15 / 16-20 :
      **74,9 / 93,5 / 76,8 / 81,9** s flé · **61,9 / 73,9 / 82,9 / 98,2** s
      rico (cible 60-120 ✓) ; bot IMMOBILE : cran d'élan **1,05**/5 (cible
      ≤ 2 ✓ — avant `loseElan` : 3,91) ; boss 5 tombé sur les DEUX vaisseaux
      (**MORT** ×2 — flé 63,8 s · rico 14,9 s). Mur : 32/32 (X21 : 33 —
      intact). TTK ennemi vague-5 : 6,8 s ≈ la cible. Honnêteté d'abord :
      UNE run flèche s'est PLAFONNÉE en vague 10 (le JUGE « boss muet » —
      phase 2 sans dégât 8 s — puis le chrono de vague : run jetée,
      re-mesurée propre) ; et l'écran du banc IMMOBILE s'amince en vague
      11-20 (3,9-6,8) : le bot qui ne bouge pas meurt de ses lignes — le
      critère de densité se lit sur le banc ACTIF.
      **② BARRE DE BOSS LISIBLE** — `fmtBar` (mantisse entière « 376K ») :
      le texte `⟨376K⟩/⟨412K⟩ · N s` tient la bande au lieu de l'ellipsis.
      **③ LES AILIERS = L'ESCADRILLE EN PIQUÉ** — plus RIEN ne vole autour du
      vaisseau : les CINQ héros forment une ESCADRILLE qui ANNONCE son couloir
      (petites flèches pulsées aux couleurs de patron, `raidWarn`) puis
      TRAVERSE l'écran en V (alternance BAS/CÔTÉ, le V traîne — les ailes
      baissent/derrière), tir en mouvement (`raidShotStep`, coefficient 2,3 ×
      fireMul). Le CLONE n'est pas concerné. PARITY MESURÉE AU STAND
      (hero 200, `tools/x22-ailstand.cjs`) : **23 071 → 24 726 DPS passifs
      (±7 %)** — « à peu près » ✓. CRI DE GUERRE : passage IMMÉDIAT puis
      toutes les 4 s ; paliers 200/800 ×2 dégâts d'escadrille ; la stat
      « Ailiers » devient « Escadrille (piqué) ». `drawAilers` (formation
      collée) meurt → `drawAilerAt` unitaire (blit réaliste/néon conservés).
      **④ LE COLOSSE DEVIENT LA STATION** — il descend au premier tiers et se
      STABILISE (comportement X2d gardé) mais tant qu'il vit il LÂCHE les
      petits de son secteur : groupes de 3 toutes les 2,5 s (nuée/drifter/
      zigzag au sort), ≤ **9 vivants** issus d'elle (sonde `stk` — mesuré 9),
      or ×0,1 + loot ×0,2 (anti-farm) mais le bas leur coûte UNE VIE comme aux
      autres. DEUX BAIES DE LANCEMENT destructibles sous la coque (PV × la
      courbe des vagues, trappes qui PULSENT avant le lâcher) : chaque baie
      cassée réduit le rythme de MOITIÉ (les deux → ÷4). Son pool de PV tombe
      à **1** — la courbe GÉNÉRALE mesurait un siège de ~56 s EN MOYENNE
      (45-77 flé · 36 rico ; les petits LÂCHÉS ÉCRANENT la station et
      l'adresse se partage — mesuré au banc) ; à 1, le siège tombe à
      **≈ 27 s** (flé 29,4 · rico 26,4). La cible ≈ 18 reste ×1,6 au-dessus
      — DOCUMENTÉ : la courbe dédiée tentée (⌈4+0,3 × vague⌉ → 3-9 s)
      volatilisait le siège, le pool général gagne. À la mort : GROSSE
      explosion
      (flash + ×46 particules) + son COFFRE doré (le boss seul en avait un —
      la station paie sa taille). Noms à l'écran : codex « STATION — casse
      ses canons et ses baies de lancement », bannière d'arrivée « STATION ».
      Vérifications : `node --check` ✓ ; stability 30 à SPEED=1 → **60 fps,
      zéro erreur** (4 vagues) ; stability SPEED=30 → **60 fps, zéro erreur** ;
      boss-stability → **0 erreur / 16 passages de boss gelé** ; captures
      `docs/x22-escadrille.png` (le V en
      pleine traverse) · `docs/x22-station.png` (station stabilisée + lâchers)
      ✓. GAME_VERSION 0.34.0 (constants.js · package.json). ✅
- **PHASE X21** — v0.33.0 : « L'ÉLAN PAIE, LA SURCHARGE ONDE » — esquiver
      devient un COMPTEUR : **ÉLAN** 5 crans (+1 cran toutes les 4 s SANS coup
      reçu — horloge tenue par la protection de 3 s ET par la menACE : rien qui
      puisse toucher à l'écran), cran 5 = **dégâts ×1,5 sur TOUT le tir
      joueur**, posé en UN SEUL multiplicateur (`ship.dmgAct` → `dmgA`,
      `bombBlast`) ; un coup reçu coûte 1 cran + 3 s de protection, plancher
      sous boss = `floor(elBoss0/2)` ; au HUD : 5 chevrons à gauche des boosts
      (pop d'or au cran gagné, rouge au perdu) + jauge de SURCHARGE.
      **SURCHARGE** : le FRÔLEMENT remplit la jauge (2 % — 3 % sur les sigs de
      boss) ; pleine, elle brille dans la barre du haut ; double-tap ou ESPACE
      fait partir une ONDE qui efface TOUS les tirs ennemis (chacun rend 1 or),
      mord ~3 s de DPS réel sur tout le monde (50 % sous boss) + 1,5 s
      d'invincibilité — plafond 1 par 2 s ; le crochet X16n
      `SHIELD_HOOK.onShieldAbsorb` s'y verse (1 % par 2 s de DPS absorbé). Le
      régulateur ne compense l'élan qu'À MOITIÉ (`pvDpsMeasure ÷ elMo`) ; le
      BOT esquive (balayage ±96 px) et déclenche la surcharge dès qu'elle est
      pleine avec ≥25 tirs en jeu. Mesures SPEED=4 : cran moyen **2,5-3,2**
      pour le bot actif (dès la vague 10 : 2,7-3,5), surcharges **9-14 par
      run** ; banc IMMOBILE : 3,97 — la cible ≤1 tenait 0,56 sous pression
      continue (avant le pas des salves ci-dessous) : arbitrage documenté, les
      tranches passent devant. **X21 SONDE** sur les SEPT motifs de boss :
      passage ≥ coque + 8 px PENDANT tout le motif (mini mesurés : rideau
      63 px · croix 52 px — coque+8 = 36) : les boss restent ESQUIVABLES.
      **RETOUCHE a** (lisibilité) : barre de boss = piste PLEINE LARGEUR entre
      le nom et les PV, barre COURANTE en UNE couleur pleine + LA SUIVANTE en
      fond uni (fini l'arc-en-ciel), « ×N » visible — `docs/x21-barre.png`.
      **RETOUCHE b** (durée) : c'est le PAS DES SALVES qui dose une vague —
      `WAVE_SALVE_T` 6 → 18 s, `ONSCREEN_MAX` 60 → 30 (même masse : l'éco ne
      bouge pas) et une vague n'est « nettoyée » que quand TOUT est entré et
      mort (les salves en file comptent) ; médianes par tranche **17,9 / 22,9
      / 54,9 s → 70,4 / 86,9 / 84,7 / 67,1 s** [cible 60-120 ✓ sur les quatre
      tranches ; banc idle : 72,7 / 98,9 / 82 / 66,6] SANS toucher le
      TTK ≈ 7 s ; boss vague 5 **tombé sur les DEUX vaisseaux** (32,1 s
      ricochet · 70,1 s flèche) contre 120,3 s au chrono pré-X21 ; mur vague
      **5 → 33**. Vérifications : `node --check` ✓ ; stability 30 à SPEED=1 →
      **60 fps, canvas_run +0, 0 erreur** (4 vagues) ; captures
      `docs/x21-hud.png` (élan 4 crans + jauge pleine) · `x21-surcharge.png`
      (l'onde sur l'écran chargé de tirs) · `x21-barre.png` ✓. GAME_VERSION
      0.33.0 (constants.js · package.json). ✅
- **PHASE X16n** — v0.32.2 : « FIN DE L'INVINCIBILITÉ — LES BARRES S'EMPILENT,
      LE BOUCLIER SE MORD » — retour joueur : *« le boss reste invincible entre
      les phases, la barre unique ment, et le combat dure 45 s »*. Cinq
      chantiers :
      **⓪ LES VERROUS DE PHASE SONT MORTS** — plus AUCUNE seconde
      d'invincibilité de plus : le seul verrou restant est l'ONDE de passage
      (`PHASE_INVULN` 1,2 s — la MÊME horloge réelle que le chrono, X16f) ;
      `BOSS_HOOK` (attends/X21) cède sa place à `SHIELD_HOOK.onShieldAbsorb` —
      le crochet du bouclier (voir ②).
      **① LES BARRES S'EMPILENT (« ×N » — Tap Titans)** — `bossBarsFor` :
      6 barres au boss de la vague 5, **+2 par boss suivant**, plafond 30 APRÈS
      le ×1,5 de l'ARCHITECTE (vague 16 → ×15) ; palette `BOSS_BAR_COLORS` —
      la première à tomber est ROUGE, puis orange/jaune… (la couleur SUIVANTE
      se voit dans la piste : segment sombre + encoches blanches de phase,
      DEUX dégradés CSS superposés ; le remplissage est re-misé à l'échelle de
      la piste — `backgroundSize`). Chaque barre vidée : éclat + son + or
      (≈ 2 % de l'or du boss PAR barre). Compteur « ×N » dans la bande.
      **② LE BOUCLIER À GÉNÉRATEURS (CHAQUE CHANGEMENT DE PHASE)** — 2
      générateurs en phase 2, 3 en phase 3 ; ANCRES FIXES sur les flancs
      (jamais d'orbite), chacun SA mini-barre de vie (≈ 4 s du DPS RÉEL mesuré
      — `measuredDps`). Tant qu'un tient : le corps ne prend que **25 % (jamais
      0)** — les 75 % absorbés sont CONVERTIS en or plafonné (10 % de l'or du
      boss PAR bouclier) + `onShieldAbsorb(dmg)` (le crochet que X21 branchera
      sur sa jauge de surcharge d'esquive — AUCUNE jauge n'existe encore : le
      crochet attend). Dessin : voile hexagonal + liens lumineux vers le cœur +
      nœuds. Le bouclier se mord LUI-MÊME : les générateurs sont des
      sous-cibles de `Boss.subHit` (`BSUB.GEN`, avant le garde d'onde) —
      mordables PENDANT les ondes de phase. `BOSS_TIME` 120 s (ARCHITECTE
      150) = ≥ 2× la cible de combat.
      **③ LE CORPS MORD À CHAQUE SECONDE — SONDE `bsl`** — le JEU journalise
      (école `wl`, X16o : à ×750 les sondes externes sautaient des secondes)
      chaque seconde de combat : dégât mordu (corps + générateurs) et tir
      actif. `tools/x16n-sec.cjs` : vague 5 → **0 seconde muette** sur 29 s
      (☠ TOMBÉ, exils compris) ; vague 20 → **0 seconde muette** sur 83 s.
      **④ LE RÉ-ANCRAGE DE LA TABLE (480 → 95)** — le re-bake dps-ref de X16m
      avait GROSSI la table d'un coup : à 480, les SIX premières rencontres
      expiraient leur chrono de 120 s (boss-check : 6/6 « CHRONO ÉCOULÉ »).
      Pas mesurés : 300, 140, 80/110 — **95 retenu** (levier d'itération
      AUTORISÉ). Et `noteBossFight` : le PLANCHER bossK descend à 0,5 — un
      boss EXILÉ ramollit le SUIVANT (la chaîne s'auto-équilibre EN SUITE ;
      « drastiquement » = ×5 par affrontement, aucun plafond GLOBAL — le
      plancher ×1 tenait une table gonflée). Le PILOTE DU BANC vise désormais
      les SOUS-CIBLES d'abord (pylônes du TISSERAND — ancrés LOIN du corps,
      le banc sous le boss ne les croisait JAMAIS : 4 × 5 % gaspillés ; puis
      générateurs) — même école que les plaies cautérisées de l'Hydre (X16m).
      **TABLEAU BOSS-CHECK** (`WAVE_T=3600`, 6 vagues, pool &norender) :
      w5 monolithe **83,6 s ☠ TOMBÉ** × 6 · bouclier 26,8 s — w10 matriarcha
      **TOMBÉ** × 8 · 24,4 s — w15 chimère **60,2 s ☠ TOMBÉ (essai 5)** ×10 ·
      43,4 s (= la cible `BOSS_FIGHT_TARGET` 60 s AU CHEVANT) — w16
      architecte **106,4 s TOMBÉ (essai 4)** ×15 · 63,4 s — w25 hydre
      **100,1 s TOMBÉ (essai 3)** ×14 · 39 s. Les sièges SUIVANTS (après exil)
      sont RAMOLLIS par le régulateur ; premières rencontres mesurées sur les
      autres runs : w5 52-66 s, w10 54-80 s ≈ la cible. **w20 tisserand = LE
      MUR** (×12 barres, œil fermé ×0,05 — 5 sièges menés sans chute) : mur
      DÉJÀ DOCUMENTÉ en X16f-bis (« 2,2 M PV contre le DPS du bot »), hors
      des leviers X16n — rapporté, pas caché. Variance du pilote (achat auto
      sans graine) : ±40 % d'une run à l'autre — la table ci-dessus est UNE
      run représentative (5/6 TOMBÉ).
      **⑤ §5 — LES VAGUES 5-20 EN ARME DE BASE** (`WAVE_T=900`, vagues de
      boss 5/10/15/20 hors compte, `FORCE_BASE`) : médiane **35,6 s** (n = 48
      vagues ordinaires, 4 vaisseaux) contre **189…300 s** mesurées en X16m
      (vagues 11-20) — cible ≤ 130 s ✓ ; la bande 100 ± 25 est sous-prise
      car le banc part DEPUIS la vague 5 (l'or accumulé nourrit l'achat
      auto — trajectoire plus forte qu'un banc qui naît à la vague 11). TTK
      individuel ≈ 7 s **INTACT** (aucune table ennemie touchée). Rapporté :
      fleche/ricochet bloquent la vague 5 (vague de BOSS en arme de base —
      le monolithe les met en farm) et essaim/demolisseur plafonnent la vague 20.
      Vérifications : `node --check` ✓ (4 sources + 4 outils) ; stability 30 à
      SPEED=1 → **60 fps, canvas_run +0, 0 erreur** (4 vagues) ; boss-
      stability → **0 erreur / 16 passages de boss gelé** (re-couru APRÈS le
      ré-ancrage) ; captures docs/x16n-barres.png (×11 après une barre vidée
      — couleur suivante visible + « PYLÔNE ABATTU ») et x16n-bouclier.png
      (phase 3 : voile + nœuds + liens) ✓. GAME_VERSION 0.32.2 (constants.js ·
      package.json). ✅
- **PHASE X16o** — v0.32.0 (GAME_VERSION INTACTE — OUTILS SEULES, aucun
      changement de gameplay) : « DES BANCS 10 À 20 FOIS PLUS RAPIDES » — retour
      joueur : *« c'est super long, les tests ; on ne peut pas optimiser ? »* Le
      banc des vagues X16i avait pris PLUS DE 2 H. Trois causes, trois correctifs :
      **① MODE SIMULATION SEULE `&norender`** (BENCH) : plus AUCUNE fonction de
      dessin (ni canvas, ni HUD DOM) et la boucle ne dépend PLUS de rAF — un
      MessageChannel enchaîne des paquets d'updates à dt fixe 1/60 s (~12 ms de
      simulation par paquet, puis la main est rendue pour `__probe`/puppeteer).
      Mêmes règles, même dt : seule la DESSIN disparaît (toutes les cuissons sont
      AU CHARGEMENT ; `esr`/`esn` restent à 0 — les bancs de REALISME gardent le
      rendu). Mesuré sur 300 s de jeu, même graine : **facteur ×750** (objectif
      ≥ ×12), vague atteinte Δ0 [±1], TTK médian −3,6 % [±10] (or à la variance
      du bot près — deux runs RENDU s'écartent déjà ×3 entre elles).
      **② PARALLÈLE — `tools/pool.cjs`** : jusqu'à 4 navigateurs headless
      (`MAX_PAR`, variable `PAR=1..4`), file partagée, UNE page par partie
      (erreurs cloisonnées), résultats dans l'ordre d'ENTRÉE (affichage stable).
      Câblé dans fullrun (`GS_SHIPS=a,b` — un job par vaisseau), x16i-wave,
      boss-check, stand, mult-check. Le serveur dev épaulé (file de connexions +
      échelonnement 350 ms/worker — sinon `ERR_CONNECTION_RESET` au chargement).
      **③ LIMITES ET ARRÊT ANTICIPÉ** : plafond de JEU par vague (`&waveT=N`,
      défaut 300 s — au-delà « ÉCHEC (bloquée) », sonde `ws`, banc ARRÊTÉ : le
      cas Ricochet à 2 515 s pour UNE vague est bouclé) + mur GLOBAL de 20 min
      réelles par banc (`WALL_MAX`) + arrêt des comparaisons dès que l'écart est
      hors de doute (4 vagues des deux côtés). Au passage : LE JOURNAL DES VAGUES
      vit dans le jeu (sonde `wl` — durées aux TRANSITIONS exactes ; à ×100 les
      sondes sautaient des vagues entières). Les CAPTURES et la STABILITÉ restent
      à SPEED=1 avec rendu. **MESURES** : banc X16i complet (12 évolutions
      avec/sans) = **18 s réelles** au lieu de > 2 H ; boss-check = **4 s** au
      lieu de 148 s (6 boss, plancher 70 % tenu) ; stability 30 à SPEED=1 :
      4/4 vagues, 60 fps, 0 erreur — INCHANGÉ ; boss-stability (16 passages de
      boss gelé) : 0 erreur en 10 min 52 s — INCHANGÉ AUSSI PAR CONCEPTION
      (banc de STABILITÉ : il garde le rendu SPEED=1, seul le garde-fou de
      vague lui est ajouté). Sous les nouvelles mesures
      EXACTES + plafonds, 9 des 12 évolutions tiennent la cible −35 % (laser
      −24,9 %, aiguilles −33 %, ondeb −14,3 % — les anciennes moyennes étaient
      des artifacts d'échantillonnage : 1 à 4 vagues mesurées, jusqu'à 2 515 s
      par vague). Le tableau complet : `docs/x16i-wave.json` (l'avant :
      `x16i-wave.pre-x16o.json`). ✅
- **PHASE X16i** — v0.32.0 : « REFONTE DES ÉVOLUTIONS : CHACUNE EST UN VRAI
      PIC DE PUISSANCE » — retour joueur : *« le rayon laser est beaucoup moins
      fort que les tirs classiques… c'est pareil pour les bombes »*. Le stand
      X16d visait ×0,9…×1,4 — la mauvaise cible. Nouvelle cible : chaque
      évolution fait **×2,0 à ×2,6 du tir qu'elle remplace** au stand (cible
      unique ET formation) et **−35 % de temps de vague** en partie réelle.
      **① LA LOI COMMUNE** : l'évolution lit UNE fonction « DPS effective du
      tir classique » (dmgAct, critiques, combo, marques — la recopie partielle
      de salveDps est MORTE) ; LE LASER (priorité n°1) : rayon épais 14→30 px à
      cœur blanc + halo qui pulse, surrégime = dégâts ET largeur (BEAM_K 1,7),
      ×2,33/×2,34 au stand. **② LE RÉGULATEUR ANNUAIT LE GAIN** (les PV
      suivaient realDps : le pic était avalé en secondes) — `EVO_GAIN`
      (dps.js, rapport MESURÉ au stand par évolution) : les PV des ennemis ET
      des boss se calculent sur realDps()/EVO_GAIN tant que l'évolution est
      tenue, le pic du joueur EST gardé toute la partie. **③ LA FAMILLE BOMBES** (cryo · kamikazes) : rayon ×1,5, morsure
      ×2 AU CŒUR dans blastAt, CHUTE EN COURONNE QUADRATIQUE au bord
      (1,5 − 0,7×(d/r)² — la formée n'encaisse plus la zone PLEINE), FX
      d'explosion (éclats + son grave + secousse) ; les DRONES KAMIKAZES se
      reconstruisent en 1,2 s. **④ LA MISE EN SCÈNE** : à la prise — flash
      doré, nom de l'évolution en grand (toastEvo / #evo-toast), son lourd ;
      re-prendre la carte d'origine RENFORCE l'évolution (+15 %/exemplaire,
      écrit sur la carte). **⑤ ÉTALONNAGE AU STAND** (docs/stand-x16i.json,
      build moyen — causes racine trouvées : la REF X14d DU BÉLIER ÉTAIT
      PÉRIMÉE — 78 là où 477 se mesurent aujourd'hui, le « ×14 » des cônes
      était un FANTÔME de référence ; les RAYONS des drones (portée 120 px) ne
      PORTAIENT PAS jusqu'aux cibles du stand → la portée couvre LA COLONNE
      ENTIÈRE (640 px — à 360, la MOITIÉ HAUTE de l'écran était HORS de portée :
      en vague les ennemis descendaient du HAUT hors des rayons) + fenêtre
      RAY_WIDE ; traîners et colonnes vides → CHASSE : un drone dont sa colonne
      est vide se PLACE SOUS sa proie et tire MÊME EN VOL ; RAY_HITS : 3
      morsures EMPILÉES max par volée (au stand il n'y en a jamais 3 par
      colonne : LE TABLEAU NE BOUGE PAS) ;
      les missiles PERCE REPEUPLAIENT les arcs à chaque ennemi traversé → UNE
      fois par missile (b.zaped) + chute ×0,2/saut ; la gerbe d'ÉCLATS portait
      SEULE la sur-morsure de la CRYO en formée → ×0,86 + le levier asymétrique
      CRYO_CORE (le cœur mord ×3,4 : la cible unique vit DANS sa propre
      détonation, la formée survit sur la couronne)).
      Tableau FINAL (single · formation) : laser ×2,33/×2,34 · aiguilles
      ×2,13/×2,42 · nuée ×2,16/×2,19 · misis ×2,20/×2,57 · éclairs
      ×2,19/×2,49 · glace ×2,16/×2,33 · flammes ×2,35/×2,20 · onde-bélier
      ×2,30/×2,15 · drones-laser ×2,28/×2,55 · kamikazes ×2,08/×2,58 ·
      onde-démo ×2,58/×2,08 · cryo ×2,02/×2,56 — **12/12 DANS LA BANDE**.
      **⑥ LE BANC DES VAGUES** (docs/x16i-wave.json — vagues ordinaires 11-20,
      la vague 10 EXCLUE car vague de BOSS ; les boss 15/20 comptés À PART) :
      temps MOYEN de nettoyage SANS → AVEC l'évolution et le gain — laser
      949→63 s (−93,3 %) · aiguilles →121 s (−87,3 %) · nuée 139→37 (−73,7 %)
      · misis →75 (−46,5 %) · éclairs 2515→337 (−86,6 %) · glace →371 (−85,3 %)
      · flammes 177→69 (−61,1 %) · onde-bélier →38 (−78,5 %) · drones-laser
      133→50 (−62,6 %) · kamikazes →53 (−60,2 %) · onde-démo 123→34 (−72,5 %)
      · cryo →49 (−60 %). **12/12 AU-DESSUS DE −35 %**. Les runs de base
      portent leur propre fenêtre mesurée — la Flèche sans évolution reste 949 s
      sur sa vague 11 et le Ricochet 2 515 s : c'est LE gouffre que les
      évolutions combles. **⑦ OUTILS + SIGNAUX X16K-BIS** : le banc de vagues mesure les vagues
      11-20 (la vague 10 EST une vague de boss ; les boss 15/20 comptés À PART
      via leur horloge) ; TOUT banc force chaque évolution sur SON vaisseau
      (&ship= — miroir de la table EVOLUTIONS) ; `prewarmEvoSprites()` cuit les
      sprites d'évolution AU PRÉCHAUFFAGE (fins des canvas tardifs — canvas
      run +0). Signaux : banc de boss SUR LES 12 ÉVOLUTIONS (boss-stability,
      16 passages) → **0 erreur** · stability 30 s SPEED=1 avec &evo=laser puis
      &evo=cryo → 0 erreur, 60 fps · module-check (28 vérifs) et mult-check
      (flotte ≥ 60 %) → **0 échec**. Captures EN ACTION `docs/x16i-<id>.png`
      ×12. GAME_VERSION 0.32.0. ✅
- **PHASE X16k-bis** — « LE JEU PLANTE À CHAQUE IMAGE QUAND ON GÈLE UN BOSS »
      — X16k avait ajouté `addFrost()` à Enemy… PAS À Boss : toute source de
      gel qui touchait un boss levait `TypeError: e.addFrost is not a function`
      (gelTouch) ; la boucle avalait l'exception (frameError) mais L'IMAGE ÉTAIT
      PERDUE — les tirs du joueur n'étaient plus nettoyés (sh 143 → 6 400 en
      45 s), le boss ne perdait presque plus de vie, le jeu saccade (« de gros
      freezes sur les boss »). **① CORRECTIF** : `Boss.addFrost(v)` — LA MÊME
      logique qu'Enemy (jauge bornée à 1, horloge de fonte remise à zéro, UN
      éclat de cristaux au franchissement de FROST.CRISTAL) ; le boss lit sa
      jauge dans swarm.update (plancher 70 % — FROST.BOSS_MIN conservé).
      `FROST_HOOK` DÉMÉNAGE dans constants.js (côté sa table) : boss.js le lit
      SANS recréer le cycle d'imports. **② AUDIT DES CIBLES DE GEL** : tout ce
      qui reçoit `addFrost` — ennemis ordinaires, élites, ESCORTES, COLOSSE
      (corps ; ses canons ne sont jamais des cibles directes), BOSS, le OWNER
      d'une orbe (colosse/tourelles — gardé par `o.owner && !o.owner.dead`),
      les MANNEQUINS du stand (nés de `makeEnemy`) — EST une instance Enemy ou
      Boss : plus aucune méthode manquante. **③ LE BANC DES BOSS GELÉS**
      (`tools/boss-stability.cjs`) : le banc de stabilité ne gelait JAMAIS un
      boss — il joue désormais les vagues 5 · 10 · 15 · 16 en build=max (GEL lv5
      actif) PLUS un passage par évolution de gel (`&evo=glace · cryo · onded ·
      ondeb`), ÉCHEC au moindre frameError ; il exige que le boss APPARAISE et
      que sa vie BAISSE. DÉSORMAIS CE PASSAGE FAIT PARTIE DES VÉRIFICATIONS.
      SONDE du bug (`?bench&mortal&cards&aim&wave=15&d=3.4&build=max`, 60 s à
      SPEED=1) : **0 erreur** (contre 617 en 12 s avant), sh STABLE (< 400 —
      pic ~190), la vie du boss baisse normalement et `fCk = 0,70` se lit
      (jauge saturée + plancher X16j). Stability 30 s à SPEED=1 : 60 fps,
      0 erreur. GAME_VERSION intacte — la phase X16i en cours s'en charge. ✅
- **PHASE X16k** — v0.31.5 : « LE GEL DEVIENT UNE JAUGE » — retour joueur :
      *« ils deviennent tout blancs et je n'aime pas »*, *« à moitié hors de
      l'écran, difficiles à atteindre gelés »*, *« le gel ne doit pas ARRÊTER
      le déplacement — une jauge invisible, de plus en plus lent »*. **① LA
      JAUGE DE GEL** (`FROST` dans `src/constants.js`, table de valeurs de
      DÉPART) : `figeT`/`slowT`/`slowF` (et le latch + l'immunité 4 s du boss)
      SONT MORTS — chaque ennemi et chaque boss porte une jauge `frost` 0→1
      INVISIBLE ; les onze sources AJOUTENT (`Enemy.addFrost`) : GEL +0,12 ·
      STASE/ondes +0,35 · BOMBE CRYO/gel global +0,5 · CRASH LOURD/CHAÎNE
      GLACÉE/GLACE +0,25 · MIROIR GELÉ +0,35. La jauge FONDT de 0,25/s après
      0,5 s sans gel frais. Vitesse locale (déplacement ET cadence) =
      1 − 0,75 × frost pour un ordinaire (plancher 25 % — il bouge TOUJOURS),
      1 − 0,3 × frost pour un BOSS (plancher 70 % — X16j conservé) ; les bonus
      sur cible gelée (CRYO_HOOK +25 %, quadW) s'ouvrent dès frost ≥ 0,3.
      **② GEL DISCRET** : les teintes X16j (25 %/45 % + reflets blancs —
      coque BLANCHE, refusée) laissent place à UNE teinte bleu glacier
      `#8fd3ff` en 'source-atop', CUITTE en 3 paliers (6 %/12 %/18 %) choisis
      par image (pool néon ET réaliste) ; au dépassement de 2/3, UN éclat de
      cristaux bleus (FROST_HOOK — une fois, pas en boucle). **③ COQUE ENTIÈRE
      DANS L'AIRE** : une fois entré, tout ennemi garde sa coque entre w/2 + 6
      et W − w/2 − 6 (élites larges, zigzags, drifters, escortes et boss qui
      glissent compris) ; les entrées latérales gardent leur trajectoire
      d'arrivée puis sont ramenées dans l'aire en 0,5 s (`enterT`). SONDES
      (`tools/x16k-probe.cjs`) : vitesses relatives 0,91/0,73/0,46/0,25 aux
      paliers 1/3/6/10 tirs GEL — et le plancher 0,7 du boss ; bords à
      SPEED=4 sur 3 vagues : 0 image hors de l'aire après entrée. Captures
      `docs/x16k-gel.png` + zoom ×3 `docs/x16k-zoom-gel.png` LUS : les gelés
      gardent leurs couleurs, juste un voile bleuté. ✅
- **PHASE X16j-bis** — v0.31.4 : « CORRIGER LA CUISSON DES COQUES » — retour
      joueur (zooms ×3 `docs/x16j-defaut-*.png`) : CHAQUE vaisseau traînait
      **une copie agrandie et rognée de lui-même en bas à droite** et des
      **contours filaires décalés en haut à gauche**. Trois causes dans la
      cuisson X16J : `p.n` était dessiné DANS LUI-MÊME sous la transformation
      ×2 (la copie faisait 4S) ; le brouillon `rimCv` ne rétrécissait JAMAIS
      (pour un sprite plus petit, TOUT le brouillon était réduit → liseré
      décalé vers le haut à gauche) ; « silhouette moins sa copie réduite »
      n'est pas une érosion. **CORRECTION** (`src/eres.js`) : la cuisson
      travaille en PIXELS RÉELS (W = p.n.width) SANS transformation, sur
      DEUX brouillons W×W (`rimDrafts` — naissent AU PRÉCHAUFFAGE, puis
      redimensionnement seul ; `width = W` les vide) : silhouette A ← p.n
      teintée (rimCol pour le liseré, encre `rgba(3,7,18,0.5)` pour l'ombre),
      B ← A à 8 décalages de ±1,5 px (×2 si W = 2S) MOINS la coque → il ne
      reste que l'ANNEAU extérieur du contour ; les deux se composent en
      `destination-over` SOUS la coque (ombre floutée `blur(8px)`, à +4 px —
      la marge S = D + 16 les contient). Le clone garde son écho **α 0,8** :
      redevenu un double NET et discret (le fantôme était la cuisson, pas
      l'alpha — vérifié en jeu). **BOSS-CHECK** (`tools/boss-check.cjs`) : le
      banc n'ACHETAIT JAMAIS — la passe ATELIER (lot MAX) et le bouton FARM
      de fullrun manquaient, l'or restait mort (or = 0 du spawn au chrono) ;
      la passe est rejouée à chaque sonde, comme la fullrun. Visée (`&aim`)
      et `build=max` vérifiés AU DÉPART de la vague (sonde : modules lv5 +
      10 cartes posés, bp = 7,45). NOUVEAU TABLEAU : les SIX boss tiennent
      toujours leur chrono (b5… b25 : 90 s, l'architecte 120 s) — le build de
      SAUT (modules+cartes, dps ≈ 80 contre 40 608 PV au plancher) est bien
      plus faible que l'accumulation d'une vraie run ; la fullrun du jour ne
      tue PAS b5 au premier chrono non plus — SPEED=4 : TEMPS ×5 puis MORT au
      6ᵉ assaut (76,9 s ; b10 : TEMPS ×5, MORT à 38,5 s) · SPEED=1 (la
      référence X16h) : TEMPS ×4 puis MORT au 5ᵉ assaut (52,7 s) — les
      « 41-52 s » de X16h étaient la variance du bot, pas une régression
      de l'outil : **l'équilibrage n'est pas touché**. VALIDATION : node
      --check ✓ · stability 30 à SPEED=1 sur 4 vagues (**0 erreur, 60 fps,
      canvas run +0** — les brouillons naissent au préchauffage ; avant le
      correctif la cuisson recréait des canvases en vague : 120→180) ·
      captures `docs/x16j-d3/d4/vaisseau.png` RECAPTURÉES + zooms ×3
      `docs/x16j-zoom-coques.png` / `docs/x16j-zoom-vaisseau.png` (**LUS** :
      plus aucune copie ni contour décalé — un liseré fin collé au contour,
      une ombre douce juste en dessous). ✅
- **PHASE X16j** — v0.31.3 : « BANCS ACCÉLÉRÉS + LISIBILITÉ » — retour joueur :
      *« on dirait qu'ils sont transparents »*, *« le gel sur les boss ne fait
      plus rien »*, *« enlève les cercles autour de mon vaisseau »*. **⓪ BANCS
      ACCÉLÉRÉS** : `&speed=N` (1–8) — la boucle de main.js fait N mises à jour
      de simulation par IMAGE avec UN seul rendu ; `benchT`/`runClock` avancent
      de N × dt (le jeu hors banc est intouché, la musique reste en temps
      réel). `SPEED=` sur tools/fullrun.cjs et tools/stability.cjs (poll du
      harness divisé par N). NOUVEL OUTIL tools/boss-check.cjs : les vagues de
      boss 5/10/15/16/20/25 en séquence (`&wave=N&aim&speed=4&build=max`) —
      btk, issue du chrono et vitesse minimale de CHAQUE boss en < 5 min
      RÉELLES (mesuré : 125–170 s pour les six). Vérifiés sur 300 s de jeu :
      transitions de vagues à ±1–10 % près (RNG de draft), TTK boss 5 **88,6 →
      88,4 s**, vague 5 nettoyée en **107,2 → 107,3 s**, vague atteinte 8 vs
      ≥ 9 — et les deux bugs du SPEED=4 de la veille CORRIGÉS (l'achat auto
      et la cadence vivent en `wdt`/temps de simulation, plus d'images ni de
      500 ms réelles ; sonde dédiée tools/x16j-cadence.cjs : 19,7 vs 22,6
      plombs/s au même benchT — l'écart est le RNG du build). GAIN : un banc
      simule ~3,2× plus de secondes de jeu à wall égal (950 s simulées en
      240 s réelles contre ~300 s — le plafond de dt 33 ms et le rendu
      bornent au-dessous de ×4). **① VAISSEAUX OPAQUES ET CONTRASTÉS** : les
      causes de « transparent » étaient (a) des SPRITES CUITS TROP SOMBRES sur
      le décor, (b) les états translucides à α 0,35/0,6 (clignotant
      d'invincibilité, FANTÔME) et (c) le VAU-DEVANT des halos/anneaux. À la
      CUISSON (eres.js — jamais par image) : +15 % de luminosité, +20 % de
      saturation, liseré de 1,5 px à la couleur de faction à 60 % (joueur :
      blanc bleuté) et ombre portée douce sous la coque ; clignotant remonté à
      0,5 et FANTÔME à 0,75 ; ennemis ordinaires +15 % À L'ÉCRAN (table
      ENEMY_TYPES — sprites, boîtes et barres suivent). **② LE GEL DES BOSS
      RALENTIT, IL NE FIGE PLUS** : figeT/slowT sur un boss deviennent un
      ralentissement au PLANCHER de 70 % (`BOSS_CHILL_FLOOR`), tirs et patterns
      continuent à ce plancher ; premier gel → verrou (`chillLatch`) + IMMUNITÉ
      de 4 s (`BOSS_CHILL_IMM`), les gels posés pendant tombent à plat ;
      CRYO_HOOK/quadW restent valables (figeT coule). STASE, onde de choc,
      BOMBE CRYO et Bastion passent par la MÊME règle (le contrôle de
      swarm.update) ; les ennemis ordinaires gardent leur gel ×0. SONDE
      (tools/x16j-probe.cjs) : chemin parcouru gel/sans-gel = **70 % pile**,
      24 tirs posés en 12 s sous gel. **③ RIEN AUTOUR DU VAISSEAU** : le halo
      rond (X18b), l'ARC du déflecteur, les anneaux de boosts/capsules/cartes
      ont quitté le DESSIN — leur lecture vit dans les icônes de la barre du
      haut et une TEINTE BRÈVE (0,3 s, `ship.pickT`) au ramassage ; gardés :
      drones du Porte-essaim, ailiers et la jauge de geste SOUS la coque.
      **④ CURSEUR** : `body[data-state="playing"] #game { cursor: none }` —
      il revient dans tous les autres états (menus, forge, atelier, PAUSE,
      fin, boutons du HUD). **⑤ GEL DES ENNEMIS DISCRET** : l'ellipse verte et
      le carré de givre sont MORTS — la coque se TEINTE bleu glacier par
      VARIANTE CUITE au pool (ralenti ≈ 25 %, figé ≈ 45 % + reflets), zéro
      filtre par image. VALIDATION : node --check ✓ · stability 30 à SPEED=1 →
      **60 fps, 0 erreur** ✓ · boss-check : six bosses JAMAIS sous 70 %
      (btk 90/90/90/120,5/90/90 s — le chrono X16h tient) ✓ · captures
      docs/x16j-d3.png, x16j-d4.png (ennemis nombreux dont gelés),
      x16j-vaisseau.png (3 capsules + 2 boucliers + 5 ailiers : le vaisseau
      et ses ailiers seulement), x16j-boss-gel.png (boss ralenti qui tire) ✓.
- **PHASE X16h** — v0.31.2 : « LES BOSS DURENT, LEUR MUSIQUE DÉMARRE TOUT DE
      SUITE » — retour joueur : *« je n'ai pas le temps d'écouter la musique des
      boss, il meurt avant »*. Un boss doit être un VRAI combat d'environ 45 s
      et sa musique doit être là dès qu'il apparaît. **① DURÉE DE COMBAT** : le
      régulateur `REGUL.bossK` (dps.js, `noteBossFight`) visait 25 s — la cible
      devient **BOSS_FIGHT_TARGET = 45** (constante nommée, plus de nombre en
      dur) ; clamp [0,8 ; 5], plancher table et filet anti-mur CONSERVÉS.
      **② VERROUS DE PHASE (garantie INDÉPENDANTE du build)** :
      `BOSS_GATES = [[0,66 ; 14], [0,33 ; 28]]` (boss.js) — un boss ne peut
      PAS descendre sous 66 % de sa vie avant 14 s de combat, ni sous 33 %
      avant 28 s — temps compté depuis qu'il est ATTAQUABLE (`fightT` : la
      phase `enter` mord mais n'ouvre aucun verrou — pas l'annonce). Le surplus
      de dégâts est ABSORBÉ : petites étincelles BLANCHES sur la coque + chiffre
      de dégâts GRIS (`BOSS_HOOK` câblé dans main.js — atlas gris n°7, école
      ARMOR_HOOK) : le joueur lit « BLINDÉ ». Le verrou ne s'applique PAS au
      filet anti-mur : le chrono coule pareil (`bossTimeout`), un joueur qui
      échoue n'est jamais bloqué plus longtemps ; `noteDamage` entend le surplus
      absorbé — le régulateur ne ment pas. **③ MUSIQUE IMMÉDIATE** :
      `musicBoss(true)` (audio.js) attendait une mesure de caisse claire PUIS
      une mesure entière (`mGateStep = b1 + 16`) — jusqu'à ~3 s de silence
      épique à 170 BPM. Le roulement part DÈS L'ANNONCE (`mSnareRoll(mNextT)`)
      et le mode boss entre à la mesure SUIVANTE (`mGateStep = b1`) — vérifié :
      l'appel vit dans `swarm.onWave`, AU DÉBUT de l'annonce (au côté du
      `bossWarn`), jamais à la fin de l'entrée du boss. **④ CHRONO ≥ 2× LA
      CIBLE** : `BOSS_TIME` 45 → **90 s**, `BOSS_TIME_ARCH` 75 → **120 s**.
      **⑤ FIX DE SONDE (trouvé en banc)** : `__probe` définissait `bm` DEUX FOIS
      (le maxHp du boss, puis la cible de bombardement — la dernière gagnait) :
      le suivi des boss de fullrun (`p.bm > 0` / `=== 0`) ne tirait JAMAIS —
      tous les boss s'affichaient « BOSS 1 » et le tableau par boss du rapport
      était VIDE (depuis X16e/g). La cible s'appelle `bmt` (tools/x16g-probe.cjs
      suit) ; `bm` est rendu au maxHp du boss.
      VALIDATION : node --check ✓ · stability 30 → **0 erreur** (4 vagues) ·
      sonde X16h (`tools/x16h-probe.cjs`, 8 annonces) : mode « boss » atteint en
      **513-632 ms** en régime (moyenne ≈ 0,67 s ; 7/8 < 1,5 s — le seul
      dépassement, 1636 ms au démarrage à froid, reste SOUS la borne
      structurelle d'UNE mesure du tempo vague ≈ 1,71 s ; avant X16h : jusqu'à
      ~3,4 s) · capture `docs/x16h-boss.wav` (le mode boss S'ENTEND) ·
      **banc fullrun 1500 s** (FLÈCHE chaleur 0, `&wave=1&aim`) : **vague 20
      atteinte**, 0 erreur — TTK par boss : **b5 = 41,2 s ✓ · b10 = 90,5 s ⏱
      puis 81,4 s (MORT au 2e assaut — le filet prend la relais) · b15 =
      52,3 s ✓ · b16 (L'ARCHITECTE) = 49,7 s ✓ — chrono 120 s LU au banc ·
      b20 = ⏱ ×2** (le mur du TISSERAND : 2,2 M PV contre le DPS du bot —
      précédent X16c « jusqu'à 7 chronos », il atteint sa phase 2 avant
      d'expirer). Les MORTS dans la bande [35 ; 60] : **3 sur 4** ; les
      CHRONOS viennent du mur de table vs le DPS du bot (jamais des verrous —
      un premier banc avait même mort b5 à ~80 s : la variance de build du
      bot paie au plancher, comme X16f-bis l'avait mesuré). Erreurs page : 0.
      ✅
- **PHASE X14e** — v0.31.1 : « TOUTE LA FLOTTE PROGRESSE ÉGALEMENT » — la
      question du designer : *chaque vaisseau mord-il vraiment sur l'ATELIER,
      les HÉROS, les COMPÉTENCES, l'ARBRE ✧, les RELIQUES, les CARTES, le COMBO
      et la MAÎTRISE ?* NOUVEAU BANC `tools/mult-check.cjs` : table SOURCE ×
      VAISSEAU (16 sources — atelier canon/cadence/armement · héros palier 25 ·
      FRAPPE/MAIN D'OR/CLONE/CRI niv.3 · AFFÛTAGE/TIR PRESSÉ/CRITIQUE ·
      reliques +50 ◆ · cartes épiques PUISSANCE/CADENCE · combo ×8 · maîtrise
      niv.1→MAX) sur le stand de tir X14d en cible unique : ÉCHEC si un
      vaisseau tombe sous 60 % du rapport de la FLÈCHE pour la même source.
      **AVANT** : 96 runs — 0 échec, MAIS la ligne AFFÛTAGE donnait ~×1,0 à
      4 vaisseaux sur 6 : le banc fumait un trou À LA RACINE. **CORRECTIF
      RACINE** (`player.js` `shoot()`) : le calcul commun lisait
      `s.dmg × upDmg × atlDmg × dmgAct` — SANS `treeFx.dmg` : les canons
      missile · bille · obus · salve · rafale ignoraient l'ARBRE ✧ AFFÛTAGE
      (les drones, la charge du Bélier, l'aura, le clone et la frappe lisaient
      `shotBaseDmg()` et mordaient — les six vaisseaux ne partageaient PAS
      une seule loi). Désormais : `shotBaseDmg() × dmgAct` — UNE loi, tous
      les canons. **APRÈS** : 0 échec et des lignes HONNÊTES — AFFÛTAGE
      ×1,14…×1,17 (théorie : ×1,15) partout ; TIR PRESSÉ et CRITIQUE mordent
      aussi ; combo/main d'or/cri restent à ×1 (honnête — score et or, pas
      des dégâts). **ERGONOMIE BANC** : params `&src=<id>` (UNE source à
      valeur fixe — table data-driven `SRC_APPLY`) et `&mast=N` (force la
      maîtrise) ; alias court `SHIP` d'env pour `fullrun.cjs`. **NODE-SAFE** :
      `eres.js` garde le `location` du banc (Node sans DOM ne meurt plus au
      chargement — `module-check` restauré : 28 vérifs, 0 échec).
      **FULLRUNS LONGUES** (brief §3 — seul V.dmg bouge, 2 tentatives par
      vaisseau) : Traqueur `dmg` 1,78 → **3,56** (mur : vague 29 → **35** ;
      ×8 RETOMBÉ à vague 20 — le régulateur dynK engraisse les vagues dès que
      le TTK passe sous 1,2 s et TISSERAND a mangé 1 000 s d'un seul combat) ;
      Bélier `dmg` 2,2 → **13,2** (mur : vague 23 à ×1 · 34 à ×3 — monolith
      279→21 s, matriarcha 498→210 s — puis **45** à ×6 : la vague 10 tombe
      de 498 à 25 s, mais dynKBoss grimpe à 18 et TISSERAND coûte encore
      222 s). La cible ≥65 n'est PAS tenue par
      V.dmg seul : le mur est MAINTENANT le CHRONOS DES BOSS — les régulateurs
      dynK/dynKBoss paient la durée réelle du combat, l'élasticité de V.dmg
      devient logarithmique. Les deux vaisseaux perdent 0 vie : le mur est du
      TEMPS, pas de la survie — prochaine phase si le joueur veut plus haut.
      `stability.cjs 30` : 0 erreur, 60 fps. ✅
- **PHASE X16d** — v0.31.0 : « LES ÉVOLUTIONS DE PROJECTILES » — RÈGLE validée
      par le joueur : qu'une carte passe **ÉPIQUE à la FORGE** et qu'elle
      déclenche une évolution DE SON vaisseau, **l'écran de forge suivant
      propose AUSSI la carte « ÉVOLUTION : <nom> »** (dorée, GROS pictogramme
      du nouveau tir). La prendre **TRANSFORME le tir jusqu'à la fin de la
      partie** — UNE SEULE évolution par run (les autres ne sont plus
      proposées). Table **data-driven `EVOLUTIONS` dans vaisseaux.js** :
      `{ ship, carte, nom, phrase, gun }` (+ id pour le banc). LES 12 (2 par
      vaisseau) : FLÈCHE — CADENCE → **LASER** (rayon continu vertical qui
      traverse tout tant que le tir est tenu, dégâts/s = k × la DPS de la
      salve `ship.salveDps()` — le SURRÉGIME l'ÉLARGIT 4 → 12 px) et
      MULTI-TIR → **ÉVENTAIL D'AIGUILLES** (9 aiguilles fines ±35°, chacune à
      50 % — spec 30 %, ÉTALONNÉES au STAND : l'éventail large ne voit qu'~3
      aiguilles sur une cible unique lointaine — et PERCENT 1, au poids
      fragile de −82 % ; TROP FINES pour ricocher) ; TRAQUEUR — MULTI-TIR →
      **NUÉE DE MICRO-MISSILES** (8 petits guidés à 34 % — spec 24 %,
      étalonné — la CIBLE les attire tous) et ÉCLAIR →
      **MISSILES ÉLECTRIQUES** (à l'impact, un éclair SE RÉPART sur 3 ennemis
      proches — ~42 % au TOTAL) ; RICOCHET — ÉCLAIR → **ÉCLAIRS** (la bille
      devient un arc instantané qui saute jusqu'à 5 ennemis, −15 %/saut — la
      PARADE reste) et GEL → **GLACE** (billes de gel : gèlent 1,5 s et SE
      BRISENT en 3 éclats à 35 % au dernier rebond) ; BÉLIER — PUISSANCE →
      **LANCE-FLAMMES** (cône continu ±12° qui TRAVERSE tout — le 1er mord
      plein puis −80 %/ennemi, école PERCE ; portée 290 px ÉTALONNÉE au STAND
      où les mannequins vivent à 250-320 px — en REAL l'ennemi arrive à
      ≤180 px et le cône y dévore ; la CHARGE au relâcher reste et le cône
      mord PENDANT la ruée) et STASE → **ONDE DE CHOC** (cône d'onde 270 px,
      même école + fige 0,4 s, PAS de poussée) ; PORTE-ESSAIM — CADENCE →
      **DRONES LASER** (en ASSAUT les drones restent en formation et tirent
      des rayons de 120 px au lieu de foncer) et DÉTONATEUR → **DRONES
      KAMIKAZES** (le drone qui touche EXPLOSE — zone 50 px ×2,2, spec ×3
      étalonnée : en cible unique les six drones re-tombaient sur la même
      proie — puis se reconstruit 2 s, alvéole rallumée) ; DÉMOLISSEUR —
      STASE → **ONDE DE CHOC** (la détonation ne lance plus d'éclats : une
      onde 90 px porte SEULE — ×7,5 au 1er maillon puis −80 %/ennemi, spec
      ×1,4 étalonnée : l'onde REMPLACE les éclats — et fige 1 s) et GEL →
      **BOMBE CRYO** (chaque explosion gèle la zone 3 s — `CRYO_HOOK` :
      +25 % de dégâts sur les gelés). TOUTES passent par le **calcul commun
      des dégâts/cadence** (X14d/X14e — `salveDps()` est la même loi que
      `shoot()`) : modules et cartes continuent de s'appliquer. Sprites/effets
      **CUITS** (rayon en 5 largeurs, cônes en 3 frames vacillantes, aiguilles
      / gel / micro-missiles dans `BULLET_SPRITE_LIST` via `addBulletRects`) —
      zéro gradient par frame, ZÉRO allocation dans la boucle (pools ARC/RAY/
      CÔNE fixes, scratch de tri du rayon). **INTERFACE** : l'évolution active
      en HAUT du panneau MON BUILD (pictogramme + nom + phrase, elle pèse
      0,45 point) ; sur l'écran de choix des vaisseaux, chaque carte montre en
      petit « Évolutions : LASER · … ». **OUTILS** : `&evo=<nom>` force une
      évolution au banc ; `tools/stand.cjs evo=<id>` mesure le pair contre
      son REMPLACANT (les 12 fusionnent dans `docs/stand-x16d.json` ; LA base
      `stand-x14d.json` a été RÉGÉNÉRÉE — elle datait d'avant X16a-c et
      faussait les ratios). **VALIDATION** : node --check ✓ · stability 30 s
      sur les 12 évolutions (0 erreur, 60 fps, canvas run +0) · STAND de tir :
      chaque évolution entre ×0,9 et ×1,4 du tir qu'elle remplace (cible
      unique ET formation, build moyen — les constantes de morsure sont
      étalonnées ICI) · captures `docs/x16d-<nom>.png` ×12. ✅
- **PHASE X16b** — v0.30.1 : « LES BOUCLIERS DEVIENNENT DES VIES EN PLUS » —
      retour joueur : « le système de bouclier est cool mais je n'ai pas l'impression
      qu'il serve à grand-chose ; je veux le garder mais comme une vie en plus,
      max 2 boucliers en simultané ». BOUCLIERS_MAX = 2 (constants.js — data-driven) :
      le CHRONOMÈTRE d'arc est MORT (arcT, DEFLECT.BOUC_T, BARRIÈRE, COQUILLE,
      l'amélio « +3 s d'arc »). Un bouclier TANT QU'IL RESTE : quand un ennemi
      touche le bas, il saute À LA PLACE d'une vie (éclat bleu sur la ligne + son) ;
      tant qu'il en reste UN, l'arc bleu ± WIDE ° entoure la coque et RENVOIE les
      tirs (un tir renvoyé ne casse pas le combo et ne consomme rien). Sans
      bouclier, être touché remet le combo à zéro (règle actuelle — inchangée).
      Sources : la CARTE BOUCLIER (X16a, filière boss/3 vagues) et la capsule
      (+1 bouclier) ; hangar, NOYAU D'ORBE et le nouveau nœud ✧ « BOUCLIER DU
      DÉPART » donnent des boucliers AU LANCEMENT (plafond compris). HUD :
      ♥♥♥ puis des hexagones bleus ⬢⬡ (vides quand ils manquent). Au passage :
      la forge n'affiche plus « ++40 % » (un seul signe +), et les finitions
      X19 des captures d3/d4 — boutons habillés comme les panneaux (néon → holo
      → métal → cockpit), ≥ 10 px de respiration dans la barre du haut, métal
      des grands panneaux assombri (brightness 0.6). **OUTILS** : `x16b-shot.cjs`
      (capture du HUD + banc « 2 boucliers sautent puis 1 vie »). ✅
- **PHASE X17** — v0.30.0 : « MUSIQUE ROCK / MÉTAL, ÉPIQUE AUX BOSS » — retour
      joueur : « une musique plus rock/métal et plus épique pour les boss ».
      src/audio.js SEUL (ses appels de piste dans main.js) : l'ARCHITECTURE du
      séquenceur X13f tient (16 pas data-driven, transitions quantifiées,
      sidechain, anneau horodaté) — INSTRUMENTS et MOTIFS changés : guitare
      rhythmique (power chords — 2 scies ±7 cents + quinte, passe-haut 90 Hz →
      WaveShaper tanh gain 30 → passe-bas 3,2 kHz → pic « cab » 1,8 kHz ;
      palm-mute = enveloppe 60-90 ms + passe-bas 900 Hz), basse (scie + sub
      sinus à l'octave, saturée, suit les riffs), batterie (kick 150→45 Hz en
      80 ms + clic, caisse claire bruit 1,8 kHz + sinus 190 Hz, charleston
      8 kHz/30 ms, crash 1,2 s), LEAD saturé à vibrato et NAPPE chœur/cuivres
      (boss seuls). VAGUES : 140 BPM mi mineur — riffs de 4 mesures en croches
      palm-mute + accents power chords, 3 variations qui TOURNENT, intensité
      +1 cran toutes les 10 vagues (charleston → ride, plus de double pédale).
      BOSS : 170 BPM ré mineur HARMONIQUE — double pédale galopante continue,
      lead + chœur/cuivres ; sous 50 % de vie BREAK de 2 mesures (guitare
      grave + crash) puis reprise plus intense. Entrée de boss = montée de
      caisse claire ; fin de vague = accord tenu + crash. Mixage : −6 dB sous
      les effets, compresseur maître doux ; M et le bouton ♫ coupent tout.
      Écoutes HORS LIGNE : docs/x17-vague.wav + docs/x17-boss.wav (banc
      `tools/x17a-audio.cjs`, rendu OfflineAudioContext via `renderMusicOff`
      — l'état vivant du jeu est restauré, vérifié au banc). ✅
- **PHASE X19** — v0.29.0 : « L'INTERFACE ÉVOLUE AVEC LES VAISSEAUX » — l'habillage
      du HUD suit le réalisme `d` de src/eres.js, validé par le joueur sur la
      maquette (sprites-claude/ui/progression.html) : chaque panneau d'une
      partie porte QUATRE calques CSS superposés — néon · hologramme (bleu +
      lignes de balayage + coins coupés) · métal (border-image ere3-*) ·
      cockpit (border-image ere4-*), pesés clamp(2 − d) / triangle(1, 2, 3) /
      triangle(2, 3, 4) / clamp(d − 3). Les poids vivent en variables CSS sur
      :root, ÉCRITS UNE FOIS par vague (hook `ereSetSkinHook`, appelé depuis
      `ereOnWave`) et se mélangent en CSS (`--skin-t` : 1,5 s ; 2 s sur le
      fondu néon → hologramme de la vague 9) : ZÉRO coût par image. MÊME
      disposition, MÊMES tailles, MÊMES polices dans toutes les ères — seul
      l'HABILLAGE change ; les chiffres gardent leur contraste fort. Les menus
      HORS partie (titre, chantier naval, codex) restent néon ; « Graphismes :
      Classiques » garde le néon. Textures copiées dans `assets/interface/`.
      Captures `docs/x19-d0…d4.png` (outil `tools/x19-shot.cjs`, écran de
      carte ouvert à d = 0 / 2 / 2,5 / 3 / 3,5 / 4) ; stabilité 30 s : zéro
      erreur, 60 fps. ✅
- **PHASE X16g** — v0.26.5 : « IL FAUT BOUGER » — retour joueur : « je
      récupère assez de bonus triple au début de la partie, je me pose au
      milieu de l'écran sans bouger et je termine le jeu juste en laissant le
      doigt sur le clic… c'est beaucoup trop simple ». Diagnostic : (a) TRIPLE
      montait jusqu'au niveau 7 — 9 tirs dont l'éventail couvrait TOUT
      l'écran (plus besoin de viser) ; (b) RIEN ne menaçait un vaisseau
      immobile au centre : les tirs tombaient droit, les ennemis descendaient
      sans le chercher. **Cinq décisions** : 1 · **TRIPLE PLAFONNÉ À 3** —
      `SHOTS_BY_LEVEL = [1, 3, 4, 5]` (au plus 5 tirs), `MODULES.triple.max
      = 3` : TOUTES les variantes par vaisseau suivent (le plafond est partagé
      — missile/bille/obus lisent le même niveau) et l'éventail se resserre à
      **±12°** au total ; les capsules ramassées AU-DELÀ DU MAX paient en OR
      (la horloge, elle, REPLECTE toujours — école « capsules pleines »). 2 ·
      **TIRS VISÉS** : UN RÔLE par tireur, tiré une fois au premier tir — 40 %
      visent la position ACTUELLE du joueur, **15 % (vague ≥ 10)** sa position
      anticipée de 0,4 s (`ship.pvx/pvy` : la vélocité RÉELLE de la frame —
      clavier, pointeur et ruée compris) ; les autres tirent droit comme
      avant. Les orbes visées portent un **LISÉRÉ ROUGE** (sprite cuit). 3 ·
      **LE BOMBARDEMENT ANTI-IMMOBILITÉ** : le vaisseau qui RESTE dans un
      rayon de 70 px pendant 3 s attire une **cible rouge** (cercle pointillé
      qui se resserre, rayon 60 px) SOUS ses pieds ; elle explose 1,2 s plus
      tard — ENCORE dedans : le bouclier (l'arc) encaisse, sinon UNE VIE ;
      ça RECOMMENCE tant qu'il ne bouge pas. Première apparition vague 3 avec
      un texte d'aide UNIQUE (« Bouge ! Rester immobile attire les tirs
      d'artillerie. ») ; jamais dans les 3 premières secondes d'une vague ni
      entre les vagues (les annonces longues rétrécissent désormais — le
      texte tient dans son panneau). 4 · **KAMIKAZES QUI CHERCHENT** : le
      RAIDER (contact) s'oriente vers le joueur avec un virage LIMITÉ à
      **90°/s** — sa trajectoire se lit, l'esquive paie (fini le
      téléporti-x à 175 px/s). 5 · **ENTRÉES PAR LES CÔTÉS** : dès la vague
      6, **25 % de la vague** naît sur un bord gauche/droit (à mi-hauteur
      haute — jamais dans le tiers du bas) et TRAVERSE en diagonale à sa
      vitesse propre (dedans ×0,8 · bas ×0,6) ; sa sortie du bord opposé ne
      coûte rien. VALIDATION : node --check ✓ · stability 30 s → 0 erreur,
      **60 fps** (vague 13 DÉMOLISSEUR — p90 0,5 ms) · sonde « pilote
      immobile » (`tools/x16g-probe.cjs` — banc `&idle` : FLECHE, vague 1,
      TRIPLE niveau 3 FORCÉ, mortal) : **1re vie perdue vague 1 ✓ (< vague
      4) et mort à 14 s, vague 1 ✓ (< vague 8)** — DÈS LE PREMIER ESSAI (la
      réserve « rapproche le bombardement 2,5 s/1,0 s » n'a pas eu à servir)
      · capture `docs/x16g-bombardement.png` (la cible sous le vaisseau). ✅
- **PHASE X16f-bis** — v0.26.4 : « UN RÉGULATEUR DE TEMPS DE VIE AU LIEU DU
      CLIQUET » — la sonde X16f mesurait un ennemi ORDINAIRE à 36 s (vague 8)
      et 221 s (vague 15) alors que la cible est 4-7 s : `playerPower()` étant
      le DPS TOTAL (foule comprise), un tir qui touche N ennemis paie des PV à
      chacun sur N fois ce qu'il encaisse VRAIMENT — et le cliquet ×
      ENEMY_MIN_TTK s'envole. On ne corrige pas ça avec un coefficient : on
      mesure DIRECTEMENT ce qu'on veut régler. **LE RÉGULATEUR** (`dps.js` :
      `REGUL = { k, bossK }`, remis à 1 par `resetDmgRing` — nouvelle partie ET
      saut quantique) : chaque mort d'un ennemi ORDINAIRE paie sa durée de vie
      SOUS LE FEU (du premier dégât reçu — `Enemy.dmgAge` en `hit()` — à la
      mort ; sorties de l'écran, comètes et lanciers hors compte) dans la liste
      de vague ; en fin de vague `spawnWave` prend sa MÉDIANE (si ≥ 8 morts,
       sinon RIEN ne bouge) et fait `REGUL.k *= clamp(UF_TTK_TARGET / médiane ;
       0,75 … 1,35)` — cible UF_TTK_TARGET = 5 s, **plancher 1** : la table fixe
       (realDps) reste le PLANCHER, arrêter de tirer ne rend jamais les ennemis
       plus faibles qu'elle. **LA BORNE HAUTE EST MESURÉE : 1,35 (quatre
       sondes)** — un cap plus haut fait un SPIKE que la médiane paie au carré
       (∝ k^≈2,1 — splash/chevauchement) et qui TRAÎNE en debounce ×0,75/vague
       (sonde #3 : vagues 8/15 à 12,25 / 15,15 s ; sonde #5 : 8,92 / 11,87 s
       après un pic ×11), là où le régime doux SEUL a tenu les deux dans la
       bande (sonde #1 : 5,85 / 4,83 s ✓). **LA VAGUE 3 RESTE HORS BANDE PAR
       CONSTRUCTION** : realDps(3) ≈ 2,5 k — le ring est DILUÉ par les vagues
       1-2 rapides — contre un burst déjà à 8-20 k sous build max ; il faudrait
       k ≈ 40+, et l'entrée au carré (testée à deux caps) est prouvée UTILE
       NULLE : 1,54 s à 6/pas (#4), 1,77 s à 12/pas (#5) — du bruit. La
       DESCENTE reste à 0,75 : pas de yo-yo. Et LE FEED EST STRICTEMENT CELUI
       DE L'ENNEMI ORDINAIRE (l'énoncé : « pas élite/champion/boss/colosse ») —
       un champion ×7+affixes traîne la médiane à lui seul (sonde #4 : vague 15
       fermée à 14,32 s avec k déjà au plancher). Idem pour les BOSS : le
       plancher table évaporait les affrontements sous build max (3,3-7,8 s à
       T=20 — cible [15 ; 40] s) et ×6 ne sauve que le SUIVANT — b5, PREMIER
       affrontement (dbk=1, aucune mesure avant lui), restait à 5,8-5,9 s
       (#4/#5) : **BOSS_TTK_TARGET 20 → 480** (deux modèles d'accord : b5 ≈
       23-29 s ✓ et la chaîne s'auto-équilibre EN SUITE — ttk₁₀ ≈ 25·c₁₀/c₅ ≈
       16 s, T-indépendant ; b15 retenu par le plancher de bossK ≈ 16-20 s ✓),
       et les bornes du régulateur boss passent de [0,7 ; 1,4] à **[0,8 ; 5]**
       (la montée ×1,4/affrontement ne rattrapait jamais un plancher ×5 ; 0,8
       en descente pour qu'un boss au-dessus de la cible ne fasse pas tomber le
       SUIVANT sous 15 s — levier d'itération déjà autorisé par la table
       X13d-bis de boss.js). `hpUnit(w) = realDps(w) × REGUL.k` remplace
       `max(table, ADAPT × playerPower())` — waveHpK et spawnWaveMass se Servent
       comme avant ; **l'OR reste sur la table fixe**. Les cibles solitaires ont
       leur propre régulateur `REGUL.bossK` (cible 25 s ; pas [0,8 … 5],
       plancher 1) mesuré à CHAQUE mort de boss (`noteBossFight`) — un chrono
       RATÉ compte ×1,5 (donc ça BAISSE) ; champions et élites suivent `k`
       (ennemis de vague) avec un plafond de 12 × l'hp relatif d'un ordinaire
       (`ELITE_HP_CAP`), le filet anti-mur X16c-bis reste. `playerPower()` et
       ADAPT sont MORTS (code mort supprimé de dps.js). dynK/dynKBoss se lisent
       AU BANC (`__probe` : `dk`, `dbk` + la médiane archivée `um` et la durée
       de boss `btk` — affichés par fullrun et par tools/x16f-probe.cjs).
       VALIDATION : node --check ✓ · stability 30 s → 0 erreur · sonde X16f-bis
       (build max, aim — RUN FINALE #6) : **boss 10 = 29 s ✓ · boss 15 = 23,1 s
       ✓** — la chaîne dbk CONVERGE vers la cible 25 s (1 → 3,14 → 2,71 → 3,12),
       le régulateur fait son job ; vagues 8/15 = **8,29 / 9,82 s — AU-DESSUS de
       la bande [3,5 ; 8] AVEC dynK AU PLANCHER (1)** : la table FIXE donne
       ~8-10 s sous build max et le plancher interdit de descendre (sondes
       croisées : 5,85-12,25 / 4,83-15,15 s sur six runs — la sonde #1 avait
       les deux DANS la bande, le bruit du banc est ±60 %). Vague 3 = 0,77 s et
       boss 5 = 7,9 s : MÊME mur de dilution (realDps(3) ≈ 2,5 k au ring contre
       un burst de 8-20 k ; premier affrontement sans mesure préalable). Erreurs
       page : 0 · vague 17 atteinte. ✅
- **PHASE X16f** — v0.26.3 : « LES ENNEMIS SUIVENT TA PUISSANCE » — retour
      joueur : « il n'y a que la première vague qui est dure, le reste est très
      simple ». Diagnostic : les PV ennemis se calculaient sur une table FIXE
      (realDps du bot × REF_REAL) qu'un vrai joueur dépasse dès la vague 2-3 —
      ON N'ÉQUILIBRE PLUS SUR LE BOT, on équilibre sur la puissance MESURÉE du
      joueur en cours de partie. `dps.js` mesure désormais `playerPower()` : le
      PIC (cliquet, ne redescend JAMAIS — sinon l'exploit « arrêter de tirer »)
      de la moyenne glissante de DPS depuis le début, remis à zéro avec la
      partie et au saut quantique. L'unité de PV devient
      `hpUnit(w) = max(realDps(w), ADAPT × playerPower())` — **ADAPT 0,9** (la
      sonde a mesuré 3,66 s à 0,8 : les chaînes AoE brûlaient la vague 3 ; le
      joueur garde sa marge, ses améliorations se SENTENT sans trivialisser).
      Payent dessus : les PV de chaque ennemi au SPAWN (canons du colosse
      compris — lus au spawn, un pic n'attrape jamais les ennemis déjà nés), la
      masse de vague côté spawn et le maxHp des boss ; l'OR reste sur la table
      fixe (sinon il explose). Le repli X16e-bis est ANNULÉ (FIRE_MUL ×1,5 ·
      SHOT_VEL_MUL ×1,2 · DESCENT_MUL ×1,25 · ONSCREEN_MAX 60). **Trois
      re-ancrages mesurés par la sonde** (le pic de foule — splash, overkill,
      obus — compte ~5-6× le DPS de DUEL : tout ce qui se joue EN 1-C1 se
      recale) : la table BOSS_SHAPE DESCEND (0,6 en vague 5 → ~0,3 — la sienne
      donnait un mur ×9 en vague 1-5 et des boss qui évaporaient en 20+) ; le
      pool du COLOSSE (corps 46→3, canons ×7→×1 — son siège passait de ~120 s
      à ~950 s) ; et l'invulnérabilité de phase des boss COULE EN TEMPS RÉEL
      (un boss FIGÉ par STASE ne dérémentationnait jamais son invulnT : il
      devenait INTOUCHABLE POUR TOUJOURS à 66 % des PV). Sonde
      `tools/x16f-probe.cjs` (bench AIM + build max depuis la vague 1) : TTK
      moyen d'un ennemi ordinaire aux vagues 3/8/15 = **6,2 s / 36,2 s /
      221 s — ≥ 4 s À CHAQUE vague mesurée, même avec le build fort** ;
      stabilité 30 s : zéro erreur. ✅
- **PHASE X18b** — v0.26.0 : « LES VAISSEAUX DEVIENNENT RÉALISTES AU FIL DES
      VAGUES » — les coques MÛRISSENT avec la run. Une PROGRESSION data-driven
      (`src/eres.js` : table `PROGRESSION`) pilote tout : vagues 1-8 = **ÈRE 1**
      (le néon actuel, INCHANGÉ), puis d un réalisme de 2 (hologramme filaire)
      à 4 (métal détaillé) sur un **cycle de 40 vagues** ; les ≈ 350 images
      (`assets/vaisseaux/` + `index.json`) se chargent EN TÂCHE DE FOND — le
      néon parle tant qu'elles ne sont pas prêtes, et chaque vague ne demande
      que SES étapes (courante + suivante). Les pools de canvases naissent au
      préchauffage puis ne font plus que REPEINDRE (blend des deux étapes
      voisines CUIT une fois par type au début de vague — silhouettes blanches
      et anneaux d'affixe compris) : **canvas run +0** au banc (`d=`/`cycle=`
      en options). Le décor des ères (ere2→3 entre d=2..3, ere3→4 entre 3..4)
      est cuit en BANDE miroir dérivant à 4 px/s SOUS les étoiles, en
      crossfade de 2 s avec les fonds actuels ; le joueur garde son halo de
      couleur, les élites leur anneau. La vague 9 fait le pont néon → d=2 en
      fondu de 2 s, et les QUATRE gestes (ailerons-ouverts, pistons armés,
      anneau fermé, alvéoles vides) ont leur coque propre. Le **SAUT
      QUANTIQUE** scelle chaque cycle de 40 vagues : 1,6 s de pause logique —
      glitch RVB (0,3 s), les vaisseaux se plient en traits lumineux vers le
      centre, flash blanc (0,15 s), bandeau CUIT — adouci par les options
      FLASH/SECOUSSES, AUCUN chiffre ne bouge, la vague suivante repart en
      ÈRE 1. Option « ◆ GRAPHISMES · ÉVOLUTIFS / CLASSIQUES » dans la pause,
      mémorisée (Classiques = toujours l'ère 1). Captures `docs/x18b-v5/v12/
      v24/v38/saut.png` (outil `tools/x18b-shot.cjs`) ; stabilité 30 s à
      d=2,6 puis d=4 : zéro erreur, 60 fps. Au passage : l'étiquette `+N ●` de
      la bourse (X16a2) cuisait un canvas par montant différent — texte fixe,
      le montant vit dans son popup. ✅
- **PHASE X18c** — v0.26.6 : « RIEN NE TOURNE PLUS AUTOUR DU VAISSEAU » —
      correctifs des vaisseaux réalistes (X18b) + décisions du joueur.
      **LES ENNEMIS RÉELS SONT DESSINÉS ENFIN** : `Enemy.draw` calculait bien
      le sprite cuit (`dImg/dS`) mais le corps final blitTAIT encore le NÉON —
      il blitte désormais `dImg` (le néon ne reste que l'ère 1, les mannequins
      du stand et le fondu de 2 s de la vague 9 — élites, champions, comète
      miroir, phantôme et spectral compris : UN seul chemin). Sonde de banc
      `esr`/`esn` (`__probe`) : à CHAQUE frame, ennemis au sprite réaliste vs
      au néon de repli — à d=2,6 / 3,0 / 4 après 3 s de vague : **repli 0**
      (un pool pas prêt au début de vague est RECUIT dès que ses images
      arrivent — `onload` → cuisson, jamais à la vague suivante). **DÉCOR D'ÈRE
      ASSOMBRÉ** : voile sombre cuit UNE FOIS (contraste/saturation baissés au
      mélange + film bleu nuit ≈ 55 % de luminosité) — ennemis et tirs
      ressortent nettement. **ANNEAUX D'AFFIXE** des élites sur le réaliste :
      30 % plus FINS et plus transparents. **DÉCISION DU JOUEUR — plus rien
      autour du vaisseau** (« illisible ») : cristaux en orbite SUPPRIMÉS (leur
      bonus reste — une ligne « ◆ CRISTALLISÉS » dans l'écran BUILD),
      SATELLITES de la FLOTTE morte (code mort retiré : `orbit`/`satT`/
      `satReload` + les dévorations de main.js), COURONNES DE TEMPS des
      capsules (piste sombre + arcs) remplacées par de petites ICÔNES À COMPTE
      À REBOURS dans la barre du haut, à droite de l'or ; aura MIROIR et
      anneaux d'état (aura de coque du BÉLIER, parade du RICOCHET, anneau
      FANTÔME) partis — les MÉCANIQUES vivent toujours dans main.js. GARDES :
      halo doux du vaisseau, indicateur de geste SOUS la coque, arc de
      bouclier, DRONES du Porte-essaim (c'est son arme). **BOSS : 3 IMAGES
      SEULEMENT** (2.00 hologramme, 3.00 métal brut, 4.00 réaliste) — chaque
      boss prend L'ÉTAPPE LA PLUS PROCHE de d au moment où il apparaît (PAS de
      mélange) ; les 48 autres fichiers partis + `index.json` à jour (étapes
      data-driven : la table ne fait plus foi). **LES AILIERS ÉVOLUENT AUSSI**
      (« les vaisseaux alliés à côté de mon vaisseau doivent aussi évoluer ») :
      les 5 AILIERS (couleurs de patron) et le CLONE se dessinent via
      `ereShip('joueur-ailier-<patron>')` — MÊME progression que le joueur,
      même fondu de la vague 9, sprite réaliste ≈ 30×36 px pointe en haut ;
      le triangle néon reste le repli d'ère 1 (54 images copiées + 6 entrées
      `index.json` AJOUTÉES — les boss gardent leurs 3 étapes). CAPTURE
      `docs/x18c-vaisseau.png` (2 capsules actives, 5 ailiers, d=3,5) ;
      sondes `tools/x18c-probe.cjs` (d=2,6/3,0/4 — 0 ennemi en néon) ;
      stabilité 30 s à d=3 : zéro erreur, 60 fps, canvas run +0. ✅
- **PHASE X16a2** — v0.25.1 : « LE RYTHME DES RÉCOMPENSES ET L'ÉCRAN BUILD
      (2/2) » (même décision du joueur : « trop complexe, trop de bonus que je
      n'ai pas le temps de tester »). **§2 — LE RYTHME : UN CYCLE DE 3 VAGUES**
      qui remplace les portes (X5a) et le draft du départ (X5b — devenus
      dormants) : vague 1,4,7… **CARTE** (choix parmi 3 NOUVELLES cartes —
      C 70 % · R 25 % · E 5 %, les exclusives du vaisseau au tirage comme les
      autres) ; vague 2,5,8… **FORGE** (choix parmi 3 de TES cartes à monter
      d'un cran C → R → E — `forgeList`, la montée REJOU-E tous les apply via
      `recardAll` ; S'IL N'Y A RIEN À MONTER : une carte nouvelle à la place) ;
      vague 3,6,9… **BUTIN** — pas d'écran : une bourse d'or (● = DEUX vagues
      de gains, mesurées sur l'or réel de la vague) annoncée par un petit
      bandeau. **Après un BOSS** : un DUO disponible (deux parents possédés,
      duo jamais pris) → le coffre ouvre « DUO LÉGENDAIRE » — choix entre ce
      duo et une forge ; sinon le coffre normal (cartes + cristalliser). Le
      bouton RELANCER reste AU MÊME COÛT (il rejoue le MÊME mode) ; plus de
      « couleurs pleines » ni de remplacements (X9d — morts depuis X10a).
      Les titres d'écran se lisent EN CLAIR : « NOUVELLE CARTE »,
      « FORGE : AMÉLIORE UNE CARTE », « DUO LÉGENDAIRE ». **§3 — L'ÉCRAN
      BUILD (TAB) SIMPLE** : la LISTE de tes cartes (badge cuit, nom, lettre
      de rareté C/R/E/L colorée, effet actuel en UNE phrase) puis les DUOS
      POSSIBLES en bas — avec leurs DEUX parents, grisés tant qu'ils ne sont
      pas débloqués (« PRÊT AU COFFRE » en clair). PLUS de jauges à points,
      plus de « ×N INVESTI », plus de blocs par patron ni d'ÉVOLUTIONS (le
      tableau est vide depuis X16a). **OUTILS** : `draft-check.cjs` RÉÉCRIT —
      500 parties simulées de 30 vagues rejouant LE cycle avec rollDraft /
      forgeList / duoReady RÉELS : ≈ 9,5 cartes simples à la vague 30 (attendu
      ≈ 10), ≈ 8 forges, ≈ 4,6 duos par vaisseau, 0 carte d'un autre
      vaisseau ; stabilité 30 s sur LA FLÈCHE et LE DÉMOLISSEUR — 0 erreur,
      60 fps ; captures `docs/x16a-{carte,forge,build}.png` (outil
      `tools/x16a2-shot.cjs`, sondes `__openDraft(mode)` / `__openBuild`). ✅
- **PHASE X16a1** — v0.25.0 : « LE NOUVEAU SYSTÈME DE CARTES, SIMPLE (1/2) —
      LE PAQUET » (décision du joueur : « trop complexe, trop de bonus que je
      n'ai pas le temps de tester ; on monte trop vite en puissance avec une
      carte à chaque fin de vague »). **§1 — LE PAQUET REMPLACE TOUT** l'ancien
      paquet de draft : chaque carte existe en 3 RARETÉS — COMMUNE / RARE /
      ÉPIQUE, MÊME effet et chiffres plus forts (« plus c'est rare, plus c'est
      fort ») ; une carte possédée a UN seul niveau de rareté (PLUS DE PILES).
      **10 CARTES UNIVERSELLES** (2 par couleur : PUISSANCE/CADENCE,
      BOUCLIER/MIROIR, GEL/RECUL, MULTI-TIR/ÉCHO, DÉTONATEUR/ÉCLAIR) — effet
      identique pour tous les vaisseaux, par le calcul commun X14d. **10 DUOS
      LÉGENDAIRES** (RIPOSTE, BOURREAU, SALVE PARFAITE… — UNIQUES, un par
      paire) : un duo se PROPOSE quand ses deux cartes parentes sont tenues,
      toute rareté confondue. **12 EXCLUSIVES** (2 par vaisseau, mêmes 3
      raretés) qui améliorent SON geste ; couleur = celle du patron du
      vaisseau. TOUT le reste est RETIRÉ du tirage (Géométrie sacrée, Vampire,
      Orbitales, Surcharge, Hémorragie, Canon de verre, Tourbillon, Fusion,
      les 30 exclusifs X14c1 non gardés, les évolutions AUTO) — et les
      « portes » mécaniques sont MORTES. Le TEXTE d'une carte au draft : UNE
      phrase simple avec le chiffre de la rareté OFFERTE bien visible, et en
      petit le chiffre de la RARETÉ SUIVANTE (`cardText` / `cardNext`).
      **RACCORDEMENT** : le pick de draft est `{ card, rar }` — la prise
      ÉCRIT le niveau de rareté (RAR_LVL) ; `recardAll` / la forge rejouent
      `apply(G, niveau)` (mutations ABSOLUES) ; les points de build vivent dans
      `cardPoints` (C 0,15 · R 0,3 · E 0,45 · duo 0,5 — l'ancienne table
      BUILD_POINTS par id est supprimée) ; BUS.kill porte L'ENNEMI tué
      (DÉTONATEUR), ÉCLAIR/CHAÎNE GLACÉE passent par `zapChain(x, y, dmg,
      sauts, gel)` ; GEL (carte) se lit dans `gelTouch`, MULTI-TIR épaissit la
      salve au poids des ailes, RÉSERVE DE RUCHE ajoute aux drones. **SAUVE-
      GARDES/CODEX** : table de migration — un ancien id inconnu du nouveau
      CARDS est IGNORÉ PROPREMENT (jamais de plantage). **OUTILS** :
      `draft-check.cjs` réécrit (par vaisseau : 0 carte d'un autre vaisseau,
      0 ancienne carte au tirage) ; stabilité 30 s × vagues 13/14/16/19 sur
      LA FLÈCHE et LE DÉMOLISSEUR — 0 erreur. Le RYTHME (quand quoi proposer,
      forge,duos au boss) et l'ÉCRAN BUILD reviennent en **X16a2**.
- **PHASE X15a** — v0.24.0 : « UN ÉCRAN DE JEU QU'ON COMPREND EN 3 SECONDES »
      (retour joueur : interface « de plus en plus compliquée à comprendre »,
      jeu « plus simple à jouer »). AUCUNE règle ni aucun chiffre d'équilibrage
      ne change — SEUL ce qu'on VOIT pendant une vague. Le joueur ne lit plus
      que QUATRE choses : la VAGUE, ses VIES, son OR ● et son VAISSEAU (avec
      l'indicateur de geste dessous). Tout le reste est retiré, montré par une
      couleur/une forme, ou déplacé dans la pause / l'écran Build.
      **§1 — LE HUD** : gauche = « VAGUE n » puis les cœurs ; droite = l'or
      ● et le combo ×N SEULEMENT dès ×2. Le bouton « II » est MORT — la pause
      vit au CLIC DROIT (tablette, pointer:coarse : un petit bouton ROND dans
      le coin haut droit). « SON » → UNE icône haut-parleur (🔊 / 🔇, même
      bouton, touche M). « Build · Atelier » → UN SEUL bouton « AMÉLIORER »
      (même tiroir, touche TAB). Le saut quantique (vague 40) porte le texte
      « ⟲ RECOMMENCER PLUS FORT » — le gain chiffré vit au tiroir. La chaleur
      🔥 (ex-HUD) se lit DANS la pause.
      **§2 — L'AIRE DE JEU** : les étiquettes de texte sous les ennemis
      (« Drifter ◆Hâtif »…) sont MORTES — l'élite garde son HALO coloré (sa
      couleur DIT son affixe) ; le nom d'affixe ne vit plus que dans la
      bannière de première rencontre et au CODEX (bloc « AFFIXES D'ÉLITES »).
      Les bannières tiennent 2,5 s SANS bloquer le jeu : nom + UNE phrase de
      8 mots MAXIMUM — tables ENEMY_CODEX et AFFIXES (`ph`) RÉÉCRITES. Les
      étiquettes sous les capsules (« TRIPLE »…) sont MORTES — l'icône sur la
      capsule suffit ; le NOM apparaît 1 s au RAMASSAGE, au-dessus du vaisseau.
      Les textes flottants « +100 » de score sont MORTS ; les chiffres de
      dégâts RESTENT mais DÉSACTIVÉS par défaut (l'option « # CHIFFRES » de
      la pause les rallume : tous / clés / non). Le petit pictogramme isolé du
      bord droit (pastilles SURCHAUFFE/REPLI, x≈750 y≈370) est MORT — compris
      de personne sans explication. Les lignes pointillées du bas : UNE SEULE,
      celle qui signifie « si un ennemi la touche, tu perds une vie », rouge
      pâle et un peu plus visible.
      **§3 — « AFFRONTER LE BOSS »** : bouton « ⚔ AFFRONTER LE BOSS » + UNE
      ligne (« Ou continue à gagner de l'or pour t'améliorer (TAB) ») — plus
      de « B — renforcer l'atelier ».
      **§4 — LA PAUSE** devient l'écran qui APPREND LES COMMANDES : encadré
      COMMANDES (clic gauche maintenu = tirer + LE geste du vaisseau choisi,
      UNE phrase data-driven par vaisseau ; souris ou ZQSD = bouger ; TAB =
      améliorer ; M = son ; clic droit = reprendre). Les options
      d'accessibilité restent dessous ; « RÉINITIALISER LE CODEX » passe en
      PETIT LIEN discret tout en bas.
      **§5 — ÉCRAN-TITRE** : les lignes d'aide deviennent UNE ligne (« Clic
      gauche maintenu : tirer · Clic droit : pause »). Sur chaque carte de
      vaisseau : nom, UNE phrase de 10 mots MAXIMUM, puis le geste en 6 mots
      MAXIMUM (« Maintiens : la cadence monte ») — le 3ᵉ texte (le nom du
      geste en gras) est mort. Stabilité ×30 : 0 erreur, 60 fps, canvas +0 ;
      captures docs/x15a-jeu.png · x15a-pause.png · x15a-titre.png. ✅
- **PHASE X14d** — v0.23.3 : « LES MODULES MORDENT PARTOUT + LE STAND DE TIR ».
     **§1 — TABLE MODULE_GUN** (modules.js) : chaque module × chaque canon a sa
     colonne DATA — TRIPLE ajoute des projectiles (traqueur : +1 missile/niveau ;
     bille/obus : +1 par 2 niveaux, EXCÉDENTS à 55 % — l'éventail ±8° de l'obus),
     PERCE traverse/rebondit/élargit la zone (+12 %/niveau, champ `b.boomR`),
     PRISME fait naître des ÉCLATS à l'impact (traqueur, 40 %) ou à la détonation
     (+2/obus/niveau, champ `b.carryD`) et durcit les rebonds de la bille
     (`b.prw`), MISSILE (+10 %/niveau vitesse et dégâts au traqueur) pond des
     GUIDÉS BONUS « comme la salve » (méthode `pushGuide` partagée bille/obus).
     Plafond commun : MAX_VOLLEY **15 → 8** projectiles par salve, TOUS canons.
     Les tirs PORTENT les effets (champs `prw/boomR/carryD/shards`) — collisions
     et détonations restent data-driven, rien n'est codé en dur par vaisseau.
     **§2 — `tools/module-check.cjs`** : contrôle SANS navigateur (import direct
     player.js/modules.js) — salve niv.0 vs niv.MAX par canon × module, **28
     vérifications, 0 échec**. Deux bugs révélés au passage : HOMO_CAP **24 → 40**
     (la salve TRIPLE du traqueur s'éteignait en plein vol sous le plafond) et
     l'assaut des DRONES comptait ses frappes À VIDE dans le DPS (l'anneau entend
     maintenant les ennemis mordus, RIEN d'autre). **§3 — LES BORDS** : le
     vaisseau va jusqu'au bord (clamp `[halfW, W − halfW]`), les ennemis s'arrêtent
     à 40 px (clampX, cascade 48) — SONDE du banc : un ennemi à x = 40 EST touché
     par la Flèche posée au bord ✓. **§4 — LE STAND DE TIR** (`tools/stand.cjs`,
     remplace ship-dps.cjs — ×3 d'une partie à l'autre, trop bruité) : dans le jeu
     (`?bench&stand`), vaisseau FIGÉ, mannequins à PV INFINIS (types `manneau` /
     `manneauS`), builds FIXES « nu » et « moyen », 20 s comptées après rodage —
     DÉTERMINISTE. Rééquilibrage par **V.dmg SEUL** : traqueur 1,7 → **1,78** ·
     ricochet 0,85 → **1,2** · bélier 0,6 → **2,2** · porte-essaim 0,75 → **3,0**
     (ses DRONES mordent AVANT : shotBaseDmg/droneShot portent déjà upDmg) ·
     démolisseur 1,5 → **3,0**. Bande ±25 % (cible unique) / ±40 % (formation) :
     **12 cases sur 15 hors bande → 3**, dont DEUX structurelles au RICOCHET
     (sa bille ne rebondit sur RIEN face à un mannequin seul : nu/single exige
     ×2,45 là où moyen/form plafonne à ×1,34 — la fenêtre V.dmg est VIDE) et une
     de BRUIT au démolisseur (nu/single oscille ×0,73…×0,78 — fenêtre A↔C vide
     aussi). Stabilité re-surveillée ×3 (traqueur/ricochet/démolisseur : 0
     erreur, 60 fps, canvas +0). ✅
- **PHASE X14c2** — v0.23.2 : « LES BONUS SUIVENT LE VAISSEAU (2/2) : MOINS DE
     CONFUSION, MÊME PUISSANCE ». La seconde moitié de l'audit X14b (§ 3) passe
     au DATA : le jeu devient PLUS SIMPLE À COMPRENDRE. **§1 — FUSIONS** (trois
     cartes de moins à connaître, même puissance) : COUP CRITIQUE + ŒIL DU
     PRÉDATEUR → UNE carte COUP CRITIQUE (commune ×4 piles — les piles 1-3
     mordent +6 % chacune, la 4ᵉ est le PALIER RARE : +8 % et critiques ×2,5) ;
     RÉACTION fusionnée dans DÉTONATEUR (UNE carte « un ennemi détruit peut
     exploser » — la 1ʳᵉ pile est le palier bas de l'ancienne RÉACTION :
     15 % / 60 px / 1 dégât, les suivantes montent à 30 % / 85 px / 3 ;
     SUPERNOVA élargit toujours) ; GLAS fusionné dans CANON DE VERRE (une
     LIGNE, deux paliers : pile 1 = ×1,4, pile 2 = ×1,9 au total + proximité
     −30 % — le prix du verre ±20° tient dès la pile 1). Les PALIERS se lisent
     sur le NOMBRE DE PRISES (`critPicks` / `detoPick` / `canonPick` dans
     `stats`, remis à zéro par resetCardRun ET recardAll — le recalcul rejoue
     les apply dans l'ordre, palier par palier). **§2 — RENOMMAGES** (fini les
     homonymes) : `essaim` → ÉTOILE CHASSERESSE et `essaimd` → ALVÉOLE (les
     deux « ESSAIM » étaient sans rapport) ; duo FRAGMENTATION → ÉCLATS
     CRITIQUES (loin de FRAGMENTS) ; carte EXÉCUTION → GUILLOTINE (elle tue —
     EXÉCUTION reste au tableau, il affaiblit) ; upgrade run RÉSONANCE →
     PROXIMITÉ DORÉE (son effet parle de proximité — la carte légendaire
     RÉSONANCE garde son nom) ; héros LE MIROIR → LE RÉFLECTEUR (fini les trois
     « MIROIR »). **§3 — MIGRATION** : une sauvegarde qui POSSÈDE une carte
     fusionnée (ŒIL / RÉACTION / GLAS) garde sa trace au CODEX via la carte qui
     la remplace — `CARD_MIGRATION` (cards.js), appliquée au chargement.
     **§4 — COMPTEURS INVISIBLES → CHANCES** : « tous les N tirs/ennemis »
     pesait 20-40 s à la cadence basse du TRAQUEUR/DÉMOLISSEUR, et le compteur
     ne se voit JAMAIS — SURCHARGE (3 %/tir), ÉTOILE CHASSERESSE (5 %/tir),
     CONTRE-TEMPS (17 %/graze) et VAMPIRE (3 %/kill) jouent maintenant une
     CHANCE équivalente par tir/kill, traduite dans la monnaie du canon de
     chaque vaisseau (tables `ZAP_P_BY_GUN` / `SPIRAL_P_BY_GUN`). **§5 — BENCH
     DPS PAR VAISSEAU** (`tools/ship-dps.cjs`) : chacun des SIX vaisseaux joue
     UNE partie automatique (banc `aim`, drafts/doors/us auto) jusqu'à la vague
     30 (600 s max), le DPS MOYEN des vagues 10/20/30 se note — CIBLE : chaque
     vaisseau à ±25 % de LA FLÈCHE ; hors bande, SEUL son multiplicateur de
     dégâts de base (table VAISSEAUX) bouge. DPS MOYEN À LA VAGUE 10 — l'SEULE
     colonne commune aux six : le plafond de 600 s du brief n'atteint que les
     vagues ~12-20 (la vague 30 demande ~25 min de partie réelle par vaisseau) :

     | Vaisseau | AVANT v0.23.1 | APRÈS v0.23.2 | Bande ±25 % — APRÈS |
     |---|---|---|---|
     | LA FLÈCHE | 1231,7 (×1,00) · vague 17 | 1472,7 (×1,00) · vague 19 | référence |
     | LE TRAQUEUR | 1592,2 (×1,29) · vague 18 | 1769,3 (×1,20) · vague 18 | ✅ |
     | LE RICOCHET | 1108,8 (×0,90) · vague 16 | 1172,6 (×0,80) · vague 16 | ✅ |
     | LE BÉLIER | 8467,0 (×6,87 ¹) · vague 15 | 1696,9 (×1,15) · vague 14 | ✅ |
     | LE PORTE-ESSAIM | 2806,4 (×2,28) · vague 15 | 3324,8 (×2,26) · vague 16 | ❌ bouton saturé — STOP |
     | LE DÉMOLISSEUR | 5588,8 (×4,54 ²) · vague 20 | 4122,1 (×2,80) · vague 12 | ❌ bouton saturé — STOP |

     ¹ run arte-farm (l'aura en mode farm gonfle la moyenne) · ² le
     DÉMOLISSEUR seul a atteint la vague 20 dans le temps imparti : 12567,3
     là-bas. TUNING selon la règle du brief (SEUL `dmg` de VAISSEAUX, ≤2
     essais par vaisseau puis STOP) — PORTE-ESSAIM : 0,33 → ×2,48 puis 0,5 →
     ×6,17 ; DÉMOLISSEUR : 0,54 → rythme effondré (vague 5, aucune mesure)
     puis 1 → ×16,8. Verdict : la variance de la vague 10 (composition
     boss/farm, ×3 d'un run à l'autre) PÈSE PLUS QUE le nombre — les deux
     vaisseaux AOE s'arrêtent à leurs VALEURS D'ORIGINE (les mieux mesurées :
     deux passes chacun). La table complète vit dans `docs/dps-ships.json`.
     Vérifié : `node --check` sur tout + STABILITÉ 30 s (0 erreur) + les deux
     bancs AVANT/APRÈS (6 vaisseaux × 600 s, jamais en parallèle). ✅
- **PHASE X14c1** — v0.23.1 : « LES BONUS SUIVENT LE VAISSEAU (1/2) ».
     L'audit X14b (docs/audit-bonus.md, validé par le game designer) devient du
     DATA : les cartes de draft et les capsules portent `per` (n'apparaît QUE
     pour ces vaisseaux-là), `tr` (le texte — et la monnaie de l'effet — traduit
     par vaisseau) et `gate` (porte mécanique : RESSAC et NUÉE D'ORBES exigent
     ORBITALES, QUADRILLAGE exige GEL/CHAMP DE GRAVITÉ/STASE, ÉTINCELLE exige
     TOURBILLON — plus aucune carte qui « ne fait rien »). Les 30 EXCLUSIFS du
     § 2 sont là (5 × 6 vaisseaux, corrections incluses : TRINITROTOLUÈNE sans
     puits de gravité — +20 % par obus en vol, CRASH LOURD simplifié — ×2 et
     1 s d'étourdissement, RICOCHET DE SALVE, PARADE GÉNÉREUSE, COUP DE QUEUE) ;
     couleur et forme de carte = le patron du vaisseau (LA FLÈCHE : blanc nacré,
     sa propre ligne au codex). Tirage ET capsules filtrent selon le vaisseau
     courant — `tools/draft-check.cjs` le prouve : 500 drafts simulés par
     vaisseau, zéro carte d'un autre vaisseau, zéro porte franchie sans source. ✅
- **PHASE X14a3** — v0.23.0 : « LES SIX VAISSEAUX : DESSINS ET MENU »
     (DERNIÈRE des trois sous-phases). **§1 — SIX SILHOUETTES** : chaque coque
     gagne sa forme maîtresse + UN détail fonctionnel qui MONTRE l'état de
     l'action (le tout cuit au prewarm, rendu néon vectoriel commun — arête
     2 px couleur patron, remplissage sombre, cœur blanc, liseré noir cuit) :
     **LA FLÈCHE** = pointe à 3 facettes, ailerons repliés qui S'OUVRENT au
     surrégime (DEUX frames cuites), réacteur en V — le caméléon teint son
     liseré du patron dominant · **LE TRAQUEUR** = triangle allongé raie/rapace
     au bord de fuite creux, ŒIL-capteur rouge dont l'iris suit la cible
     marquée, rails lance-missiles qui luisent au départ des missiles, traînée
     de fins filaments rouges · **LE RICOCHET** = disque central + anneau
     articulé en 3 segments qui TOURNENT (à la parade : cercle PLEIN + flash
     bleu), ses billes deviennent des petits anneaux · **LE BÉLIER** = bloc
     trapu, proue en coin d'acier à double plaque, pistons latéraux qui
     RECULENT avant la ruée puis se détendent (étincelles vertes au contact) ·
     **LE PORTE-ESSAIM** = ruche hexagonale plate à 6 alvéoles lumineuses qui
     S'ÉTEIGNENT quand leur drone est dehors · **LE DÉMOLISSEUR** = étoile à 5
     branches asymétrique (branche avant = viseur entaillé, deux branches
     arrière = tubes de lancement à bouches sombres), une gemme brille par obus
     en vol (max 5). La MAÎTRISE 1-10 garde le système : palier 5 = liséré
     DORÉ, palier 10 = AURA (table data-driven `HULL_MASTERY`), et UN
     indicateur unique sous le vaisseau montre son geste — au MÊME EMPLACEMENT
     pour les six (jauge de surrégime · cible marquée · délai de parade ·
     pistons armés/recharge · assaut · obus en vol). **§2 — « CHOISIS TON
     VAISSEAU »** : six cartes en DEUX RANGÉES DE TROIS, chacune avec sa DÉMO
     ANIMÉE EN BOUCLE (le vaisseau tire puis fait son action contre 3 cibles
     factices), son nom, UNE phrase de style et LA ligne du geste ; les prix ◆
     sont RESTAURÉS (Flèche 0 · Traqueur 40 · Ricochet 60 · Bélier 80 ·
     Porte-essaim 120 · Démolisseur 150 — achat UNE FOIS au clic sur la carte
     grisée si on a assez de ◆, refus qui frissonne). Les barres
     VITESSE/TIR/SOLIDITÉ et le picker figé sont MORTS ; ships.js ne reste que
     pour ses CONSTANTES (DEFLECT…). Le chantier naval garde l'onglet MAÎTRISE
     sans doublon d'achat. **§3 — MIGRATION SILENCIEUSE** : ancien vaisseau /
     ancienne classe → le PLUS PROCHE COUSIN (fleche→flèche · orbe→ricochet ·
     belier→bélier · bloc→démolisseur · ruche→porte-essaim ·
     eclair/orbiteur/braseur→flèche), les ◆ dépensés en classes sont RENDUS,
     le vaisseau déjà choisi reste débloqué gratuitement. Vérifié :
     `node --check` sur tout + STABILITÉ 30 s × SIX vaisseaux (vagues
     13/14/16/19) — 0 erreur, canvas run +0 · captures `docs/x14a-*.png`. ✅
- **PHASE X14a2** — v0.22.8 : « SIX VAISSEAUX, UN SEUL SYSTÈME » (DEUXIÈME
     sous-phase des six vaisseaux). **§1 — LA FUSION** : la FLOTTE de ships.js
     et le CHANTIER NAVAL ne font PLUS QU'UN — la table `VAISSEAUX` de
     `vaisseaux.js`, six vaisseaux LIBRES (prix 0), chacun défini par SON CANON
     et SON GESTE du clic GAUCHE : **LA FLÈCHE** (salve · SURRÉGIME — le
     maintien monte la cadence jusqu'à ×2,5 en 3 s, jauge sous la coque ;
     CAMÉLÉON : son liseré se teint de la couleur du patron dominant dès le
     palier I) · **LE TRAQUEUR** (missiles guidés LENTS · CIBLE À L'APPUI — un
     réticule rouge TOURNANT marque l'ennemi le plus proche du cône de 30°
     au-dessus ; les missiles CONVERGENT sur elle et mordent ×2) · **LE
     RICOCHET** (bille · PARADE À L'APPUI — bouclier PLEIN 0,3 s : l'orbe parée
     repart ×10 et donne +5 mana, parade réussie = suite immédiate ; la bille
     rebondit sur les ennemis ET sur les bords de l'aire) · **LE BÉLIER**
     (rafale TRÈS COURTE — 160 px · CHARGE AU RELÂCHEMENT — maintenir ARME les
     pistons 1 s ; relâcher armé = ruée INVULNÉRABLE de 220 px vers le curseur
     qui PERCUTE et REPOUSSE la horde) · **LE PORTE-ESSAIM** (salve · ASSAUT AU
     MAINTIEN — 6 drones, jusqu'à 12 avec l'atelier : ils foncent en formation
     de flèche devant le vaisseau et frappent ×2 ; relâcher = retour en orbite
     où ils pontent faiblement) · **LE DÉMOLISSEUR** (obus lent qui PULSE en
     vol · DÉTONATION AU RELÂCHEMENT — TOUS les obus en vol éclatent ENSEMBLE :
     zone de 60 px + éclats radiaux). Les BORDS du clic (appui/relâchement)
     sont DÉRIVÉS une fois par frame de la gâchette — les gestionnaires
     d'événements sont intouchés ; le pilote du banc CYCLE la gâchette pour que
     les gestes au bord vivent aussi mesurés. **§2 — TOUT EST CUIT** : coques
     de combat (+ variants caméléon), réticule, drones et tous les tirs des six
     canons sont cuits au prewarm — le combat ne fait que bliter + animer flamme
     et cœur (« canvas run +0 »). **§3 — LE CHOIX EST UNIQUE** : `x6.ship` EST
     LA clé de la sauvegarde (SHIP_KEY/loadShipKind/saveShipKind, les châssis
     de la FLOTTE et SHIP_ORDER/STAT_LABELS sont MORTS) ; le picker du titre
     est construit en JS (aperçus CUITs + ligne de geste) et l'onglet
     « MAÎTRISE » du chantier garde ses barres de maîtrise — cliquer CHOISIT,
     plus aucun ◆ à payer. Vérifié : `node --check` sur tout + STABILITÉ 30 s
     × SIX vaisseaux (vagues 13/14/16/19) — 0 erreur, 60 fps, canvas run +0. ✅
- **PHASE X14a1** — v0.22.7 : « COMMANDES ET NETTOYAGE » (PREMIÈRE des trois
     sous-phases des six vaisseaux — les vaisseaux eux-mêmes viendront en
     X14a2/X14a3). **§0 — LA BANDE D'OR EST RETIRÉE** (retour joueur : « une
     barre orange pop au début de certaines vagues, c'est bizarre, enlève ça ») :
     dessin, cycle 8 s / 20 s, pastille HUD (de trois à DEUX : SURCHAUFFE ·
     REPLI), montée « ×2 ● » du pilote du banc, aide et README — la SURCHAUFFE
     et le REPLI restent. Vérifié : les bandes de MINES et le SOL ÉLECTRIFIÉ
     n'existent QUE sous PACTE DE CHALEUR ou modificateur de vague, et sont
     toujours annoncés par le bandeau. **1 — TIR SOUS LE DOIGT** : fin du tir
     automatique de X13e — **CLIC GAUCHE MAINTENU = TIR** (`Espace` au clavier,
     doigt posé sur tablette) ; le pilote du banc POSE la gâchette en permanence
     et simule le geste (mesures justes). **2 — CLIC DROIT = PAUSE
     UNIQUEMENT** : plus P, Échap ni le bouton ⏸ en bas à gauche (retiré du
     DOM et du CSS) ; le bouton II du HUD reste. **3 — L'ESQUIVE (X13b) EST
     SUPPRIMÉE** : clic, Maj, double-toucher, ruée + rémanences cuites, losanges
     de charges et traversée des tirs/orbes/soies ; le nœud ✧ « PAS DE CÔTÉ »
     devient un **NŒUD UNIVERSEL — « TIR PRESSÉ »** : +8 % de cadence par
     niveau (les ✧ déjà dépensés sont RENDUS au compteur au chargement). La
     touche Q (pouvoir actif de la classe) est supprimée avec lui : l'action
     propre de chaque vaisseau vivra dans le GESTE du clic GAUCHE (X14a2/a3) ;
     les compétences 1-4 de l'atelier restent. ✅
- **PHASE X13d-bis** — v0.22.6 : `REF_REAL` 0,5 — LA PART DE REF_DPS QU'UN
     VRAI JOUEUR SOUTIENT. La mesure X13d (boss à 1 PV, pilote qui achète plus
     vite qu'en vraie partie) donnait un DPS trop haut : le mur tombait à la
     vague 20 au lieu de 70-90. Le taux de conversion vit dans `src/boss.js` —
     `realDps(w) = REF_DPS(w) × REF_REAL` (0,5 ; mesuré entre ×0,2 et ×0,8 en
     vraie partie) — lu au SPAWN seulement. La table MESURÉE (`REF_DPS` /
     `docs/dps-ref.json`) et `BOSS_TTK_TARGET` restent INTACTES. Avec ce taux,
     le MUR NATUREL du run 1 revient à la **vague 89** — dans la cible 70-90
     de X13d. ✅
- **PHASE X13d** — v0.22.5 : « LE JOUEUR TROUVE LE JEU TROP SIMPLE » —
      L'ÉQUILIBRAGE SE PAIT EN **TEMPS**, PLUS EN PV ARBITRAIRES. **§1 — LA
      MESURE D'ABORD** : `node tools/fullrun.cjs measure` — TOUS les boss À
      1 PV (`&measure`, `setBossOneHp`), le pilote joue NORMAL (achat auto,
      compétences, esquive) jusqu'à la vague 120 (~24 min réelles) ; chaque
      vague journalise son **DPS soutenu** (dégâts TOTAUX ÷ secondes de COMBAT
      suivies par la sonde), l'OR ● et l'ATELIER → `docs/dps-ref.json` (87
      vagues). **§2 — LA TABLE DE RÉFÉRENCE** (`src/boss.js`) : `REF_DPS` =
      la mesure LISSÉE (moyenne géométrique ±3 vagues, outliers écartés — un
      point toutes les 5 vagues), `refDps(w)` interpole en LOG-LINÉAIRE et
      extrapolise au-delà de 120 avec la pente des 20 dernières vagues mesurées
      (`REF_SLOPE` 1,14). Le MUR : `MUR_FROM` 70 / `MUR_STEP` 1,12 (× par
      vague — la bande 70-90 du mur naturel). **§3 — TOUT SE CALIBRE DESSUS** :
      PV boss = `BOSS_TTK_TARGET` × REF_DPS(vague) × MUR — TOUS les modèles,
      Architecte compris (BOSS_HP/paliers/sur-pas MORTS ; le CODEX recite ses
      PV mesurés). **DEUX FULLRUNS** (3600 s puis 4800 s/run) : à la cible
      25 s, chaque boss de milieu de run restait en chrono — le DPS cible
      UNIQUE ne vaut que ×0,2-0,8 du REF_DPS (TISSERAND PV 554 K · chrono
      ×30 · run morte à 23) ; `BOSS_TTK_TARGET` passe à **12 s** → MONOLITH
      14,1 s · MATRIARCHA 34,7 s · ARCHITECTE 28,6 s — l'ouverture de la
      bande ✓ ; CHIMÈRE et TISSERAND restent une LOTERIE DE CHRONO au banc
      (le DPS du pilote spike ×10-20 sur un achat héros/module ; sans spike =
      boucle FARM) → mur du banc vague 20 (cible 70-90 manquée AU BANC).
      Masse d'une vague =
      `WAVE_CLEAR_TARGET` (25 s) ×
      REF_DPS × MUR (`waveHpTotal`) · PV ennemi = `ENEMY_MIN_TTK` (1,2 s) ×
      REF_DPS (`waveHpK` — le pool relatif hp 1→46 donne TOUT le spectre
      fragile→solide, AUCUN type ajouté) · N(w) ≈ 21 × MUR (la masse ÷ la part
      minimale : le DPS se SIMPLIFIE — taille FIXE, cap 150) · **ONSCREEN_MAX
      40** : au plus 40 ennemis VIVANTS, le reste en SALVES ▼ GATED sur
      l'écran qui se libère ; renforts à 0. **§4 — VÉRIFIÉ AU BANC** : TTK
      moyen ennemi par vague instrumenté (sonde `kt` — `e.birthC` au spawn,
      boss/escortes/colosses/atterris hors compte) ; capture `docs/x13d-vague20.png`
      (formation qui descend, médiane lue par `__mid()`). ✅
- **PHASE X13f** — v0.22.4 : « UNE MUSIQUE D'ARCADE RYTHMÉE » (retour joueur :
      « j'aimerais une musique plus rythmée, dans le genre de ce type de jeu »).
      **§0 — DEUX CORRECTIFS** : TOUT projectile ennemi (les billes ordinaires
      des boss compris — « Monolithe vague 5 ») se DRAWE en **orbe cuite unifiée**
      (cœur blanc, halo de SA couleur, contour noir, R 8 px ≥ 7 — les carrés
      violets de 6 px étaient presque invisibles) · les **ÉTOILES CHERCHEUSES**
      (ESSAIM → `fireSpiral`, NUÉE D'ORBES, missiles) ont une **DURÉE DE VIE**
      de 2,5 s (`HOMO_LIFE`) puis un fondu d'adieu de 0,2 s en étincelle ; sans
      proie (ou proie morte) elles filent **tout droit vers le haut** et Sortent ;
      plafond **24** vivantes (la plus vieille s'éteint). Mesure au banc :
      `tirs_homing` + `objets_fond_2s`/`objets_fin` (stables). **§1 — LE
      SÉQUENCEUR 16 PAS** (double croche, `src/audio.js`) : cinq PISTES
      data-driven (`PAT`/`BASS_SEQ`/`ARP_SEQ`/`PROGS` — motifs ORIGINAUX, aucune
      mélodie copiée) : KICK four-on-the-floor (sinus 150 → 45 Hz + clic) ·
      SNARE/CLAP (bruit passe-bande 1,8 kHz + corps 200 Hz) sur 2 et 4 · HATS
      passe-haut > 7 kHz en croches (OUVERTS sur les contretemps seulement quand
      le boss **S'ÉNERVE** — X13a) · BASSE scie à enveloppe de filtre (« pluck »)
      en croches sur la fondamentale/quinte/octave de la gamme du secteur ·
      LEAD/ARP carré **détuné ±7 cents** en doubles croches avec écho 3/16
      (feedback 0,3) — plus la NAPPE d'accords tenus. **Sidechain** : basse +
      nappe pompent de −40 % à chaque kick (remontée 0,15 s — LE « pompage »).
      Grille d'accords : 4 accords par boucle de 4 mesures, `PROGS` **par
      secteur** (mineur / pentatonique / phrygien / majeur), la nappe tient
      l'accord de chaque mesure. **§2 — TEMPOS** : vagues 124 BPM · vagues 4-5
      d'un secteur et vagues MODIFIÉES 132 · BOSS 140 avec une couche en plus
      (kick doublé/galop sur la dernière mesure de boucle, ride, lead une
      octave au-dessus) · ARCHITECTE 148 · respiration/atelier/menu : nappe +
      basse douce à **100 BPM** (`musicCalm` —.setState + respiration).
      **§3 — INTENSITÉ DYNAMIQUE** par couches (jamais de tempo brutal) : le
      LEAD n'entre qu'au **combo > ×10** (`musicDynamics`, fondu 0,25 s) ; les
      HATS ouverts sur l'ÉNERVEMENT ; la **PAUSE FILTRE** les aigus (passe-bas
      600 Hz, `musicPaused`) au lieu de couper la musique. **§4 — TRANSITIONS**
      : tout changement de mode Commite **SUR LA MESURE** (quantifié — jamais au
      milieu d'un temps) ; un **RISER** (bruit blanc montante, 1 mesure) goume
      l'entrée du boss ; un **CRASH** scelle sa mort (`musicEndBoss`).
      **§5 — MIXAGE** : bus musique à **−10 dB** sous les effets (`MUS_DUCK`),
      **limiteur** DynamicsCompressor sur le bus maître, slider MUSIQUE
      de la pause toujours réglable (**défaut 0,8** — le groove doit s'entendre
      dès le premier run ; les réglages mémorisés tiennent). **§6 — QUANTIFICATION LÉGÈRE** : les SIGNATURES de tir (X10e)
      s'alignent sur la grille (double croche, ≤ 60 % d'un pas sinon immédiat) —
      le tir « JOUE » avec la musique. Outil `tools/x13f-audio.cjs` : enregistre
      20 s de vague + 20 s de boss (`capture()` — ScriptProcessor après le
      limiteur) → `docs/x13f-vague.wav` / `docs/x13f-boss.wav` + mesure des
      étoiles avant/après. ✅
- **PHASE X13e** — v0.22.3 : « LIBERTÉ DE MOUVEMENT ET ZONES ». **§0 —
  L'AIRE EST LIBRE** : la zone de vol X13b (35 % du bas) est MORTE — le
  vaisseau vole partout sous la bande du HUD ; contact coque × coque = combo
  à 0 + recul 40 px + 0,6 s d'invuln (sauf Bélier aura/charge et esquive).
  **FIX TIR** : le canon tire EN PERMANENT pendant la vague (Espace/clic ne
  servent plus qu'à passer la respiration / esquiver). **FIX SIGNATURES** :
  les billes invisibles deviennent des ORBES CUITES (cœur blanc, halo d'accent,
  contour noir — rayon ≥ 7 px, teinté par le boss). **§A ZONE_BOSS** (table
  data-driven) : MONOLITHE **PISTON** (plafond de gravité ≤ 45 % H — deux
  générateurs le repoussent de 8 %, toucher la bande coûte son combo) ·
  TISSERAND **TOILE** (la soie coupe l'écran en cellules — ×0,5 pendant 1,5 s,
  esquivable ; pylône abattu = fil mort) · HYDRE **COULOIRS** (trois couloirs
  coupés de murs de feu — traverser = combo à 0 ; tête coupée ouvre son mur) ·
  ÉCLIPSE **OMBRE** (la moitié de l'écran tourne avec les disques) · PRISME
  **MIROIR** (ligne de reflet : le vaisseau s'y reflète, les orbes y repartent)
  · ARCHITECTE enchaîne les zones de SON étage phase par phase. **§B ZONES DE
  RÉCOMPENSE** : SURCHAUFFE (< 140 px d'un ennemi = dégâts ×1,5, liseré
  orange) · BANDE D'OR (90 px dans le tiers haut — 8 s / 20 s, kills ×2 ●) ·
  REPLI (dixième bas : calme mais PAS de mana — indicateur barré) ; indicateurs
  discrets au bord droit. **§C PACTE DE CHALEUR** : +3 lignes — COULOIR
  (couloirs de feu, le SAUT paie +30 % ◆) · CHAMP DE MINES (2 bandes annoncées
  par vague, contact = combo + recul + ●) · ANCRE (vitesse ×0,6, +1 esquive).
  **§D MOD_VAGUE** (dès la vague 10, une sur quatre, jamais un boss — table
  FIXE, bannière « VAGUE 23 — BROUILLARD », +25 % ●) : BROUILLARD (voile
  demi-écran — les annonces de tir restent) · VENT (40 px/s + flèches) · SOL
  ÉLECTRIFIÉ (bande de 60 px qui balaie — contact = combo à 0). `?bench&boss=
  monolithe` (alias français) accepte les captures X13e. ✅
- **PHASE X13c** — v0.22.2 : « DES BOSS QUI SE JOUENT » (retour joueur :
      « les boss sont vraiment simples » + l'ESQUIVE X13b doit servir à
      QUELQUE CHOSE). **1. LES ESCORTES ▼** : dès la PHASE 2 de chaque boss,
      une escouade de 6 à 10 ennemis DU SECTEUR (pool de la vague — `pickType`)
      entre par le HAUT EN FORMATION toutes les ~9-10 s (`ESCORTE`, table
      data-driven par modèle : taille, rythme, formation `v`/`grille`) — mêmes
      marqueurs ▼, même PV et butin de vague (`spawnAt`), +2 mana par renfort
      abattu. Si l'escouade touche le BAS, une vie part : le chrono du boss
      compte D'UN côté, les vies DE L'AUTRE — LE dilemme. **2. UNE SIGNATURE
      PAR BOSS** (`SIGS`/`SIG_OF`, annoncée 0,8 s avant — télégraphe lisible
      PUIS forme) : MONOLITHE **RIDEAU** (rangée d'orbes pleine largeur, UN
      trou qui se dérive) · MATRIARCHA **NUÉE** (3 kamikazes PRÉ-ALLOUÉS
      foncent sur le point verrouillé — esquiver = ils SE PERCUTENT) ·
      CHIMÈRE **CROIX** (deux faisceaux ancrés qui se ciseaux) · TISSERAND
      **TOILE** (filet qui se resserre — raté = morsure + ralenti 2 s) ·
      HYDRE **SOUFFLE** (un cône par tête VIVANTE, vers le point verrouillé) ·
      PRISME **FRACTALE** (orbe géante qui éclate en 8 au contact du sol) ·
      ÉCLIPSE **TOTALITÉ** (écran assombri 3 s — les orbes brillent SEULES) ·
      ARCHITECTE enchaîne LES SIGNATURES DE SON SECTEUR. Mordre = combo à 0 +
      canon à 50 % pendant 1,5 s — JAMAIS de perte durable (règle d'or : être
      touché ne coûte que son combo). **3. « SANS FAUTE »** : boss vaincu sans
      un seul impact encaissé → +50 % d'or du boss et +1 ◆ (label au kill,
      compté au rapport de banc). **Banc** : le pilote esquive UNE fois par
      signature (ruée de profil — mesures justes) ; sonde `sg`/`esc`/`escn`,
      rapport `escortes_lachées` + `boss_sans_faute`. Zéro allocation (corps
      pré-alloués, billes du pool `sig`, sprites cuits — « canvas run +0 »).
      Captures `docs/x13c-rideau.png`, `x13c-croix.png`, `x13c-escorte.png`
      en 1024×768. ✅
- **PHASE X13b** — v0.22.1 : « ESQUIVE ET PAUSE » (retours du joueur après
     playtest : « mal place les boutons de pause », « pourquoi pas une esquive
     au clic gauche ? »). **1. LE VAISSEAU GARDE SA ZONE DE VOL** : les 35 %
     du BAS de l'aire (`SHIP_ZONE` — player.js) ; le curseur peut monter plus
     haut : il suit en X et reste au plafond de sa zone, et quand le curseur
     QUITTE l'aire (`pointerleave`) il S'IMMOBILISE sur place (reprise au
     retour). Le pause n'est plus une course en haut de l'écran : **clic
     DROIT = pause** (contextmenu, en plus de P / Échap) + un 2ᵉ bouton ⏸
     ≥ 44 px EN BAS À GAUCHE, sous la zone de vol (tablettes comprises) ; le
     texte de pause rappelle « P · Échap · clic droit — reprendre ».
     **2. L'ESQUIVE, FAÇON HADES** : clic GAUCHE en vague = ruée vers le
     curseur (150 px max en 0,18 s), INVULNÉRABLE pendant la ruée + 0,1 s —
     les orbes la traversent, aucun combo perdu ; traînée de 4 silhouettes
     PRÉ-CUITES en fondu (cuites au chargement — « canvas run +0 »). Clavier :
     `Maj` · tactile : DOUBLE-TOUCHER. **2 charges** rechargées une par une en
     1,4 s (`DASH_*` data-driven), lues sur des losanges sous la coque (PLEINS
     = prêts) ; une orbe FRÔLÉE pendant la ruée paie **+1 combo et +5 mana**.
     Le clic qui PASSE la respiration reste : en respiration, clic = passer ;
     en vague, clic = esquiver. Commune à TOUTES les classes — la CHARGE du
     Bélier (Q) lui reste. **ARBRE ✧** : LE REMPART gagne « PAS DE CÔTÉ »
     (31ᵉ nœud — +1 charge au niveau 1, −0,2 s de recharge par niveau).
     **Banc** : le pilote AUTOMATIQUE esquive quand une orbe va le toucher
     dans ≤ 0,3 s — les mesures restent justes. Captures
     `docs/x13b-esquive.png`, `x13b-pause.png` en 1024×768. ✅
- **PHASE X13a** — v0.22.0 : « LE RETOUR JOUEUR » (playtest X13a). **§0 —
     L'ARBRE ✧ SANS NOM TRONQUÉ** : `.tree-name` passe à 10 px avec césure
     française propre (`hyphens:auto`, `lang=fr`) — « CRITIQUE CHIRURGICAL »,
     « MÉDITATION », « PROSPÉRITÉ » tiennent sur 2-3 lignes, plus jamais de
     « … » final. **A — LES ORBES PARTENT DE LEUR TIREUR** : l'annonce
     pointillée (`drawOrbeLines`) EST MORTE. Un tir s'annonce 0,6 s SUR le
     tireur : sa coque s'allume EN ROUGE (sprites pré-cuits, `canTell` au
     prewarm) + un anneau rouge PLEIN qui se resserre (22 → 6 px) sur son
     canon. L'orbe part de la position ACTUELLE du tireur (ancre relative —
     têtes, tourelles…) ; tireur mort → demande ANNULÉE ; plafond VÉRIFIÉ À
     LA DEMANDE (refusée → l'ennemi retentera) : plus de file ni de
     clignotement. Seuls les ennemis dans 0-70 % de la hauteur tirent ;
     l'explosion fulgur devient une ONDE DE CHOC — vaisseau dedans → combo à
     zéro, rien d'autre. **B — LA BANDE DU BOSS EST LE PREMIER PLAN** :
     `#boss-strip` OPAQUE (z-index 7, encoches de phase dans la piste DOM),
     jauge canvas morte ; `UI_TOP.text` = bas de la bande + 24 px — AUCUN
     texte (bulle codex, étiquettes d'ennemis) dans sa zone, et PLUS de bulle
     codex pendant un siège. Chrono : la bande pulse en rouge ≤ 10 s.
     **C — DES VAGUES PLUS FOURNIES** : taille = 12 + vague × 4 jusqu'à 90,
     puis +1 toutes les 2 vagues jusqu'à 150 (`WAVE_N_*` en tête du fichier) ;
     au-delà de 90 la vague ARRIVE EN SALVES (2-3 paquets, marqueurs ▼) —
     l'écran respire, la pression reste continue. Descente de formation
     +1 %/vague (plafond ×2, au lieu de +8 %), élites +0,5 pt/vague (table
     `ELITE_*`, plafond 25 %) ; les gimmicks profonds s'échelonnent
     (fantôme 17 → reflet 30) : à la vague 30+, TOUS les types sont présents.
     **D — DES BOSS PLUS DANGEREUX** : la marche ×30 → ×2400 laisse place à
     une courbe CONTINUE `bossWaveMul(w) = 30 × 1,02^(w-1)` (`BOSS_WAVE_
     GROWTH`, calibrée au banc) ; chaque phase AJOUTE son attaque (hydre :
     paires larges ph.2, anneau radial ph.3 ; éclipse : anneau cristallin
     ph.2) — jamais de remplacement ; À MI-CHRONO le boss S'ÉNERVE : cadence
     ×1,3 (s'AJOUTE à la RAGE) + liseré rouge pulsant, et JAMAIS de soin.
     **Banc** : le fullrun mesure désormais les temps de vague et de boss aux
     vagues 5/20/40/60 + les vies perdues avant la vague 40. Captures
     `docs/x13a-annonce-tir.png`, `x13a-vague40.png`, `x13a-boss-barre.png`. ✅
- **PHASE X12a** — v0.21.0 : « LECTURE D'ABORD » (retour playtest sur
     `docs/x11b-bis-saut.png` / `x11c-arbre.png`). **L'ÉCRAN SAUT QUANTIQUE
     EST DÉDIÉ** (`#saut-overlay`) : titre, LE GROS CHIFFRE « dégâts ×A → ×B »
     (recette EXACTE de `commitSaut`, prévisualisée FROID par `sautPlan`), la
     ligne du butin « +N ◆ · tu repars avec … ● » et DEUX boutons —
     « SAUTER » (or, principal) / « PAS ENCORE » (l'offre reste au HUD). Les
     OPTIONS et la VERSION vivent DANS LA PAUSE seulement (fin de la version
     affichée 2×, du bouton ambigu « REPRENDRE LA COURSE »). **ÉTIQUETTES
     D'ENNEMIS** : muettes 2 s après l'apparition puis fondu ; SEULS les
     ÉLITES/BOSS portent un nom, JAMAIS plus de 3 à l'écran — les 3 plus
     proches du vaisseau (`pickEnemyLabels`, trio trié sans allocation ; la
     vague 41 ne sature plus). Annonces de compétences (« MAIN D'OR ! »…)
     masquées dès qu'un écran/menu est ouvert. **ARBRE ✧ SUR TABLETTE** : le
     NOM de chaque nœud est écrit SOUS lui (≥ 11 px, 2 lignes max), toucher un
     nœud le CHOISIT et ouvre sa FICHE (nom · niveau · aujourd'hui → ensuite
     · coût) — « AMÉLIORER (1 ✧) » est la seule façon d'ACHETER (un 2ᵉ
     toucher n'achète pas) ; nœuds ≥ 56 px, RÉINITIALISER contrasté ≥ 4,5:1.
     **TACTILE** : toute fiche au survol s'ouvre AU TOUCHER (délégation
     clic+survol) ; cibles ≥ 44 px partout (SON · II · onglets · MAX/AUTO).
     Captures `docs/x12a-*.png` en 1024×768. ✅
- **PHASE X11c** — v0.20.2 : « L'ARBRE DE COMPÉTENCES » (façon TAP TITANS 2 :
     on SE SPÉCIALISE). Les POINTS ✧ sont PERMANENTS (jamais perdus au saut) :
     +1 la première fois qu'une DIZAINE de vagues est atteinte (record à vie),
     +1 par Architecte vaincu à chaque étage nouveau, +1 tous les 3 sauts
     quantiques. **L'ARBRE** (table `ARBRE` — 30 nœuds dans `arbre.js`) : 5
     BRANCHES = les 5 PATRONS (couleur et forme — LA LAME/triangle, LE
     REMPART/cercle, LA FORGE/carré, L'ESCADRE/hexagone, LE CHAOS/étoile),
     chacune avec 3 RANGÉES de 2 nœuds, niveaux 1-5 ;
     une rangée s'ouvre avec 5 points dans la précédente. Effets SIMPLES et
     RÉELS (Affûtage +dégâts, Coup mortel, Frappe céleste = la frappe orbitale
     avec 2-3 rayons, Second souffle, Temps suspendu +chrono de boss, Avarice,
     Trésor de boss, Atelier efficace, Formation des ailiers, Clone étendu,
     Chaînes, Prospérité, Saut de vague…). Les nœuds « ACTIF » AMÉLIORENT les
     compétences EXISTANTES (Q + touches 1-4) — aucune nouvelle touche. **Écran
     ARBRE** : 4ᵉ onglet du chantier — 5 colonnes colorées, nœuds = la forme
     du patron (icônes CUITES au prewarm), lignes de branche, survol = effet
     actuel → suivant sans jargon, bouton RÉINITIALISER (gratuit la 1ʳᵉ fois,
     puis 10 ◆ — les ✧ rentrent tous). Banc : `tree=tri5,hex3…` force des
     branches entières. Agrégats posés au purchase uniquement (`treeFx`, école
     heroFx) — **canvas run +0**. Capture `docs/x11c-arbre.png`. ✅
- **PHASE X11b-bis** — v0.20.2 : « LE PRESTIGE DOIT PAYER ». Constat de X11b :
     run 1 = mur vague 95, run 2 après SAUT = vague 90 — le prestige ne servait
     À RIEN (round-robin dilué, aucune base permanente). Quatre leviers FIXES,
     tous data-driven dans `reliques.js` ; la courbe du MUR ne bouge PAS
     (`GOLD_BASE`, `WAVE_HP_UNIT`, `BOSS_WAVE_STEPS` et les bandes des tests
     intouchés). **1. LE ◆ À VIE PA** — chaque ◆ gagné depuis le début
     (dépensé ou non ; `x6.noyTot` dans storage.js) donne +2 % de DÉGÂTS (vaisseau
     + héros + compétences) ET +2 % d'OR, en ADDITIF (`RELIC_BASE_PCT = 0,02`,
     mult. = 1 + 0,02 × ◆total), fusé dans `RUN_ART.dmg`/`.gold` au lancement
     (`computeRunArt` — la boucle chaude ne fait que lire) ; la TÊTE du
     RELIQUAIRE le lit : « Tes 1 004 ◆ : dégâts ×21,1 · or ×21,1 ». **2.
     L'ÉCRAN DE SAUT** — le récap affiche « APRÈS LE SAUT : DÉGÂTS ×A → ×B »
     (calcul EXACT avec le gain : base à vie recalculée + LAME dépensée, via
     `relicMetaDmg`) ; le bouton du HUD/panneau droit (`SAUT_SHOW_WAVE = 40`)
     n'apparaît qu'à la vague 40 (avant, le gain est ridicule) et pulse UNE
     fois quand le pilote/joueur stagne (deux chronos de boss ratés DE SUITE —
     un boss tombé les remet à zéro). **3. autoSpendRelics À ORDRE FIXE** —
     LAME (dégâts) → SABLIER (chrono boss) → LIVRE DES ÉTOILES, puis LE RESTE
     en round-robin : fini la dilution (le pilote/banc et `prestige=N`
     dépensent à cet ordre ; le joueur garde la main sur ses ◆ pour les
     vaisseaux). **4. DÉPART RAPIDE** — `JUMP_HEADSTART = 0,25` : la run 2
     commence avec l'or équivalent de la vague (vague max × 0,25 — recette
     `waveHpTotal × OR_PER_HP`, à mw = 95 → ~42 k ●) : fini les 30 vagues
     faciles à la main. Au passage : les boutons CHANTIER NAVAL / CODEX du
     menu ne portaient pas la classe `.ch` (fond blanc, texte illisible) —
     posée.
     Mesures : stability 30 s — FPS 60 · p90 0,2 ms · canvas run **+0** ·
     zéro erreur ; fullrun (budget 2 — **UN seul utilisé**) : **W1 = 85 →
     W2 = 140**, gain **+55 vagues** (cible : W2 ≥ W1 + 15 ✓). Le mur de
     run 1 (85) vit DANS la bande naturelle de X11b (70-90, bruit des
     gimmicks ±5-10 — la courbe est intacte) ; la run 2 n'a PAS rendu son
     mur : ses boss jusqu'à 135 tombent en ≤ 31 s, puis le palier de la
     vague 140 (TTK 54 s > chrono, trois fois) l'arrête — le plafond de
     mesure `WAVE_MAX = 140` coïncide avec son premier boss INCASSABLE.
     Captures `docs/x11b-bis-{reliquaire,saut}.png`. ✅
- **PHASE X9b** — v0.20.1 : « LE PRESTIGE SAUT QUANTIQUE » (Tap Titans : on
     recommence PLUS FORT) + L'ÉQUILIBRAGE du mur. **1. LE SAUT** — dès la
     vague 25, « ⟲ SAUT QUANTIQUE » (HUD **et** panneau droit) affiche son gain
     D'AVANCE (« +14 ◆ ») et termine la run VOLONTAIREMENT : vague 1, or et
     atelier À ZÉRO — mais des **RELIQUES ◆** tombent (les Noyaux, RENOMMÉS),
     formule FIXE `(vague max − 20)^1,6 × bonus du LIVRE` ; **mourir ne paie que
     50 %** — le saut d'avance est la vraie récompense. Écran RÉCAP : vague max,
     reliques gagnées, puissance abandonnée (multiplicateur total de dégâts).
     **2. LE RELIQUAIRE** (3ᵉ onglet du chantier — `reliques.js`, table
     `ARTEFACTS` data-driven, niveaux ILLIMITÉS à coût croissant) : LAME
     ANCIENNE (×1,1 dégâts/niv.) · NOYAU D'ORBE (+1 bouclier de départ / 5
     niv.) · FORGE CUBIQUE (×1,15 or) · MATRICE HEX (ailiers ×1,2) · LIVRE DES
     ÉTOILES (+5 % reliques — la priorité des experts) · SABLIER (+3 s de
     chrono/boss) · CARTE STELLAIRE (départ vague niv. ×2). Chaque artefact :
     icône géométrique CUITES au prewarm (dataURL) + couleur de SON patron ;
     les vaisseaux restent au hangar (◆ aussi). **3. L'ÉQUILIBRAGE FIXE** —
     PV ennemis **×1,16/vague**, **PV BOSS = PV VAGUE × 30, puis ×2400 dès la
     vague 60** (`BOSS_WAVE_STEPS` — la courbe des boss EST celle des vagues ;
     X11b mesuré : un palier plat laissait le TTK croiser le chrono qu'à la
     vague ~140 — le palier profond pose le MUR vers 85), or par
     kill **×1,04/vague** (`GOLD_BASE`/`GOLD_STEP` ; un boss paie `BOSS_GOLD_MUL`
     kills ordinaires, une élite le double — TOUT l'or suit la courbe LENTE :
     mesuré, un jackpot ∝ PV mâché épinglait le DPS aux PV et NUL mur ne venait) :
     cet écart pose le MUR. Mesuré (fullrun final ×13, auto-achat
     + compétences) : **mur RUN 1 à la vague 95** — bande visée 70-90, marge
     +5 ASSUMÉE : le TTK des gimmicks (prisme/éclipse/tisserand) joue de 0,5 à
     21 s quelle que soit la masse et le mur porte ±5 vagues de BRUIT ; après
     UN saut les ◆ dépensés en round-robin **la run 2 atteint la vague 90
     (Δ −5)**. Les ◆ PAIENT VRAIMENT — SABLIER mesuré à +6 s de chrono (45 →
     51 s), mods réels en run 2 — mais le round-robin DILUE les dégâts et la
     promesse +15-30 retombe dans le bruit : un saut rapproche le mur, ne
     l'étend pas. (Le lever de δ — SABLIER seul prioritaire — reste la piste.)
     **4. RETOUCHES X11A** — le bandeau « SECTEUR n — ÉTAGE » est borné à
     l'aire (measureText UNE fois au déclenchement, plus de « CTEUR 1 » coupé
     à 1024 px) ; le balayage des boss borne la forme ENTIÈRE (table
     `SPREADS` — têtes de l'HYDRE, reflets du PRISME, disques de L'ÉCLIPSE —
     16 px de marge ; les pylônes du TISSERAND sont ancrés au monde).
     **5. BANC** — `prestige=N` simule N sauts (◆ dépensés de façon
     équilibrée) ; le fullrun enchaîne DEUX runs (sonde `rn`/`jm`,
     `window.__doSaut`) et juge la promesse. Mesures : stability 30 s —
     FPS 60 · p90 0,2 ms · canvas run **+0** · zéro erreur ; fullrun final
     (×13) : mur **95 → 90** (Δ −5 — le bruit des gimmicks ±5 vagues ; les ◆
     paient : chrono 45→51 s, la promesse +15-30 n'a pas tenu — dit en tête
     de section). Captures `docs/x11b-{reliquaire,saut}.png`. ✅
- **PHASE X11a** — v0.20.0 : « QUATRE NOUVEAUX BOSS + LE PLAFOND 1200 »
    (la rotation par étage). **1. ROTATION PAR ÉTAGE** (`BOSS_ROTATION`,
    data-driven) : chaque étage (16 vagues) programme son trio de boss —
    ARCHITECTE aux vagues %16, l'étage 2 ouvre sur TISSERAND / HYDRE /
    PRISME, l'étage 3 sur CHIMÈRE / ÉCLIPSE / HYDRE ; `boss=<kind>` force un
    modèle au banc. **2. LE TISSERAND** : 4 pylônes ancrés au monde, fils de
    soie entre paires — un fil traversé CASSE le combo et ralentit le
    vaisseau 1 s (×0,45) ; l'ŒIL tendu est sa fenêtre (×0,24 dégâts), clos
    la carapace avale tout ; chaque pylône abattu paie 5 % de sa vie en BRUT.
    **3. L'HYDRE** : 3 têtes qui mordent à leur tour, le corps ne prend que
    ×0,25 tant qu'une tête vit ; une tête coupée repousse à 8 s SAUF plaie
    CAUTÉRISÉE par un orbe renvoyé (la déflectrice joue) ou un tir.
    **4. LE PRISME** : 2 faux reflets qui éclatent en orbes et
    recristallisent (éclats en pointillés animés) — le VRAI est le corps,
    liseré blanc scintillant ; phase 3 = LASER au secteur annoncé.
    **5. L'ÉCLIPSE** : 2 disques orbitant — le sombre avale (0 dégât, renvoi
    d'orbe sur 10), le CLAIR est la faille ×2,2 (cœur et visée du pilote le
    suivent) ; leurs rôles S'ÉCHANGENT à chaque phase. Rognes communes : PV
    par palier, immunisés aux poussées, orbes annoncées (plafond 8), zones
    ~1 s, 3 phases, entrée codex + point faible, musique épique (X10e,
    automatique). **6. PREMIÈRE VICTOIRE D'UN MODÈLE** : coffre LÉGENDAIRE
    garanti + 1 point ✧ gravé au codex (arbre FUTUR — une source ; `stars`
    dans storage.js). **7. MISE EN PAGE** — seuil de tiroir 1000 → **1200 px**
    et le tiroir FERMÉ ne fuit plus dans la rangée (`body:not(.sp-open)
    #side-wrap{display:none}` : l'aire de jeu reprend la largeur) ; bannière
    codex qui RETOURN À LA LIGNE au mot, largeur bornée à l'aire ; le tiroir
    se referme à chaque vague. Sous-parties via `subHit()` (codes BSUB,
    effets côté main) — zéro allocation en boucle chaude, sprites des 4 boss,
    billes et étiquettes CUITs au prewarm (« canvas run +0 »). Mesures :
    banc TTK `aim build=max` — tisserand ~40 s · hydre ~45 s · prisme 30,7 s
    (bande 15-45 s) ; stability 30 s — FPS 60 · p90 0,2 ms · canvas run +0 ·
    zéro erreur. Captures `docs/x11a-{tisserand,hydre,prisme,eclipse}.png`
    + `docs/x11a-layout-{900,1024,1280}.png`. ✅
- **PHASE X10e** — v0.19.4 : « FONDS ÉVOLUTIFS ET MUSIQUE » (retour joueur :
    « le fond c'est toujours la même chose ; musiques d'ambiance et musiques
    épiques pour les boss »). **1. UN FOND PAR SECTEUR** (`background.js` —
    table `FONDS`, data-driven) : CEINTURE = champ d'astéroïdes VECTORIELS
    (polygones en fil de fer) + poussière en parallaxe · RUCHE = maillage
    hexagonal organique qui « respire » + spores lumineuses · NOYAU = grille
    de perspective qui file vers l'horizon (borne d'arcade) + PULSATIONS
    ROUGES · SEUIL = trou noir à anneau d'accrétion et étoiles étirées.
    2-4 calques CUITs par fond (pré-cuits au chargement — « canvas run +0 »),
    défilement vertical lent à vitesses différentes, fondu de 2 s au
    changement de secteur ; chaque nouvel ÉTAGE relance la série avec une
    VARIANTE (teinte décalée + un élément en plus : nébuleuse aux volutes,
    aurores, débris d'une station géante, constellation des 5 formes — table
    `FONDS_EXTRAS`). Le fond reste sombre : les tirs se lisent toujours.
    **2. MUSIQUE PROCÉDURALE** (`audio.js` — aucun fichier) : ambiance par
    secteur (bourdon grave + nappe + arpège dans la GAMME du secteur —
    mineur naturel / pentatonique / phrygien), tempo qui monte aux vagues
    4-5 ; couche ÉPIQUE sur les boss (kicks graves sur les temps, basse en
    octaves, accord tenu — plus intense à chaque phase ; l'Architecte a son
    thème plus lent et plus grave), fondu d'entrée et retour à l'ambiance SUR
    L'ACCORD FINAL à sa mort ; volume MUSIQUE réglable séparément des effets
    (slider dans la pause, mémorisé). Nœuds RECYCLÉS : anneaux horodatés +
    polyphonie plafonnée à 10 — le compte de nœuds reste STABLE
    (`noeuds_musique` / `pic_noeuds_musique` au rapport de banc).
    **3. SIGNATURES DE TIR PAR PATRON** : triangle sec et aigu · cercle rond
    · carré grave · hexagone métallique · étoile cristallin — max 6 voix de
    tir. **4. RETOUCHES** — les paliers des HÉROS se replient (« ✓ 10 · 25 »
    + le PROCHAIN ; la liste complète au survol ou au clic « ▾ paliers »),
    les pastilles du draft passent SOUS le texte (plus de bloc qui coupe les
    phrases), les étiquettes de compétence (« MAIN D'OR ! ») portent un
    contour sombre. Mesures : stability 30 s (vagues 13/14/16/19) — FPS 60 ·
    p90 0,2 ms · canvas run **+0** · nœuds musique 9-12 (pic ≤ 15, STABLE) ·
    zéro erreur. Captures `docs/x10e-ceinture/ruche/noyau/seuil/variant/pause.png`. ✅
- **PHASE X10c** — v0.19.2 : « L'ATELIER AU NIVEAU DE TAP TITANS » (l'atelier
    est cool mais on peut POUSSER le truc beaucoup plus loin). **1. LES AILIERS
    = HÉROS** — chacun des 5 alliés a SON niveau ILLIMITÉ (coût ×1,075) et des
    PALIERS à niveaux FIXES (10/25/50/100/200/400/800 — table `AILIER_PALIERS`)
    qui débloquent une passive affichée D'AVANCE (✓ acquis, → prochain) : ×2 du
    rôle au niv. 10, +100 % dégâts du vaisseau à 25, +10 % or à 50, transpercent
    à 100, ×2 dégâts de TOUS les ailiers à 200… Un RÔLE et une couleur de patron
    par héros (dégâts boss, or, critique, cadence, renvoi des orbes — table
    `AILIERS`, agrégats posés à l'achat : `applyHeroFx`). **2. COMPÉTENCES À
    MANA** (façon Tap Titans) — jauge de MANA rechargée au TEMPS (4/s, FIXE),
    4 compétences achetables puis améliorables à l'or (`SKILLS`), touches
    1-2-3-4 : FRAPPE ORBITALE (un rayon CUIT tombe sur le boss / l'ennemi le
    plus fort — dégâts = 30 s de ton DPS théorique), MAIN D'OR (15 s, chaque
    kill rapporte ×4+ or), CLONE (un double blafard tire AVEC toi 12 s), CRI DE
    GUERRE (ailiers ×2 cadence 15 s). **3. ÉQUIPEMENT DE BOSS** (Tap
    Titans/PoE) — chaque boss TUÉ lâche UNE pièce (CANON/COQUE/MOTEUR/NOYAU),
    rareté de couleur (commune blanc / rare bleu / épique violet / légendaire
    or — pondération FIXE) et 1-3 bonus en % ; la MEILLEURE par emplacement
    reste toute la partie, l'autre se RECYCLE en or (∝ rareté et étages).
    **4. RACCOURCIS** — interrupteur ACHAT AUTO (la meilleure amélioration
    rentable toutes les 2 s — `bestLine` : UNE vérité « puissance/prix »),
    bouton MAX PAR LIGNE, et « +X % DPS » affiché AVANT chaque achat (VERT si
    c'est le meilleur rapport). **5. TOUT RESTE FIXE** (rien d'adaptatif) ; le
    pilote du banc (`aim`) utilise ACHAT AUTO + lance les compétences dès
    qu'elles sont prêtes ; étiquettes des compétences/pièces CUITES au
    chargement (« canvas run +0 »). Mesures : banc vague 8 (aim, build=max) —
    FPS 60 · p90 0,6 ms · pire 1,6 ms · canvas run **+0** · tirs_face_boss
    225/225 ; fullrun 1500 — **VAGUE 49** (la borne du banc passait de 40 à
    48 : les boss tombent en ≤ 7,5 s), étages 3, chronos ratés 0, zéro erreur.
    Capture `docs/x10c-atelier.png`. ✅
- **PHASE X10d** — v0.19.3 : « INSTRUMENT VECTORIEL » (la refonte DA, AUCUNE
     logique de jeu). **1. LA COLONNE DES PATRONS** — 5 grandes formes
     clip-path (tri/cercle/carré/hexa/étoile) qui se REMPLISSENT 1/3 · 2/3 ·
     plein par palier (2·5·9 investis), liseré qui PULSE UNE FOIS au
     franchissement ; clic/survol → les cartes du patron s'ouvrent dessous.
     **2. HUD ÉPURÉ** — plus que vague · vies · or ● · combo · pause ; la
     bande du BOSS vit DANS l'aire, score/record/version dans la PAUSE.
     **3. ONGLETS** — colonne droite Atelier (défaut) · Effets · Stats ;
     critique PLAFONNÉ à 100 % (le surplus → ligne « +X % dégâts
     critiques »), stats au formateur `fmt` (« 3,1 K », plus de « 25085,2 »).
     **4. BUGS** — popups « +K 3,1 » (ordre des glyphes inversé), étiquettes
     d'ennemis longues (→ « Type ◆Affixe » + grille anti-superposition),
     halos/planètes/bulles trop gras, draft = filigrane de la forme du
     patron. **5. DA** — bornes d'arcade vectorielles : fond #16122E, trait
     45° chanfreiné (.ch), OXANIM (nombres, tabular-nums) + ATKINSON
     HYPERLEGIBLE ; < 1000 px → tiroir « Build · Atelier ». Captures
     `docs/x10d-jeu.png` / `-draft.png` / `-mobile.png`. ✅
- **PHASE X10b** — v0.19.1 : « LE CHANTIER NAVAL » (le hangar devient un
    chantier de classes — comme les armes d'HADES). **1. CINQ CLASSES qui
    changent la FAÇON de jouer** (`vaisseaux.js` — table `CLASSES`, data-driven) :
    FLÈCHE (cadence ×1,3 ; actif RAFALE 3 s à cadence ×3), BÉLIER (corps à
    corps : tir ×0,75 mais AURA DE COQUE <80 px qui mord ×1→×3 selon la
    proximité, le contact PERCUTE l'ennemi sans casser le combo, déflecteur
    ±40° ; actif CHARGE = ruée de 220 px invulnérable qui transperce puis
    revient), ORBE (déflecteur ±45°, orbes renvoyées ×2 dégâts ; actif BULLE
    4 s : tout est renvoyé), RUCHE (+2 ailiers gratuits dès la vague 1,
    ailiers ×1,5 ; actif ESSAIM : mitraillage en étoiles sur l'ennemi le plus
    fort), BLOC (obus lents qui EXPLOSENT en zone ; actif BARRAGE : 12 obus
    en éventail). **Pouvoir actif à la touche Q**, recharge LISIBLE (anneau
    dessiné par le vaisseau, 3 couleurs : prêt / recharge / actif).
    **2. LA MAÎTRISE 1-10 par classe** — les vagues atteintes se versent à la
    classe jouée (`x6.mastery`, storage.js) ; chaque niveau débloque un bonus
    VISIBLE (`mast:[10]` par classe, fusionnés dans une table `mfx` allouée
    UNE fois par run par `computeLoadout`) : zéro recalcul en combat.
    **3. DA — L'ÉTOILE** : les spirales quittent le jeu (patron violet =
    étoile à cinq branches nette, traînées de moteur en ÉCLATS d'étoile
    compacts, missiles d'ESSAIM = éclats d'étoile CUITs). **4. ÉCRAN** :
    « HANGAR » → « CHANTIER NAVAL » avec ONGLETS (LES CLASSES / PACTE DE
    CHALEUR), cartes animées (`drawClassDemo` — l'arme et l'actif de chaque
    classe se VOIENT, boucle rAF propre au menu), barre de maîtrise + bouton
    CHOISIR. Le banc accepte `ship=ID` (FLÈCHE/ORBE/BÉLIER/BLOC/RUCHE,
    maîtrise au max) ; stability mesure les CINQ classes. ✅
- **PHASE X10a** — v0.19.0 : « RETOURS JOUEUR ~VAGUE 60 » (les défauts que
   le banc et les parties récentes criaient). **1. LES EMPLACEMENTS PAR
   COULEUR SONT ANNULÉS** — plus d'écran « REMPLACER ? » ni de losanges : une
   carte se PREND, les piles restent des niveaux (X9d réglait un jeu qu'on
   jouait moins). **2. BOSS INTUITIFS** — RÉGÉNÉRANT MORT : l'affixe **PLASTRON**
   (`dmgF 0,8` — −20 % de dégâts SUBIS, icône deux chevrons cuites) remplace la
   vie qui remonte ; VOLATILE devient **repos ×0,6** entre salves (la salve
   élargie vit par les offsets) ; poussée RECUL **immunisée** sur boss et
   COLOSSE (ancrages lisibles) ; laser pré-annoncé 1,0 s (zone qui s'allume).
   **3. LA PAUSE** — état `pause` : bouton ⏸/▶ au HUD, overlay, touche P/Échap,
   auto-pause onglet caché (hors banc) ; le HUD RESTE visible. **4. VIES
   SEULEMENT À LA LIGNE** — `loseLife` ne compte plus que la ligne du bas
   (`bLineLives` au rapport). **5. LES ORBES** (nouveau `orbes.js`) — tout tir
   ENNEMI ordonné devient une **ORBE** : annonce pointillée 0,6 s (ligne qui
   CLIGNOTE si le plafond de 6 — 8 avec boss — est plein), vitesse FIXE, chute
   (champ de gravité compris) ; un SEUL sprite cuit (cœur blanc, halo rouge) —
   les boss gardent leurs billes/lasers. **6. LE DÉFLECTEUR** — l'arc ±25° au-
   dessus du vaisseau (table `DEFLECT`) ATTRAPE l'orbe dans son cône et la
   renvoie en **plomb doré ×10** (RIPOSTE : ÷3 éclats, total ×1,5) ; hors arc
   elle casse le COMBO (pas une vie) + 1 s d'invulnérabilité ; MIROIR = renvoi
   TOTAL permanent (8 s, cumulable), BOUCLIER/BARRIÈRE/COQUILLE = ARC ÉLARGI
   ±50°, GLAS/CANON DE VERRE = arc étroit ±20° — les « boucliers » et le « soin
   de secours » deviennent de l'ARC (`arcT`/`arcBonus`, `ship.wideArc`).
   **7. FUSION DES SALVES** — au-delà de 5 projectiles, les rayons se
   FUSIONNENT : 5 rayons couvrant la même ouverture, dégâts répartis à parts
   égales (poids conservé), épaississement +1 px/palier (plafond +6) ; sprites
   fusion cuits. **8. LISIBILITÉ** — tirs sans halo (alpha 0,65 cuite), orbes
   seules objets vifs, particules ×0,5 au-delà de 40 projectiles ; nombres de
   dégâts à TROIS états (tous/importants/dés) et regroupement 0,15 → 0,4 s ;
   colonne droite calée SOUS le HUD (`--hud-h`) ; typo « Ailiers ». Captures
   `docs/x10a-orbes.png` + `docs/x10a-pause.png`. Mesures (série 2) : vague
   60 · FPS 60 · p90 **0,8 ms** (série 1 : 1,0) · pire 1,4 ms · ennemis max
   147 · canvas run **+0** · `tirs_face_boss` **910/910** (le pilote mord le
   boss) ; stability 30 : zéro erreur sur 4 vagues ; fullrun 1500 : vague 41,
   l'infini tient. ✅
- **PHASE X9d** — v0.18.3 : « RETOURS DE JEU DU JOUEUR » (6 points, tous
   prioritaires). **1. LA RESPIRATION** (HADes : la salle est calme une fois
   nettoyée) — après un BOSS : **6 s** sans ennemi, TOUT le loot de l'écran
   (coffre compris) est **AIMANTÉ** vers le vaisseau (approche exponentielle
   `BREATH.MAG_K` — ≤ 0,8 s), compte à rebours central « VAGUE n DANS 3…2…1 »,
   ESPACE/clic pour passer ; après une vague NORMALE : 2 s + l'aimant sur le
   butin restant (table `BREATH` en tête de main.js ; le drapeau `swarm.breath`
   fige l'avancement de vague côté enemies.js). **2. LE LOOT DEVANCE LA HORDE**
   — capsules/or/coffres tombent à **155 px/s FIXES** (×2,5 la vitesse moyenne
   d'un ennemi ≈ 62 px/s — table `LOOT_FALL` powerups.js, plafonnée « attrapable »)
   + **AIMANT DE BASE 70 px** (Vampire Survivors — `MAGNET_BASE`, l'amélioration
   AIMANT s'y ajoute) ; le loot qui sort par le bas est perdu… sauf en
   respiration. **3. LE MIROIR À CHARGES** — « je suis invincible » : 3 renvois,
   puis recharge **1 charge / 2 s** (`MIRROR_CH` ships.js), petits points au-dessus
   de l'aura ; MIROIR PERMANENT : **+1 charge max (4)** et recharge **×0,7** —
   l'aura peut durer, l'invincibilité non (les tirs non renvoyés touchent).
   Textes + glossaire à jour. **4. EMPLACEMENTS PAR COULEUR** (HADes/PoE) —
   **3 emplacements de cartes par patron** (4 au palier III), les DUOS ont leur
   propre ligne (**2 max**, table `SLOT_*` cards.js) ; améliorer une carte déjà
   prise ne coûte rien. Couleur pleine → l'écran « **REMPLACER ?** » liste les
   cartes actuelles avec leur texte : un clic RETIRE (la carte rend **50 % de sa
   valeur ✦** — `SLOT_ECHO`), ANNULER rend au draft ; `recardAll()` recalcule
   ship/cardStats/BUS depuis la base posée au lancement. Panneau MON BUILD :
   **◆◆◇ par couleur** + « DUOS ACTIFS n/2 » ; le draft marque « REMPLACE » ;
   le pilote du banc retire la carte de plus bas niveau. **5. ADIEU AUX PV SOUS
   LES ENNEMIS** — les pastilles « une par PV » (illisibles) laissent place à
   une **barre de vie fine 2 px** dans la couleur de l'ennemi, affichée
   SEULEMENT s'il vient d'être touché (1,6 s) et pèse plus que 3× le dégât d'un
   tir (`HP_BAR`) ; les nombres restent aux BOSS (HUD) et au COLOSSE. **6.
   L'ENTRÉE PAR LE BORD HAUT VISIBLE** — le HUD ne recouvre pas le canvas ;
   bande d'entrée réservée (`ENTRY` : zone y ≥ 60, bord dégagé 50 px) — un
   ennemi naît au bord annoncé **0,4 s** par un marqueur **▼ de sa couleur**,
   puis RUSH (×3,2) jusqu'à sa zone ; formations réécrites en retards
   d'entrée (`{ x, d }`), comètes ≥ zone de vol ; boss et COLOSSE conformes
   (sprite entier visible). `stability 30` + `fullrun 1500` : voir chiffres
   dans la conversation de livraison. ✅
- **PHASE X9a-ter** — v0.18.2 : « FINITION DE L'ATELIER ET ÉCONOMIE DE
   L'OR ». La farm de fin ne payait plus rien (vagues 39-40 : ~1 ●/s nets
   pour une moins chère à 5,4 K ● — le joueur ne peut plus progresser).
   **L'OR suit EXACTEMENT les PV RÉELS** : ● = max(1, (maxHp + bouclier) ×
   `OR_PER_HP`) — la courbe ×1,13/vague et les élites sont DÉJÀ cuites dans
   maxHp au spawn ; constante recalée à **1,2** (×6), formule FIXE, UNE
   table en tête d'`atelier.js`, rien d'adaptatif. **Mise en page**
   (`docs/x9a-ter.png`) : l'ATELIER quitte la colonne gauche (il COUPAIT la
   spirale) pour la colonne DROITE, au-dessus d'EFFETS ACTIFS —
   `#side-col-right` les empile et **chaque colonne défile seule** si elle
   est trop haute (wrapper transparent < 1000 px : tiroirs et surcouche
   intacts). **Textes X8a relus** (zéro jargon) : « Les ennemis détruits
   lâchent de l'or ●. Dépense-le ici : chaque amélioration dure toute la
   partie » ; « dégâts doublés dans X niveaux » (fini « palier ×2 dans
   14 niv. ») ; cadence « au maximum » ; AILIERS/ARMEMENT réécrits.
   **Stats honnêtes** (panneau droit) : « Dégâts par tir » et « Tirs par
   seconde » **incluent** l'ATELIER (`atlDmg`/`atlFire` — fini le
   ×1,0 affiché à côté des ×4,3) + deux lignes : « Ateliers : X dégâts/s »
   et « Or par seconde : X ●/s » (moyenne glissante 10 s — pool
   `Float64Array` FIXE échantillonné 2×/s, zéro allocation). Mesures :
   `stability 30` zéro erreur sur 4 vagues, FPS 60 ; `fullrun 1500` :
   **VAGUE 41 — la borne est FRANCHIE**, les 10 boss TOUS dans leur chrono
   (la Matriarcha de vague 40 : TTK **33,2 s** < 45 — X9a-bis restait à
   45,8 s), ATELIER 136/50/5/120 ; or en vague 36-39 ≈ **1,4 à 2 K ●/s** →
   un niveau de CANON (~35 K ●) en ~20-35 s : la cible 20-40 s est TENUE. ✅
- **PHASE X9a-bis** — v0.18.1 : « LE PILOTE AUTOMATIQUE ET LA BOUCLE
   D'ENTRAÎNEMENT ». Le « RUN LONGUE ✓ » de X9a était FAUX : 13 min coincées
   en vague 10 ⚑FARM, 1 343 ● gagnés mais AUCUN dépensé (atelier 0/0/0/0),
   le boss jamais retenté — et dans le navigateur, « bloqué à tirer dans le
   vide, on voit le vaisseau se téléporter ». **PILOTE AUTO** (bench `aim`,
   main.js) : il DÉPENSE l'or en continu — EN BOUCLE l'amélioration LA MOINS
   CHÈRE (équilibre canon/cadence/ailiers ; ARMEMENT écarté tant qu'aucun
   allier ne tire) — et RETENTE le boss après chaque vague de farm TERMINÉE
   s'il a acheté ≥ 1 niveau depuis l'échec. Il vole à la VITESSE NORMALE du
   vaisseau (`pointer.fly` dans player.js — comme un joueur au clavier, plus
   de téléportation) et se place sous l'ennemi le plus PROCHE horizontalement
   dès que les autres sont hors de portée (fini le tir dans le vide). **LA
   VAGUE SE TERMINE TOUJOURS** : posté dans la moitié haute ET muet 20 s
   (`STALL_T`), l'ennemi se FAIT DESCENDRE — plus aucune SENTINELLE, RUCHE ou
   BASTION éternelle. **Joueur** : « ⚔ AFFRONTER LE BOSS » clignote doucement
   (classe `.hot`) dès qu'une amélioration a été achetée depuis l'échec,
   conseil « Améliore-toi à l'ATELIER (panneau de droite) avec ton or ●, puis
   réaffronte le boss » sous le bouton, raccourci clavier **B** (comme F).
   **BASTION** (« des carrés bleus que je n'arrive pas à tuer ») : son arc
   frontal ENCAISSE 6 tirs (`ARC_HITS` — fissures CUITES en 3 états ×
   idle/flash au prewarm, « canvas run +0 »), puis SE BRISE (éclat + verre
   `pickGlass`) et il devient vulnérable ; codex : « Son bouclier frontal
   encaisse 6 tirs puis se brise — ou contourne-le par les côtés. » Coquilles :
   ACHARNEMENT (plus d'ACHARNSEMENT / ACHARVERNEMENT), « une petite spirale
   PART », HERRVENT absent du jeu (seulement la colonne « Ancien » de
   `docs/textes-bonus.md`) ; le panneau EFFETS ACTIFS (droite) s'aligne en
   HAUT comme MON BUILD. `stability 30` : zéro erreur sur 4 vagues, FPS 60,
   canvas run +0 · `fullrun 1500` : VAGUE 40 (la borne du banc), étages 16 &
   32 (Architectes) ABATTUS dans leur chrono, ATELIER 93/50/3/77 — 164 773 ●
   dépensés par le pilote (bourse finale : 794), zéro erreur. Boss retentés
   après farm : OUI (16× en vague 40) ; BATTUS après farm : NON — la
   Matriarcha de vague 40 (1,24 M PV) mord 60 %+ de ses PV par tentative mais
   son TTK (≈ 45,8 s) dépasse son chrono (45 s), et l'or de farm (~1 ●/s) ne
   paie plus rien (la moins chère ≥ 5,4 K ●). ✅
- **PHASE X9a** — v0.18.0 : « L'INFINI ET LES GRANDS NOMBRES ». DÉCISION DU
   JOUEUR : la run n'a PLUS DE FIN (façon TAP TITANS 2, cœur Space Invaders
   intact). **Étages** : l'Architecte devient un boss-JALON (vagues 16, 32,
   48… une fois par étage de 16) — le battre SONNE « ÉTAGE n ATTEINT » +
   coffre doré (or ∝ étage) et la run CONTINUE ; secteurs en BOUCLE
   (Ceinture→Ruche→Noyau→Seuil) avec une teinte plus intense par étage
   (cuite, bornée à 5 paliers). Écran VICTOIRE et « mode infini » MORTS :
   le disque retient un RECORD DE VAGUE (`bestWave`). **Courbe infinie
   FIXE** : au-delà de 16, PV des ennemis ET des boss ×1,13/vague (tables
   `ENDLESS_STEP`/`ENDLESS_BOSS_STEP`, jamais adaptatives). **Chronomètre
   de boss** : 45 s (Architecte 75), barre d'or sous la barre de vie (rouge
   < 10 s) ; expiré → « TROP FAIBLE — ENTRAÎNE-TOI » + vague de **FARM** en
   boucle (drapeau ⚑ au HUD, or ∝ PV max) jusqu'à « ⚔ AFFRONTER LE BOSS »
   (bouton HUD / touche F). **ATELIER** (`atelier.js`) : l'or ● (∝ PV max,
   distinct des ✦/◆) paie des niveaux ILLIMITÉS à coût ×1,07 — CANON
   (+30 %/niv., ×2 par palier de 25), CADENCE (+2 %, cap 50), AILIER ×5
   (alliés qui tirent SEULS, couleur d'un patron, ARMEMENT pour leurs
   dégâts) ; lot ×1/×10/MAX ; panneau 3e planche (sous MON BUILD, achat EN
   JOUANT) ou surcouche PAUSÉE via le bouton 🔧 en étroit. **Grands nombres** :
   `fmt()` UNIQUE (999 → 1,2 K → M → Md → T → aa…) partout — HUD, popups et
   chiffres de dégâts (atlas étendus : virgule, espace, K M T, a-z ; strings
   mémorisés par valeur, zéro alloc). **Salve paire corrigée** : tout
   éventail porte un tir à 0° (pairs → centre + anneaux ± alternés) ; la
   compensation de visée du banc (X7d) meurt — il vise AU CENTRE.
   `fullrun.cjs` = RUN LONGUE (vague 40 / mort / 2400 s ; rapport : vague
   max, chronos ratés, or, atelier). ✅
- **PHASE X8a** — v0.17.0 : TOUTE LA PAGE + DES BONUS COMPRIS DE TOUS.
    Retour joueur : « utiliser toute la page web » et « les explications sont
    incompréhensibles ». **PLEIN ÉCRAN** (≥ 1000 px) : deux PANNEAUX HTML
    encadrent l'aire de jeu (elle garde son 3:4 et sa taille interne) —
    **MON BUILD** à gauche (les 5 patrons en couleur, leur nombre de cartes et
    leur palier EN BARRE, la liste des cartes prises avec icône pré-cuite +
    niveau x/y, les MODULES actifs, puis les DUOS) et **EFFETS ACTIFS** à droite
    (capsules temporaires avec barre de durée, stats clés en clair — dégâts par
    tir, tirs/s, projectiles, critique, vies, boucliers, vitesse — promesse de
    porte et secteur). Reconstructions DOM SEULEMENT au changement (signatures),
    4 Hz max pour les barres — `setInterval`, jamais la boucle chaude. Survoler
    une carte ouvre sa FICHE détaillée ; écrans étroits : le bouton « ☰ BUILD »
    du HUD les ouvre en surcouche. **TEXTES** : CHAQUE carte, duo, capsule,
    module, porte et trait de vaisseau réécrits (QUOI + QUAND, unités partout,
    zéro jargon) — liste ancienne → nouvelle dans `docs/textes-bonus.md`.
    Mots-clés colorés (BOUCLIER, CRITIQUE, CHAÎNE…) + GLOSSAIRE (« ? » dans le
    draft et les panneaux) ; les cartes à piles montrent « Cadence : +8 % →
    +16 % » ; chaque capsule annonce sa phrase 1,5 s au-dessus du vaisseau
    (« RAPIDE : tu tires 15 % plus vite — 20 s », table `CAP_TEXT` cuite au
    prewarm). Captures `docs/x8a-large.png` · `docs/x8a-draft.png`. ✅
- **PHASE X7d** — v0.16.2 : LE « BOSS MUET » TUE — DEUX CAUSES, UN DIAGNOSTIC.
    Fullrun X7c : boss 5 MONOLITHE, 20 PV pris puis ZÉRO dégât pendant
    40 min. **SONDE X7d** (`__probe`) : cadence EFFECTIVE, dégât du DERNIER
    tir, drapeau `nan` + clé fautive, inventaire cartes/modules du vaisseau,
    horloges de hitstop — imprimés par `fullrun.cjs` au gel. **CAUSE 1 (GEL)** :
    `gelTouch` posait `slowT` sur le BOSS — qui ne déclarait PAS `slowF` →
    `ck = e.slowF` = undefined → `dt × undefined` = NaN : boss NaN-ifié, et la
    visée du banc (bty) emportait `ship.x` en NaN pour TOUJOURS → tirs morts-eau.
    Correctif : champs de contrôle posés dès l'init du Boss (`slowT/slowF/figeT/
    bleedT` — GEL ralentit désormais le boss comme un ennemi) + filet `ck`
    NaN-sûr dans swarm.update. **CAUSE 2 (SALVE PAIRE)** : `SHOTS_BY_LEVEL[2]`
    = 4 tirs — SANS tir central ; les tirs internes tombent à ±86 px du
    vaisseau (570 px de vol) hors de la boîte du boss (±46 px) → le banc qui
    visait en centre ratait tout (seuls les missiles GUIDÉS mordent, morts avec
    le module). Correctif « comme un joueur » (précédent X7c) : la visée se
    place pour qu'un tir INTERNE morde la cible (tan(a)×distance ; salve
    impaire : tan(0)=0, rien ne change). **FILETS GÉNÉRIQUES** : dégât/mul
    non-fini → remis au plein canon + `__lastError` nommé (clé + carte
    responsable, une fois). Bench : GEL lv5 max → boss 18,3 s ; gel actif en
    run naturel → boss tué. FULLRUN : **VICTOIRE 4/4, zéro erreur** — boss 5
    **28,1 s** ✓ · boss 10 **67,8 s** ✓ · boss 15 **162,3 s** ✗ [50-110] ·
    Architecte **219,9 s** ✗ [80-160] (les deux dérives existaient déjà en
    X7c — 148/207 s — équilibrage INTACTÉ par design, phase sans calibration). ✅
- **PHASE X7c** — v0.16.1 : ÉQUILIBRE DE MI-PARTIE. **COLOSSE** resserré par
   constantes : ARMURE OFFTE (l'armure 1 réduisait tout tir faible au plancher
   0,2 — d'où les ~140 s), garde ×0,3 → **×0,5 sans plancher** (`max(1,·)`
   l'annulait), canons 14 → **7 PV**, corps 70 → **46 PV**, balance ±46 →
   **±18 px** (la visée linéaire du banc débordait). BUG DE GÉOMÉTRIE : les
   canons (±56 px) vivaient HORS de la boîte du corps — seul un fil de 4 px
   mordait → le test canon passe DEVANT la boîte. TTK mesuré : vague 8
   **28,6 s**, vague 13 **37,2 s** (bandes [15-30]/[20-40] ✓) ; champ
   `duree_colosse_s` au rapport de banc. **DILUTION** (Hades : suivre un dieu) :
   dès ≥ 2 cartes d'un patron en main, SES cartes pèsent ×FOLLOW_W au tirage
   (`cards.js`), les cartes au MAX jamais proposées. **FULLRUN** : timeout-mur
   1080 → **2400 s** ; un BOSS repoussé par RECUL restait ÉPINGLÉ hors écran
   (pas de rappel) → ressort à 120 px/s + RECUL +8 → **+4 px/pile** ; filets
   NaN (RECUL/steerHoming/boss). **VICTOIRE 4/4, zéro erreur** — boss 5
   32,7 s ✓ · boss 10 57,8 s ✓ · boss 15 148,2 s ✗ [50-110] · Architecte
   207 s ✗ [80-160] ; recalage UNE fois sans relance : FOLLOW_W → **2,2**.
   Stabilité 30 s : 4 vagues, 60 fps, p90 ≤ 0,3 ms, canvas run +0. ✅
- **PHASE X7a** — v0.16.0 : LE JUICE (Hades / Vampire Survivors) — tout est
   pré-cuit et poolé, « canvas run +0 ». **CRITIQUES** : 12 % de base ×2 (table
   `cards.js` — chance recalée pour les bandes fullrun), nouvelle carte ŒIL DU
   PRÉDATEUR (Triangle, rare : +8 %, critiques ×2,5), COUP CRITIQUE à
   +6 %/pile, POINTE à +15 %/pile. **CHIFFRES DE DÉGÂTS** :
   pool de 64 slots, atlas de chiffres CUITs (zéro fillText), couleur = patron
   du tir (blanc si neutre), JAUNE « ! » plus gros pour un critique, groupés
   0,15 s par ennemi — option « # CHIFFRES » au menu. **HIT-STOP & SECOSSE** :
   mort d'élite 40 ms, changement de phase de boss 80 ms + secousse forte —
   option « ≈ SECOUSSES » (amplitude ×0,35). **ANNONCES** : bandeau central
   PRÉ-CUIT (« ÉLITE RARE ! », « DUO ACTIVÉ : … », « BOSS — 50 % »,
   « DERNIÈRE VIE » rouge pulsant), une à la fois, file de 3. **SÉRIE DE KILLS** :
   compteur x10/x25/x50… en haut à droite qui gonfle le multiplicateur de score,
   il se brise dès qu'on est touché. ✅
- **PHASE X6c** — v0.15.2 : LE CONTENU DES PATRONS (Hades : chaque dieu a
   beaucoup de dons ; PoE : beaucoup de petits nœuds). **22 CARTES neuves** —
   chaque famille tient au moins 3C/3R/2E/1L. TRIANGLE : POINTE · TRAQUE ·
   HÉMORRAGIE (saignée — horloge PORTÉE par l'ennemi) · EXÉCUTION. CERCLE :
   COQUILLE (nouveau BUS « boss ») · RESSAC · RECUL (repoussé à l'impact) ·
   CONTRE-ONDE. CARRÉ : FRAGMENTS · POUDRE (les explosions se lisent dans
   G.blastAt) · ÉCLATS · MINES (pool du Mineur recyclé, fuse 3 s) · FUSION.
   HEXAGONE : CÂBLAGE · RELAIS · BALISE · ESSAIM · OVERCLOCK — et de **VRAIS
   DRONES DE COMBAT** (slots pré-alloués, plombs cyan du pool ; le drone de
   RUCHE compte). SPIRALE : TOURBILLON (chaînes d'arcs — scratch pré-alloué) ·
   ÉTINCELLE · VORTEX (trou noir toutes les 10 s) · RÉSONANCE (+3 %/carte
   SPIRALE, recalculé au PICK). **DRAFTS LISIBLES** : vagues 1-5, le poids des
   COMMUNES double (table EARLY_WEIGHTS). Badges tracés à la forme + couleur
   du patron, CUITs au CODEX ; BUILD_POINTS synchronisé. Stabilité 30 s : 60 fps,
   p90 ≤ 0,3 ms, canvas run +0. Capture `docs/x6c-cartes.png`. ✅
- **PHASE X6b** — v0.15.1 : LE CODEX (Hades/PoE — le SAVOIR comme récompense).
   Bouton « CODEX » au titre, **3 ONGLETS** : ENNEMIS (chaque type — sa forme
   CUITTE ou sa silhouette tant qu'il dort — sa phrase utile et son COMPTEUR
   DE KILLS), CARTES (toutes les cartes PAR PATRON, grisées « ??? » tant que
   jamais prises ; un patron COMPLET paie **25 ◆ UNE SEULE FOIS**, message à
   l'écran de fin — game over comme victoire) et BOSS (silhouette noire tant
   que jamais vaincu, puis nom, PV de base et phases — table `BOSS_CODEX`).
   Badge doré **« NOUVEAU »** sur le bouton dès qu'une entrée s'est débloquée
   pendant la dernière run — il se consume à l'ouverture du panneau. ZÉRO
   ALLOCATION en boucle chaude : kills / cartes / boss ne font que poser des
   drapeaux PRÉ-ALLOUÉS ; le disque (clé `geo-swarm-codex-x6b` dans storage.js,
   la mémoire « rencontres » X2d reste la sienne) n'est écrit qu'EN FIN DE
   RUN, et `prewarmCodex` cuit chaque sprite (couleur + silhouette) au
   chargement — le panneau ne fait que bliter (« canvas run +0 »). « RÉINITIA-
   LISER LE CODEX » efface TOUTE la mémoire. **RETOUCHES HANGAR** : trait de
   FLÈCHE « équilibrée — aucun défaut » ; espaces insécables avant % (fin des
   lignes orphelines) et traits plafonnés à 2 lignes. Stabilité 30 s : 60 fps,
   p90 ≤ 0,3 ms, canvas run +0. Capture `docs/x6b-codex.png`. ✅
- **PHASE X6a** — v0.15.0 : LE HANGAR (méta façon HADES — chaque run, MÊME
   PERDUE, fait avancer). **NOYAUX ◆** (or pâle, distinct des ✦ de run) :
   1 par vague atteinte + 10 par boss tué, **+30 à la VICTOIRE** — ×(1 + 20 %
   par point de chaleur) ; mémorisés au disque, affichés au game over
   (« +N ◆ ») et à l'écran-titre. **HANGAR** : `vaisseaux.js` (tables
   VAISSEAUX + CHALEUR data-driven) — 5 vaisseaux, chacun sa FORME (aperçus
   CUITs blités), son PATRON de départ (offert à la 1re porte du run) et un
   trait unique : FLÈCHE (triangle, gratuite — équilibrée) · ORBE (cercle,
   60 ◆ — +1 vie, cadence −10 %) · BLOC (carré, 120 ◆ — dégâts +15 %,
   vitesse −15 %) · RUCHE (hexagone, 200 ◆ — commence avec 1 drone) · VORTEX
   (étoile à 5 branches, 300 ◆ — tirs qui courbent, −1 vie) ; le choix est
   mémorisé et sa forme devient la coque en jeu (les greffes X4c se greffent
   DESSUS). **PACTE DE CHALEUR** : 5 interrupteurs volontaires (ESSAIM DENSE
   +2 · ÉLITES PARTOUT +2 · BOSS ENRAGÉS +2 · SANS FILET +1 · VERRE +2),
   🔥 affiché EN GROS dans le hangar et en icône au HUD — les PV restent
   FIXES, la chaleur est un CHOIX. Banc/fullrun : FLÈCHE + chaleur 0 par
   défaut ; options `ship=ID` et `heat=N` (allumage glouton). Captures
   `docs/x6a-hangar.png` · `docs/x6a-orbe.png`. ✅
- **PHASE X5c** — v0.14.1 : « LA FINITION » — huit retouches précises, zéro
   refonte. **ÉLITES ACCORDÉS** : table `ENEMY_GENRE` (le CODEX dit déjà
   il/elle — lecture machine) + formes f `adjF` aux affixes : « Tourelle
   Hâtive du Bouclier » ; suffixes relus pour sonner juste (AURA DE HÂTE
   « de la Ruée », VAMPIRIQUE « du Sang » → « de la Soif »). **CAPSULES
   LISIBLES** : glyphes PORTÉS À 60 % du diamètre et cuits en DEUX PASSES
   (ombre sombre décalée + encre blanche) ; ÉTIQUETTE CUITTE du NOM sous la
   capsule (9 px blanc, α 0,8) — RAPIDE ≠ PERCE d'un coup d'œil. **CHAMPION** :
   l'arc du bouclier frontal est blité AVANT la rotation de coque — il reste
   orienté vers le BAS, seule la coque tourne (re-vérifié + capturé).
   **SPIRALE** : la traînée du patron part DERRIÈRE le moteur (sous la coque)
   et s'étire vers le BAS — le quart de tour qui la jetait à droite est mort.
   **L'ARCHITECTE** : `restY` PAR MODÈLE (table BOSS_TYPES) — 205 au lieu de
   160 : tout le sprite (S = 190) est visible, la barre de vie le déblaire
   (marge ≥ 20 px). **ÉQUILIBRAGE FIXE** : PV de l'Architecte 6000 → **8500**
   (il tombait en ~70 s — cible 80-160) + **LE FILET DES PORTES** (`DOORS_POWER`)
   : si les 2 dernières portes PRISES sont faibles (ni PATRON ni AMÉLIORATION),
   la suivante en propose forcément une — le boss 15 ne dépend plus du tirage.
   Orthographes des cartes revérifiées une à une (« ACHARNEMENT » ✓ — rien à
   corriger). Stabilité 30 s ×4 vagues (13/14/16/19) : 60 fps, p90 ≤ 0,3 ms,
   canvas run +0, zéro erreur. Fullrun : BOSS 5 **27,1 s** · 10 **57,3 s** ·
   15 **89,9 s** [50-110] · L'ARCHITECTE **80,4 s** (PV 8500) [80-160] —
   TOUTES les bandes TENUES, VICTOIRE ✓ (repos lu à y = 205 par la sonde).
   Capture `docs/x5c.png`. ✅
- **PHASE X5b** — v0.14.0 : « LA FIN » (inspo HADES) — une vraie run qui
   ACCOMPAGNE vers un BOSS FINAL. **TROIS SECTEURS** : 5 vagues + boss de
   secteur ×3 — LA CEINTURE (bleu nuit) · LA RUCHE (vert-violet) · LE NOYAU
   (rouge profond), puis LE SEUIL (doré). Chaque secteur TEINT le décor
   (sprites CUITs au prewarm, `bg.setSector` = deux références posées) et
   s'annonce par un bandeau « SECTEUR n — NOM » ; table `SECTEURS` data-driven.
   **L'ARCHITECTE** à la vague 16 : PV FIXES 6000 (hors affixe — il DRESSE
   les trois écoles), 4 phases [66/40/15 %] qui ENCHAÎNENT puis COMBINENT les
   patterns du trio (éventail → anneaux/nuées → bras en spirale + salves →
   tout à_la_fois), forme combinée CUITe (octogone + anneau + triangles en
   contre-rotation). **VICTOIRE** : écran résumé (temps · kills · dégâts ·
   build par patron · duos · évolutions), runs gagnées + meilleur temps sur
   le disque (`geo-swarm-victoire`), puis **MODE INFINI** — le trio se relit,
   +25 % de PV par boucle (table dans enemies.js), HUD « ∞ ». **BOUTIQUE ✦** :
   fin des vagues 3/8/13, la dernière porte devient le comptoir doré de Charon
   (module 25 ✦ · carte patron 20 ✦ · +1 vie 15 ✦, relance 5 ✦) — `shopFlow`
   re-lie les écrans MODULE/DRAFT au comptoir ; au banc, achat AU HASARD.
   **CORRECTIF ÉCO X5a** (le boss 15 tenait 327 s) : chaque porte RAPPORTÉ sa
   récompense, PLUS le bonus de base — +1 amélioration AUTO toutes les 2 vagues
   (biais = ordre du banc) et un DRAFT supplémentaire sur les vagues 1-5 ;
   `AUTO_UPG_EVERY` / `EARLY_DRAFT_WAVES` data-driven. Bandes fullrun
   RECALIBRÉES : boss 5 [18-40] · boss 10 [35-70] · boss 15 [50-110] ·
   L'ARCHITECTE [80-160]. Mesure de livraison (2 runs complètes, zéro
   erreur) : boss 5/10 TENUES · boss 15 tenue selon le tirage de portes
   (84 s ✓ / 160 s ✗) · L'ARCHITECTE ≈ 70 s (2 runs) — SOUS la borne basse :
   l'éco corrigée rend le joueur plus fort que la cible ne le supposait ;
   première calibration, à reconfirmer (la sonde `__probe` porte désormais
   l'index des vivants + phase/y/fige du boss — un banc qui rame se lit
   dedans). Captures `docs/x5b-architecte.png` ·
   `docs/x5b-victoire.png`. ✅
- **PHASE X5a** — v0.13.1 : « LES PORTES » (inspo HADES) — le chemin se choisit
   AVANT la vague. Fin de chaque vague NORMALE : **2 portes** (3 dès la vague
   10), grands portails dans la couleur de la récompense, icônes CUITES au
   prewarm : PATRON (×5 — un par famille → draft de 3 cartes DE CE patron, duos
   possibles) · AMÉLIORATION (flèche blanche → l'offre des 3 améliorations) ·
   MODULE (capsule dorée → module au choix, posé DIRECTEMENT CRISTALLISÉ niveau
   I) · ÉCLATS (losange ✦ → +12 ✦) · SOIN (cœur rose → +1 vie, ou +1 bouclier
   si vies au max — fréquent sous 2 vies) · DÉFI (crâne rouge, cadre pointillé
   → +40 % d'ennemis et 1 RARE garanti, récompense : draft ÉPIQUE/LÉGENDAIRE +
   8 ✦). Tirage pondéré **PORTES** (table) : jamais deux identiques, au moins
   une PATRON. La promesse tient en tête pendant la vague (rappel icône+couleur
   en haut de l'écran) et est remise à sa FIN — puis les portes suivantes
   s'ouvrent. Boss : pas de porte (le coffre parle, inchangé) ; l'ancien rythme
   (3 améliorations + draft une vague sur deux) est remplacé ; le premier draft
   de la vague 2 devient une porte PATRON forcée (tutoriel). `?bench` : auto-choix
   d'une porte au hasard SAUF DÉFI. Bandes fullrun RECALIBRÉES pour l'éco
   portes + visée des canons du COLOSSE par le banc (boss 5 [18-60] ·
   boss 10 [40-110] · boss 15 [150-360], timeout 18 min — première
   calibration, à reconfirmer sur 3 runs). Capture `docs/x5a.png`. ✅
- **PHASE X4c** — v0.13.0 : « PATRONS GÉOMÉTRIQUES », partie 3 — LE VAISSEAU
   RACONTE LE BUILD. L'investissement par patron (Σ niveaux de modules +
   cartes — la lecture de l'écran BUILD, `invest[patron]`, recalculé
   seulement quand le build change) greffe des **PIÈCES GÉOMÉTRIQUES** dans la
   couleur du patron sur la coque, aux paliers **2 / 5 / 9** : TRIANGLE →
   ailerons · pointe de proue · lames arrière ; CERCLE → anneau fin ·
   demi-cercles-boucliers · halo double tournant ; CARRÉ → plaques de flanc ·
   cadre carré en rotation lente · cubes orbitaux ; HEXAGONE → drones qui
   suivent (2 puis 4) · grille hexagonale sous la coque ; SPIRALE → traînée en
   spirale derrière le moteur (plus longue au palier II) · étincelles
   orbitantes. Table **GEAR_PLAN** data-driven (pieces statiques cumulatives +
   rotors spin/orbit), ~14 sprites **CUITS** au prewarm (×2 Retina) : le
   combat ne fait que des drawImage + rotation, pool d'orbites pré-alloué —
   « canvas run +0 » (bench vague 16 build=max : p90 voir journal). Passage
   de palier célébré en couleur du patron (éclat + cristallin + « LE TRIANGLE
   II »). Les **tirs du joueur** prennent la teinte du patron DOMINANT (le
   plus investi, égalité → ordre de la table) : sprites pré-cuits pour les 5
   couleurs + le défaut. Écran-titre : ligne méta **« VOS PATRONS FAVORIS »**
   (top 3 des investissements sur les 10 dernières runs, mémorisés via
   storage.js). Capture `docs/x4c.png` (le même vaisseau à 6 états) —
   stabilité 30 s : 60 fps, p90 ≤ 0,4 ms, zéro erreur ; bench vague 16
   build=max : p90 **0,4 ms**, canvas run **+0**. ✅
- **PHASE X4b** — v0.12.2 : « PATRONS GÉOMÉTRIQUES », partie 2 — LES DUOS.
   Chaque patron tient désormais **5 cartes** (COUP CRITIQUE ×2,5 au chiffre
   ROUGE gros · ACHARVERNEMENT +6 %/s à tirer, cap +30 % · BARRIÈRE +1
   bouclier temporaire par vague · RIPOSTE 25 % de renvoi au graze · CHAMP DE
   GRAVITÉ −25 %/−35 % dans 90 px · STASE fige 1,5 s à 200 px tous les 12
   kills — carré de lumière · QUADRILLAGE +20 % sur ralentis/figés · RÉACTION
   explosions en chaîne · ESSAIM spirale pourchasseuse tous les 20 tirs ·
   ENTROPIE vortex aspirants). Le **6ᵉ module GEL** (LE CARRÉ) ralentit 8 %/niv
   pendant 1,5 s — cumul non additif, teinte verte pâle, capsule carrée +
   flocon à 6 traits CUITES. **6 DUOS légendaires** façon HADES (FRAGMENTATION,
   BASTION GELÉ, SALVE PARFAITE, NUÉE D'ORBES, TROU NOIR, ÉCHO DÉFENSIF) :
   proposés seulement avec ≥ 2 cartes de CHACUN des deux patrons (porte data-
   driven dans rollDraft), cadre BICOLOR + pastille « DUO » + blason des deux
   icônes cuites, et l'écran BUILD liste les duos ACQUIS / PRÊTS / « EN VUE ».
   Slots vortex/stase pré-alloués, horloges de contrôle dans le manager (temps
   local ×0 ou ralenti au plus fort) — **canvas run +0** (bench vague 16
   build=max : p90 0,3 ms). Capture `docs/x4b.png`. ✅
- **PHASE X4a** — v0.12.1 : « PATRONS GÉOMÉTRIQUES », partie 1 — données &
   couleurs. La table **PATRONS** (`patrons.js`, 5 dieux façon HADES) :
   **LE TRIANGLE** #ff4d4d (dégâts, cadence, perforation) · **LE CERCLE**
   #2f7bff (défense, boucliers, renvoi) · **LE CARRÉ** #7cc914 (contrôle) ·
   **L'HEXAGONE** #22d3c5 (multiplication) · **LA SPIRALE** #b06cff (chaos).
   Chaque bonus est rattaché à un patron (champ `patron`, modules · capsules ·
   15 cartes) et la COULEUR suit partout (règle d'or 2) : les capsules
   prennent la FORME de leur patron (pleine + liseré blanc, anneau doré gardé
   par BOMBE/VIE ; le coffre ne change pas), cristaux, couronnes de temps et
   popups « TRIPLE III → IV » portent la couleur du patron, les cartes du
   draft ont cadre + badge + icône de coin dans sa couleur. **Écran BUILD** :
   regroupé par patron (icône, style, total « ×N INVESTI »). Icônes CUITES au
   prewarm (canvas run +0) — duos et vaisseau-métamorphe viennent en X4. ✅
- **PHASE X3b** — v0.12.0 : « ÉLITES À AFFIXES », FIN DE PHASE. Les **5
   derniers affixes** de la table : **INVOCATEUR** (2 shards toutes les 4 s),
   **VOLATILE** (tirs ×1,5 et +1 par salve — tireurs seulement), **SPECTRAL**
   (intangible 1 s sur 3,5, translucide/scintillant 0,3 s avant), **AURA DE
   HÂTE** (+30 % de vitesse aux alliés à moins de 120 px — cercle PRÉ-CUIT,
   blit sous le porteur) et **VAMPIRIQUE** (son tir qui mord le vaisseau lui
   rend 20 % de ses PV max — `owner` porté par les tirs). Même modèle : une
   entrée de table + ses hooks, incompatibilités par `noBoss`/`excludes`.
   **BOSS À AFFIXE** : dès le palier 3 (vague ≥ 15), le boss tire UN affixe
   compatible au sort (ni INVOCATEUR ni SPECTRAL) — armure, bulle, régé et
   balayage câblés dans `boss.js`, annoncé dans son bandeau (« LA CHIMÈRE —
   Blindée »). ✅
- **PHASE X3a** — v0.11.1 : « ÉLITES À AFFIXES » façon PoE, PREMIÈRE PARTIE.
   L'élite-×2-halo-doré MEURT (l'or reste au loot) : **RARETÉS** Magique
   (bleu #4da3ff, 1 affixe, PV ×2,2, dès vague 3 : 6 % +0,8/vague max 22 %),
   Rare (orange #ff8a2a, 2 affixes, ×4, dès vague 7 : 2 % +0,4/vague max
   10 %) et Champion (rouge #ff3355, 3 affixes, ×7, dès vague 12 : UN par
   vague, 35 %) — tables `RARITIES`/`AFFIXES` data-driven en tête d'`enemies.js`.
   **NOM GÉNÉRÉ** (« Bastion Blindé de la Hâte… », type relit du CODEX) cuite
   au spawn dans un pool de 24 étiquettes (nom + icônes d'affixes pré-cuites).
   **5 AFFIXES CODOGNÉS** : BLINDÉ (armure +1 cumulable), HÂTIF (×1,6 +
   rémanences), RÉGÉNÉRANT (4 % PV/s après 2 s sans dégât — croix verte
   annoncée), EXPLOSIF (anneau de 10 tirs lents 0,4 s APRÈS la mort, cercle
   qui se contracte), BOUCLIER (bulle 25 % PV max, recharge après 4 s).
   **RÉCOMPENSES** : jauge Magique ×3 · Rare ×8 · Champion ×15 ; ✦ +1/+2/+5 ;
   un Champion tué = capsule GARANTIE (module → niveau +2) ; son et explosion
   par rareté. **LISIBILITÉ** : liseré épais + halo de la couleur (CUITS au
   prewarm), nom au-dessus. Les 5 autres affixes (INVOCATEUR, VOLATILE,
   SPECTRAL, AURA DE HÂTE, VAMPIRIQUE — table et icônes déjà prêtes) et les
   boss à affixe (palier 3+) viennent en X3b. ✅
- **PHASE X2d** — v0.11.0 : « Menaces », FIN DE PHASE. **MINEUR** (vague 13,
   PV 5) : cercle à 6 pointes ; il LÂCHE une mine toutes les 3 s (pool de 16
   pré-allouées) — clignotement accéléré 1,2 s puis anneau de 8 tirs lents
   (120 px/s) ; un tir détruit la mine (1 PV). **REFLET** (vague 16, PV 4) :
   losange argenté #cfd8e6 qui tourne lentement — sa face miroir vers le bas
   (±50°) **RENVOIE** les tirs en tirs ennemis ; dos et côtés vulnérables.
   **COLOSSE** (mini-boss, vagues 8/13/18 puis +5, jamais de boss) : hexagone
   + 2 canons destructibles (14+ PV, salves de 3 tirs visés / 2,5 s, ligne
   rouge télégraphiée) — le corps ne prend que ×30 % tant qu'un canon vit ;
   70 PV × courbe, armor 1, barre de vie, butin loot ×8 + 5 ✦, bannière.
   **CODEX** : première rencontre d'un type = bannière 2 s (nom + phrase
   utile), mémorisée en localStorage ; bouton « RÉINITIALISER LE CODEX » au
   menu. Retouches x2b.png : LANCIER rouge-orangé #ff6a3d + ligne d'alerte
   #ff3355 2 px renforcée ; BASTION au contour #9fb4ff épaissi. ✅
- **PHASE X2c** — v0.10.3 : « Menaces », partie 3. **TISSEUR** (vague 9, PV 4) :
   triangle + 3 nœuds ; relie ≤ 3 alliés < 160 px par des **LIENS d'énergie**
   violet (#b06cff) ondulants — les liés sont **INVULNÉRABLES** (halo violet,
   tirs qui rebondissent avec étincelle) tant qu'il vit ; il fuit le joueur.
   **SENTINELLE** (vague 10, PV 6) : pentagone + œil ; se poste dans le tiers
   haut, ligne fine qui **SUIT** 0,9 s → **FIGE** 0,25 s → **RAYON** 0,4 s
   (dégât), recharge 3,5 s. **RUCHE** (vague 12, PV 14, armor 1) : hexagone
   creux + 6 alvéoles ; immobile en haut, alvéoles allumées 0,6 s puis ponte de
   3 NUÉEs toutes les 4 s (×6 si élite). Zéro allocation : pool de liens
   pré-alloué, scratch top-3, pontes comptées (`pend`). ✅
- **PHASE X2b** — v0.10.2 : « Menaces », partie 2. **BOUCLIER FRONTAL** : champ
   `frontShield` — arc de demi-cercle orienté vers le joueur, PRÉ-CUIT (cyan
   pâle #bfe9ff + flash 0,1 s + son « tonk »), bloque les tirs arrivant dans
   ±60° de la verticale ; ricochets PRISME, missiles GUIDÉS et tirs de côté
   passent. **BASTION** (vague 6) : carré + arc frontal, PV de base 5, lent
   (vitesse 30). **LANCIER** (vague 7) : losange très étiré + triangle
   arrière — descend à H/3, verrouille l'angle, LIGNE ROUGE 0,8 s (télégraphe
   façon monolithe), fige 0,15 s puis CHARGE à 520 px/s en ligne droite (sort
   de l'écran, ne revient pas). **RECALAGE difficulté FIXE** (mesure fullrun
   X2a : DPS joueur ×12 du boss 5 au boss 15, vie ennemie seulement ×2,7) :
   `HP_STEP` 0,12 → **0,18**, `BOSS_HP = [280, 1800, 3500]` ×**1,8**/palier. ✅
- **PHASE X2a** — v0.10.1 : première partie de « Menaces ». **Boss plus
   vivaces** : `BOSS_HP = [280, 1100, 1600]`, ×1,6/palier au-delà ; bandes
   fullrun 22-40 / 30-60 / 35-70 s. **ARMURE façon PoE** : champ `armor`
   optionnel dans ENEMY_TYPES (le tank porte `armor: 1` pour tester) — chaque
   coup reçoit −`armor` dégâts, plancher 20 % du coup ; liseré gris acier
   (#8a96aa) CUIT dans la coque au prewarm + étincelle grise (3 particules du
   pool existant) quand l'armure mord. **Sonde « boss figé »** : le gate de
   fin de vague verrouille `!swarm.boss` (invariance déjà tenue — le boss vit
   dans `swarm.enemies`) ; `st: state` ajouté à `window.__probe`. ✅
- **PHASE X1** — v0.10.0 : la difficulté est ENFIN FIXE (règle d'or 1).
   `powerScale` et son lissage partent : les PV ne suivent plus le build,
   ils suivent la VAGUE — `PV = ceil(PV de base × (1 + 0,12 × (vague−1)))`.
   Boss : `BOSS_HP = [160, 480, 1000]` ×1,7 par palier au-delà du troisième,
   FIGÉES à l'apparition (plusaucune puissance de spawn) ; `buildPower`
   (points fixes, W2) ne sert plus QU'À l'affichage « PUISSANCE ×N » (BUILD,
   F3). Ennemis PLUS AGRESSIFS : cadence de tir +3 %/vague (plafond +60 %) et
   vitesse des tirs +1,5 %/vague (plafond +30 %). Et les bonus trop forts
   passent aux **rendements décroissants** : TRIPLE = tir central 100 %,
   latéraux ×0,55 (`SIDE_SHOT_W`) ; RAPIDE recalé sur `RATE_BY_LEVEL`
   (plafond ×2,0) ; PERCE −25 % de dégâts par ennemi traversé
   (`PERCE_DMG_W = 0,75`) ; PRISME chaque ricochet à 70 % du précédent
   (`PRISME_DMG_W = 0,7`). CANON DE VERRE (dégâts ×1,9, bouclier mort, graze
   ×0,7) et VAMPIRE (1 soin par vague, +250 pts ensuite — `G.addScore`). ✅


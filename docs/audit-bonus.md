# AUDIT DES BONUS PAR VAISSEAU — PHASE X14b

> Document SEUL — aucune modification du jeu. Écrit le 2026-12-09 d'après :
> `src/cards.js` (56 entrées), `src/powerups.js` + `src/modules.js` (capsules & modules),
> `src/upgrades.js` (UPGRADES de run + HANGAR permanent), `src/atelier.js` (lignes CANON/CADENCE/ARMEMENT,
> 5 héros AILIERS, 4 compétences), `src/arbre.js` (31 nœuds sur 5 branches), `src/reliques.js` (7 artefacts),
> + greps de `src/vaisseaux.js`, `src/player.js` et `src/main.js` (mécaniques réelles des 6 canons).

## LÉGENDE — les trois familles

| Famille | Signification |
|---|---|
| **U** | **UNIVERSEL** — dégâts %, critique, or, mana, vies… : lisible tel quel pour TOUS les vaisseaux. Cellules vaisseau vides = inchangé. |
| **T** | **TRADUIT** — même intention, forme adaptée par vaisseau (le tir signature change). Colonne = traduction proposée ; « idem » = la forme de base convient. |
| **X** | **EXCLU** — ne sort PAS au tirage pour certains vaisseaux (lesquels + pourquoi sous le tableau). |

Règle de comptage : une carte T reste utile à tous (traduite) ; une carte X retire son pool aux vaisseaux listés.

## 0. RAPPEL — LES SIX VAISSEAUX ET LEUR SIGNATURE (X14a2)

| Vaisseau | Canon (`gun`) | Geste du clic | Chiffres clés (MFX0) |
|---|---|---|---|
| **LA FLÈCHE** (réf., 0 ●) | `salve` — salves droites | **SURRÉGIME** : maintenir = cadence ×2,5 en 3 s ; relâcher = zéro | fire 1,15 · patron '' (caméléon teinté) |
| **LE TRAQUEUR** (40 ●) | `missile` — 2 missiles guidés lents/salve | **MARQUER À L'APPUI** : cible dans un cône 30°, missiles convergents ×2 dégâts | fire 0,45 · dmg 1,7 · missileLife 2,5 s |
| **LE RICOCHET** (60 ●) | `bille` — billes qui rebondissent (bords + ennemis, 70 %/rebond) | **PARADE À L'APPUI** : bouclier PLEIN 0,3 s ; orbe parée repart ×10, +5 mana (cd mini 0,8 s) | dmg 0,85 · bounceN 2 |
| **LE BÉLIER** (80 ●) | `rafale` — portée TRÈS COURTE 160 px + **aura de coque ×1→×3** dans auraR | **CHARGE AU RELÂCHEMENT** : pistons s'armen 1 s ; ruée invulnérable 220 px qui repousse (cd 2 s) | dmg 0,6 · arc +15° |
| **LE PORTE-ESSAIM** (120 ●) | `essaim` — petit fusil + **6 DRONES** en orbite (+1 par héros palier 25, plafond 12) | **ASSAUT AU MAINTIEN** : les drones fondent en formation et frappent ×2 devant le vaisseau | fire 1,1 · dmg 0,75 |
| **LE DÉMOLISSEUR** (150 ●) | `obus` — 1 GROS obus lent (0,6 s) qui pulse en vol | **DÉTONATION AU RELÂCHEMENT** : tous les obus en vol éclatent ENSEMBLE (8 éclats + zone 60 px) ; à l'impact, petite zone | dmg 1,5 · patron ÉTOILE |

Conséquence pour l'audit : les drones ne volent QUE pour le PORTE-ESSAIM (`gun === 'essaim'`, `droneCount()`),
et les tirs latéraux (`sideW`, module TRIPLE) passent par le même constructeur de salve `player.js` —
d'où les X et T ci-dessous.

---

## 1. TABLEAU DE TOUS LES BONUS (132 entrées)

### 1.1 CARTES DE DRAFT — `cards.js` (56 entrées = 48 cartes simples + 6 DUOS + 2 évolutions auto)

Aujourd'hui le tirage (`rollDraft`) ne filtre que par rareté/pile/patron : **toutes** les cartes sont offertes
à **tous** les vaisseaux. Le filtrage par vaisseau proposée = colonnes ci-dessous.

| id | nom | effet actuel (1 ligne) | F | Flèche | Traqueur | Ricochet | Bélier | Porte-essaim | Démolisseur |
|---|---|---|---|---|---|---|---|---|---|
| geo | GÉOMÉTRIE SACRÉE | zone de proximité ×1,4 : chaque graze rapporte 1 ✦ de plus | U | | | | | | |
| deto | DÉTONATEUR | 30 % qu'un kill explose (zone 85 px, 3 dégâts) | U | | | | | | |
| echo | ÉCHO | chaque kill envoie un tir fantôme vers l'ennemi le plus proche | U | | | | | | |
| orbs | ORBITALES | +1 orbe orbiteur qui broie (plafond 3) ; lames avec AURÉOLE | U | | | | | | |
| sillage | SILLAGE | ce qui touche la coque brûle : 1 dégât / 0,3 s | U | | | | | | |
| vampire | VAMPIRE | 30 kills = +1 vie (1/vague ; au-delà +250 pts) | U | | | | | | |
| frenesie | FRÉNÉSIE | cadence +8 %/pile ; chaque coup encaissé fait redescendre d'un cran | U | | | | | | |
| contrepnts | CONTRE-TEMPS | chaque 6ᵉ graze → onde de choc autour de la coque (130 px, 4 dég.) | U | | | | | | |
| chanceux | CHANCEUX | +25 % de bonus trouvés ; les boss lâchent le double d'éclats ✦ | U | | | | | | |
| glas | GLAS | dégâts +40 % mais l'ARC de renvoi se rétrécit à ±20° | U† | | | | ⚠ | | |
| miroir | MIROIR PERMANENT | ARC ±50° POUR TOUJOURS ; les orbes renvoyées mordent DOUBLE | U | | | | | | |
| canon | CANON DE VERRE | dégâts +90 %, ARC ±20°, proximité −30 % | U† | | | | ⚠ | | |
| doublecristal | DOUBLE CRISTAL | un module devient permanent en 2 ramassages au lieu de 3 | U | | | | | | |
| epine | ÉPINE | chaque coup encaissé fait exploser la coque (110 px, 4 dégâts) | U | | | | | | |
| surcharge | SURCHARGE | tous les 36 tirs : un éclair frappe l'ennemi le plus proche (5 dég.) | T | idem | tous les 12 missiles | idem | idem | idem | toutes les 8 obus |
| coupcrit | COUP CRITIQUE | +6 % de chance critique / pile (dégâts ×2) | U† | | | | | | |
| oeil | ŒIL DU PRÉDATEUR | critique +8 % ; les critiques font ×2,5 au lieu de ×2 | U† | | | | | | |
| acharn | ACHARNEMENT | en tirant : +6 % dégâts/s (max +30 %) ; un coup reçu = tout retombe | U | | | | | | |
| barrier | BARRIÈRE | chaque vague COMMENCE par un arc élargi (±50°, 8 s +4 s/pile) | U | | | | | | |
| riposte | RIPOSTE | les orbes RENVOYÉES se divisent en 3 éclats dorés ; morsure ×1,5 | U | | | | | | |
| gravite | CHAMP DE GRAVITÉ | aura 90 px : ennemis −25 % de vitesse, leurs tirs −35 % | U | | | | | | |
| stase | STASE | tous les 12 kills : figeaison 200 px pendant 1,5 s | U | | | | | | |
| quadril | QUADRILLAGE | les ennemis ralentis ou figés reçoivent +20 % de dégâts | U† | | | | | | |
| reaction | RÉACTION | 15 % qu'un kill explose à son tour (60 px, 1 dég.) — peut enchaîner | U† | | | | | | |
| essaim | ESSAIM ★ | tous les 20 tirs : une étoile filante chaseuse | T | idem | tous les 6 missiles | idem | idem | idem | toutes les 5 obus |
| entropie | ENTROPIE | chaque EXPLOSION laisse un vortex qui aspire 1,5 s | U | | | | | | |
| pointe | POINTE | +15 % de dégâts / pile pour tous les tirs | U | | | | | | |
| traque | TRAQUE | +15 % de dégâts sur les ÉLITES / pile | U | | | | | | |
| hemorr | HÉMORRAGIE | les tirs font saigner : 1 dég./s pendant 2 s (rafraîchi à chaque tir) | U | | | | | | |
| exec | EXÉCUTION ★ | ennemi sous 15 % de vie : mort au contact d'un tir (pas les boss) | U† | | | | | | |
| coquille | COQUILLE | chaque BOSS vaincu ouvre l'ARC (±50°, 10 s +5 s/pile) | U | | | | | | |
| resac | RESSAC | orbes d'ORBITALES tournent 20 % plus vite / pile — RIEN sans orbe | X | excl† | excl† | excl† | excl† | excl† | excl† |
| recul | RECUL | les tirs repoussent les ennemis de 4 px / pile | T | idem | missiles : 8 px | rebond : 3 px | ruée : ×3 (12 px) | idem | obus : 12 px, éclats idem |
| contreonde | CONTRE-ONDE | chaque coup ENCAISSÉ lance une onde (+1 par pile) | U | | | | | | |
| fragments | FRAGMENTS | +15 % de rayon aux EXPLOSIONS / pile | U† | | | | | | |
| poudre | POUDRE | +10 % de dégâts aux EXPLOSIONS / pile | U† | | | | | | |
| eclats | ÉCLATS | 1 tir sur 6 explose près de sa cible (55 px, 2 dégâts) | U | | | | | | |
| mines | MINES | chaque 2ᵉ kill laisse une mine : explosion à 3 s en anneau de tirs | U | | | | | | |
| fusion | FUSION | chaque 5ᵉ EXPLOSION devient une fusion : zone ×1,6, dégâts +30 % | U | | | | | | |
| cablage | CÂBLAGE | cadence des DRONES +15 % / pile | X | excl‡ | excl‡ | excl‡ | excl‡ | idem | excl‡ |
| relais | RELAIS | dégâts des DRONES +10 % / pile | X | excl‡ | excl‡ | excl‡ | excl‡ | idem | excl‡ |
| balise | BALISE | les DRONES visent d'abord l'ÉLITE le plus proche | X | excl‡ | excl‡ | excl‡ | excl‡ | idem | excl‡ |
| essaimd | ESSAIM ★ | +1 DRONE en orbite qui tire sur les proches (le drone de RUCHE compte) | T | +2 tirs de côté | +1 missile/salve | +1 bille/salve | aura : rayon +15 % | idem (+1 drone) | +2 éclats à la détonation |
| overclock | OVERCLOCK | DRONES : cadence +50 % ET dégâts +50 % | X | excl‡ | excl‡ | excl‡ | excl‡ | idem | excl‡ |
| tourbillon | TOURBILLON | 10 % qu'un kill déclenche une CHAÎNE d'arcs (2 dég./maillon) | U | | | | | | |
| etincelle | ÉTINCELLE | +1 rebond aux chaînes d'arcs / pile | U† | | | | | | |
| vortex | VORTEX | toutes les 10 s : trou noir qui aspire 2 s DEVANT le vaisseau (÷2/pile) | U | | | | | | |
| resonance | RÉSONANCE ★ | chaque carte ÉTOILE prise : +3 % de dégâts pour TOUTES les sources | U† | | | | | | |
| fragm | FRAGMENTATION (duo tri+spi) | les tirs CRITIQUES explosent aussi (50 px) | U† | | | | | | |
| bastion | BASTION GELÉ (duo cer+car) | bouclier plein : le champ de gravité double de rayon | X | excl§ | excl§ | excl§ | excl§ | excl§ | excl§ |
| salve | SALVE PARFAITE (duo hex+tri) | les tirs de côté de TRIPLE font 100 % au lieu de 55 % | T | idem | salve marquée : tous les missiles à poids plein | billes de la salve à dégâts pleins | rafale latérale à poids plein | idem (canon) | éclats de détonation à 100 % |
| nuee | NUÉE D'ORBES (duo hex+spi) | chaque orbe crache une étoile chaseuse toutes les 2 s | X | excl† | excl† | excl† | excl† | excl† | excl† |
| trounoir | TROU NOIR (duo car+spi) | la STASE crée un trou noir au centre de sa zone (2,5 s) | X | excl§ | excl§ | excl§ | excl§ | excl§ | excl§ |
| echodef | ÉCHO DÉFENSIF (duo cer+hex) | chaque coup ENCAISSÉ crache un anneau de 12 tirs autour de soi | U | | | | | | |
| nova | SUPERNOVA (évol. auto) | DÉTONATEUR ×2 : détonations → supernovae (140 px, 6 dég.) | U | | | | | | |
| aureole | AURÉOLE (évol. auto) | ORBITALES ×2 + MIROIR PERMANENT : les orbes deviennent des lames | U | | | | | | |

**★ homonymie** : deux cartes « ESSAIM » (étoile filante ✪ / drone hex) — voir § 3.
**† note** :glas/canon ⚠ = le « verre » (ARC ±20°) écrase le +15° d'arc du BÉLIER et ses ±50° natifs — à trancher (§ 3) ; U† = porte mécanique implicite ou doublon signalé au § 3.
**excl‡** : CÂBLAGE / RELAIS / BALISE / OVERCLOCK — exclus pour les 5 vaisseaux SANS drones natifs : seuls le PORTE-ESSAIM fait voler des drones (`gun === 'essaim'`) ; ALVÉOLE (ex-ESSAIMD) donne aux autres une AUTRE forme, pas des drones.
**excl†** : RESSAC / NUÉE D'ORBES — exclues pour les SIX vaisseaux tant qu'aucune pile d'**ORBITALES** n'est tenue (« sans orbe, cette carte ne fait rien »). Porte : ≥ 1 pile d'ORBITALES.
**excl§** : BASTION GELÉ ( Porte : ≥ 1 CHAMP DE GRAVITÉ) · TROU NOIR (Porte : ≥ 1 STASE) — sans la carte-compagnon, l'effet est mort.

### 1.2 CAPSULES & MODULES — `powerups.js` (POWERUPS) + `modules.js`

Les 6 capsules d'arme sont des MODULES ramassés (durée 20 s ; CRISTAL = permanent). Elles agissent sur
LE CANON → ce sont les principales traductions par vaisseau.

| id | nom | effet actuel (1 ligne) | F | Flèche | Traqueur | Ricochet | Bélier | Porte-essaim | Démolisseur |
|---|---|---|---|---|---|---|---|---|---|
| triple | TRIPLE (max 7) | +1 tir en éventail par niveau ; les tirs de côté pèsent 55 % | T | +1 tir en éventail | +1 missile/salve (70 %) | +1 bille par salve, éventail ±20° | la rafale frappe 2 cibles du cône (55 %) | +1 coup au canon ; les drones non | l'obus se scinde en 2 (55 % chacun) |
| rapid | RAPIDE (max 7) | tirs plus rapides — jusqu'à ×2 au palier VII (20 s) | U | | | | | | |
| perce | PERCE (max 5) | le tir traverse +1 ennemi ; chaque ennemi traversé coûte 25 % | T | le tir traverse 1 ennemi de plus | le missile repart vers une 2ᵉ cible | rebondit SANS perte (perce) | la charge traverse toute la colonne | drones perçants (l'assaut perce) | l'explosion ignore l'armure |
| missile | MISSILE (max 5) | un missile guidé tous les N tirs — N diminue de 8 à 3 (20 s) | T | idem | N −2 : salves déjà guidées, cadence +10 % | la bille guide vers l'ennemi le plus proche entre 2 rebonds | le 1ᵉr impact de rafale détoure vers un 2ᵉ ennemi proche | +1 drone-missile en orbite | l'obus pulse : 1 mini-impact guidé en vol |
| prisme | PRISME (max 5) | +1 ricochet par niveau ; chaque rebond ne vaut que 70 % (20 s) | T | le tir rebondit sur les bords de l'aire (+1) | un missile RATO : il cherche une 2ᵉ cible (×1) | +1 rebond à 80 % de morsure (bille native) | la ruée ricoche sur le 1ᵉr ennemi (+1 impact) | les tirs des drones rebondissent +1 | les éclats rebondissent 1 fois (×0,7) |
| gel | GEL (max 5) | ennemis touchés ralentis de 8 %/niveau pendant 1,5 s | U | | | | | | |
| shield | BOUCLIER | l'ARC de renvoi s'élargit (±50°) — 10 s | U | | | | | | |
| bomb | BOMBE (rare) | tout explose autour de soi | U | | | | | | |
| life | +1 VIE (rare) | un cœur de plus | U | | | | | | |
| mirror | MIROIR (8 s) | TOUTE orbe touchant la coque est renvoyée (même hors arc) | U | | | | | | |
| fantome | FANTÔME (5 s) | plus rien ne peut te toucher — tu traverses tout | U | | | | | | |
| coffre | COFFRE (boss) | choisis ton module pour la run entière (cristallisation) | U | | | | | | |

### 1.3 AMÉLIORATIONS — `upgrades.js` : UPGRADES (run) + HANGAR (permanent)

| id | nom | effet actuel (1 ligne) | F | Flèche | Traqueur | Ricochet | Bélier | Porte-essaim | Démolisseur |
|---|---|---|---|---|---|---|---|---|---|
| cadence | CADENCE (×8) | tu tires 18 % plus vite | U | | | | | | |
| puissance | PUISSANCE (×7) | chaque tir fait 25 % de dégâts en plus | U | | | | | | |
| propulsion | PROPULSION (×6) | tu bouges 8 % plus vite | U | | | | | | |
| aimant | AIMANT (×3) | les capsules lointaines volent vers toi | U | | | | | | |
| bouclier | BOUCLIER (×4) | l'ARC s'ouvre +3 s DE PLUS pour toujours — et tout de suite | U | | | | | | |
| vie | VIE (×5) | une vie immédiate | U | | | | | | |
| resonance | RÉSONANCE (×4) | +60 % de points par tir ennemi en proximité | U† | | | | | | |
| tranchee | TRANCHEE (×4) | tes tirs de base traversent un ennemi de plus | T | mêmes traductions que PERCE (ligne 1.2) | | | | | |

HANGAR (permanent, entre runs — 100 % universel) : **coque** (+1 vie au départ, ×2) · **moteur** (+5 % vitesse, ×3) ·
**canon** (+8 % cadence, ×3) · **bouclier** (l'ARC s'ouvre au lancement +4 s/niveau, ×2) · **drops** (+5 % de bonus lâchés, ×2) ·
**combo** (+0,4 s de fenêtre combo, ×2). → 6 bonus **U**.

### 1.4 ATELIER — `atelier.js` : lignes, héros, compétences (+ équipement de boss)

| id | nom | effet actuel (1 ligne) | F | Flèche | Traqueur | Ricochet | Bélier | Porte-essaim | Démolisseur |
|---|---|---|---|---|---|---|---|---|---|
| — | CANON (ligne) | dégâts de base +30 %/niveau, DOUBLÉS tous les 25 niveaux | U | | | | | | |
| — | CADENCE (ligne) | cadence +2 %/niveau jusqu'au niveau 50 (×2,7 au total) | U | | | | | | |
| — | ARMEMENT (ligne) | dégâts de CHAQUE héros +35 %/niveau (les paliers CANON profitent aussi) | U | | | | | | |
| faucheuse | LA FAUCHEUSE (héros) | +12 % de dégâts aux BOSS par niveau | U | | | | | | |
| midas | MIDAS (héros) | +8 % d'OR par niveau | U | | | | | | |
| oeil | L'ŒIL (héros) | +1,5 % de chance CRITIQUE par niveau (pour tout le monde) | U† | | | | | | |
| batteur | LE BATTEUR (héros) | +3 % de cadence aux AILIERS par niveau | U | | | | | | |
| miroir | LE MIROIR (héros) | +20 % de dégâts de RENVOI des orbes par niveau | U† | | | | | | |
| frappe | FRAPPE ORBITALE (compét. 45 mana) | rayon géant sur le boss/ennemi le plus fort = 30 s de ton DPS, ×1,5/niveau | U | | | | | | |
| midas2 | MAIN D'OR (compét. 35 mana) | 15 s : chaque kill rapporte ×4 or (jusqu'à ×23 au niveau max) | U | | | | | | |
| clone | CLONE (compét. 55 mana) | un double du vaisseau tire AVEC toi 12 s — « ses dégâts suivent ton canon » | U† | | | | | | |
| cri | CRI DE GUERRE (compét. 30 mana) | 15 s : les ailiers tirent à cadence ×2 | U | | | | | | |

Notes : les paliers de héros (10/25/50/…/800) sont des bonus GLOBAUX fixés d'avance (×2 de rôle, +100 % du
vaisseau principal, etc.) — hors périmètre du filtrage (universels). L'ÉQUIPEMENT DE BOSS (pièces à 4 emplacements,
pool dmg/cadence/or/crit) est lui aussi universel. « SES DÉGÂTS SUIVENT TON CANON » (CLONE) = déjà TRADUIT par le
moteur : cellule vide assumée.

### 1.5 ARBRE DE TALENTS — `arbre.js` (31 nœuds, 5 branches × ~6)

Tout l'arbre est méta (or, mana, boss, ailiers, sauts quantiques) → **31 nœuds U**, sauf portes signalées.

| branche | nœuds (effet résumé) | F |
|---|---|---|
| **LA LAME** (tri) | AFFÛTAGE (+5 % dég./niv., max 25) · COUP MORTEL (4 %/niv. de mort nette non-boss, max 20) · CRITIQUE CHIRURGICAL (+3 % crit./niv., max 15) · FUREUR DES LAMES (+8 % dég. boss/niv., max 40) · FRAPPE CÉLESTE (+1 rayon de FRAPPE aux niv. 2 et 4) · EXÉCUTION (+12 % dég./niv. aux ennemis sous 25 % PV) † homonymie carte | U ×6 |
| **LE REMPART** (cer) | ARC LARGE (+6° d'arc/niv. — attention au Bélier déjà +15) · SECOND SOUFFLE (résurrection 1/niv., une fois/run) · TIR PRESSÉ (+8 % cadence/niv., max 40 — « universel : toute la flotte ») · TEMPS SUSPENDU (+3 s chrono boss/niv.) † doublon SABLIER · MÉDITATION (+15 % régén. mana/niv.) · DERNIER REMPART (+15 % dég. à la dernière vie/niv.) · ÉPINE ASTRALE (l'attaquant prend 5 dég./niv.) † doublon carte ÉPINE | U ×7 |
| **LA FORGE** (car) | AVARICE (+6 % or/niv.) · TRÉSOR DE BOSS (+40 %/niv. au coffre doré) · ATELIER EFFICACE (−3 % coûts/niv.) · MARCHÉ NOIR (−3 % coûts héros/niv.) · MAIN D'OR (+1× la multiplication/niv.) · CHASSE (+2 % butin/niv.) | U ×6 |
| **L'ESCADRE** (hex) | AILIERS RENFORCÉS (+8 % dég. ailiers/niv.) · CADENCE D'ESCADRE (+6 % cadence ailiers/niv.) · FORMATION (les ailiers ciblent le boss) · CLONE ÉTENDU (+1 s/niv.) · PRIME DE L'ESCADRE (+2 % dég. vaisseau par héros engagé/niv.) · CHANT DE GUERRE (−1 mana-compétence/niv., plancher 10) | U ×6 |
| **LE CHAOS** (eto) | CHAÎNES (+1 maillon/niv.) † porte : source de chaînes (TOURBILLON) · PROSPÉRITÉ (+10 % reliques du saut/niv.) · SAUT DE VAGUE (4 %/niv. de sauter une vague ordinaire) · ÉTOILE FILANTE (4 %/niv. que l'or d'un kill double) † homonymie carte ESSAIM · TURBO SAUT (+15 % or de départ rapide/niv.) · DESTIN (+1 ✧ tous les 3 sauts/niv.) | U ×6 |

### 1.6 RELIQUES — `reliques.js` (7 artefacts)

| id | nom | effet actuel (1 ligne) | F |
|---|---|---|---|
| lame | LAME ANCIENNE | +10 % de DÉGÂTS par niveau ( multiplicateur sur tout) | U |
| orbe | NOYAU D'ORBE | +1 BOUCLIER de départ tous les 5 niveaux — l'ARC s'ouvre dès le lancement † doublon HANGAR bouclier | U† |
| forge | FORGE CUBIQUE | +15 % d'OR gagné par niveau | U |
| hexa | MATRICE HEX | ailiers : +20 % de dégâts par niveau | U |
| livre | LIVRE DES ÉTOILES | +5 % de RELIQUES gagnées au saut par niveau | U |
| sablier | SABLIER | +3 s au CHRONOMÈTRE des boss par niveau † doublon TEMPS SUSPENDU | U† |
| carte | CARTE STELLAIRE | commence la run à la vague (niveau ×2) — saute le début facile | U |

---

## 2. PROPRES À CHAQUE VAISSEAU — 30 cartes exclusives (5 × 6)

Règle : chaque carte améliore LE GESTE du clic ou LE TIR SIGNATURE du vaisseau. Raretés c/r/e/l,
chiffres simples. Ids proposés en préfixe de vaisseau (fl- · tr- · ri- · be- · pe- · de-) pour le tirage filtré.

### LA FLÈCHE — salves + SURRÉGIME (cadence ×2,5 en tenant)

| id | nom | R | effet proposé |
|---|---|---|---|
| fl-detente | DOUBLE DÉTENTE | c | relâcher le tir garde la MOITIÉ de la jauge de surrégime au lieu de tout remettre à zéro |
| fl-rails | RAILS HUILÉS | c | le surrégime atteint son plafond en 2 s au lieu de 3 s |
| fl-compose | CANON COMPOSÉ | r | à jauge ≥ 80 % : +15 % de dégâts et tes tirs percent 1 ennemi |
| fl-mig | MIGRATION | e | pendant le surrégime, chaque tir touché en PERCUTE un second (50 % de dégâts) |
| fl-jugement | JUGEMENT DE FER | l | la jauge ne retombe plus au relâcher (elle redescend d'un cran/s) ; au plafond : +30 % de critique |

### LE TRAQUEUR — missiles guidés + CIBLE marquée ×2

| id | nom | R | effet proposé |
|---|---|---|---|
| tr-stab | OGIVES STABILISÉES | c | les missiles vivent 0,5 s de plus (2,5 → 3 s) : ils rattrapent les cibles fugueuses |
| tr-cible | CIBLE TENACE | c | la cible marquée RESTE marquée 1 s après le relâcher du bouton |
| tr-propag | PROPAGATION | r | tuer l'ennemi marqué transfère la cible au plus proche — le nouveau prend ×1,5 |
| tr-echo | SALVE EN ÉCHO | e | une salve sur trois part avec 1 missile SUPPLÉMENTAIRE gratuit |
| tr-oeil2 | ŒIL DOUBLE | l | le marquage compte pour DEUX cibles : les deux mordent ×2 tant que tu tiens |

### LE RICOCHET — billes rebondissantes + PARADE (orbe parée ×10)

| id | nom | R | effet proposé |
|---|---|---|---|
| ri-riche | REBOND RICHE | c | chaque rebond garde 80 % des dégâts au lieu de 70 % |
| ri-mane | MANE GÉANTE | c | l'orbe parée rapporte +8 mana au lieu de +5 (et repart ×12) |
| ri-bille2 | BILLE ÉCHO | r | une bille qui rebondit sur un ennemi en crache une mini (30 % de dégâts) |
| ri-billard | BILLARD | e | après 1 rebond, la bille GUIDE vers l'ennemi le plus proche (comme les missiles) |
| ri-cue | CUE PERSONNELLE | l | parade réussie : tes 3 prochaines salves de billes font ×2 et renvoient TOUTE orbe touchée |

### LE BÉLIER — rafale 160 px + aura ×1→×3 + CHARGE 220 px

| id | nom | R | effet proposé |
|---|---|---|---|
| be-aura | AURA ÉLARGIE | c | l'aura de coque mord jusqu'à 190 px au lieu de 160 |
| be-crash | CRASH LOURD | c | la ruée repousse le DOUBLE (les ennemis projetés EXPLOSENT contre les autres) |
| be-onde | ONDE DE CHOC | r | l'arrivée de la charge libère une explosion (100 px, 4 dégâts) |
| be-corne | CORNUE | e | la charge TRAVERSE : elle percute toute la colonne, plein dégât à chacun |
| be-rage | RAGE DE BÉLIER | l | 3 s après une charge : l'aura mord ×5 au lieu de ×3, et la rafale porte 190 px |

### LE PORTE-ESSAIM — 6 DRONES + ASSAUT au maintien ×2

| id | nom | R | effet proposé |
|---|---|---|---|
| pe-ruche | RÉSERVE DE RUCHE | c | 7 drones au lieu de 6 (le plafond 12 s'applique) |
| pe-retour | PONTE EXPRESS | c | retour en orbite 2× plus rapide : l'assaut se relance quasi aussitôt |
| pe-bomb | DRONES BOMBARDIERS | r | chaque impact d'assaut libère une mini-explosion (40 px, 2 dégâts) |
| pe-divise | ESSAIM DIVISÉ | e | l'assaut se sépare en DEUX formations : celle du curseur et son miroir |
| pe-mere | MÈRE RUCHE | l | un drone tué en assaut pond un œuf : il éclos en drone temporaire (10 s) |

### LE DÉMOLISSEUR — obus + DÉTONATION (8 éclats, zone 60 px)

| id | nom | R | effet proposé |
|---|---|---|---|
| de-poussiere | POUSSIÈRE | c | la petite zone d'IMPACT grossit de 30 % |
| de-affutes | ÉCLATS AFFÛTÉS | c | les éclats de la détonation percent 1 ennemi |
| de-grappe | GRAPPE | r | la détonation libère 12 éclats au lieu de 8 |
| de-mega | MEGA-OBUS | e | un obus sur cinq est ×3 plus gros : sa zone d'impact monte à 90 px |
| de-tnt | TRINITROTOLUÈNE | l | la détonation crée un puits de gravité 2 s qui ASPIRE les ennemis, puis explose ×2 |

---

---

## 3. DOUBLONS ET CONFUSIONS — fusion / réécriture proposée

| # | Constat | Preuve (textes actuels) | Proposition |
|---|---|---|---|
| 1 | **DEUX cartes « ESSAIM »** | `essaim` (étoile filante, ÉTOILE) vs `essaimd` (+1 drone, HEXAGONE) — même nom, effets sans rapport | Renommer : `essaim` → **ÉTOILE CHASSERESSE** ; `essaimd` → **ALVÉOLE** (vocabulaire ruche du P.-E.). Les exclusifs § 2 suivent. |
| 2 | **COUP CRITIQUE ≡ ŒIL DU PRÉDATEUR** | les deux gonflent `stats.critC` ; œil = coupcrit + ×2,5 | FUSIONNER en une carte à paliers (c : +6 % → r : +8 % et ×2,5), ou garder œil comme UPGRADE d'atelier. |
| 3 | **DÉTONATEUR ≡ RÉACTION** | même intention « un kill explose » : 30 %/85 px/3 dég. vs 15 %/60 px/1 dég. | RÉACTION devient le palier bas de DÉTONATEUR (« 15 % → 30 %, zone + ») ; ou texte RICHELIEU : « l'explosion de RÉACTION REPique les kills qu'elle fait ». |
| 4 | **Cinq cartes « explosion » qui se ressemblent** | DÉTONATEUR / RÉACTION / ÉCLATS (1 tir sur 6) / FUSION / ENTROPIE + POUDRE/FRAGMENTS (scalaires) | Grouper au draft sous le mot-clé EXPLOSION et écrire chaque carte sur SON axe : déclencheur (kill / tir), puis zone (rayon/dégâts), puis chaîne (FUSION/ENTROPIE). Réécriture d'une ligne chacun. |
| 5 | **GLAS ≡ CANON DE VERRE** | même prix « verre » (ARC ±20°) ; canon = glas ×1,9 + proximité −30 % | En faire une LIGNE (glas = niveau 1, canon = montée) OU différencier le prix : glas = −proximité, canon = −vie. ⚠ Les deux écrasent l'arc natif +15° du BÉLIER (MFX `arcHalf`) : pour lui, lire « ±20° S'AJOUTENT à son arc ». |
| 6 | **RESSAC : carte morte au tirage** | « Sans orbe, cette carte ne fait rien » — texte qui s'excuse | Porte mécanique : ne sort que si ≥ 1 pile d'ORBITALES (X†), sinon fusionner dans ORBITALES. |
| 7 | **BARRIÈRE vs COQUILLE** | les deux « ouvrent l'ARC ±50° » (vague / boss) — confusibles à la lecture | Garder les deux, réécrire en tapant le DÉCLENCHEUR en majuscules : « chaque VAGUE commence… » vs « chaque BOSS vaincu… » + durées différentes (8 s vs 10 s — déjà le cas, le texte ne le dit pas). |
| 8 | **TROIS « MIROIR »** | capsule MIROIR (8 s) / carte MIROIR PERMANENT / héros LE MIROIR (+20 % renvoi) | GLOSSAIRE : une entrée « RENVOI » qui nomme les trois ; renommer le héros **LE RÉFLECTEUR** si l'ambiguïté gêne au recrutement. |
| 9 | **DEUX « RÉSONANCE »** | carte ÉTOILE (+3 %/carte étoile) vs upgrade run (graze +60 % pts) | Renommer l'upgrade run **PROXIMITÉ DORÉE** (son effet parle de proximité, pas de résonance). |
| 10 | **FRAGMENTS vs FRAGMENTATION** | noms quasi identiques, effets sans rapport (rayon des explosions / critiques qui explosent) | Renommer le duo **CRITS FRAGMENTS** (ou « ÉCLATS CRITIQUES »). |
| 11 | **Carte EXÉCUTION vs nœud d'arbre EXÉCUTION** | carte : mort nette sous 15 % PV ; nœud : +12 % dég. sous 25 % PV | Renommer la carte **GUILLOTINE** (elle tue) et garder EXÉCUTION à l'arbre (il affaiblit). |
| 12 | **ÉPINE (carte) ≡ ÉPINE ASTRALE (arbre)** | les deux punissent celui qui nous touche : blast 4 dég. vs 5 dég./niv. directs | Différencier par le TEXTE : carte = « EXPLOSION sur la coque » (zone), arbre = « ÉPINES sous la coque » (dégât direct à l'attaquant). Ou fusionner : l'arbre monte la blast de la carte. |
| 13 | **SABLIER (relique) ≡ TEMPS SUSPENDU (arbre)** | +3 s au chrono boss, le MÊME chiffre, deux systèmes | Laisser les deux (coûts différents) mais réécrire l'un : SABLIER « +3 s ET les boss telegraphient 20 % plus lentement »… sinon fusionner dans l'arbre. |
| 14 | **Compteurs INVISIBLES en combat** | « tous les 36 tirs » (SURCHARGE), « 20 tirs » (ESSAIM), « 6ᵉ graze » (CONTRE-TEMPS), « 30 ennemis » (VAMPIRE) : le joueur ne voit jamais le compteur — et 36 tirs ≈ 20-40 s pour le Traqueur/Démolisseur (cadence basse) | (a) Afficher la progression (pastille sous la jauge, comme le SURRÉGIME) ; (b) étendre `fx: ['…', n, '%']` du draft aux cartes qui l'ont déjà (coupcrit/pointe/…) aux compteurs ; (c) traduire les compteurs lents → lignes T du § 1.1. |
| 15 | **Portes mécaniques non dites** | QUADRILLAGE (sans gel/gravité/stase : rien), ÉTINCELLE (sans TOURBILLON : rien), NUÉE D'ORBES/RESSAC (sans ORBITALES) | Écrire la source dans le texte (« avec GEL, CHAMP DE GRAVITÉ ou STASE… ») OU poser la porte au tirage (X†/X§ du § 1.1). |
| 16 | **TRIPLE : « tirs de côté » = pour QUI ?** | le module dit « un tir de plus en éventail, côtés à 55 % » ; or le constructeur de salve est partagé (`player.js` sideW) — sens réel différent selon le gun | Traductions par vaisseau du § 1.2 (éventail / missile supplémentaire / bille écartée / rafale élargie / scinder l'obus) ; pour le P.-E., dire explicitement « les DRONES ne sont pas touchés ». |

---

## 4. LES NOMBRES

### 4.1 Familles sur les 132 bonus audités

| Source | Total | U | T | X |
|---|---|---|---|---|
| Cartes de draft (1.1) | 56 | **43** | **5** (surcharge, essaim, recul, essaimd/ALVÉOLE, salve) | **8** (4 scalers drones ‡ + 2 portées orbe † + 2 portées compagnon §) |
| Capsules & modules (1.2) | 12 | 8 | **4** (triple, perce, missile, prisme) | 0 |
| Upgrades run + HANGAR (1.3) | 14 | 13 | **1** (tranchee) | 0 |
| Atelier lignes/héros/compétences (1.4) | 12 | 12 | 0 | 0 |
| Arbre — 31 nœuds (1.5) | 31 | 31 | 0 | 0 |
| Reliques (1.6) | 7 | 7 | 0 | 0 |
| **TOTAL** | **132** | **114 (86 %)** | **10 (8 %)** | **8 (6 %)** |

Lecture : la couche MÉTA (atelier, arbre, reliques) est déjà saine — 100 % universelle. Les traductions
concentrent sur le DRAFT (le tirage per-vague) et les MODULES (qui touchent le canon).

### 4.2 Bonus utiles par vaisseau après filtrage (cible ≥ 40) — cartes de draft seules

| Vaisseau | Pool offert en permanence | + portées (compagnon tenu) | + exclusifs § 2 | TOTAL cartes utiles |
|---|---|---|---|---|
| LA FLÈCHE | 50 (54 − 4 scalers drones) | +4 (RESSAC, NUÉE D'ORBES, BASTION GELÉ, TROU NOIR) | +5 | 50 → **59** |
| LE TRAQUEUR | 50 | +4 | +5 | 50 → **59** |
| LE RICOCHET | 50 | +4 | +5 | 50 → **59** |
| LE BÉLIER | 50 | +4 | +5 | 50 → **59** |
| LE PORTE-ESSAIM | **54** (les 4 scalers drones lui parlent) | +4 | +5 | 54 → **63** |
| LE DÉMOLISSEUR | 50 | +4 | +5 | 50 → **59** |

Les 2 évolutions AUTO (SUPERNOVA, AURÉOLE) s'ajoutent pour tous (déclenchées, pas tirées).

### 4.3 Verdict

- **Cible ≥ 40 atteinte partout** : minimum observé = **50 cartes utiles en permanence** par vaisseau
  (63 pour le PORTE-ESSAIM), +5 exclusifs signature → 55 à 63 par vaisseau ; les 2 évolutions auto
  portent le total maximal à **61** (autres vaisseaux) et **65** (PORTE-ESSAIM).
- Toutes sources confondues (132 bonus) : **120 utiles par vaisseau** (124 pour le PORTE-ESSAIM) — U + T ;
  seuls les 4 scalers drones sortent du pool des cinq autres vaisseaux.
- Coût d'implémentation (hors périmètre X14b, pour la phase suivante) : un champ `ships` optionnel par carte
  (liste d'ids ou « porte » : autre carte tenue) lu par `rollDraft` + les traductions de § 1.1/§ 1.2 branchées
  dans `player.shoot` — le reste du jeu (méta) ne bouge pas.

*Fin de l'audit X14b — document seulement, aucun fichier de jeu modifié.*

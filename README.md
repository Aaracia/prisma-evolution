# PRISMA EVOLUTION

Shooter arcade néon-géométrique dans l'esprit **Space Invaders**, en version moderne :
vagues d'ennemis aux comportements variés, bonus de tir, et des boss animés en 3D.

> **Le nom** : *Prisma* (la direction artistique — lumière, spectre, géométrie néon)
> + *Evolution* (le jeu grandit : flotte, méta-progression, boss qui se transforment).
> Ancien titre de travail : *Geo Swarm* (le dépôt garde ce slug).

## 🎮 Concept

- Tu pilotes un vaisseau en bas de l'écran ; les ennemis dévalent du haut par vagues.
- **Mode vertical (portrait 3:4)**, comme les arcades Space Invaders — pensé
  pour se jouer à la verticale, y compris sur mobile.
- Objectif : nettoyer un maximum de vagues, scorer, survivre aux boss.
- 3 vies au départ (5 max), redémarrage instantané, **record** en `localStorage`.
- **Menu d'accueil** : nom du jeu, bouton **JOUER**, record et commandes ;
  puis en jeu un HUD discret (pastilles : score · vague · vies · record).
  En jeu, seul le bandeau **« VAGUE n »** (fondu) accompagne les transitions
  — tout le reste est géométrique. Le vaisseau vole **PARTOUT** sous la bande
  du HUD (X13e — la « zone de vol » des 35 % du bas est morte) ; le curseur,
  lui, circule partout : hors de l'aire, le vaisseau s'immobilise.

## 🕹️ Contrôles

| Action | Clavier | Souris / tactile |
|---|---|---|
| Choisir sa classe (menu) | `←→` ou `A/D` | clic sur la carte |
| Se déplacer | `←→↑↓` ou `ZQSD/WASD` | le vaisseau suit le curseur / le doigt — **toute l'aire est libre** (X13e) ; curseur hors de l'aire : il s'immobilise |
| Tirer (X14a1 — bouton **ENFONCÉ**) | `Espace` MAINTENU (passe aussi la respiration) | **clic GAUCHE MAINTENU** — doigt posé sur tablette |
| Pause / reprendre | `Espace`/`Entrée` (depuis la pause) | **clic DROIT** — n'importe où — ou bouton II du HUD |
| Action propre du vaisseau (X14a2) | — | le **GESTE du clic GAUCHE** : appui (cible, parade) · maintien (surrégime, assaut) · relâchement (charge, détonation) |
| Compétences à mana (X10c) | `1-2-3-4` (jauge MANA du panneau ATELIER) | boutons LANCER du panneau |
| Appeler l'ULTIME du vaisseau (S2) | `E` ou **DOUBLE CLIC** n'importe où — jauge PLEINE (se remplit en dégâts) | bouton **« ✈ » ROND, BAS À DROITE** (porte LE NOM de l'ultime du vaisseau courant) — anneau de charge ; doré pulsant quand il est prêt |
| Ramasser un bonus | survoler le losange qui tombe | idem |
| Choisir une porte / amélioration (entre vagues) | `←→` + `Espace/Entrée` | clic sur la carte ou la porte |
| Couper / remettre le son | `M` | bouton ♫ du HUD |
| Démarrer / rejouer | `Espace` ou bouton **JOUER** | clic / bouton |

## 🚢 La flotte (config pilotée par données — `ships.js`)

Trois coques au choix sur l'écran-titre (cartes animées + barres de stats,
dernier choix mémorisé). Règle d'or : **une mécanique propre à chacun**,
jamais deux stats du même goût — chacun gagne dans une situation différente.

| Vaisseau | Mécanique signature | Faiblesse |
|---|---|---|
| **L'ÉCLAIR** (dart bleu glacier) | vitesse ×1,4 + hitbox fine : **il ne se fait jamais toucher** | dégâts normaux — les vagues prennent du temps |
| **L'ORBITEUR** (jewel cyan-blanc) | 2 satellites en orbite qui **dévorent les tirs ennemis** (+25 pts, rechargement visible) | cadence et dégâts normaux — boss lents à tomber |
| **LE BRASEUR** (hexagone ambre) | **×2 dégâts à courte portée** (halo de chaleur visible), part bouclier | lourd (×0,85) et grosse cible : il *doit* plonger dans le danger |

L'Éclair survit aux essaims, l'Orbiteur encaisse les tempêtes de balles des
boss, le Braseur fait fondre gros PV et colonnes. Les bonus d'arme restent
communs à toute la flotte : le vaisseau définit ton *style*, pas tes outils.

## ✨ Graze (frôlement) & 🔥 Combo

Chaque tir ennemi qui passe à **portée de coque sans nous toucher** rapporte
**+25 pts** (étincelles blanches) — école Touhou/Ikaruga : flirter avec la mort
devient rentable, surtout tout en haut de l'écran où ça chauffer.

**Combo ×8** : chaque kill ouvre une **fenêtre de 2 s** ; enchaîner les kills
gonfle le multiplicateur (+1 tous les 2 kills, jusqu'à **×8**, affiché en or
dans le HUD). Le score d'un kill vaut `points × vague × combo`. Frôler ou
dévorer **entretient** la chaîne (demi-fenêtre rafraîchie) sans la faire
monter — le graze nourrit le combo, les kills l'flambent.

## ⚡ Améliorations entre les vagues (config pilotée par données — `upgrades.js`)

Vague vidée → le monde se fige et **3 améliorations** sont proposées — en
**grandes lignes verticales** (gros badge dessiné procéduralement, nom lisible
d'un coup d'œil, pastilles de niveau dont une qui pulse sur le prochain rang) ;
`↑↓` + Espace, ou un tap direct. Jamais deux fois la même carte tant que le
pool n'est pas épuisé. 8 au total : CADENCE, PUISSANCE, PROPULSION, AIMANT
(attire les bonus), BOUCLIER (+1 au compteur **et** au cap), VIE,
PROXIMITÉ DORÉE (la proximité rapporte 60 % de points en plus) et TRANCHEE
(les tirs de base percent +1 ennemi).
Les choix meurent à la fin de la partie — c'est du sel dans la sauce, pas de
la persistence.

## 🏗️ Chantier Naval (méta-progression)

Chaque partie rapporte des **crédits** (`score ÷ 150`, affichés au game over).
Le **CHANTIER NAVAL** (depuis le menu ou le game over) les convertit en bonus
permanents, mémorisés dans le navigateur : COQUE (+1 vie), MOTEUR (+5 %
vitesse), CANON (+8 % cadence), BOUCLIER (part bouclier), MAGASIN (+5 % de
drops) et COMBO (+0,4 s de fenêtre). Six lignes de données, des prix qui
montent par niveau.

**X6a — la méta HADES** : les runs paient aussi des **NOYAUX ◆** (1/vague +
10/boss, +30 à la victoire) dépensés au chantier pour débloquer des CLASSES
et allumer le **PACTE DE CHALEUR** (5 interrupteurs volontaires, +20 % de ◆
par point). Voir la roadmap pour le détail.

**X10b — LE CHANTIER NAVAL** : 5 **CLASSES** qui changent la FAÇON de jouer
(comme les armes d'HADES) — FLÈCHE (RAFALE, cadence ×3), BÉLIER (aura de
coque ×1→×3 + contact qui PERCUTE sans casser le combo + CHARGE), ORBE
(déflecteur ±45°, renvois ×2, BULLE), RUCHE (+2 ailiers gratuits, ESSAIM
sur l'ennemi le plus fort), BLOC (obus qui EXPLOSENT, BARRAGE en éventail).
Pouvoir actif à la touche **Q** (recharge visible), et une **MAÎTRISE
1-10 par classe** qui monte en jouant : chaque niveau débloque un bonus
visible (barre sur la carte). La DA a chassé les spirales : le patron
violet est **L'ÉTOILE** à cinq branches (traînées en éclats d'étoile,
missiles étoilés). Voir la roadmap pour le détail.

## 🔊 Sons (`audio.js` — 100 % procédural)

Mini-synthé WebAudio : oscillateurs avec glissandos + bruit blanc filtré,
**zéro fichier audio**. ~17 effets (pew-pew, impacts, cœurs de boss qui
tintent, dévoration, graze, jingles de vague/boss/game over, arpège
d'amélioration, « ca-ching » du hangar…), chacun avec son anti-spam. Le son
naît au premier geste (politique autoplay), `M` ou le bouton ♫ coupe tout —
l'état est mémorisé.

## 👾 Ennemis (config pilotées par données — `enemies.js`)

| Type | Comportement | PV | Points | Où |
|---|---|---|---|---|
| **Drifter** (losange magenta) | descend doucement, léger flottement | 1 | 10 | dès la vague 1 |
| **Zigzag** (triangle ambre) | rapide, trajectoire sinusoïdale large | 1 | 25 | vague 3+ |
| **Tank** (hexagone vert) | lent, blindé, riposte verticale ; pastilles d'armure | 4 | 60 | vague 4+ |
| **Splitter** (carré bleu) | éclate en **2 éclats** rapides à sa mort | 2 | 30 | vague 5+ |
| **Raider** (dart rouge) | plonge vite et **poursuit le vaisseau** | 1 | 20 | vague 6+ |
| **Tourelle** (étoile argentée) | lent, **tire à visée** vers le vaisseau | 3 | 45 | vague 7+ |
| **Globule** (sphère menthe) | descend en **gonflant** : plus tu l'attends, plus il rapporte (×3 max)… et il **éclate en anneau de balles** à sa mort | 2 | 40+ | vague 8+ |
| **Comète** (goutte dorée à sillage) | **traverse l'écran en diagonale**, entrée par le côté — née pour le graze ; elle s'en va si tu la loupes | 1 | 45 | vague 9+ |
| **Phantôme** (anneau lavande) | **passe phase** : intangible en pointillés, tangible 1,4 s — lire le rythme | 1 | 35 | vague 11+ |
| **Orbe** (noyau rose à satellite) | descend en **serpentin hypnotique** : son satellite tourne sur la même horloge que sa danse — compter le rythme pour se faufiler | 2 | 40 | vague 13+ |
| **Fourche** (trident corail) | flotte en haut et crache des **éventails de 3 tirs** (centre + diagonales) | 3 | 50 | vague 14+ |
| **Boss** (×3 modèles) | voir plus bas — paliers toutes les 5 vagues | 95→ | 250+ | vague 5, 10, 15… |

Le tirage est **pondéré par données** (`spawnFrom` / `spawnWeight`) : la
composition des vagues évolue toute seule avec la progression.

**Foisonnement croissant + renforts imprévisibles** : les vagues sont plus
denses qu'avant (6 + vague × 2,2 ennemis, jusqu'à **26 d'un coup**), et
pendant toute la vague des **renforts aléatoires** lâchent la tête toutes les
2,5 à 4,5 s (budget : 2 + 1 tous les 3 rangs). Le champ de bataille respire,
jamais deux vagues identiques — l'esprit des nuages procéduraux de Steredenn.

**Élites** : à chaque vague, quelques ennemis (6 % → 18 % selon la progression)
naissent **élite** — halo doré rotatif, ×2 PV, **×3 points**, drop garanti.
Ils ponctuent les vagues sans en changer la recette.

### 👑 Boss (paliers toutes les 5 vagues)
Trois modèles se relaient, leurs PV et cadences montant à chaque passage ;
barre de vie néon en haut de l'écran. Chaque boss expose un **cœur fragile**
(anneau doré pulsant au centre) : y viser rapporte **×3 dégâts** — cumulable
avec le ×2 du Braseur. Les impacts sur la coque crispe un flash blanc, celui
du cœur tinte en or.

**Butin de palier (T1/T4)** : à **50 %** de sa barre, le boss lâche UN seul
bonus (sa poche n'est plus une aubaine double) ; sa mort relâche le **COFFRE**
— la capsule des capsules : ×1,5 les autres bonus, sans évaporation, attirée
par l'AIMANT. Il tient selon ton vrai DPS (voir Phase T) et combat en
**trois phases** marquées par une onde de choc (66 % / 33 %, encoches sur la
barre) : accent de couleur qui change, tirs ennemis soufflés, et UNE attaque
en plus par phase — laser balayant télégraphié (Monolithe), NUÉES au couvain
puis double anneau décalé (Matriarcha), salves visées puis scission en deux
triangles indépendants (Chimère). Dès le palier 2, chaque modèle **emprunte**
l'attaque signature d'un autre modèle. La phase 3 est la **RAGE** : cadence
×1,3 et tremblements. Le vaisseau qui percute un boss ne l'efface pas — il
encaisse et repart (bouclier compris).

**Traits d'étage (X27)** : un boss qui REVIENT gagne des traits de
comportement tirés au sort — **0 à l'étage 1, 1 à l'étage 2, 2 dès l'étage
3** : ESCORTE (4 escorteurs en orbite qui avalent tes tirs — ils reviennent) ·
TÉLÉPORTEUR (fantôme + saut toutes les 9 s) · MIROIR (1 tir sur 6 renvoyé en
bille violette lente) · FURIE (+20 % de cadence par pièce cassée) · GRAVITÉ
(aspiration de 3 s toutes les 14 s — le vaisseau résiste). Son nom les affiche
(bannière et barre de vie) et une icône par trait trône à droite de la piste.
Au banc : `&btrait=ESCORTE,MIROIR`.

| Boss | Vague | Pattern |
|---|---|---|
| **Le Monolithe** (octogone violet) | 5, 20, 35… | éventails de tirs vers le bas ; **laser balayant** télégraphié en phase ≥ 2 (emprunte les anneaux dès le palier 2) |
| **La Matriarcha** (dodécagone or) | 10, 25, 40… | anneaux radiaux + couvain (éclats, puis **NUÉEs** en phase ≥ 2) ; double anneau décalé en phase 3 (emprunte les salves dès le palier 2) |
| **La Chimère** (double triangle bleu) | 15, 30… | jets en **spirale** continue ; salves visées en phase ≥ 2, **scission** en deux triangles en phase 3 (emprunte le rayon dès le palier 2) |

## 🎁 Loot — capsules & jauge (R2)

Le loot se lit **différemment de tout l'univers** : une **CAPSULE BLANCHE à
liseré DORÉ** (28×18) avec le glyphe du type enluminé de sa couleur, un
**faisceau de lumière** qui monte vers le ciel. Blanc + or sont réservés au
loot — aucun ennemi ne les porte (la tourelle est passée en gris-bleu).

La capsule **tombe** d'abord (chute lisible), puis — L1 — elle **VIENT TOUTE
SEULE** : 0,4 s après son apparition elle file vers le vaisseau (accélération
douce jusqu'à ~600 px/s) et se ramasse AU CONTACT. Le joueur n'a plus à aller
la chercher sous le feu. L'AIMANT et la RESPIRATION post-boss accélèrent encore
son approche ; le COFFRE, lui, ne s'évapore jamais.

**Plus de DROP_CHANCE par ennemi (T1)** : chaque kill DOCHÉ des **unités de
loot** dans une jauge — 1 par ennemi, 0,25 par NUÉE, 4 par ÉLITE, ×0,4 en
récolte ; CHANCEUX/MAGASIN multiplient ces unités. Le seuil = budget de loot
de la vague ÷ cible — **L1 : ≈ ½ capsule PAR VAGUE** (« 1 capsule toutes les
2 vagues »), avec un **plafond dur par vague**. BOMBE / +1 VIE ont des poids
réduits (ils restent des surprises). **L1 : dans les vagues il ne tombe plus que
ces trois bonus immédiats + le COFFRE du boss** — les modules d'arme sont des
CARTES (ci-dessous), MIROIR et FANTÔME ne tombent plus.

| Type | Glyphe / couleur | Effet |
|---|---|---|
| **BOUCLIER** | anneau + noyau vert | encaisse un coup (anneau orbitant), la pile n'a plus de plafond | jusqu'à usage |
| **BOMBE** | étoile d'explosion blanc | onde de choc instantanée : 4 dégâts à tout l'écran | — (immédiat) |
| **+1 VIE** | cœur rose | vie supplémentaire (au max : +200 pts) | — |
| **COFFRE** | malle or ×1,5 | le boss paie : 3 cartes de RARETÉ RARE MINIMUM (L1) | — |
| **TRIPLE / RAPIDE / PERCE / MISSILE / PRISME / GEL** | les glyphes des capsules | **L1 : DEVENUS DES CARTES** du draft (+1 niveau permanent) — voir ci-dessous |
| ~~MIROIR~~ / ~~FANTÔME~~ | flèche demi-tour / petit fantôme | ne tombent plus (L1) — MIROIR vit dans sa CARTE, FANTÔME disparaît |

## 💠 Modules d'armes & cristaux (R3a → L1 — `modules.js`)

Les six armes sont des **MODULES CUMULABLES** (config pilotée par données) :
chacun monte du **niveau 1 à SON plafond** (`MODULES[id].max` — TRIPLE plafonne
à **3**, X16g ; RAPIDE grimpe à **7**, S1), et TOUS les modules actifs
s'appliquent **en même temps** — TRIPLE 3 + PERCE 2 + PRISME 1 donne un éventail
de tirs perçants qui ricochent. Plafond : **5 tirs** par salve TRIPLE
(éventail SERRÉ à ±12° — X16g), **8 projectiles** au total avec les cartes
(perfs).

| Module | Effet par niveau |
|---|---|
| **TRIPLE** | +1 tir en éventail — plafond 3 niveaux (au plus 5 tirs, ±12°) ; les tirs de côté mordent 55 % |
| **RAPIDE** | +cadence — plafond 7 niveaux (jusqu'au double, rendements décroissants) |
| **PERCE** | +1 ennemi transpercé (chaque traversée coûte 25 % — `PERCE_DMG_W`) |
| **MISSILE** | 1 guidé tous les N tirs — N fond avec le niveau (8→3) |
| **PRISME** | +1 ricochet PORTÉ par tir (chaque rebond ne vaut que 70 % — `PRISME_DMG_W`) |
| **GEL** | ralentit : 8 % de vitesse perdus par niveau pendant 1,5 s (jauge `frost`) |

**L1 : un module se PREND EN CARTE.** Plus de capsule à courir chercher, plus
de « temporaire 20 s » ni de cristallisation : la carte du pool dit le
**PROCHAIN** niveau (`MOD_CARD_TEXT` — les valeurs lues dans ce fichier) et le
niveau pris est **PERMANENT** pour la run (X23). Un **cristal facetté orbite
autour de la coque** — sa taille montre le niveau (fraction du MAX du module).
C'est le snowball du jeu : le build se sème au draft, vague après vague.

Le banc mesure le build fini : `?bench&wave=16&build=max` (tous les modules
AU MAX) — p90 du travail sous 1 ms, canvas run +0.

## 🃏 Draft de cartes & écran BUILD (X16a — `cards.js`)

**LE PAQUET SIMPLE** (v0.25.0) : chaque carte existe en 3 RARETÉS —
**COMMUNE / RARE / ÉPIQUE**, même effet et **chiffres plus forts** (plus c'est
rare, plus c'est fort). Une carte possédée a **UN seul niveau de rareté** —
plus de piles. **10 CARTES UNIVERSELLES** (2 par couleur : PUISSANCE, CADENCE,
BOUCLIER, MIROIR, GEL, RECUL, MULTI-TIR, ÉCHO, DÉTONATEUR, ÉCLAIR) — même
effet pour tous les vaisseaux. **10 DUOS LÉGENDAIRES UNIQUES** (RIPOSTE,
BOURREAU, SALVE PARFAITE…) — un duo se propose quand ses DEUX cartes parentes
sont tenues, toute rareté confondue. **2 CARTES EXCLUSIVES par vaisseau**
(12 au total) qui améliorent SON geste — couleur = celle du patron du
vaisseau. Au draft, le texte d'une carte montre UNE phrase avec le chiffre de
la rareté OFFERTE, et en petit le chiffre de la RARETÉ SUIVANTE.

**PASSER** monnaie la patience en ✦ ; les **ÉCLATS ✦** paient des RELANCES (6
✦, +4 à chaque fois dans le tirage). Les ✦ viennent des vagues franchies, des
élites et des boss. *(S1 : ces relances sont MORTES — UNE carte se prend, la
vague reprend.)*

**L1 : LES 6 MODULES D'ARMES SONT DU POOL.** « TRIPLE », « RAPIDE », « PERCE »,
« MISSILE », « PRISME » et « GEL » s'offrent en CARTES COMMUNES du même écran :
prendre la carte = **+1 niveau PERMANENT** du module (plafond `MODULES[id].max`),
le texte dit ce que fait le **PROCHAIN** niveau, et un module AU MAX ne se
propose plus. Le poids est réglé pour qu'**un module apparaisse dans ~1 écran
sur 2 en début de partie** (`P_MOD_ROW`), jamais deux à l'écran ; au badge, LE
glyphe de son ancienne capsule.

**Le COFFRE DU BOSS** (drop de fin) ouvre le même écran avec 3 cartes de
**RARETÉ RARE MINIMUM** (L1 — son ancienne ligne « cristalliser un module »
est MORTE).

**TAB fige le monde** sur l'écran BUILD (X16a2) : la LISTE simple de tes
cartes — badge, nom, lettre de rareté C/R/E/L colorée, effet en une phrase —
puis les DUOS possibles avec leurs deux parents (grisés tant qu'ils ne sont
pas débloqués). Le **game over** affiche le résumé de run : vague, ✦, cartes
et cristaux.

**Le RYTHME (X16a2)** — un cycle de 3 vagues : vague 1,4,7… **CARTE** (3
nouvelles), vague 2,5,8… **FORGE** (une carte tenue monte C → R → E ; rien à
monter → une carte nouvelle), vague 3,6,9… **BUTIN** (une bourse d'or = deux
vagues de gains, en bandeau — sans écran). Après un BOSS : un DUO disponible
s'offre au choix contre une forge. RELANCER reste (même coût) ; titres clairs
« NOUVELLE CARTE » / « FORGE : AMÉLIORE UNE CARTE » / « DUO LÉGENDAIRE ».

**La difficulté suit le joueur** : dès la vague 10, les PV ennemis se mettent
à l'échelle de ton DPS estimé (plafond ×2,4). Et **toutes les 6 vagues**, une
**RÉCOLTE** : deux fois plus d'ennemis, mais fragiles (PV ×0,55) et payants
(×1,6) — la jauge de loot déborde de satisfaction.

Sous le capot : un **BUS d'événements pré-alloué** (kill/graze/shot/wave/hurt/
boss) — chaque carte branche ses hooks au PICK, le combat ne fait que boucler
sur la longueur de chaque hook (gratuit si aucune carte ne l'écoute). Aucun
switch géant : ajouter une carte = une entrée dans `cards.js`. Le poids au
build (« PUISSANCE ×N ») se lit dans `cardPoints` (C 0,15 · R 0,3 · E 0,45 ·
duo 0,5). Le RYTHME (cycle CARTE / FORGE / BUTIN) et l'écran BUILD simple
sont LÈSÉS par **X16a2** (v0.25.1 — l'entrée de phase plus bas).

## 🌌 Décor (`background.js`)

- **UN FOND PAR SECTEUR** (X10e — table `FONDS`, data-driven) : CEINTURE =
  champ d'astéroïdes en fil de fer + poussière · RUCHE = maillage hexagonal
  qui « respire » + spores lumineuses · NOYAU = grille de perspective qui
  file vers l'horizon + pulsations rouges · SEUIL = trou noir à anneau
  d'accrétion et étoiles étirées. Chaque fond = **2 à 4 calques CUITs** en
  parallaxe (défilement vertical lent), fondu de 2 s au changement de
  secteur ; à chaque nouvel étage la série recommence avec une **variante**
  (teinte décalée + un élément en plus : volutes, aurores, débris de
  station, constellations — table `FONDS_EXTRAS`). Zéro allocation par frame.
- **3 couches d'étoiles** en parallaxe (vitesse/taille/luminosité) avec
  **scintillement** sinusoïdal (leur couleur vient du secteur).
- **Étoiles filantes** occasionnelles (traînée en dégradé).
- **Vignettage** : coins assombris pour concentrer le regard.
- **LE DÉCOR ILLUSTRÉ DES ÈRES RÉALISTES (X20)** : dès la vague 9 (d ≥ 2), un
  FOND PAR SECTEUR (`decor-s1…4.png` — Ceinture annelée · Ruche alvéolée ·
  Noyau à trou noir · Seuil porte-anneau) couvre les fonds X10e : BANDE miroir
  dérivant de 4 px/s À LA RUCHE SEULE (Ceinture, Noyau et Seuil FIXES depuis
  X20c : objet central à (0, 0) UNE seule fois, seul le champ d'étoiles
  défile par-dessus — table `DECOR_DRIFT`), mélangée
  holo→réel selon la d (traitement cyan CUIT une fois), fondu de 2 s au
  changement de secteur, −40 % d'étoiles par-dessus.
  `eres.js` cuit (`HOLO`/`VEIL`), `main.js` transmet le secteur
  (`ereSetSector`) — sonde `window.__ereCur()`.

## 🎵 Musique (`music-gtr.js` + `audio.js` — 100 % procédurale, X17c guitares KS)

- **LA VRAIE GUITARE** : corde modélisée **Karplus-Strong** (excitation de
  médiator filtrée + position de pincement, boucle à perte T60) → **ampli 2
  étages** (saturation asymétrique, pile de tonalité, baffle 4×12) → **pièce**
  (réverbération générée). Batterie de rock, basse pincée. La musique est
  **composée** (sons-claude/, validée à l'écoute du joueur) et PORTÉE telle
  quelle dans le jeu — plus aucune guitare synthétique X17b.
- **6 morceaux** : `turbo` (M1 — **LES VAGUES**, hard rock mi mineur 150 BPM :
  riff en galop étouffé, refrain à deux guitares ; remplace `heroique`/
  `heroique2`, conservés pour les anciens rendus ; l'intro riff seul ne joue
  qu'au premier lancement et après un calme, sinon la vague reprend à la
  mesure 2) · `boss` (galop 155 BPM, frappes d'entrée, **cassure sous 50 % de
  vie** puis thème à deux voix) · `final` (Architecte, 128 → **140 BPM** en
  dernière phase) · `calme` (menus, atelier, respirations — guitare claire en
  arpèges).
- **Ordonnanceur TEMPS RÉEL** : mesure par mesure, ≈ 0,25 s d'avance (minuteur
  50 ms sur `ctx.currentTime`) ; si l'onglet ralentit → saut à la mesure
  ALIGNÉE, jamais de trou. **Transitions validées** : vague → boss = fin de
  mesure + roulement, le boss entre PILE sur le temps fort ; boss vaincu =
  grand accord de LA qui sonne, le morceau suivant entre 0,8 s plus tard ;
  toute autre bascule = fondu 1,8 s + entrée sur la mesure 0 ; pause/mort =
  fondu 0,6 s.
- **AUCUNE saturation numérique** : −6 dB à l'entrée du bus musique +
  compresseur-limiteur doux (seuil −3 dB, ratio 12, attaque 3 ms). Les cordes
  sont **pré-calculées par petits paquets** (≤ 3 ms/tick, budget élargi au
  calme) et le cache évince les morceaux mortiels. Hook de banc
  `window.__musicBench` : **AnalyserNode sur `ctx.destination`** (pic/RMS/
  écrêtages via `measure()`) + taille du cache (`cacheMB()`).
- **Signatures de tir par patron** : triangle sec et aigu · cercle rond ·
  carré grave · hexagone métallique · étoile cristallin — max 6 voix ; les
  tirs s'alignent sur la grille du morceau VIVANT. Volume de la musique
  réglable séparément (slider pause, mémorisé). Extraits du banc rendus HORS
  LIGNE (`renderMusicOff` — modes `wave/turbo/wave2/boss/archi/calm/transitions`,
  la vague = TURBO depuis M1).

## 📈 Score & difficulté

- Points par ennemi × **numéro de la vague** × **multiplicateur de combo** (×1 → ×8).
- **+25 pts par tir ennemi frôlé** sans le toucher (graze) — et la chaîne survit.
- Les **élites** paient le triple ; les élites lâchent un bonus à coup sûr.
- Chaque vague : +d'ennemis, vitesse et PV qui montent (plafonnés à ×2).
- Le tank riposte → il faut esquiver, pas seulement viser.

### 🥊 Juice (l'école Geometry Wars / DoDonPachi)

- **Flash blanc** à chaque impact sur un ennemi ou la coque d'un boss.
- **Micro slow-motion** : 4 kills en moins d'½ s (ou un boss abattu) écrasent
  le temps du monde à ×0,3 pendant un quart de seconde — l'UI, elle, reste vive.
- **Scores flottants** « +N » à chaque kill (or pour les élites), qui
  s'envolent et s'éteignent.

## 🧰 Technique

- **Stack** : HTML + CSS + JavaScript (ES modules), Canvas 2D. Aucun moteur, aucun build.
- **Boucle** : `requestAnimationFrame` + delta time (indépendant du framerate).
- **Collisions** : AABB avec marge d'indulgence (~15 %) ; la lance gère un
  `hitSet` pour ne frapper chaque ennemi qu'une fois.
- **Perfs** : nébuleuses et vignettage pré-rendus une seule fois ; HUD écrit
  seulement quand une valeur change.
- **Lancement** : `npm start` (ou `python3 server.py`) → `http://localhost:8080`.
- **Mobile-ready** : le TRONC est 100 % procédural, tactile natif, portrait —
  prêt pour une PWA ou un wrap Capacitor plus tard sans reprise ; seules les
  COQUES réalistes des ères (X18b, `assets/vaisseaux/`) sont des images — le
  néon dessinées les couvre tant qu'elles ne sont pas prêtes.

### Structure
```
geo-swarm/
├── index.html          # canvas + HUD (score/combo/vies/son) + overlays d'état
├── style.css           # néon, mise en page responsive, panneaux upgrade & hangar
├── package.json        # type:module + script de lancement
├── server.py           # serveur dev statique, anti-cache navigateur (no-store)
└── src/
    ├── constants.js    # résolution logique (600×800, portrait 3:4) + palette
    ├── main.js         # boucle, états (jeu/upgrade/hangar), entrées, collisions,
    │                   # combos, slow-motion, popups, HUD, graze/dévoration
    ├── ships.js        # SHIPS (Éclair/Orbiteur/Braseur) : coques, satellites, halo
    ├── player.js       # vaisseau : déplacements, salves des MODULES cumulables,
    │                   # cristallisation + cristaux orbitants (R3a), bouclier
    ├── enemies.js      # ENEMY_TYPES (7 modèles) + Enemy (+élites, flash) + SwarmManager
    ├── boss.js         # 3 boss de palier — T4 : trois phases (onde de choc,
    │                   # accents, laser télégraphié, nuées, scission), emprunts
    │                   # croisés dès le palier 2, PV mesurés au DPS réel
    ├── powerups.js     # S3 : table POWERUPS (11 bonus × 3 FAMILLES) — hexagones
    │                   # qui tournent / bulles qui pulsent / étoiles à anneau,
    │                   # faisceau PAR TYPE, pastilles de niveau, étiquettes CUITES
    ├── dps.js          # T2 : anneau PRÉ-ALLOUÉ 20×1 s du DPS réel (zéro alloc)
    ├── modules.js      # MODULES d'armes cumulables (R3a/S1 : TRIPLE+RAPIDE lv7)
    │                   # + cristaux cristallisés et niveaux ROMAINS pré-cuits
    ├── cards.js        # R3b : CARDS (15 comportements, 4 raretés) + BUS
    │                   # d'événements pré-alloué + EVOLUTIONS auto + badges
    ├── projectiles.js  # Bullet (percée, guidage, ricochets portés `rich`,
    │                   # pool 300 + sprites couleur×taille pré-cuits)
    ├── upgrades.js     # UPGRADES (8 améliorations), badges procéduraux, table HANGAR
    ├── audio.js        # mini-synthé WebAudio : ~17 effets 100 % procéduraux
    ├── background.js   # nébuleuses, étoiles parallaxes scintillantes, filante, vignette
    ├── particles.js    # explosions de particules
    └── storage.js      # record, vaisseau, son & hangar (localStorage)
```

### ⚡ Bancs rapides (X16o — `tools/pool.cjs` + `&norender`)

Le retour joueur *« c'est super long, les tests ; on ne peut pas optimiser ? »*
— le banc des vagues X16i a pris **plus de 2 h**. Trois leviers, ZÉRO changement
de gameplay :

1. **MODE SIMULATION SEULE — `&norender`** (BENCH uniquement) : aucune fonction
   de dessin n'est appelée et la boucle ne dépend PLUS de `requestAnimationFrame` :
   un **MessageChannel** enchaîne des paquets d'updates à dt fixe 1/60 s (~12 ms
   de simulation par paquet, puis la main est rendue pour `__probe`/puppeteer).
   Mêmes règles, même dt — seul le dessin disparaît (toutes les cuissons sont
   AU CHARGEMENT ; la sonde `esr`/`esn` reste à 0 : les bancs de RÉALISME gardent
   le rendu). `&speed=N` est alors ignoré — la simulation EST l'accélération.
   Mesuré : **×750** sur 300 s de jeu (vague ±1, TTK médian ≤ ±10 % — or à la
   variance du bot près). `RENDER=1` côté outil = l'ancien chemin rendu.
2. **PARALLÈLE — `tools/pool.cjs`** : jusqu'à **4 navigateurs headless** en même
   temps (constante `MAX_PAR`, réglable par `PAR=1..4`), répartis dans une file
   partagée ; chaque partie a sa PROPRE page (erreurs cloisonnées) et SON
   rapport, l'affichage final suit l'ordre d'ENTRÉE. Utilisé par `fullrun.cjs`
   (`GS_SHIPS=a,b` — un job par vaisseau), `x16i-wave.cjs`, `boss-check.cjs`,
   `stand.cjs`, `mult-check.cjs`. Le serveur dev a épauli sa file
   (`request_queue_size`) + échelonnement de 350 ms par worker (sinon des
   `ERR_CONNECTION_RESET` pètent le graphe de modules).
3. **LIMITES ET ARRÊT ANTICIPÉ** : plafond de temps de JEU par vague
   (`&waveT=N`, défaut **300 s** — au-delà la vague compte « ÉCHEC (bloquée) »,
   sonde `ws`, et le banc s'arrête ; c'était LE trou : 2 515 s pour UNE vague
   Ricochet). Plafond GLOBAL de **20 min réelles** par banc (`WALL_MAX=n`).
   Les comparaisons avec/sans s'arrêtent dès que l'écart est hors de doute
   (4 vagues mesurées des deux côtés).

Les CAPTURES et la STABILITÉ (`stability.cjs`, `boss-stability.cjs`) restent à
SPEED=1 AVEC rendu — le fps et les erreurs de DESSIN se mesent au dessin.

```bash
node tools/boss-check.cjs          # 6 boss en ~4 s réelles (avant : 148 s)
node tools/x16i-wave.cjs           # le banc des 2 H, désormais en ~20 s
FORCE_BASE=1 node tools/x16i-wave.cjs   # re-mesure TOUT (bases comprises)
node tools/stand.cjs               # 24 mesures DPS en ~10 s (avant : minutes)
node tools/mult-check.cjs          # 108 mesures en ~2,6 min (avant : dizaines de min)
GS_SHIPS=fleche,ricochet node tools/fullrun.cjs 300   # 2 runs en parallèle
PAR=2 node tools/stand.cjs         # le pool se règle par variable d'env
```

## 🗺️ État & feuille de route

Le jeu est jouable de bout en bout : vagues, draft de cartes, méta-progression,
8 boss, audio & musique 100 % procéduraux. Chantier en cours : **refonte des boss**
(animations + vraie dangerosité), l'Hydre en tête, via un pipeline 3D (art concept
projeté sur géométrie animée — voir `da-3d/`).

- ✅ Boucle de jeu, flotte au choix, graze/combo, améliorations, Chantier Naval.
- ✅ Ennemis & boss pilotés par données, loot, modules d'armes, draft de cartes.
- ✅ Perf en profondeur (pools, sprites pré-rendus, qualité adaptative).
- 🚧 Overhaul des boss (Hydre 3D d'abord), équilibrage, polish final.

**L'historique complet** (tous les jalons M0→M8 et les phases PHASE X, détaillés)
est dans [`docs/HISTORIQUE.md`](docs/HISTORIQUE.md).

## 💡 Parking lot

- Skins de vaisseaux débloquables, daily challenge, mode zen.
- Trail/afterimage du vaisseau, plus de modèles d'ennemis/boss.
- Déclinaisons mobiles (PWA / Capacitor) : tout est déjà procédural.
- **La NUÉE** (les boids qui se regroupent) — « le concept de nuée est cool,
  on pourrait en faire un vaisseau spécial » (note joueur X22, pour plus tard).


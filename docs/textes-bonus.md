# X8a — TOUS LES TEXTES RÉÉCRITS (v0.17.0)

Relecture game designer : ancien → nouveau, par fichier. Règles appliquées :
phrase simple QUOI + QUAND, unités partout (secondes, %, tirs), zéro jargon
(kill → ennemi détruit ; graze/frôlement → « passer très près d'un tir ennemi
sans être touché »), mot-clé coloré pour les mécaniques récurrentes, et
« effet actuel → effet au niveau suivant » pour les cartes à piles.

## CARTES (`src/cards.js`)

| Carte | Ancien | Nouveau |
|---|---|---|
| GÉOMÉTRIE SACRÉE (hex) | Zone de graze ×1,4 — chaque frôlement rapporte +1 ✦ | Ta zone de proximité s'élargit (×1,4) : chaque tir ennemi qui passe tout près rapporte 1 ✦ de plus. |
| DÉTONATEUR (spi) | Chaque kill détonne : explosion locale (30 %) | Quand tu détruis un ennemi, il explose et blesse ceux autour (30 % de tes dégâts). |
| ÉCHO (hex) | Chaque kill envoie un tir fantôme vers la menace proche | Chaque ennemi détruit envoie un tir fantôme vers l'ennemi le plus proche. |
| ORBITALES (hex) | +1 orbe en orbite qui broie au contact (AURÉOLE : lames) | +1 orbe tourne autour de toi et broie ce qu'il touche. Avec MIROIR PERMANENT, ils deviennent des lames. |
| SILLAGE (car) | Aura de coque : ce qui la frôle brûle (1 dég. / 0,3 s) | Ce qui touche ta coque brûle : 1 dégât toutes les 0,3 s. |
| VAMPIRE (cer) | Tous les 30 kills : +1 vie — au plus UNE fois par vague | Tous les 30 ennemis détruits : +1 vie — au plus une fois par vague. |
| FRÉNÉSIE (tri) ⚠ piles | Cadence +8 % — chaque coup encaissé coûte un cran | Cadence : +8 % de tirs par seconde. Mais chaque coup encaissé te fait redescendre d'un cran. — ligne « Cadence : +8 % → +16 % » |
| CONTRE-TEMPS (car) | Chaque 6ᵉ frôlement : onde de choc autour de la coque | Chaque 6ᵉ tir ennemi qui passe tout près de toi déclenche une onde de choc autour de ta coque. |
| CHANCEUX (hex) | Jauge de loot ×1,25 — les ✦ des boss sont doublés | Tu trouves 25 % de bonus en plus — et les boss lâchent le double d'éclats ✦. |
| GLAS (tri) | Dégâts ×1,4 — mais −1 bouclier max | Tes tirs font 40 % de dégâts en plus — mais ton maximum de boucliers baisse de 1. |
| MIROIR PERMANENT (cer) | L'aura miroir ne s'éteint plus jamais | L'aura qui renvoie les tirs ennemis ne s'éteint plus jamais. |
| CANON DE VERRE (tri) | Dégâts ×1,9 — un coup = une vie : bouclier mort, graze ×0,7 | Tes tirs font 90 % de dégâts en plus. Fragile : plus de bouclier, et la proximité rapporte 30 % de moins. |
| DOUBLE CRISTAL (hex) | Cristallisation en 2 ramassages au lieu de 3 | Un module devient permanent en 2 ramassages au lieu de 3. |
| ÉPINE (cer) | Chaque coup encaissé : explosion autour de la coque | Chaque coup encaissé fait exploser ta coque : les ennemis autour prennent 4 dégâts. |
| SURCHARGE (spi) | Tous les 36 tirs : éclair sur l'ennemi le plus proche | Tous les 36 tirs : un éclair frappe l'ennemi le plus proche (5 dégâts). |
| COUP CRITIQUE (tri) ⚠ piles | +6 % par pile qu'un tir frappe ×2 — le chiffre JAUNE qui CLAQUE | Chaque pile : +6 % de chance que tes tirs soient CRITIQUES (dégâts ×2, le chiffre jaune qui claque). — ligne « Chance critique : +6 % → +12 % » |
| ŒIL DU PRÉDATEUR (tri) | +8 % de chance critique — et vos critiques HERRVENT : ×2,5 | Chance CRITIQUE +8 % — et tes critiques font ×2,5 dégâts au lieu de ×2. |
| ACHARNEMENT (tri) | +6 % de dégâts par seconde À TIRER (max +30 %) — un coup reçu, tout retombe | Tu tires sans t'arrêter : +6 % de dégâts par seconde (max +30 %). Un coup reçu, tout retombe. |
| BARRIÈRE (cer) | Chaque vague commence avec +1 bouclier TEMPORAIRE (l'excédent d'hier tombe) | Chaque vague commence avec 1 bouclier de plus — temporaire : l'excédent de la vague d'avant tombe. |
| RIPOSTE (cer) | Un tir ennemi FRÔLÉ a 25 % de chance de repartir chez nous | Un tir ennemi qui passe tout près de toi a 25 % de chance de repartir vers son lanceur. |
| CHAMP DE GRAVITÉ (car) | Zone de 90 px autour du vaisseau : ennemis −25 %, tirs ennemis −35 % | Autour de toi (90 px) : les ennemis ralentissent de 25 % et leurs tirs de 35 %. |
| STASE (car) | Tous les 12 kills : FIGE 1,5 s les ennemis à moins de 200 px | Tous les 12 ennemis détruits : ceux autour de toi (200 px) sont figés 1,5 s. |
| QUADRILLAGE (car) | Les ennemis RALENTIS ou FIGÉS croquent +20 % de dégâts | Les ennemis ralentis ou figés reçoivent 20 % de dégâts en plus. |
| RÉACTION (spi) | Un ennemi tué EXPLOSE avec 15 % de chance (1 dégât, zone 60 px) — ça ENCHAÎNE | Un ennemi détruit a 15 % de chance d'exploser à son tour (zone 60 px, 1 dégât) — ça peut enchaîner. |
| ESSAIM (spi) | Tous les 20 tirs : une PETITE spirale tête chercheuse | Tous les 20 tirs : une petite spirale part à la poursuite des ennemis. |
| ENTROPIE (spi) | Chaque explosion du joueur laisse un VORTEX (1,5 s) qui aspire les ennemis | Chaque EXPLOSION laisse un vortex qui aspire les ennemis pendant 1,5 s. |
| POINTE (tri) ⚠ piles | +15 % de dégâts par pile — l'acier affûté claque plus fort | Chaque pile : +15 % de dégâts pour tous tes tirs. L'acier affûté claque plus fort. — ligne « Dégâts : +15 % → +30 % » |
| TRAQUE (tri) ⚠ piles | +15 % de dégâts par pile sur les ÉLITES (affixes) — le sang-froid paie | Chaque pile : +15 % de dégâts sur les ÉLITES (les ennemis à affixes). Le sang-froid paie. — ligne « Dégâts (élites) : +15 % → +30 % » |
| HÉMORRAGIE (tri) | Vos tirs font SAIGNER : 1 dég./s pendant 2 s — le tir suivant rafraîchit | Tes tirs font SAIGNER : l'ennemi perd 1 dégât par seconde pendant 2 s. Chaque nouveau tir rafraîchit. |
| EXÉCUTION (tri) | Sous 15 % de PV, l'ennemi meurt AU CONTACT d'un tir (pas les boss) | Un ennemi sous 15 % de sa vie meurt au simple contact d'un tir — pas les boss. |
| COQUILLE (cer) | Chaque BOSS vaincu rend +1 bouclier (par pile) — la coque se souvient | Chaque BOSS vaincu te rend 1 bouclier — et chaque pile en rend un de plus. |
| RESSAC (cer) | Les orbes d'ORBITALES tournent 20 % plus vite — sans orbe, carte muette | Les orbes d'ORBITALES tournent 20 % plus vite par pile. Sans orbe, cette carte ne fait rien. |
| RECUL (cer) | Vos tirs REPOUSSENT les ennemis touchés (+4 px par pile) — la ligne respire | Tes tirs repoussent les ennemis de 4 px par pile — la ligne ennemie respire. |
| CONTRE-ONDE (cer) | Perdre un bouclier lance une ONDE autour de la coque (une de plus par pile) | Chaque bouclier perdu lance une onde autour de ta coque — une onde de plus par pile. |
| FRAGMENTS (car) ⚠ piles | +15 % de RAYON par pile à vos explosions — la zone déborde | Chaque pile : +15 % de rayon à tes EXPLOSIONS. La zone déborde. — ligne « Rayon des explosions : +15 % → +30 % » |
| POUDRE (car) ⚠ piles | +10 % de dégâts par pile à vos explosions — la poudrière charge | Chaque pile : +10 % de dégâts à tes EXPLOSIONS. La poudrière charge. — ligne « Dégâts des explosions : +10 % → +20 % » |
| ÉCLATS (car) | 1 tir sur 6 EXPLOSE près de sa cible (zone 55 px, 2 dégâts) | 1 tir sur 6 explose près de sa cible : zone 55 px, 2 dégâts. |
| MINES (car) | Chaque 2ᵉ ennemi tué laisse une MINE (fuse 3 s) — anneau de tirs à l'explosion | Chaque 2ᵉ ennemi détruit laisse une mine : elle explose au bout de 3 s en crachant un anneau de tirs. |
| FUSION (car) | Chaque 5ᵉ explosion devient une FUSION : zone ×1,6, dégâts +30 % | Chaque 5ᵉ EXPLOSION devient une fusion : zone ×1,6 et dégâts +30 %. |
| CÂBLAGE (hex) ⚠ piles | Drones : cadence +15 % par pile — la ruche s'emballe | Chaque pile : tes DRONES tirent 15 % plus vite. La ruche s'emballe. — ligne « Cadence des drones : +15 % → +30 % » |
| RELAIS (hex) ⚠ piles | Drones : dégâts +10 % par pile — le signal porte plus loin | Chaque pile : tes DRONES font 10 % de dégâts en plus. Le signal porte plus loin. — ligne « Dégâts des drones : +10 % → +20 % » |
| BALISE (hex) | Les drones visent l'ÉLITE la plus proche (sinon : la menace normale) | Tes DRONES visent en priorité l'ÉLITE la plus proche (sinon : l'ennemi normal). |
| ESSAIM (hex) | +1 DRONE en orbite — il tire sur la menace proche (le drone de RUCHE compte) | +1 DRONE en orbite qui tire sur les ennemis proches. Le drone de RUCHE compte. |
| OVERCLOCK (hex) | Drones ×1,5 en cadence ET en dégâts — la ruche hurte | Tes DRONES tirent 50 % plus vite ET font 50 % de dégâts en plus. La ruche hurle. |
| TOURBILLON (spi) | Chaque kill : 10 % de chance d'une CHAÎNE d'arcs (2 dégâts par maillon) | Chaque ennemi détruit : 10 % de chance qu'une CHAÎNE d'arcs frappe les ennemis voisins (2 dégâts par maillon). |
| ÉTINCELLE (spi) ⚠ piles | Les chaînes rebondissent +1 fois de plus par pile — le feu bégaye | Chaque pile : les chaînes d'arcs rebondissent sur 1 ennemi de plus. — ligne « Rebond de chaîne en plus : +1 → +2 » |
| VORTEX (spi) | Toutes les 10 s (÷ les piles) : un TROU NOIR aspire les ennemis 2 s devant le vaisseau | Toutes les 10 s — deux fois moins fréquent par pile : un trou noir aspire les ennemis 2 s devant ton vaisseau. |
| RÉSONANCE (spi) | Chaque carte SPIRALE de la run : +3 % de dégâts à TOUTES les sources | Chaque carte SPIRALE prise dans la run : +3 % de dégâts pour TOUTES tes sources. |

## DUOS (`src/cards.js`)

| Duo | Ancien | Nouveau |
|---|---|---|
| FRAGMENTATION (tri+spi) | Les coups CRITIQUES explosent (zone 50 px) | Tes tirs CRITIQUES explosent aussi (zone 50 px). |
| BASTION GELÉ (cer+car) | Bouclier PLEIN : le champ de gravité double de rayon | Bouclier plein : ton champ de gravité double de rayon. |
| SALVE PARFAITE (hex+tri) | Les tirs latéraux de TRIPLE font 100 % au lieu de 55 % | Les tirs de côté de TRIPLE font 100 % des dégâts au lieu de 55 %. |
| NUÉE D'ORBES (hex+spi) | Chaque orbe (ORBITALES) crache une petite spirale toutes les 2 s | Chaque orbe crache une petite spirale chaseuse toutes les 2 s. |
| TROU NOIR (car+spi) | STASE crée un VORTEX au centre de sa zone | TA STASE crée un trou noir au centre de sa zone quand elle se déclenche. |
| ÉCHO DÉFENSIF (cer+hex) | Chaque bouclier perdu crache un anneau de 12 tirs du joueur | Chaque bouclier perdu crache un anneau de 12 tirs autour de toi. |

## ÉVOLUTIONS (`src/cards.js`)

| Évolution | Ancien | Nouveau |
|---|---|---|
| SUPERNOVA | DÉTONATEUR ×2 — les détonations deviennent des supernovae | DÉTONATEUR ×2 : tes détonations deviennent des supernovae. |
| AURÉOLE | ORBITALES ×2 + MIROIR PERMANENT — les orbes deviennent des lames | ORBITALES ×2 + MIROIR PERMANENT : tes orbes deviennent des lames. |

## CAPSULES (`src/powerups.js` — table NOUVELLE `CAP_TEXT`, affichée 1,5 s au-dessus du vaisseau)

| Capsule | Texte (nouveau) |
|---|---|
| TRIPLE (niveaux) | TRIPLE : N tirs par salve — 20 s |
| RAPIDE (niveaux) | RAPIDE : tu tires X % plus vite — 20 s |
| PERCE (niveaux) | PERCE : le tir traverse N ennemis de plus — 20 s |
| MISSILE (niveaux) | MISSILE : un missile guidé tous les N tirs — 20 s |
| PRISME (niveaux) | PRISME : le tir rebondit N fois — 20 s |
| GEL (niveaux) | GEL : les ennemis touchés ralentissent de X % pendant 1,5 s — 20 s |
| BOUCLIER | BOUCLIER : il absorbe le prochain coup |
| BOMBE | BOMBE : tout explose autour de toi |
| +1 VIE | +1 VIE : un cœur de plus |
| MIROIR | MIROIR : tes tirs renvoient les tirs ennemis — 10 s |
| FANTÔME | FANTÔME : plus rien ne peut te toucher — 5 s |
| COFFRE | COFFRE : choisis ton module pour la run entière |

## MODULES (`src/modules.js`)

| Module | Ancien | Nouveau |
|---|---|---|
| TRIPLE | +1 tir en éventail par niveau | Chaque niveau : un tir de plus en éventail. Les tirs de côté font 55 % des dégâts. |
| RAPIDE | cadence ×1,2 par niveau | Chaque niveau : tes tirs partent plus vite — jusqu'au double au palier VII. |
| PERCE | +1 ennemi transpercé par niveau | Chaque niveau : le tir traverse un ennemi de plus — mais chaque ennemi traversé coûte 25 % de dégâts. |
| MISSILE | 1 missile guidé tous les N tirs | Un missile guidé fond sur une cible tous les N tirs — N diminue à chaque niveau (de 8 à 3). |
| PRISME | +1 ricochet par niveau | Chaque niveau : un ricochet de plus — mais chaque rebond ne vaut que 70 % du précédent. |
| GEL | un tir touché ralentit l'ennemi (1,5 s) | Les ennemis touchés ralentissent de 8 % par niveau pendant 1,5 s. |

## PORTES (`src/main.js` — table PORTES + porte PATRON)

| Porte | Ancien | Nouveau |
|---|---|---|
| PATRON | draft de 3 cartes de CE patron — DUOS possibles / « draft de 3 cartes · <style> » | trois cartes de ce patron — tu en choisis UNE (les DUOS peuvent sortir) |
| AMÉLIORATION | l'offre de 3 améliorations — choisis-en une | Trois améliorations permanentes — tu en choisis UNE. |
| MODULE | module d'arme au choix — posé CRISTALLISÉ niveau I | Un module d'arme au choix — gardé pour toute la run (niveau I). |
| ÉCLATS | +12 ✦ pour les relances | Douze éclats ✦ — ils paient les relances de draft. |
| SOIN | +1 vie — ou +1 bouclier si vies au max | Une vie de plus — ou un bouclier si tu es déjà plein. |
| DÉFI | +40 % d'ennemis et 1 RARE — récompense : draft ÉPIQUE/LÉGENDAIRE + 8 ✦ | +40 % d'ennemis et un ÉLITE de plus. Récompense : draft épique ou légendaire + 8 ✦. |
| BOUTIQUE | le comptoir de Charon — dépense tes ✦ en modules, cartes et vies | Le comptoir de Charon : change tes ✦ en modules, cartes et vies. |

## BOUTIQUE (`src/main.js` — SHOP_STOCK) + overlay MODULE (main.js)

| Article | Ancien | Nouveau |
|---|---|---|
| MODULE CRISTALLISÉ (boutique) | un module au choix — scellé niveau I pour la run | Un module au choix — gardé pour toute la run. |
| CARTE DE PATRON (boutique) | draft de 3 cartes dun patron — tu en prends UNE | Trois cartes d'un patron — tu en choisis UNE. |
| +1 VIE (boutique) | une vie de plus — ou +1 bouclier si tu es plein | Une vie de plus — ou un bouclier si tu es plein. |
| Ligne MODULE (draft/overlay) | <desc> — posé CRISTALLISÉ niveau I | <desc> — gardé pour toute la run (niveau I). |

## TRAITS DE VAISSEAU (`src/vaisseaux.js`)

| Vaisseau | Ancien | Nouveau |
|---|---|---|
| FLÈCHE | équilibrée — aucun défaut | Équilibré — ni force, ni faiblesse. |
| ORBE | +1 vie · cadence −10 % | Une vie de plus, mais tu tires 10 % moins vite. |
| BLOC | tirs +15 % dégâts · vitesse −15 % | Tes tirs font 15 % de dégâts en plus, mais tu vaques 15 % moins vite. |
| RUCHE | commence avec 1 drone | Tu commences la run avec un DRONE de combat. |
| VORTEX | tirs qui courbent · −1 vie | Tes tirs tournent vers les bords — mais tu as une vie de moins. |

## AMÉLIORATIONS (`src/upgrades.js`)

| Amélioration | Ancien | Nouveau |
|---|---|---|
| CADENCE | Cadence de tir +18 % | Tu tires 18 % plus vite. |
| PUISSANCE | Dégâts +25 % | Chaque tir fait 25 % de dégâts en plus. |
| PROPULSION | Vitesse +8 % | Tu bouges 8 % plus vite. |
| AIMANT | Attire les bonus lointains | Les capsules lointaines volent vers toi. |
| BOUCLIER | +1 bouclier (et +1 de cap) | +1 bouclier — et ton maximum de boucliers monte de 1. |
| VIE | +1 vie maintenant | Une vie immédiate. |
| RÉSONANCE | Zone de graze ×1,6 | Chaque tir ennemi qui passe tout près de toi rapporte 60 % de points en plus. |
| TRANCHEE | Les tirs de base percent +1 | Tes tirs de base traversent un ennemi de plus. |

## GLOSSAIRE (nouveau — bouton « ? » du draft et des panneaux, table `GLOSSAIRE`)

- **BOUCLIER** — Absorbe un coup sans te faire perdre de vie. Il se recharge aux portes, avec la capsule BOUCLIER et certaines cartes.
- **CRITIQUE** — Un tir qui fait le DOUBLE des dégâts — le chiffre jaune qui claque. Chance de base : 12 %.
- **CHAÎNE** — Un éclair qui saute d'ennemi en ennemi : chaque maillon frappe le suivant.
- **EXPLOSION** — Une attaque de ZONE : tout ce qui est proche prend des dégâts, pas seulement la cible visée.
- **SAIGNEMENT** — L'ennemi continue de perdre de la vie après être touché (ici : 1 dégât par seconde, pendant 2 s).
- **DRONE** — Un petit allié qui tourne autour de toi et tire tout seul sur les ennemis proches.
- **ARMURE** — Réduit chaque coup reçu — au moins 20 % des dégâts passent quand même. Les gros ennemis en portent.
- **PILE** — Reprendre la même carte plusieurs fois : ses effets s'additionnent jusqu'à son maximum.
- **CRISTALLISER** — Rendre un module PERMANENT pour toute la run (3 ramassages — 2 avec DOUBLE CRISTAL).
- **PROXIMITÉ** — Passer très près d'un tir ennemi sans être touché : ça rapporte des points et entretient le combo.
- **✦ ÉCLATS** — La monnaie de la run : elle paie les relances de draft et s'achète en boutique.
## X14c2 — FUSIONS & RENOMMAGES (v0.23.2)

Relecture de l'audit X14b (§ 3) : le jeu devient PLUS SIMPLE À COMPRENDRE —
même puissance. Aucune carte ne disparaît sans laisser sa trace : la TABLE DE
MIGRATION (`CARD_MIGRATION`, cards.js) fait passer les vieilles sauvegardes
au CODEX sur la carte qui remplace l'ancienne.

### Cartes FUSIONNÉES (une carte de moins à connaître)

| Carte | Avant | Après |
|---|---|---|
| COUP CRITIQUE (tri) | COUP CRITIQUE (+6 %/pile, rare ×3) + ŒIL DU PRÉDATEUR (+8 %, critiques ×2,5) | **UNE carte COUP CRITIQUE** (commune, ×4 piles) : les piles 1-3 donnent +6 % de chance critique chacune ; la 4ᵉ — PALIER RARE : +8 % de plus et les critiques montent à ×2,5. |
| DÉTONATEUR (spi) | DÉTONATEUR (30 % / 85 px / 3, rare ×3) + RÉACTION (15 % / 60 px / 1, épique ×2) | **UNE carte DÉTONATEUR** (rare, ×3) : la 1ʳᵉ pile — le palier bas de l'ancienne RÉACTION : 15 % de chance, zone 60 px, 1 dégât ; chaque pile ajoutée monte à 30 % / 85 px / 3 dégâts. SUPERNOVA élargit toujours. |
| CANON DE VERRE (tri) | GLAS (×1,4, épique) + CANON DE VERRE (×1,9 et proximité −30 %, légendaire) | **UNE carte CANON DE VERRE** (légendaire, ×2 piles — la LIGNE de l'audit) : pile 1 = +40 % de dégâts ; pile 2 = +90 % au total et la proximité rapporte 30 % de moins. Le prix du verre (ARC ±20°) tient dès la pile 1. |

### Cartes & bonus RENOMMÉS (fini les homonymes)

| Avant | Après | Pourquoi |
|---|---|---|
| ESSAIM (carte spi, étoile filante) | **ÉTOILE CHASSERESSE** | il existait DEUX cartes « ESSAIM » sans rapport (§ 3.1) |
| ESSAIM (carte hex, +1 drone/salve) | **ALVÉOLE** | le vocabulaire ruche du PORTE-ESSAIM lui va mieux (§ 3.1) |
| duo FRAGMENTATION (tri+spi) | **ÉCLATS CRITIQUES** | loin de FRAGMENTS (rayon des explosions) — § 3.10 |
| carte EXÉCUTION (tri) | **GUILLOTINE** | elle Tue ; EXÉCUTION (+12 % dégâts sous 25 % PV) reste au TABLEAU (arbre) — § 3.11 |
| upgrade run RÉSONANCE | **PROXIMITÉ DORÉE** | son effet parle de proximité, pas de résonance (la carte légendaire RÉSONANCE garde son nom) — § 3.9 |
| héros LE MIROIR (atelier) | **LE RÉFLECTEUR** | finis les trois « MIROIR » (capsule / carte / héros) — § 3.8 |

### Compteurs invisibles → CHANCES (plus de compteur caché — § 3.14)

« Tous les N tirs/ennemis » attendait 20-40 s à la cadence basse du
TRAQUEUR/DÉMOLISSEUR — et le compteur ne se voit jamais. La CHANCE équivalente
par tir/kill (1 sur N ≈ 1/N) remplace le compteur, traduite dans la monnaie du
canon de chaque vaisseau :

| Carte | Avant | Après |
|---|---|---|
| SURCHARGE (spi) | tous les 36 tirs (12 missiles / 8 obus) | chaque tir a **3 %** de chance (8 % par missile / 13 % par obus) : l'éclair frappe l'ennemi le plus proche (5 dégâts) |
| ÉTOILE CHASSERESSE (spi) | tous les 20 tirs (6 missiles / 5 obus) | chaque tir a **5 %** de chance (17 % par missile / 20 % par obus) : une étoile filante pourchasse |
| CONTRE-TEMPS (car) | chaque 6ᵉ graze | chaque tir ennemi proche a **17 %** de chance : onde de choc autour de la coque |
| VAMPIRE (cer) | tous les 30 ennemis | chaque ennemi détruit a **3 %** de chance : +1 vie (au plus une fois par vague) |

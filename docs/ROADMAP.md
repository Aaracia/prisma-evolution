# GEO SWARM — Feuille de route game design (directeur : Claude, exécutant : Qwen)

Vision : un ROGUELITE « Space Invaders » où chaque run raconte un build. Inspirations : Hades (bénédictions de dieux = familles de couleur, portes à récompense visible, duo-boons, Chaleur), Path of Exile (ennemis à affixes, raretés Magique/Rare, armure vs gros coups), Vampire Survivors / Brotato (évolutions, snowball), Ikaruga / Geometry Wars (formes géométriques, lisibilité).
Règles d'or : (1) la difficulté est FIXE et apprenable, jamais adaptative ; (2) une COULEUR = une FAMILLE de bonus partout (capsule, carte, tirs, vaisseau) ; (3) une FORME = un comportement ennemi lisible ; (4) tout est télégraphié : difficile mais jamais injuste ; (5) data-driven, zéro allocation, « canvas run +0 ».

X1 (v0.10) Vie FIXE + équilibrage des bonus trop forts (rendements décroissants).
X2 (v0.11) MENACES : armure, boucliers frontaux, 7 nouveaux ennemis à formes combinées + mini-boss COLOSSE.
X3 (v0.12) ÉLITES À AFFIXES façon PoE (Magique / Rare / Champion), noms affichés.
X4 (v0.13) PATRONS GÉOMÉTRIQUES façon Hades : 5 familles forme+couleur, cartes par patron, DUOS, le vaisseau change de forme selon le build.
X5 (v0.14) CHEMINS : portes à récompense visible entre les vagues, boutique ✦, run en 3 secteurs + boss final = VICTOIRE.
X6 (v0.15) MÉTA : vaisseaux débloquables (formes et patron de départ), Pacte de Chaleur, codex.
X7 (v0.16) JUICE : critiques, chiffres de dégâts colorés, annonces, palettes de secteur.
X8a (v0.17) PLEIN ÉCRAN : panneaux MON BUILD / EFFETS ACTIFS (≥ 1000 px), textes compris de tous + glossaire.

## X9 — L'INFINI (v0.18) — décision du joueur : le jeu n'a PLUS DE FIN

Façon TAP TITANS 2, sans trahir le cœur Space Invaders (patrons, formes, cartes par run) :

- **Étages** : l'Architecte devient un boss-JALON (vagues 16, 32, 48…) ; le battre ne finit rien — bandeau « ÉTAGE n ATTEINT » + coffre doré, la run continue. Les secteurs bouclent (Ceinture → Ruche → Noyau → Architecte) avec une teinte plus intense à chaque étage. Plus d'écran VICTOIRE : le « record » devient un RECORD DE VAGUE.
- **Courbe infinie FIXE** : au-delà de la vague 16, PV des ennemis et des boss ×1,13 par vague (jamais adaptative).
- **Chronomètre de boss** : 45 s (Architecte : 75 s), barre sous la barre de vie. Temps échu → « TROP FAIBLE — ENTRAÎNE-TOI », vague de FARM en boucle (or ∝ PV max) jusqu'à « ⚔ AFFRONTER LE BOSS ». C'est au joueur de devenir plus fort.
- **ATELIER** : l'or ● achète des améliorations À NIVEAUX ILLIMITÉS (coût ×1,07) — CANON (+X dégâts/niveau, ×2 par palier de 25), CADENCE (+2 %/niveau, plafonnée), AILIERS (5 alliés qui tirent seuls, couleur d'un patron, dégâts propres). Achat EN JOUANT sur grand écran ; bouton ATELIER (pause) sur petit écran. Mode ×1/×10/MAX.
- **Grands nombres** : un seul formateur `fmt()` (999 → 1,2 K → M → Md → T → aa…) partout.
- **X9a (v0.18)** : tout le ci-dessus · **X9b** : le PRESTIGE (reliques) et l'arbre de compétences.
- **X9a-bis (v0.18.1)** : LE PILOTE AUTOMATIQUE (bench `aim` : dépense l'or — la moins chère en boucle —, retente le boss après farm, vole à la vitesse du vaisseau, vise l'ennemi le plus proche) + LA BOUCLE D'ENTRAÎNEMENT joueur (défi qui clignote après achat, conseil ATELIER, touche B) · la vague se termine TOUJOURS (descente forcée des muets postés en haut) · **BASTION** : son arc frontal encaisse 6 tirs puis se brise.
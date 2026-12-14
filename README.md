<h1 align="center">PRISMA EVOLUTION</h1>

<p align="center">
  <b>Shooter arcade néon-géométrique</b> — vertical, nerveux, 100 % procédural.<br>
  Dans l'esprit <i>Space Invaders</i>, en version moderne : vagues d'ennemis, flotte au choix,
  méta-progression et 8 boss.
</p>

<p align="center">
  <img src="docs/screens/menu.png" width="300" alt="Écran-titre Prisma Evolution">
  <img src="docs/screens/gameplay.png" width="300" alt="En jeu : vagues et combos">
</p>

---

## 🎮 Le jeu

Tu pilotes un vaisseau en bas de l'écran ; les ennemis dévalent du haut par vagues.
L'objectif : **enchaîner les kills, scorer, et survivre aux boss**. Tout est dessiné
en géométrie néon sur canvas — pas de moteur, pas d'images de fond : les formes, les
sons et la musique sont **générés à la volée**.

- **Mode vertical (portrait 3:4)** — pensé pour la verticale, mobile compris.
- **Deux façons de mourir** : un ennemi qui atteint le bas coûte une **vie** (3, 5 max) ; les tirs ennemis entament une **barre de PV** (en bas à gauche) — vidée, elle coûte une vie puis se refait. Rester hors du feu la régénère lentement.
- Redémarrage instantané, **record** sauvé en local.
- Frôler les balles (*graze*) et enchaîner les kills (*combo ×8*) font exploser le score.
- Un **boss tous les 5 vagues** (8 boss au total), chacun avec sa danse de balles.

<p align="center">
  <img src="docs/screens/bosses.png" width="760" alt="Quelques boss : Chimère, Tisserand, Éclipse">
  <br><sub>Quelques boss — la Chimère, le Tisserand, l'Éclipse.</sub>
</p>

---

## 🚀 Installer & jouer

**Prérequis :** Python 3. C'est tout — le jeu est en **JavaScript vanilla**, aucun build.

```bash
git clone https://github.com/Aaracia/prisma-evolution.git
cd prisma-evolution
python3 server.py            # (ou : npm start)
```

Puis ouvre **http://localhost:8080** dans ton navigateur.
Sur le réseau local (téléphone, tablette) : `http://<ip-de-ta-machine>:8080`.

> Le serveur sert les fichiers avec un cache désactivé (dev) et enregistre des
> statistiques de parties anonymes dans `data/stats.db` (créée au lancement,
> rien ne sort du réseau local). Un simple `python3 -m http.server` fonctionne
> aussi si tu ne veux pas les stats.

---

## 🕹️ Comment jouer

| Action | Clavier | Souris / tactile |
|---|---|---|
| Choisir son vaisseau (menu) | `←` `→` | clic sur la carte |
| Se déplacer | `←→↑↓` ou `ZQSD` / `WASD` | le vaisseau suit le curseur / le doigt |
| Tirer | `Espace` (maintenu) | **clic gauche maintenu** |
| Capacité propre du vaisseau | — | **geste du clic gauche** (appui · maintien · relâché) |
| Compétences | `1` `2` `3` `4` | boutons du panneau |
| Ultime (jauge pleine) | `E` ou **double-clic** | bouton rond en bas à droite |
| Pause | `Entrée` | **clic droit** |
| Son on/off | `M` | bouton ♫ |
| Démarrer / rejouer | `Espace` | bouton **JOUER** |

---

## 🚢 Les vaisseaux

Trois coques, **une mécanique signature chacune** — jamais deux fois la même force :

| Vaisseau | Signature | Faiblesse |
|---|---|---|
| **L'ÉCLAIR** | rapide + hitbox fine : **presque intouchable** | dégâts normaux, vagues plus longues |
| **L'ORBITEUR** | 2 satellites qui **dévorent les tirs ennemis** | boss lents à tomber |
| **LE BRASEUR** | **×2 dégâts à courte portée** | lourd et grosse cible : il doit plonger dans le danger |

---

## ✨ Ce qui fait le sel

- **Graze & combo** — frôler les balles rapporte, enchaîner les kills multiplie le score (×8).
- **Améliorations entre les vagues** — un draft de bonus cumulables en profondeur.
- **Chantier Naval** — méta-progression persistante entre les parties.
- **Draft de cartes & build** — compose ton style au fil de la run.
- **8 boss** à patterns distincts, avec cœurs fragiles et phases.
- **Audio & musique 100 % procéduraux** (WebAudio — y compris des guitares synthétisées).
- **Perf soignée** — pools recyclés, sprites pré-rendus, qualité adaptative.

---

## 🐉 En chantier : les boss en vraie 3D

Les boss passent à un rendu **3D pré-calculé** : des concepts d'art détaillés sont
*projetés* sur de la géométrie 3D animée, pour un détail « cinéma » tout en gardant
l'animation. L'**Hydre** ouvre le bal.

<p align="center">
  <img src="docs/screens/hydre-3d.png" width="280" alt="L'Hydre, refonte 3D (travail en cours)">
  <br><sub>L'Hydre nécrotique — refonte 3D en cours.</sub>
</p>

---

## 🧱 Structure du projet

```
index.html · style.css        → page & habillage du jeu
src/                          → le cœur (JS vanilla, piloté par données)
   main.js  boss.js  enemies.js  ships.js  cards.js  audio.js  music-gtr.js …
assets/                       → sprites des vaisseaux & boss (chargés au runtime)
server.py                     → petit serveur local (+ stats de parties)
tools/                        → bancs de perf & d'équilibrage (Node + puppeteer)
da-3d/src/                    → pipeline de rendu 3D des boss (Blender)
da-revue/concept-hydre-3d/    → concepts d'art des boss
docs/                         → notes, écrans, et HISTORIQUE complet
```

---

## 🗺️ État & historique

Le jeu est **jouable de bout en bout**. Chantier en cours : la refonte 3D des boss,
l'équilibrage et le polish final.

L'historique de développement complet (tous les jalons et phases, détaillés) est
dans **[`docs/HISTORIQUE.md`](docs/HISTORIQUE.md)**.

---

## ⚙️ Technique

Canvas 2D + JavaScript **vanilla**, sans moteur ni dépendance au runtime. Tout le
rendu, l'audio et la musique sont procéduraux. Le dépôt n'embarque que le jeu, ses
`assets/` runtime, les scripts 3D et les concepts — les binaires régénérables
(rendus, `.blend`, exports audio) sont exclus.

<p align="center"><sub>Fait avec ❤️ — un projet de jeu maison.</sub></p>

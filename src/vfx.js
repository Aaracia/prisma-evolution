// ——— VFX1 : LE KIT D'EFFETS PARTAGÉ (petit gestionnaire réutilisable) ———————
// Écrit pour le Monolithe (boss.js — MONO3) mais RÉUTILISABLE par tous :
// `vfxPlay(nom, x, y, opts)` joue UNE planche UNE FOIS (les images réparties
// sur `dur`), `vfxUpdate(dt)` et `vfxDraw(ctx)` sont appelés par le BOSS
// (update/draw de boss.js — coordonnées MONDE, voir le rapport vfx1.md).
//
// · REPLI : rien n'est dessiné tant qu'une image n'est pas chargée —
//   vfxPlay ne fait RIEN, vfxReady/vfxImg/vfxTint renvoient faux/null et le
//   code actuel EN FORMES du boss reste le repli (aucun écran sans boss).
// · POOL FIXE de 48 effets ALLOUÉ ICI — AUCUNE allocation par image (l'école
//   « canvas run +0 ») : vfxPlay recycle la première place libre (curseur),
//   pool plein → la place du curseur EST recyclée.
// · Teinte CUITTE UNE FOIS par (image, couleur) : un canvas teinté
//   (source-in + couleur, PUIS l'image en 'lighter' par-dessus pour GARDER le
//   détail) — JAMAIS de filtre par image. Les planches sont NEUTRES : c'est
//   l'APPELANT qui teinte à l'exécution PAR ÈRE (Monolithe : néon
//   violet/magenta · holo cyan · métal/réel la couleur de son ère).
// · Planches HORIZONTALES : l'image n vit à x = n × largeur de cellule.
// · `additive` → 'lighter' (énergie) ; la fumée reste en 'source-over'.

const VFX_N = 48; // le pool FIXE — zéro allocation jamais

// nom → { src, n (cellules), cw/ch (taille de cellule), px/py (PIVOT en px) }
const VFX_SHEET = {
  // ——— assets/fx/kit (partagés) ——————————————————————————————————————————
  'impact-burst':     { src: 'assets/fx/kit/impact-burst.png',     n: 6, cw: 128, ch: 128, px: 64,  py: 64 },
  'spark-sheet':      { src: 'assets/fx/kit/spark-sheet.png',      n: 6, cw: 32,  ch: 32,  px: 16,  py: 16 },
  'charge-glow':      { src: 'assets/fx/kit/charge-glow.png',      n: 6, cw: 96,  ch: 96,  px: 48,  py: 48 },
  'muzzle-flash':     { src: 'assets/fx/kit/muzzle-flash.png',     n: 4, cw: 96,  ch: 96,  px: 48,  py: 48 },
  'shockwave-ring':   { src: 'assets/fx/kit/shockwave-ring.png',   n: 5, cw: 256, ch: 256, px: 128, py: 128 }, // anneau ELLIPTIQUE
  'energy-trail-cap': { src: 'assets/fx/kit/energy-trail-cap.png', n: 1, cw: 64,  ch: 64,  px: 32,  py: 20 },
  'smoke-puff':       { src: 'assets/fx/kit/smoke-puff.png',       n: 5, cw: 64,  ch: 64,  px: 32,  py: 32 },  // PAS additive
  'rune-ignite':      { src: 'assets/fx/kit/rune-ignite.png',      n: 6, cw: 48,  ch: 48,  px: 24,  py: 24 },
  // ——— assets/boss/monolith ——————————————————————————————————————————————
  'rune-ignite-mur':  { src: 'assets/boss/monolith/rune-ignite-mur.png',  n: 6, cw: 64,  ch: 64,  px: 32,  py: 32 },
  'boulon-rune':      { src: 'assets/boss/monolith/boulon-rune.png',      n: 1, cw: 64,  ch: 96,  px: 32,  py: 10 },  // pivot TÊTE — descend (CHI7 : la nouvelle image fait 64 × 96)
  'oeil-etats':       { src: 'assets/boss/monolith/oeil-etats.png',       n: 2, cw: 128, ch: 128, px: 64,  py: 64 },  // 0 fermé · 1 ouvert
  'oeil-iris-charge': { src: 'assets/boss/monolith/oeil-iris-charge.png', n: 6, cw: 128, ch: 128, px: 64,  py: 64 },
  'laser-core-beam':  { src: 'assets/boss/monolith/laser-core-beam.png',  n: 1, cw: 64,  ch: 512, px: 32,  py: 0 },   // TUILABLE vertical
  'laser-impact':     { src: 'assets/boss/monolith/laser-impact.png',     n: 1, cw: 128, ch: 128, px: 64,  py: 64 },
  'mur-smear':        { src: 'assets/boss/monolith/mur-smear.png',        n: 2, cw: 512, ch: 256, px: 0,   py: 0 },   // OVERLAY à ÉTIRER (image 1)
  'poussiere-impact': { src: 'assets/boss/monolith/poussiere-impact.png', n: 6, cw: 256, ch: 64,  px: 128, py: 64 },  // pivot BAS-centre — fumée
  // ——— assets/boss/chimere (lot 19 — CHI7) ——————————————————————————————
  // Tous ADDITIFS ('lighter') SAUF poison-pool et fire-pool. Les images sont
  // déjà en place ; frames en BANDE HORIZONTALE (l'image n vit à x = n ×
  // largeur de cellule).
  'fire-cone':        { src: 'assets/boss/chimere/fire-cone.png',        n: 6, cw: 256, ch: 256, px: 128, py: 0 },   // APEX = la gueule ; le cône jaillit vers LE BAS dans l'image — frame 6 = retombée
  'poison-glob':      { src: 'assets/boss/chimere/poison-glob.png',      n: 1, cw: 48,  ch: 48,  px: 24,  py: 24 },   // traînée vers LE HAUT dans l'image
  'poison-pool':      { src: 'assets/boss/chimere/poison-pool.png',      n: 6, cw: 128, ch: 128, px: 64,  py: 64 },   // PAS additive — en BOUCLE
  'fire-pool':        { src: 'assets/boss/chimere/fire-pool.png',        n: 6, cw: 128, ch: 128, px: 64,  py: 64 },   // PAS additive — en BOUCLE (CHI12 : les flaques du Lion)
  'lightning-amorce': { src: 'assets/boss/chimere/lightning-amorce.png', n: 1, cw: 64,  ch: 256, px: 32,  py: 0 },    // haut = la gueule — À ÉTIRER sur la visée
  'core-overlay':     { src: 'assets/boss/chimere/core-overlay.png',     n: 6, cw: 120, ch: 120, px: 60,  py: 60 },   // en BOUCLE — remplace l'overlay rouge du CŒUR P3
  // ——— assets/boss/prisme (lot 21 — PRI2) ————————————————————————————————
  // TOUTES ADDITIVES ('lighter'). Les images sont déjà en place ; frames en
  // BANDE HORIZONTALE (l'image n vit à x = n × largeur de cellule).
  'laser-charge-sheet': { src: 'assets/boss/prisme/laser-charge-sheet.png', n: 8, cw: 128, ch: 128, px: 64, py: 64 }, // convergence → saturation — frame = progression de la charge
  'beam-split-node':    { src: 'assets/boss/prisme/beam-split-node.png',    n: 4, cw: 96,  ch: 96,  px: 48, py: 48 }, // pulsation — EN BOUCLE (~12 images/s)
  'shard-projectile':   { src: 'assets/boss/prisme/shard-projectile.png',   n: 1, cw: 32,  ch: 48,  px: 16, py: 40 }, // pointe vers LE BAS dans l'image — traînée au-dessus
  'facette-highlight':  { src: 'assets/boss/prisme/facette-highlight.png',  n: 4, cw: 96,  ch: 96,  px: 48, py: 48 }, // la facette qui s'illumine — frames 0 → 3 sur le télégraphe
  'core-hexagonal':     { src: 'assets/boss/prisme/core-hexagonal.png',     n: 6, cw: 96,  ch: 96,  px: 48, py: 48 }, // EN BOUCLE (~10 images/s) — pic frame 4
  // ——— assets/boss/eclipse (lot 22 — ECL5) ————————————————————————————————
  // TOUTES ADDITIVES ('lighter'). Les images sont déjà en place ; frames en
  // BANDE HORIZONTALE (l'image n vit à x = n × largeur de cellule).
  'solar-flare':        { src: 'assets/boss/eclipse/solar-flare.png',       n: 6, cw: 128, ch: 128, px: 64, py: 64 }, // EN BOUCLE (~12 images/s) — pic frame 4 ; ÉRUPTION : annonce + onde
  'shadow-orb':         { src: 'assets/boss/eclipse/shadow-orb.png',        n: 1, cw: 48,  ch: 48,  px: 24, py: 24 }, // l'orbe d'OMBRE elle-même (la traînée reste dessinée)
  'eclipse-core':       { src: 'assets/boss/eclipse/eclipse-core.png',      n: 6, cw: 96,  ch: 96,  px: 48, py: 48 }, // EN BOUCLE (~10 images/s) — couronne + centre sombre (LA RÈGLE, cœur exposé)
  'sun-moon-core':      { src: 'assets/boss/eclipse/sun-moon-core.png',     n: 4, cw: 96,  ch: 96,  px: 48, py: 48 }, // frames 0-1 SOLEIL · 2-3 LUNE — DEUX ÉTATS (pas une boucle : alterner selon l'état)
  // ——— assets/boss/hydre (lot 23 — HYD5) ————————————————————————————————
  // TOUTES ADDITIVES ('lighter'). Les images sont déjà en place ; frames en
  // BANDE HORIZONTALE (l'image n vit à x = n × largeur de cellule).
  'toxic-breath':       { src: 'assets/boss/hydre/toxic-breath.png',       n: 6, cw: 256, ch: 256, px: 128, py: 0 },   // APEX = la gueule ; le souffle jaillit vers LE BAS dans l'image — MÊME contrat que fire-cone
  'bite-smear':         { src: 'assets/boss/hydre/bite-smear.png',         n: 6, cw: 128, ch: 128, px: 64, py: 64 },   // la mâchoire en SMEAR — pic frame 4 (l'arc pointe vers LE BAS dans l'image)
  'hydra-core':         { src: 'assets/boss/hydre/hydra-core.png',         n: 6, cw: 96,  ch: 96,  px: 48, py: 48 },   // EN BOUCLE (~10 images/s) — pic frame 4 (cœur exposé, LA RÈGLE)
  // ——— assets/boss/hydre3d (lot H3D1 — le CŒUR À NU EN 3D PRÉ-RENDUE) —————————
  // Bandes horizontales de 12 cellules de 512 × 512 ; PIVOT = bodyCenter
  // (anchors.json : [256, 253.8] — cœur en [256, 268.1]). Dessinés par
  // boss.js SEULEMENT sous le drapeau `hyd3d` (constante HYD3D).
  'hydre-coeur':        { src: 'assets/boss/hydre3d/hydre-coeur.png',      n: 12, cw: 512, ch: 512, px: 256, py: 253.8 }, // EN BOUCLE ~12 images/s — le corps ENTIER du rendu 3D
  'hydre-repos':        { src: 'assets/boss/hydre3d/hydre-repos.png',      n: 12, cw: 512, ch: 512, px: 256, py: 253.8 }, // H3D9 — LE REPOS PAR DÉFAUT sous `hyd3d` : EN BOUCLE ~12 images/s (la 3D EST en permanence)
  'hydre-cabrage':      { src: 'assets/boss/hydre3d/hydre-cabrage.png',    n: 12, cw: 512, ch: 512, px: 256, py: 253.8 }, // DÉCLARÉE — pas encore dessinée
  'hydre-crachat':      { src: 'assets/boss/hydre3d/hydre-crachat.png',    n: 8, cw: 512, ch: 512, px: 256, py: 253.8 }, // H3D6 — 8 cellules (4096 × 512) : ARMEMENT + TIR en PROGRESSION 0 → 7 — dessinée par boss.js sous `hyd3d`
  'hydre-mort':         { src: 'assets/boss/hydre3d/hydre-mort.png',       n: 24, cw: 512, ch: 512, px: 256, py: 253.8 }, // UNE FOIS (H3D5) — 12 images/s → 2 s : les cous s'affaissent, le cœur s'éteint ; lu par main.js sous `hyd3d`
  'hydre-souffle_arm':  { src: 'assets/boss/hydre3d/hydre-souffle_arm.png', n: 13, cw: 512, ch: 512, px: 256, py: 253.8 }, // H3D7 — ARMEMENT du GROS SOUFFLE — EN PROGRESSION UNE FOIS 0 → 12 (6656 × 512) ; mouth0 porte le cône
  'hydre-souffle_loop': { src: 'assets/boss/hydre3d/hydre-souffle_loop.png', n: 12, cw: 512, ch: 512, px: 256, py: 253.8 }, // H3D7 — LE SOUFFLE EN BOUCLE (~12 images/s) pendant le cône toxique
  'hydre-gaz':          { src: 'assets/boss/hydre3d/hydre-gaz.png',           n: 12, cw: 512, ch: 512, px: 256, py: 253.8 }, // H3D8 — ANNONCE du NUAGE DE GAZ (hydGazSt 1) — EN PROGRESSION UNE FOIS 0 → 11 (6144 × 512) ; dessinée par boss.js sous `hyd3d`
  // ——— assets/boss/hydre3d (lot H3D9 — LE REPOS PRIVÉ DE SES TÊTES) —————————
  // Le REPOS (`hydre-repos`, déclaré plus haut) EST DÉSORMAIS l'état 3D par
  // défaut sous `hyd3d` — EN BOUCLE ~12 images/s (la 3D en permanence). Les
  // SIX planches SANS* sont le REPOS privé d'une ou deux têtes (anchors.json
  // states.sansX — « sync : repos ») : DESSINÉES par boss.js sous `hyd3d`
  // PENDANT la MORSURE (H3D10 — le corps se prive des têtes qui mordent).
  // MÊME contrat : n 12, cellules 512 × 512, PIVOT = bodyCenter
  // [256, 253.8] — les socles des têtes vivent dans anchors.json (H3D9).
  'hydre-sansC':        { src: 'assets/boss/hydre3d/hydre-sansC.png',         n: 12, cw: 512, ch: 512, px: 256, py: 253.8 }, // REPOS sans la tête CENTRE (6144 × 512) — DÉCLARÉE, pas encore dessinée
  'hydre-sansL':        { src: 'assets/boss/hydre3d/hydre-sansL.png',         n: 12, cw: 512, ch: 512, px: 256, py: 253.8 }, // REPOS sans la tête GAUCHE — DÉCLARÉE, pas encore dessinée
  'hydre-sansR':        { src: 'assets/boss/hydre3d/hydre-sansR.png',         n: 12, cw: 512, ch: 512, px: 256, py: 253.8 }, // REPOS sans la tête DROITE — DÉCLARÉE, pas encore dessinée
  'hydre-sansLC':       { src: 'assets/boss/hydre3d/hydre-sansLC.png',        n: 12, cw: 512, ch: 512, px: 256, py: 253.8 }, // REPOS sans GAUCHE + CENTRE — DÉCLARÉE, pas encore dessinée
  'hydre-sansLR':       { src: 'assets/boss/hydre3d/hydre-sansLR.png',        n: 12, cw: 512, ch: 512, px: 256, py: 253.8 }, // REPOS sans GAUCHE + DROITE — DÉCLARÉE, pas encore dessinée
  'hydre-sansCR':       { src: 'assets/boss/hydre3d/hydre-sansCR.png',        n: 12, cw: 512, ch: 512, px: 256, py: 253.8 }, // REPOS sans CENTRE + DROITE — DÉCLARÉE, pas encore dessinée
  // ——— assets/boss/hydre3d (lot H3D10 — LA MORSURE EN 3D) ————————————————
  // CINQ planches de PLONGÉE (14080 × 1024 : DIX cellules de 1408 × 1024 — UNE
  // FOIS · H3D14 RE-RENDU : la tête ne sortait plus du cadre) : frames 0-1
  // VISÉE · 2-5 la plongée qui S'ALLONGE · 5-6 le CLAQUEMENT · 7-9 le RETOUR.
  // PIVOT = rootPivot [704, 154.5] (anchors.json
  // bite.* — LA RACINE du cou), PAS bodyCenter : la planche TOURNE autour de CE
  // pivot, posé sur le SOCLE de la tête (H3D9). CONVENTION : angle NÉGATIF →
  // la gueule vers la DROITE (+x) · POSITIF → vers la GAUCHE.
  'hydre-bitem60':       { src: 'assets/boss/hydre3d/hydre-bitem60.png',      n: 10, cw: 1408, ch: 1024, px: 704, py: 154.5 }, // MORSURE à −60° — la gueule vers la DROITE
  'hydre-bitem30':       { src: 'assets/boss/hydre3d/hydre-bitem30.png',      n: 10, cw: 1408, ch: 1024, px: 704, py: 154.5 }, // MORSURE à −30° — la gueule vers la DROITE
  'hydre-bitep00':       { src: 'assets/boss/hydre3d/hydre-bitep00.png',      n: 10, cw: 1408, ch: 1024, px: 704, py: 154.5 }, // MORSURE à 0° — la gueule vers LE BAS
  'hydre-bitep30':       { src: 'assets/boss/hydre3d/hydre-bitep30.png',      n: 10, cw: 1408, ch: 1024, px: 704, py: 154.5 }, // MORSURE à +30° — la gueule vers la GAUCHE
  'hydre-bitep60':       { src: 'assets/boss/hydre3d/hydre-bitep60.png',      n: 10, cw: 1408, ch: 1024, px: 704, py: 154.5 }, // MORSURE à +60° — la gueule vers la GAUCHE
  // ——— assets/boss/matriarcha (lot 24 — MAT2) ————————————————————————————————
  // Frames en BANDE HORIZONTALE. Les œufs ne sont PAS additifs (la coquille est
  // opaque) ; le halo du doré et LE CŒUR exposé luisent en 'lighter' (boss.js).
  'egg-normal':         { src: 'assets/boss/matriarcha/egg-normal.png',       n: 6, cw: 64,  ch: 96,  px: 32, py: 88 }, // pivot CENTRE-BAS — l'œuf EST posé au sol · NON additif, EN BOUCLE (~6 img/s)
  'egg-golden':         { src: 'assets/boss/matriarcha/egg-golden.png',       n: 6, cw: 64,  ch: 96,  px: 32, py: 88 }, // idem — + un 2ᵉ passage 'lighter' à α 0,35 pour le HALO (boss.js)
  'egg-hatch':          { src: 'assets/boss/matriarcha/egg-hatch.png',        n: 6, cw: 128, ch: 128, px: 64, py: 64 }, // UNE FOIS (pas de boucle) — pic frame 4 : L'ÉCLOSION
  'matriarcha-core':    { src: 'assets/boss/matriarcha/matriarcha-core.png',  n: 6, cw: 96,  ch: 96,  px: 48, py: 48 }, // ADDITIF — EN BOUCLE (~10 img/s) (cœur exposé, LA RÈGLE — école HYD5)
  // ——— assets/boss/tisserand (lot 25 — TIS2) ———————————————————————————————
  // Frames en BANDE HORIZONTALE. Les nœuds de soie (vert ET or) et LE CŒUR
  // exposé sont ADDITIFS ('lighter') ; la soie COUPÉE et la TOILE au sol sont
  // MATTES (non additives). Les images sont déjà en place.
  'silk-node':          { src: 'assets/boss/tisserand/silk-node.png',      n: 6, cw: 64,  ch: 64,  px: 32, py: 32 }, // ADDITIF — EN BOUCLE (~8 img/s) — pic frame 3 (le nœud VIT)
  'silk-node-gold':     { src: 'assets/boss/tisserand/silk-node-gold.png', n: 6, cw: 64,  ch: 64,  px: 32, py: 32 }, // ADDITIF — EN BOUCLE (~8 img/s) — les nœuds DORÉS du COCON
  'silk-node-cut':      { src: 'assets/boss/tisserand/silk-node-cut.png',  n: 1, cw: 64,  ch: 64,  px: 32, py: 32 }, // NON additif — UNE image : la soie est ROMPUE
  'web-pool':           { src: 'assets/boss/tisserand/web-pool.png',       n: 6, cw: 128, ch: 128, px: 64, py: 64 }, // NON additif — EN BOUCLE (~6 img/s) — la toile COLLANTE du FILET
  'tisserand-core':     { src: 'assets/boss/tisserand/tisserand-core.png', n: 6, cw: 96,  ch: 96,  px: 48, py: 48 }, // ADDITIF — EN BOUCLE (~10 img/s) — pic frame 4 (cœur exposé, LA RÈGLE — école HYD5/MAT2)
};

const VFX_IMG = {}; // nom → HTMLImage — chargé UNE FOIS au chargement du module
for (const k in VFX_SHEET) { const im = new Image(); im.src = VFX_SHEET[k].src; VFX_IMG[k] = im; }

const VFX_TINTS = new Map(); // 'nom|couleur' → canvas CUIT (une fois par couple)

/** nom → la HTMLImage (ou NULL si inconnue / PAS ENCORE chargée). */
export function vfxImg(nom) { const im = VFX_IMG[nom]; return im && im.complete && im.naturalWidth ? im : null; }
/** nom → true si sa planche est PRÊTE — le REPLI en formes du boss se licite dessus. */
export function vfxReady(nom) { return !!vfxImg(nom); }

/** LA VERSION TEINTÉE d'une planche — CUITTE UNE FOIS par (nom, couleur) :
 *  l'original, puis la couleur en 'source-in', puis L'ORIGINAL EN 'LIGHTER'
 *  par-dessus (le détail reste). `couleur` vide / image pas là → l'image brute. */
export function vfxTint(nom, couleur, mix = 1) { // MONO5 : `mix` — l'alpha du détail d'original (1 = la recette d'avant)
  const im = vfxImg(nom); if (!im || !couleur) return im;
  const key = nom + '|' + couleur + (mix !== 1 ? '|' + mix : ''); // la clé porte le MIX — un canvas cuit par couple
  let cv = VFX_TINTS.get(key); if (cv) return cv; // CUIT UNE FOIS — jamais de filtre par image
  const s = VFX_SHEET[nom];
  cv = document.createElement('canvas');
  cv.width = s.cw * s.n; cv.height = s.ch;
  const g = cv.getContext('2d');
  g.drawImage(im, 0, 0);                           // l'original…
  g.globalCompositeOperation = 'source-in';        // …TEINTÉ de la couleur…
  g.fillStyle = couleur; g.fillRect(0, 0, cv.width, cv.height);
  g.globalCompositeOperation = 'lighter';          // …PUIS le détail D'ORIGINAL par-dessus
  g.globalAlpha = mix;                             // MONO5 : < 1 — le détail ne blanchit PAS la teinte
  g.drawImage(im, 0, 0);
  VFX_TINTS.set(key, cv);
  return cv;
}

// ——— LE POOL FIXE (alloué ICI : aucune allocation par image) ———————————————
const VFX_POOL = [];
for (let i = 0; i < VFX_N; i++)
  VFX_POOL.push({ on: false, nom: '', t: 0, dur: 1, x: 0, y: 0, vx: 0, vy: 0, scale: 1, s0: 1, rot: 0, sqy: 1, tint: '', add: false, tm: 1 }); // MONO5 : `tm` — alpha du détail d'original au CUITAGE de la teinte (1 = recette historique)
let vfxI = 0; // curseur de recyclage — le pool PLEIN recycle la place suivante

/** JOUE UNE PLANCHE UNE FOIS (les images réparties sur `dur`). Options :
 *  · dur      — s (défaut 0,5) ;
 *  · scale    — l'échelle FINALE (+ s0 : croît de s0 → scale — une onde qui
 *               s'agrandit) ;
 *  · rot      — rad ; sqy : aplatit vertical (l'ELLIPSE au sol) ;
 *  · tint     — la couleur de l'ÈRE (cuite une fois — voir vfxTint) ;
 *  · tintMix  — MONO5 : 0→1, l'alpha du DÉTAIL D'ORIGINAL dessiné AU-DESSUS de
 *               la teinte au cuisson (1 = recette historique). Sur une planche
 *               BLANCHE, 1 la blanchit ; 0,35 la laisse VIOLETTE de l'ère
 *               (la traînée du Monolithe — « pas blanche ») ;
 *  · additive — 'lighter' (énergie) ; la fumée reste 'source-over' ;
 *  · vx/vy    — dérive px/s (le BOULON qui descend). Coordonnées MONDE. */
export function vfxPlay(nom, x, y, o = {}) {
  const s = VFX_SHEET[nom]; if (!s) return; // nom inconnu : rien
  const im = VFX_IMG[nom]; if (!im || !im.complete || !im.naturalWidth) return; // repli : le code en formes tient
  let e = null;
  for (let k = 0; k < VFX_N; k++) { vfxI = (vfxI + 1) % VFX_N; if (!VFX_POOL[vfxI].on) { e = VFX_POOL[vfxI]; break; } }
  if (!e) { vfxI = (vfxI + 1) % VFX_N; e = VFX_POOL[vfxI]; } // pool PLEIN : on RECYCLE (jamais d'allocation)
  e.on = true; e.nom = nom; e.t = 0;
  e.dur = Math.max(0.01, o.dur ?? 0.5);
  e.x = x; e.y = y; e.vx = o.vx ?? 0; e.vy = o.vy ?? 0;
  e.scale = o.scale ?? 1; e.s0 = o.s0 ?? e.scale; // s0 absent : PAS de croissance
  e.rot = o.rot ?? 0; e.sqy = o.sqy ?? 1;
  e.tint = o.tint || ''; e.add = !!o.additive;
  e.tm = o.tintMix ?? 1; // MONO5 — remis à NU par appel (le pool recycle tout)
}

/** FAIT AVANCER le kit (dt s) — appelé par le BOSS (Boss.update). */
export function vfxUpdate(dt) {
  for (let i = 0; i < VFX_N; i++) { const e = VFX_POOL[i];
    if (!e.on) continue;
    e.t += dt; e.x += e.vx * dt; e.y += e.vy * dt;
    if (e.t >= e.dur) e.on = false;
  }
}

/** DESSINE le kit en COORDONNÉES MONDE — appelé par le BOSS APRÈS son restore
 *  final (Boss.draw). Un effet éteint / une image pas chargée : RIEN. */
export function vfxDraw(ctx) {
  for (let i = 0; i < VFX_N; i++) { const e = VFX_POOL[i];
    if (!e.on) continue;
    const s = VFX_SHEET[e.nom];
    const src = e.tint ? vfxTint(e.nom, e.tint, e.tm) : VFX_IMG[e.nom];
    if (!src) continue; // l'image n'est pas là : le REPLI en formes tient
    const k = e.t / e.dur;                          // 0 → 1
    const f = Math.min(s.n - 1, (k * s.n) | 0);     // l'image n EST répartie sur dur
    const sc = e.s0 + (e.scale - e.s0) * k;         // croissance s0 → scale
    const a = 1 - k;                                // l'effet S'ÉTEINT en vivant
    ctx.save();
    ctx.globalCompositeOperation = e.add ? 'lighter' : 'source-over';
    ctx.globalAlpha = e.add ? a : Math.min(1, a / 0.35); // la fumée tient PLEINE puis fonce
    ctx.translate(e.x, e.y);
    if (e.rot) ctx.rotate(e.rot);
    if (sc !== 1 || e.sqy !== 1) ctx.scale(sc, sc * e.sqy);
    ctx.drawImage(src, f * s.cw, 0, s.cw, s.ch, -s.px, -s.py, s.cw, s.ch);
    ctx.restore();
  }
}
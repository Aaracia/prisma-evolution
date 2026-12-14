// X9b — LA RUN LONGUE EN DEUX RUNS : `?bench&wave=1&aim` SANS sauter de
// vagues — mais la run n'a PLUS DE FIN. Le banc mesure le MUR NATUREL (trois
// chronos de boss RATÉS de suite), puis déclenche LE SAUT QUANTIQUE
// (window.__doSaut — les ◆ sont dépensés de façon équilibrée) et LAISSELa
// run 2 courir : ELLE DOIT ALLER PLUS LOIN — c'est la promesse du prestige.
// Rapport : vague max PAR RUN, étages tombés, chronos ratés, or ● gagné et
// les niveaux d'ATELIER atteints — plus le détail par boss {vague, PV, TTK}.
// Usage : node tools/fullrun.cjs [timeout_s…]  → défaut 3600.
// X13d MODE MESURE : `node tools/fullrun.cjs measure` — TOUS les boss À 1 PV
// (`&measure`, setBossOneHp côté jeu), le pilote joue NORMAL (achat auto,
// compétences) jusqu'à la vague 120 ou 90 min. Journal PAR VAGUE : le
// DPS SOUTENU (dégâts TOTAUX ÷ secondes de COMBAT — les polls où des ennemis
// vivaient), l'OR ● et l'ATELIER. Sortie : docs/dps-ref.json ([{wave, dps}]) +
// le graphe texte. PREMIÈRE MESURE GAGNE : la courbe de la run 1 EST LA
// référence de calibrage (un saut ne fait que monter plus haut).
// ——— X16o : BANCS RAPIDES ——————————————————————————————————————————————
// · PAR DÉFAUT le jeu tourne en SIMULATION SEULE (`&norender` côté main.js :
//   aucune cuisson à l'image, boucle MessageChannel) — un banc ~×12 plus
//   rapide que SPEED=1. `RENDER=1` (ou `SPEED=n>1`) revient AU CHEMIN RENDU.
// · PARALLÈLE : `GS_SHIPS=fleche,ricochet` (ou GS_SHIP) court UNE PARTIE PAR
//   VAISSEAU via tools/pool.cjs (jusqu'à 4 navigateurs — `PAR=n`). Chaque
//   partie garde SON rapport ; l'affichage final suit l'ORDRE D'ENTRÉE.
// · LIMITE : le plafond PAR VAGUE du jeu (`&waveT=N`, défaut 300 s de JEU)
//   arrête une vague bloquée — la sonde `ws` porte sa n° (rapport : « ÉCHEC
//   (bloquée) »). `WAVE_T=N` le règle ici.
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { runPool, gotoReady } = require('./pool.cjs');

function findShell() {
  const root = path.join(os.homedir(), '.cache/puppeteer/chrome-headless-shell');
  for (const v of fs.readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('chrome-headless-shell introuvable (~/.cache/puppeteer)');
}

const MEASURE = process.argv[2] === 'measure'; // X13d : mode mesure du DPS soutenu
const DEF_T = MEASURE ? 5400 : 3600;           // X13d : la mesure vise 90 min
const MEASURE_WAVE = 120;                      // X13d : la mesure s'arrête à la vague 120
const TIMEOUT = Math.max(120, parseInt(process.argv[MEASURE ? 3 : 2] ?? String(DEF_T), 10) || DEF_T);
const SEC = TIMEOUT + 60; // le rapport de banc ne tire jamais avant la fin
// X16c : le vaisseau, la vague de départ, le banc SANS TIR et le MORTAL se
// passent en ENV — `GS_SHIP=demolisseur GS_WAVE=29 GS_NSHT=1 GS_MORTAL=1 node
// tools/fullrun.cjs 900`. Le défaut (FLÈCHE, vague 1, avec tir) ne bouge PAS.
// X14e : `SHIP=<id>` est l'alias COURT du brief — il prime sur GS_SHIP.
// X16o : `GS_SHIPS=a,b` (alias COURT : SHIP='a,b') court PLUSIEURS vaisseaux
// EN PARALLÈLE (pool) — un rapport PAR vaisseau, ordre d'affichage = entrée.
const GS_SHIP = (process.env.GS_SHIPS ?? process.env.SHIP ?? process.env.GS_SHIP ?? '')
  .split(',').map((s) => s.trim()).filter(Boolean);
const GS_WAVE = process.env.GS_WAVE ?? '1';
// X16j — SPEED : le banc ACCÉLÉRÉ (`SPEED=4 node tools/fullrun.cjs 75` ≈
// 300 s de jeu). Le budget réel du harness reste en secondes RÉELLES ; la
// vitesse n'affecte que la simulation par image (&speed côté jeu).
// X16o : SPEED>1 ou RENDER=1 ⇒ CHEMIN RENDU (l'ancien) ; SINON &norender.
const SPEED = Math.min(8, Math.max(1, parseInt(process.env.SPEED ?? '1', 10) || 1));
const NR = !process.env.RENDER && SPEED <= 1; // le défaut X16o : SIMULATION SEULE
const WAVE_T = parseInt(process.env.WAVE_T ?? '300', 10) || 300; // X16o : plafond PAR VAGUE (s de jeu)
const GS_NSHT = process.env.GS_NSHT ? '&nsht' : '';
const GS_MORTAL = process.env.GS_MORTAL ? '&mortal' : '';
const GS_IDLE = process.env.GS_IDLE ? '&idle' : ''; // X21 : LE PILOTE IMMOBILE (&idle)
const WAVE_MAX = 140;     // X9b : le MUR visé vit entre 70 et 90 — la course
                          // doit le franchir PUIS le redoubler après le saut.
const WAVE_STOP = MEASURE ? MEASURE_WAVE : WAVE_MAX; // X13d : la borne de la mesure

/** UNE PARTIE (un vaisseau) — tout le banc X9b/X13d pour ELLE. Le pool lui
 *  donne sa PROPRE page ; `log` préfixe ses lignes ; `ctx.errs` compte ses
 *  pageerror. Retourne DONNÉES + rapport : l'affichage final les rejoue dans
 *  l'ordre d'ENTRÉE des vaisseaux (stable, jamais l'ordre d'achèvement). */
async function playShip({ page, port, log, errs, navShip = '' }) {
  let pageErrs = 0; // X11b : la console du JEU aussi — « frame cassée » (filet)
  const t00 = Date.now();
  await gotoReady(page, `http://localhost:${port}/?bench&wave=${GS_WAVE}&aim${GS_NSHT}${GS_MORTAL}${GS_IDLE}${navShip}&sec=${SEC}${MEASURE ? '&measure' : ''}${SPEED > 1 && !NR ? `&speed=${SPEED}` : ''}${NR ? '&norender' : ''}&waveT=${WAVE_T}`);
  await page.evaluate(() => document.querySelector('#play-btn').click());

  const clos = [];            // { vague, bm, ttk, out } — MORT ou CHRONO ÉCOULÉ
  let cur = null;             // le boss en cours
  const walls = [];           // la vague atteinte PAR RUN (le mur de chaque run)
  let run = 0;                // la run courante (sonde `rn` − 1)
  let lastWave = 1, capsLog = [], wall = Date.now();
  let lastPrint = 0;
  // X13a : LE RAPPORT DE CALIBRAGE — temps de nettoyage PAR VAGUE et vies
  // perdues (le pilote doit en perdre une avant la vague 40 ; les cibles de
  // TTK boss se lisent aux vagues 5/20/40/60 dans le rapport final).
  const waveT = {};          // vague → durée de nettoyage (s, première mesure)
  const x23m = {};           // X23 : vague → { noT, avgEn } (première mesure — sonde x23)
  const mdAt = {};           // X23 §3 : niveaux de MODULES à la vague 10/15/20 (« build complet vers 15-20, pas avant »)
  // S2 : les sondes d'ÉLAN et de SURCHARGE (elSum/elN/surMax) sont MORTES —
  // les deux systèmes n'existent plus (le pouvoir seul : l'ultime).
  // X22 §4a — LA DENSITÉ DE L'ÉCRAN : ennemis VIVANTS par sonde, agrégés PAR
  // vague (la moyenne des sondes ≈ la moyenne par seconde → par vague). Cible :
  // ≥ 8 en vague 5+ (une NUÉE, plus un désert entre deux salves).
  const enAgg = {};          // vague → { n, s }
  let stnSeen = 0;           // X22 : stations DÉJÀ vues (le compteur sonde `stn`)
  let stkMax = 0;            // X22 : MAX de petits lâchés VIVANTS sondés (cible ≤ 9)
  let wStart = null;         // horloge du départ de la vague courante
  const livesByRun = [];     // vies perdues PAR run (au mur / au saut)
  let llAt40 = null;         // vies perdues AVANT d'atteindre la vague 40
  let llAt25 = null;         // X16c : …et AVANT la vague 25 (cible : ≥ 1 vie)
  // X13d — LA MESURE DU DPS SOUTENU : UNE fenêtre PAR VAGUE (Δ dégâts totaux ÷
  // secondes de COMBAT — les polls où des ennemis vivaient, `p.en > 0`). Le
  // journal PAR VAGUE note aussi l'OR ● et l'ATELIER ; ttkMap garde le TTK moyen
  // des ennemis ordinaires (sonde `kt` — la moyenne de la vague qui TOMBE).
  const dpsMap = new Map();  // vague → DPS soutenu (PREMIÈRE mesure complète)
  const dpsLog = [];         // { wave, dps, of, og, al } — journal PAR VAGUE
  const ttkMap = new Map();  // vague → TTK moyen ennemi ordinaire (première mesure)
  let regK = 0, regKB = 0;   // X16f-bis : dynK / dynKBoss (sonde dk/dbk — le régulateur se lit AU BANC)
  let wDps = null;           // { wave, td0, cStart: null, cEnd: null } — vague en cours
  const closeWaveDps = (p) => { // la fenêtre de la vague qui vient de tomber
    if (!wDps || wDps.cStart === null || wDps.cEnd === null) return;
    const dur = +(wDps.cEnd - wDps.cStart).toFixed(1);
    const delta = (p.td ?? 0) - wDps.td0;
    if (dur < 2 || delta < 0) return; // pas de combat mesurable — ou saut (cumul remis à zéro)
    const dps = +(delta / dur).toFixed(1);
    dpsLog.push({ wave: wDps.wave, dps, of: p.of ?? 0, og: p.og ?? 0, al: p.al ?? '-' });
    if (!dpsMap.has(wDps.wave)) dpsMap.set(wDps.wave, dps);
  };
  // X11b : DÉTECTEUR DE FIGE — si l'horloge de jeu (benchT) ne bouge PLUS, le
  // banc est bloqué sur un écran ou une frame cassée : on DIT OÙ après 60 s.
  let lastPT = -1, stallAt = 0, stallShown = false;
  // X11b : mur AVANT SAUT_WAVE annoncé (le saut refuse) — on n'insiste qu'une
  // fois ; un kill (bf0 < 3) ou une percée le débloque.
  let wallPending = false;
  // X16o : la vague PLAFONNÉE (&waveT) — « ÉCHEC (bloquée) », la partie s'arrête.
  let stuckWave = 0;

  while (Date.now() - wall < TIMEOUT * 1000) {
    // X7d : la tuile headless PEUT mourir en cours de course (frame détachée) —
    // le rapport se paie avec CE QUE la run a produit, pas un exit à froid.
    let p;
    try { p = await page.evaluate(() => window.__probe()); }
    catch (e) { log(`⚠ SONDE MORTE (${String(e.message).slice(0, 60)}) — rapport sur l'état connu`); break; }
    pageErrs = errs.length; capsLog = p.cl ?? capsLog;
    if (p.dk !== undefined) { regK = p.dk; regKB = p.dbk ?? regKB; } // X16f-bis : le régulateur se lit à chaque poll
    // X16o — LE JOURNAL DU JEU (sonde wl) : les durées de vague MESURÉES AUX
    // TRANSITIONS priment sur la mesure par sondes (grossière à ×100) —
    // première mesure gagne, comme avant (école X13a).
    for (const [w, d] of Object.entries(p.wl ?? {})) if (waveT[+w] === undefined) waveT[+w] = d;
    // X23 — le temps SANS ennemi tirable et la densité PAR VAGUE (sonde x23) :
    // première mesure gagne, comme les durées de vague.
    for (const [w, s] of Object.entries(p.x23 ?? {})) if (x23m[+w] === undefined) x23m[+w] = s;
    // X23 §3 — la CROISSANCE DU BUILD : l'état des MODULES dès que la vague 10/15/20 est atteinte.
    for (const w of [10, 15, 20]) if ((p.wave ?? 1) >= w && mdAt[w] === undefined) mdAt[w] = p.md ?? '';
    // S2 : plus de sondes d'ÉLAN / SURCHARGE à collecter (systèmes morts).
    // X22 — densité par vague + stations : chaque sonde PAIE la moyenne ; le
    // compteur `stn` qui monte ANNONCE une station (son PV se lit au log).
    if (p.en !== undefined) { const w = p.wave ?? 1; const g = enAgg[w] ?? (enAgg[w] = { n: 0, s: 0 }); g.n++; g.s += p.en; }
    if ((p.stn ?? 0) > stnSeen) { stnSeen = p.stn; if ((p.stk ?? 0) > stkMax) stkMax = p.stk; log(`  ⬢ STATION #${stnSeen} — lâchers en cours (kids max sonde : ${p.stk ?? 0})`); }
    else if ((p.stk ?? 0) > stkMax) stkMax = p.stk;

    // X16o — LE PLAFOND PAR VAGUE A MORDU : la vague est « ÉCHEC (bloquée) »,
    // la simulation du jeu s'est reposée ; le rapport se paie sur l'état connu.
    if ((p.ws ?? 0) > stuckWave && !stuckWave) {
      stuckWave = p.ws;
      if (walls[run] === undefined || lastWave > walls[run]) walls[run] = lastWave; // le mur de la run EST la vague bloquée
      log(`⛔ VAGUE ${p.ws} PLAFONNÉE (${WAVE_T} s de jeu) — ÉCHEC (bloquée) : la partie s'arrête`);
      break;
    }

    // X11b : l'horloge de jeu doit AVANCER — sinon diagnostic (état + erreur).
    if (Math.abs(p.t - lastPT) < 0.01 && p.st === 'playing') {
      if (!stallAt) stallAt = Date.now();
      if (stallAt && !stallShown && Date.now() - stallAt > 60_000) {
        stallShown = true;
        const le = await page.evaluate(() => window.__lastError ?? null).catch(() => null);
        log(`⚠ HORLOGE FIGÉE à ${p.t} s — st=${p.st} chx=${p.chx} wave=${p.wave} en=${p.en}` +
          ` bf0=${p.bf0 ?? 0} fa=${p.fa ? 1 : 0} st-page=… · __lastError : ${le ? String(le).slice(0, 400) : '(aucune)'}`);
      }
    } else { lastPT = p.t; stallAt = 0; stallShown = false; }

    // X9b : UN SAUT EST PASSÉ (sonde `rn`) — la vague de la run morte devient
    // son MUR, et la course suivante s'ouvre à la vague 1 (ou CARTE STELLAIRE).
    const rn = (p.rn ?? 1) - 1;
    if (rn !== run) {
      walls[run] = lastWave;
      log(`\n  ⟲⟲ SAUT QUANTIQUE — RUN ${run + 1} MEURT À LA VAGUE ${lastWave} · RELIQUES DÉPENSÉES — RUN ${rn + 1} OUVERTE\n`);
      run = rn; lastWave = 1; cur = null; wDps = null; // X13d : la fenêtre DPS meurt avec le saut
    }
    if (p.wave !== lastWave) {
      // X13a : la durée de NETTOYAGE de la vague qui vient de tomber — la
      // première mesure gagne (les vagues de FARM se rejouent sans compter).
      if (wStart !== null && !waveT[lastWave]) waveT[lastWave] = +(p.t - wStart).toFixed(1);
      // X13d : la fenêtre DPS de la vague qui TOMBE se referme, son TTK moyen
      // (sonde `kt`) est archivé — la fenêtre de la vague neuve s'ouvre plus bas.
      closeWaveDps(p);
      if ((p.kt ?? -1) >= 0 && !ttkMap.has(lastWave)) ttkMap.set(lastWave, p.kt);
      wDps = null;
      wStart = p.t;
      log(`  — vague ${lastWave} → ${p.wave} (t=${p.t.toFixed(1)} s, en=${p.en}${p.fa ? ' · FARM' : ''})`);
      lastWave = p.wave;
    }
    if (wStart === null) wStart = p.t; // X13a : la horloge part de la PREMIÈRE sonde
    // X13d — LA FENÊTRE DE COMBAT de la vague courante : un poll où des ennemis
    // vivaient L'OUVRE (cStart) puis la TIENT (cEnd). Le DPS se paie sur les
    // SECONDES DE COMBAT — pas sur les bannières, ni sur le vide entre deux vagues.
    if (MEASURE) {
      if (!wDps) wDps = { wave: p.wave, td0: p.td ?? 0, cStart: null, cEnd: null };
      else if (p.en > 0) { if (wDps.cStart === null) wDps.cStart = p.t; wDps.cEnd = p.t; }
    }
    if (run === 0 && llAt40 === null && p.wave >= 40) llAt40 = p.ll ?? 0; // X13a : la vie perdue avant 40 ?
    if (run === 0 && llAt25 === null && p.wave >= 25) llAt25 = p.ll ?? 0; // X16c-bis : bLineLives compte DÉJÀ chaque mort — `bt` (résurrections) les double-comptait

    // Un boss vit-il ? (bm > 0) — sinon il est tombé… OU son chrono a expiré.
    if (p.bm > 0 && !cur) {
      cur = { vague: p.wave, t0: p.t, bp: p.bb, bm: p.bm, dps0: p.dps, fails0: p.bf0 ?? 0 };
      log(`  ⚔ BOSS ${cur.vague}${p.bk === 'architecte' ? " (L'ARCHITECTE)" : ''} — PV max ${cur.bm} · chrono ${p.bl ?? '?'} s (t=${p.t.toFixed(1)} s)`);
    } else if (p.bm === 0 && cur) {
      const timeout = (p.bf0 ?? 0) > cur.fails0; // le compteur de chronos RATÉS a bougé
      clos.push({ ...cur, ttk: +(p.t - cur.t0).toFixed(1), out: timeout ? 'TEMPS' : 'MORT' });
      const c = clos[clos.length - 1];
      log(`  ☠ BOSS ${c.vague} — TTK ${c.ttk} s · issue : ${timeout ? '⏱ CHRONO ÉCOULÉ (farm)' : 'TOMBÉ'}`);
      cur = null;
    } else if (cur) { // suivi de vie : le DPS glisse vers la fin… et où en est le boss ?
      cur.dps1 = p.dps;
      if (p.nan && !cur.nanSeen) { cur.nanSeen = true; log(`  ⚑ NAN — clé ${p.nk} · tirs vivants ${p.sh} · cadence ${p.ro}/s · dernier tir ${p.sd}`); }
      if (p.t - (cur.lastLog ?? cur.t0) >= 30) {
        cur.lastLog = p.t;
        log(`  … BOSS ${cur.vague} — vie ${p.bh}/${p.bm} · phase ${p.bn} · chrono ${p.bl ?? '-'} s · dps ${p.dps} · tirs ${p.sh} ×${p.ro}/s${p.nan ? ` · NAN ${p.nk}` : ''}${p.md ? ` · mods ${p.md}` : ''} (t=${p.t.toFixed(0)} s)`);
      }
    }

    // X9a : LE BANC JOUE COMME UN JOUEUR — il achète à l'ATELIER (lot MAX,
    // une passe par sonde) et, bourse pleine en vague de FARM, il REMET LE
    // DÉFI — c'est LA boucle de l'infini que la run longue doit prouver.
    if (p.fa && p.of >= 400) await page.evaluate(() => document.querySelector('#farm-btn').click());
    else if (p.of >= 30) await page.evaluate(() => {
      const m = document.querySelector('#atelier-mode');
      for (let i = 0; i < 2 && m.textContent.trim() !== 'MAX'; i++) m.click(); // ×1 → ×10 → MAX
      for (const r of document.querySelectorAll('#atelier-body .atl-row:not(.off)')) r.click();
    });

    // X9b — LES TROIS SORTIES DE LA RUN 1 : le mur (3 chronos ratés de suite),
    // la mort, ou WAVE_MAX. Chacune DONNE LA VOIE AU SAUT (◆ dépensés, run 2).
    if (run === 0 && !wallPending
        && ((p.bf0 ?? 0) >= 3 || p.st === 'gameover' || (MEASURE ? p.wave >= MEASURE_WAVE : p.wave > WAVE_MAX))) {
      if (p.wave > lastWave) lastWave = p.wave;
      livesByRun[0] = p.ll ?? 0; // X13a : les vies perdues de la run 1 AU MUR
      if (MEASURE && p.wave >= MEASURE_WAVE) { log(`  ⚑ MESURE : la vague ${lastWave} est atteinte — STOP`); break; }
      const jumped = await page.evaluate(() => window.__doSaut());
      if (jumped) {
        log(`  ⟲ RUN 1 A TROUVÉ SON MUR (vague ${lastWave} · chronos ratés ${p.bf0 ?? 0}) — SAUT QUANTIQUE`);
        walls[0] = lastWave; run = 1; cur = null;
        wall = Date.now(); // X11b : LE BUDGET EST PAR RUN — sinon la run 2 hérite
                           // du reliquat de la run 1 et s'arrête avant son mur.
        continue;          // X11b : la SONDE est PÉIMÉE (d'avant le saut) — sans
                           // ceci, la run 2 la relit et s'arrête aussitôt (mesuré x11b9).
      } else {
        // X11b : MUR AVANT SAUT_WAVE — le saut REFUSE (relique ≈ 0 sous la
        // vague 25) ; la run FARM jusqu'à percer (un kill remet les chronos à
        // zéro) ou d'atteindre SAUT_WAVE. On n'insiste qu'une fois (wallPending).
        log(`  ⚑ MUR À LA VAGUE ${lastWave} (< SAUT_WAVE ${25}) — FARM : le banc perce ou saute plus haut`);
        wallPending = true;
      }
    }
    // X9b — LA RUN 2 S'ARRÊTE COMME AUTREFOIS : nouveau mur, mort, ou borne.
    // X11b : la MÊME exemption que la run 1 — un mur AVANT SAUT_WAVE se perce
    // en FARM (mesuré x11b10 : la run 2 mourait au MONOLITH, vague 5 — trois
    // chronos sans percée, là où la run 1 en avait besoin de douze).
    if (run === 1 && !wallPending
        && ((p.bf0 ?? 0) >= 3 || p.st === 'gameover' || (MEASURE ? p.wave >= MEASURE_WAVE : p.wave > WAVE_MAX))) {
      if (p.wave < 25 && p.st !== 'gameover') { // SAUT_WAVE — dur en harnais
        log(`  ⚑ RUN 2 MUR À LA VAGUE ${p.wave} (< SAUT_WAVE) — FARM : elle perce, puis son mur jugera`);
        wallPending = true;
      } else {
        if (p.wave > lastWave) lastWave = p.wave;
        livesByRun[1] = p.ll ?? 0; // X13a : les vies perdues de la run 2
        walls[1] = lastWave;
        log(`  ⚑ RUN 2 S'ARRÊTE À LA VAGUE ${lastWave} (chronos ratés ${p.bf0 ?? 0})`);
        break;
      }
    }
    // X11b : wallPending meurt dès qu'un kill REMET les chronos (bf0 < 3) ou
    // que la course atteint SAUT_WAVE — le mur se re-juge alors normalement.
    if (wallPending && ((p.bf0 ?? 0) < 3 || p.wave >= 25)) wallPending = false;
    // Un fanal de progression toutes les ~20 s (pour voir où ça coince).
    if (p.t - lastPrint >= 20) { lastPrint = p.t; log(`  … t=${p.t.toFixed(0)} s · run ${run + 1} · vague ${p.wave}${p.fa ? ' ⚑FARM' : ''} · st ${p.st} · dps ${p.dps} · en ${p.en} [${Object.entries(p.ek ?? {}).map(([k, v]) => `${k}×${v}`).join(' ')}] · tirs ${p.sh} ×${p.ro}/s${p.nan ? ` · ⚑ NAN ${p.nk}` : ''} · ● ${p.of} (gagné ${p.og}) · atelier [${p.al}] · étages ${p.fl} · chronos ratés ${p.bf0 ?? 0}` + (p.bm > 0 ? ` · BOSS ${p.bk} ph${p.bn} chrono ${p.bl ?? '-'} s` : '')); }
    // X16j — LE POLL SUIT LA VITESSE DU BANC : à SPEED=4, 500 ms RÉELLES ≈
    // 2 s de jeu — les achats atelier tombaient après coup et le build du
    // pilote était EN RETARD (mesuré x16j : mur vague 6 contre vague 10).
    // X16o : en SIMULATION SEULE le jeu avance DE LUI-MÊME (×12 et plus) —
    // 500 ms réelles suffisent : les sondes passent entre deux paquets.
    await new Promise((r) => setTimeout(r, NR ? 500 : SPEED > 1 ? Math.round(500 / SPEED) : 500));
  }

  const last = await page.evaluate(() => window.__probe() ?? null).catch(() => null);
  const lastError = await page.evaluate(() => window.__lastError ?? null).catch(() => null);
  return {
    pageErrs, errs: errs.length, lastError, stuckWave, clos, walls, waveT, dpsMap, dpsLog,
    ttkMap, regK, regKB, livesByRun, llAt40, llAt25, lastWave, capsLog, x23m, mdAt,
    enAgg, stkMax, // X22 : la densité par vague + le max de petits lâchés (rapport §4a/§2)
    dpsEnt: [...dpsMap.entries()].sort((a, b) => a[0] - b[0]).map(([wave, dps]) => ({ wave, dps })),
    last: last ?? {}, msReal: Date.now() - t00,
  };
}

(async () => {
  // X16o : UN JOB PAR VAISSEAU (défaut : la FLÈCHE seule — comportement d'avant).
  const ships = GS_SHIP.length ? GS_SHIP : [''];
  const jobs = ships.map((ship) => ({
    name: ship || 'fleche',
    run: (ctx) => playShip({ ...ctx, navShip: ship ? `&ship=${ship}` : '' }),
  }));
  const res = await runPool(jobs, { protocolTimeout: (TIMEOUT + 120) * 1000 });
  for (let i = 0; i < ships.length; i++) {
    if (!res[i] || res[i].__error) console.log(`\n══════ RAPPORT ${ships[i] || 'fleche'} — JOB CASSÉ : ${res[i]?.__error ?? '—'} ══════`);
    else printReport(ships[i], res[i]);
  }
  const tot = res.reduce((m, r) => Math.max(m, r?.msReal ?? 0), 0);
  console.log(`\nBANC ${ships.length} partie(s) en pool (PAR=${require('./pool.cjs').MAX_PAR}) — ${NR ? '&norender' : `rendu speed=${SPEED}`} · le plus long : ${(tot / 1000).toFixed(0)} s réelles.`);
})().catch((e) => { console.error(e); process.exit(1); });
function printReport(shipId, r) {
  const log = (s) => console.log(s);
  if (MEASURE) {
    // ——— X13d LE RAPPORT DE MESURE (mode `measure`) : journal PAR VAGUE, graphe ———
    const finM = r.last ?? {};
    log(`\n══════ RAPPORT DE MESURE DU DPS (mode measure — boss À 1 PV)${shipId ? ` — ${shipId}` : ''} ══════`);
    log('vague · DPS soutenu (sCombat) · ● bourse (gagné) · atelier [canon/cadence/armement/héros]');
    for (const d of r.dpsLog) {
      log(`  ${String(d.wave).padStart(3)}   · ${String(d.dps).padStart(10)} · ● ${d.of} (gagné ${d.og}) · atelier [${d.al}]`);
    }
    const ent = r.dpsEnt;
    const lastW = ent.length ? ent[ent.length - 1].wave : 0;
    fs.writeFileSync(path.join(__dirname, '..', 'docs', `dps-ref.json`), JSON.stringify(ent, null, 1) + '\n');
    log(`\ndocs/dps-ref.json écrit — ${ent.length} vagues mesurées (PREMIÈRE mesure gagne : la courbe run 1 fait foi).`);
    if (ent.length) {
      const maxD = ent.reduce((m, e) => Math.max(m, e.dps), 1);
      log(`\nGRAPHE DU DPS SOUTENU — un point toutes les 5 vagues (max ${maxD}) :`);
      for (const e of ent) {
        if (e.wave % 5 !== 0 && e.wave !== lastW) continue;
        log(`  ${String(e.wave).padStart(3)} │ ${'▇'.repeat(Math.max(1, Math.round((e.dps / maxD) * 46)))} ${e.dps}`);
      }
    }
    log('\nTTK MOYEN des ennemis ordinaires aux vagues cibles [5/20/40/60] (sonde kt) :');
    for (const w of [5, 20, 40, 60]) log(`  vague ${String(w).padStart(2)} : ${r.ttkMap.has(w) ? `${r.ttkMap.get(w)} s` : '—'}`);
    log(`RÉGULATEUR X16f-bis — dynK : ${r.regK || '—'} · dynKBoss : ${r.regKB || '—'}`);
    log(`erreurs : pageerror ${r.pageErrs} · filet interne ${r.errs}` + (r.lastError ? ` · __lastError : ${r.lastError}` : ''));
    log(ent.length ? `\nMESURE ✓ — ${ent.length} points · vague max atteinte ${lastW}` : '\nMESURE ✗ — aucune vague mesurée');
    return;
  }

  // ——— LE RAPPORT « RUN LONGUE » (X9b : DEUX runs, le prestige jugé) —————————
  log(`\n══════ RAPPORT RUN LONGUE (bench &wave=1&aim — 2 runs enchaînées)${shipId ? ` — ${shipId}` : ''} ══════`);
  log('boss · PV max · TTK (s) · issue');
  for (const c of r.clos) {
    log(`  ${String(c.vague).padStart(3)}   · ${String(c.bm).padStart(9)} · ${String(c.ttk).padStart(6)} s · ${c.out}`);
  }
  const fin = r.last ?? {};
  log(`\nMUR RUN 1 : vague ${r.walls[0] ?? r.lastWave} · MUR RUN 2 (après saut) : vague ${r.walls[1] ?? r.lastWave}`);
  // ——— X13a LE CALIBRAGE : TTK BOSS et temps de vague aux vagues cibles ———
  log('TEMPS DE BOSS (TTK) aux vagues cibles [5/20/40/60] — PREMIÈRE rencontre :');
  for (const w of [5, 20, 40, 60]) {
    const c = r.clos.find((c) => c.vague === w); // la PREMIÈRE (les revanches de farm polluent)
    log(`  vague ${String(w).padStart(2)} : ${c ? `${c.ttk} s (${c.out})` : '—'}`);
  }
  log('TEMPS DE VAGUE (nettoyage) aux vagues cibles [5/20/40/60] :');
  for (const w of [5, 20, 40, 60]) log(`  vague ${String(w).padStart(2)} : ${r.waveT[w] ? `${r.waveT[w]} s` : '—'}`);
  // X13d : le TTK MOYEN des ennemis ordinaires (sonde `kt` — cible ≥ 1,2 s).
  log('TTK MOYEN ennemi ordinaire aux vagues cibles [5/20/40/60] (cible ≥ 1,2 s) :');
  for (const w of [5, 20, 40, 60]) log(`  vague ${String(w).padStart(2)} : ${r.ttkMap.has(w) ? `${r.ttkMap.get(w)} s` : '—'}`);
  log(`RÉGULATEUR X16f-bis — dynK : ${r.regK || '—'} · dynKBoss : ${r.regKB || '—'}`);
  log(`VIES PERDUES — run 1 : ${r.livesByRun[0] ?? '?'} · AVANT la vague 40 (run 1) : ${r.llAt40 ?? '?'} · run 2 : ${r.livesByRun[1] ?? fin.ll ?? '?'}`);
  // ——— X16C LE JEU DOIT ÊTRE DIFFICILE : les cibles de la phase ———
  {
    const tot = (fin.dpa ?? 0) + (fin.dpp ?? 0);
    const sh = tot > 0 ? fin.dpp / tot : -1;
    const b5 = r.clos.find((c) => c.vague === 5);
    log('X16C — vague 10 nettoyée : ' + (r.waveT[10] ? `${r.waveT[10]} s [cible 35-50]` : '—') +
      ` · boss vague 5 : ${b5 ? `${b5.ttk} s [15-30]` : '—'} · part PASSIVE : ${sh >= 0 ? `${(sh * 100).toFixed(1)} % [≤ 25]` : '—'}` +
      ` · vies perdues AVANT la vague 25 : ${r.llAt25 ?? '?'} [≥ 1]` +
      ` · détonation max : ${fin.bhm === 0 && fin.bdm === 0 ? '— (vaisseau sans détonation)' : `${fin.bhm ?? '?'} ennemis [< 10] / ${fin.bdm ?? '?'} px [≤ 200]`}` +
      ` · VAGUE ATTEINTE (run 1) : ${r.walls[0] ?? r.lastWave} [35-55 en 1500 s]`);
  }
  const delta = (r.walls[1] ?? r.lastWave) - (r.walls[0] ?? r.lastWave);
  log(`GAIN DU SAUT : ${delta >= 0 ? '+' : ''}${delta} vagues ${delta > 0 ? '✓ la run 2 VA PLUS LOIN' : '✗ la run 2 ne va PAS plus loin'}`);
  log(`étages tombés (Architectes) : ${fin.fl ?? 0} · sauts faits : ${fin.jm ?? 0}`);
  log(`or ● gagné (run 2) : ${fin.og ?? '?'} (bourse au rapport : ${fin.of ?? '?'})`);
  log(`niveaux d'ATELIER (canon/cadence/armement/héros) : ${fin.al ?? '-'}`);
  log(`remplacements de cartes (X9d — couleurs pleines) : ${fin.rc ?? '?'}`);
  // S2 : les deux lignes « X21 — ÉLAN / SURCHARGES » du rapport sont MORTES
  // (les systèmes n'existent plus — le pouvoir seul : l'ultime du vaisseau).
  // X21 RETOUCHE b — DURÉE D'UNE PARTIE NORMALE DEPUIS LA VAGUE 1 : la
  // médiane PAR TRANCHE des vagues ordinaires (X23 : cible 35-60 s — au lieu
  // de 60-120) + les boss 5/10.
  {
    const med = (xs) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return +(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2).toFixed(1); };
    for (const [a, bq] of [[1, 5], [6, 10], [11, 15], [16, 20]]) {
      const xs = []; for (let w = a; w <= bq; w++) if (r.waveT[w] !== undefined) xs.push(r.waveT[w]);
      log(`X21 — vagues ${a}-${bq} : médiane ${med(xs) ?? '—'} s [X23 cible 35-60] (${xs.length} mesurées)`);
    }
    for (const w of [5, 10]) { const c = r.clos.find((c) => c.vague === w); log(`X21 — boss vague ${w} : TTK ${c ? `${c.ttk} s (${c.out})` : '—'}`); }
  }
  // ——— X23 §1 : UNE VAGUE = UNE ARRIVÉE + ENCHAÎNEMENT — le TEMPS SANS ennemi
  // TIRABLE à l'écran par vague (cible < 1 s en vague ordinaire) et la densité
  // RÉELLE mesurée par le jeu (sonde x23 : noT / avgEn). ————————————————————
  {
    const med = (xs) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return +(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2).toFixed(2); };
    const noTOrd = []; let worst = -1, worstW = 0;
    for (let w = 1; w <= 20; w++) { const s = r.x23m?.[w]; if (!s) continue; noTOrd.push(s.noT); if (s.noT > worst && w % 5 !== 0) { worst = s.noT; worstW = w; } }
    log(`X23 — temps SANS ennemi tirable : médiane ${med(noTOrd) ?? '—'} s · pire hors boss ${worst < 0 ? '—' : `${worst} s (vague ${worstW})`} [cible < 1 s en vague ordinaire]`);
    for (const w of [5, 8, 12, 16, 20]) { const s = r.x23m?.[w]; if (s) log(`  vague ${String(w).padStart(2)} : sans cible ${String(s.noT).padStart(5)} s · ennemis MOYENS à l'écran ${s.avgEn} [≥ 10 dès la vague 5]`); }
    log(`X23 — durées par tranche : voir X21 ci-dessus [cible 35-60 s] · boss 5 et 10 tombés : voir X21`);
  }
  // ——— X23 §2 : L'ESCADRILLE À L'APPEL — appels par partie et SA PART des
  // dégâts (cible : ≈ 2 appels par vague, 8-15 % du total). —————————————————
  {
    const wmax = Math.max(1, r.walls?.[0] ?? fin.wave ?? 1);
    const cl = fin.rcl ?? -1, rdg = fin.rdg ?? -1, td = fin.td ?? 0;
    const part = rdg >= 0 && td > 0 ? (rdg / td) * 100 : -1;
    log(`X23 — ESCADRILLE À L'APPEL : ${cl} appels (~${cl >= 0 ? (cl / wmax).toFixed(2) : '—'}/vague [≈ 2]) · part des dégâts ${part >= 0 ? `${part.toFixed(1)} % [cible 8-15]` : '—'} (${rdg}/${td})`);
    log(`X23 — MODULES à la vague 10/15/20 : ${[10, 15, 20].map((w) => (r.mdAt ?? {})[w] || '—').join(' · ')} [build complet vers 15-20, PAS avant]`);
  }
  // ——— X22 §4a : L'ÉCRAN VIVANT — la densité MOYENNE par tranche (une NUÉE,
  // plus un désert entre deux salves) + LE SUIVI DES STATIONS (§2). ——————————
  {
    const avg = (a, bq) => { let n = 0, s = 0; for (let w = a; w <= bq; w++) { const g = r.enAgg?.[w]; if (g) { n += g.n; s += g.s; } } return n ? +(s / n).toFixed(1) : null; };
    for (const [a, bq] of [[1, 4], [5, 10], [11, 15], [16, 20]]) {
      log(`X22 — ennemis à l'écran (moy.) vagues ${a}-${bq} : ${avg(a, bq) ?? '—'} [X23 cible ≥ 10 dès la vague 5]`);
    }
    const ctls = (fin.ctl ?? []).filter((x) => x > 0);
    const mt = ctls.length ? +(ctls.reduce((s2, x) => s2 + x, 0) / ctls.length).toFixed(1) : null;
    log(`X22 — STATIONS : ${fin.stn ?? 0} apparues · TTK moyen ${mt ?? '—'} s [cible ≈ 18 s] (${ctls.length} mesurées) · petits lâchés VIVANTS max : ${Math.max(r.stkMax ?? 0, fin.stk ?? 0)} [≤ 9]`);
  }
  log(`capsules par vague : [${(fin.cl ?? r.capsLog).join(' ')}]`);
  if (r.stuckWave) log(`X16O — vague PLAFONNÉE (${WAVE_T} s de jeu) : ${r.stuckWave} — ÉCHEC (bloquée), partie arrêtée.`);
  log(`erreurs : pageerror ${r.pageErrs} · filet interne ${r.errs}` + (r.lastError ? ` · __lastError : ${r.lastError}` : ''));
  const ok = r.errs === 0 && r.pageErrs === 0 && (fin.nan ?? 0) === 0;
  log(ok ? `\nRUN LONGUE ✓ — mur ${r.walls[0] ?? '?'} → ${r.walls[1] ?? r.lastWave} après saut` : '\nRUN LONGUE ✗ — voir erreurs ci-dessus');
}


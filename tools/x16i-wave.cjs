// ——— X16i — LE BANC DES VAGUES : « AVEC vs SANS L'ÉVOLUTION » (10 → 20) ———
// Le brief : EN PARTIE RÉELLE (fullrun bot, MÊME graine — le bench est
// déterministe — MÊME vaisseau), le TEMPS MOYEN pour vider une vague doit
// BAISSER D'AU MOINS 35 % avec l'évolution. Pour chacune des 12 évolutions :
// sa run FORCÉE (`&evo=<id>`, dès la vague 10) vs LA run de son vaisseau SANS
// évolution — les vagues 10 → 20 mesurées une par une (l'horloge de JEU, la
// première mesure gagne — école fullrun X13a).
//   node tools/x16i-wave.cjs [timeout_s par run=300] [port=8080]
// Sortie : docs/x16i-wave.json + le tableau console (avec/sans/−% par évolution).
// ——— X16o : BANCS RAPIDES (le banc qui a pris 2 h) —————————————————————————
// · SIMULATION SEULE PAR DÉFAUT (`&norender` côté jeu — aucune image dessinée,
//   boucle MessageChannel à dt fixe) : ~×12 et plus. `RENDER=1` revient au
//   chemin rendu d'avant (SPEED=4 — le banc X16j/X16i).
// · PARALLÈLE : les runs BASE puis les runs AVEC sont réparties dans UN pool
//   de navigateurs (tools/pool.cjs — jusqu'à 4 à la fois, `PAR=n`). Chaque
//   run garde SON rapport ; le tableau final suit l'ORDRE DE LA TABLE EVOS.
// · LIMITE : plafond PAR VAGUE du jeu (`&waveT=N`, défaut 300 s de JEU — la
//   vague bloquée compte « ÉCHEC (bloquée) », sonde `ws`) + PLAFOND GLOBAL DE
//   20 MIN RÉELLES par banc (`WALL_MAX=n`). Les durées de vague viennent du
//   JOURNAL DU JEU (sonde `wl` — transitions exactes, zéro erreur d'échantillonnage).
//   ARRÊT ANTICIPÉ DES COMPARAISONS : dès que 4 vagues ORDINAIRES sont mesurées
//   DES DEUX côtés et que l'écart est hors de doute (≤ 0,5 × base = ✓ acquis ·
//   ≥ 1,2 × base = ✗ hors cible), la run s'arrête.
const { runPool, gotoReady } = require('./pool.cjs');
const fs = require('fs');
const path = require('path');

// Le miroir de la table EVOLUTIONS (vaisseaux.js) : id → vaisseau.
const EVOS = [
  ['laser', 'fleche'], ['aiguilles', 'fleche'],
  ['nuage', 'traqueur'], ['misis', 'traqueur'],
  ['eclairs', 'ricochet'], ['glace', 'ricochet'],
  ['flammes', 'belier'], ['ondeb', 'belier'],
  ['dronel', 'essaim'], ['drono', 'essaim'],
  ['onded', 'demolisseur'], ['cryo', 'demolisseur'],
];
const TIMEOUT = Math.max(120, parseInt(process.argv[2] ?? '300', 10) || 300);
const PORT = Number((process.argv.find((a) => a.startsWith('port=')) ?? 'port=8080').slice(5));
const NR = !process.env.RENDER;                 // X16o : SIMULATION SEULE par défaut
const SPEED = 4;                                // le chemin RENDU d'avant (RENDER=1)
const WAVE_T = parseInt(process.env.WAVE_T ?? '300', 10) || 300; // X16o : plafond PAR VAGUE (s de jeu)
const WALL_MAX = Math.max(60, parseInt(process.env.WALL_MAX ?? '1200', 10) || 1200); // X16o : 20 min réelles
// BRIEF DE REPRISE X16i2 : la vague 10 est une VAGUE DE BOSS (longue traîne qui
// écrasait la moyenne) — le banc COMMENCE À LA VAGUE 11. Dans la fenêtre 11 → 20
// les vagues ORDINAIRES sont 11-14 et 16-19 ; les vagues de BOSS (15 · 20) sont
// MESURÉES À PART (`bossT`) et exclues de la moyenne.
// X16n §5 : la fenêtre est RÉGLABLE (`W_FROM=5 W_TO=20 BOSS_W=10,15,20`) et
// `BASE_ONLY=1` ne court QUE les runs SANS évolution (mesure « arme de base »).
const W_FROM = parseInt(process.env.W_FROM ?? '11', 10) || 11;
const W_TO = parseInt(process.env.W_TO ?? '20', 10) || 20;
const BOSS_W = new Set((process.env.BOSS_W ?? '15,20').split(',').map(Number).filter((n) => n > 0));
const BASE_ONLY = process.env.BASE_ONLY === '1'; // X16n §5 : vagues 5-20 ARME DE BASE
const ONLY = process.env.EVO_ONLY ?? ''; // X16i : `EVO_ONLY=laser` ne court QUE cette évolution (+ sa base)

const mean = (o) => { // la moyenne des vagues ORDINAIRES de la fenêtre
  const vs = Object.entries(o).filter(([w]) => +w >= W_FROM && +w <= W_TO && !BOSS_W.has(+w)).map(([, v]) => v);
  return vs.length ? +(vs.reduce((a, b) => a + b, 0) / vs.length).toFixed(1) : null;
};

/** X16n §5 — LA MÉDIANE (le brief parle en médianes, pas en moyennes). */
const median = (arr) => {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const m = s.length >> 1;
  return +(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2).toFixed(1);
};

/** X16n §5 — les durées de vagues ORDINAIRES d'UNE run (boss hors compte). */
const waveVals = (o) => Object.entries(o ?? {}).filter(([w]) => +w >= W_FROM && +w <= W_TO && !BOSS_W.has(+w)).map(([, v]) => v);

/** UNE run : vague 10, bot qui vise (`&aim`), horloge de JEU par vague.
 *  X16o : les durées viennent du JOURNAL DU JEU (sonde `wl` — les transitions
 *  de vague MESURÉES PAR LE JEU, pas par les sondes : à ×100 une sonde saute
 *  des vagues entières). `deadline` = le mur GLOBAL du banc ; `baseMean`
 *  (runs AVEC seules) déclenche l'ARRÊT ANTICIPÉ dès que l'écart est hors de
 *  doute. La vague PLAFONNÉE (`ws`) est journalisée À SON PLAFOND par le jeu. */
async function runWaves({ page, port, log, errs, ship, evoId, deadline, baseMean = null }) {
  const url = `http://localhost:${port}/?bench&wave=${W_FROM}&aim&ship=${ship}`
    + `${evoId ? `&evo=${evoId}` : ''}&waveT=${WAVE_T}${NR ? '&norender' : `&speed=${SPEED}`}`;
  await gotoReady(page, url);
  await page.evaluate(() => document.querySelector('#play-btn').click());
  const waveT = {};                 // vague → durée de NETTOYAGE (s de jeu, sonde wl)
  const stuck = new Set();          // X16o : les vagues PLAFONNÉES (« bloquée »)
  let lastWave = W_FROM, runNo = 1;
  const t0 = Date.now();
  let early = null, globalWall = false;
  while (Date.now() - t0 < TIMEOUT * 1000 && Date.now() < deadline) {
    let p;
    try { p = await page.evaluate(() => window.__probe()); } catch { break; }
    if (!p) continue;
    // LE JOURNAL DU JEU — première mesure gagne (école fullrun X13a).
    for (const [w, d] of Object.entries(p.wl ?? {})) if (waveT[+w] === undefined) waveT[+w] = d;
    const rn = (p.rn ?? 1) - 1;     // X9b : le SAUT QUANTIQUE recommence à 1
    if (rn !== runNo) runNo = rn;   // la fenêtre garde sa PREMIÈRE mesure
    if ((p.wave ?? W_FROM) > lastWave) lastWave = p.wave;
    // X16o — LA VAGUE A MORDU LE PLAFOND (`ws`) : sa durée (plafonnée) est déjà
    // au journal ; la simulation du jeu s'est reposée — on rapporte et c'est fini.
    if ((p.ws ?? 0) > 0 && !stuck.has(p.ws)) { stuck.add(p.ws); log(`⛔ vague ${p.ws} PLAFONNÉE (${WAVE_T} s de jeu) — ÉCHEC (bloquée)`); break; }
    // Fenêtre TENUE : TOUTES les vagues ordinaires mesurées ET la vague
    // courante dépasse 20 (la vague de BOSS 20 est alors mesurée à part).
    let have = 0;
    for (let w2 = W_FROM; w2 <= W_TO; w2++) if (!BOSS_W.has(w2) && waveT[w2] !== undefined) have++;
    if (have >= W_TO - W_FROM + 1 - BOSS_W.size && lastWave > W_TO) break;
    // X16o — ARRÊT ANTICIPÉ DES COMPARAISONS : 4 vagues ordinaires mesurées
    // et l'écart VS LA BASE est hors de doute → la run s'arrête.
    if (baseMean != null) {
      const vs = [];
      for (let w2 = W_FROM; w2 <= W_TO; w2++) if (!BOSS_W.has(w2) && waveT[w2] !== undefined) vs.push(waveT[w2]);
      if (vs.length >= 4) {
        const rm = vs.reduce((a, b) => a + b, 0) / vs.length;
        if (rm <= baseMean * 0.5) { early = '✓ écart hors de doute (≤ 0,5 × base)'; break; }
        if (rm >= baseMean * 1.2) { early = '✗ écart hors de doute (≥ 1,2 × base)'; break; }
      }
    }
    await new Promise((r) => setTimeout(r, NR ? 250 : Math.round(250 / SPEED)));
  }
  if (Date.now() >= deadline) globalWall = true; // X16o : le mur GLOBAL est passé
  const bossT = {};                   // les vagues de BOSS (15 · 20) — À PART
  for (const [w, v] of Object.entries(waveT)) if (BOSS_W.has(+w)) bossT[+w] = v;
  return { ship, evo: evoId || '', waveT, bossT, stuck: [...stuck], early, globalWall, mean: mean(waveT), errs: errs.length };
}

(async () => {
  const T0 = Date.now();
  const deadline = T0 + WALL_MAX * 1000;   // X16o : LE PLAFOND GLOBAL DU BANC
  const outPath = path.join(__dirname, '../docs/x16i-wave.json');
  let prevRuns = {};
  try { prevRuns = JSON.parse(fs.readFileSync(outPath, 'utf8')).runs ?? {}; } catch { /* premier passage */ }
  const out = { note: `STAND VAGUES X16i — temps MOYEN de nettoyage des vagues ORDINAIRES 11-14 et 16-19 (bot &aim, bench déterministe, ${NR ? `SIMULATION SEULE &norender — plafond ${WAVE_T} s/vague (ws), mur global ${WALL_MAX} s` : `SPEED=${SPEED} rendu`}). La vague 10 est une VAGUE DE BOSS (hors fenêtre) ; les vagues de BOSS 15 · 20 sont comptées À PART (bossT). Cible : −35 % minimum avec l'évolution.`, runs: { ...prevRuns } };
  const evos = ONLY ? EVOS.filter(([id]) => id === ONLY) : EVOS;
  const poolOpts = { port: PORT, protocolTimeout: (TIMEOUT + WALL_MAX + 120) * 1000 };

  // ——— PHASE 1 : LES RUNS DE BASE (un vaisseau = une run, partagée par ses DEUX évolutions) ———
  const shipsBase = [...new Set(evos.map(([, s]) => s))];
  const needBases = shipsBase.filter((ship) =>
    process.env.FORCE_BASE || out.runs[`${ship}|base`]?.mean == null);
  if (needBases.length) {
    const baseRes = await runPool(needBases.map((ship) => ({
      name: `${ship} SANS`,
      run: async (ctx) => {
        const r = await runWaves({ ...ctx, ship, evoId: '', deadline });
        ctx.log(`→ moyenne ${r.mean ?? '—'} s (${Object.keys(r.waveT).length} vagues mesurées${r.stuck.length ? ` · ${r.stuck.length} bloquée(s)` : ''}${r.globalWall ? ' · MUR GLOBAL' : ''})`);
        return r;
      },
    })), poolOpts);
    needBases.forEach((ship, i) => { if (baseRes[i] && !baseRes[i].__error) out.runs[`${ship}|base`] = baseRes[i]; });
  } else {
    for (const ship of shipsBase) console.log(`▶ ${ship} SANS évolution… DÉJÀ MESURÉ (${out.runs[`${ship}|base`].mean} s) — conservé.`);
  }

  // ——— PHASE 2 : LES RUNS FORCÉES (une par évolution — les DEUX chiffres du brief) ———
  // L'ARRÊT ANTICIPÉ reçoit LA moyenne de SA base : dès 4 vagues mesurées et
  // un écart hors de doute, la run s'arrête (X16o). X16n : BASE_ONLY ne les court PAS.
  const evoRes = BASE_ONLY ? [] : await runPool(evos.map(([evo, ship]) => ({
    name: `${ship} AVEC ${evo}`,
    run: async (ctx) => {
      const base = out.runs[`${ship}|base`]?.mean ?? null;
      const r = await runWaves({ ...ctx, ship, evoId: evo, deadline, baseMean: base });
      const drop = base && r.mean ? +((1 - r.mean / base) * 100).toFixed(1) : null;
      ctx.log(`→ moyenne ${r.mean ?? '—'} s vs ${base ?? '—'} s → −${drop ?? '?'} % ${drop != null && drop >= 35 ? '✓' : '✗ < 35 %'}` +
        `${r.stuck.length ? ` · ${r.stuck.length} bloquée(s)` : ''}${r.early ? ` · ARRÊT ANTICIPÉ ${r.early}` : ''}${r.globalWall ? ' · MUR GLOBAL' : ''}`);
      r.drop = drop;
      return r;
    },
  })), poolOpts);
  evos.forEach(([evo, ship], i) => { if (evoRes[i] && !evoRes[i].__error) out.runs[`${ship}|${evo}`] = evoRes[i]; });

  fs.writeFileSync(outPath, JSON.stringify(out, null, 1));
  if (BASE_ONLY) { // X16n §5 — ARME DE BASE : tableau + MÉDIANE (la fenêtre est celle de l'env.)
    const all = [];
    console.log(`\n══════ X16n §5 — VAGUES ${W_FROM}-${W_TO} ARME DE BASE (vagues de boss hors compte) ══════`);
    for (const [key, r] of Object.entries(out.runs)) {
      if (!key.endsWith('|base') || !r) continue;
      const vs = waveVals(r.waveT); all.push(...vs);
      console.log(`  ${(key.split('|')[0]).padEnd(14)} — moyenne ${String(r.mean ?? '—').padStart(6)} s · médiane ${String(median(vs) ?? '—').padStart(6)} s (${vs.length} vagues${r.stuck?.length ? ` · ${r.stuck.length} bloquée(s)` : ''})`);
    }
    console.log(`  MÉDIANE GLOBALE : ${median(all) ?? '—'} s — cible §5 : 100 ± 25 s (TTK individuel ≈ 7 s INTACT).`);
  } else {
    console.log(`\n══════ TABLEAU X16i — TEMPS MOYEN DES VAGUES ORDINAIRES ${W_FROM}-${W_TO} (boss à part) ══════`);
    console.log('évolution         vaisseau        sans    avec     gain');
    for (const [evo, ship] of evos) {           // l'ordre de la TABLE — stable
      const base = out.runs[`${ship}|base`];
      const r = out.runs[`${ship}|${evo}`];
      console.log(`${evo.padEnd(16)} ${ship.padEnd(14)} ${String(base?.mean ?? '—').padStart(6)}  ${String(r?.mean ?? '—').padStart(6)}   −${r?.drop ?? '?'} %`);
    }
  }
  console.log(`\ndocs/x16i-wave.json écrit. · banc en ${((Date.now() - T0) / 1000).toFixed(0)} s réelles (${NR ? '&norender' : `rendu SPEED=${SPEED}`}, PAR pool).`);
})();

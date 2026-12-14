// ——— X23b-BIS — LA SONDE « JOUEUR FORT » : LA VIE DES BOSS SE LIT CONTRE LE
// DPS RÉEL. Le brief : « les boss meurent encore BEAUCOUP trop vite — augmente
// leur vie de manière DRASTIQUE ; le bot des bancs est BIEN PLUS FAIBLE qu'un
// vrai joueur ». Chaque vague de palier (5 · 10 · 15 · 20 · 25) est jouée
// DIRECTEMENT (`?bench&wave=N&aim&build=max` — TOUS les modules lv5
// cristallisés, le pilote achète comme la fullrun) et la page donne, au SPAWN
// du boss : `bm` (les PV NEWSTYLE — DPS mesuré ~60 s × BOSS_FIGHT_TARGET
// 100 s × la forme) · `bm0` (la RÉFÉRENCE 0.36.0 — d'où le plancher ×3 se
// lit) · `bdps` (la fenêtre glissante ~60 s REMPLIE — LE DPS soutenu du
// siège, tout compris : évolutions, élan, escadrille, modules).
// DURÉE DE COMBAT ESTIMÉE = bm / bdps → ATTENDU ≥ 90 s pour chaque boss ;
// RAPPORT bm/bm0 → ATTENDU ≥ 3 (le plancher). `bbn` = boss vivants (=1).
// SIMULATION SEULE par défaut (&norender) ; pool PAR≤4. Le bot qui ne tue
// PLUS les boss est ASSUMÉ : le chrono (180/210 s) et le filet s'appliquent.
// Usage : node tools/x23b-stand.cjs [vagues,ex:5,10]   (WAVE_T=900 PAR=4 …)
const { runPool, gotoReady, MAX_PAR } = require('./pool.cjs');

const WAVES = (process.argv[2] ?? '5,10,15,20,25').split(',').map(Number).filter((n) => n > 0);
const NR = !process.env.RENDER;                                     // SIMULATION SEULE par défaut
const WAVE_T = parseInt(process.env.WAVE_T ?? '900', 10) || 900;    // sièges LONGS (chrono 180 s + farm)
const WALL = Math.max(60, parseInt(process.env.WALL ?? '240', 10) || 240); // budget RÉEL par vague (s)
const WALL_MAX = Math.max(120, parseInt(process.env.WALL_MAX ?? '900', 10) || 900); // mur GLOBAL (s)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** UNE vague de palier — SA PROPRE page du pool. Retourne sa ligne. */
async function standBoss(ctx, w, deadline) {
  const { page, port, log } = ctx;
  await gotoReady(page, `http://localhost:${port}/?bench&wave=${w}&aim&build=max&waveT=${WAVE_T}${NR ? '&norender' : ''}`);
  await page.evaluate(() => document.querySelector('#play-btn').click());

  let t0Spawn = null, kind = '—';                 // l'arrivée du boss (horloge de JEU `p.t`)
  let bm = 0, bm0 = 0, bbnMax = 1;                // les PV du siège + LA RÉFÉRENCE 0.36.0
  let full = null, last = null;                   // échantillon à fenêtre PLEINE (≥ 60 s) / dernier bdps > 0
  const t0real = Date.now();
  while (Date.now() - t0real < WALL * 1000 && Date.now() < deadline) {
    const p = await page.evaluate(() => window.__probe()).catch(() => null);
    if (!p) { await sleep(200); continue; }
    if (p.bm > 0) {
      kind = p.bk; bm = p.bm; bm0 = p.bm0 ?? 0;
      bbnMax = Math.max(bbnMax, p.bbn ?? 1);
      if (t0Spawn == null) t0Spawn = p.t;
      const alive = p.t - t0Spawn;                // secondes de JEU depuis l'ARRIVÉE du boss
      if (p.bdps > 0) { last = p.bdps; if (alive >= 60 && !full) full = { bdps: p.bdps, alive: +alive.toFixed(0) }; }
      // LE BANC ACHÈTE COMME LA FULLRUN (atelier MAX dès 30 ●, FARM dès 400 ●)
      if (p.fa && p.of >= 400) await page.evaluate(() => document.querySelector('#farm-btn').click()).catch(() => {});
      else if (p.of >= 30) await page.evaluate(() => {
        const m = document.querySelector('#atelier-mode');
        for (let i = 0; i < 2 && m.textContent.trim() !== 'MAX'; i++) m.click();
        for (const r of document.querySelectorAll('#atelier-body .atl-row:not(.off)')) r.click();
      }).catch(() => {});
    } else if (t0Spawn != null) break;            // le siège est TOMBÉ (ou exilé puis clos par le budget)
    if (p.st === 'gameover') break;               // run morte — on rapporte l'échantillon vu
    await sleep(250);
  }
  const dps = (full ? full.bdps : last) || null; // l'échantillon PLEIN d'abord (fenêtre 60 s remplie)
  const est = bm > 0 && dps ? +(bm / dps).toFixed(1) : null;
  const ratio = bm > 0 && bm0 > 0 ? +(bm / bm0).toFixed(2) : null;
  const row = { vague: w, kind, bm, bm0, ratio, dps, est, full: !!full, bbnMax };
  const ms = ((Date.now() - t0real) / 1000).toFixed(1);
  log(`⚔ STAND vague ${String(w).padStart(2)} (${kind}) — maxHp ${bm} · réf 0.36.0 ${bm0} (×${ratio ?? '—'}) · ` +
    `dps soutenu ${dps ?? '—'}${full ? '' : '(PARTIEL — fenêtre < 60 s)'} · ESTIMÉ ${est ?? '—'} s (${ms} s réelles)`);
  return row;
}

(async () => {
  const T0 = Date.now();
  const deadline = T0 + WALL_MAX * 1000;
  const res = await runPool(WAVES.map((w) => ({ name: `stand ${w}`, run: (ctx) => standBoss(ctx, w, deadline) })),
    { protocolTimeout: 600_000 });

  console.log('\nTABLEAU JOUEUR FORT — vague · type · maxHp X23b-BIS · réf 0.36.0 (rapport) · DPS soutenu · durée ESTIMÉE');
  for (let i = 0; i < WAVES.length; i++) {
    const r = res[i]; if (!r || r.__error) { console.log(`  ${String(WAVES[i]).padStart(3)} · JOB CASSÉ`); continue; }
    console.log(`  ${String(r.vague).padStart(3)} · ${(r.kind ?? '—').padEnd(12)} · ${String(r.bm).padStart(9)} PV · ` +
      `${String(r.bm0).padStart(9)} réf (×${String(r.ratio ?? '—').padEnd(5)}) · ${String(r.dps ?? '—').padStart(9)}/s · ` +
      `${String(r.est ?? '—').padStart(7)} s${r.full ? '' : ' ⚠ partiel'}`);
  }
  const ok = res.filter((r) => r && !r.__error);
  const badEst = ok.filter((r) => !(r.est >= 90));       // NaN compris : NON MESURE = ÉCHEC
  const badRatio = ok.filter((r) => !(r.ratio >= 3));
  const badBbn = ok.filter((r) => r.bbnMax > 1);
  console.log(`\nJOUEUR FORT ${badEst.length === 0 ? 'OK — chaque boss ≥ 90 s estimés' : `⚠ ${badEst.length}boss sous 90 s`} · ` +
    `${badRatio.length === 0 ? 'OK — plancher ×3 (0.36.0) tenu partout' : `⚠ ${badRatio.length} boss sous ×3`} · ` +
    `${badBbn.length === 0 ? 'OK — UN seul boss vivant' : `⚠ ${badBbn.length} vague(s) avec >1 boss`} · ` +
    `total ${((Date.now() - T0) / 1000).toFixed(0)} s réelles pour ${WAVES.length} vagues (${NR ? '&norender' : 'RENDER'}, pool PAR=${MAX_PAR}).`);
})().catch((e) => { console.error(e); process.exit(1); });

// ——— X16N SONDE : « LE CORPS MORD À CHAQUE SECONDE DU COMBAT » ————————————
// Les verrous X16h sont MORTS (X16n §1) : plus aucune seconde d'invincibilité
// ne doit survivre. LE JEU journalise chaque seconde de JEU (sonde `bsl` —
// école `wl`, X16o : à ×750 les sondes externes sautaient des secondes) :
// dégât mordu (CORPS + GÉNÉRATEURS — le bouclier se mord lui-même pendant les
// ondes de phase) et tir actif. Une seconde à 0 dégât ALORS QUE LE JOUEUR
// TIRE = RÉGRESSION. Sont comptées les secondes du DERNIER boss de la vague
// (le journal repart à chaqueboss — c'est LE combat qui doit mordres).
// Usage : node tools/x16n-sec.cjs [vagues=5,20] [timeout_s par vague=180]
const { runPool, gotoReady } = require('./pool.cjs');

const WAVES = (process.argv[2] ?? '5,20').split(',').map(Number).filter((n) => n > 0);
const TIMEOUT = Math.max(60, parseInt(process.argv[3] ?? '180', 10) || 180);
const PORT = Number((process.argv.find((a) => a.startsWith('port=')) ?? 'port=8080').slice(5));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** UNE vague : on joue jusqu'à la chute (ou au plafond), puis le JOURNAL du
 *  dernier boss est lu — chaque seconde doit porter son dégât. */
async function probeSec(ctx, w, deadline) {
  const { page, log, errs } = ctx;
  await gotoReady(page, `http://localhost:${PORT}/?bench&wave=${w}&aim&build=max&waveT=2400&norender`);
  await page.evaluate(() => document.querySelector('#play-btn').click());
  let sawBoss = false, died = false, bars = null, sgt = 0, brk = 0, lastFails = -1, exils = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < TIMEOUT * 1000 && Date.now() < deadline) {
    const p = await page.evaluate(() => window.__probe()).catch(() => null);
    if (!p) break;
    if (lastFails < 0 && p.bf0 != null) lastFails = p.bf0;
    if (p.bm > 0) { sawBoss = true; bars = p.nbr ?? null; brk = Math.max(brk, p.brk ?? 0); }
    if ((p.sgt ?? -1) > sgt) sgt = p.sgt;
    if (sawBoss && p.bm === 0) { // le siège est vide : MORT — ou EXILÉ par son chrono
      if ((p.bf0 ?? 0) > lastFails) { lastFails = p.bf0; exils++; } // …un exil : le SIÈGE SUIVANT se lit
      else { died = true; break; }
    }
    if ((p.ws ?? 0) > 0 || p.st === 'gameover') break;   // plafond / run morte
    await sleep(80);
  }
  const p2 = await page.evaluate(() => window.__probe()).catch(() => null);
  const journal = (p2?.bsl ?? []).filter((e) => typeof e.d === 'number');
  const zero = journal.filter((e) => e.d <= 0 && e.f);   // 0 dégât PENDANT UN TIR
  let worst = 0, run = 0;
  for (const e of journal) { if (e.d <= 0 && e.f) { run++; if (run > worst) worst = run; } else run = 0; }
  log(`⏱ vague ${w} — ${journal.length} s de combat journalisées · barres ×${bars ?? '—'} (vides : ${brk}) · ` +
    `sous bouclier ${sgt.toFixed(1)} s · exils : ${exils} · SECONDES A 0 DÉGÂT (au tir) : ${zero.length}${died ? ' · ☠ TOMBÉ' : ' · (mur du banc)'}` +
    `${zero.length ? ` (pire série : ${worst} s)` : ' ✓ CHAQUE SECONDE MORD'}${errs.length ? ` · err ${errs.length}` : ''}`);
  return { vague: w, secs: journal.length, zero: zero.length, worst, bars, sgt: +sgt.toFixed(1), died, exils, errs: errs.length };
}

(async () => {
  const T0 = Date.now();
  const deadline = T0 + (TIMEOUT + 120) * 1000;
  const res = await runPool(WAVES.map((w) => ({ name: `sec ${w}`, run: (ctx) => probeSec(ctx, w, deadline) })),
    { port: PORT, protocolTimeout: (TIMEOUT + 240) * 1000 });
  const bad = res.filter((r) => r && !r.__error && r.zero > 0);
  console.log(`\nSONDE X16n — ${bad.length === 0 ? '✓ AUCUNE SECONDE MUETTE (chaque dégât compte)' : `⚠ ${bad.length} vague(s) avec des secondes à 0 dégât`}` +
    ` · total ${((Date.now() - T0) / 1000).toFixed(0)} s réelles (&norender, pool PAR).`);
})().catch((e) => { console.error(e); process.exit(1); });

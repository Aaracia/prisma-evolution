// ——— X16N CAPTURES : LES BARRES EMPILÉES + LE BOUCLIER À GÉNÉRATEURS ———————
// · docs/x16n-barres.png    — la barre ×12 (vague 20 → N = 12) avec au moins
//   UNE barre vidée : la couleur SUIVANTE se voit derrière (piste sombre).
// · docs/x16n-bouclier.png — la phase 3 : TROIS générateurs sur leurs ancres,
//   les liens lumineux vers le cœur et le voile hexagonal sur la coque.
// RENDU (pas de &norender — la capture doit SE VOIR), speed=4 pour aller vite.
// Usage : node tools/x16n-shot.cjs [port=8091]
const { runPool, gotoReady } = require('./pool.cjs');

const PORT = Number((process.argv.find((a) => a.startsWith('port=')) ?? 'port=8080').slice(5));
const SHOTS = [
  { name: 'barres', wave: 20, file: 'docs/x16n-barres.png', when: (p) => (p.brk ?? 0) >= 1 && p.bh > 0, why: '×12 avec une barre vidée' },
  { name: 'bouclier', wave: 5, file: 'docs/x16n-bouclier.png', when: (p) => (p.gn ?? 0) === 3 && p.bh > 0, why: 'phase 3 : 3 générateurs (vague 5 — la phase 3 y est ATTEINTE en secondes de combat, pas au mur du TISSERAND)' },
];

/** UNE capture : on joue jusqu'à la condition, puis ON DRAW (une frame de
 *  rendu — le canvas vit) et le #stage part en PNG. */
async function shoot(ctx, shot, deadline) {
  const { page, log } = ctx;
  await gotoReady(page, `http://localhost:${PORT}/?bench&wave=${shot.wave}&aim&build=max&speed=4`);
  await page.evaluate(() => document.querySelector('#play-btn').click());
  const t0 = Date.now();
  let ok = false;
  while (Date.now() - t0 < 240_000 && Date.now() < deadline) {
    const p = await page.evaluate(() => window.__probe()).catch(() => null);
    if (p && shot.when(p)) { ok = true; break; }
    if ((p?.ws ?? 0) > 0 || p?.st === 'gameover') break;
    await new Promise((r) => setTimeout(r, 200));
  }
  if (!ok) { log(`📷 ${shot.name} — CONDITION MANQUÉE (${shot.why})`); return { ...shot, ok: false }; }
  const el = await page.$('#stage'); // le DOM complet : bande du boss comprise
  if (el) await el.screenshot({ path: shot.file }); else await page.screenshot({ path: shot.file });
  log(`📷 ${shot.name} → ${shot.file} (${shot.why}) en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return { ...shot, ok: true };
}

(async () => {
  const T0 = Date.now();
  const res = await runPool(SHOTS.map((s) => ({ name: s.name, run: (ctx) => shoot(ctx, s, T0 + 420_000) })),
    { port: PORT, protocolTimeout: 420_000 });
  const bad = res.filter((r) => !r || r.__error || !r.ok); // JOB CASSÉ = capture MANQUÉE
  console.log(`\nCAPTURES X16n — ${bad.length === 0 ? '✓ les deux PNG écrits' : `⚠ ${bad.length} capture(s) manquée(s)`}` +
    ` · total ${((Date.now() - T0) / 1000).toFixed(0)} s réelles (rendu speed=4, pool PAR).`);
})().catch((e) => { console.error(e); process.exit(1); });

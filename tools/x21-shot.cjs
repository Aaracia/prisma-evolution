// ——— X21 CAPTURES : LA BARRE DE BOSS —————————————————————————————————————
// S2 : les captures « hud » (chevrons d'ÉLAN) et « surcharge » (l'onde) sont
// MORTES — les deux systèmes n'existent plus ; la sonde window.__sur aussi.
// · docs/x21-barre.png     — la barre de boss X21 : piste pleine largeur,
//   UNE couleur pleine, la SUIVANTE en fond, « ×N » visible.
// RENDU (pas de &norender — la capture doit SE VOIR). Usage :
//   node tools/x21-shot.cjs [port=8094]
const { runPool, gotoReady } = require('./pool.cjs');

const PORT = Number((process.argv.find((a) => a.startsWith('port=')) ?? 'port=8094').slice(5));
const SHOTS = [
  { name: 'barre', wave: 20, speed: 4, file: 'docs/x21-barre.png', el: '#stage',
    when: (p) => (p.bh ?? 0) > 0 && (p.nbr ?? 0) >= 2 && p.bh < (p.bm || 1e9) * 0.85,
    why: 'boss multi-barres À MI-BARRE : couleur COURANTE unie + SUIVANTE en fond' },
];

/** UNE capture : on joue jusqu'à la condition, puis ON DRAW et l'élément
 *  demandé part en PNG. */
async function shoot(ctx, shot, deadline) {
  const { page, log } = ctx;
  await gotoReady(page, `http://localhost:${PORT}/?bench&wave=${shot.wave}&aim${shot.build ?? ''}&speed=${shot.speed}`);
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
  const el = await page.$(shot.el); // le DOM demandé : HUD complet / l'aire de jeu
  if (el) await el.screenshot({ path: shot.file }); else await page.screenshot({ path: shot.file });
  log(`📷 ${shot.name} → ${shot.file} (${shot.why}) en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return { ...shot, ok: true };
}

(async () => {
  const T0 = Date.now();
  const res = await runPool(SHOTS.map((s) => ({ name: s.name, run: (ctx) => shoot(ctx, s, T0 + 420_000) })),
    { port: PORT, protocolTimeout: 420_000 });
  const bad = res.filter((r) => !r.ok).length;
  console.log(bad ? `\nX21 CAPTURES — ${bad} manquante(s).` : '\nX21 CAPTURES ✓ (barre)');
})();

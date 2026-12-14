// ——— X22 CAPTURES : L'ESCADRILLE EN PIQUÉ, LA STATION ET SES PETITS ————————
// · docs/x22-escadrille.png — les AILIERS sont partis en PIQUÉ : flèches de
//   patron au sol, traînées colorées (l'annonce « PIQUÉ » passe après).
// · docs/x22-station.png    — la STATION (l'ancien COLOSSE) lâche ses petits :
//   trappes sous la coque + nuées/drifters/zigzags autour d'elle.
// RENDU (pas de &norender). Usage : node tools/x22-shot.cjs [port=8095]
const { runPool, gotoReady } = require('./pool.cjs');

const PORT = Number((process.argv.find((a) => a.startsWith('port=')) ?? 'port=8095').slice(5));
const SHOTS = [
  { name: 'escadrille', wave: 8, speed: 4, file: 'docs/x22-escadrille.png', el: '#stage',
    when: (p) => (p.rdx ?? 0) === 1 && (p.rcx ?? -1) > 60 && (p.rcy ?? -1) > 40, why: 'le piqué EN COURS — la meute en V traverse l\'écran' },
  { name: 'station', wave: 8, speed: 4, file: 'docs/x22-station.png', el: '#stage',
    when: (p) => (p.sty ?? -1) > 125 && (p.skn ?? 0) > 3, why: 'la STATION stabilisée ET ses petits lâchés' },
];

/** UNE capture : on joue jusqu'à la condition, puis l'élément demandé part
 *  en PNG (école x21-shot — pas de pause : la capture EST l'instant). */
async function shoot(ctx, shot, deadline) {
  const { page, log } = ctx;
  await gotoReady(page, `http://localhost:${PORT}/?bench&wave=${shot.wave}&aim&speed=${shot.speed}`);
  await page.evaluate(() => document.querySelector('#play-btn').click());
  await page.evaluate(() => window.__x22heroes(4)); // héros posés : escadrille + lâchers VIVANTS
  const t0 = Date.now();
  let ok = false;
  while (Date.now() - t0 < 240_000 && Date.now() < deadline) {
    const p = await page.evaluate(() => window.__probe()).catch(() => null);
    if (p && shot.when(p)) { ok = true; break; }
    await new Promise((r) => setTimeout(r, 120));
  }
  if (!ok) { log(`📷 ${shot.name} — CONDITION MANQUÉE (${shot.why})`); return { ...shot, ok: false }; }
  const el = await page.$(shot.el); // l'aire de jeu : les flèches et la station doivent SE VOIR
  if (el) await el.screenshot({ path: shot.file }); else await page.screenshot({ path: shot.file });
  log(`📷 ${shot.name} → ${shot.file} (${shot.why}) en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return { ...shot, ok: true };
}

(async () => {
  const T0 = Date.now();
  const res = await runPool(SHOTS.map((s) => ({ name: s.name, run: (ctx) => shoot(ctx, s, T0 + 420_000) })),
    { port: PORT, protocolTimeout: 420_000 });
  const bad = res.filter((r) => !r.ok).length;
  console.log(bad ? `\nX22 CAPTURES — ${bad} manquante(s).` : '\nX22 CAPTURES ✓ (escadrille · station)');
})();

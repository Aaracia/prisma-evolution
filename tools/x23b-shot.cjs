// ——— X23b CAPTURES : LE BOUTON ROND « ESCADRILLE » PRÊT + LA VAGUE 8 —————————
// · docs/x23b-hud.png   — le bouton ROND ✈ en BAS À DROITE de l'aire, PRÊT
//   (anneau plein + pulsation DORÉE) — la barre du haut X22 dégagée.
// · docs/x23b-vague.png — l'ÉCRAN en vague 8 : le plafond d'ennemis (≈ 30) et
//   la transition par écran vide tiennent l'aire LISIBLE.
// RENDU (pas de &norender) — école x23-shot.cjs. Usage : node tools/x23b-shot.cjs [port=8095]
const { runPool, gotoReady } = require('./pool.cjs');

const PORT = Number((process.argv.find((a) => a.startsWith('port=')) ?? 'port=8095').slice(5));
const SHOTS = [
  // — LE BOUTON PRÊT : des ennemis À L'ÉCRAN derrière (la jauge pleine tient —
  //   sans &aim personne ne l'appelle) ; anneau PLEIN + doré pulsant VISIBLES.
  // X23b-BIS : le brief demande la capture « bouton prêt, 390 PX » — LE VIEWPORT
  // MOBILE (390×844) : « rien ne déborde à 390 px comme en plein écran » (⑤).
  { name: 'hud', wave: 8, speed: 2, aim: false, heroes5: true, vw: 390, file: 'docs/x23b-hud.png',
    when: (p) => (p.t ?? 0) >= 6 && (p.rga ?? 0) >= 1 && !(p.rdx ?? 0), why: 'le bouton rond « ESCADRILLE » PRÊT — anneau plein, doré pulsant (390 px)' },
  // — LA VAGUE 8 : t ≥ 6 s de jeu ET l'aire peuplée (plafond X23b ≈ 30 — le
  //   seuil suit : ≥ 60 % du plafond, les bandeaux sont tombés).
  { name: 'vague', wave: 8, speed: 2, aim: true, file: 'docs/x23b-vague.png',
    when: (p) => (p.t ?? 0) >= 6 && (p.en ?? 0) >= 18 && !(p.rdx ?? 0), why: 'la vague 8 — densité lisible (plafond ≈ 30)' },
];

/** UNE capture : on joue jusqu'à la condition, puis LA PAGE part en PNG. */
async function shoot(ctx, shot, deadline) {
  const { page, log } = ctx;
  if (shot.vw) await page.setViewport({ width: shot.vw, height: 844 }); // X23b-BIS : capture MOBILE (le brief : « 390 px »)
  await gotoReady(page, `http://localhost:${PORT}/?bench&wave=${shot.wave}${shot.aim ? '&aim' : ''}&speed=${shot.speed}`);
  await page.evaluate(() => document.querySelector('#play-btn').click());
  if (shot.heroes5) await page.evaluate(() => window.__x18hero5()); // les CINQ héros engagés → l'appel est PRÊT
  const t0 = Date.now();
  let ok = false;
  while (Date.now() - t0 < 240_000 && Date.now() < deadline) {
    const p = await page.evaluate(() => window.__probe()).catch(() => null);
    if (p && shot.when(p)) { ok = true; break; }
    await new Promise((r) => setTimeout(r, 120));
  }
  if (!ok) { log(`📷 ${shot.name} — CONDITION MANQUÉE (${shot.why})`); return { ...shot, ok: false }; }
  await page.screenshot({ path: shot.file }); // LA PAGE ENTIÈRE : HUD + bouton rond + aire de jeu
  log(`📷 ${shot.name} → ${shot.file} (${shot.why}) en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return { ...shot, ok: true };
}

(async () => {
  const T0 = Date.now();
  const res = await runPool(SHOTS.map((s) => ({ name: s.name, run: (ctx) => shoot(ctx, s, T0 + 540_000) })));
  for (const r of res) console.log(`${r.ok ? '✓' : '✗'} ${r.name} → ${r.file}`);
  console.log(`Captures X23b finies en ${((Date.now() - T0) / 1000).toFixed(0)} s.`);
})();

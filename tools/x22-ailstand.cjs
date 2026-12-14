// ——— X22 — LE STAND DES AILIERS : la DPS PASSIF MESURÉE (sonde `dpp`) ———
// AVANT X22 : les héros tirent EN CONTINU depuis leur formation. APRÈS : ce
// sont des PASSAGES DE PIQUÉ (escadrille). MÊME build, MÊME fenêtre de mesure :
// la contribution des ailiers se lit dans dmgPas (les tirs ps = passifs).
// Usage : node tools/x22-ailstand.cjs [secs=12] [port=8080]
const puppeteer = require('puppeteer-core');
const { findShell } = require('./pool.cjs');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const SECS = Number(process.argv[2] ?? 12);

// Une fenêtre de mesure : pose le build, échantonne dpp/deux fois.
async function window(page, heroes) {
  await page.evaluate((h) => window.__x22heroes(h), heroes);
  const a = await page.evaluate(() => { const p = window.__probe(); return { t: p.t, dpp: p.dpp }; });
  await wait(SECS * 1000);
  const b = await page.evaluate(() => { const p = window.__probe(); return { t: p.t, dpp: p.dpp }; });
  const dt = b.t - a.t;
  return { dps: +((b.dpp - a.dpp) / dt).toFixed(2), dt: +dt.toFixed(1) };
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 180000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'],
  });
  const port = Number(process.argv[3] ?? 8080);
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('[x22-ailstand] ERREUR PAGE :', e.message));
  await page.goto(`http://localhost:${port}/?bench&stand`, { waitUntil: 'load' });
  await page.evaluate(() => document.querySelector('#play-btn').click());
  await wait(2500); // échauffement : l'anneau de DPS se remplit
  const zero = await window(page, 0);   // rien de débloqué — le PLAFOND des autres passifs
  const full = await window(page, 200); // LES CINQ HÉROS au palier 200 — la contribution
  console.log(`[x22-ailstand] héros 0 → dpp ${zero.dps}/s (fenêtre ${zero.dt} s)`);
  console.log(`[x22-ailstand] héros 200 → dpp ${full.dps}/s (fenêtre ${full.dt} s) — CONTRIBUTION AILIERS = ${(full.dps - zero.dps).toFixed(2)}/s`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

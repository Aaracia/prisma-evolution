// X16a1 — SONDE DRAFT : le banc joue LA FLÈCHE en mortal+cards ; à la fin,
// lits `cd` (cartes tenues : id×NIVEAU) et `bd` (détail du build) de __probe.
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const os = require('os');
const path = require('path');
function findShell() {
  const root = path.join(os.homedir(), '.cache/puppeteer/chrome-headless-shell');
  for (const v of fs.readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('chrome-headless-shell introuvable');
}
(async () => {
  const browser = await puppeteer.launch({ executablePath: findShell(), protocolTimeout: 300000, args: ['--no-sandbox', '--window-size=600,800'] });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://localhost:8080/?bench&mortal&cards&sec=30&wave=16', { waitUntil: 'load' });
  await page.evaluate(() => document.querySelector('#play-btn').click());
  const t0 = Date.now();
  let row = null;
  while (Date.now() - t0 < 150000) {
    const st = await page.evaluate(() => ({ bench: window.__bench ?? null, probe: window.__probe ? window.__probe() : null }));
    if (st.probe && st.probe.state === 'draft') await page.evaluate(() => document.querySelector('#draft-cards .pick-row')?.click());
    if (st.probe && st.probe.state === 'upgrade') await page.evaluate(() => document.querySelector('#upgrade-cards .pick-row')?.click());
    if (st.probe && st.probe.state === 'doors') await page.evaluate(() => document.querySelector('#door-cards .door-btn')?.click());
    if (st.probe && st.probe.state === 'module') await page.evaluate(() => document.querySelector('#module-cards .pick-row')?.click());
    if (st.bench) { row = st.bench; break; }
    await new Promise((r) => setTimeout(r, 400));
  }
  const p = await page.evaluate(() => window.__probe());
  console.log('cartes tenues (id×niveau) :', p.cd || '(AUCUNE)');
  console.log('build : power', p.bp, '· détail [mod, up, CARTES]', JSON.stringify(p.bd));
  console.log('rapport :', row ? `erreurs ${row.erreurs} · fps ${row.fps_moyen}` : 'PAS DE RAPPORT');
  console.log('pageerrors :', errs.length ? errs.join(' | ') : 'aucune');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

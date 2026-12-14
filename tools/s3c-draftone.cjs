// S3c — REPRO HARNAIS : __draftOne('cadence') × 3 + clic (le flux de Claude ?)
// Usage : node tools/s3c-draftone.cjs
const puppeteer = require('puppeteer-core');
const fs = require('fs'); const os = require('os'); const path = require('path');
function findShell() {
  const root = path.join(os.homedir(), '.cache/puppeteer/chrome-headless-shell');
  for (const v of fs.readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  } throw new Error('chrome-headless-shell introuvable');
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: findShell(), protocolTimeout: 300_000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'] });
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[ERR]', e.message.slice(0, 200)));
  await p.goto('http://localhost:8080/?bench&aim&speed=4&ship=fleche', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn')?.click());
  for (let i = 0; i < 40; i++) { await wait(250);
    const st = await p.evaluate(() => window.__probe().st);
    if (st === 'playing') break; }
  for (let k = 1; k <= 3; k++) {
    const opened = await p.evaluate(() => { window.__draftOne('cadence'); return window.__probe().st; });
    await wait(300);
    const r = await p.evaluate(() => {
      const row = document.querySelector('#draft-cards [data-fiche="card:cadence"]');
      const mention = row?.querySelector('.pick-evo')?.textContent ?? '(pas de mention)';
      if (row) row.click();
      return { st: window.__probe().st, mention, took: !!row };
    });
    const fin = await p.evaluate(() => window.__x16d());
    console.log(`prise ${k} — écran « ${opened} » · ligne « ${r.took ? 'CADENCE' : 'ABSENTE'} » · mention « ${r.mention} »`);
    console.log(`         → takes « ${fin.takes} » · runEvo « ${fin.runEvo} »`);
    if (k < 3) { for (let i = 0; i < 40; i++) { await wait(250);
      const st = await p.evaluate(() => window.__probe().st); if (st === 'playing') break; } }
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

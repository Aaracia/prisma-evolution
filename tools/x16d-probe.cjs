// Diagnostic X16d — ouvre le stand d'UNE évolution et sonde l'état interne.
// Usage : node tools/x16d-probe.cjs laser [cible] [port]
const puppeteer = require('puppeteer-core');
const fs = require('fs'); const os = require('os'); const path = require('path');
function findShell() {
  const root = path.join(os.homedir(), '.cache/puppeteer/chrome-headless-shell');
  for (const v of fs.readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  } throw new Error('no shell');
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const id = process.argv[2] ?? 'laser';
  const cible = process.argv[3] ?? 'single';
  const browser = await puppeteer.launch({ executablePath: findShell(), protocolTimeout: 120000,
    args: ['--no-sandbox', '--window-size=600,800'] });
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[ERR]', e.message.slice(0, 200)));
  const SHIP = { laser: 'fleche', flammes: 'belier' }[id] ?? 'fleche';
  await p.goto(`http://localhost:8080/?bench&stand&ship=${SHIP}&build=moyen&cible=${cible}&evo=${id}`, { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  for (let i = 0; i < 12; i++) { await wait(500);
    const s = await p.evaluate(() => ({ pr: window.__probe(), e0: (() => { const e = window.__swarm.enemies[0]; return e ? { x: Math.round(e.x), y: Math.round(e.y), w: e.t.w, h: e.t.h } : null; })() }));
    const q = s.pr;
    console.log(`t=${q.t.toFixed(1)} sx=${q.sx} sy=${q.sy} en=${q.en} e0=${JSON.stringify(s.e0)} sd=${q.sd} dps=${q.dps} td=${q.td}`);
    if (q.t > 8) break;
  }
  await browser.close();
})();

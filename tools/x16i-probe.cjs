// Sonde X16i — que voient les sondes d'un banc vague-10 ? (debug du banc de vagues)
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
  throw new Error('shell?');
}
(async () => {
  const browser = await puppeteer.launch({ executablePath: findShell(), protocolTimeout: 120000,
    args: ['--no-sandbox', '--window-size=600,800'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('PAGEERR:', e.message.slice(0, 160)));
  const url = process.argv[2] ?? 'http://localhost:8080/?bench&wave=10&aim&ship=fleche&speed=4';
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => document.querySelector('#play-btn').click());
  for (let i = 0; i < 24; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    const p = await page.evaluate(() => (window.__probe ? window.__probe() : null));
    if (!p) { console.log(i, 'NO PROBE'); continue; }
    console.log(`t=${i}s st=${p.st} wave=${p.wave} t=${(p.t ?? -1).toFixed(1)} en=${p.en} kt=${p.kt} dk=${p.dk} fa=${p.fa}`);
    if (p.st !== 'playing') break;
  }
  await browser.close();
})();

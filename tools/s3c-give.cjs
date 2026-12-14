// S3c — TEST Fuite : __giveCard × 3 (la capture « comme un pick ») → évolution ?
// Usage : node tools/s3c-give.cjs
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
    if (await p.evaluate(() => window.__probe().st) === 'playing') break; }
  for (let k = 1; k <= 3; k++) {
    await p.evaluate(() => window.__giveCard('cadence'));
    const fin = await p.evaluate(() => window.__x16d());
    console.log(`__giveCard('cadence') ×${k} → takes « ${fin.takes} » · runEvo « ${fin.runEvo} »`);
  }
  const evo = await p.evaluate(() => window.__x16d().runEvo);
  console.log(evo === 'laser' ? 'OK — LA CAPTURE COMPTE (fuite bouchée)' : 'KO — la capture ne compte toujours pas');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

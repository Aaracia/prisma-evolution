// S3c — REPRO BANC AUTO : ?bench&aim (le harness CLASSE la 1ʳᵉ ligne tout seul)
// — journal de CHAQUE écran : carte prise, niveaux tenus, runEvo.
// Usage : node tools/s3c-auto.cjs [vagues]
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
  const waves = +(process.argv[2] ?? 25);
  const browser = await puppeteer.launch({ executablePath: findShell(), protocolTimeout: 600_000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'] });
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[ERR]', e.message.slice(0, 200)));
  await p.goto('http://localhost:8080/?bench&aim&speed=4&ship=fleche', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn')?.click());
  let lastCd = '';
  for (let i = 0; i < 1200; i++) {
    await wait(250);
    const r = await p.evaluate(() => {
      const pr = window.__probe();
      return { t: pr.t, st: pr.st, wv: pr.wave, cd: pr.cd, evo: window.__x16d().runEvo };
    });
    if (r.cd !== lastCd) { // un écran s'est résolu — la carte prise a changé
      const taken = r.cd.split(',').filter((x) => !lastCd.includes(x));
      console.log(`vague ${r.wave} · t=${r.t.toFixed(0)}s · NOUVEAUTÉS [${taken.join(' ')}] · runEvo « ${r.evo} »`);
      lastCd = r.cd;
    }
    if (r.wv >= waves) break;
  }
  const fin = await p.evaluate(() => ({ evo: window.__x16d(), cd: window.__probe().cd }));
  console.log(`final — cartes : ${fin.cd}`);
  console.log(`runEvo « ${fin.evo.runEvo} »`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

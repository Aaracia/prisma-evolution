// X16j — SONDE DE CADENCE : la MÊME bench (&bench&aim) à SPEED=1 et SPEED=4,
// lue au MÊME temps de jeu (benchT ≈ 40 s). Si &speed=N est transparent,
// `ro` (cadence effective) et `td` (dégâts totaux) doivent coïncider.
// Usage : node tools/x16j-cadence.cjs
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
  const browser = await puppeteer.launch({
    executablePath: findShell(), protocolTimeout: 600_000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'],
  });
  for (const speed of [1, 4]) {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.log('ERREUR PAGE :', e.message.slice(0, 120)));
    await page.goto(`http://localhost:8080/?bench&aim&speed=${speed}&sec=300`, { waitUntil: 'load' });
    await page.evaluate(() => document.querySelector('#play-btn')?.click());
    // Attendre benchT ≥ 40 s de JEU (l'horloge du banc fait foi, pas le mur).
    let p = null;
    for (let i = 0; i < 2000; i++) {
      await new Promise((r) => setTimeout(r, 100));
      p = await page.evaluate(() => window.__probe()).catch(() => null);
      if (!p) continue;
      if (p.t >= 40 && p.st === 'playing') break;
    }
    console.log(`SPEED=${speed} · benchT ${p.t.toFixed(1)} s · vague ${p.wave} · ro=${p.ro}/s · sh=${p.sh} · td=${p.td} · dps=${p.dps}`);
    await page.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

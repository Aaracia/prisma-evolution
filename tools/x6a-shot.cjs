// Capture X6a : LE HANGAR (les 5 vaisseaux ◆ + le PACTE DE CHALEUR) et, en
// jeu, le vaisseau ORBE (coque cercle, +1 vie). Même mécanique que x5c-shot
// (puppeteer-core + chrome-headless-shell du cache).
// → docs/x6a-hangar.png · docs/x6a-orbe.png
const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');

function findShell() {
  const root = path.join(process.env.HOME ?? '', '.cache/puppeteer/chrome-headless-shell');
  for (const v of fs.readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('chrome-headless-shell introuvable (~/.cache/puppeteer)');
}

// Un hangar « en vie » : des noyaux à dépenser, deux vaisseaux achetés,
// ORBE choisi, un pacte allumé — la capture doit se LIRE comme une partie.
const X6 = { noyaux: 210, owned: ['fleche', 'orbe'], ship: 'orbe', heat: { dense: true, sansfilet: true } };

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--window-size=680,920'],
  });

  // ——— 1. L'ÉCRAN HANGAR : les 5 vaisseaux + le pacte de chaleur ——————————
  const p1 = await browser.newPage();
  p1.on('pageerror', (e) => console.log('[hangar] ERREUR PAGE :', e.message));
  p1.on('console', (m) => { if (m.type() === 'error') console.log('[hangar] console.error :', m.text().slice(0, 200)); });
  await p1.setViewport({ width: 680, height: 920 });
  await p1.goto('http://localhost:8080/', { waitUntil: 'load' });
  await p1.evaluate((x6) => localStorage.setItem('geo-swarm-x6', JSON.stringify(x6)), X6);
  await p1.reload({ waitUntil: 'load' });
  await p1.evaluate(() => document.querySelector('#hangar-btn').click());
  await new Promise((r) => setTimeout(r, 400)); // laisse le panneau se rendre
  const out1 = path.join(__dirname, '..', 'docs', 'x6a-hangar.png');
  await p1.screenshot({ path: out1 });
  console.log('capture →', out1);
  await p1.close();

  // ——— 2. EN JEU AVEC L'ORBÉ : sa coque CERCLE + sa vie en plus ———————————
  const p2 = await browser.newPage();
  p2.on('pageerror', (e) => console.log('[orbe] ERREUR PAGE :', e.message));
  p2.on('console', (m) => { if (m.type() === 'error') console.log('[orbe] console.error :', m.text().slice(0, 200)); });
  await p2.setViewport({ width: 680, height: 920 });
  await p2.goto('http://localhost:8080/', { waitUntil: 'load' });
  await p2.evaluate((x6) => localStorage.setItem('geo-swarm-x6', JSON.stringify(x6)), X6);
  await p2.reload({ waitUntil: 'load' });
  await p2.evaluate(() => document.querySelector('#play-btn').click());
  await new Promise((r) => setTimeout(r, 3200)); // la vague 1 s'installe
  const out2 = path.join(__dirname, '..', 'docs', 'x6a-orbe.png');
  await p2.screenshot({ path: out2 });
  console.log('capture →', out2);
  await p2.close();

  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
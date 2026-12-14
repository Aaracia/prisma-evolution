// Captures + banc X16b — v0.30.1 « LES BOUCLIERS DEVIENNENT DES VIES EN PLUS ».
//   · docs/x16b-boucliers.png : le HUD avec 2 BOUCLIERS (hexagones bleus ⬢⬡
//     après les cœurs) + L'ARC BLEU élargi autour de la coque.
//   · LE BANC DU BRIEF : forcer 2 boucliers, laisser passer 3 ennemis au bas
//     → 2 boucliers perdus PUIS 1 vie (sonde __x16b / __x16bLand + __probe).
// Même mécanique que les x19-shot (puppeteer-core + chrome-headless-shell,
// serveur localhost:8080 — &bench&aim&mortal : le banc encaisse pour de vrai).
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

function findShell() {
  const root = path.join(process.env.HOME ?? '', '.cache/puppeteer/chrome-headless-shell');
  for (const v of fs.readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('chrome-headless-shell introuvable (~/.cache/puppeteer)');
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DOC = (f) => path.join(__dirname, '..', 'docs', f);

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 300000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x16b] ERREUR PAGE :', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('[x16b] console.error :', m.text().slice(0, 200)); });
  await p.setViewport({ width: 600, height: 800 });
  await p.goto('http://localhost:8080/?bench&aim&mortal', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn')?.click());
  for (let i = 0; i < 40; i++) { // l'état 'playing' arrive en ~1 s
    await wait(250);
    const st = await p.evaluate(() => (window.__probe ? window.__probe().st : null));
    if (st === 'playing') break;
  }

  // ——— LE BANC DU BRIEF : 2 boucliers, 3 atterrissages au bas ————————
  await p.evaluate(() => window.__x16b(2));
  const before = await p.evaluate(() => ({ bc: window.__probe().bc, lv: window.__probe().lv }));
  const log = [];
  for (let i = 1; i <= 3; i++) {
    await p.evaluate(() => window.__x16bLand());
    await wait(120);
    const s = await p.evaluate(() => ({ bc: window.__probe().bc, lv: window.__probe().lv, bsh: window.__probe().bsh }));
    log.push(`atterrissage ${i} → boucliers ${s.bc} · vies ${s.lv}`);
  }
  const ok = before.bc === 2 && log[1].includes('boucliers 0') && log[2].includes(`vies ${before.lv - 1}`);
  console.log('[x16b] état forcé :', JSON.stringify(before));
  for (const l of log) console.log('[x16b] ', l);
  console.log(ok ? '[x16b] BANC OK — 2 boucliers perdus PUIS 1 vie ✓'
                 : '[x16b] BANC ÉCHOUÉ — vérifier onLand (boucliers/vies)');

  // ——— LA CAPTURE : HUD avec 2 boucliers + l'arc bleu élargi —————————
  await p.evaluate(() => window.__x16b(2));
  await wait(600); // le desssin de l'arc + le HUD se posent
  await p.screenshot({ path: DOC('x16b-boucliers.png') });
  console.log('[x16b] capture → docs/x16b-boucliers.png');
  await browser.close();
  process.exit(ok ? 0 : 1);
})();

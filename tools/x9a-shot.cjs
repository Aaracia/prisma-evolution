// Captures X9a : « L'INFINI ET LES GRANDS NOMBRES » (1600×900).
//   1. docs/x9a-atelier.png — EN JEU à l'étage 2 (vague 17+) : le panneau
//      ATELIER REMPLI sous MON BUILD (achat par clics des lignes — l'or a
//      été crédité via __grantOr), or ● au HUD, grands nombres fmt.
//   2. docs/x9a-chrono.png — L'ARCHITECTE vivant : sa barre de VIE + la
//      barre de TEMPS dorée dessous, blessé à 40 % (__woundBoss).
// Même mécanique que x8a-shot (puppeteer-core + chrome-headless-shell).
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

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--window-size=1600,900'],
  });

  // ——— CAPTURE 1 : L'ATELIER REMPLI (état 'atelier' non — panneau LARGE) ———
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x9a] ERREUR PAGE :', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('[x9a] console.error :', m.text().slice(0, 200)); });
  await p.setViewport({ width: 1600, height: 900 });
  await p.goto('http://localhost:8080/?bench&wave=16', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await new Promise((r) => setTimeout(r, 2500)); // l'Architecte naît, les kills coulent
  // L'or paie : on crédite large, puis on CLIQUE les lignes (vrai chemin achat)
  // — une pause entre chaque clic laisse le panneau se recuire (signature 4 Hz).
  await p.evaluate(() => window.__grantOr(6000));
  for (let i = 0; i < 24; i++) { // lots aléatoires tant que l'or le permet
    await p.evaluate(() => {
      const rows = document.querySelectorAll('#atelier-body .atl-row:not(.off)');
      if (rows.length) rows[Math.floor(Math.random() * rows.length)].click();
    });
    await new Promise((r) => setTimeout(r, 160)); // le DOM a le temps de suivre
  }
  await new Promise((r) => setTimeout(r, 4000)); // les ailiés sont en vol, le décor fume
  const out1 = path.join(__dirname, '..', 'docs', 'x9a-atelier.png');
  await p.screenshot({ path: out1 });
  console.log('[x9a] probe atelier :', JSON.stringify(await p.evaluate(() => {
    const q = window.__probe(); return { of: q.of, og: q.og, al: q.al, wave: q.wave };
  })));

  // ——— CAPTURE 2 : L'ARCHITECTE — barre de vie + CHRONOMÈTRE dessous ———
  await p.goto('http://localhost:8080/?bench&wave=16', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await new Promise((r) => setTimeout(r, 4500)); // le boss est descendu en arène
  await p.evaluate(() => window.__woundBoss(0.4)); // blessé : la barre se lit
  await new Promise((r) => setTimeout(r, 700));    // un souffle : le chrono a bougé
  const out2 = path.join(__dirname, '..', 'docs', 'x9a-chrono.png');
  await p.screenshot({ path: out2 });
  console.log('[x9a] probe chrono :', JSON.stringify(await p.evaluate(() => {
    const q = window.__probe(); return { bk: q.bk, bm: q.bm, bh: q.bh, bl: q.bl };
  })));

  console.log('captures →', out1, '·', out2);
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
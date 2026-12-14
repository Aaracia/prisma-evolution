// Capture X6b : LE CODEX — onglet ENNEMIS (formes CUITes + compteurs de kills,
// les entrées dormantes en silhouette « ??? »). Même mécanique que x6a-shot
// (puppeteer-core + chrome-headless-shell du cache).
// → docs/x6b-codex.png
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

// Un codex « en vie » : une demi-douzaine de rencontres X2d, des kills sur les
// premières vagues, un mini-boss tombé — la capture doit se LIRE comme une partie.
const SEEN = 'drifter,nuue,zigzag,tank,splitter,raider,turret,bulbe,fantome,colosse';
const X6B = {
  kills: { drifter: 214, nuue: 97, zigzag: 63, tank: 21, splitter: 14, raider: 9, turret: 6, bulbe: 2, colosse: 3 },
  cards: ['deto', 'frenesie', 'canon'], // X14c2 : glas → canon (fusionné)
  bosses: ['monolith'],
  done: [],
  fresh: false,
};

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--window-size=680,920'],
  });

  const p1 = await browser.newPage();
  p1.on('pageerror', (e) => console.log('[codex] ERREUR PAGE :', e.message));
  p1.on('console', (m) => { if (m.type() === 'error') console.log('[codex] console.error :', m.text().slice(0, 200)); });
  await p1.setViewport({ width: 680, height: 920 });
  await p1.goto('http://localhost:8080/', { waitUntil: 'load' });
  await p1.evaluate(([seen, x6b]) => {
    localStorage.setItem('geo-swarm-codex', seen);
    localStorage.setItem('geo-swarm-codex-x6b', JSON.stringify(x6b));
  }, [SEEN, X6B]);
  await p1.reload({ waitUntil: 'load' });
  await p1.evaluate(() => document.querySelector('#codex-open-btn').click());
  await new Promise((r) => setTimeout(r, 400)); // laisse le panneau se rendre
  const out1 = path.join(__dirname, '..', 'docs', 'x6b-codex.png');
  await p1.screenshot({ path: out1 });
  console.log('capture →', out1);

  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
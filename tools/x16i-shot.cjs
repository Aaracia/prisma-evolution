// Captures X16i — v0.32.0 « LES ÉVOLUTIONS, VRAIS PICS DE PUISSANCE » :
// docs/x16i-<id>.png pour les 12 évolutions (1024×768 — le brief). Chaque
// capture : le banc FORCÉ (`&bench&evo=<id>` — le vaisseau de l'évolution, tir
// transformé) joué quelques secondes AVEC des ennemis (la vague court), pour
// que le NOUVEAU tir se voie EN ACTION sur eux (impacts visibles : gerbes du
// rayon, ondesdorées des bombes, arcs épaissis, éclats de gel…).
// Même mécanique que les x16d-shot (puppeteer-core + chrome-headless-shell,
// serveur localhost:8080). Usage : node tools/x16i-shot.cjs [port=8080]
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

// Le miroir de la table EVOLUTIONS (vaisseaux.js) — id → vaisseau + nom du fichier.
const EVOS = [
  ['laser', 'fleche'], ['aiguilles', 'fleche'],
  ['nuage', 'traqueur'], ['misis', 'traqueur'],
  ['eclairs', 'ricochet'], ['glace', 'ricochet'],
  ['flammes', 'belier'], ['ondeb', 'belier'],
  ['dronel', 'essaim'], ['drono', 'essaim'],
  ['onded', 'demolisseur'], ['cryo', 'demolisseur'],
];

(async () => {
  const PORT = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? '8080');
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 600000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=1024,768'],
  });
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x16i] ERREUR PAGE :', e.message));
  await p.setViewport({ width: 1024, height: 768 });

  for (const [id, ship] of EVOS) {
    await p.goto(`http://localhost:${PORT}/?bench&aim&mortal&ship=${ship}&evo=${id}`, { waitUntil: 'load' });
    await p.evaluate(() => document.querySelector('#play-btn')?.click());
    for (let i = 0; i < 40; i++) { // l'état 'playing' arrive en ~1 s
      await wait(250);
      const st = await p.evaluate(() => (window.__probe ? window.__probe().st : null));
      if (st === 'playing') break;
    }
    await wait(6500); // laisser le NOUVEAU tir vivre (ennemis + effets à l'écran)
    const f = DOC(`x16i-${id}.png`);
    await p.screenshot({ path: f });
    console.log(`[x16i] ${id} (${ship}) → docs/x16i-${id}.png`);
  }

  await browser.close();
  console.log('[x16i] 12 captures écrites dans docs/.');
})();

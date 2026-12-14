// Captures X11a — « QUATRE NOUVEAUX BOSS » + LE CORRECTIF DE MISE EN PAGE.
// · docs/x11a-layout-{900,1024,1280}.png : la fenêtre TESTE aux trois cibles
//   (l'aire de jeu garde la priorité ; < 1200 px, les panneaux vivent dans le
//   tiroir superposé fermé par défaut) ;
// · docs/x11a-{tisserand,hydre,prisme,eclipse}.png : chaque nouveau boss à
//   SON étage (vagues 20 / 25 / 30 / 40), combat engagé, pilote automatique.
// Même mécanique que les x10e-shot (puppeteer-core + chrome-headless-shell).
const puppeteer = require('puppeteer-core');
const path = require('path');

function findShell() {
  const root = path.join(process.env.HOME ?? '', '.cache/puppeteer/chrome-headless-shell');
  for (const v of require('fs').readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (require('fs').existsSync(p)) return p;
  }
  throw new Error('chrome-headless-shell introuvable (~/.cache/puppeteer)');
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DOC = (f) => path.join(__dirname, '..', 'docs', f);

// Les trois fenêtres du correctif : 900×1000, 1024×768 (la CIBLE tablette),
// 1280×800 — en PLEIN JEU, vague de boss (le HUD et les panneaux vivent).
const LAYOUT = [
  { w: 900, h: 1000 },
  { w: 1024, h: 768 },
  { w: 1280, h: 800 },
];

// Les quatre nouveaux boss, chacun À SON étage (la rotation X11a).
const BOSSES = [
  { wave: 20, name: 'tisserand' },
  { wave: 25, name: 'hydre' },
  { wave: 30, name: 'prisme' },
  { wave: 40, name: 'eclipse' },
];

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'],
  });

  for (const L of LAYOUT) { // ——— MISE EN PAGE
    const p = await browser.newPage();
    p.on('pageerror', (e) => console.log(`[layout ${L.w}] ERREUR PAGE :`, e.message));
    await p.setViewport({ width: L.w, height: L.h });
    await p.goto('http://localhost:8080/?bench&aim&wave=21', { waitUntil: 'load' });
    await p.evaluate(() => document.querySelector('#play-btn').click());
    await wait(2500); // vague en cours : HUD + (éventuel) tiroir à l'état DÉFAUT
    const probe = await p.evaluate(() => window.__probe());
    console.log(`[layout ${L.w}×${L.h}] vague ${probe.wave} · boss ${probe.bk}`);
    await p.screenshot({ path: DOC(`x11a-layout-${L.w}.png`) });
    console.log(`[layout] capture → docs/x11a-layout-${L.w}.png`);
    await p.close();
  }

  const p = await browser.newPage(); // ——— LES QUATRE BOSS
  p.on('pageerror', (e) => console.log('[x11a] ERREUR PAGE :', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('[x11a] console.error :', m.text().slice(0, 200)); });
  await p.setViewport({ width: 1280, height: 900 });
  await p.goto('http://localhost:8080/?bench&aim', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await wait(900);

  for (const s of BOSSES) {
    // __jumpTo(w) fait naître la vague w−1 après 1,2 s → on saute à w+1.
    await p.evaluate((w) => window.__jumpTo(w + 1), s.wave);
    await wait(7000); // bannière + descente du boss + premières mécaniques posées
    const probe = await p.evaluate(() => window.__probe());
    console.log(`[x11a] ${s.name} — vague ${probe.wave} · boss ${probe.bk} · PV ${probe.bh}/${probe.bm}`);
    await p.screenshot({ path: DOC(`x11a-${s.name}.png`) });
    console.log(`[x11a] capture → docs/x11a-${s.name}.png`);
  }

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

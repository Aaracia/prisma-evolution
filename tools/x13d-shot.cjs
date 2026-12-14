// Capture X13d (v0.22.5) — « LE JOUEUR TROUVE LE JEU TROP SIMPLE » : UNE image
// 1024×768, docs/x13d-vague20.png — la vague 20 AU MILIEU DE SA DESCENTE : une
// FORMATION LISIBLE qui avance (≥ 10 ennemis en vol, hauteur médiane dans
// l'aire), JAMAIS un écran vide ni une meute entassée au bord.
// Le capteur : window.__mid() (main.js) — la HAUTEUR MÉDIANE des ennemis EN
// VOL (marqueurs ▼ exclus : markT > 0 = pas encore entrés). On tire dès que la
// médiane traverse le palier de lecture [320 ; 640] avec assez de monde.
// RAPPELS (école x13c) : __jumpTo(w) fait naître la vague w−1 — on saute donc
// à 21. HORS BANC le vaisseau ne tire qu'en pointer.enfoncé : la souris RESTE
// ENFONCÉE au centre pendant toute la prise. puppeteer-core, même mécanique.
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

// Draine les écrans intermédiaires comme un joueur (mêmes clics que x13c).
async function drain(q) {
  await q.evaluate(() => {
    document.querySelector('#upgrade-cards .pick-row')?.click();
    document.querySelector('#draft-cards .pick-row')?.click();
    document.querySelector('#door-cards .door-btn')?.click();
    document.querySelector('#module-cards .pick-row')?.click();
  });
}

// Ouvre la page UNE fois : JOUER, saut vers la vague 21 (→ la vague 20 naît),
// puis le clic ENFONCÉ au centre du bas — le vaisseau Y RESTE et TIRE.
async function open(browser) {
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x13d] ERREUR PAGE :', e.message));
  await p.setViewport({ width: 1024, height: 768 });
  await p.goto('http://localhost:8080/', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await wait(500);
  await p.evaluate(() => window.__jumpTo(21)); // __jumpTo(w) → vague w−1
  await p.mouse.move(512, 690); // le vaisseau vole ICI (zone X13b) — et tire
  await p.mouse.down();
  return p;
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'],
  });

  // Chasse L'INSTANT DE LECTURE — PRISE IMMÉDIATE dès que la condition passe :
  //   1. la vague de BOSS (fa=0) : ≥ 4 en vol, médiane dans [300 ; 640] — le
  //      boss + son escorte descendent EN FORMATION ;
  //   2. en repli, la vague de FARM (chrono expiré — ≥ 10 en vol) : la horde
  //      ordinaire qui descend (21 ennemis à la vague 20 — le屏 n'est jamais vide).
  // Le chrono du TISSERAND (45 s) expire quasi toujours avant la prise : c'est
  // le repli qui fait LA capture — mais si le boss tombe, on le prend VIVANT.
  let p = await open(browser), shot = null;
  for (let i = 0; i < 640 && !shot; i++) {
    const pr = await p.evaluate(() => window.__probe());
    if (pr.st === 'gameover') { await p.close(); p = await open(browser); continue; }
    if (pr.st !== 'playing') { await drain(p); await wait(120); continue; }
    if (pr.wave === 20) {
      const mid = await p.evaluate(() => window.__mid());
      if (process.env.X13D_DEBUG) console.log(`[x13d] i=${i} fa=${pr.fa ?? 0} en=${pr.en} mid=${mid}`);
      const bossWave = (pr.fa ?? 0) === 0 && pr.en >= 4 && mid >= 300 && mid <= 640;
      const farmWave = (pr.fa ?? 0) === 1 && pr.en >= 10 && mid >= 320 && mid <= 640;
      if (bossWave || farmWave) { shot = { pr, mid }; await p.screenshot({ path: DOC('x13d-vague20.png') }); }
    }
    await wait(90);
  }
  console.log(shot
    ? `[x13d] capture ✓ docs/x13d-vague20.png — vague ${shot.pr.wave}${(shot.pr.fa ?? 0) === 1 ? ' (FARM — repli)' : ' · vague de BOSS'} · ${shot.pr.en} ennemis en vol · médiane y=${shot.mid}`
    : "[x13d] capture ✗ — la fenêtre de lecture n'est jamais arrivée");
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
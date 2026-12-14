// Capture X11c — « L'ARBRE DE COMPÉTENCES » (v0.20.2).
// · docs/x11c-arbre.png : l'onglet ARBRE ✧ du chantier — 5 colonnes (les 5
//   patrons), 30 nœuds = la FORME de chaque patron, lignes de branche, et LA
//   ligne de survol qui lit un nœud (« effet actuel → suivant », règle X8a).
// Même mécanique que les x11b-shot (puppeteer-core + chrome-headless-shell).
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

// Un hangar CRÉDITÉ FAÇON X11c : une partie lancée — record vague 83 (8 ✧ de
// dizaines), 2 étages franchis, 7 sauts (2 ✧ de sauts) → des POINTS à placer,
// des branches DÉJÀ open (la LAME a 5 points en rangée 1 → la rangée 2 est
// ouverte), et LA RÉINITIALISER payante (déjà utilisée une fois → 10 ◆).
const X6 = JSON.stringify({
  noyaux: 268, noyTot: 900, owned: ['fleche'], ship: 'fleche', heat: {}, mastery: {},
  art: { lame: 2, sablier: 1 }, jumps: 7,
  pts: 6, deca: 8, etg: 2, jpt: 2, trst: 1,
  tree: { tri1a: 3, tri1b: 2, cer1a: 1, hex1a: 2 },
});

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'],
  });

  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x11c] ERREUR PAGE :', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('[x11c] console.error :', m.text().slice(0, 200)); });
  await p.setViewport({ width: 1280, height: 900 });
  await p.evaluateOnNewDocument((x6) => localStorage.setItem('geo-swarm-x6', x6), X6);
  await p.goto('http://localhost:8080/', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#hangar-btn').click());
  await wait(400);
  await p.evaluate(() => document.querySelector('.chantier-tab[data-tab="arbre"]').click());
  await wait(300);

  // Le SURVOL d'un nœud : la ligne lit « niveau → effet suivant » (règle X8a).
  await p.evaluate(() => {
    const n = document.querySelector('.tree-node[data-id="tri2a"]');
    if (n) n.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
  });
  await wait(200);

  const n = await p.evaluate(() => document.querySelectorAll('#arbre-cols .tree-node').length);
  const cols = await p.evaluate(() => document.querySelectorAll('#arbre-cols .tree-col').length);
  const hint = await p.evaluate(() => document.querySelector('#arbre-hint')?.textContent ?? '(ABSENT)');
  const reset = await p.evaluate(() => document.querySelector('#arbre-reset')?.textContent ?? '(ABSENT)');
  console.log(`[x11c] ARBRE — ${cols} colonnes · ${n} nœuds`);
  console.log(`[x11c] SURVOL tri2a : « ${hint.replace(/\s+/g, ' ').trim()} »`);
  console.log(`[x11c] BOUTON : « ${reset.trim()} »`);
  await p.screenshot({ path: DOC('x11c-arbre.png') });
  console.log('[x11c] capture → docs/x11c-arbre.png');

  await browser.close();
})();

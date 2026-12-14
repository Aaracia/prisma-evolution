// Capture X6c : LE CONTENU DES PATRONS — onglet CARTES du CODEX (toutes les
// cartes PAR PATRON, couleur de famille, badges tracés). Même mécanique que
// x6b-shot (puppeteer-core + chrome-headless-shell du cache) ; la vue
// s'AGRANDIT à la hauteur du contenu pour que la grille entière tienne.
// → docs/x6c-cartes.png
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

// Un codex « COMPLET » : TOUTES les cartes prises (rien de grisé « ??? ») —
// la capture doit se LIRE comme un inventaire de run, pas un catalogue.
const SEEN = 'drifter,nuue,zigzag,tank,splitter,raider,turret,bulbe,fantome,colosse';
const CARDS_ALL = [
  // X4a/X4b : les 25 simples + 6 DUOS
  'geo', 'deto', 'echo', 'orbs', 'sillage', 'vampire', 'frenesie', 'contrepnts',
  'chanceux', 'miroir', 'canon', 'doublecristal', 'epine', 'surcharge', // X14c2 : glas fusionné dans canon
  'coupcrit', 'acharn', 'barrier', 'riposte', 'gravite', 'stase', 'quadril',
  'essaim', 'entropie', // X14c2 : reaction fusionnée dans deto
  'fragm', 'bastion', 'salve', 'nuee', 'trounoir', 'echodef',
  // X6c : le contenu des patrons (22)
  'pointe', 'traque', 'hemorr', 'exec',
  'coquille', 'ressac', 'stase', 'contreonde',
  'fragments', 'poudre', 'eclats', 'mines', 'fusion',
  'cablage', 'relais', 'balise', 'essaimd', 'overclock',
  'tourbillon', 'etincelle', 'vortex', 'resonance',
];
const X6C = { kills: {}, cards: CARDS_ALL, bosses: ['monolith'], done: [], fresh: false };

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--window-size=680,920'],
  });

  const p1 = await browser.newPage();
  p1.on('pageerror', (e) => console.log('[cartes] ERREUR PAGE :', e.message));
  p1.on('console', (m) => { if (m.type() === 'error') console.log('[cartes] console.error :', m.text().slice(0, 200)); });
  await p1.setViewport({ width: 680, height: 920 });
  await p1.goto('http://localhost:8080/', { waitUntil: 'load' });
  await p1.evaluate(([seen, x6c]) => {
    localStorage.setItem('geo-swarm-codex', seen);
    localStorage.setItem('geo-swarm-codex-x6b', JSON.stringify(x6c));
  }, [SEEN, X6C]);
  await p1.reload({ waitUntil: 'load' });
  await p1.evaluate(() => document.querySelector('#codex-open-btn').click());
  await new Promise((r) => setTimeout(r, 300)); // laisse le panneau se rendre
  await p1.evaluate(() => document.querySelector('[data-tab="cartes"]').click());
  await new Promise((r) => setTimeout(r, 400)); // la grille + les badges se tracent
  // La capture doit contenir TOUTE la grille : le panneau SORT du cadre 3:4
  // (position statique, canvas de jeu masqué) et la vue s'agrandit à la
  // hauteur du contenu — sinon #codex-overlay (inset:0 sur le stage) ne
  // montrerait que ses ~870 px du haut.
  await p1.evaluate(() => {
    const ov = document.querySelector('#codex-overlay');
    const cv = document.querySelector('#game');
    ov.style.position = 'static';
    ov.style.inset = 'auto';
    if (cv) cv.style.display = 'none';
    // html/body figés à 100 % : la capture pleine page exigerait leur hausse.
    document.documentElement.style.height = 'auto';
    document.body.style.height = 'auto';
  });
  await new Promise((r) => setTimeout(r, 250)); // laisse le layout se recalculer
  console.log('[mesures]', JSON.stringify(await p1.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const m = (el) => el ? [el.offsetHeight, el.scrollHeight] : null;
    return { rows: document.querySelectorAll('.cx-row').length,
      body: m(document.body), shell: m(q('#game-shell')), stage: m(q('#stage')),
      ov: m(q('#codex-overlay')), bodyCodex: m(q('#codex-body')) };
  })));
  const out1 = path.join(__dirname, '..', 'docs', 'x6c-cartes.png');
  await p1.screenshot({ path: out1, fullPage: true }); // TOUTE la grille, du titre aux DUOS
  console.log('capture →', out1);

  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

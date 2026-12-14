// Capture X12a — « LECTURE D'ABORD » (v0.21.0), TROIS images en 1024×768 :
// · docs/x12a-saut.png     : L'ÉCRAN DÉDIÉ DU SAUT QUANTIQUE — « dégâts ×A →
//   ×B » EN GROS, la ligne du butin, SAUTER (or) / PAS ENCORE. Ni version ni
//   options ici (elles vivent dans la pause).
// · docs/x12a-vague41.png  : la vague 41 — les ÉTIQUETTES seules des ÉLITES,
//   JAMAIS plus de 3 (les plus proches du vaisseau), muettes 2 s puis fondu.
// · docs/x12a-arbre.png    : l'ARBRE ✧ — les NOMS sous les nœuds, un nœud
//   SÉLECTIONNÉ avec sa FICHE et son bouton « AMÉLIORER (1 ✧) ».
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

// Un hangar CRÉDITÉ FAÇON X11b-bis (le même que les captures de saut) — pour
// l'ARBRE, des ✧ À PLACER : 4 points et deux niveaux posés dans LA LAME.
const X6 = JSON.stringify({
  noyaux: 214, noyTot: 1004, owned: ['fleche'], ship: 'fleche', heat: {}, mastery: {},
  art: { lame: 3, orbe: 5, forge: 2, livre: 1 }, jumps: 3,
});

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'],
  });

  // ——— 1. L'ÉCRAN SAUT DÉDIÉ : vague 42 → le bouton HUD s'ouvre, on clique ———
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x12a] ERREUR PAGE :', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('[x12a] console.error :', m.text().slice(0, 200)); });
  await p.setViewport({ width: 1024, height: 768 });
  await p.evaluateOnNewDocument((x6) => localStorage.setItem('geo-swarm-x6', x6), X6);
  await p.goto('http://localhost:8080/?bench&aim', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await wait(600);
  await p.evaluate(() => window.__jumpTo(42)); // la vague 42 ouvre le SAUT (garde 40)
  await wait(2500);
  for (let i = 0; i < 40; i++) { // comme un joueur : drainer les écrans, puis SAUT
    const st = await p.evaluate(() => window.__probe().st);
    if (st === 'saut') break;
    if (st === 'playing') await p.evaluate(() => document.querySelector('#saut-btn').click());
    else await p.evaluate(() => {
      document.querySelector('#upgrade-cards .pick-row')?.click();
      document.querySelector('#draft-cards .pick-row')?.click();
      document.querySelector('#door-cards .door-btn')?.click();
      document.querySelector('#module-cards .pick-row')?.click();
    });
    await wait(250);
  }
  const recap = await p.evaluate(() => ({
    sub: document.querySelector('#saut-sub').textContent,
    big: document.querySelector('#saut-big').textContent,
    line: document.querySelector('#saut-line').textContent,
    go: document.querySelector('#saut-go').textContent,
    no: document.querySelector('#saut-no').textContent,
    ver: /v0\.\d/.test(document.querySelector('#saut-overlay').textContent),
  }));
  console.log(`[x12a] SAUT — « ${recap.sub} » · « ${recap.big} » · « ${recap.line} »`);
  console.log(`[x12a] SAUT — boutons : « ${recap.go} » / « ${recap.no} » · version affichée ici : ${recap.ver ? 'OUI (!)' : 'non ✔'}`);
  await p.screenshot({ path: DOC('x12a-saut.png') });
  console.log('[x12a] capture → docs/x12a-saut.png');

  // ——— 2. LA VAGUE 41 : les étiquettes — ÉLITES SEULS, ≤ 3, proches ————————
  // BANC SANS VISÉE (&aim tuait le boss d'étage et figeait la vague) : la
  // horde pousse, l'aire sature — LE cas de la vague 41 du retour joueur.
  const q = await browser.newPage();
  q.on('pageerror', (e) => console.log('[x12a-v41] ERREUR PAGE :', e.message));
  await q.setViewport({ width: 1024, height: 768 });
  await q.evaluateOnNewDocument((x6) => localStorage.setItem('geo-swarm-x6', x6), X6);
  await q.goto('http://localhost:8080/?bench', { waitUntil: 'load' });
  await q.evaluate(() => document.querySelector('#play-btn').click());
  await wait(600);
  await q.evaluate(() => window.__jumpTo(42)); // la vague 41 : horde dense, pas de boss
  let pr2 = null;
  for (let i = 0; i < 20; i++) { // attendre la vague 41 EN JOUANT avec des noms
    await wait(700);
    pr2 = await q.evaluate(() => window.__probe());
    if (pr2.st === 'playing' && pr2.wave >= 41 && pr2.lb >= 2) break;
    if (pr2.st !== 'playing') await q.evaluate(() => { // écrans intermédiaires : on draine
      document.querySelector('#upgrade-cards .pick-row')?.click();
      document.querySelector('#draft-cards .pick-row')?.click();
      document.querySelector('#door-cards .door-btn')?.click();
      document.querySelector('#module-cards .pick-row')?.click();
    });
  }
  await wait(2500); // LABEL_DELAY (2 s) : les noms du trio sont PLEINEMENT sortis
  pr2 = await q.evaluate(() => window.__probe());
  console.log(`[x12a-v41] vague ${pr2.wave} · ${pr2.en} ennemis · ${pr2.lc} éligibles (élite/boss) · ÉTIQUETTES VISIBLES : ${pr2.lb} (≤ 3)`);
  await q.screenshot({ path: DOC('x12a-vague41.png') });
  console.log('[x12a] capture → docs/x12a-vague41.png');

  // ——— 3. L'ARBRE ✧ : NOMS sous les nœuds, TOUCHER = FICHE (pas d'achat) ———
  const x6T = JSON.parse(X6); x6T.pts = 4; x6T.tree = { tri1a: 2 };
  const r = await browser.newPage();
  r.on('pageerror', (e) => console.log('[x12a-arbre] ERREUR PAGE :', e.message));
  await r.setViewport({ width: 1024, height: 768 });
  await r.evaluateOnNewDocument((x6) => localStorage.setItem('geo-swarm-x6', JSON.stringify(x6)), x6T);
  await r.goto('http://localhost:8080/', { waitUntil: 'load' });
  await r.evaluate(() => document.querySelector('#hangar-btn').click());
  await wait(400);
  await r.evaluate(() => document.querySelector('.chantier-tab[data-tab="arbre"]').click());
  await wait(300);
  const names = await r.evaluate(() => document.querySelectorAll('#arbre-cols .tree-name').length);
  console.log(`[x12a-arbre] NOMS sous les nœuds : ${names} (30 attendus)`);
  // TOUCHER un nœud (rangée 1, déverrouillée) = le CHOISIR — deux fois : le
  // niveau ne bouge PAS (un 2ᵉ toucher n'achète pas), la fiche reste posée.
  await r.evaluate(() => document.querySelector('#arbre-cols .tree-node').click());
  await wait(200);
  const pips1 = await r.evaluate(() => document.querySelector('.tree-node.sel .tree-pips i.on')?.parentElement ? [...document.querySelectorAll('.tree-node.sel .tree-pips i')].filter((i) => i.className === 'on').length : -1);
  await r.evaluate(() => document.querySelector('#arbre-cols .tree-node').click()); // un 2ᵉ TOUCHER
  await wait(200);
  const fiche = await r.evaluate(() => ({
    shown: !document.querySelector('#arbre-fiche').hidden,
    txt: document.querySelector('#arbre-fiche-txt').textContent.slice(0, 140),
    buy: document.querySelector('#arbre-buy').textContent,
    buyOn: !document.querySelector('#arbre-buy').disabled,
  }));
  const pips2 = await r.evaluate(() => [...document.querySelectorAll('.tree-node.sel .tree-pips i')].filter((i) => i.className === 'on').length);
  console.log(`[x12a-arbre] fiche posée : ${fiche.shown} · bouton « ${fiche.buy} » actif : ${fiche.buyOn}`);
  console.log(`[x12a-arbre] niveau avant/après un 2ᵉ toucher : ${pips1} → ${pips2} (identique ✔ = pas d'achat accidentel)`);
  console.log(`[x12a-arbre] fiche : « ${fiche.txt.replace(/\s+/g, ' ').trim()}… »`);
  await r.screenshot({ path: DOC('x12a-arbre.png') });
  console.log('[x12a] capture → docs/x12a-arbre.png');

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
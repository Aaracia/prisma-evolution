// Capture X11b-bis — « LE PRESTIGE DOIT PAYER » (v0.20.2).
// · docs/x11b-bis-reliquaire.png : l'onglet RELIQUAIRE avec sa TÊTE — le bonus
//   DE BASE des ◆ À VIE (« Tes 1 004 ◆ : dégâts ×21,1 · or ×21,1 »).
// · docs/x11b-bis-saut.png : L'ÉCRAN DE SAUT (état 'saut') avec « APRÈS LE
//   SAUT : DÉGÂTS ×A → ×B » — le calcul EXACT avec le gain du saut.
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

// Un hangar CRÉDITÉ FAÇON X11b-bis : 1 004 ◆ GAGNÉS À VIE (dont 214 encore en
// bourse) après trois sauts — l'état REALISTE qui affiche le bonus de base
// « ×21,1 » (1 + 0,02 × 1 004 = 21,08 → une décimale).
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

  // ——— LE RELIQUAIRE : sa TÊTE (bonus de base) AU-DESSUS des artefacts ———————
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x11b-bis] ERREUR PAGE :', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('[x11b-bis] console.error :', m.text().slice(0, 200)); });
  await p.setViewport({ width: 1280, height: 900 });
  await p.evaluateOnNewDocument((x6) => localStorage.setItem('geo-swarm-x6', x6), X6);
  await p.goto('http://localhost:8080/', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#hangar-btn').click());
  await wait(400);
  await p.evaluate(() => document.querySelector('.chantier-tab[data-tab="reliques"]').click());
  await wait(300);
  const head = await p.evaluate(() => document.querySelector('#hangar-relics .relic-base')?.textContent ?? '(TÊTE ABSENTE)');
  const n = await p.evaluate(() => document.querySelectorAll('#hangar-relics .relic-row').length);
  console.log(`[x11b-bis] RELIQUAIRE — tête : « ${head.replace(/\s+/g, ' ').trim()} » · ${n} artefacts`);
  await p.screenshot({ path: DOC('x11b-bis-reliquaire.png') });
  console.log('[x11b-bis] capture → docs/x11b-bis-reliquaire.png');

  // ——— L'ÉCRAN DE SAUT : vague 42 ≥ SAUT_SHOW_WAVE → le bouton est OUVERT ———
  const q = await browser.newPage();
  q.on('pageerror', (e) => console.log('[x11b-bis-saut] ERREUR PAGE :', e.message));
  await q.setViewport({ width: 1280, height: 900 });
  await q.evaluateOnNewDocument((x6) => localStorage.setItem('geo-swarm-x6', x6), X6);
  await q.goto('http://localhost:8080/?bench&aim', { waitUntil: 'load' });
  await q.evaluate(() => document.querySelector('#play-btn').click());
  await wait(600);
  await q.evaluate(() => window.__jumpTo(42)); // la vague 42 ouvre le SAUT (garde 40)
  await wait(3500); // bannière + horde naissante — le HUD doit porter les boutons
  const probe0 = await q.evaluate(() => window.__probe());
  const vis = await q.evaluate(() => !document.querySelector('#saut-btn').classList.contains('hidden'));
  console.log(`[x11b-bis] SAUT — vague ${probe0.wave} · bouton HUD visible : ${vis}`);
  // Cliquer le SAUT en drainant les écrans intermédiaires (comme un joueur).
  for (let i = 0; i < 40; i++) {
    const st = await q.evaluate(() => window.__probe().st);
    if (st === 'saut') break;
    if (st === 'playing') await q.evaluate(() => document.querySelector('#saut-btn').click());
    else await q.evaluate(() => {
      document.querySelector('#upgrade-cards .pick-row')?.click();
      document.querySelector('#draft-cards .pick-row')?.click();
      document.querySelector('#door-cards .door-btn')?.click();
      document.querySelector('#module-cards .pick-row')?.click();
    });
    await wait(250);
  }
  const recap = await q.evaluate(() => ({
    st: window.__probe().st,
    sub: document.querySelector('#overlay-sub').textContent,
    line: (document.querySelector('#overlay-text').textContent || '').split('\n')[0],
  }));
  console.log(`[x11b-bis] ÉCRAN DE SAUT (st=${recap.st}) — ${recap.sub}`);
  console.log(`[x11b-bis]                 — ${recap.line}`);
  await q.screenshot({ path: DOC('x11b-bis-saut.png') });
  console.log('[x11b-bis] capture → docs/x11b-bis-saut.png');

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

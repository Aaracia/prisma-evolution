// Capture X9b — LE PRESTIGE « SAUT QUANTIQUE » (v0.20.1).
// · docs/x11b-reliquaire.png : l'onglet RELIQUAIRE du CHANTIER NAVAL avec des
//   artefacts POSSEDÉS (le hangar est pré-amorcé via localStorage — la capture
//   montre « effet actuel → suivant » et les coûts ◆ lisibles).
// · docs/x11b-saut.png : la run EN JEU dès la vague 25 — les DEUX boutons
//   « ⟲ SAUT QUANTIQUE +N ◆ » (HUD + panneau droit) avec le gain D'AVANCE.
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

// Un hangar CRÉDITÉ : après deux sauts, on a des ◆ et des niveaux posés —
// c'est l'état REALISTE d'un joueur qui ouvre le RELIQUAIRE.
const X6 = JSON.stringify({
  noyaux: 214, owned: ['fleche'], ship: 'fleche', heat: {}, mastery: {},
  art: { lame: 3, orbe: 5, forge: 2, livre: 1 }, jumps: 2,
});

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'],
  });

  // ——— LE RELIQUAIRE (onglet ◆ du chantier)
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x11b] ERREUR PAGE :', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('[x11b] console.error :', m.text().slice(0, 200)); });
  await p.setViewport({ width: 1280, height: 900 });
  await p.evaluateOnNewDocument((x6) => localStorage.setItem('geo-swarm-x6', x6), X6);
  await p.goto('http://localhost:8080/', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#hangar-btn').click());
  await wait(400);
  await p.evaluate(() => document.querySelector('.chantier-tab[data-tab="reliques"]').click());
  await wait(300);
  const n = await p.evaluate(() => document.querySelectorAll('#hangar-relics .relic-row').length);
  console.log(`[x11b] RELIQUAIRE — ${n} artefacts listés`);
  await p.screenshot({ path: DOC('x11b-reliquaire.png') });
  console.log('[x11b] capture → docs/x11b-reliquaire.png');

  // ——— LE SAUT EN JEU : vague 25 = les DEUX boutons ouverts avec le gain
  await p.evaluate(() => document.querySelector('#back-btn').click()); // retour titre
  const q = await browser.newPage();
  q.on('pageerror', (e) => console.log('[x11b-saut] ERREUR PAGE :', e.message));
  await q.setViewport({ width: 1280, height: 900 });
  await q.evaluateOnNewDocument((x6) => localStorage.setItem('geo-swarm-x6', x6), X6);
  await q.goto('http://localhost:8080/?bench&aim', { waitUntil: 'load' });
  await q.evaluate(() => document.querySelector('#play-btn').click());
  await wait(600);
  await q.evaluate(() => window.__jumpTo(26)); // __jumpTo(w) fait naître w−1 → vague 25 = la Porte du SAUT
  await wait(4000); // bannière + horde naissante — le HUD doit porter les boutons
  const probe = await q.evaluate(() => window.__probe());
  console.log(`[x11b] SAUT — vague ${probe.wave} · boutons : ${await q.evaluate(() => !document.querySelector('#saut-btn').classList.contains('hidden') && !document.querySelector('#saut-side').classList.contains('hidden'))}`);
  await q.screenshot({ path: DOC('x11b-saut.png') });
  console.log('[x11b] capture → docs/x11b-saut.png');

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
// Capture X10d : « INSTRUMENT VECTORIEL » (la refonte de l'interface).
//   docs/x10d-jeu.png    — 1600×900, vague 10, build VARIÉ (paliers I/II/III
//   visibles dans la colonne des patrons, cartes du patron ouvert), onglet ATELIER.
//   docs/x10d-draft.png  — le draft en 3 cartes chanfreinées (filigrane forme).
//   docs/x10d-mobile.png — 390×844, tiroir « Build · Atelier » OUVERT.
// Même mécanique que les x10c-shot (puppeteer-core + chrome-headless-shell).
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

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--window-size=1600,900'],
  });

  // ——— 1. LE JEU (1600×900) : vague 10, build varié, onglet Atelier ———
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x10d] ERREUR PAGE :', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('[x10d] console.error :', m.text().slice(0, 200)); });
  await p.setViewport({ width: 1600, height: 900 });
  await p.goto('http://localhost:8080/?bench&wave=10&aim&sec=60', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await wait(1200);
  // LE BUILD VARIÉ : des modules ET des cartes PAR patron — les cinq formes
  // de la colonne portent une remplissage DIFFÉRENT (paliers I / II / III).
  const info = await p.evaluate(() => {
    window.__setMod('rapid', 5); window.__giveCard('frenesie', 2); // TRIANGLE
    window.__setMod('gel', 3);   window.__giveCard('sillage', 1);  // CARRÉ
    window.__setMod('triple', 5); window.__giveCard('orbs', 3);    // HEXAGONE
    window.__giveCard('vampire', 2); window.__giveCard('miroir', 1); // CERCLE
    window.__setMod('missile', 5); window.__giveCard('deto', 3);   // ÉTOILE
    window.__grantOr(120000);
    const r = [];
    for (let i = 0; i < 3; i++) r.push(window.__x10c.payHero(i, 8));
    window.__x10c.buySkillUp(0); window.__x10c.buySkillUp(1);
    return r;
  });
  console.log('[x10d] build varié posé — héros :', JSON.stringify(info));
  await wait(600); // les panneaux se recuisent à 4 Hz
  // OUVRIR un patron (clic sur sa forme) : la liste de ses cartes se VOIT.
  await p.evaluate(() => { const r = document.querySelector('.pat-row'); if (r) r.click(); });
  await wait(400);
  await p.screenshot({ path: DOC('x10d-jeu.png') });
  console.log('[x10d] capture → docs/x10d-jeu.png');

  // ——— 2. LE DRAFT : 3 grandes cartes chanfreinées, filigrane de forme ———
  // (le banc auto-choisit ses cartes : `&cards` REAL_CARDS-force l'OVERLAY)
  const t = await browser.newPage();
  t.on('pageerror', (e) => console.log('[x10d] ERREUR PAGE (draft) :', e.message));
  await t.setViewport({ width: 1600, height: 900 });
  await t.goto('http://localhost:8080/?bench&wave=8&aim&cards', { waitUntil: 'load' });
  await t.evaluate(() => document.querySelector('#play-btn').click());
  await wait(900);
  await t.evaluate(async () => { // l'état peut passer par « doors » : on re-pousse
    for (let i = 0; i < 40 && document.body.dataset.state !== 'draft'; i++) {
      window.__openDraft();
      await new Promise((r) => setTimeout(r, 120));
    }
  });
  await wait(500);
  await t.screenshot({ path: DOC('x10d-draft.png') });
  console.log('[x10d] capture → docs/x10d-draft.png');
  await t.close();

  // ——— 3. LE MOBILE (390×844) : HUD compact + tiroir « Build · Atelier » ———
  await p.close();
  const m = await browser.newPage();
  m.on('pageerror', (e) => console.log('[x10d] ERREUR PAGE (mobile) :', e.message));
  await m.setViewport({ width: 390, height: 844 });
  await m.goto('http://localhost:8080/', { waitUntil: 'load' });
  await m.evaluate(() => document.querySelector('#play-btn').click());
  await wait(1400); // la vague 1 respire — l'or ● et le HUD se lisent
  await m.evaluate(() => { window.__grantOr(900); const r = document.querySelector('#side-toggle'); if (r) r.click(); });
  await wait(500); // le tiroir monte + les panneaux se recuisent
  await m.screenshot({ path: DOC('x10d-mobile.png') });
  console.log('[x10d] capture → docs/x10d-mobile.png');

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

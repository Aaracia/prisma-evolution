// X16a2 — LE RYTHME DES RÉCOMPENSES & L'ÉCRAN BUILD : TROIS images en
// 1024×768, capturées depuis la console (sondes __openDraft / __giveCard /
// __openBuild — le hasard du tirage n'entre pas dans les images) :
// · docs/x16a-carte.png  : l'écran « NOUVELLE CARTE » (vague 1,4,7…) — trois
//   cartes nouvelles et LA LETTRE de la rareté OFFERTE (C 70 · R 25 · E 5).
// · docs/x16a-forge.png  : l'écran « FORGE : AMÉLIORE UNE CARTE » (vague
//   2,5,8…) — DES cartes TENUES montées d'un cran : « C → R », effet au niveau visé.
// · docs/x16a-build.png  : l'écran BUILD (TAB) — la liste simple de MES
//   CARTES (icône, nom, rareté colorée, effet) et les DUOS en bas avec leurs
//   deux parents (grisés tant qu'ils ne sont pas débloqués).
// Même mécanique que les x15a-shot (puppeteer-core + chrome-headless-shell).
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const os = require('os');
const path = require('path');

function findShell() {
  const root = path.join(os.homedir(), '.cache/puppeteer/chrome-headless-shell');
  for (const v of fs.readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('chrome-headless-shell introuvable (~/.cache/puppeteer)');
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DOC = (f) => path.join(__dirname, '..', 'docs', f);

(async () => {
  const browser = await puppeteer.launch({ executablePath: findShell(), protocolTimeout: 300000, args: ['--no-sandbox', '--window-size=1024,768'] });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => { errs.push(e.message); console.log('[x16a2] ERREUR PAGE :', e.message); });
  page.on('console', (m) => { if (m.type() === 'error') console.log('[x16a2] console.error :', m.text().slice(0, 200)); });
  await page.setViewport({ width: 1024, height: 768 });
  // &cards : les ÉCRANS de draft se rendent VRAIMENT (sans lui, le banc les
  // avale tout seul) ; &aim : le banc joue pendant que l'outil capture.
  await page.goto('http://localhost:8080/?bench&aim&cards', { waitUntil: 'load' });
  await page.evaluate(() => document.querySelector('#play-btn')?.click());
  let ok = false, tries = 0;
  while (tries++ < 60 && !ok) { await wait(250); ok = (await page.evaluate(() => window.__probe()?.state)) === 'playing'; }
  if (!ok) throw new Error('le banc n\'entre jamais en \'playing\'');

  // ——— 1. « NOUVELLE CARTE » (le slot vague 1,4,7…) —————————————————————
  await page.evaluate(() => window.__openDraft('carte'));
  await wait(500); // les blasons se cuisent dans le DOM avant la photo
  await page.screenshot({ path: DOC('x16a-carte.png') });
  console.log('[x16a2] capture → docs/x16a-carte.png · titre :',
    await page.evaluate(() => document.querySelector('#draft-title')?.textContent));
  await page.evaluate(() => document.querySelector('#draft-pass')?.click()); // PASSER — l'écran se referme
  await wait(200);

  // ——— 2. « FORGE : AMÉLIORE UNE CARTE » (le slot vague 2,5,8…) ———————————
  // Trois cartes TENUES à des niveaux DIVERS : puissance C (→ R), cadence R
  // (→ E) et gel E — LA MONTÉE SE LIT sur les deux premières, la troisième
  // n'est PLUS montable (la forge ne l'offre pas).
  await page.evaluate(() => {
    window.__giveCard('puissance', 1);
    window.__giveCard('cadence', 2);
    window.__giveCard('gel', 3);
    window.__openDraft('forge');
  });
  await wait(500);
  await page.screenshot({ path: DOC('x16a-forge.png') });
  console.log('[x16a2] capture → docs/x16a-forge.png · titre :',
    await page.evaluate(() => document.querySelector('#draft-title')?.textContent));
  await page.evaluate(() => document.querySelector('#draft-pass')?.click());
  await wait(200);

  // ——— 3. L'ÉCRAN BUILD (TAB) : cartes tenues + un duo PRÊT et des verrous grisés —
  // Puissance C, bouclier R → RIPOSTE est PRÊT AU COFFRE ; gel E tenu seul →
  // ses duos restent VERROUILLÉS (grisés, parents lisibles).
  await page.evaluate(() => { window.__giveCard('bouclier', 2); window.__openBuild(); });
  await wait(600); // les badges se cuisent (blits) avant la photo
  await page.screenshot({ path: DOC('x16a-build.png') });
  console.log('[x16a2] capture → docs/x16a-build.png · état :',
    await page.evaluate(() => window.__probe()?.state));

  console.log(errs.length ? `ÉCHEC — ${errs.length} erreur(s) de page.` : 'OK — les trois captures sont dans docs/.');
  await browser.close();
  process.exit(errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
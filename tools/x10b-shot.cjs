// Captures X10b : « LE CHANTIER NAVAL » (1280×900).
//   1. docs/x10b-chantier.png — l'écran du chantier : les ONGLETS, la carte
//      FLÈCHE DÉJÀ choisie + une classe richissime (noyaux injectés) avec sa
//      maîtrise garnie et ses aperçus ANIMÉS en pleine démo.
//   2. docs/x10b-belier.png — le BÉLIER EN CHARGE au milieu des ennemis :
//      l'aura de coque (anneau pointillé), la voie de la charge et la ruée
//      INVULNÉRABLE visible (lignes de vitesse sous le losange).
// Même mécanique que x10a-shot (puppeteer-core + chrome-headless-shell).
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

const DOC = (f) => path.join(__dirname, '..', 'docs', f);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 180000,
    args: ['--no-sandbox', '--window-size=1280,900'],
  });

  // ——— CAPTURE 1 : LE CHANTIER NAVAL (classes + maîtrise) ——————————————
  const p1 = await browser.newPage();
  p1.on('pageerror', (e) => console.log('[x10b] ERREUR PAGE :', e.message));
  p1.on('console', (m) => { if (m.type() === 'error') console.log('[x10b] console.error :', m.text().slice(0, 200)); });
  await p1.setViewport({ width: 1280, height: 900 });
  await p1.goto('http://localhost:8080/', { waitUntil: 'load' });
  // Une sauvegarde RICHE pour que les cartes soient toutes débloquées et
  // qu'au moins une maîtrise soit GARNIE (spec : la barre se lit sur l'écran).
  await p1.evaluate(() => localStorage.setItem('geo-swarm-x6', JSON.stringify({
    noyaux: 480, owned: ['fleche', 'orbe', 'belier', 'bloc', 'ruche'],
    ship: 'fleche', heat: {}, mastery: { fleche: 19, orbe: 4, belier: 9 },
  })));
  await p1.reload({ waitUntil: 'load' });
  await p1.evaluate(() => document.querySelector('#hangar-btn').click()); // → CHANTIER NAVAL
  await wait(900); // les aperçus ANIMÉS tournent (rAF) — on shoote en pleine démo
  await p1.screenshot({ path: DOC('x10b-chantier.png') });
  console.log('[x10b] chantier :', await p1.evaluate(() => ({
    cartes: document.querySelectorAll('#hangar-ships .v-card').length,
    onglets: [...document.querySelectorAll('.chantier-tab')].map((b) => b.textContent),
  })));

  // ——— CAPTURE 2 : LE BÉLIER EN CHARGE AU MILIEU DES ENNEMIS ————————————
  const p2 = await browser.newPage();
  p2.on('pageerror', (e) => console.log('[x10b] ERREUR PAGE :', e.message));
  p2.on('console', (m) => { if (m.type() === 'error') console.log('[x10b] console.error :', m.text().slice(0, 200)); });
  await p2.setViewport({ width: 1280, height: 900 });
  await p2.goto('http://localhost:8080/?bench&wave=14&ship=belier', { waitUntil: 'load' });
  await p2.evaluate(() => document.querySelector('#play-btn').click());
  // On attend la VRAIE horde (vague 14, banc : la maîtrise est AU MAX), puis
  // on déclenche LA CHARGE quand l'écran PLEIN de ennemis descend vers le
  // vaisseau — la ruée MONTE dans cette masse (capture en pleine voie).
  await p2.waitForFunction(() => {
    const q = window.__probe();
    return q.st === 'playing' && (q.en ?? 0) >= 26;
  }, { polling: 150, timeout: 90000 });
  await p2.keyboard.press('KeyQ'); // CHARGE : la ruée monte — invulnérable
  await wait(320); // le losange EST DANS la horde, traits de vitesse visibles
  await p2.screenshot({ path: DOC('x10b-belier.png') });
  console.log('[x10b] bélier :', JSON.stringify(await p2.evaluate(() => {
    const q = window.__probe(); return { wave: q.wave, st: q.st, en: q.en };
  })));

  console.log('captures →', DOC('x10b-chantier.png'), '·', DOC('x10b-belier.png'));
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

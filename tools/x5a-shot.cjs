// Capture S1 : « CHOISIS UNE CARTE » — L'ÉCRAN réel des fin de vague (3 cartes
// du pool, raretés tirées ; la chance d'ÉPIQUE monte avec les vagues). Le run
// n'est pas joué : le crochet window.__openDraftAt(10) (main.js) ouvre l'écran
// à la vague 10. DOM réel → puppeteer → docs/x5a.png (même mécanique que x4c).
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

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--window-size=620,860'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 620, height: 860 });
  let errs = 0;
  page.on('pageerror', (e) => { errs++; console.log(`ERREUR PAGE : ${e.message}`); });
  await page.goto('http://localhost:8080/', { waitUntil: 'load' });

  // Une partie réelle derrière (le décor anime), puis L'ÉCRAN « CHOISIS UNE
  // CARTE » à la vague 10 : les trois lignes offertes se lisent dans #draft-cards.
  await page.evaluate(() => document.querySelector('#play-btn').click());
  await new Promise((r) => setTimeout(r, 400));
  const picks = await page.evaluate(() => {
    window.__openDraftAt(10);
    return [...document.querySelectorAll('#draft-cards .pick-name')].map((el) => el.textContent.trim());
  });
  await new Promise((r) => setTimeout(r, 250)); // une frame : le CSS s'applique

  const out = path.join(__dirname, '..', 'docs', 'x5a.png');
  const el = await page.$('#game-shell');
  await el.screenshot({ path: out });
  console.log('cartes offertes :', picks.join(' · '));
  console.log('capture →', out, errs ? `· ${errs} erreur(s)` : '· zéro erreur');
  await browser.close();
  if (errs) process.exit(1);
})().catch((e) => { console.error(e.message); process.exit(1); });
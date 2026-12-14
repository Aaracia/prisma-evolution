// X16g — LA CAPTURE DE LA PHASE : docs/x16g-bombardement.png — la CIBLE ROUGE
// (cercle pointillé qui se resserre, rayon 60 px) SOUS le vaisseau immobile.
// On sonde la __probe toutes les 150 ms : `bm` commence par « T » dès que la
// fuse brûle — la capture tombe à la première frame de la cible (anneau plein).
// Usage : node tools/x16g-shot.cjs [fichier]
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

const DOC = (f) => path.join(__dirname, '..', 'docs', f);
const OUT = DOC(process.argv[2] ?? 'x16g-bombardement.png');

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 300 * 1000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log(`ERREUR PAGE : ${e.message}`));
  await page.goto('http://localhost:8080/?bench&ship=fleche&wave=3&idle&mortal&sec=240', { waitUntil: 'load' });
  await page.evaluate(() => document.querySelector('#play-btn').click());

  // La cible naît à la VAGUE 3 minimum — on sonde jusqu'à 120 s.
  const t0 = Date.now();
  let shot = false;
  while (Date.now() - t0 < 120 * 1000 && !shot) {
    await new Promise((r) => setTimeout(r, 150));
    const bm = await page.evaluate(() => window.__probe?.().bm ?? '·');
    if (typeof bm === 'string' && bm.startsWith('T')) { // la fuse brûle — cible VIVANTE
      await page.screenshot({ path: OUT });
      shot = true;
      console.log(`CAPTURE OK — ${OUT} (bm=${bm})`);
    }
  }
  if (!shot) console.log('CAPTURE MANQUÉE — aucune cible en 120 s.');
  await browser.close();
  process.exit(shot ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

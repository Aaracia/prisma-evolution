// X16c — LES DEUX CAPTURES DE LA PHASE : docs/x16c-hyper.png (l'ANNONCE d'un
// SAUT HYPERESPACE — anneau blanc-bleu + traits convergents) et
// docs/x16c-v25.png (le jeu à la vague 25, DÉMOLISSEUR). On sonde la __probe
// (jpn > 0 = annonce en cours) toutes les 250 ms ; la capture tombe à l'œil.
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

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 1500 * 1000, // X16c-bis : la course est LONGUE (atelier compris)
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 600, height: 800 });
  page.on('pageerror', (e) => console.log(`ERREUR PAGE : ${e.message}`));
  // La vague 25 porte DEUX sauts prévus par vague (≥ 30 ? non — 1 ; les sauts
  // d'urgence tombent dès que l'écran se vide) : l'annonce tombe en quelques
  // minutes de jeu. On court jusqu'à vague 25 en gardant l'ŒIL sur jpn.
  await page.goto('http://localhost:8080/?bench&ship=demolisseur&wave=20&aim&mortal&sec=960', { waitUntil: 'load' });
  await page.evaluate(() => document.querySelector('#play-btn').click());

  let hyper = false, v25 = false;
  const wall = Date.now();
  while (Date.now() - wall < 1260 * 1000 && !(hyper && v25)) { // X16c-bis : 21 min — sec=960 de jeu + marge
    await new Promise((r) => setTimeout(r, 250));
    const p = await page.evaluate(() => window.__probe());
    // X16c-bis — LE BANC ACHÈTE COMME EN VRAIE PARTIE (comme le fullrun) : sans
    // l'ATELIER, le pilote figé au boss 20 ne voyait NI la vague 25 NI les sauts.
    if (p.fa && p.of >= 400) await page.evaluate(() => document.querySelector('#farm-btn').click());
    else if (p.of >= 30) await page.evaluate(() => {
      const m = document.querySelector('#atelier-mode');
      for (let i = 0; i < 2 && m.textContent.trim() !== 'MAX'; i++) m.click(); // ×1 → ×10 → MAX
      for (const r of document.querySelectorAll('#atelier-body .atl-row:not(.off)')) r.click();
    });
    if (!hyper && (p.jpn ?? 0) > 0) { // l'ANNONCE est là — capture immédiate
      await page.screenshot({ path: DOC('x16c-hyper.png') });
      hyper = true;
      console.log(`CAPTURE x16c-hyper.png à t=${Math.round(p.t)}s (vague ${p.wave}, jpn=${p.jpn})`);
    }
    if (!v25 && (p.wave ?? 0) >= 25 && p.en > 3) { // la vague 25 JOUÉE (pas le cooldown)
      await page.screenshot({ path: DOC('x16c-v25.png') });
      v25 = true;
      console.log(`CAPTURE x16c-v25.png à t=${Math.round(p.t)}s (vague ${p.wave}, en=${p.en})`);
    }
  }
  console.log(hyper && v25 ? 'CAPTURES ✓' : `CAPTURES ✗ — hyper=${hyper} v25=${v25}`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

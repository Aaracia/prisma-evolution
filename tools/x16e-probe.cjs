// X16e — SONDE DÉMOLISSEUR : « les projectiles du démolisseur doivent
// EXPLOSER quand ils touchent un ennemi ». On joue la vague 5 en MORTAL + AIM
// (comme le banc) et on compte via la __probe : `oc` = détonations AU CONTACT
// (doit être > 0 — avant X16e l'obus partait en petite zone SANS détonation
// pleine). On lit aussi bhm/bdm (la sonde X16c-bis : les détonations pleines
// touchent-elles VRAIMENT des ennemis, jusqu'au bord).
// Usage : node tools/x16e-probe.cjs [sec-max-reel]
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

const SEC_MAX = parseInt(process.argv[2] ?? '420', 10); // marge réelle (le jeu tourne plus lentement que l'horloge)

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 900 * 1000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 600, height: 800 });
  let perr = 0;
  page.on('pageerror', (e) => { perr++; console.log(`ERREUR PAGE : ${e.message}`); });
  await page.goto('http://localhost:8080/?bench&ship=demolisseur&wave=5&aim&mortal', { waitUntil: 'load' });
  await page.evaluate(() => document.querySelector('#play-btn').click());

  const wall = Date.now();
  let last = null;
  while (Date.now() - wall < SEC_MAX * 1000) {
    await new Promise((r) => setTimeout(r, 250));
    last = await page.evaluate(() => window.__probe());
    if (last.err) { console.log(`ERR SONDE : ${last.err}`); break; }
    if ((last.oc | 0) > 0) break; // LA PREMIÈRE détonation au contact est tombée
  }
  const p = last ?? {};
  console.log(`X16e PROBE — vague ${p.wave} · t=${Math.round(p.t ?? 0)}s de jeu`);
  console.log(`DÉTONATIONS AU CONTACT (oc) : ${p.oc | 0} — ${((p.oc | 0) > 0) ? "✓ l'obus EXPLOSE en touchant" : '✗ JAMAIS — régressions ?'}`);
  console.log(`bords de détonation X16c-bis : bhm=${p.bhm ?? '?'} bdm=${p.bdm ?? '?'}`);
  console.log(perr === 0 ? 'ZÉRO ERREUR PAGE ✓' : `${perr} erreur(s) de page`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

// X16c-bis — LA SONDE DU BORD (point 2 du brief) : contre un BOSS, une
// détonation dont le rayon TOUCHE le bord de la hitbox doit lui infliger ses
// dégâts PLEINS (pas seulement si le CENTRE est dans le rayon). `node
// tools/x16cb-edge.cjs` lance le DÉMOLISSEUR en vague 5 (MONOLITHE propre —
// aucun affixe de palier), attend sa phase de COMBAT, puis appelle
// window.__edgeProbe() : une zone posée À (r + demi-taille − 2) px du centre
// doit mordre PLEINEMENT (hit > 0) ; une zone posée à r + demi-taille + 14 px
// (bord MANQUÉ) ne doit RIEN donner (miss === 0). Avant X16c-bis : hit = 0 —
// la détonation glissait le long de la coque (le « mur » du Démolisseur).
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

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 300 * 1000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });
  const page = await browser.newPage();
  let pageErrs = 0;
  page.on('pageerror', (e) => { pageErrs++; console.log(`ERREUR PAGE : ${e.message}`); });
  await page.goto('http://localhost:8080/?bench&ship=demolisseur&wave=5&aim&mortal&sec=300', { waitUntil: 'load' });
  await page.waitForFunction('window.__probe && window.__probe()', { timeout: 90 * 1000, polling: 500 }); // X16c-bis : attendre le JEU (le serveur peut être occupé)
  await page.evaluate(() => document.querySelector('#play-btn').click());

  let res = null;
  const wall = Date.now();
  while (Date.now() - wall < 240 * 1000 && !res) {
    await new Promise((r) => setTimeout(r, 500));
    const p = await page.evaluate(() => window.__probe());
    if ((p.bm ?? 0) > 0 && p.bph === 'fight') // le MONOLITHE est en COMBAT — pleine hitbox
      res = await page.evaluate(() => window.__edgeProbe());
  }
  if (!res) { console.log('✗ BOSS JAMAIS EN COMBAT — sonde inutile'); await browser.close(); process.exit(1); }
  const ok = res.hit > 0 && res.miss === 0;
  console.log(`BORD DE HITBOX — zone À r+½−2 px : dégâts ${res.hit} [> 0] · zone À r+½+14 px : dégâts ${res.miss} [= 0] (r=${res.r} · ½=${res.half})`);
  console.log(`erreurs page : ${pageErrs}`);
  console.log(ok ? 'BORD ✓ — la détonation mord PLEINEMENT le bord du boss' : 'BORD ✗ — le bord ne mord pas (régression ?)');
  await browser.close();
  process.exit(ok && pageErrs === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

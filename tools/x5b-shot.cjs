// Captures X5b : L'ARCHITECTE en combat (vague 16 — sa forme combinée et son
// écran de phase) puis l'écran VICTOIRE (résumé de run + mode infini). Le run
// n'est pas joué : `?bench&wave=16&aim` amène le banc en FACE du boss final,
// les crochets window.__woundBoss() achevent la lutte. DOM réel → puppeteer →
// docs/x5b-architecte.png + docs/x5b-victoire.png (mécanique de x5a-shot).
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
    protocolTimeout: 180000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=620,860'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 620, height: 860 });
  let errs = 0;
  page.on('pageerror', (e) => { errs++; console.log(`ERREUR PAGE : ${e.message}`); });
  // Banc en FACE du boss final : vague 16 = L'ARCHITECTE (le banc y vise comme un joueur).
  await page.goto('http://localhost:8080/?bench&wave=16&aim', { waitUntil: 'load' });
  await page.evaluate(() => document.querySelector('#play-btn').click());

  // ——— CAPTURE 1 : l'ARCHITECTE en combat (phase ≥ 2 pour les anneaux) —————
  await page.waitForFunction(() => window.__probe().bm > 0, { timeout: 30000, polling: 250 });
  // On le blesse juste sous son PREMIER seuil (66 %) : la phase 2 s'ouvre au
  // prochain impact — anneaux + nuées EN JEUX pour la capture, sans le tuer.
  await page.evaluate(() => window.__woundBoss(0.55));
  for (let i = 0; i < 40 && (await page.evaluate(() => window.__probe().bn)) < 2; i++) {
    await new Promise((r) => setTimeout(r, 250));
  }
  const el = await page.$('#game-shell');
  const out1 = path.join(__dirname, '..', 'docs', 'x5b-architecte.png');
  await el.screenshot({ path: out1 });
  console.log('capture →', out1, `· phase ${await page.evaluate(() => window.__probe().bn)}`);

  // ——— CAPTURE 2 : la VICTOIRE (l'Architecte tombe, l'écran résume la run) —
  await page.evaluate(() => window.__woundBoss(0.05));
  await page.waitForFunction(() => window.__probe().vic > 0, { timeout: 60000, polling: 250 });
  await new Promise((r) => setTimeout(r, 350)); // une frame : le CSS s'applique
  const out2 = path.join(__dirname, '..', 'docs', 'x5b-victoire.png');
  await el.screenshot({ path: out2 });
  console.log('capture →', out2, errs ? `· ${errs} erreur(s)` : '· zéro erreur');
  await browser.close();
  if (errs) process.exit(1);
})().catch((e) => { console.error(e.message); process.exit(1); });

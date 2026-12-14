// Capture X2b : les DEUX nouveaux ennemis (BASTION & LANCIER) rendus SEULS
// sur fond noir — même mécanique que les autres outils (puppeteer-core +
// chrome-headless-shell du cache). Usage : node tools/x2b-shot.cjs → docs/x2b.png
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
    args: ['--no-sandbox', '--window-size=600,800'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 600, height: 800 });
  await page.goto('http://localhost:8080/?bench', { waitUntil: 'load' });

  // Rend les deux ennemis sur un canvas NOIR hors du DOM : le module est
  // importé dynamiquement (Vite sert /src/*.js) — pas besoin d'exposer main.js.
  await page.evaluate(async () => {
    const m = await import('/src/enemies.js');
    m.prewarmEnemySprites(); // cuit les coques + l'arc de bouclier (idle & flash)
    const cv = document.createElement('canvas');
    cv.id = 'x2b';
    cv.width = 600; cv.height = 800; // ×2 interne pour la netteté Retina
    const ctx = cv.getContext('2d');
    ctx.scale(2, 2);
    ctx.fillStyle = '#000000';       // fond noir demandé
    ctx.fillRect(0, 0, 300, 400);
    // BASTION seul à gauche (arc de bouclier visible, face au joueur)
    const b = m.makeEnemy('bastion', 90, 140);
    b.draw(ctx);
    // LANCIER seul à droite, en PLEIN TÉLÉGRAPHE (ligne rouge vers le bas)
    const l = m.makeEnemy('lancer', 210, 90);
    l.chState = 1;                   // montre la ligne rouge (façon monolithe)
    l.chVx = 0; l.chVy = 520;        // charge verrouillée vers le bas
    l.draw(ctx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    document.body.style.margin = '0';
    cv.style.position = 'fixed'; cv.style.left = '0'; cv.style.top = '0';
    document.body.appendChild(cv);
  });

  const out = path.join(__dirname, '..', 'docs', 'x2b.png');
  const el = await page.$('#x2b');
  await el.screenshot({ path: out });
  console.log('capture →', out);
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

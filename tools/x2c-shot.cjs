// Capture X2c : les TROIS nouveaux ennemis (TISSEUR, SENTINELLE, RUCHE) sur
// fond noir — même mécanique que x2b-shot (puppeteer-core + chrome-headless-
// shell du cache). Le TISSEUR est capturé AVEC son réseau : un vrai
// SwarmManager tourne une frame pour tisser les liens. → docs/x2c.png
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

  await page.evaluate(async () => {
    const m = await import('/src/enemies.js');
    m.prewarmEnemySprites(); // cuit les coques X2c (tisseur/sentinelle/ruche incluses)
    const cv = document.createElement('canvas');
    cv.id = 'x2c';
    cv.width = 600; cv.height = 800; // ×2 interne pour la netteté Retina
    const ctx = cv.getContext('2d');
    ctx.scale(2, 2);
    ctx.fillStyle = '#000000';       // fond noir demandé
    ctx.fillRect(0, 0, 300, 400);

    // ——— TISSEUR + son réseau : un SwarmManager réel tisse les liens.
    const sw = new m.SwarmManager();
    const w = m.makeEnemy('tisseur', 150, 90);
    const a = m.makeEnemy('drifter', 78, 60);   // alliés proches (< 160 px)
    const b2 = m.makeEnemy('zigzag', 228, 64);
    const c = m.makeEnemy('nuue', 150, 178);
    w.phase = a.phase = b2.phase = c.phase = 0; // flottement à zéro : les liens tiennent
    sw.enemies.push(w, a, b2, c);
    sw.update(0.1);                     // UNE frame : _weave() remplit les liens
    ctx.save();                         // (translate 2,2 déjà posé : on dessine dedans)
    m.drawLinks(ctx, sw);               // le réseau violet ONDULANT, sous les coques
    w.draw(ctx); a.draw(ctx); b2.draw(ctx); c.draw(ctx); // halos violets des liés
    ctx.restore();

    // ——— SENTINELLE seule, en PLEIN TÉLÉGRAPHE (ligne qui suit le joueur)
    const s = m.makeEnemy('sentinelle', 80, 250);
    s.y = 250; s.sgState = 1;           // visée : la ligne fine PULSE vers le bas
    s.sgA = Math.PI / 2 + 0.35;         // légèrement de travers (lisibilité)
    s.draw(ctx);

    // ——— RUCHE seule, ALVÉOLES ALLUMÉES (la ponte est annoncée)
    const r = m.makeEnemy('ruche', 210, 300);
    r.hiveT = 0.25;                     // dans les 0,6 s d'allumage → vert NUÉE
    r.draw(ctx);

    document.body.style.margin = '0';
    cv.style.position = 'fixed'; cv.style.left = '0'; cv.style.top = '0';
    document.body.appendChild(cv);
  });

  const out = path.join(__dirname, '..', 'docs', 'x2c.png');
  const el = await page.$('#x2c');
  await el.screenshot({ path: out });
  console.log('capture →', out);
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
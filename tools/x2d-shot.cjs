// Capture X2d : les TROIS nouvelles menaces (MINEUR + ses mines, REFLET en
// renvoi actif et COLOSSE mini-boss) sur fond noir — même mécanique que
// x2c-shot (puppeteer-core + chrome-headless-shell du cache). → docs/x2d.png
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
    m.prewarmEnemySprites(); // cuit les coques X2d (mineur/reflet/colosse incluses)
    const cv = document.createElement('canvas');
    cv.id = 'x2d';
    cv.width = 600; cv.height = 800; // ×2 interne pour la netteté Retina
    const ctx = cv.getContext('2d');
    ctx.scale(2, 2);
    ctx.fillStyle = '#000000';       // fond noir demandé
    ctx.fillRect(0, 0, 300, 400);

    // ——— MINEUR + ses mines (trois fuse à des degrés différents).
    const mu = m.makeEnemy('mineur', 80, 70);
    mu.phase = 0;
    const sw = new m.SwarmManager(); // le pool de mines vit dans le manager
    sw.mines[0].x = 42; sw.mines[0].y = 130; sw.mines[0].t = 1.0; sw.mines[0].ph = 2; sw.mines[0].live = true;
    sw.mines[1].x = 80; sw.mines[1].y = 150; sw.mines[1].t = 0.6; sw.mines[1].ph = 5; sw.mines[1].live = true;
    sw.mines[2].x = 118; sw.mines[2].y = 130; sw.mines[2].t = 0.2; sw.mines[2].ph = 9; sw.mines[2].live = true;
    m.drawMines(ctx, sw); // le clignotement se lit (les trois phases diffèrent)
    mu.draw(ctx);

    // ——— REFLET, face miroir ACTIVE (rotation calée vers le bas) : la
    // coque tourne avec, l'arête brille en blanc (renvoi en cours).
    const rf = m.makeEnemy('reflet', 210, 96);
    rf.phase = 0;
    rf.rot = Math.PI / 2 - Math.atan2(rf.t.w, rf.t.h); // miroir pile vers le BAS
    rf.draw(ctx);

    // ——— COLOSSE : en PLEIN SIÈGE — un canon verrouille sa salve (ligne
    // rouge télégraphiée), l'autre suit ; barre de vie entamée, canon gauche
    // déjà TOMBÉ (la souche sombre montre la récompense à demi prise).
    const co = m.makeEnemy('colosse', 150, 268);
    co.phase = 0;
    co.y = 268; // déjà au poste (pas de descente à montrer)
    co.x = 150; // fixe pour la capture
    const chp = Math.ceil(14 * (1 + 0.18 * 12)); // PV des canons à la vague 13
    co.maxHp = Math.ceil(70 * (1 + 0.18 * 12));
    co.hp = Math.round(co.maxHp * 0.62);          // siège à 62 % : la barre se lit
    co.c1.hp = 0;                                 // canon GAUCHE déjà détruit
    co.c2.hp = chp; co.c2.maxHp = chp;            // canon droit : EN VISÉE
    co.c2.fireT = 0.45; co.c2.locked = true;      // télégraphe en cours (< 0,7 s)
    co.c2.a = Math.PI / 2 + 0.3;                  // visée verrouillée de travers
    co.c1.a = Math.PI / 2;                        // la souche regarde le bas
    co.draw(ctx);

    document.body.style.margin = '0';
    cv.style.position = 'fixed'; cv.style.left = '0'; cv.style.top = '0';
    document.body.appendChild(cv);
  });

  const out = path.join(__dirname, '..', 'docs', 'x2d.png');
  const el = await page.$('#x2d');
  await el.screenshot({ path: out });
  console.log('capture →', out);
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

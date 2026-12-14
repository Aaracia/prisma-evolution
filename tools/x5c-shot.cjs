// Capture X5c : les CAPSULES étiquetées (glyphe 60 % + NOM cuit dessous) et
// les ÉLITES nommés — accord de GENRE (« Tourelle Hâtive ») et le CHAMPION qui
// tourne sans emporter l'ARC du bouclier (reste vers le BAS). Même mécanique
// que x3a-shot (puppeteer-core + chrome-headless-shell du cache).
// → docs/x5c.png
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
    args: ['--no-sandbox', '--window-size=760,1040'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 760, height: 1040 });
  await page.goto('http://localhost:8080/?bench', { waitUntil: 'load' });

  await page.evaluate(async () => {
    const m = await import('/src/enemies.js');
    const pw = await import('/src/powerups.js');
    m.prewarmEnemySprites();  // coques × raretés + étiquettes
    pw.prewarmPowerSprites(); // capsules patrons + faisceaux + ÉTIQUETTES X5c
    const cv = document.createElement('canvas');
    cv.id = 'x5c';
    cv.width = 760; cv.height = 1040; // ×2 interne pour la netteté Retina
    const ctx = cv.getContext('2d');
    ctx.scale(2, 2);                 // espace logique 380×520
    ctx.fillStyle = '#0b1020';       // le fond du jeu, pas du noir pur
    ctx.fillRect(0, 0, 380, 520);

    const FONT = (px) => `800 ${px}px ui-monospace, Menlo, monospace`;
    const cap = (txt, x, y, col) => { // petite légende, comme les captures X
      ctx.font = FONT(10);
      ctx.textAlign = 'left';
      ctx.fillStyle = col ?? '#b9c4de';
      ctx.fillText(txt, x, y);
    };

    // ——— LES CAPSULES : la famille ROUGE (RAPIDE · PERCE) puis la famille
    // BLEUE (BOUCLIER · MIROIR · FANTÔME) — glyphe 60 % + NOM CUIT dessous.
    cap('X5c v0.14.1 — CAPSULES ÉTIQUETÉES · ÉLITES ACCORDÉS', 14, 26, '#ffd166');
    cap("deux familles se lisaient à l'œil — le NOM tranche", 14, 48);
    const caps = [['rapid', 52], ['perce', 130], ['shield', 214], ['mirror', 288], ['fantome', 350]];
    for (const [type, x] of caps) {
      const pu = new pw.PowerUp(x, 108, type); // pose DIRECTE : ni update, ni physics
      pu.time = 0.4;                            // horloges « en jeu » (flottement)
      pu.draw(ctx);
    }

    // ——— LES ÉLITES NOMMÉS (même école que x3a-shot) ————————————————
    cap("RARE — l'AFFIXE S'ACCORDE avec le type", 14, 230);
    const sw = new m.SwarmManager();
    const mk = (type, x, y, rar, affIds, t) => {
      const e = sw.spawnAt(type, x, y); // rareté aléatoire : écrasée ci-dessous
      e.rarity = rar;
      e.aBlind = false; e.aHatif = false; e.aRegen = false;
      e.aExplosif = false; e.aBouclier = false;
      e.aI[0] = -1; e.aI[1] = -1; e.aI[2] = -1;
      for (const id of affIds) sw._applyAffix(e, m.AFFIXES.find((x2) => x2.id === id));
      e.x = x; e.y = y;    // sortie de la cascade d'entrée
      e.time = t;          // horloges « en jeu » (rémanences, rotation)
      m.bakeEnemyLabel(e); // la cuisson DU SPAWN — hors boucle chaude
      e.draw(ctx);
    };

    // RARE — « Tourelle Hâtive du Bouclier » : le genre FÉMININ du type s'accorde.
    mk('turret', 105, 322, 2, ['hatif', 'bouclier'], 1.7);

    // CHAMPION — « Bastion Blindé de la Hâte » : coque TOURNÉE (rot = −t×1,1),
    // l'arc du bouclier FRONTAL reste orienté vers le BAS (X5c, docs/x3a.png).
    cap("CHAMPION — seule la COQUE tourne, l'ARC reste vers le BAS", 14, 372);
    mk('bastion', 258, 456, 3, ['blind', 'hatif'], 0.9); // rot ≈ −57° : la coque TOURNE

    document.body.style.margin = '0';
    cv.style.position = 'fixed'; cv.style.left = '0'; cv.style.top = '0';
    document.body.appendChild(cv);
  });

  const out = path.join(__dirname, '..', 'docs', 'x5c.png');
  const el = await page.$('#x5c');
  await el.screenshot({ path: out });
  console.log('capture →', out);
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

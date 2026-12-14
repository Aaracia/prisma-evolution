// Capture X3a : UN MAGIQUE, UN RARE et UN CHAMPION côte à côte — liseré,
// halo, NOM généré (cuit au spawn) et rangeée d'icônes d'affixes. Même
// mécanique que x2d-shot (puppeteer-core + chrome-headless-shell du cache).
// → docs/x3a.png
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
    m.prewarmEnemySprites(); // cuit coques × raretés + icônes d'affixes X3
    const cv = document.createElement('canvas');
    cv.id = 'x3a';
    cv.width = 600; cv.height = 800; // ×2 interne pour la netteté Retina
    const ctx = cv.getContext('2d');
    ctx.scale(2, 2);                 // espace logique 300×400 (école x2d-shot)
    ctx.fillStyle = '#0b1020';       // le fond du jeu, pas du noir pur
    ctx.fillRect(0, 0, 300, 400);

    const sw = new m.SwarmManager();
    // Ennemi déterministe : rareté + affixes IMPOSÉS, étiquette Cuite comme
    // au spawn (bakeEnemyLabel), puis posé où on veut pour la capture.
    const mk = (type, x, y, rar, affIds) => {
      const e = sw.spawnAt(type, x, y); // rareté aléatoire : écrasée ci-dessous
      e.rarity = rar;
      // Les affixes du TIRAGE au hasard sont effacés : la capture est FIXE.
      e.aBlind = false; e.aHatif = false; e.aRegen = false;
      e.aExplosif = false; e.aBouclier = false;
      e.aI[0] = -1; e.aI[1] = -1; e.aI[2] = -1;
      for (const id of affIds) {
        const a = m.AFFIXES.find((x2) => x2.id === id);
        sw._applyAffix(e, a); // pose drapeaux + e.aI (les noms/icônes s'en lisent)
      }
      m.bakeEnemyLabel(e); // la même cuisson qu'au spawn — hors boucle chaude
      e.x = x; e.y = y;    // sortie de la cascade d'entrée
      e.time = 1.7;        // horloges « en jeu » (rémanences, pulsations)
      e.draw(ctx);         // la coque Cuite + l'étiquette, comme en partie
      return e;
    };

    // MAGIQUE — « Tank Blindé » : liseré BLEU, un affixe BLINDÉ (icône plaque).
    mk('tank', 70, 100, 1, ['blind']);

    // RARE — « Tourelle Hâtive du Bouclier » : liseré ORANGE, deux affixes —
    // HÂTIF (rémanences POSEES À LA MAIN ci-dessous) et BOUCLIER (la bulle).
    const rare = mk('turret', 190, 100, 2, ['hatif', 'bouclier']);
    rare.shieldMax = Math.ceil(rare.maxHp * 0.25); // bulle PLEINE (reprise de spawnAt)
    rare.shieldHp = rare.shieldMax;
    // Rémanences HÂTIF : la traînée se lit même figée — trois positions.
    rare.trX.set([rare.x + 34, rare.y - 12, rare.x + 22, rare.y - 8, rare.x + 11, rare.y - 4]);
    rare.trN = 3;
    rare.draw(ctx); // REDESSIN : rémanences et bulle sont maintenant posées

    // CHAMPION — « Bastion Blindé de la Hâte et de l'Explosion » : liseré
    // ROUGE épais + halo, TROIS icônes sous le nom.
    mk('bastion', 150, 260, 3, ['blind', 'hatif', 'explosif']);

    // Légende : les trois raretés, dans leurs couleurs de table.
    ctx.font = '800 10px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'left';
    const leg = [['MAGIQUE', 1, 352], ['RARE', 2, 368], ['CHAMPION', 3, 384]];
    for (const [nom, rar, y] of leg) {
      ctx.fillStyle = m.RARITIES[rar].color;
      ctx.fillText(`■ ${nom} — PV ×${m.RARITIES[rar].hpMul}, ${m.RARITIES[rar].affixes} affixe${m.RARITIES[rar].affixes > 1 ? 's' : ''}`, 12, y);
    }

    document.body.style.margin = '0';
    cv.style.position = 'fixed'; cv.style.left = '0'; cv.style.top = '0';
    document.body.appendChild(cv);
  });

  const out = path.join(__dirname, '..', 'docs', 'x3a.png');
  const el = await page.$('#x3a');
  await el.screenshot({ path: out });
  console.log('capture →', out);
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

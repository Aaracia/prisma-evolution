// Capture X3b : UN CHAMPION portant 3 affixes de la SESSION B — VOLATILE
// (tireur : tourelle), SPECTRAL (posé INTANGIBLE pour la photo) et AURA DE
// HÂTE (le cercle CUIT blit SOUS la coque, comme main.js). Même mécanique que
// x3a-shot (puppeteer-core + chrome-headless-shell du cache). → docs/x3b.png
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
    m.prewarmEnemySprites(); // cuit coques × raretés + icônes d'affixes + cercle d'aura
    const cv = document.createElement('canvas');
    cv.id = 'x3b';
    cv.width = 600; cv.height = 800; // ×2 interne pour la netteté Retina
    const ctx = cv.getContext('2d');
    ctx.scale(2, 2);                 // espace logique 300×400 (école x3a-shot)
    ctx.fillStyle = '#0b1020';       // le fond du jeu, pas du noir pur
    ctx.fillRect(0, 0, 300, 400);

    const sw = new m.SwarmManager();
    // Ennemi déterministe : rareté + affixes IMPOSÉS, étiquette Cuite comme au
    // spawn (bakeEnemyLabel), puis posé où on veut pour la capture.
    const mk = (type, x, y, rar, affIds) => {
      const e = sw.spawnAt(type, x, y); // rareté aléatoire : écrasée ci-dessous
      e.rarity = rar;
      // Les affixes du TIRAGE au hasard sont effacés : la capture est FIXE.
      e.aBlind = false; e.aHatif = false; e.aRegen = false;
      e.aExplosif = false; e.aBouclier = false;
      e.aInvoc = false; e.aVolatile = false; e.aSpectral = false;
      e.aAura = false; e.aVampire = false;
      e.aI[0] = -1; e.aI[1] = -1; e.aI[2] = -1;
      for (const id of affIds) {
        const a = m.AFFIXES.find((x2) => x2.id === id);
        sw._applyAffix(e, a); // pose drapeaux + e.aI (les noms/icônes s'en lisent)
      }
      m.bakeEnemyLabel(e); // la même cuisson qu'au spawn — hors boucle chaude
      e.x = x; e.y = y;    // sortie de la cascade d'entrée
      e.time = 1.7;        // horloges « en jeu » (rémanences, pulsations)
      return e;
    };

    // CHAMPION — « Tourelle Volatile de l'Éther et de l'Encolure » : liseré
    // ROUGE épais + halo, TROIS icônes de la session B sous le nom.
    const champ = mk('turret', 150, 230, 3, ['volatile', 'spectral', 'aura']);
    champ.spT = 2.9; // SPECTRAL posé dans sa fenêtre INTANGIBLE : il FAçonne
    champ.spGhost = true; // le « il traverse » se lit sur la capture

    // Le CERCLE D'AURA d'abord, la coque ensuite — l'ordre du draw de main.js.
    if (champ.aAura && m.auraSpr.img) {
      ctx.drawImage(m.auraSpr.img, champ.x - m.auraSpr.S / 2,
        champ.y - m.auraSpr.S / 2, m.auraSpr.S, m.auraSpr.S);
    }
    champ.draw(ctx); // la coque Cuite + l'étiquette, comme en partie

    // Légende : les trois affixes de la session B, dans leurs couleurs.
    ctx.font = '800 10px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'left';
    const leg = [
      ['VOLATILE — tirs ×1,5 et +1 par salve', 'volatile', 352],
      ['SPECTRAL — intangible 1 s sur 3,5', 'spectral', 368],
      ['AURA DE HÂTE — +30 % de vitesse à < 120 px', 'aura', 384],
    ];
    for (const [txt, id, y] of leg) {
      ctx.fillStyle = m.AFFIXES.find((a) => a.id === id).color;
      ctx.fillText(`■ ${txt}`, 12, y);
    }

    document.body.style.margin = '0';
    cv.style.position = 'fixed'; cv.style.left = '0'; cv.style.top = '0';
    document.body.appendChild(cv);
  });

  const out = path.join(__dirname, '..', 'docs', 'x3b.png');
  const el = await page.$('#x3b');
  await el.screenshot({ path: out });
  console.log('capture →', out);
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

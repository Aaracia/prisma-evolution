// Sonde ponctuelle X14d : que voit le probe pendant un STAND ? (debug)
const puppeteer = require('puppeteer-core');
const fs = require('fs'), os = require('os'), path = require('path');
function findShell() {
  const root = path.join(os.homedir(), '.cache/puppeteer/chrome-headless-shell');
  for (const v of fs.readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  }
}
(async () => {
  const browser = await puppeteer.launch({ executablePath: findShell(), args: ['--no-sandbox'] });
  const page = await browser.newPage();
  page.on('console', (m) => { const t = m.text(); if (!t.startsWith('STAND')) console.log('  [page]', t.slice(0, 200)); });
  // ——— MODE SONDE DES BORDS (§3 du brief) : `edge` ------------------------
  // La Flèche doit pouvoir TOUCHER un ennemi placé à x = 40 (la marge des
  // bords) : pin OFF, le pilote ALIGNNE sur la menace la plus proche — on y
  // pose un mannequinS à x = 40, le vaisseau vole vers lui et tire : si le
  // total de dégâts monte, le bord est atteignable (clamp [halfW, W−halfW]).
  if (process.argv[2] === 'edge') {
    await page.goto('http://localhost:8080/?bench&stand&ship=fleche&cible=form&pin=0', { waitUntil: 'load' });
    await page.evaluate(() => document.querySelector('#play-btn').click());
    await new Promise((r) => setTimeout(r, 700));
    const moved = await page.evaluate(() => { // TOUS les mannequins → x = 40 : la menace
      let n = 0;                              // la plus proche EST celle-là, le pilote y
      for (const e of window.__swarm.enemies) { e.px = 40; n++; } // ALIGNNE, point par point
      return { n };
    });
    await new Promise((r) => setTimeout(r, 2500)); // le vaisseau Y vole (vitesse normale)
    const p1 = await page.evaluate(() => window.__probe());
    await new Promise((r) => setTimeout(r, 2500)); // …et IL TIRE
    const p2 = await page.evaluate(() => window.__probe());
    console.log(`SONDE BORDS — ${moved.n} mannequins posés à x=40`);
    console.log(`  vaisseau : x=${p1.sx.toFixed(1)} → ${p2.sx.toFixed(1)} · dégâts : ${p1.td} → ${p2.td}`);
    const okX = p2.sx >= 23 && p2.sx <= 60;            // au bord, à portée du mannequin
    const okHit = p2.td > p1.td;                       // le mannequin à x=40 PAIE
    console.log(`  bord atteignable : ${okX ? '✓' : '✗'} · tir qui touche x=40 : ${okHit ? '✓' : '✗'}`);
    await browser.close();
    process.exitCode = okX && okHit ? 0 : 1;
    return;
  }

  for (const arg of process.argv.slice(2)) {
    const [id, build, cible] = arg.split('/');
    await page.goto(`http://localhost:8080/?bench&stand&ship=${id}&build=${build || 'nu'}&cible=${cible || 'single'}`, { waitUntil: 'load' });
    await page.evaluate(() => document.querySelector('#play-btn').click());
    await new Promise((r) => setTimeout(r, 12000));
    const p = await page.evaluate(() => {
      const q = window.__probe();
      return { ro: q.ro, sd: q.sd, sh: q.sh, ho: q.ho, td: q.td, t: +q.t.toFixed(1), sx: q.sx, sy: q.sy, en: q.en };
    });
    console.log(arg.padEnd(28), JSON.stringify(p));
  }
  await browser.close();
})();
// ——— X23c LE TEST SOURIS : LA SUITE NE STAGNE PLUS HORS DE L'AIRE ———————————
// (point 4 du brief — « quand je vais trop vite et que je sors de l'écran où il
// y a le vaisseau, il stagne, c'est chiant »). Le suivi écoute WINDOW et BORNE
// la position : hors de l'aire, le vaisseau va au BORD le plus proche et GLISSE
// le long du bord avec le curseur. Le relâchement hors du canvas coupe le tir.
//
// 1. curseur HORS de l'aire à GAUCHE / en HAUT / à DROITE / en BAS — UN SEUL
//    move rapide (le « trop vite » du joueur) → le vaisseau ATTEINT le bord
//    (sx ≈ halfW ; sy ≈ zTop+halfH ou zBot−halfH ; sx ≈ W−halfW à droite).
// 2. retour du curseur DANS l'aire → suivi normal (sx revient vers le curseur).
// 3. clic GAUCHE maintenu puis RELÂCHÉ HORS du canvas → fireHeld FALSE.
// Usage : node tools/x23c-mouse.cjs [port=8097]   (rendu sans importance).
const puppeteer = require('puppeteer-core');
const { findShell, gotoReady } = require('./pool.cjs');

const PORT = Number((process.argv.find((a) => a.startsWith('port=')) ?? 'port=8097').slice(5));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Attend qu'une SONDE satisfasse `test` (2,5 s — lissage ×14 : ≈ 0,5 s). */
async function until(page, test) {
  const t0 = Date.now();
  while (Date.now() - t0 < 2500) {
    const s = await page.evaluate(() => ({
      sx: __ship.x, sy: __ship.y, hw: __ship.halfW, hh: __ship.halfH,
      zt: __ship.zTop, zb: __ship.zBot, W: window.__fire().W, f: window.__fire().f,
    })).catch(() => null);
    if (s && test(s)) return s;
    await sleep(80);
  }
  return null;
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: findShell(), args: ['--no-sandbox', '--window-size=900,700'] });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e.message)));
  // PAS de &aim : le pilote ne vise plus — LA SOURIS commande (c'est LE test).
  await gotoReady(page, `http://localhost:${PORT}/?bench&wave=3`);
  await page.evaluate(() => document.querySelector('#play-btn').click());
  await sleep(800); // le départ se pose — puis la souris prend la main

  const r = await page.evaluate(() => {
    const b = document.querySelector('canvas').getBoundingClientRect();
    return { l: b.left, t: b.top, w: b.width, h: b.height };
  });
  const OUT = 60; // px hors de l'aire — « je sors de l'écran »
  let ok = true;
  const say = (good, why) => { console.log(`  ${good ? '✓' : '✗'} ${why}`); if (!good) ok = false; };

  // — 1. LES QUATRE BORDS, chaque bord en UN SEUL move rapide
  const edge = [
    ['gauche', r.l - OUT, r.t + r.h / 2, (v) => v.sx <= v.hw + 6, 'gauche — x ≈ halfW'],
    ['haut', r.l + r.w / 2, r.t - OUT, (v) => v.sy <= v.zt + v.hh + 6, 'haut — y ≈ zTop+halfH'],
    ['droite', r.l + r.w + OUT, r.t + r.h / 2, (v) => v.sx >= v.W - v.hw - 6, 'droite — x ≈ W−halfW'],
    ['bas', r.l + r.w / 2, r.t + r.h + OUT, (v) => v.sy >= v.zb - v.hh - 6, 'bas — y ≈ zBot−halfH'],
  ];
  for (const [name, x, y, test, why] of edge) {
    await page.mouse.move(x, y, { steps: 1 }); // UN seul pas : la vitesse du joueur
    const hit = await until(page, test);
    say(!!hit, `hors de l'aire à ${name} → le vaisseau ATTEINT le bord (${why})` +
      (hit ? ` [sx ${Math.round(hit.sx)}, sy ${Math.round(hit.sy)}]` : ''));
  }

  // — 2. LE RETOUR dans l'aire : le vaisseau revient VERS le curseur
  const backX = r.l + r.w * 0.25, backY = r.t + r.h * 0.3;
  await page.mouse.move(backX, backY, { steps: 1 });
  const back = await until(page, (v) => Math.abs(v.sx - (backX - r.l) / r.w * v.W) < 40);
  say(!!back, "retour dans l'aire → suivi NORMAL (le vaisseau rejoint le curseur)");

  // — 3. LE TIR : maintenu ON, relâché HORS du canvas OFF
  await page.mouse.move(r.l + r.w / 2, r.t + r.h / 2);
  await page.mouse.down();
  const held = (await until(page, (v) => v.f === true)) !== null;
  await page.mouse.move(r.l - OUT, r.t - OUT); // bouton ENCORE enfoncé, hors de l'aire
  await page.mouse.up();                        // …relâchement ICI (window pointerup)
  const released = (await until(page, (v) => v.f === false)) !== null;
  say(held, 'clic maintenu → fireHeld TRUE');
  say(released, 'relâchement HORS du canvas → fireHeld FALSE (plus de tir bloqué)');

  console.log(errs.length ? `ERREURS PAGE : ${errs.join(' | ')}` : 'zéro erreur page');
  await browser.close();
  console.log(`\nTEST SOURIS X23c ${ok && !errs.length ? 'OK — la souris MANDATE PARTOUT, plus de stagnation' : '⚠ À REGARDER'}`);
  process.exit(ok && !errs.length ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

// Captures X10a : « RETOURS JOUEUR ~VAGUE 60 » (1280×900).
//   1. docs/x10a-orbes.png — vagues 30 : les ORBES annoncées (lignes pointillées
//      + orbes au halo rouge), une orbe RENVOYÉE en tir DORÉ par le déflecteur,
//      et la salve FUSIONNÉE (TRIPLE niveau 6 — rayons épais, ≤ 5 affichés).
//   2. docs/x10a-pause.png — la PAUSE : le monde gelé, l'overlay « PAUSE » et
//      le HUD RESTÉ visible au-dessus (l'on revient sans perdre ses repères).
// Même mécanique que x9d-shot (puppeteer-core + chrome-headless-shell).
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

const DOC = (f) => path.join(__dirname, '..', 'docs', f);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 180000,
    args: ['--no-sandbox', '--window-size=1280,900'],
  });

  // ——— CAPTURE 1 : LES ORBES (+ renvoi doré + salve fusionnée) ————————————
  const p1 = await browser.newPage();
  p1.on('pageerror', (e) => console.log('[x10a] ERREUR PAGE :', e.message));
  p1.on('console', (m) => { if (m.type() === 'error') console.log('[x10a] console.error :', m.text().slice(0, 200)); });
  await p1.setViewport({ width: 1280, height: 900 });
  await p1.goto('http://localhost:8080/?bench&wave=30&aim', { waitUntil: 'load' });
  await p1.evaluate(() => document.querySelector('#play-btn').click());
  await wait(600); // le run démarre (les mods sont remis à NU par startOrRestart)
  // La salve FUSIONNÉE : TRIPLE au niveau 6 → 8 rayons, dont 5 FUSIONNÉS
  // épaissis (+3 px) — le panneau affiche bien « 5 projectiles par salve ».
  await p1.evaluate(() => window.__setMod('triple', 6));
  // On shoote quand TROIS signaux cohabitent : des orbes VIVES/annoncées
  // (ob ≥ 6), au moins un renvoi DORÉ déjà compte (ol), et l'écran plein de jeu.
  await p1.waitForFunction(() => {
    const q = window.__probe();
    const ret = parseInt((q.ol ?? '0/0').split('/')[0], 10);
    return q.st === 'playing' && q.ob >= 6 && ret >= 1;
  }, { polling: 100, timeout: 90000 });
  // …et surtout PUIS : le plomb DORÉ du renvoi reste dans l'air ~1 s — on
  // shoote dès que le compteur de renvois INCRÉMENTE (le « ding » est frais).
  await p1.waitForFunction((n) => parseInt((window.__probe().ol ?? '').split('/')[0], 10) > n,
    { polling: 40, timeout: 60000 },
    await p1.evaluate(() => parseInt(window.__probe().ol.split('/')[0], 10)));
  await wait(140); // le tir doré a parcouru une fraction de l'écran — il EST là
  await p1.screenshot({ path: DOC('x10a-orbes.png') });
  console.log('[x10a] probe orbes :', JSON.stringify(await p1.evaluate(() => {
    const q = window.__probe(); return { wave: q.wave, st: q.st, ob: q.ob, ol: q.ol, sh: q.sh, md: (q.md ?? '').slice(0, 24) };
  })));

  // ——— CAPTURE 2 : LA PAUSE (HUD visible, monde gelé) ————————————————
  const p2 = await browser.newPage();
  p2.on('pageerror', (e) => console.log('[x10a] ERREUR PAGE :', e.message));
  p2.on('console', (m) => { if (m.type() === 'error') console.log('[x10a] console.error :', m.text().slice(0, 200)); });
  await p2.setViewport({ width: 1280, height: 900 });
  await p2.goto('http://localhost:8080/', { waitUntil: 'load' });
  await p2.evaluate(() => document.querySelector('#play-btn').click());
  await wait(1500); // la vague 1 tourne — le banc n'est pas là (pas de ?bench)
  await p2.evaluate(() => document.querySelector('#pause-btn').click()); // ⏸ du HUD
  await wait(400);  // l'overlay a le temps de se poser (CSS data-state)
  await p2.screenshot({ path: DOC('x10a-pause.png') });
  console.log('[x10a] probe pause :', JSON.stringify(await p2.evaluate(() => {
    const q = window.__probe(); return { st: q.st, wave: q.wave };
  })));

  console.log('captures →', DOC('x10a-orbes.png'), '·', DOC('x10a-pause.png'));
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
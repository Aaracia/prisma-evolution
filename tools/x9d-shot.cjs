// Captures X9d : « RETOURS DE JEU DU JOUEUR » (1280×900).
//   1. docs/x9d-respiration.png — la RESPIRATION post-boss : le compte à
//      rebours « VAGUE n DANS 3… » au centre, le coffre et les capsules
//      AIMANTÉS vers le vaisseau (la salle est calme — Hades).
//   2. docs/x9d-remplacer.png — l'écran « REMPLACER ? » : une couleur PLEINE
//      (3 emplacements HEX), la carte demandée marque « REMPLACE », les 3
//      cartes actuelles avec leur texte + RETIRER (+✦) et ANNULER.
//   3. docs/x9d-miroir.png — les CHARGES du MIROIR : points au-dessus de
//      l'aura (2 pleins / 1 éteint = en recharge).
// Même mécanique que x9a-shot (puppeteer-core + chrome-headless-shell).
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

  // ——— CAPTURE 1 : LA RESPIRATION (compte à rebours + loot aimanté) ———
  const p1 = await browser.newPage();
  p1.on('pageerror', (e) => console.log('[x9d] ERREUR PAGE :', e.message));
  p1.on('console', (m) => { if (m.type() === 'error') console.log('[x9d] console.error :', m.text().slice(0, 200)); });
  await p1.setViewport({ width: 1280, height: 900 });
  await p1.goto('http://localhost:8080/?bench&wave=5&aim', { waitUntil: 'load' });
  await p1.evaluate(() => document.querySelector('#play-btn').click());
  await wait(4500); // le Monolithe descend en arène, le pilote vise
  await p1.evaluate(() => window.__woundBoss(0.05)); // blessé : il tombe vite
  // La RESPIRATION s'ouvre dès le boss mort — on shoote dans la fenêtre
  // (le coffre arrive vers la coque en < 0,8 s ; le draft viendra ensuite).
  await p1.waitForFunction(() => {
    const q = window.__probe();
    return q.br > 0.5 && q.st === 'playing' && q.bb === 1;
  }, { polling: 80, timeout: 90000 });
  await wait(450); // le « DANS n » a tourné une fois ; le loot vole vers la coque
  await p1.screenshot({ path: DOC('x9d-respiration.png') });
  console.log('[x9d] probe respiration :', JSON.stringify(await p1.evaluate(() => {
    const q = window.__probe(); return { wave: q.wave, br: q.br, bb: q.bb, st: q.st };
  })));

  // ——— CAPTURES 2+3 : REMPLACER ? puis les charges du MIROIR ———
  const p2 = await browser.newPage();
  p2.on('pageerror', (e) => console.log('[x9d] ERREUR PAGE :', e.message));
  p2.on('console', (m) => { if (m.type() === 'error') console.log('[x9d] console.error :', m.text().slice(0, 200)); });
  await p2.setViewport({ width: 1280, height: 900 });
  await p2.goto('http://localhost:8080/', { waitUntil: 'load' });
  await p2.evaluate(() => document.querySelector('#play-btn').click());
  await wait(600);
  // Trois cartes HEX DISTINCTES → les 3 emplacements sont PLEINS (palier I).
  await p2.evaluate(() => { window.__giveCard('geo'); window.__giveCard('echo'); window.__giveCard('orbs'); });
  await wait(250);
  // Une NOUVELLE carte hex (CHANCEUX) : la couleur est pleine → « REMPLACER ? ».
  await p2.evaluate(() => window.__draftOne('chanceux'));
  await wait(300); // le draft s'affiche — la ligne CHANCEUX porte « REMPLACE »
  await p2.evaluate(() => document.querySelector('#draft-cards button').click()); // la couleur pleine ouvre l'écran
  await wait(350); // le DOM a le temps de se rendre (title + lignes + badges CUITs)
  await p2.screenshot({ path: DOC('x9d-remplacer.png') });
  console.log('[x9d] probe remplacer :', JSON.stringify(await p2.evaluate(() => {
    const q = window.__probe(); return { st: q.st, rp: q.rp, rc: q.rc };
  })));
  // Le clic sur RETIRER (ligne 1 = GÉOMÉTRIE SACRÉE) valide le remplacement.
  await p2.evaluate(() => document.querySelector('#draft-cards button').click());
  await wait(400);
  // ——— CAPTURE 3 : LE MIROIR À CHARGES (2 pleins / 1 en recharge) ———
  await p2.evaluate(() => window.__mirrorAt(2.3));
  await wait(500); // les points se dessinent autour de l'aura
  await p2.screenshot({ path: DOC('x9d-miroir.png') });
  console.log('[x9d] probe final :', JSON.stringify(await p2.evaluate(() => {
    const q = window.__probe(); return { st: q.st, rc: q.rc, cd: q.cd };
  })));

  console.log('captures →', DOC('x9d-respiration.png'), '·', DOC('x9d-remplacer.png'), '·', DOC('x9d-miroir.png'));
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

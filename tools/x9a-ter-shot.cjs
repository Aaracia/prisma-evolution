// Capture X9a-ter (v0.18.2) — docs/x9a-ter.png (1600×900).
// L'ATELIER REMPLI dans la colonne DROITE (au-dessus d'EFFETS ACTIFS) :
// en jeu à l'étage 1, or crédité via __grantOr puis achats par CLICS des
// lignes (vrai chemin payAtelier). La sonde imprime la position du panneau :
// elle doit être À DROITE (left > largeur/2). Même mécanique que x9a-shot
// (puppeteer-core + chrome-headless-shell, serveur sur :8080).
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
    args: ['--no-sandbox', '--window-size=1600,900'],
  });

  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x9a-ter] ERREUR PAGE :', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('[x9a-ter] console.error :', m.text().slice(0, 200)); });
  await p.setViewport({ width: 1600, height: 900 });
  await p.goto('http://localhost:8080/?bench&wave=16', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await new Promise((r) => setTimeout(r, 2500)); // le décor vit, les kills coulent
  // L'or paie : on crédite large puis on CLIQUE les lignes (achat EN JOUANT).
  await p.evaluate(() => window.__grantOr(9000));
  for (let i = 0; i < 28; i++) { // lots aléatoires tant que l'or le permet
    await p.evaluate(() => {
      const rows = document.querySelectorAll('#atelier-body .atl-row:not(.off)');
      if (rows.length) rows[Math.floor(Math.random() * rows.length)].click();
    });
    await new Promise((r) => setTimeout(r, 160)); // le DOM a le temps de suivre
  }
  await new Promise((r) => setTimeout(r, 4000)); // alliés en vol, décor qui fume
  const out = path.join(__dirname, '..', 'docs', 'x9a-ter.png');
  await p.screenshot({ path: out });
  // SONDE : la colonne DROITE porte l'ATELIER — left doit dépasser la moitié.
  console.log('[x9a-ter] probe :', JSON.stringify(await p.evaluate(() => {
    const q = window.__probe();
    const r = document.querySelector('#panel-atelier').getBoundingClientRect();
    return { vw: innerWidth, atelierLeft: Math.round(r.left), aDroite: r.left > innerWidth / 2,
             top: Math.round(r.top), of: q.of, og: q.og, al: q.al, wave: q.wave };
  })));
  await browser.close();
  console.log('[x9a-ter] capture →', out);
})();
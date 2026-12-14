// Captures X18c — v0.26.6 « RIEN NE TOURNE PLUS AUTOUR DU VAISSEAU » :
// · docs/x18c-vaisseau.png — le vaisseau du joueur À d=3,5 (réalisme métal) :
//   2 capsules actives (MIROIR + BOUCLIER → icônes À COMPTE À REBOURS dans la
//   barre du haut, à droite de l'or) et les 5 AILIERS engagés (sprites
//   RÉALISTES cuites) — plus RIEN d'autre autour de sa coque.
// Même mécanique que x18b-shot (puppeteer-core + chrome-headless-shell, banc
// `&bench&aim` qui joue seul ; sondes window.__x18caps / __x18hero5).
// Usage : node tools/x18c-shot.cjs   (serveur : http://localhost:8080)
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

function findShell() {
  const root = path.join(process.env.HOME ?? '', '.cache/puppeteer/chrome-headless-shell');
  for (const v of fs.readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('chrome-headless-shell introuvable (~/.cache/puppeteer)');
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DOC = (f) => path.join(__dirname, '..', 'docs', f);

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 300000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'],
  });
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('ERREUR PAGE :', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('console.error :', m.text().slice(0, 200)); });
  await p.setViewport({ width: 1024, height: 768 });
  await p.goto('http://localhost:8080/?bench&aim&d=3.5', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn')?.click());

  // La cuisson complète (rb ≥ 0,95) et des ennemis À L'ÉCRAN d'abord…
  let ok = false, tries = 0;
  while (tries++ < 400 && !ok) { // ≤ 2 min
    await wait(300);
    const st = await p.evaluate(() => (window.__probe ? window.__probe() : null));
    if (!st) continue;
    ok = st.st === 'playing' && st.en > 4 && st.rb >= 0.95;
  }
  // …puis LES DEUX CAPSULES ACTIVES et les CINQ AILIERS engagés.
  await p.evaluate(() => { window.__x18caps(); window.__x18hero5(); });
  await wait(2600); // la scène SE POSE (bannière, descente des ailiers)
  const st = await p.evaluate(() => window.__probe());
  await p.screenshot({ path: DOC('x18c-vaisseau.png') });
  console.log(`[x18c-vaisseau] capture → docs/x18c-vaisseau.png${ok ? '' : ' ⚠ (attente expirée)'} · d=${st.ed} esr=${st.esr} esn=${st.esn} en=${st.en}`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

// Capture X10c : « L'ATELIER AU NIVEAU DE TAP TITANS » (1280×900).
//   docs/x10c-atelier.png — la run EN JOUING avec le panneau ATELIER GARNI :
//   héros engagés (paliers ✓/→ visibles), compétences achetées et ACTIVES
//   (MANA entamée, CRI/CLONE en cours), pièce de boss équippée — et le rayon
//   de la FRAPPE ORBITALE au moment où il tombe. Même mécanique que les
//   x10b-shot (puppeteer-core + chrome-headless-shell, hooks window.__x10c).
const puppeteer = require('puppeteer-core');
const path = require('path');

function findShell() {
  const root = path.join(process.env.HOME ?? '', '.cache/puppeteer/chrome-headless-shell');
  for (const v of require('fs').readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (require('fs').existsSync(p)) return p;
  }
  throw new Error('chrome-headless-shell introuvable (~/.cache/puppeteer)');
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--window-size=1280,900'],
  });
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x10c] ERREUR PAGE :', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('[x10c] console.error :', m.text().slice(0, 200)); });
  await p.setViewport({ width: 1280, height: 900 });
  // Banc à vague 3 + aim : le pilote gère — on garnit l'ATELIER À LA MAIN via
  // les hooks X10c (comme un vrai joueur qui clique son panneau).
  await p.goto('http://localhost:8080/?bench&wave=3&aim&sec=120', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await wait(1200); // la vague 3 respire : l'or commence à couler
  const info = await p.evaluate(() => {
    window.__grantOr(250000); // la bourse d'une longue farm — les paliers se VOIENT
    const r = { heroes: [], skills: [] };
    for (let i = 0; i < 5; i++) r.heroes.push(window.__x10c.payHero(i, 32)); // palier 25 acquis
    for (let i = 0; i < 4; i++) r.skills.push(window.__x10c.buySkillUp(i));
    window.__x10c.buySkillUp(0); window.__x10c.buySkillUp(1); // deux compétences montées
    return r;
  });
  console.log('[x10c] achats :', JSON.stringify(info));
  await wait(500); // le panneau se recuit à 4 Hz — laisser la string tombe
  await p.evaluate(() => {
    window.__x10c.setMana(100);
    window.__x10c.trySkill(1); window.__x10c.trySkill(2); // MAIN D'OR + CLONE actifs
  });
  await p.evaluate(() => { for (let k = 0; k < 4; k++) window.__x10c.giveGear(); }); // l'équipement se VOIT
  await wait(700); // le panneau se recuit ; l'essaim descend (la cible du rayon existe)
  // La capture montre le CŒUR de X10c : faire défiler la colonne DROITE
  // (c'est ELLE qui défile à ≥ 1000 px — style.css X9a-ter) jusqu'aux
  // COMPÉTENCES (boutons ACTIF, jauge entamée) et à L'ÉQUIPEMENT.
  await p.evaluate(() => {
    const col = document.querySelector('#side-col-right');
    const sk = document.querySelector('.sk-row');
    if (col && sk) { // le décalage des RECTS — offsetTop ment si un ancêtre est positionné
      const dr = sk.getBoundingClientRect().top - col.getBoundingClientRect().top;
      col.scrollTop += dr - 16;
    }
    window.__x10c.setMana(100);
    window.__x10c.trySkill(0); // FRAPPE ORBITALE — le rayon tombe pendant la capture
  });
  await wait(120); // dans la fenêtre du rayon CUIT (BEAM_T = 0,35 s)
  await p.screenshot({ path: path.join(__dirname, '..', 'docs', 'x10c-atelier.png') });
  console.log('[x10c] capture → docs/x10c-atelier.png');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

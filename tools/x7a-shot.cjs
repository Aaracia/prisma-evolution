// Capture X7a : LE JUICE en PLEIN COMBAT — chiffres de dégâts colorés + un
// critique JAUNE « ! ». Même mécanique que x6c-shot (puppeteer-core +
// chrome-headless-shell du cache) ; le BANC autopilote (`?bench&aim`), tire en
// continu et la vague 13 porte déjà des ÉLITES RARES (annonce « ÉLITE RARE ! »).
// `&cards=oeil` monte la chance critique (8 % base + 8 % = 16 %, ×2,5) pour
// attraper un critique au cadrage — la série de kills s'affiche en haut à droite.
// → docs/x7a.png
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
    args: ['--no-sandbox', '--window-size=680,920'],
  });
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x7a] ERREUR PAGE :', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('[x7a] console.error :', m.text().slice(0, 200)); });
  await p.setViewport({ width: 680, height: 920 });
  // Le banc : vague 13 (ÉLITES), visée + tir continu, ŒIL DU PRÉDATEUR pris.
  await p.goto('http://localhost:8080/?bench&wave=13&aim&cards=oeil', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  // Laisse la fight s'installer : vagues pleines, ÉLITES announceées, série de
  // kills en cours — puis on cadre (les chiffres vivent 0,7 s : le capture est
  // ALÉATOIRE mais le tir continu en garantit la présence quasi à chaque frame).
  await new Promise((r) => setTimeout(r, 26000));
  const out = path.join(__dirname, '..', 'docs', 'x7a.png');
  await p.screenshot({ path: out });
  console.log('[x7a] probe :', JSON.stringify(await p.evaluate(() => (window.__probe ? window.__probe() : null))));
  console.log('capture →', out);
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

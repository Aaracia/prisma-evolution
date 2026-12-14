// Captures X19 — v0.29.0 « L'INTERFACE ÉVOLUE AVEC LES VAISSEAUX », SIX images
// en 1024×768 avec L'ÉCRAN DE CARTE OUVERT (le draft), à six réalismes :
//   · docs/x19-d0.png  : d = 0   — ÈRE 1, seul le calque néon.
//   · docs/x19-d2.png  : d = 2,0 — hologramme plein (fin du fondu de la vague 9).
//   · docs/x19-d25.png : d = 2,5 — moitié hologramme / moitié métal.
//   · docs/x19-d3.png  : d = 3,0 — métal plein (border-image ere3-*).
//   · docs/x19-d35.png : d = 3,5 — moitié métal / moitié cockpit.
//   · docs/x19-d4.png  : d = 4,0 — cockpit plein (border-image ere4-*).
// `d=N` FORCE le réalisme (option du banc, lue par src/eres.js) ; le bench
// (&bench&aim) joue seul jusqu'au PREMIER écran de carte, puis la capture.
// Même mécanique que les x18b-shot (puppeteer-core + chrome-headless-shell).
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

/** Ouvre la page à d FORCE (&cards : le banc s'ARRÊTE sur les vrais écrans),
 *  lance le banc et résout par un clic les écrans intermédiaires (amélioration,
 *  comptoir, module) jusqu'à L'ÉCRAN DE CARTE OUVERT (« draft » ou « doors ») —
 *  puis laisse le fondu CSS des calques SE POSER (1,5 s ; 2 s à la vague 9)
 *  avant de capturer. */
const CARD_STATES = ['draft', 'doors'];
async function shot(browser, name, d) {
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log(`[${name}] ERREUR PAGE :`, e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log(`[${name}] console.error :`, m.text().slice(0, 200)); });
  await p.setViewport({ width: 1024, height: 768 });
  await p.goto(`http://localhost:8080/?bench&aim&cards&d=${d}`, { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn')?.click());
  let ok = false, tries = 0;
  while (tries++ < 900 && !ok) { // ≤ ~3,75 min : l'écran de carte arrive en 1-2 vagues
    await wait(250);
    const st = await p.evaluate(() => (window.__probe ? window.__probe() : null));
    if (!st) continue;
    if (CARD_STATES.includes(st.st)) { ok = true; break; }
    // Les écrans INTERMÉDIAires se règlent au clic — la capture VISE l'écran de
    // carte (titres « NOUVELLE CARTE / FORGE / DUO » du draft, ou les portes).
    if (st.st === 'upgrade' || st.st === 'module') {
      await p.evaluate(() => document.querySelector('#upgrade-cards .pick-row, #module-cards .pick-row')?.click());
    } else if (st.st === 'shop') {
      await p.evaluate(() => {
        document.querySelector('#shop-cards .pick-row')?.click();
        document.querySelector('#shop-close-btn')?.click();
      });
    }
  }
  await wait(2600); // le reste : les calques CSS se sont POSES (1,5–2 s)
  await p.screenshot({ path: DOC(name) });
  console.log(`[${name}] capture → docs/${name} (d = ${d})${ok ? '' : ' ⚠ (attente expirée)'}`);
  await p.close();
}

const SHOTS = [
  ['x19-d0.png', '0'], ['x19-d2.png', '2'], ['x19-d25.png', '2.5'],
  ['x19-d3.png', '3'], ['x19-d35.png', '3.5'], ['x19-d4.png', '4'],
];

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 600000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'],
  });

  // `node tools/x19-shot.cjs [mot-clé]` — sans argument : les SIX captures.
  const ONLY = process.argv[2] ?? '';
  for (const [name, d] of SHOTS) {
    if (!ONLY || name.includes(ONLY)) await shot(browser, name, d);
  }

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
// Captures X18b — v0.26.0 « LES VAISSEAUX DEVIENNENT RÉALISTES AU FIL DES
// VAGUES », CINQ images en 1024×768 :
// · docs/x18b-v5.png   : l'ÈRE 1 — vagues néon (les formes dessinées, inchangées).
// · docs/x18b-v12.png  : le début du réalisme (cycle 12 → d ≈ 2,19 — hologramme).
// · docs/x18b-v24.png  : le cœur des ères (cycle 24 → d ≈ 2,97 — métal).
// · docs/x18b-v38.png  : le réalisme maximal AVEC BOSS (cycle 38 → d ≈ 3,87 ;
//                        la vague 5 est une vague de palier — le boss vient).
// · docs/x18b-saut.png : PENDANT le SAUT QUANTIQUE (fin du cycle 40 — les
//                        vaisseaux se plient en traits lumineux vers le centre).
// `cycle=N` force la position dans le cycle ; le banc (&bench&aim) joue seul.
// Même mécanique que les x15a-shot (puppeteer-core + chrome-headless-shell).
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

/** Ouvre la page, lance le banc, attend que des ennemis SOIENT À L'ÉCRAN et
 *  (si réalisme) que la cuisson soit complète — puis laisse la bannière et
 *  la descente SE POSER (2,6 s) avant de capturer une image habitée. */
async function shot(browser, name, qs, until) {
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log(`[${name}] ERREUR PAGE :`, e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log(`[${name}] console.error :`, m.text().slice(0, 200)); });
  await p.setViewport({ width: 1024, height: 768 });
  await p.goto(`http://localhost:8080/?bench&aim${qs}`, { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn')?.click());
  let ok = false, tries = 0;
  while (tries++ < 700 && !ok) { // ≤ ~3,5 min : les boss de palier peuvent tarder
    await wait(300);
    const st = await p.evaluate(() => (window.__probe ? window.__probe() : null));
    if (!st) continue;
    ok = until(st);
  }
  await wait(name === 'x18b-saut.png' ? 300 : 2600); // le reste : la scène SE POSE
  await p.screenshot({ path: DOC(name) });
  console.log(`[${name}] capture → docs/${name}${ok ? '' : ' ⚠ (attente expirée)'}`);
  await p.close();
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 600000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'],
  });

  // `node tools/x18b-shot.cjs [mot-clé]` — sans argument : les CINQ captures.
  const ONLY = process.argv[2] ?? '';
  const want = (n) => !ONLY || n.includes(ONLY);

  // L'ÈRE 1 : vagues 1-8 — le rendu néon actuel, INCHANGÉ.
  if (want('v5')) await shot(browser, 'x18b-v5.png', '&wave=5', (s) => s.st === 'playing' && s.en > 4);
  // LE DÉBUT DU RÉALISME : d ≈ 2,19 (hologramme filaire) — cuisson complète.
  if (want('v12')) await shot(browser, 'x18b-v12.png', '&wave=12&cycle=12', (s) => s.st === 'playing' && s.en > 4 && s.rb >= 0.95);
  // LE CŒUR DES ÈRES : d ≈ 2,97 (métal brut) — décor ere2→ere3 fondu.
  if (want('v24')) await shot(browser, 'x18b-v24.png', '&wave=24&cycle=24', (s) => s.st === 'playing' && s.en > 4 && s.rb >= 0.95);
  // LE SOMMET : d ≈ 3,87 — la capture VISE LES ENNEMIS ORDINAIRES à l'écran
  // (la critique X18c portait sur EUX : tous en sprite réaliste). La vague
  // de palier amène d'abord le BOSS (seul à l'écran, puis tué) ; la FARM qui
  // suit remplit l'aire — c'est là qu'on capture.
  if (want('v38')) await shot(browser, 'x18b-v38.png', '&wave=5&cycle=38', (s) => s.st === 'playing' && s.en > 4 && s.rb >= 0.95);
  // LE SAUT QUANTIQUE : la vague 41 (premier cycle NEUF) déclenche la
  // cinématique DÈS son annonce — on la capture en FIN DE PLIAGE (les traits
  // lumineux sont au plus LONGS, le bandeau tient encore).
  if (want('saut')) await shot(browser, 'x18b-saut.png', '&wave=41', (s) => s.sj > 0.1 && s.sj < 0.75);

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
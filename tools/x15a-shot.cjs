// Captures X15a — v0.24.0 « UN ÉCRAN DE JEU QU'ON COMPREND EN 3 SECONDES »,
// TROIS images en 1024×768 :
// · docs/x15a-titre.png  : l'écran-titre — UNE ligne d'aide, six cartes de
//   vaisseau (nom + phrase ≤ 10 mots + geste ≤ 6 mots).
// · docs/x15a-jeu.png    : UNE vague avec ennemis, ÉLITES et capsules à
//   l'écran — le HUD ne montre plus que vague · cœurs | or ● · combo.
// · docs/x15a-pause.png  : la pause — l'encadré COMMANDES (le geste du
//   vaisseau choisi), les options, le lien discret du Codex.
// Même mécanique que les x14a3-shot (puppeteer-core + chrome-headless-shell).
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

  // ——— 0. L'ÉCRAN-TITRE (la ligne d'aide UNIQUE, les cartes vaisseau) ————————
  {
    const p = await browser.newPage();
    p.on('pageerror', (e) => console.log('[x15a·titre] ERREUR PAGE :', e.message));
    p.on('console', (m) => { if (m.type() === 'error') console.log('[x15a·titre] console.error :', m.text().slice(0, 200)); });
    await p.setViewport({ width: 1024, height: 768 });
    await p.goto('http://localhost:8080/', { waitUntil: 'load' });
    await wait(2600); // le prewarm cuit tout ; les démos tournent déjà en boucle
    const lines = await p.evaluate(() => (document.querySelector('#overlay-text')?.textContent ?? '').split('\n').filter(Boolean).length);
    console.log(`[x15a·titre] lignes d'aide : ${lines} (attente : 1)`);
    await p.screenshot({ path: DOC('x15a-titre.png') });
    console.log('[x15a·titre] capture → docs/x15a-titre.png');
    await p.close();
  }

  // ——— 1. UNE VAGUE avec ennemis, élites et capsules à l'écran —————————————
  {
    const p = await browser.newPage();
    p.on('pageerror', (e) => console.log('[x15a·jeu] ERREUR PAGE :', e.message));
    p.on('console', (m) => { if (m.type() === 'error') console.log('[x15a·jeu] console.error :', m.text().slice(0, 200)); });
    await p.setViewport({ width: 1024, height: 768 });
    // Vague 13 : les CHAMPIONS (élites à affixes) sont au tirage ; le banc
    // (&aim) joue tout seul — les capsules tombent des kills.
    await p.goto('http://localhost:8080/?bench&aim&wave=13', { waitUntil: 'load' });
    await p.evaluate(() => document.querySelector('#play-btn')?.click());
    let ok = false, tries = 0;
    while (tries++ < 120 && !ok) {
      await wait(320);
      const pr = await p.evaluate(() => window.__probe());
      // ennemis EN MASSE + au moins UNE élite vivante.
      ok = pr && pr.en > 4 && pr.lc >= 1;
    }
    console.log(`[x15a·jeu] ennemis + élite : ${ok ? 'OUI' : 'NON'} après ${tries} sondes`);
    // Le banc ne déborde presque JAMAIS de capsules — on en sème trois (sonde
    // __seedCaps) pour que la capture montre LE loot sans étiquette.
    await p.evaluate(() => window.__seedCaps(3));
    await wait(1600); // les capsules tombent, la vague entre dans l'aire
    await p.screenshot({ path: DOC('x15a-jeu.png') });
    console.log('[x15a·jeu] capture → docs/x15a-jeu.png');
    // ——— 2. LA PAUSE : le clic DROIT la pose ; l'encadré COMMANDES se lit ————
    await p.mouse.click(512, 400, { button: 'right' });
    await wait(600);
    const st = await p.evaluate(() => document.body.dataset.state);
    console.log(`[x15a·pause] état : ${st} (attente : pause)`);
    await p.screenshot({ path: DOC('x15a-pause.png') });
    console.log('[x15a·pause] capture → docs/x15a-pause.png');
    await p.close();
  }

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

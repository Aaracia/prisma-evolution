// Captures X14a3 — v0.23.0 « DESSINS ET MENU », SEPT images en 1024×768 :
// · docs/x14a-choix.png          : l'écran-titre « CHOISIS TON VAISSEAU » —
//   six cartes en deux rangées de trois, démos animées, verrous grisés ◆.
// · docs/x14a-<id>.png ×6        : CHACUN des six vaisseaux EN ACTION pendant
//   SON geste (sondé dans window.__probe : surrégime, cible+rails, parade,
//   pistons armés/ruée, drones dehors, obus en vol). Pas de fullrun.
// Même mécanique que les x12a-shot (puppeteer-core + chrome-headless-shell).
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

// Une sauvegarde HYBRIDE pour l'écran de choix : la FLÈCHE et le RICOCHET
// possédés, 95 ◆ en poche (Traqueur/Bélier achetables, essaim/démolisseur
// verrouillés) — les DEUX états de carte se lisent sur UNE capture.
const X6_MENU = JSON.stringify({
  noyaux: 95, noyTot: 400, owned: ['fleche', 'ricochet'], ship: 'fleche',
  heat: {}, mastery: { fleche: 30 }, art: {}, jumps: 0,
});
// Le banc : TOUS les vaisseaux possédés (l'achat n'entre pas dans la mesure).
const X6_ALL = JSON.stringify({
  noyaux: 0, noyTot: 900, owned: ['fleche', 'traqueur', 'ricochet', 'belier', 'essaim', 'demolisseur'],
  ship: 'fleche', heat: {}, mastery: {}, art: {}, jumps: 0,
});

// LE geste à CHERCHER dans la sonde — un prédicat par vaisseau (son __probe).
const GESTE = {
  fleche: (p) => p.su > 0.45,                       // ailerons OUVERTS + réacteur en V qui luit
  traqueur: (p) => p.mk === 1 && p.rg > 0,          // CIBLE marquée + rails qui luisent
  ricochet: (p) => p.at > 0,                        // PARADE : l'anneau plein + flash bleu
  belier: (p) => p.ar >= 0.98 || p.ch === 1,        // pistons ARMÉS (ou la ruée en cours)
  essaim: (p) => p.dout >= 2,                       // drones DEHORS (alvéoles éteintes)
  demolisseur: (p) => p.obn >= 1,                   // un obus en vol — sa gemme brille
};

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 300000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'],
  });

  // ——— 0. « CHOISIS TON VAISSEAU » — l'écran-titre lui-même ————————————————
  {
    const p = await browser.newPage();
    p.on('pageerror', (e) => console.log('[x14a3] ERREUR PAGE :', e.message));
    p.on('console', (m) => { if (m.type() === 'error') console.log('[x14a3] console.error :', m.text().slice(0, 200)); });
    await p.setViewport({ width: 1024, height: 768 });
    await p.evaluateOnNewDocument((x6) => localStorage.setItem('geo-swarm-x6', x6), X6_MENU);
    await p.goto('http://localhost:8080/', { waitUntil: 'load' });
    await wait(2600); // le prewarm cuit tout ; les démos tournent déjà en boucle
    const n = await p.evaluate(() => document.querySelectorAll('#ship-picker .ship-card').length);
    const locks = await p.evaluate(() => document.querySelectorAll('#ship-picker .ship-card.lock').length);
    console.log(`[x14a3] CHOIX — ${n} cartes · ${locks} verrouillées (attente : 6 · 4)`);
    await p.screenshot({ path: DOC('x14a-choix.png') });
    console.log('[x14a3] capture → docs/x14a-choix.png');
    await p.close();
  }

  // ——— 1..6. CHAQUE VAISSEAU EN ACTION PENDANT SON GESTE ———————————————
  for (const id of ['fleche', 'traqueur', 'ricochet', 'belier', 'essaim', 'demolisseur']) {
    const p = await browser.newPage();
    p.on('pageerror', (e) => console.log(`[x14a3·${id}] ERREUR PAGE :`, e.message));
    p.on('console', (m) => { if (m.type() === 'error') console.log(`[x14a3·${id}] console.error :`, m.text().slice(0, 200)); });
    await p.setViewport({ width: 1024, height: 768 });
    await p.evaluateOnNewDocument((x6) => localStorage.setItem('geo-swarm-x6', x6), X6_ALL);
    await p.goto(`http://localhost:8080/?bench&aim&ship=${id}`, { waitUntil: 'load' });
    await p.evaluate(() => document.querySelector('#play-btn')?.click());
    // SON geste, sondé : le banc joue le vaisseau — on attend la frame juste.
    let ok = false, tries = 0;
    while (tries++ < 90 && !ok) {
      await wait(320);
      const pr = await p.evaluate(() => window.__probe());
      if (pr && GESTE[id](pr)) ok = true;
    }
    console.log(`[x14a3·${id}] geste ${ok ? 'ATTRAPÉ' : 'NON VU (repli : état courant)'} après ${tries} sondes`);
    await wait(120); // la frame du geste est passée — capture immédiate
    await p.screenshot({ path: DOC(`x14a-${id}.png`) });
    console.log(`[x14a3·${id}] capture → docs/x14a-${id}.png`);
    await p.close();
  }

  await browser.close();
  console.log('[x14a3] terminé — pas de fullrun, comme demandé.');
})().catch((e) => { console.error(e); process.exit(1); });

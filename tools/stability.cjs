// Test de STABILITÉ (R1.2) : le bench en mode MORTAL + CARTES joue 4 vagues
// de 120 s (13, 14, 16, 19) et remonte TOUTE erreur — pageerror CDP ET filet
// interne (window.__probe().err). Les cartes sont réellement rendues puis
// cliquées par le harness : les chemins que saute le bench standard sont
// EXACTEMENT ceux du joueur. S1 : « CHOISIS UNE CARTE » est LE seul écran
// entre les vagues (state 'draft') — le harness en prend la première carte.
// ship=N (argv) mesure les SIX VAISSEAUX — le banc joue le vaisseau (`&ship=`).
// Usage : node tools/stability.cjs [sec] [vagues,ex:13,14,16,19] [ship]
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const os = require('os');
const path = require('path');

function findShell() {
  const root = path.join(os.homedir(), '.cache/puppeteer/chrome-headless-shell');
  for (const v of fs.readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('chrome-headless-shell introuvable (~/.cache/puppeteer)');
}

const WAVES = (process.argv[3] ?? '13,14,16,19').split(',').map(Number).filter((n) => n > 0);
const SEC = parseInt(process.argv[2] ?? '120', 10); // durée de JEU par vague
const SHIP = process.argv[4] ?? '';                 // X14a2 : le vaisseau (`&ship=`)
// X18b : les options joignent la query comme au bench — `node tools/stability.cjs 30 13,24 '' d=2.6`
const EXTRA = process.argv.slice(5).filter((a) => a.includes('=')).join('&'); // ex : d=2.6 · cycle=14
// X16j — SPEED : le banc ACCÉLÉRÉ en ENV (`SPEED=4 node tools/stability.cjs 30`).
// La STABILITÉ (fps) se mesure toujours à SPEED=1 ; SPEED sert aux bancs de jeu.
const SPEED = Math.min(8, Math.max(1, parseInt(process.env.SPEED ?? '1', 10) || 1));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 600000, // 4 × ~2 min de jeu réel : pas de fausse panique CDP
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });

  let totalErr = 0;
  for (const wave of WAVES) {
    const page = await browser.newPage();
    const errs = [];
    page.on('pageerror', (e) => { errs.push(e.message); console.log(`[w${wave}${SHIP ? `·${SHIP}` : ''}] ERREUR PAGE : ${e.message}`); });
    page.on('console', (m) => { if (m.type() === 'error') console.log(`[w${wave}${SHIP ? `·${SHIP}` : ''}] console.error : ${m.text().slice(0, 200)}`); });
    await page.goto(`http://localhost:8080/?bench&mortal&cards&sec=${SEC}&wave=${wave}${SHIP ? `&ship=${SHIP}` : ''}${EXTRA ? `&${EXTRA}` : ''}${SPEED > 1 ? `&speed=${SPEED}` : ''}`, { waitUntil: 'load' });
    await page.evaluate(() => { window.__cvWhy = []; document.querySelector('#play-btn').click(); });

    // Boucle du harness : clique les vraies cartes dès que le jeu les propose,
    // suit la sonde, s'arrête au rapport (window.__bench) ou à 4 × la durée.
    const t0 = Date.now();
    let row = null;
    while (Date.now() - t0 < SEC * 4 * 1000) {
      const st = await page.evaluate(() => ({
        bench: window.__bench ?? null,
        probe: window.__probe ? window.__probe() : null,
      }));
      if (st.probe && st.probe.state === 'draft') {   // S1 : LE seul écran entre
        // les vagues — le harness le DRAINE comme un joueur vorace : première
        // carte, toujours (les portes/comptoir/module n'existent plus).
        await page.evaluate(() => document.querySelector('#draft-cards .pick-row')?.click());
      }
      if (st.bench) { row = st.bench; break; }
      await new Promise((r) => setTimeout(r, 400));
    }

    const internal = row ? (row.erreurs ?? 0) : -1;
    totalErr += errs.length + Math.max(0, internal);
    console.log(`— vague ${wave} :`, row ? JSON.stringify(row) : 'PAS DE RAPPORT',
      `· pageerror ${errs.length} · filet interne ${internal}`);
    if (row && row.premiere_erreur) console.log(`— vague ${wave} — première erreur :\n${row.premiere_erreur}`);
    const why = await page.evaluate(() => window.__cvWhy ?? []); // canvas tardifs : LA pile
    if (why.length) console.log(`— vague ${wave} — canvas tardifs :`, JSON.stringify(why, null, 1));
    await page.close();
  }

  console.log(totalErr === 0 ? '\nSTABILITÉ OK — zéro erreur sur 4 vagues.' : `\n${totalErr} ERREUR(S) À CORRIGER.`);
  await browser.close();
  process.exit(totalErr === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

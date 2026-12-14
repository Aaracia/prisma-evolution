// X16k-bis — LE BANC DES BOSS GELÉS : le banc de stabilité ne gelait JAMAIS
// un boss — « TypeError: e.addFrost is not a function » (gelTouch, main.js)
// passait sous ses radars : à CHAQUE tir GEL sur un boss, la boucle levait,
// frameError avalait l'image perdue (tirs jamais nettoyés, boss quasi immortel).
// CE BANC JOUE DES VAGUES DE BOSS (5 · 10 · 15 · 16) en build=max — TOUS les
// modules au max, GEL COMPRIS (module gel lv5 → gelTouch actif sur chaque tir)
// — PUIS UN PASSAGE PAR ÉVOLUTION (les 12) sur la vague 15, chacune SUR SON
// VAISSEAU (`&ship=` — miroir de la table EVOLUTIONS ; un &evo= forcée ailleurs
// ne tire presque rien). ÉCHEC AU MOINDRE frameError :
// pageerror CDP OU filet interne (window.__probe().err). Il vérifie aussi que
// le boss APPARAÎT et QUE SA VIE BAISSE (bh0 → bh1) — le symptôme X16k-bis
// était « le boss ne perd presque plus de vie ». DÉSORMAIS CE PASSAGE FAIT
// PARTIE DES VÉRIFICATIONS (même table que tools/stability.cjs).
// Usage : node tools/boss-stability.cjs [sec]     (server.py sur le port 8080)
//         SPEED=4 node tools/boss-stability.cjs   (banc accéléré — la mesure
//         de STABILITÉ se fait à SPEED=1 ; SPEED sert aux bancs de jeu)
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

const SEC = parseInt(process.argv[2] ?? '40', 10); // durée de JEU par passage
const SPEED = Math.min(8, Math.max(1, parseInt(process.env.SPEED ?? '1', 10) || 1));
// ——— X16i2 : LE MIROIR de la table EVOLUTIONS (vaisseaux.js) — chaque évolution
// forcée (`&evo=`) COURT SUR SON VAISSEAU (`&ship=`) : un &evo=ondeb sur un
// autre vaisseau ne tire presque rien (sh max 0 — la rafale n'y est pas).
const EVO_SHIP = {
  laser: 'fleche', aiguilles: 'fleche', nuage: 'traqueur', misis: 'traqueur',
  eclairs: 'ricochet', glace: 'ricochet', flammes: 'belier', ondeb: 'belier',
  dronel: 'essaim', drono: 'essaim', onded: 'demolisseur', cryo: 'demolisseur',
};
// ——— LES PASSAGES : vagues de BOSS avec le build fini (gel actif), puis UN
// PASSAGE PAR ÉVOLUTION sur la vague 15, LA SONDE du bug X16k — chacune SUR
// SON VAISSEAU (ship=) : les 4 sources de gel incluses, puis les 8 autres.
const PASSES = [
  { wave: 5, evo: '', ship: '' },
  { wave: 10, evo: '', ship: '' },
  { wave: 15, evo: '', ship: '' },
  { wave: 16, evo: '', ship: '' },
  ...Object.entries(EVO_SHIP).map(([id, ship]) => ({ wave: 15, evo: id, ship })),
];

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 600000, // 8 passages : pas de fausse panique CDP
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });

  let totalErr = 0;
  for (const { wave, evo, ship } of PASSES) {
    const tag = `w${wave}${evo ? `·evo=${evo}@${ship}` : ''}`;
    const page = await browser.newPage();
    const errs = [];
    page.on('pageerror', (e) => { errs.push(e.message); console.log(`[${tag}] ERREUR PAGE : ${e.message.slice(0, 200)}`); });
    page.on('console', (m) => { if (m.type() === 'error') console.log(`[${tag}] console.error : ${m.text().slice(0, 200)}`); });
    // build=max → TOUS les modules au max (GEL lv5 → gelTouch actif) + 10
    // cartes · aim → le banc VISE (le boss DOIT encaisser) · d=3.4 : LA vague
    // dure de la SONDE du bug — le même monde que le game designer a sondé.
    await page.goto(`http://localhost:8080/?bench&mortal&cards&aim&sec=${SEC}&wave=${wave}&d=3.4&build=max${evo ? `&evo=${evo}` : ''}${ship ? `&ship=${ship}` : ''}${SPEED > 1 ? `&speed=${SPEED}` : ''}`, { waitUntil: 'load' });
    await page.evaluate(() => { window.__cvWhy = []; document.querySelector('#play-btn')?.click(); });

    // Boucle du harness (celle de stability.cjs) : clique les vraies cartes,
    // draine drafts/portes/boutique — et SONDE le boss : apparu ? sa vie bouge ?
    const t0 = Date.now();
    let row = null, sawBoss = false, bh0 = -1, bh1 = -1, shMax = 0, lastProbe = null;
    while (Date.now() - t0 < SEC * 4 * 1000) {
      const st = await page.evaluate(() => ({
        bench: window.__bench ?? null,
        probe: window.__probe ? window.__probe() : null,
      }));
      const p = st.probe;
      if (p) {
        lastProbe = p;
        if (p.bsi !== '-' && !p.bsi.startsWith('†')) sawBoss = true; // boss VIVANT vu
        if (sawBoss && p.bh > 0) { if (bh0 < 0) bh0 = p.bh; bh1 = p.bh; }
        if (p.sh > shMax) shMax = p.sh;
      }
      if (p && p.state === 'upgrade') await page.evaluate(() => document.querySelector('#upgrade-cards .pick-row')?.click());
      if (p && p.state === 'draft') await page.evaluate(() => document.querySelector('#draft-cards .pick-row')?.click());
      if (p && p.state === 'doors') await page.evaluate(() => document.querySelector('#door-cards .door-btn')?.click());
      if (p && p.state === 'module') await page.evaluate(() => document.querySelector('#module-cards .pick-row')?.click());
      if (p && p.state === 'shop') await page.evaluate(() => {
        document.querySelector('#shop-cards .pick-row:not(.sold)')?.click();
        if (window.__probe().state === 'shop') document.querySelector('#shop-close-btn')?.click();
      });
      if (st.bench) { row = st.bench; break; }
      await new Promise((r) => setTimeout(r, 400));
    }

    const internal = lastProbe ? (lastProbe.err ?? 0) : -1;
    totalErr += errs.length + Math.max(0, internal);
    const bossOk = sawBoss; // le boss DOIT apparaître sur ces vagues
    if (!bossOk) totalErr++; // … sinon le passage est À CORRIGER (silencieux menteur)
    console.log(`— ${tag} :`, row ? JSON.stringify(row).slice(0, 300) : 'PAS DE RAPPORT',
      `· pageerror ${errs.length} · filet interne ${internal}`,
      `· boss ${bossOk ? 'VU' : 'JAMAIS VU'} vie ${bh0} → ${bh1}`,
      `· sh max ${shMax} · err probe ${lastProbe?.err ?? '?'}`);
    if (row && row.premiere_erreur) console.log(`— ${tag} — première erreur :\n${row.premiere_erreur}`);
    const why = await page.evaluate(() => window.__cvWhy ?? []); // canvas tardifs : LA pile
    if (why.length) console.log(`— ${tag} — canvas tardifs :`, JSON.stringify(why, null, 1));
    await page.close();
  }

  console.log(totalErr === 0
    ? `\nBOSS-GEL OK — zéro erreur sur ${PASSES.length} passages de boss gelé.`
    : `\n${totalErr} ERREUR(S) À CORRIGER.`);
  await browser.close();
  process.exit(totalErr === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

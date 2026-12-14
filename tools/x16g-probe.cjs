// X16g — LA SONDE « PILOTE IMMOBILE » : `node tools/x16g-probe.cjs [secondes]`.
// Le banc `&idle` pose le vaisseau AU CENTRE (fleche, vague 1, TRIPLE niveau
// 3 forcé) et il TIENT le tir — le « doigt posé » du retour joueur. On sonde
// la __probe chaque seconde et on VÉRIFIE que le jeu OBLIGE À BOUGER :
//   · la 1re vie est perdue AVANT la vague 4 ;
//   · le pilote MORT (bDeaths, banc mortal) avant la vague 8.
// Le champ `bmt` dit ce que fait l'artillerie : « T<fuse> » = cible vivante,
// un nombre = secondes d'immobilité accumulées. Usage :
//   node tools/x16g-probe.cjs        — 420 s max, coupe à la mort
//   node tools/x16g-probe.cjs 300    — fenêtre plus courte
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

const SEC = parseInt(process.argv[2] ?? '420', 10) || 420;

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: (SEC + 180) * 1000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });
  const page = await browser.newPage();
  let pageErrs = 0;
  page.on('pageerror', (e) => { pageErrs++; console.log(`ERREUR PAGE : ${e.message}`); });
  await page.goto(`http://localhost:8080/?bench&ship=fleche&wave=1&idle&mortal&sec=${SEC + 60}`, { waitUntil: 'load' });
  await page.evaluate(() => document.querySelector('#play-btn').click());

  let maxWave = 1, lifeWave = -1, deathWave = -1, deathAt = -1;
  const wall = Date.now();
  let lastPrint = 0, dead = false;
  while (Date.now() - wall < SEC * 1000 && !dead) {
    await new Promise((r) => setTimeout(r, 1000));
    let p;
    try { p = await page.evaluate(() => window.__probe()); } catch { break; }
    const now = (Date.now() - wall) / 1000;
    if ((p.wave ?? 1) > maxWave) maxWave = p.wave;
    if (lifeWave < 0 && (p.ll ?? 0) >= 1) lifeWave = p.wave;   // 1re vie perchée
    if (deathWave < 0 && (p.bt ?? 0) >= 1) { deathWave = p.wave; deathAt = now; dead = true; }
    if (now - lastPrint >= 10) {
      lastPrint = now;
      console.log(`t=${now.toFixed(0)}s vague ${p.wave} · vies perdues ${p.ll} · morts ${p.bt} · bmt=${p.bmt} · md=${p.md}`);
    }
  }
  const passLife = lifeWave >= 0 && lifeWave < 4;
  const passDeath = deathWave >= 0 && deathWave < 8;
  console.log(`\nX16g « pilote immobile » — vague max ${maxWave}` +
    ` · 1re vie perdue : ${lifeWave < 0 ? 'JAMAIS' : `vague ${lifeWave}`}${passLife ? ' ✓ (< vague 4)' : ' ✗'}` +
    ` · mort : ${deathWave < 0 ? `PAS ENCORE (${SEC} s)` : `${deathAt.toFixed(0)} s, vague ${deathWave}`}${passDeath ? ' ✓ (< vague 8)' : ' ✗'}` +
    ` · erreurs page : ${pageErrs}`);
  console.log(passLife && passDeath ? 'SONDE X16g OK — le doigt posé ne suffit plus.' : 'SONDE X16g ÉCHOUÉE — le jeu reste trop simple.');
  await browser.close();
  process.exit(passLife && passDeath ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

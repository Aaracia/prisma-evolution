// X16c — LE BANC DE PREUVE DE LA PHASE : `node tools/x16c-probe.cjs <ship>
// <vague0> <secondes> [nsht] [mortal]`. Lance le jeu en headless (vaisseau,
// vague de départ, banc SANS TIR, mortal), SONDE la __probe chaque seconde et
// rapporte les cibles X16c : progression des vagues (le bug de la vague 29 ?),
// vies perdues (nsht : « perdre ses 3 vies avant la vague 4 »), part passive
// (dpa/dpp ≤ 25 %), détonation mesurée (bhm < 10 · bdm ≤ 200 px), sauts (jpn).
// Usage :
//   node tools/x16c-probe.cjs demolisseur 25 240          — la détonation + les sauts
//   node tools/x16c-probe.cjs demolisseur 29 300          — le bug de la vague 29
//   node tools/x16c-probe.cjs fleche 1 240 nsht mortal    — le pilote qui NE TIRE PAS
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

const SHIP = process.argv[2] ?? 'fleche';
const WAVE0 = parseInt(process.argv[3] ?? '1', 10) || 1;
const SEC = parseInt(process.argv[4] ?? '240', 10) || 240;
const NSHT = process.argv.includes('nsht');
const MORTAL = process.argv.includes('mortal');

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: (SEC + 180) * 1000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });
  const page = await browser.newPage();
  let pageErrs = 0;
  page.on('pageerror', (e) => { pageErrs++; console.log(`ERREUR PAGE : ${e.message}`); });
  await page.goto(`http://localhost:8080/?bench&ship=${SHIP}&wave=${WAVE0}&aim${NSHT ? '&nsht' : ''}${MORTAL ? '&mortal' : ''}&sec=${SEC + 60}`, { waitUntil: 'load' });
  await page.evaluate(() => document.querySelector('#play-btn').click());

  let maxWave = WAVE0, ll4 = null, last = {}, wall = Date.now(), lastPrint = 0;
  let brokeLogged = false;
  let jumpSeen = 0, stallWave = null, stallAt = 0;
  while (Date.now() - wall < SEC * 1000) {
    await new Promise((r) => setTimeout(r, 1000));
    let p;
    try { p = await page.evaluate(() => window.__probe()); } catch (e) {
      if (!brokeLogged) { brokeLogged = true; console.log(`SONDE KO : ${String(e.message ?? e).slice(0, 160)} — __probe=${await page.evaluate(() => typeof window.__probe)}`); }
      break;
    }
    last = p;
    if (NSHT && ll4 === null && (p.wave ?? 0) >= 4) ll4 = p.ll ?? 0; // X16c : les vies perdues AVANT la vague 4
    if ((p.wave ?? 0) > maxWave) maxWave = p.wave;
    if ((p.jpn ?? 0) > jumpSeen) jumpSeen = p.jpn;
    // LE BUG DE LA VAGUE 29 : une vague qui ne finit PAS — on DIT OÙ après 90 s
    if (p.wave === WAVE0 && WAVE0 > 1) { stallAt += 1; if (stallAt === 90) stallWave = `${WAVE0} toujours en cours — en=${p.en} svl=${p.svl} jpn=${p.jpn}`; }
    else stallAt = 0;
    const now = Date.now();
    if (now - lastPrint > 15000) { // une ligne de progression toutes les 15 s
      lastPrint = now;
      console.log(`  t=${Math.round(p.t)}s vague=${p.wave} en=${p.en} svl=${p.svl} ll=${p.ll} bt=${p.bt ?? 0} jpn=${p.jpn} dpa/dpp=${p.dpa}/${p.dpp} bhm/bdm=${p.bhm}/${p.bdm}`);
    }
  }
  const tot = (last.dpa ?? 0) + (last.dpp ?? 0);
  const sh = tot > 0 ? ((last.dpp ?? 0) / tot * 100).toFixed(1) : '—';
  console.log(`\n══════ X16C PROBE — ship=${SHIP} vague0=${WAVE0} ${SEC}s${NSHT ? ' SANS TIR' : ''}${MORTAL ? ' MORTAL' : ''} ══════`);
  console.log(`VAGUE ATTEINTE : ${maxWave} (départ ${WAVE0})${stallWave ? ` · ⚠ ${stallWave}` : ''}`);
  console.log(`VIES PERDUES : ll=${last.ll ?? '?'} bt=${last.bt ?? 0}${NSHT ? ` · AVANT la vague 4 : ${ll4 ?? '(pas encore atteint)'} [cible ≥ 3]` : ''}`);
  console.log(`DÉGÂTS — actifs ${last.dpa ?? '?'} · passifs ${last.dpp ?? '?'} → part passive ${sh} % [cible ≤ 25]`);
  console.log(`DÉTONATION mesurée — max ${last.bhm ?? '?'} ennemis [< 10] · distance max ${last.bdm ?? '?'} px [≤ 200]`);
  console.log(`SAUTS HYPERESPACE vus (jpn max) : ${jumpSeen}`);
  console.log(`erreurs page : ${pageErrs} · nan : ${last.nan ?? '?'}`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

// X16c-bis — LA SONDE DU FILET (point 3 du brief) : après 2 chronos ratés DE
// SUITE sur le MÊME boss, chaque échec supplémentaire rend le prochain
// affrontement (même vague) −25 % de PV plus MOELLE (plafond −75 %) — et le
// bandeau annonce « LE BOSS FAIBLIT ». `node tools/x16cb-filet.cjs` lance le
// DÉMOLISSEUR en vague 20 SANS TIR (le TISSERAND expire ses 45 s à chaque
// fois), clique « ⚔ AFFRONTER LE BOSS » dès que le farm l'offre, et LIT au
// sonde : bf0 (chronos ratés) + bm (PV max du boss NAISSANT). Attendu :
//   plein · plein · ×0,75 · ×0,50 · ×0,25 — le mur n'est PLUS infini.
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

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 900 * 1000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });
  const page = await browser.newPage();
  let pageErrs = 0;
  page.on('pageerror', (e) => { pageErrs++; console.log(`ERREUR PAGE : ${e.message}`); });
  await page.goto('http://localhost:8080/?bench&ship=demolisseur&wave=20&nsht&mortal&sec=900', { waitUntil: 'load' });
  await page.waitForFunction('window.__probe && window.__probe()', { timeout: 90 * 1000, polling: 500 });
  await page.evaluate(() => document.querySelector('#play-btn').click());

  const seen = [];            // { fails, bm } — un POINT PAR SPAWN DE BOSS
  let prevBm = -1, lastBf = -1;
  const wall = Date.now();
  while (Date.now() - wall < 700 * 1000 && seen.length < 6) {
    await new Promise((r) => setTimeout(r, 500));
    const p = await page.evaluate(() => window.__probe());
    if ((p.bf0 ?? 0) !== lastBf) {
      lastBf = p.bf0;
      if (lastBf >= 0) console.log(`  ⏱ chrono ÉCOULÉ n°${lastBf} — t=${Math.round(p.t)}s`);
    }
    const bm = p.bm ?? 0;
    if (bm > 0 && prevBm === 0) seen.push({ fails: p.bf0 ?? 0, bm }); // un boss NAÎT
    prevBm = bm;
    if (p.fa) await page.evaluate(() => { const b = document.querySelector('#farm-btn'); if (b) b.click(); });
  }
  console.log(`\n══════ X16C-BIS FILET — ship=demolisseur vague 20 SANS TIR ══════`);
  const base = seen.length ? seen[0].bm : 1;
  let ok = seen.length >= 5;
  for (const s of seen) {
    const mul = s.bm / base;
    console.log(`  spawn après ${s.fails} échec(s) : PV max ${s.bm} (×${mul.toFixed(2)} du plein)`);
  }
  // Attendu : échecs ≤ 2 = PLEIN ; après 2, −25 % par échec supplémentaire
  // (3 → ×0,75 · 4 → ×0,50 · 5+ → ×0,25 — le plafond). Chaque spawn est jugé
  // contre SON compteur d'échecs (bf0 lu au sonde).
  if (seen.length >= 4) {
    for (const s of seen) {
      const want = s.fails <= 2 ? 1 : Math.max(0.25, 1 - 0.25 * (s.fails - 2));
      if (Math.abs(s.bm / base - want) > 0.06) ok = false;
    }
  } else ok = false;
  console.log(`erreurs page : ${pageErrs}`);
  console.log(ok ? 'FILET ✓ — le boss faiblit de −25 %/échec (plafond −75 %) : plus de mur infini'
                 : `FILET ✗ — séquence observée : ${seen.map((s) => s.bm).join(' → ') || '(aucun)'}`);
  await browser.close();
  process.exit(ok && pageErrs === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

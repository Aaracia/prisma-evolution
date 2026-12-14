// X16c-bis — LA SONDE CHIMÈRE (diagnostic du mur Flèche vague 15) : le banc
// FLÈCHE affronte la CHIMÈRE et JOURNALISE chaque 0,4 s — PV du boss, sa
// position (bx/by), sa phase, les tirs vivants. Attendu : voir CE QUI change
// à la phase 2 (le plateau de dégâts) — position qui fuit, tirs qui passent…
// `node tools/x16cb-chimere.cjs [ship]` (défaut : fleche).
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

const SHIP = process.argv[2] || 'fleche';

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 600 * 1000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });
  const page = await browser.newPage();
  let pageErrs = 0;
  page.on('pageerror', (e) => { pageErrs++; console.log(`ERREUR PAGE : ${e.message}`); });
  await page.goto(`http://localhost:8080/?bench&ship=${SHIP}&wave=1&aim&mortal&sec=900`, { waitUntil: 'load' });
  await page.waitForFunction('window.__probe && window.__probe()', { timeout: 90 * 1000, polling: 500 });
  await page.evaluate(() => document.querySelector('#play-btn').click());

  // Progression ORGANIQUE (vagues 1-14, comme le fullrun) puis attente du
  // SPAWN de la CHIMÈRE (vague ≥ 15) — le build du banc doit ressembler à
  // celui d'une vraie run, sinon la mesure ment (portée des tirs compris).
  const wall = Date.now();
  while (Date.now() - wall < 700 * 1000) {
    await new Promise((r) => setTimeout(r, 300));
    const p = await page.evaluate(() => window.__probe());
    if (p.fa) await page.evaluate(() => { const b = document.querySelector('#farm-btn'); if (b) b.click(); });
    await page.evaluate(() => { // L'ATELIER comme le fullrun (sinon la progression rame)
      const m = document.querySelector('#atelier-mode');
      if (m && m.textContent.trim() !== 'MAX') { for (let i = 0; i < 2; i++) m.click(); }
      for (const r of document.querySelectorAll('#atelier-body .atl-row:not(.off)')) r.click();
    });
    if ((p.wave ?? 0) >= 15 && (p.bm ?? 0) > 0) { console.log(`  ⚔ CHIMÈRE naît — t=${Math.round(p.t)}s vague ${p.wave} PV ${p.bm}`); break; }
  }
  const t0 = Date.now();
  const rows = [];
  let lastBh = -1, fails = 0;
  while (Date.now() - t0 < 240 * 1000 && fails < 3) {
    await new Promise((r) => setTimeout(r, 400));
    const p = await page.evaluate(() => window.__probe());
    if (p.fa) await page.evaluate(() => { const b = document.querySelector('#farm-btn'); if (b) b.click(); });
    await page.evaluate(() => { // L'ATELIER comme le fullrun (sinon la progression rame)
      const m = document.querySelector('#atelier-mode');
      if (m && m.textContent.trim() !== 'MAX') { for (let i = 0; i < 2; i++) m.click(); }
      for (const r of document.querySelectorAll('#atelier-body .atl-row:not(.off)')) r.click();
    });
    if ((p.bm ?? 0) === 0 && lastBh > 0) { fails++; console.log(`  ⏱ chrono ${fails} écoulé (t=${Math.round(p.t)}s) — respawn`); }
    lastBh = p.bm ?? 0;
    rows.push({ t: +((Date.now() - t0) / 1000).toFixed(1), bh: p.bh ?? 0, bm: p.bm ?? 0, by: p.by ?? -9, bx: p.bx ?? -9, ph: p.bn ?? 0, sh: p.sh ?? 0, hp: Math.round(p.bh ?? 0), sd: p.sd ?? -9, sx: p.sx ?? -9, sy: p.sy ?? -9, ll: p.ll ?? 0, bt: p.bt ?? 0, ro: +(p.ro ?? 0).toFixed(0) });
  }
  console.log(`\n══════ X16C-BIS CHIMÈRE — ship=${SHIP} vague 15 (0,4 s par ligne) ══════`);
  console.log('   t(s) │ bossVie │ phase │ bx·by (pos) │ vaisx·vaisy │ tirs │ vies');
  for (let i = 0; i < rows.length; i += 2) { // 1 ligne / 0,8 s — lisible
    const r = rows[i];
    console.log(`  ${String(r.t).padStart(6)} │ ${String(r.bh).padStart(7)} │   ${r.ph}   │ ${String(r.bx).padStart(4)}·${String(r.by).padStart(4)}   │ ${String(r.sx).padStart(4)}·${String(r.sy).padStart(4)}    │ ${r.sh}  │ ${r.ll}`);
  }
  // Statistique par phase : dégâts/s observés.
  const byPhase = {};
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], b = rows[i];
    if (b.bm === 0) continue;
    const ph = b.ph || 1;
    (byPhase[ph] ??= { dmg: 0, sec: 0 });
    const d = Math.max(0, a.bh - b.bh);
    if (a.bm === b.bm) { byPhase[ph].dmg += d; byPhase[ph].sec += b.t - a.t; }
  }
  for (const ph of Object.keys(byPhase).sort()) {
    const s = byPhase[ph];
    console.log(`  phase ${ph} : dégâts/s ≈ ${(s.sec > 0 ? s.dmg / s.sec : 0).toFixed(0)}`);
  }
  console.log(`erreurs page : ${pageErrs}`);
  await browser.close();
  process.exit(pageErrs === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
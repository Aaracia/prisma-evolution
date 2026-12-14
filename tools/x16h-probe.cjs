// X16h — LA SONDE DE LA PHASE : `node tools/x16h-probe.cjs [échantillons]`.
// « LES BOSS DURENT, LEUR MUSIQUE DÉMARRE TOUT DE SUITE » : la sonde mesure
// COMBIEN DE TEMPS s'écoule entre l'ANNONCE du boss (musicBoss(true), comme
// swarm.onWave au bandeau d'alerte) et le COMMIT du mode 'boss' — cible :
// MOINS DE 1,5 s (avant X16h : une mesure de roulement PUIS une mesure
// entière — jusqu'à ~3 s de silence épique à 170 BPM).
// Mécanique : `window.__musicAnnounce()` (main.js) déclenche l'annonce et
// résout dès que musicState().mode === 'boss' (logue mode + horodatage) ;
// entre deux échantillons, musicEndBoss() rend la main au mode vague pour que
// CHAQUE mesure soit une transition vague → boss honnête. Un `__capture(5)`
// write docs/x16h-boss.wav — la preuve S'ENTEND.
// Usage : node tools/x16h-probe.cjs [n=4]
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

function findShell() {
  const root = path.join(os.homedir(), '.cache/puppeteer/chrome-headless-shell');
  for (const v of fs.readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('chrome-headless-shell introuvable (~/.cache/puppeteer)');
}
const os = require('os');

const N = Math.max(1, parseInt(process.argv[2] ?? '4', 10) || 4);
const CILO = 1500; // ms — la cible du brief : le mode 'boss' en MOINS de 1,5 s

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 120_000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });
  const page = await browser.newPage();
  let pageErrs = 0;
  page.on('pageerror', (e) => { pageErrs++; console.log(`ERREUR PAGE : ${e.message}`); });
  await page.goto('http://localhost:8080/?bench&aim', { waitUntil: 'load' });
  await page.evaluate(() => document.querySelector('#play-btn').click());
  await new Promise((r) => setTimeout(r, 2500)); // le contexte vivant respire en mode vague

  const rows = [];
  for (let i = 0; i < N; i++) {
    if (i > 0) { // rendre la main au mode VAGUE — chaque mesure est vague → boss
      await page.evaluate(() => window.__musicEndBoss());
      await new Promise((r) => setTimeout(r, 2600)); // le commit vague est quantifié (≤ 1 mesure)
    }
    const r = await page.evaluate(() => window.__musicAnnounce());
    rows.push({ n: i + 1, ...r });
    console.log(`[${i + 1}/${N}] annonce → mode « ${r.mode} » en ${r.dt} ms (bpm ${r.bpm})` +
      ` — ${r.dt < CILO ? '✓' : '✗'} < ${CILO} ms`);
  }

  // LA PREUVE S'ENTEND : 5 s de DIRECT capturées pendant un mode boss vivant.
  const b64 = await page.evaluate(() => window.__capture(5));
  if (b64) {
    const out = path.join(__dirname, '..', 'docs', 'x16h-boss.wav');
    fs.writeFileSync(out, Buffer.from(b64, 'base64'));
    console.log(`capture → docs/x16h-boss.wav (${(fs.statSync(out).size / 1024).toFixed(0)} Ko)`);
  }

  const ok = rows.filter((r) => r.dt < CILO).length;
  const worst = Math.max(...rows.map((r) => r.dt));
  console.log(`\nSONDE X16h : ${ok}/${rows.length} annonces sous ${CILO} ms · pire cas ${worst} ms` +
    ` · erreurs page : ${pageErrs}`);
  await browser.close();
  process.exit(ok === rows.length && pageErrs === 0 ? 0 : 1);
})();

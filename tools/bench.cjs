// Banc de PERFS (A-bis) : ouvre ?bench&wave=N (+ &mortal/&cards/&sec en option),
// clique JOUER, attend le rapport (window.__bench) et l'imprime. Le disque du
// jeu reste vierge en banc. Usage : node tools/bench.cjs [vagues…) [clé=valeur…)]
// → défaut 1 6 12 ; les jetons « clé=valeur » rejoignent la query
// (ex : node tools/bench.cjs 16 build=max sec=30).
// X6a : `ship=ID` (DÉFAUT : FLÈCHE). X10b — les CINQ CLASSES du chantier
// (fleche|orbe|belier|bloc|ruche ; la maîtrise est AU MAX en banc) et
// `heat=N` (0..9 — les interrupteurs du PACTE s'allument dans l'ordre de la
// table CHALEUR). Par défaut FLÈCHE + chaleur 0 : « les chiffres ne bougent pas ».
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

const WAVES = process.argv.slice(2).map(Number).filter((n) => n > 0);
if (!WAVES.length) WAVES.push(1, 6, 12);
const EXTRA_QS = process.argv.slice(2).filter((a) => a.includes('=') || a === 'aim').join('&'); // ex : build=max · aim

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 600000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });

  const results = [];
  for (const wave of WAVES) {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.log(`[wave ${wave}] ERREUR PAGE : ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') console.log(`[wave ${wave}] console.error : ${m.text().slice(0, 200)}`); });
    await page.goto(`http://localhost:8080/?bench&wave=${wave}${EXTRA_QS ? '&' + EXTRA_QS : ''}`, { waitUntil: 'load' });
    await page.evaluate(() => { window.__cvWhy = []; document.querySelector('#play-btn').click(); });
    const sonde = setInterval(async () => { // suivi live : où en est le banc ?
      try { console.log(`[wave ${wave}]`, JSON.stringify(await page.evaluate(() => window.__probe()))); }
      catch { /* page fermée entre-temps */ }
    }, 10000);
    await page.waitForFunction(() => window.__bench !== undefined, { timeout: 300000, polling: 1000 });
    clearInterval(sonde);
    const row = await page.evaluate(() => window.__bench);
    const why = await page.evaluate(() => window.__cvWhy ?? []);
    results.push(row);
    console.log(`— vague ${wave} :`, JSON.stringify(row));
    if (why.length) console.log(`— vague ${wave} — canvas tardifs :`, JSON.stringify(why, null, 1));
    await page.close();
  }

  console.log('\nRÉCAP :');
  for (const r of results) {
    console.log(
      `vague ${String(r.vague).padStart(2)} · FPS moy ${r.fps_moyen} · travail p90 ${r.travail_p90_ms} ms · pire ${r.travail_pire_ms} ms` +
      ` · ennemis max ${r.ennemis_max} · tirs max ${r.tirs_max} · particules max ${r.particules_max} · canvas run +${r.canvas_run}` +
      (r.capsules_vague !== undefined ? ` · capsules/vague ${r.capsules_vague}` : '') +
      (r.capsules_par_vague?.length ? ` · [${r.capsules_par_vague.join(' ')}] par vague` : '') +
      (r.duree_boss_s != null ? ` · BOSS ${r.duree_boss_s} s` : '') +
      (r.duree_colosse_s != null ? ` · COLOSSE ${r.duree_colosse_s} s` : '') + // X7c : TTK du mini-boss
      (r.erreurs ? ` · ⚠ ${r.erreurs} erreur(s)` : ''),
    );
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

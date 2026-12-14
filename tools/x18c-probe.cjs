// X18c — LA SONDE DES COQUES : à d=2,6 · 3,0 · 4 (`d=` au banc), APRÈS 3 s DE
// VAGUE, AUCUN ennemi ne doit être dessiné en NÉON de repli — tous au sprite
// RÉALISTE cuit (esr > 0, esn = 0 ; lus dans window.__probe, remis à zéro
// chaque frame par main.js). Le repli n'est légitime que les 2 s du fondu de
// la vague 9, l'ère 1 et les mannequins du stand.
// Usage : node tools/x18c-probe.cjs   (serveur : http://localhost:8080)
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

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DS = [2.6, 3.0, 4];

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 300000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });
  let fail = 0;
  for (const d of DS) {
    const p = await browser.newPage();
    p.on('pageerror', (e) => console.log(`[d=${d}] ERREUR PAGE :`, e.message));
    await p.setViewport({ width: 600, height: 800 });
    await p.goto(`http://localhost:8080/?bench&aim&d=${d}`, { waitUntil: 'load' });
    await p.evaluate(() => document.querySelector('#play-btn')?.click());
    // 1) la cuisson complète (rb ≥ 0,95) ET des ennemis À L'ÉCRAN ;
    let ok = false, tries = 0;
    while (tries++ < 400 && !ok) { // ≤ 2 min
      await wait(300);
      const st = await p.evaluate(() => (window.__probe ? window.__probe() : null));
      if (!st) continue;
      ok = st.st === 'playing' && st.en > 4 && st.rb >= 0.95;
    }
    // 2) APRÈS 3 s DE VAGUE : plus PERSONNE en néon.
    await wait(3000);
    const st = await p.evaluate(() => window.__probe());
    const good = ok && st.esn === 0 && st.esr > 0;
    if (!good) fail++;
    console.log(`[d=${String(d).padEnd(3)}] ${ok ? '' : '⚠ attente '} esr=${st.esr} esn=${st.esn} ed=${st.ed} rb=${st.rb} en=${st.en} → ${good ? '✓ 0 ennemi en néon' : '✗ REPLI ENCORE VU'}`);
    await p.close();
  }
  await browser.close();
  console.log(fail ? `✗ ${fail}/${DS.length} d ÉCHOUÉES` : '✓ LES TROIS d SONT PROPRES (esr > 0, esn = 0)');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

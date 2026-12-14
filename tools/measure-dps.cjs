// ——— MESURE DU DPS ATTENDU SANS BUILD (T2) ——————————————————————————————
// Pour chaque vague cible : ouvre ?bench&wave=N&sec=S (AUCUN build), échantillonne
// window.__probe() ({ wave, dps }) et médianise les échantillons pris APRÈS le
// remplissage de l'anneau de 20 s (t ≥ 25 s). Sortie : la table DPS_ATTENDU
// prête à coller dans main.js (ancres mesurées + interpolation linéaire).
// Usage : node tools/measure-dps.cjs 1 4 7 10 13 16 19 [sec=55]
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

const TARGETS = process.argv.slice(2).map(Number).filter((n) => n > 0);
const SEC = Number((process.argv.find((a) => a.startsWith('sec=')) || 'sec=55').slice(4));
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[(s.length / 2) | 0]; };

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 600000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });

  const byWave = new Map(); // vague → [dps…] (échantillons t ≥ 25 s)
  for (const w of TARGETS) {
    const page = await browser.newPage();
    await page.goto(`http://localhost:8080/?bench&wave=${w}&sec=${SEC}`, { waitUntil: 'load' });
    await page.evaluate(() => { window.__cvWhy = []; document.querySelector('#play-btn').click(); });
    let done = false;
    while (!done) { // échantillonnage toutes les 2 s jusqu'au rapport
      await new Promise((r) => setTimeout(r, 2000));
      const s = await page.evaluate(() => ({ b: window.__bench, p: window.__probe() }));
      if (s.b) { done = true; break; }
      if (s.p.t >= 35 && s.p.state === 'playing') { // anneau rempli + vagues posées
        if (!byWave.has(s.p.wave)) byWave.set(s.p.wave, []);
        byWave.get(s.p.wave).push(s.p.dps);
      }
    }
    console.log(`— vague ${w} mesurée :`, (byWave.get(w) || []).length, 'échantillons');
    await page.close();
  }

  // Médianes par vague observée, puis table 1..20 (ancres + interpolation).
  const anchors = [...byWave.entries()]
    .map(([w, a]) => [w, +median(a).toFixed(1)])
    .sort((a, b) => a[0] - b[0]);
  console.log('\nANCRES :', JSON.stringify(anchors));

  const table = [];
  for (let w = 1; w <= 20; w++) {
    let hit = anchors.find(([aw]) => aw === w);
    if (!hit) { // interpolation linéaire entre les ancres les plus proches
      const lo = [...anchors].reverse().find(([aw]) => aw < w);
      const hi = anchors.find(([aw]) => aw > w);
      hit = [w, lo && hi ? +(lo[1] + (hi[1] - lo[1]) * ((w - lo[0]) / (hi[0] - lo[0]))).toFixed(1)
        : (lo ? lo[1] : hi ? hi[1] : 0)];
    }
    table.push(hit[1]);
  }
  console.log('\nconst DPS_ATTENDU = ['); // table[0] = vague 1 … table[19] = vague 20
  for (let i = 0; i < table.length; i += 10) {
    console.log('  ' + [table[i], ...table.slice(i + 1, i + 10)].join(', ') + ',');
  }
  console.log('];');
  await browser.close();
})();
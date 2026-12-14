// Captures X20 — v0.38.0 « UN DÉCOR PAR SECTEUR » : les QUATRE fonds
// illustrés TELS QUE LE JOUEUR LES VOIT — La Ceinture (d=2 : HOLO PUR),
// la Ruche (d=2,5 : MIX holo→réel), le Noyau (d=3 : RÉEL) et le Seuil
// (d=4, vague 16 = l'Architecte : RÉEL pleine définition). `&d=` FORCE la d
// (resolveD) et `&wave=` fixe le SECTEUR (FINAL_WAVE=16 : Ceinture f1-5 ·
// Ruche f6-10 · Noyau f11-15 · Seuil f16). La sonde window.__ereCur() rend
// { wave, d, sector } : le log ATTRIBUE le secteur cuit à la capture.
// Même mécanique que x18c-shot (puppeteer-core + chrome-headless-shell, banc
// `&bench&aim` qui joue seul ; sonde window.__probe). Usage :
//   node tools/x20-shot.cjs   (serveur : http://localhost:8080)
// → docs/x20-decor-s1…4.png — À LIRE : les ennemis et les tirs ressortent-ils
// NETTEMENT du décor (voile 0,25 / contraste 0,9) ? Sinon : VEIL.col + 0,05.
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

function findShell() {
  const root = path.join(process.env.HOME ?? '', '.cache/puppeteer/chrome-headless-shell');
  for (const v of fs.readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('chrome-headless-shell introuvable (~/.cache/puppeteer)');
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DOC = (f) => path.join(__dirname, '..', 'docs', f);

// [id, libellé, vague (→ secteur), d forcée (→ mix)] — secteur attendu = loggé
const SHOTS = [
  { id: 's1', nom: 'LA CEINTURE · HOLO PUR (m=0, vague 4)', wave: 4, d: '2' },
  { id: 's2', nom: 'LA RUCHE · MIX HOLO→RÉEL (m=0,5, vague 8)', wave: 8, d: '2.5' },
  { id: 's3', nom: 'LE NOYAU · RÉEL (m=1, vague 13)', wave: 13, d: '3' },
  { id: 's4', nom: 'LE SEUIL · RÉEL PLEINE D (vague 16, Architecte)', wave: 16, d: '4' },
];

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 300000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'],
  });
  for (const sh of SHOTS) {
    const p = await browser.newPage();
    p.on('pageerror', (e) => console.log('ERREUR PAGE :', e.message));
    p.on('console', (m) => { if (m.type() === 'error') console.log('console.error :', m.text().slice(0, 200)); });
    await p.setViewport({ width: 1024, height: 768 });
    await p.goto(`http://localhost:8080/?bench&aim&wave=${sh.wave}&d=${sh.d}`, { waitUntil: 'load' });
    await p.evaluate(() => document.querySelector('#play-btn')?.click());

    // La cuisson complète (rb ≥ 0,95) et des ennemis À L'ÉCRAN d'abord…
    let ok = false, tries = 0;
    while (tries++ < 400 && !ok) { // ≤ 2 min
      await wait(300);
      const st = await p.evaluate(() => (window.__probe ? window.__probe() : null));
      if (!st) continue;
      ok = st.st === 'playing' && st.en > 4 && st.rb >= 0.95;
    }
    const ere = await p.evaluate(() => (window.__ereCur ? window.__ereCur() : null));
    await wait(800); // la bannière « SECTEUR n — NOM » est ANNONCÉE : la scène se pose
    await p.screenshot({ path: DOC(`x20-decor-${sh.id}.png`) });
    await p.close();
    console.log(`[x20-decor-${sh.id}] ${sh.nom} → docs/x20-decor-${sh.id}.png${ok ? '' : ' ⚠ (attente expirée)'} · ere=${ere ? JSON.stringify(ere) : '?'}${ok && ere ? ` · secteur=${ere.sector}` : ''}`);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

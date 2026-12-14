// X16k — CAPTURES DE LA PHASE « LE GEL DEVIENT UNE JAUGE » : deux images.
//   · docs/x16k-gel.png : plusieurs ennemis GELÉS À DES DEGÉS DIFFÉRENTS
//     (jauge `frost` posée de 0,125 à 1 — les 3 paliers cuits 6 %/12 %/18 %
//     doivent se lire sur le réalisme forcé, d = 3). La fonte est TENUE à 0
//     (frostT remis) pendant la capture.
//   · docs/x16k-zoom-gel.png : le MÊME amas agrandi ×3 depuis le canvas de
//     jeu (cadrage sur les ennemis gelés) — LIS-LES : les gelés doivent GARDER
//     LEURS COULEURS avec juste un voile bleuté (plus de coque blanche X16j).
// Mécanique : les x19-shot / x16j-shot (puppeteer-core + chrome-headless-shell),
// posée sur window.__ship / __swarm. Usage : node tools/x16k-shot.cjs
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
function Doc(f) { return path.join(__dirname, '..', 'docs', f); }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 600_000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=1024,768'],
  });

  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('ERREUR PAGE :', e.message.slice(0, 160)));
  await p.setViewport({ width: 1024, height: 768 });
  // d=3 : la vague est DÉJÀ RICHE au démarrage et le réalisme y est CUIT.
  await p.goto('http://localhost:8080/?bench&aim&d=3&wave=3&sec=300', { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { // clic JOUER jusqu'à ce que la sonde bouge
    await wait(250);
    const st = await p.evaluate(() => (window.__probe ? window.__probe().st : null)).catch(() => null);
    if (st === 'title') await p.evaluate(() => document.querySelector('#play-btn')?.click()).catch(() => {});
    else if (st) break;
  }

  // ——— GELER À DES DEGÉS DIFFÉRENTS (la fonte est tenue à 0) ——————————————
  // UNE ESPÈCE commune est PRISE (la plus nombreuse à l'écran) et ses membres
  // reçoivent des paliers DISTINTS — la leçon se lit sur UNE seule silhouette.
  let ok = false;
  for (let i = 0; i < 400 && !ok; i++) {
    await wait(250);
    ok = await p.evaluate(() => {
      const s = window.__swarm; if (!s || !window.__probe) return false;
      const es = s.enemies.filter((e) => !e.dead && e.y > 90 && e.y < 700);
      if (es.length < 8) return false;
      const byType = new Map(); // l'espèce la PLUS fournie — paliers comparables
      for (const e of es) { const a = byType.get(e.type) ?? []; a.push(e); byType.set(e.type, a); }
      let grp = null;
      for (const a of byType.values()) if (!grp || a.length > grp.length) grp = a;
      if (grp.length < 3) return false;
      grp.slice(0, Math.min(grp.length, 8)).forEach((e, k) => { // 0,14 → 1 par pas
        e.frost = Math.min(1, 0.14 * (k + 1));
        e.frostT = 0; // gel FRAIS : pas de fonte pendant la photo
        e.flash = 0;  // AUCUN flash d'impact : les couleurs sont CELLES DU GEL
      });
      window.__frostLog = grp.slice(0, 8).map((e) => `${e.type}@${e.frost.toFixed(2)}`);
      return true;
    }).catch(() => false);
  }
  await wait(150); // laisser UNE frame peindre les teintes posées
  await p.screenshot({ path: Doc('x16k-gel.png') });

  // ——— LE ZOOM ×3 SUR LES GELÉS (depuis le canvas de jeu) ————————————————
  const b64 = await p.evaluate(() => {
    const s = window.__swarm; if (!s) return null;
    const cv = document.querySelector('#game'); if (!cv) return null;
    const es = s.enemies.filter((e) => !e.dead && e.frost > 0.3 && (e.flash ?? 0) <= 0
      && e.y > 60 && e.y < 740); // SANS flash : la teinte lue est CELLE DU GEL
    if (!es.length) return null;
    const k = cv.width / 600; // échelle logique → pixels du canvas
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const e of es) { // cadre : la boîte des gelés + marge d'un tiers de coque
      const m = (e.t.w / 2 + 6) * 0.8;
      x0 = Math.min(x0, e.x - m); y0 = Math.min(y0, e.y - m);
      x1 = Math.max(x1, e.x + m); y1 = Math.max(y1, e.y + m);
    }
    const Z = 3; // le zoom ×3 demandé
    let w = Math.min(x1 - x0, 600), h = Math.min(y1 - y0, 800 * (768 / 1024) + 120);
    w = Math.max(150, Math.min(w, 600)); h = Math.max(120, Math.min(h, 500));
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const sx = Math.max(0, (cx - w / 2) * k), sy = Math.max(0, (cy - h / 2) * k);
    const sw = Math.min(cv.width - sx, w * k), sh = Math.min(cv.height - sy, h * k);
    const out = document.createElement('canvas');
    out.width = Math.round(sw * Z); out.height = Math.round(sh * Z);
    const g = out.getContext('2d');
    g.imageSmoothingEnabled = true; // l'agrandissement se LIT (voile bleuté)
    g.drawImage(cv, sx, sy, sw, sh, 0, 0, out.width, out.height);
    return out.toDataURL('image/png').split(',')[1];
  }).catch(() => null);
  if (b64) { fs.writeFileSync(Doc('x16k-zoom-gel.png'), Buffer.from(b64, 'base64')); }

  const frostLog = await p.evaluate(() => window.__frostLog ?? []).catch(() => []);
  console.log(`[x16k-gel.png] capture → docs/x16k-gel.png (d=3, gelés : ${frostLog.join(' ')}${ok ? '' : ' · ⚠ attente expirée'})`);
  console.log(`[x16k-zoom-gel.png] ${b64 ? 'zoom ×3 → docs/x16k-zoom-gel.png' : '⚠ zoom impossible'}`);
  await p.close();
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

// X16j — SONDE DU BOSS GELÉ : un boss de vague 5 reçoit STASE (figeT) et GEL
// (slowT/slowF sous le plancher) EN CONTINU pendant 20 s de jeu. Depuis X16j
// le gel d'un boss RALENTIT (plancher 70 %) : il doit bouger ET tirer.
// Rapport : vitesse minimale mesurée (px/s sur échantillons de 100 ms) et
// nombre de tirs POSÉS (push dans ebullets avec owner.isBoss — compté en page).
// Usage : node tools/x16j-probe.cjs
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
    protocolTimeout: 600_000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'],
  });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('ERREUR PAGE :', e.message.slice(0, 160)));
  await page.goto('http://localhost:8080/?bench&aim&wave=5', { waitUntil: 'load' }); // SPEED=1 : 1 s réelle = 1 s de jeu (vitesses lisibles en px/s)
  await page.evaluate(() => document.querySelector('#play-btn')?.click());

  // Attendre le boss, armé du COMPTEUR de tirs (push surveillé) et des sondes.
  let armed = false;
  for (let i = 0; i < 400 && !armed; i++) {
    await new Promise((r) => setTimeout(r, 250));
    armed = await page.evaluate(() => {
      const b = window.__swarm?.boss;
      if (!b || b.dead) return false;
      const eb = window.__ebullets;
      if (!eb || eb.__x16jCounted) return true;
      const op = eb.push.bind(eb); // WRAP : compter les plombs POSÉS par le boss
      eb.__n = 0;
      eb.push = (...a) => { if (a[0] && a[0].owner === b || (a[0] && a[0].owner?.isBoss)) eb.__n++; return op(...a); };
      eb.__x16jCounted = true;
      window.__boss0 = b;
      return true;
    }).catch(() => false);
  }
  if (!armed) { console.log('SONDE ÉCHOUÉE : boss jamais atteint'); await browser.close(); process.exit(1); }

  // PHASE A — SANS GEL, 12 s : le chemin parcouru de référence (le pattern du
  // boss a ses PROPRE pauses — une vitesse minimale isolée ne discrimine pas).
  const phaseA = await page.evaluate(async () => {
    const b = window.__boss0;
    const out = [];
    const T0 = performance.now();
    while (performance.now() - T0 < 12000 && !b.dead) {
      out.push({ t: performance.now(), x: b.x, y: b.y });
      await new Promise((r) => setTimeout(r, 100));
    }
    return out;
  });

  // PHASE B — GEL CONTINU (STASE + GEL reposés en boucle), 12 s : même mesure.
  // Le ratio des chemins doit viser le PLANCHER de 70 %.
  const shots0 = await page.evaluate(() => window.__ebullets.__n ?? 0);
  const samples = await page.evaluate(async () => {
    const b = window.__boss0;
    const out = []; // { t, x, y }
    const T0 = performance.now();
    while (performance.now() - T0 < 12000 && !b.dead) {
      b.figeT = Math.max(b.figeT, 1.5);
      b.slowT = Math.max(b.slowT, 1.5);
      b.slowF = Math.min(b.slowF ?? 1, 0.5); // GEL SOUS le plancher : seul le 70 % peut tenir
      out.push({ t: performance.now(), x: b.x, y: b.y });
      await new Promise((r) => setTimeout(r, 100));
    }
    return { samples: out, shots: (window.__ebullets.__n ?? 0) };
  });

  // Chemin parcouru (px) + vitesse minimale sur fenêtre glissante de 1 s.
  const pathLen = (arr) => {
    let d = 0;
    for (let i = 1; i < arr.length; i++) d += Math.hypot(arr[i].x - arr[i - 1].x, arr[i].y - arr[i - 1].y);
    return d;
  };
  const minSpeed = (arr) => {
    let mv = Infinity;
    for (let i = 0; i < arr.length; i++) {
      const a = arr[i];
      let j = i; while (j < arr.length && arr[j].t - a.t < 1000) j++;
      if (j >= arr.length) break;
      const b = arr[j];
      const dt = (b.t - a.t) / 1000;
      const v = Math.hypot(b.x - a.x, b.y - a.y) / dt;
      if (v < mv) mv = v;
    }
    return mv;
  };
  const pathA = pathLen(phaseA), pathB = pathLen(samples.samples);
  const ratio = pathA > 0 ? (pathB / pathA * 100).toFixed(0) + ' %' : '?';
  console.log(`SONDE BOSS GELÉ — phase A (sans gel, 12 s) : chemin ${pathA.toFixed(0)} px · vitesse min 1 s ${minSpeed(phaseA).toFixed(1)} px/s`);
  console.log(`                phase B (gel continu, 12 s) : chemin ${pathB.toFixed(0)} px · vitesse min 1 s ${minSpeed(samples.samples).toFixed(1)} px/s`);
  console.log(`                → RATIO gel/sans-gel : ${ratio} (plancher visé 70 %) · tirs posés sous gel : ${samples.shots - shots0}`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

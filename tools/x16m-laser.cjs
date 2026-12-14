// X16m — LA SONDE DU SECTEUR LASER (point 1 du brief) : « la zone en
// surbrillance est inversée on dirait (ça n'arrive pas à chaque fois) ».
// CAUSE corrigée : le dessin fait l'arc ENTRE min(A0,A1) et max(A0,A1) (le
// sens du balayage ne change rien à la zone). CE BANC LE VÉRIFIE : pour
// CHAQUE boss porteur du rayon — Monolithe (ph ≥ 2) · Chimère (emprunt au
// palier) · Prisme (ph 3) · Architecte (primary) — 20 ANNONCES, et l'angle
// de CHAQUE tir réel du balayage est comparé au secteur annoncé : ZÉRO tir
// hors zone exigé, dans les deux sens. PLUS les DEUX captures du brief :
// docs/x16m-laser-a.png (balayage A0 ≤ A1) et -b.png (A0 > A1 — le cas qui
// inversait la zone). Usage : node tools/x16m-laser.cjs [s par boss=240]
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

const DOC = (n) => path.join(__dirname, '..', 'docs', n);
const PER = parseInt(process.argv[2] ?? '360', 10) || 360; // s réelles par boss
const BOSSES = [
  ['monolithe', 5],   // ph ≥ 2 → le rayon (setBossForce : l'alias du banc)
  ['chimere', 10],    // index ≥ BORROW_AT + BORROWS.chimere = 'rayon'
  ['prisme', 15],     // ph ≥ 3 → le rayon tournant
  ['architecte', 16], // isFinal — le rayon EST sa phase 1
];

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: (PER * BOSSES.length + 300) * 1000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 600, height: 800 });
  let pageErrs = 0;
  page.on('pageerror', (e) => { pageErrs++; if (pageErrs <= 3) console.log(`ERREUR PAGE : ${e.message}`); });

  const shotsDone = { a: false, b: false }; // les DEUX captures du brief
  console.log('══════ X16M — SONDE DU SECTEUR LASER (20 annonces par boss · 0 tir hors zone) ══════');
  for (const [boss, wave] of BOSSES) {
    // X16m : la page peut naître MORTE (serveur sous charge — ERR_CONNECTION_
    // RESET : monolithe/prisme restaient MUETS au premier banc) — RETRY.
    const burl = `http://localhost:8080/?bench&ship=fleche&boss=${boss}&wave=${wave}&aim&build=max&sec=${PER + 60}`;
    let booted = false;
    for (let tries = 0; tries < 3 && !booted; tries++) {
      await page.goto(burl, { waitUntil: 'load' });
      try { await page.waitForFunction(() => typeof window.__probe === 'function', { timeout: 25000 }); booted = true; }
      catch (e) { console.log(`  ${boss} : page muette (essai ${tries + 1}/3) — RELOAD`); }
    }
    if (!booted) { console.log(`  ${boss.padEnd(11)} — PAGE MORTE après 3 essais`); continue; }
    await page.evaluate(() => document.querySelector('#play-btn').click());
    const t0 = Date.now();
    let ann = 0, fires = 0, out = 0, worstDev = 0;
    let lastA = null;
    while (Date.now() - t0 < PER * 1000) {
      await new Promise((r) => setTimeout(r, 90));
      let log;
      try { log = await page.evaluate(() => (window.__laserLog || []).map((e) => e.slice())); } catch { break; }
      // recompte COMPLET à chaque tour (la sonde est une file plate) — le
      // premier passage par annonce porte sa vérification.
      let a = 0, f = 0, o = 0, w = 0;
      lastA = null;
      for (const e of log) {
        if (e[0] === 'A') { a++; lastA = e; }
        else if (lastA) {
          f++;
          const lo = Math.min(lastA[1], lastA[2]) - 0.02, hi = Math.max(lastA[1], lastA[2]) + 0.02;
          if (e[1] < lo || e[1] > hi) { o++; const d = Math.max(lo - e[1], e[1] - hi); if (d > w) w = d; }
        }
      }
      ann = a; fires = f; out = o; worstDev = w;
      // LES CAPTURES : en plein balayage (≥ 3 tirs de l'annonce courante),
      // UNE par sens — la zone dessinée ET le rayon dans le MÊME plan.
      const dir = lastA ? (lastA[1] <= lastA[2] ? 'a' : 'b') : null;
      if (dir && !shotsDone[dir]) {
        let nf = 0;
        for (let i = log.length - 1; i >= 0; i--) { if (log[i][0] === 'A') break; if (log[i][0] === 'F') nf++; }
        if (nf >= 3) {
          await page.screenshot({ path: DOC(`x16m-laser-${dir}.png`) });
          shotsDone[dir] = true;
          console.log(`  capture → docs/x16m-laser-${dir}.png (balayage ${lastA[1]} → ${lastA[2]})`);
        }
      }
      if (ann >= 20) break;
    }
    console.log(`  ${boss.padEnd(11)} vague ${wave} · annonces ${String(ann).padStart(2)} · tirs ${String(fires).padStart(3)} · HORS ZONE ${out} [0 exigé]${worstDev ? ` · dév. max ${worstDev.toFixed(3)}` : ''}${ann >= 20 ? ' ✓' : ' ⚠ (budget)'}`);
  }
  console.log(`captures : a=${shotsDone.a ? '✓' : '✗'} b=${shotsDone.b ? '✓' : '✗'} · erreurs page : ${pageErrs}`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

// X16m — LA SONDE DES À-COUPS DU SPAW (point 2 du brief) : « je crois qu'il y
// a des problèmes de performance au spawn des vagues, parfois j'ai des petits
// freezes ». UNE vraie suite de vagues AVEC RENDU (le chemin qui cuit) depuis
// la vague demandée. Enregistre CHAQUE image (rAF) avec son INTER-IMAGE et
// l'HORODATAGE de chaque cuisson (ERE_STATS.log — eres.js), puis ATTRIBUE les
// à-coups : par transition de vague → pire image, nombre d'images > 33 ms et
// > 50 ms, ms de cuisson dans la fenêtre. Cible X16m (APRÈS correction) :
// 0 image > 50 ms aux transitions ET au plus 1 image > 33 ms par transition.
// Usage : node tools/x16m-stall.cjs [vague0=16] [secondes=600]
// Env   : PORT=8080 · WAVE_T=900 (plafond PAR VAGUE du jeu — sinon la partie
//         s'arrête sur le mur et une SEULE transition est mesurée) ·
//         SP=4 (le &speed rendu de fullrun : ×4 de DENSITÉ de transitions ;
//         le coût PAR IMAGE est inchangé — la cuisson se mesure en ms réels).
// Sortie : une ligne PAR TRANSITION + le bilan global. Jamais de sortie brute.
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

const WAVE0 = parseInt(process.argv[2] ?? '16', 10) || 16;
const SEC = parseInt(process.argv[3] ?? '600', 10) || 600;
const PORT = process.env.PORT ?? '8080';
const WAVE_T = parseInt(process.env.WAVE_T ?? '900', 10) || 900;
const SP = Math.min(8, Math.max(1, parseInt(process.env.SP ?? '4', 10) || 4));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: (SEC + 300) * 1000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });
  const page = await browser.newPage();
  let pageErrs = 0;
  page.on('pageerror', (e) => { pageErrs++; if (pageErrs <= 3) console.log(`ERREUR PAGE : ${e.message}`); });
  // RENDU (pas de &norender) : le chemin qui cuit. &speed accélère la JEU-
  // TIME (densité de transitions) sans changer le coût d'une image.
  const url = `http://localhost:${PORT}/?bench&ship=fleche&wave=${WAVE0}&aim&build=max`
    + `${SP > 1 ? `&speed=${SP}` : ''}&waveT=${WAVE_T}&sec=${SEC + 60}`;
  console.log(`URL : ${url}`);
  // X16m : (1) ATTENDRE que le jeu EXISTE — un clic avant l'init des modules
  // laissait la page MORTE (sonde `?` pendant 600 s). (2) RETRY : le serveur
  // statique sous charge REPLAIT des modules (ERR_CONNECTION_RESET) — une
  // page morte se recharge, jamais un banc muet. (3) PAS de &cards : le banc
  // fullrun n'en passe pas — avec, le pilote restait en st=draft sans jouer.
  let booted = false;
  for (let tries = 0; tries < 4 && !booted; tries++) {
    await page.goto(url, { waitUntil: 'load' });
    try { await page.waitForFunction(() => typeof window.__probe === 'function', { timeout: 25000 }); booted = true; }
    catch (e) { console.log(`  — page muette (essai ${tries + 1}/4) : ${String(e.message).slice(0, 44)}… — RELOAD`); }
  }
  if (!booted) { console.log('PAGE MORTE après 4 essais — abandon'); await browser.close(); return; }
  await page.evaluate(() => document.querySelector('#play-btn').click());

  // ——— L'ENREGISTREUR (dans la page) : rAF → [t, delta] ; échantillonneur
  // __probe (80 ms) → transitions de vague + ÉTAT (st/ws : la partie peut
  // s'ARRÊTER sur un mur — sinon une seule transition est mesurable).
  await page.evaluate(() => {
    const on = performance.now();
    const S = { on, frames: [], trans: [], wave: -1, st: '?', ws: 0, lv: -1 };
    let last = 0;
    const rec = (now) => {
      if (last) S.frames.push([+(now - on).toFixed(1), +(now - last).toFixed(1)]);
      last = now;
      requestAnimationFrame(rec);
    };
    requestAnimationFrame(rec);
    setInterval(() => {
      let p = null; try { p = window.__probe(); } catch (e) { /* le jeu respire */ }
      if (!p) return;
      S.st = p.st ?? '?'; S.ws = p.ws ?? 0; S.lv = p.lv ?? -1;
      const w = p.wave ?? 0;
      if (w !== S.wave) { S.trans.push({ wave: w, t0: +(performance.now() - on).toFixed(1) }); S.wave = w; }
    }, 80);
    window.__stallDump = () => {
      const es = window.__ereStats || { log: [], bakes: 0, ms: 0, worst: 0 };
      const nowRel = +(performance.now() - on).toFixed(1);
      const stat = (c, a, b) => {
        let n33 = 0, n50 = 0, worst = 0;
        for (const fr of S.frames) if (fr[0] >= a && fr[0] < b) {
          if (fr[1] > worst) worst = fr[1];
          if (fr[1] > 33) n33++;
          if (fr[1] > 50) n50++;
        }
        let bakeMs = 0, bakes = 0;
        for (const lg of es.log) if (lg[0] + lg[1] >= a && lg[0] < b) { bakeMs += lg[1]; bakes++; }
        return { wave: c.wave, t0: Math.round(a), dur: Math.round(b - a), worst: +worst.toFixed(1), n33, n50, bakes, bakeMs: +bakeMs.toFixed(1) };
      };
      const trans = [];
      for (let i = 0; i < S.trans.length - 1; i++) trans.push(stat(S.trans[i], S.trans[i].t0, S.trans[i + 1].t0));
      if (S.trans.length) trans.push(stat(S.trans[S.trans.length - 1], S.trans[S.trans.length - 1].t0, nowRel));
      const all = { n: S.frames.length, worst: 0, n33: 0, n50: 0 };
      for (const fr of S.frames) { if (fr[1] > all.worst) all.worst = fr[1]; if (fr[1] > 33) all.n33++; if (fr[1] > 50) all.n50++; }
      let pr = null; try { const p = window.__probe(); pr = { wave: p.wave, d: p.ed, rb: +p.rb.toFixed(2), esn: p.esn }; } catch (e) { /* rien */ }
      return { trans, all, st: S.st, ws: S.ws, lv: S.lv, ere: { bakes: es.bakes, ms: Math.round(es.ms), worst: +es.worst.toFixed(1) }, probe: pr };
    };
  });

  const wall = Date.now();
  let dump = null;
  while (Date.now() - wall < SEC * 1000) {
    await new Promise((r) => setTimeout(r, 4000));
    try { dump = await page.evaluate(() => window.__stallDump()); } catch (e) { console.log(`SONDE KO : ${String(e.message).slice(0, 80)}`); break; }
    const p = dump.probe ?? {};
    console.log(`  t=${Math.round((Date.now() - wall) / 1000)}s · vague ${p.wave ?? '?'} · st=${dump.st}${dump.ws ? ` ws=${dump.ws}` : ''} · d=${p.d ?? '?'} rb=${p.rb ?? '?'} esn=${p.esn ?? '?'} · transitions ${dump.trans.length} · images>33ms ${dump.all.n33}`);
    if (dump.st === 'over' || dump.st === 'menu') { console.log(`  — la partie s'est ARRÊTÉE (st=${dump.st}) à la vague ${p.wave} —`); break; }
    if (dump.trans.length >= 10 && (p.wave ?? 0) >= WAVE0 + 6) break; // assez de transitions
  }

  console.log(`\n══════ X16M — À-COUPS DU SPAW (rendu · vague0=${WAVE0} · waveT=${WAVE_T} · speed=${SP}) ══════`);
  if (!dump) { console.log('PAS DE DUMP'); await browser.close(); return; }
  console.log(`état final : st=${dump.st} · vague ${dump.probe?.wave ?? '?'} · ws=${dump.ws} · vies restantes ${dump.lv}`);
  console.log(`transitions mesurées : ${dump.trans.length} (cible ≥ 8)`);
  for (const t of dump.trans) {
    console.log(`  vague ${String(t.wave).padStart(2)} → pire image ${String(t.worst).padStart(6)} ms · >33ms ${String(t.n33).padStart(2)} · >50ms ${String(t.n50).padStart(2)} · cuisson ${String(t.bakes).padStart(3)} imgs / ${String(t.bakeMs).padStart(6)} ms`);
  }
  const ok50 = dump.trans.every((t) => t.n50 === 0);
  const ok33 = dump.trans.every((t) => t.n33 <= 1);
  console.log(`GLOBAL — images ${dump.all.n} · pire ${dump.all.worst.toFixed(1)} ms · >33ms ${dump.all.n33} · >50ms ${dump.all.n50}`);
  console.log(`CUISSON — ${dump.ere.bakes} paintInto · ${dump.ere.ms} ms cumulés · pire cuisson ${dump.ere.worst} ms${dump.ere.bakes === 0 ? ' (arbre BEFORE : __ereStats absent → attribution absente)' : ''}`);
  console.log(`CIBLE X16m (après) : 0 image >50ms par transition ${ok50 ? '✓' : '✗'} · ≤1 image >33ms par transition ${ok33 ? '✓' : '✗'}`);
  console.log(`erreurs page : ${pageErrs}`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
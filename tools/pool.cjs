// ——— X16o — LA PISCINE DE BANCS : LE PARALLÈLE DES PARTIES ————————————————
// Le banc des vagues X16i a pris PLUS DE 2 H : les parties s'enchaînaient UNE
// PAR UNE dans UN seul navigateur. Cet utilitaire lancejusqu'à MAX_PAR
// navigateurs headless EN MÊME TEMPS (constante 4 — réglable par la variable
// d'ENVIRONNEMENT `PAR=1..4`) et RÉPARTIT les parties dans une file partagée :
// un navigateur libre prend la partie suivante. Chaque partie reçoit sa PROPRE
// page (listeners propres, erreurs cloisonnées) et garde SON rapport ; les
// résultats reviennent dans L'ORDRE D'ENTRÉE (l'affichage final reste STABLE,
// quel que soit l'ordre d'achèvement).
//
//   const { runPool } = require('./pool.cjs');
//   const res = await runPool(jobs, { port: 8080 });
//   // jobs : [{ name: 'fleche|laser', run(ctx) → résultat }]
//   // ctx  : { browser, page, port, log, errs } — log préfixe [name],
//   //        errs : les pageerror de LA partie (tableau, cloisonné).
//
// Usage type : PAR=4 node tools/x16i-wave.cjs · PAR=2 node tools/fullrun.cjs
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

/** MAX_PAR — jusqu'à 4 navigateurs en parallèle ; `PAR=N` (1..4) règle le pool. */
const MAX_PAR = Math.max(1, Math.min(4, parseInt(process.env.PAR ?? '4', 10) || 4));

/** gotoReady(page, url, tries?) — le `page.goto` DES BANCS : une rafale de
 *  connexions (4 navigateurs × ~30 modules sans cache) peut RENVOYER un
 *  ERR_CONNECTION_RESET au milieu du graphe de modules — la page se meurt
 *  sans `__probe`. On ATTEND la sonde (10 s) et on RECHARGE, jusqu'à `tries`.
 *  Retourne le dernier response (ou null). */
async function gotoReady(page, url, tries = 3) {
  for (let k = 1; ; k++) {
    const res = await page.goto(url, { waitUntil: 'load' }).catch(() => null);
    try {
      await page.waitForFunction(() => !!window.__probe, { timeout: 10_000, polling: 100 });
      return res;
    } catch { if (k >= tries) return res; /* on recharge */ }
  }
}

/** runPool(jobs, opts?) — exécute CHAQUE job dans sa propre page, jusqu'à
 *  MAX_PAR navigateurs à la fois. opts : { port = 8080, protocolTimeout }.
 *  Retourne les résultats dans l'ordre d'ENTRÉE (un job qui casse rend
 *  { __error } — ses voisins ne sont jamais contaminés). */
async function runPool(jobs, opts = {}) {
  const port = opts.port ?? 8080;
  const protocolTimeout = opts.protocolTimeout ?? 600_000;
  if (!jobs.length) return [];
  const results = new Array(jobs.length);
  let next = 0;

  async function worker(idx) {
    const browser = await puppeteer.launch({
      executablePath: findShell(),
      protocolTimeout,
      args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
    });
    // X16o : ÉCHELONNEMENT — 4 navigateurs qui chargent LEUR graphe de modules
    // EN MÊME TEMPS renvoyait des ERR_CONNECTION_RESET au serveur dev ; un
    // décalage de 350 ms par worker suffit (mesuré : 0 reset, ~0,5 s/page).
    if (idx > 0) await new Promise((r) => setTimeout(r, idx * 350));
    try {
      while (next < jobs.length) {
        const i = next++;                    // la file est ATOMIQUE : une partie par worker
        const job = jobs[i];
        const page = await browser.newPage(); // sa PROPRE page : erreurs cloisonnées
        const errs = [];                      // …et son propre compte de pageerror
        const log = (...a) => console.log(`[${job.name}]`, ...a);
        page.on('pageerror', (e) => { errs.push(String(e.message)); log(`ERREUR PAGE : ${String(e.message).slice(0, 160)}`); });
        page.on('console', (m) => {
          const txt = m.text();
          if (m.type() === 'error' || txt.includes('frame cassée')) log(`CONSOLE : ${txt.slice(0, 300)}`);
        });
        const t0 = Date.now();
        try { results[i] = await job.run({ browser, page, port, log, errs }); }
        catch (e) { results[i] = { __error: String((e && e.message) || e) }; log(`JOB CASSÉ : ${String(e).slice(0, 200)}`); }
        log(`fin en ${((Date.now() - t0) / 1000).toFixed(1)} s réelles`);
        await page.close().catch(() => {});
      }
    } finally { await browser.close().catch(() => {}); }
  }

  const nPar = Math.min(MAX_PAR, jobs.length);
  await Promise.all(Array.from({ length: nPar }, (_, i) => worker(i)));
  return results;
}

module.exports = { runPool, gotoReady, findShell, MAX_PAR };

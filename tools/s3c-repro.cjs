// S3c — REPRO : avec LA FLÈCHE, 3 prises de CADENCE → l'évolution part TOUT SEULE ?
// Usage : node tools/s3c-repro.cjs   (attend un serveur sur :8080)
const puppeteer = require('puppeteer-core');
const fs = require('fs'); const os = require('os'); const path = require('path');
function findShell() {
  const root = path.join(os.homedir(), '.cache/puppeteer/chrome-headless-shell');
  for (const v of fs.readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  } throw new Error('chrome-headless-shell introuvable');
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: findShell(), protocolTimeout: 300_000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'] });
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[ERR]', e.message.slice(0, 200)));
  // REAL_CARDS (&cards= vide) : le banc n'auto-prend PLUS — l'écran de choix reste CLIQUABLE.
  await p.goto('http://localhost:8080/?bench&aim&speed=4&ship=fleche&cards=', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn')?.click());
  let took = 0;
  await p.evaluate(() => { window.__screens = 0; });
  for (let i = 0; i < 900 && took < 3; i++) {
    await wait(250);
    const r = await p.evaluate(() => {
      const pr = window.__probe();
      if (pr.st === 'draft') {
        window.__screens++; // un écran de choix — on prend CADENCE s'il est là, sinon la ligne 0
        const cad = document.querySelector('#draft-cards [data-fiche="card:cadence"]');
        const row = cad ?? document.querySelector('#draft-cards button');
        if (!row) return { st: pr.st, took: 'aucune-ligne', wave: pr.wave };
        row.click();
        if (cad) window.__took = (window.__took | 0) + 1;
        return { st: pr.st, took: cad ? 'CADENCE' : `autre(${row.getAttribute('data-fiche')})`, wave: pr.wave };
      }
      // CADENCE tenue à niveau < 3 : on ouvre LA FORGE (les lignes forge
      // portent le MÊME data-fiche que les lignes carte). Le tirage ne l'offre
      // PAS (pool « jamais possédées ») et la carte n'est pas tenue : on la
      // PRÉSENTE via __draftOne — le test ne dépend plus du hasard.
      const hasCad = /cadence×(\d)/.exec(pr.cd);
      window.__tick = (window.__tick | 0) + 1;
      if (pr.st === 'playing' && (window.__took | 0) < 3) {
        if (!hasCad && window.__tick % 20 === 19) { try { window.__draftOne('cadence'); } catch (e) { /* pas maintenant */ } }
        else if (hasCad && +hasCad[1] < 3) { try { window.__openDraft('forge'); } catch (e) { /* pas maintenant */ } }
      }
      return { st: pr.st, wave: pr.wave, en: pr.en };
    });
    if (r.took === 'CADENCE') took++;
    if (took >= 3) break;
  }
  const fin = await p.evaluate(() => ({ evo: window.__x16d(), cd: window.__probe().cd, st: window.__probe().st, screens: window.__screens }));
  console.log(`écrans de choix : ${fin.screens} · prises CADENCE : ${took}`);
  console.log(`cartes tenues   : ${fin.cd}`);
  console.log(`runEvo          : « ${fin.evo.runEvo} » · shipEvo « ${fin.evo.shipEvo} » · takes « ${fin.evo.takes} »`);
  console.log(fin.evo.runEvo ? `OK — L'ÉVOLUTION EST PARTIE (${fin.evo.runEvo}) — prises du JEU : ${/cadence:(\d+)/.exec(fin.evo.takes)?.[1] ?? '?'}` : 'KO — RIEN NE SE DÉCLENCHE');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

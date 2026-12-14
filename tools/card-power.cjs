// V2 — LE MESURE-CARTES : pour chaque carte, bench `&aim` vague 8 AVEC et
// SANS cette carte seule (&cards=ID — drafts auto suspendus) ; le DPS réel
// (anneau 20 s, hors chaînes depuis V2) est moyenné sur la FIN de chaque
// course. `power = DPS_avec / DPS_sans − 1`, borné [0,05 ; 1,5] (spec U/V).
// Sortie : le tableau à coller dans cards.js (+ un JSON pour script).
// Usage : node tools/card-power.cjs [sec…]  → défaut sec=120, vague 8.
// Protocole V2 : référence « zéro carte » (drafts suspendus DES DEUX côtés —
// &cards=ID les suspend, &cards=aucune aussi), 2 piles quand max ≥ 2 (le
// signal au-dessus du bruit des formations), power = (ratio − 1) / piles.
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

const SEC = Math.max(30, parseInt(process.argv[2] ?? '120', 10) || 120);
const WAVE = 8;

// X16a — LE MESURE-CARTES lit le NOUVEAU paquet : chaque carte SIMPLE
// (universelles + exclusives — regex id/name suivie de `patron`/`color`) ;
// les DUOS se mesurent avec leurs parents (X16a2). Une course par carte, À
// SON NIVEAU MAXIMAL : &cards=ID&stacks=N = le NIVEAU DE RARETÉ (1..3).
const SRC = fs.readFileSync(path.join(__dirname, '../src/cards.js'), 'utf8');
const CARDS = [...SRC.matchAll(/\{ id: '([\w-]+)', name: '[^']+', (?:patron|color):/g)]
  .map((m) => ({ id: m[1] }));

/** Une course : DPS moyen des 40 dernières secondes d'échantillonnage. */
async function runDps(browser, qs) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log(`  ERREUR PAGE : ${e.message}`));
  await page.goto(`http://localhost:8080/?bench&wave=${WAVE}&aim&sec=${SEC}${qs}`, { waitUntil: 'load' });
  await page.evaluate(() => document.querySelector('#play-btn').click());
  const samples = []; // { t, dps } — relevé toutes les ~1 s de jeu
  let lastT = -1;
  while (true) {
    const done = await page.evaluate(() => window.__bench !== undefined);
    if (done) break;
    const p = await page.evaluate(() => window.__probe());
    if (p.t - lastT >= 1) { samples.push({ t: p.t, dps: p.dps }); lastT = p.t; }
    await new Promise((r) => setTimeout(r, 250));
  }
  await page.close();
  // Moyenne sur la FIN (la moitié des derniers échantillons : anneau convergé,
  // vagues en cours — le même régime des deux côtés du comparatif).
  const tail = samples.slice(Math.floor(samples.length / 2));
  const avg = tail.reduce((s, x) => s + x.dps, 0) / (tail.length || 1);
  return { avg: +avg.toFixed(2), n: tail.length };
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: (SEC * 18 + 240) * 1000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });

  // RÉFÉRENCE : `&cards=aucune` — un id inconnu ne pose AUCUNE carte mais
  // suspend les drafts auto (comme chaque course mesurée) : la différence
  // mesure LA carte, pas le hasard des drafts.
  const base = await runDps(browser, '&cards=aucune');
  console.log(`RÉFÉRENCE (zéro carte, drafts suspendus) : DPS moyen ${base.avg} (${base.n} échantillons)\n`);
  console.log('id            · niveau · DPS avec · power/niveau brut · borné');
  const rows = [];
  for (const { id } of CARDS) {
    const lvl = 3; // X16a : la mesure se fait À LA RARETÉ MAXIMALE (ÉPIQUE) — le signal au-dessus du bruit
    const r = await runDps(browser, `&cards=${id}&stacks=${lvl}`);
    const raw = +((r.avg / base.avg - 1) / lvl).toFixed(3); // PAR NIVEAU
    const clamped = Math.min(1.5, Math.max(0.05, raw));
    rows.push({ id, level: lvl, dps: r.avg, raw, power: clamped });
    console.log(`${id.padEnd(14)} ·    ${lvl}    · ${String(r.avg).padStart(7)}  · ${String(raw).padStart(14)}  · ${clamped}`);
  }

  console.log('\nTABLEAU (à coller dans cards.js) :');
  for (const r of rows) console.log(`  '${r.id}': ${r.power},`);
  fs.writeFileSync(path.join(__dirname, '../card-power.json'), JSON.stringify({ base, rows }, null, 1));
  console.log('\n— JSON écrit dans card-power.json');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

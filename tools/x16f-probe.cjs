// X16f-bis — LA SONDE DE LA PHASE : `node tools/x16f-probe.cjs [ship] [secondes]`.
// « UN RÉGULATEUR DE TEMPS DE VIE AU LIEU DU CLIQUET » : le banc part en AIM
// (visée — mesure des TTK) + build MAX DEPUIS LA VAGUE 1 et lit DEUX sonnes :
//   · `um` — la MÉDIANE des TTK SOUS LE FEU (premier dégât → mort) des ennemis
//     ORDINAIRES de la vague qui vient de tomber (X16f-bis : Régulateur, cible
//     UF_TTK_TARGET = 5 s — entre 3,5 et 8 s aux vagues 3, 8 ET 15) ;
//   · `bt` — la DURÉE DE COMBAT réelle du boss qui vient de tomber (T4 :
//     bossLastTtk — entre 15 et 40 s pour les boss des vagues 5, 10 ET 15).
// Le banc lit aussi `dk` / `dbk` (dynK, dynKBoss — le régulateur lui-même).
// CIBLE : la médiane SOUS LE FEU dans [3,5 ; 8] s aux vagues 3/8/15 ET les
// boss tués dans [15 ; 40] s. UNE SEULE itération de réglage si hors cible,
// et seulement SUR LES BORNES DE CLAMP (dynK pété au plancher/au plafond).
// Usage :
//   node tools/x16f-probe.cjs                — demolisseur, 2600 s
//   node tools/x16f-probe.cjs demolisseur 3000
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

const SHIP = process.argv[2] ?? 'demolisseur';
const SEC = parseInt(process.argv[3] ?? '2600', 10) || 2600; // la course VA JUSQU'À LA VAGUE 16 : les SIÈGES mangent du temps
const WANT = [3, 8, 15];      // vagues mesurées (médiane `um`) — lue à l'ENTRÉE de vague w+1
const BOSSES = [5, 10, 15];   // boss mesurés (durée `btk`) — lus à l'entrée de BOSS+1
const LO = 3.5, HI = 8;       // la cible du régulateur : médiane sous le feu ∈ [3,5 ; 8] s
const BLO = 15, BHI = 40;     // la cible des boss : durée de combat ∈ [15 ; 40] s

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: (SEC + 180) * 1000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });
  const page = await browser.newPage();
  let pageErrs = 0;
  page.on('pageerror', (e) => { pageErrs++; console.log(`ERREUR PAGE : ${e.message}`); });
  await page.goto(`http://localhost:8080/?bench&ship=${SHIP}&aim&build=max&sec=${SEC + 60}`, { waitUntil: 'load' });
  await page.evaluate(() => document.querySelector('#play-btn').click());

  const ttks = {};            // vague → médiane TTK sous le feu (s)
  const bossT = {};           // vague du boss → durée de combat (s)
  let prevWave = 0;           // la course PART de la vague 1 — on suit TOUTES les transitions
  let maxWave = 0, lastDps = 0, dk = 0, dbk = 0, wall = Date.now(), lastPrint = 0;
  const done = () => WANT.every((w) => ttks[w] !== undefined) && BOSSES.every((b) => bossT[b] !== undefined);
  while (Date.now() - wall < SEC * 1000 && !done()) {
    await new Promise((r) => setTimeout(r, 400));
    let p;
    try { p = await page.evaluate(() => window.__probe()); } catch (e) {
      console.log(`SONDE KO : ${String(e.message ?? e).slice(0, 160)}`);
      break;
    }
    lastDps = p.dps ?? 0; dk = p.dk ?? dk; dbk = p.dbk ?? dbk;
    if ((p.wave ?? 0) > maxWave) maxWave = p.wave;
    // TRANSITION de vague : à l'entrée de la vague w+1, `um` porte la MÉDIANE
    // sous le feu de la vague w qui vient de tomber ; `bt` sa durée de boss.
    if ((p.wave ?? 0) > prevWave) {
      for (const w of WANT) {
        if (w === prevWave && ttks[w] === undefined) {
          ttks[w] = p.um; // -1 si < 8 morts (rien mesuré) — compté comme échec
          console.log(`  vague ${w} fermée → TTK MÉDIAN sous le feu ${p.um} s (dps mesuré ${lastDps})`);
        }
      }
      for (const b of BOSSES) {
        if (b + 1 === prevWave && bossT[b] === undefined) {
          bossT[b] = p.btk; // -9 : aucun boss tué sur cette vague — compté comme échec
          console.log(`  boss ${b} tombé → durée de combat ${p.btk} s`);
        }
      }
      prevWave = p.wave;
    }
    const now = Date.now();
    if (now - lastPrint > 20000) { // une ligne de progression toutes les 20 s
      lastPrint = now;
      console.log(`  t=${Math.round(p.t)}s vague=${p.wave} st=${p.st} dg=${p.dg} en=${p.en} svl=${p.svl} jpn=${p.jpn} br=${p.br} lf=${p.lf} dps=${lastDps} dk=${dk} dbk=${dbk}`);
    }
  }

  console.log(`\n══════ X16F-BIS PROBE — ship=${SHIP} (AIM + build max, vague 1 → 16) ══════`);
  let ok = true;
  console.log('TTK MÉDIAN d\'un ennemi ORDINAIRE (sous le feu) :');
  for (const w of WANT) {
    const v = ttks[w];
    const mark = v === undefined ? '✗ NON MESURÉE' : (v >= LO && v <= HI ? '✓' : '✗');
    if (!(v !== undefined && v >= LO && v <= HI)) ok = false;
    console.log(`  VAGUE ${String(w).padStart(2)} — ${v === undefined ? '—' : v + ' s'} [cible ${LO}-${HI} s] ${mark}`);
  }
  console.log('DURÉE DE COMBAT des BOSS :');
  for (const b of BOSSES) {
    const v = bossT[b];
    const mark = v === undefined ? '✗ NON MESURÉE' : (v >= BLO && v <= BHI ? '✓' : '✗');
    if (!(v !== undefined && v >= BLO && v <= BHI)) ok = false;
    console.log(`  BOSS vague ${String(b).padStart(2)} — ${v === undefined ? '—' : v + ' s'} [cible ${BLO}-${BHI} s] ${mark}`);
  }
  console.log(`RÉGULATEUR — dynK : ${dk} · dynKBoss : ${dbk} · DPS en fin de sonde : ${lastDps} · vague atteinte : ${maxWave} · erreurs page : ${pageErrs}`);
  console.log(ok ? 'RÉSULTAT : ✓ CIBLE TENUE — le régulateur règle les temps de vie.'
                 : 'RÉSULTAT : ✗ HORS CIBLE — une itération si dynK/dynKBoss est sur une BORNDE de clamp.');
  await browser.close();
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

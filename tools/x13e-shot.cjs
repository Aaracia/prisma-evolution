// Captures X13e (v0.22.3) — « LIBERTÉ DE MOUVEMENT ET ZONES », CINQ images
// 1024×768, toutes en MODE BANC (`?bench`) :
// · docs/x13e-piston.png    : MONOLITHE — la bande PISTON striée descend (la
//   sonde `zn` porte sa hauteur en px) ; les DEUX générateurs pulsent sur l'arête.
// · docs/x13e-couloirs.png  : HYDRE — les murs de feu coupent l'aire en trois
//   couloirs (`zk: couloirs`) ; une tête coupée ouvre son mur.
// · docs/x13e-ombre.png     : ÉCLIPSE — la moitié d'OMBRE tourne avec les
//   disques (`zk: ombre`, rotation pilotée par bo.eclA).
// · docs/x13e-zone-or.png   : la BANDE D'OR allumée (`zo: 1`) — kills ×2 ● dans
//   le tiers haut ; l'indicateur du bord droit est allumé.
// · docs/x13e-brouillard.png : la vague MODIFIÉE `mz: brouillard` (la 23 —
//   table FIXE modOfWave) : le voile COUVRE la moitié de l'aire, les annonces
//   de tir restent AU-DESSUS ; la bannière « VAGUE 23 — BROUILLARD » l'annonce.
// RAPPELS (école x13c) : le banc TIRE EN PERMANENT (X13e FIX 1) — aucune souris
// n'est enfoncée ; chaque prise CHASSE l'état via __probe() (zk/zo/mz/zn).
// Même mécanique que x13c-shot (puppeteer-core + chrome-headless-shell).
const puppeteer = require('puppeteer-core');
const path = require('path');

function findShell() {
  const root = path.join(process.env.HOME ?? '', '.cache/puppeteer/chrome-headless-shell');
  for (const v of require('fs').readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (require('fs').existsSync(p)) return p;
  }
  throw new Error('chrome-headless-shell introuvable (~/.cache/puppeteer)');
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DOC = (f) => path.join(__dirname, '..', 'docs', f);

// Ouvre UNE page de banc : `qs` porte les paramètres (?bench&… inclus).
async function open(browser, qs) {
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x13e] ERREUR PAGE :', e.message));
  await p.setViewport({ width: 1024, height: 768 });
  await p.goto('http://localhost:8080/?' + qs, { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await wait(400);
  return p;
}

// Chasse un état de SONDE : `hit(pr)` vrai → LA prise part. `late` ms de plus
// avant la capture (laisser l'état SE DESSINER — la bande descend, le voile
// s'installe). En game over : la page est REOUVERTE (le banc replaye la vague).
async function hunt(browser, qs, hit, file, lateMs = 0) {
  let p = await open(browser, qs);
  for (let i = 0; i < 900; i++) {
    const pr = await p.evaluate(() => window.__probe());
    if (pr.st === 'gameover') { await p.close(); p = await open(browser, qs); continue; }
    if (hit(pr)) {
      if (lateMs) await wait(lateMs);
      await p.screenshot({ path: DOC(file) });
      return pr;
    }
    await wait(40);
  }
  const pr = await p.evaluate(() => window.__probe()); // repli : la dernière state
  await p.screenshot({ path: DOC(file) });
  return pr;
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'],
  });

  // ——— 1. LE MONOLITHE PISTON : la bande a DES ENDroits (zn > 170 px) — le
  // générateurs et l'arête de gravité se lisent ; prise après rodage (late).
  const r1 = await hunt(browser, 'bench&boss=monolithe&wave=5&aim',
    (pr) => pr.zk === 'piston' && pr.zn > 170, 'x13e-piston.png', 250);
  console.log(`[x13e] PISTON — docs/x13e-piston.png (zk « ${r1.zk} », zn ${r1.zn} px, vague ${r1.wave})`);

  // ——— 2. L'HYDRE COULOIRS : les murs de feu tiennent TANT QUE les têtes sont
  // VIVES — prise tôt (les têtes meurent vite au banc : la leçon des couloirs
  // FERMÉS se lit d'abord).
  const r2 = await hunt(browser, 'bench&boss=hydre&wave=10&aim',
    (pr) => pr.zk === 'couloirs' && pr.t > 5, 'x13e-couloirs.png', 200);
  console.log(`[x13e] COULOIRS — docs/x13e-couloirs.png (zk « ${r2.zk} », vague ${r2.wave})`);

  // ——— 3. L'ÉCLIPSE OMBRE : la demi-ombre TOURNE — prise mi-danse (t > 6 s :
  // eclA a tourné d'un quart, la frontière ombre/clair traverse l'écran).
  const r3 = await hunt(browser, 'bench&boss=eclipse&wave=15&aim',
    (pr) => pr.zk === 'ombre' && pr.t > 6, 'x13e-ombre.png', 200);
  console.log(`[x13e] OMBRE — docs/x13e-ombre.png (zk « ${r3.zk} », vague ${r3.wave})`);

  // ——— 4. LA BANDE D'OR : le cycle est FIXE (8 s allumée / 20 s éteinte) —
  // zo === 1 dès les premières secondes du banc (zoneClk part de 0).
  const r4 = await hunt(browser, 'bench&wave=3',
    (pr) => pr.zo === 1 && pr.en > 0, 'x13e-zone-or.png', 150);
  console.log(`[x13e] BANDE D'OR — docs/x13e-zone-or.png (zo ${r4.zo}, vague ${r4.wave})`);

  // ——— 5. BROUILLARD : la vague 23 porte SON modificateur (table FIXE) — le
  // voile se lit dès que mz vaut « brouillard » ; la bannière l'a annoncé.
  const r5 = await hunt(browser, 'bench&wave=23',
    (pr) => pr.mz === 'brouillard' && pr.en > 2, 'x13e-brouillard.png', 400);
  console.log(`[x13e] BROUILLARD — docs/x13e-brouillard.png (mz « ${r5.mz} », vague ${r5.wave})`);

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

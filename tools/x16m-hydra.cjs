// X16m — LES CAPTURES HYDRE (point 0 du brief) : « les têtes et les barres
// étaient MASQUÉES sous le sprite réaliste » (+ sans noteDamage, + repousses
// à l'infini — le corps restait figé). CE BANC LES CAPTURE :
//   (a) LE SPAWN — têtes, barres et plaies LISIBLES (sous-pieces dé-gatées) ;
//   (b/c/d) LA SÉQUENCE DU DÉDOUBLEMENT image par image — une tête MORTE dont
//   la plaie n'est pas cautérisée REPousse en DEUX PETITES têtes après 8 s
//   (tickHydra : h.small, hp ÷2 — « lisible au dessin ») : trois frames
//   rapprochées depuis la bascule (plaie → petites têtes).
// Usage : node tools/x16m-hydra.cjs [vague=25]
// Sortie : docs/x16m-hydre-a.png · -b/-c/-d.png + le bilan console.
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
const WAVE = parseInt(process.argv[2] ?? '25', 10) || 25;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 420000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 600, height: 800 });
  let pageErrs = 0;
  page.on('pageerror', (e) => { pageErrs++; if (pageErrs <= 3) console.log(`ERREUR PAGE : ${e.message}`); });

  await page.goto(`http://localhost:8080/?bench&ship=fleche&boss=hydre&wave=${WAVE}&aim&build=max&sec=360`, { waitUntil: 'load' });
  // X16m : la page peut naître MORTE (serveur sous charge qui replie les
  // modules) — on RETRY jusqu'à ce que la sonde existe.
  let booted = false;
  for (let tries = 0; tries < 4 && !booted; tries++) {
    try { await page.waitForFunction(() => typeof window.__probe === 'function', { timeout: 25000 }); booted = true; }
    catch (e) {
      console.log(`  — page muette (essai ${tries + 1}/4) — RELOAD`);
      await page.goto(`http://localhost:8080/?bench&ship=fleche&boss=hydre&wave=${WAVE}&aim&build=max&sec=360`, { waitUntil: 'load' });
    }
  }
  if (!booted) { console.log('PAGE MORTE après 4 essais — abandon'); await browser.close(); return; }
  await page.evaluate(() => document.querySelector('#play-btn').click());

  const bossState = () => page.evaluate(() => {
    const b = window.__swarm && window.__swarm.boss;
    if (!b || b.dead) return null;
    return {
      heads: (b.heads ?? []).map((h) => `${h.alive ? 'V' : h.cauter ? 'C' : 'P'}${h.small ? 's' : ''}${(+(h.regrowT ?? 0)).toFixed(1)}`),
      alive: b.headsAlive ?? -1, ph: b.phaseN ?? 0, hpF: +(b.hp / Math.max(1, b.maxHp)).toFixed(2),
    };
  });

  // ——— (a) LE SPAWN : têtes/barres/plaies lisibles —
  await page.waitForFunction(() => window.__swarm && window.__swarm.boss, { timeout: 90000 });
  await sleep(1600); // l'annonce est passée — le corps et ses têtes dessinent
  await page.screenshot({ path: DOC('x16m-hydre-a.png') });
  const sa = await bossState();
  console.log(`capture a → docs/x16m-hydre-a.png (spawn · têtes lisibles) ${sa ? `· têtes [${sa.heads}] · ph${sa.ph}` : '· BOSS DÉJÀ MORT ?!'}`);

  // ——— (b/c/d) LE DÉDOUBLEMENT : le bot cautérise CHAQUE plaie (c'est LE fix
  // du point 0 !) — la bascule NATURELLE n'arrive donc JAMAIS sous sa garde,
  // et une plaie forcée peut se faire cautériser AVANT la repousse. On FORCE
  // et on SONDE : plaie ouverte (b) → tant que la tête reste 'C' (cautérisée)
  // on ROUVRE la plaie ; dès qu'une PETITE tête vit ('s'), on filme c et d.
  const states = () => page.evaluate(() => {
    const b = window.__swarm?.boss; if (!b || b.dead) return [];
    return (b.heads ?? []).map((h) => `${h.alive ? 'V' : h.cauter ? 'C' : 'P'}${h.small ? 's' : ''}`);
  });
  const open = () => page.evaluate(() => {
    const b = window.__swarm?.boss; if (!b || b.dead) return false;
    // 1) une PLAIE CAUTÉRISÉE se ROUVRE (le bot l'a fermée — on la rouvre) ;
    // 2) sinon une tête VIVANTE est TUEE pour la séquence (plaie ouverte).
    let h = (b.heads ?? []).find((x) => !x.alive && x.cauter);
    if (!h) h = (b.heads ?? []).find((x) => x.alive);
    if (!h) return false;
    h.alive = false; h.cauter = false;
    h.regrowT = Math.min(h.regrowT ?? 9, 0.35); // la plaie RESpire VITE
    return true;
  });
  let ok = await open();
  if (ok) {
    await page.screenshot({ path: DOC('x16m-hydre-b.png') });
    let sb = await bossState();
    console.log(`capture b → docs/x16m-hydre-b.png · PLAIE ouverte [${sb ? sb.heads : '?'}]`);
    let flipped = false;
    for (let k = 0; k < 40 && !flipped; k++) { // ≤ 4 s — le bot rouvre la plaie
      await sleep(100);
      const st = await states();
      if (st.some((s) => s.includes('s'))) { flipped = true; break; } // une PETITE tête vit
      if (st.some((s) => s.startsWith('C'))) await open();            // cautérisée → rouvrir
    }
    if (flipped) {
      await page.screenshot({ path: DOC('x16m-hydre-c.png') });
      sb = await bossState();
      console.log(`capture c → docs/x16m-hydre-c.png · têtes repoussées EN DEUX [${sb ? sb.heads : '?'}]`);
      await sleep(300);
      await page.screenshot({ path: DOC('x16m-hydre-d.png') });
      sb = await bossState();
      console.log(`capture d → docs/x16m-hydre-d.png · +300 ms [${sb ? sb.heads : '?'}]`);
      console.log('dédoublement : 3/3 frames ✓ (bascule forcée + sonde — le bot cautérise)');
    } else console.log('dédoublement : ✗ (40 sondes — le bot a tout cautérisé ?)');
  } else console.log('dédoublement : ✗ (pas de tête morte à forcer)');
  console.log(`erreurs page : ${pageErrs}`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
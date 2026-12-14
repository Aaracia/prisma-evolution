// ——— S2 LE TEST DOUBLE-CLIC : L'ULTIME SEUL PART D'UN COUP ————————————————
// (brief S2 v0.43.7 — « LE POUVOIR SEUL » : la SURCHARGE X21 est MORTE ; le
// DOUBLE CLIC ne déclenCHE PLUS QUE L'ULTIME du vaisseau — table ULTIMES.
// Espace / E restent les raccourcis clavier ; le bouton rond reste l'indicateur
// ET clique callRaid comme avant.)
//
// Le compteur de LA SONDE : `rcl` (raidCalls — appels d'ultime). Cas joués :
//   A. jauge VIDE → double clic → RIEN ne bouge (rcl identique) ;
//   B. ULTIME PRÊT (__x18hero5 pose la jauge) → double clic → rcl +1 ;
//   C. le BOUTON ROND (#raid-btn) reste cliquable → callRaid part (rcl +1) ;
//   D. S2 (bug vu par Claude) : sur un vaisseau dont l'ultime N'EST PAS
//      L'ESCADRILLE (`&ship=ricochet`), le rappel « Double-clic : … » porte
//      LE NOM DE SON ULTIME (ORBE GÉANTE — jamais « ESCADRILLE » figé).
// Usage : node tools/x23c-dbl.cjs [port=8098]
const puppeteer = require('puppeteer-core');
const { findShell, gotoReady } = require('./pool.cjs');

const PORT = Number((process.argv.find((a) => a.startsWith('port=')) ?? 'port=8098').slice(5));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Le probe lu À LA MAIN (rcl, rga) — null si la page répond vide. */
const sonde = (page) => page.evaluate(() => {
  const p = window.__probe();
  return { rcl: p.rcl, rga: p.rga };
}).catch(() => null);

/** Attend qu'une sonde satisfasse `test` (timeout ms) — sinon null. */
async function waitFor(page, test, ms = 20000) {
  const t0 = Date.now();
  let s = null;
  while (Date.now() - t0 < ms) {
    s = await sonde(page);
    if (s && test(s)) return s;
    await sleep(150);
  }
  return null;
}

/** UN DOUBLE CLIC : deux down/up serrés (< TAP_MS = 350 ms) au CENTRE de l'aire. */
async function dblClick(page, r) {
  const x = r.l + r.w / 2, y = r.t + r.h / 2;
  await page.mouse.move(x, y);
  await page.mouse.down(); await page.mouse.up();
  await sleep(90);                    // entre les deux appuis — sous TAP_MS
  await page.mouse.down(); await page.mouse.up();
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: findShell(), args: ['--no-sandbox', '--window-size=900,700'] });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e.message)));
  // PAS de &aim : ni appel auto du pilote — LE DOUBLE CLIC est le SEUL geste
  // (c'est LUI qu'on teste). Le vaisseau tire quand même (banc) : la jauge se
  // remplit toute seule. &ship=ricochet — SON ULTIME est l'ORBE GÉANTE (cas D).
  await gotoReady(page, `http://localhost:${PORT}/?bench&wave=4&ship=ricochet`);
  await page.evaluate(() => document.querySelector('#play-btn').click());
  await sleep(600);

  const r = await page.evaluate(() => {
    const b = document.querySelector('canvas').getBoundingClientRect();
    return { l: b.left, t: b.top, w: b.width, h: b.height };
  });
  let ok = true;
  const say = (good, why) => { console.log(`  ${good ? '✓' : '✗'} ${why}`); if (!good) ok = false; };

  // — A. JAUGE VIDE → le double clic ne fait RIEN
  let s0 = await waitFor(page, (s) => s.rga < 1, 8000);
  if (!s0) { console.log('  (A sauté — la jauge s\'est déjà remplie trop vite)'); }
  else {
    await dblClick(page, r);
    await sleep(250);
    const s1 = await sonde(page);
    say(s1 && s1.rcl === s0.rcl, `jauge vide → double clic : RIEN (rcl ${s0.rcl}→${s1?.rcl})`);
  }

  // — B. ULTIME PRÊT → il part (rcl +1)
  await page.evaluate(() => window.__x18hero5());       // la jauge d'appel est PLEINE
  const b0 = await waitFor(page, (s) => s.rga >= 1);
  if (!b0) say(false, 'ultime jamais PRÊT (__x18hero5 + dégâts)');
  else {
    await dblClick(page, r);
    await sleep(250);
    const b1 = await sonde(page);
    say(b1 && b1.rcl === b0.rcl + 1, `ultime prêt → double clic : IL PART (rcl ${b0.rcl}→${b1?.rcl})`);
  }

  // — C. LE BOUTON ROND reste cliquable (callRaid — plus nécessaire, jamais retiré)
  await page.evaluate(() => window.__x18hero5()); // la jauge est retombée : on la REPLENT
  const d0 = await waitFor(page, (s) => s.rga >= 1, 30000);
  if (!d0) say(false, 'bouton rond : jauge jamais revenue pleine');
  else {
    const clicked = await page.evaluate(() => {
      const b = document.querySelector('#raid-btn');
      if (!b || b.classList.contains('hidden')) return false;
      b.click(); return true;
    });
    await sleep(250);
    const d1 = await sonde(page);
    say(clicked && d1 && d1.rcl === d0.rcl + 1,
      `#raid-btn cliquable → callRaid part (rcl ${d0.rcl}→${d1?.rcl})`);
  }

  // — D. S2 (bug) : LE RAPPEL PORTE L'NOM DE L'ULTIME DU VAISSEAU COURANT.
  // Sur un RICOCHET (ultime ORBE GÉANTE), le texte « Double-clic : … » ne doit
  // JAMAIS dire « ESCADRILLE ». Lu DANS LA PAGE (le rappel est un div DOM).
  const hint = await page.evaluate(() => {
    const els = [...document.querySelectorAll('div')];
    const h = els.find((d) => (d.textContent || '').startsWith('Double-clic :'));
    return h ? h.textContent.trim() : null;
  }).catch(() => null);
  say(hint === 'Double-clic : ORBE GÉANTE',
    `rappel du double clic = LE NOM DE L'ULTIME du vaisseau (lu : « ${hint} » — attendu « Double-clic : ORBE GÉANTE »)`);

  console.log(errs.length ? `ERREURS PAGE : ${errs.join(' | ')}` : 'zéro erreur page');
  await browser.close();
  console.log(`\nTEST DOUBLE-CLIC S2 ${ok && !errs.length ? "OK — L'ULTIME SEUL PART D'UN COUP" : '⚠ À REGARDER'}`);
  process.exit(ok && !errs.length ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

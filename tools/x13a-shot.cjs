// Captures X13a (v0.22.0) — TROIS images en 1024×768 + la retouche §0 :
// · docs/x13a-annonce-tir.png : un ennemi qui CHARGE son tir — l'anneau rouge
//   qui se resserre sur SON canon (la coque s'allume en rouge, plus de ligne
//   pointillée : le retour joueur du playtest X13a).
// · docs/x13a-vague40.png     : la vague 40 — les vagues PLUS FOURNIES (salves
//   de renforts ▼, élites à 25 %, descente +1 %/vague).
// · docs/x13a-boss-barre.png  : un combat de boss AVEC une annonce en cours —
//   la bande du boss (nom · barre · chrono) OPAQUE et au premier plan, aucun
//   texte dans sa zone (pas de bulle codex pendant le siège).
// · docs/x12a-arbre.png       : RE-CAPTURE §0 — l'ARBRE ✧ sans aucun nom
//   tronqué (césure française propre, 10 px : « CRITIQUE CHIRURGICAL » tient).
// Même mécanique que les x12a-shot (puppeteer-core + chrome-headless-shell).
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

// Un hangar CRÉDITÉ comme les x12a — pour l'ARBRE, des ✧ À PLACER.
const X6 = JSON.stringify({
  noyaux: 214, noyTot: 1004, owned: ['fleche'], ship: 'fleche', heat: {}, mastery: {},
  art: { lame: 3, orbe: 5, forge: 2, livre: 1 }, jumps: 3, pts: 4, tree: { tri1a: 2 },
});

// Draine les écrans intermédiaires comme un joueur (mêmes clics que x12a).
async function drain(q) {
  await q.evaluate(() => {
    document.querySelector('#upgrade-cards .pick-row')?.click();
    document.querySelector('#draft-cards .pick-row')?.click();
    document.querySelector('#door-cards .door-btn')?.click();
    document.querySelector('#module-cards .pick-row')?.click();
  });
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'],
  });

  // ——— 1. L'ANNONCE DE TIR : l'anneau qui se resserre SUR le tireur ————————
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x13a] ERREUR PAGE :', e.message));
  await p.setViewport({ width: 1024, height: 768 });
  await p.evaluateOnNewDocument((x6) => localStorage.setItem('geo-swarm-x6', x6), X6);
  await p.goto('http://localhost:8080/?bench', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await wait(500);
  await p.evaluate(() => window.__jumpTo(12)); // vagues 8-12 : tourelles et tanks qui tirent
  let shot = null;
  for (let i = 0; i < 120 && !shot; i++) { // l'anneau vit 0,6 s : on prend le moment
    const pr = await p.evaluate(() => window.__probe());
    if (pr.st === 'playing' && pr.oa > 0) shot = await p.screenshot({ path: DOC('x13a-annonce-tir.png') });
    else if (pr.st !== 'playing') await drain(p);
    await wait(120);
  }
  console.log(`[x13a] ANNONCE DE TIR — capture ${shot ? '✓ docs/x13a-annonce-tir.png' : '✗ JAMAIS D\'ANNONCE'}`);

  // ——— 2. LA VAGUE 40 : les vagues plus fournies (salves, élites) ——————————
  const q = await browser.newPage();
  q.on('pageerror', (e) => console.log('[x13a-v40] ERREUR PAGE :', e.message));
  await q.setViewport({ width: 1024, height: 768 });
  await q.evaluateOnNewDocument((x6) => localStorage.setItem('geo-swarm-x6', x6), X6);
  await q.goto('http://localhost:8080/?bench', { waitUntil: 'load' });
  await q.evaluate(() => document.querySelector('#play-btn').click());
  await wait(500);
  await q.evaluate(() => window.__jumpTo(40));
  let pr2 = null;
  for (let i = 0; i < 40; i++) { // attendre la vague 40 EN JOUANT
    await wait(600);
    pr2 = await q.evaluate(() => window.__probe());
    if (pr2.st === 'playing' && pr2.wave >= 40) break;
    if (pr2.st !== 'playing') await drain(q);
  }
  await wait(4000); // les SALVES de renforts tombent (▼) : la vague se remplit
  pr2 = await q.evaluate(() => window.__probe());
  console.log(`[x13a-v40] vague ${pr2.wave} · ${pr2.en} ennemis à l'écran · ${pr2.lc} élites/boss`);
  await q.screenshot({ path: DOC('x13a-vague40.png') });
  console.log('[x13a] capture → docs/x13a-vague40.png');

  // ——— 3. LE BOSS + SON ANNONCE : la bande OPAQUE au premier plan —————————
  const r = await browser.newPage();
  r.on('pageerror', (e) => console.log('[x13a-boss] ERREUR PAGE :', e.message));
  await r.setViewport({ width: 1024, height: 768 });
  await r.evaluateOnNewDocument((x6) => localStorage.setItem('geo-swarm-x6', x6), X6);
  await r.goto('http://localhost:8080/?bench&boss=hydre', { waitUntil: 'load' });
  await r.evaluate(() => document.querySelector('#play-btn').click());
  await wait(500);
  await r.evaluate(() => window.__jumpTo(5)); // L'HYDRE forcé — ses têtes annoncent
  let shot3 = null, pr3 = null;
  for (let i = 0; i < 160 && !shot3; i++) { // boss vivant + annonce en cours
    pr3 = await r.evaluate(() => window.__probe());
    if (pr3.st === 'playing' && pr3.bm > 0 && pr3.oa > 0) shot3 = await r.screenshot({ path: DOC('x13a-boss-barre.png') });
    else if (pr3.st !== 'playing') await drain(r);
    await wait(120);
  }
  console.log(`[x13a-boss] BANDE DU BOSS — capture ${shot3 ? '✓ docs/x13a-boss-barre.png' : '✗ PAS D\'ANNONCE PENDANT LE SIÈGE'} (boss ${pr3?.bk} · PV ${pr3?.bm})`);

  // ——— 4. §0 RETOUCHE : l'ARBRE ✧ sans nom tronqué (re-capture x12a) ———————
  const t = await browser.newPage();
  t.on('pageerror', (e) => console.log('[x13a-arbre] ERREUR PAGE :', e.message));
  await t.setViewport({ width: 1024, height: 768 });
  await t.evaluateOnNewDocument((x6) => localStorage.setItem('geo-swarm-x6', x6), X6);
  await t.goto('http://localhost:8080/', { waitUntil: 'load' });
  await t.evaluate(() => document.querySelector('#hangar-btn').click());
  await wait(400);
  await t.evaluate(() => document.querySelector('.chantier-tab[data-tab="arbre"]').click());
  await wait(300);
  const cut = await t.evaluate(() => { // AUCUN nom coupé : le texte tient dans sa boîte
    const bad = [];
    for (const el of document.querySelectorAll('#arbre-cols .tree-name')) {
      if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)
        bad.push(el.textContent);
    }
    return { n: document.querySelectorAll('#arbre-cols .tree-name').length, bad };
  });
  console.log(`[x13a-arbre] NOMS : ${cut.n} · TRONQUÉS : ${cut.bad.length}${cut.bad.length ? ` (${cut.bad.join(' / ')})` : ' ✔ césure propre'}`);
  await t.screenshot({ path: DOC('x12a-arbre.png') });
  console.log('[x13a] re-capture → docs/x12a-arbre.png');

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
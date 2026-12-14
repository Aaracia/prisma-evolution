// Captures X13b (v0.22.1) — « ESQUIVE ET PAUSE », DEUX images en 1024×768 :
// · docs/x13b-esquive.png : LA RUÉE en cours — la traînée des 4 silhouettes
//   rémanentes est VISIBLE le long du chemin, et les losanges de charges sous
//   la coque portent l'information (pleins = prêts · le contour se remplit).
//   La page joue aux VRAIS clics (mouse.click) : le banc garderait le pointeur
//   sous la coque — des ruées de 3 px, sans traînée à montrer. Ici chaque clic
//   frappe un CÔTÉ opposé de la zone : des ruées de 150 px de long.
// · docs/x13b-pause.png : la PAUSE — le 2ᵉ bouton ⏸ vit EN BAS À GAUCHE
//   (sous la zone de vol, cible ≥ 44 px) et le texte rappelle
//   « P · ÉCHAP · CLIC DROIT — reprendre la vague ».
// Même mécanique que les x13a-shot (puppeteer-core + chrome-headless-shell).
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

// Draine les écrans intermédiaires comme un joueur (mêmes clics que x13a).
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

  // ——— 1. L'ESQUIVE : traînée visible + losanges de charges ————————————————
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x13b] ERREUR PAGE :', e.message));
  await p.setViewport({ width: 1024, height: 768 });
  await p.goto('http://localhost:8080/', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await wait(500);
  await p.evaluate(() => window.__jumpTo(10)); // des vagues qui TIRENT (orbes au plan)
  await wait(900);

  // Les charges s'épuisent à force de cliquer : on CHASSE la frame où `eq`
  // vaut 1 avec des charges entamées (`ecq` < 2) — pendant la ruée ET son
  // fondu (0,18 s + 0,32 s), la traînée des 4 silhouettes est dans le plan.
  let shot = null, pr = null;
  for (let i = 0; i < 90 && !shot; i++) {
    pr = await p.evaluate(() => window.__probe());
    if (pr.st !== 'playing') { await drain(p); await wait(120); continue; }
    const x = i % 2 ? 690 : 340; // un CÔTÉ puis l'autre : des ruées LONGUES
    await p.mouse.click(x, 712); // clic gauche = esquive vers ce point
    for (let k = 0; k < 6 && !shot; k++) {
      const q2 = await p.evaluate(() => window.__probe());
      if (q2.eq === 1 && q2.ecq < 2) { shot = await p.screenshot({ path: DOC('x13b-esquive.png') }); pr = q2; }
      else await wait(45);
    }
    if (!shot) await wait(260); // les charges se rechargent entre deux tentatives
  }
  console.log(`[x13b] ESQUIVE — capture ${shot ? '✓ docs/x13b-esquive.png' : '✗ JAMAIS D\'ESQUIVE CAPTURÉE'}`
    + ` (coque en y=${pr?.sy} — la zone de vol est le bas de l'aire · charges restantes ${pr?.ecq})`);

  // ——— 2. LA PAUSE : le ⏸ BAS À GAUCHE, hors du chemin du vaisseau —————————
  const box = await p.evaluate(() => { // la cible ≥ 44 px, posée en bas à gauche
    const b = document.querySelector('#pause-btn2');
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), bottomGap: Math.round(window.innerHeight - r.bottom) };
  });
  await p.evaluate(() => document.querySelector('#pause-btn2').click()); // LE ⏸ gèle le monde
  await wait(350);
  pr = await p.evaluate(() => window.__probe());
  const hint = await p.evaluate(() => document.querySelector('#pause-hint').textContent);
  console.log(`[x13b] PAUSE — état « ${pr?.st} » · ⏸ ${box ? `${box.w}×${box.h} px à ${box.left} px de la gauche` : 'ABSENT'} · « ${hint} »`);
  await p.screenshot({ path: DOC('x13b-pause.png') });
  console.log('[x13b] capture → docs/x13b-pause.png');

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

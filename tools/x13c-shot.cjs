// Captures X13c (v0.22.2) — « DES BOSS QUI SE JOUENT », TROIS images 1024×768 :
// · docs/x13c-rideau.png : MONOLITHE — la signature RIDEAU EN FEU : la rangée
//   d'orbes pleine largeur tombe, son TROU se dérive (l'esquive X13b sert).
// · docs/x13c-croix.png  : CHIMÈRE — la signature CROIX EN FEU : deux
//   faisceaux ANCORÉS se ciseaux (l'X balaie l'aire, les billes suivent).
// · docs/x13c-escorte.png : MATRIARCHA blessée en PHASE 2 (hook __woundBoss) —
//   une ESCORTE ▼ dévale le haut de l'aire EN FORMATION (le dilemme : le chrono
//   du boss D'UN côté, les vies qui touchent le bas DE L'AUTRE).
// Chaque capture CHASSE l'état via la sonde __probe() : `sg` porte
// « <kind>:<tele|fire> », `esc`/`escn` les escortes VIVANTES / LÂCHÉES. Le
// TELE est écrit d'abord, puis ÉCRASÉ par le FIRE de la MÊME signature (le
// fire gagne toujours — la forme qui vit se lit mieux que la promesse).
// RAPPELS (école x11a/x11b) : __jumpTo(w) fait naître la vague w−1 — on saute
// donc à w+1. HORS BANC le vaisseau ne tire qu'en pointer.enfoncé (main.js :
// `firing = Space || pointer.down || BENCH`) — la souris RESTE ENFONCÉE au
// centre pendant toute la prise. Même mécanique que x13b-shot (puppeteer-core).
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

// Draine les écrans intermédiaires comme un joueur (mêmes clics que x13b).
async function drain(q) {
  await q.evaluate(() => {
    document.querySelector('#upgrade-cards .pick-row')?.click();
    document.querySelector('#draft-cards .pick-row')?.click();
    document.querySelector('#door-cards .door-btn')?.click();
    document.querySelector('#module-cards .pick-row')?.click();
  });
}

// Ouvre la page UNE fois : JOUER, saut vers la vague w (→ w+1), puis le clic
// ENFONCÉ au centre du bas — le vaisseau Y RESTE et TIRE (hors banc).
async function open(browser, wave) {
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x13c] ERREUR PAGE :', e.message));
  await p.setViewport({ width: 1024, height: 768 });
  await p.goto('http://localhost:8080/', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await wait(500);
  if (wave > 1) await p.evaluate((w) => window.__jumpTo(w + 1), wave); // __jumpTo(w) → vague w−1
  await p.mouse.move(512, 690); // le vaisseau vole ICI (zone X13b) — et tire
  await p.mouse.down();
  return p;
}

// Chasse LA signature d'un kind : poll `sg` — LE FIRE seul est capturé (la
// prise headless mange la fenêtre courte du tele). `holdMs` retarde la prise
// d'un feu COURT (CROIX dure 1,2 s) : les billes ont le temps de DESSINER les
// faisceaux au large — le balayage se lit. Le tele vu note le repli : si le
// fire n'arrive JAMAIS, sa capture finale sert de secours. En game over, la
// page est REOUVERTE (le boss doit vivre pour la prise).
async function huntSig(browser, wave, kind, file, holdMs = 0) {
  const re = new RegExp(`^${kind}:(fire|tele)$`);
  let p = await open(browser, wave);
  let teleSeen = false;
  for (let i = 0; i < 560; i++) {
    const pr = await p.evaluate(() => window.__probe());
    if (pr.st === 'gameover') { await p.close(); p = await open(browser, wave); continue; }
    if (pr.st !== 'playing') { await drain(p); await wait(120); continue; }
    const m = re.exec(pr.sg ?? '');
    if (m) {
      if (m[1] === 'fire') {
        if (holdMs) await wait(holdMs); // …le balayage SE DESSINE avant la prise
        return { pr, file: true, p: await p.screenshot({ path: DOC(file) }) };
      }
      teleSeen = true; // la prise reste LÉGERE pendant le fire qui vient (30 ms)
    }
    await wait(i % 8 === 0 ? 30 : 45); // les tele ne durent que 0,8 s
  }
  const pr = await p.evaluate(() => window.__probe());
  return { pr, file: teleSeen ? (await p.screenshot({ path: DOC(file) }), 'tele') : false, p };
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--disable-background-timer-throttling'],
  });

  // ——— 1. RIDEAU (MONOLITHE, vague 5) — fire d'abord, tele en repli —————————
  let r = await huntSig(browser, 5, 'rideau', 'x13c-rideau.png');
  console.log(`[x13c] RIDEAU — capture ${r.file === true ? '✓ FIRE' : r.file === 'tele' ? '✓ TELE (repli)' : '✗'} docs/x13c-rideau.png (sg « ${r.pr.sg} »)`);

  // ——— 2. CROIX (CHIMÈRE, vague 15) : page neuve — l'arène du RIDEAU meurt
  // avec elle (pas de hook intermédiaire nécessaire).
  const r2 = await huntSig(browser, 15, 'croix', 'x13c-croix.png', 420); // mi-balayage : l'X se dessine
  console.log(`[x13c] CROIX — capture ${r2.file === true ? '✓ FIRE' : r2.file === 'tele' ? '✓ TELE (repli)' : '✗'} docs/x13c-croix.png (sg « ${r2.pr.sg} »)`);

  // ——— 3. ESCORTE (MATRIARCHA, vague 10) : PHASE 2 imposée (__woundBoss dès
  // que le boss est au plan — le tir maintenu franchit le seuil en un coup),
  // puis on attend l'escouade ▼ DANS l'aire (≥ 4 EN VOL : le détachement se lit).
  let p3 = await open(browser, 10), hit3 = null;
  for (let i = 0; i < 640 && !hit3; i++) {
    const pr = await p3.evaluate(() => window.__probe());
    if (pr.st === 'gameover') { await p3.close(); p3 = await open(browser, 10); continue; }
    if (pr.st !== 'playing') { await drain(p3); await wait(120); continue; }
    if ((pr.sg ?? '') !== '-' && pr.escn === 0) await p3.evaluate(() => window.__woundBoss(0.5)); // PHASE 2
    if (pr.esc >= 4) { hit3 = pr; await p3.screenshot({ path: DOC('x13c-escorte.png') }); }
    else await wait(50);
  }
  console.log(`[x13c] ESCORTE — capture ${hit3 ? '✓' : '✗'} docs/x13c-escorte.png `
    + `(escortes en vol ${hit3?.esc ?? '?'}/${hit3?.escn ?? '?'} — vague ${hit3?.wave ?? '?'}, phase ${hit3?.bn ?? '?'})`);

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
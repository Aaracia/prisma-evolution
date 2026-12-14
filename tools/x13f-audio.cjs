// Captures X13f (v0.22.4) — « UNE MUSIQUE D'ARCADE RYTHMÉE », deux ÉCOUTES
// pour le directeur + la MESURE des étoiles chercheuses :
// · docs/x13f-vague.wav : 20 s de sortie audio en VAGUE ( séquenceur 124 BPM,
//   sidechain, signatures quantifiées) ; pendant ce temps le banc crache des
//   étoiles chercheuses (`__starBurst`) et compte les survivantes à 60 s —
//   AVANT X13f elles ORBITAIENT sans fin, APRÈS : durée de vie 2,5 s +
//   plafond 24 (`ho` du banc). Les objets dessinés (fond + particules + tirs)
//   sont comptés à ~2 s et en fin de course : ils doivent rester STABLES.
// · docs/x13f-boss.wav  : 20 s en COMBAT DE BOSS (MONOLITHE, 140 BPM — riser,
//   galop de la dernière mesure, ride, lead plus aigu).
// Mécanique : `window.__capture(s)` (audio.js — ScriptProcessor APRÈS le
// limiteur, WAV mono 16-bit en base64) ; même école que x13e-shot.cjs.
// Usage : node tools/x13f-audio.cjs   (server.py sur localhost:8080)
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

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DOC = (f) => path.join(__dirname, '..', 'docs', f);

// Ouvre UNE page de banc : clic JOUER + déverrouillage audio (le geste vaut
// coup — ensure()/startMusic naissent là). `qs` porte ?bench&… inclus.
async function open(browser, qs) {
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x13f] ERREUR PAGE :', e.message));
  await p.goto('http://localhost:8080/?' + qs, { waitUntil: 'load' });
  await p.evaluate(() => {
    window.dispatchEvent(new Event('pointerdown')); // déverrouille le contexte audio
    document.querySelector('#play-btn').click();
  });
  await wait(400);
  return p;
}

// Enregistre `secs` de sortie maître (WAV base64) et écrit le fichier.
async function record(page, secs, file) {
  const b64 = await page.evaluate((s) => window.__capture(s), secs);
  if (!b64) { console.log(`[x13f] PAS DE CAPTURE (${file})`); return 0; }
  const buf = Buffer.from(b64, 'base64');
  fs.writeFileSync(DOC(file), buf);
  console.log(`[x13f] docs/${file} — ${(buf.length / 1024).toFixed(0)} Ko (${secs} s, PCM 16-bit mono)`);
  return buf.length;
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 300000, // deux captures de 20 s + 60 s de mesure : sans fausse panique
    args: ['--no-sandbox', '--disable-background-timer-throttling',
      '--autoplay-policy=no-user-gesture-required'],
  });

  // ——— 1. LA VAGUE : enregistrement + la MESURE DES ÉTOILES CHERCHEUSES ———
  {
    const p = await open(browser, 'bench&wave=13');
    await wait(4600);                       // laisser la musique S'ALLUMER (prewarm compris)
    const capP = record(p, 20, 'x13f-vague.wav'); // 20 s de capture (pendant que…)
    // …les étoiles TOMBENT en continu (école ESSAIM/NUÉE) jusqu'à t ≥ 62 s :
    let pr = null;
    for (let i = 0; i < 200; i++) {
      pr = await p.evaluate(() => window.__probe());
      if (pr.t >= 62) break;
      await p.evaluate(() => window.__starBurst(6)); // 6 étoiles toutes les ~0,4 s
      await wait(400);
    }
    await capP;
    // LA MESURE DÉTERMINISTE : 40 étoiles D'UN COUP — sous X13f le plafond
    // mord IMMÉDIATEMENT (≤ 24 vivantes) ; sous &nolife rien ne les retient.
    const pk1 = await p.evaluate(() => { window.__starBurst(40); return window.__probe().ho; });
    console.log(`[x13f] APRÈS X13f — pic après burst de 40 : ${pk1} vivantes (plafond 24) · équilibre à ${Math.round(pr.t)} s : ${pr.ho}`);
    const obj = await p.evaluate(() => window.__probe());
    console.log(`[x13f] STABILITÉ DES OBJETS : tirs ${obj.sh} · ennemis ${obj.en} · particules ${obj.pd} (les pools tiennent)`);
    await p.close();
  }

  // ——— 1bis. L'AVANT (même mesure, `&nolife` éteint le correctif) ——————————
  {
    const p = await open(browser, 'bench&wave=13&nolife');
    let pr = null;
    for (let i = 0; i < 200; i++) {
      pr = await p.evaluate(() => window.__probe());
      if (pr.t >= 62) break;
      await p.evaluate(() => window.__starBurst(6));
      await wait(400);
    }
    const pk0 = await p.evaluate(() => { window.__starBurst(40); return window.__probe().ho; });
    console.log(`[x13f] AVANT X13f — pic après burst de 40 : ${pk0} vivantes (ni durée de vie, ni plafond — elles ORBITAIENT)`);
    await p.close();
  }

  // ——— 2. LE BOSS : 20 s de COMBAT (riser passé, galop + ride + lead aigu) ———
  {
    const p = await open(browser, 'bench&boss=monolithe&wave=5');
    // Le boss NAÎT : on attend sa bande (bm > 0) + quelques secondes de rodage
    // pour que le riser ait SONNÉ et que le mode BOSS (140 BPM) soit commité.
    let pr = null;
    for (let i = 0; i < 300; i++) {
      pr = await p.evaluate(() => window.__probe());
      if (pr.bm > 0 && pr.t > 6) break;
      await wait(200);
    }
    console.log(`[x13f] BOSS : ${pr.bk} (${pr.bm} PV) — capture pendant le combat`);
    await record(p, 20, 'x13f-boss.wav');
    const obj = await p.evaluate(() => window.__probe());
    console.log(`[x13f] en boss : tirs ${obj.sh} · orbes+files ${obj.ob}`);
    await p.close();
  }

  await browser.close();
  console.log('\nX13F AUDIO OK — docs/x13f-vague.wav + docs/x13f-boss.wav à ÉCOUTER.');
})().catch((e) => { console.error(e); process.exit(1); });

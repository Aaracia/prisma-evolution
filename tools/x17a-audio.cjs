// Captures X17 (v0.30.0) — « MUSIQUE ROCK / MÉTAL, ÉPIQUE AUX BOSS » : deux
// ÉCOUTES de 20 s RENDUES HORS LIGNE (OfflineAudioContext dans le banc, via
// window.__renderOff — audio.js) pour le directeur :
// · docs/x17-vague.wav : la piste VAGUES — 140 BPM, mi mineur ; croches
//   palm-mute + accents power chords (les 3 variations tournent), double
//   grosse caisse sur les temps, charleston/ride selon l'intensité.
// · docs/x17-boss.wav  : la piste BOSS — 170 BPM, ré mineur HARMONIQUE ;
//   ouverture par la MONTÉE DE CAISSE CLAIRE, double pédale galopante, lead
//   saturé + nappe chœur/cuivres ; BREAK armé (hp 0.42 : guitare grave +
//   crash 2 mesures) puis la REPRISE plus intense.
// Le rendu est HORS LIGNE : l'état vivant du jeu est restauré — le banc
// vérifie que la musique LIVE continue (musiqueState avant/après).
// Mécanique : même école que x13f-audio.cjs (WAV mono 16-bit en base64).
// Usage : node tools/x17a-audio.cjs   (server.py sur localhost:8080)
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
  p.on('pageerror', (e) => console.log('[x17] ERREUR PAGE :', e.message));
  await p.goto('http://localhost:8080/?' + qs, { waitUntil: 'load' });
  await p.evaluate(() => {
    window.dispatchEvent(new Event('pointerdown')); // déverrouille le contexte audio
    document.querySelector('#play-btn').click();
  });
  await wait(400);
  return p;
}

// Rend l'extrait OFF-LINE (`__renderOff`) et écrit le WAV.
async function render(page, secs, mode, hp, file) {
  const b64 = await page.evaluate((s, m, h) => window.__renderOff(s, m, h), secs, mode, hp);
  if (!b64) { console.log(`[x17] PAS DE RENDU (${file})`); return 0; }
  const buf = Buffer.from(b64, 'base64');
  fs.writeFileSync(DOC(file), buf);
  console.log(`[x17] docs/${file} — ${(buf.length / 1024).toFixed(0)} Ko (${secs} s, PCM 16-bit mono — ${mode}${hp !== undefined ? ` hp=${hp}` : ''})`);
  return buf.length;
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 300000, // deux rendus de 20 s : sans fausse panique
    args: ['--no-sandbox', '--disable-background-timer-throttling',
      '--autoplay-policy=no-user-gesture-required'],
  });

  const p = await open(browser, 'bench&wave=13');
  await wait(2500); // laisser la musique S'ALLUMER (prewarm + premier commit)
  const st0 = await p.evaluate(() => window.__mstate());

  // ——— Les DEUX extraits hors-ligne (le jeu live continue pendant ce temps) —
  await render(p, 20, 'wave', undefined, 'x17-vague.wav');
  await render(p, 20, 'boss', 0.42, 'x17-boss.wav'); // hp ≤ 0,5 → le BREAK sonne

  const st1 = await p.evaluate(() => window.__mstate());
  console.log(`[x17] état AVANT : ${st0.mode} (${st0.bpm} BPM) · APRÈS : ${st1.mode} (${st1.bpm} BPM)` +
    ` — le live a-t-il survécu au hors-ligne ? ${st0.mode === st1.mode && st0.bpm === st1.bpm ? 'OUI' : 'NON ⚠'}`);
  console.log(`[x17] nœuds de musique VIVANTS après les rendus : ${st1.noeuds} (pic ${st1.pic} — le compte doit TENIR)`);
  await p.close();
  await browser.close();
  console.log('\nX17 AUDIO OK — docs/x17-vague.wav + docs/x17-boss.wav à ÉCOUTER.');
})().catch((e) => { console.error(e); process.exit(1); });

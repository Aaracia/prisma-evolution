// Captures X17b (v0.35.0) — « TOUTE LA MUSIQUE PASSE AU ROCK MÉTAL » : CINQ
// ÉCOUTES de 20 s RENDUES HORS LIGNE (OfflineAudioContext dans le banc, via
// window.__renderOff — audio.js) pour le directeur :
// · docs/x17b-vague.wav     : VAGUES — 170 BPM drop D, doubles croches
//   palm-mute + accents power chords (vague 13 → cran 1).
// · docs/x17b-vague-v30.wav : VAGUES 30 — cran maximal (double pédale en
//   doubles croches, ride → crash, lead harmonisé à la tierce).
// · docs/x17b-boss.wav      : BOSS — 190 BPM, montée de caisse claire, BLAST
//   BEAT d'ouverture, galop + nappe guitare + lead ; hp 0.42 : BREAK half-time
//   puis reprise + SOLO À 2 VOIX.
// · docs/x17b-archi.wav     : ARCHITECTE — drop C, 150 BPM très lourd, BREAK +
//   solo, puis ACCÉLÉRATION à 200 BPM (mesure 8 — la dernière phase).
// · docs/x17b-calme.wav     : CALME — 96 BPM, rock lourd et posé : tenues
//   saturées + arpège en son clair + half-time léger.
// Le rendu est HORS LIGNE : l'état vivant du jeu est restauré — le banc
// vérifie que la musique LIVE continue (musicState avant/après).
// PUIS MESURE de chaque WAV : RMS (dBFS), pic, facteur de crête (le métal se
// lit : < 12 dB) et part d'énergie 1-5 kHz (les « dents » du disto).
// Mécanique : même école que x17a-audio.cjs (WAV mono 16-bit en base64).
// Usage : node tools/x17b-audio.cjs   (server.py sur localhost:8080)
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
  p.on('pageerror', (e) => console.log('[x17b] ERREUR PAGE :', e.message));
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
  if (!b64) { console.log(`[x17b] PAS DE RENDU (${file})`); return null; }
  const buf = Buffer.from(b64, 'base64');
  fs.writeFileSync(DOC(file), buf);
  console.log(`[x17b] docs/${file} — ${(buf.length / 1024).toFixed(0)} Ko (${secs} s, PCM 16-bit mono — ${mode}${hp !== undefined ? ` hp=${hp}` : ''})`);
  return buf;
}

// ——— LES MESURES (WAV PCM 16-bit mono → RMS, pic, crête, énergie 1-5 kHz) ———
// Goertzel : la part d'énergie d'une BANDE de fréquences, sans FFT complète.
function goertzelPower(x, rate, f) {
  const w = (2 * Math.PI * f) / rate;
  const cw = Math.cos(w);
  const coeff = 2 * cw;
  let s0 = 0, s1 = 0, s2 = 0;
  for (let i = 0; i < x.length; i++) {
    s0 = x[i] + coeff * s1 - s2;
    s2 = s1; s1 = s0;
  }
  return s1 * s1 + s2 * s2 - coeff * s1 * s2; // |X(f)|² (échelle du Goertzel)
}

function measure(file) {
  const buf = fs.readFileSync(DOC(file));
  const n = (buf.length - 44) / 2; // le banc écrit exactement 44 octets de header
  const x = new Float64Array(n);
  let peak = 0, sum2 = 0;
  for (let i = 0; i < n; i++) {
    const v = buf.readInt16LE(44 + i * 2) / 0x8000;
    x[i] = v;
    const a = Math.abs(v);
    if (a > peak) peak = a;
    sum2 += v * v;
  }
  const rate = buf.readUInt32LE(24);
  const rms = Math.sqrt(sum2 / n);
  const db = (v) => (v > 0 ? 20 * Math.log10(v) : -999);
  // Part d'énergie 1-5 kHz : pas de 50 Hz (81 bins) sur le MÊME signal.
  let band = 0;
  for (let f = 1000; f <= 5000; f += 50) band += goertzelPower(x, rate, f);
  // Énergie totale par Parseval (le Goertzel somme les bins — approximation du
  // CONTINU : on rapporte la bande à la somme DES MÊMES bins sur tout le
  // spectre audible 40 Hz-16 kHz, échantillonnée tous les 50 Hz).
  let all = 0;
  for (let f = 100; f <= 16000; f += 50) all += goertzelPower(x, rate, f);
  return {
    file, secs: n / rate,
    rmsDb: db(rms), peakDb: db(peak),
    crest: db(peak) - db(rms),
    band15: all > 0 ? (100 * band) / all : 0,
  };
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 300000, // cinq rendus de 20 s : sans fausse panique
    args: ['--no-sandbox', '--disable-background-timer-throttling',
      '--autoplay-policy=no-user-gesture-required'],
  });

  const p = await open(browser, 'bench&wave=13');
  await wait(2500); // laisser la musique S'ALLUMER (prewarm + premier commit)
  const st0 = await p.evaluate(() => window.__mstate());

  // ——— Les CINQ extraits hors-ligne (le jeu live continue pendant ce temps) —
  const files = [];
  files.push(await render(p, 20, 'wave', undefined, 'x17b-vague.wav'));
  files.push(await render(p, 20, 'wave30', undefined, 'x17b-vague-v30.wav'));
  files.push(await render(p, 20, 'boss', 0.42, 'x17b-boss.wav'));
  files.push(await render(p, 20, 'archi', 0.42, 'x17b-archi.wav'));
  files.push(await render(p, 20, 'calm', undefined, 'x17b-calme.wav'));

  const st1 = await p.evaluate(() => window.__mstate());
  console.log(`[x17b] état AVANT : ${st0.mode} (${st0.bpm} BPM, ${st0.noeuds} nœuds) · APRÈS : ${st1.mode} (${st1.bpm} BPM, ${st1.noeuds} nœuds)` +
    ` — le live a-t-il survécu au hors-ligne ? ${st0.mode === st1.mode && st0.bpm === st1.bpm ? 'OUI' : 'NON ⚠'}`);
  console.log(`[x17b] pic de nœuds VIVANTS pendant les rendus : ${st1.pic} (le compte doit TENIR)`);
  await p.close();
  await browser.close();

  // ——— LE TABLEAU DES MESURES (WAV déjà écrits — lecture locale) ——————————
  console.log('\n|x17b| RMS (dBFS) | pic (dBFS) | crête (dB) | énergie 1-5 kHz | écrêtage < −0,3 dBFS |');
  console.log('|---|---|---|---|---|---|');
  let clip = 0;
  for (const f of ['x17b-vague.wav', 'x17b-vague-v30.wav', 'x17b-boss.wav', 'x17b-archi.wav', 'x17b-calme.wav']) {
    const m = measure(f);
    const ok = m.peakDb < -0.3;
    if (!ok) clip++;
    console.log(`| ${m.file.replace('x17b-', '').replace('.wav', '')} (${m.secs.toFixed(1)} s) | ${m.rmsDb.toFixed(1)} | ${m.peakDb.toFixed(2)} | ${m.crest.toFixed(1)} | ${m.band15.toFixed(1)} % | ${ok ? 'OUI' : 'NON ⚠'} |`);
  }
  console.log(clip === 0 ? '\nX17B AUDIO OK — aucun écrêtage numérique ; docs/x17b-*.wav à ÉCOUTER.'
    : `\nX17B AUDIO ⚠ — ${clip} excerpt(s) écrêtent (pic ≥ −0,3 dBFS).`);
})().catch((e) => { console.error(e); process.exit(1); });

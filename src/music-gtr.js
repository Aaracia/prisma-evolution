// ——— src/music-gtr.js — X17c : LA MUSIQUE GUITARE (Karplus-Strong) —————————
// Moteur + 6 morceaux PORTÉS TELLS QUELS (mêmes valeurs) depuis sons-claude/
// (rock.js : utilitaires + batterie ; guitar.js : corde/ampli/jeu ; songs2.js :
// les morceaux + les règles de transition ; M1 theme4.js : riff/beatRock +
// TURBO — le thème « plus rock » DES VAGUES) — la version validée par le joueur
// (sons-claude/out/v2-*.wav). Trois adaptations pour le jeu :
// ① makeRig(ctx, out) — le rig se branche sur LE BUS MUSIQUE au lieu de
//    ctx.destination (un rig par morceau ; ≤ 2 vivants le temps d'un fondu) ;
// ② ordonnanceur TEMPS RÉEL (~0,25 s d'avance, minuteur 50 ms, horloge
//    ctx.currentTime) avec les TRANSITIONS validées ;
// ③ pré-calcul des cordes par petits paquets (budget/tick) + éviction du
//    cache (morceau courant + suivant uniquement).

// ——— UTILITAIRES (rock.js, TEL QUELS) ——————————————————————————
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function curve(drive) {
  const n = 2048, c = new Float32Array(n), k = Math.tanh(drive);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(x * drive) / k; }
  return c;
}

const noiseCache = new WeakMap();
function noiseBuf(ctx) {
  let b = noiseCache.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = b.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff) - 1; }
    noiseCache.set(ctx, b);
  }
  return b;
}

function biq(ctx, type, f, q = 0.7, g = 0) {
  const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = g; return b;
}

// X17c : COMPTEUR DE VOIX VIVANTES (diagnostic musicNodes/musicPeak — la
// polyphonie dérive-t-elle ?). Seul ajout aux fonctions de rock.js/guitar.js.
let liveN = 0, peakN = 0;
function trackSrc(src) { liveN++; if (liveN > peakN) peakN = liveN; src.onended = () => { liveN--; }; }

// ——— PW2 (v0.52.1) : LA DÉFERLANTE — COUCHE DE BATTERIE EN PLUS ——————————
// LE SETTER VIT ICI : posé à 1 pendant les 6 s de déferlante (main.js), il
// monte la musique « d'un cran » — une syncope de grosse caisse + deux coupelles
// ouvertes PAR MESURE, par-dessus la batterie déjà en place. La bannière est
// lue AU SCHEDULE : le morceau bascule à la mesure suivante, sans craquement.
let dflDrums = false;
export function setDflDrums(on) { dflDrums = !!on; }
function dflLayer(ctx, R, tb, beat) { // la couche — RIEN n'alloue de neuf
  drum.kick(ctx, R, tb + 3.5 * beat, 0.6);          // une syncope de caisse claire… en caisse basse
  drum.hat(ctx, R, tb + 2.5 * beat, 0.7, true);     // deux coupelles OUVERTES…
  drum.hat(ctx, R, tb + 6.5 * beat, 0.7, true);     // …entre les temps
}

function noiseHit(ctx, dest, t, filt, decay, gain, dur = decay * 6) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf(ctx); trackSrc(src);
  src.playbackRate.value = 0.9 + Math.random() * 0.2;
  let node = src;
  for (const f of filt) { node.connect(f); node = f; }
  const g = ctx.createGain(); node.connect(g); g.connect(dest);
  g.gain.setValueAtTime(gain, t); g.gain.setTargetAtTime(0, t + 0.002, decay);
  src.start(t, Math.random() * 1.5); src.stop(t + dur);
}

// ——— LA BATTERIE (rock.js, TELLE QUELLE + trackSrc) ——————————————
const drum = {
  kick(ctx, B, t, v = 1) {
    const o = ctx.createOscillator(); o.type = 'sine'; trackSrc(o);
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.09);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.7 * v, t); g.gain.setTargetAtTime(0, t + 0.015, 0.07);
    o.connect(g); g.connect(B.drums); o.start(t); o.stop(t + 0.5);
    noiseHit(ctx, B.drums, t, [biq(ctx, 'lowpass', 1800)], 0.004, 0.15 * v, 0.03);
  },
  snare(ctx, B, t, v = 1) {
    const o = ctx.createOscillator(); o.type = 'triangle'; trackSrc(o); o.frequency.setValueAtTime(200, t);
    o.frequency.exponentialRampToValueAtTime(170, t + 0.06);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.38 * v, t); g.gain.setTargetAtTime(0, t + 0.005, 0.045);
    o.connect(g); g.connect(B.drums); o.start(t); o.stop(t + 0.3);
    noiseHit(ctx, B.drums, t, [biq(ctx, 'bandpass', 1900, 0.6), biq(ctx, 'lowpass', 7000)], 0.07, 0.5 * v, 0.45);
  },
  hat(ctx, B, t, v = 1, open = false) {
    noiseHit(ctx, B.drums, t, [biq(ctx, 'highpass', 7200), biq(ctx, 'lowpass', 11000)], open ? 0.12 : 0.025, 0.16 * v, open ? 0.7 : 0.15);
  },
  ride(ctx, B, t, v = 1) {
    noiseHit(ctx, B.drums, t, [biq(ctx, 'bandpass', 5200, 1.2), biq(ctx, 'lowpass', 8500)], 0.16, 0.13 * v, 0.9);
    const o = ctx.createOscillator(); o.type = 'sine'; trackSrc(o); o.frequency.value = 3150;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.025 * v, t); g.gain.setTargetAtTime(0, t, 0.2);
    o.connect(g); g.connect(B.drums); o.start(t); o.stop(t + 1);
  },
  crash(ctx, B, t, v = 1) {
    noiseHit(ctx, B.drums, t, [biq(ctx, 'highpass', 4200), biq(ctx, 'lowpass', 8000)], 0.55, 0.28 * v, 3);
  },
  tom(ctx, B, t, f, v = 1) {
    const o = ctx.createOscillator(); o.type = 'sine'; trackSrc(o);
    o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.6 * v, t); g.gain.setTargetAtTime(0, t + 0.01, 0.12);
    o.connect(g); g.connect(B.drums); o.start(t); o.stop(t + 0.7);
    noiseHit(ctx, B.drums, t, [biq(ctx, 'bandpass', f * 4, 1)], 0.03, 0.08 * v, 0.2);
  },
};

// ——— THÈMES (rock.js, TEL QUELS — lus par les morceaux de songs2.js) ——
const VAGUE = {
  bpm: 140,
  chords: [[40, 28], [48, 36], [43, 31], [50, 38]], // [guitare, basse]
  theme: [
    [[0, .5, 71], [.5, .5, 76], [1, 1, 79], [2, .5, 78], [2.5, .5, 76], [3, 1, 74]],
    [[0, 2, 76], [2, .5, 74], [2.5, .5, 72], [3, 1, 71]],
    [[0, .5, 74], [.5, .5, 79], [1, 1, 79], [2, .5, 81], [2.5, .5, 79], [3, 1, 78]],
    [[0, 2, 78], [2, 1, 76], [3, 1, 74]],
    [[0, .5, 71], [.5, .5, 76], [1, 1, 79], [2, .5, 78], [2.5, .5, 79], [3, 1, 81]],
    [[0, 2, 83], [2, .5, 81], [2.5, .5, 79], [3, 1, 76]],
    [[0, 1, 74], [1, 1, 79], [2, .5, 78], [2.5, .5, 76], [3, 1, 74]],
    [[0, 3, 78], [3, .5, 76], [3.5, .5, 78]],
  ],
};

// BOSS — la mineur, 155 BPM, Am–F–G–E (mi majeur : la tension), galop.
const BOSS = {
  bpm: 155,
  chords: [[45, 33], [41, 29], [43, 31], [40, 28]],
  theme: [
    [[0, .5, 69], [.5, .5, 72], [1, .5, 76], [1.5, .5, 81], [2, .5, 79], [2.5, .5, 76], [3, .5, 72], [3.5, .5, 76]],
    [[0, 1.5, 77], [1.5, .5, 76], [2, .5, 74], [2.5, .5, 72], [3, 1, 74]],
    [[0, .5, 71], [.5, .5, 74], [1, 1, 79], [2, .5, 77], [2.5, .5, 76], [3, 1, 74]],
    [[0, .5, 76], [.5, .5, 80], [1, 1, 83], [2, .5, 81], [2.5, .5, 80], [3, 1, 76]],
    [[0, 1.5, 81], [1.5, .5, 79], [2, 1, 76], [3, 1, 72]],
    [[0, .5, 77], [.5, .5, 81], [1, 1, 84], [2, .5, 81], [2.5, .5, 79], [3, 1, 77]],
    [[0, 1, 79], [1, .5, 74], [1.5, .5, 79], [2, 1, 83], [3, .5, 81], [3.5, .5, 79]],
    [[0, 2, 80], [2, 1, 76], [3, 1, 71]],
  ],
};

// ——— LA CORDE (guitar.js, TELLE QUELLE) + X17c : TRACE DU CACHE ———
function ksBuffer(ctx, midi, o) {
  const sr = ctx.sampleRate, f = mtof(midi);
  const { t60 = 3, S = 0.5, pick = 0.18, hard = 0.6, dur = 3, seed = 1, pickup = 0.12 } = o;
  const len = Math.floor(sr * dur), out = new Float32Array(len);
  const P = sr / f, N = Math.max(2, Math.floor(P - S - 0.1)), frac = P - N - S;
  const C = (1 - frac) / (1 + frac);
  const rho = Math.pow(10, -3 / (f * t60));
  const del = new Float32Array(N);
  let s = seed * 9301 + 49297, lp = 0;
  for (let i = 0; i < N; i++) {
    s = (s * 233280 + 49297 + i) % 2147483647; const r = (s / 2147483647) * 2 - 1;
    lp += hard * (r - lp); del[i] = lp;
  }
  const pk = Math.max(1, Math.round(pick * N)), tmp = del.slice();
  for (let i = 0; i < N; i++) del[i] = tmp[i] - tmp[(i - pk + N) % N];
  let mean = 0; for (let i = 0; i < N; i++) mean += del[i]; mean /= N;
  let mx = 0; for (let i = 0; i < N; i++) { del[i] -= mean; mx = Math.max(mx, Math.abs(del[i])); }
  for (let i = 0; i < N; i++) del[i] /= mx || 1;
  let idx = 0, prev = 0, apX = 0, apY = 0;
  const pu = Math.max(1, Math.round(pickup * P)), hist = new Float32Array(pu + 1);
  for (let n = 0; n < len; n++) {
    const cur = del[idx];
    hist[n % (pu + 1)] = cur;
    out[n] = cur - 0.45 * hist[(n + 1) % (pu + 1)]; // micro chevalet
    const l = rho * ((1 - S) * cur + S * prev); prev = cur;
    const ap = C * l + apX - C * apY; apX = l; apY = ap;
    del[idx] = ap; idx = (idx + 1) % N;
  }
  const b = ctx.createBuffer(1, len, sr); b.copyToChannel(out, 0); return b;
}

// X17c : statistiques du cache (octets, morceau propriétaire des cordes,
// MISS comptés — « aucun calcul de corde pendant une image chargée »).
const ksStats = new WeakMap(); // ctx → { bytes, misses, tags: Map(key → {song, bytes}) }
let tagSong = null;            // morceau qui POSSEDE les MISS courants
function statOf(ctx) { let s = ksStats.get(ctx); if (!s) { s = { bytes: 0, misses: 0, tags: new Map() }; ksStats.set(ctx, s); } return s; }

const ksCache = new WeakMap();
// Q2A : COMPTEUR DE CORDES DEPUIS LE CHARGEMENT (sonde window.__ksMiss(), posée plus bas).
let ksCalc = 0;
// Q2A : sonde « combien de calculs de corde depuis le chargement » — doit STAGNER
// 10 s après le lancement d'un morceau (cache tiède, éviCTION des mêmes clés abolie).
if (typeof window !== 'undefined') window.__ksMiss = () => ksCalc;
function ksGet(ctx, midi, kind, v) {
  let m = ksCache.get(ctx); if (!m) { m = new Map(); ksCache.set(ctx, m); }
  // Q2A : CLÉ QUANTIFIÉE — v ∈ {0,1,2} (seed dérivé = v*7 + midi), dur/t60 FIXES par kind :
  // un morceau ne peut produire qu'un nombre FINI de cordes ; tout recalcul vient de l'ÉVICTION.
  const vk = ((Math.round(v) % 3) + 3) % 3;
  const key = midi + '|' + kind + '|' + vk;
  let b = m.get(key);
  if (!b) {
    const o = {
      open: { t60: 4, S: 0.45, hard: 0.55, dur: 3.2, pick: 0.17 },
      mute: { t60: 0.16, S: 0.62, hard: 0.35, dur: 0.45, pick: 0.2 },
      lead: { t60: 7, S: 0.4, hard: 0.6, dur: 4.5, pick: 0.14 },
      clean: { t60: 5, S: 0.35, hard: 0.7, dur: 4, pick: 0.12, pickup: 0.2 },
      bass: { t60: 1.6, S: 0.55, hard: 0.3, dur: 2.2, pick: 0.22, pickup: 0.15 },
    }[kind];
    b = ksBuffer(ctx, midi, { ...o, seed: vk * 7 + midi });
    m.set(key, b);
    const st = statOf(ctx); st.bytes += b.length * 4; st.misses++; ksCalc++;
    st.tags.set(key, { song: tagSong, bytes: b.length * 4 });
  }
  return b;
}

// ——— L'AMPLI ET LE BAFFLE (guitar.js, TEL QUELS) ————— X17c : makeRig(ctx, OUT)
function asymCurve(drive) {
  const n = 4096, c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = x >= 0 ? Math.tanh(drive * x) / Math.tanh(drive) : Math.tanh(drive * 0.8 * x) / Math.tanh(drive * 0.8);
  }
  return c;
}

function makeRig(ctx, out) { // X17c : `out` = le bus musique du jeu (sinon destination)
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10; comp.knee.value = 12; comp.ratio.value = 2; comp.attack.value = 0.02; comp.release.value = 0.25;
  const master = ctx.createGain(); master.gain.value = 0.5; master.connect(comp); comp.connect(out || ctx.destination);
  // pièce : réponse impulsionnelle stéréo générée (1,3 s, sombre)
  const ir = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.3), ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c); let lp = 0, s = 777 + c * 31;
    for (let i = 0; i < d.length; i++) {
      s = (s * 16807) % 2147483647; const r = (s / 2147483647) * 2 - 1;
      lp += 0.25 * (r - lp); d[i] = lp * Math.exp(-i / (ctx.sampleRate * 0.32));
    }
  }
  const verb = ctx.createConvolver(); verb.buffer = ir;
  const verbIn = ctx.createGain(); const verbOut = ctx.createGain(); verbOut.gain.value = 0.5;
  verbIn.connect(verb); verb.connect(verbOut); verbOut.connect(master);

  function amp({ gain = 8, tight = 110, mid = 2, tone = 3700, level = 0.5, pan = 0, send = 0.1, delay = 0, fb = 0.25 }) {
    const inp = ctx.createGain(); inp.gain.value = gain;
    const hp = biq(ctx, 'highpass', tight, 0.7);
    const pre = biq(ctx, 'lowpass', 2800, 0.6);
    const st1 = ctx.createWaveShaper(); st1.curve = asymCurve(2.2); st1.oversample = '4x';
    const inter = biq(ctx, 'lowpass', 3800, 0.6);
    const midB = biq(ctx, 'peaking', 800, 0.8, mid);
    const g2 = ctx.createGain(); g2.gain.value = 1.4;
    const st2 = ctx.createWaveShaper(); st2.curve = curve(1.4); st2.oversample = '4x';
    // baffle 4×12
    const c1 = biq(ctx, 'highpass', 75, 0.7), c2 = biq(ctx, 'peaking', 150, 0.9, 5), c3 = biq(ctx, 'peaking', 500, 1, -1.5);
    const c4 = biq(ctx, 'peaking', 1900, 1.2, 1.5), c5 = biq(ctx, 'lowpass', tone, 1.0), c6 = biq(ctx, 'lowpass', tone * 1.2, 0.7);
    const outA = ctx.createGain(); outA.gain.value = level * 0.6 * ((globalThis.GMIX || {}).gtr ?? 1);
    const p = ctx.createStereoPanner(); p.pan.value = pan;
    const chain = [inp, hp, pre, st1, inter, midB, g2, st2, c1, c2, c3, c4, c5, c6, outA, p];
    for (let i = 0; i < chain.length - 1; i++) chain[i].connect(chain[i + 1]);
    p.connect(master);
    const sg = ctx.createGain(); sg.gain.value = send; outA.connect(sg); sg.connect(verbIn);
    if (delay) {
      const dl = ctx.createDelay(2); dl.delayTime.value = delay; const f = ctx.createGain(); f.gain.value = fb;
      const dlp = biq(ctx, 'lowpass', 2600); const w = ctx.createGain(); w.gain.value = 0.25;
      outA.connect(dl); dl.connect(dlp); dlp.connect(f); f.connect(dl); dlp.connect(w); w.connect(master);
    }
    return { inp };
  }

  function cleanAmp({ level = 0.6, pan = 0, send = 0.25 }) {
    const inp = ctx.createGain();
    const st = ctx.createWaveShaper(); st.curve = curve(1.1);
    const c1 = biq(ctx, 'highpass', 90), c2 = biq(ctx, 'peaking', 2500, 1, 2), c3 = biq(ctx, 'lowpass', 5500, 0.7);
    const outA = ctx.createGain(); outA.gain.value = level; const p = ctx.createStereoPanner(); p.pan.value = pan;
    const cmp = ctx.createDynamicsCompressor(); cmp.threshold.value = -30; cmp.ratio.value = 4; cmp.attack.value = 0.002; cmp.release.value = 0.15; cmp.knee.value = 6;
    const mk = ctx.createGain(); mk.gain.value = 2.2;
    [inp, st, c1, c2, c3, cmp, mk, outA, p].reduce((a, b) => (a.connect(b), b)); p.connect(master);
    const sg = ctx.createGain(); sg.gain.value = send; outA.connect(sg); sg.connect(verbIn);
    return { inp };
  }

  const bass = ctx.createGain(); bass.gain.value = 1.6;
  const bst = ctx.createWaveShaper(); bst.curve = curve(1.3);
  const blp = biq(ctx, 'lowpass', 750, 0.7), blp2 = biq(ctx, 'lowpass', 1100, 0.6), bhp = biq(ctx, 'highpass', 38), bout = ctx.createGain(); bout.gain.value = 1.3 * ((globalThis.GMIX || {}).bass ?? 1);
  [bass, bst, blp, blp2, bhp, bout].reduce((a, b) => (a.connect(b), b)); bout.connect(master);

  const drums = ctx.createGain(); drums.gain.value = 1.1 * ((globalThis.GMIX || {}).drums ?? 1); drums.connect(master);
  const dsend = ctx.createGain(); dsend.gain.value = 0.12; drums.connect(dsend); dsend.connect(verbIn);
  return { master, amp, cleanAmp, bass, drums };
}

// ——— LE JEU (guitar.js, TEL QU'IL + trackSrc) ————————————————
// Gratte un accord : cordes de la plus grave à la plus aiguë (aller) ou l'inverse (retour).
function strum(ctx, ch, t, dur, notes, { kind = 'open', vel = 1, up = false, spread = 0.009, v = 0 } = {}) {
  const seq = up ? [...notes].reverse() : notes;
  seq.forEach((m, i) => {
    const src = ctx.createBufferSource(); src.buffer = ksGet(ctx, m, kind, (v + i) % 3); trackSrc(src);
    const g = ctx.createGain(); const ts = t + i * spread * (0.8 + 0.4 * ((i * 37 + v) % 5) / 5);
    const a = 0.22 * vel * (up ? 0.85 : 1) * (1 - i * 0.04);
    g.gain.setValueAtTime(a, ts); g.gain.setTargetAtTime(0, t + dur, 0.018);
    src.connect(g); g.connect(ch.inp); src.start(ts); src.stop(t + dur + 0.2);
  });
}

// Note de solo : soutien, vibrato, tiré de corde (bend, en demi-tons), glissé.
function lick(ctx, ch, t, dur, m, { bend = 0, vib = true, vel = 1, kind = 'lead' } = {}) {
  const src = ctx.createBufferSource(); src.buffer = ksGet(ctx, m, kind, 1); trackSrc(src);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.3 * vel, t); g.gain.setTargetAtTime(0, t + dur * 0.97, 0.025);
  const pr = src.playbackRate;
  if (bend) { pr.setValueAtTime(Math.pow(2, -bend / 12), t); pr.setTargetAtTime(1, t + 0.03, 0.05); } else pr.setValueAtTime(1, t);
  if (vib && dur > 0.35) {
    const l = ctx.createOscillator(); trackSrc(l); l.frequency.value = 5.8;
    const d = ctx.createGain(); d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(0, t + 0.2);
    d.gain.linearRampToValueAtTime(0.009, t + Math.min(0.6, dur));
    l.connect(d); d.connect(pr); l.start(t); l.stop(t + dur + 0.1);
  }
  src.connect(g); g.connect(ch.inp); src.start(t); src.stop(t + dur + 0.3);
}

function bassPluck(ctx, R, t, dur, m, vel = 1) {
  const src = ctx.createBufferSource(); src.buffer = ksGet(ctx, m, 'bass', 0); trackSrc(src);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.5 * vel, t); g.gain.setTargetAtTime(0, t + dur * 0.92, 0.02);
  src.connect(g); g.connect(R.bass); src.start(t); src.stop(t + dur + 0.2);
}

const P5 = (r) => [r, r + 7, r + 12];
const SH = { // accords ouverts / barrés (notes MIDI des cordes jouées)
  Em: [40, 47, 52, 55, 59, 64], C: [48, 52, 55, 60, 64], G: [43, 47, 50, 55, 59, 67], D: [50, 57, 62, 66],
  A: [45, 52, 57, 61, 64], E: [40, 47, 52, 56, 59, 64], Bm: [47, 54, 59, 62, 66], Am: [45, 52, 57, 60, 64],
  F: [41, 48, 53, 57, 60, 65], DA: [45, 57, 62, 66],
};

function rockBeat(ctx, R, tb, beat, { kickE = [0, 4, 5], snareE = [2, 6], hats = true, ride = false } = {}) {
  for (let e = 0; e < 8; e++) {
    const te = tb + e * beat / 2;
    if (ride) drum.ride(ctx, R, te, e % 2 ? 0.5 : 0.85); else if (hats) drum.hat(ctx, R, te, e % 2 ? 0.45 : 0.8);
  }
  for (const e of kickE) drum.kick(ctx, R, tb + e * beat / 2);
  for (const e of snareE) drum.snare(ctx, R, tb + e * beat / 2);
  if (dflDrums) dflLayer(ctx, R, tb, beat); // PW2 : la Déferlante monte d'un cran
}

// ——— M1 (v0.43.5) : BRIQUES DU THÈME « PLUS ROCK » (theme4.js, TELLES QUELLES) ———
// Riff de notes : [début en temps, durée en temps, note MIDI, 'M' étouffé | 'O' ouvert | 'P' quinte]
function riff(ctx, A, R, tb, beat, notes, { bass = true, dbl = true } = {}) {
  for (const [s, d, m, k = 'M'] of notes) {
    const t = tb + s * beat, dur = d * beat * 0.95, ch = k === 'P' ? [m, m + 7, m + 12] : [m, m + 7];
    const kind = k === 'M' ? 'mute' : 'open';
    strum(ctx, A.L, t, dur, ch, { kind, vel: k === 'M' ? 0.9 : 1, v: s * 8 });
    if (dbl) strum(ctx, A.R, t + 0.011, dur, ch, { kind, vel: k === 'M' ? 0.9 : 1, v: s * 8 + 1, spread: 0.011 });
    if (bass) bassPluck(ctx, R, t, dur, m - 12, kind === 'mute' ? 0.85 : 1);
  }
}
function beatRock(ctx, R, tb, beat, { kick = [0, 1.5, 2], snare = [1, 3], hat = 'e', crash = false, ride = false } = {}) {
  for (const k of kick) drum.kick(ctx, R, tb + k * beat, 1);
  for (const s of snare) drum.snare(ctx, R, tb + s * beat, 1);
  if (hat === 'e') for (let e = 0; e < 8; e++) (ride ? drum.ride : drum.hat)(ctx, R, tb + e * beat / 2, e % 2 ? 0.45 : 0.75);
  if (hat === 'q') for (let e = 0; e < 4; e++) (ride ? drum.ride : drum.hat)(ctx, R, tb + e * beat, 0.7);
  if (crash) drum.crash(ctx, R, tb, 0.8);
  if (dflDrums) dflLayer(ctx, R, tb, beat); // PW2 : la Déferlante monte d'un cran
}

// ——— LES MORCEAUX (songs2.js, TEL QUELS) ————————————————
const EMIN = [4, 6, 7, 9, 11, 0, 2], AHARM = [9, 11, 0, 2, 4, 5, 8], DMIN = [2, 4, 5, 7, 9, 10, 0];
function third(m, pcs) { // tierce inférieure dans la gamme donnée
  let n = m - 1, k = 0;
  for (;;) { if (pcs.includes(((n % 12) + 12) % 12)) { k++; if (k === 2) return n; } n--; }
}

// Guitares rythmiques doublées gauche/droite + basse ; pat : O ouvert, M étouffé, . silence
function chug(ctx, R, A, tb, beat, chord, pat, bassRoot, nextRoot) {
  for (let e = 0; e < pat.length; e++) {
    const c = pat[e]; if (c === '.') continue;
    const te = tb + e * beat / 2, kind = c === 'M' ? 'mute' : 'open', vel = c === 'M' ? 0.9 : 1;
    strum(ctx, A.L, te, beat / 2 * 0.95, chord, { kind, vel, v: e });
    strum(ctx, A.R, te + 0.011, beat / 2 * 0.95, chord, { kind, vel, v: e + 1, spread: 0.011 });
    // la basse suit, et prépare l'accord suivant sur la dernière croche
    const bn = e === 7 && nextRoot != null && nextRoot !== bassRoot ? nextRoot + (nextRoot > bassRoot ? -1 : 1) : bassRoot;
    bassPluck(ctx, R, te, beat / 2, bn, kind === 'mute' ? 0.8 : 1);
  }
}
function ring(ctx, A, t, dur, shape, v = 0) {
  strum(ctx, A.L, t, dur, shape, { v }); strum(ctx, A.R, t + 0.013, dur, shape, { v: v + 1, spread: 0.012 });
}
function strumBar(ctx, A, tb, beat, shape) { // aller-retour en croches, accents sur les temps
  for (let e = 0; e < 8; e++) {
    const up = e % 2 === 1, vel = up ? 0.55 : (e % 4 === 0 ? 1 : 0.8);
    strum(ctx, A.L, tb + e * beat / 2, beat / 2 * 0.98, shape, { up, vel, v: e });
    strum(ctx, A.R, tb + e * beat / 2 + 0.012, beat / 2 * 0.98, shape, { up, vel, v: e + 2, spread: 0.011 });
  }
}
function melody(ctx, ch, tb, beat, notes, o = {}) {
  for (const [s, d, m, bend] of notes) {
    lick(ctx, ch, tb + s * beat, d * beat, m, { bend: bend ?? (d >= 2 ? 1 : 0), vel: o.vel ?? 1, kind: o.kind });
    if (o.harm) lick(ctx, o.harmCh || ch, tb + s * beat + 0.006, d * beat, third(m, o.harm), { bend: bend ?? (d >= 2 ? 1 : 0), vel: 0.8, kind: o.kind });
    if (o.oct) lick(ctx, ch, tb + s * beat + 0.004, d * beat, m - 12, { vel: 0.75, kind: o.kind });
  }
}
function fill(ctx, R, tb, beat, v = 0.85) { // roulement de toms sur les temps 3-4
  [190, 190, 160, 160, 130, 130, 100, 100].forEach((f, k) => drum.tom(ctx, R, tb + 2 * beat + k * beat / 4, f, v * (0.8 + k * 0.03)));
  drum.snare(ctx, R, tb + 3.75 * beat, 0.7);
}

// ——— MU2 (v0.50.2) : BRIQUES DE theme5.js / theme3.js (TELLES QUELLES) ———
// synthBus + choir : sons-claude/theme3.js · PC/taiko/stab/chug16 : theme5.js.
function synthBus(ctx, R, { level = 0.5, send = 0.2, pump = false } = {}) {
  const inp = ctx.createGain(); const out = ctx.createGain(); out.gain.value = level;
  const duck = ctx.createGain(); duck.gain.value = 1;
  inp.connect(duck); duck.connect(out); out.connect(R.master);
  if (send) { const s = ctx.createGain(); s.gain.value = send; out.connect(s); s.connect(R.verbIn || R.master); }
  return { inp, duck, pump };
}
function choir(ctx, S, t, dur, notes, vel = 0.5) { // nappe « aah » : deux formants sur des scies
  for (const m of notes) {
    const g = ctx.createGain(); const f1 = biq(ctx, 'bandpass', 700, 3), f2 = biq(ctx, 'bandpass', 1150, 4);
    const mix = ctx.createGain(); g.connect(f1); g.connect(f2); f1.connect(mix); f2.connect(mix); mix.connect(S.inp);
    const pk = 0.32 * vel / notes.length * 2;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + dur * 0.35); g.gain.setTargetAtTime(0, t + dur * 0.85, 0.3);
    for (const d of [-14, -3, 9]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = d; o.connect(g); o.start(t); o.stop(t + dur + 1.5); }
  }
}
const PC = (r) => [r, r + 7, r + 12];          // power chord
function taiko(ctx, R, t, v = 1) { drum.tom(ctx, R, t, 75, v); drum.tom(ctx, R, t + 0.004, 110, v * 0.6); drum.kick(ctx, R, t, v * 0.9); }
function stab(ctx, A, R, t, dur, ch, v = 0) { strum(ctx, A.L, t, dur, ch, { v }); strum(ctx, A.R, t + 0.012, dur, ch, { v: v + 1, spread: 0.012 }); bassPluck(ctx, R, t, dur, ch[0] - 12, 1); }
function chug16(ctx, A, R, tb, beat, root, pat) { // pat : 16 car. (un pat COURT se tait) — x étouffé, O ouvert, . silence
  for (let i = 0; i < 16; i++) {
    const c = pat[i]; if (c == null || c === '.') continue; // undefined ≠ '.' : sans ce garde un pat court déclenche des accords OUVERTS fantômes
    const t = tb + i * beat / 4, kind = c === 'x' ? 'mute' : 'open', ch = [root, root + 7];
    strum(ctx, A.L, t, beat / 4 * 0.95, ch, { kind, vel: c === 'x' ? 0.85 : 1, v: i });
    strum(ctx, A.R, t + 0.01, beat / 4 * 0.95, ch, { kind, vel: c === 'x' ? 0.85 : 1, v: i + 1, spread: 0.01 });
    if (i % 2 === 0) bassPluck(ctx, R, t, beat / 2, root - 12, kind === 'mute' ? 0.8 : 1);
  }
}

const SONGS2 = {
  // ——— 1. HÉROÏQUE (amélioré) : mi mineur, 140 BPM — intro, couplet-thème, pont à deux guitares.
  heroique: {
    bpm: 140, bars: 14,
    setup: (ctx, R, beat) => ({
      L: R.amp({ gain: 3, pan: -0.8, level: 0.6 }), R: R.amp({ gain: 3, pan: 0.8, level: 0.6, tone: 3500 }),
      LD: R.amp({ gain: 5, mid: 4, tone: 4000, level: 0.55, pan: -0.1, send: 0.22, delay: beat * 0.75 }),
      LD2: R.amp({ gain: 5, mid: 4, tone: 3800, level: 0.45, pan: 0.25, send: 0.22 }),
    }),
    bar(ctx, R, A, b, tb, beat, o) {
      const roots = [40, 48, 43, 50], shapes = [SH.Em, SH.C, SH.G, SH.D];
      if (b < 2) {
        // intro en rythme pointé (1, 2-et, 4) : l'accord ne s'éteint jamais
        [[0, 1.5], [1.5, 1.5], [3, 1]].forEach(([s, d], i) => {
          ring(ctx, A, tb + s * beat, d * beat * 0.97, shapes[b], i * 2);
          bassPluck(ctx, R, tb + s * beat, d * beat * 0.95, roots[b] - 12);
          drum.kick(ctx, R, tb + s * beat, i ? 0.8 : 1);
        });
        drum.crash(ctx, R, tb, b ? 0.6 : 1);
        for (let e = 0; e < 8; e++) drum.hat(ctx, R, tb + e * beat / 2, e % 2 ? 0.35 : 0.6);
        if (b === 1) fill(ctx, R, tb, beat);
        return;
      }
      if (b < 10) {
        const c = (b - 2) % 4;
        chug(ctx, R, A, tb, beat, P5(roots[c]), 'OMMOMMOO', roots[c] - 12, roots[(c + 1) % 4] - 12);
        rockBeat(ctx, R, tb, beat, { kickE: [0, 3, 4] });
        if ((b - 2) % 4 === 0) drum.crash(ctx, R, tb);
        if (b === 5) { drum.snare(ctx, R, tb + 3.5 * beat, 0.6); drum.snare(ctx, R, tb + 3.75 * beat, 0.75); }
        if (b === 9 || o.fillOut) fill(ctx, R, tb, beat);
        melody(ctx, A.LD, tb, beat, VAGUE.theme[b - 2]);
        return;
      }
      // PONT : C – D – Bm – Em, accords grattés, mélodie qui monte à deux guitares (tierces)
      const k = b - 10, bs = [SH.C, SH.D, SH.Bm, SH.Em][k], br = [36, 38, 35, 28][k];
      strumBar(ctx, A, tb, beat, bs);
      for (let e = 0; e < 8; e++) bassPluck(ctx, R, tb + e * beat / 2, beat / 2, br, e % 2 ? 0.75 : 1);
      rockBeat(ctx, R, tb, beat, { kickE: [0, 4, 5], ride: true });
      if (k === 0) drum.crash(ctx, R, tb);
      if (k === 3 || o.fillOut) fill(ctx, R, tb, beat);
      const PONT = [[[0, 1, 79], [1, 1, 81], [2, 2, 83]], [[0, 1, 81], [1, 1, 83], [2, 2, 86]], [[0, 1.5, 83], [1.5, .5, 81], [2, 2, 78]], [[0, 3, 79, 2], [3, .5, 78], [3.5, .5, 76]]];
      melody(ctx, A.LD, tb, beat, PONT[k], { harm: EMIN, harmCh: A.LD2 });
    },
  },

  // ——— 2. BOSS (amélioré) : la mineur, 155 BPM — frappes d'entrée, galop + thème, cassure, thème à deux voix.
  boss: {
    bpm: 155, bars: 15,
    setup: (ctx, R, beat) => ({
      L: R.amp({ gain: 4, pan: -0.85, level: 0.58 }), R: R.amp({ gain: 4, pan: 0.85, level: 0.58, tone: 3500 }),
      LD: R.amp({ gain: 6, mid: 4, tone: 4100, level: 0.52, pan: -0.15, send: 0.2, delay: beat * 0.75 }),
      LD2: R.amp({ gain: 6, mid: 4, tone: 3900, level: 0.42, pan: 0.25, send: 0.2 }),
    }),
    bar(ctx, R, A, b, tb, beat, o) {
      const roots = [45, 41, 43, 40];
      if (b === 0) {
        [45, 45, 43, 40].forEach((r, k) => {
          ring(ctx, A, tb + k * beat, beat * 0.6, P5(r), k);
          bassPluck(ctx, R, tb + k * beat, beat * 0.6, r - 12); drum.kick(ctx, R, tb + k * beat); drum.crash(ctx, R, tb + k * beat, 0.4);
        });
        for (let k = 0; k < 4; k++) drum.snare(ctx, R, tb + 3 * beat + k * beat / 4, 0.45 + k * 0.15);
        return;
      }
      if (b === 9 || b === 10) { // CASSURE à mi-temps : accords qui sonnent, le lead chante
        if (b === 9) { ring(ctx, A, tb, beat * 2, SH.F, 0); ring(ctx, A, tb + 2 * beat, beat * 2, SH.G, 2); bassPluck(ctx, R, tb, beat * 2, 29); bassPluck(ctx, R, tb + 2 * beat, beat * 2, 31); drum.crash(ctx, R, tb); }
        else { ring(ctx, A, tb, beat * 4, SH.E, 1); bassPluck(ctx, R, tb, beat * 4, 28); }
        drum.kick(ctx, R, tb); drum.snare(ctx, R, tb + 2 * beat, 0.9);
        for (let q = 0; q < 4; q++) drum.ride(ctx, R, tb + q * beat, 0.7);
        if (b === 10) fill(ctx, R, tb, beat, 0.95);
        melody(ctx, A.LD, tb, beat, b === 9 ? [[0, 2, 84, 2], [2, 2, 86, 2]] : [[0, 3, 83, 1], [3, 1, 80]]);
        return;
      }
      const c = (b - 1) % 4;
      for (let q = 0; q < 4; q++) {
        const tq = tb + q * beat;
        for (const [s, d] of [[0, .5], [.5, .25], [.75, .25]]) {
          const open = s === 0 && q % 2 === 0, kind = open ? 'open' : 'mute';
          strum(ctx, A.L, tq + s * beat, d * beat * 0.95, P5(roots[c]), { kind, v: q + s * 4, spread: 0.005 });
          strum(ctx, A.R, tq + s * beat + 0.008, d * beat * 0.95, P5(roots[c]), { kind, v: q + 1, spread: 0.005 });
          bassPluck(ctx, R, tq + s * beat, d * beat, roots[c] - 12, open ? 1 : 0.8);
        }
        drum.kick(ctx, R, tq); if (q % 2 === 0) drum.kick(ctx, R, tq + beat * 0.75, 0.65);
        if (q % 2) drum.snare(ctx, R, tq);
        drum.ride(ctx, R, tq, 0.8); drum.ride(ctx, R, tq + beat / 2, 0.45);
      }
      if (c === 0) drum.crash(ctx, R, tb);
      if (b === 8 || b === 14 || o.fillOut) fill(ctx, R, tb, beat);
      if (b <= 8) melody(ctx, A.LD, tb, beat, BOSS.theme[b - 1]);
      else melody(ctx, A.LD, tb, beat, BOSS.theme[4 + (b - 11)], { harm: AHARM, harmCh: A.LD2 });
    },
  },

  // ——— 3. HÉROÏQUE II : ré mineur, 146 BPM — même famille, autre couleur (pour un autre secteur).
  heroique2: {
    bpm: 146, bars: 12,
    setup: (ctx, R, beat) => ({
      L: R.amp({ gain: 3, pan: -0.8, level: 0.6, mid: 3 }), R: R.amp({ gain: 3, pan: 0.8, level: 0.6, tone: 3500, mid: 3 }),
      LD: R.amp({ gain: 5, mid: 4, tone: 4000, level: 0.55, pan: -0.1, send: 0.22, delay: beat * 0.5, fb: 0.3 }),
      LD2: R.amp({ gain: 5, mid: 4, tone: 3800, level: 0.45, pan: 0.25, send: 0.22 }),
    }),
    bar(ctx, R, A, b, tb, beat, o) {
      const roots = [50, 46, 41, 48];
      const DM = [50, 57, 62, 65], BB = [46, 53, 58, 62, 65];
      const TH = [
        [[0, .5, 69], [.5, .5, 74], [1, 1, 77], [2, 1, 76], [3, 1, 74]], [[0, 2, 77], [2, .5, 79], [2.5, .5, 77], [3, 1, 74]],
        [[0, 1, 72], [1, 1, 77], [2, 1, 81], [3, 1, 79]], [[0, 3, 76], [3, 1, 79]],
        [[0, .5, 74], [.5, .5, 77], [1, 1, 81], [2, 1, 82], [3, 1, 81]], [[0, 2, 82], [2, .5, 79], [3, 1, 77]],
        [[0, 1, 77], [1, .5, 81], [2, 1, 79], [3, 1, 77]], [[0, 4, 76, 2]],
      ];
      if (b < 2) {
        ring(ctx, A, tb, beat * 4 * 0.97, b ? BB : DM);
        // X29 : la convention basse est root−12 partout (38 = 50−12) — le
        // « −12+12 » se neutralisait et 46 (b=1) restait une octave TROP HAUTE.
        bassPluck(ctx, R, tb, beat * 3.8, b ? 34 : 38); // 34 = 46−12, déjà seedé
        drum.kick(ctx, R, tb); drum.crash(ctx, R, tb, b ? 0.6 : 1);
        for (let e = 0; e < 8; e++) drum.hat(ctx, R, tb + e * beat / 2, e % 2 ? 0.35 : 0.6);
        if (b === 1) fill(ctx, R, tb, beat);
        return;
      }
      const c = (b - 2) % 4;
      chug(ctx, R, A, tb, beat, P5(roots[c]), 'OMOMMOMO', roots[c] - 12, roots[(c + 1) % 4] - 12);
      rockBeat(ctx, R, tb, beat, { kickE: [0, 3, 5], ride: b >= 6 });
      if (c === 0) drum.crash(ctx, R, tb);
      if (b === 5 || b === 11 || o.fillOut) fill(ctx, R, tb, beat);
      if (b < 10) melody(ctx, A.LD, tb, beat, TH[b - 2], b >= 6 ? { harm: DMIN, harmCh: A.LD2 } : {});
      else melody(ctx, A.LD, tb, beat, TH[b - 6], { harm: DMIN, harmCh: A.LD2 });
    },
  },

  // ——— 3b. TURBO (M1) : hard rock, mi mineur, 150 BPM — REMPLACE HÉROÏQUE et
  // HÉROÏQUE2 comme MUSIQUE DES VAGUES (theme4.js SONGS4.turbo, TEL QUEL ; les
  // gains d'ampli 4/4/5/5 sont ceux du fichier source = MÊME VOLUME PERÇU que
  // l'ancien héroïque). Heroique/heroique2 restent dans la table pour les rendus.
  // Intro riff seul → couplet galop (Em) → pré-refrain C–D → refrain à deux guitares.
  turbo: {
    bpm: 150, bars: 16,
    setup: (ctx, R, beat) => ({
      L: R.amp({ gain: 4, pan: -0.85, level: 0.55, tight: 130 }), R: R.amp({ gain: 4, pan: 0.85, level: 0.55, tone: 3400, tight: 130 }),
      LD: R.amp({ gain: 5, mid: 4, tone: 4000, level: 0.5, pan: -0.15, send: 0.22, delay: beat * 0.75 }),
      LD2: R.amp({ gain: 5, mid: 4, tone: 3800, level: 0.42, pan: 0.2, send: 0.22 }),
    }),
    bar(ctx, R, A, b, tb, beat, o = {}) { // MU2 : o.sansLead — VARIANTE B (un tour sur deux) : lead coupé, batterie au RIDE
      // galop : croche + 2 doubles (1-e-et), riff qui descend en fin de mesure
      const GALOP = (r, end) => [[0, .5, r], [.5, .25, r], [.75, .25, r], [1, .5, r], [1.5, .25, r], [1.75, .25, r], [2, .5, r], [2.5, .25, r], [2.75, .25, r], ...end];
      if (b < 2) { // intro : le riff seul, puis la batterie entre
        riff(ctx, A, R, tb, beat, GALOP(40, [[3, .5, 43, 'O'], [3.5, .5, 42, 'O']]), { dbl: b > 0, bass: b > 0 });
        if (b === 1) { beatRock(ctx, R, tb, beat, { kick: [0, .5, .75, 2, 2.5, 2.75], hat: 'q' }); fill(ctx, R, tb, beat, 0.8); }
        return;
      }
      if (b < 8) { // couplet
        const end = b % 2 ? [[3, .5, 47, 'O'], [3.5, .5, 45, 'O']] : [[3, .5, 43, 'O'], [3.5, .5, 42, 'O']];
        riff(ctx, A, R, tb, beat, GALOP(40, end));
        beatRock(ctx, R, tb, beat, { kick: [0, .5, .75, 2, 2.5, 2.75], crash: b === 2, ride: !!o.sansLead }); // MU2 : variante B → RIDE
        if (b >= 4 && !o.sansLead) { // la lead répond au riff — MU2 : variante B LA COUPE
          const ANS = [[[3, .5, 76], [3.5, .5, 79]], [[0, 2, 81, 1], [3, 1, 79]], [[3, .5, 76], [3.5, .5, 74]], [[0, 3, 76, 1]]];
          for (const [s, d, m, bend] of ANS[b - 4]) lick(ctx, A.LD, tb + s * beat, d * beat, m, { bend: bend ?? 0 });
        }
        if (b === 7) fill(ctx, R, tb, beat);
        return;
      }
      if (b < 10) { // pré-refrain : C puis D en croches ouvertes, montée de caisse claire
        const r = b === 8 ? 48 : 50;
        for (let e = 0; e < 8; e++) riff(ctx, A, R, tb, beat, [[e / 2, .5, r - 12, e % 2 ? 'M' : 'P']]);
        drum.kick(ctx, R, tb); drum.crash(ctx, R, tb, 0.6);
        for (let s = 0; s < 8; s++) drum.snare(ctx, R, tb + s * beat / 2, 0.45 + s * 0.07 + (b - 8) * 0.1);
        return;
      }
      // REFRAIN : accords ouverts qui sonnent + mélodie à deux guitares en tierces
      const k = (b - 10) % 4, roots = [40, 48, 43, 50], shapes = [SH.Em, SH.C, SH.G, SH.D];
      [[0, 1.5], [1.5, 1], [2.5, 1.5]].forEach(([s, d], i) => ring(ctx, A, tb + s * beat, d * beat * 0.96, shapes[k], i));
      for (let e = 0; e < 8; e++) bassPluck(ctx, R, tb + e * beat / 2, beat / 2, roots[k] - 12, e % 2 ? 0.8 : 1);
      beatRock(ctx, R, tb, beat, { kick: [0, 1.5, 2.5], crash: k === 0, ride: true });
      const REF = [[[0, 1.5, 79], [1.5, .5, 78], [2, 2, 76, 1]], [[0, 1, 76], [1, 1, 79], [2, 2, 84, 1]],
        [[0, 1.5, 83], [1.5, .5, 81], [2, 2, 79, 1]], [[0, 1, 78], [1, 1, 79], [2, 2, 81, 2]]];
      if (!o.sansLead) melody(ctx, A.LD, tb, beat, REF[k], { harm: EMIN, harmCh: A.LD2 }); // MU2 : variante B COUPE le refrain chanté
      if (b === 15) fill(ctx, R, tb, beat);
    },
  },

  // ——— 4. CALME GUITARE : mi mineur, 92 BPM — guitare claire en arpèges, le thème héroïque au ralenti.
  calme: {
    bpm: 92, bars: 9,
    setup: (ctx, R) => ({ C1: R.cleanAmp({ pan: -0.35, level: 1.0 }), C2: R.cleanAmp({ pan: 0.35, level: 0.7 }), CL: R.cleanAmp({ pan: 0.05, level: 1.1, send: 0.35 }) }),
    bar(ctx, R, A, b, tb, beat) {
      const shapes = [SH.Em, SH.C, SH.G, SH.D], roots = [28, 36, 31, 38];
      if (b === 8) {
        strum(ctx, A.C1, tb, 3.5, SH.Em, { kind: 'clean', spread: 0.05, vel: 0.9 });
        bassPluck(ctx, R, tb, 3, 28, 0.6); drum.crash(ctx, R, tb, 0.3);
        return;
      }
      const sh = shapes[b % 4], order = [0, 2, 3, 4, 5, 4, 3, 2];
      order.forEach((i, e) => {
        const m = sh[Math.min(i, sh.length - 1)];
        strum(ctx, A.C1, tb + e * beat / 2, beat * 1.6, [m], { kind: 'clean', vel: e === 0 ? 1 : 0.75, v: e });
        strum(ctx, A.C2, tb + e * beat / 2 + 0.014, beat * 1.6, [m + 12 * (e % 2)], { kind: 'clean', vel: 0.4, v: e + 1 });
      });
      bassPluck(ctx, R, tb, beat * 2, roots[b % 4], 0.6); bassPluck(ctx, R, tb + 2.5 * beat, beat * 1.4, roots[b % 4], 0.45);
      if (b >= 2) {
        drum.kick(ctx, R, tb, 0.3); drum.kick(ctx, R, tb + 2.5 * beat, 0.22); drum.snare(ctx, R, tb + 2 * beat, 0.22);
        for (let q = 0; q < 4; q++) drum.hat(ctx, R, tb + q * beat, 0.3);
      }
      if (b >= 4) melody(ctx, A.CL, tb, beat, VAGUE.theme[b - 4].map(([s, d, m]) => [s, d, m - 12, 0]), { kind: 'clean', vel: 0.8 });
    },
  },

  // ——— 5. BOSS FINAL (Architecte) : mi phrygien, 128 BPM — riff lourd et menaçant, sans brutalité.
  final: {
    bpm: 128, bars: 12,
    setup: (ctx, R, beat) => ({
      L: R.amp({ gain: 5, pan: -0.85, level: 0.6, tight: 130 }), R: R.amp({ gain: 5, pan: 0.85, level: 0.6, tight: 130, tone: 3400 }),
      LD: R.amp({ gain: 6, mid: 4, tone: 4000, level: 0.55, send: 0.3, delay: beat * 0.75, fb: 0.3 }),
      CH: synthBus(ctx, R, { level: 0.5, send: 0.6 }), // MU2 : le chœur de l'Architecte
    }),
    bar(ctx, R, A, b, tb, beat, o) {
      const E5 = [40, 47, 52], G5 = [43, 50, 55], BB5 = [46, 53, 58], A5 = [45, 52, 57], F5 = [41, 48, 53];
      const riff = b % 2 === 0
        ? [[0, .5, E5, 'O'], [.5, .5, E5, 'M'], [1, .5, E5, 'M'], [1.5, .5, G5, 'O'], [2, .5, E5, 'M'], [2.5, .5, E5, 'M'], [3, .5, BB5, 'O'], [3.5, .5, A5, 'O']]
        : [[0, .5, E5, 'O'], [.5, .5, E5, 'M'], [1, .5, E5, 'M'], [1.5, .5, G5, 'O'], [2, .5, E5, 'M'], [2.5, .5, E5, 'M'], [3, 1, F5, 'O']];
      riff.forEach(([s, d, ch, k], i) => {
        const kind = k === 'M' ? 'mute' : 'open';
        strum(ctx, A.L, tb + s * beat, d * beat * 0.95, ch, { kind, v: i }); strum(ctx, A.R, tb + s * beat + 0.01, d * beat * 0.95, ch, { kind, v: i + 1 });
        bassPluck(ctx, R, tb + s * beat, d * beat, ch[0] - 12, kind === 'mute' ? 0.8 : 1);
      });
      if (b >= 2) {
        drum.kick(ctx, R, tb); drum.kick(ctx, R, tb + 1.5 * beat, 0.8); drum.snare(ctx, R, tb + 2 * beat);
        drum.kick(ctx, R, tb + 3 * beat, 0.8); drum.kick(ctx, R, tb + 3.5 * beat, 0.7);
        for (let q = 0; q < 8; q++) drum.ride(ctx, R, tb + q * beat / 2, q % 2 ? 0.45 : 0.75);
        if (b % 4 === 0) drum.crash(ctx, R, tb);
        if (b === 7 || b === 11 || o.fillOut) fill(ctx, R, tb, beat);
      } else if (b === 1) drum.snare(ctx, R, tb + 3.5 * beat, 0.6);
      const LD = [[[0, 2, 76, 1], [2, 2, 77]], [[0, 3, 79], [3, 1, 77]], [[0, 2, 76], [2, 1, 74], [3, 1, 77]], [[0, 4, 76, 1]]];
      if (b >= 2) choir(ctx, A.CH, tb, 4 * beat, b % 2 ? [53, 57, 60] : [52, 55, 59], 0.45); // MU2 : chœur dès la mesure 2 — paires [52,55,59] · impaires [53,57,60], vel 0.45
      if (b >= 4) melody(ctx, A.LD, tb, beat, LD[(b - 4) % 4], b >= 8 ? { oct: true } : {});
    },
  },

  // ——— MU2 (v0.50.2) : LES 5 MORCEAUX DE theme5.js — TELLS QUELS COMPOSÉS.
  // VAGUES qui TOURNENT par secteur : nitro (A m, 152 BPM) · acier (ré drop, 136 BPM).
  // BOSS ÉPIQUES par étage : titan (étage 1) · abysse (étage 2) · soleil (étage 3).
  // Dans nitro/acier : o.sansLead (variante B, un tour sur deux) COUPE le lead et
  // passe la batterie au RIDE — steel n'a aucun appel de lead (rien à couper).

  // ——— NITRO : la mineur, 152 BPM. Intro (2) · couplet galop (6) · montée (2) · refrain accords (4) · relance (2).
  nitro: {
    bpm: 152, bars: 16,
    setup: (ctx, R, beat) => ({
      L: R.amp({ gain: 4, pan: -0.85, level: 0.55, tight: 130 }), R: R.amp({ gain: 4, pan: 0.85, level: 0.55, tone: 3300, tight: 130 }),
      LD: R.amp({ gain: 5, mid: 4, tone: 3900, level: 0.4, pan: 0.1, send: 0.3, delay: beat * 0.75 }),
    }),
    bar(ctx, R, A, b, tb, beat, o = {}) { // MU2 : o.sansLead — variante B
      const A2 = 45, C3 = 48, D3 = 50, E3 = 52, F2 = 41, G2 = 43;
      if (b < 2) { chug16(ctx, A, R, tb, beat, A2, b ? 'xxxxxxxxxxxxO.O.' : 'x.x.x.x.x.x.O...'); if (b) { beatRock(ctx, R, tb, beat, { kick: [0, 2], snare: [], hat: 'q' }); fill(ctx, R, tb, beat, 0.7); } return; }
      if (b < 8) {
        const roots = [A2, A2, C3, D3, A2, A2]; const r = roots[b - 2];
        chug16(ctx, A, R, tb, beat, r, 'xxOxxxOxxxOxx.O.');
        beatRock(ctx, R, tb, beat, { kick: [0, .75, 2, 2.75], crash: b === 2, ride: !!o.sansLead }); // MU2 : variante B → RIDE
        if (b === 5) stab(ctx, A, R, tb + 3.5 * beat, beat * 0.5, PC(E3 - 12), 3);
        if (b === 7) fill(ctx, R, tb, beat);
        return;
      }
      if (b < 10) { // montée : croches ouvertes F puis G, caisse claire qui accélère
        const r = b === 8 ? F2 : G2;
        for (let e = 0; e < 8; e++) stab(ctx, A, R, tb + e * beat / 2, beat / 2 * 0.9, PC(r), e);
        drum.kick(ctx, R, tb); for (let s = 0; s < (b === 9 ? 16 : 8); s++) drum.snare(ctx, R, tb + s * beat / (b === 9 ? 4 : 2), 0.35 + s * 0.04);
        return;
      }
      if (b < 14) { // refrain : accords qui sonnent, AUCUNE lead (la tête respire)
        const k = b - 10, shapes = [SH.Am, SH.F, SH.C, SH.G], roots = [45, 41, 48, 43];
        [[0, 1.5], [1.5, 1], [2.5, 1.5]].forEach(([s, d], i) => ring(ctx, A, tb + s * beat, d * beat * 0.96, shapes[k], i));
        for (let e = 0; e < 8; e++) bassPluck(ctx, R, tb + e * beat / 2, beat / 2, roots[k] - 12, e % 2 ? 0.75 : 1);
        beatRock(ctx, R, tb, beat, { kick: [0, 1.5, 2.5], crash: k === 0, ride: true });
        if (k === 3 && !o.sansLead) melody(ctx, A.LD, tb, beat, [[2, 2, 76, 1]], { vel: 0.7 }); // MU2 : variante B coupe l'appel — sinon : un seul appel, pas un refrain chanté
        return;
      }
      chug16(ctx, A, R, tb, beat, A2, b === 14 ? 'xxxxOxxxxxxxOxOx' : 'xxxxxxxxO.O.O.O.');
      beatRock(ctx, R, tb, beat, { kick: [0, .5, 2, 2.5] });
      if (b === 15) fill(ctx, R, tb, beat);
    },
  },

  // ——— ACIER : ré drop, 136 BPM. Riff groovy (8) · demi-temps lourd (4) · retour (4). Nappe très discrète.
  acier: {
    bpm: 136, bars: 16,
    setup: (ctx, R, beat) => ({
      L: R.amp({ gain: 4, pan: -0.85, level: 0.58, tight: 120 }), R: R.amp({ gain: 4, pan: 0.85, level: 0.58, tight: 120, tone: 3200 }),
      PD: synthBus(ctx, R, { level: 0.22, send: 0.45 }),
    }),
    bar(ctx, R, A, b, tb, beat) { // MU2 : pas d'appel de lead dans ACIER — o.sansLead ne change RIEN ici
      const D2 = 38, F2 = 41, G2 = 43, C3 = 48, A2 = 45;
      const groove = [[0, .5, D2, 'M'], [.75, .25, D2, 'M'], [1, .5, D2, 'O'], [1.75, .25, D2, 'M'], [2, .5, F2, 'O'], [2.5, .5, D2, 'M'], [3, .5, G2, 'O'], [3.5, .25, F2, 'O'], [3.75, .25, D2, 'M']];
      const groove2 = [[0, .5, D2, 'M'], [.75, .25, D2, 'M'], [1, .5, D2, 'O'], [1.75, .25, D2, 'M'], [2, .5, C3 - 12, 'O'], [2.5, .5, D2, 'M'], [3, 1, A2 - 12, 'P']];
      if (b < 8 || b >= 12) {
        riff(ctx, A, R, tb, beat, b % 2 ? groove2 : groove);
        if (b >= 1) beatRock(ctx, R, tb, beat, { kick: [0, .75, 1.75, 2.5], snare: [1, 3], crash: b === 1 || b === 12 });
        if (b >= 4 && b < 8) choir(ctx, A.PD, tb, 4 * beat, [62, 65, 69], 0.25);
        if (b === 7 || b === 15) fill(ctx, R, tb, beat);
        return;
      }
      // demi-temps : un accord par temps fort, caisse claire sur le 3, chœur grave
      const ch = [PC(D2), PC(D2), PC(F2 - 12 + 12), PC(G2)][b - 8];
      stab(ctx, A, R, tb, beat * 1.9, ch, 0); stab(ctx, A, R, tb + 2.5 * beat, beat * 1.4, ch, 2);
      drum.kick(ctx, R, tb); drum.kick(ctx, R, tb + 2.5 * beat, 0.8); drum.snare(ctx, R, tb + 2 * beat); drum.crash(ctx, R, tb, 0.5);
      choir(ctx, A.PD, tb, 4 * beat, [50, 57, 62], 0.35);
    },
  },

  // ——— TITAN (boss étage 1) : do mineur, 96 BPM, demi-temps. Toms taiko, chœur, riff géant, lead qui monte.
  titan: {
    bpm: 96, bars: 16,
    setup: (ctx, R, beat) => ({
      L: R.amp({ gain: 5, pan: -0.85, level: 0.6, tight: 110 }), R: R.amp({ gain: 5, pan: 0.85, level: 0.6, tone: 3200, tight: 110 }),
      LD: R.amp({ gain: 6, mid: 5, tone: 3800, level: 0.5, pan: 0.05, send: 0.4, delay: beat * 0.75, fb: 0.3 }),
      CH: synthBus(ctx, R, { level: 0.5, send: 0.6 }),
    }),
    bar(ctx, R, A, b, tb, beat) {
      const C2 = 36, Ab = 44, Bb = 46, G2 = 43, Eb = 39;
      const prog = [C2, C2, Ab - 12, Bb - 12, C2, C2, Ab - 12, G2 - 12];
      const r = prog[b % 8];
      if (b < 2) { // intro : taiko seuls puis chœur
        for (const q of [0, 1, 2, 2.5, 3]) taiko(ctx, R, tb + q * beat, q === 0 ? 1 : 0.7);
        if (b === 1) choir(ctx, A.CH, tb, 4 * beat, [48, 51, 55], 0.6);
        return;
      }
      // riff : coup ouvert géant, puis cognée étouffée en doubles sur le 3-4
      stab(ctx, A, R, tb, beat * 1.8, PC(r), 0);
      chug16(ctx, A, R, tb + 2 * beat, beat, r, b % 2 ? 'xxxxxxxx' : 'xx.xxxO.');
      taiko(ctx, R, tb); taiko(ctx, R, tb + 1.5 * beat, 0.7); drum.snare(ctx, R, tb + 2 * beat, 1); drum.crash(ctx, R, tb, b % 4 === 2 ? 0.9 : 0.4);
      for (let q = 0; q < 4; q++) drum.ride(ctx, R, tb + q * beat, 0.6);
      const chord = r === C2 ? [60, 63, 67] : r === Ab - 12 ? [56, 60, 63] : r === Bb - 12 ? [58, 62, 65] : [55, 59, 62];
      choir(ctx, A.CH, tb, 4 * beat, chord, b >= 10 ? 0.7 : 0.5);
      if (b >= 6) { // lead : grandes notes tenues, qui montent à chaque tour
        const L = [[[0, 4, 72, 1]], [[0, 2, 75], [2, 2, 74]], [[0, 4, 72, 1]], [[0, 2, 70], [2, 2, 71, 1]],
          [[0, 2, 79, 1], [2, 2, 77]], [[0, 4, 75, 2]], [[0, 2, 79], [2, 1, 80], [3, 1, 82]], [[0, 4, 84, 2]], [[0, 4, 79, 1]], [[0, 4, 79, 2]]];
        melody(ctx, A.LD, tb, beat, L[b - 6] || L[0], b >= 12 ? { oct: true } : {});
      }
      if (b === 7 || b === 11 || b === 15) fill(ctx, R, tb, beat, 1);
    },
  },

  // ——— ABYSSE (boss étage 2) : ré phrygien, 104 BPM. Mi bémol qui grince, double grosse caisse au 2e tour.
  abysse: {
    bpm: 104, bars: 16,
    setup: (ctx, R, beat) => ({
      L: R.amp({ gain: 5, pan: -0.85, level: 0.6, tight: 120 }), R: R.amp({ gain: 5, pan: 0.85, level: 0.6, tone: 3300, tight: 120 }),
      LD: R.amp({ gain: 6, mid: 4, tone: 4000, level: 0.5, send: 0.35, delay: beat * 0.5, fb: 0.35 }),
      CH: synthBus(ctx, R, { level: 0.48, send: 0.6 }),
    }),
    bar(ctx, R, A, b, tb, beat) {
      const D2 = 38, Eb2 = 39, F2 = 41, Bb1 = 34;
      const roots = [D2, D2, Eb2, D2, D2, D2, F2, Eb2];
      const r = roots[b % 8];
      if (b < 2) { // intro : la note qui grince (ré / mi bémol) en cordes ouvertes, chœur sombre
        stab(ctx, A, R, tb, beat * 3.8, b ? PC(Eb2) : PC(D2), 0);
        choir(ctx, A.CH, tb, 4 * beat, b ? [51, 55, 58] : [50, 53, 57], 0.55);
        taiko(ctx, R, tb + 3 * beat, 0.8);
        return;
      }
      riff(ctx, A, R, tb, beat, [[0, .5, r, 'O'], [.5, .25, D2, 'M'], [.75, .25, D2, 'M'], [1, .5, Eb2, 'O'], [1.5, .5, D2, 'M'], [2, .5, r, 'O'], [2.5, .25, D2, 'M'], [2.75, .25, D2, 'M'], [3, .5, b % 4 === 3 ? Bb1 : F2, 'O'], [3.5, .5, Eb2, 'O']]);
      if (b < 8) { drum.kick(ctx, R, tb); drum.kick(ctx, R, tb + 1.5 * beat); drum.snare(ctx, R, tb + 2 * beat); drum.kick(ctx, R, tb + 3 * beat, 0.8); }
      else { for (let s = 0; s < 16; s++) drum.kick(ctx, R, tb + s * beat / 4, 0.55 + (s % 4 === 0 ? 0.35 : 0)); drum.snare(ctx, R, tb + beat); drum.snare(ctx, R, tb + 3 * beat); }
      for (let q = 0; q < 8; q++) drum.ride(ctx, R, tb + q * beat / 2, q % 2 ? 0.4 : 0.7);
      if (b % 4 === 2) drum.crash(ctx, R, tb, 0.8);
      choir(ctx, A.CH, tb, 4 * beat, r === Eb2 ? [51, 55, 58] : r === F2 ? [53, 57, 60] : [50, 53, 57], 0.5);
      if (b >= 4) {
        const L = [[[0, 3, 74, 1], [3, 1, 75]], [[0, 4, 74, 2]], [[0, 1, 77], [1, 1, 75], [2, 2, 74, 1]], [[0, 4, 70, 1]],
          [[0, 2, 81, 1], [2, 1, 79], [3, 1, 77]], [[0, 2, 75], [2, 2, 74, 2]], [[0, .5, 74], [.5, .5, 75], [1, .5, 77], [1.5, .5, 79], [2, 2, 81, 2]], [[0, 4, 86, 2]],
          [[0, 4, 81, 1]], [[0, 2, 79], [2, 2, 77]], [[0, 4, 75, 1]], [[0, 4, 74, 2]]];
        melody(ctx, A.LD, tb, beat, L[b - 4], b >= 8 ? { oct: true } : {});
      }
      if (b === 7 || b === 15) fill(ctx, R, tb, beat, 1);
    },
  },

  // ——— SOLEIL (boss étage 3) : si mineur, 112 BPM. Chœur qui monte, octaves, montée finale en majeur (Ré).
  soleil: {
    bpm: 112, bars: 16,
    setup: (ctx, R, beat) => ({
      L: R.amp({ gain: 5, pan: -0.85, level: 0.58, tight: 120 }), R: R.amp({ gain: 5, pan: 0.85, level: 0.58, tight: 120, tone: 3400 }),
      LD: R.amp({ gain: 6, mid: 5, tone: 4100, level: 0.5, pan: -0.05, send: 0.4, delay: beat * 0.75, fb: 0.3 }),
      LD2: R.amp({ gain: 6, mid: 5, tone: 3900, level: 0.4, pan: 0.2, send: 0.4 }),
      CH: synthBus(ctx, R, { level: 0.52, send: 0.65 }),
    }),
    bar(ctx, R, A, b, tb, beat) {
      const prog = [[47, [59, 62, 66]], [43, [55, 59, 62]], [50, [62, 66, 69]], [45, [57, 61, 64]]]; // Bm G D A
      const fin = [[50, [62, 66, 69]], [45, [57, 61, 64]], [47, [59, 62, 66]], [43, [55, 59, 62]]]; // D A Bm G (éclaircie)
      const [r, ch] = (b >= 12 ? fin : prog)[b % 4];
      if (b < 2) { choir(ctx, A.CH, tb, 4 * beat, ch, 0.6); taiko(ctx, R, tb, 0.9); taiko(ctx, R, tb + 2 * beat, 0.7); if (b) { for (let s = 0; s < 8; s++) drum.snare(ctx, R, tb + 2 * beat + s * beat / 4, 0.3 + s * 0.06); } return; }
      chug16(ctx, A, R, tb, beat, r - 12 + 12, b < 6 ? 'O.xxO.xxO.xxO.xx' : 'OxxxOxxxOxOxOxxx');
      beatRock(ctx, R, tb, beat, { kick: b < 6 ? [0, 2] : [0, .75, 1.5, 2, 2.75, 3.5], snare: [1, 3], crash: b % 4 === 2, ride: b >= 6 });
      taiko(ctx, R, tb, 0.6);
      choir(ctx, A.CH, tb, 4 * beat, b >= 8 ? ch.concat(ch[0] + 12) : ch, 0.55);
      if (b >= 4) {
        const L = [[[0, 2, 71, 1], [2, 2, 74]], [[0, 4, 79, 1]], [[0, 2, 78], [2, 2, 76]], [[0, 4, 73, 2]],
          [[0, 1, 74], [1, 1, 76], [2, 2, 78, 1]], [[0, 2, 79], [2, 2, 83, 1]], [[0, 2, 81], [2, 1, 79], [3, 1, 78]], [[0, 4, 76, 2]],
          [[0, 2, 78, 1], [2, 2, 81]], [[0, 4, 85, 2]], [[0, 2, 83], [2, 2, 86, 1]], [[0, 4, 90, 2]]];
        melody(ctx, A.LD, tb, beat, L[b - 4], { harm: [11, 1, 2, 4, 6, 7, 9], harmCh: A.LD2, oct: b >= 12 });
      }
      if (b === 7 || b === 11 || b === 15) fill(ctx, R, tb, beat, 1);
    },
  },
};

// ——— JOUER UN MORCEAU (songs2.js, TEL QUEL + o.out : le rig se branche sur
// le bus musique du jeu au lieu de ctx.destination) ————————————————
export function playSong(ctx, key, t0, from, to, o = {}) {
  const S = SONGS2[key], beat = 60 / S.bpm, bar = beat * 4, R = makeRig(ctx, o.out), A = S.setup(ctx, R, beat);
  const g = R.master.gain, base = g.value;
  if (o.fadeIn) { g.setValueAtTime(0, 0); g.setValueAtTime(0, t0); g.linearRampToValueAtTime(base, t0 + o.fadeIn); }
  for (let b = from; b < to; b++) S.bar(ctx, R, A, b, t0 + (b - from) * bar, beat, { fillOut: o.fillOut && b === to - 1 });
  const end = t0 + (to - from) * bar;
  if (o.fadeOutAt != null) { g.setValueAtTime(base, o.fadeOutAt); g.linearRampToValueAtTime(0.0001, o.fadeOutAt + o.fadeOut); }
  return { R, A, end, beat, bar };
}

// ——— X17c : PRÉ-CALCUL DES CORDES (petits paquets) + ÉVICTION —————————
// Les « cordes utiles » d'un morceau = dérivées de SES tables (accords, thèmes,
// low-roots, tierces d'harmonie) — pas de parse : la liste est construite une
// fois, puis mise en file. Le tick (50 ms) en draine ≤ 3 ms (≈ 10 ms écran
//-titre/respirations) : AUCUN calcul de corde pendant une image chargée.
const u = (a) => [...new Set(a)];
const seedCache = {};
function seedKeys(key) {
  if (seedCache[key]) return seedCache[key];
  const out = [], seen = new Set();
  const add = (m, k, v) => { const id = m + '|' + k + '|' + v; if (!seen.has(id)) { seen.add(id); out.push([m, k, v]); } };
  const tri = (ms, k) => ms.forEach((m) => { add(m, k, 0); add(m, k, 1); add(m, k, 2); });
  const themeM = (T) => u(T.flatMap((bar) => bar.map((e) => e[2])));
  if (key === 'heroique') {
    const chords = u([...SH.Em, ...SH.C, ...SH.G, ...SH.D, ...SH.Bm]);
    tri(chords, 'open'); tri(chords, 'mute');
    const leadM = u([...themeM(VAGUE.theme), 79, 81, 83, 86, 78, 76]); // thème + PONT
    leadM.forEach((m) => add(m, 'lead', 1));
    u(leadM.map((m) => third(m, EMIN))).forEach((m) => add(m, 'lead', 1)); // tierces du pont
    const roots = [40, 48, 43, 50].map((r) => r - 12), bassM = [...roots];
    roots.forEach((r, c) => { const nx = roots[(c + 1) % 4]; bassM.push(nx > r ? nx - 1 : nx + 1); }); // la basse prépare l'accord suivant
    u(bassM).forEach((m) => add(m, 'bass', 0));
  } else if (key === 'heroique2') {
    const chords = u([50, 57, 62, 65, 46, 53, 58, ...P5(50), ...P5(46), ...P5(41), ...P5(48)]);
    tri(chords, 'open'); tri(chords, 'mute');
    const leadM = u([69, 74, 77, 76, 72, 81, 79, 82]); // table TH
    leadM.forEach((m) => add(m, 'lead', 1));
    u(leadM.map((m) => third(m, DMIN))).forEach((m) => add(m, 'lead', 1));
    const roots = [50, 46, 41, 48].map((r) => r - 12), bassM = [...roots, 46];
    roots.forEach((r, c) => { const nx = roots[(c + 1) % 4]; bassM.push(nx > r ? nx - 1 : nx + 1); });
    u(bassM).forEach((m) => add(m, 'bass', 0));
  } else if (key === 'turbo') {
    // M1 : TURBO — galop (r = 40) + fins ouvertes des mesures ; « O »/« P » jouent
    // [m, m+7(, m+12)], « M » étouffé [m, m+7] ; accords du refrain (Em–C–G–D) ;
    // leads ANS (couplet) + REF (refrain) et leurs tierces EMIN ; toutes les basses.
    const chords = u([...SH.Em, ...SH.C, ...SH.G, ...SH.D]);
    const riffM = u([40, 42, 43, 45, 47]);
    tri(u([...chords, ...riffM, ...riffM.map((m) => m + 7)]), 'open');
    tri(riffM, 'mute');
    const preM = u([36, 43, 48, 38, 45, 50]); // pré-refrain : r-12 = 36/38 en « M » et quintes « P »
    tri(preM, 'open'); tri(u([36, 43, 38, 45]), 'mute');
    const leadM = u([76, 79, 81, 74, 78, 83, 84]);
    leadM.forEach((m) => add(m, 'lead', 1));
    u(leadM.map((m) => third(m, EMIN))).forEach((m) => add(m, 'lead', 1)); // tierces du refrain
    u([28, 30, 31, 33, 35, 24, 26, 36]).forEach((m) => add(m, 'bass', 0)); // basse du riff (m-12) + roots du refrain
  } else if (key === 'nitro' || key === 'acier') { // MU2 : LES VAGUES QUI TOURNENT — cordes du galop, des stabs et des refrains
    const rootsM = key === 'nitro' ? [45, 48, 50] : [38, 41, 43]; // chug16 / riff
    const openM = key === 'nitro'
      ? u([...SH.Am, ...SH.F, ...SH.C, ...SH.G, 40, 47, 52, 43, 50]) // accords du refrain + stabs (PC)
      : u([38, 45, 41, 48, 43, 50, 33, 40, 45]); // riff « O »/« P » + stabs du demi-temps
    tri(u([...openM, ...rootsM]), 'open');
    tri(u(rootsM.flatMap((m) => [m, m + 7])), 'mute');
    (key === 'nitro' ? [29, 31, 33, 36, 38] : [26, 29, 31]).forEach((m) => add(m, 'bass', 0));
    if (key === 'nitro') add(76, 'lead', 1); // l'appel du refrain (k === 3) — coupé en variante B
  } else if (key === 'titan' || key === 'abysse' || key === 'soleil') { // MU2 : THÈMES DE BOSS — power chords + leads qui montent
    const roots = key === 'titan' ? [36, 32, 34] : key === 'abysse' ? [38, 39, 41, 34] : [47, 43, 50, 45];
    tri(u(roots.flatMap((m) => [m, m + 7, m + 12])), 'open');
    tri(u(roots.flatMap((m) => [m, m + 7])), 'mute');
    const leadM = key === 'titan' ? [72, 75, 74, 70, 71, 79, 77, 80, 82, 84]
      : key === 'abysse' ? [74, 75, 77, 70, 81, 79, 86]
        : [71, 74, 79, 78, 76, 73, 83, 81, 85, 86, 90];
    leadM.forEach((m) => { add(m, 'lead', 1); add(m - 12, 'lead', 1); }); // octaves des phases hautes
    if (key === 'soleil') u(leadM.map((m) => third(m, [11, 1, 2, 4, 6, 7, 9]))).forEach((m) => add(m, 'lead', 1)); // tierces SIENNES
    (key === 'titan' ? [24, 20, 22] : key === 'abysse' ? [26, 27, 29, 22] : [35, 31, 38, 33]).forEach((m) => add(m, 'bass', 0));
  } else if (key === 'boss') {
    const chords = u([...P5(45), ...P5(41), ...P5(43), ...P5(40), ...SH.F, ...SH.G, ...SH.E]);
    tri(chords, 'open'); tri(chords, 'mute');
    const leadM = u([...themeM(BOSS.theme), 84, 86, 83, 80]); // thème + mélodies de CASSURE
    leadM.forEach((m) => add(m, 'lead', 1));
    u(themeM(BOSS.theme).map((m) => third(m, AHARM))).forEach((m) => add(m, 'lead', 1)); // thème à deux guitares
    [33, 29, 31, 28].forEach((m) => add(m, 'bass', 0));
  } else if (key === 'calme') {
    const base = u([...SH.Em, ...SH.C, ...SH.G, ...SH.D]);
    const cleanM = u([...base, ...base.map((m) => m + 12)]); // C1 + octave C2
    tri(cleanM, 'clean');
    themeM(VAGUE.theme).map((m) => m - 12).forEach((m) => add(m, 'clean', 1)); // thème au ralenti
    [28, 36, 31, 38].forEach((m) => add(m, 'bass', 0));
  } else { // final (Architecte)
    const chords = u([40, 47, 52, 43, 50, 55, 46, 53, 58, 45, 57, 41, 48]);
    tri(chords, 'open'); tri(chords, 'mute');
    [76, 77, 79, 74, 64, 65, 67, 62].forEach((m) => add(m, 'lead', 1)); // mélodie LD + octave
    [28, 31, 34, 33, 29].forEach((m) => add(m, 'bass', 0));
  }
  seedCache[key] = out;
  return out;
}

const warmQ = []; // file de pré-calcul : { m, k, v, song }
const warmSet = new Set(); // anti-doublon (« m|k|v »)
function hasKey(ctx, m, k, v) { const c = ksCache.get(ctx); return !!c && c.has(m + '|' + k + '|' + v); }
function queueWarm(ctx, key) {
  for (const [m, k, v] of seedKeys(key)) {
    const id = m + '|' + k + '|' + v;
    if (!hasKey(ctx, m, k, v) && !warmSet.has(id)) { warmSet.add(id); warmQ.push({ m, k, v, song: key }); }
  }
}
function drainWarm(ctx, budgetMs) { // ≤ budget par appel — UN paquet à la fois
  const t0 = performance.now();
  while (warmQ.length && performance.now() - t0 < budgetMs) {
    const j = warmQ.shift(); warmSet.delete(j.m + '|' + j.k + '|' + j.v);
    tagSong = j.song;
    if (!hasKey(ctx, j.m, j.k, j.v)) ksGet(ctx, j.m, j.k, j.v);
  }
  tagSong = null;
}
function warmNow(ctx, key) { // rendu HORS LIGNE : tout est pré-calculé d'emblée
  for (const [m, k, v] of seedKeys(key)) { tagSong = key; if (!hasKey(ctx, m, k, v)) ksGet(ctx, m, k, v); }
  tagSong = null;
}
function cacheMB(ctx) { const st = ksStats.get(ctx); return st ? st.bytes / 1e6 : 0; }
function evictSong(ctx, song, keep) { // garde : cordes des morceaux VIVANTS + file
  // Q2A : `keep` (bool) — un FRÈRE de même clé joue encore : on GARDE ses cordes,
  // sinon chaque swap turbo→turbo (vague suivante) les recalculait en boucle.
  const st = ksStats.get(ctx), c = ksCache.get(ctx);
  if (!st || !c) return;
  if (keep) return; // les frères de même clé ont gardé les cordes : rien à évincer
  for (const [k, t] of st.tags) if (t.song === song && !warmSet.has(k)) { c.delete(k); st.bytes -= t.bytes; st.tags.delete(k); }
}

// ——— FORMES DES MORCEAUX (brief X17c §2) — la forme EST dans ces lignes ——
// heroique/heroique2 : intro 0-1 UNE fois, puis boucles ; boss : frappes 0 une
// fois, galop 1-8 tant que > 50 % de vie, CASSURE 9-10 une fois puis thème à
// deux guitares 11-14 ; final : boucle 0-11 ; calme : boucle 0-7.
// M1 turbo (MUSIQUE DES VAGUES) : intro 0-1 (riff seul) au PREMIER LANCEMENT
// d'une partie et APRÈS UN CALME, puis boucle 2-15 ; skipIntro (reprise après
// un boss) → la vague REPOND À SA MESURE 2.
// MU2 : nitro (même forme que turbo — intro 0-1 puis boucle 2-15) · acier PAS
// d'intro (le cycle 0-15 EST sa forme) · titan/abysse/soleil (boss épiques) :
// intro 0-1 UNE fois puis boucle 2-15, skipIntro saute l'intro au rejouage.
function formBar(s) {
  const key = s.key, n = s.n;
  if (key === 'heroique') return { b: n < 2 ? n : 2 + ((n - 2) % 12) };
  if (key === 'heroique2') return { b: n < 2 ? n : 2 + ((n - 2) % 10) };
  if (key === 'turbo') return s.skipIntro ? { b: 2 + (n % 14) } : { b: n < 2 ? n : 2 + ((n - 2) % 14) };
  if (key === 'nitro') return s.skipIntro ? { b: 2 + (n % 14) } : { b: n < 2 ? n : 2 + ((n - 2) % 14) };
  if (key === 'acier') return { b: n % 16 };
  if (key === 'titan' || key === 'abysse' || key === 'soleil') return s.skipIntro ? { b: 2 + (n % 14) } : { b: n < 2 ? n : 2 + ((n - 2) % 14) };
  if (key === 'calme') return { b: n % 8 };
  if (key === 'final') return { b: n % 12 };
  // BOSS :
  if (n === 0) return { b: 0 }; // frappes d'entrée, une seule fois
  s.cyc = (s.cyc ?? 0) + 1;
  const armedNow = s.armed || (s.armAfter != null && s.cyc > s.armAfter);
  if (!armedNow) return { b: 1 + ((s.cyc - 1) % 8) }; // galop 1-8
  if (s.brk === undefined) { s.brk = 9; return { b: 9 }; } // cassure, UNE fois…
  if (s.brk === 9) { s.brk = 10; return { b: 10 }; }
  s.cyc2 = (s.cyc2 ?? 0);
  return { b: 11 + (s.cyc2++ % 4) }; // …puis thème à deux guitares 11-14
}

/** SON1 : LE JEU DE MUSIQUE — un rig (makeRig) par morceau, branché sur LE BUS
 *  MUSIQUE ; UN SEUL morceau actif à la fois — l'entrant passe par enterPiece
 *  (fondu SORTANT de 0,6 s de l'ancien + annulation de SES notes planifiées).
 *  Ordonnanceur TEMPS RÉEL : mesure par mesure, ≈ 0,25 s d'avance, minuteur
 *  50 ms sur ctx.currentTime ; si l'onglet ralentit → SAUT à la mesure ALIGNÉE. */
export function createMusicPlayer(ctx, out) {
  const LOOKAHEAD = 0.25; // ≈ 0,25 s d'avance (brief §1)
  const TICK_MS = 50;     // minuteur 50 ms — l'horloge reste ctx.currentTime
  const FINAL_FAST = 140; // Architecte, dernière phase : 128 → 140 BPM

  let sessions = [];      // ≤ 2 vivantes (fons)
  let want = 'calm';      // wave | hot | boss | archi | calm
  let combatWant = 'wave'; // le mode de COMBAT mémorisé (le calme se relâche vers lui)
  let sector = 1, hot = false, waveN = 0, lvl = 0;
  let bossOn = false, archi = false, phaseN = 1, enrageOn = false;
  let bossTheme = 'boss'; // MU2 : LE thème de boss courant — posé par setBossTheme à l'apparition
  let victoryAt = null;   // { t } — le morceau suivant entre 0,8 s après l'accord

  const WAVE_SONGS = ['turbo', 'nitro', 'acier']; // MU2 : LE cycle DES VAGUES — secteur 1 turbo, 2 nitro, 3 acier, 4 turbo…
  const WAVE_FIRST = { turbo: 2, nitro: 2, acier: 0 }; // MU2 : 1re mesure JOUABLE — le point de bouclage des variantes A/B
  const waveSongKey = (sec) => WAVE_SONGS[(Math.max(1, sec | 0) - 1) % WAVE_SONGS.length]; // MU2 : LA MUSIQUE TOURNE PAR SECTEUR
  const songOfWant = () => want === 'calm' ? 'calme' : (want === 'boss' || want === 'archi') ? (archi ? 'final' : bossTheme) : waveSongKey(sector);
  const liveSession = () => sessions.find((s) => !s.halt && !s.gone && s.disposeAt === Infinity);

  function newSession(key, t0, o = {}) {
    const S = SONGS2[key];
    let bpm = S.bpm;
    if (key === 'final' && archi && phaseN >= 3) bpm = FINAL_FAST; // dernière phase : 140
    const beat = 60 / bpm;
    tagSong = key;
    queueWarm(ctx, key); // les cordes du morceau ENTRENT dans la file (paquets ≤ budget)
    tagSong = null;
    const R = makeRig(ctx, out); // UN rig par morceau — sur LE BUS MUSIQUE
    const A = S.setup(ctx, R, beat);
    if (o.fadeIn) { const g = R.master.gain, base = g.value; g.setValueAtTime(0.0001, t0); g.linearRampToValueAtTime(base, t0 + o.fadeIn); }
    const s = { key, S, R, A, beat, bpm, n: 0, t: Math.max(t0, ctx.currentTime + 0.02), halt: false, gone: false, armed: false, skipIntro: !!o.skipIntro, lastBar: null, pend: null, disposeAt: Infinity };
    sessions.push(s);
    capRigs();
    return s;
  }
  function capRigs() { // ≤ 2 rigs vivants : le plus ancien s'éteint en fondu Court
    const live = sessions.filter((s) => !s.gone);
    while (live.length > 2) fadeDispose(live.shift(), 0.35);
  }
  function fadeDispose(s, dur) {
    if (s.gone || s.disposeAt === 0.35) return;
    const t = ctx.currentTime;
    try { s.R.master.gain.cancelScheduledValues(t); s.R.master.gain.setValueAtTime(s.R.master.gain.value, t); s.R.master.gain.linearRampToValueAtTime(0.0001, t + dur); } catch { /* rig déjà débranché */ }
    s.disposeAt = Math.min(s.disposeAt, t + dur + 0.6);
    if (dur <= 0.35) s.halt = true;
  }
  function dispose(s) { // Q2A : ne PAS évincer si un frère de même clé vit encore (le morceau continue sans recalcul)
    if (s.gone) return;
    const keep = sessions.some((x) => x !== s && !x.gone && x.key === s.key);
    s.gone = true; try { s.R.master.disconnect(); } catch { /* déjà parti */ } evictSong(ctx, s.key, keep);
  }

  /** SON1 — LA RÈGLE UNIQUE : il n'existe qu'UN morceau actif à la fois.
   *  Démarrer un morceau = fondu SORTANT de 0,6 s du précédent (toutes ses notes
   *  planifiées après ce fondu sont ANNULÉES : halt + pend null + coup propre à
   *  la fin du fondu), PUIS l'entrant sur SA MESURE 0. Les MORCEAUX sont INTACTES
   *  (le game designer refera le thème) : leurs fills internes vivent dedans. */
  const SWAP_FADE = 0.6; // durée du fondu SORTANT (règle SON1)
  function swapOut(s, now) { // le morceau qui PART : fondu 0,6 s — plus RIEN après
    if (s.gone) return;
    s.halt = true; // plus AUCUNE mesure planifiée au-delà du fondu
    s.pend = null; // (sonde : ses notes planifiées meurent avec lui)
    const g = s.R.master.gain, t = now;
    try { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.0001, t + SWAP_FADE); } catch { /* rig déjà débranché */ }
    s.disposeAt = Math.min(s.disposeAt, t + SWAP_FADE + 0.15); // coup propre dès la fin du fondu
  }
  function enterPiece(key, o = {}) { // LE seul chemin pour faire entrer un morceau (SON1) — M1 : o.skipIntro = la vague REPOND À SA MESURE 2 (sans intro)
    const now = ctx.currentTime;
    victoryAt = null; // un autre changement arrive → la transition en cours est ANNULÉE
    const cur = liveSession();
    if (cur && !cur.halt && cur.key === key) return; // le morceau SONNE déjà — on ne le relance PAS
    for (const s of sessions) if (!s.gone) swapOut(s, now);
    return newSession(key, now + SWAP_FADE + 0.02, o); // PUIS le nouveau, sur sa mesure 0
  }

  // ——— LES API PUBLIQUES (appelées par audio.js, mêmes noms qu'en X17b) ———
  function sector_(i, hotW, waveNW) {
    sector = (i | 0) || sector; hot = !!hotW; if (waveNW > 0) waveN = waveNW | 0;
    lvl = Math.min(3, ((waveN / 10) | 0) + (hot ? 1 : 0));
    combatWant = hot ? 'hot' : 'wave';
    if (bossOn || want === 'calm') return; // mémorisé — la bascule est quantifiée
    want = combatWant;
    enterPiece(waveSongKey(sector)); // SON1 : même morceau → dédup ; sinon fondu 0,6 s puis l'entrant
  }
  function boss(on, archiB) { // l'ANNONCE du boss et swarm.onWave appellent DEUX FOIS → dedup
    const wasSame = bossOn && archi === !!archiB; // doublon d'annonce : ne PAS relancer le boss
    bossOn = !!on; archi = !!archiB; phaseN = 1; victoryAt = null;
    want = on ? (archiB ? 'archi' : 'boss') : combatWant;
    if (!on) { enterPiece(songOfWant(), { skipIntro: true }); return; } // boss tombé → retour vague/calme (règle SON1) — M1 : la REPRISE de la vague passe par la mesure 2 (pas d'intro)
    if (wasSame && liveSession()?.key === (archiB ? 'final' : bossTheme)) return; // il SONNE déjà
    enterPiece(archiB ? 'final' : bossTheme); // SON1 : fondu 0,6 s de l'ancien, puis le boss — MU2 : son THÈME D'ÉTAGE
  }
  function setBossTheme(key) { if (['boss', 'titan', 'abysse', 'soleil'].includes(key)) bossTheme = key; } // MU2 : appelé par main.js À L'APPARITION du boss
  function phase(n) { // X17c §2 : Architecte, dernière phase → final à 140 BPM
    phaseN = Math.max(1, Math.min(3, (n | 0) || 1));
    if (archi && phaseN >= 3) for (const s of sessions) if (!s.gone && s.key === 'final') { s.bpm = FINAL_FAST; s.beat = 60 / FINAL_FAST; } // dès la mesure suivante
  }
  function dynamics(comboN, enrageB, hpFrac = 1) {
    enrageOn = !!enrageB; // (le lead n'existe plus : gardé pour musicState)
    if (bossOn && hpFrac <= 0.5) { const s = sessions.find((x) => !x.gone && x.key === 'boss'); if (s) s.armed = true; } // §2 : cassure à la fin de la mesure en cours
  }
  function endBoss() { // §3 BOSS VAINCU : galop stoppé, grand accord de LA MAJEUR qui sonne
    if (!bossOn) return;
    bossOn = false; want = combatWant; victoryAt = null;
    const s = sessions.find((x) => !x.gone && (['boss', 'titan', 'abysse', 'soleil'].includes(x.key) || x.key === 'final')); // MU2 : les THÈMES DE BOSS aussi
    if (!s) { enterPiece(songOfWant(), { skipIntro: true }); return; } // pas de morceau à arrêter → règle SON1 directe (M1 : reprise vague SANS intro)
    s.halt = true; // le galop s'arrête à la croche suivante…
    const e = s.beat / 2, k = Math.max(0, Math.ceil((ctx.currentTime - s.t) / e - 1e-6));
    const tV = Math.max(s.t + k * e, ctx.currentTime + 0.03);
    victoryChord(s, tV); // …l'accord de LA MAJEUR prend le relais et SONNE
    s.disposeAt = tV + 5; // l'accord (3,5 s) + sa queue
    victoryAt = { t: tV + 0.8 }; // résolution → enterPiece : fondu 0,6 s de l'accord, PUIS le morceau (règle SON1)
  }
  function victoryChord(s, tV) { // — VERBATIM de renderTransitions (démo validée)
    ring(ctx, s.A, tV, 3.5, SH.A, 3);
    ring(ctx, s.A, tV + 0.02, 3.5, [45, 52, 57], 5);
    bassPluck(ctx, s.R, tV, 3, 33);
    drum.kick(ctx, s.R, tV); drum.crash(ctx, s.R, tV, 1);
    lick(ctx, s.A.LD, tV, 3, 81, { bend: 2 });
    if (s.A.LD2) lick(ctx, s.A.LD2, tV + 0.006, 3, 76, { bend: 2, vel: 0.8 });
  }
  function calm(on) { // §3 Calme (menus, atelier, respirations longues) : boucle 0-7
    on = !!on;
    const wasCalm = want === 'calm';
    if (on === wasCalm && sessions.some((s) => !s.gone)) return; // déjà dans cet état — laisser sonner
    want = on ? 'calm' : combatWant;
    enterPiece(songOfWant()); // SON1 — annule une transition en cours (titre/pause/game over/saut quantique)
  }

  function tick() {
    const now = ctx.currentTime;
    // §1 : cordes en petits paquets — budget ÉLARGÉ au calme / sans musique
    drainWarm(ctx, (want === 'calm' && !sessions.some((s) => !s.gone)) || !sessions.length ? 10 : 3);
    if (victoryAt && now >= victoryAt.t) enterPiece(songOfWant(), { skipIntro: true }); // SON1 : même règle — fondu de l'accord, PUIS le morceau (M1 : après la victoire → TURBO dès sa mesure 2)
    for (const s of sessions) {
      if (s.gone) continue;
      while (!s.halt && s.t < now + LOOKAHEAD) {
        if (s.t < now - 0.03) { // retard (onglet ralenti) : SAUT à la mesure alignée
          const bd = s.beat * 4; s.t += Math.ceil((now + 0.01 - s.t) / bd) * bd; continue;
        }
        tagSong = s.key;
        const r = formBar(s);
        // MU2 : à chaque BOUCLAGE d'un morceau de vague (retour à sa 1re mesure
        // jouable), ALTERNE les deux variantes — A : comme écrit · B : lead coupé,
        // batterie au RIDE. La mélodie n'est donc entendue qu'UN TOUR SUR DEUX.
        const fp = WAVE_FIRST[s.key]; // undefined pour les boss / le calme / final
        if (fp != null && r.b === fp) { s.rej = (s.rej || 0) + 1; if (s.rej > 1) s.sansLead = !s.sansLead; }
        const nb0 = liveN, bt = s.t; // SON1 : la sonde compte les notes de LA MESURE planifiée
        s.S.bar(ctx, s.R, s.A, r.b, s.t, s.beat, { sansLead: !!s.sansLead });
        s.pend = { t: bt, n: liveN - nb0 }; // mesures déjà ordonnancées — notes pas encore jouées
        s.lastBar = { b: r.b, t: s.t };
        s.n++;
        s.t += s.beat * 4;
      }
      if (now >= s.disposeAt) dispose(s);
    }
    sessions = sessions.filter((s) => !s.gone);
  }
  const timer = setInterval(tick, TICK_MS);

  /** Premier geste (audio.js startMusic) : démarrer LE bon morceau. */
  function start(calm0, b0) {
    if (b0 && b0[0]) { boss(true, b0[1]); return; }
    if (calm0) { want = 'calm'; newSession('calme', ctx.currentTime + 0.1); return; }
    want = combatWant; newSession(waveSongKey(sector), ctx.currentTime + 0.1);
  }

  /** X13f CONSERVÉ : la grille à DOUBLE CROCHE du morceau VIVANT — les tirs
   *  (SHOOT_SET) s'alignent dessus dans play() d'audio.js. */
  function gridStep() {
    const s = liveSession(); if (!s) return null;
    const spb = s.beat / 4, now = ctx.currentTime;
    const k = Math.ceil((now - s.t) / spb); // le prochain pas ≥ maintenant
    return { t: s.t + k * spb, spb };
  }

  function stats() {
    const cur = sessions.find((s) => !s.gone && !s.halt);
    const st = ksStats.get(ctx);
    return {
      mode: want, pend: victoryAt ? songOfWant() : null, bpm: cur ? Math.round(60 / cur.beat) : 0,
      lead: false, enrage: enrageOn, calm: want === 'calm', boss: bossOn || archi ? bossOn : false,
      sec: sector, brk: sessions.some((x) => !x.gone && x.armed) ? 1 : 0, lvl,
      noeuds: liveN, pic: peakN, cordes: st ? st.tags.size : 0, misses: st ? st.misses : 0,
    };
  }

  /** SON1 : LA RÈGLE en une image (sonde window.__musicState côté audio.js) —
   *  actif : clé du SEUL morceau qui sonne · enFondu : [clés] qui s'éteignent ·
   *  notesPlanifiées : notes des mesures déjà ordonnancées, pas encore jouées
   *  (après un fondu SORTANT elles meurent avec le morceau : halt + pend null). */
  function son1() {
    const now = ctx.currentTime;
    let notesPlanifiées = 0;
    for (const s of sessions) if (!s.gone && !s.halt && s.pend && s.pend.t > now) notesPlanifiées += s.pend.n;
    const act = sessions.filter((s) => !s.gone && !s.halt && s.disposeAt === Infinity);
    const enFondu = [...new Set(sessions.filter((s) => !s.gone && (s.halt || s.disposeAt !== Infinity)).map((s) => s.key))];
    const cur = act.length ? act[act.length - 1] : null; // MU2 : `song` + `sansLead` — QUEL morceau, EN QUELLE VARIANTE
    return { actif: cur ? cur.key : null, nbActifs: act.length, enFondu, notesPlanifiées, song: cur ? cur.key : null, sansLead: !!(cur && cur.sansLead) };
  }

  return { sector: sector_, boss, phase, dynamics, endBoss, calm, start, stats, son1, gridStep, setBossTheme, cacheMB: () => cacheMB(ctx), stop: () => clearInterval(timer) };
}

// ——— X17c : RENDU HORS LIGNE (mêmes règles que en jeu) ————————————
// Pour renderMusicOff() de audio.js (les WAV que le directeur écoute) : les
// MÊMES formes, le même rig branché sur `out`, tout est pré-calculé d'emblée.
const MODE_KEY = { wave: 'turbo', wave2: 'turbo', turbo: 'turbo', heroique: 'heroique', heroique2: 'heroique2', boss: 'boss', archi: 'final', calm: 'calme' }; // M1 : la vague EST turbo (les clés héroïques/wave2 restent pour les anciens bancs)
export function renderMusicSlice(oc, out, mode = 'wave', seconds = 20, opts = {}) {
  if (mode === 'transitions') return renderTransitionsOC(oc, out);
  const key = MODE_KEY[mode] || 'turbo'; // M1 : un mode inconnu rend TURBO (le morceau des vagues)
  const S = SONGS2[key], beat0 = 60 / S.bpm;
  warmNow(oc, key); // hors ligne : TOUTES les cordes avant de jouer
  const R = makeRig(oc, out), A = S.setup(oc, R, beat0);
  const s = { key, n: 0, cyc: 0 };
  if (key === 'boss' && opts.hp !== undefined && opts.hp <= 0.5) s.armAfter = 8; // galop UNE fois, puis cassure + thème à deux guitares
  let t = 0.15;
  while (t < seconds) {
    tagSong = key;
    const r = formBar(s);
    let bt = beat0;
    if (key === 'final' && (opts.archiPhase ?? 1) >= 3 && r.b >= 8) bt = 60 / 140; // Architecte : 128 → 140 dès la mesure 8
    S.bar(oc, R, A, r.b, t, bt, {});
    s.n++;
    t += bt * 4;
  }
  tagSong = null;
  return { R, A, end: t };
}

/** LA DÉMO DES TRANSITIONS — verbatim de renderTransitions (songs2.js), la
 *  version validée par le joueur : vague → boss (fill + temps fort), victoire
 *  (accord de LA qui sonne), calme en fondu puis vague sur sa mesure 0.
 *  M1 : la vague EST TURBO — les MÊMES transitions, avec sa durée (150 BPM) ;
 *  le « fondu calme → vague » entre par l'INTRO de TURBO (mesure 0). */
export function renderTransitionsOC(oc, out) {
  const b150 = 4 * 60 / 150, b155 = 4 * 60 / 155, b92 = 4 * 60 / 92; // M1 : la vague EST turbo — 150 BPM
  const T1 = 0.1 + 4 * b150, T2 = T1 + 5 * b155, T3 = T2 + 0.8 + 4 * b92;
  playSong(oc, 'turbo', 0.1, 6, 10, { fillOut: true, out });
  const boss = playSong(oc, 'boss', T1, 0, 5, { out });
  // victoire : grand accord ouvert de la majeur + cymbale, il s'éteint seul
  ring(oc, boss.A, T2, 3.5, SH.A, 3); ring(oc, boss.A, T2 + 0.02, 3.5, [45, 52, 57], 5); bassPluck(oc, boss.R, T2, 3, 33);
  drum.kick(oc, boss.R, T2); drum.crash(oc, boss.R, T2, 1);
  lick(oc, boss.A.LD, T2, 3, 81, { bend: 2 }); lick(oc, boss.A.LD2, T2 + 0.006, 3, 76, { bend: 2, vel: 0.8 });
  playSong(oc, 'calme', T2 + 0.8, 0, 4, { fadeIn: 1.2, fadeOutAt: T3 - 0.3, fadeOut: 1.8, out });
  playSong(oc, 'turbo', T3, 0, 4, { out }); // M1 : l'intro de TURBO (mesures 0-1) — le calme fond vers la vague sur SA mesure 0
  return T3 + 4 * b150 + 2.5; // END
}

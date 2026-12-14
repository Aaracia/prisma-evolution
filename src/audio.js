// ——— Mini-synthé WebAudio : le son du jeu est 100 % procédural ———
// Aucun fichier. Chaque effet est SYNTHÉTISÉ UNE FOIS dans un buffer hors
// écran (OfflineAudioContext) ; play() ne crée alors plus qu'un
// AudioBufferSourceNode + un GainNode. Le pré-rendu est ÉTALÉ (un effet par
// frame) pour que le clic sur JOUER ne prenne aucun hitch, et UN SEUL buffer
// de bruit blanc est partagé par tous les effets.
// Plafond de 12 voix simultanées compté PAR HORODATAGE (pas d'onended, qui
// peut ne jamais arriver contexte suspendu) : hurt/bomb/killBig priorisent.
// La touche M coupe tout (mémorisé).
// X13f : le bus maître porte un LIMITEUR (DynamicsCompressor) ; la musique
// est un SÉQUENCEUR 16 PAS data-driven (voir la section X13f en bas) et les
// SIGNATURES de tir se QUANTIFIENT légèrement sur sa grille rythmique.

import { loadMuted, saveMuted, loadMusicVol, saveMusicVol, loadSfxVol, saveSfxVol } from './storage.js';

let ac = null;       // AudioContext (paresseux)
let master = null;   // volume global
let limiter = null;  // X13f : le compresseur-limiteur du bus maître
let noiseBuf = null; // 1 s de bruit blanc, UN SEUL buffer partagé par tous
let muted = loadMuted();

const lastPlay = {}; // nom d'effet → horodatage du dernier coup (anti-spam)
const buffers = {};  // nom d'effet → AudioBuffer pré-rendu

// Voix = des dates de FIN dans un anneau (Fin prévue = now + durée/rate).
// Compter « qui sonne encore » se réduit à compter les cases > currentTime :
// robuste contexte suspendu, sans callback. X10e : l'anneau memorise aussi
// les NOMS — le plafond propre aux tirs (SHOOT_CAP) se compte dedans.
const VOICE_CAP = 12;
const V_RING = 48;                    // l'anneau ne peut jamais mentir (12 suffisent)
const vEnds = new Float64Array(V_RING);
const vNames = new Array(V_RING).fill(''); // X10e : nom de chaque voix en vol
let vHead = 0;

const PRIORITY = new Set(['hurt', 'bomb', 'killBig']); // traversent le plafond

// X10e — SIGNATURES DE TIR : les CINQ variantes partagent un plafond de 6
// voix — la rafale d'un build étoilé ne couvre pas les autres effets.
export const SHOT_BY_PATRON = { tri: 'shootTri', cer: 'shootCer', car: 'shootCar', hex: 'shootHex', spi: 'shootSpi' };
const SHOOT_SET = new Set(['shootTri', 'shootCer', 'shootCar', 'shootHex', 'shootSpi']);
const SHOOT_CAP = 6;

// ms = anti-spam · dur = durée du buffer (couvre `at` + notes les plus longues)
const SFX = {
  // Cadence courte : le tir est CLAQUANT sans saturer en rafale.
  shoot:    { ms: 40,  dur: 0.12, fn: () => tone({ f0: 920, f1: 340, t: 'square', dur: 0.07, vol: 0.14 }) },
  // X10e — SIGNATURES DE TIR PAR PATRON (idée X7b) : le build S'ENTEND.
  // Triangle sec et aigu · Cercle rond · Carré grave · Hexagone métallique ·
  // Étoile cristallin. Max 6 voix de tir (SHOOT_CAP) : la rafale chante,
  // elle ne sature jamais.
  shootTri: { ms: 40, dur: 0.1, fn: () => tone({ f0: 1240, f1: 520, t: 'triangle', dur: 0.06, vol: 0.15 }) },
  shootCer: { ms: 40, dur: 0.13, fn: () => tone({ f0: 620, f1: 300, t: 'sine', dur: 0.09, vol: 0.15 }) },
  shootCar: { ms: 40, dur: 0.15, fn: () => tone({ f0: 330, f1: 150, t: 'square', dur: 0.1, vol: 0.14 }) },
  shootHex: { ms: 40, dur: 0.13, fn: () => { tone({ f0: 880, f1: 440, t: 'square', dur: 0.06, vol: 0.11 }); tone({ f0: 1320, t: 'square', dur: 0.05, vol: 0.07, at: 0.03 }); } },
  shootSpi: { ms: 40, dur: 0.16, fn: () => tone({ f0: 1568, f1: 990, t: 'sine', dur: 0.1, vol: 0.13 }) },
  enemyHit: { ms: 35,  dur: 0.14, fn: () => noise({ dur: 0.06, vol: 0.2, f: 2400, f1: 900 }) },
  // Impact sur le CŒUR du boss : métal clair, plus haut que enemyHit.
  coreHit:  { ms: 45,  dur: 0.22, fn: () => { tone({ f0: 1560, f1: 980, t: 'triangle', dur: 0.09, vol: 0.28 }); noise({ dur: 0.05, vol: 0.16, f: 3200 }); } },
  // X2b : le « TONK » du bouclier frontal — bois sourd sur métal, plus MAT
  // que enemyHit (le bouclier absorbe, il ne tranche pas). Anti-spam court.
  tonk:     { ms: 70,  dur: 0.16, fn: () => { tone({ f0: 215, f1: 138, t: 'square', dur: 0.075, vol: 0.24 }); tone({ f0: 96, t: 'sine', dur: 0.12, vol: 0.3 }); } },
  // Un seul « kill » par frame est joué (main.js) : le volume monte avec la
  // rafale, et anti-spam court pour ne jamais bloquer la frame suivante.
  kill:     { ms: 30,  dur: 0.3,  fn: () => { tone({ f0: 300, f1: 60, t: 'sawtooth', dur: 0.18, vol: 0.24 }); noise({ dur: 0.16, vol: 0.28, f: 1800, f1: 300 }); } },
  // B : le « pop » des NUÉEs — court et AIGU. Une nuée tuée dans une chaîne
  // monte d'un cran pentatonique (rate ≠ 1 côté main.js) : la rafale des
  // nuées chante au lieu de crier. Anti-spam court = ~1 pop par frame max.
  pop:      { ms: 30,  dur: 0.12, fn: () => tone({ f0: 1500, f1: 780, t: 'sine', dur: 0.055, vol: 0.17 }) },
  // Version lourde : boss terrassé, rafale de 4 kills, bombe ramassée.
  killBig:  { ms: 90,  dur: 0.75, fn: () => { tone({ f0: 160, f1: 32, t: 'sawtooth', dur: 0.5, vol: 0.36 }); noise({ dur: 0.45, vol: 0.32, f: 900, f1: 120 }); tone({ f0: 520, f1: 90, t: 'square', dur: 0.3, vol: 0.16 }); } },
  // PW1 §5 — LE GROS BOUM : grave et BREF, pour chaque ÉLITE tombée (le rate
  // monte avec la rareté côté main.js) ; les boss ont déjà leur killBig en
  // chaîne (BOSS_DEATH_AT) — ce son ne les doublonne jamais.
  boom:     { ms: 90,  dur: 0.42, fn: () => { tone({ f0: 118, f1: 36, t: 'sine', dur: 0.26, vol: 0.4 }); tone({ f0: 236, f1: 72, t: 'triangle', dur: 0.11, vol: 0.15 }); noise({ dur: 0.09, vol: 0.12, f: 640, f1: 150 }); } },
  graze:    { ms: 70,  dur: 0.1,  fn: () => tone({ f0: 2100, t: 'sine', dur: 0.045, vol: 0.1 }) },
  // X13b — L'ESQUIVE : un souffle clair qui GLISSE vers le haut (noise balayée)
  // + une note haute — la ruée s'ENTEND sans couvrir la rafale.
  dash:     { ms: 90,  dur: 0.2,  fn: () => { noise({ dur: 0.13, vol: 0.2, f: 700, f1: 3400 }); tone({ f0: 620, f1: 1400, t: 'sine', dur: 0.09, vol: 0.12 }); } },
  devour:   { ms: 70,  dur: 0.16, fn: () => tone({ f0: 320, f1: 640, t: 'sine', dur: 0.08, vol: 0.14 }) },
  ping:     { ms: 60,  dur: 0.14, fn: () => tone({ f0: 520, f1: 880, t: 'sine', dur: 0.06, vol: 0.12 }) }, // tir renvoyé par le MIROIR
  // X10a LE DÉFLECTEUR ATTRAPE UNE ORBE : le son satisfaisant du renvoi — un
  // « ding » métallique qui MONTE (deux partials dorés) + l'étincelle de bruit.
  deflect:  { ms: 90,  dur: 0.34, fn: () => { tone({ f0: 660, f1: 1320, t: 'triangle', dur: 0.09, vol: 0.2 }); tone({ f0: 990, f1: 1980, t: 'sine', dur: 0.14, vol: 0.14, at: 0.05 }); noise({ dur: 0.1, vol: 0.12, f: 2400, f1: 5200 }); } },
  powerup:  { ms: 80,  dur: 0.38, fn: () => { tone({ f0: 523, t: 'triangle', dur: 0.09, vol: 0.2 }); tone({ f0: 784, t: 'triangle', dur: 0.12, vol: 0.2, at: 0.09 }); } },
  // S3.6 : UN SON PAR FAMILLE de bonus — les armes sonnent MÉTALLIQUE, la
  // défense CRISTALLIN, les rares en GONG GRAVE. Le rate monte avec le niveau
  // d'un module (S1) : chaque palier s'entend avant de se voir.
  pickMetal: { ms: 60, dur: 0.22, fn: () => { tone({ f0: 1245, f1: 830, t: 'square', dur: 0.06, vol: 0.13 }); tone({ f0: 1865, t: 'square', dur: 0.045, vol: 0.07, at: 0.028 }); } },
  pickGlass: { ms: 70, dur: 0.32, fn: () => { tone({ f0: 1568, t: 'sine', dur: 0.12, vol: 0.15 }); tone({ f0: 2349, t: 'sine', dur: 0.16, vol: 0.1, at: 0.05 }); } },
  pickGong: { ms: 120, dur: 0.62, fn: () => { tone({ f0: 196, f1: 92, t: 'sine', dur: 0.42, vol: 0.3 }); tone({ f0: 392, t: 'triangle', dur: 0.16, vol: 0.09 }); noise({ dur: 0.24, vol: 0.1, f: 900, f1: 240 }); } },
  shieldHit: { ms: 60, dur: 0.24, fn: () => { tone({ f0: 540, f1: 260, t: 'triangle', dur: 0.14, vol: 0.28 }); noise({ dur: 0.08, vol: 0.18, f: 900 }); } },
  hurt:     { ms: 120, dur: 0.46, fn: () => { tone({ f0: 300, f1: 70, t: 'sawtooth', dur: 0.32, vol: 0.3 }); noise({ dur: 0.25, vol: 0.24, f: 700, f1: 180 }); } },
  bomb:     { ms: 200, dur: 0.78, fn: () => { noise({ dur: 0.6, vol: 0.38, f: 3000, f1: 90 }); tone({ f0: 240, f1: 36, t: 'sine', dur: 0.55, vol: 0.36 }); } },
  land:     { ms: 90,  dur: 0.36, fn: () => { tone({ f0: 150, f1: 55, t: 'sine', dur: 0.22, vol: 0.34 }); noise({ dur: 0.12, vol: 0.18, f: 500 }); } },
  whoosh:   { ms: 60,  dur: 0.42, fn: () => { tone({ f0: 850, f1: 170, t: 'sine', dur: 0.34, vol: 0.2 }); noise({ dur: 0.3, vol: 0.22, f: 1500 }); } }, // X16c : le « whoosh » du SAUT HYPERESPACE
  raidWarn: { ms: 200, dur: 0.55, fn: () => { noise({ dur: 0.42, vol: 0.15, f: 320, f1: 2600 }); tone({ f0: 84, f1: 210, t: 'sawtooth', dur: 0.42, vol: 0.1 }); } }, // X22 : les RÉACTEURS de l'escadrille — l'annonce du piqué (0,5 s)
  wave:     { ms: 300, dur: 0.52, fn: () => tone({ f0: 240, f1: 720, t: 'triangle', dur: 0.35, vol: 0.18 }) },
  bossWarn: { ms: 400, dur: 0.88, fn: () => { for (const at of [0, 0.4]) { tone({ f0: 138, t: 'square', dur: 0.26, vol: 0.26, at }); tone({ f0: 185, t: 'square', dur: 0.26, vol: 0.18, at }); } } },
  gameOver: { ms: 900, dur: 1.3,  fn: () => { tone({ f0: 420, f1: 90, t: 'sawtooth', dur: 0.8, vol: 0.22 }); tone({ f0: 316, f1: 70, t: 'sawtooth', dur: 0.95, vol: 0.18, at: 0.12 }); } },
  // X5b : L'ARCHITECTE annonce sa vague — la gorge du bas (bossWarn ×0,62 en
  // jeu), deux accords GRAVES qui ne relèvent pas d'un boss de palier.
  finalWarn: { ms: 500, dur: 1.4, fn: () => { for (const at of [0, 0.5]) { tone({ f0: 86, t: 'square', dur: 0.42, vol: 0.3, at }); tone({ f0: 115, t: 'square', dur: 0.42, vol: 0.2, at }); tone({ f0: 57, t: 'sine', dur: 0.6, vol: 0.34, at }); } } },
  // X5b : VICTOIRE — l'arpège montant de l'amélioration, en GRAND (quatre notes
  // + verre) : la run s'achève sur un accord, jamais sur un silence.
  victory: { ms: 900, dur: 1.6, fn: () => [523, 659, 784, 1047].forEach((f, i) => tone({ f0: f, t: 'triangle', dur: 0.3, vol: 0.22, at: i * 0.14 })) , },
  // Arpège montant : amélioration choisie entre deux vagues.
  upgrade:  { ms: 300, dur: 0.48, fn: () => [523, 659, 784].forEach((f, i) => tone({ f0: f, t: 'triangle', dur: 0.14, vol: 0.2, at: i * 0.09 })) },
  coin:     { ms: 80,  dur: 0.42, fn: () => { tone({ f0: 988, t: 'square', dur: 0.07, vol: 0.14 }); tone({ f0: 1319, t: 'square', dur: 0.22, vol: 0.14, at: 0.07 }); } },
  crystal:  { ms: 120, dur: 0.62, fn: () => { tone({ f0: 1319, t: 'sine', dur: 0.2, vol: 0.2 }); tone({ f0: 1976, t: 'sine', dur: 0.26, vol: 0.17, at: 0.08 }); tone({ f0: 2637, t: 'sine', dur: 0.34, vol: 0.12, at: 0.16 }); noise({ dur: 0.12, vol: 0.1, f: 6500 }); } }, // la cristallisation : verre qui monte
  ui:       { ms: 50,  dur: 0.12, fn: () => tone({ f0: 700, t: 'square', dur: 0.05, vol: 0.1 }) },
};

/** Nombre de voix SONORANT actuellement (dates de fin > maintenant) ; `set`
 *  restreint le compte à un groupe (X10e : les signatures de tir). */
function activeVoices(set) {
  if (!ac) return 0;
  const now = ac.currentTime;
  let n = 0;
  for (let i = 0; i < V_RING; i++) {
    if (vEnds[i] > now && (!set || set.has(vNames[i]))) n++;
  }
  return n;
}

/** Enregistre la fin prévue d'une voix dans l'anneau horodaté. */
function voiceStart(dur, name) {
  vEnds[vHead] = ac.currentTime + dur;
  vNames[vHead] = name ?? '';
  vHead = (vHead + 1) % V_RING;
}

/**
 * Joue un effet par son nom (no-op si muet, spam, contexte absent ou voix
 * saturées). `rate` ≠ 1 étire le pitch du buffer ; `gain` module le volume
 * (un seul « kill » par frame, plus fort quand la rafale serre — voir A5).
 */
export function play(name, rate = 1, gain = 1) {
  if (muted || !SFX[name]) return;
  const now = performance.now();
  if (now - (lastPlay[name] ?? -1e9) < SFX[name].ms) return; // anti-spam
  if (activeVoices() >= VOICE_CAP && !PRIORITY.has(name)) return; // saturation
  if (SHOOT_SET.has(name) && activeVoices(SHOOT_SET) >= SHOOT_CAP) return; // X10e : 6 voix de tir MAX
  lastPlay[name] = now;
  if (!ensure()) return;
  // X13f — QUANTIFICATION LÉGÈRE : la SIGNATURE de tir (X10e) s'aligne sur la
  // grille rythmique (double croche) — le tir « JOUE » avec la musique. Si le
  // prochain pas est trop loin (> 60 % d'une double croche), il part immédiat.
  let at = 0;
  const gr = SHOOT_SET.has(name) && musBus && ac.state === 'running' && player ? player.gridStep() : null;
  if (gr) { const d = gr.t - ac.currentTime; if (d >= 0 && d <= gr.spb * 0.6) at = d; } // X13f : grille du morceau VIVANT (X17c)
  const buf = buffers[name];
  if (buf) { // chemin nominal : UNE source + UN gain, le son est déjà écrit
    const src = ac.createBufferSource();
    src.buffer = buf;
    if (rate !== 1) src.playbackRate.value = rate; // pitch musical, durée étirée
    const g = ac.createGain();
    g.gain.value = gain * sfxVol; // 1 = volume cuit ; >1 quand la rafale monte
    src.connect(g).connect(master);
    const t0 = ac.currentTime + at; // X13f : la grille peut différer le départ
    src.start(t0);
    voiceStart(SFX[name].dur / (rate || 1) + at, name); // fin PRÉVUE — pas de callback
  } else {
    SFX[name].fn(); // buffer pas encore cuit : synthèse live (les ~2 premières frames)
  }
}

/** Coupe/remet le son ; renvoie l'état « muet » courant (mémorisé). */
export function toggleMuted() {
  muted = !muted;
  saveMuted(muted);
  return muted;
}

export function isMuted() {
  return muted;
}

/** Voix audio actives : pour l'overlay F3. */
export function voiceCount() {
  return activeVoices();
}

// ——— Synthèse bas niveau (sert AUSSI au pré-rendu hors écran) ———

/** Glissando + enveloppe : la brique de 90 % des effets. */
function tone(o) { // o = { f0, f1?, t (type), dur, vol, at? (décalage s) }
  const now = ac.currentTime + (o.at ?? 0);
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = o.t ?? 'square';
  osc.frequency.setValueAtTime(o.f0, now);
  if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1), now + o.dur);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime((o.vol ?? 0.2) * sfxVol, now + 0.008); // attaque crantée
  g.gain.exponentialRampToValueAtTime(0.0001, now + o.dur);
  osc.connect(g).connect(dest ?? master);
  osc.start(now);
  osc.stop(now + o.dur + 0.02);
}

/** Souffle filtré : impacts, explosions, bombes (fréquence de coupure balayée). */
function noise(o) { // o = { dur, vol, f, f1?, ft? (type filtre), at? }
  const now = ac.currentTime + (o.at ?? 0);
  const src = ac.createBufferSource();
  src.buffer = noiseBuf; // LE buffer partagé (un seul remplissage au chargement)
  src.loop = true;
  const flt = ac.createBiquadFilter();
  flt.type = o.ft ?? 'bandpass';
  flt.frequency.setValueAtTime(o.f ?? 1200, now);
  if (o.f1) flt.frequency.exponentialRampToValueAtTime(Math.max(40, o.f1), now + o.dur);
  flt.Q.value = 0.8;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(o.vol ?? 0.2, now + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, now + o.dur);
  src.connect(flt).connect(g).connect(dest ?? master);
  src.start(now, Math.random() * 0.5); // décalage aléatoire : chaque « chut » est neuf
  src.stop(now + o.dur + 0.02);
}

let dest = null; // destination de routage : null en jeu, hors-écran au pré-rendu

/** Crée (une fois) le contexte audio + LE buffer de bruit partagé, puis étale. */
function ensure() {
  if (ac) {
    if (ac.state === 'suspended') ac.resume(); // politiques autoplay rigolotes
    return true;
  }
  const AC = window.AudioContext ?? window.webkitAudioContext;
  if (!AC) return false; // navigateur sans WebAudio : on joue en silence
  ac = new AC();
  master = ac.createGain();
  master.gain.value = 0.5; // marge : plusieurs effets se superposent
  limiter = ac.createDynamicsCompressor(); // X13f : LE LIMITEUR du bus maître —
  limiter.threshold.value = -9;            // la rafale + le kick ne saturent
  limiter.knee.value = 8;                  // jamais (le mixage du genre tient)
  limiter.ratio.value = 10;
  limiter.attack.value = 0.004;
  limiter.release.value = 0.16;
  master.connect(limiter);
  anA = ac.createAnalyser();   // X17c : L'ANALYSER DE BANC sur la destination —
  anA.fftSize = 2048;          // le banc mesure la sortie FINALE (pic/RMS) ICI.
  limiter.connect(anA);        // pass-through : le son rejoint quand même la sortie
  anA.connect(ac.destination);

  const len = ac.sampleRate; // 1 s de bruit blanc — UN SEUL buffer, partagé par
  noiseBuf = ac.createBuffer(1, len, ac.sampleRate); // tous les effets et tous
  const data = noiseBuf.getChannelData(0);           // les pré-rendus hors écran
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

  startPrewarm(); // un effet par frame : le clic sur JOUER ne prend RIEN
  startMusic();   // X10e : l'ambiance naît avec le premier geste (mémorisée)
  return true;
}

// ——— Pré-rendu ÉTALÉ : la file commence par ce qui compte en combat —————
const PREWARM_ORDER = ['kill', 'pop', 'enemyHit', 'shoot', 'shootTri', 'shootCer', 'shootCar', 'shootHex', 'shootSpi', 'coreHit', 'graze', 'powerup',
  'ping', 'devour', 'shieldHit', 'land', 'whoosh', 'wave', 'bossWarn', 'coin', 'upgrade',
  'ui', 'hurt', 'bomb', 'killBig', 'boom', 'gameOver', 'finalWarn', 'victory']; // X5b : l'Architecte et la victoire cuisent eux aussi · PW1 §5 : le boom des élites cuit lui aussi

function startPrewarm() {
  const pump = () => {
    if (!ac) return; // contexte refermé entre-temps : on s'arrête proprement
    const name = PREWARM_ORDER[prewarmI];
    if (name === undefined) return; // file vidée : plus rien à faire
    renderSfx(name);                // UN effet par frame, rendu asynchrone ailleurs
    prewarmI++;
    requestAnimationFrame(pump);
  };
  let prewarmI = 0; // (capturé par la fermeture : avancé à chaque passe)
  requestAnimationFrame(pump);
}

/** Rend UN effet dans un OfflineAudioContext qui partage noiseBuf. */
function renderSfx(name) {
  const OC = window.OfflineAudioContext ?? window.webkitOfflineAudioContext;
  if (!OC) return; // repli : synthèse live dans play()
  const sr = ac.sampleRate;
  const oc = new OC(1, Math.max(64, Math.ceil(sr * SFX[name].dur)), sr);
  const prevAc = ac;
  ac = oc;              // tone()/noise() écrivent ICI maintenant…
  dest = oc.destination; // …vers la destination hors écran (noiseBuf est partagé)
  SFX[name].fn();
  ac = prevAc;
  dest = null;          // retour au routage « en jeu »
  oc.startRendering().then((b) => { buffers[name] = b; });
}

import { createMusicPlayer, renderMusicSlice, setDflDrums } from './music-gtr.js';

// ——— X17c : MUSIQUE GUITARE (Karplus-Strong) — la musique EST composée ———
// Retour joueur (X17b) : « les musiques saturent de fou, c'est inaudible ».
// TOUTE la musique X17b (guitares synthétiques, drop D/C, blast beats) est
// SUPPRIMÉE : elle vit dans src/music-gtr.js — le moteur Karplus-Strong et les
// 6 morceaux de sons-claude/ (heroique, heroique2, boss, calme, final + TURBO
// en M1 — le thème « plus rock » DES VAGUES), PORTÉS tels quels, joués par UN
// rig par morceau branché sur LE bus musique.
// Ce qui reste ici : LES EFFETS SONORES (SFX) au-dessus, l'API publique de
// musique (mêmes fonctions, mêmes noms — main.js ne bouge pas), le mixage
// (−6 dB + compresseur-limiteur doux : PLUS D'ÉCRÊTAGE, jamais) et le hook de
// banc window.__musicBench (AnalyserNode sur ctx.destination).

export const MUS_DUCK = 0.5; // −6 dB : la musique vit SOUS les effets (mixage conservé)

let musMix = null;   // entrée du bus musique : les rigs s'y branchent (−6 dB)
let musComp = null;  // X17c : compresseur-limiteur doux (seuil −3, ratio 12, attaque 3 ms)
let musFilt = null;  // passe-bas : OUVERT en jeu, 600 Hz en PAUSE (il filtre, il ne coupe pas)
let musPause = null; // X17c §3 : mort du joueur / pause → fondu 0,6 s (pas de coupure sèche)
let musBus = null;   // volume MUSIQUE (réglable séparément — menu pause)
let musVol = loadMusicVol();
let sfxVol = loadSfxVol(); // U2 §3 : le volume des EFFETS — module CHAQUE gain
let player = null;   // X17c : LE joueur de musique (music-gtr.js) — un rig par morceau
let anA = null;      // X17c : AnalyserNode sur la destination — le banc mesure ICI (pic/RMS)

// État gathered AVANT le premier geste (rejoué par player.start au boot) :
let preSec = 1, preBoss = null, preCalm = false;

// ——— L'API PUBLIQUE DE MUSIQUE (mêmes fonctions, mêmes noms qu'en X17b) ———
// Chaque appel ENREGISTRE l'état puis le REJOUCE au joueur — avant le premier
// geste (ac null), seul l'état attend ; main.js ne change RIEN.

export function musicSector(i, hot, waveN) {
  preSec = i | 0;
  if (player) player.sector(i, hot, waveN);
}

export function musicBoss(on, archi) {
  preBoss = [!!on, !!archi];
  if (player) player.boss(on, archi);
}

/** MU2 : LE THÈME DE BOSS DE L'ÉTAGE (titan / abysse / soleil) — posé À L'APPARITION
 *  du boss (avant ou avec musicBoss(true)) ; l'Architecte garde 'final'. */
export function musicSetBossTheme(key) { if (player) player.setBossTheme(key); }
/** PW2 (v0.52.1) — LA DÉFERLANTE : la couche de batterie monte d'un cran
 *  (le setter vit dans music-gtr.js ; n'importe quel morceau le peut). */
export function musicDefl(on) { setDflDrums(!!on); }

/** Une phase du boss retombe : X17c §2 — ARCHITECTE, la DERNIÈRE phase passe
 *  le morceau `final` de 128 à 140 BPM (dès la mesure suivante). */
export function musicPhase(n) { if (player) player.phase((n | 0) || 1); }

/** Le boss MEURT : X17c §3 — le galop s'arrête, le grand accord de LA MAJEUR
 *  sonne, le morceau suivant (calme OU vague) entre 0,8 s plus tard. */
export function musicEndBoss() { if (player) player.endBoss(); }

export function musicCalm(on) {
  preCalm = !!on;
  if (player) player.calm(on);
}

/** X13f : la PAUSE FILTRE les aigus (passe-bas 600 Hz) + X17c §3 : fondu
 *  0,6 s — la musique respire sous le voile, prête à repartir. */
export function musicPaused(on) {
  if (!musFilt || !ac) return;
  const t = ac.currentTime;
  musFilt.frequency.setTargetAtTime(on ? 600 : 19000, t, 0.09);
  musPause.gain.cancelScheduledValues(t);
  musPause.gain.setValueAtTime(musPause.gain.value, t);
  musPause.gain.linearRampToValueAtTime(on ? 0.25 : 1, t + 0.6);
}

/** L'INTENSITÉ DYNAMIQUE — affectations nues (zéro allocation). X17c : plus de
 *  bus lead à doser (`comboN`/`enrage` gardés pour musicState) ; `hpFrac` ≤ 0,5
 *  ARME LA CASSURE du boss — elle s'ouvre à la fin de la mesure en cours. */
export function musicDynamics(comboN, enrage, hpFrac = 1) {
  if (player) player.dynamics(comboN | 0, !!enrage, hpFrac);
}

/** Nœuds de musique VIVANTS — le rapport de banc les mesure : stables ? */
export function musicNodes() { return player ? player.stats().noeuds : 0; }

/** Pic de nœuds (diagnostic : la polyphonie dérive-t-elle ?). */
export function musicPeak() { return player ? player.stats().pic : 0; }

/** L'ÉTAT DU JOUEUR (diagnostic du banc) : quel morceau sonne, la cassure est
 *  armée ?, la taille du cache de cordes, les MISS de pré-calcul. Lecture pure. */
export function musicState() {
  const st = player ? player.stats() : {
    mode: preCalm ? 'calm' : (preBoss && preBoss[0] ? (preBoss[1] ? 'archi' : 'boss') : 'wave'),
    pend: null, bpm: 0, lead: false, enrage: false, calm: preCalm,
    boss: !!(preBoss && preBoss[0]), sec: preSec, brk: 0, lvl: 0, noeuds: 0, pic: 0, cordes: 0, misses: 0,
  };
  return { ...st, vol: +musVol.toFixed(2) };
}

/** SON1 : LA RÈGLE UNIQUE en sonde — window.__musicState() pour vérifier que
 *  UN SEUL morceau sonne : { actif, enFondu: [clés], notesPlanifiées }. */
window.__musicState = () => (player ? player.son1() : { actif: null, nbActifs: 0, enFondu: [], notesPlanifiées: 0 });

/** Volume MUSIQUE (0…1, mémorisé — séparé des effets). Le slider de pause.
 *  Le −10 dB du mixage (MUS_DUCK) vit SUR musMix : le slider marche toujours. */
export function setMusicVol(v) {
  musVol = Math.max(0, Math.min(1, v));
  saveMusicVol(musVol);
  if (musBus) musBus.gain.setTargetAtTime(musVol * musVol, ac.currentTime, 0.05);
}

export function getMusicVol() {
  return musVol;
}

/** U2 §3 — VOLUME DES EFFETS (0…1, mémorisé) : le slider de la PAUSE vit à
 *  côté du volume musique ; il module chaque effet (buffers comme live). */
export function setSfxVol(v) {
  sfxVol = Math.max(0, Math.min(1, v));
  saveSfxVol(sfxVol);
}

export function getSfxVol() {
  return sfxVol;
}

/** X13f : ENREGISTRE la sortie du bus maître (après le limiteur) — l'outil
 *  tools/x13f-audio.cjs en fait les WAV que le directeur écoute. Mono,
 *  PCM brut : le routage revient comme il était à la fin. */
export function capture(seconds = 20) {
  return new Promise((resolve) => {
    if (!ac || !master || !limiter) { resolve(null); return; }
    const proc = ac.createScriptProcessor(2048, 1, 1);
    const want = Math.max(1, Math.ceil(seconds * ac.sampleRate));
    const buf = new Float32Array(want);
    let got = 0;
    limiter.disconnect();          // le bus maître passe PAR LE CAPTEUR…
    limiter.connect(proc);
    proc.connect(ac.destination);  // …qui l'entend aussi (ScriptProcessor exige sa sortie)
    proc.onaudioprocess = (e) => {
      const d = e.inputBuffer.getChannelData(0);
      buf.set(d.subarray(0, Math.max(0, want - got)), got);
      got += d.length;
      if (got >= want) {
        proc.onaudioprocess = null;
        proc.disconnect();
        limiter.connect(anA || ac.destination); // le routage revient — rien n'a bougé
        resolve({ buf, rate: ac.sampleRate });
      }
    };
  });
}

/** X17c : RENDU HORS LIGNE d'un extrait de musique — le MÊME moteur que en
 *  jeu (music-gtr.js), le même mixage (−6 dB + compresseur-limiteur). Le banc
 *  en fait les WAV que le directeur écoute. `mode` : 'wave' (= TURBO depuis
 *  M1, le thème « plus rock » des vagues) | 'turbo' | 'wave2'/'heroique'/
 *  'heroique2' (les anciens morceaux, gardés pour les bancs) | 'boss' |
 *  'archi' | 'calm' | 'transitions'
 *  (LA démo validée par le joueur) ; opts.hp ≤ 0,5 → le boss RACONTÉ (galop,
 *  cassure, thème à deux guitares) ; opts.archiPhase ≥ 3 → 'archi' ACCÉLÈRE à
 *  140 BPM dès la mesure 8 (comme en jeu, via musicPhase(3)). */
export function renderMusicOff(seconds = 20, mode = 'wave', opts = {}) {
  const OC = window.OfflineAudioContext ?? window.webkitOfflineAudioContext;
  if (!OC || !ac) return Promise.resolve(null); // sans contexte vivant : pas de sampleRate
  const rate = ac.sampleRate;
  const oc = new OC(2, Math.max(64, Math.ceil(seconds * rate)), rate); // STÉRÉO : la largeur du double
  const gMix = oc.createGain();
  gMix.gain.value = MUS_DUCK; // −6 dB — LE MÊME mixage qu'en jeu
  const gComp = oc.createDynamicsCompressor(); // compresseur-limiteur doux (identique au jeu)
  gComp.threshold.value = -3; gComp.knee.value = 6; gComp.ratio.value = 12;
  gComp.attack.value = 0.003; gComp.release.value = 0.25;
  gMix.connect(gComp); gComp.connect(oc.destination);
  renderMusicSlice(oc, gMix, mode, seconds, opts);
  return oc.startRendering().then((b) => ({ buf: b.getChannelData(0), rate }));
}

/** Démarre la musique (UNE fois — appelé par ensure() au premier geste).
 *  Câblage X17c : RIGS (music-gtr.js) → musMix (−6 dB — MUS_DUCK conservé) →
 *  COMPRESSEUR-LIMITEUR doux (seuil −3 dB, ratio 12, attaque 3 ms : les rendus
 *  bruts pic à ≈ +2 dB n'écrêtent JAMAIS, SFX compris) → filtre PAUSE → fondu
 *  pause/mort (0,6 s) → slider mémoire → master → LIMITEUR → ANALYSER (banc)
 *  → destination. Un seul rig par morceau ; ≤ 2 vivants le temps d'un fondu. */
function startMusic() {
  musMix = ac.createGain();
  musMix.gain.value = MUS_DUCK; // −6 dB : la musique vit SOUS les effets (conservé)
  musComp = ac.createDynamicsCompressor(); // X17c : AUCUNE saturation numérique —
  musComp.threshold.value = -3;            // les rendus bruts dépassent 0 dBFS :
  musComp.knee.value = 6;                  // −6 dB À L'ENTRÉE puis compression
  musComp.ratio.value = 12;                // douce ⇒ la sortie ne sature jamais.
  musComp.attack.value = 0.003;
  musComp.release.value = 0.25;
  musFilt = ac.createBiquadFilter(); // X13f : la PAUSE filtre (600 Hz), elle ne coupe pas
  musFilt.type = 'lowpass';
  musFilt.frequency.value = 19000; // OUVERT — la PAUSE le refermera
  musFilt.Q.value = 0.5;
  musPause = ac.createGain(); // X17c §3 : mort du joueur / pause → fondu 0,6 s
  musPause.gain.value = 1;
  musBus = ac.createGain();
  musBus.gain.value = musVol * musVol; // courbe perceptuelle (carré) — slider mémorisé
  musMix.connect(musComp); musComp.connect(musFilt); musFilt.connect(musPause);
  musPause.connect(musBus); musBus.connect(master);

  player = createMusicPlayer(ac, musMix); // UN rig par morceau — sur LE bus musique
  player.start(preCalm, preBoss);         // replay de l'état gatheré avant le geste

  // X17c — LE HOOK DE BANC : AnalyserNode SUR ctx.destination (la sortie
  // FINALE, musique + SFX) : pic < −1 dBFS visé, aucun écrêtage, RMS musique
  // ≈ −18 dBFS. La sonde l'écrira côté Claude — rien n'est lancé ici.
  window.__musicBench = {
    analyser: () => anA,
    stats: () => (player ? player.stats() : null),
    cacheMB: () => +(player ? player.cacheMB() : 0).toFixed(1), // mémoire des cordes (vise < 40 Mo)
    measure(seconds = 4) { // pic / RMS / écrêtages mesurés sur la destination
      return new Promise((resolve) => {
        if (!anA) { resolve(null); return; }
        const n = anA.fftSize, buf = new Float32Array(n);
        let peak = 0, sum = 0, cnt = 0, clip = 0;
        const t0 = performance.now();
        const id = setInterval(() => {
          anA.getFloatTimeDomainData(buf);
          for (let i = 0; i < n; i++) { const a = Math.abs(buf[i]); if (a > peak) peak = a; if (a >= 0.999) clip++; sum += buf[i] * buf[i]; cnt++; }
          if (performance.now() - t0 >= seconds * 1000) {
            clearInterval(id);
            resolve({ peak: +peak.toFixed(4), peakDb: +(20 * Math.log10(peak || 1e-6)).toFixed(2), rmsDb: +(10 * Math.log10(sum / cnt || 1e-6)).toFixed(2), clips: clip });
          }
        }, 20);
      });
    },
  };
}

// Premier geste = déverrouillage (les clics/touches du menu valent coup).
for (const ev of ['pointerdown', 'keydown']) {
  window.addEventListener(ev, () => ensure());
}
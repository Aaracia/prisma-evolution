// ——— X23 CAPTURES : L'ÉCRAN PLEIN, LE BOUTON « ESCADRILLE » PRÊT, LE PIQUÉ ——
// · docs/x23-vague.png            — l'ÉCRAN PLEIN en vague 8 : le STREAM (au
//   fil des morts) tient l'aire — plus de « vague dans la vague » avec attente.
// · docs/x23-escadrille-prete.png — le bouton « ✈ ESCADRILLE » du HUD PRÊT
//   (pulsation DORÉE — la jauge d'appel pleine, le joueur appelle).
// · docs/x23-escadrille.png       — LE PIQUÉ EN COURS : la meute en V traverse,
//   les tirs ennemis s'effacent sur son passage.
// RENDU (pas de &norender). Usage : node tools/x23-shot.cjs [port=8095]
const { runPool, gotoReady } = require('./pool.cjs');

const PORT = Number((process.argv.find((a) => a.startsWith('port=')) ?? 'port=8095').slice(5));
const SHOTS = [
  // — t ≥ 6 s de jeu : le stream a REMPLI l'aire et les bandeaux (secteur/élite)
  //   sont TOMBÉS — `en` seul tombait avant l'entrée visuelle des vagues.
  { name: 'vague', wave: 8, speed: 2, aim: true, file: 'docs/x23-vague.png',
    when: (p) => (p.t ?? 0) >= 6 && (p.en ?? 0) >= 35 && !(p.rdx ?? 0), why: 'l\'écran PLEIN en vague 8 — le stream tient l\'aire' },
  // — t ≥ 6 : des ennemis À L'ÉCRAN derrière le bouton PRÊT (la jauge pleine
  //   tient : sans &aim personne ne l'appelle) — pulsation dorée VISIBLE.
  { name: 'escadrille-prete', wave: 8, speed: 2, aim: false, heroes5: true, file: 'docs/x23-escadrille-prete.png',
    when: (p) => (p.t ?? 0) >= 6 && (p.rga ?? 0) >= 1 && !(p.rdx ?? 0), why: 'le bouton « ESCADRILLE » PRÊT — pulsation dorée (jauge pleine)' },
  // — heroes5 OBLIGATOIRE : la sonde lit raidX[2] = LE CHEF (le cœur du V des
  // CINQ) — sans les cinq héros engagés, l'index 2 ne vole jamais et rcx reste à 0.
  // — t ≥ 6 : le PREMIER appel part vide (jauge prepote) ; on capture un appel
  //   ULTÉRIEUR (&aim : la jauge se refait) — DES ENNEMIS DANS L'AIRE.
  // — DÉLECTION PAR LE MOUVEMENT (p, prev) : en entrée VERTICALE les couloirs
  //   sont FIGÉS (rcx constant, la meute monte) — le V se noyait dans l'aire ;
  //   on ne capture que la TRAVERSE HORIZONTALE (|Δrcx| ≥ 25 px entre deux
  //   sondes — la meute balaie W=600) CHEF EN PLEIN CHAMP (140-470), le V
  //   en TRAÎNE (±68 px) ENTIER dans l'aire.
  { name: 'escadrille', wave: 8, speed: 2, aim: true, heroes5: true, file: 'docs/x23-escadrille.png',
    when: (p, prev) => (p.t ?? 0) >= 6 && (p.rdx ?? 0) === 1 && prev && (prev.rdx ?? 0) === 1
      && Math.abs((p.rcx ?? -999) - (prev.rcx ?? -999)) > 25
      && (p.rcx ?? -1) > 140 && (p.rcx ?? -1) < 470,
    why: 'le PIQUÉ en cours — la meute en V traverse l\'écran' },
];

/** UNE capture : on joue jusqu'à la condition, puis LA PAGE part en PNG —
 *  l'ÉCRAN PLEIN (HUD compris : le bouton doit SE VOIR), école x21/x22-shot. */
async function shoot(ctx, shot, deadline) {
  const { page, log } = ctx;
  await gotoReady(page, `http://localhost:${PORT}/?bench&wave=${shot.wave}${shot.aim ? '&aim' : ''}&speed=${shot.speed}`);
  await page.evaluate(() => document.querySelector('#play-btn').click());
  if (shot.heroes5) await page.evaluate(() => window.__x18hero5()); // les CINQ héros engagés → l'appel est PRÊT
  const t0 = Date.now();
  let ok = false;
  let prev = null; // X23 : la sonde PRÉCÉDENTE — `when` peut ainsi lire un MOUVEMENT
  while (Date.now() - t0 < 240_000 && Date.now() < deadline) {
    const p = await page.evaluate(() => window.__probe()).catch(() => null);
    if (p && shot.when(p, prev)) { ok = true; break; }
    prev = p;
    await new Promise((r) => setTimeout(r, 120));
  }
  if (!ok) { log(`📷 ${shot.name} — CONDITION MANQUÉE (${shot.why})`); return { ...shot, ok: false }; }
  await page.screenshot({ path: shot.file }); // LA PAGE ENTIÈRE : HUD + bouton + aire de jeu
  log(`📷 ${shot.name} → ${shot.file} (${shot.why}) en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return { ...shot, ok: true };
}

(async () => {
  const T0 = Date.now();
  const res = await runPool(SHOTS.map((s) => ({ name: s.name, run: (ctx) => shoot(ctx, s, T0 + 420_000) })),
    { port: PORT, protocolTimeout: 420_000 });
  const bad = res.filter((r) => !r.ok).length;
  console.log(bad ? `X23 — ${bad} capture(s) MANQUÉE(s)` : 'X23 — captures OK');
  process.exit(bad ? 1 : 0);
})();

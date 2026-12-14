// ——— X23c CAPTURES : LA FORGE EN ACHAT AUTO · LES ÉLITES SANS CERCLES · LE JET —
// · docs/x23c-forge.png    — vague 2 : panneau FORGE OUVERT, ACHAT AUTO ALLUMÉ
//   (.on — le défaut X23c) et les lignes déjà PAYÉES par le pilote (l'or se
//   dépense tout seul : niveaux > 0, bourse entamée).
// · docs/x23c-ennemis.png  — vague 12 (ère RÉALISTE) : plusieurs élites et
//   affixes À L'ÉCRAN — AUCUN CERCLE (ni anneau, ni disque d'aura, ni bulle) ;
//   la rareté se lit au LISÉRÉ / à la TEINTE + l'étiquette.
// · docs/x23c-flamme.png   — BÉLIER (&ship=belier) en vague 8 avec l'évolution
//   FLAMMES (&evo=flammes) : le JET ANIMÉ allumé sur des ennemis (additif,
//   couleurs naturelles du feu) — l'onde de choc, elle, garde son cône.
// RENDU (pas de &norender) — école x23b-shot.cjs. Usage : node tools/x23c-shot.cjs [port=8096]
const { runPool, gotoReady } = require('./pool.cjs');

const PORT = Number((process.argv.find((a) => a.startsWith('port=')) ?? 'port=8096').slice(5));
const SHOTS = [
  // — LA FORGE : vague 2, le pilote a déjà ACHETÉ (ACHAT AUTO = défaut X23c).
  //   On ouvre le panneau (__openAtelier) puis LA PAGE part en PNG.
  { name: 'forge', wave: 2, speed: 2, aim: true, file: 'docs/x23c-forge.png', openAtelier: true,
    when: (p) => (p.t ?? 0) >= 8 && (p.wave ?? 0) >= 2,
    why: 'vague 2 — panneau forge OUVERT, ACHAT AUTO allumé, or dépense tout seul' },
  // — LES ÉLITES SANS CERCLES : vague 12 = ère RÉALISTE (esr/esn : le néon de
  //   repli doit TOMBÉ — esn 0) et des élites/affixes présents (lc = ennemis
  //   à rareté ou boss À L'ÉCRAN). « Aucun cercle » se VOCABULE sur le PNG.
  { name: 'ennemis', wave: 12, speed: 2, aim: true, file: 'docs/x23c-ennemis.png',
    when: (p) => (p.t ?? 0) >= 8 && (p.en ?? 0) >= 15 && (p.lc ?? 0) >= 2 && (p.esn ?? 9) === 0,
    why: "vague 12 — élites + affixes À L'ÉCRAN, aucun cercle (teinte/liseré + étiquette)" },
  // — LE JET DU BÉLIER : évolution FLAMMES forcée au démarrage (&evo) — le
  //   pilote &aim tire EN CONTINU : le jet est ALLUMÉ sur la photo.
  { name: 'flamme', wave: 8, speed: 2, aim: true, ship: 'belier', evo: 'flammes', file: 'docs/x23c-flamme.png',
    when: (p) => (p.t ?? 0) >= 8 && (p.en ?? 0) >= 6,
    why: 'Bélier vague 8 — lance-flammes allumé sur des ennemis (jet animé X23c)' },
];

/** UNE capture : on joue jusqu'à la condition, puis LA PAGE part en PNG. */
async function shoot(ctx, shot, deadline) {
  const { page, log } = ctx;
  let url = `?bench&wave=${shot.wave}&speed=${shot.speed}`;
  if (shot.aim) url += '&aim';
  if (shot.ship) url += `&ship=${shot.ship}`;
  if (shot.evo) url += `&evo=${shot.evo}`;
  await gotoReady(page, `http://localhost:${PORT}/${url}`);
  await page.evaluate(() => document.querySelector('#play-btn').click());
  const t0 = Date.now();
  let ok = false;
  while (Date.now() - t0 < 240_000 && Date.now() < deadline) {
    const p = await page.evaluate(() => window.__probe()).catch(() => null);
    if (p && shot.when(p)) { ok = true; break; }
    await new Promise((r) => setTimeout(r, 120));
  }
  if (!ok) { log(`📷 ${shot.name} — CONDITION MANQUÉE (${shot.why})`); return { ...shot, ok: false }; }
  if (shot.openAtelier) { // le panneau FORGE s'ouvre — puis on laisse une frame peindre
    await page.evaluate(() => window.__openAtelier());
    await new Promise((r) => setTimeout(r, 400));
  }
  await page.screenshot({ path: shot.file }); // LA PAGE ENTIÈRE : HUD + panneau ou aire de jeu
  log(`📷 ${shot.name} → ${shot.file} (${shot.why}) en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return { ...shot, ok: true };
}

(async () => {
  const T0 = Date.now();
  const res = await runPool(SHOTS.map((s) => ({ name: s.name, run: (ctx) => shoot(ctx, s, T0 + 540_000) })));
  for (const r of res) console.log(`${r.ok ? '✓' : '✗'} ${r.name} → ${r.file}`);
  console.log(`Captures X23c finies en ${((Date.now() - T0) / 1000).toFixed(0)} s.`);
})();

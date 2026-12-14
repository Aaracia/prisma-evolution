// ——— X14e — MULT-CHECK : LE DPS DU VAISSEAU SANS PUIS AVEC CHAQUE SOURCE ———
// (tools/mult-check.cjs) : pour chaque vaisseau, LE STAND DE TIR X14d (build
// moyen, cible unique — la mesure DÉTERMINISTE) rejoué SANS puis AVEC CHAQUE
// source de progression. Rapport : DPS(après)/DPS(avant) PAR source × vaisseau.
// ÉCHEC si une source ne porte PAS la flotte à ≥ 60 % du rythme de la FLÈCHE.
// Usage : node tools/mult-check.cjs [quick] [port=8080]   (`quick` : 2 vaisseaux)
// ——— X16o : BANCS RAPIDES ——————————————————————————————————————————————
// · SIMULATION SEULE PAR DÉFAUT (`&norender` — le stand vit dans update(),
//   aucune image dessinée) ; `RENDER=1` garde le chemin rendu.
// · PARALLÈLE : PHASE 1 = les RÉFÉRENCES (un job par vaisseau), PHASE 2 =
//   les mesures (ship × source) — le tout réparti dans tools/pool.cjs (jusqu'à
//   4 navigateurs, `PAR=n`) ; le tableau final garde l'ORDRE sources × vaisseaux.
// · LIMITE : 120 s par mesure + mur GLOBAL de 20 MIN (`WALL_MAX`).
const { runPool, gotoReady, MAX_PAR } = require('./pool.cjs');
const fs = require('fs');
const path = require('path');

const SHIPS = ['fleche', 'ricochet', 'traqueur', 'demolisseur', 'belier', 'essaim']; // ordre du designer
const QUICK = process.argv[2] === 'quick';
if (QUICK) SHIPS.splice(2); // flèche + ricochet — le plumbing d'abord
const PORT_ARG = process.argv.find((a) => a.startsWith('port='));
const PORT = Number(PORT_ARG ? PORT_ARG.slice(5) : '8080');
const OUT = path.join(__dirname, '../docs/mult-check-x14e.json');
const NR = !process.env.RENDER; // X16o : SIMULATION SEULE par défaut
const WALL_MAX = Math.max(60, parseInt(process.env.WALL_MAX ?? '1200', 10) || 1200); // X16o : 20 min

// ——— LES SOURCES (table lue DANS main.js SRC_APPLY + les paramètres existants) —
// [id, libellé, query supplémentaire]. `&aim` : le pilote lance les compétences
// dès que la mana prête (sans lui, le stand ne déclenche JAMAIS un skill).
const SOURCES = [
  ['atl-canon', 'ATELIER canon +20 (dégâts ×7)', '&src=atl-canon'],
  ['atl-cadence', 'ATELIER cadence +30 (×1,81)', '&src=atl-cadence'],
  ['atl-armement', 'ATELIER armement +20 (×8 aux héros engagés)', '&src=atl-armement'],
  ['hero', 'HÉROS au palier 25 (dégâts vaisseau ×2)', '&src=hero'],
  ['skill-frappe', 'COMPÉTENCE 1 FRAPPE niv.3 (&aim)', '&src=skill-frappe&aim'],
  ['skill-midas', 'COMPÉTENCE 2 MAIN D\'OR niv.3 (or — attendu ×1)', '&src=skill-midas&aim'],
  ['skill-clone', 'COMPÉTENCE 3 CLONE niv.3 (&aim)', '&src=skill-clone&aim'],
  ['skill-cri', 'COMPÉTENCE 4 CRI niv.3 (ailiers — attendu ×1)', '&src=skill-cri&aim'],
  ['tree-dmg', 'ARBRE AFFÛTAGE niv.3 (dégâts ×1,15)', '&src=tree-dmg'],
  ['tree-cad', 'ARBRE TIR PRESSÉ niv.3 (cadence ×1,24)', '&src=tree-cad'],
  ['tree-crit', 'ARBRE CRITIQUE niv.3 (+9 % crit)', '&src=tree-crit'],
  ['relique', 'RELIQUES +50 ◆ (dégâts ×2)', '&src=relique'],
  ['carte-puissance', 'CARTE PUISSANCE épique (dégâts ×1,5)', '&cards=puissance&stacks=3'],
  ['carte-cadence', 'CARTE CADENCE épique (cadence ×1,4)', '&cards=cadence&stacks=3'],
  ['combo', 'COMBO ×8 posé (score — attendu ×1 en DPS)', '&src=combo'],
  ['maitrise', 'MAÎTRISE niv.1 → MAX (avant/après dédiés)', '&mast='],
];
const BAND = 0.6; // un vaisseau tient ≥ 60 % du rapport de la Flèche

/** UNE mesure stand (UNE page du pool) → DPS (window.__standResult). */
async function dps(ctx, query, deadline) {
  const { page, port, log } = ctx;
  if (Date.now() > deadline) { log('MUR GLOBAL (20 min) — mesure sautée'); return null; }
  const url = `http://localhost:${port}/?bench&stand&build=moyen&cible=single${query}${NR ? '&norender' : ''}`;
  await gotoReady(page, url);
  await page.evaluate(() => document.querySelector('#play-btn').click());
  try {
    await page.waitForFunction(() => window.__standResult && window.__standResult.done,
      { timeout: 120_000, polling: 500 });
  } catch { log(`PAS DE RÉSULTAT : ${url.slice(-70)} ⚠`); return null; }
  const r = await page.evaluate(() => window.__standResult);
  return r ? r.dps : null;
}

(async () => {
  const T0 = Date.now();
  const deadline = T0 + WALL_MAX * 1000; // X16o : LE PLAFOND GLOBAL DU BANC

  // ——— LES LIGNES ATTENDUES (ordre STABLE : vaisseaux × sources) ——————————
  // `maitrise` : son « avant » est une MESURE DÉDIÉE (niv.1) et son « après »
  // EST la référence ; toute autre source : avant = LA référence du vaisseau.
  const cells = []; // { ship, id } — l'ordre de la table finale
  for (const ship of SHIPS) for (const [id] of SOURCES) cells.push({ ship, id });

  // ——— UN SEUL POOL : les RÉFÉRENCES + TOUTES les mesures « après » ——————
  // (aucune dépendance D'EXÉCUTION : les lignes se câblent APRÈS, par index.)
  const refJobs = SHIPS.map((ship) => ({ ship, id: null, query: `&ship=${ship}` }));
  const measJobs = [];
  for (const ship of SHIPS) {
    for (const [id, , q] of SOURCES) {
      if (id === 'maitrise') measJobs.push({ ship, id, query: `&ship=${ship}&mast=1` }); // l'« avant » dédié
      else measJobs.push({ ship, id, query: `&ship=${ship}${q}` });                       // l'« après »
    }
  }
  const allJobs = [...refJobs, ...measJobs];
  let errsTotal = 0;
  const res = await runPool(allJobs.map((m) => ({
    name: m.id ? `${m.ship}/${m.id}` : `réf ${m.ship}`,
    run: async (ctx) => { const v = await dps(ctx, m.query, deadline); errsTotal += ctx.errs.length; return v; },
  })), { port: PORT });

  const refs = new Map(SHIPS.map((ship, i) => [ship, res[i] ?? null]));
  const meas = new Map(measJobs.map((m, i) => [`${m.ship}|${m.id}`, res[refJobs.length + i] ?? null]));

  const rows = new Map(); // `${ship}|${srcId}` → { before, after, ratio }
  for (const c of cells) {
    const ref = refs.get(c.ship);
    let before, after;
    if (c.id === 'maitrise') { before = meas.get(`${c.ship}|maitrise`); after = ref; }
    else { before = ref; after = meas.get(`${c.ship}|${c.id}`); }
    const ratio = before > 0 && after != null ? after / before : null;
    rows.set(`${c.ship}|${c.id}`, { before, after, ratio });
    console.log(`▶ ${c.ship}/${c.id} : ${before ?? '—'} → ${after ?? '—'}` +
      (ratio != null ? `  ×${ratio.toFixed(3)}` : '  ⚠'));
  }

  // ——— LE TABLEAU : source × vaisseau, rapport DPS(après)/DPS(avant) ————————
  const fmt = (x) => (x == null ? '—' : String(x));
  console.log('\n══════ X14e — MULT-CHECK : DPS(après)/DPS(avant) PAR SOURCE ══════');
  console.log(`Stand de tir X14d — build moyen, cible unique · bande : ≥ ${Math.round(BAND * 100)} % du rapport de la FLÈCHE\n`);
  console.log('source'.padEnd(46) + SHIPS.map((s) => s.slice(0, 9).padStart(11)).join(''));
  const fails = [];
  for (const [id, label] of SOURCES) {
    const line = SHIPS.map((ship) => {
      const r = rows.get(`${ship}|${id}`)?.ratio;
      if (r == null) return '—'.padStart(11);
      const bad = ship !== 'fleche' && r < BAND * (rows.get(`fleche|${id}`)?.ratio ?? 1);
      if (bad) fails.push(`${ship}/${id}`);
      return `${r.toFixed(2)}${bad ? '✗' : ' '}`.padStart(11);
    }).join('');
    console.log(label.slice(0, 45).padEnd(46) + line);
  }
  console.log(fails.length
    ? `\nÉCHEC (${fails.length}) : ${fails.join(' · ')}`
    : '\nAUCUN ÉCHEC — chaque source porte la flotte à ≥ 60 % du rythme de la Flèche.');
  console.log(`(${errsTotal} erreur(s) de page · ${((Date.now() - T0) / 60000).toFixed(1)} min · ${NR ? '&norender' : 'rendu'} · pool PAR=${MAX_PAR})`);

  fs.writeFileSync(OUT, JSON.stringify({
    note: 'MULT-CHECK X14e (tools/mult-check.cjs) — DPS(après)/DPS(avant) par source × vaisseau, stand X14d (build moyen, cible unique). ÉCHEC si rapport < 60 % de celui de la Flèche.',
    quick: QUICK, fails, errs: errsTotal,
    cells: Object.fromEntries([...rows].map(([k, v]) => [k, v])),
  }, null, 1));
  console.log(`Tableau écrit : ${path.relative(process.cwd(), OUT)}`);
})();

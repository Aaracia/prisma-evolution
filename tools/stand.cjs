// ——— X14d — LE STAND DE TIR : LA MESURE DÉTERMINISTE DU DPS PAR VAISSEAU ———
// REMPLACE tools/ship-dps.cjs (trop bruité : ×3 d'une partie à l'autre — la
// variance boss/farm de la vague 10 dominait). Dans le jeu (`?bench&stand`),
// PAS de vagues, PAS d'or, PAS de boss réel : le vaisseau est FIGÉ au
// centre-bas, la gâchette CYCLE comme le pilote du banc (le geste des
// vaisseaux du BORD vit), et des MANNEQUINS IMMOBILES à PV infinis encaissent
// la salve — dégâts CUMULÉS / fenêtre = DPS.
//   · cible `single` : 1 GROS mannequin au centre, 300 px au-dessus du vaisseau ;
//   · cible `form`   : 12 PETITS mannequins, 2 rangées de 6 à 250-320 px.
// Deux builds FIXES : `nu` (tous modules à 0) · `moyen` (TRIPLE 3, RAPID 3,
// PERCE 2, PRISME 1, MISSILE 1). CIBLES DU BRIEF : chaque vaisseau à ±25 % de
// LA FLÈCHE en cible unique, ±40 % en formation (les vaisseaux de zone peuvent
// être un peu AU-DESSUS en formation, jamais en cible unique). Le stand étant
// déterministe, l'ajustement (V.dmg seul — table VAISSEAUX) itère ICI.
// Usage : node tools/stand.cjs [ship] [port=8080]
//   ship = un ID (fleche/traqueur/ricochet/belier/essaim/demolisseur) — sinon les 6.
// X16d — `evo=<id>` : mesure UNE ÉVOLUTION DE PROJECTILES contre SON
//   REMPLACANT (le pair du MÊME vaisseau). La référence vient de
//   docs/stand-x14d.json (les 6 pairs, builds nu/moyen) ; seules les cases
//   `moyen` courent (le brief exige le build MOYEN), les DEUX cibles.
//   node tools/stand.cjs evo=laser [port=8080]
// ——— X16o : BANCS RAPIDES ——————————————————————————————————————————————
// · SIMULATION SEULE PAR DÉFAUT (`&norender` côté jeu — le stand vit DANS
//   update(), aucune image n'est dessinée) ; `RENDER=1` garde le chemin rendu.
// · PARALLÈLE : UNE PAGE PAR MESURE dans tools/pool.cjs (jusqu'à 4 navigateurs,
//   `PAR=n`) ; le tableau final garde l'ORDRE vaisseaux × builds × cibles.
// · LIMITE : 120 s par mesure (garde-fou) + mur GLOBAL de 20 MIN (`WALL_MAX`).
const { runPool, gotoReady, MAX_PAR } = require('./pool.cjs');
const fs = require('fs');
const path = require('path');

const SHIPS = ['fleche', 'traqueur', 'ricochet', 'belier', 'essaim', 'demolisseur'];
// X16d — le MIROIR de la table EVOLUTIONS (vaisseaux.js) : id → vaisseau.
const EVO_SHIP = {
  laser: 'fleche', aiguilles: 'fleche', nuage: 'traqueur', misis: 'traqueur',
  eclairs: 'ricochet', glace: 'ricochet', flammes: 'belier', ondeb: 'belier',
  dronel: 'essaim', drono: 'essaim', onded: 'demolisseur', cryo: 'demolisseur',
};
const BUILDS = ['nu', 'moyen'];
const CIBLES = ['single', 'form'];
const EVO_ARG = process.argv.find((a) => a.startsWith('evo='));
const EVO_ID = EVO_ARG ? EVO_ARG.slice(4) : '';            // X16d : `evo=<id>`
const ONLY = SHIPS.includes(process.argv[2]) ? process.argv[2] : '';
const PORT_ARG = process.argv.find((a) => a.startsWith('port='));
const PORT = Number(PORT_ARG ? PORT_ARG.slice(5) : '8080');
const OUT = EVO_ID ? path.join(__dirname, '../docs/stand-x16i.json')
  : path.join(__dirname, '../docs/stand-x14d.json');       // LE TABLEAU DU JOUR
const BAND_SINGLE = 0.25; // ±25 % de la Flèche — cible unique
const BAND_FORM = 0.4;    // ±40 % de la Flèche — formation
const NR = !process.env.RENDER; // X16o : SIMULATION SEULE par défaut
const WALL_MAX = Math.max(60, parseInt(process.env.WALL_MAX ?? '1200', 10) || 1200); // X16o : 20 min

/** UNE MESURE (une page du pool) — URL du stand → DPS (window.__standResult). */
async function measure(ctx, { id, build, cible }, deadline) {
  const { page, port, log, errs } = ctx;
  if (Date.now() > deadline) { log('MUR GLOBAL (20 min) — mesure sautée'); return null; }
  const url = `http://localhost:${port}/?bench&stand&ship=${id}&build=${build}&cible=${cible}${EVO_ID ? `&evo=${EVO_ID}` : ''}${NR ? '&norender' : ''}`;
  await gotoReady(page, url);
  const t0 = Date.now();
  await page.evaluate(() => document.querySelector('#play-btn').click());
  try {
    await page.waitForFunction(
      (c) => window.__standResult && window.__standResult.done && window.__standResult.cible === c,
      { timeout: 120_000, polling: 500 }, cible);
  } catch { log(`PAS DE RÉSULTAT en 120 s ⚠`); }
  const r = await page.evaluate(() => window.__standResult);
  const secs = +((Date.now() - t0) / 1000).toFixed(1);
  if (r) { log(`${id}/${build}/${cible} : DPS ${r.dps} (${secs} s${errs.length ? ` · ${errs.length} erreur(s)` : ''})`); return { dps: r.dps, errs: errs.length }; }
  return null;
}

(async () => {
  const T0 = Date.now();
  const deadline = T0 + WALL_MAX * 1000; // X16o : LE PLAFOND GLOBAL DU BANC
  const rows = new Map(); // `${ship}|${build}|${cible}` → { dps, errs }
  // X16d : le mode évolution ne court que le BUILD MOYEN (l'exigence du brief).
  const ships = EVO_ID ? [EVO_SHIP[EVO_ID] ?? 'fleche'] : (ONLY ? [ONLY] : SHIPS);
  const builds = EVO_ID ? ['moyen'] : BUILDS;

  // X16o — LES MESURES EN PARALLÈLE : UN JOB PAR (vaisseau, build, cible) ;
  // les lignes reviennent par INDEX et le tableau final itère l'ORDRE STABLE.
  const triples = [];
  for (const id of ships) for (const build of builds) for (const cible of CIBLES) triples.push({ id, build, cible });
  const res = await runPool(triples.map((t) => ({ name: `${t.id}/${t.build}/${t.cible}`, run: (ctx) => measure(ctx, t, deadline) })),
    { port: PORT, protocolTimeout: 30 * 60 * 1000 });
  triples.forEach((t, i) => { if (res[i] && !res[i].__error) rows.set(`${t.id}|${t.build}|${t.cible}`, res[i]); });

  // ——— X16I : LA TABLE DES ÉVOLUTIONS — ×LE REMPLACANT (build moyen) —————————
  // « CHACUNE EST UN VRAI PIC DE PUISSANCE » : la bande est ×2,0…×2,6 du tir
  // remplacé (cible unique ET formation) ; PLUS AUCUNE évolution sous ×1,8.
  if (EVO_ID) {
    const base = JSON.parse(fs.readFileSync(path.join(__dirname, '../docs/stand-x14d.json'), 'utf8')).ships;
    let prev = {}; // X16i : LE TABLEAU AVANT (stand-x16d.json — la phase d'avant)
    try { prev = JSON.parse(fs.readFileSync(path.join(__dirname, '../docs/stand-x16d.json'), 'utf8')).evolutions ?? {}; } catch { /* premier */ }
    const ship = ships[0];
    console.log(`\n══════ X16i — STAND : ÉVOLUTION « ${EVO_ID} » (${ship}) CONTRE SON REMPLACANT ══════`);
    console.log('DPS 20 s, build MOYEN — la bande du brief : ×2,0 … ×2,6 du tir remplacé (plancher dur ×1,8)');
    const out = { evo: EVO_ID, ship, rows: {}, ok: true };
    for (const cible of CIBLES) {
      const e = rows.get(`${ship}|moyen|${cible}`)?.dps ?? null;
      const b = base[`${ship}|moyen|${cible}`] ?? null;
      const r = e != null && b ? e / b : null;
      const was = prev[EVO_ID]?.rows?.[cible]?.ratio ?? null; // X16i : AVANT (X16d)
      const ok = r != null && r >= 2.0 && r <= 2.6;
      out.rows[cible] = { evo: e, base: b, ratio: r != null ? +r.toFixed(3) : null, was, ok };
      out.ok = out.ok && ok;
      console.log(`  cible ${cible === 'single' ? 'unique ' : 'formation'} : ${e ?? '—'} vs ${b ?? '—'}` +
        ` → ×${r != null ? r.toFixed(2) : '—'} (avant ×${was ?? '—'}) ${ok ? '✓' : r != null && r < 1.8 ? '✗ SOUS ×1,8' : '✗ HORS BANDE'}`);
    }
    // X16i : LE TABLEAU DES 12 — chaque `evo=<id>` FUSIONNE sa ligne dans le
    // fichier (jamais d'écrasement : la table du jour se lit d'un coup).
    let all = {};
    try { all = JSON.parse(fs.readFileSync(OUT, 'utf8')).evolutions ?? {}; } catch { /* premier */ }
    all[EVO_ID] = out;
    fs.writeFileSync(OUT, JSON.stringify({
      note: `STAND X16i — les 12 évolutions de projectiles vs leur REMPLACANT (build moyen, base docs/stand-x14d.json). Bande : ×2,0…×2,6 (plancher dur ×1,8). « was » = le ratio X16d.`,
      evolutions: all,
    }, null, 1));
    console.log(out.ok ? '\nDANS LA BANDE ×2,0…×2,6 ✓' : '\nHORS BANDE ✗ — ajuster les constantes X16i (main.js / player.js).');
    console.log(`Tableau écrit : ${path.relative(process.cwd(), OUT)}`);
    return;
  }

  // ——— LE TABLEAU : DPS PAR VAISSEAU × BUILD × CIBLE + RAPPORT À LA FLÈCHE ———
  const cell = (id, b, c) => rows.get(`${id}|${b}|${c}`)?.dps ?? null;
  const ratio = (id, b, c) => { const ref = cell('fleche', b, c); return id === 'fleche' || !ref ? null : cell(id, b, c) / ref; };
  const inBand = (id, b, c) => {
    if (id === 'fleche') return true; // LA RÉFÉRENCE
    const r = ratio(id, b, c); if (r == null) return false;
    const band = c === 'single' ? BAND_SINGLE : BAND_FORM;
    return r >= 1 - band && r <= 1 + band;
  };

  console.log('\n══════ X14d — STAND DE TIR (20 s, déterministe) ══════');
  console.log('DPS sur mannequins — (×Flèche du MÊME build/cible entre parenthèses)');
  for (const b of builds) {
    console.log(`\n── BUILD « ${b} » ──`.padEnd(96, '─'));
    console.log('vaisseau        ' + CIBLES.map((c) => `cible ${c === 'single' ? 'unique' : 'formation'}`.padStart(26)).join(''));
    for (const id of ships) {
      const line = [cell(id, b, 'single'), cell(id, b, 'form')].map((dps, i) => {
        const c = CIBLES[i], r = ratio(id, b, c);
        if (dps == null) return '—'.padStart(26);
        const rs = r == null ? '(=1)' : `(×${r.toFixed(2)})`;
        return `${dps}${inBand(id, b, c) ? ' ✓' : ' ✗'}${rs}`.padStart(26);
      }).join('');
      console.log(id.padEnd(16) + line);
    }
  }
  const bad = [];
  for (const id of ships) for (const b of builds) for (const c of CIBLES)
    if (!inBand(id, b, c)) bad.push(`${id}/${b}/${c}`);
  console.log(bad.length
    ? `\nHORS BANDE (${bad.length}) : ${bad.join(' · ')}`
    : '\nToutes les cases dans la bande (±25 % single · ±40 % form).');

  fs.writeFileSync(OUT, JSON.stringify({
    note: 'STAND DE TIR X14d (tools/stand.cjs) — DPS sur 20 s, mannequins à PV infinis, builds nu/moyen. bandes : single ±25 %, form ±40 % de la Flèche.',
    ships: Object.fromEntries([...rows].map(([k, v]) => [k, v.dps])),
  }, null, 1));
  console.log(`\nTableau écrit : ${path.relative(process.cwd(), OUT)} · ${((Date.now() - T0) / 1000).toFixed(0)} s réelles (${NR ? '&norender' : 'rendu'}, pool PAR=${MAX_PAR}).`);
})();

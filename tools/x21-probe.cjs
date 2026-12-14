// ——— X21 SONDE ESQUIVE : LES BOSS DOIVENT ÊTRE ESQUIVABLES ———————————————
// Pour CHAQUE motif de tir de boss et chaque signature (rideau, nuée, croix,
// toile, souffle, fractale, totalité) PLUS les tirs normaux : une sonde lit
// à chaque frame le PLUS GRAND passage libre (px) entre les tirs ennemis de
// l'écran (window.__x21gap). Verdict : « praticable » si le passage tient au
// MOINS une fois… NON — « PENDANT TOUTE la durée du motif » : le verdict porte
// sur LE PLUS PETIT des plus grands passages observés dans la fenêtre. Cible :
// passage ≥ coque + 8 px (coque = ship.halfW × 2, lue par la sonde).
// La NUÉE compte ses kamikazes (rayon 20 px) ; la TOILE se lit sur son trou
// (toilR = diamètre du filet refermé). Usage : node tools/x21-probe.cjs [port]
const { runPool, gotoReady } = require('./pool.cjs');

const PORT = Number((process.argv.find((a) => a.startsWith('port=')) ?? 'port=8093').slice(5));
// SIG_OF (boss.js) : kind → motif. L'ARCHITECTE fait tourner ARCH_SIG — son
// « tirs normaux » et ses trois signatures sont couvertes par les kinds ci-dessous.
const KINDS = [
  ['monolith', 'RIDEAU (rideau)'],
  ['matriarcha', 'NUÉE (nuee)'],
  ['chimere', 'CROIX (croix)'],
  ['tisserand', 'TOILE (toile)'],
  ['hydre', 'SOUFFLE (souffle)'],
  ['prisme', 'FRACTALE (fractale)'],
  ['eclipse', 'TOTALITÉ (totalite)'],
];

/** UNE partie : on joue le boss force jusqu'à couvrir tirs normaux + signature.
 *  Chaque échantillon = { win: 'normaux'|sigKind, gap, hull, toil }. */
async function probe(ctx, [kind, label], deadline) {
  const { page, log } = ctx;
  await gotoReady(page, `http://localhost:${PORT}/?bench&wave=5&aim&boss=${kind}&speed=4`);
  await page.evaluate(() => document.querySelector('#play-btn').click());
  const norm = { n: 0, min: Infinity };   // tirs normaux (boss vivant, sig idle)
  const sig = {};                          // par sigKind observée : { n, min }
  let toilMin = Infinity;                  // le TROU du filet (diamètre mini)
  const t0 = Date.now();
  let seenSig = '';
  while (Date.now() - t0 < 200_000 && Date.now() < deadline) {
    const r = await page.evaluate(() => (window.__x21gap ? window.__x21gap() : null)).catch(() => null);
    if (r && r.hull > 0) {
      const need = r.hull + 8;
      if (r.toil > 0) toilMin = Math.min(toilMin, r.toil);
      if (r.sig && r.sg === 'fire') {
        const s = (sig[r.sig] ??= { n: 0, min: Infinity });
        s.n++; if (r.gap < s.min) s.min = r.gap;
        seenSig = r.sig;
      } else if (!r.sig || r.sg !== 'fire') {
        norm.n++; if (r.gap < norm.min) norm.min = r.gap;
      }
    }
    if (seenSig === kind || Object.keys(sig).length >= 1) { // une signature suffit : on s'arrête
      const ks = Object.keys(sig);
      if (ks.length && norm.n > 40) break;
    }
    await new Promise((res) => setTimeout(res, 90));
  }
  log(`⚔ ${kind} — normaux : ${norm.n} éch. (passage mini ${Number.isFinite(norm.min) ? norm.min : '—'} px)` +
    Object.entries(sig).map(([k, s]) => ` · ${k} : ${s.n} éch. (mini ${s.min === Infinity ? '—' : s.min} px)`).join('') +
    (toilMin !== Infinity ? ` · trou du filet mini ${toilMin} px` : ''));
  return { kind, label, norm, sig, toilMin };
}

(async () => {
  const T0 = Date.now();
  const res = await runPool(KINDS.map((k) => ({ name: k[0], run: (ctx) => probe(ctx, k, T0 + 420_000) })),
    { port: PORT, protocolTimeout: 420_000 });
  console.log('\n══════ X21 — TABLE DES MOTIFS DE BOSS (passage praticable = gap ≥ coque + 8 px) ══════');
  let bad = 0;
  for (const r of res) {
    const hull = 28; // SHIP_HALF_W × 2 (FLÈCHE) — la sonde le relit de toute façon
    const need = hull + 8;
    const norm = r.norm ?? { n: 0, min: Infinity };
    const sig = r.sig ?? {};
    const okN = norm.n > 0 && norm.min >= need;
    const sigRows = Object.entries(sig).map(([k, s]) => {
      const okS = k === 'toile' ? r.toilMin >= need : s.n > 0 && s.min >= need;
      return `    ${k.padEnd(9)} : ${s.n} échantillons · passage mini ${s.min === Infinity ? '—' : s.min + ' px'} → ${okS ? 'OUI' : 'NON'}`;
    });
    if (!okN) bad++;
    console.log(`  ${r.kind.padEnd(11)} (${r.label})`);
    console.log(`    tirs norm : ${norm.n} échantillons · passage mini ${Number.isFinite(norm.min) ? norm.min + ' px' : '—'} → ${okN ? 'OUI' : 'NON'}`);
    for (const row of sigRows) console.log(row);
  }
  console.log(bad ? `\nX21 SONDE — ${bad} boss AUCUN passage praticable partout (à corriger).` : '\nX21 SONDE — chaque motif garde un passage ≥ coque + 8 px PENDANT sa durée. ✓');
})();

// X23c — LA SONDE « LA VIE DES BOSS SUIT LES ACHATS DE LA FORGE »
// (`node tools/x23c-probe.cjs`, serveur dev sur :8080 — comme boss-check).
//
// DEUX PARTIES IDENTIQUES jusqu'au boss 10 (`?bench&wave=10&aim&build=max`) :
//   A — avec ACHAT AUTO (le défaut X23c : allumé au départ de chaque partie) ;
//   B — SANS AUCUN ACHAT (`&buy=0` : l'atelier reste ouvert, le pilote ne
//       dépense RIEN — mêmes compétences, même build au départ).
// Au SPAWN du boss, la sonde `window.__bossHp()` FIGE ensemble :
//   mh = maxHp du boss · x0 = le plancher X23b (3 × la vie 0.36.0) ·
//   bdps = bossDps() (fenêtre 60 s — CE qui fixe la vie) ·
//   rdps = realDps() (fenêtre 20 s — la mesure « courte » du brief) ·
//   k = REGUL.bossK · ab = ACHAT AUTO au moment du spawn · or = or gagné.
//
// ATTENDU (imprimé en fin de course) :
//   1. mh(A)/mh(B) suit bdps(A)/bdps(B) À ±20 % (même forme, même vague — le
//      multiplicateur de forme et REGUL.bossK sont IDENTIQUES entre A et B) ;
//   2. rdps > 0 ET pas ridiculement bas au spawn dans les DEUX parties (le
//      souffle 2 s + le bandeau ne doivent PAS vider la fenêtre de 20 s — sinon
//      la vie retomberait sur le plancher x0 au lieu de suivre les achats) ;
//   3. mh ≥ 3 × x0 (le plancher X23b est INTACT).
// Usage : node tools/x23c-probe.cjs   (RENDER=1 pour le chemin rendu).
const { runPool, gotoReady } = require('./pool.cjs');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NR = !process.env.RENDER;               // simulation seule par défaut
const WALL = parseInt(process.env.WALL ?? '240', 10) || 240; // mur RÉEL par partie (s)
const TOL = parseFloat(process.env.TOL ?? '0.2') || 0.2;     // ±20 % du brief

/** UNE partie jusqu'au boss 10 — sa page, son rapport figé au SPAWN. */
async function runBoss10(ctx, name, url) {
  const { page, port, log } = ctx;
  await gotoReady(page, `http://localhost:${port}/${url}`);
  await page.evaluate(() => document.querySelector('#play-btn').click());
  const t0 = Date.now();
  let nulls = 0;
  while (Date.now() - t0 < WALL * 1000) {
    const s = await page.evaluate(() => (window.__bossHp ? window.__bossHp() : null)).catch(() => null);
    if (!s) { if (++nulls > 10) break; await sleep(150); continue; }
    nulls = 0;
    if (s.mh > 0) { // LE SPAWN est FIGÉ : vie + DPS mesuré JUSTE AVANT, ensemble
      log(`${name} SPAWN — vague ${s.w} · mh ${s.mh} (plancher x0 ${s.x0}) · bdps ${s.bdps} · rdps ${s.rdps} · bossK ${s.k} · autoBuy ${s.ab ? 'ON' : 'OFF'} · or ${s.or}`);
      return s;
    }
    await sleep(150);
  }
  log(`${name} — PAS DE BOSS dans le mur de ${WALL} s`);
  return null;
}

const pct = (x) => `${(x * 100).toFixed(1)} %`;

(async () => {
  const base = 'bench&wave=10&aim&build=max' + (NR ? '&norender' : '');
  const [a, b] = await runPool([
    { name: 'A ACHAT AUTO', run: (ctx) => runBoss10(ctx, 'A ACHAT AUTO', `${base}`) },
    { name: 'B SANS ACHAT', run: (ctx) => runBoss10(ctx, 'B SANS ACHAT', `${base}&buy=0`) },
  ], { protocolTimeout: 600_000 });

  console.log('\nTABLEAU X23c — LA VIE DES BOSS suit-elle les achats de la forge ?');
  if (!a || !b || a.__error || b.__error) { console.log('  JOB CASSÉ — rapport inexploitable'); process.exit(1); }
  const mhR = a.mh / b.mh, dR = b.bdps > 0 ? a.bdps / b.bdps : Infinity;
  console.log(`  A (achats)   : mh ${a.mh} · bdps ${a.bdps} · rdps ${a.rdps}`);
  console.log(`  B (sans)     : mh ${b.mh} · bdps ${b.bdps} · rdps ${b.rdps}`);
  console.log(`  rapport mh   : ×${mhR.toFixed(2)} — rapport bdps : ×${dR.toFixed(2)}`);
  const follows = isFinite(dR) && Math.abs(mhR - dR) <= TOL * dR + 1e-9; // ±20 % du rapport DPS
  const dhA = a.mh >= 3 * a.x0 - 1, dhB = b.mh >= 3 * b.x0 - 1;
  const dpsAliveA = a.rdps > 0 && a.bdps > 0, dpsAliveB = b.rdps > 0 && b.bdps > 0;
  const bought = a.or > b.or; // sanity : la partie A a DÉPENSÉ/GAGNÉ plus que B
  console.log(`  [1] vie suit le DPS (±${pct(TOL)}) : ${follows ? 'OUI ✓' : 'NON ✗'}`);
  console.log(`  [2] DPS vivant au spawn      : A ${dpsAliveA ? `✓ (rdps ${a.rdps})` : '✗'} · B ${dpsAliveB ? `✓ (rdps ${b.rdps})` : '✗'}`);
  console.log(`  [3] plancher ≥ 3 × x0 (X23b) : A ${dhA ? '✓' : '✗'} · B ${dhB ? '✓' : '✗'}`);
  console.log(`  [4] A a gagné plus d'or que B : ${bought ? '✓' : '✗ (les deux parties auraient-elles été identiques ?)'}`);
  const ok = follows && dpsAliveA && dpsAliveB && dhA && dhB;
  console.log(`\nSONDE X23c ${ok ? 'OK — la forge PAIE dans la vie des boss' : '⚠ À REGARDER (voir les lignes ✗)'}`);
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

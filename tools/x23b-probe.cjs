// ——— X23b — LA SONDE DES 30 PARTIES : « UN SEUL BOSS, TOUJOURS » ———————————
// Trente parties automatiques (&aim, &norender — SIMULATION SEULE, pool PAR=4)
// jouées JUSQU'À LA VAGUE 26 (stop dès la vague 27 vue). Par partie :
//   · `bbn` — le nombre de BOSS VIVANTS à l'écran : LE MAX DOIT ÊTRE 1 partout
//     (les « boss dupliqués » du retour joueur se lisent ici ; `bnk` porte les
//     kinds — les copies fantômes d'HYDRA se nomment) ;
//   · `sch` — [vague, RESTANTS] AU SPAWN de chaque vague : une transition saine
//     entre sur un champ À ZÉRO (plus de chevauchement X23 — écran vide d'abord) ;
//   · `wl`/`x23` — durées de vague et ennemis MOYENS à l'écran (première mesure
//     gagne, école fullrun) ; `kt` — le TTK moyen de la vague qui TOMBE.
// Le pilote achète comme les autres bancs (atelier MAX dès 30 ●, « AFFRONTER LE
// BOSS » en farm dès 400 ● — X16j-bis).
// Usage : node tools/x23b-probe.cjs [runs_par_vaisseau=15]
//         WAVE_STOP=27 WALL=600 PAR=4 WAVE_T=1800 node tools/x23b-probe.cjs
const { runPool, gotoReady } = require('./pool.cjs');

const PER_SHIP = Math.max(1, parseInt(process.argv[2] ?? '15', 10) || 15);
const WAVE_STOP = parseInt(process.env.WAVE_STOP ?? '27', 10); // on s'arrête DÈS que la vague 27 est vue (26 JOUÉE)
const WALL = Math.max(120, parseInt(process.env.WALL ?? '600', 10)); // seconde RÉELLE par partie
// X23b-BIS : le plafond de vague est un KNOB — les paliers durent maintenant
// ~380 s de JEU en moyenne (chrono 180 s + farm + filet) : à &waveT=600 le
// banc se faisait COUPER au premier palier (« vague plafonnée #5 »). Défaut
// conservé (600) ; `WAVE_T=1800 node tools/x23b-probe.cjs` laisse la vague
// de palier JOUER son cycle complet.
const WAVE_T = Math.max(300, parseInt(process.env.WAVE_T ?? '600', 10));
const SHIPS = (process.env.GS_SHIPS ?? 'fleche,ricochet').split(',').map((s) => s.trim()).filter(Boolean);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** UNE partie — sa propre page du pool. Retourne SA ligne de mesure. */
async function playGame(ctx, ship) {
  const { page, log } = ctx;
  await gotoReady(page, `http://localhost:${ctx.port}/?bench&aim&ship=${ship}&waveT=${WAVE_T}&norender`);
  await page.evaluate(() => document.querySelector('#play-btn').click());

  let bossMax = 0, dupCtx = null, maxWave = 0;
  const ktBy = {};                 // vague → TTK moyen archivé (première mesure gagne)
  let lastKt = -1;
  const wl = {}, x23 = {};         // durée de vague / densité — première mesure gagne
  let deaths = 0;                  // X23b : les runs mortes — REJOUER relance la même coque
  let freezeN = 0, lastPT = -1;    // X23b : le banc GELÉ (waveT mordu / __nrStop) — on ne brûle pas le mur
  let stuckWave = 0;               // X23b : la vague PLAFONNÉE (&waveT) si le banc s'est arrêté dessus
  const t0 = Date.now();
  let nulls = 0;

  while (Date.now() - t0 < WALL * 1000) {
    const p = await page.evaluate(() => window.__probe()).catch(() => null);
    if (!p) { nulls++; if (nulls > 8) break; await sleep(120); continue; }
    nulls = 0;
    // ——— BANC GELÉ : l'horloge de jeu ne bouge PLUS (vague plafonnée par
    //      &waveT → le banc s'arrête) — la partie est FINIE pour la mesure.
    if ((p.t ?? -1) === lastPT) { freezeN++; if (freezeN > 25) { stuckWave = p.ws ?? 0; break; } }
    else { freezeN = 0; lastPT = p.t ?? -1; }
    // ——— RUN MORTE : REJOUER (le banc joue LA RUN JUSQU'À LA VAGUE 26 — les
    //      morts comptent, la mesure continue sur la run suivante).
    if (p.st === 'gameover') {
      deaths++;
      await page.evaluate(() => document.querySelector('#play-btn')?.click()).catch(() => {});
      await sleep(150);
      continue;
    }
    const w = p.wave ?? 0;
    if (w > maxWave) maxWave = w;
    // ——— LE COMPTE DES BOSS VIVANTS : le max DE LA PARTIE, et le PREMIER double
    if ((p.bbn ?? 0) > bossMax) bossMax = p.bbn;
    if ((p.bbn ?? 0) >= 2 && !dupCtx) {
      dupCtx = { wave: w, kinds: p.bnk ?? '?', farm: p.fa ?? 0, breath: p.swb ?? 0, en: p.en ?? -1 };
      log(`👯 BOSS ×${p.bbn} (${p.bnk}) À LA VAGUE ${w} — farm=${dupCtx.farm} souffle=${dupCtx.breath}`);
    }
    // ——— TTK : kt porte la moyenne de la vague QUI TOMBE (spawnWave archive)
    if ((p.kt ?? -1) > 0 && p.kt !== lastKt) {
      const done = Math.max(1, w - 1);
      if (ktBy[done] === undefined) ktBy[done] = p.kt;
      lastKt = p.kt;
    }
    for (const [k, v] of Object.entries(p.wl ?? {})) if (wl[+k] === undefined) wl[+k] = v;
    for (const [k, v] of Object.entries(p.x23 ?? {})) if (x23[+k] === undefined) x23[+k] = v;
    // ——— LE PILOTE ACHÈTE (école X16j-bis) : atelier MAX, puis AFFRONTER LE BOSS
    if (p.fa && p.of >= 400) await page.evaluate(() => document.querySelector('#farm-btn')?.click()).catch(() => {});
    else if (p.of >= 30) await page.evaluate(() => {
      const m = document.querySelector('#atelier-mode');
      if (!m) return;
      for (let i = 0; i < 2 && m.textContent.trim() !== 'MAX'; i++) m.click();
      for (const r of document.querySelectorAll('#atelier-body .atl-row:not(.off)')) r.click();
    }).catch(() => {});
    if (maxWave >= WAVE_STOP) break;
    await sleep(110);
  }

  const p2 = await page.evaluate(() => window.__probe()).catch(() => null);
  const sch = p2?.sch ?? [];                       // [vague, restants] AU SPAWN
  const bad = sch.filter((e) => (e[1] ?? 0) > 0);  // un spawn SUR UN CHAMP PAS VIDE
  if (maxWave < WAVE_STOP) log(`⏹ vague max ${maxWave}/${WAVE_STOP - 1} — ${deaths} run(s) morte(s)${stuckWave ? `, vague plafonnée #${stuckWave}` : ''}, mur=${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return { ship, maxWave, deaths, stuckWave, bossMax, dupCtx, schN: sch.length, bad, wl, x23, ktBy, errs: ctx.errs.length };
}

const avg = (a) => (a.length ? +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(1) : -1);
const BANDS = [[1, 5], [6, 10], [11, 15], [16, 20]];

(async () => {
  const jobs = [];
  for (const ship of SHIPS) for (let i = 0; i < PER_SHIP; i++) jobs.push({ name: `${ship}#${i + 1}`, run: (ctx) => playGame(ctx, ship) });
  const T0 = Date.now();
  console.log(`X23b SONDE — ${jobs.length} parties (${SHIPS.join(' + ')}) jusqu'à la vague ${WAVE_STOP - 1}, &norender, PAR=${require('./pool.cjs').MAX_PAR}`);
  const res = await runPool(jobs);

  let bossMaxAll = 0; const dups = [];
  let badGames = 0, badTotal = 0, schTotal = 0, errTotal = 0, reached26 = 0;
  const en520 = [];                               // ennemis MOYENS à l'écran, vagues 5-20
  const bandDur = BANDS.map(() => []);            // durées de vague PAR tranche (ORDINAIRES)
  const bossDur = [];                             // X23b : durées des vagues de PALIER (boss)
  const noT = [];                                 // X23b : « s SANS ennemi tirables » (souffle + bannière), vagues ORDINAIRES
  const ttks = [];
  const perShip = new Map();
  for (const r of res) {
    if (r.__error) { console.log(`⚠ JOB CASSÉ : ${r.__error}`); continue; }
    errTotal += r.errs;
    bossMaxAll = Math.max(bossMaxAll, r.bossMax);
    if (r.dupCtx) dups.push(`${r.ship} vague ${r.dupCtx.wave} ×${r.bossMax} (${r.dupCtx.kinds}) farm=${r.dupCtx.farm}`);
    schTotal += r.schN; badTotal += r.bad.length; if (r.bad.length) badGames++;
    const ps = perShip.get(r.ship) ?? { n: 0, maxWave: 0, bossMax: 0 };
    ps.n++; ps.maxWave = Math.max(ps.maxWave, r.maxWave); ps.bossMax = Math.max(ps.bossMax, r.bossMax);
    perShip.set(r.ship, ps);
    reached26 += r.maxWave >= WAVE_STOP ? 1 : 0;
    // X23b-BIS : la DENSITÉ se lit sur les vagues ORDINAIRES — les PALIER (boss)
    // n'ont NI renforts NI SALVES par CONCEPTION (« les vagues de boss n'ont ni
    // renforts ni salves ») : les inclure plafonnait la moyenne à ≈ 21 (5 paliers
    // à ~2 sur 16 vagues) et rendait la cible 20-30 mathématiquement tendue.
    // Même prédicat d'exclusion que le TROU (noT) et les tranches.
    for (const [w, s] of Object.entries(r.x23)) { const n = +w; if (n >= 5 && n <= 20 && s?.avgEn != null && n % 5 !== 0 && n % 16 !== 0) en520.push(s.avgEn);
      if (s?.noT != null && n >= 2 && n % 5 !== 0 && n % 16 !== 0) noT.push(s.noT); } // X23b : le TROU entre vagues ordinaires (paliers exclus)
    for (const [w, d] of Object.entries(r.wl)) { // X23b : les tranches ne comptent QUE les vagues ORDINAIRES — les paliers boss (×5, ×16) ont leur propre tableau (boss-check)
      const n = +w; if (n % 5 === 0 || n % 16 === 0) { bossDur.push(d); continue; }
      BANDS.forEach(([a, b], i) => { if (n >= a && n <= b) bandDur[i].push(d); });
    }
    for (const v of Object.values(r.ktBy)) ttks.push(v);
  }

  console.log('\n———— TABLEAU X23b —————————————————————————————');
  for (const [ship, ps] of perShip) console.log(`${ship.padEnd(10)} : ${ps.n} parties — vague max vue ${ps.maxWave} · BOSS VIVANTS MAX ${ps.bossMax}`);
  console.log(`BOSS VIVANTS MAX (toutes parties) : ${bossMaxAll}  ${bossMaxAll === 1 ? '✓ (un seul boss, toujours)' : '👯 DUPLIQUÉS !'}`);
  console.log(`Parties jusqu'à la vague ${WAVE_STOP - 1} : ${reached26}/${res.filter((r) => !r.__error).length}`);
  if (dups.length) console.log(`  doubles : ${dups.join(' · ')}`);
  console.log(`ÉCRAN VIDE AVANT CHAQUE VAGUE : ${badGames === 0 ? `OUI — ${schTotal} spawns, 0 violation` : `${badGames}/${res.length} parties avec ${badTotal} violations / ${schTotal} spawns`}${badTotal ? ` (ex : ${JSON.stringify(res.find((r) => r.bad?.length)?.bad?.slice(0, 4))})` : ''}`);
  console.log(`ENNEMIS MOYENS À L'ÉCRAN (vagues 5-20 ORDINAIRES) : ${avg(en520)}  (cible 20-30)`);
  console.log(`TTK MOYEN (vagues tombées) : ${avg(ttks)} s  (cible ≈ 5)`);
  console.log(`TROU ENTRE VAGUES ORDINAIRES (noT) : ${avg(noT)} s  (souffle WAVE_T ≈ 2 + bannière — attendu ~3-6)`);
  BANDS.forEach(([a, b], i) => console.log(`Tranche ${a}-${b} (ORDINAIRES) : durée moyenne de vague ${avg(bandDur[i])} s  (n=${bandDur[i].length})`));
  console.log(`Vagues de PALIER (boss, en run) : durée moyenne ${avg(bossDur)} s  (n=${bossDur.length})`);
  console.log(`Erreurs de page cumulées : ${errTotal}`);
  console.log(`Banc fini en ${((Date.now() - T0) / 1000).toFixed(0)} s réelles.`);
})();

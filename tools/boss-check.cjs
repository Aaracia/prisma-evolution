// X16j — BOSS-CHECK : LA SONDE DES BOSS EN SÉQUENCE (`node tools/boss-check.cjs`).
// Chaque vague de boss (5, 10, 15, 16, 20, 25 par défaut) est jouée DIRECTEMENT
// : `?bench&wave=N&aim` avec LE BUILD TYPIQUE de la vague (&build=max —
// modules lv5 cristallisés, le build que mesure le banc depuis X8a). Le pilote
// du banc joue comme un joueur (achat auto, cartes auto) — rien à cliquer.
// X16J-BIS : l'« achat auto » est VRAI — la passe ATELIER (lot MAX) et le
// bouton FARM de fullrun.cjs sont rejoués à chaque sonde (ils manquaient :
// l'or ne servait jamais, TOUS les boss expiraient leur chrono).
// Rapport PAR BOSS : durée de COMBAT (btk = benchT mort − benchT apparition),
// VICTOIRE OU ÉCHEC DU CHRONO (le compteur `bf0` a-t-il bougé ?) et la VITESSE
// MINIMALE s'il a été gelé/ralenti (sf de la sonde) — depuis X16j un boss ralenti
// ne descend PAS sous 70 % : c'est LA régression que cet outil surveille.
// Usage : node tools/boss-check.cjs [vagues,ex:5,10] [mur_s par vague=55].
// ——— X16o : BANCS RAPIDES ——————————————————————————————————————————————
// · SIMULATION SEULE PAR DÉFAUT (`&norender` — aucune image dessinée) : chaque
//   boss tient dans quelques.secondes RÉELLES. `RENDER=1` (ou SPEED=n>1)
//   revient au chemin RENDU d'avant (&speed=4).
// · PARALLÈLE : UNE PAGE PAR BOSS dans le pool (tools/pool.cjs — jusqu'à
//   4 navigateurs, `PAR=n`) ; le tableau final suit l'ORDRE DE L'ENTRÉE.
// · LIMITE : le plafond PAR VAGUE du jeu (`&waveT=N`, défaut 300 s de JEU)
//   arrête un boss bloqué (« ÉCHEC (bloquée) », sonde `ws`) + mur GLOBAL de
//   20 MIN par banc (`WALL_MAX=n`). Budget d'avant : < 5 min au total.
const { runPool, gotoReady, MAX_PAR } = require('./pool.cjs');

const WAVES = (process.argv[2] ?? '5,10,15,16,20,25').split(',').map(Number).filter((n) => n > 0);
const SPEED = Math.min(8, Math.max(1, parseInt(process.env.SPEED ?? '4', 10) || 4)); // gameplay → speed=4
const NR = !process.env.RENDER;                  // X16o : SIMULATION SEULE par défaut
const WALL = Math.max(20, parseInt(process.argv[3] ?? '55', 10) || 55); // budget RÉEL par vague (s)
const WAVE_T = parseInt(process.env.WAVE_T ?? '300', 10) || 300; // X16o : plafond PAR VAGUE (s de jeu)
const WALL_MAX = Math.max(60, parseInt(process.env.WALL_MAX ?? '1200', 10) || 1200); // X16o : 20 min
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** UNE vague de boss — sa PROPRE page (le pool la lui donne). `ctx.errs`
 *  compte ses pageerror ; `log` préfixe ses lignes. Retourne SA ligne. */
async function checkBoss(ctx, w, deadline) {
  const { page, port, log, errs } = ctx;
  await gotoReady(page, `http://localhost:${port}/?bench&wave=${w}&aim&build=max&waveT=${WAVE_T}${NR ? '&norender' : `&speed=${SPEED}`}`);
  await page.evaluate(() => document.querySelector('#play-btn').click());

  let cur = null;                 // { t0, kind } — le siège en cours (X16n : la vague se JOUE jusqu'au bout)
  let minSf = 9, sfPolls = 0, fgSeen = false; // VITESSE MINIMALE si gelé
  let barsSeen = null, sgtMax = 0; // X16n : barres du boss + temps SOUS bouclier
  // X16N — LE BANC JOUE LA VAGUE COMPLÈTE : un chrono expiré n'arrête PLUS le
  // rapport — la vague de FARM se paie (achat auto), le siège SUIVANT se
  // mesure, et `btk` porte la durée du combat où le boss TOMBE (l'attendu
  // X16n : ≈ 50-75 s). `essais` compte les sièges menés.
  let essais = 0, encT = null, encFails = -1, lastFightS = null, nulls = 0;
  let row = { vague: w, kind: '—', btk: null, issue: 'PAS DE BOSS', minSf: null };
  let p = null;
  const t0real = Date.now();
  while (Date.now() - t0real < WALL * 1000 && Date.now() < deadline) {
    p = await page.evaluate(() => window.__probe()).catch(() => null);
    if (!p) { nulls++; if (nulls > 8) break; await sleep(120); continue; } // X16n : la sonde peut renvoyer vide UN instant — on respire, pas on mourir
    nulls = 0;
    // bsi = « st=<slowT> sf=<slowF> fg=<figeT> lk=<latch> » — la trace du gel.
    // X16j : `sf` est le facteur POSÉ par le GEL (0,6 par ex.) ; c'est `ck`
    // qui applique le PLANCHER 70 % — un boss VERROUILLÉ (lk=1) ne descend
    // jamais sous 0,7. La sonde lit donc l'EFFECTIF : sf quand le boss n'est
    // pas gelé, max(sf, 0,7) sous verrou.
    const msf = /sf=([\d.]+)/.exec(p.bsi ?? '');
    const mlk = /lk=(\d)/.exec(p.bsi ?? '');
    if (msf && p.bm > 0) {
      const sf = +msf[1];
      if (Number.isFinite(sf)) {
        const eff = mlk && mlk[1] === '1' ? Math.max(sf, 0.7) : sf;
        sfPolls++; if (eff < minSf) minSf = eff;
      }
    }
    const mfg = /fg=([\d.]+)/.exec(p.bsi ?? '');
    if (mfg && +mfg[1] > 0) fgSeen = true;
    if (p.bm > 0) { if (barsSeen == null) barsSeen = p.nbr; if ((p.sgt ?? -1) > sgtMax) sgtMax = p.sgt; } // X16n : barres DU PREMIER siége + bouclier
    // X16N — LES SORTIES D'ABORD : le plafond de vague et la run morte closent.
    if ((p.ws ?? 0) > 0 && cur) { row.issue = `⛔ ÉCHEC (plafonnée — ${essais} siège(s) mené(s))`; row.bars = barsSeen; row.shieldT = +sgtMax.toFixed(1); row.essais = essais; break; }
    if (p.st === 'gameover') { row.issue = '☠ RUN MORTE'; row.bars = barsSeen; row.shieldT = +sgtMax.toFixed(1); row.essais = essais; break; }
    if (p.bm > 0) {
      if (!cur || cur.expired) { // PREMIER siège… ou le SUIVANT (après un chrono exilé)
        if (!cur) cur = { t0: p.t, kind: p.bk };
        cur.expired = false; essais++; encT = p.t; encFails = p.bf0 ?? 0;
      }
    } else if (cur && !cur.expired) { // le siège est VIDE : tombé — ou exilé par son chrono
      if ((p.bf0 ?? 0) <= encFails) { // aucune faute NOUVELLE : ☠ TOMBÉ — la durée du combat qui le tua
        row = {
          vague: w, kind: cur.kind, btk: +(p.t - encT).toFixed(1),
          issue: essais > 1 ? `☠ TOMBÉ (essai ${essais})` : '☠ TOMBÉ',
          minSf: sfPolls && minSf < 1 ? +minSf.toFixed(2) : null,
          bars: barsSeen, shieldT: +sgtMax.toFixed(1), essais, // X16n : le combat s'est-il LU ?
        };
        break;
      }
      lastFightS = +(p.t - encT).toFixed(1); // l'encours EXILÉ compte — le suivant se mesure
      cur.expired = true; // …et le banc ATTEND le siège suivant (le farm se paie ici)
    }
    // X16J-BIS — LE BANC ACHÈTE COMME LA FULLRUN (la passe que fullrun fait
    // et que ce tool OUBLIAIT) : lot MAX à l'ATELIER dès que la bourse le
    // permet, et « AFFRONTER LE BOSS » en vague de FARM. Sans elle l'or
    // restait mort — d'où les « CHRONO ÉCOULÉ » de n'importe QUEL boss.
    if (p.fa && p.of >= 400) await page.evaluate(() => document.querySelector('#farm-btn').click()).catch(() => {});
    else if (p.of >= 30) await page.evaluate(() => {
      const m = document.querySelector('#atelier-mode');
      for (let i = 0; i < 2 && m.textContent.trim() !== 'MAX'; i++) m.click(); // ×1 → ×10 → MAX
      for (const r of document.querySelectorAll('#atelier-body .atl-row:not(.off)')) r.click();
    }).catch(() => {});
    await sleep(NR ? 250 : Math.round(250 / SPEED));
  }
  if (row.minSf === null && fgSeen) row.minSf = 'gelé sans sf';
  if ((p?.ws ?? 0) > 0 && row.issue === 'PAS DE BOSS') row.issue = '⛔ ÉCHEC (bloquée — vague plafonnée)';
  if (row.btk == null && cur) { // le banc s'est arrêté EN PLEIN siège — le dernier mesurée compte
    row.kind = cur.kind;
    if (lastFightS != null && row.issue === 'PAS DE BOSS') { row.btk = lastFightS; row.issue = `⏱ ${essais} chrono(s) exilé(s) — MUR DU BANC`; }
    row.bars = barsSeen; row.shieldT = +sgtMax.toFixed(1); row.essais = essais;
  }
  const ms = ((Date.now() - t0real) / 1000).toFixed(1);
  log(`⚔ BOSS vague ${String(w).padStart(2)} (${row.kind}) — combat ${row.btk ?? '—'} s · ` +
    `${row.issue} · barres ×${row.bars ?? '—'} · sous bouclier ${row.shieldT ?? 0} s · vitesse min si gelé : ${row.minSf ?? 'jamais ralenti'}${errs.length ? ` · err ${errs.length}` : ''} (${ms} s réelles)`);
  row.errs = errs.length;
  return row;
}

(async () => {
  const T0 = Date.now();
  const deadline = T0 + WALL_MAX * 1000; // X16o : LE PLAFOND GLOBAL DU BANC
  // UNE PAGE PAR BOSS — le pool répartit ; les lignes reviennent par INDEX.
  const res = await runPool(WAVES.map((w) => ({ name: `boss ${w}`, run: (ctx) => checkBoss(ctx, w, deadline) })),
    { protocolTimeout: 600_000 });

  console.log('\nTABLEAU BOSS-CHECK — vague · type · btk (s) · issue du chrono · barres X16n · temps sous bouclier · vitesse min gelé');
  for (let i = 0; i < WAVES.length; i++) {      // l'ordre d'ENTRÉE — stable
    const r = res[i]; if (!r || r.__error) { console.log(`  ${String(WAVES[i]).padStart(3)} · JOB CASSÉ`); continue; }
    console.log(`  ${String(r.vague).padStart(3)} · ${(r.kind ?? '—').padEnd(12)} · ${String(r.btk ?? '—').padStart(6)} s · ` +
      `${r.issue.padEnd(20)} · ×${String(r.bars ?? '—').padStart(2)} · ${String(r.shieldT ?? 0).padStart(5)} s · ${r.minSf ?? '—'}`);
  }
  const bad = res.filter((r) => r && !r.__error && r.minSf !== null && typeof r.minSf === 'number' && r.minSf < 0.7);
  const stuck = res.filter((r) => r && !r.__error && /bloquée/.test(r.issue));
  console.log(`\nBOSS-CHECK ${bad.length === 0 ? 'OK — plus aucun boss sous 70 % de vitesse' : `⚠ ${bad.length} BOSS SOUS LE PLANCHER 70 %`}` +
    `${stuck.length ? ` · ⛔ ${stuck.length} vague(s) PLAFONNÉE(s) (&waveT=${WAVE_T})` : ''}` +
    ` · total ${((Date.now() - T0) / 1000).toFixed(0)} s réelles pour ${WAVES.length} vagues (${NR ? '&norender' : `rendu SPEED=${SPEED}`}, pool PAR=${MAX_PAR}).`);
})().catch((e) => { console.error(e); process.exit(1); });

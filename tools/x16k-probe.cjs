// X16k — LES TROIS SONDAS DE LA PHASE « LE GEL DEVIENT UNE JAUGE » :
//   1. SONDE GEL : un ennemi de test touché 1, 3, 6 puis 10 fois par du GEL
//      (e.addFrost(FROST.GEL) = +0,12 par tir) — RAPPORTÉ sa vitesse relative
//      (e.fCk : le temps local APPLIQUÉ par swarm.update) à chaque palier.
//      Attendu ≈ 0,91 / 0,73 / 0,46 / 0,25 — et l'ennemi BOUGE ENCORE (Δy > 0).
//   2. SONDE BOSS : même jauge sur un boss — plancher 0,7 (règle X16j), et
//      ses tirs CONTINVENT pendant le gel (window.__ebullets).
//   3. SONDE BORDS : à SPEED=4 sur trois vagues, nombre d'images (sondées) où
//      un ennemi VIVANT déjà entré a sa coque HORS de l'aire (probe `eg`) —
//      attendu 0 après son entrée.
// Usage : node tools/x16k-probe.cjs   (server.py sur le port 8080)
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const os = require('os');
const path = require('path');

function findShell() {
  const root = path.join(os.homedir(), '.cache/puppeteer/chrome-headless-shell');
  for (const v of fs.readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('chrome-headless-shell introuvable (~/.cache/puppeteer)');
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 600_000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });

  const open = async (qs) => {
    const p = await browser.newPage();
    p.on('pageerror', (e) => console.log('ERREUR PAGE :', e.message.slice(0, 160)));
    await p.setViewport({ width: 600, height: 800 });
    await p.goto(`http://localhost:8080/${qs}`, { waitUntil: 'load' });
    for (let i = 0; i < 120; i++) { // clic JOUER jusqu'à ce que la sonde bouge
      await wait(250);
      const st = await p.evaluate(() => (window.__probe ? window.__probe().st : null)).catch(() => null);
      if (st === 'title') await p.evaluate(() => document.querySelector('#play-btn')?.click()).catch(() => {});
      else if (st) break;
    }
    return p;
  };

  let fail = 0;

  // ——— 1. LA SONDE GEL (ennemis ordinaires) ——————————————————————————————
  {
    const p = await open('?bench&aim&wave=3');
    // Attendre un ennemi VISIBLE qui DESCEND (comete/zig : dy > 0 mesuré).
    let info = null;
    for (let i = 0; i < 200 && !info; i++) {
      await wait(150);
      info = await p.evaluate(async () => {
        const s = window.__swarm; if (!s) return null;
        const es = s.enemies.filter((e) => !e.dead && e.y > 100 && e.y < 640);
        for (const e of es) { // un ennemi dont le dy RÉEL est mesurable
          const y0 = e.y; await new Promise((r) => setTimeout(r, 260));
          if (e.dead || e.y - y0 < 4) continue; // il doit bouger TOUT SEUL
          return { id: es.indexOf(e), dy0: +(e.y - y0).toFixed(1) };
        }
        return null;
      }).catch(() => null);
    }
    if (!info) { console.log('[gel] ⚠ aucun ennemi descendu trouvé'); fail++; }
    else {
      const rows = await p.evaluate(async (idx) => {
        const e = window.__swarm.enemies[idx]; if (!e || e.dead) return null;
        const out = [];
        for (const k of [1, 3, 6, 10]) { // 1 · 3 · 6 · 10 TIRS GEL
          e.frost = 0; // jauge sèche entre les paliers
          for (let n = 0; n < k; n++) e.addFrost(0.12);
          await new Promise((r) => setTimeout(r, 300)); // une frame + la fonte tenue à 0
          e.frostT = 0; // pas de fonte pendant la mesure (gel « frais »)
          await new Promise((r) => setTimeout(r, 250));
          out.push({ k, frost: +e.frost.toFixed(2), ck: +(e.fCk ?? -1).toFixed(3) });
        }
        // « il bouge ENCORE » : Δy mesuré au palier PLEIN (frost = 1)
        e.frost = 1; e.frostT = 0;
        const y0 = e.y; await new Promise((r) => setTimeout(r, 400));
        e.frostT = 0;
        return { out, dyFull: +(e.y - y0).toFixed(1), dead: e.dead };
      }, info.id).catch(() => null);
      if (rows) {
        const exp = [0.91, 0.73, 0.46, 0.25];
        const line = rows.out.map((r, i) => `${r.k}×GEL→f=${r.frost} ck=${r.ck} (attendu ${exp[i]})`).join(' · ');
        const okCk = rows.out.every((r, i) => Math.abs(r.ck - exp[i]) <= 0.02);
        const okMove = !rows.dead && rows.dyFull > 4;
        console.log(`[gel] ${line}`);
        console.log(`[gel] Δy au palier plein : ${rows.dyFull} px — ${okMove ? 'IL BOUGE ENCORE ✓' : '⚠ ARRÊTÉ ?'} · vitesses ${okCk ? '✓' : '⚠ HORS ATTENTE'}`);
        if (!okCk || !okMove) fail++;
      } else { console.log('[gel] ⚠ mesure impossible (ennemi mort ?)'); fail++; }
    }
    await p.close();
  }

  // ——— 2. LA SONDE BOSS (plancher 0,7 + tirs pendant le gel) ——————————————
  {
    const p = await open('?bench&aim&wave=5&speed=2');
    let hasBoss = false;
    for (let i = 0; i < 400 && !hasBoss; i++) {
      await wait(250);
      hasBoss = await p.evaluate(() => (window.__probe?.().bm ?? 0) > 0).catch(() => false);
    }
    if (!hasBoss) { console.log('[boss] ⚠ boss jamais arrivé'); fail++; }
    else {
      const r = await p.evaluate(async () => {
        const b = window.__swarm.boss; if (!b) return null;
        const shot = async (frost) => { // pose la jauge, LA TIENT FRAÎCHE (la fonte
          const seen = new Set(); let shots = 0; // n'entre pas en compte), lit fCk
          for (let i = 0; i < 40; i++) {   // et compte les naissances de tirs
            b.frost = frost; b.frostT = 0; // PRÈS DU BOSS (~6 s : ses patterns
            await new Promise((res) => setTimeout(res, 150)); // espacent).
            for (const x of window.__ebullets ?? []) {
              if (seen.has(x) || x.dead) continue;
              seen.add(x);
              if ((x.owner?.isBoss || Math.hypot((x.x ?? 9e3) - b.x, (x.y ?? 9e3) - b.y) < 140)) shots++;
            }
          }
          return { ck: +(b.fCk ?? -1).toFixed(3), shots };
        };
        const full = await shot(1);      // plancher : 0,7 EXACT
        const half = await shot(0.5);    // mi-jauge : 1 − 0,3×0,5 = 0,85
        b.frost = 0; b.frostT = 9;       // sèche : retour au plein
        return { full, half };
      }).catch(() => null);
      if (r) {
        const okFloor = Math.abs(r.full.ck - 0.7) <= 0.01 && r.half.ck > r.full.ck;
        console.log(`[boss] frost=1 → ck=${r.full.ck} (plancher 0,7 ${Math.abs(r.full.ck - 0.7) <= 0.01 ? '✓' : '⚠'}) · frost=0,5 → ck=${r.half.ck} (attendu 0,85)`);
        console.log(`[boss] tirs en vol pendant le gel : ${r.full.shots} — ${r.full.shots > 0 ? 'IL TIRE ENCORE ✓' : '⚠ MUET ?'} · plancher ${okFloor ? '✓' : '⚠'}`);
        if (!okFloor) fail++;
      } else { console.log('[boss] ⚠ mesure impossible'); fail++; }
    }
    await p.close();
  }

  // ——— 3. LA SONDE BORDS (SPEED=4, trois vagues ≥ SIDE_WAVE) ——————————————
  {
    const p = await open('?bench&aim&wave=6&speed=4'); // vagues ≥ 6 : entrées LATÉRALES (25 %)
    const seen = new Set(); let polls = 0, edgeHits = 0, maxEg = 0;
    const t0 = Date.now();
    while (seen.size < 3 && Date.now() - t0 < 240_000) {
      await wait(90);
      const q = await p.evaluate(() => window.__probe ? { w: window.__probe().wave, eg: window.__probe().eg } : null).catch(() => null);
      if (!q) continue;
      seen.add(q.w); polls++;
      if (q.eg > 0) { edgeHits++; maxEg = Math.max(maxEg, q.eg); }
    }
    console.log(`[bords] vagues vues ${[...seen].join(',')} · ${polls} sondes · images avec coque HORS de l'aire : ${edgeHits}${maxEg ? ` (max ${maxEg})` : ''} — attendu 0 après entrée ${edgeHits === 0 ? '✓' : '⚠'}`);
    if (edgeHits > 0) fail++;
    await p.close();
  }

  console.log(fail === 0 ? '\nX16k PROBE OK — jauge, plancher boss et bords conformes.' : `\nX16k PROBE — ${fail} SONDE(S) À REGARDER.`);
  await browser.close();
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

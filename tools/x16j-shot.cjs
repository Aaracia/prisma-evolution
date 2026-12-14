// X16j — CAPTURES DE LA PHASE « LISIBILITÉ » : quatre images en 1024×768.
//   · docs/x16j-d3.png / x16j-d4.png : ennemis NOMBREUX dont QUELQUES GELÉS —
//     la coque TEINTÉE bleu glacier (jamais d'ellipse verte ni de carré de
//     givre) sur le réalisme forcé (d = 3 puis d = 4).
//   · docs/x16j-vaisseau.png : 3 capsules actives (modules TEMPORAIRES),
//     2 boucliers, 5 AILIERS — seuls le vaisseau et ses ailiers doivent être
//     visibles (plus de halo, plus d'arc, plus d'anneaux autour).
//   · docs/x16j-boss-gel.png : un boss RALENTI (plancher 70 %) qui TIRE ENCORE.
// Le gel et les boosts sont REPOSÉS en boucle (leurs horloges coulent en jeu)
// puis la capture se prend. Mécanique : les x19-shot (puppeteer-core +
// chrome-headless-shell), posée sur window.__ship / __swarm / __heroes.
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
function Doc(f) { return path.join(__dirname, '..', 'docs', f); }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 600_000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=1024,768'],
  });

  const open = async (qs) => {
    const p = await browser.newPage();
    p.on('pageerror', (e) => console.log('ERREUR PAGE :', e.message.slice(0, 160)));
    await p.setViewport({ width: 1024, height: 768 });
    await p.goto(`http://localhost:8080/${qs}`, { waitUntil: 'load' });
    // X16j : main.js fait 450 Ko + cuisson — le clic JOUER peut arriver AVANT
    // ses écouteurs (la page reste alors au TITRE). On attend LA SONDE, puis
    // on reclique jusqu'à ce que l'état quitte « title ».
    for (let i = 0; i < 120; i++) {
      await wait(250);
      const st = await p.evaluate(() => (window.__probe ? window.__probe().st : null)).catch(() => null);
      if (st === 'title') await p.evaluate(() => document.querySelector('#play-btn')?.click()).catch(() => {});
      else if (st) break; // le jeu a démarré (ou un écran attend — géré plus bas)
    }
    return p;
  };

  // ——— 1/2. ENNEMIS NOMBREUX + GELÉS DISCRETS (d = 3 puis d = 4) ———————————
  // &wave=3 : la vague est DÉJÀ RICHE au démarrage (les ennemis SPAWNENT AU-
  // DESSUS de l'écran — la sonde exige des ennemis VISIBLES, y > 80) et les
  // sprites réalistes sont CUITS à ce réalisme.
  for (const [name, d] of [['x16j-d3.png', '3'], ['x16j-d4.png', '4']]) {
    const p = await open(`?bench&aim&d=${d}&wave=3&sec=300`);
    // Attendre une vague RICHE VISIBLE (≥ 14 ennemis à l'écran), puis les GELER :
    // la moitié figée (coque bleu glacier profonde), l'autre ralentie. REPOSÉ à
    // chaque poll (leurs horloges coulent en jeu) — la capture tombe pendant.
    let ok = false;
    for (let i = 0; i < 400 && !ok; i++) {
      await wait(250);
      ok = await p.evaluate(() => {
        const s = window.__swarm; if (!s || !window.__probe) return false;
        const es = s.enemies.filter((e) => !e.dead && e.y > 80); // VISIBLES
        if (es.length < 14) return false;
        es.slice(0, Math.min(7, es.length)).forEach((e, k) => {
          if (k % 2 === 0) e.figeT = Math.max(e.figeT, 1.2);           // FIGÉ (≈ 45 %)
          else { e.slowT = Math.max(e.slowT, 1.2); e.slowF = Math.min(e.slowF ?? 1, 0.55); } // RALENTI
        });
        return true;
      }).catch(() => false);
    }
    await wait(120); // laisser UNE frame peindre les teintes posées
    await p.screenshot({ path: Doc(name) });
    console.log(`[${name}] capture → docs/${name} (d=${d}${ok ? '' : ' ⚠ attente expirée'})`);
    await p.close();
  }

  // ——— 3. LE VAISSEAU SEUL AVEC SES AILIERS (3 capsules · 2 boucliers) ——————
  {
    const p = await open('?bench&aim&d=4&wave=4&sec=300'); // vague 4 : sprites réalistes CUITS
    const MID = { upgrade: '#upgrade-cards .pick-row', module: '#module-cards .pick-row' };
    let info = '';
    for (let i = 0; i < 400; i++) {
      await wait(250);
      const r = await p.evaluate((MID) => {
        const sh = window.__ship, s = window.__swarm, h = window.__heroes;
        if (!sh || !s) return { ready: false };
        const st = window.__probe();
        // Les écrans INTERMÉDIAires se règlent au clic (comme les x19-shot).
        if (MID[st.st]) document.querySelector(MID[st.st])?.click();
        else if (st.st === 'shop') { document.querySelector('#shop-cards .pick-row')?.click(); document.querySelector('#shop-close-btn')?.click(); }
        // 3 CAPSULES ACTIVES : modules TEMPORAIRES (jamais cristallisés).
        for (const id of ['triple', 'rapid', 'prisme']) {
          const m = sh.mods[id]; if (!m) continue;
          m.lvl = Math.max(m.lvl, 2); m.perma = false; m.time = Math.max(m.time ?? 0, 40);
        }
        sh.boucliers = Math.max(sh.boucliers, 2); // 2 BOUCLIERS (barre du haut)
        if (h) for (let k = 0; k < h.length; k++) h[k] = Math.max(h[k], 1 + k); // 5 AILIERS
        return { ready: st.st === 'playing' && st.t > 20, md: st.md, bc: st.bc, al: st.al };
      }, MID).catch(() => ({ ready: false }));
      if (r.ready) { info = `md=${r.md} bc=${r.bc} ailers=[${r.al}]`; break; }
    }
    await wait(350); // laisser syncHud ÉCRIRE les icônes (barre du haut)
    const caps = await p.evaluate(() => document.querySelector('#hud-caps')?.textContent ?? '?').catch(() => '?');
    await p.screenshot({ path: Doc('x16j-vaisseau.png') });
    console.log(`[x16j-vaisseau.png] capture → docs/x16j-vaisseau.png (icônes : « ${caps} » · ${info})`);
    await p.close();
  }

  // ——— 4. LE BOSS GELÉ/RALENTI QUI TIRE ENCORE ————————————————————————————
  {
    const p = await open('?bench&aim&wave=5&speed=2'); // speed=2 : le boss vit assez vite pour la photo
    let hasBoss = false;
    for (let i = 0; i < 400 && !hasBoss; i++) {
      await wait(250);
      hasBoss = await p.evaluate(() => window.__probe?.().bk !== '-' ?? false).catch(() => false);
    }
    // RALENTISSEMENT EN CONTINU (le latch du boss le maintient à 70 %) :
    for (let i = 0; i < 40; i++) {
      await p.evaluate(() => {
        const b = window.__swarm?.boss; if (!b || b.dead) return;
        b.figeT = Math.max(b.figeT, 1.5);          // STASE posée en boucle
        b.slowT = Math.max(b.slowT, 1.5);          // GEL posé en boucle
        b.slowF = Math.min(b.slowF ?? 1, 0.5);     // …sous le plancher : c'est LUI qui teste le 70 %
      }).catch(() => {});
      await wait(250);
    }
    // Capturer AU MOMOÙ OÙ le boss a DES TIRS EN VOL (il tire encore).
    let shotOk = false;
    for (let i = 0; i < 80 && !shotOk; i++) {
      shotOk = await p.evaluate(() => (window.__ebullets ?? []).some((b) => b.owner?.isBoss && !b.dead)).catch(() => false);
      if (!shotOk) await wait(150);
    }
    await p.screenshot({ path: Doc('x16j-boss-gel.png') });
    const st = await p.evaluate(() => window.__probe?.().bsi ?? '-').catch(() => '-');
    console.log(`[x16j-boss-gel.png] capture → docs/x16j-boss-gel.png (boss présent=${hasBoss} · tirs en vol=${shotOk} · ${String(st).slice(0, 80)})`);
    await p.close();
  }

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

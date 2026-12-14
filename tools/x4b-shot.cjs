// Capture X4b : LES PATRONS, partie 2 — le MODULE GEL (capsule carrée verte +
// flocon à 6 traits), TROIS nouvelles cartes de draft (COUP CRITIQUE ·
// CHAMP DE GRAVITÉ · RIPOSTE) et DEUX DUOS légendaires (FRAGMENTATION
// tri+spi, TROU NOIR car+spi) : cadre BICOLOR moitié-moitié, pastille dorée
// « DUO » et blason des deux icônes de patrons cuites. DOM réel (classes du
// jeu — .pick-row.duo, .pick-duo) échantillonné au puppeteer → docs/x4b.png.
// Même mécanique que x4a-shot (puppeteer-core + chrome-headless-shell).
const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');

function findShell() {
  const root = path.join(process.env.HOME ?? '', '.cache/puppeteer/chrome-headless-shell');
  for (const v of fs.readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('chrome-headless-shell introuvable (~/.cache/puppeteer)');
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--window-size=680,960'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 680, height: 960 });
  await page.goto('http://localhost:8080/?bench', { waitUntil: 'load' });

  await page.evaluate(async () => {
    const pat = await import('/src/patrons.js'); // icônes CUITES (blasons des duos)
    const pu = await import('/src/powerups.js'); // la capsule GEL (forme de patron)
    const cd = await import('/src/cards.js');    // cartes, duos + badges/blasons
    pat.prewarmPatronIcons();
    pu.prewarmPowerSprites();

    const box = document.createElement('div');
    box.id = 'x4b';
    box.style.cssText = 'position:fixed;left:0;top:0;width:648px;box-sizing:border-box;' +
      'padding:16px 18px;background:#0b1020;color:#cfe6ff;z-index:9;' +
      'font-family:ui-monospace,Menlo,monospace;display:flex;flex-direction:column;gap:14px';
    const titre = (t) => {
      const h = document.createElement('div');
      h.textContent = t;
      h.style.cssText = 'font-size:11px;font-weight:700;letter-spacing:.25em;color:#7d90b8';
      box.appendChild(h);
    };

    // ——— ÉTAGE 1 : LE MODULE GEL — capsule carrée verte + flocon à 6 traits —
    titre('NOUVEAU MODULE — GEL (LE CARRÉ : contrôle, 8 %/niv pendant 1,5 s)');
    const capRow = document.createElement('div');
    capRow.style.cssText = 'display:flex;gap:14px;align-items:center';
    const c = document.createElement('canvas');
    c.width = 192; c.height = 224; // ×2 interne
    c.style.cssText = 'width:96px;height:112px';
    const g = c.getContext('2d');
    g.scale(2, 2);
    const p = new pu.PowerUp(48, 76, 'gel'); // capsule figée (heure de capture)
    p.time = 0.9;
    p.draw(g); // faisceau + carré plein vert + liseré blanc + glyphe flocon
    capRow.appendChild(c);
    const lab = document.createElement('div');
    lab.innerHTML = `<b style="color:${pat.PATRONS.car.couleur}">GEL — LE CARRÉ</b><br>` +
      `<span style="font-size:9px;color:#7d90b8;line-height:1.5">chaque tir touché RALENTIT l'ennemi de 8 %<br>` +
      `par niveau (1,5 s · max 5 — cumul non additif)<br>teinte verte pâle sur la coque ralentie</span>`;
    capRow.appendChild(lab);
    box.appendChild(capRow);

    // ——— ÉTAGE 2 : le DRAFT — 3 nouvelles cartes + 2 DUOS (cadre bicolore,
    // pastille « DUO », blason des deux patrons). MÊME markup que renderDraft.
    titre('DRAFT — 3 NOUVELLES CARTES + 2 DUOS (CADRE BICOLOR + PASTILLE « DUO »)');
    const picks = document.createElement('div');
    picks.style.cssText = 'display:flex;flex-direction:column;gap:10px';
    const trio = ['coupcrit', 'gravite', 'riposte']; // tri · car · cer
    const duos = ['fragm', 'trounoir'];               // tri+spi · car+spi
    const line = (cc, i) => {
      const rar = cd.RARITIES[cc.rarity];
      const el = document.createElement('button');
      el.className = 'pick-row' + (cc.duo ? ' duo' : '') + (i === 0 ? ' sel' : '');
      el.type = 'button';
      const style = cc.duo
        ? `--uc:#ffd166;--uc1:${pat.PATRONS[cc.duo[0]].couleur};--uc2:${pat.PATRONS[cc.duo[1]].couleur}`
        : `--uc:${pat.PATRONS[cc.patron].couleur}`;
      el.style.cssText = `width:100%;${style}`;
      const duoTag = cc.duo ? ' <b class="pick-duo">DUO</b>' : '';
      const fam = cc.duo
        ? cc.duo.map((d) => pat.PATRONS[d].nom).join(' + ')
        : `${pat.PATRONS[cc.patron].nom}`;
      el.innerHTML = `<canvas width="144" height="144"></canvas>` +
        `<span class="pick-text"><span class="pick-name">${cc.name}${duoTag}</span>` +
        `<span class="pick-desc">${fam} · ${rar.name} — ${cc.desc}</span></span>`;
      picks.appendChild(el);
      cd.drawCardBadge(el.querySelector('canvas').getContext('2d'), cc, 144);
    };
    trio.forEach((id) => line(cd.CARDS.find((x) => x.id === id), 0));
    duos.forEach((id) => line(cd.CARDS.find((x) => x.id === id), 1));
    box.appendChild(picks);

    document.body.style.margin = '0';
    document.body.appendChild(box);
  });

  const out = path.join(__dirname, '..', 'docs', 'x4b.png');
  const el = await page.$('#x4b');
  await el.screenshot({ path: out });
  console.log('capture →', out);
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

// Capture X4a : LES PATRONS GÉOMÉTRIQUES, partie 1 — les données & couleurs.
// Trois étages : (1) les 5 ICÔNES de patron ; (2) UNE capsule PAR bonus — la
// forme du PATRON, pleine dans sa couleur + liseré blanc (anneau doré pour
// BOMBE/VIE, coffre inchangé) ; (3) 3 cartes de draft de patrons DIFFÉRENTS —
// cadre + badge + icône de coin dans la couleur du patron. DOM réel (classes
// du jeu) échantillonné au puppeteer → docs/x4a.png. Même mécanique que
// x3b-shot (puppeteer-core + chrome-headless-shell du cache).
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
    const pat = await import('/src/patrons.js'); // X4a : table + icônes CUITES
    const pu = await import('/src/powerups.js'); // capsules (formes de patrons)
    const cd = await import('/src/cards.js');    // badges de draft + raretés
    pat.prewarmPatronIcons();
    pu.prewarmPowerSprites();

    const box = document.createElement('div');
    box.id = 'x4a';
    box.style.cssText = 'position:fixed;left:0;top:0;width:648px;box-sizing:border-box;' +
      'padding:16px 18px;background:#0b1020;color:#cfe6ff;z-index:9;' +
      'font-family:ui-monospace,Menlo,monospace;display:flex;flex-direction:column;gap:14px';
    const titre = (t) => {
      const h = document.createElement('div');
      h.textContent = t;
      h.style.cssText = 'font-size:11px;font-weight:700;letter-spacing:.25em;color:#7d90b8';
      box.appendChild(h);
    };

    // ——— ÉTAGE 1 : les 5 icônes de patron (forme pleine + liseré blanc) ———
    titre('LES 5 PATRONS');
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:12px;justify-content:space-between';
    for (const id of pat.PATRON_ORDER) {
      const p = pat.PATRONS[id];
      const cell = document.createElement('div');
      cell.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:6px;width:104px';
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128; // ×2 interne — net comme au prewarm
      c.style.cssText = 'width:64px;height:64px';
      pat.drawPatronIcon(c.getContext('2d'), 64, 64, id, 120);
      const lab = document.createElement('div');
      lab.textContent = p.nom;
      lab.style.cssText = `font-size:9px;font-weight:700;letter-spacing:.1em;color:${p.couleur};text-align:center;text-shadow:0 0 9px ${p.couleur}`;
      const st = document.createElement('div');
      st.textContent = p.style;
      st.style.cssText = 'font-size:8px;color:#7d90b8;text-align:center;line-height:1.3';
      cell.append(c, lab, st);
      row.appendChild(cell);
    }
    box.appendChild(row);

    // ——— ÉTAGE 2 : UNE capsule PAR bonus (la forme de SON patron) —————————
    titre('CAPSULES — LA FORME DU PATRON, PLEINE + LISERÉ BLANC');
    const grid = document.createElement('div');
    grid.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px 6px';
    for (const type of ['triple', 'rapid', 'perce', 'missile', 'prisme',
      'shield', 'mirror', 'fantome', 'bomb', 'life', 'coffre']) {
      const t = pu.POWERUPS[type];
      const patron = t.patron ? pat.PATRONS[t.patron] : null;
      const cell = document.createElement('div');
      cell.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px;width:106px';
      const c = document.createElement('canvas');
      c.width = 192; c.height = 224; // ×2 interne
      c.style.cssText = 'width:96px;height:112px';
      const g = c.getContext('2d');
      g.scale(2, 2);
      const p = new pu.PowerUp(48, 76, type); // capsule figée (heure de capture)
      p.time = 0.9;
      p.draw(g);                              // beam + forme + anneau des rares
      const lab = document.createElement('div');
      lab.textContent = t.label;
      lab.style.cssText = `font-size:9px;font-weight:700;color:${t.color};text-shadow:0 0 8px ${t.color}`;
      const sub = document.createElement('div');
      sub.textContent = patron ? patron.nom : 'COFFRE — inchangé';
      sub.style.cssText = `font-size:8px;color:${patron ? '#7d90b8' : '#ffd166'};text-align:center`;
      cell.append(c, lab, sub);
      grid.appendChild(cell);
    }
    box.appendChild(grid);

    // ——— ÉTAGE 3 : 3 cartes de draft, patrons DIFFÉRENTS (car · hex · tri) —
    titre('DRAFT — CADRE & BADGE DANS LA COULEUR DU PATRON + ICÔNE EN COIN');
    const picks = document.createElement('div');
    picks.style.cssText = 'display:flex;flex-direction:column;gap:10px';
    const trio = ['sillage', 'orbs', 'canon']; // LE CARRÉ · L'HEXAGONE · LE TRIANGLE (X14c2 : glas → canon)
    trio.forEach((id, i) => {
      const c = cd.CARDS.find((x) => x.id === id);
      const p = pat.PATRONS[c.patron];
      const rar = cd.RARITIES[c.rarity];
      const el = document.createElement('button');
      el.className = 'pick-row' + (i === 0 ? ' sel' : '');
      el.type = 'button';
      el.style.cssText = `--uc:${p.couleur};width:100%`;
      el.innerHTML = `<canvas width="144" height="144"></canvas>` +
        `<span class="pick-text"><span class="pick-name">${c.name}</span>` +
        `<span class="pick-desc">${p.nom} · ${rar.name} — ${c.desc}</span></span>`;
      picks.appendChild(el);
      cd.drawCardBadge(el.querySelector('canvas').getContext('2d'), c, 144);
    });
    box.appendChild(picks);

    document.body.style.margin = '0';
    document.body.appendChild(box);
  });

  const out = path.join(__dirname, '..', 'docs', 'x4a.png');
  const el = await page.$('#x4a');
  await el.screenshot({ path: out });
  console.log('capture →', out);
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
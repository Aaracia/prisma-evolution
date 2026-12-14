// Capture X4c : LES PATRONS, partie 3 — LE VAISSEAU RACONTE LE BUILD. SIX
// états du MÊME vaisseau (L'ÉCLAIR) côte à côte : NU, puis investi À FOND
// (palier III = 9+) dans chacun des 5 patrons — ailerons/proue/lames (TRI),
// anneau/boucliers/halo (CER), plaques/cadre/cubes (CAR), drones/grille
// (HEX), spirale/étincelles (SPI). Toutes les pièces sont CUITES : on n'exécute
// que prewarmPatronGears + ship.draw. DOM réel → puppeteer → docs/x4c.png.
// Même mécanique que x4b-shot (puppeteer-core + chrome-headless-shell).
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
    args: ['--no-sandbox', '--window-size=760,520'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 760, height: 520 });
  await page.goto('http://localhost:8080/?bench', { waitUntil: 'load' });

  await page.evaluate(async () => {
    const pl = await import('/src/player.js');      // la classe Ship (draw complet)
    const pa = await import('/src/patrons.js');     // table + pièces CUITES
    pa.prewarmPatronGears();                        // toutes les greffes, une fois

    const box = document.createElement('div');
    box.id = 'x4c';
    box.style.cssText = 'position:fixed;left:0;top:0;width:740px;box-sizing:border-box;' +
      'padding:16px 18px;background:#0b1020;color:#cfe6ff;z-index:9;' +
      'font-family:ui-monospace,Menlo,monospace;display:flex;flex-direction:column;gap:10px';
    const h = document.createElement('div');
    h.textContent = 'X4c — LE VAISSEAU RACONTE LE BUILD : NU, PUIS INVESTI À FOND (PALIER III) DANS CHACUN DES 5 PATRONS';
    h.style.cssText = 'font-size:10px;font-weight:700;letter-spacing:.18em;color:#7d90b8;text-align:center';
    box.appendChild(h);

    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;justify-content:center';
    box.appendChild(row);

    // Les SIX états : nu (gear à 0), puis un palier III par patron.
    const states = [
      { pid: null, titre: 'NU', desc: 'aucun patron — la coque pure' },
      ...pa.PATRON_ORDER.map((pid) => ({ pid, titre: pa.PATRONS[pid].nom, desc: '×9 INVESTI — palier III' })),
    ];

    for (const st of states) {
      const cell = document.createElement('div');
      cell.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px;width:116px';
      const c = document.createElement('canvas');
      c.width = 232; c.height = 264; // ×2 interne : net sur Retina
      c.style.cssText = 'width:116px;height:132px;background:#080c18;border:1px solid ' +
        (st.pid ? pa.PATRONS[st.pid].couleur : '#3a465e') + '33;border-radius:8px';
      cell.appendChild(c);
      const g = c.getContext('2d');
      g.scale(2, 2);

      // LE MÊME vaisseau partout (L'ÉCLAIR), posé au centre, horloge figée.
      const sh = new pl.Ship('eclair');
      sh.x = 58; sh.y = 64; sh.time = 0.7;
      if (st.pid) for (const p of pa.PATRON_ORDER) sh.gear[p] = st.pid === p ? 3 : 0;
      sh.draw(g);

      const lab = document.createElement('div');
      lab.style.cssText = 'text-align:center;line-height:1.5';
      const col = st.pid ? pa.PATRONS[st.pid].couleur : '#8fa3c7';
      lab.innerHTML = `<b style="color:${col};font-size:10px;letter-spacing:.08em">${st.titre}</b>` +
        `<br><span style="font-size:8px;color:#7d90b8">${st.desc}</span>`;
      cell.appendChild(lab);
      row.appendChild(cell);
    }

    document.body.style.margin = '0';
    document.body.appendChild(box);
  });

  const out = path.join(__dirname, '..', 'docs', 'x4c.png');
  const el = await page.$('#x4c');
  await el.screenshot({ path: out });
  console.log('capture →', out);
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

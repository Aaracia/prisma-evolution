// SAUT2b — FUMÉE : l'écran de SINGULARITÉ s'ouvre, se pilote et SE PREND.
const puppeteer = require('puppeteer-core');
const { findShell } = require('./pool.cjs');
(async () => {
  const b = await puppeteer.launch({ executablePath: findShell(), args: ['--no-sandbox'] });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://localhost:${process.env.PORT ?? 8080}/`, { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await new Promise((r) => setTimeout(r, 500));

  // ——— l'écran : titre + 3 cartes + outils CACHÉS ————————————————————————
  const open = await p.evaluate(() => { window.__openSingularite(); return new Promise((r) => setTimeout(r, 120)); });
  const screen = await p.evaluate(() => ({
    title: document.querySelector('#draft-title').textContent,
    rows: [...document.querySelectorAll('#draft-cards .pick-row')].map((el) => el.querySelector('.card-banner').textContent),
    toolsHidden: document.querySelector('#draft-reroll').hidden && document.querySelector('#draft-ban').hidden,
    state: window.__probe().st,
  }));
  console.log('écran :', JSON.stringify(screen));

  // ——— clavier : ← puis Entrée (comme l'écran de cartes) ————————————————
  await p.keyboard.press('ArrowRight');
  await new Promise((r) => setTimeout(r, 80));
  await p.keyboard.press('Enter');
  await new Promise((r) => setTimeout(r, 150));
  const after = await p.evaluate(() => ({ st: window.__probe().st, sgu: window.__probe().sgu }));
  console.log('après ENTRÉE :', JSON.stringify(after));

  // ——— on Enchaîne les prises (8 sauts) : TOUS les ids doivent passer ———
  for (let k = 0; k < 8; k++) {
    await p.evaluate(() => window.__openSingularite());
    await new Promise((r) => setTimeout(r, 90));
    const st = await p.evaluate(() => window.__probe().st);
    if (st !== 'draft') { console.log('écran FERMÉ à', k, '— st =', st); break; }
    await p.evaluate(() => document.querySelectorAll('#draft-cards .pick-row')[0].click());
    await new Promise((r) => setTimeout(r, 120));
  }
  const fin = await p.evaluate(() => ({ sgu: window.__probe().sgu, st: window.__probe().st, lv: window.__probe().lv }));
  console.log('fin :', JSON.stringify(fin));

  // ——— le clavier ←→ + Espace sur un NOUVEL écran, puis ÉCHAP/pause ——————
  await p.evaluate(() => window.__openSingularite());
  await new Promise((r) => setTimeout(r, 90));
  const scr2 = await p.evaluate(() => ({ rows: document.querySelectorAll('#draft-cards .pick-row').length, toolsHidden: document.querySelector('#draft-reroll').hidden }));
  console.log('2ᵉ écran :', JSON.stringify(scr2), '(3 lignes attendues — les cumulables restent)');

  console.log('erreurs page :', errs.length, errs.slice(0, 4).join(' | '));
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

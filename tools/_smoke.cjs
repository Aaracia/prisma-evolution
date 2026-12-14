// X22 — FUMÉE : vague 7 (la STATION arrive vite), héros engagés, on SONDE.
const puppeteer = require('puppeteer-core');
const { findShell } = require('./pool.cjs');
(async () => {
  const b = await puppeteer.launch({ executablePath: findShell(), args: ['--no-sandbox'] });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8080/?bench&wave=13&aim', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await new Promise((r) => setTimeout(r, 400));
  await p.evaluate(() => window.__x18hero5()); // les CINQ héros engagés
  let t0 = 0;
  for (let k = 0; k < 90; k++) {
    await new Promise((r) => setTimeout(r, 1000));
    const q = await p.evaluate(() => { const q = window.__probe(); return { t: +q.t.toFixed(1), w: q.wave, en: q.en, stn: q.stn, stk: q.stk, shp: JSON.stringify(q.shp), ctl: q.ctl.map((x) => +x.toFixed(1)) }; });
    if (q.stn > 0 && !t0) t0 = q.t; if (k % 10 === 0 && q.stn > 0) console.log(JSON.stringify(q));
    if (q.ctl.length >= 1 || q.stn === 0 && t0) break; lastT = q.t;
  }
  console.log(t0 ? 'TTK station ≈ ' + (lastT - t0).toFixed(1) + ' s' : 'JAMAIS MORTEnous'); console.log('erreurs page :', errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

const puppeteer = require('puppeteer-core');
const { findShell } = require('./pool.cjs');
(async () => {
  const b = await puppeteer.launch({ executablePath: findShell(), args: ['--no-sandbox'] });
  const p = await b.newPage();
  p.on('pageerror', (e) => console.log('PAGEERR:', e.message));
  await p.goto('http://localhost:8080/?bench&stand', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await new Promise((r) => setTimeout(r, 500));
  await p.evaluate(() => window.__x22heroes(200));
  console.log('dbg:', JSON.stringify(await p.evaluate(() => window.__x22dbg())));
  let passes = 0, wasOn = false;
  const a = await p.evaluate(() => { const q = window.__probe(); return { t: q.t, dpp: q.dpp }; });
  for (let k = 0; k < 140; k++) {
    await new Promise((r) => setTimeout(r, 100));
    const s = await p.evaluate(() => ({ on: window.__x22dbg().raidOn, dpp: window.__probe().dpp }));
    if (s.on && !wasOn) passes++;
    wasOn = s.on;
  }
  const bb = await p.evaluate(() => { const q = window.__probe(); return { t: q.t, dpp: q.dpp }; });
  const dt = bb.t - a.t;
  console.log('fenetre', dt.toFixed(1), 's — passages:', passes, '(' + (passes / dt).toFixed(2) + '/s) — dpp/s:', ((bb.dpp - a.dpp) / dt).toFixed(0));
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

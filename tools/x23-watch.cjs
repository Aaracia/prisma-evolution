// X23 — LE MONITEUR DE VAGUE : ?bench&wave=N&aim (+ &ship=, &build=max) et on
// SONDE toutes les ~1,2 s : vague, boss (PV/phase/chrono/générateurs), DPS,
// escadrille — pour LIRE le blocage d'un boss. Usage : node tools/x23-watch.cjs [vague] [vaisseau] [build=max]
const puppeteer = require('puppeteer-core');
const { findShell } = require('./pool.cjs');
const WAVE = process.argv[2] ?? '5';
const SHIP = process.argv[3] ?? 'fleche';
const BUILD = process.argv[4] ?? '';
(async () => {
  const b = await puppeteer.launch({ executablePath: findShell(), args: ['--no-sandbox'] });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e.message)));
  await p.goto(`http://localhost:8080/?bench&wave=${WAVE}&aim${BUILD ? `&build=${BUILD}` : ''}&ship=${SHIP}&speed=4&norender`, { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await p.evaluate(() => window.__x18hero5 && window.__x18hero5()); // les héros engagés — l'appel compte
  let last = '';
  for (let i = 0; i < 70; i++) {
    await new Promise((r) => setTimeout(r, 1200));
    const s = await p.evaluate(() => {
      const q = window.__probe();
      return [q.t.toFixed(0), 'w' + q.wave, q.st, 'en' + q.en, 'bm' + q.bm, 'bh' + q.bh, 'ph' + q.bn,
        'bl' + (q.bl ?? -1), 'gn' + (q.gn ?? 0), 'dps' + q.dps, 'rga' + q.rga, 'rcl' + q.rcl,
        'rdg' + (q.rdg ?? 0), 'fa' + q.fa, 'lv' + q.lv].join(' ');
    }).catch((e) => 'ERR ' + String(e.message).slice(0, 40));
    if (s !== last) { console.log(s); last = s; } // n'affiche que les CHANGEMENTS
    const w = +s.split(' ')[1]?.slice(1);
    if (w > +WAVE && !s.includes(' w' + WAVE)) break;
  }
  console.log('ERRS:', errs.slice(0, 4).join(' | ') || 'none');
  await b.close();
})();

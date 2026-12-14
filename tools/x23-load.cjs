// X23 — LE CONTRÔLE DE CHARGEMENT : la page ouvre, les modules s'évaluent,
// les sondes existent — toute erreur remonte ici (pageerror CDP + filet).
const puppeteer = require('puppeteer-core');
const { findShell } = require('./pool.cjs');
(async () => {
  const b = await puppeteer.launch({ executablePath: findShell(), args: ['--no-sandbox'] });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e.message)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
  await p.goto('http://localhost:8080/?bench&wave=13&aim', { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 900));
  const info = await p.evaluate(() => ({
    hero5: typeof window.__x18hero5, probe: typeof window.__probe,
    dbg: typeof window.__x22dbg, le: window.__lastError ?? null,
  }));
  console.log(JSON.stringify(info), '| ERRS:', errs.slice(0, 6).join(' | ') || 'none');
  await b.close();
})();

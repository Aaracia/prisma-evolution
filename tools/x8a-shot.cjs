// Captures X8a : TOUTE LA PAGE — les deux panneaux HTML (MON BUILD · EFFETS
// ACTIFS) encadrant l'aire de jeu sur un écran large (1600×900).
//   1. docs/x8a-large.png — EN JEU, vague 8 avec le BUILD FINI (&build=max :
//      modules au max + 10 cartes) — les deux panneaux sont REMPLIS.
//   2. docs/x8a-draft.png — un DRAFT ouvert (window.__openDraft) avec les
//      NOUVEAUX TEXTES + le bouton « ? » du glossaire.
// Même mécanique que x7a-shot (puppeteer-core + chrome-headless-shell).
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
    args: ['--no-sandbox', '--window-size=1600,900'],
  });

  // ——— CAPTURE 1 : le plein écran avec les panneaux REMPLIS (vague 8) ———
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x8a] ERREUR PAGE :', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('[x8a] console.error :', m.text().slice(0, 200)); });
  await p.setViewport({ width: 1600, height: 900 });
  await p.goto('http://localhost:8080/?bench&wave=8&build=max', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await new Promise((r) => setTimeout(r, 6000)); // le banc remplit panneaux + capsules
  const out1 = path.join(__dirname, '..', 'docs', 'x8a-large.png');
  await p.screenshot({ path: out1 });
  console.log('[x8a] probe :', JSON.stringify(await p.evaluate(() => (window.__probe ? window.__probe() : null))));

  // ——— CAPTURE 2 : le DRAFT avec les nouveaux textes + le « ? » ———
  await p.goto('http://localhost:8080/?bench&wave=6', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await new Promise((r) => setTimeout(r, 3500));
  await p.evaluate(() => window.__openDraft && window.__openDraft());
  await new Promise((r) => setTimeout(r, 600));
  const out2 = path.join(__dirname, '..', 'docs', 'x8a-draft.png');
  await p.screenshot({ path: out2 });

  console.log('captures →', out1, '·', out2);
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

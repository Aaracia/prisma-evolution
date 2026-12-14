// X16c — DIAGNOSTIC DU BLOCAGE : qui SURVIT quand une vague s'arrête ?
// `node tools/x16c-stall.cjs <ship> <vague>` — sonde window.__swarm toutes
// les 10 s : type, y, hp des survivants + compteurs de vague.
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
  throw new Error('chrome-headless-shell introuvable');
}

const SHIP = process.argv[2] ?? 'demolisseur';
const WAVE0 = parseInt(process.argv[3] ?? '25', 10) || 25;
const SEC = parseInt(process.argv[4] ?? '200', 10) || 200;

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: (SEC + 180) * 1000,
    args: ['--no-sandbox', '--disable-background-timer-throttling', '--window-size=600,800'],
  });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log(`ERREUR PAGE : ${e.message}`));
  await page.goto(`http://localhost:8080/?bench&ship=${SHIP}&wave=${WAVE0}&aim&sec=${SEC + 60}`, { waitUntil: 'load' });
  await page.evaluate(() => document.querySelector('#play-btn').click());

  let printed = new Set(), lastPrint = -10;
  const wall = Date.now();
  while (Date.now() - wall < SEC * 1000) {
    await new Promise((r) => setTimeout(r, 5000));
    const d = await page.evaluate(() => {
      const s = window.__swarm;
      return {
        t: Math.round(window.__probe().t), wave: s.wave, cool: +s.cooldown.toFixed(1),
        salveLeft: s.salveLeft, reinforts: s.reinforts, jumpQ: s.jumpQ.length,
        boss: s.boss ? Math.round(s.boss.hp) : null,
        alive: s.enemies.filter((e) => !e.dead).map((e) => ({
          id: e.t.id, y: Math.round(e.y), x: Math.round(e.x),
          hp: Math.round(e.hp ?? 0), maxHp: Math.round(e.maxHp ?? 0), beh: e.t.behavior,
        })),
      };
    });
    // n'imprime qu'une signature NOUVELLE (ou toutes les 30 s)
    const sig = d.alive.map((a) => `${a.id}@${Math.round(a.y / 40)}`).join(',');
    if (sig !== d.lastSig || d.t - lastPrint > 30) {
      lastPrint = d.t;
      console.log(`t=${d.t}s vague=${d.wave} cool=${d.cool} svl=${d.salveLeft} rein=${d.reinforts} jQ=${d.jumpQ} boss=${d.boss}`);
      console.log(`   vivants(${d.alive.length}) : ${JSON.stringify(d.alive).slice(0, 400)}`);
    }
    d.lastSig = sig;
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
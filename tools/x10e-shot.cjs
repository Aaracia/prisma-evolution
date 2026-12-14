// Capture X10e : « FONDS ÉVOLUTIFS ET MUSIQUE » — les QUATRE fonds de secteur
// (docs/x10e-ceinture.png · -ruche.png · -noyau.png · -seuil.png) + la PAUSE
// avec le slider de musique (docs/x10e-pause.png). Chaque fond est capturé
// après __jumpTo(w) : le secteur s'annonce, puis le bandeau passe — on shot
// LE DÉCOR nu (la bannière est finie, les tirs lisibles par-dessus).
// Même mécanique que les x10d-shot (puppeteer-core + chrome-headless-shell).
const puppeteer = require('puppeteer-core');
const path = require('path');

function findShell() {
  const root = path.join(process.env.HOME ?? '', '.cache/puppeteer/chrome-headless-shell');
  for (const v of require('fs').readdirSync(root)) {
    const p = path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (require('fs').existsSync(p)) return p;
  }
  throw new Error('chrome-headless-shell introuvable (~/.cache/puppeteer)');
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DOC = (f) => path.join(__dirname, '..', 'docs', f);

// Les quatre SECTEURS d'un étage : vagues 3 (Ceinture) · 8 (Ruche) ·
// 12 (Noyau) · 17 (Seuil — étage 2 : le fond y revient avec sa VARIANTE).
const SHOTS = [
  { wave: 3, name: 'ceinture' },
  { wave: 8, name: 'ruche' },
  { wave: 12, name: 'noyau' },
  { wave: 17, name: 'seuil' },
];

(async () => {
  const browser = await puppeteer.launch({
    executablePath: findShell(),
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--window-size=900,1000'],
  });

  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log('[x10e] ERREUR PAGE :', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('[x10e] console.error :', m.text().slice(0, 200)); });
  await p.setViewport({ width: 900, height: 1000 });
  await p.goto('http://localhost:8080/?bench&aim', { waitUntil: 'load' });
  await p.evaluate(() => document.querySelector('#play-btn').click());
  await wait(900);

  for (const s of SHOTS) {
    // __jumpTo(w) : la vague w naît — le secteur s'annonce, LE FOND fonde (2 s).
    await p.evaluate((w) => window.__jumpTo(w), s.wave);
    await wait(4200); // bannière finie + fondu terminé : le décor NU se voit
    const probe = await p.evaluate(() => window.__probe());
    console.log(`[x10e] ${s.name} — vague ${probe.wave} · secteur ${probe.sk}`);
    await p.screenshot({ path: DOC(`x10e-${s.name}.png`) });
    console.log(`[x10e] capture → docs/x10e-${s.name}.png`);
  }

  // LA PAUSE : le slider de MUSIQUE (réglable séparément, mémorisé).
  await p.evaluate(() => document.querySelector('#pause-btn').click());
  await wait(400);
  await p.screenshot({ path: DOC('x10e-pause.png') });
  console.log('[x10e] capture → docs/x10e-pause.png');

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
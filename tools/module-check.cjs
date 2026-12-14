// ——— X14d — LE CONTRÔLE DES MODULES × CANONS (sans navigateur) ——————————
// player.js et modules.js s'importent DIRECTEMENT en Node (aucun DOM au
// chargement) : ce banc instancie un VRAI Ship, pose un canon + un build de
// modules, appelle shoot() et MESURE la salve au niveau 0 vs au niveau MAX.
// La vérité des effets est LA TABLE data-driven MODULE_GUN (modules.js) —
// chaque case de la table du brief doit PRODUIRE un changement visible :
//   TRIPLE  → +projectiles (missile : /niveau · bille/obus : /2 niveaux, 55 %)
//   PERCE   → +traversée (missile) · +rebond (bille) · +zone (obus, 12 %)
//   PRISME  → éclats d'impact (missile, 40 %) · rebonds qui mordent + (bille)
//            · +2 éclats de détonation par niveau (obus)
//   MISSILE → +vitesse/+dégâts (traqueur, 10 %) · guidé bonus comme la salve
//            (bille/obus — vérifié sur une RAFALE de volées)
// GEL et RAPID sont universels : RAPID se VOIT dans la cadence (cooling) de
// CHAQUE canon ; GEL ne se lit pas sur une salve (ralentissement — main.js).
// Une case IDENTIQUE au niveau 0 alors que la table prévoit un effet = ÉCHEC.
// Usage : node tools/module-check.cjs
const path = require('path');

const SHIP_URL = 'file://' + path.join(__dirname, '..', 'src', 'player.js');
const MOD_URL = 'file://' + path.join(__dirname, '..', 'src', 'modules.js');
const VAIS_URL = 'file://' + path.join(__dirname, '..', 'src', 'vaisseaux.js');

const fmt = (x, d = 2) => (+x).toFixed(d).replace(/\.?0+$/, '') || '0';

(async () => {
  const { Ship } = await import(SHIP_URL);
  const { MODULES, MODULE_ORDER, MODULE_GUN, MAX_VOLLEY, MISSILE_EVERY, RATE_BY_LEVEL } = await import(MOD_URL);
  const { MFX0 } = await import(VAIS_URL);

  // Les builds : niveau 0 (NU) vs le MAX de CHAQUE module seul.
  const maxLvl = {}; for (const id of MODULE_ORDER) maxLvl[id] = MODULES[id].max;

  // Un vaisseau NEUF, canon posé, modules posés — l'état de run est NEUTRE
  // (upDmg/upFire/atl = 1 : seule la table MODULE_GUN doit faire bouger).
  function newShip(gun, mods) {
    const s = new Ship('orbiteur');
    s.gun = gun; s.gunCol = '#ffffff'; s.bulletColor = '#aefcf6';
    s.mfx = Object.assign({}, MFX0); // la table FUSIONNÉE de base (missileN 2, bounceN 2…)
    s.sideN = 0; s.cueSalves = 0; s.echoP = false; s.megaP = false;
    s.composeP = false; s.marked = null; s.marked2 = null;
    s.gunRange = 0; s.rageT = 0; s.sigT = 0; s.fireAct = 1;
    for (const id of MODULE_ORDER) { const m = s.mods[id]; m.lvl = mods[id] ?? 0; m.perma = m.lvl > 0; }
    return s;
  }

  // Une (ou plusieurs) VOLÉE(s) — cooling remis à zéro : la rafale du module
  // MISSILE (un guidé tous les N tirs) se compte sur une SÉRIE de volées.
  function volley(gun, mods, nVol = 1) {
    const s = newShip(gun, mods);
    const all = [];
    let cooling = 0;
    for (let k = 0; k < nVol; k++) { s.cooling = 0; const out = s.shoot(); if (!cooling) cooling = s.cooling; for (const b of out) all.push(b); }
    return { bullets: all, cooling };
  }

  // LES METRIQUES d'une salve — ce que la table promet de faire bouger.
  function metrics(v) {
    const bs = v.bullets;
    let dmg = 0, pierce = 0, rich = 0, zone = 0, shImp = 0, shDet = 0, prw = 1, guides = 0, fanN = 0, vyMin = Infinity;
    for (const b of bs) {
      dmg += b.dmg;
      if ((b.pierce ?? 0) > pierce) pierce = b.pierce;
      const r = Math.max(b.rich ?? 0, b.wb ?? 0); if (r > rich) rich = r;
      if ((b.boomR ?? 0) > zone) zone = b.boomR;
      if ((b.shards ?? 0) > shImp) shImp = b.shards;
      if ((b.carryD ?? 0) > shDet) shDet = b.carryD;
      if ((b.prw ?? 1) > prw) prw = b.prw;
      if (b.fx === 'mis') guides++;
      if (Math.abs(b.vx ?? 0) > 1) fanN++; // un tir INCLINÉ (éventail TRIPLE de l'obus)
      if (Math.abs(b.vy) < vyMin) vyMin = Math.abs(b.vy);
    }
    return { n: bs.length, dmg, pierce, rich, zone, shImp, shDet, prw, guides, fanN, vy: vyMin === Infinity ? 0 : vyMin };
  }

  // ——— LES CASES : ce que LA TABLE MODULE_GUN promet, PAR canon × module.
  // Chaque prédicat retourne { champ, de, à, ok } — `de` = niveau 0, `à` =
  // niveau MAX ; ok = le changement promis par la table est BIEN observé.
  const RAFALE = 10; // volées d'une rafale — le guidé « tous les N tirs » se voit
  function expectations(gun, mod) {
    const v0 = volley(gun, {});
    const vmx = volley(gun, { [mod]: maxLvl[mod] });
    const m0 = metrics(v0);
    const mx = metrics(vmx);
    const raf = mod === 'missile' ? metrics(volley(gun, { [mod]: maxLvl[mod] }, RAFALE)) : null;
    const raf0 = mod === 'missile' ? metrics(volley(gun, {}, RAFALE)) : null;
    const G = MODULE_GUN; // LA table entière — les prédicats lisent G.<module>.<colonne>
    const c = (champ, de, a, ok) => ({ champ, de, a, ok: !!ok });
    const cap = (x) => Math.min(MAX_VOLLEY, x);

    if (gun === 'salve') {
      // Colonne SALVE (Flèche, Porte-essaim, Bélier) — « inchangé » PARTOUT
      // sauf TRIPLE (l'éventail SHOTS_BY_LEVEL) : les effets y DÉJÀ UNIVERSels
      // (PERCE traverse, PRISME rebondit, MISSILE pond, RAPID cadence).
      if (mod === 'triple') return [c('projectiles', m0.n, mx.n, mx.n > m0.n), c('dégâts/salve', m0.dmg, mx.dmg, mx.dmg > m0.dmg)];
      if (mod === 'perce') return [c('traversée', m0.pierce, mx.pierce, mx.pierce > m0.pierce)];
      if (mod === 'prisme') return [c('rebonds', m0.rich, mx.rich, mx.rich > m0.rich)];
      if (mod === 'missile') return [c('guidés/rafale', raf0.guides, raf.guides, raf.guides > raf0.guides)];
      if (mod === 'rapid') return [c('cadence (volées/s)', 1 / v0.cooling, 1 / vmx.cooling, vmx.cooling < v0.cooling)];
      return [c('—', 0, 0, true)]; // GEL : universel hors salve (main.js)
    }
    if (gun === 'missile') { // TRAQUEUR
      const baseN = MFX0.missileN | 0;
      if (mod === 'triple') { const want = cap(baseN + G.triple.missile.nPerLvl * maxLvl.triple);
        return [c('projectiles', m0.n, mx.n, mx.n === want), c('excédent à ' + fmt(G.triple.missile.w * 100) + ' %', m0.dmg, mx.dmg, mx.dmg > m0.n * 0 && mx.dmg > m0.dmg)]; }
      if (mod === 'perce') return [c('traversée/missile', m0.pierce, mx.pierce, mx.pierce === G.perce.missile.piercePerLvl * maxLvl.perce)];
      if (mod === 'prisme') return [c('éclats/impact', m0.shImp, mx.shImp, mx.shImp === G.prisme.missile.shardPerLvl * maxLvl.prisme)];
      if (mod === 'missile') return [c('vitesse missile', m0.vy, mx.vy, Math.abs(mx.vy / m0.vy - (1 + G.missile.missile.speedPerLvl * maxLvl.missile)) < 1e-6),
        c('dégâts/missile', m0.dmg / Math.max(1, m0.n), mx.dmg / Math.max(1, mx.n), Math.abs(mx.dmg / mx.n / (m0.dmg / m0.n) - (1 + G.missile.missile.dmgPerLvl * maxLvl.missile)) < 1e-6)];
      if (mod === 'rapid') return [c('cadence (volées/s)', 1 / v0.cooling, 1 / vmx.cooling, vmx.cooling < v0.cooling)];
      return [c('—', 0, 0, true)];
    }
    if (gun === 'bille') { // RICOCHET
      const baseNb = 1; // mfx.billeN absent → 1 bille de base (règle player.js)
      if (mod === 'triple') { const want = cap(baseNb + G.triple.bille.nPer2Lvl * ((maxLvl.triple / 2) | 0));
        return [c('projectiles', m0.n, mx.n, mx.n === want), c('excédent à ' + fmt(G.triple.bille.w * 100) + ' %', m0.dmg, mx.dmg, mx.dmg > m0.dmg)]; }
      if (mod === 'perce') return [c('rebonds', m0.rich, mx.rich, mx.rich === MFX0.bounceN + G.perce.bille.bouncePerLvl * maxLvl.perce)];
      if (mod === 'prisme') return [c('morsure/rebond', m0.prw, mx.prw, Math.abs(mx.prw - (1 + G.prisme.bille.dmgPerLvl * maxLvl.prisme)) < 1e-9)];
      if (mod === 'missile') return [c('guidés/rafale', raf0.guides, raf.guides, raf.guides > raf0.guides)];
      if (mod === 'rapid') return [c('cadence (volées/s)', 1 / v0.cooling, 1 / vmx.cooling, vmx.cooling < v0.cooling)];
      return [c('—', 0, 0, true)];
    }
    // gun === 'obus' — DÉMOLISSEUR
    if (mod === 'triple') { const want = cap(1 + G.triple.obus.nPer2Lvl * ((maxLvl.triple / 2) | 0));
      return [c('projectiles', m0.n, mx.n, mx.n === want), c('obus inclinés (éventail ±' + G.triple.obus.fan + '°)', m0.fanN, mx.fanN, mx.fanN > m0.fanN),
        c('excédent à ' + fmt(G.triple.obus.w * 100) + ' %', m0.dmg, mx.dmg, mx.dmg > m0.dmg)]; }
    if (mod === 'perce') return [c('zone/impact px', m0.zone, mx.zone, Math.abs(mx.zone - MFX0.blastR * (1 + G.perce.obus.zonePerLvl * maxLvl.perce)) < 1e-9)];
    if (mod === 'prisme') return [c('éclats/détonation', m0.shDet, mx.shDet, mx.shDet === G.prisme.obus.shardsPerLvl * maxLvl.prisme)];
    if (mod === 'missile') return [c('guidés/rafale', raf0.guides, raf.guides, raf.guides > raf0.guides)];
    if (mod === 'rapid') return [c('cadence (volées/s)', 1 / v0.cooling, 1 / vmx.cooling, vmx.cooling < v0.cooling)];
    return [c('—', 0, 0, true)];
  }

  // ——— LE TABLEAU ——————————————————————————————————————————————————————
  const GUN_NAMES = { salve: 'SALVE (Flèche/Essaim/Bélier)', missile: 'MISSILE (Traqueur)', bille: 'BILLE (Ricochet)', obus: 'OBUS (Démolisseur)' };
  let fails = 0, checks = 0;
  const lines = [];
  for (const gun of ['salve', 'missile', 'bille', 'obus']) {
    lines.push('', `── canon ${GUN_NAMES[gun]} ──`.padEnd(78, '─'));
    lines.push('module        effet mesuré                 niv.0     niv.MAX   verdict');
    for (const mod of MODULE_ORDER) {
      if (mod === 'gel' && gun !== 'salve') continue; // GEL : universel (main.js) — une ligne suffit
      const cs = expectations(gun, mod);
      for (const c of cs) {
        checks++; if (!c.ok) fails++;
        lines.push(
          `${mod.padEnd(13)} ${c.champ.slice(0, 28).padEnd(29)} ${fmt(c.de).padStart(8)} ${fmt(c.a).padStart(10)}   ${c.ok ? '✓' : 'ÉCHEC'}`);
      }
    }
  }
  // Plafond commun : AUCUNE salve ne dépasse MAX_VOLLEY projectiles.
  let capFail = 0;
  for (const gun of ['salve', 'missile', 'bille', 'obus'])
    for (const mod of MODULE_ORDER) {
      const v = metrics(volley(gun, Object.fromEntries(MODULE_ORDER.map((id) => [id, maxLvl[id]]))));
      if (v.n > MAX_VOLLEY) capFail++;
    }
  checks++; if (capFail) fails += capFail;

  console.log('══════ X14d — MODULES × CANONS (table MODULE_GUN) ══════');
  for (const l of lines) console.log(l);
  console.log('', `plafond MAX_VOLLEY = ${MAX_VOLLEY} projectiles/salve (tous canons, tous modules au MAX) : ${capFail ? capFail + ' ÉCHEC(S)' : '✓ tenu'}`);
  console.log('', `${checks} vérification(s) — ${fails ? fails + ' ÉCHEC(S)' : '0 échec'}.`);
  process.exitCode = fails ? 1 : 0;
})().catch((e) => { console.error('ERREUR :', e); process.exitCode = 1; });
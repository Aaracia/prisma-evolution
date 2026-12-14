// X16a2 — LE CONTRÔLE DU RYTHME : 500 PARTIES SIMULÉES DE 30 VAGUES pour
// chacun des SIX vaisseaux. Le simulateur rejoue LE cycle § 2 avec les OUTILS
// RÉELS de cards.js (rollDraft / forgeList / duoReady) :
//   · vague 1,4,7…  CARTE — rollDraft (3 distinctes jamais possédées), le
//     joueur prend une carte AU HASARD (la rareté est tirée par la table) ;
//   · vague 2,5,8…  FORGE — une carte TENUE montable monte d'un cran (au
//     hasard) ; S'IL N'Y A RIEN À MONTER : une carte nouvelle à la place ;
//   · vague 3,6,9…  BUTIN — la bourse d'or (aucune carte) ;
//   · vagues de BOSS (×5, et 16) — DUO disponible : le joueur en prend UN au
//     hasard ; sinon COFFRE = une carte nouvelle.
// Sortie par vaisseau : le NOMBRE MOYEN DE CARTES POSSÉDÉES À LA VAGUE 30
// (attendu ≈ 10), le nombre de FORGES, les DUOS obtenus — et DEUX violations
// qui doivent valoir 0 : une carte `per` d'un AUTRE vaisseau prise, et une
// ANCIENNE carte du paquet X14 sortie au tirage (le NOUVEAU CARDS ne la connaît
// plus). Usage : node tools/draft-check.cjs [parties] — défaut 500.
const GAMES = Math.max(10, parseInt(process.argv[2] ?? '500', 10) || 500);
const WAVES = 30; // la longueur d'une partie simulée (le brief X16a2)

const SHIPS = ['fleche', 'traqueur', 'ricochet', 'belier', 'essaim', 'demolisseur'];
const NAME = {
  fleche: 'LA FLÈCHE', traqueur: 'LE TRAQUEUR', ricochet: 'LE RICOCHET',
  belier: 'LE BÉLIER', essaim: 'LE PORTE-ESSAIM', demolisseur: 'LE DÉMOLISSEUR',
};
const RAR_LVL = { c: 1, r: 2, e: 3 }; // la table de cards.js (dupliquée : l'outil la relit elle-même plus bas)

// L'ANCIEN paquet X14 — CEUX QUI NE SURVIVENT PAS au nouveau CARDS sont INTERDITS.
const OLD_IDS = [
  'geo', 'orbs', 'sillage', 'vampire', 'frenesie', 'contrepnts', 'chanceux',
  'canon', 'doublecristal', 'surcharge', 'pointe', 'traque', 'hemorr', 'exec',
  'coquille', 'ressac', 'contreonde', 'fragments', 'poudre', 'eclats', 'mines',
  'fusion', 'cablage', 'relais', 'balise', 'essaimd', 'overclock', 'tourbillon',
  'etincelle', 'vortex', 'resonance',
  'fl-detente', 'fl-compose', 'fl-mig', 'tr-stab', 'tr-echo', 'tr-oeil2',
  'ri-mane', 'ri-bille2', 'ri-cue', 'be-crash', 'be-corne', 'be-rage',
  'pe-retour', 'pe-divise', 'pe-mere', 'de-poussiere', 'de-affutes', 'de-tnt',
  'nova', 'aureole', // les évolutions — mortes avec X16a
];

const BOSS_EVERY = 5; // boss.js — synchronisé ici (l'outil ne importe pas le DOM)
const FINAL_WAVE = 16;

(async () => {
  const { CARDS, rollDraft, forgeList, duoReady } = await import('../src/cards.js');
  if (!CARDS || !rollDraft || !forgeList || !duoReady) throw new Error('cards.js : rollDraft/forgeList/duoReady introuvables');
  const byId = new Map(CARDS.map((c) => [c.id, c]));
  const retired = OLD_IDS.filter((id) => !byId.has(id)); // ids vraiment MORTS
  const lvlOf = (r) => RAR_LVL[r] ?? 1;

  console.log(`draft-check — ${GAMES} parties simulées de ${WAVES} vagues par vaisseau (X16a2 — LE RYTHME)\n`);
  let bad = 0;
  for (const shipId of SHIPS) {
    const ownedGet = (id, owned) => owned.get(id) ?? 0;
    let sumCards = 0, sumForges = 0, sumDuos = 0;
    let perViol = 0, oldViol = 0;

    for (let g = 0; g < GAMES; g++) {
      const owned = new Map(); // id → NIVEAU DE RARETÉ tenu (C/R/E — les duos portent 1)
      const get = (id) => owned.get(id) ?? 0;
      let forges = 0, duos = 0;

      // UNE carte nouvelle au hasard — le pick du joueur (rollDraft ÉCRIT la rareté).
      const takeOne = () => {
        const three = rollDraft(get, 3, shipId);
        if (!three.length) return; // pool épuisé : le tirage rend moins
        const p = three[(Math.random() * three.length) | 0];
        if (p.card.per && !p.card.per.includes(shipId)) perViol++; // INTERDIT — le PER tient
        if (retired.includes(p.card.id)) oldViol++;                 // INTERDIT — l'ancien paquet
        owned.set(p.card.id, lvlOf(p.rar)); // la rareté TIRÉE est le niveau tenu
      };

      for (let w = 1; w <= WAVES; w++) {
        if (w % BOSS_EVERY === 0 || w % FINAL_WAVE === 0) { // BOSS : le coffre parle
          const ready = duoReady(get);                        // DUO disponible ?
          if (ready.length) { const d = ready[(Math.random() * ready.length) | 0]; owned.set(d.id, 1); duos++; }
          else takeOne();                                     // sinon : carte nouvelle (coffre)
          continue;
        }
        if (w % 3 === 1) { takeOne(); continue; }             // CARTE — vague 1,4,7…
        if (w % 3 === 2) {                                    // FORGE — vague 2,5,8…
          const up = forgeList(get);                          // TENUES montables (rareté < E)
          if (!up.length) { takeOne(); continue; }            // rien à monter : carte nouvelle
          const c = up[(Math.random() * up.length) | 0];      // le joueur monte une carte AU HASARD
          owned.set(c.id, Math.min(3, get(c.id) + 1));        // C → R → E
          forges++;
          continue;
        }
        // w % 3 === 0 : BUTIN — la bourse d'or (aucune carte au build).
      }
      // « Cartes possédées » = les CARTES SIMPLES tenues (les DUOS sont le
      // stats À PART du brief — ils ne comptent pas dans le ≈ 10).
      let simple = 0;
      for (const id of owned.keys()) if (!byId.get(id)?.duo) simple++;
      sumCards += simple; sumForges += forges; sumDuos += duos;
    }

    const avg = (n) => (n / GAMES).toFixed(2).padStart(5);
    const cards = sumCards / GAMES;
    console.log(
      `${NAME[shipId].padEnd(15)} cartes à la vague ${WAVES} ≈ ${avg(sumCards).trim()} (attendu ≈ 10) · ` +
      `forges ≈ ${avg(sumForges).trim()} · duos obtenus ≈ ${avg(sumDuos).trim()} · ` +
      `carte d'un autre vaisseau : ${perViol} · ancienne carte au tirage : ${oldViol}`);
    if (perViol || oldViol || cards < 8 || cards > 13) bad++;
  }
  console.log(bad
    ? `\nÉCHEC — ${bad} vaisseau(x) hors norme (cartes ≈ 10, 0 violation).`
    : `\nOK — le rythme tient : ~10 cartes à la vague ${WAVES}, forges et duos au cycle, 0 carte d'un autre vaisseau.`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
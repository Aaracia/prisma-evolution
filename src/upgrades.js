// ——— HANGAR MÉTA (S5 · v0.45.0) — UNE RANGÉE DE L'ARBRE ✧ ————————————————
// La table UPGRADES (le choix entre les vagues) EST MORTE : ses dons utiles
// sont devenus des CARTES COMMUNES du pool (cards.js). Le HANGAR survit — mais
// PAS comme monnaie : ses achats PERMANENTS sont désormais une RANGÉE DE
// NŒUDS de l'ARBRE (TREE.lv, mêmes id — niveaux déjà acquis à la migration).
// UNE SEULE MONNAIE : les ✧ ÉTOILES. Les anciens prix (crédits) se lisent en
// ✧ au dixième (la même proportion que la migration « crédits/10 ») : ajouter
// un achat permanent = une ligne ici.

export const HANGAR = [
  { id: 'coque',    name: 'COQUE',    desc: '+1 vie au départ',             max: 2, costs: [30, 80] },
  { id: 'moteur',   name: 'MOTEUR',   desc: '+5 % de vitesse par niveau',   max: 3, costs: [25, 60, 120] },
  { id: 'canon',    name: 'CANON',    desc: '+8 % de cadence par niveau',   max: 3, costs: [25, 60, 120] },
  { id: 'bouclier', name: 'BOUCLIER', desc: "+1 BOUCLIER au lancement par niveau (max 2 en simultané)", color: '#7dff8a', max: 2, costs: [40, 100] },
  { id: 'drops',    name: 'MAGASIN',  desc: '+5 % de bonus lâchés',         max: 2, costs: [35, 90] },
  { id: 'combo',    name: 'COMBO',    desc: '+0,4 s de fenêtre combo',      max: 2, costs: [35, 90] },
];

/** Prix ✧ du prochain niveau de `entry` (null si déjà au maximum) — les
 *  anciens credits se lisent en ✧ au dixième (arrondi, minimum 1). */
export function hangarCost(entry, lv) {
  return lv >= entry.max ? null : Math.max(1, Math.round(entry.costs[lv] / 10));
}

/** Traduit les niveaux du hangar en multiplicateurs appliqués au lancement.
 *  S5 : `lvlOf(id)` lit le NŒUD correspondant (TREE.lv — main.js passe treeLvl). */
export function metaMods(lvlOf) {
  const lv = (id) => lvlOf?.(id) ?? 0;
  return {
    lives: lv('coque'),                              // vies bonus au départ
    speedMul: Math.pow(1.05, lv('moteur')),          // vitesse ×1,05^n
    fireRate: Math.pow(1.08, lv('canon')),           // cadence ×1,08^n
    shieldBonus: lv('bouclier'),                     // boucliers offerts au départ
    dropBonus: 0.05 * lv('drops'),                   // chance de drop en plus
    comboWindow: 0.4 * lv('combo'),                  // secondes de fenêtre en plus
  };
}
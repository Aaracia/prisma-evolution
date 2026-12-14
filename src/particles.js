// Système de particules : explosions à la mort des ennemis, etc.
// POOL + BUDGET (optimisation) : les objets morts sont RÉUTILISÉS — aucune
// allocation à chaud, donc plus de pause du ramasse-miettes au moment des
// kills. Jamais plus de `budget` vivantes : au-delà, une particule est
// ÉCRASÉE par un curseur tournant (O(1), sans shift() qui re-décale tout).
// Le rendu groupe les particules par couleur : un seul fillStyle par couleur.

const DEFAULT_BUDGET = 300; // budget dur de particules à l'écran (qualité plein)

export class ParticleSystem {
  constructor() {
    this.items = []; // particules vivantes
    this.pool = [];  // objets recyclés, prêts à être réécrits (zéro GC)
    this.budget = DEFAULT_BUDGET; // la qualité adaptative peut le diviser
    this.rot = 0;    // curseur du budget : qui écraser quand ça déborde
    // Regroupement par couleur SANS allocation par frame : la Map ne sert qu'à
    // retrouver l'INDEX d'une couleur ; le rendu boucle sur deux tableaux
    // parallèles (couleurs + seaux), jamais sur les entrées de la Map.
    this.colorIdx = new Map(); // couleur → index (palette finie : ne grossit jamais)
    this.groupColors = [];     // couleurs dans l'ordre d'apparition (stable)
    this.buckets = [];         // tableaux recyclés, parallèles à groupColors
  }

  /** La qualité adaptative (F3) peut diviser le budget ; jamais l'agrandir ici. */
  setBudget(n) {
    this.budget = n;
    if (this.items.length > n) this.items.length = n; // coupe immédiate si déjà plein
  }

  /** X10b HIÉRARCHIE : multiplicateur de densité des bursts — main.js le passe
   *  à 0,5 quand plus de 40 de NOS projectiles sont à l'écran (les impacts
   *  se taisent pour laisser la place aux orbes et aux rayons fusionnés). */
  setScale(f) { this.scale = f; }

  /** Émet `n` particules radiales depuis (x, y). */
  burst(x, y, color, n = 14) {
    n = Math.max(1, Math.round(n * (this.scale ?? 1))); // X10b : densité bornée
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 190;
      const life = 0.35 + Math.random() * 0.45;
      const p = this.pool.pop() ?? {}; // recyclé si disponible, sinon neuf
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.size = 1.6 + Math.random() * 2.4; // X10d : plus PETITES — les bulles vertes ne masquent plus les ennemis
      p.life = life;
      p.max = life;
      p.color = color;
      this.items.push(p);
    }
    // Budget : au-delà, on ÉCRASE via un curseur tournant (swap-and-pop O(1)).
    // Le shift() de la version précédente re-décalait tout le tableau à chaque
    // kill ; ici rien ne bouge sauf la case visée.
    while (this.items.length > this.budget) {
      const i = this.rot % this.items.length;
      this.rot = (i + 1) % Math.max(1, this.items.length - 1);
      const old = this.items[i];
      this.pool.push(old);            // l'écrasée retourne vivre dans le pool
      const last = this.items.pop();  // swap-and-pop : O(1), pas de décalage
      if (i < this.items.length) this.items[i] = last;
    }
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx -= p.vx * 3 * dt; // traînée
      p.vy += p.vy * -1.5 * dt + 90 * dt; // léger gravité après freinage
      p.life -= dt;
      if (p.life <= 0) { // morte → swap-and-pop vers le pool, O(1)
        this.pool.push(p);
        const last = this.items.pop();
        if (i < this.items.length) this.items[i] = last;
      }
    }
  }

  draw(ctx) {
    // Regroupement par couleur : un fillStyle posé UNE fois par couleur au lieu
    // d'un parsing de chaîne par particule. Les seaux sont réutilisés (longueur
    // remise à zéro) et la boucle d'affichage va par INDEX — aucune entrée de
    // Map déballée, aucun tableau alloué par frame.
    const gc = this.groupColors;
    for (let i = 0; i < gc.length; i++) this.buckets[i].length = 0;
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i];
      let ix = this.colorIdx.get(p.color);
      if (ix === undefined) { // première fois que cette couleur apparaît : un seau de plus
        ix = gc.length;
        gc.push(p.color);
        this.buckets.push([]);
        this.colorIdx.set(p.color, ix);
      }
      this.buckets[ix].push(p);
    }
    for (let i = 0; i < gc.length; i++) {
      const g = this.buckets[i];
      if (g.length === 0) continue;
      ctx.fillStyle = gc[i]; // ← le SEUL changement de style par couleur
      for (let j = 0; j < g.length; j++) {
        const p = g[j];
        const f = p.life / p.max; // 1 → 0 : la particule meurt
        ctx.globalAlpha = (f > 0 ? Math.min(1, f) : 0) * 0.65; // X10d : opacité bornée — l'explosion respire
        const s = p.size * f;     // rétrécit en mourant
        ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      }
    }
    ctx.globalAlpha = 1;
  }

  clear() {
    for (const p of this.items) this.pool.push(p);
    this.items.length = 0;
  }
}
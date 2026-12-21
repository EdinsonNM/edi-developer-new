/**
 * Ant Colony Optimization (ACO) para el Problema del Agente Viajero (TSP)
 * implementado SIN matrices n×n.
 *
 * Una implementación clásica guarda dos matrices densas: distancias y
 * feromonas (O(n²) memoria). Aquí todo vive en listas enlazadas:
 *
 *  - Feromonas: cada ciudad tiene una lista enlazada de aristas (EdgeNode)
 *    que SOLO contiene las aristas que alguna hormiga ha recorrido. Una arista
 *    ausente vale `tauMin` implícitamente (estilo Max-Min Ant System).
 *    La evaporación es perezosa: en lugar de recorrer todas las aristas en cada
 *    iteración se multiplica un factor global `scale`, y el valor real de una
 *    arista es `stored * scale`. Las aristas que caen por debajo de `tauMin`
 *    se podan de la lista, así la memoria se mantiene proporcional a los
 *    caminos "vivos" y no a n².
 *  - Distancias: se calculan al vuelo (euclidiana); no hay matriz.
 *  - Ciudades no visitadas: lista doblemente enlazada (prev/next) que permite
 *    quitar una ciudad en O(1) mientras la hormiga construye su recorrido.
 *  - Listas de candidatos: cada ciudad guarda sus k vecinos más cercanos, de
 *    modo que la regla probabilística evalúa O(k) opciones y no O(n).
 */

import { DEFAULT_PARAMS, type AcoParams, type City, type RandomSource } from "./entities";

/** Nodo de la lista enlazada de feromonas de una ciudad. */
class EdgeNode {
  to: number;
  /** Valor guardado; la feromona real es stored * scale (evaporación perezosa). */
  stored: number;
  next: EdgeNode | null;
  constructor(to: number, stored: number, next: EdgeNode | null) {
    this.to = to;
    this.stored = stored;
    this.next = next;
  }
}

export interface EdgeView {
  a: number;
  b: number;
  tau: number;
}

export interface IterationResult {
  iteration: number;
  iterationBest: number;
  bestLength: number;
  improved: boolean;
}

const MIN_SCALE = 1e-12;
/** Hormigas que depositan feromona por iteración (ranking). */
const RANK_WIDTH = 6;
/** Iteraciones sin mejora antes de reiniciar el rastro. */
const RESTART_AFTER = 250;

export class AntColony {
  readonly cities: City[];
  readonly n: number;
  params: AcoParams;

  /** Cabeza de la lista enlazada de feromonas por ciudad (arista guardada en min(i,j)). */
  private heads: (EdgeNode | null)[];
  private edgeCount = 0;
  /** Factor global de evaporación perezosa. */
  private scale = 1;
  private tauMin: number;
  private tauMax: number;

  /** Vecinos más cercanos de cada ciudad (k por ciudad, no n). */
  private neighbors: Int32Array[];

  /** Lista doblemente enlazada de no visitadas (reutilizada por cada hormiga). */
  private prev: Int32Array;
  private next: Int32Array;
  private visited: Uint8Array;
  private unvisitedHead = -1;

  bestTour: Int32Array | null = null;
  bestLength = Infinity;
  iteration = 0;
  restarts = 0;
  history: number[] = [];
  private lastImprovement = 0;

  private rng: RandomSource;

  constructor(cities: City[], params: Partial<AcoParams> = {}, rng: RandomSource = Math.random) {
    this.cities = cities;
    this.n = cities.length;
    this.params = { ...DEFAULT_PARAMS, ...params };
    this.rng = rng;
    this.heads = new Array(this.n).fill(null);
    this.prev = new Int32Array(this.n);
    this.next = new Int32Array(this.n);
    this.visited = new Uint8Array(this.n);
    this.neighbors = this.buildNeighbors(this.params.candidates);

    const nn = this.n > 1 ? this.nearestNeighborLength() : 1;
    this.tauMax = 1 / (this.params.rho * nn);
    this.tauMin = this.tauMax / (2 * Math.max(this.n, 2));
  }

  /** Distancia euclidiana calculada al vuelo (sin matriz). */
  distance(i: number, j: number): number {
    const a = this.cities[i];
    const b = this.cities[j];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  tourLength(tour: ArrayLike<number>): number {
    let len = 0;
    for (let i = 0; i < tour.length; i++) {
      len += this.distance(tour[i], tour[(i + 1) % tour.length]);
    }
    return len;
  }

  // ───────────────────────────── feromonas ─────────────────────────────

  private findEdge(i: number, j: number): EdgeNode | null {
    const a = i < j ? i : j;
    const b = i < j ? j : i;
    for (let e = this.heads[a]; e; e = e.next) if (e.to === b) return e;
    return null;
  }

  /** Feromona real de la arista (i,j); las ausentes valen tauMin. */
  pheromone(i: number, j: number): number {
    const e = this.findEdge(i, j);
    if (!e) return this.tauMin;
    const tau = e.stored * this.scale;
    return tau < this.tauMin ? this.tauMin : tau;
  }

  private deposit(i: number, j: number, amount: number): void {
    const a = i < j ? i : j;
    const b = i < j ? j : i;
    let e = this.findEdge(a, b);
    if (!e) {
      // se inserta al inicio partiendo del nivel base tauMin
      e = new EdgeNode(b, this.tauMin / this.scale, this.heads[a]);
      this.heads[a] = e;
      this.edgeCount++;
    }
    const tau = Math.min(this.tauMax, e.stored * this.scale + amount);
    e.stored = tau / this.scale;
  }

  private depositTour(tour: Int32Array, amount: number): void {
    for (let i = 0; i < this.n; i++) this.deposit(tour[i], tour[(i + 1) % this.n], amount);
  }

  /** Evaporación O(1): solo cambia el factor global. */
  private evaporate(): void {
    this.scale *= 1 - this.params.rho;
    if (this.scale < MIN_SCALE) this.renormalize();
  }

  /** Reescala los valores guardados y poda aristas que ya no aportan. */
  private renormalize(): void {
    const s = this.scale;
    this.edgeCount = 0;
    for (let i = 0; i < this.n; i++) {
      let prev: EdgeNode | null = null;
      let e = this.heads[i];
      while (e) {
        e.stored *= s;
        if (e.stored <= this.tauMin) {
          if (prev) prev.next = e.next;
          else this.heads[i] = e.next;
        } else {
          this.edgeCount++;
          prev = e;
        }
        e = e.next;
      }
    }
    this.scale = 1;
  }

  /** Poda periódica de aristas evaporadas hasta tauMin. */
  private prune(): void {
    const limit = this.tauMin / this.scale;
    this.edgeCount = 0;
    for (let i = 0; i < this.n; i++) {
      let prev: EdgeNode | null = null;
      let e = this.heads[i];
      while (e) {
        if (e.stored <= limit) {
          if (prev) prev.next = e.next;
          else this.heads[i] = e.next;
        } else {
          this.edgeCount++;
          prev = e;
        }
        e = e.next;
      }
    }
  }

  // ──────────────────────── construcción de tours ───────────────────────

  private buildNeighbors(k: number): Int32Array[] {
    const kk = Math.min(k, this.n - 1);
    const result: Int32Array[] = [];
    // Por ciudad se mantiene solo un pequeño heap/arreglo de k vecinos.
    for (let i = 0; i < this.n; i++) {
      const ids = new Int32Array(kk);
      const ds = new Float64Array(kk).fill(Infinity);
      for (let j = 0; j < this.n; j++) {
        if (j === i) continue;
        const d = this.distance(i, j);
        if (d >= ds[kk - 1]) continue;
        let p = kk - 1;
        while (p > 0 && ds[p - 1] > d) {
          ds[p] = ds[p - 1];
          ids[p] = ids[p - 1];
          p--;
        }
        ds[p] = d;
        ids[p] = j;
      }
      result.push(ids);
    }
    return result;
  }

  private resetUnvisited(): void {
    for (let i = 0; i < this.n; i++) {
      this.prev[i] = i - 1;
      this.next[i] = i + 1 < this.n ? i + 1 : -1;
      this.visited[i] = 0;
    }
    this.unvisitedHead = this.n > 0 ? 0 : -1;
  }

  private removeUnvisited(c: number): void {
    const p = this.prev[c];
    const nx = this.next[c];
    if (p !== -1) this.next[p] = nx;
    else this.unvisitedHead = nx;
    if (nx !== -1) this.prev[nx] = p;
    this.visited[c] = 1;
  }

  private nearestNeighborLength(): number {
    this.resetUnvisited();
    let cur = 0;
    this.removeUnvisited(0);
    let len = 0;
    while (this.unvisitedHead !== -1) {
      let best = -1;
      let bestD = Infinity;
      for (let c = this.unvisitedHead; c !== -1; c = this.next[c]) {
        const d = this.distance(cur, c);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      len += bestD;
      this.removeUnvisited(best);
      cur = best;
    }
    return len + this.distance(cur, 0) || 1;
  }

  private weight(i: number, j: number): number {
    const tau = this.pheromone(i, j);
    const eta = 1 / (this.distance(i, j) || 1e-9);
    return Math.pow(tau, this.params.alpha) * Math.pow(eta, this.params.beta);
  }

  private chooseNext(cur: number): number {
    const cand = this.neighbors[cur];
    let total = 0;
    let bestW = -1;
    let bestC = -1;
    const weights: number[] = [];
    const ids: number[] = [];
    for (let k = 0; k < cand.length; k++) {
      const c = cand[k];
      if (this.visited[c]) continue;
      const w = this.weight(cur, c);
      weights.push(w);
      ids.push(c);
      total += w;
      if (w > bestW) {
        bestW = w;
        bestC = c;
      }
    }

    if (ids.length === 0) {
      // Todos los candidatos visitados: se recorre la lista de no visitadas.
      for (let c = this.unvisitedHead; c !== -1; c = this.next[c]) {
        const w = this.weight(cur, c);
        if (w > bestW) {
          bestW = w;
          bestC = c;
        }
      }
      return bestC;
    }

    if (this.rng() < this.params.q0) return bestC;

    let r = this.rng() * total;
    for (let k = 0; k < ids.length; k++) {
      r -= weights[k];
      if (r <= 0) return ids[k];
    }
    return ids[ids.length - 1];
  }

  private constructTour(): Int32Array {
    const tour = new Int32Array(this.n);
    this.resetUnvisited();
    const start = Math.floor(this.rng() * this.n);
    this.removeUnvisited(start);
    tour[0] = start;
    for (let step = 1; step < this.n; step++) {
      const nxt = this.chooseNext(tour[step - 1]);
      this.removeUnvisited(nxt);
      tour[step] = nxt;
    }
    return tour;
  }

  /** Ejecuta una iteración completa de la colonia. */
  step(): IterationResult {
    if (this.n < 3) {
      return { iteration: this.iteration, iterationBest: 0, bestLength: 0, improved: false };
    }
    // Cada hormiga construye su recorrido; guardamos los mejores (ranking).
    const w = Math.max(1, Math.min(RANK_WIDTH, this.params.ants));
    const ranked: { tour: Int32Array; len: number }[] = [];
    for (let a = 0; a < this.params.ants; a++) {
      const tour = this.constructTour();
      const len = this.tourLength(tour);
      if (ranked.length < w || len < ranked[ranked.length - 1].len) {
        ranked.push({ tour, len });
        ranked.sort((x, y) => x.len - y.len);
        if (ranked.length > w) ranked.pop();
      }
    }

    if (this.params.localSearch) {
      ranked[0].len = this.twoOpt(ranked[0].tour, ranked[0].len);
    }
    const iterBestLen = ranked[0].len;

    let improved = false;
    if (iterBestLen < this.bestLength - 1e-12) {
      this.bestLength = iterBestLen;
      this.bestTour = ranked[0].tour.slice();
      this.tauMax = 1 / (this.params.rho * this.bestLength);
      this.tauMin = this.tauMax / (2 * this.n);
      this.lastImprovement = this.iteration;
      improved = true;
    }

    // Rank-based Ant System con límites Max-Min: evaporación O(1) y depósito
    // de las w mejores hormigas de la iteración + la mejor global.
    this.evaporate();
    for (let r = 0; r < ranked.length - 1 && r < w - 1; r++) {
      this.depositTour(ranked[r].tour, ((w - 1 - r) * this.params.q) / ranked[r].len);
    }
    if (this.bestTour) this.depositTour(this.bestTour, (w * this.params.q) / this.bestLength);

    // Estancamiento: se "olvida" el rastro (se vacían las listas) y la
    // colonia vuelve a explorar conservando la mejor ruta conocida.
    if (this.iteration - this.lastImprovement > RESTART_AFTER) {
      this.heads.fill(null);
      this.edgeCount = 0;
      this.scale = 1;
      this.lastImprovement = this.iteration;
      this.restarts++;
    }

    this.iteration++;
    if (this.iteration % 10 === 0) this.prune();
    this.history.push(this.bestLength);
    return { iteration: this.iteration, iterationBest: iterBestLen, bestLength: this.bestLength, improved };
  }

  /**
   * 2-opt restringido a la lista de candidatos: para cada ciudad solo prueba
   * reconectar con sus k vecinos, O(n·k) por pasada en vez de O(n²).
   */
  private twoOpt(tour: Int32Array, length: number): number {
    const n = this.n;
    const pos = new Int32Array(n);
    for (let i = 0; i < n; i++) pos[tour[i]] = i;
    let improved = true;
    let passes = 0;
    while (improved && passes < 8) {
      improved = false;
      passes++;
      for (let i = 0; i < n; i++) {
        const a = tour[i];
        const b = tour[(i + 1) % n];
        const dab = this.distance(a, b);
        const cand = this.neighbors[a];
        for (let k = 0; k < cand.length; k++) {
          const c = cand[k];
          const dac = this.distance(a, c);
          if (dac >= dab) break; // vecinos ordenados: no hay mejora posible
          const j = pos[c];
          const d = tour[(j + 1) % n];
          if (c === b || d === a) continue;
          const delta = dac + this.distance(b, d) - dab - this.distance(c, d);
          if (delta < -1e-12) {
            // invierte el segmento b..c (posiciones i+1..j, circular)
            let l = (i + 1) % n;
            let r = j;
            let steps = ((r - l + n) % n + 1) >> 1;
            while (steps-- > 0) {
              const t = tour[l];
              tour[l] = tour[r];
              tour[r] = t;
              pos[tour[l]] = l;
              pos[tour[r]] = r;
              l = (l + 1) % n;
              r = (r - 1 + n) % n;
            }
            length += delta;
            improved = true;
            break;
          }
        }
      }
    }
    return length;
  }

  // ───────────────────────────── inspección ────────────────────────────

  /** Aristas con feromona almacenadas en las listas enlazadas. */
  get storedEdges(): number {
    return this.edgeCount;
  }

  /** Celdas que ocuparía la matriz de feromonas clásica. */
  get matrixCells(): number {
    return this.n * this.n;
  }

  get maxPheromone(): number {
    return this.tauMax;
  }

  /** Recorre las listas enlazadas para dibujar los rastros de feromona. */
  forEachEdge(fn: (edge: EdgeView) => void): void {
    for (let a = 0; a < this.n; a++) {
      for (let e = this.heads[a]; e; e = e.next) {
        const tau = e.stored * this.scale;
        if (tau > this.tauMin) fn({ a, b: e.to, tau });
      }
    }
  }
}

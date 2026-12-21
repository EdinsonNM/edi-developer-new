/**
 * Red de calles de una ciudad: un grafo de esquinas (nodos) y tramos de
 * calle (segmentos). Las rutas entre dos puntos siguen las calles y doblan
 * en las esquinas; la distancia es la del recorrido por la red, no la recta.
 *
 * La adyacencia se guarda en listas enlazadas (head/next por arista) y los
 * caminos más cortos se calculan con Dijkstra bajo demanda y se cachean solo
 * para las esquinas de origen que se consultan (los destinos), no n².
 */

export interface StreetNode {
  x: number;
  y: number;
}

export interface StreetSegment {
  a: number;
  b: number;
  length: number;
  /** Avenida principal (solo afecta a cómo se dibuja). */
  avenue: boolean;
}

export type BlockKind = "buildings" | "park";

/** Manzana rectangular entre calles. */
export interface CityBlock {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  kind: BlockKind;
  seed: number;
}

export interface CityMap {
  nodes: StreetNode[];
  segments: StreetSegment[];
  blocks: CityBlock[];
}

/** Puerto: genera el mapa de calles de una ciudad. */
export interface CityMapGenerator {
  generate(): CityMap;
}

interface ShortestTree {
  dist: Float64Array;
  /** Segmento por el que se llega a cada nodo (-1 en el origen). */
  via: Int32Array;
}

export class StreetNetwork {
  readonly map: CityMap;
  /** Listas enlazadas de adyacencia: head[nodo] → arista → next[arista]. */
  private readonly head: Int32Array;
  private readonly next: Int32Array;
  private readonly edgeTo: Int32Array;
  private readonly edgeSeg: Int32Array;
  private readonly trees = new Map<number, ShortestTree>();

  constructor(map: CityMap) {
    this.map = map;
    const n = map.nodes.length;
    const m = map.segments.length * 2;
    this.head = new Int32Array(n).fill(-1);
    this.next = new Int32Array(m);
    this.edgeTo = new Int32Array(m);
    this.edgeSeg = new Int32Array(m);
    let e = 0;
    map.segments.forEach((s, i) => {
      for (const [from, to] of [
        [s.a, s.b],
        [s.b, s.a],
      ]) {
        this.edgeTo[e] = to;
        this.edgeSeg[e] = i;
        this.next[e] = this.head[from];
        this.head[from] = e;
        e++;
      }
    });
  }

  get nodeCount(): number {
    return this.map.nodes.length;
  }

  /** Distancia por calles entre dos esquinas. */
  distance(from: number, to: number): number {
    if (from === to) return 0;
    return this.tree(from).dist[to];
  }

  /** Esquinas por las que pasa la ruta más corta (incluye extremos). */
  path(from: number, to: number): number[] {
    const segs = this.pathSegments(from, to);
    const nodes = [from];
    let cur = from;
    for (const s of segs) {
      const seg = this.map.segments[s];
      cur = seg.a === cur ? seg.b : seg.a;
      nodes.push(cur);
    }
    return nodes;
  }

  /** Tramos de calle de la ruta más corta, en orden desde `from`. */
  pathSegments(from: number, to: number): number[] {
    if (from === to) return [];
    // se usa el árbol de `to` y se camina hacia él, así la ruta sale en orden
    const t = this.tree(to);
    const out: number[] = [];
    let cur = from;
    let guard = this.nodeCount;
    while (cur !== to && guard-- > 0) {
      const s = t.via[cur];
      if (s < 0) break;
      out.push(s);
      const seg = this.map.segments[s];
      cur = seg.a === cur ? seg.b : seg.a;
    }
    return out;
  }

  /**
   * Una ruta más corta elegida al azar entre todas las que empatan. En una
   * cuadrícula hay muchas formas de llegar con la misma distancia (doblar
   * antes o después), así cada hormiga camina por calles distintas sin que
   * cambie la longitud que ve el algoritmo.
   */
  randomPathSegments(from: number, to: number, rng: () => number): number[] {
    if (from === to) return [];
    const dist = this.tree(to).dist;
    const out: number[] = [];
    let cur = from;
    let guard = this.nodeCount;
    const options: number[] = [];
    while (cur !== to && guard-- > 0) {
      options.length = 0;
      for (let e = this.head[cur]; e !== -1; e = this.next[e]) {
        const seg = this.edgeSeg[e];
        const len = this.map.segments[seg].length;
        if (Math.abs(dist[this.edgeTo[e]] + len - dist[cur]) < 1e-9) options.push(e);
      }
      if (options.length === 0) return this.pathSegments(from, to);
      const e = options[Math.floor(rng() * options.length)];
      out.push(this.edgeSeg[e]);
      cur = this.edgeTo[e];
    }
    return out;
  }

  /** Esquina más cercana a un punto (para colocar destinos con un clic). */
  nearestNode(x: number, y: number): number {
    let best = 0;
    let bestD = Infinity;
    this.map.nodes.forEach((p, i) => {
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  /** ¿Todas las esquinas están conectadas? */
  isConnected(): boolean {
    if (this.nodeCount === 0) return true;
    const d = this.tree(0).dist;
    for (let i = 0; i < d.length; i++) if (!Number.isFinite(d[i])) return false;
    return true;
  }

  /** Dijkstra con montículo binario desde `src` (cacheado). */
  private tree(src: number): ShortestTree {
    const cached = this.trees.get(src);
    if (cached) return cached;
    const n = this.nodeCount;
    const dist = new Float64Array(n).fill(Infinity);
    const via = new Int32Array(n).fill(-1);
    const heap: number[] = [];
    const prio: number[] = [];
    const push = (v: number, p: number) => {
      heap.push(v);
      prio.push(p);
      let i = heap.length - 1;
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (prio[parent] <= prio[i]) break;
        [heap[i], heap[parent]] = [heap[parent], heap[i]];
        [prio[i], prio[parent]] = [prio[parent], prio[i]];
        i = parent;
      }
    };
    const pop = (): [number, number] => {
      const top: [number, number] = [heap[0], prio[0]];
      const lastV = heap.pop()!;
      const lastP = prio.pop()!;
      if (heap.length > 0) {
        heap[0] = lastV;
        prio[0] = lastP;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1;
          const r = l + 1;
          let s = i;
          if (l < heap.length && prio[l] < prio[s]) s = l;
          if (r < heap.length && prio[r] < prio[s]) s = r;
          if (s === i) break;
          [heap[i], heap[s]] = [heap[s], heap[i]];
          [prio[i], prio[s]] = [prio[s], prio[i]];
          i = s;
        }
      }
      return top;
    };
    dist[src] = 0;
    push(src, 0);
    while (heap.length) {
      const [u, d] = pop();
      if (d > dist[u]) continue;
      for (let e = this.head[u]; e !== -1; e = this.next[e]) {
        const v = this.edgeTo[e];
        const nd = d + this.map.segments[this.edgeSeg[e]].length;
        if (nd < dist[v] - 1e-12) {
          dist[v] = nd;
          via[v] = this.edgeSeg[e];
          push(v, nd);
        }
      }
    }
    const t = { dist, via };
    this.trees.set(src, t);
    return t;
  }
}

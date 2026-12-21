import {
  AntColony,
  DEFAULT_PARAMS,
  StreetNetwork,
  type AcoParams,
  type AntWalker,
  type City,
  type CityMapGenerator,
  type RandomSource,
} from "@/domain/aco-tsp";
import type { AntView, SimulationMode, SimulationSnapshot } from "./simulation-snapshot";

export interface TspSimulationDeps {
  rng: RandomSource;
  mapGenerator: CityMapGenerator;
}

const HISTORY_LIMIT = 400;
/** Feromona visible que deja cada hormiga al recorrer un tramo de calle. */
const TRAIL_DEPOSIT = 0.22;
/** Segundos para que el rastro fresco se reduzca a ~37% (evaporación visual). */
const TRAIL_FADE_SECONDS = 7;
/** Índice del hotel (de donde salen y a donde vuelven las hormigas). */
const HOTEL = 0;
/** Distancia (en unidades del mapa) entre salidas sucesivas del hotel. */
const DEPARTURE_GAP = 0.006;
/** Separación lateral entre carriles, para que hormigas en el mismo tramo no se tapen. */
const LANE_WIDTH = 0.0045;
const LANES = 5;

/** Estado de una hormiga caminando por las calles. */
interface LiveAnt {
  walker: AntWalker;
  /** Lugares (índices de parada) del tramo actual. */
  from: number;
  to: number;
  /** Esquinas del tramo actual y distancia acumulada en cada una. */
  route: number[];
  /** Tramo de calle entre route[i] y route[i+1]. */
  routeSegs: number[];
  cumulative: number[];
  /** Tramos del tramo actual ya marcados con rastro. */
  marked: number;
  /** Distancia recorrida en el tramo actual. */
  traveled: number;
  returning: boolean;
  finished: boolean;
  /** Distancia que espera en el hotel antes de salir (salidas escalonadas). */
  wait: number;
  /** Carril lateral (-2..2) para dibujarla un poco desplazada. */
  lane: number;
}

/**
 * Caso de uso: un turista quiere visitar varios lugares de una ciudad
 * saliendo y volviendo a su hotel, por las calles. Lo resuelve una colonia
 * de hormigas.
 *
 * - "fast": iteraciones completas (converge rápido).
 * - "live": cada hormiga sale del hotel y camina por las calles en tiempo
 *   real, doblando en las esquinas. Cuando todas vuelven se cierra la
 *   iteración (evaporación + depósito) y sale la siguiente tanda.
 *
 * No sabe nada de React ni de cómo se dibuja.
 */
export class TspSimulation {
  private network: StreetNetwork;
  private stopNodes: number[] = [];
  private stops: City[] = [];
  private params: AcoParams = { ...DEFAULT_PARAMS };
  private colony: AntColony | null = null;
  private version = 0;
  private mode: SimulationMode = "live";
  private live: LiveAnt[] = [];
  private segCache = new Map<number, number[]>();
  private distinctTours = 0;
  private lastAnts = 0;
  private heat: Float32Array;
  private fresh: Float32Array;

  constructor(private readonly deps: TspSimulationDeps) {
    this.network = new StreetNetwork(deps.mapGenerator.generate());
    this.heat = new Float32Array(this.network.map.segments.length);
    this.fresh = new Float32Array(this.network.map.segments.length);
  }

  getParams(): AcoParams {
    return { ...this.params };
  }

  getMode(): SimulationMode {
    return this.mode;
  }

  setMode(mode: SimulationMode): void {
    this.mode = mode;
    this.live = [];
    if (mode === "live") this.releaseAnts();
    this.version++;
  }

  /** Nueva ciudad con `count` lugares al azar (el primero es el hotel). */
  newCity(count: number): void {
    this.network = new StreetNetwork(this.deps.mapGenerator.generate());
    this.heat = new Float32Array(this.network.map.segments.length);
    this.fresh = new Float32Array(this.network.map.segments.length);
    this.randomStops(count);
  }

  /** Mismos calles, otros lugares. */
  randomStops(count: number): void {
    const n = this.network.nodeCount;
    const hotel = this.network.nearestNode(0.5, 0.5);
    const chosen = new Set<number>([hotel]);
    const target = Math.min(count, n);
    while (chosen.size < target) chosen.add(Math.floor(this.deps.rng() * n));
    this.setStops([...chosen]);
  }

  /** Añade un lugar en la esquina más cercana al punto. */
  addStopAt(city: City): void {
    const node = this.network.nearestNode(city.x, city.y);
    if (this.stopNodes.includes(node)) return;
    this.setStops([...this.stopNodes, node]);
  }

  /** Mueve un lugar a la esquina más cercana. Devuelve false si ya hay otro lugar ahí. */
  moveStop(index: number, city: City): boolean {
    if (index < 0 || index >= this.stopNodes.length) return false;
    const node = this.network.nearestNode(city.x, city.y);
    if (node === this.stopNodes[index]) return true;
    if (this.stopNodes.includes(node)) return false;
    const next = this.stopNodes.slice();
    next[index] = node;
    this.setStops(next);
    return true;
  }

  /** Quita un lugar (el hotel, índice 0, no se puede quitar). */
  removeStop(index: number): void {
    if (index <= 0 || index >= this.stopNodes.length) return;
    this.setStops(this.stopNodes.filter((_, i) => i !== index));
  }

  clear(): void {
    this.setStops(this.stopNodes.slice(0, 1));
  }

  updateParams(patch: Partial<AcoParams>): void {
    this.params = { ...this.params, ...patch };
    // α, β, q0, hormigas y 2-opt se cambian en caliente; los estructurales
    // (candidatos, ρ) reinician la colonia.
    if (this.colony && patch.candidates === undefined && patch.rho === undefined) {
      this.colony.params = { ...this.params };
    } else {
      this.resetColony();
    }
  }

  resetColony(): void {
    const nodes = this.stopNodes;
    this.colony =
      nodes.length >= 3
        ? new AntColony(this.stops, this.params, this.deps.rng, (i, j) => this.network.distance(nodes[i], nodes[j]))
        : null;
    this.live = [];
    this.distinctTours = 0;
    this.lastAnts = 0;
    this.fresh.fill(0);
    if (this.mode === "live") this.releaseAnts();
    this.version++;
  }

  canRun(): boolean {
    return this.colony !== null;
  }

  /** Modo rápido: `iterations` iteraciones completas. */
  step(iterations = 1): void {
    if (!this.colony) return;
    for (let i = 0; i < iterations; i++) this.colony.step();
    this.live = [];
    if (this.mode === "live") this.releaseAnts();
    this.version++;
  }

  /** Modo en vivo: avanza `dt` segundos; `speed` = distancia por segundo. */
  tick(dt: number, speed: number): void {
    const colony = this.colony;
    if (!colony) return;
    if (this.live.length === 0) this.releaseAnts();

    // el rastro fresco se evapora poco a poco
    const fade = Math.exp(-dt / TRAIL_FADE_SECONDS);
    for (let i = 0; i < this.fresh.length; i++) this.fresh[i] *= fade;

    for (const ant of this.live) {
      let budget = speed * dt;
      if (ant.wait > 0) {
        const w = Math.min(ant.wait, budget);
        ant.wait -= w;
        budget -= w;
      }
      while (budget > 0 && !ant.finished) {
        const legLen = ant.cumulative[ant.cumulative.length - 1];
        const remaining = legLen - ant.traveled;
        if (budget < remaining) {
          ant.traveled += budget;
          budget = 0;
          this.markTrail(ant);
        } else {
          budget -= remaining;
          ant.traveled = legLen;
          this.markTrail(ant);
          this.arrive(ant, colony);
        }
      }
    }

    if (this.live.every((a) => a.finished)) {
      const tours = this.live.map((a) => a.walker.tour);
      this.distinctTours = new Set(tours.map((t) => Array.from(t).join(","))).size;
      this.lastAnts = tours.length;
      colony.completeIteration(tours);
      this.releaseAnts();
    }
    this.version++;
  }

  /** Iteraciones completadas por la colonia actual. */
  getIteration(): number {
    return this.colony?.iteration ?? 0;
  }

  snapshot(): SimulationSnapshot {
    const c = this.colony;
    const max = c?.maxPheromone || 1;

    // feromona de cada par de lugares → se proyecta sobre los tramos de calle
    this.heat.fill(0);
    if (c) {
      c.forEachEdge(({ a, b, tau }) => {
        const v = Math.min(1, tau / max);
        for (const s of this.legSegments(a, b)) if (v > this.heat[s]) this.heat[s] = v;
      });
    }

    const ants: AntView[] = [];
    if (c && this.mode === "live") {
      for (const ant of this.live) {
        if (ant.finished || ant.wait > 0) continue;
        const pos = this.positionOn(ant);
        const off = ant.lane * LANE_WIDTH;
        ants.push({
          ...pos,
          x: pos.x - Math.sin(pos.angle) * off,
          y: pos.y + Math.cos(pos.angle) * off,
          trail: Math.min(1, c.pheromone(ant.from, ant.to) / max),
          returning: ant.returning,
          ...this.tailOf(ant),
        });
      }
    }

    const bestOrder = c?.bestTour ? this.rotateToHotel(Array.from(c.bestTour)) : [];
    const bestRoute: number[] = [];
    for (let i = 0; i < bestOrder.length; i++) {
      const a = this.stopNodes[bestOrder[i]];
      const b = this.stopNodes[bestOrder[(i + 1) % bestOrder.length]];
      const leg = this.network.path(a, b);
      bestRoute.push(...(i === 0 ? leg : leg.slice(1)));
    }

    return {
      version: this.version,
      map: this.network.map,
      stops: this.stops,
      stopNodes: this.stopNodes,
      streetHeat: this.heat,
      freshTrail: this.fresh,
      bestRoute,
      bestOrder,
      ants,
      iteration: c?.iteration ?? 0,
      distinctTours: this.distinctTours,
      lastAnts: this.lastAnts,
      bestLength: c && Number.isFinite(c.bestLength) ? c.bestLength : 0,
      history: c ? c.history.slice(-HISTORY_LIMIT) : [],
      storedEdges: c?.storedEdges ?? 0,
      matrixCells: this.stops.length * this.stops.length,
      mode: this.mode,
    };
  }

  // ───────────────────────────── internos ─────────────────────────────

  private setStops(nodes: number[]): void {
    this.stopNodes = nodes;
    this.stops = nodes.map((n) => this.network.map.nodes[n]);
    this.segCache.clear();
    this.resetColony();
  }

  private legSegments(i: number, j: number): number[] {
    const key = i < j ? i * 100003 + j : j * 100003 + i;
    let segs = this.segCache.get(key);
    if (!segs) {
      segs = this.network.pathSegments(this.stopNodes[i], this.stopNodes[j]);
      this.segCache.set(key, segs);
    }
    return segs;
  }

  private rotateToHotel(order: number[]): number[] {
    const k = order.indexOf(HOTEL);
    return k <= 0 ? order : [...order.slice(k), ...order.slice(0, k)];
  }

  private releaseAnts(): void {
    const colony = this.colony;
    if (!colony) {
      this.live = [];
      return;
    }
    this.live = Array.from({ length: this.params.ants }, (_, k) => {
      const walker = colony.spawnAnt(HOTEL);
      const to = colony.chooseNext(walker);
      walker.moveTo(to);
      const ant: LiveAnt = {
        walker,
        from: HOTEL,
        to,
        route: [],
        routeSegs: [],
        cumulative: [],
        marked: 0,
        traveled: 0,
        returning: false,
        finished: false,
        wait: k * DEPARTURE_GAP,
        lane: (k % LANES) - (LANES - 1) / 2,
      };
      this.planLeg(ant);
      return ant;
    });
  }

  /** Calcula las esquinas del tramo from → to por la red de calles. */
  private planLeg(ant: LiveAnt): void {
    const fromNode = this.stopNodes[ant.from];
    const toNode = this.stopNodes[ant.to];
    // cada hormiga toma una de las rutas más cortas al azar → se dispersan por las calles
    ant.routeSegs = this.network.randomPathSegments(fromNode, toNode, this.deps.rng);
    ant.route = [fromNode];
    for (const sIdx of ant.routeSegs) {
      const seg = this.network.map.segments[sIdx];
      const last = ant.route[ant.route.length - 1];
      ant.route.push(seg.a === last ? seg.b : seg.a);
    }
    ant.marked = 0;
    ant.cumulative = [0];
    for (let i = 1; i < ant.route.length; i++) {
      const p = this.network.map.nodes[ant.route[i - 1]];
      const q = this.network.map.nodes[ant.route[i]];
      ant.cumulative.push(ant.cumulative[i - 1] + Math.hypot(p.x - q.x, p.y - q.y));
    }
    if (ant.cumulative.length === 1) ant.cumulative.push(1e-6);
    ant.traveled = 0;
  }

  private arrive(ant: LiveAnt, colony: AntColony): void {
    if (ant.returning) {
      ant.finished = true;
      return;
    }
    ant.from = ant.to;
    if (ant.walker.done) {
      ant.returning = true;
      ant.to = HOTEL;
    } else {
      const next = colony.chooseNext(ant.walker);
      ant.walker.moveTo(next);
      ant.to = next;
    }
    this.planLeg(ant);
  }

  /** Deja rastro en cada tramo de calle que la hormiga termina de recorrer. */
  private markTrail(ant: LiveAnt): void {
    while (ant.marked < ant.routeSegs.length && ant.cumulative[ant.marked + 1] <= ant.traveled + 1e-9) {
      const s = ant.routeSegs[ant.marked];
      this.fresh[s] = Math.min(1, this.fresh[s] + TRAIL_DEPOSIT);
      ant.marked++;
    }
  }

  /** Última esquina alcanzada en el tramo actual. */
  private tailOf(ant: LiveAnt): { tailX: number; tailY: number } {
    const node = ant.route[Math.min(ant.marked, ant.route.length - 1)] ?? ant.route[0];
    const p = this.network.map.nodes[node];
    return { tailX: p.x, tailY: p.y };
  }

  private positionOn(ant: LiveAnt): { x: number; y: number; angle: number } {
    const { route, cumulative, traveled } = ant;
    const nodes = this.network.map.nodes;
    if (route.length < 2) {
      const p = nodes[route[0] ?? 0];
      return { x: p.x, y: p.y, angle: 0 };
    }
    let i = 1;
    while (i < cumulative.length - 1 && cumulative[i] < traveled) i++;
    const a = nodes[route[i - 1]];
    const b = nodes[route[i]];
    const segLen = cumulative[i] - cumulative[i - 1] || 1e-9;
    const k = Math.min(1, Math.max(0, (traveled - cumulative[i - 1]) / segLen));
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, angle: Math.atan2(b.y - a.y, b.x - a.x) };
  }
}

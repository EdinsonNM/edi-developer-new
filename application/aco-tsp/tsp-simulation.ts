import {
  AntColony,
  DEFAULT_PARAMS,
  type AcoParams,
  type AntWalker,
  type City,
  type CityGenerator,
  type RandomSource,
} from "@/domain/aco-tsp";
import type { AntView, PheromoneEdge, SimulationMode, SimulationSnapshot } from "./simulation-snapshot";

export type ScenarioKind = "uniform" | "clustered";

export interface TspSimulationDeps {
  rng: RandomSource;
  generators: Record<ScenarioKind, CityGenerator>;
}

const HISTORY_LIMIT = 400;

/** Estado de movimiento de una hormiga en el modo en vivo. */
interface LiveAnt {
  walker: AntWalker;
  from: number;
  to: number;
  /** Progreso sobre el tramo actual (0..1). */
  progress: number;
  returning: boolean;
  finished: boolean;
}

/**
 * Caso de uso: resolver el TSP con una colonia de hormigas.
 *
 * - Modo "fast": ejecuta iteraciones completas (para converger rápido).
 * - Modo "live": cada hormiga sale del nido y avanza en tiempo real, ciudad
 *   a ciudad, eligiendo según feromona y distancia. Cuando todas vuelven se
 *   cierra la iteración (evaporación + depósito) y salen de nuevo.
 *
 * Orquesta el dominio y expone instantáneas; no sabe nada de React ni de
 * cómo se dibuja.
 */
export class TspSimulation {
  private cities: City[] = [];
  private params: AcoParams = { ...DEFAULT_PARAMS };
  private colony: AntColony | null = null;
  private version = 0;
  private mode: SimulationMode = "live";
  private nest = 0;
  private live: LiveAnt[] = [];

  constructor(private readonly deps: TspSimulationDeps) {}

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

  generate(count: number, kind: ScenarioKind = "uniform"): void {
    this.cities = this.deps.generators[kind].generate(count);
    this.nest = this.closestToCenter();
    this.resetColony();
  }

  addCity(city: City): void {
    this.cities = [...this.cities, city];
    if (this.cities.length === 1) this.nest = 0;
    this.resetColony();
  }

  clear(): void {
    this.cities = [];
    this.nest = 0;
    this.resetColony();
  }

  updateParams(patch: Partial<AcoParams>): void {
    this.params = { ...this.params, ...patch };
    // α, β, q0, hormigas y 2-opt se cambian en caliente; los que afectan a la
    // estructura (candidatos, ρ) reinician la colonia.
    if (this.colony && patch.candidates === undefined && patch.rho === undefined) {
      this.colony.params = { ...this.params };
    } else {
      this.resetColony();
    }
  }

  resetColony(): void {
    this.colony = this.cities.length >= 3 ? new AntColony(this.cities, this.params, this.deps.rng) : null;
    this.live = [];
    if (this.mode === "live") this.releaseAnts();
    this.version++;
  }

  canRun(): boolean {
    return this.colony !== null;
  }

  /** Modo rápido: ejecuta `iterations` iteraciones completas. */
  step(iterations = 1): void {
    if (!this.colony) return;
    for (let i = 0; i < iterations; i++) this.colony.step();
    this.live = [];
    if (this.mode === "live") this.releaseAnts();
    this.version++;
  }

  /**
   * Modo en vivo: avanza el reloj `dt` segundos. `speed` es la distancia
   * (en unidades del mapa 0..1) que recorre cada hormiga por segundo.
   */
  tick(dt: number, speed: number): void {
    const colony = this.colony;
    if (!colony) return;
    if (this.live.length === 0) this.releaseAnts();

    for (const ant of this.live) {
      if (ant.finished) continue;
      let budget = speed * dt; // distancia disponible en este frame
      while (budget > 0 && !ant.finished) {
        const seg = colony.distance(ant.from, ant.to) || 1e-6;
        const remaining = (1 - ant.progress) * seg;
        if (budget < remaining) {
          ant.progress += budget / seg;
          budget = 0;
          break;
        }
        budget -= remaining;
        this.arrive(ant, colony);
      }
    }

    if (this.live.every((a) => a.finished)) {
      colony.completeIteration(this.live.map((a) => a.walker.tour));
      this.releaseAnts();
    }
    this.version++;
  }

  snapshot(): SimulationSnapshot {
    const c = this.colony;
    const pheromones: PheromoneEdge[] = [];
    const max = c?.maxPheromone || 1;
    if (c) {
      c.forEachEdge(({ a, b, tau }) => pheromones.push({ a, b, intensity: Math.min(1, tau / max) }));
    }
    const ants: AntView[] = [];
    if (c && this.mode === "live") {
      for (const ant of this.live) {
        if (ant.finished) continue;
        const a = this.cities[ant.from];
        const b = this.cities[ant.to];
        ants.push({
          x: a.x + (b.x - a.x) * ant.progress,
          y: a.y + (b.y - a.y) * ant.progress,
          angle: Math.atan2(b.y - a.y, b.x - a.x),
          trail: Math.min(1, c.pheromone(ant.from, ant.to) / max),
          path: Array.from(ant.walker.tour.subarray(0, ant.walker.steps)),
          returning: ant.returning,
        });
      }
    }
    return {
      version: this.version,
      cities: this.cities,
      bestTour: c?.bestTour ? Array.from(c.bestTour) : [],
      pheromones,
      iteration: c?.iteration ?? 0,
      bestLength: c && Number.isFinite(c.bestLength) ? c.bestLength : 0,
      history: c ? c.history.slice(-HISTORY_LIMIT) : [],
      storedEdges: c?.storedEdges ?? 0,
      matrixCells: this.cities.length * this.cities.length,
      mode: this.mode,
      nest: this.nest,
      ants,
    };
  }

  // ───────────────────────────── internos ─────────────────────────────

  /** Todas las hormigas salen del nido y eligen su primer destino. */
  private releaseAnts(): void {
    const colony = this.colony;
    if (!colony) {
      this.live = [];
      return;
    }
    this.live = Array.from({ length: this.params.ants }, () => {
      const walker = colony.spawnAnt(this.nest);
      const to = colony.chooseNext(walker);
      walker.moveTo(to);
      return { walker, from: this.nest, to, progress: 0, returning: false, finished: false };
    });
  }

  /** La hormiga llega a `to`: decide el siguiente tramo o vuelve al nido. */
  private arrive(ant: LiveAnt, colony: AntColony): void {
    if (ant.returning) {
      ant.finished = true;
      ant.progress = 1;
      return;
    }
    ant.from = ant.to;
    ant.progress = 0;
    if (ant.walker.done) {
      ant.returning = true;
      ant.to = ant.walker.start;
      return;
    }
    const next = colony.chooseNext(ant.walker);
    ant.walker.moveTo(next);
    ant.to = next;
  }

  private closestToCenter(): number {
    let best = 0;
    let bestD = Infinity;
    this.cities.forEach((c, i) => {
      const d = (c.x - 0.5) ** 2 + (c.y - 0.5) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }
}

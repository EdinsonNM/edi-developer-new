import { AntColony, DEFAULT_PARAMS, type AcoParams, type City, type CityGenerator, type RandomSource } from "@/domain/aco-tsp";
import type { PheromoneEdge, SimulationSnapshot } from "./simulation-snapshot";

export type ScenarioKind = "uniform" | "clustered";

export interface TspSimulationDeps {
  rng: RandomSource;
  generators: Record<ScenarioKind, CityGenerator>;
}

const HISTORY_LIMIT = 400;

/**
 * Caso de uso: resolver el TSP con una colonia de hormigas paso a paso.
 * Orquesta el dominio y expone instantáneas para la UI. No sabe nada de
 * React ni de cómo se dibuja.
 */
export class TspSimulation {
  private cities: City[] = [];
  private params: AcoParams = { ...DEFAULT_PARAMS };
  private colony: AntColony | null = null;
  private version = 0;

  constructor(private readonly deps: TspSimulationDeps) {}

  getParams(): AcoParams {
    return { ...this.params };
  }

  generate(count: number, kind: ScenarioKind = "uniform"): void {
    this.cities = this.deps.generators[kind].generate(count);
    this.resetColony();
  }

  addCity(city: City): void {
    this.cities = [...this.cities, city];
    this.resetColony();
  }

  clear(): void {
    this.cities = [];
    this.resetColony();
  }

  updateParams(patch: Partial<AcoParams>): void {
    this.params = { ...this.params, ...patch };
    // α, β, q0 y hormigas se pueden cambiar en caliente; los que afectan a
    // la estructura (candidatos, ρ) reinician la colonia.
    if (this.colony && patch.candidates === undefined && patch.rho === undefined) {
      this.colony.params = { ...this.params };
    } else {
      this.resetColony();
    }
  }

  resetColony(): void {
    this.colony = this.cities.length >= 3 ? new AntColony(this.cities, this.params, this.deps.rng) : null;
    this.version++;
  }

  canRun(): boolean {
    return this.colony !== null;
  }

  /** Ejecuta `iterations` iteraciones de la colonia. */
  step(iterations = 1): void {
    if (!this.colony) return;
    for (let i = 0; i < iterations; i++) this.colony.step();
    this.version++;
  }

  snapshot(): SimulationSnapshot {
    const c = this.colony;
    const pheromones: PheromoneEdge[] = [];
    if (c) {
      const max = c.maxPheromone || 1;
      c.forEachEdge(({ a, b, tau }) => pheromones.push({ a, b, intensity: Math.min(1, tau / max) }));
    }
    const history = c ? c.history.slice(-HISTORY_LIMIT) : [];
    return {
      version: this.version,
      cities: this.cities,
      bestTour: c?.bestTour ? Array.from(c.bestTour) : [],
      pheromones,
      iteration: c?.iteration ?? 0,
      bestLength: c && Number.isFinite(c.bestLength) ? c.bestLength : 0,
      history,
      storedEdges: c?.storedEdges ?? 0,
      matrixCells: this.cities.length * this.cities.length,
    };
  }
}

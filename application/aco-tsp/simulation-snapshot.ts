import type { City } from "@/domain/aco-tsp";

/** Arista de feromona normalizada para la vista (0..1). */
export interface PheromoneEdge {
  a: number;
  b: number;
  intensity: number;
}

/**
 * DTO inmutable que la capa de presentación consume. Cualquier renderer
 * (2D, 3D, u otro) solo necesita esto: no conoce la colonia ni sus listas.
 */
export interface SimulationSnapshot {
  version: number;
  cities: readonly City[];
  bestTour: readonly number[];
  pheromones: readonly PheromoneEdge[];
  iteration: number;
  bestLength: number;
  history: readonly number[];
  storedEdges: number;
  matrixCells: number;
}

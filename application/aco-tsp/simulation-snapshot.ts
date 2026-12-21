import type { City } from "@/domain/aco-tsp";

/** Arista de feromona normalizada para la vista (0..1). */
export interface PheromoneEdge {
  a: number;
  b: number;
  intensity: number;
}

/** Hormiga en movimiento (modo en vivo). */
export interface AntView {
  x: number;
  y: number;
  /** Dirección de avance en radianes (plano x/y). */
  angle: number;
  /** Feromona del tramo que recorre (0..1): cuánto "sigue el rastro". */
  trail: number;
  /** Ciudades ya visitadas en esta vuelta, en orden. */
  path: readonly number[];
  /** Ya visitó todas y vuelve al nido. */
  returning: boolean;
}

export type SimulationMode = "live" | "fast";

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
  mode: SimulationMode;
  /** Ciudad nido desde donde salen las hormigas en modo en vivo. */
  nest: number;
  ants: readonly AntView[];
}

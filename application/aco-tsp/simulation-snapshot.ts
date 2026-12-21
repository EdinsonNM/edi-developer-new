import type { City, CityMap } from "@/domain/aco-tsp";

/** Hormiga en movimiento por las calles (modo en vivo). */
export interface AntView {
  x: number;
  y: number;
  /** Dirección de avance en radianes (plano x/y). */
  angle: number;
  /** Feromona del tramo que recorre (0..1): cuánto "sigue el rastro". */
  trail: number;
  /** Ya visitó todos los lugares y vuelve al hotel. */
  returning: boolean;
  /** Última esquina por la que pasó (para dibujar el rastro hasta la hormiga). */
  tailX: number;
  tailY: number;
}

export type SimulationMode = "live" | "fast";

/**
 * DTO que consume la capa de presentación. Cualquier renderer (2D, 3D u
 * otro) solo necesita esto: no conoce la colonia ni sus listas enlazadas.
 */
export interface SimulationSnapshot {
  version: number;
  /** Mapa de calles y manzanas (misma referencia mientras no cambie). */
  map: CityMap;
  /** Lugares a visitar (posición normalizada 0..1). El índice 0 es el hotel. */
  stops: readonly City[];
  /** Esquina de la red donde está cada lugar. */
  stopNodes: readonly number[];
  /** Feromona por tramo de calle (0..1), índice = segmento del mapa. */
  streetHeat: Float32Array;
  /**
   * Rastro que dejan las hormigas al caminar en esta vuelta (0..1 por tramo).
   * Se refuerza con cada hormiga que pasa y se desvanece con el tiempo.
   */
  freshTrail: Float32Array;
  /** Mejor ruta como secuencia de esquinas (cerrada, vuelve al hotel). */
  bestRoute: readonly number[];
  /** Orden de visita de los lugares en la mejor ruta. */
  bestOrder: readonly number[];
  ants: readonly AntView[];
  iteration: number;
  /** Recorridos distintos en la última iteración (muestra cuánto exploran). */
  distinctTours: number;
  /** Hormigas de la última iteración. */
  lastAnts: number;
  bestLength: number;
  history: readonly number[];
  storedEdges: number;
  matrixCells: number;
  mode: SimulationMode;
}

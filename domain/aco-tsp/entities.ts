/**
 * Entidades y contratos del dominio ACO-TSP.
 * No dependen de React, del DOM ni de librerías gráficas.
 */

/** Ciudad en coordenadas normalizadas (0..1). */
export interface City {
  x: number;
  y: number;
}

/** Recorrido: orden de visita de las ciudades (índices). */
export type Tour = Int32Array;

/** Fuente de aleatoriedad inyectable (permite semillas reproducibles). */
export type RandomSource = () => number;

export interface AcoParams {
  /** Número de hormigas por iteración. */
  ants: number;
  /** Peso de la feromona. */
  alpha: number;
  /** Peso de la heurística (1/distancia). */
  beta: number;
  /** Tasa de evaporación (0..1). */
  rho: number;
  /** Cantidad de feromona depositada (se divide por la longitud del tour). */
  q: number;
  /** Tamaño de la lista de candidatos (vecinos más cercanos). */
  candidates: number;
  /** Probabilidad de elegir la mejor opción de forma voraz (ACS q0). */
  q0: number;
  /** Aplica búsqueda local 2-opt al mejor recorrido de cada iteración. */
  localSearch: boolean;
}

export const DEFAULT_PARAMS: AcoParams = {
  ants: 20,
  alpha: 1,
  beta: 3,
  rho: 0.1,
  q: 1,
  candidates: 12,
  q0: 0.1,
  localSearch: true,
};

/** Distancia entre las ciudades i y j (euclidiana, por calles, etc.). */
export type DistanceMetric = (i: number, j: number) => number;

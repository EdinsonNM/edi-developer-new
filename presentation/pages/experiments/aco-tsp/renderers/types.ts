import type { SimulationSnapshot } from "@/application/aco-tsp";
import type { City } from "@/domain/aco-tsp";

/**
 * Contrato común de los renderers. Para añadir una nueva vista (WebGPU,
 * SVG, mapas reales…) basta con implementar este componente: la lógica no
 * cambia.
 */
export interface TspRendererProps {
  snapshot: SimulationSnapshot;
  /** El usuario marca un lugar (coordenadas normalizadas 0..1). */
  onAddStop: (city: City) => void;
  /** Dibuja la mejor ruta encontrada. */
  showBestTour: boolean;
  /** Nombre visible de cada lugar. */
  placeName: (index: number) => string;
}

export type RendererMode = "2d" | "3d";

/** Opacidad visual de un rastro: se desvanece al evaporarse. */
export function trailAlpha(intensity: number): number {
  const v = (intensity - 0.04) / 0.96;
  return v <= 0 ? 0 : Math.pow(v, 1.4);
}

/** Color de una hormiga: rojo explorando → ámbar siguiendo un rastro. */
export function antRgb(trail: number): [number, number, number] {
  return [248, Math.round(113 + 78 * trail), Math.round(113 - 77 * trail)];
}

/** Opacidad de un tramo: feromona de la colonia o rastro fresco de las hormigas. */
export function streetAlpha(heat: number, fresh: number): number {
  return Math.max(trailAlpha(heat), Math.min(1, fresh));
}

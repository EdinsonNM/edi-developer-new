import type { SimulationSnapshot } from "@/application/aco-tsp";
import type { City } from "@/domain/aco-tsp";

/**
 * Contrato común de los renderers. Para añadir una nueva vista (WebGPU,
 * SVG, etc.) basta con implementar este componente: la lógica no cambia.
 */
export interface TspRendererProps {
  snapshot: SimulationSnapshot;
  /** El usuario coloca una ciudad (coordenadas normalizadas 0..1). */
  onAddCity: (city: City) => void;
  /** Dibuja el camino recorrido por cada hormiga en esta vuelta. */
  showAntPaths: boolean;
  /** Dibuja la mejor ruta encontrada. */
  showBestTour: boolean;
}

export type RendererMode = "2d" | "3d";

/** Opacidad visual de un rastro: se desvanece al evaporarse. */
export function trailAlpha(intensity: number): number {
  const v = (intensity - 0.04) / 0.96;
  return v <= 0 ? 0 : Math.pow(v, 1.6);
}

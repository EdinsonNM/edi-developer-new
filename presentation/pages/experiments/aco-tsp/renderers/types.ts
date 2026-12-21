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
  /** Anima hormigas recorriendo la mejor ruta. */
  animateAnts: boolean;
}

export type RendererMode = "2d" | "3d";

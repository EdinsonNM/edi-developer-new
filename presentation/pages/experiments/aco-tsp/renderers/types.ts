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

/**
 * Gama térmica de la feromona (tipo "inferno"): violeta tenue → magenta →
 * naranja → amarillo → blanco caliente. Hace visible cuánto se ha reforzado
 * cada calle, no solo si fue pisada.
 */
const HEAT_STOPS: [number, number, number, number][] = [
  [0.0, 76, 29, 149],
  [0.25, 192, 38, 211],
  [0.5, 244, 63, 94],
  [0.72, 249, 115, 22],
  [0.88, 250, 204, 21],
  [1.0, 255, 251, 214],
];

export function pheromoneRgb(t: number): [number, number, number] {
  const v = t <= 0 ? 0 : t >= 1 ? 1 : t;
  for (let i = 1; i < HEAT_STOPS.length; i++) {
    const [p1, r1, g1, b1] = HEAT_STOPS[i];
    if (v <= p1) {
      const [p0, r0, g0, b0] = HEAT_STOPS[i - 1];
      const k = (v - p0) / (p1 - p0);
      return [Math.round(r0 + (r1 - r0) * k), Math.round(g0 + (g1 - g0) * k), Math.round(b0 + (b1 - b0) * k)];
    }
  }
  return [255, 251, 214];
}

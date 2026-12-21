import type { City } from "@/domain/aco-tsp";

/**
 * Utilidad de vista: posición sobre la ruta para un progreso t (0..1).
 * Compartida por los renderers 2D y 3D.
 */
export function pointOnTour(cities: readonly City[], tour: readonly number[], t: number): City | null {
  const n = tour.length;
  if (n < 2) return null;
  const f = (((t % 1) + 1) % 1) * n;
  const i = Math.floor(f);
  const a = cities[tour[i]];
  const b = cities[tour[(i + 1) % n]];
  if (!a || !b) return null;
  const k = f - i;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}

export const ANT_COUNT = 14;
export const ANT_LAP_SECONDS = 18;

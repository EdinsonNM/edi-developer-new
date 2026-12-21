import { StreetNetwork, type CityBlock, type CityMap, type CityMapGenerator, type RandomSource, type StreetSegment } from "@/domain/aco-tsp";

/**
 * Genera una ciudad en cuadrícula irregular: manzanas de distinto tamaño,
 * algunas calles cerradas (sin romper la conectividad), parques y dos
 * avenidas principales.
 */
export class GridCityMapGenerator implements CityMapGenerator {
  constructor(
    private readonly rng: RandomSource,
    private readonly cols = 11,
    private readonly rows = 11,
    private readonly margin = 0.04
  ) {}

  generate(): CityMap {
    const xs = this.axis(this.cols);
    const ys = this.axis(this.rows);
    const nx = xs.length;
    const id = (i: number, j: number) => j * nx + i;
    const nodes = ys.flatMap((y) => xs.map((x) => ({ x, y })));

    const avenueCol = 1 + Math.floor(this.rng() * (this.cols - 2));
    const avenueRow = 1 + Math.floor(this.rng() * (this.rows - 2));

    const segments: StreetSegment[] = [];
    const add = (a: number, b: number, avenue: boolean) => {
      const p = nodes[a];
      const q = nodes[b];
      segments.push({ a, b, length: Math.hypot(p.x - q.x, p.y - q.y), avenue });
    };
    for (let j = 0; j < ys.length; j++) {
      for (let i = 0; i < nx; i++) {
        if (i + 1 < nx) add(id(i, j), id(i + 1, j), j === avenueRow);
        if (j + 1 < ys.length) add(id(i, j), id(i, j + 1), i === avenueCol);
      }
    }

    // calles cerradas: se quitan algunos tramos interiores si no desconectan
    let removed = 0;
    const target = Math.floor(segments.length * 0.08);
    for (let tries = 0; tries < target * 6 && removed < target; tries++) {
      const k = Math.floor(this.rng() * segments.length);
      const s = segments[k];
      if (s.avenue) continue;
      const a = nodes[s.a];
      const b = nodes[s.b];
      const border = (p: { x: number; y: number }) =>
        p.x === xs[0] || p.x === xs[nx - 1] || p.y === ys[0] || p.y === ys[ys.length - 1];
      if (border(a) && border(b)) continue;
      const trial = segments.filter((_, i) => i !== k);
      if (new StreetNetwork({ nodes, segments: trial, blocks: [] }).isConnected()) {
        segments.splice(k, 1);
        removed++;
      }
    }

    const blocks: CityBlock[] = [];
    for (let j = 0; j + 1 < ys.length; j++) {
      for (let i = 0; i + 1 < nx; i++) {
        blocks.push({
          x0: xs[i],
          y0: ys[j],
          x1: xs[i + 1],
          y1: ys[j + 1],
          kind: this.rng() < 0.09 ? "park" : "buildings",
          seed: Math.floor(this.rng() * 1e9),
        });
      }
    }
    return { nodes, segments, blocks };
  }

  /** Posiciones de las calles con manzanas de ancho variable. */
  private axis(blocks: number): number[] {
    const widths = Array.from({ length: blocks }, () => 0.7 + this.rng() * 0.6);
    const total = widths.reduce((a, b) => a + b, 0);
    const span = 1 - 2 * this.margin;
    const out = [this.margin];
    let acc = this.margin;
    for (const w of widths) {
      acc += (w / total) * span;
      out.push(acc);
    }
    out[out.length - 1] = 1 - this.margin;
    return out;
  }
}

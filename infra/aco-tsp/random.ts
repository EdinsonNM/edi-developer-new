import type { City, CityGenerator, RandomSource } from "@/domain/aco-tsp";

/** PRNG determinista (mulberry32) para escenarios reproducibles. */
export function createSeededRandom(seed: number): RandomSource {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ciudades distribuidas uniformemente en el cuadrado unitario. */
export class UniformCityGenerator implements CityGenerator {
  constructor(private readonly rng: RandomSource, private readonly margin = 0.05) {}

  generate(count: number): City[] {
    const span = 1 - 2 * this.margin;
    return Array.from({ length: count }, () => ({
      x: this.margin + this.rng() * span,
      y: this.margin + this.rng() * span,
    }));
  }
}

/** Ciudades agrupadas en "regiones", más parecido a un mapa real. */
export class ClusteredCityGenerator implements CityGenerator {
  constructor(private readonly rng: RandomSource, private readonly clusters = 5) {}

  generate(count: number): City[] {
    const centers = Array.from({ length: this.clusters }, () => ({
      x: 0.15 + this.rng() * 0.7,
      y: 0.15 + this.rng() * 0.7,
    }));
    return Array.from({ length: count }, () => {
      const c = centers[Math.floor(this.rng() * centers.length)];
      // Box-Muller para una dispersión gaussiana alrededor del centro
      const r = Math.sqrt(-2 * Math.log(this.rng() || 1e-9)) * 0.07;
      const th = this.rng() * Math.PI * 2;
      return {
        x: Math.min(0.97, Math.max(0.03, c.x + r * Math.cos(th))),
        y: Math.min(0.97, Math.max(0.03, c.y + r * Math.sin(th))),
      };
    });
  }
}

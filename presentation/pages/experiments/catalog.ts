/** Catálogo de experimentos mostrados en /experimentos. */
export interface ExperimentEntry {
  slug: string;
  href: string;
  title: { es: string; en: string };
  description: { es: string; en: string };
  tags: string[];
}

export const EXPERIMENTS: ExperimentEntry[] = [
  {
    slug: "colonia-de-hormigas",
    href: "/experimentos/colonia-de-hormigas",
    title: { es: "Colonia de hormigas · Agente viajero", en: "Ant colony · Travelling salesman" },
    description: {
      es: "ACO sin matrices: feromonas en listas enlazadas, evaporación perezosa y vistas 2D/3D intercambiables.",
      en: "Matrix-free ACO: pheromones in linked lists, lazy evaporation and swappable 2D/3D views.",
    },
    tags: ["ACO", "TSP", "three.js", "Clean Architecture"],
  },
];

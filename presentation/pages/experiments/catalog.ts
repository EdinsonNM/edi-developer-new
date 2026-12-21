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
    title: { es: "Colonia de hormigas · La ruta del turista", en: "Ant colony · The tourist's route" },
    description: {
      es: "Agente viajero en una ciudad: hormigas que caminan por las calles desde el hotel. ACO sin matrices, vistas 2D/3D.",
      en: "Travelling salesman in a city: ants walking the streets from the hotel. Matrix-free ACO, 2D/3D views.",
    },
    tags: ["ACO", "TSP", "three.js", "Clean Architecture"],
  },
];

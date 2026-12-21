import type { Metadata } from "next";
import { InternalLayout } from "@/presentation/components/internal/InternalLayout";
import { AcoTspExperiment } from "@/presentation/pages/experiments/aco-tsp/AcoTspExperiment";

export const metadata: Metadata = {
  title: "Colonia de hormigas · Agente viajero",
  description:
    "Simulación interactiva 2D/3D del algoritmo de colonia de hormigas (ACO) resolviendo el problema del agente viajero, implementado con listas enlazadas en lugar de matrices.",
};

export default function AntColonyPage() {
  return (
    <InternalLayout>
      <AcoTspExperiment />
    </InternalLayout>
  );
}

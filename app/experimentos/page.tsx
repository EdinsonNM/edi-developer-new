import type { Metadata } from "next";
import { InternalLayout } from "@/presentation/components/internal/InternalLayout";
import { ExperimentsIndex } from "@/presentation/pages/experiments/ExperimentsIndex";

export const metadata: Metadata = {
  title: "Experimentos",
  description: "Algoritmos, simulaciones y prototipos interactivos: colonia de hormigas para el agente viajero y más.",
};

export default function ExperimentsPage() {
  return (
    <InternalLayout>
      <ExperimentsIndex />
    </InternalLayout>
  );
}

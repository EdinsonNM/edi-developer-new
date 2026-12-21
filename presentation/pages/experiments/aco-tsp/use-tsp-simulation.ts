"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TspSimulation, type ScenarioKind, type SimulationSnapshot } from "@/application/aco-tsp";
import type { AcoParams, City } from "@/domain/aco-tsp";
import { ClusteredCityGenerator, UniformCityGenerator } from "@/infra/aco-tsp";

/**
 * Controlador de presentación: conecta el caso de uso con React.
 * Composición de dependencias (infra → aplicación) en un solo lugar.
 */
export function useTspSimulation(initialCities = 60) {
  const simulation = useMemo(() => {
    const rng = Math.random;
    const sim = new TspSimulation({
      rng,
      generators: {
        uniform: new UniformCityGenerator(rng),
        clustered: new ClusteredCityGenerator(rng),
      },
    });
    sim.generate(initialCities, "uniform");
    return sim;
  }, [initialCities]);

  const [snapshot, setSnapshot] = useState<SimulationSnapshot>(() => simulation.snapshot());
  const [params, setParams] = useState<AcoParams>(() => simulation.getParams());
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(2);
  const speedRef = useRef(speed);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  const refresh = useCallback(() => setSnapshot(simulation.snapshot()), [simulation]);

  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const loop = () => {
      if (!simulation.canRun()) {
        setRunning(false);
        return;
      }
      simulation.step(speedRef.current);
      refresh();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, simulation, refresh]);

  return {
    snapshot,
    params,
    running,
    speed,
    setSpeed,
    toggleRunning: () => setRunning((r) => !r && simulation.canRun()),
    step: () => {
      simulation.step(1);
      refresh();
    },
    resetColony: () => {
      simulation.resetColony();
      refresh();
    },
    generate: (count: number, kind: ScenarioKind) => {
      simulation.generate(count, kind);
      refresh();
    },
    addCity: (city: City) => {
      simulation.addCity(city);
      refresh();
    },
    clear: () => {
      setRunning(false);
      simulation.clear();
      refresh();
    },
    updateParams: (patch: Partial<AcoParams>) => {
      simulation.updateParams(patch);
      setParams(simulation.getParams());
      refresh();
    },
  };
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TspSimulation, type ScenarioKind, type SimulationMode, type SimulationSnapshot } from "@/application/aco-tsp";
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
  const [running, setRunning] = useState(true);
  const [mode, setModeState] = useState<SimulationMode>(() => simulation.getMode());
  /** Modo rápido: iteraciones por frame. */
  const [speed, setSpeed] = useState(2);
  /** Modo en vivo: distancia que recorre cada hormiga por segundo. */
  const [antSpeed, setAntSpeed] = useState(0.8);
  const speedRef = useRef({ speed, antSpeed, mode });
  useEffect(() => {
    speedRef.current = { speed, antSpeed, mode };
  }, [speed, antSpeed, mode]);

  const refresh = useCallback(() => setSnapshot(simulation.snapshot()), [simulation]);

  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      if (!simulation.canRun()) {
        setRunning(false);
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000); // evita saltos al volver a la pestaña
      last = now;
      const cfg = speedRef.current;
      if (cfg.mode === "live") simulation.tick(dt, cfg.antSpeed);
      else simulation.step(cfg.speed);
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
    mode,
    setMode: (m: SimulationMode) => {
      simulation.setMode(m);
      setModeState(m);
      refresh();
    },
    speed,
    setSpeed,
    antSpeed,
    setAntSpeed,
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

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TspSimulation, type SimulationMode, type SimulationSnapshot } from "@/application/aco-tsp";
import type { AcoParams, City } from "@/domain/aco-tsp";
import { GridCityMapGenerator } from "@/infra/aco-tsp";

/**
 * Controlador de presentación: conecta el caso de uso con React.
 * Composición de dependencias (infra → aplicación) en un solo lugar.
 */
export function useTspSimulation(initialStops = 12) {
  const simulation = useMemo(() => {
    const rng = Math.random;
    const sim = new TspSimulation({ rng, mapGenerator: new GridCityMapGenerator(rng) });
    sim.randomStops(initialStops);
    return sim;
  }, [initialStops]);

  const [snapshot, setSnapshot] = useState<SimulationSnapshot>(() => simulation.snapshot());
  const [params, setParams] = useState<AcoParams>(() => simulation.getParams());
  const [running, setRunning] = useState(true);
  const [mode, setModeState] = useState<SimulationMode>(() => simulation.getMode());
  /** Modo rápido: iteraciones por frame. */
  const [speed, setSpeed] = useState(2);
  /** Modo en vivo: distancia que recorre cada hormiga por segundo. */
  const [antSpeed, setAntSpeed] = useState(0.6);
  /** La simulación se detiene sola al llegar a este número de iteraciones. */
  const [maxIterations, setMaxIterations] = useState(100);
  const speedRef = useRef({ speed, antSpeed, mode, maxIterations });
  useEffect(() => {
    speedRef.current = { speed, antSpeed, mode, maxIterations };
  }, [speed, antSpeed, mode, maxIterations]);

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
      const done = simulation.getIteration();
      if (done >= cfg.maxIterations) {
        setRunning(false);
        return;
      }
      if (cfg.mode === "live") simulation.tick(dt, cfg.antSpeed);
      else simulation.step(Math.min(cfg.speed, cfg.maxIterations - done));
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
    maxIterations,
    setMaxIterations,
    toggleRunning: () => {
      if (running) return setRunning(false);
      // si ya llegó al límite, Reproducir empieza una colonia nueva
      if (simulation.getIteration() >= speedRef.current.maxIterations) simulation.resetColony();
      setRunning(simulation.canRun());
      refresh();
    },
    step: () => {
      simulation.step(1);
      refresh();
    },
    resetColony: () => {
      simulation.resetColony();
      refresh();
    },
    newCity: (count: number) => {
      simulation.newCity(count);
      refresh();
    },
    randomStops: (count: number) => {
      simulation.randomStops(count);
      refresh();
    },
    addStop: (city: City) => {
      simulation.addStopAt(city);
      refresh();
    },
    moveStop: (index: number, city: City) => {
      if (simulation.moveStop(index, city)) refresh();
    },
    removeStop: (index: number) => {
      simulation.removeStop(index);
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

"use client";

import { useEffect, useRef } from "react";
import type { TspRendererProps } from "./types";
import { ANT_COUNT, ANT_LAP_SECONDS, pointOnTour } from "./ant-path";

const PAD = 16;

/** Renderer 2D sobre <canvas>. Solo dibuja la instantánea que recibe. */
export function Canvas2DRenderer({ snapshot, onAddCity, animateAnts }: TspRendererProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const snapRef = useRef(snapshot);
  const antsRef = useRef(animateAnts);

  useEffect(() => {
    snapRef.current = snapshot;
    antsRef.current = animateAnts;
  }, [snapshot, animateAnts]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const { cities, pheromones, bestTour } = snapRef.current;
      const sx = (x: number) => PAD + x * (w - 2 * PAD);
      const sy = (y: number) => PAD + y * (h - 2 * PAD);

      // rastros de feromona
      ctx.lineCap = "round";
      for (const e of pheromones) {
        const a = cities[e.a];
        const b = cities[e.b];
        if (!a || !b) continue;
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.08 + e.intensity * 0.55})`;
        ctx.lineWidth = 0.5 + e.intensity * 3;
        ctx.beginPath();
        ctx.moveTo(sx(a.x), sy(a.y));
        ctx.lineTo(sx(b.x), sy(b.y));
        ctx.stroke();
      }

      // mejor ruta
      if (bestTour.length > 1) {
        ctx.strokeStyle = "rgba(52, 211, 153, 0.95)";
        ctx.lineWidth = 2;
        ctx.shadowColor = "rgba(52, 211, 153, 0.8)";
        ctx.shadowBlur = 8;
        ctx.beginPath();
        bestTour.forEach((ci, i) => {
          const c = cities[ci];
          if (i === 0) ctx.moveTo(sx(c.x), sy(c.y));
          else ctx.lineTo(sx(c.x), sy(c.y));
        });
        ctx.closePath();
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // ciudades
      for (const c of cities) {
        ctx.fillStyle = "#FAFAF9";
        ctx.beginPath();
        ctx.arc(sx(c.x), sy(c.y), 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // hormigas
      if (antsRef.current && bestTour.length > 1) {
        const t = (now - start) / 1000 / ANT_LAP_SECONDS;
        ctx.fillStyle = "#f87171";
        for (let k = 0; k < ANT_COUNT; k++) {
          const p = pointOnTour(cities, bestTour, t + k / ANT_COUNT);
          if (!p) continue;
          ctx.beginPath();
          ctx.arc(sx(p.x), sy(p.y), 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleClick = (ev: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = ev.currentTarget.getBoundingClientRect();
    const x = (ev.clientX - rect.left - PAD) / (rect.width - 2 * PAD);
    const y = (ev.clientY - rect.top - PAD) / (rect.height - 2 * PAD);
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1) onAddCity({ x, y });
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleClick}
      className="h-full w-full cursor-crosshair"
      aria-label="Mapa 2D de ciudades: haz clic para añadir una ciudad"
    />
  );
}

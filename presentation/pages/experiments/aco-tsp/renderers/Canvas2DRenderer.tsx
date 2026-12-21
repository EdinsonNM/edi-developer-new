"use client";

import { useEffect, useRef } from "react";
import { trailAlpha, type TspRendererProps } from "./types";
import { renderCityMap } from "./city-map-2d";

const PAD = 16;

/** Renderer 2D sobre <canvas>. Solo dibuja la instantánea que recibe. */
export function Canvas2DRenderer({ snapshot, onAddCity, showAntPaths, showBestTour }: TspRendererProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef({ snapshot, showAntPaths, showBestTour });

  useEffect(() => {
    propsRef.current = { snapshot, showAntPaths, showBestTour };
  }, [snapshot, showAntPaths, showBestTour]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let map: HTMLCanvasElement | null = null;
    let mapKey = "";

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const key = `${w}x${h}@${dpr}`;
      if (key !== mapKey) {
        map = renderCityMap(w, h, dpr);
        mapKey = key;
      }
      if (map) ctx.drawImage(map, 0, 0, w, h);

      const { snapshot: snap, showAntPaths: paths, showBestTour: best } = propsRef.current;
      const { cities, pheromones, bestTour, ants, nest } = snap;
      const sx = (x: number) => PAD + x * (w - 2 * PAD);
      const sy = (y: number) => PAD + y * (h - 2 * PAD);
      ctx.lineCap = "round";

      // rastros de feromona: se desvanecen a medida que se evaporan
      for (const e of pheromones) {
        const alpha = trailAlpha(e.intensity);
        if (alpha < 0.02) continue;
        const a = cities[e.a];
        const b = cities[e.b];
        if (!a || !b) continue;
        ctx.strokeStyle = `rgba(251, 191, 36, ${alpha * 0.85})`;
        ctx.lineWidth = 0.6 + alpha * 4;
        ctx.beginPath();
        ctx.moveTo(sx(a.x), sy(a.y));
        ctx.lineTo(sx(b.x), sy(b.y));
        ctx.stroke();
      }

      // mejor ruta (opcional)
      if (best && bestTour.length > 1) {
        ctx.strokeStyle = "rgba(52, 211, 153, 0.7)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        bestTour.forEach((ci, i) => {
          const c = cities[ci];
          if (i === 0) ctx.moveTo(sx(c.x), sy(c.y));
          else ctx.lineTo(sx(c.x), sy(c.y));
        });
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // camino de cada hormiga en esta vuelta
      if (paths) {
        ctx.lineWidth = 1;
        for (const ant of ants) {
          if (ant.path.length < 1) continue;
          ctx.strokeStyle = "rgba(196, 215, 255, 0.12)";
          ctx.beginPath();
          ant.path.forEach((ci, i) => {
            const c = cities[ci];
            if (i === 0) ctx.moveTo(sx(c.x), sy(c.y));
            else ctx.lineTo(sx(c.x), sy(c.y));
          });
          ctx.lineTo(sx(ant.x), sy(ant.y));
          ctx.stroke();
        }
      }

      // destinos: edificios con marcador
      cities.forEach((c, i) => {
        const x = sx(c.x);
        const y = sy(c.y);
        if (i === nest) {
          ctx.fillStyle = "rgba(251, 146, 60, 0.25)";
          ctx.beginPath();
          ctx.arc(x, y, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fb923c";
          ctx.beginPath();
          ctx.arc(x, y, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#0A0A0B";
          ctx.font = "bold 9px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("N", x, y + 0.5);
          return;
        }
        ctx.fillStyle = "#9bb8ff";
        ctx.fillRect(x - 4.5, y - 4.5, 9, 9);
        ctx.fillStyle = "#0f1115";
        ctx.fillRect(x - 2.5, y - 2.5, 2, 2);
        ctx.fillRect(x + 0.5, y - 2.5, 2, 2);
        ctx.fillRect(x - 2.5, y + 0.5, 2, 2);
        ctx.fillRect(x + 0.5, y + 0.5, 2, 2);
      });

      // hormigas: rojo = explorando, ámbar = siguiendo un rastro fuerte
      for (const ant of ants) {
        const x = sx(ant.x);
        const y = sy(ant.y);
        const t = ant.trail;
        const r = 248;
        const g = Math.round(113 + (191 - 113) * t);
        const b = Math.round(113 + (36 - 113) * t);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ant.angle);
        ctx.scale(1.6, 1.6);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        // cuerpo: abdomen, tórax y cabeza
        for (const [ox, rad] of [[-3.2, 2.4], [0, 1.6], [2.6, 1.5]] as const) {
          ctx.beginPath();
          ctx.arc(ox, 0, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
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

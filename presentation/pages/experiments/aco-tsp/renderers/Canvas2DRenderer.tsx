"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { SimulationSnapshot } from "@/application/aco-tsp";
import type { CityMap } from "@/domain/aco-tsp";
import { hash01 } from "./city-scenery";
import { antRgb, pheromoneRgb, streetAlpha, type TspRendererProps } from "./types";

const PAD = 14;

interface View {
  ox: number;
  oy: number;
  size: number;
}

/** Dibuja manzanas, parques y calles (estático, se cachea). */
function renderStreets(map: CityMap, w: number, h: number, dpr: number, v: View): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const ctx = c.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const X = (x: number) => v.ox + x * v.size;
  const Y = (y: number) => v.oy + y * v.size;
  const road = Math.max(5, v.size * 0.016);

  ctx.fillStyle = "#121317";
  ctx.fillRect(0, 0, w, h);
  // vereda/peatonal del área urbana (las calles se pintan encima)
  ctx.fillStyle = "#3a3c44";
  ctx.fillRect(X(0), Y(0), v.size, v.size);

  for (const b of map.blocks) {
    const x0 = X(b.x0) + road / 2;
    const y0 = Y(b.y0) + road / 2;
    const bw = X(b.x1) - X(b.x0) - road;
    const bh = Y(b.y1) - Y(b.y0) - road;
    // vereda
    ctx.fillStyle = "#3a3c44";
    ctx.fillRect(x0, y0, bw, bh);
    const inset = 2.5;
    if (b.kind === "park") {
      ctx.fillStyle = "#1f3a26";
      ctx.fillRect(x0 + inset, y0 + inset, bw - 2 * inset, bh - 2 * inset);
      ctx.fillStyle = "#2b5235";
      for (let k = 0; k < 7; k++) {
        ctx.beginPath();
        ctx.arc(
          x0 + inset + hash01(b.seed, k) * (bw - 2 * inset),
          y0 + inset + hash01(b.seed, k + 20) * (bh - 2 * inset),
          Math.min(bw, bh) * 0.07,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      continue;
    }
    // edificios (lotes)
    const cols = bw > bh * 1.4 ? 3 : 2;
    const rows = bh > bw * 1.4 ? 3 : 2;
    const lw = (bw - 2 * inset) / cols;
    const lh = (bh - 2 * inset) / rows;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const s = 48 + Math.floor(hash01(b.seed, i * 7 + j) * 22);
        ctx.fillStyle = `rgb(${s}, ${s + 2}, ${s + 9})`;
        ctx.fillRect(x0 + inset + i * lw + 1, y0 + inset + j * lh + 1, lw - 2, lh - 2);
      }
    }
  }

  // calles (donde se quitó un tramo queda paso peatonal)
  ctx.lineCap = "square";
  for (const s of map.segments) {
    const a = map.nodes[s.a];
    const b = map.nodes[s.b];
    ctx.strokeStyle = s.avenue ? "#30333b" : "#2a2c33";
    ctx.lineWidth = s.avenue ? road * 1.5 : road;
    ctx.beginPath();
    ctx.moveTo(X(a.x), Y(a.y));
    ctx.lineTo(X(b.x), Y(b.y));
    ctx.stroke();
  }
  // líneas centrales
  ctx.setLineDash([4, 5]);
  ctx.lineWidth = 1;
  for (const s of map.segments) {
    const a = map.nodes[s.a];
    const b = map.nodes[s.b];
    ctx.strokeStyle = s.avenue ? "rgba(250, 204, 21, 0.35)" : "rgba(255, 255, 255, 0.07)";
    ctx.beginPath();
    ctx.moveTo(X(a.x), Y(a.y));
    ctx.lineTo(X(b.x), Y(b.y));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  return c;
}

function computeView(w: number, h: number): View {
  const size = Math.min(w, h) - 2 * PAD;
  return { size, ox: (w - size) / 2, oy: (h - size) / 2 };
}

/** Renderer 2D: mapa de ciudad visto desde arriba. */
export function Canvas2DRenderer({ snapshot, onAddStop, onMoveStop, onRemoveStop, showBestTour, placeName }: TspRendererProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef({ snapshot, showBestTour, placeName });

  useEffect(() => {
    propsRef.current = { snapshot, showBestTour, placeName };
  }, [snapshot, showBestTour, placeName]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let base: HTMLCanvasElement | null = null;
    let baseKey = "";
    let baseMap: SimulationSnapshot["map"] | null = null;

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const { snapshot: snap, showBestTour: best, placeName: name } = propsRef.current;
      const { map } = snap;
      const v = computeView(w, h);
      const X = (x: number) => v.ox + x * v.size;
      const Y = (y: number) => v.oy + y * v.size;

      const key = `${w}x${h}@${dpr}`;
      if (key !== baseKey || map !== baseMap) {
        base = renderStreets(map, w, h, dpr, v);
        baseKey = key;
        baseMap = map;
      }
      ctx.clearRect(0, 0, w, h);
      if (base) ctx.drawImage(base, 0, 0, w, h);

      const road = Math.max(5, v.size * 0.016);
      ctx.lineCap = "round";

      // feromona sobre las calles: se apaga al evaporarse
      map.segments.forEach((s, i) => {
        const alpha = streetAlpha(snap.streetHeat[i] ?? 0, snap.freshTrail[i] ?? 0);
        if (alpha < 0.02) return;
        const a = map.nodes[s.a];
        const b = map.nodes[s.b];
        const [r, g, bl] = pheromoneRgb(alpha);
        ctx.beginPath();
        ctx.moveTo(X(a.x), Y(a.y));
        ctx.lineTo(X(b.x), Y(b.y));
        // halo + núcleo: las calles más reforzadas "brillan"
        ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${0.12 + alpha * 0.28})`;
        ctx.lineWidth = road * (0.6 + alpha * 1.1);
        ctx.stroke();
        ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${0.45 + alpha * 0.55})`;
        ctx.lineWidth = road * (0.18 + alpha * 0.42);
        ctx.stroke();
      });

      // mejor ruta por las calles
      if (best && snap.bestRoute.length > 1) {
        ctx.strokeStyle = "rgba(52, 211, 153, 0.95)";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        snap.bestRoute.forEach((n, i) => {
          const p = map.nodes[n];
          if (i === 0) ctx.moveTo(X(p.x), Y(p.y));
          else ctx.lineTo(X(p.x), Y(p.y));
        });
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // rastro que va dejando cada hormiga desde la última esquina
      ctx.strokeStyle = "rgba(251, 191, 36, 0.75)";
      ctx.lineWidth = road * 0.3;
      for (const ant of snap.ants) {
        ctx.beginPath();
        ctx.moveTo(X(ant.tailX), Y(ant.tailY));
        ctx.lineTo(X(ant.x), Y(ant.y));
        ctx.stroke();
      }

      // hormigas (caminan por las calles)
      for (const ant of snap.ants) {
        const [r, g, b] = antRgb(ant.trail);
        ctx.save();
        ctx.translate(X(ant.x), Y(ant.y));
        ctx.rotate(ant.angle);
        ctx.scale(1.5, 1.5);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        for (const [ox, rad] of [[-3.2, 2.3], [0, 1.5], [2.6, 1.5]] as const) {
          ctx.beginPath();
          ctx.arc(ox, 0, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // lugares: marcadores con nombre y orden de visita
      const order = new Map<number, number>();
      snap.bestOrder.forEach((stop, k) => order.set(stop, k));
      ctx.font = "600 11px ui-sans-serif, system-ui, sans-serif";
      ctx.textBaseline = "middle";
      snap.stops.forEach((p, i) => {
        const x = X(p.x);
        const y = Y(p.y);
        const hotel = i === 0;
        // pin
        ctx.fillStyle = hotel ? "#fb923c" : "#60a5fa";
        ctx.beginPath();
        ctx.arc(x, y - 13, 9, Math.PI, 0);
        ctx.lineTo(x, y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#0A0A0B";
        ctx.textAlign = "center";
        const label = hotel ? "H" : order.has(i) ? String(order.get(i)) : "•";
        ctx.fillText(label, x, y - 13);
        // nombre
        const text = name(i);
        const tw = ctx.measureText(text).width;
        ctx.fillStyle = "rgba(10, 10, 11, 0.75)";
        ctx.fillRect(x + 10, y - 21, tw + 8, 16);
        ctx.fillStyle = hotel ? "#fdba74" : "#dbeafe";
        ctx.textAlign = "left";
        ctx.fillText(text, x + 14, y - 13);
      });

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const drag = useRef<{ index: number; moved: boolean; x: number; y: number } | null>(null);
  const [hoverPin, setHoverPin] = useState(false);

  const toMap = (ev: React.PointerEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>) => {
    const rect = ev.currentTarget.getBoundingClientRect();
    const v = computeView(rect.width, rect.height);
    const px = ev.clientX - rect.left;
    const py = ev.clientY - rect.top;
    return { x: (px - v.ox) / v.size, y: (py - v.oy) / v.size, px, py, v };
  };

  /** Lugar bajo el puntero (cuerpo del pin o su base), o -1. */
  const pinAt = (ev: React.PointerEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>) => {
    const { px, py, v } = toMap(ev);
    let best = -1;
    let bestD = 16;
    snapshot.stops.forEach((c, i) => {
      const sx = v.ox + c.x * v.size;
      const sy = v.oy + c.y * v.size;
      const d = Math.min(Math.hypot(px - sx, py - sy), Math.hypot(px - sx, py - (sy - 13)));
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  };

  const onPointerDown = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const index = pinAt(ev);
    drag.current = { index, moved: false, x: ev.clientX, y: ev.clientY };
    if (index >= 0) ev.currentTarget.setPointerCapture(ev.pointerId);
  };

  const onPointerMove = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d) {
      setHoverPin(pinAt(ev) >= 0);
      return;
    }
    if (Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 4) d.moved = true;
    if (d.index >= 0 && d.moved) {
      const { x, y } = toMap(ev);
      onMoveStop(d.index, { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) });
    }
  };

  const onPointerUp = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.moved || d.index >= 0) return;
    const { x, y } = toMap(ev);
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1) onAddStop({ x, y });
  };

  const onDoubleClick = (ev: React.MouseEvent<HTMLCanvasElement>) => {
    const index = pinAt(ev);
    if (index > 0) onRemoveStop(index);
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={() => setHoverPin(false)}
      onDoubleClick={onDoubleClick}
      className={cn("h-full w-full touch-none", hoverPin ? "cursor-grab" : "cursor-crosshair")}
      aria-label="Mapa 2D de la ciudad: clic en una esquina añade un lugar, arrastra un lugar para moverlo, doble clic lo quita"
    />
  );
}

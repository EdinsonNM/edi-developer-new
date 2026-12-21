"use client";

import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { Building2, MapPin, Pause, Play, RotateCcw, SkipForward, Trash2 } from "lucide-react";
import { useI18n } from "@/presentation/utils/use-i18n";
import { cn } from "@/lib/utils";
import { useTspSimulation } from "./use-tsp-simulation";
import { Canvas2DRenderer } from "./renderers/Canvas2DRenderer";
import type { RendererMode } from "./renderers/types";
import { placeName } from "./places";
import { AcoArticle } from "./AcoArticle";

const Three3DRenderer = dynamic(() => import("./renderers/Three3DRenderer").then((m) => m.Three3DRenderer), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-[#6b6b70]">Cargando 3D…</div>,
});

const copy = (es: boolean) => ({
  eyebrow: es ? "EXPERIMENTO · METAHEURÍSTICAS" : "EXPERIMENT · METAHEURISTICS",
  title: es ? "Colonia de hormigas: la ruta del turista" : "Ant colony: the tourist's route",
  intro: es
    ? "¿Cómo puede una colonia de hormigas, sin un líder ni un mapa, encontrar el camino más corto? En este experimento uso esa misma idea para resolver un problema clásico de la computación: planificar la ruta de un turista por una ciudad. Aquí abajo lo puedes ver funcionar en vivo y, debajo de la simulación, te cuento qué es el algoritmo, cómo está hecho y dónde se usa."
    : "How can an ant colony, with no leader and no map, find the shortest path? In this experiment I use that same idea to solve a classic computing problem: planning a tourist's route through a city. Watch it run live right below, and under the simulation I explain what the algorithm is, how it is built and where it is used.",
  play: es ? "Iniciar" : "Start",
  pause: es ? "Pausar" : "Pause",
  step: es ? "Paso" : "Step",
  reset: es ? "Reiniciar colonia" : "Reset colony",
  newCity: es ? "Nueva ciudad" : "New city",
  newPlaces: es ? "Otros lugares" : "Other places",
  clear: es ? "Quitar lugares" : "Clear places",
  places: es ? "Lugares a visitar" : "Places to visit",
  route: es ? "Ruta del turista" : "Tourist route",
  speed: es ? "Iteraciones por frame" : "Iterations per frame",
  antSpeed: es ? "Velocidad de las hormigas" : "Ant speed",
  live: es ? "En vivo" : "Live",
  fast: es ? "Rápido" : "Fast",
  modeHint: es
    ? "En vivo: cada hormiga sale del hotel y elige a qué lugar ir. Rojo = explorando, ámbar = siguiendo un rastro fuerte. Rápido: muchas iteraciones por frame para converger."
    : "Live: each ant leaves the hotel and picks where to go. Red = exploring, amber = following a strong trail. Fast: many iterations per frame to converge.",
  showBest: es ? "Ver mejor ruta" : "Show best route",
  ants: es ? "Hormigas por iteración" : "Ants per iteration",
  alpha: es ? "α · peso de la feromona" : "α · pheromone weight",
  beta: es ? "β · peso de la distancia" : "β · distance weight",
  rho: es ? "ρ · evaporación" : "ρ · evaporation",
  q0: es ? "q₀ · elección voraz" : "q₀ · greedy choice",
  candidates: es ? "Vecinos candidatos" : "Candidate neighbours",
  localSearch: es ? "Búsqueda local 2-opt" : "2-opt local search",
  iteration: es ? "Iteración" : "Iteration",
  maxIter: es ? "Número de iteraciones" : "Number of iterations",
  distinct: es ? "Recorridos distintos (última iteración)" : "Distinct tours (last iteration)",
  distinctHint: es ? "← cuántas hormigas probaron un orden diferente" : "← how many ants tried a different order",
  best: es ? "Mejor distancia" : "Best length",
  memory: es ? "Aristas en listas vs. matriz n²" : "Edges in lists vs. n² matrix",
  saving: es ? "menos memoria" : "less memory",
  hint: es
    ? "Clic en una esquina: añade un lugar · Arrastra un pin: lo mueves · Doble clic en un pin: lo quitas · En 3D, arrastra el fondo para girar la cámara."
    : "Click a corner: add a place · Drag a pin: move it · Double-click a pin: remove it · In 3D, drag the background to rotate the camera.",
  km: "km",
  archTitle: es ? "Arquitectura limpia" : "Clean architecture",
  arch: es
    ? "El dominio (colonia, listas enlazadas) y el caso de uso no conocen React ni three.js. La vista 2D (canvas) y la 3D (three.js) implementan el mismo contrato y reciben la misma instantánea, por eso puedes cambiar entre ellas sin perder el progreso."
    : "The domain (colony, linked lists) and the use case know nothing about React or three.js. The 2D (canvas) and 3D (three.js) views implement the same contract and receive the same snapshot, so you can switch between them without losing progress.",
});

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format = (v) => String(v),
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
}) {
  return (
    <label className="block">
      <span className="flex justify-between text-xs text-[#9B9BA1]">
        <span>{label}</span>
        <span className="internal-mono text-[#FAFAF9]">{format(value)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1.5 w-full accent-emerald-400"
      />
    </label>
  );
}

function Sparkline({ values }: { values: readonly number[] }) {
  if (values.length < 2) return <div className="h-12" />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const d = values
    .map((v, i) => `${i === 0 ? "M" : "L"}${((i / (values.length - 1)) * 100).toFixed(2)},${(4 + (1 - (v - min) / span) * 40).toFixed(2)}`)
    .join(" ");
  return (
    <svg viewBox="0 0 100 48" preserveAspectRatio="none" className="h-12 w-full" aria-hidden>
      <path d={d} fill="none" stroke="#34d399" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Btn({ children, onClick, primary, disabled }: { children: React.ReactNode; onClick: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors disabled:opacity-40",
        primary
          ? "border-transparent bg-[#FAFAF9] text-[#0A0A0B] hover:bg-white"
          : "border-white/[.12] bg-white/[.04] text-[#d4d4d2] hover:bg-white/[.08]"
      )}
    >
      {children}
    </button>
  );
}

export function AcoTspExperiment() {
  const { language } = useI18n();
  const t = copy(language === "es");
  const es = language === "es";
  const sim = useTspSimulation(12);
  const [mode, setMode] = useState<RendererMode>("3d");
  const [showBest, setShowBest] = useState(true);
  const { snapshot, params } = sim;
  const nameOf = useCallback((i: number) => placeName(i, es), [es]);

  const saving = snapshot.matrixCells > 0 ? 1 - snapshot.storedEdges / snapshot.matrixCells : 0;
  const Renderer = mode === "3d" ? Three3DRenderer : Canvas2DRenderer;

  return (
    <main className="mx-auto w-full max-w-[1280px] px-[clamp(20px,5vw,56px)] py-14 text-foreground">
      <p className="internal-mono text-xs tracking-[.12em] text-[#6b6b70]">{t.eyebrow}</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-[#FAFAF9] md:text-5xl">{t.title}</h1>
      <p className="mt-4 text-lg text-[#9B9BA1]">{t.intro}</p>


      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          {/* vista */}
          <section className="overflow-hidden rounded-2xl border border-white/[.08] bg-[#0d0d10]/80">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[.08] px-4 py-3">
              <div className="internal-mono flex overflow-hidden rounded-full border border-white/10 text-xs">
                {(["2d", "3d"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={cn("px-3.5 py-1.5 uppercase", mode === m ? "bg-[#FAFAF9] text-[#0A0A0B]" : "text-[#9B9BA1]")}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <Btn primary onClick={sim.toggleRunning} disabled={snapshot.stops.length < 3}>
                  {sim.running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {sim.running ? t.pause : t.play}
                </Btn>
                <Btn onClick={sim.step} disabled={sim.running || snapshot.stops.length < 3}>
                  <SkipForward className="h-4 w-4" />
                  {t.step}
                </Btn>
                <Btn onClick={sim.resetColony}>
                  <RotateCcw className="h-4 w-4" />
                  {t.reset}
                </Btn>
              </div>
            </div>
            <div className="relative aspect-square w-full sm:aspect-[4/3]">
              <Renderer
                snapshot={snapshot}
                onAddStop={sim.addStop}
                onMoveStop={sim.moveStop}
                onRemoveStop={sim.removeStop}
                showBestTour={showBest}
                placeName={nameOf}
              />
            </div>
            <p className="border-t border-white/[.08] px-4 py-2.5 text-xs text-[#9B9BA1]">{t.hint}</p>
          </section>

        </div>

        {/* panel */}
        <aside className="relative">
          <div className="space-y-5 lg:absolute lg:inset-0 lg:overflow-y-auto lg:pr-1">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/[.08] bg-white/[.03] p-3">
              <p className="text-xs text-[#6b6b70]">{t.iteration}</p>
              <p className="internal-mono mt-1 text-xl text-[#FAFAF9]">
                {snapshot.iteration}
                <span className="text-sm text-[#6b6b70]"> / {sim.maxIterations}</span>
              </p>
            </div>
            <div className="rounded-xl border border-white/[.08] bg-white/[.03] p-3">
              <p className="text-xs text-[#6b6b70]">{t.best}</p>
              <p className="internal-mono mt-1 text-xl text-emerald-300">
                {(snapshot.bestLength * 3).toFixed(2)} {t.km}
              </p>
            </div>
            <div className="col-span-2 rounded-xl border border-white/[.08] bg-white/[.03] p-3">
              <p className="text-xs text-[#6b6b70]">{t.distinct}</p>
              <p className="internal-mono mt-1 text-sm text-[#FAFAF9]">
                {snapshot.lastAnts > 0 ? `${snapshot.distinctTours} / ${snapshot.lastAnts}` : "—"}
                <span className="ml-2 text-[#6b6b70]">{t.distinctHint}</span>
              </p>
            </div>
            <div className="col-span-2 rounded-xl border border-white/[.08] bg-white/[.03] p-3">
              <p className="text-xs text-[#6b6b70]">{t.memory}</p>
              <p className="internal-mono mt-1 text-sm text-[#FAFAF9]">
                {snapshot.storedEdges.toLocaleString()} / {snapshot.matrixCells.toLocaleString()}
                <span className="ml-2 text-amber-300">
                  {(saving * 100).toFixed(1)}% {t.saving}
                </span>
              </p>
              <Sparkline values={snapshot.history} />
            </div>
          </div>

          {snapshot.bestOrder.length > 0 && (
            <div className="rounded-xl border border-white/[.08] bg-white/[.03] p-4">
              <p className="text-xs text-[#6b6b70]">{t.route}</p>
              <ol className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-[#d4d4d2]">
                {[...snapshot.bestOrder, 0].map((stop, k) => (
                  <li key={k} className="flex items-center gap-1.5">
                    {k > 0 && <span className="text-[#6b6b70]">→</span>}
                    <span className={stop === 0 ? "text-orange-300" : ""}>{nameOf(stop)}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div className="space-y-4 rounded-xl border border-white/[.08] bg-white/[.03] p-4">
            <Slider label={t.places} value={snapshot.stops.length} min={3} max={Math.max(24, snapshot.stops.length)} step={1} onChange={(v) => sim.randomStops(v)} />
            <div className="flex flex-wrap gap-2">
              <Btn onClick={() => sim.randomStops(Math.max(3, snapshot.stops.length))}>
                <MapPin className="h-4 w-4" />
                {t.newPlaces}
              </Btn>
              <Btn onClick={() => sim.newCity(Math.max(3, snapshot.stops.length))}>
                <Building2 className="h-4 w-4" />
                {t.newCity}
              </Btn>
              <Btn onClick={sim.clear}>
                <Trash2 className="h-4 w-4" />
                {t.clear}
              </Btn>
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-white/[.08] bg-white/[.03] p-4">
            <div className="internal-mono flex w-fit overflow-hidden rounded-full border border-white/10 text-xs">
              {(["live", "fast"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => sim.setMode(m)}
                  className={cn("px-3.5 py-1.5", sim.mode === m ? "bg-[#FAFAF9] text-[#0A0A0B]" : "text-[#9B9BA1]")}
                >
                  {m === "live" ? t.live : t.fast}
                </button>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-[#6b6b70]">{t.modeHint}</p>
            {sim.mode === "live" ? (
              <Slider label={t.antSpeed} value={sim.antSpeed} min={0.05} max={2} step={0.05} onChange={sim.setAntSpeed} format={(v) => `${v.toFixed(1)}×`} />
            ) : (
              <Slider label={t.speed} value={sim.speed} min={1} max={20} step={1} onChange={sim.setSpeed} />
            )}
            <Slider label={t.maxIter} value={sim.maxIterations} min={10} max={1000} step={10} onChange={sim.setMaxIterations} />
            <Slider label={t.ants} value={params.ants} min={1} max={80} step={1} onChange={(v) => sim.updateParams({ ants: v })} />
            <Slider label={t.alpha} value={params.alpha} min={0} max={5} step={0.1} onChange={(v) => sim.updateParams({ alpha: v })} format={(v) => v.toFixed(1)} />
            <Slider label={t.beta} value={params.beta} min={0} max={10} step={0.1} onChange={(v) => sim.updateParams({ beta: v })} format={(v) => v.toFixed(1)} />
            <Slider label={t.rho} value={params.rho} min={0.01} max={0.9} step={0.01} onChange={(v) => sim.updateParams({ rho: v })} format={(v) => v.toFixed(2)} />
            <Slider label={t.q0} value={params.q0} min={0} max={1} step={0.05} onChange={(v) => sim.updateParams({ q0: v })} format={(v) => v.toFixed(2)} />
            <Slider label={t.candidates} value={params.candidates} min={2} max={23} step={1} onChange={(v) => sim.updateParams({ candidates: v })} />
            <label className="flex items-center gap-2 text-sm text-[#d4d4d2]">
              <input type="checkbox" checked={params.localSearch} onChange={(e) => sim.updateParams({ localSearch: e.target.checked })} className="accent-emerald-400" />
              {t.localSearch}
            </label>
            <label className="flex items-center gap-2 text-sm text-[#d4d4d2]">
              <input type="checkbox" checked={showBest} onChange={(e) => setShowBest(e.target.checked)} className="accent-emerald-400" />
              {t.showBest}
            </label>
          </div>
          </div>
        </aside>
      </div>

        <div className="mt-12">
            <AcoArticle es={es} part="legend" />
          </div>
        <div className="mt-12">
            <AcoArticle es={es} part="intro" />
          </div>
        <div className="mt-12">
            <AcoArticle es={es} part="details" />
          </div>

        <div className="mt-14">
          <section>
            <h2 className="text-2xl font-semibold text-[#FAFAF9]">{t.archTitle}</h2>
            <p className="mt-4 text-[#9B9BA1]">{t.arch}</p>
            <pre className="internal-mono mt-4 overflow-x-auto rounded-xl border border-white/[.08] bg-black/40 p-4 text-xs leading-relaxed text-[#9B9BA1]">
  {`domain/aco-tsp/        ← colonia, hormigas, red de calles
  application/aco-tsp/   ← caso de uso TspSimulation
  infra/aco-tsp/         ← generador de ciudad (cuadras)
  presentation/…/aco-tsp/
    use-tsp-simulation   ← controlador React
    renderers/
      Canvas2DRenderer   ← vista 2D
      Three3DRenderer    ← vista 3D`}
            </pre>
          </section>
        </div>
    </main>
  );
}

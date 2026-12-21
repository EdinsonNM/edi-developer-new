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

const Three3DRenderer = dynamic(() => import("./renderers/Three3DRenderer").then((m) => m.Three3DRenderer), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-[#6b6b70]">Cargando 3D…</div>,
});

const copy = (es: boolean) => ({
  eyebrow: es ? "EXPERIMENTO · METAHEURÍSTICAS" : "EXPERIMENT · METAHEURISTICS",
  title: es ? "Colonia de hormigas: la ruta del turista" : "Ant colony: the tourist's route",
  intro: es
    ? "Un turista quiere conocer varios lugares de la ciudad saliendo y volviendo a su hotel. Las hormigas salen del hotel, caminan por las calles y doblan en las esquinas; donde la ruta es corta dejan más feromona y las siguientes la siguen. Sin matrices: las feromonas viven en listas enlazadas."
    : "A tourist wants to visit several places in the city, leaving from and returning to the hotel. Ants leave the hotel, walk the streets and turn at corners; on short routes they leave more pheromone and the next ants follow it. No matrices: pheromones live in linked lists.",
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
  best: es ? "Mejor distancia" : "Best length",
  memory: es ? "Aristas en listas vs. matriz n²" : "Edges in lists vs. n² matrix",
  saving: es ? "menos memoria" : "less memory",
  hint: es ? "Clic en una esquina para añadir un lugar. En 3D arrastra para rotar." : "Click a corner to add a place. In 3D drag to rotate.",
  km: "km",
  howTitle: es ? "¿Cómo funciona sin matrices?" : "How does it work without matrices?",
  how: es
    ? [
        "Feromonas: cada ciudad apunta a una lista enlazada con solo las aristas que alguna hormiga recorrió. Las demás valen τmin implícitamente.",
        "Evaporación perezosa en O(1): se multiplica un factor global en vez de recorrer todas las aristas; las que se apagan se podan de la lista.",
        "Las distancias son por las calles: Dijkstra sobre la red de esquinas (con adyacencia en listas enlazadas), calculado solo desde los lugares que se consultan.",
        "Listas de k vecinos cercanos: cada decisión evalúa k opciones, no n.",
        "Ciudades por visitar en una lista doblemente enlazada por hormiga: quitar una ciudad cuesta O(1).",
        "En vivo, cada iteración suelta N hormigas desde el nido. Al volver todas, la feromona se evapora y las mejores rutas depositan más: los rastros débiles se apagan y las hormigas siguientes se concentran en los fuertes.",
      ]
    : [
        "Pheromones: each city points to a linked list holding only edges some ant has walked. All others are τmin implicitly.",
        "Lazy O(1) evaporation: a global factor is scaled instead of touching every edge; faded edges are pruned from the list.",
        "Distances follow the streets: Dijkstra over the street graph (adjacency in linked lists), computed only from the places queried.",
        "k-nearest candidate lists: each decision weighs k options, not n.",
        "Each ant keeps unvisited cities in a doubly linked list: removing a city is O(1).",
        "In live mode each iteration releases N ants from the nest. When all return, pheromone evaporates and the best routes deposit more: weak trails fade and the next ants concentrate on strong ones.",
      ],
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
  const [stopCount, setStopCount] = useState(12);
  const [showBest, setShowBest] = useState(true);
  const { snapshot, params } = sim;
  const nameOf = useCallback((i: number) => placeName(i, es), [es]);

  const saving = snapshot.matrixCells > 0 ? 1 - snapshot.storedEdges / snapshot.matrixCells : 0;
  const Renderer = mode === "3d" ? Three3DRenderer : Canvas2DRenderer;

  return (
    <main className="mx-auto w-full max-w-[1280px] px-[clamp(20px,5vw,56px)] py-14 text-foreground">
      <p className="internal-mono text-xs tracking-[.12em] text-[#6b6b70]">{t.eyebrow}</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-[#FAFAF9] md:text-5xl">{t.title}</h1>
      <p className="mt-4 max-w-3xl text-lg text-[#9B9BA1]">{t.intro}</p>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_320px]">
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
            <Renderer snapshot={snapshot} onAddStop={sim.addStop} showBestTour={showBest} placeName={nameOf} />
          </div>
          <p className="border-t border-white/[.08] px-4 py-2.5 text-xs text-[#6b6b70]">{t.hint}</p>
        </section>

        {/* panel */}
        <aside className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/[.08] bg-white/[.03] p-3">
              <p className="text-xs text-[#6b6b70]">{t.iteration}</p>
              <p className="internal-mono mt-1 text-xl text-[#FAFAF9]">{snapshot.iteration}</p>
            </div>
            <div className="rounded-xl border border-white/[.08] bg-white/[.03] p-3">
              <p className="text-xs text-[#6b6b70]">{t.best}</p>
              <p className="internal-mono mt-1 text-xl text-emerald-300">
                {(snapshot.bestLength * 3).toFixed(2)} {t.km}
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
            <Slider label={t.places} value={stopCount} min={3} max={24} step={1} onChange={setStopCount} />
            <div className="flex flex-wrap gap-2">
              <Btn onClick={() => sim.randomStops(stopCount)}>
                <MapPin className="h-4 w-4" />
                {t.newPlaces}
              </Btn>
              <Btn onClick={() => sim.newCity(stopCount)}>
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
        </aside>
      </div>

      <div className="mt-14 grid gap-8 md:grid-cols-2">
        <section>
          <h2 className="text-2xl font-semibold text-[#FAFAF9]">{t.howTitle}</h2>
          <ul className="mt-4 space-y-3 text-[#9B9BA1]">
            {t.how.map((line) => (
              <li key={line} className="flex gap-2">
                <span className="shrink-0 text-amber-300" aria-hidden>•</span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>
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

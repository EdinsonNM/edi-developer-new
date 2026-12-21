"use client";

/**
 * Artículo que acompaña al experimento: qué es ACO, cómo funciona, qué se ve
 * en la simulación, cómo está implementado y dónde se aplica.
 */

interface Section {
  title: string;
  paragraphs?: string[];
  bullets?: { term?: string; text: string }[];
  formula?: string[];
}

const ES: { heading: string; sections: Section[] } = {
  heading: "El algoritmo en detalle",
  sections: [
    {
      title: "Hormigas que resuelven problemas",
      paragraphs: [
        "Una hormiga sola no sabe cuál es el camino más corto hasta la comida. Pero una colonia sí lo encuentra. Mientras camina, cada hormiga deja feromona en el suelo, y las que vienen detrás prefieren seguir los caminos que huelen más. En un camino corto las hormigas van y vuelven más rápido, así que ese camino acumula feromona antes, atrae a más hormigas y se refuerza solo. Los caminos largos se quedan con poca feromona, que además se evapora, y terminan abandonados.",
        "A esta comunicación indirecta, a través de marcas que se dejan en el entorno, se le llama estigmergia. Marco Dorigo la llevó a la computación en 1992 con la Optimización por Colonia de Hormigas (ACO, por sus siglas en inglés): hormigas virtuales que construyen soluciones y dejan feromona numérica en las mejores.",
      ],
    },
    {
      title: "El problema: la ruta del turista",
      paragraphs: [
        "Un turista quiere visitar varios lugares de la ciudad saliendo de su hotel y volviendo al final, caminando lo menos posible. Es el clásico problema del agente viajero (TSP). Parece sencillo, pero el número de rutas posibles crece de forma factorial: con 12 lugares ya hay casi 20 millones de recorridos distintos, y con 25 lugares hay más que estrellas en el universo observable. Probarlos todos no es viable.",
        "Aquí la distancia no es en línea recta: se mide por las calles, doblando en las esquinas, como caminaría una persona. Para eso la ciudad es un grafo de esquinas y tramos de calle, y la distancia entre dos lugares se obtiene con el algoritmo de Dijkstra.",
      ],
    },
    {
      title: "El algoritmo paso a paso",
      bullets: [
        { term: "1. Salida", text: "En cada iteración sale del hotel un grupo de hormigas (tú eliges cuántas)." },
        {
          term: "2. Elección",
          text: "En cada lugar, la hormiga decide a cuál ir después entre los que le faltan. Elige al azar, pero con más probabilidad los destinos cercanos (η = 1/distancia) y los que tienen más feromona (τ).",
        },
        { term: "3. Recorrido", text: "Cuando ya visitó todos los lugares, vuelve al hotel. Su recorrido es una solución completa con una longitud total L." },
        { term: "4. Evaporación", text: "Cuando vuelven todas, la feromona de todas las calles se reduce un porcentaje ρ. Así se olvidan los caminos que nadie refuerza." },
        { term: "5. Depósito", text: "Las mejores rutas depositan feromona proporcional a 1/L: cuanto más corta la ruta, más feromona deja." },
        { term: "6. Repetir", text: "La siguiente tanda de hormigas sigue más los caminos reforzados y explora menos, y la colonia converge hacia una ruta muy corta." },
      ],
      formula: [
        "p(i→j) = τᵢⱼ^α · ηᵢⱼ^β / Σₖ τᵢₖ^α · ηᵢₖ^β",
        "τᵢⱼ ← (1 − ρ) · τᵢⱼ + Σ Q / L",
      ],
    },
    {
      title: "Los parámetros",
      bullets: [
        { term: "α (feromona)", text: "Cuánto pesa la experiencia de la colonia. Si es alto, las hormigas siguen los rastros con mucha disciplina." },
        { term: "β (distancia)", text: "Cuánto pesa la cercanía. Si es alto, las hormigas actúan de forma más voraz y van al lugar más cercano." },
        { term: "ρ (evaporación)", text: "Qué tan rápido se olvida. Si es alto, se explora más; si es bajo, se converge antes, aunque puede ser a una ruta peor." },
        { term: "q₀ (elección voraz)", text: "Probabilidad de tomar directamente la mejor opción en lugar de sortearla." },
        { term: "Hormigas por iteración", text: "Más hormigas exploran más rutas por vuelta, pero cada vuelta cuesta más." },
      ],
    },
    {
      title: "Pruébalo: qué estás viendo",
      bullets: [
        { term: "Pin naranja", text: "El hotel, de donde salen y a donde vuelven las hormigas." },
        { term: "Pines azules", text: "Los lugares a visitar. El número indica el orden en la mejor ruta." },
        { term: "Hormigas", text: "Las rojas están explorando y las ámbar van por un tramo con mucha feromona." },
        { term: "Calles de colores", text: "El rastro de feromona, en una escala de calor: violeta = rastro débil, magenta y naranja = reforzado, amarillo-blanco = el camino favorito de la colonia. Se apagan cuando la feromona se evapora." },
        { term: "Línea verde", text: "La mejor ruta encontrada hasta ahora." },
      ],
    },
    {
      title: "Sin matrices: listas enlazadas",
      paragraphs: [
        "La implementación clásica guarda una matriz n×n de feromonas y otra de distancias. Esta versión no usa ninguna de las dos.",
      ],
      bullets: [
        { text: "Cada lugar tiene una lista enlazada que guarda solo los caminos por los que pasó alguna hormiga. Los que no están en la lista valen el mínimo de feromona." },
        { text: "La evaporación cuesta O(1): no recorre todas las aristas, sino que multiplica un factor global. Los caminos que se apagan se eliminan de la lista." },
        { text: "Cada hormiga guarda los lugares que le faltan en una lista doblemente enlazada, así que quitar uno cuesta O(1)." },
        { text: "Las distancias por calles se calculan con Dijkstra sobre un grafo con adyacencia en listas enlazadas, y solo desde los lugares que se consultan." },
        { text: "Se suma una búsqueda local 2-opt, límites Max-Min y un reinicio del rastro cuando la colonia se estanca." },
      ],
    },
    {
      title: "¿Dónde se usa?",
      bullets: [
        { term: "Logística y reparto", text: "Rutas de camiones y repartidores con varias paradas (problema de enrutamiento de vehículos, VRP)." },
        { term: "Redes de telecomunicaciones", text: "Enrutamiento adaptativo de paquetes. AntNet usa “hormigas” que recorren la red y actualizan tablas de enrutamiento." },
        { term: "Planificación y horarios", text: "Asignación de tareas a máquinas (job-shop scheduling), turnos y horarios." },
        { term: "Manufactura", text: "Orden de perforación en placas de circuito o recorridos de máquinas CNC para reducir movimientos." },
        { term: "Turismo y movilidad", text: "Itinerarios que combinan lugares, horarios y tiempos de traslado." },
        { term: "Robótica y drones", text: "Exploración y cobertura de áreas con enjambres que se coordinan con marcas compartidas." },
        { term: "Ciencia de datos", text: "Selección de variables y extracción de reglas de clasificación (Ant-Miner)." },
      ],
    },
    {
      title: "Límites",
      paragraphs: [
        "ACO es una metaheurística: encuentra muy buenas rutas rápido, pero no garantiza la óptima. Depende de cómo se ajusten los parámetros y puede estancarse en una ruta mediocre si la feromona converge demasiado pronto. Por eso se usan límites de feromona, búsqueda local y reinicios, como en esta versión.",
      ],
    },
  ],
};

const EN: { heading: string; sections: Section[] } = {
  heading: "The algorithm in detail",
  sections: [
    {
      title: "Ants that solve problems",
      paragraphs: [
        "A single ant doesn't know the shortest path to food, yet a colony finds it. As they walk, ants leave pheromone, and the ones behind prefer paths that smell stronger. On a short path ants go and come back faster, so it gathers pheromone sooner, attracts more ants and reinforces itself. Long paths keep little pheromone, which also evaporates, and get abandoned.",
        "This indirect communication through marks left in the environment is called stigmergy. Marco Dorigo brought it to computing in 1992 as Ant Colony Optimization (ACO): virtual ants build solutions and leave numeric pheromone on the best ones.",
      ],
    },
    {
      title: "The problem: the tourist's route",
      paragraphs: [
        "A tourist wants to visit several places in the city, leaving from the hotel and returning at the end, walking as little as possible. It is the classic travelling salesman problem (TSP). It looks simple, but the number of possible routes grows factorially: 12 places already give almost 20 million distinct tours, and 25 places give more than there are stars in the observable universe. Trying them all is not viable.",
        "Here distance is not a straight line: it is measured along the streets, turning at corners, as a person would walk. The city is a graph of corners and street segments, and the distance between two places comes from Dijkstra's algorithm.",
      ],
    },
    {
      title: "The algorithm step by step",
      bullets: [
        { term: "1. Release", text: "Each iteration, a group of ants leaves the hotel (you choose how many)." },
        { term: "2. Choice", text: "At each place the ant picks the next one among those left. It chooses at random, but favours nearby places (η = 1/distance) and places with more pheromone (τ)." },
        { term: "3. Tour", text: "Once it has visited every place it returns to the hotel. Its tour is a full solution with total length L." },
        { term: "4. Evaporation", text: "When all ants are back, pheromone on every street drops by a fraction ρ, so paths nobody reinforces are forgotten." },
        { term: "5. Deposit", text: "The best tours deposit pheromone proportional to 1/L: the shorter the tour, the more it leaves." },
        { term: "6. Repeat", text: "The next ants follow reinforced paths more and explore less, and the colony converges to a very short tour." },
      ],
      formula: ["p(i→j) = τᵢⱼ^α · ηᵢⱼ^β / Σₖ τᵢₖ^α · ηᵢₖ^β", "τᵢⱼ ← (1 − ρ) · τᵢⱼ + Σ Q / L"],
    },
    {
      title: "The parameters",
      bullets: [
        { term: "α (pheromone)", text: "How much the colony's experience counts. High values make ants follow trails strictly." },
        { term: "β (distance)", text: "How much closeness counts. High values make ants greedier, going to the nearest place." },
        { term: "ρ (evaporation)", text: "How fast the colony forgets. High means more exploration; low converges sooner, possibly to a worse tour." },
        { term: "q₀ (greedy choice)", text: "Probability of taking the best option outright instead of drawing at random." },
        { term: "Ants per iteration", text: "More ants explore more tours per round, but each round costs more." },
      ],
    },
    {
      title: "Try it: what you are seeing",
      bullets: [
        { term: "Orange pin", text: "The hotel, where ants leave from and return to." },
        { term: "Blue pins", text: "Places to visit. The number is the order in the best tour." },
        { term: "Ants", text: "Red ones are exploring; amber ones are on a segment with strong pheromone." },
        { term: "Colored streets", text: "The pheromone trail on a heat scale: violet = weak trail, magenta and orange = reinforced, yellow-white = the colony's favorite path. They fade as pheromone evaporates." },
        { term: "Green line", text: "The best tour found so far." },
      ],
    },
    {
      title: "No matrices: linked lists",
      paragraphs: ["The classic implementation keeps an n×n pheromone matrix and another for distances. This version uses neither."],
      bullets: [
        { text: "Each place has a linked list holding only the paths some ant has walked. Anything not in the list is at minimum pheromone." },
        { text: "Evaporation is O(1): instead of touching every edge it scales a global factor. Paths that fade out are removed from the list." },
        { text: "Each ant keeps its remaining places in a doubly linked list, so removing one is O(1)." },
        { text: "Street distances come from Dijkstra over a graph whose adjacency lives in linked lists, computed only from the places queried." },
        { text: "It adds 2-opt local search, Max-Min bounds and a trail reset when the colony stagnates." },
      ],
    },
    {
      title: "Where is it used?",
      bullets: [
        { term: "Logistics and delivery", text: "Routes for trucks and couriers with many stops (vehicle routing problem, VRP)." },
        { term: "Telecom networks", text: "Adaptive packet routing. AntNet sends “ants” through the network to update routing tables." },
        { term: "Planning and scheduling", text: "Assigning jobs to machines (job-shop scheduling), shifts and timetables." },
        { term: "Manufacturing", text: "Drilling order on circuit boards or CNC tool paths to reduce movement." },
        { term: "Tourism and mobility", text: "Itineraries that combine places, opening hours and travel times." },
        { term: "Robotics and drones", text: "Area exploration and coverage by swarms coordinating through shared marks." },
        { term: "Data science", text: "Feature selection and classification rule mining (Ant-Miner)." },
      ],
    },
    {
      title: "Limits",
      paragraphs: [
        "ACO is a metaheuristic: it finds very good tours fast but doesn't guarantee the optimal one. It depends on parameter tuning and can stall on a mediocre tour if pheromone converges too early. That is why pheromone bounds, local search and restarts are used, as in this version.",
      ],
    },
  ],
};

/** Partes del artículo: contexto (antes de la simulación), leyenda y detalle. */
export type ArticlePart = "intro" | "legend" | "details";

const PARTS: Record<ArticlePart, number[]> = {
  intro: [0, 1],
  legend: [4],
  details: [2, 3, 5, 6, 7],
};

export function AcoArticle({ es, part }: { es: boolean; part: ArticlePart }) {
  const content = es ? ES : EN;
  const sections = PARTS[part].map((i) => content.sections[i]);
  return (
    <article className="max-w-3xl">
      {part === "details" && <h2 className="text-3xl font-bold tracking-tight text-[#FAFAF9]">{content.heading}</h2>}
      {sections.map((s, idx) => (
        <section key={s.title} className={idx === 0 && part !== "details" ? "" : "mt-10"}>
          {part === "intro" ? (
            <h2 className="text-2xl font-semibold text-[#FAFAF9]">{s.title}</h2>
          ) : (
            <h3 className="text-xl font-semibold text-[#FAFAF9]">{s.title}</h3>
          )}
          {s.paragraphs?.map((p) => (
            <p key={p} className="mt-3 leading-relaxed text-[#b4b4b9]">
              {p}
            </p>
          ))}
          {s.bullets && (
            <ul className="mt-4 space-y-2.5 text-[#b4b4b9]">
              {s.bullets.map((b) => (
                <li key={b.text} className="flex gap-2 leading-relaxed">
                  <span className="shrink-0 text-amber-300" aria-hidden>
                    •
                  </span>
                  <span>
                    {b.term && <strong className="font-semibold text-[#FAFAF9]">{b.term}: </strong>}
                    {b.text}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {s.formula && (
            <div className="internal-mono mt-5 space-y-2 overflow-x-auto rounded-xl border border-white/[.08] bg-black/40 p-4 text-sm text-emerald-200">
              {s.formula.map((f) => (
                <p key={f}>{f}</p>
              ))}
            </div>
          )}
        </section>
      ))}
    </article>
  );
}

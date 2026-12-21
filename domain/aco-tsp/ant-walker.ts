/**
 * Hormiga individual que construye su recorrido paso a paso.
 * Las ciudades pendientes viven en una lista doblemente enlazada
 * (prev/next) para poder quitar una ciudad en O(1).
 */
export class AntWalker {
  readonly start: number;
  readonly tour: Int32Array;
  /** Cuántas ciudades lleva visitadas (incluida la inicial). */
  steps = 1;
  private readonly prev: Int32Array;
  private readonly next: Int32Array;
  private readonly visitedFlags: Uint8Array;
  private head: number;

  constructor(n: number, start: number) {
    this.start = start;
    this.tour = new Int32Array(n);
    this.prev = new Int32Array(n);
    this.next = new Int32Array(n);
    this.visitedFlags = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      this.prev[i] = i - 1;
      this.next[i] = i + 1 < n ? i + 1 : -1;
    }
    this.head = n > 0 ? 0 : -1;
    this.remove(start);
    this.tour[0] = start;
  }

  get current(): number {
    return this.tour[this.steps - 1];
  }

  get done(): boolean {
    return this.head === -1;
  }

  isVisited(c: number): boolean {
    return this.visitedFlags[c] === 1;
  }

  /** Recorre las ciudades pendientes (lista enlazada). */
  forEachUnvisited(fn: (c: number) => void): void {
    for (let c = this.head; c !== -1; c = this.next[c]) fn(c);
  }

  moveTo(c: number): void {
    this.remove(c);
    this.tour[this.steps++] = c;
  }

  private remove(c: number): void {
    const p = this.prev[c];
    const nx = this.next[c];
    if (p !== -1) this.next[p] = nx;
    else this.head = nx;
    if (nx !== -1) this.prev[nx] = p;
    this.visitedFlags[c] = 1;
  }
}

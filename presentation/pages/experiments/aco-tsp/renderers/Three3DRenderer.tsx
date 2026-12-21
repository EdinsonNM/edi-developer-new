"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { SimulationSnapshot } from "@/application/aco-tsp";
import type { CityMap } from "@/domain/aco-tsp";
import { createWindowTexture, hash01 } from "./city-scenery";
import { antRgb, pheromoneRgb, streetAlpha, type TspRendererProps } from "./types";

const WORLD = 100; // el mapa 0..1 se extiende a [-50, 50] en X/Z
const ROAD = 1.7; // ancho de calle
const AVENUE = 2.6; // ancho de avenida
const MAX_ANTS = 80;

const W = (v: number) => (v - 0.5) * WORLD;

/** Crea un sprite con el nombre de un lugar. */
function makeLabel(text: string, hotel: boolean): THREE.Sprite {
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d")!;
  const font = "600 34px ui-sans-serif, system-ui, sans-serif";
  ctx.font = font;
  const tw = Math.ceil(ctx.measureText(text).width);
  c.width = tw + 36;
  c.height = 54;
  ctx.font = font;
  ctx.fillStyle = "rgba(10,10,11,0.78)";
  ctx.beginPath();
  ctx.roundRect(0, 0, c.width, c.height, 14);
  ctx.fill();
  ctx.fillStyle = hotel ? "#fdba74" : "#dbeafe";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 18, c.height / 2 + 1);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  const h = 2.2;
  sprite.scale.set((h * c.width) / c.height, h, 1);
  sprite.renderOrder = 10;
  return sprite;
}

/** Construye la ciudad estática: calles, manzanas, edificios y parques. */
function buildCity(map: CityMap, windows: THREE.Texture): { group: THREE.Group; heatMesh: THREE.InstancedMesh } {
  const group = new THREE.Group();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  const yAxis = new THREE.Vector3(0, 1, 0);

  // calles y cruces
  const roadMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 0.06, 1),
    new THREE.MeshStandardMaterial({ color: 0x24262c, roughness: 0.95 }),
    map.segments.length + map.nodes.length
  );
  let k = 0;
  for (const s of map.segments) {
    const a = map.nodes[s.a];
    const b = map.nodes[s.b];
    const len = Math.hypot(W(b.x) - W(a.x), W(b.y) - W(a.y));
    const width = s.avenue ? AVENUE : ROAD;
    q.setFromAxisAngle(yAxis, -Math.atan2(W(b.y) - W(a.y), W(b.x) - W(a.x)));
    m.compose(new THREE.Vector3((W(a.x) + W(b.x)) / 2, 0.03, (W(a.y) + W(b.y)) / 2), q, new THREE.Vector3(len, 1, width));
    roadMesh.setMatrixAt(k++, m);
  }
  for (const n of map.nodes) {
    m.compose(new THREE.Vector3(W(n.x), 0.031, W(n.y)), new THREE.Quaternion(), new THREE.Vector3(ROAD, 1, ROAD));
    roadMesh.setMatrixAt(k++, m);
  }
  roadMesh.count = k;
  group.add(roadMesh);

  // línea central amarilla en avenidas
  const dashPts: number[] = [];
  for (const s of map.segments) {
    if (!s.avenue) continue;
    const a = map.nodes[s.a];
    const b = map.nodes[s.b];
    dashPts.push(W(a.x), 0.08, W(a.y), W(b.x), 0.08, W(b.y));
  }
  const dashGeo = new THREE.BufferGeometry();
  dashGeo.setAttribute("position", new THREE.Float32BufferAttribute(dashPts, 3));
  const dashes = new THREE.LineSegments(
    dashGeo,
    new THREE.LineDashedMaterial({ color: 0xfacc15, dashSize: 1, gapSize: 1, transparent: true, opacity: 0.6 })
  );
  dashes.computeLineDistances();
  group.add(dashes);

  // feromona: una cinta por tramo (color = intensidad; negro = invisible)
  const heatMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 0.02, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    Math.max(1, map.segments.length)
  );
  map.segments.forEach((s, i) => {
    const a = map.nodes[s.a];
    const b = map.nodes[s.b];
    const len = Math.hypot(W(b.x) - W(a.x), W(b.y) - W(a.y));
    q.setFromAxisAngle(yAxis, -Math.atan2(W(b.y) - W(a.y), W(b.x) - W(a.x)));
    m.compose(new THREE.Vector3((W(a.x) + W(b.x)) / 2, 0.09, (W(a.y) + W(b.y)) / 2), q, new THREE.Vector3(len + ROAD * 0.6, 1, ROAD * 0.75));
    heatMesh.setMatrixAt(i, m);
    heatMesh.setColorAt(i, col.setRGB(0, 0, 0));
  });
  group.add(heatMesh);

  // manzanas: vereda + edificios o parque
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  boxGeo.translate(0, 0.5, 0);
  const lots: THREE.Matrix4[] = [];
  const lotColors: THREE.Color[] = [];
  const sidewalks: THREE.Matrix4[] = [];
  const parks: THREE.Matrix4[] = [];
  const trees: THREE.Vector3[] = [];
  const palette = [0x6b7280, 0x8b7d6b, 0x5b6472, 0x9a8f80, 0x7c6f64, 0x596273, 0xa39e93];
  for (const b of map.blocks) {
    const x0 = W(b.x0) + ROAD / 2;
    const z0 = W(b.y0) + ROAD / 2;
    const bw = W(b.x1) - W(b.x0) - ROAD;
    const bd = W(b.y1) - W(b.y0) - ROAD;
    sidewalks.push(
      new THREE.Matrix4().compose(new THREE.Vector3(x0 + bw / 2, 0, z0 + bd / 2), new THREE.Quaternion(), new THREE.Vector3(bw, 0.18, bd))
    );
    const inset = 0.55;
    if (b.kind === "park") {
      parks.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x0 + bw / 2, 0.18, z0 + bd / 2),
          new THREE.Quaternion(),
          new THREE.Vector3(bw - 2 * inset, 0.06, bd - 2 * inset)
        )
      );
      for (let t = 0; t < 9; t++) {
        trees.push(
          new THREE.Vector3(
            x0 + inset + 0.6 + hash01(b.seed, t) * (bw - 2 * inset - 1.2),
            0.2,
            z0 + inset + 0.6 + hash01(b.seed, t + 40) * (bd - 2 * inset - 1.2)
          )
        );
      }
      continue;
    }
    const cols = bw > bd * 1.4 ? 3 : 2;
    const rows = bd > bw * 1.4 ? 3 : 2;
    const lw = (bw - 2 * inset) / cols;
    const ld = (bd - 2 * inset) / rows;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const r = hash01(b.seed, i * 5 + j);
        const tall = hash01(b.seed, 99 + i * 5 + j) > 0.93;
        const h = tall ? 5 + r * 4 : 1.2 + r * 2.6;
        lots.push(
          new THREE.Matrix4().compose(
            new THREE.Vector3(x0 + inset + (i + 0.5) * lw, 0.18, z0 + inset + (j + 0.5) * ld),
            new THREE.Quaternion(),
            new THREE.Vector3(lw * 0.86, h, ld * 0.86)
          )
        );
        lotColors.push(new THREE.Color(palette[Math.floor(hash01(b.seed, 7 + i + j * 3) * palette.length)]));
      }
    }
  }
  const sidewalkMesh = new THREE.InstancedMesh(boxGeo, new THREE.MeshStandardMaterial({ color: 0x55575f, roughness: 0.9 }), Math.max(1, sidewalks.length));
  sidewalks.forEach((mm, i) => sidewalkMesh.setMatrixAt(i, mm));
  sidewalkMesh.count = sidewalks.length;
  group.add(sidewalkMesh);

  const buildingMesh = new THREE.InstancedMesh(
    boxGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, emissive: 0xffffff, emissiveMap: windows, emissiveIntensity: 0.35 }),
    Math.max(1, lots.length)
  );
  lots.forEach((mm, i) => {
    buildingMesh.setMatrixAt(i, mm);
    buildingMesh.setColorAt(i, lotColors[i]);
  });
  buildingMesh.count = lots.length;
  group.add(buildingMesh);

  if (parks.length) {
    const parkMesh = new THREE.InstancedMesh(boxGeo, new THREE.MeshStandardMaterial({ color: 0x3f7d4a, roughness: 1 }), parks.length);
    parks.forEach((mm, i) => parkMesh.setMatrixAt(i, mm));
    group.add(parkMesh);
    const trunk = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.12, 0.15, 1, 6),
      new THREE.MeshStandardMaterial({ color: 0x5b4636 }),
      trees.length
    );
    const crown = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.8, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x2f6b3a, roughness: 0.9 }),
      trees.length
    );
    trees.forEach((p, i) => {
      trunk.setMatrixAt(i, m.makeTranslation(p.x, p.y + 0.5, p.z));
      crown.setMatrixAt(i, m.makeTranslation(p.x, p.y + 1.5, p.z));
    });
    group.add(trunk, crown);
  }

  // suelo
  const outside = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD * 4, WORLD * 4),
    new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 1 })
  );
  outside.rotation.x = -Math.PI / 2;
  outside.position.y = -0.02;
  group.add(outside);
  const urban = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD * 0.96, WORLD * 0.96),
    new THREE.MeshStandardMaterial({ color: 0x4a4c54, roughness: 0.95 })
  );
  urban.rotation.x = -Math.PI / 2;
  group.add(urban);

  return { group, heatMesh };
}

/**
 * Renderer 3D: una ciudad normal con cuadras, edificios y parques. Los
 * lugares a visitar se marcan con pines y nombre; las hormigas caminan por
 * las calles y las calles con más feromona brillan.
 */
export function Three3DRenderer({ snapshot, onAddStop, onMoveStop, onRemoveStop, showBestTour, placeName }: TspRendererProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef({ snapshot, showBestTour, placeName, onAddStop, onMoveStop, onRemoveStop });

  useEffect(() => {
    propsRef.current = { snapshot, showBestTour, placeName, onAddStop, onMoveStop, onRemoveStop };
  }, [snapshot, showBestTour, placeName, onAddStop, onMoveStop, onRemoveStop]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x0d0e12);
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x0d0e12, 130, 260);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 1000);
    camera.position.set(30, 96, 80);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minDistance = 25;
    controls.maxDistance = 200;

    scene.add(new THREE.HemisphereLight(0xdfe7ff, 0x2a2420, 1.1));
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.6);
    sun.position.set(50, 90, 30);
    scene.add(sun);

    const windows = createWindowTexture();
    let city: { group: THREE.Group; heatMesh: THREE.InstancedMesh } | null = null;
    let cityMap: CityMap | null = null;

    // lugares: pin + nombre
    const stopsGroup = new THREE.Group();
    scene.add(stopsGroup);
    let stopsRef: SimulationSnapshot["stops"] | null = null;
    let labelLang = "";
    const pinGeo = new THREE.SphereGeometry(0.9, 16, 12);
    const poleGeo = new THREE.CylinderGeometry(0.14, 0.14, 7, 8);
    poleGeo.translate(0, 3.5, 0);
    const ringGeo = new THREE.RingGeometry(1.1, 1.6, 32);
    ringGeo.rotateX(-Math.PI / 2);

    const rebuildStops = (snap: SimulationSnapshot, name: (i: number) => string) => {
      stopsGroup.children.forEach((o) => {
        const mesh = o as THREE.Mesh | THREE.Sprite;
        const mat = mesh.material as THREE.MeshStandardMaterial | THREE.SpriteMaterial;
        if (mat instanceof THREE.SpriteMaterial) mat.map?.dispose();
        mat.dispose();
      });
      stopsGroup.clear();
      snap.stops.forEach((p, i) => {
        const hotel = i === 0;
        const color = hotel ? 0xfb923c : 0x60a5fa;
        const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5 });
        const x = W(p.x);
        const z = W(p.y);
        const pole = new THREE.Mesh(poleGeo, mat);
        pole.position.set(x, 0, z);
        const pin = new THREE.Mesh(pinGeo, mat);
        pin.position.set(x, 7.6, z);
        const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7 }));
        ring.position.set(x, 0.12, z);
        const label = makeLabel(name(i), hotel);
        label.position.set(x, 10, z);
        stopsGroup.add(pole, pin, ring, label);
      });
      stopsRef = snap.stops;
    };

    // mejor ruta
    const routeMat = new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85 });
    let routeMesh: THREE.Mesh | null = null;
    let routeKey = "";

    // hormigas
    const antGeo = new THREE.CapsuleGeometry(0.65, 1.7, 4, 8);
    antGeo.rotateZ(Math.PI / 2);
    const antMesh = new THREE.InstancedMesh(
      antGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x501010, roughness: 0.4 }),
      MAX_ANTS
    );
    antMesh.count = 0;
    scene.add(antMesh);

    // rastro desde la última esquina hasta cada hormiga
    const tailPos = new Float32Array(MAX_ANTS * 6);
    const tailGeo = new THREE.BufferGeometry();
    tailGeo.setAttribute("position", new THREE.BufferAttribute(tailPos, 3));
    const tails = new THREE.LineSegments(
      tailGeo,
      new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.9 })
    );
    tails.frustumCulled = false;
    scene.add(tails);

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const yAxis = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();
    const one = new THREE.Vector3(1, 1, 1);
    const pos = new THREE.Vector3();

    const sync = (snap: SimulationSnapshot, now: number) => {
      const { showBestTour: best, placeName: name } = propsRef.current;
      if (snap.map !== cityMap) {
        if (city) {
          scene.remove(city.group);
          city.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
        }
        city = buildCity(snap.map, windows);
        scene.add(city.group);
        cityMap = snap.map;
      }
      const lang = name(1);
      if (snap.stops !== stopsRef || lang !== labelLang) {
        rebuildStops(snap, name);
        labelLang = lang;
      }

      // calles con feromona
      if (city) {
        const heat = city.heatMesh;
        for (let i = 0; i < snap.map.segments.length; i++) {
          const a = streetAlpha(snap.streetHeat[i] ?? 0, snap.freshTrail[i] ?? 0);
          if (a < 0.02) {
            heat.setColorAt(i, col.setRGB(0, 0, 0));
            continue;
          }
          const [r, g, b] = pheromoneRgb(a);
          col.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace).multiplyScalar(0.35 + 0.65 * a);
          heat.setColorAt(i, col);
        }
        if (heat.instanceColor) heat.instanceColor.needsUpdate = true;
      }

      // mejor ruta por las calles
      const key = snap.bestRoute.join(",");
      if (key !== routeKey) {
        routeKey = key;
        if (routeMesh) {
          scene.remove(routeMesh);
          routeMesh.geometry.dispose();
          routeMesh = null;
        }
        if (snap.bestRoute.length > 1) {
          const path = new THREE.CurvePath<THREE.Vector3>();
          for (let i = 1; i < snap.bestRoute.length; i++) {
            const a = snap.map.nodes[snap.bestRoute[i - 1]];
            const b = snap.map.nodes[snap.bestRoute[i]];
            if (a === b) continue;
            path.add(new THREE.LineCurve3(new THREE.Vector3(W(a.x), 0.35, W(a.y)), new THREE.Vector3(W(b.x), 0.35, W(b.y))));
          }
          if (path.curves.length) {
            routeMesh = new THREE.Mesh(new THREE.TubeGeometry(path, path.curves.length * 2, 0.16, 6, false), routeMat);
            scene.add(routeMesh);
          }
        }
      }
      if (routeMesh) routeMesh.visible = best;

      // hormigas caminando por las calles
      const count = Math.min(snap.ants.length, MAX_ANTS);
      for (let k = 0; k < count; k++) {
        const ant = snap.ants[k];
        q.setFromAxisAngle(yAxis, -ant.angle);
        pos.set(W(ant.x), 0.55 + Math.abs(Math.sin(now / 80 + k)) * 0.12, W(ant.y));
        m.compose(pos, q, one);
        antMesh.setMatrixAt(k, m);
        const [r, g, b] = antRgb(ant.trail);
        antMesh.setColorAt(k, col.setRGB(r / 255, g / 255, b / 255));
      }
      for (let k = 0; k < count; k++) {
        const ant = snap.ants[k];
        tailPos.set([W(ant.tailX), 0.14, W(ant.tailY), W(ant.x), 0.14, W(ant.y)], k * 6);
      }
      tailGeo.setDrawRange(0, count * 2);
      (tailGeo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
      antMesh.count = count;
      antMesh.instanceMatrix.needsUpdate = true;
      if (antMesh.instanceColor) antMesh.instanceColor.needsUpdate = true;
    };

    // clic en el suelo → nuevo lugar; arrastrar un pin → moverlo; doble clic → quitarlo
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    const proj = new THREE.Vector3();
    const el = renderer.domElement;
    let downAt = { x: 0, y: 0 };
    let dragIndex = -1;
    let dragMoved = false;

    const groundAt = (ev: PointerEvent | MouseEvent) => {
      const rect = el.getBoundingClientRect();
      pointer.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      if (!raycaster.ray.intersectPlane(plane, hit)) return null;
      return { x: hit.x / WORLD + 0.5, y: hit.z / WORLD + 0.5 };
    };
    /** Pin bajo el puntero: se compara en pantalla con la cabeza y la base de cada pin. */
    const pinAt = (ev: PointerEvent | MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const px = ev.clientX - rect.left;
      const py = ev.clientY - rect.top;
      let best = -1;
      let bestD = 18;
      propsRef.current.snapshot.stops.forEach((c, i) => {
        for (const h of [0, 3.5, 7.6]) {
          proj.set(W(c.x), h, W(c.y)).project(camera);
          const sx = ((proj.x + 1) / 2) * rect.width;
          const sy = ((1 - proj.y) / 2) * rect.height;
          const d = Math.hypot(px - sx, py - sy);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
      });
      return best;
    };
    const onDown = (ev: PointerEvent) => {
      downAt = { x: ev.clientX, y: ev.clientY };
      dragMoved = false;
      dragIndex = pinAt(ev);
      if (dragIndex >= 0) {
        controls.enabled = false; // no rotar la cámara mientras se arrastra un lugar
        el.setPointerCapture(ev.pointerId);
      }
    };
    const onMove = (ev: PointerEvent) => {
      if (dragIndex < 0) {
        el.style.cursor = pinAt(ev) >= 0 ? "grab" : "";
        return;
      }
      if (Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y) > 4) dragMoved = true;
      if (!dragMoved) return;
      el.style.cursor = "grabbing";
      const g = groundAt(ev);
      if (g) propsRef.current.onMoveStop(dragIndex, { x: Math.min(1, Math.max(0, g.x)), y: Math.min(1, Math.max(0, g.y)) });
    };
    const onUp = (ev: PointerEvent) => {
      const wasPin = dragIndex >= 0;
      dragIndex = -1;
      controls.enabled = true;
      el.style.cursor = "";
      if (wasPin || dragMoved) return;
      if (Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y) > 5) return; // fue un giro de cámara
      const g = groundAt(ev);
      if (g && g.x >= 0 && g.x <= 1 && g.y >= 0 && g.y <= 1) propsRef.current.onAddStop(g);
    };
    const onDbl = (ev: MouseEvent) => {
      const i = pinAt(ev);
      if (i > 0) propsRef.current.onRemoveStop(i);
    };
    // en captura, para decidir antes que OrbitControls si es un arrastre de pin
    el.addEventListener("pointerdown", onDown, { capture: true });
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("dblclick", onDbl);

    const resize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(mount);
    resize();

    let raf = 0;
    let lastVersion = -1;
    const tick = (now: number) => {
      const snap = propsRef.current.snapshot;
      if (snap.version !== lastVersion || snap.map !== cityMap || snap.ants.length) {
        lastVersion = snap.version;
        sync(snap, now);
      }
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener("pointerdown", onDown, { capture: true });
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("dblclick", onDbl);
      controls.dispose();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      });
      windows.dispose();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="h-full w-full cursor-crosshair"
      aria-label="Ciudad 3D: arrastra para rotar, clic en una esquina para añadir un lugar"
    />
  );
}

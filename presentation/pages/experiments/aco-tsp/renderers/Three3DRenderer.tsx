"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { SimulationSnapshot } from "@/application/aco-tsp";
import { trailAlpha, type TspRendererProps } from "./types";
import { createSkyline, createWindowTexture, DESTINATION_COLORS, hash01 } from "./city-scenery";

const WORLD = 100; // el cuadrado unitario se mapea a [-50, 50] en X/Z
const RIBBON_Y = 0.07; // altura de las cintas de feromona sobre el suelo
const TOUR_Y = 0.6;
const MAX_ANTS = 80;

const toWorld = (v: number) => (v - 0.5) * WORLD;

/**
 * Renderer 3D con three.js. Las feromonas se dibujan como cortinas
 * verticales cuya altura es proporcional a su intensidad; la mejor ruta
 * brilla sobre el suelo y las hormigas la recorren.
 */
export function Three3DRenderer({ snapshot, onAddCity, showAntPaths, showBestTour }: TspRendererProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const snapRef = useRef(snapshot);
  const optsRef = useRef({ showAntPaths, showBestTour });
  const addRef = useRef(onAddCity);

  useEffect(() => {
    snapRef.current = snapshot;
    optsRef.current = { showAntPaths, showBestTour };
    addRef.current = onAddCity;
  }, [snapshot, showAntPaths, showBestTour, onAddCity]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    // ── escena básica ──
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x0a0a0b, 150, 330);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
    camera.position.set(0, 70, 105);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minDistance = 40;
    controls.maxDistance = 220;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.35;

    scene.add(new THREE.AmbientLight(0xffffff, 0.5));
    const sun = new THREE.DirectionalLight(0xffffff, 1.2);
    sun.position.set(40, 80, 30);
    scene.add(sun);

    // ── distrito: asfalto, calles y skyline ──
    const windows = createWindowTexture();
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD * 3, WORLD * 3),
      new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);
    const plaza = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD * 1.12, WORLD * 1.12),
      new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.9 })
    );
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.y = 0.01;
    scene.add(plaza);
    const grid = new THREE.GridHelper(WORLD * 1.1, 11, 0x34363d, 0x26282e);
    grid.position.y = 0.03;
    scene.add(grid);
    const skyline = createSkyline(WORLD, windows);
    scene.add(skyline);

    // ── destinos: edificios con ventanas (instanced) ──
    const buildingGeo = new THREE.BoxGeometry(1, 1, 1);
    buildingGeo.translate(0, 0.5, 0);
    const buildingMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.7,
      emissive: 0xffffff,
      emissiveMap: windows,
      emissiveIntensity: 0.8,
    });
    const roofGeo = new THREE.SphereGeometry(0.35, 8, 6);
    const roofMat = new THREE.MeshBasicMaterial({ color: 0x9bb8ff });
    let cityMesh: THREE.InstancedMesh | null = null;
    let roofMesh: THREE.InstancedMesh | null = null;
    let citiesRef: SimulationSnapshot["cities"] | null = null;

    const rebuildCities = (cities: SimulationSnapshot["cities"]) => {
      if (cityMesh) {
        scene.remove(cityMesh, roofMesh!);
        cityMesh.dispose();
        roofMesh!.dispose();
      }
      const n = Math.max(cities.length, 1);
      cityMesh = new THREE.InstancedMesh(buildingGeo, buildingMat, n);
      roofMesh = new THREE.InstancedMesh(roofGeo, roofMat, n);
      const m = new THREE.Matrix4();
      const col = new THREE.Color();
      // edificios más pequeños cuando hay muchas ciudades
      const size = Math.max(1.2, Math.min(3, 26 / Math.sqrt(cities.length || 1)));
      cities.forEach((c, i) => {
        const h = size * (1.2 + hash01(i, 7) * 2.6);
        m.compose(
          new THREE.Vector3(toWorld(c.x), 0, toWorld(c.y)),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash01(i, 8) * Math.PI),
          new THREE.Vector3(size, h, size)
        );
        cityMesh!.setMatrixAt(i, m);
        cityMesh!.setColorAt(i, col.setHex(DESTINATION_COLORS[i % DESTINATION_COLORS.length]));
        m.makeTranslation(toWorld(c.x), h + 0.4, toWorld(c.y));
        roofMesh!.setMatrixAt(i, m);
      });
      cityMesh.count = cities.length;
      roofMesh.count = cities.length;
      scene.add(cityMesh, roofMesh);
      citiesRef = cities;
    };

    // ── cintas de feromona sobre las calles (una geometría dinámica) ──
    const wallGeo = new THREE.BufferGeometry();
    const wallMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const walls = new THREE.Mesh(wallGeo, wallMat);
    scene.add(walls);
    let wallCapacity = 0;
    let wallPos = new Float32Array(0);
    let wallCol = new Float32Array(0);

    // rastro en el suelo (todas las aristas, incluso las débiles)
    const floorGeo = new THREE.BufferGeometry();
    const floorLines = new THREE.LineSegments(
      floorGeo,
      new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    scene.add(floorLines);
    let floorPos = new Float32Array(0);
    let floorCol = new Float32Array(0);

    // ── mejor ruta ──
    const tourGeo = new THREE.BufferGeometry();
    const tourLine = new THREE.LineLoop(tourGeo, new THREE.LineBasicMaterial({ color: 0x34d399 }));
    scene.add(tourLine);
    let tourTube: THREE.Mesh | null = null;
    const tubeMat = new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });

    // ── nido ──
    const nestMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 3.4, 1.6, 24),
      new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0xfb923c, emissiveIntensity: 0.35 })
    );
    nestMesh.position.y = 0.8;
    scene.add(nestMesh);

    // ── hormigas (instanced, orientadas según su dirección) ──
    const antGeo = new THREE.CapsuleGeometry(0.7, 2.2, 4, 8);
    antGeo.rotateZ(Math.PI / 2); // eje largo en X
    const antMesh = new THREE.InstancedMesh(
      antGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x802020, roughness: 0.4 }),
      MAX_ANTS
    );
    antMesh.count = 0;
    scene.add(antMesh);
    const antColor = new THREE.Color();
    const exploring = new THREE.Color(0xf87171);
    const following = new THREE.Color(0xfbbf24);

    // ── caminos de las hormigas en esta vuelta ──
    const pathGeo = new THREE.BufferGeometry();
    const pathLines = new THREE.LineSegments(
      pathGeo,
      new THREE.LineBasicMaterial({ color: 0xc4d7ff, transparent: true, opacity: 0.12, depthWrite: false })
    );
    scene.add(pathLines);
    let pathPos = new Float32Array(0);

    let lastVersion = -1;
    let lastTourKey = "";

    const syncSnapshot = (snap: SimulationSnapshot) => {
      if (snap.cities !== citiesRef) rebuildCities(snap.cities);

      // feromonas → quads verticales (6 vértices por arista)
      const edges = snap.pheromones;
      if (edges.length > wallCapacity) {
        wallCapacity = Math.ceil(edges.length * 1.5) + 16;
        wallPos = new Float32Array(wallCapacity * 18);
        wallCol = new Float32Array(wallCapacity * 18);
        wallGeo.setAttribute("position", new THREE.BufferAttribute(wallPos, 3));
        wallGeo.setAttribute("color", new THREE.BufferAttribute(wallCol, 3));
        floorPos = new Float32Array(wallCapacity * 6);
        floorCol = new Float32Array(wallCapacity * 6);
        floorGeo.setAttribute("position", new THREE.BufferAttribute(floorPos, 3));
        floorGeo.setAttribute("color", new THREE.BufferAttribute(floorCol, 3));
      }
      let p = 0;
      for (const e of edges) {
        const a = snap.cities[e.a];
        const b = snap.cities[e.b];
        if (!a || !b) continue;
        const ax = toWorld(a.x), az = toWorld(a.y);
        const bx = toWorld(b.x), bz = toWorld(b.y);
        const alpha = trailAlpha(e.intensity);
        if (alpha < 0.02) continue; // evaporado: ya no se ve
        // cinta luminosa sobre la calle: ancho y brillo según la feromona
        const half = 0.12 + alpha * 0.9;
        const dx = bx - ax, dz = bz - az;
        const len = Math.hypot(dx, dz) || 1;
        const ox = (-dz / len) * half, oz = (dx / len) * half;
        const k = 0.9 * alpha;
        const r = 1 * k, g = 0.62 * k, bl = 0.12 * k;
        const fi = 0.6 * alpha;
        floorPos.set([ax, 0.09, az, bx, 0.09, bz], p * 6);
        floorCol.set([fi, fi * 0.65, fi * 0.1, fi, fi * 0.65, fi * 0.1], p * 6);
        const y = RIBBON_Y;
        wallPos.set(
          [ax - ox, y, az - oz, bx - ox, y, bz - oz, bx + ox, y, bz + oz, ax - ox, y, az - oz, bx + ox, y, bz + oz, ax + ox, y, az + oz],
          p * 18
        );
        for (let v = 0; v < 6; v++) wallCol.set([r, g, bl], p * 18 + v * 3);
        p++;
      }
      if (wallCapacity > 0) {
        wallGeo.setDrawRange(0, p * 6);
        (wallGeo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
        (wallGeo.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
        wallGeo.computeBoundingSphere();
        floorGeo.setDrawRange(0, p * 2);
        (floorGeo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
        (floorGeo.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
        floorGeo.computeBoundingSphere();
      }

      // mejor ruta: solo se reconstruye cuando cambia
      const key = snap.bestTour.join(",");
      if (key !== lastTourKey) {
        lastTourKey = key;
        const pts = snap.bestTour.map((ci) => {
          const c = snap.cities[ci];
          return new THREE.Vector3(toWorld(c.x), TOUR_Y, toWorld(c.y));
        });
        tourGeo.setFromPoints(pts);
        if (tourTube) {
          scene.remove(tourTube);
          tourTube.geometry.dispose();
          tourTube = null;
        }
        if (pts.length > 2) {
          const path = new THREE.CurvePath<THREE.Vector3>();
          for (let i = 0; i < pts.length; i++) path.add(new THREE.LineCurve3(pts[i], pts[(i + 1) % pts.length]));
          tourTube = new THREE.Mesh(new THREE.TubeGeometry(path, pts.length * 2, 0.35, 6, false), tubeMat);
          scene.add(tourTube);
        }
      }
    };

    const syncAnts = (snap: SimulationSnapshot, now: number) => {
      const nestCity = snap.cities[snap.nest];
      nestMesh.visible = !!nestCity;
      if (nestCity) nestMesh.position.set(toWorld(nestCity.x), 0.8, toWorld(nestCity.y));

      const q = new THREE.Quaternion();
      const up = new THREE.Vector3(0, 1, 0);
      const count = Math.min(snap.ants.length, MAX_ANTS);
      for (let k = 0; k < count; k++) {
        const ant = snap.ants[k];
        q.setFromAxisAngle(up, -ant.angle);
        const bob = 1 + Math.abs(Math.sin(now / 90 + k)) * 0.25;
        m.compose(new THREE.Vector3(toWorld(ant.x), 0.9 * bob, toWorld(ant.y)), q, new THREE.Vector3(1, 1, 1));
        antMesh.setMatrixAt(k, m);
        antMesh.setColorAt(k, antColor.copy(exploring).lerp(following, ant.trail));
      }
      antMesh.count = count;
      antMesh.instanceMatrix.needsUpdate = true;
      if (antMesh.instanceColor) antMesh.instanceColor.needsUpdate = true;

      // caminos recorridos (segmentos)
      const show = optsRef.current.showAntPaths;
      pathLines.visible = show;
      if (show) {
        let segs = 0;
        for (const ant of snap.ants) segs += ant.path.length;
        if (pathPos.length < segs * 6) {
          pathPos = new Float32Array(Math.ceil(segs * 1.5) * 6 + 60);
          pathGeo.setAttribute("position", new THREE.BufferAttribute(pathPos, 3));
        }
        let o = 0;
        for (const ant of snap.ants) {
          for (let i = 0; i < ant.path.length; i++) {
            const a = snap.cities[ant.path[i]];
            const b = i + 1 < ant.path.length ? snap.cities[ant.path[i + 1]] : { x: ant.x, y: ant.y };
            pathPos.set([toWorld(a.x), 0.3, toWorld(a.y), toWorld(b.x), 0.3, toWorld(b.y)], o);
            o += 6;
          }
        }
        if (pathGeo.getAttribute("position")) {
          pathGeo.setDrawRange(0, o / 3);
          (pathGeo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
          pathGeo.computeBoundingSphere();
        }
      }
    };

    // ── clic en el suelo para añadir ciudad ──
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downAt = { x: 0, y: 0 };
    const onDown = (ev: PointerEvent) => {
      downAt = { x: ev.clientX, y: ev.clientY };
    };
    const onUp = (ev: PointerEvent) => {
      // ignora arrastres (rotar cámara)
      if (Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y) > 5) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObject(ground)[0];
      if (!hit) return;
      const x = hit.point.x / WORLD + 0.5;
      const y = hit.point.z / WORLD + 0.5;
      if (x >= 0 && x <= 1 && y >= 0 && y <= 1) addRef.current({ x, y });
    };
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointerup", onUp);
    const stopAutoRotate = () => (controls.autoRotate = false);
    controls.addEventListener("start", stopAutoRotate);

    // ── tamaño ──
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

    // ── bucle ──
    const m = new THREE.Matrix4();
    let raf = 0;
    const tick = (now: number) => {
      const snap = snapRef.current;
      if (snap.version !== lastVersion || snap.cities !== citiesRef) {
        lastVersion = snap.version;
        syncSnapshot(snap);
      }
      syncAnts(snap, now);
      const showBest = optsRef.current.showBestTour;
      tourLine.visible = showBest;
      if (tourTube) tourTube.visible = showBest;
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.removeEventListener("start", stopAutoRotate);
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointerup", onUp);
      controls.dispose();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      });
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="h-full w-full cursor-crosshair"
      aria-label="Vista 3D de la colonia: arrastra para rotar, clic en el suelo para añadir una ciudad"
    />
  );
}

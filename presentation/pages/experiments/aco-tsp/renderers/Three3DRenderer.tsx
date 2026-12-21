"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { SimulationSnapshot } from "@/application/aco-tsp";
import type { TspRendererProps } from "./types";
import { ANT_COUNT, ANT_LAP_SECONDS, pointOnTour } from "./ant-path";

const WORLD = 100; // el cuadrado unitario se mapea a [-50, 50] en X/Z
const WALL_HEIGHT = 9; // altura máxima de las "cortinas" de feromona
const WALL_THRESHOLD = 0.2; // por debajo solo se dibuja la línea en el suelo
const TOUR_Y = 0.6;

const toWorld = (v: number) => (v - 0.5) * WORLD;

/**
 * Renderer 3D con three.js. Las feromonas se dibujan como cortinas
 * verticales cuya altura es proporcional a su intensidad; la mejor ruta
 * brilla sobre el suelo y las hormigas la recorren.
 */
export function Three3DRenderer({ snapshot, onAddCity, animateAnts }: TspRendererProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const snapRef = useRef(snapshot);
  const antsRef = useRef(animateAnts);
  const addRef = useRef(onAddCity);

  useEffect(() => {
    snapRef.current = snapshot;
    antsRef.current = animateAnts;
    addRef.current = onAddCity;
  }, [snapshot, animateAnts, onAddCity]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    // ── escena básica ──
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x0a0a0b, 120, 260);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
    camera.position.set(0, 85, 95);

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

    // suelo + rejilla
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD * 1.15, WORLD * 1.15),
      new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);
    const grid = new THREE.GridHelper(WORLD * 1.1, 22, 0x2a2a30, 0x1b1b20);
    grid.position.y = 0.02;
    scene.add(grid);

    // ── ciudades (instanced) ──
    const cityGeo = new THREE.SphereGeometry(1.1, 16, 12);
    const cityMat = new THREE.MeshStandardMaterial({ color: 0xfafaf9, emissive: 0x9bb8ff, emissiveIntensity: 0.35 });
    const beamGeo = new THREE.CylinderGeometry(0.08, 0.08, 1, 6);
    beamGeo.translate(0, 0.5, 0);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0x9bb8ff, transparent: true, opacity: 0.35 });
    let cityMesh: THREE.InstancedMesh | null = null;
    let beamMesh: THREE.InstancedMesh | null = null;
    let citiesRef: SimulationSnapshot["cities"] | null = null;

    const rebuildCities = (cities: SimulationSnapshot["cities"]) => {
      if (cityMesh) {
        scene.remove(cityMesh, beamMesh!);
        cityMesh.dispose();
        beamMesh!.dispose();
      }
      const n = Math.max(cities.length, 1);
      cityMesh = new THREE.InstancedMesh(cityGeo, cityMat, n);
      beamMesh = new THREE.InstancedMesh(beamGeo, beamMat, n);
      const m = new THREE.Matrix4();
      cities.forEach((c, i) => {
        m.makeTranslation(toWorld(c.x), 1.1, toWorld(c.y));
        cityMesh!.setMatrixAt(i, m);
        m.makeScale(1, 6, 1).setPosition(toWorld(c.x), 0, toWorld(c.y));
        beamMesh!.setMatrixAt(i, m);
      });
      cityMesh.count = cities.length;
      beamMesh.count = cities.length;
      scene.add(cityMesh, beamMesh);
      citiesRef = cities;
    };

    // ── cortinas de feromona (una geometría dinámica) ──
    const wallGeo = new THREE.BufferGeometry();
    const wallMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      side: THREE.DoubleSide,
      opacity: 0.32,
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
    const tubeMat = new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });

    // ── hormigas ──
    const antMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.7, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xf87171, emissive: 0xf87171, emissiveIntensity: 0.6 }),
      ANT_COUNT
    );
    scene.add(antMesh);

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
        const h = e.intensity < WALL_THRESHOLD ? 0.05 : 0.2 + Math.pow(e.intensity, 2) * WALL_HEIGHT;
        // color ámbar que se aclara con la intensidad
        const r = 0.9 + 0.1 * e.intensity, g = 0.45 + 0.35 * e.intensity, bl = 0.05 + 0.1 * e.intensity;
        const rTop = r * 0.35, gTop = g * 0.35, bTop = bl * 0.35;
        const fi = 0.04 + 0.7 * Math.pow(e.intensity, 1.5);
        floorPos.set([ax, 0.08, az, bx, 0.08, bz], p * 6);
        floorCol.set([fi, fi * 0.65, fi * 0.1, fi, fi * 0.65, fi * 0.1], p * 6);
        const verts = [ax, 0.05, az, bx, 0.05, bz, bx, h, bz, ax, 0.05, az, bx, h, bz, ax, h, az];
        const tops = [0, 0, 1, 0, 1, 1];
        for (let v = 0; v < 6; v++) {
          wallPos[p * 18 + v * 3] = verts[v * 3];
          wallPos[p * 18 + v * 3 + 1] = verts[v * 3 + 1];
          wallPos[p * 18 + v * 3 + 2] = verts[v * 3 + 2];
          const top = tops[v];
          wallCol[p * 18 + v * 3] = top ? rTop : r;
          wallCol[p * 18 + v * 3 + 1] = top ? gTop : g;
          wallCol[p * 18 + v * 3 + 2] = top ? bTop : bl;
        }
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
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const snap = snapRef.current;
      if (snap.version !== lastVersion || snap.cities !== citiesRef) {
        lastVersion = snap.version;
        syncSnapshot(snap);
      }
      const showAnts = antsRef.current && snap.bestTour.length > 1;
      antMesh.visible = showAnts;
      if (showAnts) {
        const t = (now - start) / 1000 / ANT_LAP_SECONDS;
        for (let k = 0; k < ANT_COUNT; k++) {
          const pt = pointOnTour(snap.cities, snap.bestTour, t + k / ANT_COUNT);
          if (!pt) continue;
          m.makeTranslation(toWorld(pt.x), TOUR_Y + 0.5 + Math.abs(Math.sin(now / 120 + k)) * 0.3, toWorld(pt.y));
          antMesh.setMatrixAt(k, m);
        }
        antMesh.instanceMatrix.needsUpdate = true;
      }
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

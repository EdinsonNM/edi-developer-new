import * as THREE from "three";

/**
 * Escenografía 3D de "ciudad simulada": textura de ventanas, edificios
 * destino y un skyline de relleno alrededor del distrito. Solo vista.
 */

/** Hash determinista 0..1 para variar alturas/colores sin aleatoriedad. */
export function hash01(i: number, salt = 0): number {
  let h = (i * 374761393 + salt * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Textura de fachada con ventanas encendidas al azar. */
export function createWindowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, c.width, c.height);
  for (let y = 4; y < c.height - 4; y += 8) {
    for (let x = 4; x < c.width - 4; x += 8) {
      const r = Math.random();
      if (r < 0.45) continue;
      ctx.fillStyle = r > 0.9 ? "#9bb8ff" : r > 0.7 ? "#ffd9a0" : "#5a4a30";
      ctx.fillRect(x, y, 4, 5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Skyline de relleno fuera del área de juego (no estorba a las hormigas). */
export function createSkyline(world: number, windows: THREE.Texture): THREE.InstancedMesh {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x17171c,
    roughness: 0.8,
    emissive: 0xffffff,
    emissiveMap: windows,
    emissiveIntensity: 0.55,
  });
  const half = world / 2;
  const inner = half + 8;
  const outer = half + 55;
  const step = 6.5;
  const items: THREE.Matrix4[] = [];
  let i = 0;
  for (let x = -outer; x <= outer; x += step) {
    for (let z = -outer; z <= outer; z += step) {
      i++;
      if (Math.abs(x) < inner && Math.abs(z) < inner) continue; // distrito central libre
      if (hash01(i, 1) < 0.18) continue; // huecos = plazas
      const w = 3 + hash01(i, 2) * 2.5;
      const d = 3 + hash01(i, 3) * 2.5;
      const dist = Math.max(Math.abs(x), Math.abs(z)) - inner;
      const h = 4 + hash01(i, 4) * 26 * Math.max(0.35, 1 - dist / 70);
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(x + (hash01(i, 5) - 0.5) * 1.5, 0, z + (hash01(i, 6) - 0.5) * 1.5),
        new THREE.Quaternion(),
        new THREE.Vector3(w, h, d)
      );
      items.push(m);
    }
  }
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  items.forEach((m, k) => mesh.setMatrixAt(k, m));
  return mesh;
}

/** Tonos de fachada para los edificios destino. */
export const DESTINATION_COLORS = [0x3b4252, 0x4c566a, 0x2e3440, 0x5e5468, 0x3f4a5c, 0x52504a];

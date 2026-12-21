import * as THREE from "three";

/** Utilidades de escenografía de la ciudad simulada (solo vista). */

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

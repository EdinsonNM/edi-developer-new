import { hash01 } from "./city-scenery";

/**
 * Fondo 2D de "mapa de ciudad": manzanas, avenidas, parques y un río.
 * Se genera de forma determinista y se cachea por tamaño (solo vista).
 */
export function renderCityMap(width: number, height: number, dpr: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.round(width * dpr);
  c.height = Math.round(height * dpr);
  const ctx = c.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // asfalto
  ctx.fillStyle = "#16171b";
  ctx.fillRect(0, 0, width, height);

  const block = Math.max(34, Math.min(width, height) / 14);
  const street = block * 0.2;
  const cols = Math.ceil(width / block) + 1;
  const rows = Math.ceil(height / block) + 1;

  // manzanas con edificios
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const id = i * 131 + j;
      const x = i * block + street / 2;
      const y = j * block + street / 2;
      const s = block - street;
      const r = hash01(id, 11);
      if (r < 0.08) {
        // parque
        ctx.fillStyle = "#1c2a20";
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = "#24382a";
        for (let k = 0; k < 5; k++) {
          ctx.beginPath();
          ctx.arc(x + hash01(id, 20 + k) * s, y + hash01(id, 30 + k) * s, s * 0.09, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }
      ctx.fillStyle = "#1f2026";
      ctx.fillRect(x, y, s, s);
      // lotes dentro de la manzana
      const split = 2 + Math.floor(hash01(id, 12) * 2);
      const lot = s / split;
      for (let a = 0; a < split; a++) {
        for (let b = 0; b < split; b++) {
          const shade = 34 + Math.floor(hash01(id * 7 + a * 3 + b, 13) * 14);
          ctx.fillStyle = `rgb(${shade}, ${shade + 1}, ${shade + 6})`;
          ctx.fillRect(x + a * lot + 1.5, y + b * lot + 1.5, lot - 3, lot - 3);
        }
      }
    }
  }

  // avenidas principales
  ctx.strokeStyle = "#2b2d34";
  ctx.lineWidth = street * 1.6;
  for (let i = 0; i < cols; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i * block, 0);
    ctx.lineTo(i * block, height);
    ctx.stroke();
  }
  for (let j = 0; j < rows; j += 4) {
    ctx.beginPath();
    ctx.moveTo(0, j * block);
    ctx.lineTo(width, j * block);
    ctx.stroke();
  }
  // líneas de carril
  ctx.strokeStyle = "rgba(250, 204, 21, 0.18)";
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 8]);
  for (let i = 0; i < cols; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i * block, 0);
    ctx.lineTo(i * block, height);
    ctx.stroke();
  }
  for (let j = 0; j < rows; j += 4) {
    ctx.beginPath();
    ctx.moveTo(0, j * block);
    ctx.lineTo(width, j * block);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // río
  ctx.strokeStyle = "#16273a";
  ctx.lineWidth = block * 0.7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-20, height * 0.82);
  ctx.bezierCurveTo(width * 0.3, height * 0.7, width * 0.55, height * 1.02, width + 20, height * 0.88);
  ctx.stroke();
  ctx.strokeStyle = "#1b3150";
  ctx.lineWidth = block * 0.45;
  ctx.stroke();

  return c;
}

import { Batch } from './batch.js';
import { createRandom } from './random.js';

// World units, y pointing down; the ground baseline is y = 0.
export const level = {
  width: 6400,
  start: { x: 200, y: 0 },
  terrain: [
    [-1200, -40], [-300, -20], [150, 0], [500, 8], [800, -12], [1100, 0],
    [1600, 0], [2400, 0], [2700, -6], [3000, -14], [3300, 0], [3700, 6],
    [4100, 0], [4800, 0], [5300, 0], [5700, -10], [6400, -24], [7600, -40],
  ],
};

export const GROUND_SHADE = 0.02;
export const GROUND_FOG = 0.05;

export function groundAt(terrain, x) {
  if (x <= terrain[0][0]) return terrain[0][1];
  for (let i = 1; i < terrain.length; i++) {
    const [x1, y1] = terrain[i];
    if (x <= x1) {
      const [x0, y0] = terrain[i - 1];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
    }
  }
  return terrain[terrain.length - 1][1];
}

export function buildLevel(gl, data) {
  const rnd = createRandom(42);
  const b = new Batch(gl, 65536).style(GROUND_SHADE, GROUND_FOG);
  const { terrain } = data;
  for (let i = 1; i < terrain.length; i++) {
    const [x0, y0] = terrain[i - 1];
    const [x1, y1] = terrain[i];
    b.quad(x0, y0, x1, y1, x1, 3000, x0, 3000);
  }
  // Grass and pebbles along the surface.
  const first = terrain[0][0];
  const last = terrain[terrain.length - 1][0];
  for (let x = first; x < last; x += rnd.range(2, 6)) {
    const y = groundAt(terrain, x);
    const h = rnd() < 0.08 ? rnd.range(14, 26) : rnd.range(3, 11);
    b.tri(x - 1.6, y + 2, x + 1.6, y + 2, x + rnd.range(-0.6, 0.6) * h, y - h);
    if (rnd() < 0.03) b.ellipse(x, y + 1, rnd.range(4, 12), rnd.range(2, 5), 10);
  }
  b.upload(gl.STATIC_DRAW);
  return b;
}

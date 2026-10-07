import { Batch } from './batch.js';
import { createRandom } from './random.js';

// World units, y pointing down; the ground baseline is y = 0.
export const level = {
  width: 6400,
  start: { x: 200, y: 0 },
  terrain: [
    [-1200, -40], [-300, -20], [150, 0], [500, 8], [800, -12], [1100, 0],
    [1600, 0], [2400, 0], [2500, 0], [2508, 170], [2852, 170], [2860, 0], [3000, -14], [3300, 0], [3700, 6],
    [4100, 0], [4200, 0], [4206, 420], [4514, 420], [4520, 0], [4800, 0], [5300, 0], [5700, -10], [6400, -24], [7600, -40],
  ],
  // Rocks, ledges and overhangs: axis-aligned rectangles (x, y = top-left).
  solids: [
    { x: 880, y: -110, w: 170, h: 160 },
    { x: 1900, y: -190, w: 500, h: 240 },
    { x: 2578, y: -4, w: 58, h: 180 },
    { x: 2718, y: -4, w: 58, h: 180 },
    // Low passage: the boy has to crawl under it.
    { x: 3990, y: -900, w: 120, h: 856 },
    // Low tunnel: too low to jump over the trap inside.
    { x: 5000, y: -1100, w: 350, h: 1028 },
  ],
  waters: [
    { x1: 2500, x2: 2860, y: 20 },
  ],
  spiders: [
    { x1: 3250, x2: 3950 },
  ],
  ropes: [
    { x: 4360, y: -470, length: 400, swing: 0.45 },
  ],
  spikes: [
    { x1: 4206, x2: 4514, y: 420 },
  ],
  boxes: [
    { x: 1640, size: 64 },
    { x: 4800, size: 64 },
  ],
  traps: [
    { x: 1320 },
    { x: 5170 },
  ],
  // Respawn positions, activated when the boy walks past them.
  checkpoints: [1150, 1560, 2450, 3050, 4130, 4600],
  // Past the trigger the boy walks on his own to the girl.
  ending: { trigger: 5700, stop: 5880, girl: 5960 },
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
  for (const s of data.solids) {
    rock(b, rnd, s);
    if (s.y + s.h < groundAt(terrain, s.x + s.w / 2) - 10) roots(b, rnd, s);
  }
  b.upload(gl.STATIC_DRAW);
  return b;
}

// Short roots hanging under an overhang.
function roots(b, rnd, s) {
  const bottom = s.y + s.h;
  for (let x = s.x + 6; x < s.x + s.w - 6; x += rnd.range(6, 18)) {
    b.taper(x, bottom - 1, x + rnd.range(-3, 3), bottom + rnd.range(3, 9), 2.4, 0.6);
  }
}

// Rectangle with a rough outline that never exceeds its collision box.
function rock(b, rnd, s) {
  b.rect(s.x, s.y, s.w, s.h);
  for (let y = s.y + 8; y < s.y + s.h - 4; y += rnd.range(10, 26)) {
    const d = rnd.range(3, 9);
    b.tri(s.x, y, s.x, y + d * 2, s.x + d, y + d);
    b.tri(s.x + s.w, y, s.x + s.w, y + d * 2, s.x + s.w - d, y + d);
  }
  for (let x = s.x + 2; x < s.x + s.w - 2; x += rnd.range(3, 7)) {
    const h = rnd.range(2, 9);
    b.tri(x - 1.4, s.y + 1, x + 1.4, s.y + 1, x + rnd.range(-3, 3), s.y - h);
  }
}

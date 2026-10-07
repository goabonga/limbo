import { Batch } from './batch.js';
import { createRandom } from './random.js';

// Distant forest layers, from the farthest to the nearest.
const LAYERS = [
  { parallax: 0.2, zoom: 0.5, fog: 0.88, gap: [30, 90], width: [8, 22], ground: 60 },
  { parallax: 0.42, zoom: 0.68, fog: 0.72, gap: [60, 170], width: [14, 32], ground: 60 },
  { parallax: 0.68, zoom: 0.85, fog: 0.5, gap: [120, 340], width: [22, 48], ground: 70 },
];
const FOREGROUND = { parallax: 1.35, zoom: 1.15, ground: 120 };
const TREE_TOP = -1800;

function tree(b, rnd, x, groundY, w) {
  const lean = rnd.range(-0.05, 0.05);
  const topX = x + lean * (groundY - TREE_TOP);
  b.taper(x, groundY + 40, topX, TREE_TOP, w, w * 0.55);
  // Flared roots.
  b.tri(x - w * 1.4, groundY + 6, x - w * 0.3, groundY - w * 1.2, x, groundY + 6);
  b.tri(x + w * 1.4, groundY + 6, x + w * 0.3, groundY - w * 1.2, x, groundY + 6);
  const branches = Math.floor(rnd.range(1, 5));
  for (let i = 0; i < branches; i++) {
    const t = rnd.range(0.12, 0.6);
    const by = groundY + (TREE_TOP - groundY) * t;
    const bx = x + (topX - x) * t;
    const side = rnd() < 0.5 ? -1 : 1;
    const angle = side * rnd.range(0.5, 1.4);
    const len = rnd.range(40, 170) * (w / 25);
    const ex = bx + Math.sin(angle) * len;
    const ey = by - Math.cos(angle) * len * rnd.range(0.2, 0.9);
    b.taper(bx, by, ex, ey, w * 0.3, 1.2);
    if (rnd() < 0.6) {
      const mx = (bx + ex) / 2;
      const my = (by + ey) / 2;
      b.taper(mx, my, mx + side * len * 0.3, my - len * rnd.range(0.1, 0.5), w * 0.12, 0.8);
    }
  }
}

function hills(b, rnd, from, to, groundY, amplitude) {
  let prevX = from;
  let prevY = groundY;
  for (let x = from + 60; x <= to; x += 60) {
    const y = groundY + Math.sin(x * 0.004) * amplitude + rnd.range(-4, 4);
    b.quad(prevX, prevY, x, y, x, groundY + 1500, prevX, groundY + 1500);
    prevX = x;
    prevY = y;
  }
}

function grassClump(b, rnd, x, groundY, height) {
  const blades = Math.floor(rnd.range(6, 14));
  for (let i = 0; i < blades; i++) {
    const bx = x + rnd.range(-30, 30);
    const h = height * rnd.range(0.4, 1);
    const tip = bx + rnd.range(-0.5, 0.5) * h;
    b.tri(bx - 3, groundY + 40, bx + 3, groundY + 40, tip, groundY - h);
  }
}

export function buildBackground(gl, levelWidth) {
  const rnd = createRandom(7);
  const layers = LAYERS.map((layer) => {
    const b = new Batch(gl, 32768).style(0, layer.fog);
    const from = -2500;
    const to = levelWidth * layer.parallax + 2500;
    hills(b, rnd, from, to, layer.ground, 18);
    for (let x = from; x < to; x += rnd.range(...layer.gap)) {
      tree(b, rnd, x, layer.ground + rnd.range(-6, 10), rnd.range(...layer.width));
    }
    if (layer.parallax > 0.5) {
      for (let x = from; x < to; x += rnd.range(150, 600)) {
        b.line(x, TREE_TOP, x + rnd.range(-10, 10), rnd.range(-500, -150), 1.5);
      }
    }
    b.upload(gl.STATIC_DRAW);
    return { batch: b, parallax: layer.parallax, zoom: layer.zoom };
  });

  const fg = new Batch(gl, 16384).style(0, 0);
  for (let x = -2000; x < levelWidth * FOREGROUND.parallax + 2000; x += rnd.range(250, 700)) {
    grassClump(fg, rnd, x, FOREGROUND.ground, rnd.range(50, 130));
  }
  fg.upload(gl.STATIC_DRAW);
  const foreground = { batch: fg, parallax: FOREGROUND.parallax, zoom: FOREGROUND.zoom };

  return { layers, foreground };
}

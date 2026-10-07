const GRAVITY = 2000;
const BLOOD = [0.42, 0.015, 0.02];

const rand = (a, b) => a + (b - a) * Math.random();

// Body parts and red blood thrown around when the boy dies.
export class Gibs {
  constructor() {
    this.pieces = [];
  }

  clear() {
    this.pieces.length = 0;
  }

  burst(player, force) {
    const { x, y, facing } = player;
    const part = (kind, ox, oy, w, h, extra = {}) => {
      this.pieces.push({
        kind, w, h,
        x: x + ox * facing, y: y + oy,
        vx: rand(-1, 1) * 140 * force + player.vx * 0.3,
        vy: -rand(0.3, 1) * 380 * force,
        a: 0, va: rand(-12, 12) * force,
        age: 0, rest: false,
        ...extra,
      });
    };
    part('head', 1.5, -46, 11, 11, { vy: -rand(0.7, 1.1) * 520 * force, facing });
    part('rect', 0, -28, 9, 18);
    for (let i = 0; i < 2; i++) part('rect', 0, -10, 4, 18);
    for (let i = 0; i < 2; i++) part('rect', 0, -30, 3.2, 16);
    // Pool spreading under where the boy stood.
    this.pieces.push({ kind: 'pool', x, y, w: 14 + 26 * force, h: 0, age: 0, rest: true, a: 0 });
    for (let i = 0; i < 40 * force + 6; i++) {
      part('drop', rand(-6, 6), rand(-48, -20), rand(0.8, 2.2), 0, {
        vx: rand(-1, 1) * 260 * force,
        vy: -rand(0.2, 1) * 520 * force,
      });
    }
  }

  floorAt(world, x, y) {
    let floor = world.ground(x);
    for (const s of world.colliders()) {
      if (x >= s.x && x <= s.x + s.w && y <= s.y + 6) floor = Math.min(floor, s.y);
    }
    return floor;
  }

  update(dt, world) {
    for (const p of this.pieces) {
      p.age += dt;
      if (p.rest) continue;
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.a += p.va * dt;
      const r = p.kind === 'drop' ? p.w : Math.min(p.w, p.h) / 2;
      const floor = this.floorAt(world, p.x, p.y);
      if (p.y + r < floor) continue;
      p.y = floor - r;
      if (p.kind === 'drop' || Math.abs(p.vy) < 90) {
        p.rest = true;
        if (p.kind !== 'drop') p.a = Math.round(p.a / Math.PI) * Math.PI + Math.PI / 2;
        continue;
      }
      p.vy *= -0.3;
      p.vx *= 0.6;
      p.va *= 0.5;
    }
  }

  draw(b) {
    for (const p of this.pieces) {
      b.push().translate(p.x, p.y).rotate(p.a);
      b.style(0.01, 0.02);
      if (p.kind === 'pool') {
        const spread = 1 - Math.exp(-p.age * 1.5);
        b.color(...BLOOD, 0.04);
        b.ellipse(0, 0.5, p.w * spread, 2.2 * spread + 0.3, 16);
      } else if (p.kind === 'drop') {
        b.color(...BLOOD, 0.04);
        if (p.rest) b.ellipse(0, p.w * 0.6, p.w * 1.8, p.w * 0.5, 8);
        else b.circle(0, 0, p.w, 8);
      } else if (p.kind === 'head') {
        b.circle(0, 0, p.w, 20);
        b.push().scale(p.facing, 1);
        b.tri(-4.5, -10.5, -10, -1, -18.5, -17);
        b.circle(-19, -17.5, 2.4, 8);
        b.pop();
        const glow = Math.max(0, 1 - p.age / 1.2);
        if (glow > 0) {
          b.scale(p.facing, 1).style(1, 0, glow);
          b.circle(3.5, -1, 1.9, 10);
          b.circle(7.7, -1, 1.7, 10);
        }
      } else {
        b.rect(-p.w / 2, -p.h / 2, p.w, p.h);
        // Torn end.
        b.color(...BLOOD, 0.04);
        b.ellipse(0, -p.h / 2, p.w * 0.55, 1.6, 8);
      }
      b.pop();
    }
  }
}

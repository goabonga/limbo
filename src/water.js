const DROWN_DEPTH = 34;
const DEPTH = 600;

// Dark still water: the boy cannot swim and drowns once under the surface.
export class Water {
  constructor({ x1, x2, y }) {
    this.x1 = x1;
    this.x2 = x2;
    this.y = y;
    this.time = 0;
    this.splashes = [];
    this.prevY = null;
  }

  contains(x) {
    return x > this.x1 && x < this.x2;
  }

  surface(x) {
    return this.y + Math.sin(x * 0.05 + this.time * 1.7) * 1.2 + Math.sin(x * 0.013 - this.time) * 1.5;
  }

  update(dt, player) {
    this.time += dt;
    for (const s of this.splashes) s.age += dt;
    this.splashes = this.splashes.filter((s) => s.age < 1.4);
    if (!this.contains(player.x)) {
      this.prevY = null;
      return;
    }
    if (this.prevY !== null && this.prevY <= this.y && player.y > this.y) {
      this.splashes.push({ x: player.x, age: 0, strength: Math.min(1, Math.abs(player.vy) / 800 + 0.3) });
    }
    this.prevY = player.y;
    if (player.alive && player.y > this.y + DROWN_DEPTH) player.die('drown');
  }

  draw(b) {
    const step = 8;
    for (let x = this.x1; x < this.x2; x += step) {
      const x2 = Math.min(this.x2, x + step);
      b.style(0.0, 0.3, 0.88);
      b.quad(x, this.surface(x), x2, this.surface(x2), x2, this.y + DEPTH, x, this.y + DEPTH);
      // Reflection of the fog fading below the surface.
      b.style(0.5, 0.3, 0.18);
      b.quad(x, this.surface(x), x2, this.surface(x2), x2, this.y + 14, x, this.y + 14);
      b.style(0.8, 0.2, 0.45);
      b.line(x, this.surface(x), x2, this.surface(x2), 1.6);
    }
    for (const s of this.splashes) {
      const r = 6 + s.age * 60;
      const a = (1 - s.age / 1.4) * 0.5 * s.strength;
      b.style(0.7, 0.2, a);
      for (const side of [-1, 1]) {
        const x = s.x + side * r;
        if (this.contains(x)) b.ellipse(x, this.surface(x), 7, 1.2, 8);
      }
      if (s.age < 0.4) {
        b.style(0.02, 0.05, 1 - s.age / 0.4);
        for (let i = -2; i <= 2; i++) {
          const t = s.age;
          const h = (220 * t - 900 * t * t) * s.strength * (1 - Math.abs(i) * 0.25);
          if (h > 0) b.circle(s.x + i * 8 * (1 + t * 3), this.y - h, 2, 6);
        }
      }
    }
  }
}

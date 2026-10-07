const GRAVITY = 2000;
const STEP = 6;

// Wooden crate the boy can push, pull and climb on.
export class Box {
  constructor({ x, size }, world) {
    this.spawn = { x, size };
    this.w = this.h = size;
    this.reset(world);
  }

  reset(world) {
    this.x = this.spawn.x;
    this.y = this.groundUnder(world, this.x) - this.h;
    this.vy = 0;
  }

  groundUnder(world, x) {
    return Math.min(world.ground(x + 2), world.ground(x + this.w / 2), world.ground(x + this.w - 2));
  }

  overlaps(s, x = this.x, y = this.y) {
    return x < s.x + s.w && x + this.w > s.x && y < s.y + s.h && y + this.h > s.y + 0.01;
  }

  // Moves horizontally as far as possible and returns the distance covered.
  moveX(dx, world) {
    if (!dx) return 0;
    const sign = Math.sign(dx);
    let nx = this.x + dx;
    const lead = sign > 0 ? nx + this.w : nx;
    if (world.ground(lead) < this.y + this.h - STEP) return 0;
    for (const s of world.colliders()) {
      if (s === this || !this.overlaps(s, nx, this.y)) continue;
      nx = sign > 0 ? Math.min(nx, s.x - this.w) : Math.max(nx, s.x + s.w);
    }
    const moved = nx - this.x;
    this.x = nx;
    return moved;
  }

  update(dt, world) {
    this.vy = Math.min(this.vy + GRAVITY * dt, 1500);
    const prevBottom = this.y + this.h;
    this.y += this.vy * dt;
    for (const s of world.colliders()) {
      if (s === this || !this.overlaps(s)) continue;
      if (prevBottom <= s.y + 1) {
        this.y = s.y - this.h;
        this.vy = 0;
      }
    }
    const g = this.groundUnder(world, this.x);
    if (this.y + this.h >= g) {
      this.y = g - this.h;
      this.vy = 0;
    }
  }

  draw(b) {
    const { x, y, w, h } = this;
    b.style(0.02, 0.03);
    b.rect(x, y, w, h);
    // Faint plank seams, barely lighter than the silhouette.
    b.style(0.09, 0.03);
    const inset = 5;
    b.line(x + inset, y + inset, x + w - inset, y + h - inset, 1.2);
    b.line(x + inset, y + h * 0.5, x + w - inset, y + h * 0.5, 1);
    b.line(x + inset, y + inset, x + w - inset, y + inset, 1);
    b.line(x + inset, y + h - inset, x + w - inset, y + h - inset, 1);
  }
}

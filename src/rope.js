const GRAVITY = 2000;
const PUMP = 1.0;
const MAX_ANGLE = 1.15;

// Rope hanging from a branch, swinging like a pendulum.
export class Rope {
  constructor({ x, y, length, swing }) {
    this.x = x;
    this.y = y;
    this.length = length;
    this.swing = swing;
    this.reset();
  }

  reset() {
    this.angle = this.swing;
    this.omega = 0;
    this.holder = null;
    this.pump = 0;
  }

  point(d) {
    return [this.x + Math.sin(this.angle) * d, this.y + Math.cos(this.angle) * d];
  }

  // Closest distance along the rope to (x, y), and how far that point is.
  nearest(x, y) {
    const dx = Math.sin(this.angle);
    const dy = Math.cos(this.angle);
    const d = Math.min(this.length, Math.max(0, (x - this.x) * dx + (y - this.y) * dy));
    return { d, dist: Math.hypot(this.x + dx * d - x, this.y + dy * d - y) };
  }

  update(dt) {
    const radius = this.holder ? this.holder.ropeD : this.length * 0.7;
    let alpha = (-GRAVITY / radius) * Math.sin(this.angle);
    // Pumping only adds energy when pushing in the direction of the swing.
    if (this.holder && this.pump && Math.sign(this.pump) === Math.sign(this.omega || this.pump)) {
      alpha += this.pump * PUMP;
    }
    this.omega += alpha * dt;
    this.angle += this.omega * dt;
    if (Math.abs(this.angle) > MAX_ANGLE) {
      this.angle = Math.sign(this.angle) * MAX_ANGLE;
      this.omega = 0;
    }
  }

  draw(b) {
    const [ex, ey] = this.point(this.length);
    b.style(0.01, 0.03);
    b.taper(this.x - 260, this.y - 30, this.x + 220, this.y + 10, 26, 14);
    b.line(this.x, this.y, ex, ey, 2.4);
    b.circle(ex, ey, 2.6, 8);
  }
}

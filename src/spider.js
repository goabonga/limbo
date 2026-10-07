const HIDDEN_Y = -700;
const AIM_Y = -210;
const HIP_Y = -640;
const TIMES = { hidden: 0.9, aim: 0.75, stab: 0.09, stuck: 0.45, lift: 0.45 };
const NEXT = { hidden: 'aim', aim: 'stab', stab: 'stuck', stuck: 'lift', lift: 'hidden' };

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

// A giant spider hidden above the canopy stabs a leg where the boy is
// heading; only a boy who keeps moving survives the crossing.
export class Spider {
  constructor({ x1, x2 }) {
    this.x1 = x1;
    this.x2 = x2;
    this.reset();
  }

  reset() {
    this.state = 'hidden';
    this.t = 0;
    this.tipX = this.x1;
    this.tipY = HIDDEN_Y;
    this.fromX = this.x1;
    this.targetX = this.x1;
    this.time = 0;
  }

  update(dt, world, player) {
    this.time += dt;
    const active = player.alive && player.x > this.x1 - 120 && player.x < this.x2;
    if (this.state === 'hidden' && !active) {
      this.t = 0;
      return;
    }
    this.t += dt;
    if (this.t >= TIMES[this.state]) {
      this.t = 0;
      this.state = NEXT[this.state];
      if (this.state === 'aim') {
        this.fromX = player.x + 300;
        this.targetX = Math.min(this.x2, Math.max(this.x1, player.x + player.vx * 0.25));
      }
    }
    const p = this.t / TIMES[this.state];
    const ground = world.ground(this.targetX) + 6;
    switch (this.state) {
      case 'hidden':
        this.tipY = HIDDEN_Y;
        break;
      case 'aim':
        this.tipX = lerp(this.fromX, this.targetX, smooth(Math.min(1, p * 1.6)));
        this.tipY = lerp(HIDDEN_Y, AIM_Y, smooth(Math.min(1, p * 1.6))) + Math.sin(this.time * 40) * 2;
        break;
      case 'stab':
        this.tipX = this.targetX;
        this.tipY = lerp(AIM_Y, ground, p * p);
        break;
      case 'stuck':
        this.tipY = ground;
        break;
      case 'lift':
        this.tipY = lerp(ground, HIDDEN_Y, smooth(p));
        break;
    }
    if (this.state === 'stab' || (this.state === 'stuck' && this.t < 0.03)) {
      const hit = Math.abs(player.x - this.tipX) < 16 && this.tipY > player.y - 56;
      if (hit) player.die('spider');
    }
  }

  draw(b) {
    if (this.tipY <= HIDDEN_Y + 1) return;
    const tx = this.tipX;
    const ty = this.tipY;
    const hx = tx + 380;
    const hy = HIP_Y;
    // Knee pushed outward to suggest a jointed leg.
    const mx = (tx + hx) / 2;
    const my = (ty + hy) / 2;
    const len = Math.hypot(hx - tx, hy - ty);
    const kx = mx + ((hy - ty) / len) * 140;
    const ky = my - ((hx - tx) / len) * 140;
    b.style(0.0, 0.02);
    b.taper(hx, hy, kx, ky, 22, 14);
    b.circle(kx, ky, 8, 12);
    b.taper(kx, ky, tx, ty, 13, 1.5);
    for (let i = 1; i < 9; i++) {
      const s = i / 9;
      const x = lerp(kx, tx, s);
      const y = lerp(ky, ty, s);
      b.tri(x, y, x + 3, y + 2, x + 11 - s * 6, y - 7 + s * 3);
    }
  }
}

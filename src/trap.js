const R = 13;
const POINTS = 9;
const CLOSE_TIME = 0.07;

const lerp = (a, b, t) => a + (b - a) * t;

// Jaw outline from hinge to tip, lying open (t = 0) or standing closed (t = 1).
function jawPoint(side, i, t) {
  const s = i / (POINTS - 1);
  const openX = side * 2 * R * 0.95 * s;
  const openY = -R * 0.55 * Math.sin(Math.PI * s);
  const a = Math.PI / 2 + Math.PI * s;
  const closedX = -side * R * Math.cos(a);
  const closedY = -R + R * Math.sin(a);
  return [lerp(openX, closedX, t), lerp(openY, closedY, t)];
}

// Bear trap lying on the ground: snaps on whatever steps into it.
export class BearTrap {
  constructor({ x }, world) {
    this.x = x;
    this.y = world.ground(x);
    this.closed = false;
    this.anim = 0;
  }

  get box() {
    return { x: this.x - 14, y: this.y - 8, w: 28, h: 10 };
  }

  update(dt, world, player) {
    if (this.closed) {
      this.anim = Math.min(1, this.anim + dt / CLOSE_TIME);
      return;
    }
    const zone = this.box;
    const crate = world.boxes.some((b) => b.x < zone.x + zone.w && b.x + b.w > zone.x && b.y + b.h > zone.y);
    const boy = player.alive && player.onGround && Math.abs(player.x - this.x) < 14 && Math.abs(player.y - this.y) < 6;
    if (crate || boy) {
      this.closed = true;
      if (boy) player.die('trap');
    }
  }

  draw(b) {
    b.push().translate(this.x, this.y);
    b.style(0.02, 0.03);
    b.rect(-6, -3, 12, 4);
    b.line(-R * 2.1, -0.5, R * 2.1, -0.5, 1.4);
    const t = this.anim;
    for (const side of [-1, 1]) {
      let prev = jawPoint(side, 0, t);
      for (let i = 1; i < POINTS; i++) {
        const cur = jawPoint(side, i, t);
        b.limb(prev[0], prev[1], cur[0], cur[1], 2.6);
        // Teeth point up when open and toward the ring center when closed.
        const dx = lerp(0, -cur[0], t);
        const dy = lerp(-1, -R - cur[1], t);
        const len = Math.hypot(dx, dy) || 1;
        const tx = (dx / len) * 5;
        const ty = (dy / len) * 5;
        const nx = (-ty / 5) * 1.6;
        const ny = (tx / 5) * 1.6;
        if (i < POINTS - 1) b.tri(cur[0] + nx, cur[1] + ny, cur[0] - nx, cur[1] - ny, cur[0] + tx, cur[1] + ty);
        prev = cur;
      }
    }
    b.pop();
  }
}

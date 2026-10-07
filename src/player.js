export const PLAYER_WIDTH = 20;
export const PLAYER_HEIGHT = 56;

const W = PLAYER_WIDTH;
const H = PLAYER_HEIGHT;
const CROUCH_H = 38;
const CRAWL = 75;
const RUN = 190;
const PUSH = 95;
const PULL = 80;
const ACCEL_GROUND = 1500;
const ACCEL_AIR = 700;
const GRAVITY = 2000;
const JUMP = 560;
const MAX_FALL = 1500;
const STEP = 10;
const SNAP = 12;
const COYOTE = 0.08;
const JUMP_BUFFER = 0.12;
const CLIMB_TIME = 0.55;
const FALL_KILL = 1150;
const HAND = 50;
const ROPE_REACH = 16;
const ROPE_RELEASE_JUMP = 380;
const WAKE_TIME = 1.1;
const EYES_OPEN_AT = 2.2;

const approach = (v, target, delta) => (v < target ? Math.min(v + delta, target) : Math.max(v - delta, target));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));

export class Player {
  constructor(x, y) {
    this.reset(x, y);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.onGround = true;
    this.state = 'normal';
    this.airTime = 0;
    this.jumpBuffer = 0;
    this.stride = 0;
    this.time = 0;
    this.climb = null;
    if (this.rope) this.rope.holder = null;
    this.grab = null;
    this.pushing = false;
    this.crouching = false;
    this.cause = null;
    this.deadTime = 0;
    this.rope = null;
    this.ropeD = 0;
    this.ropeCooldown = 0;
  }

  // Collision height: lower while crouching.
  get h() {
    return this.crouching ? CROUCH_H : H;
  }

  get alive() {
    return this.state !== 'dead';
  }

  // Lying in the grass, as the game opens.
  sleep() {
    this.state = 'asleep';
    this.time = 0;
    this.wakeT = 0;
  }

  wake() {
    this.state = 'wake';
    this.wakeT = 0;
  }

  die(cause) {
    if (!this.alive) return;
    this.state = 'dead';
    this.cause = cause;
  }

  overlaps(s, x = this.x, y = this.y) {
    return x - W / 2 < s.x + s.w && x + W / 2 > s.x && y - this.h < s.y + s.h && y > s.y + 0.01;
  }

  update(dt, input, world) {
    this.time += dt;
    if (!this.alive) {
      this.deadTime += dt;
      if (this.cause === 'drown') this.y += 24 * dt;
      return;
    }
    if (this.state === 'asleep') return;
    if (this.state === 'wake') {
      this.wakeT += dt;
      if (this.wakeT >= WAKE_TIME) this.state = 'normal';
      return;
    }
    if (this.state === 'climb') {
      this.updateClimb(dt);
      return;
    }
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    this.ropeCooldown = Math.max(0, this.ropeCooldown - dt);
    if (this.state === 'rope') {
      this.updateRope(dir, input);
      return;
    }
    let box = this.onGround ? this.boxInFront(world) : null;
    this.grab = input.action && box ? box : null;
    if (dir && !this.grab && dir !== this.facing) {
      this.facing = dir;
      box = this.onGround ? this.boxInFront(world) : null;
    }
    this.pushing = !!box && dir === this.facing;
    if (input.down && this.onGround && !this.grab) this.crouching = true;
    else if (this.crouching && this.roomToStand(world)) this.crouching = false;
    let speed = RUN;
    if (this.crouching) speed = CRAWL;
    else if (this.pushing) speed = PUSH;
    else if (this.grab && dir) speed = PULL;
    this.vx = approach(this.vx, dir * speed, (this.onGround ? ACCEL_GROUND : ACCEL_AIR) * dt);

    this.jumpBuffer = input.jumpPressed ? JUMP_BUFFER : Math.max(0, this.jumpBuffer - dt);
    this.airTime = this.onGround ? 0 : this.airTime + dt;
    if (this.jumpBuffer > 0 && this.airTime < COYOTE && !this.crouching) {
      this.vy = -JUMP;
      this.onGround = false;
      this.airTime = COYOTE;
      this.jumpBuffer = 0;
    }
    this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL);

    const dx = this.vx * dt;
    if (this.pushing) {
      box.moveX(dx, world);
      this.moveX(dx, world);
    } else if (this.grab && dx * this.facing < 0) {
      const before = this.x;
      this.moveX(dx, world);
      this.grab.moveX(this.x - before, world);
    } else {
      this.moveX(dx, world);
    }
    if (this.moveY(this.vy * dt, world) > FALL_KILL) {
      this.die('fall');
      return;
    }
    if (!this.onGround) this.tryLedge(world);
    if (!this.onGround && this.state === 'normal') this.tryRope(world);
    if (this.onGround) this.stride += Math.abs(this.vx) * dt;
  }

  moveX(dx, world) {
    if (!dx) return;
    const sign = Math.sign(dx);
    let nx = this.x + dx;
    if (world.ground(nx + (sign * W) / 2) < this.y - STEP) {
      this.vx = 0;
      return;
    }
    for (const s of world.colliders()) {
      if (!this.overlaps(s, nx, this.y)) continue;
      if (this.onGround && s.y >= this.y - STEP) {
        this.y = s.y;
        continue;
      }
      nx = sign > 0 ? s.x - W / 2 : s.x + s.w + W / 2;
      this.vx = 0;
    }
    this.x = nx;
  }

  // Returns the downward speed at the moment of landing, or 0.
  moveY(dy, world) {
    const wasOnGround = this.onGround;
    const prevY = this.y;
    this.y += dy;
    this.onGround = false;
    let landed = false;
    for (const s of world.colliders()) {
      if (!this.overlaps(s)) continue;
      if (dy >= 0 && prevY <= s.y + 1) {
        this.y = s.y;
        landed = true;
      } else if (dy < 0 && prevY - this.h >= s.y + s.h - 1) {
        this.y = s.y + s.h + this.h;
        this.vy = 0;
      }
    }
    const g = world.ground(this.x);
    if (this.y >= g || (wasOnGround && !landed && this.vy >= 0 && this.y > g - SNAP)) {
      this.y = g;
      landed = true;
    }
    if (!landed) return 0;
    const impact = this.vy;
    this.vy = 0;
    this.onGround = true;
    return impact;
  }

  roomToStand(world) {
    return !world.colliders().some((s) => {
      return this.x - W / 2 < s.x + s.w && this.x + W / 2 > s.x && this.y - H < s.y + s.h && this.y > s.y + 0.01;
    });
  }

  // Crate touching the boy's front at body height, if any.
  boxInFront(world) {
    const front = this.x + (this.facing * W) / 2;
    return world.boxes.find((b) => {
      const edge = this.facing > 0 ? b.x : b.x + b.w;
      return Math.abs(front - edge) < 2.5 && b.y < this.y - 4 && b.y + b.h > this.y - this.h;
    }) ?? null;
  }

  // Grabs the top corner of a rectangle in front of the hands and climbs it.
  tryLedge(world) {
    if (this.vy < -300) return;
    const f = this.facing;
    const front = this.x + (f * W) / 2;
    const hand = this.y - H - 4;
    const colliders = world.colliders();
    for (const s of colliders) {
      const cx = f > 0 ? s.x : s.x + s.w;
      if (Math.abs(front - cx) > 9) continue;
      if (s.y < hand - 14 || s.y > hand + 22) continue;
      const tx = cx + f * (W / 2 + 4);
      if (colliders.some((o) => o !== s && this.overlaps(o, tx, s.y - 0.5))) continue;
      this.state = 'climb';
      this.climb = { t: 0, x0: cx - (f * W) / 2, y0: s.y + H + 2, x1: tx, y1: s.y };
      this.x = this.climb.x0;
      this.y = this.climb.y0;
      this.vx = 0;
      this.vy = 0;
      return;
    }
  }

  tryRope(world) {
    if (this.ropeCooldown > 0) return;
    for (const rope of world.ropes) {
      const { d, dist } = rope.nearest(this.x, this.y - HAND);
      if (dist > ROPE_REACH || d < 60 || rope.holder) continue;
      this.state = 'rope';
      this.rope = rope;
      this.ropeD = Math.min(d, rope.length - 6);
      rope.holder = this;
      // Momentum carries over to the rope.
      rope.omega += (this.vx * Math.cos(rope.angle)) / this.ropeD;
      this.vx = 0;
      this.vy = 0;
      this.followRope();
      return;
    }
  }

  followRope() {
    const [x, y] = this.rope.point(this.ropeD);
    this.x = x;
    this.y = y + HAND;
  }

  updateRope(dir, input) {
    const rope = this.rope;
    if (dir) this.facing = dir;
    rope.pump = dir;
    if (input.jumpPressed) {
      const speed = rope.omega * this.ropeD;
      this.vx = Math.cos(rope.angle) * speed;
      this.vy = -Math.sin(rope.angle) * speed - ROPE_RELEASE_JUMP;
      rope.holder = null;
      rope.pump = 0;
      this.rope = null;
      this.state = 'normal';
      this.onGround = false;
      this.airTime = 1;
      this.ropeCooldown = 0.35;
      return;
    }
    this.followRope();
  }

  updateClimb(dt) {
    const c = this.climb;
    c.t += dt;
    const p = clamp01(c.t / CLIMB_TIME);
    this.y = lerp(c.y0, c.y1, smooth(clamp01((p - 0.15) / 0.6)));
    this.x = lerp(c.x0, c.x1, smooth(clamp01((p - 0.55) / 0.45)));
    if (p >= 1) {
      this.state = 'normal';
      this.onGround = true;
    }
  }

  pose() {
    const k = Math.min(1, Math.abs(this.vx) / RUN);
    const p = {
      lean: 0, bob: 0, hip: -19,
      legs: [[0.08, 0.1], [-0.08, 0.1]],
      arms: [[0.08, 0.25], [-0.08, 0.25]],
    };
    if (this.state === 'climb') {
      const t = clamp01(this.climb.t / CLIMB_TIME);
      p.arms = [[2.9 - t * 1.6, 0.2 + t], [2.7 - t * 1.6, 0.3 + t]];
      p.legs = [[0.2 + t * 0.9, 0.3 + t * 1.2], [-0.1, 0.2 + t * 0.4]];
      p.lean = 0.25 * t;
    } else if (this.crouching) {
      const phi = this.stride / 6;
      const s = Math.sin(phi) * k;
      p.hip = -11;
      p.lean = 1.0;
      p.legs = [[1.25 + s * 0.35, 2.3 - s * 0.2], [1.0 - s * 0.35, 2.1 + s * 0.2]];
      p.arms = [[0.5 - s * 0.5, -0.3], [0.3 + s * 0.5, -0.3]];
    } else if (this.pushing || this.grab) {
      const phi = this.stride / 7;
      const s = Math.sin(phi) * k * 2;
      const pulling = !this.pushing && Math.abs(this.vx) > 1;
      p.lean = pulling ? -0.2 : 0.35;
      p.legs = pulling
        ? [[0.35 + s * 0.4, 0.3], [0.1 - s * 0.4, 0.3]]
        : [[-0.3 + s * 0.5, 0.5], [-0.5 - s * 0.5, 0.3]];
      p.arms = [[1.35, 0.15], [1.25, 0.2]];
    } else if (this.state === 'rope') {
      const swing = Math.sin(this.time * 3) * 0.15;
      p.arms = [[2.95, 0.05], [3.1, 0.05]];
      p.legs = [[0.35 + swing, 0.6], [-0.1 - swing, 0.3]];
    } else if (!this.alive) {
      p.legs = [[0.3, 0.5], [-0.2, 0.3]];
      p.arms = [[2.6, 0.2], [2.3, 0.3]];
    } else if (!this.onGround) {
      const rising = this.vy < 0;
      p.legs = rising ? [[0.7, 1.3], [-0.25, 0.5]] : [[0.35, 0.6], [-0.1, 0.3]];
      p.arms = rising ? [[-0.7, 0.4], [1.2, 0.5]] : [[2.4, 0.3], [2.0, 0.4]];
      p.lean = 0.08;
    } else if (k > 0.05) {
      const phi = this.stride / 9;
      const s = Math.sin(phi);
      p.legs = [
        [s * 0.75 * k, k * (0.25 + 0.75 * (0.5 + 0.5 * Math.cos(phi)))],
        [-s * 0.75 * k, k * (0.25 + 0.75 * (0.5 - 0.5 * Math.cos(phi)))],
      ];
      p.arms = [[-s * 0.7 * k, 0.6], [s * 0.7 * k, 0.6]];
      p.lean = 0.12 * k;
      p.bob = -Math.abs(Math.cos(phi)) * 1.6 * k;
    } else {
      p.bob = Math.sin(this.time * 2.2) * 0.4;
    }
    return p;
  }

  draw(b) {
    const p = this.pose();
    b.push();
    if (this.state === 'rope') {
      // Hang along the rope, pivoting around the hands.
      b.translate(this.x, this.y - HAND).rotate(-this.rope.angle).translate(0, HAND);
    } else {
      let lying = 0;
      if (this.state === 'asleep') lying = 1;
      else if (this.state === 'wake') lying = 1 - smooth(clamp01(this.wakeT / WAKE_TIME));
      b.translate(this.x, this.y - 6 * lying).rotate((-Math.PI / 2) * lying);
    }
    b.scale(this.facing, 1);
    b.style(0.01, 0.02);
    const hip = [0, p.hip + p.bob];
    for (const [thigh, knee] of p.legs) {
      const kx = hip[0] + Math.sin(thigh) * 10;
      const ky = hip[1] + Math.cos(thigh) * 10;
      const shin = thigh - knee;
      b.limb(hip[0], hip[1], kx, ky, 4.2);
      b.limb(kx, ky, kx + Math.sin(shin) * 10.5, ky + Math.cos(shin) * 10.5, 3.8);
    }
    b.push().translate(hip[0], hip[1]).rotate(p.lean);
    b.taper(0, 1, 0, -17, 7.5, 9.5);
    for (const [upper, elbow] of p.arms) {
      const ex = Math.sin(upper) * 8.5;
      const ey = -14 + Math.cos(upper) * 8.5;
      const fore = upper + elbow;
      b.limb(0, -14, ex, ey, 3.4);
      b.limb(ex, ey, ex + Math.sin(fore) * 8.5, ey + Math.cos(fore) * 8.5, 3);
    }
    b.circle(1.5, -27, 11, 22);
    // Pointed hood with a tassel, and a scarf trailing in the wind.
    b.tri(-3, -37.5, -8.5, -28, -17, -44);
    b.circle(-17.5, -44.5, 2.4, 8);
    const flutter = 0.35 + Math.min(1, Math.abs(this.vx) / RUN) * 0.65;
    let sx = -2;
    let sy = -16;
    for (let i = 1; i <= 5; i++) {
      const nx = -2 - i * 4.2 * flutter;
      const ny = -16 + i * (1.6 - flutter) + Math.sin(this.time * 9 - i * 0.9) * 1.4 * flutter;
      b.taper(sx, sy, nx, ny, 4.2 - i * 0.5, 3.8 - i * 0.55);
      sx = nx;
      sy = ny;
    }
    let open = this.time % 4.3 < 0.12 ? 0 : 1;
    if (this.state === 'asleep') open = clamp01((this.time - EYES_OPEN_AT) / 0.4);
    const glow = this.alive ? Math.min(1, open * 3) : Math.max(0, 1 - this.deadTime / 1.2);
    b.style(1, 0, glow);
    b.ellipse(5, -28, 1.7, lerp(0.3, 1.7, open), 10);
    b.ellipse(9.2, -28, 1.5, lerp(0.3, 1.6, open), 10);
    b.pop();
    b.pop();
  }
}

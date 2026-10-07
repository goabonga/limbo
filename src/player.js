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
const TURN_TIME = 0.2;
const LAND_TIME = 0.28;
const LOOK_AROUND_AFTER = 4;
const SIT_AFTER = 10;
const POSE_BLEND = 22;

const approach = (v, target, delta) => (v < target ? Math.min(v + delta, target) : Math.max(v - delta, target));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));

// Blends two poses of identical shape (numbers and nested arrays).
function blend(from, to, t) {
  if (typeof to === 'number') return lerp(from, to, t);
  if (Array.isArray(to)) return to.map((v, i) => blend(from[i], v, t));
  const out = {};
  for (const key in to) out[key] = blend(from[key], to[key], t);
  return out;
}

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
    this.turnT = 0;
    this.landT = 0;
    this.landStrength = 0;
    this.idleT = 0;
    this.anim = null;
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
    this.simulate(dt, input, world);
    this.animate(dt);
  }

  // Eases the drawn pose toward the target pose so transitions stay fluid.
  animate(dt) {
    this.turnT = Math.max(0, this.turnT - dt);
    this.landT = Math.max(0, this.landT - dt);
    const target = this.pose();
    this.anim = this.anim ? blend(this.anim, target, 1 - Math.exp(-dt * POSE_BLEND)) : target;
  }

  simulate(dt, input, world) {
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
      if (this.onGround && Math.abs(this.vx) > 120) this.turnT = TURN_TIME;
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
    const impact = this.moveY(this.vy * dt, world);
    if (impact > FALL_KILL) {
      this.die('fall');
      return;
    }
    if (impact > 250) {
      this.landT = LAND_TIME;
      this.landStrength = Math.min(1, impact / 900);
    }
    const still = this.onGround && !dir && Math.abs(this.vx) < 5 && !this.crouching && !this.grab;
    this.idleT = still ? this.idleT + dt : 0;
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
    const t = this.time;
    const breath = Math.sin(t * 2.2);
    const p = {
      lean: 0, bob: breath * 0.5, hip: -19, tilt: 0, look: 0,
      legs: [[0.08, 0.1], [-0.08, 0.1]],
      arms: [[0.08 + breath * 0.03, 0.25], [-0.08 - breath * 0.03, 0.25]],
    };
    if (this.state === 'climb') {
      const c = clamp01(this.climb.t / CLIMB_TIME);
      const pull = smooth(clamp01((c - 0.15) / 0.6));
      const swing = Math.sin(t * 9) * 0.15 * (1 - pull);
      p.arms = [[3.0 - pull * 1.7, 0.1 + pull * 1.2], [2.85 - pull * 1.7, 0.15 + pull * 1.1]];
      p.legs = [[0.1 + swing + pull * 1.1, 0.2 + pull * 1.5], [-0.15 - swing, 0.2 + pull * 0.5]];
      p.lean = 0.35 * pull;
      p.tilt = -0.2 + pull * 0.25;
      p.look = -0.2 * (1 - pull);
    } else if (this.crouching) {
      const phi = this.stride / 6;
      const s = Math.sin(phi) * k;
      p.hip = -11 + Math.abs(Math.cos(phi)) * k;
      p.lean = 1.0;
      p.tilt = -0.45 + s * 0.05;
      p.legs = [[1.25 + s * 0.35, 2.3 - s * 0.2], [1.0 - s * 0.35, 2.1 + s * 0.2]];
      p.arms = [[0.5 - s * 0.5, -0.3], [0.3 + s * 0.5, -0.3]];
    } else if (this.pushing || this.grab) {
      const phi = this.stride / 7;
      const s = Math.sin(phi) * k * 2;
      const pulling = !this.pushing && Math.abs(this.vx) > 1;
      const effort = Math.sin(t * 23) * 0.03 * k;
      p.lean = pulling ? -0.25 : 0.4;
      p.hip = -18;
      p.tilt = (pulling ? 0.15 : -0.25) + effort;
      p.legs = pulling
        ? [[0.4 + s * 0.4, 0.35], [0.1 - s * 0.4, 0.3]]
        : [[-0.3 + s * 0.5, 0.55], [-0.55 - s * 0.5, 0.3]];
      p.arms = [[1.35 + effort, 0.15], [1.25 - effort, 0.2]];
    } else if (this.state === 'rope') {
      const sway = (this.rope?.omega ?? 0) * 0.5;
      const kick = Math.sin(t * 3) * 0.15;
      p.arms = [[2.95, 0.05], [3.1, 0.05]];
      p.legs = [[0.35 + kick - sway, 0.6], [-0.1 - kick - sway, 0.3]];
      p.tilt = -0.15;
      p.look = -0.3;
    } else if (!this.alive) {
      const drift = Math.sin(t * 1.3) * 0.2;
      p.legs = [[0.3 + drift, 0.5], [-0.2 - drift, 0.3]];
      p.arms = [[2.6 + drift, 0.2], [2.3 - drift, 0.3]];
      p.tilt = 0.3;
    } else if (!this.onGround) {
      if (this.vy < -150) {
        p.legs = [[0.8, 1.4], [-0.25, 0.5]];
        p.arms = [[-0.8, 0.5], [1.3, 0.6]];
        p.tilt = -0.15;
        p.look = 0.3;
      } else if (this.vy < 450) {
        p.legs = [[0.5, 0.9], [-0.15, 0.4]];
        p.arms = [[1.6, 0.3], [2.2, 0.3]];
      } else {
        // Long fall: arms and legs flail.
        const f = t * 16;
        p.legs = [[0.35 + Math.sin(f) * 0.3, 0.6], [-0.1 - Math.sin(f) * 0.3, 0.3]];
        p.arms = [[2.5 + Math.sin(f) * 0.5, 0.3], [2.1 + Math.sin(f + 2) * 0.5, 0.4]];
        p.tilt = 0.2;
        p.look = -0.4;
      }
      p.lean = 0.08;
    } else if (this.turnT > 0) {
      // Skidding to turn around.
      p.lean = -0.3;
      p.hip = -17;
      p.legs = [[0.55, 0.2], [0.2, 0.15]];
      p.arms = [[-0.7, 0.3], [0.7, 0.3]];
      p.tilt = 0.15;
    } else if (k > 0.05) {
      const phi = this.stride / 9;
      const s = Math.sin(phi);
      p.legs = [
        [s * 0.75 * k, k * (0.25 + 0.75 * (0.5 + 0.5 * Math.cos(phi)))],
        [-s * 0.75 * k, k * (0.25 + 0.75 * (0.5 - 0.5 * Math.cos(phi)))],
      ];
      p.arms = [[-s * 0.7 * k, 0.4 + 0.6 * k], [s * 0.7 * k, 0.4 + 0.6 * k]];
      p.lean = 0.12 * k;
      p.bob = -Math.abs(Math.cos(phi)) * 1.6 * k;
      p.tilt = -0.06 * k + Math.cos(phi * 2) * 0.03 * k;
    } else if (this.idleT > SIT_AFTER) {
      // Sits down, arms around the knees.
      const sit = smooth(clamp01((this.idleT - SIT_AFTER) / 0.6));
      p.hip = -19 + 11 * sit;
      p.legs = [[1.45 * sit, 1.25 * sit], [1.3 * sit, 1.05 * sit]];
      p.arms = [[0.4 + 0.7 * sit, 0.6], [0.3 + 0.7 * sit, 0.7]];
      p.lean = 0.15 * sit + breath * 0.02;
      p.tilt = 0.12 * sit;
    } else if (this.idleT > LOOK_AROUND_AFTER) {
      // Glances back and up now and then.
      const cycle = (this.idleT - LOOK_AROUND_AFTER) % 6;
      if (cycle < 1.6) {
        p.look = -1;
        p.tilt = -0.05;
      } else if (cycle > 3.5 && cycle < 4.6) {
        p.look = 0.4;
        p.tilt = -0.25;
      }
    }
    if (this.landT > 0 && this.onGround && !this.crouching) {
      const s = this.landStrength * Math.sin((this.landT / LAND_TIME) * Math.PI);
      p.hip += 7 * s;
      p.legs = p.legs.map(([thigh, knee]) => [thigh + 0.6 * s, knee + 1.2 * s]);
      p.arms = p.arms.map(([upper, elbow]) => [upper + 0.5 * s, elbow + 0.3 * s]);
      p.lean += 0.25 * s;
      p.tilt += 0.1 * s;
    }
    return p;
  }

  draw(b) {
    const p = this.anim ?? this.pose();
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
    // Scarf trailing in the wind, tied at the neck.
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
    // Head, pivoting on the neck, with a pointed hood and its tassel.
    b.push().translate(0, -17).rotate(p.tilt).translate(0, 17);
    b.circle(1.5, -27, 11, 22);
    b.tri(-3, -37.5, -8.5, -28, -17, -44);
    b.circle(-17.5, -44.5, 2.4, 8);
    let open = this.time % 4.3 < 0.12 ? 0 : 1;
    if (this.state === 'asleep') open = clamp01((this.time - EYES_OPEN_AT) / 0.4);
    const glow = this.alive ? Math.min(1, open * 3) : Math.max(0, 1 - this.deadTime / 1.2);
    const lx = p.look * 2.6;
    const ly = -Math.abs(p.look) * 0.6;
    b.style(1, 0, glow);
    b.ellipse(5 + lx, -28 + ly, 1.7, lerp(0.3, 1.7, open), 10);
    b.ellipse(9.2 + lx, -28 + ly, 1.5, lerp(0.3, 1.6, open), 10);
    b.pop();
    b.pop();
    b.pop();
  }
}

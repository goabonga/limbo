import { Batch } from './batch.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Gibs } from './gibs.js';
import { drawGirl } from './girl.js';
import { buildBackground } from './background.js';
import { buildLevel } from './level.js';

const CAMERA_OFFSET_Y = -130;
const LOOK_AHEAD = 70;
const DEATH_FADE_START = 1.4;
const DEATH_FADE_TIME = 0.7;
const FADE_IN_SPEED = 1.2;
const TITLE_MIN_TIME = 1.5;
const END_FADE_START = 2.5;
const END_FADE_TIME = 3;
const IDLE = { left: false, right: false, action: false, jumpPressed: false };

// Strength of the body breaking apart; drowned bodies stay whole.
const BURST = { trap: 1, spikes: 0.8, fall: 0.35, drown: 0 };

export class Game {
  constructor(renderer, data) {
    const { gl } = renderer;
    this.data = data;
    this.renderer = renderer;
    this.background = buildBackground(gl, data.width);
    this.ground = buildLevel(gl, data);
    this.dynamic = new Batch(gl, 8192);
    this.world = new World(data);
    this.player = new Player(data.start.x, data.start.y);
    this.gibs = new Gibs();
    this.camera = { x: data.start.x, y: data.start.y + CAMERA_OFFSET_Y };
    this.checkpoint = { x: data.start.x, snapshot: this.world.snapshot() };
    this.time = 0;
    this.deathTime = 0;
    this.fade = 1;
    this.endTime = 0;
    // title -> play -> ending -> done
    this.phase = 'title';
    this.player.sleep();
  }

  skipIntro() {
    this.phase = 'play';
    this.player.state = 'normal';
  }

  scriptedInput(input) {
    if (this.phase === 'title') {
      if (this.time > TITLE_MIN_TIME && input.anyPressed) {
        this.phase = 'play';
        this.player.wake();
      }
      return IDLE;
    }
    if (this.phase === 'play' && this.player.alive && this.player.x > this.data.ending.trigger) {
      this.phase = 'ending';
    }
    if (this.phase === 'ending' || this.phase === 'done') {
      return { ...IDLE, right: this.player.x < this.data.ending.stop };
    }
    return input;
  }

  update(dt, input) {
    this.time += dt;
    const p = this.player;
    input = this.scriptedInput(input);
    this.world.update(dt);
    p.update(dt, input, this.world);
    const minX = 40;
    const maxX = this.data.width - 40;
    if (p.x < minX || p.x > maxX) {
      p.x = Math.min(maxX, Math.max(minX, p.x));
      p.vx = 0;
    }
    this.world.updateHazards(dt, p);
    this.gibs.update(dt, this.world);

    if (this.phase === 'ending' || this.phase === 'done') {
      this.endTime += dt;
      this.fade = Math.min(1, Math.max(0, (this.endTime - END_FADE_START) / END_FADE_TIME));
      if (this.fade >= 1) this.phase = 'done';
    } else if (p.alive) {
      this.reachCheckpoint();
      this.fade = Math.max(0, this.fade - dt * FADE_IN_SPEED);
    } else {
      const force = BURST[p.cause] ?? 1;
      if (this.deathTime === 0 && force > 0) this.gibs.burst(p, force);
      this.deathTime += dt;
      this.fade = Math.min(1, Math.max(0, (this.deathTime - DEATH_FADE_START) / DEATH_FADE_TIME));
      if (this.deathTime > DEATH_FADE_START + DEATH_FADE_TIME + 0.3) this.respawn();
    }

    const cam = this.camera;
    cam.x += (p.x + p.facing * LOOK_AHEAD - cam.x) * (1 - Math.exp(-dt * 2.5));
    cam.y += (p.y + CAMERA_OFFSET_Y - cam.y) * (1 - Math.exp(-dt * 2));
  }

  reachCheckpoint() {
    const p = this.player;
    if (!p.onGround) return;
    for (const x of this.data.checkpoints) {
      if (x > this.checkpoint.x && p.x >= x) {
        this.checkpoint = { x, snapshot: this.world.snapshot() };
      }
    }
  }

  respawn() {
    const { x, snapshot } = this.checkpoint;
    this.world.restore(snapshot);
    this.player.reset(x, this.world.ground(x));
    this.gibs.clear();
    this.deathTime = 0;
    this.camera.x = x + LOOK_AHEAD;
    this.camera.y = this.player.y + CAMERA_OFFSET_Y;
  }

  render() {
    const { camera, background } = this;
    const b = this.dynamic.clear();
    this.world.draw(b);
    const { girl } = this.data.ending;
    drawGirl(b, girl, this.world.ground(girl), this.time);
    if (this.player.alive || BURST[this.player.cause] === 0) this.player.draw(b);
    this.gibs.draw(b);
    this.world.drawOverlay(b);
    b.upload();
    this.renderer.frame({
      time: this.time,
      fade: this.fade,
      background: (r) => {
        for (const layer of background.layers) {
          r.draw(layer.batch, camera.x, camera.y, layer.parallax, layer.zoom);
        }
      },
      scene: (r) => {
        r.draw(this.ground, camera.x, camera.y);
        r.draw(b, camera.x, camera.y);
        const fg = background.foreground;
        r.draw(fg.batch, camera.x, camera.y, fg.parallax, fg.zoom);
      },
    });
  }
}

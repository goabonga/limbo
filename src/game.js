import { Batch } from './batch.js';
import { World } from './world.js';
import { Player } from './player.js';
import { buildBackground } from './background.js';
import { buildLevel } from './level.js';

const CAMERA_OFFSET_Y = -130;
const LOOK_AHEAD = 70;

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
    this.camera = { x: data.start.x, y: data.start.y + CAMERA_OFFSET_Y };
    this.time = 0;
  }

  update(dt, input) {
    this.time += dt;
    const p = this.player;
    this.world.update(dt);
    p.update(dt, input, this.world);
    const minX = 40;
    const maxX = this.data.width - 40;
    if (p.x < minX || p.x > maxX) {
      p.x = Math.min(maxX, Math.max(minX, p.x));
      p.vx = 0;
    }
    const cam = this.camera;
    cam.x += (p.x + p.facing * LOOK_AHEAD - cam.x) * (1 - Math.exp(-dt * 2.5));
    cam.y += (p.y + CAMERA_OFFSET_Y - cam.y) * (1 - Math.exp(-dt * 2));
  }

  render() {
    const { camera, background } = this;
    const b = this.dynamic.clear();
    for (const box of this.world.boxes) box.draw(b);
    this.player.draw(b);
    b.upload();
    this.renderer.frame({
      time: this.time,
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

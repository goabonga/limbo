import { Renderer } from './renderer.js';
import { buildBackground } from './background.js';
import { level, buildLevel } from './level.js';

const renderer = new Renderer(document.getElementById('game'));
const { gl } = renderer;
const background = buildBackground(gl, level.width);
const ground = buildLevel(gl, level);

const camera = { x: level.start.x, y: level.start.y - 130 };

function frame(now) {
  const time = now / 1000;
  renderer.frame({
    time,
    background: (r) => {
      for (const layer of background.layers) {
        r.draw(layer.batch, camera.x, camera.y, layer.parallax, layer.zoom);
      }
    },
    scene: (r) => {
      r.draw(ground, camera.x, camera.y);
      const fg = background.foreground;
      r.draw(fg.batch, camera.x, camera.y, fg.parallax, fg.zoom);
    },
  });
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

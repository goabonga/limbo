import { Renderer } from './renderer.js';
import { Game } from './game.js';
import { input } from './input.js';
import { level } from './level.js';
import { Audio } from './audio.js';
import { Sounds } from './sounds.js';

const STEP = 1 / 120;

const game = new Game(new Renderer(document.getElementById('game')), level);
const audio = new Audio();
const sounds = new Sounds(audio);
// Browsers only allow audio after a user gesture.
for (const type of ['keydown', 'pointerdown']) addEventListener(type, () => audio.start());
// Test hook: ?x=<n> starts the player further in the level.
const startX = Number(new URLSearchParams(location.search).get('x'));
if (startX) {
  game.skipIntro();
  game.player.x = game.camera.x = startX;
}

let last = performance.now();
let acc = 0;

function frame(now) {
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  input.update();
  if (game.phase === 'done' && input.anyPressed) location.reload();
  while (acc >= STEP) {
    game.update(STEP, input);
    sounds.update(game);
    input.endFrame();
    acc -= STEP;
  }
  game.render();
  document.body.dataset.phase = game.phase;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

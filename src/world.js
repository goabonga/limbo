import { groundAt } from './level.js';

import { Box } from './box.js';
import { BearTrap } from './trap.js';
import { Water } from './water.js';
import { Spider } from './spider.js';
import { Rope } from './rope.js';
import { Spikes } from './spikes.js';

// Collision data (terrain heightfield, static rectangles, crates) and hazards.
export class World {
  constructor(data) {
    this.terrain = data.terrain;
    this.solids = data.solids;
    this.boxes = data.boxes.map((box) => new Box(box, this));
    this.traps = data.traps.map((trap) => new BearTrap(trap, this));
    this.waters = data.waters.map((water) => new Water(water));
    this.spiders = data.spiders.map((spider) => new Spider(spider));
    this.ropes = data.ropes.map((rope) => new Rope(rope));
    this.spikes = data.spikes.map((spikes) => new Spikes(spikes));
  }

  ground(x) {
    return groundAt(this.terrain, x);
  }

  colliders() {
    return this.solids.concat(this.boxes);
  }

  update(dt) {
    for (const box of this.boxes) box.update(dt, this);
    for (const rope of this.ropes) rope.update(dt);
  }

  // Hazards are checked after the player moved.
  updateHazards(dt, player) {
    for (const trap of this.traps) trap.update(dt, this, player);
    for (const water of this.waters) water.update(dt, player);
    for (const spider of this.spiders) spider.update(dt, this, player);
    for (const spikes of this.spikes) spikes.update(player);
  }

  // State restored when the boy respawns at a checkpoint.
  snapshot() {
    return {
      boxes: this.boxes.map(({ x, y }) => ({ x, y })),
      traps: this.traps.map(({ closed }) => closed),
    };
  }

  restore(snapshot) {
    this.boxes.forEach((box, i) => Object.assign(box, snapshot.boxes[i], { vy: 0 }));
    this.traps.forEach((trap, i) => {
      trap.closed = snapshot.traps[i];
      trap.anim = trap.closed ? 1 : 0;
    });
    for (const spider of this.spiders) spider.reset();
    for (const rope of this.ropes) rope.reset();
  }

  draw(b) {
    for (const spikes of this.spikes) spikes.draw(b);
    for (const rope of this.ropes) rope.draw(b);
    for (const trap of this.traps) trap.draw(b);
    for (const box of this.boxes) box.draw(b);
  }

  // Drawn over the boy so that he disappears under the surface.
  drawOverlay(b) {
    for (const water of this.waters) water.draw(b);
    for (const spider of this.spiders) spider.draw(b);
  }
}

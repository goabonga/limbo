import { groundAt } from './level.js';

import { Box } from './box.js';

// Collision data: a terrain heightfield, static rectangles and crates.
export class World {
  constructor(data) {
    this.terrain = data.terrain;
    this.solids = data.solids;
    this.boxes = data.boxes.map((box) => new Box(box, this));
  }

  ground(x) {
    return groundAt(this.terrain, x);
  }

  colliders() {
    return this.solids.concat(this.boxes);
  }

  update(dt) {
    for (const box of this.boxes) box.update(dt, this);
  }
}

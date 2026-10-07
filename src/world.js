import { groundAt } from './level.js';

// Static collision data: a terrain heightfield plus axis-aligned rectangles.
export class World {
  constructor(data) {
    this.terrain = data.terrain;
    this.solids = data.solids;
  }

  ground(x) {
    return groundAt(this.terrain, x);
  }

  colliders() {
    return this.solids;
  }
}

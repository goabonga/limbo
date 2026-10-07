const STEP_LENGTH = 30;

// Turns changes in the game state into sounds, so gameplay code stays silent.
export class Sounds {
  constructor(audio) {
    this.audio = audio;
    this.prev = null;
  }

  capture(game) {
    const p = game.player;
    const { world } = game;
    return {
      alive: p.alive,
      onGround: p.onGround,
      vy: p.vy,
      step: Math.floor(p.stride / STEP_LENGTH),
      traps: world.traps.filter((t) => t.closed).length,
      splashes: world.waters.reduce((n, w) => n + w.splashes.length, 0),
      spiders: world.spiders.map((s) => s.state),
    };
  }

  update(game) {
    const now = this.capture(game);
    const prev = this.prev;
    this.prev = now;
    if (!prev) return;
    const a = this.audio;
    if (now.alive && prev.alive) {
      if (now.onGround && now.step !== prev.step) a.step();
      if (prev.onGround && !now.onGround && now.vy < -300) a.jump();
      if (!prev.onGround && now.onGround) a.land(Math.min(1, prev.vy / 1000));
    }
    if (prev.alive && !now.alive && game.player.cause !== 'drown') a.death();
    if (now.traps > prev.traps) a.snap();
    if (now.splashes > prev.splashes) a.splash();
    now.spiders.forEach((state, i) => {
      if (state === prev.spiders[i]) return;
      if (state === 'aim') a.creak();
      if (state === 'stab') a.stab();
    });
  }
}

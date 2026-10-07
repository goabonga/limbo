// Row of sharp stakes at the bottom of a pit.
export class Spikes {
  constructor({ x1, x2, y }) {
    this.x1 = x1;
    this.x2 = x2;
    this.y = y;
  }

  update(player) {
    if (player.alive && player.x > this.x1 && player.x < this.x2 && player.y > this.y - 16) {
      player.die('spikes');
    }
  }

  draw(b) {
    b.style(0.01, 0.05);
    for (let x = this.x1 + 4, i = 0; x < this.x2 - 4; x += 9, i++) {
      const h = 18 + Math.abs(Math.sin(i * 12.9898)) * 12;
      const lean = Math.sin(i * 78.233) * 4;
      b.tri(x - 3, this.y + 2, x + 3, this.y + 2, x + lean, this.y - h);
    }
  }
}

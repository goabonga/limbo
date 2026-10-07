// Triangle batch for flat silhouettes. Each vertex carries its position and
// a style: color, fog (how much it fades into the fog) and alpha.
const STRIDE = 7;

export class Batch {
  constructor(gl, capacity = 4096) {
    this.gl = gl;
    this.data = new Float32Array(capacity * STRIDE);
    this.count = 0;
    this.rgb = [0, 0, 0];
    this.fog = 0;
    this.alpha = 1;
    this.m = [1, 0, 0, 1, 0, 0];
    this.stack = [];

    this.vao = gl.createVertexArray();
    this.vbo = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, STRIDE * 4, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, STRIDE * 4, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, STRIDE * 4, 20);
    gl.bindVertexArray(null);
  }

  clear() {
    this.count = 0;
    this.m = [1, 0, 0, 1, 0, 0];
    this.stack.length = 0;
    return this;
  }

  // Gray level.
  style(shade, fog = this.fog, alpha = 1) {
    return this.color(shade, shade, shade, fog, alpha);
  }

  color(r, g, b, fog = this.fog, alpha = 1) {
    this.rgb = [r, g, b];
    this.fog = fog;
    this.alpha = alpha;
    return this;
  }

  push() {
    this.stack.push(this.m.slice());
    return this;
  }

  pop() {
    this.m = this.stack.pop();
    return this;
  }

  translate(x, y) {
    const m = this.m;
    m[4] += m[0] * x + m[2] * y;
    m[5] += m[1] * x + m[3] * y;
    return this;
  }

  rotate(a) {
    const m = this.m;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const [a0, b0, c0, d0] = m;
    m[0] = a0 * c + c0 * s;
    m[1] = b0 * c + d0 * s;
    m[2] = c0 * c - a0 * s;
    m[3] = d0 * c - b0 * s;
    return this;
  }

  scale(sx, sy = sx) {
    const m = this.m;
    m[0] *= sx;
    m[1] *= sx;
    m[2] *= sy;
    m[3] *= sy;
    return this;
  }

  vertex(x, y) {
    if ((this.count + 1) * STRIDE > this.data.length) {
      const grown = new Float32Array(this.data.length * 2);
      grown.set(this.data);
      this.data = grown;
    }
    const m = this.m;
    const o = this.count * STRIDE;
    this.data[o] = m[0] * x + m[2] * y + m[4];
    this.data[o + 1] = m[1] * x + m[3] * y + m[5];
    this.data[o + 2] = this.rgb[0];
    this.data[o + 3] = this.rgb[1];
    this.data[o + 4] = this.rgb[2];
    this.data[o + 5] = this.fog;
    this.data[o + 6] = this.alpha;
    this.count++;
  }

  tri(ax, ay, bx, by, cx, cy) {
    this.vertex(ax, ay);
    this.vertex(bx, by);
    this.vertex(cx, cy);
  }

  quad(ax, ay, bx, by, cx, cy, dx, dy) {
    this.tri(ax, ay, bx, by, cx, cy);
    this.tri(ax, ay, cx, cy, dx, dy);
  }

  rect(x, y, w, h) {
    this.quad(x, y, x + w, y, x + w, y + h, x, y + h);
  }

  // Convex polygon from a flat [x0, y0, x1, y1, ...] list.
  poly(points) {
    for (let i = 2; i < points.length - 2; i += 2) {
      this.tri(points[0], points[1], points[i], points[i + 1], points[i + 2], points[i + 3]);
    }
  }

  ellipse(cx, cy, rx, ry, segments = 18) {
    let px = cx + rx;
    let py = cy;
    for (let i = 1; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const nx = cx + Math.cos(a) * rx;
      const ny = cy + Math.sin(a) * ry;
      this.tri(cx, cy, px, py, nx, ny);
      px = nx;
      py = ny;
    }
  }

  circle(cx, cy, r, segments = 18) {
    this.ellipse(cx, cy, r, r, segments);
  }

  // Segment whose width goes from w1 at (x1, y1) to w2 at (x2, y2).
  taper(x1, y1, x2, y2, w1, w2 = w1) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    this.quad(
      x1 + nx * w1 * 0.5, y1 + ny * w1 * 0.5,
      x2 + nx * w2 * 0.5, y2 + ny * w2 * 0.5,
      x2 - nx * w2 * 0.5, y2 - ny * w2 * 0.5,
      x1 - nx * w1 * 0.5, y1 - ny * w1 * 0.5,
    );
  }

  line(x1, y1, x2, y2, w) {
    this.taper(x1, y1, x2, y2, w, w);
  }

  // Thick line with rounded joints, used for limbs.
  limb(x1, y1, x2, y2, w) {
    this.line(x1, y1, x2, y2, w);
    this.circle(x2, y2, w * 0.5, 8);
  }

  upload(usage = this.gl.DYNAMIC_DRAW) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.count * STRIDE), usage);
    return this;
  }

  draw() {
    if (!this.count) return;
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.count);
    gl.bindVertexArray(null);
  }
}

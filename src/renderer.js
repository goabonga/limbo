import { createContext, createProgram, createTarget, createMsaaTarget, deleteTarget } from './gl.js';

// Height of the visible world, in world units, whatever the window size.
export const VIEW_HEIGHT = 520;

// Shared by the sky and the geometry so silhouettes dissolve into the same fog.
const FOG = `
vec3 fogColor(vec2 uv) {
  float g = mix(0.16, 0.74, smoothstep(0.0, 1.0, uv.y));
  vec2 d = (uv - vec2(0.58, 0.88)) * vec2(1.2, 1.0);
  g += 0.22 * exp(-dot(d, d) * 5.0);
  return vec3(g);
}`;

const FULLSCREEN_VS = `#version 300 es
out vec2 v_uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v_uv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const GEOMETRY_VS = `#version 300 es
layout(location = 0) in vec2 a_pos;
layout(location = 1) in vec3 a_color;
layout(location = 2) in vec2 a_style;
uniform vec4 u_view;
out vec3 v_color;
out vec2 v_style;
void main() {
  v_color = a_color;
  v_style = a_style;
  vec2 p = (a_pos - u_view.xy) * u_view.zw;
  gl_Position = vec4(p.x, -p.y, 0.0, 1.0);
}`;

const GEOMETRY_FS = `#version 300 es
precision highp float;
in vec3 v_color;
in vec2 v_style;
uniform vec2 u_res;
out vec4 o_color;
${FOG}
void main() {
  vec3 c = mix(v_color, fogColor(gl_FragCoord.xy / u_res), v_style.x);
  o_color = vec4(c, v_style.y);
}`;

const SKY_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform float u_time;
out vec4 o_color;
${FOG}
void main() {
  vec3 c = fogColor(v_uv);
  vec2 p = v_uv - vec2(0.3, 1.35);
  float a = atan(p.x, -p.y);
  float rays = (0.5 + 0.5 * sin(a * 21.0 + u_time * 0.06))
             * (0.5 + 0.5 * sin(a * 34.0 - u_time * 0.09 + 1.3));
  c += rays * 0.09 * smoothstep(0.2, 1.0, v_uv.y);
  o_color = vec4(c, 1.0);
}`;

const BLUR_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_tex;
uniform vec2 u_dir;
out vec4 o_color;
void main() {
  vec4 c = texture(u_tex, v_uv) * 0.2270270270;
  c += texture(u_tex, v_uv + u_dir * 1.3846153846) * 0.3162162162;
  c += texture(u_tex, v_uv - u_dir * 1.3846153846) * 0.3162162162;
  c += texture(u_tex, v_uv + u_dir * 3.2307692308) * 0.0702702703;
  c += texture(u_tex, v_uv - u_dir * 3.2307692308) * 0.0702702703;
  o_color = c;
}`;

const COPY_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_tex;
out vec4 o_color;
void main() { o_color = texture(u_tex, v_uv); }`;

// Old film look: vignette, grain, flicker, dust and scratches.
const POST_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_tex;
uniform vec2 u_res;
uniform float u_time;
uniform float u_fade;
out vec4 o_color;
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
void main() {
  vec3 c = texture(u_tex, v_uv).rgb;
  vec2 q = v_uv - 0.5;
  q.x *= u_res.x / u_res.y;
  float vig = smoothstep(1.0, 0.18, length(q * vec2(0.85, 1.2)));
  c *= mix(0.08, 1.0, vig);
  float frame = floor(u_time * 24.0);
  c += (hash(gl_FragCoord.xy + frame * 17.13) - 0.5) * 0.085;
  c *= 0.965 + 0.035 * hash(vec2(frame, 1.7));
  float speck = hash(floor(gl_FragCoord.xy / 3.0) + frame * 3.1);
  c -= step(0.99993, speck) * 0.5;
  if (hash(vec2(frame, 9.1)) > 0.92) {
    float x = hash(vec2(frame, 3.3));
    c *= 1.0 - 0.3 * smoothstep(0.0012, 0.0, abs(v_uv.x - x));
  }
  c = mix(c, vec3(0.0), u_fade);
  o_color = vec4(c, 1.0);
}`;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = (this.gl = createContext(canvas));
    this.geometry = createProgram(gl, GEOMETRY_VS, GEOMETRY_FS);
    this.sky = createProgram(gl, FULLSCREEN_VS, SKY_FS);
    this.blur = createProgram(gl, FULLSCREEN_VS, BLUR_FS);
    this.copy = createProgram(gl, FULLSCREEN_VS, COPY_FS);
    this.post = createProgram(gl, FULLSCREEN_VS, POST_FS);
    this.emptyVao = gl.createVertexArray();
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    const gl = this.gl;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.floor(innerWidth * dpr));
    const h = Math.max(1, Math.floor(innerHeight * dpr));
    this.canvas.width = w;
    this.canvas.height = h;
    this.width = w;
    this.height = h;
    this.aspect = w / h;
    for (const t of [this.msaa, this.scene, this.bgA, this.bgB]) deleteTarget(gl, t);
    this.msaa = createMsaaTarget(gl, w, h);
    this.scene = createTarget(gl, w, h);
    const bw = Math.max(1, w >> 1);
    const bh = Math.max(1, h >> 1);
    this.bgA = createTarget(gl, bw, bh);
    this.bgB = createTarget(gl, bw, bh);
  }

  bindTarget(target, width, height) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
    gl.viewport(0, 0, width, height);
    this.targetWidth = width;
    this.targetHeight = height;
  }

  fullscreen(prog, tex) {
    const gl = this.gl;
    gl.useProgram(prog.program);
    if (tex) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(prog.uniforms.u_tex, 0);
    }
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  // Draws a batch through a camera; parallax < 1 for distant layers.
  draw(batch, camX, camY, parallax = 1, zoom = 1) {
    const gl = this.gl;
    const { program, uniforms } = this.geometry;
    const halfH = VIEW_HEIGHT / 2;
    const halfW = halfH * this.aspect;
    gl.useProgram(program);
    gl.uniform4f(uniforms.u_view, camX * parallax, camY * parallax, zoom / halfW, zoom / halfH);
    gl.uniform2f(uniforms.u_res, this.targetWidth, this.targetHeight);
    batch.draw();
  }

  frame({ time, fade = 0, background, scene }) {
    const gl = this.gl;
    gl.disable(gl.DEPTH_TEST);

    // Distant layers, rendered at half resolution then blurred (depth of field).
    gl.disable(gl.BLEND);
    this.bindTarget(this.bgA, this.bgA.width, this.bgA.height);
    gl.useProgram(this.sky.program);
    gl.uniform1f(this.sky.uniforms.u_time, time);
    this.fullscreen(this.sky);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    background?.(this);
    gl.disable(gl.BLEND);
    for (const radius of [1, 2]) {
      gl.useProgram(this.blur.program);
      this.bindTarget(this.bgB, this.bgB.width, this.bgB.height);
      gl.uniform2f(this.blur.uniforms.u_dir, radius / this.bgA.width, 0);
      this.fullscreen(this.blur, this.bgA.tex);
      this.bindTarget(this.bgA, this.bgA.width, this.bgA.height);
      gl.uniform2f(this.blur.uniforms.u_dir, 0, radius / this.bgA.height);
      this.fullscreen(this.blur, this.bgB.tex);
    }

    // Playable layer, sharp and antialiased, over the blurred background.
    this.bindTarget(this.msaa, this.width, this.height);
    this.fullscreen(this.copy, this.bgA.tex);
    gl.enable(gl.BLEND);
    scene?.(this);
    gl.disable(gl.BLEND);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msaa.fb);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.scene.fb);
    gl.blitFramebuffer(0, 0, this.width, this.height, 0, 0, this.width, this.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);

    this.bindTarget(null, this.width, this.height);
    gl.useProgram(this.post.program);
    gl.uniform2f(this.post.uniforms.u_res, this.width, this.height);
    gl.uniform1f(this.post.uniforms.u_time, time);
    gl.uniform1f(this.post.uniforms.u_fade, fade);
    this.fullscreen(this.post, this.scene.tex);
  }
}

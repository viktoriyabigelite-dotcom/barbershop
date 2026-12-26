import { createProgram } from "./gl";

/**
 * Название, выращенное из волосков.
 * Корни случайно раскладываются по маске букв, каждый волосок рисуется изогнутой полоской.
 * Лезвие срезает волоски в точке пересечения, обрезки падают на пол, срезанное отрастает.
 */

const SEGMENTS = 5;
const STRIDE = 7; // x, y, угол, длина, толщина, оттенок, доля длины
const CLIPPINGS = 1800;
const STUBBLE = 0.07;

const VERTEX = `#version 300 es
layout(location=0) in vec2 a_strip;   // x: -1..1 поперёк, y: 0..1 вдоль
layout(location=1) in vec4 a_root;    // x, y, угол, длина
layout(location=2) in vec3 a_look;    // толщина, оттенок, доля длины
uniform vec2 u_size;
uniform float u_time;
uniform float u_sway;
uniform vec4 u_wind;                  // положение и скорость лезвия
out float v_along;
out float v_tone;
out float v_side;
void main() {
  float s = a_strip.y;
  float len = a_root.w * a_look.z;
  float phase = a_look.y * 40.0 + a_root.x * 0.011;
  float near = exp(-dot(a_root.xy - u_wind.xy, a_root.xy - u_wind.xy) / 16000.0);
  float bend = (sin(u_time * 1.1 + phase) * 0.12 + (a_look.y - 0.5) * 0.9) * u_sway;
  float angle = a_root.z + bend * s;
  vec2 dir = vec2(cos(angle), sin(angle));
  vec2 pos = a_root.xy + dir * len * s;
  pos += u_wind.zw * near * s * s * len * 0.02 * u_sway;
  pos += vec2(-dir.y, dir.x) * a_strip.x * a_look.x * (1.0 - s * 0.75);
  gl_Position = vec4(pos.x / u_size.x * 2.0 - 1.0, 1.0 - pos.y / u_size.y * 2.0, 0.0, 1.0);
  v_along = s * a_look.z;
  v_tone = a_look.y;
  v_side = a_strip.x;
}`;

const FRAGMENT = `#version 300 es
precision mediump float;
in float v_along;
in float v_tone;
in float v_side;
uniform float u_alpha;
out vec4 color;
void main() {
  vec3 root = vec3(0.13, 0.12, 0.12);
  vec3 tip = mix(vec3(0.80, 0.72, 0.62), vec3(1.0, 0.98, 0.94), v_tone);
  vec3 c = mix(root, tip, smoothstep(0.0, 0.62, v_along + v_tone * 0.26));
  c *= 1.0 - 0.25 * abs(v_side);
  color = vec4(c * u_alpha, u_alpha);
}`;

type Clipping = { vx: number; vy: number; spin: number; floor: number; rest: boolean };

export type HairOptions = { rows: HTMLElement[]; still: boolean };

export class HairField {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private uniforms: Record<"size" | "time" | "sway" | "wind" | "alpha", WebGLUniformLocation | null>;
  private hairBuffer: WebGLBuffer;
  private clipBuffer: WebGLBuffer;
  private hairVao: WebGLVertexArrayObject;
  private clipVao: WebGLVertexArrayObject;
  private data = new Float32Array(0);
  private cutAt = new Float32Array(0);
  private count = 0;
  private clipData = new Float32Array(CLIPPINGS * STRIDE);
  private clips: Clipping[] = Array.from({ length: CLIPPINGS }, () => ({ vx: 0, vy: 0, spin: 0, floor: 0, rest: true }));
  private clipCursor = 0;
  private width = 0;
  private height = 0;
  private time = 0;
  private last = 0;
  private frame = 0;
  private wind = [-9999, -9999, 0, 0];
  private demo: number | null = null;

  constructor(
    private canvas: HTMLCanvasElement,
    private options: HairOptions,
  ) {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) throw new Error("WebGL2 недоступен");
    this.gl = gl;
    this.program = createProgram(gl, VERTEX, FRAGMENT);
    const at = (name: string) => gl.getUniformLocation(this.program, name);
    this.uniforms = { size: at("u_size"), time: at("u_time"), sway: at("u_sway"), wind: at("u_wind"), alpha: at("u_alpha") };

    const strip = new Float32Array((SEGMENTS + 1) * 4);
    for (let i = 0; i <= SEGMENTS; i++) strip.set([-1, i / SEGMENTS, 1, i / SEGMENTS], i * 4);
    const stripBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, stripBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, strip, gl.STATIC_DRAW);

    this.hairBuffer = gl.createBuffer();
    this.clipBuffer = gl.createBuffer();
    this.hairVao = this.layout(stripBuffer, this.hairBuffer);
    this.clipVao = this.layout(stripBuffer, this.clipBuffer);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.clipBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.clipData.byteLength, gl.DYNAMIC_DRAW);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  private layout(strip: WebGLBuffer, instances: WebGLBuffer) {
    const { gl } = this;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, strip);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    for (const [index, size, offset] of [
      [1, 4, 0],
      [2, 3, 16],
    ] as const) {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, size, gl.FLOAT, false, STRIDE * 4, offset);
      gl.vertexAttribDivisor(index, 1);
    }
    gl.bindVertexArray(null);
    return vao;
  }

  /** Читает положение букв из DOM и заново раскладывает волоски. */
  resize() {
    const box = this.canvas.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) return;
    this.width = box.width;
    this.height = box.height;
    const dpr = Math.min(window.devicePixelRatio || 1, box.width < 700 ? 2 : 1.75);
    this.canvas.width = Math.round(box.width * dpr);
    this.canvas.height = Math.round(box.height * dpr);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.plant(box);
    if (this.options.still) this.draw();
  }

  private plant(box: DOMRect) {
    const mask = document.createElement("canvas");
    mask.width = Math.round(box.width);
    mask.height = Math.round(box.height);
    const ctx = mask.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    let size = 0;
    for (const row of this.options.rows) {
      const style = getComputedStyle(row);
      const rect = row.getBoundingClientRect();
      if (!rect.width) continue;
      size = parseFloat(style.fontSize);
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      ctx.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
      const metrics = ctx.measureText(row.textContent ?? "");
      const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = metrics;
      const baseline = rect.top - box.top + (rect.height - up - down) / 2 + up;
      ctx.fillText(row.textContent ?? "", rect.left - box.left, baseline);
    }
    const pixels = ctx.getImageData(0, 0, mask.width, mask.height).data;
    const filled: number[] = [];
    for (let i = 3, p = 0; i < pixels.length; i += 4, p++) if ((pixels[i] ?? 0) > 128) filled.push(p);
    if (!filled.length) return;

    // Плотность постоянна, поэтому на телефоне волосков меньше.
    this.count = Math.min(box.width < 700 ? 9000 : 26000, Math.round(filled.length / 7));
    const base = Math.max(13, size * 0.085);
    const grown = this.options.still ? 1 : 0;
    const plants: number[][] = [];
    for (let i = 0; i < this.count; i++) {
      const p = filled[Math.floor(Math.random() * filled.length)] ?? 0;
      const x = (p % mask.width) + Math.random();
      const y = Math.floor(p / mask.width) + Math.random();
      // Направление роста плавно меняется, как у настоящих волос.
      const flow = Math.sin(x / (size * 0.42)) * 0.5 + Math.cos((y + x * 0.4) / (size * 0.3)) * 0.42;
      const angle = 1.02 + flow + (Math.random() - 0.5) * 0.42;
      plants.push([x, y, angle, base * (0.6 + Math.random() * 0.75), 0.55 + Math.random() * 0.55, Math.random(), grown]);
    }
    plants.sort((a, b) => (a[1] ?? 0) - (b[1] ?? 0));
    this.data = new Float32Array(plants.flat());
    this.cutAt = new Float32Array(this.count);
    // Рост идёт волной слева направо.
    if (!grown) for (let i = 0; i < this.count; i++) this.cutAt[i] = this.time - 2.6 + ((this.data[i * STRIDE] ?? 0) / box.width) * 0.9;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.hairBuffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, this.data, this.gl.DYNAMIC_DRAW);
  }

  /** Проводит лезвием по отрезку (координаты относительно холста). */
  cut(x0: number, y0: number, x1: number, y1: number, radius: number) {
    const { data } = this;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const lengthSquared = dx * dx + dy * dy || 1;
    this.wind = [x1, y1, Math.max(-30, Math.min(30, dx)), Math.max(-30, Math.min(30, dy))];
    let budget = this.demo === null ? 40 : 14;
    for (let i = 0; i < this.count; i++) {
      const o = i * STRIDE;
      const x = data[o] ?? 0;
      const y = data[o + 1] ?? 0;
      const angle = data[o + 2] ?? 0;
      const full = data[o + 3] ?? 0;
      const now = data[o + 6] ?? 0;
      if (now <= STUBBLE + 0.02) continue;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      // Проверяем корень, середину и кончик: срез проходит по ближайшей к корню точке под лезвием.
      let keep = -1;
      for (const s of [0, 0.35, 0.7, 1]) {
        const px = x + cos * full * now * s;
        const py = y + sin * full * now * s;
        const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / lengthSquared));
        const ex = px - (x0 + dx * t);
        const ey = py - (y0 + dy * t);
        if (ex * ex + ey * ey < radius * radius) {
          keep = s;
          break;
        }
      }
      if (keep < 0) continue;
      const rest = Math.max(STUBBLE, now * keep * 0.9);
      if (budget > 0 && now - rest > 0.2 && Math.random() < 0.3) {
        budget--;
        this.drop(x + cos * full * rest, y + sin * full * rest, angle, full * (now - rest), data[o + 5] ?? 0.5, dx, dy);
      }
      data[o + 6] = rest;
      this.cutAt[i] = this.time + Math.random() * 1.2;
    }
  }

  private drop(x: number, y: number, angle: number, length: number, tone: number, dx: number, dy: number) {
    const i = this.clipCursor;
    this.clipCursor = (i + 1) % CLIPPINGS;
    this.clipData.set([x, y, angle, length * 0.75, 0.7, tone, 1], i * STRIDE);
    const clip = this.clips[i];
    if (!clip) return;
    clip.vx = dx * 2.2 + (Math.random() - 0.5) * 60;
    clip.vy = Math.min(0, dy) * 1.5 - Math.random() * 70;
    clip.spin = (Math.random() - 0.5) * 9;
    clip.floor = this.height - 3 - Math.random() * Math.random() * 46;
    clip.rest = false;
  }

  private step(dt: number) {
    const { data } = this;
    for (let i = 0; i < this.count; i++) {
      const o = i * STRIDE + 6;
      const now = data[o] ?? 0;
      if (now >= 1 || this.time - (this.cutAt[i] ?? 0) < 2.6) continue;
      data[o] = Math.min(1, now + dt * (0.12 + (1 - now) * 0.75));
    }
    for (let i = 0; i < CLIPPINGS; i++) {
      const clip = this.clips[i];
      if (!clip || clip.rest) continue;
      const o = i * STRIDE;
      clip.vy += 620 * dt;
      clip.vx *= 1 - 1.4 * dt;
      clip.vy *= 1 - 1.1 * dt;
      this.clipData[o] = (this.clipData[o] ?? 0) + (clip.vx + Math.sin(this.time * 6 + i) * 22) * dt;
      const y = (this.clipData[o + 1] ?? 0) + clip.vy * dt;
      this.clipData[o + 2] = (this.clipData[o + 2] ?? 0) + clip.spin * dt;
      if (y >= clip.floor) {
        clip.rest = true;
        this.clipData[o + 2] = (Math.random() - 0.5) * 0.9;
      }
      this.clipData[o + 1] = Math.min(y, clip.floor);
    }
    this.wind[2] = (this.wind[2] ?? 0) * (1 - 5 * dt);
    this.wind[3] = (this.wind[3] ?? 0) * (1 - 5 * dt);
    this.runDemo(dt);
  }

  /** Один показательный срез, чтобы было понятно, что с буквами можно играть. */
  private runDemo(dt: number) {
    if (this.demo === null) return;
    const before = this.demo;
    this.demo += dt;
    if (this.demo < 0) return;
    const point = (t: number): [number, number] => [this.width * (-0.05 + 1.1 * t), this.height * (0.62 - 0.34 * t)];
    const span = 1.15;
    const [x0, y0] = point(Math.max(0, before) / span);
    const [x1, y1] = point(this.demo / span);
    this.cut(x0, y0, x1, y1, Math.max(5, this.height * 0.009));
    if (this.demo > span) this.demo = null;
  }

  cancelDemo() {
    this.demo = null;
  }

  private draw() {
    const { gl } = this;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!this.count) return;
    gl.useProgram(this.program);
    gl.uniform2f(this.uniforms.size, this.width, this.height);
    gl.uniform1f(this.uniforms.time, this.time);
    gl.uniform4f(this.uniforms.wind, this.wind[0] ?? 0, this.wind[1] ?? 0, this.wind[2] ?? 0, this.wind[3] ?? 0);
    gl.uniform1f(this.uniforms.alpha, 1);
    const vertices = (SEGMENTS + 1) * 2;

    gl.uniform1f(this.uniforms.sway, 0);
    gl.bindVertexArray(this.clipVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.clipBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.clipData);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, vertices, CLIPPINGS);

    gl.uniform1f(this.uniforms.sway, 1);
    gl.bindVertexArray(this.hairVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.hairBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, vertices, this.count);
    gl.bindVertexArray(null);
  }

  private loop = (now: number) => {
    const dt = Math.min(0.04, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    this.step(dt);
    this.draw();
    this.frame = requestAnimationFrame(this.loop);
  };

  start() {
    if (this.options.still || this.frame) return;
    if (this.time === 0) this.demo = -2.4;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.loop);
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  destroy() {
    this.stop();
    const { gl } = this;
    gl.deleteBuffer(this.hairBuffer);
    gl.deleteBuffer(this.clipBuffer);
    gl.deleteVertexArray(this.hairVao);
    gl.deleteVertexArray(this.clipVao);
    gl.deleteProgram(this.program);
  }
}

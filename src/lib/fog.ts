import { createProgram } from "./gl";

const VERTEX = `#version 300 es
out vec2 v_uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v_uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_scene;
uniform sampler2D u_blur;
uniform sampler2D u_mask;
uniform vec2 u_size;
uniform float u_clear;
out vec4 color;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void main() {
  // Кадр заполняет экран без искажений, как object-fit: cover.
  float screen = u_size.x / u_size.y;
  float image = 1.6;
  vec2 fit = screen > image ? vec2(1.0, image / screen) : vec2(screen / image, 1.0);
  vec2 uv = (v_uv - 0.5) * fit + 0.5;
  vec2 px = v_uv * u_size;

  // Мелкие капли: у каждой ячейки своя капля, она преломляет сцену.
  vec2 cell = px / 11.0;
  vec2 id = floor(cell);
  vec2 local = fract(cell) - 0.5 - (vec2(hash(id), hash(id + 7.0)) - 0.5) * 0.6;
  float size = 0.08 + 0.26 * pow(hash(id + 3.0), 3.0);
  float drop = smoothstep(size, size * 0.5, length(local)) * step(0.45, hash(id + 11.0));

  float wiped = texture(u_mask, v_uv).r;
  float n = noise(px / 90.0) * 0.6 + noise(px / 26.0) * 0.4;
  float melt = smoothstep(n - 0.12, n + 0.12, u_clear * 1.3 - 0.14);
  float fog = (1.0 - smoothstep(0.15, 0.75, wiped)) * (1.0 - melt);

  vec3 clear = texture(u_scene, uv).rgb;
  vec3 haze = mix(texture(u_blur, uv).rgb, vec3(0.50, 0.57, 0.58), 0.50 + 0.12 * noise(px / 260.0));
  vec3 wet = texture(u_scene, uv - local * 0.07).rgb * 1.15;
  vec3 misted = mix(haze, wet, drop * 0.75);
  vec3 c = mix(clear, misted, fog);
  // Мокрая кромка вокруг протёртого места.
  c += 0.10 * smoothstep(0.25, 0.5, fog) * smoothstep(0.85, 0.5, fog);
  color = vec4(c, 1.0);
}`;

const MASK_WIDTH = 384;

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Не загрузилось: ${src}`));
    image.src = src;
  });

type Drip = { x: number; y: number; speed: number; life: number };

export class FogMirror {
  private program: WebGLProgram;
  private textures: WebGLTexture[] = [];
  private mask = document.createElement("canvas");
  private ctx: CanvasRenderingContext2D;
  private drips: Drip[] = [];
  private amount = 0;
  private frame = 0;
  private last = 0;
  private refog = 0;

  static async create(canvas: HTMLCanvasElement, scene: string, blur: string) {
    const images = await Promise.all([loadImage(scene), loadImage(blur)]);
    return new FogMirror(canvas, images);
  }

  private constructor(
    private canvas: HTMLCanvasElement,
    images: HTMLImageElement[],
  ) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
    const ctx = this.mask.getContext("2d");
    if (!gl || !ctx) throw new Error("WebGL2 недоступен");
    this.gl = gl;
    this.ctx = ctx;
    this.program = createProgram(gl, VERTEX, FRAGMENT);
    gl.useProgram(this.program);
    ["u_scene", "u_blur", "u_mask"].forEach((name, unit) => {
      gl.uniform1i(gl.getUniformLocation(this.program, name), unit);
      gl.activeTexture(gl.TEXTURE0 + unit);
      const texture = gl.createTexture();
      this.textures.push(texture);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
      for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR);
      const image = images[unit];
      if (image) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    });
    this.resize();
  }

  private gl: WebGL2RenderingContext;

  private resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.round(width * dpr);
    const h = Math.round(height * dpr);
    if (!w || !h || (this.canvas.width === w && this.canvas.height === h)) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.gl.viewport(0, 0, w, h);
    this.mask.width = MASK_WIDTH;
    this.mask.height = Math.round((MASK_WIDTH * height) / width);
    this.ctx.fillStyle = "#000";
    this.ctx.fillRect(0, 0, this.mask.width, this.mask.height);
  }

  wipe(from: [number, number], to: [number, number]) {
    const { ctx, mask } = this;
    const radius = Math.max(15, mask.height * 0.075);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(from[0] * mask.width, from[1] * mask.height);
    ctx.lineTo(to[0] * mask.width, to[1] * mask.height + 0.01);
    for (const [width, alpha] of [[2.1, 0.22], [1.6, 0.45], [1.1, 0.9]] as const) {
      ctx.lineWidth = radius * width;
      ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
      ctx.stroke();
    }
    if (Math.random() < 0.09 && this.drips.length < 24) {
      this.drips.push({ x: to[0] * mask.width, y: to[1] * mask.height + radius * 0.7, speed: 12 + Math.random() * 34, life: 1 + Math.random() * 2.4 });
    }
  }

  clear(amount: number) {
    this.amount = amount;
  }

  private loop = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.resize();
    const { gl, ctx, mask } = this;
    // Стекло медленно запотевает снова.
    this.refog += dt;
    if (this.refog > 0.12) {
      this.refog = 0;
      ctx.fillStyle = "rgba(0,0,0,0.012)";
      ctx.fillRect(0, 0, mask.width, mask.height);
    }
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    this.drips = this.drips.filter((drip) => {
      drip.life -= dt;
      drip.y += drip.speed * dt * (0.4 + Math.random() * 1.2);
      ctx.beginPath();
      ctx.arc(drip.x + (Math.random() - 0.5) * 0.5, drip.y, 1.5, 0, Math.PI * 2);
      ctx.fill();
      return drip.life > 0 && drip.y < mask.height;
    });
    gl.activeTexture(gl.TEXTURE2);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, mask);
    gl.uniform2f(gl.getUniformLocation(this.program, "u_size"), this.canvas.clientWidth, this.canvas.clientHeight);
    gl.uniform1f(gl.getUniformLocation(this.program, "u_clear"), this.amount);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.frame = requestAnimationFrame(this.loop);
  };

  start() {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.loop);
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  destroy() {
    this.stop();
    this.textures.forEach((texture) => this.gl.deleteTexture(texture));
    this.gl.deleteProgram(this.program);
  }
}

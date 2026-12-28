// Рисует иллюстрации лендинга кодом (временная замена фотографиям).
// Запуск: npm run art. Результат: public/art/*.webp
import sharp from "sharp";

const OUT = "public/art";

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n) => n.toFixed(1);
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = (c) => `rgb(${c.join(",")})`;
const BONE = [236, 231, 223];
const INK = [16, 19, 23];

function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** Волоски внутри многоугольника. dir(x, y) возвращает угол, len(x, y) длину (0 = не рисовать). */
function strands(r, { poly, count, dir, len, light = 1, width = 1.6, curl = 0.25, dark = INK, tip = BONE }) {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const items = [];
  for (let tries = 0; items.length < count && tries < count * 8; tries++) {
    const x = x0 + r() * (x1 - x0);
    const y = y0 + r() * (y1 - y0);
    if (!inside(poly, x, y)) continue;
    const l = len(x, y) * (0.65 + r() * 0.6);
    if (l < 1) continue;
    const a = dir(x, y) + (r() - 0.5) * 0.5;
    const bend = a + (r() - 0.5) * 2 * curl + curl;
    const mx = x + Math.cos(a) * l * 0.5;
    const my = y + Math.sin(a) * l * 0.5;
    const ex = mx + Math.cos(bend) * l * 0.5;
    const ey = my + Math.sin(bend) * l * 0.5;
    // Свет идёт слева сверху.
    const side = 1 - (x - x0) / (x1 - x0);
    const t = Math.min(1, Math.max(0, (0.08 + side * 0.62 + (r() - 0.5) * 0.5) * light));
    items.push({ y, d: `M${f(x)} ${f(y)}Q${f(mx)} ${f(my)} ${f(ex)} ${f(ey)}`, c: rgb(mix(dark, tip, t)), w: f(width * (0.6 + r() * 0.8)) });
  }
  items.sort((a, b) => a.y - b.y);
  return items.map((i) => `<path d="${i.d}" stroke="${i.c}" stroke-width="${i.w}"/>`).join("");
}

const wrapHair = (s) => `<g fill="none" stroke-linecap="round">${s}</g>`;

const defs = `
<linearGradient id="skin" x1="0" x2="1"><stop offset="0" stop-color="#9c948a"/><stop offset=".38" stop-color="#5d5b59"/><stop offset=".75" stop-color="#23282d"/><stop offset="1" stop-color="#14181c"/></linearGradient>
<linearGradient id="neck" x1="0" x2="1"><stop offset="0" stop-color="#5b5854"/><stop offset=".5" stop-color="#24282c"/><stop offset="1" stop-color="#101316"/></linearGradient>
<linearGradient id="cloth" x1="0" x2="1"><stop offset="0" stop-color="#2b3238"/><stop offset=".5" stop-color="#171b20"/><stop offset="1" stop-color="#0d1013"/></linearGradient>
<linearGradient id="steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1efea"/><stop offset=".3" stop-color="#8f9aa3"/><stop offset=".5" stop-color="#dfe3e5"/><stop offset=".75" stop-color="#5c666e"/><stop offset="1" stop-color="#b9c2c8"/></linearGradient>
<linearGradient id="black" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a535b"/><stop offset=".25" stop-color="#1c2126"/><stop offset=".8" stop-color="#0e1114"/><stop offset="1" stop-color="#343c43"/></linearGradient>
<linearGradient id="tonic" x1="0" x2="1"><stop offset="0" stop-color="#7fe6ee"/><stop offset=".35" stop-color="#2fb7c4"/><stop offset="1" stop-color="#0c4a52"/></linearGradient>
<filter id="soft" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="14"/></filter><filter id="soft2" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="5"/></filter><filter id="glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="60"/></filter>`;

const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>`;

async function grain(w, h, seed) {
  const r = rng(seed);
  const buf = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const v = r() > 0.5 ? 255 : 0;
    buf[i * 4] = buf[i * 4 + 1] = buf[i * 4 + 2] = v;
    buf[i * 4 + 3] = Math.round(r() * 13);
  }
  return sharp(buf, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

async function save(name, w, h, body, seed) {
  const base = await sharp(Buffer.from(svg(w, h, body)), { unlimited: true }).png().toBuffer();
  const img = sharp(base).composite([{ input: await grain(w, h, seed) }]);
  await img.webp({ quality: 78 }).toFile(`${OUT}/${name}.webp`);
}

// ---------- портреты ----------
const UP = -Math.PI / 2;
const DOWN = Math.PI / 2;

const CAP = [[272, 470], [268, 390], [300, 318], [370, 268], [450, 254], [532, 268], [602, 318], [634, 390], [630, 470], [606, 440], [585, 392], [520, 372], [450, 366], [382, 374], [318, 394], [296, 440]];
const SIDE_L = [[272, 390], [300, 392], [306, 470], [300, 560], [284, 560], [268, 480]];
const SIDE_R = [[602, 392], [632, 390], [634, 480], [618, 560], [602, 560], [596, 470]];
const BEARD = [[284, 545], [304, 560], [326, 628], [372, 652], [412, 640], [450, 634], [490, 640], [530, 652], [576, 628], [598, 560], [618, 545], [612, 650], [574, 740], [510, 796], [450, 808], [390, 796], [328, 740], [290, 650]];
const TASH = [[378, 640], [414, 616], [450, 622], [488, 616], [524, 640], [500, 652], [450, 646], [402, 652]];
const CHIN = [[414, 706], [450, 696], [488, 706], [494, 790], [450, 806], [408, 790]];
const BROW_L = [[332, 452], [372, 436], [418, 448], [416, 460], [372, 450], [334, 464]];
const BROW_R = [[482, 448], [528, 436], [570, 452], [568, 464], [528, 450], [484, 460]];

function face(o) {
  return `
<ellipse cx="${o.glow}" cy="470" rx="330" ry="420" fill="#46535c" opacity=".7" filter="url(#glow)"/>
<path d="M372 740V880H530V740Z" fill="url(#neck)"/>
<path d="M60 1200C70 1010 160 940 372 868C400 930 500 930 530 868C742 940 832 1010 842 1200Z" fill="url(#cloth)"/>
<path d="M300 892L372 862C396 944 504 944 530 862L602 892L640 1200H262Z" fill="#0f1215"/>
<path d="M318 884L352 1200M584 884L550 1200" stroke="#4a545c" stroke-width="5" fill="none" opacity=".7"/>
<path d="M60 1200C70 1010 160 940 372 868" stroke="#aeb9c2" stroke-width="3" fill="none" opacity=".45" filter="url(#soft2)"/>
<ellipse cx="270" cy="540" rx="26" ry="52" fill="#8a8279"/><ellipse cx="632" cy="540" rx="26" ry="52" fill="#171b1f"/>
<path d="M276 420C276 300 360 262 450 262C540 262 626 300 626 420C632 560 612 660 568 730C530 786 490 806 450 806C410 806 370 786 334 730C290 660 270 560 276 420Z" fill="url(#skin)"/>
<path d="M450 470C446 540 432 572 424 592C436 606 470 608 480 596C500 640 560 640 600 560C620 470 600 400 560 392C500 392 462 420 450 470Z" fill="#0c0f12" opacity=".5" filter="url(#soft)"/>
<path d="M424 594C436 608 468 608 480 594" stroke="#121518" stroke-width="5" fill="none" opacity=".7"/>
<path d="M340 494C362 480 396 482 412 498C394 512 360 512 340 494Z" fill="#d8d2c8" opacity=".5"/><circle cx="378" cy="495" r="11" fill="#101316"/>
<path d="M490 498C508 482 542 480 564 494C544 512 510 512 490 498Z" fill="#8b8a86" opacity=".4"/><circle cx="526" cy="495" r="11" fill="#0b0d10"/>
<path d="M336 494C360 474 398 478 416 500M488 500C506 478 544 474 568 494" stroke="#0d1013" stroke-width="6" fill="none" stroke-linecap="round"/>
<path d="M404 672C430 664 474 664 500 672" stroke="#0f1215" stroke-width="7" fill="none" stroke-linecap="round" opacity=".85"/>
<path d="M416 690C440 698 466 698 488 690" stroke="#b0a79c" stroke-width="5" fill="none" opacity=".25"/>`;
}

function portrait(o) {
  const r = rng(o.seed);
  const grow = (rand, opts) => strands(rand, { tip: o.tip, ...opts });
  const brow = { count: 170, dir: (x) => (x < 450 ? -0.25 : Math.PI + 0.25), len: () => 22, light: 0.35, width: 2.4, curl: 0.1 };
  const sides = o.sides ?? 9;
  const fade = (x, y) => (y > 545 ? 0 : sides * (1 - (y - 390) / 260));
  let hair = "";
  for (const poly of [SIDE_L, SIDE_R]) hair += grow(r, { poly, count: 900, dir: () => DOWN, len: fade, light: o.tone, width: 1.3 });
  if (o.beard) hair += grow(r, { poly: BEARD, count: o.beard.count, dir: (x) => DOWN + (450 - x) * 0.0022, len: (x, y) => o.beard.len * (0.4 + Math.max(0, y - 540) / 260), light: o.tone, width: 1.5 });
  if (o.chin) hair += grow(r, { poly: CHIN, count: 900, dir: (x) => DOWN + (450 - x) * 0.004, len: () => o.chin, light: o.tone });
  if (o.tash) hair += grow(r, { poly: TASH, count: 700, dir: (x) => (x < 450 ? Math.PI - 0.5 : 0.5), len: () => o.tash, light: o.tone, width: 1.7, curl: o.tashCurl ?? 0.1 });
  hair += grow(r, { poly: BROW_L, ...brow }) + grow(r, { poly: BROW_R, ...brow });
  hair += grow(r, { poly: CAP, count: o.hair.count, dir: o.hair.dir, len: o.hair.len, light: o.tone, width: o.hair.width ?? 1.8, curl: o.hair.curl ?? 0.35 });
  const glasses = o.glasses
    ? `<g fill="#0b0d10" fill-opacity=".25" stroke="url(#steel)" stroke-width="5"><circle cx="376" cy="502" r="50"/><circle cx="528" cy="502" r="50"/><path d="M426 496Q452 482 478 496M326 494L276 484M578 494L628 484" fill="none"/></g>`
    : "";
  return `<rect width="900" height="1200" fill="#0b0d10"/>${face(o)}${wrapHair(hair)}${glasses}`;
}

const barbers = [
  { name: "barber-timur", tip: [222, 160, 104], seed: 11, glow: 260, tone: 0.95, sides: 9, beard: { count: 3600, len: 26 }, tash: 26, hair: { count: 5200, dir: (x, y) => UP + (x - 380) * 0.0026 + (y - 300) * 0.001, len: (x, y) => 60 + Math.max(0, 470 - y) * 0.32 } },
  { name: "barber-aslan", tip: [186, 194, 204], seed: 23, glow: 640, tone: 0.55, sides: 7, tash: 44, tashCurl: -0.5, hair: { count: 5600, dir: (x) => DOWN + (450 - x) * 0.0016, len: (x, y) => (y < 330 ? 72 : 46), curl: 0.2 } },
  { name: "barber-daniyar", tip: [226, 122, 66], seed: 37, glow: 450, tone: 1.15, sides: 16, glasses: true, beard: { count: 6200, len: 92 }, tash: 40, hair: { count: 5200, dir: (x) => (x < 450 ? Math.PI + 1.05 : -1.05) + (x - 450) * 0.0014, len: () => 66, curl: 0.5 } },
  { name: "barber-rustam", tip: [200, 176, 150], seed: 53, glow: 200, tone: 0.75, sides: 12, chin: 24, tash: 18, hair: { count: 4200, dir: (x, y) => Math.sin(x * 0.05) * 3 + Math.cos(y * 0.06) * 3, len: () => 58, curl: 2.4, width: 2 } },
];

// ---------- работы мастеров для галерей ----------
const SKULL = Array.from({ length: 40 }, (_, i) => {
  const a = (i / 40) * Math.PI * 2;
  const down = Math.sin(a) > 0;
  return [450 + Math.cos(a) * (down ? 176 - Math.sin(a) * 34 : 182), 470 + Math.sin(a) * (down ? 262 : 216)];
});

/** Затылок: волосы расходятся от макушки, к шее длина уходит в ноль. */
function backView(o) {
  const r = rng(o.seed);
  const dir = (x, y) => {
    const radial = Math.atan2(y - 340, x - 450 + (o.whorl ?? 0));
    const t = Math.min(1, Math.max(0, (y - 330) / 160));
    return radial * (1 - t) + (DOWN + (450 - x) * 0.0012) * t;
  };
  const len = (x, y) => {
    const edge = o.fade - Math.abs(x - 450) * 0.32;
    if (y < edge) return o.len;
    return Math.max(2.4, o.len * Math.pow(Math.max(0, 1 - (y - edge) / o.soft), 1.6));
  };
  const hair = strands(r, { poly: SKULL, count: 9500, dir: o.dir ?? dir, len, light: o.tone, tip: o.tip, width: 1.7, curl: o.curl ?? 0.2 });
  return `<rect width="900" height="1200" fill="#0b0d10"/><ellipse cx="${o.glow}" cy="480" rx="330" ry="420" fill="#46535c" opacity=".7" filter="url(#glow)"/>
<path d="M352 640V900H548V640Z" fill="url(#neck)"/><path d="M60 1200C70 1010 170 930 352 856C410 900 490 900 548 856C730 930 832 1010 842 1200Z" fill="url(#cloth)"/>
<path d="M330 866C400 916 500 916 570 866L590 900C510 960 390 960 310 900Z" fill="#dcd5ca" opacity=".85"/>
<ellipse cx="268" cy="540" rx="24" ry="54" fill="#8a8279"/><ellipse cx="632" cy="540" rx="24" ry="54" fill="#171b1f"/>
<path d="M${SKULL.map((p) => p.map(f).join(" ")).join("L")}Z" fill="url(#skin)"/>${wrapHair(hair)}`;
}

const zoom = (body) => `<rect width="900" height="1100" fill="#0b0d10"/><g transform="translate(-157 -150) scale(1.35)">${body}</g>`;
const DARK = [150, 140, 134];
const up = (x, y) => UP + (x - 450) * 0.004 + (y - 320) * 0.001;
const works = {
  "work-timur-1": () => portrait({ seed: 201, glow: 640, tone: 0.8, sides: 6, tip: DARK, tash: 14, hair: { count: 5600, dir: (x, y) => up(x, y) + 0.5, len: (x, y) => 56 + Math.max(0, 470 - y) * 0.3 } }),
  "work-timur-2": () => backView({ seed: 202, glow: 260, tone: 1, tip: [226, 178, 118], len: 60, fade: 520, soft: 190 }),
  "work-timur-3": () => portrait({ seed: 203, glow: 300, tone: 1, sides: 12, tip: [206, 120, 76], beard: { count: 3000, len: 14 }, tash: 14, hair: { count: 5600, dir: (x) => (x < 370 ? Math.PI + 0.9 : -0.55), len: () => 74 } }),
  "work-timur-4": () => backView({ seed: 204, glow: 620, tone: 0.8, tip: DARK, len: 82, fade: 600, soft: 150, curl: 0.35 }),
  "work-aslan-1": () => backView({ seed: 211, glow: 300, tone: 0.85, tip: [176, 168, 160], len: 24, fade: 400, soft: 210 }),
  "work-aslan-2": () => portrait({ seed: 212, glow: 260, tone: 0.8, sides: 4, tip: [196, 160, 120], hair: { count: 6200, dir: (x) => DOWN + (450 - x) * 0.0012, len: (x, y) => (y < 330 ? 40 : 26), curl: 0.2 } }),
  "work-aslan-3": () => backView({ seed: 213, glow: 640, tone: 1, tip: [214, 206, 196], len: 14, fade: 470, soft: 160 }),
  "work-aslan-4": () => portrait({ seed: 214, glow: 640, tone: 0.7, sides: 3, tip: DARK, chin: 12, hair: { count: 6500, dir: () => DOWN, len: () => 15, curl: 0.2 } }),
  "work-daniyar-1": () => portrait({ seed: 221, glow: 300, tone: 0.9, sides: 5, tip: DARK, beard: { count: 5600, len: 64 }, tash: 34, tashCurl: -0.6, hair: { count: 6000, dir: () => DOWN, len: () => 12 } }),
  "work-daniyar-2": () => portrait({ seed: 222, glow: 620, tone: 1.1, sides: 10, tip: [210, 206, 200], beard: { count: 4600, len: 34 }, tash: 28, hair: { count: 5600, dir: (x, y) => up(x, y) + 0.7, len: () => 54 } }),
  "work-daniyar-3": () => portrait({ seed: 223, glow: 450, tone: 1, sides: 14, glasses: true, tip: [190, 110, 62], beard: { count: 6400, len: 118 }, tash: 48, hair: { count: 5200, dir: (x) => (x < 450 ? Math.PI + 1.2 : -1.2), len: () => 48 } }),
  "work-daniyar-4": () => backView({ seed: 224, glow: 260, tone: 0.95, tip: [190, 110, 62], len: 44, fade: 560, soft: 130 }),
  "work-rustam-1": () => backView({ seed: 231, glow: 300, tone: 0.95, tip: [204, 170, 130], len: 62, fade: 560, soft: 170, curl: 2.3, dir: (x, y) => Math.sin(x * 0.05) * 3 + Math.cos(y * 0.06) * 3 }),
  "work-rustam-2": () => portrait({ seed: 232, glow: 620, tone: 1, sides: 5, tip: [226, 190, 130], hair: { count: 5200, dir: (x, y) => Math.sin(x * 0.04) * 3 + Math.cos(y * 0.05) * 3, len: () => 78, curl: 2.2, width: 2 } }),
  "work-rustam-3": () => portrait({ seed: 233, glow: 260, tone: 0.8, sides: 8, tip: DARK, chin: 16, tash: 12, hair: { count: 6000, dir: (x, y) => Math.sin(x * 0.08) * 3 + Math.cos(y * 0.09) * 3, len: () => 32, curl: 2.8 } }),
  "work-rustam-4": () => backView({ seed: 234, glow: 640, tone: 0.8, tip: DARK, len: 40, fade: 470, soft: 200, curl: 2.6, dir: (x, y) => Math.sin(x * 0.07) * 3 + Math.cos(y * 0.08) * 3 }),
};

// ---------- предметы для услуг ----------
function clippings(r, n, w, h, y0 = 0) {
  let s = "";
  for (let i = 0; i < n; i++) {
    const x = r() * w;
    const y = y0 + Math.pow(r(), 0.6) * (h - y0);
    const a = r() * 6.28;
    const l = 14 + r() * 46;
    const b = a + (r() - 0.5) * 1.8;
    s += `<path d="M${f(x)} ${f(y)}q${f(Math.cos(a) * l * 0.5)} ${f(Math.sin(a) * l * 0.5)} ${f(Math.cos(a) * l * 0.5 + Math.cos(b) * l * 0.5)} ${f(Math.sin(a) * l * 0.5 + Math.sin(b) * l * 0.5)}" stroke="${rgb(mix(INK, BONE, 0.15 + r() * 0.65))}" stroke-width="${f(0.8 + r() * 1.4)}"/>`;
  }
  return wrapHair(s);
}

const comb = (x, y, len, fill) => {
  let t = "";
  for (let i = 0; i < len / 12; i++) t += `<rect x="${x + 44}" y="${y + 10 + i * 12}" width="70" height="${i < len / 24 ? 7 : 4}" rx="2"/>`;
  return `<g fill="${fill}"><rect x="${x}" y="${y}" width="50" height="${len + 10}" rx="16"/>${t}</g>`;
};

const objects = {
  "service-cut": `<g transform="rotate(38 600 600)">
<g fill="none" stroke="url(#steel)" stroke-width="26"><ellipse cx="520" cy="930" rx="62" ry="86"/><ellipse cx="690" cy="930" rx="62" ry="86"/></g>
<path d="M548 856L626 520L664 160C668 140 652 138 646 158L560 520L590 700L528 852Z" fill="url(#steel)"/>
<path d="M664 856L584 520L546 160C542 140 558 138 564 158L650 520L622 700L684 852Z" fill="url(#steel)"/>
<path d="M548 856L626 520" stroke="#fff" stroke-width="3" opacity=".6"/>
<circle cx="605" cy="610" r="17" fill="#15191e" stroke="#dfe3e5" stroke-width="5"/></g>
<g transform="rotate(-34 860 420)">${comb(840, 160, 620, "#2a3138")}</g>`,
  "service-fade": `<g transform="rotate(24 600 600)"><path d="M492 330H716L744 470V930Q744 1010 664 1010H548Q466 1010 466 930V470Z" fill="url(#black)"/>
<path d="M480 330L492 244H716L728 330Z" fill="url(#steel)"/>${Array.from({ length: 19 }, (_, i) => `<path d="M${494 + i * 11.8} 246L${499 + i * 11.8} 196L${504 + i * 11.8} 246Z" fill="#e6e9ea"/>`).join("")}
<rect x="566" y="520" width="78" height="170" rx="39" fill="#0b0d10" stroke="#4a535b" stroke-width="4"/><rect x="580" y="534" width="50" height="70" rx="25" fill="url(#steel)"/>
<circle cx="605" cy="760" r="9" fill="#2fb7c4"/><path d="M500 480V930" stroke="#c9d1d6" stroke-width="4" opacity=".35"/>
<path d="M605 1010C600 1120 660 1130 640 1300" stroke="#1c2126" stroke-width="26" fill="none"/></g>`,
  "service-beard": `<g transform="rotate(-20 600 640)"><path d="M520 620H690L712 960Q714 1020 654 1020H556Q496 1020 498 960Z" fill="url(#black)"/><path d="M498 600H712V646H498Z" fill="url(#steel)"/>
@BRUSH@<path d="M524 680L512 960" stroke="#c9d1d6" stroke-width="5" opacity=".4"/></g>`,
  "service-shave": `<g transform="rotate(-30 600 600)"><path d="M150 560H820C850 560 862 572 862 590L850 650C840 690 800 700 760 700H240C180 700 150 660 150 620Z" fill="url(#steel)"/>
<path d="M150 560H820" stroke="#5c666e" stroke-width="10"/><path d="M190 686H770" stroke="#fff" stroke-width="3" opacity=".8"/><path d="M850 575C920 575 960 560 1010 505" stroke="url(#steel)" stroke-width="22" fill="none" stroke-linecap="round"/>
<path d="M846 604C760 770 560 850 330 846C290 846 280 890 320 896C600 916 820 830 902 630Z" fill="url(#black)" stroke="#4a535b" stroke-width="3"/><circle cx="868" cy="604" r="14" fill="#dfe3e5"/><circle cx="352" cy="871" r="9" fill="#aeb9c2"/></g>`,
  "service-care": `<g>${comb(520, 150, 620, "#c9d1d6").replace("<g", '<g transform="rotate(-7 600 700)"')}${comb(630, 210, 560, "#12161a").replace("<g", '<g transform="rotate(9 650 700)"')}
<path d="M430 420H770V940Q770 1000 710 1000H490Q430 1000 430 940Z" fill="url(#tonic)" opacity=".62"/><path d="M430 420H770" stroke="#c4f4f8" stroke-width="5" opacity=".9"/>
<path d="M430 330H770V940Q770 1000 710 1000H490Q430 1000 430 940Z" fill="none" stroke="#aeb9c2" stroke-width="6" opacity=".7"/><path d="M462 360V930" stroke="#fff" stroke-width="12" opacity=".35" stroke-linecap="round"/>
<rect x="410" y="985" width="380" height="54" rx="12" fill="url(#steel)"/></g>`,
};

function brush(r) {
  return wrapHair(strands(r, { poly: [[520, 606], [690, 606], [716, 420], [494, 420]], count: 3600, dir: (x) => UP + (x - 605) * 0.0035, len: (x, y) => 60 + (606 - y) * 0.55, light: 1.1, width: 2, curl: 0.06 }));
}

const objectScene = (name, body, seed) => {
  const r = rng(seed);
  const tint = name === "service-care" ? "#1a6d77" : "#3b454d";
  return `<rect width="1200" height="1200" fill="#0d1013"/><ellipse cx="430" cy="430" rx="460" ry="420" fill="${tint}" opacity=".6" filter="url(#glow)"/>
${clippings(r, 260, 1200, 1200, 500)}<g opacity=".6" filter="url(#soft)" transform="translate(34 46)">${body.replace(/url\(#\w+\)|#[0-9a-f]{6}/g, "#050607").replace("@BRUSH@", "")}</g>${body.replace("@BRUSH@", () => brush(r))}${clippings(r, 50, 1200, 1200, 700)}`;
};

// ---------- зал за запотевшим зеркалом ----------
function salon() {
  const bottles = Array.from({ length: 9 }, (_, i) => {
    const x = 1130 + i * 56;
    const h = 80 + ((i * 37) % 60);
    const c = i === 3 ? "url(#tonic)" : i % 3 === 0 ? "#6d5a45" : i % 2 ? "#39434b" : "#8f8778";
    return `<rect x="${x}" y="${560 - h}" width="38" height="${h}" rx="7" fill="${c}"/><rect x="${x + 11}" y="${540 - h}" width="16" height="24" fill="#c9d1d6"/><path d="M${x + 7} ${570 - h}V550" stroke="#fff" stroke-width="3" opacity=".35"/>`;
  }).join("");
  const bulbs = Array.from({ length: 7 }, (_, i) => `<circle cx="280" cy="${190 + i * 88}" r="52" fill="#ffd9a0" opacity=".35" filter="url(#soft)"/><circle cx="280" cy="${190 + i * 88}" r="19" fill="#fff1d6"/><circle cx="700" cy="${190 + i * 88}" r="52" fill="#ffd9a0" opacity=".35" filter="url(#soft)"/><circle cx="700" cy="${190 + i * 88}" r="19" fill="#fff1d6"/>`).join("");
  const tiles = Array.from({ length: 26 }, (_, i) => `<path d="M${i * 64} 0V700" />`).join("") + Array.from({ length: 11 }, (_, i) => `<path d="M0 ${i * 64}H1600"/>`).join("");
  return `<rect width="1600" height="1000" fill="#17302f"/><g stroke="#0e2020" stroke-width="4" opacity=".8">${tiles}</g>
<ellipse cx="490" cy="420" rx="620" ry="420" fill="#c98d4a" opacity=".42" filter="url(#glow)"/><ellipse cx="1350" cy="330" rx="420" ry="300" fill="#c98d4a" opacity=".35" filter="url(#glow)"/>
<rect y="700" width="1600" height="300" fill="#1a1512"/><path d="M0 700H1600" stroke="#6d4f34" stroke-width="8"/><g stroke="#2c221b" stroke-width="3"><path d="M200 700L-100 1000M520 700L380 1000M800 700L800 1000M1080 700L1220 1000M1400 700L1700 1000"/></g>
<rect x="330" y="130" width="320" height="640" rx="160" fill="#26363a" stroke="#b98d57" stroke-width="12"/><path d="M380 330L560 190M390 450L610 270" stroke="#dfe3e5" stroke-width="12" opacity=".18"/>${bulbs}
<g><rect x="1090" y="560" width="560" height="22" fill="#6d4f34"/>${bottles}<path d="M1350 0V170" stroke="#0b0d10" stroke-width="7"/><path d="M1250 260Q1260 170 1350 164Q1440 170 1450 260Z" fill="#12181a"/><ellipse cx="1350" cy="262" rx="98" ry="16" fill="#ffe9c4"/><ellipse cx="1350" cy="300" rx="190" ry="90" fill="#ffd9a0" opacity=".35" filter="url(#soft)"/></g>
<g><rect x="858" y="800" width="54" height="120" fill="url(#steel)"/><ellipse cx="885" cy="930" rx="150" ry="28" fill="url(#steel)"/>
<path d="M730 420Q730 370 780 370H960Q1010 370 1010 420V690H730Z" fill="#8a2f26"/><path d="M752 430Q752 394 786 394H954Q988 394 988 430V680H752Z" fill="#a63d31"/><g stroke="#6b221b" stroke-width="5"><path d="M810 396V680M870 396V680M930 396V680"/></g>
<rect x="800" y="290" width="140" height="70" rx="24" fill="#a63d31"/><path d="M850 360V376M890 360V376" stroke="#dfe3e5" stroke-width="10"/>
<path d="M690 680H1050Q1076 680 1076 712V760Q1076 806 1030 806H710Q664 806 664 760V712Q664 680 690 680Z" fill="#8f3429"/><path d="M676 700H1064" stroke="#d3705f" stroke-width="6" opacity=".6"/>
<path d="M664 590H716V700H664ZM1024 590H1076V700H1024Z" fill="url(#steel)"/><rect x="640" y="566" width="92" height="32" rx="16" fill="#3a1512"/><rect x="1008" y="566" width="92" height="32" rx="16" fill="#3a1512"/></g>`;
}

const only = process.argv[2];
const jobs = [];
for (const b of barbers) jobs.push([b.name, () => save(b.name, 900, 1200, portrait(b), b.seed)]);
Object.entries(objects).forEach(([name, body], i) => jobs.push([name, () => save(name, 1200, 1200, objectScene(name, body, 100 + i), 100 + i)]));
Object.entries(works).forEach(([name, body], i) => jobs.push([name, () => save(name, 900, 1100, zoom(body()), 300 + i)]));
jobs.push(["salon", async () => {
  await save("salon", 1600, 1000, salon(), 7);
  await sharp(`${OUT}/salon.webp`).resize(400, 250).blur(9).webp({ quality: 70 }).toFile(`${OUT}/salon-blur.webp`);
  // Картинка для ссылок в мессенджерах: JPEG понимают все.
  await sharp(`${OUT}/salon.webp`).resize(1200, 630).jpeg({ quality: 82 }).toFile(`${OUT}/cover.jpg`);
}]);
await Promise.all(jobs.filter(([n]) => !only || n.includes(only)).map(([, run]) => run()));
console.log("Готово:", OUT);

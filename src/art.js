// ---------------------------------------------------------------------------
// Flutterfield — procedural butterfly illustration
// Every wing is painted on a 512×512 canvas from a species recipe + seed.
// The exact same artwork powers the 3D meadow, portraits, cards and battles.
// ---------------------------------------------------------------------------
import { SPECIES, SPECIES_BY_ID, RARITIES, mulberry32 } from './data.js';

export const ROOT_X = 56 / 512;
export const ROOT_Y = 238 / 512;
const WING_DIRECT = 1 / 512; // canvas pixels → 0..1

// ---------------------------------------------------------------------------
// Wing silhouettes + margin sampling curves
// ---------------------------------------------------------------------------
const SHAPES = {
  classic: {
    hindPath: 'M 58 236 C 150 225, 300 245, 380 288 C 440 322, 470 405, 446 456 C 412 506, 305 512, 236 490 C 152 462, 86 390, 54 300 Z',
    forePath: 'M 56 242 C 70 150, 200 48, 432 28 C 486 24, 502 58, 486 96 C 456 195, 368 280, 260 312 C 180 332, 104 304, 56 242 Z',
    foreCenter: [268, 172],
    hindCenter: [255, 378],
    foreDots: [
      { c: [432, 28, 486, 24, 502, 58, 486, 96], n: 2, inset: 17 },
      { c: [486, 96, 456, 195, 368, 280, 260, 312], n: 5, inset: 15 },
    ],
    hindDots: [
      { c: [380, 288, 440, 322, 470, 405, 446, 456], n: 3, inset: 15 },
      { c: [446, 456, 412, 506, 305, 512, 236, 490], n: 3, inset: 15 },
      { c: [236, 490, 152, 462, 86, 390, 54, 300], n: 2, inset: 16 },
    ],
  },
  swallowtail: {
    hindPath: 'M 60 236 C 160 222, 296 246, 372 286 C 430 320, 466 400, 444 446 C 432 472, 408 486, 390 490 L 350 512 L 342 482 C 310 498, 250 496, 208 476 C 144 448, 86 384, 56 300 Z',
    forePath: 'M 56 244 C 72 138, 205 40, 442 22 C 490 20, 504 56, 486 94 C 452 190, 360 270, 256 300 C 174 322, 102 298, 56 244 Z',
    foreCenter: [268, 170],
    hindCenter: [252, 374],
    foreDots: [
      { c: [442, 22, 490, 20, 504, 56, 486, 94], n: 2, inset: 17 },
      { c: [486, 94, 452, 190, 360, 270, 256, 300], n: 5, inset: 15 },
    ],
    hindDots: [
      { c: [372, 286, 430, 320, 466, 400, 444, 446], n: 3, inset: 15 },
      { c: [342, 482, 310, 498, 250, 496, 208, 476], n: 2, inset: 16, noInner: true },
      { c: [208, 476, 144, 448, 86, 384, 56, 300], n: 2, inset: 16 },
    ],
  },
  birdwing: {
    hindPath: 'M 58 234 C 160 214, 304 238, 378 282 C 440 320, 470 380, 462 432 C 456 468, 432 490, 408 492 C 392 504, 372 504, 356 494 C 332 508, 300 508, 276 496 C 248 502, 218 492, 202 478 C 140 448, 84 380, 54 296 Z',
    forePath: 'M 56 238 C 70 130, 210 30, 458 22 C 500 22, 510 62, 492 102 C 458 200, 360 278, 254 306 C 172 326, 102 300, 56 238 Z',
    foreCenter: [270, 168],
    hindCenter: [258, 376],
    foreDots: [
      { c: [458, 22, 500, 22, 510, 62, 492, 102], n: 2, inset: 17 },
      { c: [492, 102, 458, 200, 360, 278, 254, 306], n: 5, inset: 15 },
    ],
    hindDots: [
      { c: [378, 282, 440, 320, 470, 380, 462, 432], n: 2, inset: 15 },
      { c: [462, 432, 456, 468, 432, 490, 408, 492], n: 1, inset: 16 },
      { c: [408, 492, 392, 504, 372, 504, 356, 494], n: 1, inset: 16, noInner: true },
      { c: [356, 494, 332, 508, 300, 508, 276, 496], n: 1, inset: 16, noInner: true },
      { c: [276, 496, 248, 502, 218, 492, 202, 478], n: 1, inset: 16 },
      { c: [202, 478, 140, 448, 84, 380, 54, 296], n: 2, inset: 16 },
    ],
  },
};

const FORE_VEINS = [
  [62, 242, 250, 185, 472, 58],
  [62, 242, 265, 195, 476, 100],
  [62, 242, 260, 215, 462, 145],
  [62, 242, 240, 235, 420, 205],
  [62, 242, 210, 250, 365, 250],
  [62, 242, 170, 262, 300, 292],
];
const HIND_VEINS = [
  [64, 250, 150, 290, 250, 496],
  [64, 250, 180, 300, 320, 508],
  [64, 250, 220, 310, 400, 490],
  [64, 250, 260, 310, 452, 430],
  [64, 250, 240, 285, 430, 336],
];

// ---------------------------------------------------------------------------
// Tiny canvas helpers
// ---------------------------------------------------------------------------
function cubicPoint(c, t) {
  const mt = 1 - t;
  const a = mt * mt * mt, b = 3 * mt * mt * t, d = 3 * mt * t * t, e = t * t * t;
  return [a * c[0] + b * c[2] + d * c[4] + e * c[6], a * c[1] + b * c[3] + d * c[5] + e * c[7]];
}

function insetPoint(p, center, dist) {
  const dx = center[0] - p[0], dy = center[1] - p[1];
  const len = Math.hypot(dx, dy) || 1;
  return [p[0] + (dx / len) * dist, p[1] + (dy / len) * dist];
}

function linGrad(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

function radGrad(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

function clipped(ctx, path, fn) {
  ctx.save();
  ctx.clip(path);
  fn();
  ctx.restore();
}

function fillPath(ctx, path, fill) {
  ctx.fillStyle = fill;
  ctx.fill(path);
}

function fillGrad(ctx, path, x0, y0, x1, y1, stops) {
  fillPath(ctx, path, linGrad(ctx, x0, y0, x1, y1, stops));
}

function wash(ctx, x, y, r, stops) {
  ctx.fillStyle = radGrad(ctx, x, y, 0, r, stops);
  ctx.fillRect(0, 0, 512, 512);
}

/** Draw a stroke width w entirely INSIDE the path (clipped to the wing). */
function innerStroke(ctx, path, color, width) {
  ctx.save();
  ctx.clip(path);
  ctx.strokeStyle = color;
  ctx.lineWidth = width * 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke(path);
  ctx.restore();
}

function spot(ctx, x, y, r, fill, stroke = null, lw = 0, ry = null, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, r, ry ?? r, rot, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function curve(ctx, d, color, width, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new Path2D(d));
  ctx.restore();
}

function veins(ctx, list, color, width) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  for (const [x0, y0, cx, cy, x1, y1] of list) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

function eyespot(ctx, x, y, r, opts = {}) {
  const { outer = '#170d0b', ring = '#f3d7a3', inner1 = '#5b9cff', inner2 = '#7a4ae0', ringRatio = 0.68, ringWidth = 0.22, pupil = 0.26 } = opts;
  spot(ctx, x, y, r, outer);
  ctx.beginPath();
  ctx.arc(x, y, r * ringRatio, 0, Math.PI * 2);
  ctx.strokeStyle = ring;
  ctx.lineWidth = r * ringWidth;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.5, 0, Math.PI * 2);
  ctx.fillStyle = radGrad(ctx, x - r * 0.12, y - r * 0.12, r * 0.04, r * 0.56, [[0, inner1], [1, inner2]]);
  ctx.fill();
  spot(ctx, x, y, r * pupil, outer);
  spot(ctx, x - r * 0.14, y - r * 0.16, r * 0.09, 'rgba(255,255,255,.92)');
}

function marginPoints(P, wing, inset, innerInset = null) {
  const list = wing === 'fore' ? P.foreDots : P.hindDots;
  const center = wing === 'fore' ? P.foreCenter : P.hindCenter;
  const outer = [], inner = [];
  for (const entry of list) {
    const base = entry.inset ?? 14;
    for (let i = 0; i < entry.n; i += 1) {
      const t = (i + 0.5) / entry.n;
      const p = cubicPoint(entry.c, t);
      outer.push(insetPoint(p, center, inset ?? base));
      if (!entry.noInner) inner.push(insetPoint(p, center, innerInset ?? (base + 12)));
    }
  }
  return { outer, inner };
}

function borderDots(ctx, P, wing, opts = {}) {
  const {
    outerColor = '#ffffff', innerColor = outerColor,
    outerR = 6.2, innerR = 4.1, inner = true, jitter = 0, rnd = Math.random,
  } = opts;
  const lists = wing === 'fore' ? P.foreDots : P.hindDots;
  const center = wing === 'fore' ? P.foreCenter : P.hindCenter;
  for (const entry of lists) {
    const base = entry.inset ?? 14;
    for (let i = 0; i < entry.n; i += 1) {
      const t = (i + 0.5) / entry.n;
      const p = cubicPoint(entry.c, t);
      const q = insetPoint(p, center, base + (rnd() - 0.5) * jitter * 2);
      spot(ctx, q[0], q[1], outerR * (0.92 + rnd() * 0.16), outerColor);
      if (inner && !entry.noInner) {
        const q2 = insetPoint(p, center, base + 12 + (rnd() - 0.5) * jitter * 2);
        spot(ctx, q2[0], q2[1], innerR * (0.92 + rnd() * 0.16), innerColor);
      }
    }
  }
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function shadeHex(hex, amt) {
  if (!hex || hex[0] !== '#') return hex;
  const [r, g, b] = hexToRgb(hex);
  const target = amt > 0 ? 255 : 0;
  const k = Math.abs(amt);
  const mix = (v) => Math.round(v + (target - v) * k);
  return `rgb(${mix(r)},${mix(g)},${mix(b)})`;
}
function varyPalette(pal, rnd) {
  const amt = (rnd() - 0.5) * 0.11;
  const amt2 = (rnd() - 0.5) * 0.09;
  return { ...pal, base1: shadeHex(pal.base1, amt), base2: shadeHex(pal.base2, amt2) };
}

// Dot flecks along wings (used for a soft dusty margin).
function sprinkle(ctx, rnd, n, bx, by, bw, bh, color, rMin = 1.5, rMax = 4) {
  for (let i = 0; i < n; i += 1) {
    spot(ctx, bx + rnd() * bw, by + rnd() * bh, rMin + rnd() * (rMax - rMin), color);
  }
}

// ---------------------------------------------------------------------------
// Pattern painters. Each draws onto ctx using the right-wing coordinate space.
// ---------------------------------------------------------------------------
const PATTERNS = {
  white: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 50, 250, 440, 470, [[0, pal.base1], [0.6, pal.base2], [1, '#e2dcb6']]);
        wash(ctx, 415, 430, 180, [[0, 'rgba(138,142,100,.4)'], [1, 'rgba(138,142,100,0)']]);
        wash(ctx, 80, 260, 120, [[0, 'rgba(255,255,245,.6)'], [1, 'rgba(255,255,245,0)']]);
        veins(ctx, HIND_VEINS, 'rgba(112,116,84,.28)', 2.4);
        sprinkle(ctx, rnd, 16, 300, 330, 135, 140, 'rgba(88,98,78,.22)', 1.5, 4.5);
        spot(ctx, 244, 332, 8, 'rgba(92,98,80,.38)', null, 0, 6, -0.3);
      });
      innerStroke(ctx, P.hindPath, 'rgba(120,118,88,.45)', 4.5);
      clipped(ctx, P.hindPath, () => {
        wash(ctx, 415, 430, 150, [[0.3, 'rgba(100,104,74,.22)'], [1, 'rgba(100,104,74,0)']]);
      });

      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 450, 60, [[0, pal.base1], [0.62, '#faf7e6'], [1, '#ece5bd']]);
        wash(ctx, 90, 240, 150, [[0, 'rgba(255,255,250,.7)'], [1, 'rgba(255,255,250,0)']]);
        veins(ctx, FORE_VEINS, 'rgba(112,116,84,.26)', 2.4);
        // Charcoal wingtip
        wash(ctx, 486, 52, 168, [[0, 'rgba(26,32,29,.98)'], [0.48, 'rgba(40,46,42,.78)'], [0.8, 'rgba(70,72,62,.2)'], [1, 'rgba(70,72,62,0)']]);
        // Discal spots
        spot(ctx, 306, 160, 19, pal.accent, null, 0, 26, -0.55);
        spot(ctx, 236, 204, 11, 'rgba(48,54,49,.82)', null, 0, 15, -0.5);
        spot(ctx, 300, 154, 4, 'rgba(255,255,255,.18)', null, 0, 8, -0.55);
      });
      innerStroke(ctx, P.forePath, pal.accent, 9);
      borderDots(ctx, P, 'fore', { outerColor: 'rgba(255,255,255,.92)', outerR: 5.4, inner: false, jitter: 1.2, rnd });
    },
  },

  sulphur: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 50, 250, 440, 470, [[0, pal.base1], [0.55, '#ffc447'], [1, pal.base2]]);
        wash(ctx, 78, 262, 150, [[0, 'rgba(255,116,70,.42)'], [1, 'rgba(255,116,70,0)']]);
        wash(ctx, 320, 385, 150, [[0, 'rgba(255,240,160,.35)'], [1, 'rgba(255,240,160,0)']]);
        veins(ctx, HIND_VEINS, 'rgba(140,80,20,.3)', 2.6);
        spot(ctx, 240, 326, 10, pal.spot, 'rgba(255,240,200,.7)', 2, 15, -0.25);
        spot(ctx, 247, 318, 3, 'rgba(255,245,210,.85)');
      });
      innerStroke(ctx, P.hindPath, pal.accent, 7);

      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, pal.base1], [0.55, '#ffcb4f'], [1, pal.base2]]);
        wash(ctx, 468, 72, 160, [[0, 'rgba(255,116,44,.45)'], [1, 'rgba(255,116,44,0)']]);
        wash(ctx, 80, 250, 130, [[0, 'rgba(255,110,70,.3)'], [1, 'rgba(255,110,70,0)']]);
        veins(ctx, FORE_VEINS, 'rgba(140,80,20,.28)', 2.6);
        wash(ctx, 480, 46, 125, [[0, 'rgba(95,52,18,.85)'], [0.55, 'rgba(120,68,24,.35)'], [1, 'rgba(120,68,24,0)']]);
        spot(ctx, 268, 174, 13, pal.spot, pal.light, 2.2, 18, -0.55);
        spot(ctx, 262, 165, 4, 'rgba(255,240,200,.85)');
      });
      innerStroke(ctx, P.forePath, pal.accent, 8);
      borderDots(ctx, P, 'fore', { outerColor: 'rgba(255,245,205,.7)', outerR: 4.6, inner: false, jitter: 0.8, rnd });
    },
  },

  meadow: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 50, 250, 440, 470, [[0, pal.base1], [0.55, '#7a5337'], [1, pal.base2]]);
        wash(ctx, 380, 440, 200, [[0, 'rgba(40,25,16,.55)'], [1, 'rgba(40,25,16,0)']]);
        veins(ctx, HIND_VEINS, 'rgba(38,24,14,.32)', 3);
        sprinkle(ctx, rnd, 14, 250, 420, 170, 70, 'rgba(30,20,12,.24)', 2, 5);
      });
      innerStroke(ctx, P.hindPath, pal.dark, 25);
      innerStroke(ctx, P.hindPath, 'rgba(200,160,108,.45)', 3.5);
      // Scalloped row of sleepy little eyespots
      const hp = marginPoints(P, 'hind', 0, 31).outer;
      hp.forEach((p, i) => {
        const r = 10 + (i % 2) * 2.4;
        spot(ctx, p[0], p[1], r, pal.dark);
        ctx.beginPath(); ctx.arc(p[0], p[1], r * 0.72, 0, Math.PI * 2);
        ctx.strokeStyle = pal.light; ctx.lineWidth = r * 0.24; ctx.globalAlpha = 0.8; ctx.stroke(); ctx.globalAlpha = 1;
        spot(ctx, p[0], p[1], r * 0.34, '#20140e');
        spot(ctx, p[0] - r * 0.12, p[1] - r * 0.12, r * 0.12, 'rgba(255,245,225,.85)');
      });

      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, '#9d6f49'], [0.55, '#80583b'], [1, pal.base2]]);
        wash(ctx, 402, 138, 122, [[0, 'rgba(243,154,52,.98)'], [0.55, 'rgba(238,142,46,.72)'], [1, 'rgba(238,142,46,0)']]);
        veins(ctx, FORE_VEINS, 'rgba(38,24,14,.3)', 3);
        wash(ctx, 480, 45, 130, [[0, 'rgba(43,28,20,.9)'], [0.6, 'rgba(60,38,25,.35)'], [1, 'rgba(60,38,25,0)']]);
      });
      innerStroke(ctx, P.forePath, pal.dark, 23);
      innerStroke(ctx, P.forePath, 'rgba(200,160,108,.4)', 3.5);
      // The signature lazy eyespot
      const ex = 400 + (rnd() - 0.5) * 6, ey = 140 + (rnd() - 0.5) * 6;
      spot(ctx, ex, ey, 29, pal.dark);
      ctx.beginPath(); ctx.arc(ex, ey, 19, 0, Math.PI * 2); ctx.strokeStyle = pal.accent; ctx.lineWidth = 8; ctx.stroke();
      spot(ctx, ex, ey, 9.5, pal.dark);
      spot(ctx, ex - 4, ey - 3, 3.2, '#fff8ea');
      spot(ctx, ex + 4, ey + 3, 2.1, '#fff8ea');
    },
  },

  paintedlady: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 50, 250, 440, 470, [[0, pal.base1], [0.5, pal.base2], [1, '#d85a34']]);
        wash(ctx, 62, 256, 190, [[0, 'rgba(45,28,20,.62)'], [1, 'rgba(45,28,20,0)']]);
        wash(ctx, 300, 400, 160, [[0, 'rgba(255,205,140,.28)'], [1, 'rgba(255,205,140,0)']]);
        veins(ctx, HIND_VEINS, 'rgba(45,25,16,.55)', 4);
        sprinkle(ctx, rnd, 7, 80, 245, 90, 80, 'rgba(40,24,16,.55)', 5, 12);
      });
      innerStroke(ctx, P.hindPath, pal.dark, 15);
      // Blue-centred hindwing eyespots
      const hp = marginPoints(P, 'hind', 0, 36).outer;
      hp.forEach((p, i) => {
        const r = 12 + (i % 3) * 2.2;
        spot(ctx, p[0], p[1], r * 1.12, pal.accent);
        ctx.beginPath(); ctx.arc(p[0], p[1], r * 0.98, 0, Math.PI * 2);
        ctx.strokeStyle = pal.light; ctx.lineWidth = 2.6; ctx.stroke();
        spot(ctx, p[0], p[1], r * 0.7, pal.accent);
        spot(ctx, p[0], p[1], r * 0.42, pal.spot);
        spot(ctx, p[0] - r * 0.14, p[1] - r * 0.14, r * 0.14, 'rgba(255,255,255,.9)');
      });

      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, pal.base1], [0.52, pal.base2], [1, '#d8602f']]);
        // dark mottling near the body
        sprinkle(ctx, rnd, 12, 62, 200, 120, 105, 'rgba(42,26,19,.62)', 6, 17);
        wash(ctx, 60, 250, 120, [[0, 'rgba(38,22,16,.6)'], [1, 'rgba(38,22,16,0)']]);
        veins(ctx, FORE_VEINS, 'rgba(45,25,16,.5)', 4);
        wash(ctx, 482, 54, 175, [[0, 'rgba(20,15,15,.99)'], [0.42, 'rgba(26,19,18,.94)'], [0.72, 'rgba(40,26,20,.42)'], [1, 'rgba(40,26,20,0)']]);
      });
      innerStroke(ctx, P.forePath, pal.dark, 13);
      clipped(ctx, P.forePath, () => {
        // White crown spots in the dark apex
        spot(ctx, 442, 84, 22, pal.light, null, 0, 13, -0.55);
        spot(ctx, 474, 122, 13, pal.light, null, 0, 9, -0.35);
        spot(ctx, 410, 134, 13, pal.light, null, 0, 9, 0.15);
        spot(ctx, 480, 158, 9, pal.light, null, 0, 7, 0.1);
        spot(ctx, 396, 94, 9, pal.light, null, 0, 6, 0.25);
        spot(ctx, 362, 58, 7, pal.light, null, 0, 5, -0.4);
      });
    },
  },

  redadmiral: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 70, 250, 430, 460, [[0, pal.base1], [1, pal.base2]]);
        wash(ctx, 78, 262, 150, [[0, 'rgba(96,42,24,.42)'], [1, 'rgba(96,42,24,0)']]);
        veins(ctx, HIND_VEINS, 'rgba(70,52,44,.45)', 3);
      });
      innerStroke(ctx, P.hindPath, pal.accent, 27);
      innerStroke(ctx, P.hindPath, pal.dark, 5);
      // tiny blue flecks inside the orange border
      const hp = marginPoints(P, 'hind', 0, 22).outer;
      hp.forEach((p, i) => {
        if (i % 2 === 0) spot(ctx, p[0], p[1], 4.2, pal.spot);
      });
      ctx.save(); ctx.strokeStyle = '#0b0707'; ctx.lineWidth = 3; ctx.stroke(P.hindPath); ctx.restore();

      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 70, 245, 440, 70, [[0, pal.base1], [1, pal.base2]]);
        wash(ctx, 70, 250, 150, [[0, 'rgba(80,40,28,.4)'], [1, 'rgba(80,40,28,0)']]);
        // The famous red sash
        const band = new Path2D('M 138 280 C 250 204, 368 132, 474 58 C 492 92, 482 124, 464 140 C 362 202, 270 262, 196 300 Z');
        ctx.fillStyle = linGrad(ctx, 160, 280, 470, 70, [[0, '#ff4f2e'], [0.55, '#ff6a3d'], [1, '#ff8a55']]);
        ctx.fill(band);
        ctx.save(); ctx.clip(band); wash(ctx, 320, 180, 170, [[0, 'rgba(255,190,120,.45)'], [1, 'rgba(255,190,120,0)']]); ctx.restore();
        curve(ctx, 'M 180 286 C 270 228 380 158 468 86', 'rgba(160,30,10,.35)', 3);
      });
      innerStroke(ctx, P.forePath, pal.dark, 11);
      clipped(ctx, P.forePath, () => {
        spot(ctx, 448, 70, 19, pal.light, null, 0, 11, -0.55);
        spot(ctx, 484, 106, 11, pal.light, null, 0, 8, -0.4);
        spot(ctx, 420, 94, 9, pal.light, null, 0, 6, 0.2);
        spot(ctx, 456, 138, 8, pal.light, null, 0, 6, 0.25);
        spot(ctx, 386, 62, 7, pal.light, null, 0, 5, -0.2);
        spot(ctx, 424, 58, 6, pal.light, null, 0, 5, 0.2);
      });
    },
  },

  viceroy: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 50, 250, 440, 470, [[0, pal.base1], [0.5, '#ff9a30'], [1, pal.base2]]);
        wash(ctx, 340, 380, 190, [[0, 'rgba(255,210,120,.3)'], [1, 'rgba(255,210,120,0)']]);
        veins(ctx, HIND_VEINS, pal.dark, 5.4);
        // Signature black postmedian stripe
        curve(ctx, 'M 118 296 C 210 294 300 314 382 348 C 422 366 446 406 450 446', pal.dark, 19 + rnd() * 2);
      });
      innerStroke(ctx, P.hindPath, pal.dark, 27);
      borderDots(ctx, P, 'hind', { outerColor: pal.light, outerR: 5.6, inner: false, jitter: 0.7, rnd });

      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, pal.base1], [0.5, '#ff9a30'], [1, pal.base2]]);
        veins(ctx, FORE_VEINS, pal.dark, 6);
        wash(ctx, 480, 50, 150, [[0, 'rgba(20,13,11,.97)'], [0.55, 'rgba(26,17,13,.78)'], [1, 'rgba(30,20,14,0)']]);
      });
      innerStroke(ctx, P.forePath, pal.dark, 27);
      borderDots(ctx, P, 'fore', { outerColor: pal.light, outerR: 5.6, inner: false, jitter: 0.7, rnd });
    },
  },

  blue: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 50, 250, 440, 470, [[0, pal.base1], [0.55, '#6484f2'], [1, pal.base2]]);
        wash(ctx, 320, 380, 190, [[0, 'rgba(170,225,255,.42)'], [1, 'rgba(170,225,255,0)']]);
        veins(ctx, HIND_VEINS, 'rgba(15,20,45,.28)', 2.6);
        spot(ctx, 240, 326, 9, pal.dark, pal.light, 2, 13, -0.3);
        curve(ctx, 'M 125 300 C 240 302 350 366 412 446', 'rgba(210,240,255,.35)', 6);
      });
      innerStroke(ctx, P.hindPath, pal.dark, 26);
      innerStroke(ctx, P.hindPath, pal.light, 10);

      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, pal.base1], [0.55, '#6784f2'], [1, pal.base2]]);
        wash(ctx, 300, 150, 220, [[0, 'rgba(170,225,255,.4)'], [1, 'rgba(170,225,255,0)']]);
        veins(ctx, FORE_VEINS, 'rgba(15,20,45,.28)', 2.6);
        curve(ctx, 'M 140 228 C 250 164 350 106 440 60', 'rgba(210,240,255,.32)', 8);
        spot(ctx, 262, 186, 12, pal.dark, pal.light, 2, 10, -0.55);
      });
      innerStroke(ctx, P.forePath, pal.dark, 27);
      innerStroke(ctx, P.forePath, pal.light, 10);
      // dark dashes sitting in the pale fringe
      const fp = marginPoints(P, 'fore', 0, 0).outer;
      fp.forEach((p, i) => {
        const c = P.foreCenter;
        const q = insetPoint(p, c, 5);
        if (i % 2 === 0) spot(ctx, q[0], q[1], 2.6, pal.dark);
      });
    },
  },

  monarch: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 50, 250, 440, 470, [[0, pal.base1], [0.5, '#ffa526'], [1, pal.base2]]);
        wash(ctx, 250, 360, 200, [[0, 'rgba(255,214,110,.38)'], [1, 'rgba(255,214,110,0)']]);
        veins(ctx, HIND_VEINS, pal.dark, 8.2);
        spot(ctx, 230, 318, 12, pal.dark, null, 0, 20, -0.35);
        spot(ctx, 226, 316, 3.2, 'rgba(255,205,110,.55)');
      });
      innerStroke(ctx, P.hindPath, pal.dark, 31);
      borderDots(ctx, P, 'hind', { outerColor: pal.light, outerR: 6.3, innerR: 4.2, inner: true, jitter: 0.5, rnd });

      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, pal.base1], [0.45, '#ffa526'], [1, pal.base2]]);
        wash(ctx, 110, 230, 160, [[0, 'rgba(255,226,150,.4)'], [1, 'rgba(255,226,150,0)']]);
        veins(ctx, FORE_VEINS, pal.dark, 9);
        wash(ctx, 486, 48, 165, [[0, 'rgba(17,11,7,.99)'], [0.5, 'rgba(20,13,8,.86)'], [0.8, 'rgba(40,22,8,.3)'], [1, 'rgba(40,22,8,0)']]);
      });
      innerStroke(ctx, P.forePath, pal.dark, 31);
      borderDots(ctx, P, 'fore', { outerColor: pal.light, outerR: 6.6, innerR: 4.2, inner: true, jitter: 0.5, rnd });
    },
  },

  tiger: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 50, 250, 440, 470, [[0, pal.base1], [0.5, '#ffd034'], [1, pal.base2]]);
        wash(ctx, 120, 280, 140, [[0, 'rgba(255,246,190,.45)'], [1, 'rgba(255,246,190,0)']]);
        veins(ctx, HIND_VEINS, 'rgba(150,110,25,.3)', 2.6);
        // Blue cloud on the hindwing
        wash(ctx, 386, 452, 128, [[0, 'rgba(74,127,224,.72)'], [0.6, 'rgba(74,127,224,.3)'], [1, 'rgba(74,127,224,0)']]);
        curve(ctx, 'M 150 246 C 250 285 345 360 392 478', pal.dark, 20);
        curve(ctx, 'M 100 262 C 165 282 225 318 262 358', pal.dark, 16);
        wash(ctx, 480, 40, 100, [[0, 'rgba(17,14,9,.8)'], [1, 'rgba(17,14,9,0)']]);
      });
      innerStroke(ctx, P.hindPath, pal.dark, 29);
      borderDots(ctx, P, 'hind', { outerColor: pal.light, outerR: 5.2, inner: false, jitter: 0.6, rnd });
      // Orange eyespot tucked near the tail
      const ox = 300 + (rnd() - 0.5) * 8, oy = 438 + (rnd() - 0.5) * 6;
      spot(ctx, ox, oy, 24, pal.dark);
      spot(ctx, ox, oy, 17, '#ff9b3d');
      spot(ctx, ox + 1, oy + 1, 7, pal.dark, null, 0, 10, -0.3);
      spot(ctx, ox - 3, oy - 2, 2.2, 'rgba(255,230,190,.85)');

      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, pal.base1], [0.5, '#ffd63e'], [1, pal.base2]]);
        wash(ctx, 290, 170, 190, [[0, 'rgba(255,248,200,.4)'], [1, 'rgba(255,248,200,0)']]);
        veins(ctx, FORE_VEINS, 'rgba(150,110,25,.28)', 2.6);
        const j = (rnd() - 0.5) * 8;
        curve(ctx, `M ${250 + j} 44 C ${240 + j} 130 ${218 + j} 215 ${188 + j} 298`, pal.dark, 25);
        curve(ctx, `M ${312 + j} 36 C ${303 + j} 125 ${285 + j} 212 ${256 + j} 302`, pal.dark, 26);
        curve(ctx, `M ${374 + j} 28 C ${368 + j} 112 ${352 + j} 198 ${326 + j} 290`, pal.dark, 25);
        curve(ctx, `M ${432 + j} 24 C ${430 + j} 100 ${418 + j} 172 ${398 + j} 240`, pal.dark, 23);
        wash(ctx, 486, 44, 130, [[0, 'rgba(17,14,9,.97)'], [0.55, 'rgba(22,17,10,.7)'], [1, 'rgba(28,22,12,0)']]);
      });
      innerStroke(ctx, P.forePath, pal.dark, 25);
      borderDots(ctx, P, 'fore', { outerColor: pal.light, outerR: 6.2, inner: false, jitter: 0.6, rnd });
    },
  },

  morpho: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 55, 250, 440, 470, [[0, '#1348d8'], [0.55, '#1d86ff'], [1, '#37d2ff']]);
        wash(ctx, 330, 382, 220, [[0, 'rgba(155,245,255,.58)'], [0.55, 'rgba(70,200,255,.25)'], [1, 'rgba(70,200,255,0)']]);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        curve(ctx, 'M 100 300 C 235 298 355 366 432 448', 'rgba(130,238,255,.3)', 38);
        curve(ctx, 'M 188 270 C 296 286 372 326 438 398', 'rgba(255,255,255,.22)', 13);
        ctx.restore();
        veins(ctx, HIND_VEINS, 'rgba(8,24,88,.34)', 3);
        spot(ctx, 232, 322, 11, '#0b1530', 'rgba(160,238,255,.78)', 2.2, 15, -0.3);
      });
      innerStroke(ctx, P.hindPath, pal.dark, 29);
      borderDots(ctx, P, 'hind', { outerColor: pal.light, outerR: 5.2, innerR: 3.5, jitter: 0.5, rnd });

      clipped(ctx, P.forePath, () => {
        ctx.fillStyle = radGrad(ctx, 302, 168, 10, 335, [[0, '#6cecff'], [0.36, '#26a8ff'], [0.7, '#1559f5'], [1, '#0f41cf']]);
        ctx.fillRect(0, 0, 512, 512);
        wash(ctx, 285, 142, 170, [[0, 'rgba(190,250,255,.48)'], [1, 'rgba(190,250,255,0)']]);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        curve(ctx, 'M 150 228 C 250 164 350 112 450 60', 'rgba(160,242,255,.3)', 36);
        curve(ctx, 'M 215 252 C 300 202 382 160 468 130', 'rgba(255,255,255,.2)', 12);
        ctx.restore();
        veins(ctx, FORE_VEINS, 'rgba(8,24,88,.34)', 3.2);
        curve(ctx, 'M 262 192 C 280 178 300 158 326 140', '#0b1530', 13);
        spot(ctx, 282, 180, 5, 'rgba(160,238,255,.75)');
        wash(ctx, 486, 46, 135, [[0, 'rgba(7,12,23,.97)'], [0.55, 'rgba(9,16,30,.72)'], [1, 'rgba(9,16,30,0)']]);
      });
      innerStroke(ctx, P.forePath, pal.dark, 32);
      borderDots(ctx, P, 'fore', { outerColor: pal.light, outerR: 5.4, innerR: 3.6, jitter: 0.5, rnd });
    },
  },

  emperor: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 55, 250, 440, 470, [[0, '#3a2848'], [1, '#1d1422']]);
        wash(ctx, 336, 388, 232, [[0, 'rgba(162,122,255,.95)'], [0.5, 'rgba(112,78,224,.5)'], [1, 'rgba(112,78,224,0)']]);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        curve(ctx, 'M 138 318 C 258 338 360 398 424 462', 'rgba(206,186,255,.26)', 30);
        ctx.restore();
        veins(ctx, HIND_VEINS, 'rgba(14,8,20,.42)', 3);
        // bold white band
        curve(ctx, 'M 356 286 C 392 344 398 416 362 478', pal.light, 34);
        curve(ctx, 'M 360 290 C 374 330 380 390 374 448', 'rgba(38,24,48,.5)', 4);
        curve(ctx, 'M 392 322 C 398 380 390 432 364 476', 'rgba(38,24,48,.42)', 4);
      });
      innerStroke(ctx, P.hindPath, pal.dark, 22);
      borderDots(ctx, P, 'hind', { outerColor: pal.light, outerR: 4.8, inner: false, jitter: 0.6, rnd });
      // orange-ringed eyespot on the hindwing
      const hx = 252, hy = 444;
      spot(ctx, hx, hy, 18, pal.dark, null, 0, 17);
      ctx.beginPath(); ctx.arc(hx, hy, 11.5, 0, Math.PI * 2); ctx.strokeStyle = pal.spot; ctx.lineWidth = 6; ctx.stroke();
      spot(ctx, hx, hy, 5.5, '#3a4a6e');
      spot(ctx, hx - 2, hy - 2, 1.8, 'rgba(255,255,255,.9)');

      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, '#3a2848'], [0.5, '#2b1d39'], [1, '#1c1226']]);
        wash(ctx, 388, 142, 245, [[0, 'rgba(164,126,255,.96)'], [0.48, 'rgba(112,80,222,.52)'], [1, 'rgba(100,70,200,0)']]);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        curve(ctx, 'M 150 226 C 260 160 360 110 450 62', 'rgba(206,188,255,.28)', 32);
        ctx.restore();
        veins(ctx, FORE_VEINS, 'rgba(14,8,20,.4)', 3);
        curve(ctx, 'M 334 36 C 346 120 330 208 276 294', pal.light, 38);
        curve(ctx, 'M 340 40 C 346 112 334 188 298 262', 'rgba(38,24,48,.55)', 4.5);
        curve(ctx, 'M 305 150 C 327 158 348 164 370 168', 'rgba(38,24,48,.45)', 4);
        wash(ctx, 484, 46, 120, [[0, 'rgba(17,10,22,.95)'], [0.55, 'rgba(22,14,28,.65)'], [1, 'rgba(22,14,28,0)']]);
      });
      innerStroke(ctx, P.forePath, pal.dark, 24);
      borderDots(ctx, P, 'fore', { outerColor: pal.light, outerR: 4.8, inner: false, jitter: 0.6, rnd });
      // tiny orange-ringed eyespot near the apex
      const fx = 404 + (rnd() - 0.5) * 6, fy = 104 + (rnd() - 0.5) * 5;
      spot(ctx, fx, fy, 15, pal.dark, null, 0, 13, -0.4);
      ctx.beginPath(); ctx.arc(fx, fy, 9.5, 0, Math.PI * 2); ctx.strokeStyle = pal.spot; ctx.lineWidth = 5; ctx.stroke();
      spot(ctx, fx, fy, 4.5, '#2a2036');
      spot(ctx, fx - 1.6, fy - 1.6, 1.5, 'rgba(255,255,255,.9)');
    },
  },

  peacock: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 50, 250, 440, 470, [[0, pal.base1], [0.55, pal.base2], [1, '#7e2a1c']]);
        wash(ctx, 250, 330, 220, [[0, 'rgba(255,150,80,.38)'], [1, 'rgba(255,150,80,0)']]);
        veins(ctx, HIND_VEINS, 'rgba(243,215,163,.36)', 4.2);
        sprinkle(ctx, rnd, 10, 200, 330, 170, 150, 'rgba(60,25,15,.22)', 4, 10);
      });
      innerStroke(ctx, P.hindPath, pal.dark, 31);
      innerStroke(ctx, P.hindPath, pal.light, 7.5);
      const hp = marginPoints(P, 'hind', 0, 21).outer;
      hp.forEach((p) => spot(ctx, p[0], p[1], 3.2, 'rgba(243,215,163,.85)'));
      eyespot(ctx, 346 + (rnd() - 0.5) * 4, 386 + (rnd() - 0.5) * 4, 64, { ring: pal.light, inner1: '#7db4ff', inner2: '#7240dd', ringRatio: 0.68, ringWidth: 0.22, pupil: 0.26 });
      eyespot(ctx, 252, 450, 27, { ring: pal.light, inner1: '#7db4ff', inner2: '#7240dd', ringRatio: 0.66, ringWidth: 0.24, pupil: 0.28 });

      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, '#dc5d2b'], [0.5, pal.base2], [1, '#8f2e1e']]);
        wash(ctx, 90, 240, 150, [[0, 'rgba(255,170,100,.34)'], [1, 'rgba(255,170,100,0)']]);
        veins(ctx, FORE_VEINS, 'rgba(243,215,163,.38)', 4.2);
        sprinkle(ctx, rnd, 12, 130, 140, 180, 150, 'rgba(60,25,15,.2)', 4, 9);
      });
      innerStroke(ctx, P.forePath, pal.dark, 30);
      innerStroke(ctx, P.forePath, pal.light, 7.5);
      const fp = marginPoints(P, 'fore', 0, 20).outer;
      fp.forEach((p) => spot(ctx, p[0], p[1], 3.2, 'rgba(243,215,163,.85)'));
      eyespot(ctx, 396 + (rnd() - 0.5) * 5, 140 + (rnd() - 0.5) * 5, 55, { ring: pal.light, inner1: '#8ab9ff', inner2: '#6c3ed6', ringRatio: 0.67, ringWidth: 0.23, pupil: 0.27 });
      eyespot(ctx, 286, 214, 21, { ring: pal.light, inner1: '#8ab9ff', inner2: '#6c3ed6', ringRatio: 0.64, ringWidth: 0.25, pupil: 0.3 });
    },
  },

  rajah: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 55, 250, 440, 470, [[0, pal.base1], [1, pal.base2]]);
        wash(ctx, 270, 350, 220, [[0, 'rgba(26,140,116,.42)'], [1, 'rgba(26,140,116,0)']]);
        veins(ctx, HIND_VEINS, 'rgba(0,0,0,.4)', 3.4);
        // Emerald rays
        const g = linGrad(ctx, 190, 250, 455, 440, [[0, '#09b87c'], [0.55, '#1cf2a2'], [1, '#5affc5']]);
        curve(ctx, 'M 196 258 C 292 278 378 328 446 428', g, 46 + rnd() * 4);
        curve(ctx, 'M 228 270 C 306 288 372 332 426 408', 'rgba(190,255,235,.8)', 9);
        curve(ctx, 'M 172 302 C 254 336 316 396 354 474', '#12cf90', 22);
        curve(ctx, 'M 320 280 C 380 310 428 356 458 410', 'rgba(20,225,155,.9)', 14);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        curve(ctx, 'M 130 310 C 240 322 340 372 418 456', 'rgba(90,255,205,.16)', 32);
        ctx.restore();
        wash(ctx, 486, 42, 110, [[0, 'rgba(4,9,8,.9)'], [1, 'rgba(4,9,8,0)']]);
      });
      innerStroke(ctx, P.hindPath, pal.dark, 8);
      borderDots(ctx, P, 'hind', { outerColor: '#f2fff9', outerR: 4.3, inner: false, jitter: 0.5, rnd });
      // inner row of emerald pinpricks
      marginPoints(P, 'hind', 0, 0).inner.forEach((p, i) => {
        if (i % 2 === 0) spot(ctx, p[0], p[1], 3.2, 'rgba(70,255,190,.9)');
      });

      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, pal.base1], [0.55, '#111c1b'], [1, pal.base2]]);
        wash(ctx, 300, 168, 230, [[0, 'rgba(24,120,104,.46)'], [1, 'rgba(24,120,104,0)']]);
        veins(ctx, FORE_VEINS, 'rgba(0,0,0,.4)', 3.4);
        const g = linGrad(ctx, 100, 255, 476, 50, [[0, '#0a9a6c'], [0.5, '#1cf2a2'], [1, '#5affc5']]);
        curve(ctx, 'M 104 252 C 236 220 360 152 476 50', g, 58);
        curve(ctx, 'M 140 246 C 250 216 355 160 454 76', 'rgba(200,255,238,.82)', 12);
        curve(ctx, 'M 148 286 C 264 266 372 224 464 158', '#12c98d', 20);
        curve(ctx, 'M 188 232 C 300 196 386 144 456 92', 'rgba(10,190,130,.8)', 12);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        curve(ctx, 'M 120 262 C 250 226 360 162 462 72', 'rgba(90,255,205,.2)', 30);
        ctx.restore();
        wash(ctx, 486, 42, 112, [[0, 'rgba(4,9,8,.93)'], [0.55, 'rgba(4,9,8,.55)'], [1, 'rgba(4,9,8,0)']]);
      });
      innerStroke(ctx, P.forePath, pal.dark, 10);
      borderDots(ctx, P, 'fore', { outerColor: '#f2fff9', outerR: 4.4, inner: false, jitter: 0.5, rnd });
      marginPoints(P, 'fore', 0, 0).inner.forEach((p, i) => {
        if (i % 2 === 0) spot(ctx, p[0], p[1], 3.2, 'rgba(70,255,190,.9)');
      });
    },
  },

  kaiser: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 55, 250, 440, 470, [[0, '#199f6d'], [0.5, '#63d169'], [1, '#b7e35b']]);
        wash(ctx, 340, 380, 205, [[0, 'rgba(255,221,96,.62)'], [0.55, 'rgba(255,215,80,.22)'], [1, 'rgba(255,215,80,0)']]);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        curve(ctx, 'M 120 302 C 240 312 350 372 420 442', 'rgba(255,246,180,.26)', 30);
        curve(ctx, 'M 200 274 C 296 300 376 354 440 422', 'rgba(210,255,170,.16)', 16);
        ctx.restore();
        veins(ctx, HIND_VEINS, 'rgba(6,58,42,.55)', 4.2);
        wash(ctx, 486, 42, 105, [[0, 'rgba(5,38,28,.85)'], [1, 'rgba(5,38,28,0)']]);
      });
      innerStroke(ctx, P.hindPath, pal.dark, 22);
      borderDots(ctx, P, 'hind', { outerColor: pal.light, outerR: 5.2, inner: false, jitter: 0.5, rnd });
      // Rosy-pink jewels near the tails
      const spots = [
        [358, 456, 19, 13, -0.45], [392, 432, 12, 8, -0.75], [406, 466, 10, 7, -0.25],
      ];
      spots.forEach(([x, y, rx, ry, rot]) => {
        spot(ctx, x, y + 1, rx + 4, 'rgba(255,246,200,.85)', null, 0, ry + 4, rot);
        spot(ctx, x, y, rx, pal.spot, null, 0, ry, rot);
        spot(ctx, x - 3, y - 3, rx * 0.28, 'rgba(255,210,230,.75)', null, 0, ry * 0.3, rot);
      });

      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, '#4fd273'], [0.5, '#17a873'], [1, '#0c8f68']]);
        wash(ctx, 430, 90, 200, [[0, 'rgba(255,222,92,.7)'], [0.55, 'rgba(255,215,80,.24)'], [1, 'rgba(255,215,80,0)']]);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        curve(ctx, 'M 150 226 C 260 160 360 112 458 62', 'rgba(255,238,150,.28)', 32);
        ctx.restore();
        veins(ctx, FORE_VEINS, 'rgba(6,58,42,.55)', 4.2);
        // Golden imperial sash
        curve(ctx, 'M 166 278 C 278 228 376 160 466 78', pal.accent, 34 + rnd() * 3);
        curve(ctx, 'M 176 274 C 282 226 374 162 456 88', 'rgba(255,247,190,.78)', 8);
        wash(ctx, 484, 44, 120, [[0, 'rgba(5,38,28,.92)'], [0.55, 'rgba(5,42,30,.55)'], [1, 'rgba(5,42,30,0)']]);
      });
      innerStroke(ctx, P.forePath, pal.dark, 23);
      borderDots(ctx, P, 'fore', { outerColor: pal.light, outerR: 5.4, inner: false, jitter: 0.5, rnd });
      marginPoints(P, 'fore', 0, 0).inner.forEach((p, i) => {
        if (i % 2 === 0) spot(ctx, p[0], p[1], 2.8, 'rgba(255,238,150,.85)');
      });
    },
  },

  queen: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 55, 250, 440, 470, [[0, '#102626'], [0.6, '#0a1919'], [1, '#071111']]);
        wash(ctx, 300, 352, 246, [[0, 'rgba(46,232,192,.65)'], [0.5, 'rgba(20,120,120,.36)'], [1, 'rgba(20,120,120,0)']]);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        curve(ctx, 'M 118 308 C 250 328 360 380 422 442', 'rgba(120,255,228,.24)', 34);
        curve(ctx, 'M 190 272 C 290 292 372 334 444 408', 'rgba(110,220,255,.16)', 18);
        ctx.restore();
        // Golden-cream royal band
        const g = linGrad(ctx, 260, 260, 420, 470, [[0, '#fff5cf'], [0.5, '#ffe59a'], [1, '#ffd15a']]);
        curve(ctx, 'M 264 256 C 350 288 408 356 402 448', g, 60);
        curve(ctx, 'M 286 264 C 352 294 394 352 390 426', 'rgba(255,255,235,.55)', 9);
        // dark veins cutting through the band
        curve(ctx, 'M 300 272 C 346 310 368 366 372 440', 'rgba(8,24,24,.34)', 4.5);
        curve(ctx, 'M 274 298 C 330 326 372 382 388 452', 'rgba(8,24,24,.3)', 4);
        wash(ctx, 486, 42, 110, [[0, 'rgba(3,9,9,.92)'], [1, 'rgba(3,9,9,0)']]);
      });
      innerStroke(ctx, P.hindPath, pal.dark, 20);
      borderDots(ctx, P, 'hind', { outerColor: pal.spot, outerR: 5.3, inner: false, jitter: 0.6, rnd });

      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, '#112827'], [0.55, '#0c1e1e'], [1, '#081414']]);
        wash(ctx, 368, 150, 262, [[0, 'rgba(48,234,194,.74)'], [0.48, 'rgba(22,136,132,.42)'], [1, 'rgba(22,136,132,0)']]);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        curve(ctx, 'M 146 230 C 258 162 368 102 470 46', 'rgba(130,255,236,.3)', 46);
        curve(ctx, 'M 228 190 C 310 140 382 100 456 62', 'rgba(220,255,246,.3)', 12);
        curve(ctx, 'M 190 260 C 292 224 372 184 442 134', 'rgba(80,200,255,.18)', 22);
        ctx.restore();
        veins(ctx, FORE_VEINS, 'rgba(0,0,0,.38)', 3.4);
        wash(ctx, 486, 44, 120, [[0, 'rgba(3,8,8,.95)'], [0.55, 'rgba(3,8,8,.62)'], [1, 'rgba(3,8,8,0)']]);
      });
      innerStroke(ctx, P.forePath, pal.dark, 21);
      clipped(ctx, P.forePath, () => {
        // Butter-cream crown markings
        const g = linGrad(ctx, 300, 60, 470, 180, [[0, '#fff5cf'], [1, '#ffd45c']]);
        spot(ctx, 398, 72, 34, g, null, 0, 12, -0.55);
        spot(ctx, 446, 118, 22, g, null, 0, 10, -0.45);
        spot(ctx, 348, 62, 20, g, null, 0, 8, -0.3);
        spot(ctx, 470, 158, 11, g, null, 0, 7, -0.2);
        curve(ctx, 'M 236 270 C 308 226 370 186 428 144', 'rgba(255,236,165,.92)', 21);
        curve(ctx, 'M 250 266 C 310 228 362 194 408 160', 'rgba(255,252,225,.65)', 5);
      });
      borderDots(ctx, P, 'fore', { outerColor: pal.spot, outerR: 5.6, inner: false, jitter: 0.6, rnd });
    },
  },
};

// ---------------------------------------------------------------------------
// Wing canvas cache
// ---------------------------------------------------------------------------
const wingCanvasCache = new Map();
const MAX_CACHE = 90;

export function getWingCanvas(speciesId, seed = 1) {
  const key = `${speciesId}:${seed}`;
  if (wingCanvasCache.has(key)) return wingCanvasCache.get(key);
  const species = SPECIES_BY_ID[speciesId];
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const shape = SHAPES[species.art.shape] ?? SHAPES.classic;
  const P = {
    ...shape,
    hindPath: new Path2D(shape.hindPath),
    forePath: new Path2D(shape.forePath),
  };
  const rnd = mulberry32((seed * 2654435761) >>> 0);
  const pal = varyPalette(species.art.palette, rnd);
  PATTERNS[species.art.pattern].draw(ctx, P, pal, rnd);
  if (wingCanvasCache.size > MAX_CACHE) {
    const first = wingCanvasCache.keys().next().value;
    wingCanvasCache.delete(first);
  }
  wingCanvasCache.set(key, canvas);
  return canvas;
}

// ---------------------------------------------------------------------------
// Sparkle glints
// ---------------------------------------------------------------------------
export function drawSparkle(ctx, x, y, r, color = '#ffe9a0', alpha = 1, rot = 0) {
  if (alpha <= 0.01 || r <= 0.1) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha *= alpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = radGrad(ctx, 0, 0, 0, r * 2.2, [[0, color], [0.35, color], [1, 'rgba(255,255,255,0)']]);
  ctx.globalAlpha *= 0.38;
  ctx.beginPath(); ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha /= 0.38;
  // four-point star
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const ang = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.17;
    const px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = color;
  ctx.shadowBlur = r * 0.9;
  ctx.fill();
  // diagonal tiny rays
  ctx.globalAlpha *= 0.7;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const ang = (i * Math.PI) / 4 + Math.PI / 4;
    const rad = i % 2 === 0 ? r * 0.58 : r * 0.12;
    const px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function sparkleLayout(seed) {
  const rnd = mulberry32((seed * 40503 + 77) >>> 0);
  return Array.from({ length: 16 }, () => ({
    ang: rnd() * Math.PI * 2,
    rad: 0.3 + rnd() * 0.2,
    lift: (rnd() - 0.5) * 0.34,
    size: 0.55 + rnd() * 0.65,
    phase: rnd() * Math.PI * 2,
    speed: 1.6 + rnd() * 2.4,
    rot: (rnd() - 0.5) * 0.8,
  }));
}

// ---------------------------------------------------------------------------
// Full butterfly portrait (top view). Options:
//   flapX    0.25..1  wing squeeze (1 = fully open)
//   sparkles number of glints (rarity-driven)
//   time     seconds, drives twinkle
//   glow     draw a soft halo behind
//   alpha    overall alpha
// ---------------------------------------------------------------------------
function resolveSpecies(x) {
  if (!x) return SPECIES[0];
  if (typeof x === 'string') return SPECIES_BY_ID[x];
  if (x.species) return x.species;
  if (x.speciesId) return SPECIES_BY_ID[x.speciesId];
  if (x.art) return x;
  return SPECIES[0];
}

export function drawButterfly(ctx, cx, cy, size, speciesOrBf, opts = {}) {
  const species = resolveSpecies(speciesOrBf);
  const seed = opts.seed ?? (typeof speciesOrBf === 'object' ? speciesOrBf.seed : undefined) ?? 1;
  const wing = getWingCanvas(species.id, seed);
  const art = species.art;
  const scale = art.scale ?? 1;
  // Portraits pass fit:true so big species (birdwings) never spill out of their canvas.
  const effectiveScale = opts.fit ? scale / Math.max(1, scale) : scale;
  const s = (size / 880) * effectiveScale * (opts.scale ?? 1);
  const rootY = cy - 29 * s;
  const flapX = opts.flapX ?? 1;
  const pal = art.palette;

  ctx.save();
  ctx.globalAlpha *= opts.alpha ?? 1;

  if (opts.glow) {
    const rarity = RARITIES[species.rarity];
    const gg = radGrad(ctx, cx, cy, 0, size * 0.62, [[0, hexA(rarity.color, 0.34)], [0.6, hexA(rarity.color, 0.1)], [1, hexA(rarity.color, 0)]]);
    ctx.fillStyle = gg;
    ctx.beginPath(); ctx.arc(cx, cy, size * 0.64, 0, Math.PI * 2); ctx.fill();
  }

  // Wings (right + mirrored left)
  for (const side of [1, -1]) {
    ctx.save();
    ctx.translate(cx, rootY);
    ctx.scale(side * s * flapX, s);
    ctx.drawImage(wing, -ROOT_X * 512, -ROOT_Y * 512);
    ctx.restore();
  }

  // Wing-root soft shadow for depth
  ctx.fillStyle = radGrad(ctx, cx, rootY + 12 * s, 0, 66 * s, [[0, 'rgba(20,12,10,.4)'], [1, 'rgba(20,12,10,0)']]);
  ctx.beginPath(); ctx.ellipse(cx, rootY + 12 * s, 30 * s, 74 * s, 0, 0, Math.PI * 2); ctx.fill();

  // Body
  const bodyDark = pal.dark.startsWith('#') ? pal.dark : '#1c1412';
  const bodyLight = shadeHex(bodyDark, 0.28);
  // abdomen
  ctx.save();
  ctx.translate(cx, rootY + 54 * s);
  ctx.rotate(0.035);
  const ab = ctx.createLinearGradient(-14 * s, 0, 14 * s, 0);
  ab.addColorStop(0, bodyDark); ab.addColorStop(0.45, bodyLight); ab.addColorStop(1, bodyDark);
  ctx.fillStyle = ab;
  ctx.beginPath(); ctx.ellipse(0, 0, 11 * s, 48 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.38)'; ctx.lineWidth = 1.6 * s;
  for (let i = -2; i <= 2; i += 1) {
    const yy = i * 12 * s;
    const half = 11 * s * Math.sqrt(Math.max(0, 1 - (yy / (48 * s)) ** 2));
    ctx.beginPath(); ctx.moveTo(-half * 0.85, yy); ctx.quadraticCurveTo(0, yy + 3 * s, half * 0.85, yy); ctx.stroke();
  }
  ctx.restore();
  // thorax
  ctx.fillStyle = radGrad(ctx, cx - 4 * s, rootY - 2 * s, 1 * s, 28 * s, [[0, bodyLight], [0.5, bodyDark], [1, bodyDark]]);
  ctx.beginPath(); ctx.ellipse(cx, rootY + 4 * s, 15.5 * s, 25 * s, 0, 0, Math.PI * 2); ctx.fill();
  // small fuzz strokes on thorax
  ctx.strokeStyle = 'rgba(255,235,200,.25)'; ctx.lineWidth = 1.3 * s; ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath(); ctx.moveTo(cx + i * 4.5 * s, rootY - 8 * s); ctx.lineTo(cx + i * 5.4 * s, rootY + 14 * s); ctx.stroke();
  }
  // royal dorsal stripe
  if (['queen', 'kaiser'].includes(art.pattern)) {
    ctx.fillStyle = pal.accent;
    ctx.beginPath(); ctx.ellipse(cx, rootY + 6 * s, 3.6 * s, 18 * s, 0, 0, Math.PI * 2); ctx.fill();
  }
  // head
  ctx.fillStyle = bodyDark;
  ctx.beginPath(); ctx.arc(cx, rootY - 31 * s, 13.5 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,215,.35)';
  ctx.beginPath(); ctx.ellipse(cx - 6.5 * s, rootY - 34 * s, 3.4 * s, 4.4 * s, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + 6.5 * s, rootY - 34 * s, 3.4 * s, 4.4 * s, -0.2, 0, Math.PI * 2); ctx.fill();
  // antennae
  ctx.strokeStyle = bodyDark; ctx.lineWidth = 2.6 * s; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * 4 * s, rootY - 41 * s);
    ctx.quadraticCurveTo(cx + side * 22 * s, rootY - 78 * s, cx + side * 42 * s, rootY - 90 * s);
    ctx.stroke();
    ctx.fillStyle = bodyDark;
    ctx.beginPath(); ctx.ellipse(cx + side * 45 * s, rootY - 92 * s, 4.6 * s, 2.8 * s, side * -0.45, 0, Math.PI * 2); ctx.fill();
  }

  // Sparkles for rare and above
  const sparkleCount = opts.sparkles ?? RARITIES[species.rarity].sparkle * 4;
  if (sparkleCount > 0) {
    const time = opts.time ?? 0;
    const layout = sparkleLayout(seed);
    const rarity = RARITIES[species.rarity];
    for (let i = 0; i < Math.min(sparkleCount, layout.length); i += 1) {
      const sp = layout[i];
      const tw = 0.5 + 0.5 * Math.sin(time * sp.speed + sp.phase);
      const px = cx + Math.cos(sp.ang) * size * sp.rad * 1.02 + Math.sin(time * 0.8 + sp.phase) * size * 0.014;
      const py = cy + sp.lift * size + Math.sin(sp.ang) * size * sp.rad * 0.64;
      drawSparkle(ctx, px, py, size * 0.042 * sp.size * (0.6 + tw * 0.6), i % 3 === 0 ? '#ffffff' : rarity.border, 0.25 + tw * 0.75, sp.rot + time * 0.25);
    }
  }

  ctx.restore();
}

function hexA(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

// ---------------------------------------------------------------------------
// DOM portrait helpers
// ---------------------------------------------------------------------------
export function renderPortrait(canvas, bf, opts = {}) {
  if (!canvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.round(opts.width ?? (rect.width || canvas.clientWidth || 160));
  const h = Math.round(opts.height ?? (rect.height || canvas.clientHeight || w));
  if (w <= 0 || h <= 0) return;
  const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
  if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const species = resolveSpecies(bf);
  const seed = (typeof bf === 'object' && bf.seed) ? bf.seed : 1;
  const rarity = RARITIES[species.rarity];
  const size = Math.min(w, h) * (opts.fill ?? 0.9);
  drawButterfly(ctx, w / 2 + (opts.offsetX ?? 0), h / 2 + (opts.offsetY ?? 0), size, species, {
    seed,
    flapX: opts.flapX ?? 1,
    sparkles: opts.sparkles ?? (rarity.sparkle > 0 ? rarity.sparkle * 5 : 0),
    time: opts.time ?? 0.8,
    glow: opts.glow ?? rarity.sparkle > 0,
    alpha: opts.alpha ?? 1,
    fit: true,
  });
}

/** Animated portrait for cards / encounter screens. */
export class PortraitLoop {
  constructor(canvas, getBf, opts = {}) {
    this.canvas = canvas;
    this.getBf = getBf; // () => bf or speciesId or null
    this.opts = opts;
    this.raf = 0;
    this.start = this.start.bind(this);
    this.tick = this.tick.bind(this);
    this.t0 = performance.now();
  }
  start() {
    cancelAnimationFrame(this.raf);
    this.t0 = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  tick(now) {
    const t = (now - this.t0) / 1000;
    const bf = this.getBf();
    const canvas = this.canvas;
    if (bf && canvas && canvas.isConnected) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = this.opts.width ?? (rect.width || 320), h = this.opts.height ?? (rect.height || 280);
      if (w > 0 && h > 0 && canvas.isConnected) {
        const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
        if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        const species = resolveSpecies(bf);
        const rarity = RARITIES[species.rarity];
        const speed = this.opts.flapSpeed ?? 5.2;
        const flapX = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * speed));
        const bob = Math.sin(t * 2.1) * h * 0.012;
        const size = Math.min(w, h) * (this.opts.fill ?? 0.84);
        drawButterfly(ctx, w / 2 + (this.opts.offsetX ?? 0), h / 2 + (this.opts.offsetY ?? 0) + bob, size, species, {
          seed: bf.seed,
          flapX,
          sparkles: this.opts.sparkles ?? (rarity.sparkle > 0 ? rarity.sparkle * 5 : 0),
          time: t,
          glow: this.opts.glow ?? rarity.sparkle > 0,
          fit: true,
        });
      }
    }
    this.raf = requestAnimationFrame(this.tick);
  }
}

export function raritySparkleCss(rarity, seed = 1) {
  // Returns style string for decorative CSS sparkles on cards.
  const rnd = mulberry32((seed * 9176 + rarity.rank * 31) >>> 0);
  const n = rarity.sparkle * 3;
  const parts = [];
  for (let i = 0; i < n; i += 1) {
    const x = 8 + rnd() * 84, y = 8 + rnd() * 84, s = 5 + rnd() * 8, d = (rnd() * 1.8).toFixed(2);
    parts.push(`--sx:${x.toFixed(1)}%;--sy:${y.toFixed(1)}%;--ss:${s.toFixed(1)}px;--sd:${d}s;`);
  }
  return parts;
}

export { SHAPES, WING_DIRECT };

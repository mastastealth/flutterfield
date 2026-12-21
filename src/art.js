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
  // Swept-back hawkmoth silhouette: long triangular forewings, compact hindwings, no tails.
  hawk: {
    hindPath: 'M 58 236 C 150 226, 250 250, 300 292 C 352 334, 362 410, 330 448 C 292 486, 200 476, 152 442 C 98 400, 64 320, 56 264 Z',
    forePath: 'M 56 242 C 90 130, 250 30, 478 18 C 506 20, 514 52, 496 86 C 468 190, 418 300, 352 364 C 290 356, 160 318, 56 242 Z',
    foreCenter: [268, 186],
    hindCenter: [208, 374],
    foreDots: [
      { c: [478, 18, 506, 20, 514, 52, 496, 86], n: 2, inset: 17 },
      { c: [496, 86, 468, 190, 418, 300, 352, 364], n: 5, inset: 15 },
    ],
    hindDots: [
      { c: [300, 292, 352, 334, 362, 410, 330, 448], n: 2, inset: 15 },
      { c: [330, 448, 292, 486, 200, 476, 152, 442], n: 2, inset: 15 },
      { c: [152, 442, 98, 400, 64, 320, 56, 264], n: 1, inset: 16 },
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

  // ------------------------------------------------------------- MOTHS
  ermine: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 50, 250, 440, 470, [[0, pal.base1], [0.6, pal.base2], [1, '#e9e3d4']]);
        wash(ctx, 90, 250, 170, [[0, 'rgba(255,255,255,.85)'], [1, 'rgba(255,255,255,0)']]);
        veins(ctx, HIND_VEINS, 'rgba(130,126,112,.28)', 2.5);
      });
      innerStroke(ctx, P.hindPath, 'rgba(120,114,104,.35)', 6);
      clipped(ctx, P.hindPath, () => {
        marginPoints(P, 'hind', 38).outer.forEach((p, i) => spot(ctx, p[0], p[1], (i % 2 ? 5.2 : 6.8) * (0.85 + rnd() * 0.3), pal.spot));
        marginPoints(P, 'hind', 68).outer.forEach((p, i) => { if (i % 2 === 0) spot(ctx, p[0], p[1], 4.2, pal.spot); });
        spot(ctx, 232, 326, 8, pal.spot);
      });
      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, pal.base1], [0.55, '#fbf8ef'], [1, pal.base2]]);
        wash(ctx, 95, 242, 160, [[0, 'rgba(255,255,255,.9)'], [1, 'rgba(255,255,255,0)']]);
        veins(ctx, FORE_VEINS, 'rgba(130,126,112,.26)', 2.5);
      });
      innerStroke(ctx, P.forePath, 'rgba(120,114,104,.32)', 5.5);
      clipped(ctx, P.forePath, () => {
        marginPoints(P, 'fore', 40).outer.forEach((p, i) => spot(ctx, p[0], p[1], (i < 2 ? 6.6 : 5.4) * (0.85 + rnd() * 0.3), pal.spot));
        wash(ctx, 494, 42, 62, [[0, 'rgba(43,43,49,.55)'], [1, 'rgba(43,43,49,0)']]);
        spot(ctx, 292, 168, 13, pal.spot, null, 0, 18, -0.5);
        spot(ctx, 288, 162, 3.5, 'rgba(255,255,255,.75)');
        spot(ctx, 228, 206, 7.5, 'rgba(45,45,51,.75)');
        spot(ctx, 352, 210, 5, pal.spot);
        spot(ctx, 196, 150, 4.5, pal.spot);
      });
    },
  },

  quaker: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 55, 250, 440, 470, [[0, '#7a6045'], [0.55, pal.base1], [1, pal.base2]]);
        wash(ctx, 420, 430, 190, [[0, 'rgba(232,214,183,.55)'], [1, 'rgba(232,214,183,0)']]);
        veins(ctx, HIND_VEINS, 'rgba(52,38,24,.36)', 4);
        curve(ctx, 'M 150 300 C 230 320 300 370 350 460', 'rgba(74,57,42,.5)', 8);
        curve(ctx, 'M 118 286 C 205 288 292 330 388 412', 'rgba(241,227,198,.5)', 5);
        curve(ctx, 'M 190 262 C 280 282 352 326 420 400', 'rgba(74,57,42,.35)', 4);
        spot(ctx, 232, 330, 9, 'rgba(46,35,26,.75)', pal.light, 2.5, 12, -0.3);
      });
      innerStroke(ctx, P.hindPath, pal.accent, 8);
      borderDots(ctx, P, 'hind', { outerColor: 'rgba(241,227,198,.8)', outerR: 3.4, inner: false, jitter: 0.6, rnd });
      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, '#7b6147'], [0.45, pal.base1], [1, '#9a7e5d']]);
        wash(ctx, 478, 60, 160, [[0, 'rgba(46,34,23,.86)'], [0.6, 'rgba(60,44,29,.4)'], [1, 'rgba(60,44,29,0)']]);
        wash(ctx, 210, 240, 130, [[0, 'rgba(241,227,198,.34)'], [1, 'rgba(241,227,198,0)']]);
        veins(ctx, FORE_VEINS, 'rgba(52,38,24,.34)', 3.6);
        curve(ctx, 'M 120 262 C 210 228 290 190 350 112', 'rgba(241,227,198,.6)', 6);
        curve(ctx, 'M 136 276 C 224 246 306 200 370 124', 'rgba(74,57,42,.55)', 4.5);
        curve(ctx, 'M 250 294 C 320 250 380 188 440 126', 'rgba(241,227,198,.45)', 4);
        spot(ctx, 286, 180, 15, 'rgba(46,34,23,.82)', pal.light, 3, 22, -0.5);
        spot(ctx, 283, 178, 5, 'rgba(214,185,141,.6)', null, 0, 8, -0.5);
        spot(ctx, 216, 206, 9, 'rgba(46,34,23,.7)', 'rgba(241,227,198,.8)', 2.2);
        curve(ctx, 'M 420 46 C 438 90 448 136 444 182', 'rgba(241,227,198,.55)', 5);
        curve(ctx, 'M 462 54 C 474 92 476 128 468 160', 'rgba(241,227,198,.35)', 3.5);
      });
      innerStroke(ctx, P.forePath, pal.accent, 9);
      borderDots(ctx, P, 'fore', { outerColor: 'rgba(241,227,198,.8)', outerR: 3.4, inner: false, jitter: 0.6, rnd });
    },
  },

  rosymaple: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 50, 250, 440, 470, [[0, '#ffe37a'], [0.36, '#ffd45a'], [1, pal.base2]]);
        wash(ctx, 416, 424, 232, [[0, 'rgba(240,102,152,.97)'], [0.52, 'rgba(240,102,152,.85)'], [1, 'rgba(240,102,152,0)']]);
        wash(ctx, 110, 280, 120, [[0, 'rgba(255,248,200,.6)'], [1, 'rgba(255,248,200,0)']]);
        veins(ctx, HIND_VEINS, 'rgba(170,84,72,.3)', 4);
        curve(ctx, 'M 150 300 C 245 322 330 378 388 470', 'rgba(255,246,205,.6)', 12);
        curve(ctx, 'M 170 280 C 260 306 340 356 402 438', 'rgba(240,102,152,.6)', 9);
      });
      innerStroke(ctx, P.hindPath, pal.accent, 20);
      innerStroke(ctx, P.hindPath, '#ffc0d3', 5);
      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, '#ffe37a'], [0.48, '#ffd45a'], [1, '#ffca44']]);
        wash(ctx, 56, 250, 190, [[0, 'rgba(240,102,152,.98)'], [0.52, 'rgba(240,102,152,.86)'], [1, 'rgba(240,102,152,0)']]);
        wash(ctx, 486, 52, 180, [[0, 'rgba(240,102,152,.98)'], [0.5, 'rgba(240,102,152,.84)'], [1, 'rgba(240,102,152,0)']]);
        curve(ctx, 'M 254 34 C 300 122 286 228 232 304', pal.accent, 40);
        curve(ctx, 'M 250 34 C 292 122 278 224 226 300', 'rgba(255,176,202,.75)', 10);
        wash(ctx, 320, 190, 150, [[0, 'rgba(255,236,150,.5)'], [1, 'rgba(255,236,150,0)']]);
        veins(ctx, FORE_VEINS, 'rgba(170,84,72,.26)', 3.6);
        spot(ctx, 300, 178, 9, 'rgba(140,60,74,.5)');
        curve(ctx, 'M 110 262 C 195 232 270 210 330 170', 'rgba(255,248,205,.5)', 8);
      });
      innerStroke(ctx, P.forePath, pal.accent, 22);
      innerStroke(ctx, P.forePath, '#ffc0d3', 6);
      clipped(ctx, P.forePath, () => {
        marginPoints(P, 'fore', 0, 0).outer.forEach((p, i) => {
          const dx = P.foreCenter[0] - p[0], dy = P.foreCenter[1] - p[1], l = Math.hypot(dx, dy) || 1;
          const bx = p[0] + (dx / l) * 22, by = p[1] + (dy / l) * 22;
          ctx.strokeStyle = i % 2 ? 'rgba(255,224,235,.65)' : 'rgba(255,206,224,.5)';
          ctx.lineWidth = 3.2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + (dx / l) * 10 + (rnd() - 0.5) * 6, by + (dy / l) * 10 + (rnd() - 0.5) * 6); ctx.stroke();
        });
      });
    },
  },

  gardentiger: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 50, 250, 440, 470, [[0, '#f06d3e'], [0.5, '#e5502f'], [1, '#f39a38']]);
        wash(ctx, 320, 380, 190, [[0, 'rgba(255,196,92,.5)'], [1, 'rgba(255,196,92,0)']]);
        marginPoints(P, 'hind', 34).outer.forEach((p, i) => spot(ctx, p[0], p[1], (i % 2 ? 14 : 17) * (0.9 + rnd() * 0.2), '#1d2338'));
        marginPoints(P, 'hind', 74).outer.forEach((p, i) => { if (i % 2 === 0) spot(ctx, p[0], p[1], 11, '#1d2338'); });
        spot(ctx, 236, 334, 13, '#1d2338');
        spot(ctx, 231, 329, 3.5, 'rgba(130,160,255,.55)');
      });
      innerStroke(ctx, P.hindPath, '#151a2c', 10);
      borderDots(ctx, P, 'hind', { outerColor: 'rgba(255,225,190,.85)', outerR: 4.2, inner: false, jitter: 0.7, rnd });
      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, '#3a251b'], [0.5, pal.base1], [1, pal.base2]]);
        wash(ctx, 450, 60, 170, [[0, 'rgba(30,18,12,.8)'], [1, 'rgba(30,18,12,0)']]);
        veins(ctx, FORE_VEINS, 'rgba(28,17,12,.4)', 3.6);
        curve(ctx, 'M 252 34 C 264 118 236 202 190 300', pal.accent, 36);
        curve(ctx, 'M 356 26 C 372 110 356 190 308 276', '#f6ecd8', 26);
        curve(ctx, 'M 438 26 C 454 92 446 152 420 216', pal.accent, 20);
        curve(ctx, 'M 292 70 C 300 120 292 160 278 198', pal.base2, 18);
        curve(ctx, 'M 388 82 C 394 122 390 152 378 182', pal.base2, 14);
        curve(ctx, 'M 224 150 C 232 182 228 208 216 236', pal.base1, 13);
        spot(ctx, 462, 78, 24, pal.accent, null, 0, 16, -0.5);
        spot(ctx, 430, 118, 15, pal.accent, null, 0, 11, -0.6);
        spot(ctx, 300, 202, 10, 'rgba(240,226,196,.82)');
        spot(ctx, 222, 232, 7, 'rgba(240,226,196,.7)');
        wash(ctx, 120, 250, 180, [[0, 'rgba(52,34,24,.55)'], [1, 'rgba(52,34,24,0)']]);
      });
      innerStroke(ctx, P.forePath, pal.dark, 13);
      innerStroke(ctx, P.forePath, 'rgba(240,226,196,.45)', 4);
    },
  },

  luna: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 50, 250, 440, 470, [[0, '#7ed684'], [0.48, '#a4ea8f'], [1, '#c8f69a']]);
        wash(ctx, 330, 390, 200, [[0, 'rgba(228,255,190,.5)'], [1, 'rgba(228,255,190,0)']]);
        wash(ctx, 90, 260, 130, [[0, 'rgba(240,255,220,.45)'], [1, 'rgba(240,255,220,0)']]);
        veins(ctx, HIND_VEINS, 'rgba(240,255,205,.6)', 5);
        veins(ctx, HIND_VEINS, 'rgba(61,143,94,.35)', 2);
        curve(ctx, 'M 86 238 C 190 224 300 248 384 290', 'rgba(160,86,124,.8)', 10);
        curve(ctx, 'M 110 246 C 210 236 300 258 372 292', 'rgba(255,206,222,.55)', 3.5);
        curve(ctx, 'M 170 300 C 240 300 300 340 340 420', 'rgba(61,143,94,.3)', 4);
        eyespot(ctx, 256, 342, 23, { outer: '#1e4a3a', ring: pal.spot, inner1: '#fff3b0', inner2: '#6dce7b', ringRatio: 0.67, ringWidth: 0.2, pupil: 0.28 });
      });
      innerStroke(ctx, P.hindPath, pal.base1, 11);
      innerStroke(ctx, P.hindPath, 'rgba(247,255,217,.9)', 4);
      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 70, [[0, '#84d886'], [0.5, '#a9ec90'], [1, '#c3f59a']]);
        wash(ctx, 300, 160, 220, [[0, 'rgba(238,255,205,.45)'], [1, 'rgba(238,255,205,0)']]);
        veins(ctx, FORE_VEINS, 'rgba(242,255,210,.62)', 5);
        veins(ctx, FORE_VEINS, 'rgba(61,143,94,.32)', 2.2);
        curve(ctx, 'M 70 236 C 180 130 310 68 470 30', 'rgba(80,74,44,.45)', 18);
        curve(ctx, 'M 76 228 C 188 122 316 62 462 30', 'rgba(156,84,120,.85)', 9);
        curve(ctx, 'M 105 214 C 208 126 320 76 446 48', 'rgba(255,210,225,.45)', 3.5);
        curve(ctx, 'M 220 292 C 280 248 330 196 370 120', 'rgba(61,143,94,.3)', 4);
        eyespot(ctx, 392, 128, 24, { outer: '#1e4a3a', ring: pal.spot, inner1: '#fff3b0', inner2: '#6dce7b', ringRatio: 0.67, ringWidth: 0.2, pupil: 0.28 });
      });
      innerStroke(ctx, P.forePath, pal.base2, 11);
      innerStroke(ctx, P.forePath, 'rgba(247,255,217,.9)', 4.5);
    },
  },

  deathshead: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 50, 250, 440, 470, [[0, '#d59a32'], [0.5, '#e7b344'], [1, '#c58a2c']]);
        wash(ctx, 300, 350, 170, [[0, 'rgba(255,222,120,.45)'], [1, 'rgba(255,222,120,0)']]);
        curve(ctx, 'M 96 282 C 190 316 268 388 322 468', 'rgba(28,17,11,.86)', 28);
        curve(ctx, 'M 128 252 C 214 290 292 354 344 430', 'rgba(28,17,11,.7)', 13);
        curve(ctx, 'M 160 250 C 236 280 300 326 356 392', 'rgba(90,62,30,.5)', 6);
        veins(ctx, HIND_VEINS, 'rgba(70,44,20,.35)', 3);
        spot(ctx, 250, 332, 7, 'rgba(246,228,189,.7)', null, 0, 10, -0.3);
      });
      innerStroke(ctx, P.hindPath, pal.dark, 15);
      borderDots(ctx, P, 'hind', { outerColor: pal.accent, outerR: 4.6, inner: false, jitter: 0.6, rnd });
      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 60, 250, 470, 90, [[0, '#3f2a1c'], [0.46, pal.base1], [1, '#8b673f']]);
        wash(ctx, 360, 165, 180, [[0, 'rgba(231,185,76,.42)'], [1, 'rgba(231,185,76,0)']]);
        wash(ctx, 486, 50, 140, [[0, 'rgba(22,14,9,.78)'], [1, 'rgba(22,14,9,0)']]);
        veins(ctx, FORE_VEINS, 'rgba(24,15,10,.45)', 3.8);
        curve(ctx, 'M 122 276 C 232 240 326 192 452 156', 'rgba(26,17,11,.5)', 9);
        curve(ctx, 'M 140 236 C 246 186 336 132 474 92', 'rgba(26,17,11,.42)', 6);
        curve(ctx, 'M 216 70 C 250 144 292 212 368 300', 'rgba(231,185,76,.62)', 18);
        curve(ctx, 'M 306 44 C 340 124 380 200 416 288', 'rgba(246,228,189,.3)', 10);
        curve(ctx, 'M 352 160 C 410 144 454 150 492 176', 'rgba(26,17,11,.45)', 7);
        curve(ctx, 'M 180 150 C 248 132 296 138 338 154', 'rgba(26,17,11,.35)', 5);
        spot(ctx, 282, 190, 11, 'rgba(24,15,10,.78)', pal.light, 2.4, 17, -0.55);
        spot(ctx, 236, 214, 6, 'rgba(246,228,189,.55)');
      });
      innerStroke(ctx, P.forePath, pal.dark, 14);
      borderDots(ctx, P, 'fore', { outerColor: pal.accent, outerR: 5, inner: false, jitter: 0.6, rnd });
    },
  },

  sunset: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        ctx.fillStyle = radGrad(ctx, 240, 350, 20, 340, [[0, '#22e0a8'], [0.45, '#0e9890'], [1, '#0a5866']]);
        ctx.fillRect(0, 0, 512, 512);
        wash(ctx, 270, 340, 170, [[0, 'rgba(170,255,230,.45)'], [1, 'rgba(170,255,230,0)']]);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        curve(ctx, 'M 120 300 C 230 312 320 370 400 456', 'rgba(120,255,220,.24)', 32);
        ctx.restore();
        veins(ctx, HIND_VEINS, 'rgba(4,26,28,.45)', 3.6);
      });
      innerStroke(ctx, P.hindPath, pal.dark, 98);
      innerStroke(ctx, P.hindPath, pal.accent, 86);
      innerStroke(ctx, P.hindPath, '#20d7a2', 70);
      innerStroke(ctx, P.hindPath, '#ff8a3a', 40);
      innerStroke(ctx, P.hindPath, pal.light, 15);
      innerStroke(ctx, P.hindPath, '#15151f', 10);
      borderDots(ctx, P, 'hind', { outerColor: '#fff6dd', outerR: 4.8, inner: false, jitter: 0.6, rnd });
      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 70, [[0, '#143c40'], [0.5, '#0c252b'], [1, '#0a1a20']]);
        wash(ctx, 300, 160, 200, [[0, 'rgba(28,150,130,.55)'], [1, 'rgba(28,150,130,0)']]);
        curve(ctx, 'M 196 58 C 306 72 400 52 480 34', '#fff2b8', 17);
        curve(ctx, 'M 164 106 C 288 116 394 88 490 64', pal.accent, 28);
        curve(ctx, 'M 140 160 C 276 166 388 132 492 98', '#ff8a3a', 15);
        curve(ctx, 'M 128 206 C 262 214 372 180 486 138', '#2ce2ae', 46);
        curve(ctx, 'M 126 204 C 258 212 368 178 480 140', 'rgba(190,255,236,.75)', 11);
        curve(ctx, 'M 128 246 C 250 252 356 222 474 180', '#ffcf5c', 22);
        curve(ctx, 'M 150 280 C 260 284 366 254 468 216', '#1aa39d', 20);
        curve(ctx, 'M 160 292 C 262 294 350 274 438 246', 'rgba(255,206,140,.7)', 8);
        veins(ctx, FORE_VEINS, 'rgba(5,18,22,.62)', 4.4);
        sprinkle(ctx, rnd, 10, 290, 100, 150, 160, 'rgba(255,247,214,.4)', 1.6, 3.6);
        wash(ctx, 494, 40, 110, [[0, 'rgba(5,12,18,.9)'], [1, 'rgba(5,12,18,0)']]);
      });
      innerStroke(ctx, P.forePath, pal.dark, 26);
      innerStroke(ctx, P.forePath, pal.accent, 12);
      innerStroke(ctx, P.forePath, '#15151f', 8);
      borderDots(ctx, P, 'fore', { outerColor: '#fff6dd', outerR: 4.8, inner: false, jitter: 0.6, rnd });
    },
  },

  comet: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 50, 250, 440, 470, [[0, '#ffe071'], [0.5, '#ffb84a'], [1, '#f88c44']]);
        wash(ctx, 420, 420, 190, [[0, 'rgba(240,98,126,.6)'], [0.6, 'rgba(240,98,126,.26)'], [1, 'rgba(240,98,126,0)']]);
        wash(ctx, 100, 270, 130, [[0, 'rgba(255,245,190,.55)'], [1, 'rgba(255,245,190,0)']]);
        veins(ctx, HIND_VEINS, 'rgba(255,246,214,.55)', 4.5);
        veins(ctx, HIND_VEINS, 'rgba(150,70,36,.28)', 2);
        curve(ctx, 'M 400 302 C 376 360 368 426 384 492', 'rgba(240,98,126,.55)', 22);
        curve(ctx, 'M 88 238 C 190 228 302 250 384 292', 'rgba(240,98,126,.8)', 11);
        curve(ctx, 'M 114 246 C 206 238 296 258 372 292', 'rgba(255,238,214,.55)', 4);
        eyespot(ctx, 256, 342, 25, { outer: '#5a2418', ring: pal.light, inner1: '#ffe071', inner2: pal.accent, ringRatio: 0.68, ringWidth: 0.22, pupil: 0.27 });
      });
      innerStroke(ctx, P.hindPath, pal.accent, 20);
      innerStroke(ctx, P.hindPath, pal.light, 6);
      innerStroke(ctx, P.hindPath, 'rgba(255,220,140,.75)', 2.5);
      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, '#ffe57c'], [0.5, '#ffc34e'], [1, '#f99a44']]);
        wash(ctx, 472, 60, 165, [[0, 'rgba(240,98,126,.7)'], [0.6, 'rgba(240,98,126,.3)'], [1, 'rgba(240,98,126,0)']]);
        wash(ctx, 90, 240, 150, [[0, 'rgba(255,248,200,.6)'], [1, 'rgba(255,248,200,0)']]);
        veins(ctx, FORE_VEINS, 'rgba(255,246,214,.55)', 4.6);
        veins(ctx, FORE_VEINS, 'rgba(150,70,36,.28)', 2);
        curve(ctx, 'M 72 232 C 186 128 314 66 468 30', pal.accent, 16);
        curve(ctx, 'M 96 220 C 200 132 316 78 448 46', 'rgba(255,238,214,.55)', 4.5);
        curve(ctx, 'M 290 36 C 326 128 308 234 250 306', 'rgba(240,98,126,.52)', 22);
        curve(ctx, 'M 288 38 C 320 124 302 226 248 298', 'rgba(255,238,214,.5)', 5);
        curve(ctx, 'M 150 264 C 230 228 300 190 354 128', 'rgba(150,70,36,.28)', 4);
        eyespot(ctx, 392, 128, 25, { outer: '#5a2418', ring: pal.light, inner1: '#ffe071', inner2: pal.accent, ringRatio: 0.68, ringWidth: 0.22, pupil: 0.27 });
      });
      innerStroke(ctx, P.forePath, pal.accent, 21);
      innerStroke(ctx, P.forePath, pal.light, 6);
      innerStroke(ctx, P.forePath, 'rgba(255,220,140,.78)', 2.5);
    },
  },

  atlas: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 55, 250, 450, 460, [[0, '#8f4026'], [0.45, '#bd5d30'], [1, '#7b321f']]);
        wash(ctx, 350, 390, 210, [[0, 'rgba(236,132,72,.5)'], [1, 'rgba(236,132,72,0)']]);
        veins(ctx, HIND_VEINS, 'rgba(36,17,12,.5)', 3.6);
        curve(ctx, 'M 150 280 C 244 306 330 352 394 430', 'rgba(241,223,185,.8)', 22);
        curve(ctx, 'M 120 316 C 214 350 286 402 334 478', 'rgba(241,223,185,.45)', 12);
        curve(ctx, 'M 190 262 C 280 286 352 322 420 384', 'rgba(36,17,12,.5)', 8);
        spot(ctx, 292, 352, 37, '#f4e2c3', '#2a130c', 8, 26, -0.52);
        spot(ctx, 292, 352, 22, 'rgba(255,250,236,.55)', null, 0, 14, -0.52);
        curve(ctx, 'M 270 352 C 286 344 304 346 322 338', 'rgba(42,19,12,.45)', 3.5);
        spot(ctx, 232, 442, 14, pal.dark, pal.light, 3.2);
        spot(ctx, 229, 439, 3.4, 'rgba(255,240,210,.85)');
      });
      innerStroke(ctx, P.hindPath, pal.dark, 24);
      innerStroke(ctx, P.hindPath, 'rgba(241,223,185,.55)', 5);
      borderDots(ctx, P, 'hind', { outerColor: pal.accent, outerR: 4.3, inner: false, jitter: 0.7, rnd });
      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, '#8f3f25'], [0.48, '#ad522c'], [1, '#64291a']]);
        wash(ctx, 330, 170, 200, [[0, 'rgba(236,132,72,.48)'], [1, 'rgba(236,132,72,0)']]);
        veins(ctx, FORE_VEINS, 'rgba(36,17,12,.5)', 3.6);
        curve(ctx, 'M 168 268 C 258 232 348 186 442 112', 'rgba(241,223,185,.8)', 16);
        curve(ctx, 'M 232 290 C 316 252 388 206 458 152', 'rgba(241,223,185,.55)', 8);
        curve(ctx, 'M 162 286 C 252 260 338 218 430 148', 'rgba(36,17,12,.5)', 8);
        spot(ctx, 286, 186, 44, '#f6e7ca', '#2a130c', 8, 27, -0.35);
        spot(ctx, 286, 186, 28, 'rgba(255,252,240,.6)', null, 0, 15, -0.35);
        curve(ctx, 'M 246 194 C 278 180 304 180 330 166', 'rgba(42,19,12,.45)', 3.5);
        // snake-head wingtip
        spot(ctx, 462, 62, 27, '#ecd3ac', '#2a130c', 4.5, 17, -0.42);
        spot(ctx, 449, 56, 4.5, pal.dark);
        spot(ctx, 474, 68, 3.6, pal.dark);
        curve(ctx, 'M 438 74 C 456 76 474 68 490 56', '#2a130c', 4.5);
        curve(ctx, 'M 430 44 C 444 34 458 30 474 30', 'rgba(236,211,172,.8)', 5);
      });
      innerStroke(ctx, P.forePath, pal.dark, 24);
      innerStroke(ctx, P.forePath, 'rgba(241,223,185,.55)', 5);
      borderDots(ctx, P, 'fore', { outerColor: pal.accent, outerR: 4.5, inner: false, jitter: 0.7, rnd });
    },
  },

  whitewitch: {
    draw(ctx, P, pal, rnd) {
      clipped(ctx, P.hindPath, () => {
        fillGrad(ctx, P.hindPath, 50, 250, 440, 470, [[0, '#fffdf8'], [0.5, '#f6f0e4'], [1, '#ded5c4']]);
        wash(ctx, 80, 270, 200, [[0, 'rgba(255,255,255,.8)'], [1, 'rgba(255,255,255,0)']]);
        wash(ctx, 440, 440, 180, [[0, 'rgba(128,120,106,.32)'], [1, 'rgba(128,120,106,0)']]);
        veins(ctx, HIND_VEINS, 'rgba(92,84,78,.28)', 3);
        curve(ctx, 'M 118 284 C 196 332 246 300 300 352 C 350 398 392 372 442 436', pal.accent, 8);
        curve(ctx, 'M 140 326 C 206 364 266 336 318 392 C 350 426 384 440 412 468', 'rgba(45,42,53,.55)', 4.5);
        curve(ctx, 'M 158 250 C 228 294 284 274 334 324 C 376 364 420 346 454 388', 'rgba(45,42,53,.36)', 4.5);
        spot(ctx, 230, 332, 16, 'rgba(45,42,53,.85)', pal.spot, 3.5);
        spot(ctx, 230, 332, 7, pal.base2);
        spot(ctx, 227, 329, 2.4, '#ffffff');
        sprinkle(ctx, rnd, 12, 260, 390, 180, 90, 'rgba(70,62,56,.22)', 1.3, 3.2);
      });
      innerStroke(ctx, P.hindPath, pal.accent, 10);
      innerStroke(ctx, P.hindPath, 'rgba(217,193,142,.8)', 3.5);
      borderDots(ctx, P, 'hind', { outerColor: 'rgba(58,54,66,.72)', outerR: 3.8, inner: false, jitter: 0.9, rnd });
      clipped(ctx, P.forePath, () => {
        fillGrad(ctx, P.forePath, 55, 245, 470, 80, [[0, '#fffefb'], [0.5, '#f7f1e6'], [1, '#e2dbcf']]);
        wash(ctx, 470, 58, 170, [[0, 'rgba(45,42,53,.42)'], [0.55, 'rgba(80,72,72,.18)'], [1, 'rgba(80,72,72,0)']]);
        wash(ctx, 110, 240, 160, [[0, 'rgba(255,255,255,.85)'], [1, 'rgba(255,255,255,0)']]);
        veins(ctx, FORE_VEINS, 'rgba(92,84,78,.25)', 3);
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = pal.accent; ctx.lineWidth = 9; ctx.globalAlpha = 0.92;
        ctx.stroke(new Path2D('M 252 40 C 236 72 224 96 236 114 C 258 130 288 122 298 142 C 278 168 262 190 276 206 C 300 224 326 216 338 238 C 322 262 310 282 326 296 C 342 310 356 306 366 318'));
        ctx.strokeStyle = 'rgba(45,42,53,.5)'; ctx.lineWidth = 4.5; ctx.globalAlpha = 1;
        ctx.stroke(new Path2D('M 196 48 C 186 78 176 98 190 114 C 210 128 232 126 242 148 C 226 170 214 188 228 206'));
        ctx.stroke(new Path2D('M 126 270 C 164 240 154 210 190 190 C 230 170 230 140 270 120'));
        ctx.restore();
        curve(ctx, 'M 356 54 C 346 86 356 112 384 124 C 414 136 426 160 420 190 C 408 226 424 250 452 262', 'rgba(45,42,53,.58)', 5.5);
        spot(ctx, 286, 184, 15, null, pal.accent, 5);
        spot(ctx, 294, 180, 6, pal.spot);
        sprinkle(ctx, rnd, 18, 300, 60, 150, 180, 'rgba(70,62,56,.24)', 1.4, 3.6);
        sprinkle(ctx, rnd, 14, 120, 180, 160, 130, 'rgba(70,62,56,.16)', 1.2, 3);
      });
      innerStroke(ctx, P.forePath, pal.accent, 10);
      innerStroke(ctx, P.forePath, 'rgba(217,193,142,.85)', 3.5);
      borderDots(ctx, P, 'fore', { outerColor: 'rgba(58,54,66,.72)', outerR: 3.8, inner: false, jitter: 0.9, rnd });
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

function drawSpecialCritter(ctx, cx, cy, size, species, opts = {}) {
  const pal = species.art.palette;
  const rarity = RARITIES[species.rarity];
  const seed = opts.seed ?? (typeof opts === 'object' ? 1 : 1);
  const time = opts.time ?? 0;
  const flap = opts.flapX ?? 1;
  ctx.save();
  ctx.globalAlpha *= opts.alpha ?? 1;

  if (opts.glow) {
    const gg = radGrad(ctx, cx, cy, 0, size * 0.64, [[0, hexA(rarity.color, 0.32)], [0.58, hexA(rarity.color, 0.1)], [1, hexA(rarity.color, 0)]]);
    ctx.fillStyle = gg;
    ctx.beginPath(); ctx.arc(cx, cy, size * 0.66, 0, Math.PI * 2); ctx.fill();
  }

  ctx.translate(cx, cy);
  const s = size / 232;
  ctx.scale(s, s);

  if (species.kind === 'snail') {
    const wob = Math.sin(time * 2.5 + 0.4) * 3.2;
    // ground shadow + glistening slime trail
    ctx.fillStyle = 'rgba(22,34,22,.16)';
    ctx.beginPath(); ctx.ellipse(0, 78, 68, 17, 0, 0, Math.PI * 2); ctx.fill();
    const trail = ctx.createLinearGradient(0, 56, 0, 118);
    trail.addColorStop(0, hexA(pal.light, 0.34)); trail.addColorStop(1, hexA(pal.light, 0));
    ctx.fillStyle = trail;
    ctx.beginPath(); ctx.ellipse(wob * 0.4, 92, 24, 34, 0, 0, Math.PI * 2); ctx.fill();

    // soft foot / body
    const bodyGrad = ctx.createLinearGradient(-34, -40, 34, 78);
    bodyGrad.addColorStop(0, shadeHex(pal.base1, 0.22));
    bodyGrad.addColorStop(0.55, pal.base1);
    bodyGrad.addColorStop(1, shadeHex(pal.base2, -0.08));
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = hexA(pal.dark, 0.55);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(wob * 0.5, -72);
    ctx.bezierCurveTo(28 + wob, -64, 30, -30, 34, 8);
    ctx.bezierCurveTo(38, 40, 26, 72, wob * 0.5, 78);
    ctx.bezierCurveTo(-26, 72, -38, 40, -34, 8);
    ctx.bezierCurveTo(-30, -30, -28 + wob, -64, wob * 0.5, -72);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // foot ripples
    ctx.strokeStyle = hexA(pal.light, 0.34); ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i += 1) {
      const yy = 16 + i * 13;
      ctx.beginPath(); ctx.moveTo(-20 + i * 2, yy); ctx.quadraticCurveTo(wob * 0.5, yy + 5, 20 - i * 2, yy); ctx.stroke();
    }

    // eye stalks (behind head)
    ctx.strokeStyle = shadeHex(pal.base2, -0.12);
    ctx.lineWidth = 8; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const sway = Math.sin(time * 2.2 + side) * 3.5;
      const ex = side * 24 + sway, ey = -106;
      ctx.beginPath();
      ctx.moveTo(side * 12, -66);
      ctx.quadraticCurveTo(side * 22 + sway * 0.4, -86, ex, ey);
      ctx.stroke();
      // eye bulb
      ctx.fillStyle = shadeHex(pal.base1, 0.18);
      ctx.beginPath(); ctx.arc(ex, ey, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = hexA(pal.dark, 0.5); ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#171411'; ctx.beginPath(); ctx.arc(ex + side * 1.5, ey - 1, 5.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(ex + side * 1.5 - 1.6, ey - 2.8, 1.9, 0, Math.PI * 2); ctx.fill();
    }

    // head
    const headGrad = ctx.createRadialGradient(-8, -68, 2, wob * 0.5, -58, 34);
    headGrad.addColorStop(0, shadeHex(pal.base1, 0.3));
    headGrad.addColorStop(0.65, pal.base1);
    headGrad.addColorStop(1, shadeHex(pal.base2, -0.05));
    ctx.fillStyle = headGrad;
    ctx.beginPath(); ctx.ellipse(wob * 0.5, -58, 27, 21, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = hexA(pal.dark, 0.5); ctx.lineWidth = 2.2; ctx.stroke();
    // tiny smile
    ctx.strokeStyle = hexA(pal.dark, 0.7); ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(wob * 0.5, -53, 9, 0.18 * Math.PI, 0.82 * Math.PI); ctx.stroke();

    // spiral shell
    const shellR = 63;
    const shellGrad = ctx.createRadialGradient(-22, -26, 5, 0, 4, shellR);
    shellGrad.addColorStop(0, shadeHex(pal.light, 0.18));
    shellGrad.addColorStop(0.32, shadeHex(pal.base1, 0.2));
    shellGrad.addColorStop(0.7, pal.base1);
    shellGrad.addColorStop(1, shadeHex(pal.base2, -0.1));
    ctx.fillStyle = shellGrad;
    ctx.beginPath(); ctx.arc(0, 2, shellR, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = hexA(pal.dark, 0.72); ctx.lineWidth = 3.2; ctx.stroke();
    // outer rim
    ctx.strokeStyle = hexA(pal.light, 0.5); ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 2, shellR - 8, 0.2, Math.PI * 0.95); ctx.stroke();
    // spiral whorl
    ctx.strokeStyle = hexA(pal.dark, 0.6); ctx.lineWidth = 5.2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 70; i += 1) {
      const a = (i / 70) * Math.PI * 5.4;
      const r = 5 + (i / 70) * 49;
      const x = Math.cos(a) * r, y = 2 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // coloured inner whorl highlight
    ctx.strokeStyle = hexA(pal.accent, 0.75); ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 8; i <= 58; i += 1) {
      const a = (i / 70) * Math.PI * 5.4;
      const r = 5 + (i / 70) * 49;
      const x = Math.cos(a) * r, y = 2 + Math.sin(a) * r;
      if (i === 8) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // glossy shell highlights and spots
    ctx.fillStyle = 'rgba(255,255,255,.38)';
    ctx.beginPath(); ctx.ellipse(-26, -28, 17, 9, -0.65, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hexA(pal.spot, 0.8);
    for (const [sx, sy, sr] of [[26, -22, 5], [38, 16, 4], [12, 44, 3.6], [-34, 24, 4.2]]) {
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
    }
  } else if (species.kind === 'dragonfly') {
    // dragonfly — top view, glassy wings and long jewelled abdomen
    const open = 0.42 + 0.58 * flap;
    ctx.fillStyle = 'rgba(20,32,34,.14)';
    ctx.beginPath(); ctx.ellipse(0, 22, 80 * open, 26, 0, 0, Math.PI * 2); ctx.fill();

    // wings
    const drawWing = (side, angle, len, width) => {
      ctx.save();
      ctx.translate(side * 9, -8);
      ctx.scale(side * open, 1);
      ctx.rotate(angle);
      const wg = ctx.createLinearGradient(6, 0, len, 0);
      wg.addColorStop(0, hexA(pal.light, 0.64));
      wg.addColorStop(0.55, hexA(pal.base1, 0.3));
      wg.addColorStop(1, hexA(pal.light, 0.16));
      ctx.fillStyle = wg;
      ctx.strokeStyle = hexA(pal.dark, 0.55);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.bezierCurveTo(26, -width, len * 0.7, -width * 1.15, len, -width * 0.14);
      ctx.bezierCurveTo(len * 1.05, width * 0.2, len * 0.78, width * 0.82, len * 0.6, width * 0.7);
      ctx.bezierCurveTo(len * 0.34, width * 0.52, 18, width * 0.24, 4, 3);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // veins
      ctx.strokeStyle = hexA(pal.dark, 0.34); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(len * 0.9, -width * 0.1); ctx.stroke();
      for (let k = 1; k <= 4; k += 1) {
        const u = k / 5;
        ctx.beginPath(); ctx.moveTo(8 + u * len * 0.52, 0);
        ctx.quadraticCurveTo(10 + u * len * 0.85, -width * 0.32, 12 + u * len * 0.95, -width * 0.5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(8 + u * len * 0.52, 0);
        ctx.quadraticCurveTo(10 + u * len * 0.85, width * 0.32, 12 + u * len * 0.95, width * 0.5); ctx.stroke();
      }
      // pterostigma sparkle near tip
      ctx.fillStyle = hexA(pal.accent, 0.85);
      ctx.beginPath(); ctx.ellipse(len * 0.82, -width * 0.38, 8, 3, -0.12, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    };
    // hind pair first, then fore pair
    drawWing(-1, -0.16, 96, 22); drawWing(1, -0.16, 96, 22);
    drawWing(-1, 0.4, 86, 20); drawWing(1, 0.4, 86, 20);

    // legs
    ctx.strokeStyle = hexA(pal.dark, 0.75); ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k += 1) {
        const ly = -20 + k * 10;
        ctx.beginPath(); ctx.moveTo(side * 8, ly); ctx.lineTo(side * (19 + k * 2), ly + 4 + k * 2); ctx.stroke();
      }
    }

    // abdomen — segmented, tapering toward the tail
    const segs = 9;
    for (let i = segs - 1; i >= 0; i -= 1) {
      const u = i / (segs - 1);
      const yy = 8 + u * 84;
      const w = 11.5 - u * 4.2;
      const grad = ctx.createLinearGradient(-w, yy, w, yy);
      grad.addColorStop(0, shadeHex(pal.base2, -0.12));
      grad.addColorStop(0.45, i % 2 === 0 ? pal.base1 : shadeHex(pal.base1, -0.12));
      grad.addColorStop(1, shadeHex(pal.base2, -0.25));
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(0, yy, w, 8.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = hexA(pal.dark, 0.55); ctx.lineWidth = 1.5; ctx.stroke();
      // golden banding accent (especially the Golden-ringed Dragonfly)
      if (i % 2 === 1) {
        ctx.strokeStyle = hexA(pal.accent, 0.8); ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(0, yy, w * 0.74, 2.2, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    // tail cerci
    ctx.strokeStyle = shadeHex(pal.base2, -0.1); ctx.lineWidth = 4.6;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 4, 93); ctx.lineTo(side * 9, 107); ctx.stroke();
    }

    // thorax
    const thoraxGrad = ctx.createRadialGradient(-7, -16, 2, 0, -8, 30);
    thoraxGrad.addColorStop(0, shadeHex(pal.base1, 0.25));
    thoraxGrad.addColorStop(0.65, pal.base1);
    thoraxGrad.addColorStop(1, shadeHex(pal.base2, -0.05));
    ctx.fillStyle = thoraxGrad;
    ctx.beginPath(); ctx.ellipse(0, -8, 21, 27, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = hexA(pal.dark, 0.65); ctx.lineWidth = 2.4; ctx.stroke();
    // stripe detail
    ctx.strokeStyle = hexA(pal.accent, 0.72); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-9, -26); ctx.quadraticCurveTo(0, -14, 9, -26); ctx.stroke();

    // head + huge compound eyes
    ctx.fillStyle = shadeHex(pal.base2, -0.18);
    ctx.beginPath(); ctx.ellipse(0, -42, 23, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = hexA(pal.dark, 0.7); ctx.lineWidth = 2.2; ctx.stroke();
    for (const side of [-1, 1]) {
      const eg = ctx.createRadialGradient(side * 13 - 4, -48, 1, side * 13, -43, 14);
      eg.addColorStop(0, shadeHex(pal.light, 0.2));
      eg.addColorStop(0.45, pal.base1);
      eg.addColorStop(1, shadeHex(pal.base2, -0.22));
      ctx.fillStyle = eg;
      ctx.beginPath(); ctx.ellipse(side * 14, -43, 12.5, 14.5, side * 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = hexA(pal.dark, 0.72); ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.72)';
      ctx.beginPath(); ctx.ellipse(side * 14 - 3, -48, 3.4, 2.5, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = hexA(pal.dark, 0.8);
      ctx.beginPath(); ctx.arc(side * 14 + 1, -43, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    // tiny antennae
    ctx.strokeStyle = hexA(pal.dark, 0.8); ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 5, -56); ctx.quadraticCurveTo(side * 10, -68, side * 17, -72); ctx.stroke();
    }
  } else {
    // catchable bee — top view, fuzzy thorax, banded abdomen and glassy wings
    const open = 0.62 + 0.38 * flap;
    const hum = Math.sin(time * 9 + 0.6) * 1.4;
    ctx.fillStyle = 'rgba(20,28,20,.15)';
    ctx.beginPath(); ctx.ellipse(0, 30, 66 * open, 24, 0, 0, Math.PI * 2); ctx.fill();

    // glassy wings (drawn behind the body)
    const drawBeeWing = (side, angle, len, width) => {
      ctx.save();
      ctx.translate(side * 10, -16 + hum);
      ctx.scale(side * open, 1);
      ctx.rotate(angle);
      const wg = ctx.createLinearGradient(6, 0, len, 0);
      wg.addColorStop(0, hexA(pal.light, 0.7));
      wg.addColorStop(0.5, hexA(pal.accent, 0.38));
      wg.addColorStop(1, hexA(pal.light, 0.14));
      ctx.fillStyle = wg;
      ctx.strokeStyle = hexA(pal.dark, 0.45);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.bezierCurveTo(len * 0.38, -width * 1.15, len * 0.9, -width * 0.9, len, -width * 0.08);
      ctx.bezierCurveTo(len * 0.82, width * 0.52, len * 0.38, width * 0.42, 4, 3);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // delicate veins
      ctx.strokeStyle = hexA(pal.dark, 0.26); ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(len * 0.88, -width * 0.08); ctx.stroke();
      for (let k = 1; k <= 3; k += 1) {
        const u = k / 4;
        ctx.beginPath(); ctx.moveTo(8 + u * len * 0.46, 0);
        ctx.quadraticCurveTo(12 + u * len * 0.8, -width * 0.3, 14 + u * len * 0.88, -width * 0.48); ctx.stroke();
      }
      ctx.restore();
    };
    // hind pair slightly shorter, then fore pair
    drawBeeWing(-1, 0.46, 70, 20); drawBeeWing(1, 0.46, 70, 20);
    drawBeeWing(-1, -0.12, 86, 24); drawBeeWing(1, -0.12, 86, 24);

    // legs
    ctx.strokeStyle = hexA(pal.dark, 0.8); ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k += 1) {
        const ly = -28 + k * 16;
        ctx.beginPath(); ctx.moveTo(side * 14, ly);
        ctx.quadraticCurveTo(side * 30, ly + 2, side * (34 + k * 2), ly + 8 + k * 3); ctx.stroke();
      }
    }

    // striped abdomen (teardrop pointing down)
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 26, 36, 48, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = shadeHex(pal.base2, 0.02);
    ctx.fillRect(-40, -24, 80, 102);
    // alternating fuzzy bands
    const bandCols = [pal.base1, pal.accent, pal.base1, pal.spot];
    for (let i = 0; i < 5; i += 1) {
      const yy = -8 + i * 18;
      ctx.fillStyle = hexA(bandCols[i % bandCols.length], i % 2 === 0 ? 0.96 : 0.7);
      ctx.beginPath();
      ctx.ellipse(0, yy, 40, 7.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // soft shading over the abdomen
    const abGrad = ctx.createLinearGradient(-36, 0, 36, 0);
    abGrad.addColorStop(0, 'rgba(255,255,255,.22)');
    abGrad.addColorStop(0.36, 'rgba(255,255,255,0)');
    abGrad.addColorStop(0.7, 'rgba(0,0,0,.05)');
    abGrad.addColorStop(1, 'rgba(0,0,0,.34)');
    ctx.fillStyle = abGrad;
    ctx.fillRect(-40, -24, 80, 104);
    // tail tip
    ctx.fillStyle = shadeHex(pal.base2, -0.1);
    ctx.beginPath(); ctx.ellipse(0, 66, 15, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = hexA(pal.dark, 0.62); ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(0, 26, 36, 48, 0, 0, Math.PI * 2); ctx.stroke();
    // shine on the abdomen
    ctx.strokeStyle = hexA(pal.light, 0.42); ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(-9, 24, 19, 31, 0.1, Math.PI * 0.72, Math.PI * 1.42); ctx.stroke();

    // fuzzy thorax
    const thGrad = ctx.createRadialGradient(-10, -30, 3, 0, -22, 42);
    thGrad.addColorStop(0, shadeHex(pal.light, 0.12));
    thGrad.addColorStop(0.4, pal.base1);
    thGrad.addColorStop(0.82, shadeHex(pal.base1, -0.14));
    thGrad.addColorStop(1, shadeHex(pal.base2, -0.02));
    ctx.fillStyle = thGrad;
    ctx.beginPath(); ctx.ellipse(0, -20 + hum * 0.3, 38, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = hexA(pal.dark, 0.55); ctx.lineWidth = 2.6; ctx.stroke();
    // fluffy fur flicks
    ctx.strokeStyle = hexA(pal.light, 0.46); ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (let i = 0; i < 18; i += 1) {
      const a = (i / 18) * Math.PI * 2 + 0.2;
      const r0 = 28 + (i % 2) * 2, r1 = r0 + 7 + (i % 3) * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, -20 + hum * 0.3 + Math.sin(a) * r0 * 0.86);
      ctx.lineTo(Math.cos(a + 0.16) * r1, -20 + hum * 0.3 + Math.sin(a + 0.16) * r1 * 0.86);
      ctx.stroke();
    }
    // thorax patch / stripe
    ctx.fillStyle = hexA(pal.accent, 0.6);
    ctx.beginPath(); ctx.ellipse(0, -10 + hum * 0.3, 22, 11, 0, 0, Math.PI * 2); ctx.fill();

    // head
    ctx.fillStyle = shadeHex(pal.base2, 0.04);
    ctx.beginPath(); ctx.ellipse(0, -52 + hum * 0.5, 25, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = hexA(pal.dark, 0.7); ctx.lineWidth = 2.4; ctx.stroke();
    // big side eyes
    for (const side of [-1, 1]) {
      const eg = ctx.createRadialGradient(side * 15 - 3, -56 + hum * 0.5, 1, side * 15, -52 + hum * 0.5, 13);
      eg.addColorStop(0, shadeHex(pal.light, 0.15));
      eg.addColorStop(0.5, shadeHex(pal.base1, 0.16));
      eg.addColorStop(1, shadeHex(pal.dark, -0.02));
      ctx.fillStyle = eg;
      ctx.beginPath(); ctx.ellipse(side * 17, -53 + hum * 0.5, 10.5, 12.5, side * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = hexA(pal.dark, 0.72); ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.78)';
      ctx.beginPath(); ctx.ellipse(side * 17 - 3, -57 + hum * 0.5, 3, 2.2, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = hexA(pal.dark, 0.85);
      ctx.beginPath(); ctx.arc(side * 17 + 1, -52 + hum * 0.5, 2.8, 0, Math.PI * 2); ctx.fill();
    }
    // antennae with little elbowed tips
    ctx.strokeStyle = hexA(pal.dark, 0.85); ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const sway = Math.sin(time * 3 + side * 0.8) * 3;
      ctx.beginPath();
      ctx.moveTo(side * 7, -66 + hum * 0.5);
      ctx.quadraticCurveTo(side * 15, -84, side * 27 + sway, -88 + hum * 0.4);
      ctx.stroke();
      ctx.fillStyle = pal.accent;
      ctx.beginPath(); ctx.arc(side * 28 + sway, -89 + hum * 0.4, 3.6, 0, Math.PI * 2); ctx.fill();
    }
    // little mandibles (larger for giant bees)
    const mand = species.id === 'wallaces-giant-bee' ? 1.85 : 1;
    ctx.strokeStyle = species.id === 'wallaces-giant-bee' ? pal.accent : hexA(pal.dark, 0.9);
    ctx.lineWidth = 3.2 * mand; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 7, -40 + hum * 0.5);
      ctx.quadraticCurveTo(side * 15 * mand, -32, side * 9 * mand, -24);
      ctx.stroke();
    }
    // tiny smile
    ctx.strokeStyle = hexA(pal.light, 0.72); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -45 + hum * 0.5, 6.5, 0.16 * Math.PI, 0.84 * Math.PI); ctx.stroke();
  }

  // sparkles
  const sparkleCount = opts.sparkles ?? (rarity.sparkle > 0 ? rarity.sparkle * 4 : 0);
  if (sparkleCount > 0) {
    const layout = sparkleLayout(seed || 7);
    for (let i = 0; i < Math.min(sparkleCount, layout.length); i += 1) {
      const spk = layout[i];
      const tw = 0.5 + 0.5 * Math.sin(time * spk.speed + spk.phase);
      const rr = 88 + (i % 3) * 12;
      const a = spk.ang + time * 0.2;
      drawSparkle(ctx, Math.cos(a) * rr, Math.sin(a) * rr * 0.74, 6.2 * spk.size * (0.6 + tw * 0.6), i % 3 === 0 ? '#ffffff' : rarity.border, 0.2 + tw * 0.75, spk.rot);
    }
  }

  ctx.restore();
}

export function drawButterfly(ctx, cx, cy, size, speciesOrBf, opts = {}) {
  const species = resolveSpecies(speciesOrBf);
  if (species.kind === 'snail' || species.kind === 'dragonfly' || species.kind === 'bee') {
    const seed = opts.seed ?? (typeof speciesOrBf === 'object' ? speciesOrBf.seed : undefined) ?? 1;
    drawSpecialCritter(ctx, cx, cy, size, species, { ...opts, seed });
    return;
  }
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

  // Body — moths run fluffier, with feathery antennae and optional markings.
  const isMoth = species.kind === 'moth' || art.fuzzy;
  const bodyDark = pal.dark.startsWith('#') ? pal.dark : '#1c1412';
  const bodyLight = shadeHex(bodyDark, 0.3);
  const fw =isMoth ? 1.17 : 1;
  // abdomen
  ctx.save();
  ctx.translate(cx, rootY + 54 * s);
  ctx.rotate(0.035);
  const ab = ctx.createLinearGradient(-14 * s * fw, 0, 14 * s * fw, 0);
  ab.addColorStop(0, bodyDark); ab.addColorStop(0.45, bodyLight); ab.addColorStop(1, bodyDark);
  ctx.fillStyle = ab;
  ctx.beginPath(); ctx.ellipse(0, 0, 11 * s * fw, 48 * s * (isMoth ? 0.92 : 1), 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.38)'; ctx.lineWidth = 1.6 * s;
  for (let i = -2; i <= 2; i += 1) {
    const yy = i * 12 * s;
    const half = 11 * s * fw * Math.sqrt(Math.max(0, 1 - (yy / (48 * s)) ** 2));
    ctx.beginPath(); ctx.moveTo(-half * 0.85, yy); ctx.quadraticCurveTo(0, yy + 3 * s, half * 0.85, yy); ctx.stroke();
  }
  ctx.restore();
  // thorax
  ctx.fillStyle = radGrad(ctx, cx - 4 * s, rootY - 2 * s, 1 * s, 28 * s * fw, [[0, bodyLight], [0.5, bodyDark], [1, bodyDark]]);
  ctx.beginPath(); ctx.ellipse(cx, rootY + 4 * s, 15.5 * s * fw, 25 * s * (isMoth ? 1.06 : 1), 0, 0, Math.PI * 2); ctx.fill();
  // small fuzz strokes on thorax
  ctx.strokeStyle = 'rgba(255,235,200,.25)'; ctx.lineWidth = 1.3 * s; ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath(); ctx.moveTo(cx + i * 4.5 * s, rootY - 8 * s); ctx.lineTo(cx + i * 5.4 * s, rootY + 14 * s); ctx.stroke();
  }
  if (isMoth) {
    // fluffy collar + abdomen tufts
    const fluffCols = [pal.base1, pal.accent, pal.light];
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass += 1) {
      const n = 22;
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * Math.PI * 2 + pass * 0.14;
        const rx = 16.5 * s * fw, ry = 26.5 * s;
        const px = cx + Math.cos(a) * rx, py = rootY + 4 * s + Math.sin(a) * ry;
        const len = (10 + ((i * 7) % 6)) * s * (pass ? 0.75 : 1);
        ctx.strokeStyle = fluffCols[(i + pass) % fluffCols.length];
        ctx.globalAlpha = pass ? 0.5 : 0.38;
        ctx.lineWidth = (2.6 - pass * 0.5) * s;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // fuzzy abdomen sides
    for (let i = 0; i < 10; i += 1) {
      const yy = rootY + (20 + i * 7.6) * s;
      const spread = (11.8 - Math.abs(i - 4.5) * 0.5) * s * fw;
      ctx.strokeStyle = fluffCols[i % fluffCols.length];
      ctx.globalAlpha = 0.36; ctx.lineWidth = 2.2 * s;
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(cx + side * spread * 0.8, yy);
        ctx.lineTo(cx + side * (spread + 7 * s), yy + 4.5 * s); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }
  // royal dorsal stripe
  if (['queen', 'kaiser'].includes(art.pattern)) {
    ctx.fillStyle = pal.accent;
    ctx.beginPath(); ctx.ellipse(cx, rootY + 6 * s, 3.6 * s, 18 * s, 0, 0, Math.PI * 2); ctx.fill();
  }
  // death's-head skull marking
  if (art.bodyMark === 'skull') {
    const sy = rootY + 3 * s;
    ctx.fillStyle = '#f4e0b4';
    ctx.beginPath(); ctx.ellipse(cx, sy, 11.5 * s, 12.5 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx, sy + 9 * s, 6.4 * s, 5.2 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = bodyDark;
    ctx.beginPath(); ctx.ellipse(cx - 4.8 * s, sy - 1.8 * s, 3.1 * s, 3.8 * s, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 4.8 * s, sy - 1.8 * s, 3.1 * s, 3.8 * s, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx, sy + 2.2 * s); ctx.lineTo(cx - 1.7 * s, sy + 5.6 * s); ctx.lineTo(cx + 1.7 * s, sy + 5.6 * s); ctx.closePath(); ctx.fill();
    ctx.fillRect(cx - 2.6 * s, sy + 8.2 * s, 1.3 * s, 4.6 * s);
    ctx.fillRect(cx + 1.3 * s, sy + 8.2 * s, 1.3 * s, 4.6 * s);
  }
  // head
  const headR = 13.5 * s * (isMoth ? 1.07 : 1);
  ctx.fillStyle = bodyDark;
  ctx.beginPath(); ctx.arc(cx, rootY - 31 * s, headR, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,215,.35)';
  ctx.beginPath(); ctx.ellipse(cx - 6.5 * s, rootY - 34 * s, 3.4 * s, 4.4 * s, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + 6.5 * s, rootY - 34 * s, 3.4 * s, 4.4 * s, -0.2, 0, Math.PI * 2); ctx.fill();
  // antennae
  for (const side of [-1, 1]) {
    const p0 = { x: cx + side * 4 * s, y: rootY - 41 * s };
    const p1 = { x: cx + side * 24 * s, y: rootY - (art.antenna === 'feather' ? 82 : 78) * s };
    const p2 = { x: cx + side * (art.antenna === 'feather' ? 50 : 42) * s, y: rootY - (art.antenna === 'feather' ? 98 : 90) * s };
    ctx.strokeStyle = bodyDark; ctx.lineWidth = 2.6 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y); ctx.stroke();
    if (art.antenna === 'feather') {
      // feathery comb: paired barbs along the stem
      ctx.strokeStyle = shadeHex(bodyDark, 0.18); ctx.lineWidth = 1.5 * s;
      for (let k = 0; k <= 12; k += 1) {
        const t = 0.12 + (k / 12) * 0.82;
        const mt = 1 - t;
        const bx = mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x;
        const by = mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y;
        const tx = 2 * mt * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
        const ty = 2 * mt * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
        const tl = Math.hypot(tx, ty) || 1;
        const nx = -ty / tl, ny = tx / tl;
        const bl = (11 - Math.abs(t - 0.5) * 9) * s;
        ctx.beginPath(); ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx + nx * bl + (tx / tl) * bl * 0.3, by + ny * bl + (ty / tl) * bl * 0.3, bx + nx * bl * 1.3 + (tx / tl) * bl * 0.7, by + ny * bl * 1.3 + (ty / tl) * bl * 0.7);
        ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx - nx * bl + (tx / tl) * bl * 0.3, by - ny * bl + (ty / tl) * bl * 0.3, bx - nx * bl * 1.3 + (tx / tl) * bl * 0.7, by - ny * bl * 1.3 + (ty / tl) * bl * 0.7);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = bodyDark;
      ctx.beginPath(); ctx.ellipse(cx + side * 45 * s, rootY - 92 * s, 4.6 * s, 2.8 * s, side * -0.45, 0, Math.PI * 2); ctx.fill();
    }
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

// ---------------------------------------------------------------------------
// Caterpillars, chrysalises & cocoons — one recipe for every species
// ---------------------------------------------------------------------------
function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  const c = (i) => Math.round(A[i] + (B[i] - A[i]) * t);
  return `#${[c(0), c(1), c(2)].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
}

export function drawCaterpillar(ctx, cx, cy, size, critter, opts = {}) {
  const sp = resolveSpecies(critter);
  const seed = (typeof critter === 'object' && critter && critter.seed) ? critter.seed : 1;
  const c = sp.caterpillar;
  const rnd = mulberry32(((seed || 1) * 2654435761 + sp.id.length * 97) >>> 0);
  const s = size / 108;
  const t = opts.time ?? 0;
  const phase = rnd() * 6.28;
  ctx.save();
  ctx.translate(cx, cy + size * 0.03);
  ctx.scale(s, s);
  ctx.globalAlpha *= opts.alpha ?? 1;
  // ground shadow
  ctx.fillStyle = 'rgba(20,30,20,.16)';
  ctx.beginPath(); ctx.ellipse(0, 27, 46, 7.5, 0, 0, Math.PI * 2); ctx.fill();
  const N = 8;
  const pts = [];
  for (let i = 0; i < N; i += 1) {
    const u = i / (N - 1);
    const x = -39 + u * 73;
    const arch = Math.sin(u * Math.PI);
    const y = 8 - arch * 17 + Math.sin(t * 4.2 + phase + u * 5) * (opts.wiggle ?? 1) * 0.9;
    const r = 7.4 + u * 2.3;
    pts.push({ x, y, r, u });
  }
  // little legs under the middle segments
  ctx.strokeStyle = shadeHex(c.band, -0.12); ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 1; i < N - 1; i += 1) {
    const p = pts[i];
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(p.x + side * 2.2, p.y + p.r * 0.72);
      ctx.lineTo(p.x + side * 3.4, p.y + p.r + 5 + (i % 2) * 1.4); ctx.stroke();
    }
  }
  // fuzzy halo hairs behind the body
  if (c.style === 'fuzzy') {
    const hairCols = [c.band, c.accent, c.body, c.band, c.accent];
    for (let i = 0; i < N - 1; i += 1) {
      const p = pts[i];
      for (let k = 0; k < 15; k += 1) {
        const a = (k / 15) * Math.PI * 2 + i * 0.4;
        const l1 = p.r + 5 + ((k * 5 + i * 3) % 7);
        ctx.strokeStyle = hairCols[(k + i) % hairCols.length]; ctx.globalAlpha = 0.9;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(p.x + Math.cos(a) * (p.r - 1), p.y + Math.sin(a) * (p.r - 1));
        ctx.lineTo(p.x + Math.cos(a + 0.25) * l1, p.y + Math.sin(a + 0.25) * l1); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }
  // tail horn (hawkmoths, emperors, viceroy...)
  if (c.style === 'horned') {
    const p = pts[0];
    ctx.strokeStyle = c.accent; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x - 2, p.y - 2); ctx.quadraticCurveTo(p.x - 18, p.y - 8, p.x - 15, p.y - 23); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(p.x - 5, p.y - 5); ctx.quadraticCurveTo(p.x - 15, p.y - 10, p.x - 14, p.y - 19); ctx.stroke();
  }
  // body segments (tail → neck)
  for (let i = 0; i < N - 1; i += 1) {
    const p = pts[i];
    let base = c.body;
    const bandCol = c.band;
    if (c.style === 'banded' && i % 2 === 1) base = c.band;
    const g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.42, p.r * 0.12, p.x, p.y, p.r * 1.08);
    g.addColorStop(0, shadeHex(base, 0.32)); g.addColorStop(0.55, base); g.addColorStop(1, shadeHex(base, -0.22));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(20,22,16,.2)'; ctx.lineWidth = 1.2; ctx.stroke();
    if (c.style === 'striped') {
      ctx.save(); ctx.beginPath(); ctx.arc(p.x, p.y, p.r - 0.5, 0, Math.PI * 2); ctx.clip();
      ctx.strokeStyle = bandCol; ctx.lineWidth = p.r * 0.42; ctx.globalAlpha = 0.92;
      ctx.beginPath(); ctx.moveTo(p.x - 1, p.y - p.r * 1.3); ctx.lineTo(p.x - 1, p.y + p.r * 1.3); ctx.stroke();
      ctx.strokeStyle = c.accent; ctx.lineWidth = 1.8; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.moveTo(p.x + 3.4, p.y - p.r * 1.3); ctx.lineTo(p.x + 3.4, p.y + p.r * 1.3); ctx.stroke();
      ctx.restore();
    } else if (c.style === 'spotted') {
      const rr = p.r * 0.27;
      ctx.fillStyle = c.accent;
      ctx.beginPath(); ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.25, rr, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x + p.r * 0.32, p.y + p.r * 0.24, rr * 0.82, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.38)';
      ctx.beginPath(); ctx.arc(p.x - p.r * 0.36, p.y - p.r * 0.34, rr * 0.32, 0, Math.PI * 2); ctx.fill();
    } else if (c.style === 'smooth' || c.style === 'horned') {
      ctx.strokeStyle = c.band; ctx.globalAlpha = 0.65; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * 0.62, p.r * 0.62, 0, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = c.accent; ctx.beginPath(); ctx.arc(p.x - p.r * 0.32, p.y + p.r * 0.25, p.r * 0.16, 0, Math.PI * 2); ctx.fill();
    } else if (c.style === 'eyespot') {
      if (i === 5 || i === 6) {
        const ex = p.x - 1, ey = p.y - 1;
        ctx.fillStyle = c.accent; ctx.beginPath(); ctx.arc(ex, ey, p.r * 0.46, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1f221a'; ctx.beginPath(); ctx.arc(ex, ey, p.r * 0.25, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.arc(ex - p.r * 0.1, ey - p.r * 0.1, p.r * 0.08, 0, Math.PI * 2); ctx.fill();
      } else if (i < 3) {
        ctx.fillStyle = c.accent; ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.arc(p.x, p.y - p.r * 0.2, p.r * 0.22, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
      }
    } else if (c.style === 'banded') {
      ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(p.x, p.y - p.r * 0.18, p.r * 0.55, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      if (i % 2 === 1) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(p.x + p.r * 0.3, p.y + p.r * 0.42, 1.5, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    ctx.beginPath(); ctx.ellipse(p.x - p.r * 0.32, p.y - p.r * 0.42, p.r * 0.28, p.r * 0.17, -0.6, 0, Math.PI * 2); ctx.fill();
  }
  // head
  const hx = 39, hy = pts[N - 1].y - 1, hr = 13.2;
  const headBase = shadeHex(c.band, -0.18);
  const hg = ctx.createRadialGradient(hx - 4, hy - 5, 2, hx, hy, hr * 1.1);
  hg.addColorStop(0, shadeHex(headBase, 0.35)); hg.addColorStop(0.55, headBase); hg.addColorStop(1, shadeHex(headBase, -0.25));
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(20,22,16,.22)'; ctx.lineWidth = 1.3; ctx.stroke();
  // antennae
  ctx.strokeStyle = shadeHex(headBase, -0.3); ctx.lineWidth = 2.1; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hx - 3, hy - hr + 2); ctx.quadraticCurveTo(hx - 8, hy - hr - 10, hx - 2, hy - hr - 16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hx + 4, hy - hr + 1); ctx.quadraticCurveTo(hx + 12, hy - hr - 8, hx + 12, hy - hr - 15); ctx.stroke();
  ctx.fillStyle = shadeHex(headBase, -0.3);
  ctx.beginPath(); ctx.arc(hx - 2, hy - hr - 16.5, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(hx + 12, hy - hr - 15.5, 2, 0, Math.PI * 2); ctx.fill();
  // eyes
  for (const [dx, r] of [[-3.8, 2.7], [5.2, 2.4]]) {
    ctx.fillStyle = '#fffdf6'; ctx.beginPath(); ctx.arc(hx + dx, hy - 2.2, r + 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#22231f'; ctx.beginPath(); ctx.arc(hx + dx + 0.8, hy - 1.8, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.arc(hx + dx + 0.2, hy - 2.8, r * 0.38, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,140,150,.34)'; ctx.beginPath(); ctx.ellipse(hx + 9.5, hy + 4.2, 3.2, 2.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(35,30,25,.75)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(hx + 1.5, hy + 4.4, 3.3, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.restore();
}

export function drawChrysalis(ctx, cx, cy, size, critter, opts = {}) {
  const sp = resolveSpecies(critter);
  const seed = (typeof critter === 'object' && critter && critter.seed) ? critter.seed : 1;
  const rarity = RARITIES[sp.rarity];
  const pal = sp.art.palette;
  const isMoth = sp.kind === 'moth';
  const s = size / 108;
  const t = opts.time ?? 0;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.globalAlpha *= opts.alpha ?? 1;
  if (rarity.sparkle > 0) {
    const g = ctx.createRadialGradient(0, 2, 4, 0, 2, 52);
    g.addColorStop(0, hexA(rarity.color, 0.26)); g.addColorStop(1, hexA(rarity.color, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 2, 52, 0, Math.PI * 2); ctx.fill();
  }
  // twig
  ctx.strokeStyle = '#7a5a3d'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-46, -38); ctx.quadraticCurveTo(-8, -46, 44, -36); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,230,190,.3)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-42, -40); ctx.quadraticCurveTo(-8, -47, 40, -38); ctx.stroke();
  // little leaf on the twig
  ctx.save(); ctx.translate(34, -38); ctx.rotate(0.55);
  ctx.fillStyle = '#6fa45e'; ctx.beginPath(); ctx.ellipse(0, 0, 16, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,60,30,.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.stroke();
  ctx.restore();
  if (!isMoth) {
    // jade butterfly chrysalis hanging from a silk button
    const jade = mixHex(pal.base2, '#8fd6a0', 0.58);
    const darkJade = shadeHex(jade, -0.3);
    const lightJade = shadeHex(jade, 0.38);
    ctx.strokeStyle = 'rgba(250,244,225,.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(0, -28); ctx.stroke();
    ctx.fillStyle = '#f5ecd8'; ctx.beginPath(); ctx.ellipse(0, -41, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(0, 5); ctx.rotate(0.06 + Math.sin(t * 1.4) * 0.025);
    const grad = ctx.createLinearGradient(-20, -30, 22, 36);
    grad.addColorStop(0, lightJade); grad.addColorStop(0.45, jade); grad.addColorStop(1, darkJade);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -29);
    ctx.bezierCurveTo(15, -23, 25, -6, 21, 13);
    ctx.bezierCurveTo(18, 28, 8, 36, 0, 36.5);
    ctx.bezierCurveTo(-8, 36, -18, 28, -21, 13);
    ctx.bezierCurveTo(-25, -6, -15, -23, 0, -29);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(10,40,28,.32)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = 'rgba(10,50,35,.3)'; ctx.lineWidth = 1.5;
    for (const yy of [-8, 4, 15, 25]) { ctx.beginPath(); ctx.moveTo(-16, yy); ctx.quadraticCurveTo(0, yy + 5, 16, yy); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-10, -12); ctx.quadraticCurveTo(-13, 6, -8, 22); ctx.stroke();
    ctx.fillStyle = '#f6d37a';
    for (const [dx, dy, r] of [[-7, -18, 2.6], [7, -18, 2.6], [0, -12, 3], [-13, -6, 2], [13, -6, 2]]) {
      ctx.beginPath(); ctx.ellipse(dx, dy, r, r * 1.5, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(-10, -15, 2.2, 3.6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else {
    // silken moth cocoon wrapped in a leaf
    const silk = mixHex(pal.light, '#ead7b0', 0.55);
    const silkDark = shadeHex(silk, -0.27);
    const silkLight = shadeHex(silk, 0.45);
    ctx.strokeStyle = 'rgba(250,244,225,.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-16, -38); ctx.lineTo(-13, -22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(18, -38); ctx.lineTo(14, -23); ctx.stroke();
    ctx.save(); ctx.translate(0, 5); ctx.rotate(-0.08 + Math.sin(t * 1.3) * 0.02);
    ctx.save(); ctx.rotate(-0.55); ctx.fillStyle = pal.base2; ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.ellipse(0, 2, 20, 34, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    const g = ctx.createLinearGradient(-22, -30, 24, 34);
    g.addColorStop(0, silkLight); g.addColorStop(0.5, silk); g.addColorStop(1, silkDark);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 2, 25, 33, 0.04, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(70,50,30,.28)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, 2, 25, 33, 0.04, 0, Math.PI * 2); ctx.clip();
    for (let i = 0; i < 5; i += 1) {
      ctx.strokeStyle = i % 2 ? 'rgba(255,252,240,.55)' : 'rgba(120,90,55,.28)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-26, -26 + i * 12); ctx.quadraticCurveTo(0, -18 + i * 13, 26, -28 + i * 12); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = hexA(pal.accent, 0.65); ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-15, -6); ctx.quadraticCurveTo(0, 3, 16, -9); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-11, -11); ctx.quadraticCurveTo(-14, 4, -8, 21); ctx.stroke();
    ctx.fillStyle = '#f4d27a';
    for (const [dx, dy, r] of [[-9, -20, 2], [8, -2, 2.2], [11, 17, 1.8], [-4, 25, 1.8]]) {
      ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  const sparkleCount = opts.sparkles ?? (rarity.sparkle > 0 ? rarity.sparkle * 3 : 0);
  if (sparkleCount > 0) {
    const layout = sparkleLayout(seed || 7);
    for (let i = 0; i < Math.min(sparkleCount, layout.length); i += 1) {
      const spk = layout[i];
      const tw = 0.5 + 0.5 * Math.sin(t * spk.speed + spk.phase);
      const rr = 33 + (i % 3) * 8;
      const a = spk.ang + t * 0.18;
      drawSparkle(ctx, Math.cos(a) * rr, 4 + Math.sin(a) * rr * 0.82, 4.6 * spk.size * (0.6 + tw * 0.6), i % 3 === 0 ? '#ffffff' : rarity.border, 0.2 + tw * 0.7, spk.rot);
    }
  }
  ctx.restore();
}

function prepareCritterCanvas(canvas, opts) {
  if (!canvas) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.round(opts.width ?? (rect.width || canvas.clientWidth || 150));
  const h = Math.round(opts.height ?? (rect.height || canvas.clientHeight || w));
  if (w <= 0 || h <= 0) return null;
  const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
  if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

export function renderCaterpillarPortrait(canvas, critter, opts = {}) {
  const c = prepareCritterCanvas(canvas, opts);
  if (!c) return;
  const size = Math.min(c.w, c.h) * (opts.fill ?? 0.96);
  drawCaterpillar(c.ctx, c.w / 2 + (opts.offsetX ?? 0), c.h / 2 + (opts.offsetY ?? 0), size, critter, { ...opts, time: opts.time ?? 0.8 });
}

export function renderChrysalisPortrait(canvas, critter, opts = {}) {
  const c = prepareCritterCanvas(canvas, opts);
  if (!c) return;
  const size = Math.min(c.w, c.h) * (opts.fill ?? 0.95);
  drawChrysalis(c.ctx, c.w / 2 + (opts.offsetX ?? 0), c.h / 2 + (opts.offsetY ?? 0), size, critter, { ...opts, time: opts.time ?? 0.8 });
}

export { SHAPES, WING_DIRECT };

#!/usr/bin/env node
// Draws the animated pixel-art SVGs in assets/ that README.md shows.
//
// Every image sits on one grid: 336 art pixels span the README, and an image
// N art pixels wide is shown at N/336 of that width, so the pixels match from
// image to image. Text comes from the bitmap font below, so it looks the same
// on every computer. The animations are CSS inside each SVG; they stop for
// visitors whose system asks for reduced motion.
//
//   node scripts/build-assets.mjs
//
// Each file name carries a hash of its contents (hero.1a2b3c4d.svg), and the
// links in README.md are rewritten to match. GitHub caches images by address
// for a few minutes, so a changed image needs a new address to show right
// after a push. assets/ holds only this script's output: SVGs it no longer
// writes are deleted.

import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "assets");
const W = 336; // art pixels across the README
const PX = 2.5; // CSS pixels per art pixel in each SVG's own size

// Sweetie 16 by GrafxKid, plus pink, scarlet and brown.
const C = {
  ink: "#1a1c2c",
  plum: "#5d275d",
  red: "#b13e53",
  orange: "#ef7d57",
  yellow: "#ffcd75",
  lime: "#a7f070",
  green: "#38b764",
  teal: "#257179",
  navy: "#29366f",
  blue: "#3b5dc9",
  sky: "#41a6f6",
  cyan: "#73eff7",
  white: "#f4f4f4",
  silver: "#94b0c2",
  slate: "#566c86",
  dusk: "#333c57",
  pink: "#f6757a",
  scarlet: "#e43b44",
  brown: "#8f563b",
};

// ---------------------------------------------------------------------------
// Bitmap font: 7 rows down to the baseline, 2 more for descenders.
// ---------------------------------------------------------------------------

const FONT = {
  " ": ["..."],
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".###.", "#...#", "#....", "#....", "#....", "#...#", ".###."],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".###.", "#...#", "#....", "#.###", "#...#", "#...#", ".####"],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["###", ".#.", ".#.", ".#.", ".#.", ".#.", "###"],
  J: ["....#", "....#", "....#", "....#", "#...#", "#...#", ".###."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", ".#.#.", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "#.#.#", ".#.#."],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  a: [".....", ".....", ".###.", "....#", ".####", "#...#", ".####"],
  b: ["#....", "#....", "####.", "#...#", "#...#", "#...#", "####."],
  c: ["....", "....", ".###", "#...", "#...", "#...", ".###"],
  d: ["....#", "....#", ".####", "#...#", "#...#", "#...#", ".####"],
  e: [".....", ".....", ".###.", "#...#", "#####", "#....", ".###."],
  f: ["..##", ".#..", "####", ".#..", ".#..", ".#..", ".#.."],
  g: [".....", ".....", ".####", "#...#", "#...#", "#...#", ".####", "....#", ".###."],
  h: ["#....", "#....", "####.", "#...#", "#...#", "#...#", "#...#"],
  i: ["#", ".", "#", "#", "#", "#", "#"],
  j: ["..#", "...", "..#", "..#", "..#", "..#", "..#", "#.#", ".#."],
  k: ["#...", "#...", "#..#", "#.#.", "##..", "#.#.", "#..#"],
  l: ["#.", "#.", "#.", "#.", "#.", "#.", ".#"],
  m: [".....", ".....", "##.#.", "#.#.#", "#.#.#", "#.#.#", "#.#.#"],
  n: [".....", ".....", "####.", "#...#", "#...#", "#...#", "#...#"],
  o: [".....", ".....", ".###.", "#...#", "#...#", "#...#", ".###."],
  p: [".....", ".....", "####.", "#...#", "#...#", "#...#", "####.", "#....", "#...."],
  q: [".....", ".....", ".####", "#...#", "#...#", "#...#", ".####", "....#", "....#"],
  r: ["....", "....", "#.##", "##..", "#...", "#...", "#..."],
  s: ["....", "....", ".###", "#...", ".##.", "...#", "###."],
  t: [".#..", ".#..", "####", ".#..", ".#..", ".#..", "..##"],
  u: [".....", ".....", "#...#", "#...#", "#...#", "#...#", ".####"],
  v: [".....", ".....", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  w: [".....", ".....", "#...#", "#...#", "#.#.#", "#.#.#", ".#.#."],
  x: [".....", ".....", "#...#", ".#.#.", "..#..", ".#.#.", "#...#"],
  y: [".....", ".....", "#...#", "#...#", "#...#", "#...#", ".####", "....#", ".###."],
  z: [".....", ".....", "#####", "...#.", "..#..", ".#...", "#####"],
  0: [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  1: [".#.", "##.", ".#.", ".#.", ".#.", ".#.", "###"],
  2: [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  3: ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  4: ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  5: ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  6: [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  7: ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
  8: [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  9: [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  ".": [".", ".", ".", ".", ".", ".", "#"],
  ",": ["..", "..", "..", "..", "..", ".#", ".#", "#."],
  ":": [".", ".", "#", ".", ".", "#", "."],
  "-": ["...", "...", "...", "###", "...", "...", "..."],
  "/": ["..#", "..#", ".#.", ".#.", ".#.", "#..", "#.."],
  "·": [".", ".", ".", "#", ".", ".", "."],
  "(": [".#", "#.", "#.", "#.", "#.", "#.", ".#"],
  ")": ["#.", ".#", ".#", ".#", ".#", ".#", "#."],
  "!": ["#", "#", "#", "#", "#", ".", "#"],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  "'": ["#", "#"],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  "&": [".##..", "#..#.", "#.#..", ".#...", "#.#.#", "#..#.", ".##.#"],
  "@": [".###.", "#...#", "#.###", "#.#.#", "#.##.", "#....", ".###."],
  "▶": ["#...", "##..", "###.", "####", "###.", "##..", "#..."],
  "~": [".....", ".....", ".#...", "#.#.#", "...#.", ".....", "....."],
  _: [".....", ".....", ".....", ".....", ".....", ".....", ".....", "#####"],
  "→": [".....", "..#..", "...#.", "#####", "...#.", "..#..", "....."],
};

function glyph(ch) {
  if (!FONT[ch]) throw new Error(`no glyph for ${JSON.stringify(ch)}; add it to FONT`);
  return FONT[ch];
}

// Bold letters whose strokes would run together if simply widened.
const BOLD = {
  M: ["##...##", "###.###", "#######", "##.#.##", "##...##", "##...##", "##...##"],
  W: ["##...##", "##...##", "##...##", "##.#.##", "##.#.##", "#######", ".##.##."],
  V: ["##..##", "##..##", "##..##", "##..##", ".####.", ".####.", "..##.."],
};

/**
 * Bold widens each stroke one pixel to the right, except where that would
 * close a one-pixel gap, so W, M and N keep their shape.
 */
function boldGlyph(g) {
  return g.map((row) => {
    const out = [...row, "."];
    for (let c = 0; c < row.length; c++) if (row[c] === "#" && row[c + 2] !== "#") out[c + 1] = "#";
    return out.join("");
  });
}

const shape = (ch, bold) => (bold ? BOLD[ch] ?? boldGlyph(glyph(ch)) : glyph(ch));

/** Width in art pixels; letters are one pixel apart (times the scale) plus gap. */
function textWidth(str, { scale = 1, bold = false, gap = 0 } = {}) {
  return [...str].reduce((w, ch, i) => w + shape(ch, bold)[0].length * scale + (i ? scale + gap : 0), 0);
}

/** Draws text with its top-left corner at x, y and returns its width. */
function text(layer, x, y, str, color, { scale = 1, bold = false, gap = 0 } = {}) {
  let cx = x;
  for (const ch of str) {
    const g = shape(ch, bold);
    g.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        if (row[c] === "#") layer.rect(cx + c * scale, y + r * scale, scale, scale, color);
      }
    });
    cx += (g[0].length + 1) * scale + gap;
  }
  return cx - scale - gap - x;
}

/** Draws [text, color] runs one after another, spaced like one string. */
function runs(layer, x, y, parts, opts = {}) {
  const scale = opts.scale ?? 1;
  let cx = x;
  for (const [str, color, more] of parts) {
    cx += text(layer, cx, y, str, color, { ...opts, ...more }) + scale;
  }
  return cx - scale - x;
}

const runsWidth = (parts, opts = {}) =>
  parts.reduce((w, [str, , more], i) => w + textWidth(str, { ...opts, ...more }) + (i ? opts.scale ?? 1 : 0), 0);

// ---------------------------------------------------------------------------
// Layers: a grid of colors that turns into one <path> per color.
// ---------------------------------------------------------------------------

class Layer {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.px = new Array(w * h).fill(null);
  }

  set(x, y, c) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c;
  }

  get(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.px[y * this.w + x] : null;
  }

  rect(x, y, w, h, c) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c);
  }

  /** Draws rows of characters; `key` maps a character to a color. */
  draw(x, y, rows, key) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (key[row[i]]) this.set(x + i, y + j, key[row[i]]);
    });
    return this;
  }

  blit(src, x, y) {
    for (let j = 0; j < src.h; j++) {
      for (let i = 0; i < src.w; i++) if (src.get(i, j)) this.set(x + i, y + j, src.get(i, j));
    }
    return this;
  }

  /** Puts color c on empty pixels that touch a filled one. */
  outline(c, diagonal = false) {
    const filled = this.px.map(Boolean);
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    if (diagonal) near.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (filled[y * this.w + x]) continue;
        const touches = near.some(([dx, dy]) => {
          const i = x + dx;
          const j = y + dy;
          return i >= 0 && j >= 0 && i < this.w && j < this.h && filled[j * this.w + i];
        });
        if (touches) this.set(x, y, c);
      }
    }
    return this;
  }

  /** One <path> per color; runs of a row merge with the same run below. */
  paths() {
    const byColor = new Map();
    let open = new Map();
    for (let y = 0; y < this.h; y++) {
      const next = new Map();
      for (let x = 0; x < this.w; ) {
        const c = this.px[y * this.w + x];
        if (!c) {
          x++;
          continue;
        }
        let e = x + 1;
        while (e < this.w && this.px[y * this.w + e] === c) e++;
        const key = `${x},${e},${c}`;
        const rect = open.get(key) ?? { x, y, w: e - x, h: 0 };
        if (!rect.h) (byColor.get(c) ?? byColor.set(c, []).get(c)).push(rect);
        rect.h++;
        next.set(key, rect);
        x = e;
      }
      open = next;
    }
    return [...byColor]
      .map(([c, rs]) => `<path fill="${c}" d="${rs.map((r) => `M${r.x} ${r.y}h${r.w}v${r.h}h-${r.w}z`).join("")}"/>`)
      .join("");
  }
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/**
 * parts: layers, or { layer, cls } for an animated group. Pixels outside a
 * rounded (stepped) frame are clipped so every image has soft corners.
 */
function svg(w, h, label, parts, css = "") {
  const body = parts
    .map((p) => (p instanceof Layer ? p.paths() : `<g class="${p.cls}">${p.layer.paths()}</g>`))
    .join("");
  const frame = `M2 0H${w - 2}V1H${w - 1}V2H${w}V${h - 2}H${w - 1}V${h - 1}H${w - 2}V${h}H2V${h - 1}H1V${h - 2}H0V2H1V1H2Z`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w * PX}" height="${h * PX}" viewBox="0 0 ${w} ${h}" ` +
    `shape-rendering="crispEdges" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title>` +
    `<style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>` +
    `<clipPath id="f"><path d="${frame}"/></clipPath><g clip-path="url(#f)">${body}</g></svg>\n`
  );
}

// Frame-by-frame helpers. `step-end` holds each keyframe until the next one.
const BLINK = "@keyframes on{0%{opacity:1}50%{opacity:0}100%{opacity:0}}@keyframes off{0%{opacity:0}50%{opacity:1}100%{opacity:1}}";
const blink = (cls, seconds, delay = 0, start = "on") =>
  `.${cls}{${start === "off" ? "opacity:0;" : ""}animation:${start} ${seconds}s step-end ${delay}s infinite}`;

/** n frames shown in turn, each for `each` seconds. Frame 0 shows when still. */
function frames(prefix, n, each) {
  const pct = 100 / n;
  let css = `@keyframes ${prefix}{0%{opacity:1}${pct.toFixed(3)}%{opacity:0}100%{opacity:0}}`;
  for (let i = 0; i < n; i++) {
    css += `.${prefix}${i}{${i ? "opacity:0;" : ""}animation:${prefix} ${n * each}s step-end ${i * each}s infinite}`;
  }
  return css;
}

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A filled circle; centre and radius in art pixels. */
function disc(L, cx, cy, r, c) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) L.set(x, y, c);
    }
  }
}

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const dither = (x, y, t) => BAYER[y & 3][x & 3] < t * 16;

/** stops: [[row, color], ...]; rows between two colors are dithered. */
function band(x, y, stops) {
  for (let i = 0; i < stops.length - 1; i++) {
    const [y0, c0] = stops[i];
    const [y1, c1] = stops[i + 1];
    if (y < y1) return c0 === c1 || !dither(x, y, (y - y0 + 0.5) / (y1 - y0)) ? c0 : c1;
  }
  return stops.at(-1)[1];
}

/** A window with 2-pixel stepped corners: dark rim, light edge, fill. */
function box(L, x, y, w, h, { rim = C.ink, edge = C.white, fill = C.navy } = {}) {
  L.rect(x + 2, y, w - 4, 1, rim);
  L.rect(x + 2, y + h - 1, w - 4, 1, rim);
  L.rect(x, y + 2, 1, h - 4, rim);
  L.rect(x + w - 1, y + 2, 1, h - 4, rim);
  for (const [i, j] of [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]]) L.set(x + i, y + j, rim);
  if (edge) {
    L.rect(x + 2, y + 1, w - 4, 1, edge);
    L.rect(x + 2, y + h - 2, w - 4, 1, edge);
    L.rect(x + 1, y + 2, 1, h - 4, edge);
    L.rect(x + w - 2, y + 2, 1, h - 4, edge);
    L.rect(x + 2, y + 2, w - 4, h - 4, fill);
  } else {
    L.rect(x + 2, y + 1, w - 4, h - 2, fill);
    L.rect(x + 1, y + 2, w - 2, h - 4, fill);
  }
}

// ---------------------------------------------------------------------------
// Sprites
// ---------------------------------------------------------------------------

/** The mango hero, facing right. step 0/1 are the two walking frames. */
function mango(step) {
  const S = new Layer(28, 29);
  const cx = 13;
  const cy = 13.4 + step; // the body bobs a pixel on the second frame
  const a = 9.4; // along the tilted long axis
  const b = 8.3;
  const tilt = (22 * Math.PI) / 180;
  const ca = Math.cos(tilt);
  const sa = Math.sin(tilt);
  const inBody = (x, y) => {
    const dx = x + 0.5 - cx;
    const dy = y + 0.5 - cy;
    const u = (dx * ca - dy * sa) / a;
    const v = (dx * sa + dy * ca) / b;
    return u * u + v * v <= 1 ? u : null;
  };
  for (let y = 0; y < S.h; y++) {
    for (let x = 0; x < S.w; x++) {
      const u = inBody(x, y);
      if (u === null) continue;
      // Like the fruit: red at the stem end, yellow at the far end.
      let c = u > 0.42 ? C.red : u > -0.28 ? C.orange : C.yellow;
      const lit = (-0.55 * (x + 0.5 - cx)) / a - (0.83 * (y + 0.5 - cy)) / b;
      if (lit < -0.6) c = c === C.yellow ? C.orange : c === C.orange ? C.red : C.plum;
      S.set(x, y, c);
    }
  }
  const [mx, my] = [Math.round(cx), Math.round(cy)];
  S.draw(mx - 6, my - 6, [".ww", "ww.", "w.."], { w: C.white }); // shine

  // feet, arms, stem and leaf go in before the outline, so it wraps them too
  const fy = 23;
  const feet = step ? [[6, fy], [15, fy - 1]] : [[7, fy - 1], [14, fy]];
  for (const [x, y] of feet) S.rect(x, y, 4, 2, C.brown);
  const arms = step ? [[3, my + 5], [22, my + 3]] : [[3, my + 3], [22, my + 5]];
  for (const [x, y] of arms) S.rect(x, y, 2, 2, C.orange);
  const stem = mx + 3;
  const top = [...Array(S.h).keys()].find((y) => inBody(stem, y) !== null);
  S.rect(stem, top - 2, 1, 2, C.brown);
  // the leaf flutters between frames
  const leaf = step ? ["...lll", "..lggg", "lggg..", "gg...."] : ["..llll", ".lgggg", "lggg..", "g....."];
  S.draw(stem + 1, top - 5, leaf, { l: C.lime, g: C.green });
  S.outline(C.ink);

  // face: big eyes with a glint, cheeks, small smile
  const ex = mx - 1;
  const ey = my - 1;
  for (const x of [ex, ex + 5]) S.draw(x, ey, ["wk", "kk", "kk"], { k: C.ink, w: C.white });
  S.rect(ex - 2, ey + 4, 2, 1, C.pink);
  S.rect(ex + 7, ey + 4, 2, 1, C.pink);
  S.draw(ex + 2, ey + 4, ["k.k", ".k."], { k: C.ink });
  return S;
}

const HEART = [".ss.ss.", "swsssss", "sssssss", ".sssss.", "..sss..", "...s..."];

const CLOUDS = [
  [
    ".......oooo...........",
    "....ooorrrroo.........",
    "..oorrrrrrrrrroooo....",
    ".orrrrrrrrrrrrrrrrroo.",
    "rrrrrrrrrrrrrrrrrrrrrr",
    ".pppppppppppppppppppp.",
  ],
  [
    "....oooo......",
    "..oorrrrooo...",
    ".orrrrrrrrrro.",
    "pppppppppppppp",
  ],
];

const PINE = ["..k..", ".kkk.", "..k..", ".kkk.", "kkkkk", ".kkk.", "kkkkk", "..k.."];

// ---------------------------------------------------------------------------
// Hero: a title screen, the mango walking through a sunset
// ---------------------------------------------------------------------------

function hero() {
  const H = 100;
  const G = 82; // first row of ground
  const rand = rng(20230301);

  const title = "JONGYOUNG KO";
  const tw = textWidth(title, { scale: 2, gap: 2 });
  const tx = Math.round((W - tw) / 2);
  const ty = 13;
  const sub1 = [["SOFTWARE ENGINEER", C.white]];
  const s1w = runsWidth(sub1);
  const s1x = Math.round((W - s1w) / 2);

  // the mango's thought bubble, up and to the right of its head
  const thoughts = ["AI...", "AGENT...", "AI AGENT!"];
  const bw = Math.max(...thoughts.map((t) => textWidth(t, { bold: true }))) + 16;
  const [bx, by, bh] = [88, 42, 14];
  const keepClear = [
    [tx - 6, ty - 6, tw + 12, 27],
    [s1x - 4, 28, s1w + 8, 14],
    [bx - 14, by - 5, bw + 19, bh + 24],
    [0, 0, 74, 15],
    [W - 40, 0, 40, 15],
  ];
  const isClear = (x, y) => keepClear.every(([a, b, w, h]) => x < a || y < b || x >= a + w || y >= b + h);

  // sky, sun
  const sky = new Layer(W, H);
  const stops = [
    [0, C.ink], [46, C.ink], [50, C.navy], [54, C.navy], [58, C.plum],
    [62, C.plum], [66, C.red], [70, C.red], [74, C.orange], [G, C.orange],
  ];
  for (let y = 0; y < G; y++) for (let x = 0; x < W; x++) sky.set(x, y, band(x, y, stops));
  const [sunX, sunY, sunR] = [W / 2, 78, 14];
  for (let y = sunY - sunR; y < G; y++) {
    for (let x = sunX - sunR; x <= sunX + sunR; x++) {
      if ((x + 0.5 - sunX) ** 2 + (y + 0.5 - sunY) ** 2 > sunR * sunR) continue;
      if ([71, 74, 76, 78, 80].includes(y)) continue;
      sky.set(x, y, C.yellow);
    }
  }

  // stars: some twinkle into small crosses
  const stars = new Layer(W, H);
  const twinkles = [new Layer(W, H), new Layer(W, H), new Layer(W, H)];
  const placed = [];
  for (let i = 0; i < 2000 && placed.length < 44; i++) {
    const x = 3 + Math.floor(rand() * (W - 6));
    const y = 3 + Math.floor(rand() * 42);
    if (!isClear(x, y) || placed.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 9)) continue;
    placed.push([x, y]);
    const k = placed.length % 5;
    if (k === 0) {
      stars.set(x, y, C.white);
      const t = twinkles[placed.length % 3];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) t.set(x + dx, y + dy, C.silver);
    } else {
      stars.set(x, y, [C.white, C.silver, C.slate, C.silver][k - 1]);
    }
  }

  // clouds, mountains, hills and ground scroll at their own speeds
  const clouds = new Layer(W * 2, H);
  for (const [x, y, i] of [[18, 50, 0], [112, 57, 1], [196, 49, 1], [268, 55, 0]]) {
    for (const off of [0, W]) clouds.draw(x + off, y, CLOUDS[i], { o: C.orange, r: C.red, p: C.plum });
  }

  const far = new Layer(W * 2, H);
  const peaks = [
    [16, 11, 0.85], [58, 14, 0.7], [100, 8, 0.9], [146, 12, 0.8],
    [190, 8, 1], [232, 15, 0.7], [276, 9, 0.9], [314, 12, 0.8],
  ];
  for (let x = 0; x < W * 2; x++) {
    let h = 3;
    for (const [p, ph, s] of peaks) {
      let d = Math.abs((x % W) - p);
      d = Math.min(d, W - d);
      h = Math.max(h, Math.round(ph - d * s));
    }
    for (let y = G - h; y < G; y++) far.set(x, y, y === G - h ? C.red : C.plum);
  }

  const HT = 140; // hills and ground repeat every 140 art pixels
  const hills = new Layer(W + HT, H);
  const hillTop = (x) => {
    const t = ((x % HT) / HT) * Math.PI * 2;
    return G - Math.round(5 + 2.5 * Math.sin(t) + 1.5 * Math.sin(2 * t + 1.3));
  };
  for (let x = 0; x < W + HT; x++) for (let y = hillTop(x); y < G; y++) hills.set(x, y, C.navy);
  for (const off of [0, HT, HT * 2]) {
    for (const p of [11, 18, 63, 100, 107]) hills.draw(off + p - 2, hillTop(off + p) - 6, PINE, { k: C.ink });
  }

  const ground = new Layer(W + HT, H);
  for (let x = 0; x < W + HT; x++) {
    const u = x % HT;
    ground.set(x, G, C.green);
    ground.set(x, G + 1, C.teal);
    ground.rect(x, G + 2, 1, H - G - 2, C.ink);
    if ((u * 7) % 13 === 5) ground.set(x, G + 3 + (u % 3), C.dusk);
    if ([3, 21, 37, 56, 71, 90, 109, 127].includes(u)) ground.set(x, G - 1, C.green);
    if ([4, 38, 72, 110].includes(u)) ground.rect(x, G - 2, 1, 2, C.green);
  }
  for (const off of [0, HT, HT * 2]) {
    // flowers
    for (const [p, c] of [[28, C.pink], [97, C.yellow]]) {
      ground.rect(off + p, G - 3, 1, 3, C.green);
      ground.draw(off + p - 1, G - 5, [".f.", "fcf", ".f."], { f: c, c: C.white });
    }
    // rock
    ground.draw(off + 58, G - 3, [".sss.", "sswss", "sssss"], { s: C.slate, w: C.silver });
    // bush
    ground.draw(off + 116, G - 4, ["..gg...", ".gllgg.", "ggggggg", "ttttttt"], {
      g: C.green, l: C.lime, t: C.teal,
    });
  }

  // the hero, and a shadow that stays put while the ground slides by
  const hx = 52;
  const hy = G - 24;
  const walk = [new Layer(W, H), new Layer(W, H)];
  walk.forEach((L, i) => {
    L.rect(hx + 6, G, 16, 1, C.teal);
    L.blit(mango(i), hx, hy);
  });

  // text
  const fg = new Layer(W, H);
  runs(fg, 6, 4, [["1P", C.orange], [" ", null], ["MANGOERIC", C.white]]);
  for (let i = 0; i < 3; i++) fg.draw(W - 6 - 25 + i * 9, 4, HEART, { s: C.scarlet, w: C.white });
  titleText(fg, tx, ty, title);
  runs(fg, s1x, 31, sub1);

  // thought bubble: a cloud with puffs that lead down to the leaf; the words take turns
  const ox = 12; // room left of the bubble for the puffs
  const B = new Layer(bw + ox + 2, bh + 16);
  B.rect(ox + 4, 3, bw - 6, bh - 4, C.white);
  for (let x = 5; x <= bw - 3; x += 6) {
    disc(B, ox + x, 4, 3.2, C.white);
    disc(B, ox + x + 3, bh - 2.5, 3.2, C.white);
  }
  disc(B, ox + 4, bh / 2, 3.8, C.white);
  disc(B, ox + bw - 2, bh / 2, 3.8, C.white);
  disc(B, ox + 1, bh + 4.5, 2.4, C.white);
  disc(B, ox - 5.5, bh + 9.5, 1.5, C.white);
  B.outline(C.ink);
  const bubble = new Layer(W, H).blit(B, bx - ox - 1, by - 1);
  const words = thoughts.map((t) => {
    const L = new Layer(W, H);
    text(L, bx + Math.round((bw - textWidth(t, { bold: true })) / 2), by + 3, t, C.ink, { bold: true });
    return L;
  });

  const start = new Layer(W, H);
  const ps = [["▶", C.yellow], [" ", null], ["PRESS START", C.white]];
  runs(start, Math.round((W - runsWidth(ps)) / 2), G + 7, ps);

  const css =
    BLINK +
    blink("t0", 2.6) +
    blink("t1", 3.4, 0.9) +
    blink("t2", 2.1, 1.6) +
    `@keyframes s2{to{transform:translateX(-${W}px)}}@keyframes s1{to{transform:translateX(-140px)}}` +
    `.cl{animation:s2 130s steps(${W}) infinite}.mt{animation:s2 84s steps(${W}) infinite}` +
    ".hl{animation:s1 24s steps(140) infinite}.gd{animation:s1 9s steps(140) infinite}" +
    blink("w0", 0.44) +
    blink("w1", 0.44, 0, "off") +
    frames("b", thoughts.length, 1.3) +
    "@keyframes ps{0%{opacity:1}65%{opacity:0}100%{opacity:0}}.ps{animation:ps 1.2s step-end infinite}";

  return svg(
    W,
    H,
    "JongYoung Ko, software engineer. A pixel-art title screen: a mango walks through a sunset, thinking about AI agents. Press start.",
    [
      sky,
      stars,
      ...twinkles.map((layer, i) => ({ layer, cls: `t${i}` })),
      { layer: clouds, cls: "cl" },
      { layer: far, cls: "mt" },
      { layer: hills, cls: "hl" },
      { layer: ground, cls: "gd" },
      { layer: walk[0], cls: "w0" },
      { layer: walk[1], cls: "w1" },
      bubble,
      ...words.map((layer, i) => ({ layer, cls: `b${i}` })),
      fg,
      { layer: start, cls: "ps" },
    ],
    css,
  );
}

/** Big title letters: yellow over orange, dark outline, red drop shadow. */
function titleText(L, x, y, str, scale = 2) {
  const w = textWidth(str, { scale, gap: 2 }) + 4;
  const h = 7 * scale + 4;
  const M = new Layer(w, h);
  text(M, 2, 2, str, 1, { scale, gap: 2 });
  const near = (i, j) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (M.get(i + dx, j + dy)) return true;
    return false;
  };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (near(i, j)) L.set(x - 2 + i, y - 2 + j + 2, C.red);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (near(i, j)) L.set(x - 2 + i, y - 2 + j, C.ink);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (!M.get(i, j)) continue;
      const row = j - 2;
      L.set(x - 2 + i, y - 2 + j, row < 7 ? C.yellow : C.orange);
    }
  }
}

// ---------------------------------------------------------------------------
// Two columns under the title screen: the quest log on the left, the save
// files on the right. Each column is CW art pixels wide and shown at 48.5% of
// the README, so its pixels are finer than the title screen's.
// ---------------------------------------------------------------------------

const CW = 220;
const TAB_H = 13;
const CARD_H = 45;
// The gap a line break leaves between images stacked in the right column
// (about 6 CSS pixels), in art pixels; the left column leaves the same gap so
// the two columns line up.
const COL_GAP = 3;

const TAB_ICONS = {
  quest: {
    rows: [".kkk.", "kyyyk", "kyyyk", ".kyk.", ".kyk.", "..k..", ".kkk.", ".kyk.", ".kkk."],
    key: { k: C.ink, y: C.yellow },
  },
  files: {
    rows: [".kkkkkkk.", "kbssskbbk", "kbsksbbbk", "kbssbbbbk", "kbbbbbbbk", "kbwwwwwbk", "kbwrrrwbk", "kbwwwwwbk", ".kkkkkkk."],
    key: { k: C.ink, b: C.blue, s: C.silver, w: C.white, r: C.red },
  },
};

/** A tab: icon, label, a dotted rule and a note on the right, at row y. */
function drawTab(L, y, label, right, icon) {
  box(L, 0, y, L.w, TAB_H, { rim: C.ink, edge: C.dusk, fill: C.ink });
  const { rows, key } = TAB_ICONS[icon];
  L.draw(6 + Math.floor((9 - rows[0].length) / 2), y + 2, rows, key);
  const lw = text(L, 19, y + 3, label, C.yellow, { bold: true });
  const rw = textWidth(right);
  text(L, L.w - 8 - rw, y + 3, right, C.slate);
  for (let x = 19 + lw + 6; x < L.w - 8 - rw - 5; x += 2) L.set(x, y + 6, C.dusk);
}

function filesTab() {
  const L = new Layer(CW, TAB_H);
  drawTab(L, 0, "SAVE FILES", "STAGE 2", "files");
  return svg(CW, TAB_H, "Save files", [L]);
}

// The projects' own icons, pixelated: rendered 8x larger, then each 8x8 block
// took its most common colour. Sources: passbaton-home/brand/mark.svg and
// OhMySalary/src/app/icon.svg.
const PASSBATON_ICON = {
  rows: [
    "....aaaaaaaaaaaaaaaa....",
    "..aaaaaaaaaaaaaaaaaaaa..",
    ".aaaaaaaaaaaaaaaaaaaaaa.",
    ".aaaaaaaaaaaaaaaaaaaaaa.",
    "aaaaaaaaaaaaaaaaaaaaaaaa",
    "aaaaaaaaaaaaaaaaaaaaaaaa",
    "aaaaaaaaaaaaaaaaakkaaaaa",
    "aaaaaaaaaaaaaaaakkkkaaaa",
    "aaaaaaaaaaaaaaakkkkkaaaa",
    "aaaaaaakkaaaaakkkkkkaaaa",
    "aaakkaakkkaaakkkkkkaaaaa",
    "aaakkkaakkkaakkkkkaaaaaa",
    "aaaakkkaakaakkkkkaaaaaaa",
    "aaaaakkkaaakkkkkaaaaaaaa",
    "aaaaaaakkakkkkkaaaaaaaaa",
    "aaaaaaaaakkkkkkaaaaaaaaa",
    "aaaaaaaaakkkkkaaaaaaaaaa",
    "aaaaaaaaaakkkaaaaaaaaaaa",
    "aaaaaaaaaaaaaaaaaaaaaaaa",
    "aaaaaaaaaaaaaaaaaaaaaaaa",
    "kaaaaaaaaaaaaaaaaaaaaaak",
    "kaaaaaaaaaaaaaaaaaaaaaak",
    ".kaaaaaaaaaaaaaaaaaaaak.",
    ".kkkaaaaaaaaaaaaaaaakkk.",
    "..kkkkkkkkkkkkkkkkkkkk..",
    "....kkkkkkkkkkkkkkkk....",
  ],
  key: { a: "#2dd4bf", k: "#04221e" },
};
const OHMYSALARY_ICON = {
  rows: [
    "...gggggggggggggggggg...",
    "..gggggggggggggggggggg..",
    ".gggggggggggggggggggggg.",
    "gggggggggggggggggggggggg",
    "gggggggggggggggggggggggg",
    "ggggggggggrrrrgggggggggg",
    "ggggggggggrrrrgggggggggg",
    "ggggggggggrrrrgggggggggg",
    "ggggggggggrrrrgggggggggg",
    "ggggggggggrrrrggssssgggg",
    "ggggggggggrrrrggssssgggg",
    "gggggggggggrrgggssssgggg",
    "ggggssssgggrrgggssssgggg",
    "ggggssssgggrrgggssssgggg",
    "ggggssssggggggggssssgggg",
    "ggggssssggggggggssssgggg",
    "ggggssssgggrrrggssssgggg",
    "ggggssssggrrrrggssssgggg",
    "ggggssssggrrrrggssssgggg",
    "gggggssggggggggggssggggg",
    "gggggggggggggggggggggggg",
    ".gggggggggggggggggggggg.",
    "..gggggggggggggggggggg..",
    "...gggggggggggggggggg...",
  ],
  key: { g: "#13261f", s: "#8fa89a", r: "#e8665b" },
};
const pixelIcon = ({ rows, key }) => new Layer(rows[0].length, rows.length).draw(0, 0, rows, key);

/** Three linked pages; the active one glows. */
function docs(active) {
  const S = new Layer(24, 24);
  const nodes = [[1, 1], [15, 3], [8, 14]];
  const centre = ([x, y]) => [x + 3, y + 4];
  const line = ([x0, y0], [x1, y1], c) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) {
      if (i % 2) continue;
      S.set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
    }
  };
  for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
    line(centre(nodes[i]), centre(nodes[j]), i === active || j === active ? C.cyan : C.slate);
  }
  const PAGE = ["kkkkk..", "kwwwkk.", "kwwwkwk", "kwwwwwk", "kssswwk", "kwwwwwk", "ksssswk", "kwwwwwk", "kkkkkkk"];
  nodes.forEach(([x, y], i) => {
    S.draw(x, y, PAGE, { k: i === active ? C.cyan : C.ink, w: C.white, s: i === active ? C.sky : C.silver });
  });
  return S;
}

// The three save files share one cycle: the menu cursor rests on each in turn.
const SELECT_FILES = 3;
const SELECT_EACH = 1.6;

function saveFile({ n, title, badge, date, tagline, meta, icon, label }) {
  const h = CARD_H;
  const x0 = 39;
  const room = CW - 8 - x0;
  const [r1, r2, r3] = [8, 20, 32];
  const frame = new Layer(CW, h);
  box(frame, 0, 0, CW, h, { rim: C.ink, edge: C.silver, fill: C.navy });
  text(frame, CW - 8 - textWidth(date), r1, date, C.silver);

  // selected: brighter card, yellow edge, a cursor, and OPEN where the date was
  const hi = new Layer(CW, h);
  box(hi, 0, 0, CW, h, { rim: C.ink, edge: C.yellow, fill: C.blue });
  text(hi, 33, r1, "▶", C.yellow);
  const open = [["OPEN", C.yellow, { bold: true }], [" ", null], ["▶", C.yellow]];
  runs(hi, CW - 8 - runsWidth(open), r1, open);

  const fg = new Layer(CW, h);
  box(fg, 2, 7, 30, 30, { rim: C.ink, edge: C.dusk, fill: C.ink });
  const tw = textWidth(title, { bold: true });
  const badgeW = badge ? textWidth(badge.text) + 4 : 0;
  const lines = [
    [tw + (badge ? 5 + badgeW : 0) + 8 + Math.max(textWidth(date), runsWidth(open)), title],
    [textWidth(tagline), tagline],
    [runsWidth(meta), meta.map((m) => m[0]).join("")],
  ];
  for (const [w, what] of lines) if (w > room) throw new Error(`save file line too long: ${what}`);
  text(fg, x0, r1, title, C.white, { bold: true });
  text(fg, x0, r2, tagline, C.white);
  runs(fg, x0, r3, meta);

  const parts = [frame, { layer: hi, cls: "hi" }, fg];
  const cycle = SELECT_FILES * SELECT_EACH;
  let css =
    `@keyframes hi{0%{opacity:1}${(100 / SELECT_FILES).toFixed(3)}%{opacity:0}100%{opacity:0}}` +
    `.hi{opacity:0;animation:hi ${cycle}s step-end ${(n - 1) * SELECT_EACH}s infinite}`;
  if (badge) {
    const b = new Layer(CW, h);
    const bx = x0 + tw + 5;
    b.rect(bx + 1, r1 - 1, badgeW - 2, 9, badge.color);
    b.rect(bx, r1, badgeW, 7, badge.color);
    text(b, bx + 2, r1, badge.text, C.ink);
    parts.push({ layer: b, cls: "bd" });
    css += "@keyframes bd{0%{opacity:1}75%{opacity:0}100%{opacity:0}}.bd{animation:bd 1.6s step-end infinite}";
  }
  // the icon sits in the middle of its 26 x 26 well
  const place = (S) => new Layer(CW, h).blit(S, 4 + Math.floor((26 - S.w) / 2), 9 + Math.floor((26 - S.h) / 2));
  if (icon.frames.length === 1) {
    parts.push(place(icon.frames[0]));
  } else {
    icon.frames.forEach((S, i) => parts.push({ layer: place(S), cls: `i${i}` }));
    css += frames("i", icon.frames.length, icon.each);
  }
  return svg(CW, h, label, parts, css);
}

// ---------------------------------------------------------------------------
// Quest log: the career in a few lines, under its tab
// ---------------------------------------------------------------------------

/** A monitor with a prompt: the main quest's emblem. */
function monitorIcon() {
  const L = new Layer(17, 15);
  L.rect(1, 1, 15, 10, C.silver);
  L.rect(3, 3, 11, 6, C.ink);
  for (const [x, y] of [[5, 4], [6, 5], [5, 6]]) L.set(x, y, C.cyan);
  L.rect(8, 6, 2, 1, C.cyan);
  L.rect(7, 11, 3, 1, C.silver);
  L.rect(5, 12, 7, 1, C.silver);
  return L.outline(C.ink);
}

function questLog() {
  const pad = 8;
  const indent = 10; // room for the ▶ marker
  const rows = [
    {
      head: [["MAIN QUEST", C.yellow, { bold: true }]],
      sub: [["SOFTWARE ENGINEER", C.white]],
      right: "2023.03 ~",
      icon: monitorIcon(),
    },
    { quest: [["AI Marketing Agent", C.white]] },
    { quest: [["Hospital search & booking agent", C.white]] },
    { quest: [["Hospital chatbot & knowledge service", C.white]] },
    { divider: true },
    { head: [["SIDE QUEST", C.cyan, { bold: true }]], right: "2024.07 ~ 2025.04" },
    { quest: [["Beyond_Imagination", C.white], [" · side project", C.silver]] },
    { divider: true },
    { head: [["PROLOGUE", C.pink, { bold: true }]], right: "2013 ~ 2022" },
    { quest: [["B.S. Microbiology", C.white]] },
    { quest: [["QC at Abbott Diagnostics", C.white]] },
  ];
  const heightOf = (r) => (r.divider ? 7 : r.icon ? 22 : r.head ? 13 : 12);
  const content = rows.reduce((sum, r) => sum + heightOf(r), 0);
  // the panel ends level with the third save file in the right column
  const panelH = 3 * CARD_H + 2 * COL_GAP;
  const top = TAB_H + COL_GAP;
  let y = top + Math.floor((panelH - content) / 2) + 1;
  if (content + 4 > panelH) throw new Error("quest log does not fit its panel");
  for (const r of rows) {
    r.y = y;
    y += heightOf(r);
  }
  const h = top + panelH;
  const bg = new Layer(CW, h);
  drawTab(bg, 0, "QUEST LOG", "STAGE 1", "quest");
  box(bg, 0, top, CW, panelH, { rim: C.ink, edge: C.silver, fill: C.navy });
  for (const r of rows) {
    if (r.divider) {
      for (let x = pad; x < CW - pad; x += 2) bg.set(x, r.y + 2, C.slate);
      continue;
    }
    const segs = r.head ?? r.quest;
    let x = pad + (r.quest ? indent : 0);
    let ty = r.y;
    if (r.icon) {
      // the emblem, with the quest's name and the job on two lines beside it
      bg.blit(r.icon, pad - 1, r.y + 1);
      x = pad + r.icon.w + 4;
      ty = r.y;
      if (runsWidth(r.sub) > CW - pad - x) throw new Error("quest log line too long: " + r.sub[0][0]);
      runs(bg, x, r.y + 10, r.sub);
    }
    const room = CW - pad - x - (r.right ? textWidth(r.right) + 8 : 0);
    if (runsWidth(segs) > room) throw new Error(`quest log line too long: ${segs.map((p) => p[0]).join("")}`);
    runs(bg, x, ty, segs);
    if (r.right) text(bg, CW - pad - textWidth(r.right), ty, r.right, C.silver);
    if (r.quest) text(bg, pad + 2, r.y, "▶", C.orange);
  }
  const label =
    "Quest log. Main quest, software engineer since 2023.03: AI Marketing Agent, " +
    "hospital search and booking agent, hospital chatbot and knowledge service. " +
    "Side quest, 2024.07 to 2025.04: Beyond_Imagination, a team side project. " +
    "Prologue, 2013 to 2022: B.S. in microbiology, then QC at Abbott Diagnostics.";
  return svg(CW, h, label, [bg]);
}

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------

const BUTTON_ICONS = {
  globe: ["..kkk..", ".k.k.k.", "kkkkkkk", "k..k..k", "kkkkkkk", ".k.k.k.", "..kkk.."],
  mail: ["kkkkkkkkk", "kk.....kk", "k.k...k.k", "k..k.k..k", "k...k...k", "k.......k", "kkkkkkkkk"],
  play: [".kkkkkkk.", "kkkcckkkk", "kkkccckkk", "kkkcccckk", "kkkccckkk", "kkkcckkkk", ".kkkkkkk."],
};

function button(label, iconName, { fill, light, dark, ink }) {
  const w = Math.round(W * 0.31);
  const h = 20;
  const bg = new Layer(w, h);
  box(bg, 0, 0, w, h, { rim: C.ink, edge: null, fill });
  bg.rect(2, 1, w - 4, 1, light);
  bg.rect(1, 2, 1, h - 5, light);
  bg.rect(2, h - 3, w - 4, 1, dark);
  bg.rect(2, h - 2, w - 4, 1, dark);
  bg.rect(w - 2, 2, 1, h - 4, dark);
  const icon = BUTTON_ICONS[iconName];
  bg.draw(7, Math.round((h - 1 - icon.length) / 2), icon, { k: ink, c: fill, w: fill });
  text(bg, 7 + icon[0].length + 5, 6, label, ink, { bold: true });
  const arrow = new Layer(w, h);
  text(arrow, w - 11, 6, "▶", ink);
  return svg(w, h, label, [bg, { layer: arrow, cls: "ar" }], BLINK + blink("ar", 1));
}

// ---------------------------------------------------------------------------

const files = {
  "hero.svg": hero(),
  "quest-log.svg": questLog(),
  "tab-files.svg": filesTab(),
  "file-passbaton.svg": saveFile({
    n: 1,
    title: "PassBaton",
    badge: { text: "NEW", color: C.orange },
    date: "2026.12",
    tagline: "Checkup for AI-built apps",
    meta: [["SOLO", C.cyan], [" · ", C.silver], ["passbaton.dev", C.cyan]],
    icon: { frames: [pixelIcon(PASSBATON_ICON)] },
    label: "File 1: PassBaton, 2026.12. Security checkup for AI-built apps. Solo project, passbaton.dev",
  }),
  "file-ohmysalary.svg": saveFile({
    n: 2,
    title: "ohMySalary",
    badge: { text: "LIVE", color: C.green },
    date: "2026.09",
    tagline: "Salary rank & take-home pay",
    meta: [["SOLO", C.cyan], [" · ", C.silver], ["ohmysalary.bid", C.cyan]],
    icon: { frames: [pixelIcon(OHMYSALARY_ICON)] },
    label: "File 2: ohMySalary, 2026.09. Salary rank and take-home pay in Korea. Solo project, live at ohmysalary.bid",
  }),
  "file-doculink.svg": saveFile({
    n: 3,
    title: "DocuLink",
    date: "2024",
    tagline: "Confluence links as a graph",
    meta: [["TEAM OF 5", C.cyan], [" · ", C.silver], ["Codegeist 2024", C.cyan]],
    icon: { frames: [0, 1, 2].map(docs), each: 0.6 },
    label: "File 3: DocuLink, 2024. Confluence page links as a live graph. Team of five, Atlassian Codegeist 2024",
  }),
  "btn-website.svg": button("WEBSITE", "globe", { fill: C.orange, light: C.yellow, dark: C.red, ink: C.ink }),
  "btn-email.svg": button("EMAIL", "mail", { fill: C.blue, light: C.sky, dark: C.navy, ink: C.white }),
  "btn-youtube.svg": button("YOUTUBE", "play", { fill: C.red, light: C.scarlet, dark: C.plum, ink: C.white }),
};

mkdirSync(OUT, { recursive: true });
const hash = (str) => createHash("sha1").update(str).digest("hex").slice(0, 8);
const written = new Map(); // "hero" -> "hero.1a2b3c4d.svg"
for (const [name, content] of Object.entries(files)) {
  const base = name.replace(/\.svg$/, "");
  const file = `${base}.${hash(content)}.svg`;
  writeFileSync(join(OUT, file), content);
  written.set(base, file);
  console.log(`${file.padEnd(30)} ${(content.length / 1024).toFixed(1).padStart(5)} KB`);
}
const keep = new Set(written.values());
for (const old of readdirSync(OUT)) {
  if (old.endsWith(".svg") && !keep.has(old)) rmSync(join(OUT, old));
}

const readme = join(OUT, "..", "README.md");
const before = readFileSync(readme, "utf8");
const after = before.replace(/src="assets\/([a-z0-9-]+?)(?:\.[0-9a-f]{8})?\.svg(?:\?v=\w+)?"/g, (whole, base) => {
  if (!written.has(base)) throw new Error(`README.md links to an image this script does not draw: ${base}`);
  return `src="assets/${written.get(base)}"`;
});
if (after !== before) writeFileSync(readme, after);

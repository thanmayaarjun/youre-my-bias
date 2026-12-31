import * as THREE from "three";
import type { FoilName } from "./foils";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { StickerKind } from "../card";

// every sticker is modelled here from scratch: an outline, blown up like a little balloon.
type P = [number, number];
type Tint = (x: number, y: number, t: number) => THREE.Color;

const C = (h: string) => new THREE.Color(h);
export const PALETTE = {
  cherry: C("#ff2a86"), butter: C("#ffc21f"), milk: C("#d9c4ff"), sky: C("#1fb4ff"), leaf: C("#3f8f4a"), stem: C("#5a7d35"), blush: C("#ff9fae"),
};
const flat = (c: THREE.Color): Tint => () => c;

function smooth(pts: P[], n = 3): P[] {
  for (let k = 0; k < n; k++) {
    const out: P[] = [];
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    });
    pts = out;
  }
  return pts;
}
const ring = (n: number, f: (a: number) => P) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2));

const starPts = (inner = 0.52, n = 5) =>
  smooth(Array.from({ length: n * 2 }, (_, i): P => {
    const a = Math.PI / 2 + (i * Math.PI) / n, r = i % 2 ? inner : 1.12;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }), 4);
const heartPts = () =>
  ring(72, (t): P => {
    const a = -t; // counter-clockwise
    return [(16 * Math.sin(a) ** 3) / 16.5, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 1.5) / 16.5];
  });
const flowerPts = (n = 5) => ring(100, (a): P => {
  const r = 0.66 + 0.34 * Math.pow(Math.abs(Math.cos((n / 2) * (a - Math.PI / 2))), 0.62);
  return [Math.cos(a) * r, Math.sin(a) * r];
});
const cloudPts = () => {
  const blobs = [[-0.55, -0.12, 0.42], [0.55, -0.14, 0.4], [-0.18, 0.22, 0.52], [0.3, 0.12, 0.48], [0, -0.22, 0.36]];
  return ring(110, (a): P => {
    let r = 0.1;
    for (const [x, y, q] of blobs) {
      const b = x * Math.cos(a) + y * Math.sin(a), d = b * b - (x * x + y * y - q * q);
      if (d > 0) r = Math.max(r, b + Math.sqrt(d));
    }
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
};
const dropPts = () => ring(64, (a): P => {
  const k = Math.cos(a) * Math.pow(Math.sin(a / 2 - Math.PI / 4) ** 2, 0.55);
  return [k * 0.82, Math.sin(a) + (Math.sin(a) > 0 ? 0.12 * Math.sin(a) ** 4 : 0)];
});
const squarePts = () => smooth([[-0.85, -0.85], [0.85, -0.85], [0.85, 0.85], [-0.85, 0.85]], 2);

/** blow an outline up into a cushion. contours shrink toward (cx, cy), which leaves nice balloon ridges. */
function inflate(pts: P[], h: number, o: { cx?: number; cy?: number; z?: number; tint?: Tint; bump?: (x: number, y: number, t: number) => number; full?: number } = {}) {
  const { cx = 0, cy = 0, z = 0, tint = flat(PALETTE.milk), bump, full = 2.1 } = o;
  const n = pts.length, R = 12;
  const pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [];
  const add = (x: number, y: number, zz: number, t: number) => {
    pos.push(x, y, zz);
    const c = tint(x, y, t);
    col.push(c.r, c.g, c.b);
    uv.push(x * 0.5 + 0.5, y * 0.5 + 0.5);
  };
  add(cx, cy, z + h + (bump?.(cx, cy, 0) ?? 0), 0);
  for (let k = 1; k <= R; k++) {
    const t = Math.sin((k / R) * (Math.PI / 2));
    const e = Math.sqrt(Math.max(0, 1 - Math.pow(t, full)));
    for (const [px, py] of pts) {
      const x = cx + (px - cx) * t, y = cy + (py - cy) * t;
      add(x, y, z + h * e + (bump ? bump(x, y, t) * e : 0), t);
    }
  }
  for (let i = 0; i < n; i++) idx.push(0, 1 + i, 1 + ((i + 1) % n));
  for (let k = 0; k < R - 1; k++)
    for (let i = 0; i < n; i++) {
      const a = 1 + k * n + i, b = 1 + k * n + ((i + 1) % n), c = a + n, d = b + n;
      idx.push(a, c, d, a, d, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function paint(g: THREE.BufferGeometry, c: THREE.Color) {
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}
const join = (...g: THREE.BufferGeometry[]) => mergeGeometries(g, false)!;

function bow(c: THREE.Color) {
  const dark = c.clone().multiplyScalar(0.5);
  const tint: Tint = (x, y) => dark.clone().lerp(c, THREE.MathUtils.smoothstep(Math.hypot(x, y), 0.12, 0.62));
  const folds = (x: number, y: number) => 0.05 * Math.sin(Math.atan2(y, Math.abs(x)) * 13) * (1 - THREE.MathUtils.smoothstep(Math.hypot(x, y), 0.3, 1));
  const loop: P[] = smooth([[0.02, -0.1], [0.42, -0.3], [0.92, -0.42], [1.22, -0.2], [1.24, 0.26], [1.0, 0.62], [0.46, 0.4], [0.02, 0.12]], 3);
  const tail: P[] = smooth([[-0.02, 0.02], [0.2, -0.42], [0.36, -0.98], [0.56, -0.82], [0.82, -0.92], [0.56, -0.36], [0.2, 0.06]], 2);
  const flip = (p: P[]) => p.map(([x, y]): P => [-x, y]).reverse();
  const L = { tint, bump: folds, full: 2.6 };
  return join(
    inflate(tail, 0.1, { ...L, cx: 0.4, cy: -0.48 }), inflate(flip(tail), 0.1, { ...L, cx: -0.4, cy: -0.48 }),
    inflate(loop, 0.36, { ...L, cx: 0.72, cy: 0.06, z: 0.04 }), inflate(flip(loop), 0.36, { ...L, cx: -0.72, cy: 0.06, z: 0.04 }),
    inflate(smooth([[-0.2, -0.24], [0.2, -0.24], [0.22, 0.24], [-0.22, 0.24]], 3), 0.3, { tint: flat(c), z: 0.16, full: 3 }),
  );
}

function gem(pts: P[], facets: number, h: number) {
  const at = (u: number): P => {
    const f = ((u % 1) + 1) % 1 * pts.length, i = Math.floor(f), a = pts[i], b = pts[(i + 1) % pts.length];
    return [a[0] + (b[0] - a[0]) * (f - i), a[1] + (b[1] - a[1]) * (f - i)];
  };
  const v = (u: number, r: number, z: number) => { const [x, y] = at(u); return [x * r, y * r, z]; };
  const tri: number[] = [];
  const face = (...q: number[][]) => q.forEach((p) => tri.push(...p));
  for (let i = 0; i < facets; i++) {
    const a = i / facets, m = (i + 0.5) / facets, b = (i + 1) / facets;
    const T = 0.56, M = 0.82, zt = h, zm = h * 0.66, zg = h * 0.2;
    face([0, 0, zt], v(a, T, zt), v(b, T, zt));
    face(v(a, T, zt), v(m, M, zm), v(b, T, zt));
    face(v(a, T, zt), v(a, 1, zg), v(m, M, zm));
    face(v(m, M, zm), v(b, 1, zg), v(b, T, zt));
    face(v(m, M, zm), v(a, 1, zg), v(m, 1, zg));
    face(v(m, M, zm), v(m, 1, zg), v(b, 1, zg));
    face(v(a, 1, zg), v(a, 1, 0), v(m, 1, zg)); face(v(a, 1, 0), v(m, 1, 0), v(m, 1, zg));
    face(v(m, 1, zg), v(m, 1, 0), v(b, 1, zg)); face(v(m, 1, 0), v(b, 1, 0), v(b, 1, zg));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(tri, 3));
  const n = tri.length / 3, col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const f = Math.floor(i / 3), k = 0.62 + 0.55 * Math.abs(Math.sin(f * 12.9898) * 43758.5 % 1);
    col.set([k, k, k], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function cherries() {
  const ball = (x: number, y: number) => {
    const g = paint(new THREE.SphereGeometry(0.47, 28, 20), PALETTE.cherry);
    g.scale(1, 0.96, 0.78);
    g.translate(x, y, 0.3);
    return g;
  };
  const stem = (x: number, y: number, bx: number) => paint(new THREE.TubeGeometry(
    new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, y, 0.36), new THREE.Vector3(bx, 0.55, 0.2), new THREE.Vector3(0.18, 0.98, 0.14)), 14, 0.045, 8), PALETTE.stem);
  const leaf = inflate(smooth([[0.16, 0.98], [0.42, 0.76], [0.86, 0.72], [1.02, 0.86], [0.8, 1.06], [0.44, 1.12]], 3), 0.14, { cx: 0.6, cy: 0.92, z: 0.06, tint: flat(PALETTE.leaf) });
  return join(ball(-0.45, -0.38), ball(0.44, -0.52), stem(-0.42, 0, -0.2), stem(0.42, -0.12, 0.42), leaf);
}

const flower = (petal: THREE.Color, mid: THREE.Color) => join(
  inflate(flowerPts(), 0.3, {
    tint: (x, y, t) => petal.clone().lerp(petal.clone().multiplyScalar(0.78), 1 - THREE.MathUtils.smoothstep(t, 0.2, 0.6)),
    bump: (x, y, t) => -0.1 * (1 - THREE.MathUtils.smoothstep(t, 0, 0.5)) + 0.05 * Math.cos(5 * (Math.atan2(y, x) - Math.PI / 2)) * t,
  }),
  inflate(ring(32, (a): P => [Math.cos(a) * 0.27, Math.sin(a) * 0.27]), 0.2, { z: 0.17, tint: flat(mid) }),
);

export type MatName = "vinyl" | "chrome" | "foil" | "gem" | "gemCherry" | "gemPink" | "gemSky" | "gemButter" | "pearl" | "holo" | "flat";
type Def = { make: () => THREE.BufferGeometry; mat: MatName; size: number; label: string; foil?: FoilName };
const circle = () => ring(48, (a): P => [Math.cos(a), Math.sin(a)]);
const { cherry, butter, milk, sky } = PALETTE;

// ice at the top left, through lilac, to pink at the bottom right
const holoTint: Tint = (x, y) => {
  const t = THREE.MathUtils.clamp(0.5 + x * 0.34 - y * 0.34, 0, 1), a = C("#9be8ff"), b = C("#b9a2ff"), c = C("#ff9fe6");
  return t < 0.5 ? a.lerp(b, t * 2) : b.lerp(c, t * 2 - 1);
};
// a y2k glint: four points with deeply scooped sides
const sparkPts = () => ring(120, (a): P => {
  const c = Math.cos(a), n = Math.sin(a), k = 2.3;
  return [Math.sign(c) * Math.abs(c) ** k * 0.86, Math.sign(n) * Math.abs(n) ** k * 1.16];
});

const sheet = () => paint(new THREE.PlaneGeometry(2.4, 2.4), C("#ffffff"));

export const STICKERS: Record<StickerKind, Def> = {
  "foil-butterfly": { make: sheet, mat: "flat", size: 1.0, label: "butterfly", foil: "butterfly" },
  "foil-smiley": { make: sheet, mat: "flat", size: 0.85, label: "star-eyed smiley", foil: "smiley" },
  "foil-cd": { make: sheet, mat: "flat", size: 0.9, label: "cd", foil: "cd" },
  "foil-flame": { make: sheet, mat: "flat", size: 0.95, label: "flame", foil: "flame" },
  "foil-bolt": { make: sheet, mat: "flat", size: 0.95, label: "lightning bolt", foil: "bolt" },
  "foil-wings": { make: sheet, mat: "flat", size: 1.05, label: "winged heart", foil: "wings" },
  "foil-planet": { make: sheet, mat: "flat", size: 1.0, label: "planet", foil: "planet" },
  "foil-comet": { make: sheet, mat: "flat", size: 1.0, label: "shooting star", foil: "comet" },
  "foil-alien": { make: sheet, mat: "flat", size: 0.85, label: "alien", foil: "alien" },
  "foil-lips": { make: sheet, mat: "flat", size: 0.85, label: "lips", foil: "lips" },
  "foil-bias": { make: sheet, mat: "flat", size: 1.05, label: "my bias", foil: "bias" },
  "foil-era": { make: sheet, mat: "flat", size: 1.05, label: "idol era", foil: "era" },
  "foil-yapper": { make: sheet, mat: "flat", size: 1.0, label: "certified yapper", foil: "yapper" },
  "foil-xoxo": { make: sheet, mat: "flat", size: 0.8, label: "xoxo", foil: "xoxo" },
  "star-holo": { make: () => inflate(starPts(0.58), 0.5, { tint: holoTint }), mat: "holo", size: 0.76, label: "holo star" },
  "spark-chrome": { make: () => inflate(sparkPts(), 0.3, { tint: flat(C("#ffffff")) }), mat: "chrome", size: 0.8, label: "chrome sparkle" },
  "heart-holo": { make: () => inflate(heartPts(), 0.5, { tint: holoTint }), mat: "holo", size: 0.7, label: "holo heart" },
  "bow-chrome": { make: () => bow(C("#ffffff")), mat: "chrome", size: 0.88, label: "chrome bow" },
  "heart-cherry": { make: () => inflate(heartPts(), 0.5, { tint: flat(cherry) }), mat: "vinyl", size: 0.72, label: "hot pink heart" },
  "bow-cherry": { make: () => bow(cherry), mat: "vinyl", size: 0.88, label: "hot pink bow" },
  "star-chrome": { make: () => inflate(starPts(), 0.46, { tint: flat(C("#ffffff")) }), mat: "chrome", size: 0.72, label: "chrome star" },
  "flower-milk": { make: () => flower(milk, butter), mat: "vinyl", size: 0.72, label: "lilac flower" },
  "gem-clear": { make: () => gem(circle(), 8, 0.42), mat: "gem", size: 0.34, label: "clear gem" },
  "cherries": { make: cherries, mat: "vinyl", size: 0.72, label: "cherries" },
  "star-sky": { make: () => inflate(starPts(0.56), 0.5, { tint: flat(sky) }), mat: "foil", size: 0.76, label: "blue balloon star" },
  "bow-milk": { make: () => bow(milk), mat: "vinyl", size: 0.88, label: "lilac bow" },
  "heart-chrome": { make: () => inflate(heartPts(), 0.48, { tint: flat(C("#ffffff")) }), mat: "chrome", size: 0.62, label: "chrome heart" },
  "gem-heart": { make: () => gem(heartPts(), 10, 0.42), mat: "gemPink", size: 0.44, label: "pink heart gem" },
  "cloud": { make: () => inflate(cloudPts(), 0.42, { tint: flat(milk) }), mat: "vinyl", size: 0.84, label: "cloud" },
  "star-butter": { make: () => inflate(starPts(0.6), 0.46, { tint: flat(butter) }), mat: "vinyl", size: 0.68, label: "yellow star" },
  "bow-sky": { make: () => bow(sky), mat: "vinyl", size: 0.88, label: "blue bow" },
  "heart-butter": { make: () => inflate(heartPts(), 0.5, { tint: flat(butter) }), mat: "vinyl", size: 0.62, label: "yellow heart" },
  "flower-cherry": { make: () => flower(cherry, milk), mat: "vinyl", size: 0.66, label: "hot pink flower" },
  "bow-butter": { make: () => bow(butter), mat: "vinyl", size: 0.88, label: "yellow bow" },
  "gem-cherry": { make: () => gem(circle(), 8, 0.42), mat: "gemCherry", size: 0.34, label: "cherry gem" },
  "gem-drop": { make: () => gem(dropPts(), 9, 0.42), mat: "gemSky", size: 0.42, label: "blue teardrop gem" },
  "gem-square": { make: () => gem(squarePts(), 8, 0.4), mat: "gemButter", size: 0.36, label: "butter square gem" },
  "pearl": { make: () => { const g = paint(new THREE.SphereGeometry(1, 28, 20), C("#ffffff")); g.translate(0, 0, 0.55); return g; }, mat: "pearl", size: 0.22, label: "pearl" },
  "bead": { make: () => { const g = paint(new RoundedBoxGeometry(1.8, 1.8, 1.4, 4, 0.36), C("#fffdf7")); g.translate(0, 0, 0.7); return g; }, mat: "vinyl", size: 0.36, label: "letter bead" },
  "bead-round": { make: () => { const g = paint(new THREE.CylinderGeometry(1, 1, 0.95, 40, 1).rotateX(Math.PI / 2) as THREE.BufferGeometry, cherry); g.translate(0, 0, 0.48); return g; }, mat: "vinyl", size: 0.38, label: "round letter bead" },
};
export const BEAD_TOP = { bead: 1.41, "bead-round": 0.965 } as const;

const cache = new Map<string, THREE.BufferGeometry>();
export function stickerGeo(k: StickerKind) {
  let g = cache.get(k);
  if (!g) cache.set(k, (g = STICKERS[k].make()));
  return g;
}

export function rounded(w: number, h: number, r: number, holeInset = 0) {
  const path = (p: THREE.Path, w: number, h: number, r: number) => {
    const x = -w / 2, y = -h / 2;
    p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
    p.lineTo(x + w, y + h - r); p.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
    p.lineTo(x + r, y + h); p.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
    p.lineTo(x, y + r); p.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  };
  const s = new THREE.Shape();
  path(s, w, h, r);
  if (holeInset) { const p = new THREE.Path(); path(p, w - holeInset * 2, h - holeInset * 2, Math.max(0.02, r - holeInset)); s.holes.push(p); }
  return s;
}
/** flat rounded card face with 0..1 uvs */
export function face(w: number, h: number, r: number) {
  const g = new THREE.ShapeGeometry(rounded(w, h, r), 14);
  const p = g.attributes.position, uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}

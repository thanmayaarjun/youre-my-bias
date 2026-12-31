import { BIG, TECH, canvas } from "./print";

// flat die-cut foil stickers. every drawing here is original and built from simple shapes.
// they are drawn on a 512 square, get a white die-cut edge, and the shader turns them holographic.
type G = CanvasRenderingContext2D;
const S = 512, M = 256, INK = "#1b0b3a";
const grad = (g: G, x0: number, y0: number, x1: number, y1: number, ...c: string[]) => {
  const q = g.createLinearGradient(x0, y0, x1, y1);
  c.forEach((k, i) => q.addColorStop(i / (c.length - 1), k));
  return q;
};
const poly = (g: G, p: number[][]) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
const disc = (g: G, x: number, y: number, r: number, ry = r, rot = 0) => { g.beginPath(); g.ellipse(x, y, r, ry, rot, 0, 7); };
const star = (g: G, x: number, y: number, R: number, inner = 0.5, n = 5, rot = 0) =>
  poly(g, Array.from({ length: n * 2 }, (_, i) => { const a = rot - Math.PI / 2 + (i * Math.PI) / n, r = i % 2 ? R * inner : R; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }));
const heart = (g: G, x: number, y: number, k: number) => {
  g.beginPath();
  for (let i = 0; i <= 80; i++) { const t = (i / 80) * Math.PI * 2; g.lineTo(x + 16 * Math.sin(t) ** 3 * k, y - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * k); }
  g.closePath();
};
const mirror = (g: G, draw: () => void) => { for (const s of [1, -1]) { g.save(); g.translate(M, 0); g.scale(s, 1); draw(); g.restore(); } };
const type = (g: G, t: string, font: (p: number) => string, max: number, width: number, x = M, y = M) => {
  g.textAlign = "center"; g.textBaseline = "alphabetic"; g.font = font(max);
  const w = g.measureText(t).width, px = Math.min(max, (max * width) / w);
  g.font = font(px);
  const m = g.measureText(t);
  g.fillText(t, x, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
};
const shine = (g: G, x: number, y: number, r: number, ry: number, rot: number) => { g.fillStyle = "rgba(255,255,255,.8)"; disc(g, x, y, r, ry, rot); g.fill(); };

export const FOILS = {
  butterfly: (g: G) => {
    mirror(g, () => {
      g.lineWidth = 9; g.strokeStyle = INK; g.lineJoin = "round";
      g.beginPath(); g.moveTo(8, 262); g.bezierCurveTo(60, 270, 172, 292, 152, 366); g.bezierCurveTo(136, 424, 74, 420, 50, 376); g.bezierCurveTo(34, 346, 12, 316, 8, 290); g.closePath();
      g.fillStyle = grad(g, 0, 260, 120, 420, "#ff4fc3", "#ff9a3d", "#ffe14a"); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(8, 250); g.bezierCurveTo(24, 160, 96, 82, 178, 96); g.bezierCurveTo(222, 106, 212, 190, 182, 236); g.bezierCurveTo(154, 276, 70, 284, 8, 262); g.closePath();
      g.fillStyle = grad(g, 0, 270, 190, 90, "#ff4fc3", "#8f5bff", "#27d3ff", "#4dffc3"); g.fill(); g.stroke();
      g.lineWidth = 5; g.beginPath(); for (const [x, y] of [[166, 112], [188, 176], [150, 246], [120, 398]]) { g.moveTo(12, 262); g.quadraticCurveTo(x * 0.45, (y + 262) / 2 - 12, x, y); } g.stroke();
      g.fillStyle = "#fff"; for (const [x, y, r] of [[178, 124, 8], [190, 156, 6], [128, 382, 7]]) { disc(g, x, y, r); g.fill(); }
      g.lineWidth = 6; g.beginPath(); g.moveTo(4, 200); g.quadraticCurveTo(14, 140, 46, 122); g.stroke();
    });
    g.fillStyle = INK; disc(g, M, 268, 13, 78); g.fill(); disc(g, M, 194, 16); g.fill();
  },
  smiley: (g: G) => {
    g.fillStyle = grad(g, 100, 80, 400, 430, "#fff04a", "#ffb02e", "#ff4fa8"); disc(g, M, M, 188); g.fill(); g.lineWidth = 11; g.strokeStyle = INK; g.stroke();
    g.fillStyle = INK; star(g, 190, 212, 52); g.fill(); star(g, 322, 212, 52); g.fill();
    g.lineWidth = 17; g.lineCap = "round"; g.beginPath(); g.arc(M, 262, 104, 0.32, Math.PI - 0.32); g.stroke();
    shine(g, 150, 128, 34, 14, -0.75);
  },
  cd: (g: G) => {
    const hues = ["#ff5fa8", "#ffd84a", "#5dffa9", "#3fd2ff", "#9a6bff", "#ff5fa8", "#ffd84a", "#5dffa9", "#3fd2ff", "#9a6bff"];
    hues.forEach((h, i) => { const a = (i / 10) * 6.2832; g.beginPath(); g.moveTo(M, M); g.arc(M, M, 192, a, a + 0.66); g.closePath(); g.fillStyle = grad(g, M + Math.cos(a) * 150, M + Math.sin(a) * 150, M + Math.cos(a + 0.63) * 150, M + Math.sin(a + 0.63) * 150, h, hues[(i + 1) % 10]); g.fill(); });
    g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 3; for (const r of [186, 150, 118, 88]) { disc(g, M, M, r); g.stroke(); }
    g.fillStyle = "rgba(255,255,255,.75)"; disc(g, M, M, 62); g.fill();
    g.globalCompositeOperation = "destination-out"; disc(g, M, M, 27); g.fill(); g.globalCompositeOperation = "source-over";
  },
  flame: (g: G) => {
    const f = (k: number, c: CanvasGradient) => {
      g.save(); g.translate(M, 440); g.scale(k, k);
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-120, -4, -168, -90, -138, -178); g.bezierCurveTo(-126, -150, -108, -136, -88, -132); g.bezierCurveTo(-116, -230, -40, -290, 6, -382);
      g.bezierCurveTo(28, -300, 82, -276, 92, -190); g.bezierCurveTo(108, -204, 116, -226, 114, -252); g.bezierCurveTo(168, -184, 170, -20, 0, 0); g.closePath(); g.fillStyle = c; g.fill(); g.restore();
    };
    f(1, grad(g, 0, -370, 0, 0, "#8c4bff", "#ff3fae", "#ff5a3c")); f(0.68, grad(g, 0, -370, 0, 0, "#ff7a2e", "#ffc93c")); f(0.36, grad(g, 0, -370, 0, 0, "#fff27a", "#ffffff"));
  },
  bolt: (g: G) => {
    poly(g, [[300, 58], [130, 282], [236, 282], [196, 454], [388, 208], [276, 208], [336, 58]]);
    g.fillStyle = grad(g, 140, 60, 360, 450, "#d9ff3d", "#2fffa0", "#19c8ff"); g.fill(); g.lineJoin = "round"; g.lineWidth = 12; g.strokeStyle = INK; g.stroke();
    g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 9; g.lineCap = "round"; g.beginPath(); g.moveTo(294, 92); g.lineTo(178, 248); g.stroke();
  },
  wings: (g: G) => {
    mirror(g, () => {
      g.strokeStyle = INK; g.lineWidth = 7; g.lineJoin = "round";
      [[204, 150, 0], [190, 200, 1], [160, 246, 2]].reverse().forEach(([x, y, i]) => {
        g.beginPath(); g.moveTo(40, 236 + i * 26); g.bezierCurveTo(80, 190 + i * 30, x - 60, y - 20, x, y - 28); g.bezierCurveTo(x + 14, y + 30, x - 50, y + 74, 40, 290 + i * 18); g.closePath();
        g.fillStyle = grad(g, 40, 0, 200, 0, "#ffffff", ["#7fe9ff", "#a9b4ff", "#e3a4ff"][i]); g.fill(); g.stroke();
      });
    });
    heart(g, M, 268, 7.4); g.fillStyle = grad(g, 150, 160, 360, 380, "#ff8ad8", "#ff2f8e", "#b620ff"); g.fill(); g.lineWidth = 9; g.strokeStyle = INK; g.stroke();
    shine(g, 200, 212, 24, 12, -0.8);
  },
  planet: (g: G) => {
    g.save(); g.translate(M, M); g.rotate(-0.38);
    const ring = (a: number, b: number) => { for (const [r, c] of [[196, "#ffe14a"], [172, "#ff5fbf"], [150, "#37d9ff"]] as const) { g.beginPath(); g.ellipse(0, 0, r, r * 0.3, 0, a, b); g.lineWidth = 19; g.strokeStyle = c; g.stroke(); } };
    ring(Math.PI, Math.PI * 2);
    g.fillStyle = grad(g, -90, -120, 90, 120, "#5dffd0", "#3f8bff", "#a03bff"); disc(g, 0, 0, 122); g.fill();
    g.save(); disc(g, 0, 0, 122); g.clip(); g.globalAlpha = 0.45; g.fillStyle = "#fff"; for (const [y, h] of [[-74, 14], [-26, 9], [52, 18]]) { disc(g, 10, y, 140, h, 0.08); g.fill(); } g.restore();
    ring(0, Math.PI); g.restore();
    shine(g, 200, 176, 26, 13, -0.75);
    g.fillStyle = "#fff36b"; star(g, 402, 104, 40); g.fill(); star(g, 108, 404, 30); g.fill();
  },
  comet: (g: G) => {
    ["#ff4f7b", "#ff9b38", "#ffe84a", "#4dffa0", "#35c9ff", "#9a5bff"].forEach((c, i) => {
      g.beginPath(); g.moveTo(74 + i * 13, 292 + i * 27); g.quadraticCurveTo(190 + i * 8, 244 + i * 19, 322, 142 + i * 14); g.lineWidth = 25; g.strokeStyle = c; g.lineCap = "round"; g.stroke();
    });
    star(g, 340, 172, 122, 0.52, 5, 0.25); g.fillStyle = grad(g, 260, 70, 420, 280, "#ffffff", "#ffe34a", "#ff6ac2"); g.fill(); g.lineJoin = "round"; g.lineWidth = 11; g.strokeStyle = INK; g.stroke();
  },
  alien: (g: G) => {
    g.beginPath(); g.moveTo(M, 448); g.bezierCurveTo(180, 424, 78, 300, 84, 200); g.bezierCurveTo(92, 34, 420, 34, 428, 200); g.bezierCurveTo(434, 300, 332, 424, M, 448); g.closePath();
    g.fillStyle = grad(g, 120, 70, 380, 440, "#d6ff4a", "#3dffb0", "#22c4ff"); g.fill(); g.lineWidth = 11; g.strokeStyle = INK; g.stroke();
    mirror(g, () => { g.fillStyle = INK; disc(g, 78, 252, 62, 40, -0.6); g.fill(); g.fillStyle = "#fff"; disc(g, 98, 226, 15, 10, -0.6); g.fill(); g.fillStyle = "#ff6fd0"; disc(g, 52, 278, 9); g.fill(); });
    g.lineWidth = 9; g.lineCap = "round"; g.beginPath(); g.arc(M, 356, 30, 0.4, Math.PI - 0.4); g.stroke();
    shine(g, 168, 116, 36, 14, -0.6);
  },
  lips: (g: G) => {
    g.lineJoin = "round"; g.lineWidth = 11; g.strokeStyle = INK;
    g.beginPath(); g.moveTo(58, 250); g.bezierCurveTo(120, 180, 180, 120, 218, 138); g.quadraticCurveTo(240, 146, M, 166); g.quadraticCurveTo(272, 146, 294, 138); g.bezierCurveTo(332, 120, 392, 180, 454, 250);
    g.bezierCurveTo(410, 350, 330, 392, M, 392); g.bezierCurveTo(182, 392, 102, 350, 58, 250); g.closePath(); g.fillStyle = grad(g, 80, 130, 420, 390, "#ff7a3c", "#ff2f9c", "#a12bff"); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(84, 250); g.quadraticCurveTo(170, 222, M, 238); g.quadraticCurveTo(342, 222, 428, 250); g.quadraticCurveTo(342, 300, M, 298); g.quadraticCurveTo(170, 300, 84, 250); g.closePath(); g.fillStyle = INK; g.fill();
    g.save(); g.clip(); g.fillStyle = "#fff"; g.beginPath(); g.roundRect(146, 214, 220, 50, 22); g.fill(); g.restore();
    shine(g, 184, 182, 32, 11, -0.4); shine(g, 208, 344, 46, 11, 0.14);
  },
  bias: (g: G) => {
    g.beginPath(); g.moveTo(96, 132); g.lineTo(416, 132); g.quadraticCurveTo(462, 132, 462, 178); g.lineTo(462, 286); g.quadraticCurveTo(462, 332, 416, 332); g.lineTo(214, 332); g.lineTo(138, 412); g.lineTo(146, 332); g.lineTo(96, 332); g.quadraticCurveTo(50, 332, 50, 286); g.lineTo(50, 178); g.quadraticCurveTo(50, 132, 96, 132); g.closePath();
    g.fillStyle = grad(g, 60, 130, 450, 340, "#ff4fb4", "#a04bff", "#2f9dff"); g.fill();
    g.fillStyle = "#fff"; type(g, "my bias", (p) => `700 ${p}px ${TECH}`, 90, 350, M, 232);
  },
  era: (g: G) => {
    g.save(); g.translate(M, M); g.rotate(-0.12);
    g.beginPath(); g.roundRect(-210, -92, 420, 184, 92); g.fillStyle = grad(g, -200, 0, 200, 0, "#37e2ff", "#5dffb0", "#f4ff4a"); g.fill();
    g.lineWidth = 7; g.strokeStyle = INK; g.beginPath(); g.roundRect(-194, -76, 388, 152, 76); g.stroke();
    g.fillStyle = INK; type(g, "idol era", (p) => `700 ${p}px ${TECH}`, 90, 312, 0, 0); g.restore();
  },
  yapper: (g: G) => {
    star(g, M, M, 206, 0.84, 16); g.fillStyle = grad(g, 80, 80, 430, 430, "#ffe83d", "#ff8a2e", "#ff3f98"); g.fill();
    g.save(); g.translate(M, M); g.rotate(-0.14); g.fillStyle = INK; type(g, "certified", (p) => `600 ${p}px ${BIG}`, 60, 230, 0, -46); type(g, "yapper", (p) => `800 ${p}px ${BIG}`, 120, 306, 0, 34); g.restore();
  },
  xoxo: (g: G) => {
    g.lineCap = g.lineJoin = "round";
    [["#ff3fa4", 0], ["#ffb52e", 1], ["#39e0ff", 2], ["#9a5bff", 3]].forEach(([c, i]) => {
      const n = i as number, x = 168 + (n % 2) * 176, y = 168 + (n > 1 ? 176 : 0), cross = n === 0 || n === 3;
      for (const [w, k] of [[62, INK], [44, c as string]] as const) { g.lineWidth = w; g.strokeStyle = k; g.beginPath(); if (cross) { g.moveTo(x - 50, y - 50); g.lineTo(x + 50, y + 50); g.moveTo(x + 50, y - 50); g.lineTo(x - 50, y + 50); } else g.arc(x, y, 52, 0, 7); g.stroke(); }
    });
  },
} satisfies Record<string, (g: G) => void>;
export type FoilName = keyof typeof FOILS;

/** the drawing plus a white die-cut edge */
export function drawFoil(name: FoilName) {
  const [art, a] = canvas(S, S); FOILS[name](a);
  const [cut, c] = canvas(S, S); // a white copy, stamped in a circle, makes the edge
  c.drawImage(art, 0, 0); c.globalCompositeOperation = "source-in"; c.fillStyle = "#fff"; c.fillRect(0, 0, S, S);
  const [out, g] = canvas(S, S);
  for (let i = 0; i < 40; i++) g.drawImage(cut, Math.cos((i / 40) * 6.2832) * 17, Math.sin((i / 40) * 6.2832) * 17);
  g.drawImage(art, 0, 0);
  return out;
}

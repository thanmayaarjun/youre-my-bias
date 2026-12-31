import { SIGN_H, SIGN_W, idolOf, isRare, type CardData, type Post, type Signature } from "../card";

// everything that is "printed": card front, card back, mailer label, scratches, letters.
// all text goes through canvas fillText, so it can only ever be plain text.
export const BIG = '"Lexend Variable", system-ui, sans-serif';
export const HAND = '"Nanum Pen Script", "Comic Sans MS", cursive';
export const TECH = '"Lexend Exa Variable", "Lexend Variable", sans-serif';
export const W = 1100, H = 1700;
const PINK = "#ff5fd2", INK = "#f3efff", NIGHT = "#0a0812";
const holo = (g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) => {
  const q = g.createLinearGradient(x0, y0, x1, y1);
  ["#8fe6ff", "#b7a0ff", "#ff92e2", "#ffd3c4", "#9fe9ff"].forEach((c, i) => q.addColorStop(i / 4, c));
  return q;
};
/** a sharp four-point star */
const glint = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  g.beginPath(); g.moveTo(x, y - r);
  for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) g.quadraticCurveTo(x, y, x + a * r * (a ? 0.7 : 1), y + b * r);
  g.fill();
};

export async function loadFonts(text = "") {
  const t = text + "you're my bias abcxyz 0123";
  await Promise.race([
    Promise.all([document.fonts.load(`800 80px ${BIG}`, t), document.fonts.load(`80px ${HAND}`, t), document.fonts.load(`600 80px ${TECH}`, t)]).catch(() => {}),
    new Promise((r) => setTimeout(r, 3500)),
  ]);
}

export function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return [c, c.getContext("2d")!] as const;
}

function fit(g: CanvasRenderingContext2D, text: string, font: (px: number) => string, max: number, width: number) {
  let px = max;
  g.font = font(px);
  const w = g.measureText(text).width;
  if (w > width) { px = Math.floor((px * width) / w); g.font = font(px); }
  return px;
}

function wrap(g: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      let w = word;
      if (line && g.measureText(`${line} ${w}`).width <= width) { line += ` ${w}`; continue; }
      if (line) lines.push(line);
      while (g.measureText(w).width > width) { // very long word: break it
        const ch = [...w];
        let n = ch.length;
        while (n > 1 && g.measureText(ch.slice(0, n).join("")).width > width) n--;
        lines.push(ch.slice(0, n).join(""));
        w = ch.slice(n).join("");
        if (!w) break;
      }
      line = w;
    }
    lines.push(line);
  }
  return lines;
}

export function drawStrokes(g: CanvasRenderingContext2D, strokes: number[][], x: number, y: number, k: number, lw = 13) {
  g.lineCap = g.lineJoin = "round";
  g.lineWidth = lw * k;
  for (const s of strokes) {
    g.beginPath();
    const X = (i: number) => x + s[i] * k, Y = (i: number) => y + s[i + 1] * k;
    g.moveTo(X(0), Y(0));
    if (s.length === 2) g.lineTo(X(0) + 0.1, Y(0));
    for (let i = 2; i < s.length - 2; i += 2) g.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 2)) / 2, (Y(i) + Y(i + 2)) / 2);
    if (s.length > 2) g.lineTo(X(s.length - 2), Y(s.length - 2));
    g.stroke();
  }
}

function drawSignature(g: CanvasRenderingContext2D, sig: Signature, from: string, x: number, y: number, w: number, ink: string) {
  if (!sig) return;
  g.fillStyle = g.strokeStyle = ink;
  if ("typed" in sig) {
    g.save();
    g.translate(x + w / 2, y + (w * SIGN_H) / SIGN_W / 2);
    g.rotate(-0.06);
    g.textAlign = "center"; g.textBaseline = "middle";
    fit(g, from, (p) => `${p}px ${HAND}`, 190, w * 0.85);
    g.fillText(from, 0, 0);
    g.restore();
  } else drawStrokes(g, sig.strokes, x, y, w / SIGN_W);
}

function cover(g: CanvasRenderingContext2D, photo: CanvasImageSource, x: number, y: number, w: number, h: number, up = 0.5) {
  const pw = (photo as HTMLImageElement).naturalWidth || (photo as HTMLCanvasElement).width;
  const ph = (photo as HTMLImageElement).naturalHeight || (photo as HTMLCanvasElement).height;
  const k = Math.max(w / pw, h / ph);
  g.imageSmoothingQuality = "high";
  g.drawImage(photo, x + (w - pw * k) / 2, y + (h - ph * k) * up, pw * k, ph * k);
}

/** a plate for the foil shader. red = lettering and lines, green = the window the design is carved into. */
function plate(g: CanvasRenderingContext2D, tab: string, title: string, sub: string) {
  g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
  const win = (o: number) => { // chamfered, with a tab cut into the top and one into each side
    const l = 58 + o, r = W - 58 - o, t = 78 + o, b = 1352 - o, k = 58 - o * 0.4, m = W / 2;
    g.beginPath();
    [[l + k, t], [m - 190 - o * 0.4, t], [m - 150 - o * 0.4, t + 44], [m + 150 + o * 0.4, t + 44], [m + 190 + o * 0.4, t], [r - k, t], [r, t + k],
      [r, 560], [r - 34, 594], [r - 34, 836], [r, 870], [r, b - k], [r - k, b], [l + k, b], [l, b - k], [l, 870], [l + 34, 836], [l + 34, 594], [l, 560], [l, t + k]]
      .forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
  };
  win(0); g.fillStyle = "#0f0"; g.fill();
  win(-15); g.strokeStyle = "#f00"; g.lineWidth = 4; g.stroke();
  g.fillStyle = "#f00";
  g.textAlign = "center"; g.textBaseline = "middle";
  g.font = `600 34px ${TECH}`; g.fillText(tab, W / 2, 86);
  for (const x of [34, W - 34]) { glint(g, x, 715, 52); glint(g, x, 40, 20); glint(g, x, H - 40, 20); }
  fit(g, title, (p) => `600 ${p}px ${TECH}`, 118, W - 230);
  g.fillText(title, W / 2, 1474);
  g.fillRect(78, 1566, W - 156, 3);
  if (sub) { fit(g, sub, (p) => `500 ${p}px ${BIG}`, 50, W - 330); g.fillText(sub, W / 2, 1618); }
  glint(g, 104, 1618, 26); glint(g, W - 104, 1618, 26);
}

/** flat = no 3d around to add the gold, so paint it on */
export function drawFront(c: HTMLCanvasElement, photo: CanvasImageSource | null, card: CardData, i = 0, flat = false) {
  const g = c.getContext("2d")!, name = idolOf(card), rare = isRare(card, i);
  g.clearRect(0, 0, W, H);
  if (!photo) { plate(g, rare ? "rare" : "bias", name || "your bias", card.position); return; }
  cover(g, photo, 0, 0, W, H);
  if (name) {
    const s = g.createLinearGradient(0, H * 0.66, 0, H), x = rare ? 108 : 72, base = H - (rare ? 132 : 100);
    s.addColorStop(0, "rgba(6,2,16,0)"); s.addColorStop(1, "rgba(6,2,16,.8)");
    g.fillStyle = s; g.fillRect(0, H * 0.66, W, H * 0.34);
    g.textAlign = "left"; g.textBaseline = "alphabetic";
    fit(g, name, (p) => `600 ${p}px ${TECH}`, 200, W - x * 2 - 20);
    g.fillStyle = rare ? "#ffe39a" : "#fbf8ff";
    g.fillText(name, x, base);
    const top = base - g.measureText(name).actualBoundingBoxAscent;
    if (card.position) {
      g.fillStyle = rare ? "#fff4d2" : "#a9f0ff";
      fit(g, card.position, (p) => `500 ${p}px ${BIG}`, 66, W - x * 2);
      g.fillText(card.position, x + 6, top - 38);
    }
  }
  if (rare) { // a little gold tag, top left
    const q = g.createLinearGradient(100, 100, 380, 190);
    ["#8a5a12", "#ffdf8a", "#c98a26", "#fff3c4", "#b87a1e"].forEach((k, n) => q.addColorStop(n / 4, k));
    g.fillStyle = q; g.beginPath(); g.roundRect(104, 104, 262, 84, 42); g.fill();
    g.fillStyle = "#2a1600"; g.textAlign = "left"; g.textBaseline = "middle"; g.font = `600 42px ${TECH}`; g.fillText("rare", 196, 146); glint(g, 158, 146, 26);
    if (flat) { g.strokeStyle = q; g.lineWidth = 84; g.strokeRect(0, 0, W, H); }
  }
}

/** the same on every card in a pack, so nobody can tell what's coming (until the gold one) */
export function drawBack(c: HTMLCanvasElement, card: CardData, i = 0) {
  plate(c.getContext("2d")!, isRare(card, i) ? "rare" : "bias", "you\u2019re my bias", card.edition);
}

// ---------- the postcard ----------
export const PW = 1200, PH = 1780;
const PAPER: Record<Post["paper"], { bg: string[]; ink: string; pink: string; blue: string; line: string }> = {
  night: { bg: ["#1c1433", "#0d0920", "#1a1036"], ink: "#f3efff", pink: "#ff92dc", blue: "#8fe6ff", line: "rgba(200,180,255,.30)" },
  silver: { bg: ["#ffffff", "#dcdbe8", "#f6f4fd", "#cfd3e6"], ink: "#1b1430", pink: "#c01275", blue: "#2338c4", line: "rgba(50,35,95,.26)" },
  pink: { bg: ["#ffe3f2", "#ffc1e2", "#ffd9ee"], ink: "#3a0a2c", pink: "#b00d63", blue: "#2a2fb8", line: "rgba(140,20,90,.28)" },
  ice: { bg: ["#e6f7ff", "#b9e0ff", "#dcefff"], ink: "#0c1f45", pink: "#b0106c", blue: "#1b3fd0", line: "rgba(20,60,130,.28)" },
};
function paper(g: CanvasRenderingContext2D, p: Post["paper"]) {
  const q = g.createLinearGradient(0, 0, PW, PH), { bg } = PAPER[p];
  bg.forEach((c, i) => q.addColorStop(i / (bg.length - 1), c));
  g.fillStyle = q; g.fillRect(0, 0, PW, PH);
  let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); // paper tooth
  for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? "rgba(255,255,255,.10)" : "rgba(20,0,60,.045)"; g.fillRect(r() * PW, r() * PH, 2 + r() * 3, 2); }
}
function stampIcon(g: CanvasRenderingContext2D, k: Post["stamp"], x: number, y: number, r: number) {
  g.save(); g.translate(x, y); g.scale(r, r); g.beginPath();
  if (k === "star") for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, d = i % 2 ? 0.5 : 1; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
  else if (k === "moon") { g.arc(0, 0, 0.95, 0.55, 5.1); g.arc(0.34, -0.2, 0.72, 4.75, 0.95, true); }
  else if (k === "heart") { g.moveTo(0, 0.9); g.bezierCurveTo(-1.5, -0.1, -0.85, -1.15, 0, -0.42); g.bezierCurveTo(0.85, -1.15, 1.5, -0.1, 0, 0.9); }
  else { // bow
    for (const d of [-1, 1]) { g.moveTo(0, 0); g.bezierCurveTo(d * 0.4, -0.75, d * 1.05, -0.85, d * 1.05, -0.2); g.bezierCurveTo(d * 1.05, 0.45, d * 0.4, 0.35, 0, 0); g.moveTo(0, 0); g.lineTo(d * 0.75, 0.95); g.lineTo(d * 0.42, 0.86); g.lineTo(d * 0.3, 1.05); g.closePath(); }
  }
  g.closePath(); g.lineJoin = "round"; g.lineWidth = 0.16; g.fill(); g.stroke();
  if (k === "bow") { g.beginPath(); g.arc(0, 0, 0.2, 0, 7); g.fill(); }
  g.restore();
}

export function drawPostFront(c: HTMLCanvasElement, photo: CanvasImageSource | null, card: CardData) {
  const g = c.getContext("2d")!, P = PAPER[card.post.paper], ink = card.post.ink === "plain" ? P.ink : P[card.post.ink], h = 1430;
  paper(g, card.post.paper);
  g.save(); g.beginPath(); g.roundRect(60, 60, PW - 120, h, 14); g.clip();
  if (photo) cover(g, photo, 60, 60, PW - 120, h, 0.35);
  else { g.fillStyle = holo(g, 60, 60, PW - 60, h); g.fillRect(60, 60, PW - 120, h); g.fillStyle = "rgba(255,255,255,.75)"; stampIcon(g, card.post.stamp, PW / 2, 60 + h / 2, 210); }
  g.restore();
  g.fillStyle = ink; g.textBaseline = "alphabetic"; g.textAlign = "left";
  const line = card.post.line;
  if (line) { fit(g, line, (p) => `${p}px ${HAND}`, 142, PW - 330); g.fillText(line, 72, 1622); }
  g.font = `500 32px ${TECH}`; g.fillText(idolOf(card), 74, 1702);
  g.textAlign = "right"; g.fillText(card.edition, PW - 74, 1702);
  g.fillStyle = g.strokeStyle = holo(g, PW - 240, 1530, PW - 70, 1660); stampIcon(g, card.post.stamp, PW - 128, 1592, 50);
}

export function drawPostBack(c: HTMLCanvasElement, card: CardData) {
  const g = c.getContext("2d")!, P = PAPER[card.post.paper], ink = card.post.ink === "plain" ? P.ink : P[card.post.ink];
  paper(g, card.post.paper);
  g.fillStyle = P.ink; g.textAlign = "left"; g.textBaseline = "alphabetic";
  g.font = `600 78px ${TECH}`; g.fillText("post", 76, 160); g.fillText("card", 76, 248);
  g.font = `400 30px ${BIG}`; g.fillText("you\u2019re my bias", 82, 306);

  // the stamp: perforated edge, holo inside
  const sx = PW - 330, sy = 70, sw = 254, sh = 310;
  g.save(); g.shadowColor = "rgba(20,0,50,.35)"; g.shadowBlur = 12; g.shadowOffsetY = 4; g.fillStyle = "#fbf8ff";
  g.beginPath(); g.rect(sx, sy, sw, sh);
  g.fill(); g.restore();
  const hole = P.bg[Math.min(1, P.bg.length - 1)];
  g.fillStyle = hole;
  for (let i = 0; i <= 9; i++) for (const y of [sy, sy + sh]) { g.beginPath(); g.arc(sx + (i * sw) / 9, y, 9, 0, 7); g.fill(); }
  for (let i = 0; i <= 11; i++) for (const x of [sx, sx + sw]) { g.beginPath(); g.arc(x, sy + (i * sh) / 11, 9, 0, 7); g.fill(); }
  g.fillStyle = holo(g, sx, sy, sx + sw, sy + sh); g.fillRect(sx + 24, sy + 24, sw - 48, sh - 48);
  g.fillStyle = g.strokeStyle = "#fff"; stampIcon(g, card.post.stamp, sx + sw / 2, sy + sh / 2 - 10, 62);
  g.fillStyle = "#1b1430"; g.font = `600 24px ${TECH}`; g.fillText("bias", sx + 38, sy + sh - 38);
  // postmark, half over the stamp
  g.save(); g.globalAlpha = 0.62; g.strokeStyle = g.fillStyle = P.ink; g.lineWidth = 5; g.translate(sx - 40, sy + 215); g.rotate(-0.2);
  for (const r of [92, 68]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  g.textAlign = "center"; g.textBaseline = "middle"; fit(g, card.edition || "001", (p) => `600 ${p}px ${TECH}`, 32, 112); g.fillText(card.edition || "001", 0, 2);
  for (let i = 0; i < 4; i++) { g.beginPath(); for (let x = 98; x < 262; x += 6) g.lineTo(x, -42 + i * 28 + Math.sin(x / 15) * 8); g.stroke(); }
  g.restore();

  // to, the note on ruled lines, signature, from
  g.fillStyle = ink; g.textAlign = "left"; g.textBaseline = "alphabetic";
  fit(g, `to. ${card.to || "you"}`, (p) => `${p}px ${HAND}`, 128, PW - 160); g.fillText(`to. ${card.to || "you"}`, 78, 540);
  const top = 580, box = card.signature ? 700 : 980, w = PW - 170;
  let px = 142, lines: string[] = [];
  for (; px > 60; px -= 4) { g.font = `${px}px ${HAND}`; lines = wrap(g, card.note, w); if (lines.length * px * 1.06 <= box) break; }
  const lh = px * 1.06;
  g.fillStyle = P.line; for (let y = top + lh; y <= top + box + 4; y += lh) g.fillRect(78, y, PW - 156, 3);
  g.fillStyle = ink; g.font = `${px}px ${HAND}`;
  lines.forEach((l, i) => g.fillText(l, 84, top + (i + 1) * lh - px * 0.16));
  drawSignature(g, card.signature, card.from, 410, 1290, 720, ink);
  g.fillStyle = P.ink; g.font = `500 34px ${BIG}`; g.fillText("love,", 78, 1636);
  fit(g, card.from || "me", (p) => `600 ${p}px ${TECH}`, 64, PW - 340); g.fillText(card.from || "me", 74, 1708);
}

export function drawLabel(from: string, to = "", many = false) {
  const [c, g] = canvas(1000, 620);
  const cut = (o: number) => { g.beginPath(); [[60, o], [1000 - o, o], [1000 - o, 560], [940, 620 - o], [o, 620 - o], [o, 60]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  cut(0); g.fillStyle = NIGHT; g.fill();
  cut(14); g.strokeStyle = holo(g, 0, 0, 1000, 620); g.lineWidth = 5; g.stroke();
  g.fillStyle = holo(g, 0, 0, 1000, 0); g.fillRect(48, 112, 904, 4);
  g.font = `600 30px ${TECH}`; g.textBaseline = "alphabetic";
  g.fillText(many ? "5 photocards inside. do not bend" : "photocard inside. do not bend", 74, 86);
  glint(g, 918, 72, 34);
  g.fillStyle = "#b9aee0"; g.font = `500 40px ${BIG}`;
  g.fillText("to", 54, 250); g.fillText("from", 54, 450);
  g.fillStyle = INK;
  fit(g, to || "my bias", (p) => `${p}px ${HAND}`, 190, 750); g.fillText(to || "my bias", 190, 270);
  fit(g, from, (p) => `${p}px ${HAND}`, 190, 750); g.fillText(from, 190, 478);
  g.fillStyle = "#4a4168"; g.fillRect(190, 294, 750, 3); g.fillRect(190, 502, 750, 3);
  // a made-up barcode
  g.fillStyle = holo(g, 0, 0, 1000, 0);
  for (let x = 54, i = 0; x < 900; i++) { const w = 3 + ((i * 7) % 5) * 2; g.fillRect(x, 536, w, 44); x += w + 4 + ((i * 5) % 4) * 3; }
  return c;
}

export function drawStrip() {
  const [c, g] = canvas(2048, 150);
  g.fillStyle = PINK; g.fillRect(0, 0, 2048, 150);
  g.fillStyle = NIGHT; g.font = `600 62px ${TECH}`; g.textBaseline = "middle";
  g.fillText("pull", 34, 74);
  for (let i = 0; i < 24; i++) { g.beginPath(); const x = 270 + i * 74; g.moveTo(x, 46); g.lineTo(x + 26, 75); g.lineTo(x, 104); g.lineTo(x + 16, 104); g.lineTo(x + 42, 75); g.lineTo(x + 16, 46); g.fill(); }
  g.globalAlpha = 0.65;
  for (let x = 0; x < 2048; x += 22) { g.fillRect(x, 8, 12, 4); g.fillRect(x, 138, 12, 4); }
  return c;
}

export function drawLetter(l: string, ink: string) {
  const [c, g] = canvas(128, 128);
  g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "alphabetic";
  g.font = `800 92px ${BIG}`;
  const m = g.measureText(l);
  g.fillText(l, 64, 64 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  return c;
}

/** tiny hairlines, arcs and dust, like a toploader that has lived in a binder */
export function drawScratches() {
  const [c, g] = canvas(1024, 1536);
  g.fillStyle = "#000"; g.fillRect(0, 0, 1024, 1536);
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.lineCap = "round";
  for (let i = 0; i < 190; i++) {
    const x = r() * 1024, y = r() * 1536, a = r() < 0.7 ? 1.1 + r() * 0.7 : r() * 6.28, l = 20 + r() ** 3 * 420;
    g.strokeStyle = `rgba(255,255,255,${0.12 + r() ** 2 * 0.7})`; g.lineWidth = 0.7 + r() * 0.9;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * 40, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  for (let i = 0; i < 150; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.5})`; g.beginPath(); g.arc(r() * 1024, r() * 1536, 0.6 + r() * 1.1, 0, 7); g.fill(); }
  return c;
}

export function drawBubbles() {
  const [c, g] = canvas(256, 222);
  g.fillStyle = "#000"; g.fillRect(0, 0, 256, 222);
  for (const [x, y] of [[64, 55], [192, 55], [0, 166], [128, 166], [256, 166]]) {
    const q = g.createRadialGradient(x, y, 0, x, y, 58);
    q.addColorStop(0, "#fff"); q.addColorStop(0.55, "#d8d8d8"); q.addColorStop(0.85, "#6a6a6a"); q.addColorStop(1, "#000");
    g.fillStyle = q; g.beginPath(); g.arc(x, y, 58, 0, 7); g.fill();
  }
  return c;
}

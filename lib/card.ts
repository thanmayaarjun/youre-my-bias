// the shape of a card, shared by browser and server. the server never trusts the browser:
// everything goes through parseCard before it is stored.

export const FINISHES = ["glossy", "rainbow", "glitter", "hearts"] as const;
export type Finish = (typeof FINISHES)[number];

export const STICKER_KINDS = [
  "foil-butterfly", "foil-smiley", "foil-cd", "foil-flame", "foil-bolt", "foil-wings", "foil-planet", "foil-comet", "foil-alien", "foil-lips", "foil-bias", "foil-era", "foil-yapper", "foil-xoxo",
  "star-holo", "spark-chrome", "heart-holo", "bow-chrome",
  "heart-cherry", "heart-butter", "heart-chrome", "star-chrome", "star-sky", "star-butter",
  "flower-milk", "flower-cherry", "cloud", "cherries",
  "bow-cherry", "bow-milk", "bow-sky", "bow-butter",
  "gem-clear", "gem-cherry", "gem-heart", "gem-drop", "gem-square", "pearl",
  "bead", "bead-round",
] as const;
export type StickerKind = (typeof STICKER_KINDS)[number];

/** x/y are centimetres from the middle of the toploader. s is scale, r is radians. */
export type Sticker = { id: string; k: StickerKind; x: number; y: number; s: number; r: number; l?: string };

/** strokes are flat [x,y,x,y…] lists on a 1000 x 360 pad. "typed" writes the from name by hand font. */
export type Signature = { typed: true } | { strokes: number[][] } | null;

/** pack = five cards of the sender, the last one gold. single = one card of the friend. */
export const MODES = ["pack", "single"] as const;
export type Mode = (typeof MODES)[number];
/** the holographic design on the back of every card */
export const BACKS = ["star", "constellation", "moon", "shooting"] as const;
export type Back = (typeof BACKS)[number];
export const PAPERS = ["night", "silver", "pink", "ice"] as const;
export const STAMPS = ["star", "moon", "heart", "bow"] as const;
export const INKS = ["plain", "pink", "blue"] as const;
/** the album-style postcard at the end. photo = which of the cards is printed on it. */
export type Post = { photo: number; line: string; paper: (typeof PAPERS)[number]; stamp: (typeof STAMPS)[number]; ink: (typeof INKS)[number] };

export type CardData = {
  mode: Mode; from: string; to: string; position: string; note: string; edition: string;
  finish: Finish; back: Back; signature: Signature; stickers: Sticker[]; post: Post;
};
export const PACK = 5;
export const countOf = (c: Pick<CardData, "mode">) => (c.mode === "pack" ? PACK : 1);
/** whose face and name is on the cards */
export const idolOf = (c: Pick<CardData, "mode" | "from" | "to">) => (c.mode === "pack" ? c.from : c.to);
export const isRare = (c: Pick<CardData, "mode">, i: number) => c.mode === "pack" && i === PACK - 1;
export const DEFAULT_POST: Post = { photo: 0, line: "wish you were here", paper: "silver", stamp: "star", ink: "plain" };

export const LIMITS = {
  from: 24, to: 24, position: 28, line: 28, note: 120, edition: 16,
  stickers: 48, strokes: 60, points: 4000,
  photoSide: 1000, uploadBytes: 800_000, bodyBytes: 4_300_000, // vercel refuses anything over 4.5 mb
  sourceBytes: 25_000_000,
  days: 30, perDay: 12, perBurst: 4, burstMinutes: 10,
};
export const SIGN_W = 1000;
export const SIGN_H = 360;
export const LOADER_W = 6.7;
export const LOADER_H = 10.1;

export const POSITIONS = ["main yapper", "lead overthinker", "visual", "center", "maknae", "professional napper"];
export const SHARE_TEXT = "you're my bias. open this ♡";

/** strips control, bidi-override and zero-width-abuse characters, collapses space, counts real characters. */
export function cleanText(v: unknown, max: number, multiline = false): string {
  if (typeof v !== "string") return "";
  let s = v.normalize("NFC").replace(/\r\n?/g, "\n");
  s = s.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\u200b\ufeff]/g, "");
  s = multiline ? s.replace(/[^\S\n]+/g, " ").replace(/\n{3,}/g, "\n\n") : s.replace(/\s+/g, " ");
  return [...s.trim()].slice(0, max).join("").trim();
}

const num = (v: unknown, lo: number, hi: number, d: number) => {
  const n = typeof v === "number" && Number.isFinite(v) ? v : d;
  return Math.round(Math.min(hi, Math.max(lo, n)) * 1000) / 1000;
};

export function parseSignature(v: unknown): Signature {
  if (!v || typeof v !== "object") return null;
  if ((v as { typed?: unknown }).typed === true) return { typed: true };
  const raw = (v as { strokes?: unknown }).strokes;
  if (!Array.isArray(raw)) return null;
  let left = LIMITS.points * 2;
  const strokes: number[][] = [];
  for (const s of raw.slice(0, LIMITS.strokes)) {
    if (!Array.isArray(s) || left <= 0) continue;
    const pts = s.slice(0, left - (left % 2)).map((n, i) => Math.round(num(n, 0, i % 2 ? SIGN_H : SIGN_W, 0)));
    if (pts.length % 2) pts.pop();
    left -= pts.length;
    if (pts.length) strokes.push(pts);
  }
  return strokes.length ? { strokes } : null;
}

export function parseStickers(v: unknown): Sticker[] {
  if (!Array.isArray(v)) return [];
  const out: Sticker[] = [];
  for (const [i, s] of v.slice(0, LIMITS.stickers).entries()) {
    if (!s || typeof s !== "object" || !STICKER_KINDS.includes(s.k)) continue;
    const st: Sticker = {
      id: `s${i}`, k: s.k,
      x: num(s.x, -LOADER_W / 2, LOADER_W / 2, 0), y: num(s.y, -LOADER_H / 2, LOADER_H / 2, 0),
      s: num(s.s, 0.4, 3, 1), r: num(s.r, -100, 100, 0),
    };
    if (s.k === "bead" || s.k === "bead-round") {
      if (typeof s.l !== "string" || !/^[A-Z0-9♡&!?]$/u.test(s.l)) continue;
      st.l = s.l;
    }
    out.push(st);
  }
  return out;
}

const pick = <T extends string>(all: readonly T[], v: unknown, d: T): T => (all.includes(v as T) ? (v as T) : d);

export function parseCard(v: unknown): CardData | null {
  if (!v || typeof v !== "object") return null;
  const c = v as Record<string, unknown>;
  const from = cleanText(c.from, LIMITS.from), to = cleanText(c.to, LIMITS.to);
  if (!from || !to) return null;
  const mode = pick(MODES, c.mode, "single"), p = (c.post && typeof c.post === "object" ? c.post : {}) as Record<string, unknown>;
  return {
    mode, from, to,
    position: cleanText(c.position, LIMITS.position),
    note: cleanText(c.note, LIMITS.note, true),
    edition: cleanText(c.edition, LIMITS.edition),
    finish: pick(FINISHES, c.finish, "glossy"),
    back: pick(BACKS, c.back, "star"),
    signature: parseSignature(c.signature),
    stickers: parseStickers(c.stickers),
    post: {
      photo: Math.round(num(p.photo, 0, countOf({ mode }) - 1, 0)), line: cleanText(p.line, LIMITS.line),
      paper: pick(PAPERS, p.paper, "silver"), stamp: pick(STAMPS, p.stamp, "star"), ink: pick(INKS, p.ink, "plain"),
    },
  };
}

export const newEdition = () => {
  const total = 100 + Math.floor(Math.random() * 899);
  const n = 1 + Math.floor(Math.random() * total);
  return `${String(n).padStart(3, "0")}/${total}`;
};

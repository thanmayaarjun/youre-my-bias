import type { Sticker, StickerKind } from "./card";

// "surprise me": a few hand-tuned ways of dressing a toploader, then shuffled.
// everything hugs the edges so the face stays clear.
const SETS: { big: StickerKind[]; mid: StickerKind[]; tiny: StickerKind[]; bead: "bead" | "bead-round" }[] = [
  { big: ["foil-butterfly", "foil-wings"], mid: ["star-holo", "heart-holo", "foil-cd", "spark-chrome"], tiny: ["gem-clear", "gem-heart", "pearl"], bead: "bead" },
  { big: ["foil-planet", "foil-comet"], mid: ["foil-alien", "star-sky", "spark-chrome", "star-butter"], tiny: ["gem-drop", "gem-square", "gem-clear"], bead: "bead-round" },
  { big: ["bow-cherry", "foil-lips"], mid: ["foil-xoxo", "heart-cherry", "foil-flame", "heart-holo"], tiny: ["gem-heart", "gem-cherry", "pearl"], bead: "bead" },
  { big: ["foil-smiley", "foil-bolt"], mid: ["flower-cherry", "star-butter", "foil-cd", "cloud"], tiny: ["gem-square", "gem-drop", "gem-heart"], bead: "bead-round" },
];
const R = Math.random;
const one = <T,>(a: T[]) => a[Math.floor(R() * a.length)];
const j = (n: number) => (R() - 0.5) * 2 * n;

export function surprise(name: string, not = -1): { stickers: Sticker[]; set: number } {
  let set = Math.floor(R() * SETS.length);
  if (set === not) set = (set + 1) % SETS.length;
  const S = SETS[set], out: Sticker[] = [];
  let n = 0;
  const add = (k: StickerKind, x: number, y: number, s = 1, r = j(0.3), l?: string) =>
    out.push({ id: `r${Date.now().toString(36)}${n++}`, k, x: Math.max(-3.3, Math.min(3.3, x)), y: Math.max(-4.95, Math.min(4.95, y)), s, r, ...(l ? { l } : {}) });
  const flip = R() < 0.5 ? 1 : -1;
  const mids = [...S.mid].sort(() => R() - 0.5);
  // a loud corner, an answering corner, and crumbs between them
  add(S.big[0], -2.35 * flip, 4.2, 1.25 + R() * 0.2, 0.28 * flip + j(0.1));
  add(mids[0], -2.75 * flip, 2.75 + j(0.15), 0.85);
  add(mids[1], -0.85 * flip, 4.6, 0.7);
  add(one(S.tiny), -2.85 * flip, 1.8 + j(0.1), 1);
  add(one(S.tiny), 0.05 * flip, 4.5, 0.9);
  add(S.big[1], 2.55 * flip, -3.1, 1.12, -0.22 * flip + j(0.1));
  add(mids[2], 2.75 * flip, -1.85 + j(0.15), 0.8);
  add(mids[3], 2.85 * flip, 3.9 + j(0.3), 0.72);
  add(one(S.tiny), 2.9 * flip, 2.95 + j(0.2), 1);
  add(one(S.tiny), 2.95 * flip, -0.95 + j(0.1), 1);
  add(one(S.tiny), -2.95 * flip, -2.6 + j(0.4), 1.1);

  const word = [...name.normalize("NFD").toUpperCase().replace(/[^A-Z0-9]/g, "")].slice(0, 7);
  const letters = word.length > 1 ? word : ["B", "I", "A", "S"];
  const step = Math.min(0.86, 5.4 / letters.length), scale = Math.min(1.12, step / 0.72);
  letters.forEach((l, i) => {
    const t = i - (letters.length - 1) / 2;
    add(S.bead, t * step, -4.52 + 0.05 * Math.cos(t * 1.4) + j(0.03), scale, j(0.13), l);
  });
  return { stickers: out, set };
}

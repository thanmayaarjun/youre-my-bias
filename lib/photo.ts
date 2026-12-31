import { LIMITS } from "./card";

export const FILTERS = [
  { id: "none", label: "as is" }, { id: "glow", label: "soft glow" }, { id: "flash", label: "flash selfie" },
  { id: "dreamy", label: "dreamy" }, { id: "bw", label: "b&w" },
] as const;
export type FilterId = (typeof FILTERS)[number]["id"];
export type Crop = { x: number; y: number; zoom: number }; // x/y: shift in frame widths, zoom 1 = just covers

export const PHOTO_W = 647, PHOTO_H = 1000; // 55:85 inside 1000px

const make = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
};

/** opens a photo file and redraws it at a sane size. redrawing leaves location and camera data behind. */
export async function openPhoto(file: File): Promise<HTMLCanvasElement> {
  if (file.type && !file.type.startsWith("image/")) throw new Error("that's not a photo. try a jpg or png.");
  if (/svg|gif/i.test(file.type)) throw new Error("try a jpg or png instead.");
  if (file.size > LIMITS.sourceBytes) throw new Error("that photo is huge. try one under 25 mb.");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(); }).catch(() => {
      throw new Error("your browser can't open that one. try a jpg, or a screenshot of it.");
    });
    if (img.naturalWidth < 60 || img.naturalHeight < 60) throw new Error("that photo is tiny. try a bigger one.");
    const k = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = make(img.naturalWidth * k, img.naturalHeight * k);
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = "high";
    g.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}

export function clampCrop(c: Crop, iw: number, ih: number): Crop {
  const zoom = Math.min(5, Math.max(1, c.zoom)), fh = PHOTO_H / PHOTO_W;
  const k = Math.max(1 / iw, fh / ih) * zoom, mx = (iw * k - 1) / 2, my = (ih * k - fh) / 2;
  return { zoom, x: Math.min(mx, Math.max(-mx, c.x)), y: Math.min(my, Math.max(-my, c.y)) };
}

export function renderPhoto(out: HTMLCanvasElement, src: HTMLCanvasElement, crop: Crop, filter: FilterId) {
  const w = out.width, h = out.height, g = out.getContext("2d")!;
  const k = Math.max(w / src.width, h / src.height) * crop.zoom;
  g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  g.drawImage(src, w / 2 + crop.x * w - (src.width * k) / 2, h / 2 + crop.y * w - (src.height * k) / 2, src.width * k, src.height * k);
  if (filter === "none") return;

  // ctx.filter is missing in older iphone browsers, so looks are built from blend modes
  const wash = (mode: GlobalCompositeOperation, a: number, fill: string | CanvasGradient | HTMLCanvasElement) => {
    g.globalCompositeOperation = mode; g.globalAlpha = a;
    if (typeof fill === "object" && "getContext" in fill) g.drawImage(fill, 0, 0, w, h);
    else { g.fillStyle = fill; g.fillRect(0, 0, w, h); }
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  };
  const copy = () => { const c = make(w, h); c.getContext("2d")!.drawImage(out, 0, 0); return c; };
  const blur = () => {
    let c = copy();
    for (const n of [0.5, 0.25, 0.125, 0.0625, 0.125, 0.25, 0.5]) {
      const s = make(w * n, h * n), q = s.getContext("2d")!;
      q.imageSmoothingEnabled = true; q.imageSmoothingQuality = "high"; q.drawImage(c, 0, 0, s.width, s.height); c = s;
    }
    return c;
  };
  const radial = (r0: number, r1: number, a: string, b: string) => {
    const q = g.createRadialGradient(w / 2, h * 0.42, w * r0, w / 2, h * 0.42, w * r1);
    q.addColorStop(0, a); q.addColorStop(1, b); return q;
  };
  if (filter === "glow") {
    wash("screen", 0.4, blur()); wash("soft-light", 0.4, "#ffd2a8"); wash("multiply", 0.12, "#ffcfd3");
  } else if (filter === "flash") {
    wash("overlay", 0.38, copy()); wash("soft-light", 0.8, radial(0, 0.85, "rgba(255,255,255,1)", "rgba(255,255,255,0)"));
    wash("multiply", 0.75, radial(0.42, 1.05, "rgba(255,255,255,1)", "rgba(74,88,112,1)")); wash("screen", 0.1, "#9fc4e8");
  } else if (filter === "dreamy") {
    wash("screen", 0.42, blur());
    const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, "#ffb9c6"); q.addColorStop(0.55, "#ffe6a6"); q.addColorStop(1, "#bfe0f5");
    wash("soft-light", 0.75, q); wash("lighten", 0.55, "#7d5a64");
  } else if (filter === "bw") {
    wash("saturation", 1, "#808080"); wash("overlay", 0.32, copy()); wash("multiply", 0.35, radial(0.5, 1.15, "#ffffff", "#8a8a8a"));
  }
}

/** five photos travel together, so each one has to stay well under its limit */
export async function toJpeg(c: HTMLCanvasElement): Promise<Blob> {
  for (const q of [0.9, 0.8, 0.65, 0.45]) {
    const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", q));
    if (!b) break;
    if (b.size < LIMITS.uploadBytes * 0.95) return b;
  }
  throw new Error("couldn't pack the photo. try again.");
}
export const tiny = (c: HTMLCanvasElement, w = 120) => { const t = make(w, (w * c.height) / c.width); t.getContext("2d")!.drawImage(c, 0, 0, t.width, t.height); return t.toDataURL("image/jpeg", 0.8); };
export async function fromUrl(url: string): Promise<HTMLCanvasElement> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = make(img.naturalWidth, img.naturalHeight);
  c.getContext("2d")!.drawImage(img, 0, 0);
  return c;
}

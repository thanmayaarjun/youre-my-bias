import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { LIMITS, PACK, countOf, parseCard, type CardData } from "@/lib/card";
import { store } from "./store";

type Stored = { v: 1 | 2; card: CardData; createdAt: number; expiresAt: number; deleteHash: string; reported?: boolean };

const ID = /^[A-Za-z0-9_-]{22}$/; // 128 random bits
const DAY = 86_400_000;
export const validId = (id: string) => ID.test(id);
const jsonKey = (id: string) => `cards/${id}/card.json`;
const photoKey = (id: string, n: number) => `cards/${id}/photo-${n}.jpg`;
const oldPhotoKey = (id: string) => `cards/${id}/photo.jpg`; // gifts made before there were packs
const sha = (s: string) => createHash("sha256").update(s).digest();

export async function createCard(card: CardData, photos: Buffer[]) {
  const id = randomBytes(16).toString("base64url");
  const token = randomBytes(24).toString("base64url");
  const now = Date.now();
  const rec: Stored = {
    v: 2, card, createdAt: now, expiresAt: now + LIMITS.days * DAY, deleteHash: sha(token).toString("hex"),
  };
  const s = store();
  await Promise.all(photos.map((p, n) => s.put(photoKey(id, n), p, "image/jpeg", LIMITS.days)));
  await s.put(jsonKey(id), JSON.stringify(rec), "application/json", LIMITS.days);
  return { id, token, expiresAt: rec.expiresAt };
}

/** null when missing, expired, deleted or reported. callers can't tell which, on purpose. */
export async function readCard(id: string): Promise<Stored | null> {
  if (!validId(id)) return null;
  const raw = await store().get(jsonKey(id));
  if (!raw) return null;
  const rec = JSON.parse(raw.toString("utf8")) as Stored;
  if (rec.expiresAt <= Date.now()) {
    await removeCard(id);
    return null;
  }
  if (rec.reported) return null;
  if (rec.v === 1) { // an older single card: its note moves onto a postcard
    const old = rec.card as unknown as Record<string, unknown>, card = parseCard({ ...old, mode: "single", to: old.name });
    return card && { ...rec, card };
  }
  return rec;
}
export async function readPhoto(id: string, n: number) {
  const rec = await readCard(id);
  if (!rec || !Number.isInteger(n) || n < 0 || n >= countOf(rec.card)) return null;
  return store().get(rec.v === 1 ? oldPhotoKey(id) : photoKey(id, n));
}
const removeCard = (id: string) => store().del([...Array.from({ length: PACK }, (_, n) => photoKey(id, n)), oldPhotoKey(id), jsonKey(id)]);

export async function deleteCard(id: string, token: string) {
  if (!validId(id)) return false;
  const raw = await store().get(jsonKey(id));
  if (!raw) return false;
  const rec = JSON.parse(raw.toString("utf8")) as Stored;
  if (!timingSafeEqual(sha(token), Buffer.from(rec.deleteHash, "hex"))) return false;
  await removeCard(id);
  return true;
}

export async function reportCard(id: string, reason: string) {
  const rec = await readCard(id);
  if (!rec) return false;
  const daysLeft = Math.max(1, Math.ceil((rec.expiresAt - Date.now()) / DAY));
  await store().put(jsonKey(id), JSON.stringify({ ...rec, reported: true }), "application/json", daysLeft, true);
  await store().put(`reports/${Date.now()}-${id}.json`, JSON.stringify({ id, reason, at: Date.now() }), "application/json", 90);
  const hook = process.env.REPORT_WEBHOOK_URL;
  if (hook) {
    await fetch(hook, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, reason, text: `photocard reported and hidden: ${id} (${reason})` }),
      signal: AbortSignal.timeout(4000),
    }).catch(() => {});
  }
  return true;
}

/** counts visits by a scrambled ip that changes daily. the ip itself is never stored. */
export async function allow(req: Request, what: "make" | "report", perDay: number, perBurst: number) {
  const h = req.headers;
  const ip = h.get("x-vercel-forwarded-for") ?? h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const day = new Date().toISOString().slice(0, 10);
  const salt = process.env.RATE_SALT || process.env.BLOB_READ_WRITE_TOKEN || "local-only";
  const who = createHmac("sha256", salt).update(`${day}|${ip}`).digest("base64url").slice(0, 24);
  const prefix = `limits/${what}/${day}/${who}/`;
  const s = store();
  // write first, then count, so parallel requests can't slip past together
  await s.put(`${prefix}${Date.now()}-${randomBytes(4).toString("hex")}`, "1", "text/plain", 1);
  const times = await s.times(prefix);
  const recent = times.filter((t) => t > Date.now() - LIMITS.burstMinutes * 60_000).length;
  return times.length <= perDay && recent <= perBurst;
}

/** browsers always send Origin on these requests; refuse other sites posting through a visitor. */
export function sameOrigin(req: Request) {
  const o = req.headers.get("origin");
  if (!o) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try { return new URL(o).host === host; } catch { return false; }
}

export const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

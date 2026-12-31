import sharp from "sharp";
import { LIMITS, countOf, parseCard } from "@/lib/card";
import { allow, createCard, reply, sameOrigin } from "@/lib/server/cards";
import { NotConfigured } from "@/lib/server/store";

export const maxDuration = 30;

export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) return reply({ error: "that request came from somewhere else." }, 403);
    // require a length so a stream can't grow forever
    const len = Number(req.headers.get("content-length"));
    if (!len) return reply({ error: "something was missing. try again." }, 411);
    if (len > LIMITS.bodyBytes) return reply({ error: "that photo is too big." }, 413);
    if (!(await allow(req, "make", LIMITS.perDay, LIMITS.perBurst)))
      return reply({ error: "that's a lot of idols in one sitting. try again in a bit." }, 429);

    const form = await req.formData().catch(() => null);
    const files = (form?.getAll("photo") ?? []).filter((f) => f instanceof Blob);
    const text = form?.get("card");
    if (!files.length || typeof text !== "string" || text.length > 150_000)
      return reply({ error: "something was missing. try again." }, 400);
    if (files.some((f) => f.size > LIMITS.uploadBytes)) return reply({ error: "that photo is too big." }, 413);

    let json: unknown = null;
    try { json = JSON.parse(text); } catch {}
    const card = parseCard(json);
    if (!card) return reply({ error: "it needs both names, yours and theirs." }, 400);
    if (files.length !== countOf(card)) return reply({ error: "some photos went missing. try again." }, 400);

    // decode and re-encode. this proves it is a real jpeg/png/webp whatever the file claims,
    // caps the size, and drops every scrap of metadata (sharp strips it by default).
    const clean = async (file: Blob) => {
      const img = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 4_000_000, failOn: "error" });
      const { format } = await img.metadata();
      if (!["jpeg", "png", "webp"].includes(format ?? "")) throw new Error("format");
      return img.rotate()
        .resize(LIMITS.photoSide, LIMITS.photoSide, { fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#fff" }).jpeg({ quality: 88 }).toBuffer();
    };
    let photos: Buffer[];
    try {
      photos = await Promise.all(files.map(clean));
    } catch {
      return reply({ error: "that file isn't a photo we can read. try a jpg or png." }, 415);
    }
    return reply(await createCard(card, photos), 201);
  } catch (e) {
    console.error("make card failed:", e instanceof Error ? e.message : e);
    if (e instanceof NotConfigured) return reply({ error: "card storage isn't connected yet." }, 503);
    return reply({ error: "the post office is having a moment. try again." }, 500);
  }
}

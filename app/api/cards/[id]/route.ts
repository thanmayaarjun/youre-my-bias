import { deleteCard, readCard, reply, sameOrigin } from "@/lib/server/cards";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Ctx) {
  const rec = await readCard((await params).id);
  if (!rec) return reply({ error: "gone" }, 404);
  return reply({ card: rec.card, expiresAt: rec.expiresAt });
}

export async function DELETE(req: Request, { params }: Ctx) {
  if (!sameOrigin(req)) return reply({ error: "no" }, 403);
  const token = req.headers.get("x-delete-token") ?? "";
  if (!token || token.length > 100 || !(await deleteCard((await params).id, token)))
    return reply({ error: "this card is already gone, or the link isn't quite right." }, 404);
  return reply({ ok: true });
}

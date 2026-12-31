import { cleanText } from "@/lib/card";
import { allow, reply, reportCard, sameOrigin } from "@/lib/server/cards";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return reply({ error: "no" }, 403);
  if (!(await allow(req, "report", 20, 10))) return reply({ error: "too many reports. try again later." }, 429);
  if (Number(req.headers.get("content-length") ?? 0) > 2000) return reply({ error: "no" }, 413);
  const body = await req.json().catch(() => ({}));
  if (!(await reportCard((await params).id, cleanText(body?.reason, 60) || "unspecified")))
    return reply({ error: "this card is already gone." }, 404);
  return reply({ ok: true });
}

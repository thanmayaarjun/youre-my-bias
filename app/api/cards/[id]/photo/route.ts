import { readPhoto } from "@/lib/server/cards";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const photo = await readPhoto((await params).id, Number(new URL(req.url).searchParams.get("n") ?? 0));
  if (!photo) return new Response("gone", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(new Uint8Array(photo), {
    headers: {
      "Content-Type": "image/jpeg", "Cache-Control": "private, no-store",
      "Cross-Origin-Resource-Policy": "same-origin", "Content-Disposition": "inline",
    },
  });
}

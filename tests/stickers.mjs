// contact sheet of every sticker, as the tray shows them. needs the site running.
import { chromium } from "playwright"; import sharp from "sharp";
const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=metal"] }), p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.on("console", (m) => m.type() === "error" && console.log(m.text().slice(0, 600)));
await p.goto(process.env.BASE ?? "http://localhost:3111"); await p.waitForTimeout(1200);
const { readFileSync } = await import("node:fs");
const src = readFileSync("lib/card.ts", "utf8").split("STICKER_KINDS = [")[1].split("]")[0], kinds = [...src.matchAll(/"([\w-]+)"/g)].map((m) => m[1]);
const urls = await p.evaluate((ks) => window.__engine.thumbs(ks.map((k) => ({ k, l: k.startsWith("bead") ? "A" : undefined })), 230), kinds);
await b.close();
const n = 10; await sharp({ create: { width: 230 * n, height: 230 * Math.ceil(urls.length / n), channels: 3, background: "#000" } })
  .composite(urls.map((u, i) => ({ input: Buffer.from(u.split(",")[1], "base64"), left: (i % n) * 230, top: Math.floor(i / n) * 230 }))).png().toFile("tests/out/stickers.png");

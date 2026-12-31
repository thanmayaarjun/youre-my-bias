// renders public/og-mailer.png, the one link preview every card shares. needs the site running.
import { chromium } from "playwright"; import sharp from "sharp";
const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=metal"] }), p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
await p.goto(process.env.BASE ?? "http://localhost:3000"); await p.waitForTimeout(1500); await p.addStyleTag({ content: ".panel,.bar{display:none!important}.stage{right:0!important}" });
await p.evaluate(() => { const e = window.__engine; e.mode = "still"; e.setPad(0, 0); e.setMailer(true, "someone ♡"); e.reduced = true; e.frame = { w: 8, h: 10.6 }; e.off = { x: -0.1, y: 0.35 }; e.offT = { x: -0.1, y: 0.35 }; });
await p.waitForTimeout(600); await sharp(await p.screenshot()).resize(1200, 630).png({ palette: true, quality: 90 }).toFile("public/og-mailer.png"); await b.close();

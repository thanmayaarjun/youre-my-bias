// contact sheet of the blank foil card at several angles, then a photo card. needs the site running.
import { chromium } from "playwright"; import sharp from "sharp";
const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=metal"] });
const p = await b.newPage({ viewport: { width: 390, height: 700 }, deviceScaleFactor: 1.5 });
p.on("pageerror", (e) => console.log("page:", e.message)); p.on("console", (m) => m.type() === "error" && console.log(m.text().slice(0, 700)));
await p.goto((process.env.BASE ?? "http://localhost:3000") + "/"); await p.waitForTimeout(1200);
await p.addStyleTag({ content: ".panel,.bar{opacity:0}" });
const im = []; const snap = async (js) => { await p.evaluate(js); await p.waitForTimeout(350); im.push(await sharp(await p.screenshot()).resize(390, 700).toBuffer()); };
await p.evaluate("e=window.__engine;e.mode='still';e.sway=0;e.setPad(10,10);e.setStickers([],false)");
for (const y of [-0.45, 0, 0.35]) await snap(`e.ry=${y}`);
await p.getByLabel("their stage name").fill("mina"); await p.waitForTimeout(300);
await snap("e.ry=-.2"); await snap("e.ry=.25"); await snap("e.ry=.1;e.setFinish('glitter')"); await snap("e.setFinish('hearts')");
await b.close();
await sharp({ create: { width: 390 * im.length, height: 700, channels: 3, background: "#fff" } }).composite(im.map((input, i) => ({ input, left: i * 390, top: 0 }))).png().toFile("tests/out/look.png");

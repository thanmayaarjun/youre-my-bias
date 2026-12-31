// photographs every screen of a pack. PART=make or open, W/H for other sizes.
import { chromium } from "playwright"; import sharp from "sharp"; import { person } from "./person.mjs"; import fs from "node:fs";
const BASE = process.env.BASE ?? "http://localhost:3111", OUT = "tests/out", W = +(process.env.W ?? 390), H = +(process.env.H ?? 844), PART = process.env.PART ?? "make", T = (process.env.TAG ?? "t") + PART[0];
const base = await person(1200, 1600), five = await Promise.all([0, 60, 130, 210, 300].map(async (hue, i) => ({ name: `${i}.jpg`, mimeType: "image/jpeg", buffer: await sharp(base).modulate({ hue }).jpeg().toBuffer() })));
const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=metal"] }), c = await b.newContext({ viewport: { width: W, height: H }, extraHTTPHeaders: { "x-real-ip": `10.4.${Math.random() * 250 | 0}.${Math.random() * 250 | 0}` } }); c.setDefaultTimeout(9000);
const p = await c.newPage(), names = []; p.on("pageerror", (e) => console.log("ERR", e.message)); p.on("console", (m) => m.type() === "error" && console.log(m.type(), m.text().slice(0, 600)));
const shot = async (n, ms = 900) => { await p.waitForTimeout(ms); await p.screenshot({ path: `${OUT}/${T}-${n}.png` }); names.push(`${T}-${n}`); };
const tap = (n) => p.getByRole("button", { name: n }).first().click();
try {
let link;
if (PART === "make") {
await p.goto(BASE); await p.getByLabel("your stage name").fill("mina"); await p.getByLabel("for", { exact: true }).fill("jisoo k"); await shot("who", 1500); await tap("next");
await shot("photo0"); await p.locator("input[type=file]").first().setInputFiles(five); await shot("photo5"); await tap(/gold one/); await shot("photorare", 2200); await tap("next"); await shot("look", 1800);
for (const x of ["constellation", "moon", "shooting stars"]) { await tap(x); await shot(x.slice(0, 4), 1300); }
await tap("next"); await tap("surprise me"); await shot("stick", 1500); await tap("next"); await p.getByLabel(/your note/).fill("you're the reason i open the group chat. never stop yapping."); await shot("write", 1300);
await tap("sign"); await tap("sign it for me"); await shot("sign"); await tap("style"); await tap("pink paper"); await tap("heart stamp"); await shot("style"); await tap("photo 3"); await shot("styleF", 1300);
await tap("seal the pack"); await p.getByRole("button", { name: "copy link" }).waitFor(); await shot("sent", 1600);
} else {
const f = new FormData(); for (const x of five) f.append("photo", new Blob([await sharp(x.buffer).resize(647, 1000).jpeg().toBuffer()]), "p.jpg");
f.set("card", JSON.stringify({ mode: "pack", from: "mina", to: "jisoo k", position: "main yapper", finish: "rainbow", back: process.env.BACK ?? "moon", edition: "568/867", note: "you're the reason i open the group chat. never stop yapping.", signature: { typed: true }, post: { photo: 2, line: "wish you were here", paper: "ice", stamp: "moon", ink: "blue" }, stickers: [{ k: "foil-butterfly", x: 2.4, y: 4.2, s: 1.2, r: -.3 }, { k: "foil-planet", x: -2.4, y: -3.6, s: 1.1, r: .2 }, { k: "gem-heart", x: -2.8, y: 3.8, s: 1, r: 0 }] }));
link = `${BASE}/c/${(await (await fetch(`${BASE}/api/cards`, { method: "POST", body: f, headers: { "x-real-ip": `10.5.${Math.random() * 250 | 0}.1` } })).json()).id}`;
await p.goto(link); await p.getByRole("heading", { name: /sent you/ }).waitFor(); await shot("sealed", 1200); await tap(/or tap here/); await p.getByRole("button", { name: "tap to flip" }).waitFor(); await shot("down1");
for (let i = 1; i <= 5; i++) { await tap("tap to flip"); await p.getByRole("button", { name: i < 5 ? /flick it/ : /slide it out/ }).waitFor(); if (i === 5) await shot("burst", 500); if (i === 1 || i === 5) await shot(`front${i}`, 2200); if (i < 5) { await tap(/flick it/); await p.getByRole("button", { name: "tap to flip" }).waitFor(); if (i > 2) await shot(`down${i + 1}`, 700); } }
await tap(/slide it out/); await p.getByRole("button", { name: /postcard/ }).waitFor(); await shot("out"); await tap(/for the postcard/); await p.getByRole("button", { name: "tap to read" }).waitFor(); await shot("post", 1300); await tap("tap to read"); await p.getByRole("button", { name: "make mine" }).waitFor(); await shot("read", 1200); await tap("card 2"); await shot("again", 1300);
await tap("save images"); await p.locator(".pics img").nth(6).waitFor({ timeout: 25000 }); const src = await p.locator(".pics img").evaluateAll((a) => a.map((x) => x.src)); src.forEach((s, i) => { fs.writeFileSync(`${OUT}/${T}-save${i}.png`, Buffer.from(s.split(",")[1], "base64")); names.push(`${T}-save${i}`); });
}
} catch (e) { console.log(e.message.slice(0, 500)); await shot("stuck", 0); }
await b.close(); fs.writeFileSync(`${OUT}/${T}.txt`, names.join(" ")); console.log(names.length, "shots");

// the whole loop at 390px: make (android chromium) -> open on another device (iphone webkit) -> flip -> read -> save -> make one back
import { chromium, webkit, devices } from "playwright";
import sharp from "sharp"; import { person } from "./person.mjs"; import fs from "node:fs"; import assert from "node:assert/strict";
const BASE = process.env.BASE ?? "http://localhost:3111", OUT = "tests/out"; fs.mkdirSync(OUT, { recursive: true });
const ip = () => `10.${[1, 2, 3].map(() => Math.floor(Math.random() * 250)).join(".")}`;
const ok = (m) => console.log("  ok", m);
await sharp(await person(2400, 3200)).withExif({ IFD0: { Make: "SecretCam" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "51/1 30/1 0/1" } }).jpeg().toFile(`${OUT}/in.jpg`);
assert((await sharp(`${OUT}/in.jpg`).metadata()).exif, "test photo should carry metadata");

const watch = (p, who) => { const bad = []; p.on("pageerror", (e) => bad.push(`${who}: ${e.message}`)); p.on("console", (m) => m.type() === "error" && bad.push(`${who}: ${m.text()}`)); return bad; };
const overflow = async (p, n) => { const r = await p.evaluate(() => {
  const out = []; if (document.documentElement.scrollWidth > innerWidth) out.push("page scrolls sideways");
  for (const e of document.querySelectorAll("button,.btn,input:not([type=file]),textarea,h1")) { if (e.closest(".tray") || e.closest(".ring") || e.closest(".sr") || e.classList.contains("sr")) continue; const b = e.getBoundingClientRect(); if (b.width && (b.left < -1 || b.right > innerWidth + 1)) out.push(e.className + ":" + e.textContent.slice(0, 20)); }
  return out; }); assert.deepEqual(r, [], n); };
const shot = async (p, n) => { await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}/${n}.png` }); await overflow(p, n); };

const [cb, wb] = await Promise.all([chromium.launch({ channel: "chromium", args: ["--use-angle=metal"] }), webkit.launch()]);
const maker = await cb.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, extraHTTPHeaders: { "x-real-ip": ip() }, permissions: ["clipboard-read", "clipboard-write"] });
maker.setDefaultTimeout(8000); const p = await maker.newPage(), e1 = watch(p, "maker"), cdp = await maker.newCDPSession(p);
const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
const pinch = async (a0, b0, a1, b1) => { await touch("touchStart", [a0]); await touch("touchStart", [a0, b0]); for (let i = 1; i <= 8; i++) await touch("touchMove", [a0, b0].map((s, k) => s.map((v, j) => v + ([a1, b1][k][j] - v) * i / 8))); await touch("touchEnd", [a1]); await touch("touchEnd", []); };
const swipe = async (a, b) => { await touch("touchStart", [a]); for (let i = 1; i <= 8; i++) await touch("touchMove", [[a[0] + (b[0] - a[0]) * i / 8, a[1] + (b[1] - a[1]) * i / 8]]); await touch("touchEnd", []); };

await p.goto(BASE); await shot(p, "1-who");
const next = (q) => q.getByRole("button", { name: "next", exact: true });
await next(p).tap(); await p.getByText("add your name first").waitFor(); ok("empty name is caught");
await p.getByLabel("your stage name").fill("mina <3"); await p.getByLabel("for", { exact: true }).fill("thany"); await p.getByRole("button", { name: "lead overthinker" }).tap(); await shot(p, "2-name"); await next(p).tap();
await next(p).tap(); await p.getByText("add your photos first").waitFor(); await shot(p, "3-photo");
await p.locator("input[type=file]").first().setInputFiles({ name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("no") });
await p.getByText("that's not a photo").waitFor(); ok("wrong file type is refused kindly");
await p.locator("input[type=file]").first().setInputFiles(`${OUT}/in.jpg`); await p.locator(".crop-frame canvas").waitFor();
const zoom = () => p.locator(".slider input").inputValue().then(Number);
const f = await p.locator(".crop-frame").boundingBox(), cx = f.x + f.width / 2, cy = f.y + f.height / 2;
await pinch([cx - 30, cy], [cx + 30, cy], [cx - 48, cy - 6], [cx + 48, cy + 6]); assert(await zoom() > 1.4, "pinch zooms"); await swipe([cx, cy], [cx + 10, cy - 12]); ok("pinch and drag crop");
await p.getByRole("button", { name: "dreamy" }).tap(); await shot(p, "4-crop"); await p.getByRole("button", { name: "soft glow" }).tap();
await p.getByRole("button", { name: /that.s the one/ }).tap(); await next(p).tap(); await p.getByText("4 more to go").waitFor(); await p.getByRole("button", { name: "fill the rest" }).tap(); await p.getByRole("button", { name: "photo 5, the gold one" }).waitFor(); ok("five places, all needed, can fill themselves");
await p.evaluate(() => { window.__same = 1; }); await p.goBack(); assert.equal(await p.getByLabel("your stage name").inputValue(), "mina <3"); await p.goForward(); assert(await p.evaluate(() => window.__same === 1)); ok("back and forward keep everything"); await p.getByRole("button", { name: "photo 5, the gold one" }).tap(); await p.waitForTimeout(700); assert.equal(await p.evaluate(() => window.__engine.frontMat.uniforms.gold.value), 1); await p.getByRole("button", { name: "photo 2" }).tap(); await p.waitForTimeout(700); assert.equal(await p.evaluate(() => window.__engine.frontMat.uniforms.gold.value), 0); ok("only the fifth is gold"); await next(p).tap();
for (const [i, b] of ["silver star", "constellation", "moon", "shooting stars"].entries()) { await p.getByRole("button", { name: b }).tap(); await p.waitForTimeout(200); assert.equal(await p.evaluate(() => window.__engine.backMat.uniforms.design.value), i); } ok("four different backs");
await p.getByRole("button", { name: "hearts holo" }).tap(); await p.waitForTimeout(1500); await shot(p, "5-foil"); await next(p).tap();
assert.equal(await p.evaluate(() => window.__engine.live.size), 0); ok("the toploader starts with no stickers"); await shot(p, "7a-stickers"); await p.locator(".tray img").first().waitFor(); await p.waitForTimeout(800);
const n = () => p.locator(".deco").getAttribute("aria-label").then((t) => +t.match(/with (\d+)/)[1]);
await p.getByRole("button", { name: "surprise me" }).tap(); const full = await n(); assert(full > 10);
await p.getByRole("button", { name: "add butterfly" }).tap(); assert.equal(await n(), full + 1); await p.waitForTimeout(700);
const ring = async () => { const b = await p.locator(".ring-h").boundingBox(), c = await p.locator(".ring-x").boundingBox(); return { x: (b.x + c.x) / 2 + 22, y: (b.y + c.y) / 2 + 22, d: Math.hypot(b.x - c.x, b.y - c.y) }; };
let r0 = await ring(); await swipe([r0.x, r0.y], [r0.x + 30, r0.y + 40]); await p.waitForTimeout(200); let r1 = await ring(); assert(Math.abs(r1.x - r0.x - 30) < 8 && Math.abs(r1.y - r0.y - 40) < 8, "sticker follows finger"); ok("drag a sticker");
await pinch([r1.x, r1.y], [r1.x + 50, r1.y], [r1.x, r1.y - 10], [r1.x + 30, r1.y + 70]); await p.waitForTimeout(200); let r2 = await ring(); assert(r2.d > r1.d * 1.2, "pinch grows it"); ok("pinch to resize and rotate");
await shot(p, "7-decorate");
r2 = await ring(); await swipe([r2.x, r2.y], [386, r2.y]); await p.waitForTimeout(700); assert.equal(await n(), full); ok("drag off the edge to peel");
await p.getByRole("button", { name: "undo" }).tap(); assert.equal(await n(), full + 1); ok("undo");
await p.locator(".deco").focus(); await p.keyboard.press("n"); await p.keyboard.press("ArrowLeft"); await p.keyboard.press("Delete"); assert.equal(await n(), full); ok("keyboard pick, move, peel");
await p.getByRole("button", { name: "letters" }).tap(); await p.getByRole("button", { name: "add Z bead" }).tap(); assert.equal(await n(), full + 1);
await next(p).tap();
await p.getByLabel(/your note/).fill("x".repeat(300)); assert.equal((await p.getByLabel(/your note/).inputValue()).length, 120); ok("note stops at 120");
await p.getByLabel(/your note/).fill("you're the reason i open the group chat. never stop yapping.");
await p.getByRole("button", { name: "sign", exact: true }).tap(); await p.locator(".sign-pad").scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
const s = await p.locator(".sign-pad canvas").boundingBox(); await touch("touchStart", [[s.x + 60, s.y + 50]]);
for (let i = 0; i <= 40; i++) await touch("touchMove", [[s.x + 60 + i * 5, s.y + 50 + Math.sin(i * .7) * 28]]); await touch("touchEnd", []); await p.getByRole("img", { name: "signature added" }).waitFor(); await shot(p, "6-back"); await p.getByRole("button", { name: "style" }).tap(); await p.getByRole("button", { name: "ice paper" }).tap(); await p.getByRole("button", { name: "moon stamp" }).tap(); await p.getByRole("button", { name: "blue ink" }).tap(); await p.getByRole("button", { name: "photo 3" }).tap(); await p.getByLabel("caption").fill("miss me"); ok("postcard: write, sign, style");
await p.getByRole("button", { name: "seal the pack" }).tap(); await p.getByRole("button", { name: "copy link" }).waitFor(); await p.waitForTimeout(700); await shot(p, "9-sent");
const link = await p.getByLabel("card link", { exact: true }).inputValue(); assert.match(link, /^http:\/\/localhost:\d+\/c\/[\w-]{22}$/); await p.getByRole("button", { name: "copy link" }).tap(); assert.equal(await p.evaluate(() => navigator.clipboard.readText()), link); ok("link holds only the id, copy works");
const strap = (q) => q.evaluate(() => { const e = window.__engine, v = e.cam.position.clone(); return [-3.6, 0].map((x) => { v.set(x, 4.62, .5).project(e.cam); const r = e.canvas.getBoundingClientRect(); return [r.left + (v.x / 2 + .5) * r.width, r.top + (.5 - v.y / 2) * r.height]; }); });
{ const [a, b] = await strap(p); await swipe(a, b); await p.getByRole("button", { name: "tap to flip" }).waitFor(); ok("the maker can pull the strap and try it"); await p.getByRole("button", { name: "back to sending" }).tap(); await p.getByRole("button", { name: "copy link" }).waitFor(); await p.waitForTimeout(300); }
await p.getByText("delete it").tap(); const kill = await p.getByLabel("private delete link").inputValue(); const id = link.split("/").pop();
let meta; for (let n = 0; n < 5; n++) { const img = await fetch(`${BASE}/api/cards/${id}/photo?n=${n}`); meta = await sharp(Buffer.from(await img.arrayBuffer())).metadata(); assert(!meta.exif && Math.max(meta.width, meta.height) <= 1000); } ok(`5 stored photos, ${meta.width}x${meta.height}, no metadata`);

// ---- a different device ----
const { defaultBrowserType, ...iphone } = devices["iPhone 13"];
const friend = await wb.newContext({ ...iphone, viewport: { width: 390, height: 664 }, extraHTTPHeaders: { "x-real-ip": ip() } });
friend.setDefaultTimeout(8000); const q = await friend.newPage(), e2 = watch(q, "friend"); await q.goto(link);
const btn = (n) => q.getByRole("button", { name: n }), h = (n) => q.getByRole("heading", { name: n }).waitFor();
await q.getByRole("heading", { name: "mina <3 sent you five photocards." }).waitFor({ timeout: 15000 }); await q.waitForTimeout(500); await shot(q, "f1-sealed");
const drag = async (a, b, steps = 5) => { await q.mouse.move(...a); await q.mouse.down(); await q.mouse.move(...b, { steps }); await q.mouse.up(); };
await drag(...await strap(q), 8); await btn("tap to flip").waitFor(); await shot(q, "f3-facedown"); ok("strap opens the mailer");
for (let i = 1; i < 5; i++) { await h(`card ${i} of 5.`); await q.touchscreen.tap(195, 380); await btn(/flick it/).waitFor(); if (i === 1) { await h(/it.s mina <3/); ok("tap flips it, html shown as plain text"); await btn("tilt to shine").tap(); await q.getByText(/tilt your phone|no tilt here/).first().waitFor(); ok("tilt asked only on tap, falls back"); }
  await q.waitForTimeout(950); if (i === 2) await btn(/flick it/).tap(); else await drag([195, 400], i === 3 ? [70, 395] : [320, 405], 3); }
ok("flick through four, left, right or by button"); await h(/it.s gold/); await btn("tap to flip").waitFor(); await q.touchscreen.tap(195, 380); await h(/rare one/); await q.waitForTimeout(1900); await shot(q, "f5-front"); ok("the last one is gold");
await drag([195, 480], [198, 260]); await h(/hold it to the light/); await btn(/postcard/).waitFor(); await drag([195, 480], [198, 260]); await btn("tap to read it").waitFor(); await shot(q, "f6-post"); ok("swipe up slides it out, again brings the postcard");
await q.touchscreen.tap(195, 380); await q.getByText(/the note says: you're the reason/).waitFor({ state: "attached" }); await q.waitForTimeout(500); await shot(q, "f6-note"); ok("note is read, and readable by screen readers");
await btn("the rare card").tap(); await h("the rare one."); await q.waitForTimeout(500); await btn("the postcard").tap(); await h(/my bias/); ok("look back at any card");
await btn("save images").tap(); await q.locator(".pics img").nth(6).waitFor({ timeout: 30000 });
for (const [i, side] of [[0, "front"], [6, "back"]]) { const b = Buffer.from((await q.locator(".pics img").nth(i).getAttribute("src")).split(",")[1], "base64"), m = await sharp(b).metadata(); assert.deepEqual([m.format, m.width, m.height], ["png", 1080, 1920]); fs.writeFileSync(`${OUT}/save-${side}.png`, b); }
await shot(q, "f7-save"); ok("saves seven 1080x1920 pngs"); await btn("close").tap();
await btn("open again").tap(); await btn(/or tap here/).tap(); await btn("tap to flip").waitFor(); await h("card 1 of 5."); ok("open again");
for (let i = 1; i <= 5; i++) { await btn("tap to flip").tap(); await btn(i < 5 ? /flick it/ : /slide it out/).tap(); } await btn(/for the postcard/).tap(); await btn("tap to read it").tap(); await btn("make mine").waitFor(); ok("buttons only, tapping early never skips a card");
await q.getByRole("button", { name: "make mine" }).tap(); await q.getByRole("heading", { name: /the idol now/ }).waitFor(); await btn("a card of them").tap(); await h(/your friend is the idol now/);
await q.waitForFunction(() => document.querySelector(".namebox input").value === "mina <3"); await shot(q, "f8-reply"); await next(q).tap();
await q.locator("input[type=file]").first().setInputFiles(`${OUT}/in.jpg`); await q.getByRole("button", { name: "b&w" }).tap(); await shot(q, "f9-reply-crop"); await q.getByRole("button", { name: /that.s the one/ }).tap(); await next(q).tap(); await next(q).tap();
await q.getByRole("button", { name: "surprise me" }).tap(); await q.locator(".tray img").first().waitFor(); await shot(q, "f10-reply-deco"); await next(q).tap(); await btn("sign").tap(); await q.getByRole("button", { name: "sign it for me" }).tap();
await q.getByRole("button", { name: "seal the card" }).tap(); await q.getByLabel("card link", { exact: true }).waitFor(); const reply = await q.getByLabel("card link", { exact: true }).inputValue();
await p.goto(reply); await p.getByRole("heading", { name: "thany sent you a photocard." }).waitFor(); ok("made one back, and it opens on the first phone");
await p.goto(kill); await p.getByRole("button", { name: "delete it" }).tap(); await p.getByText("it’s gone").waitFor(); assert.equal((await fetch(`${BASE}/api/cards/${id}/photo`)).status, 404); ok("private delete link erases it");
await q.goto(link); await q.getByText(/left the building/).waitFor(); await shot(q, "f12-gone");
await Promise.all([cb.close(), wb.close()]);
const errs = [...e1, ...e2].filter((m) => !/404/.test(m)); assert.deepEqual(errs, []); console.log("LOOP PASSED");

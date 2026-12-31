// in-app browsers, reduced motion, keyboard only, report, odd sizes, no webgl
import { chromium, webkit } from "playwright"; import { person } from "./person.mjs"; import assert from "node:assert/strict";
const BASE = process.env.BASE ?? "http://localhost:3111", OUT = "tests/out", ok = (m) => console.log("  ok", m), errs = [];
const jpg = await person(647, 1000);
const make = async () => { const f = new FormData(); f.set("photo", new Blob([jpg]), "p.jpg"); f.set("card", JSON.stringify({ mode: "single", to: "수아", from: "thany", position: "visual", note: "안녕! hi", edition: "7/9", finish: "glitter", signature: { typed: true }, stickers: [{ k: "bow-sky", x: 0, y: 4, s: 1, r: 0 }] }));
  const r = await fetch(`${BASE}/api/cards`, { method: "POST", body: f, headers: { "x-real-ip": `10.8.${Math.random() * 250 | 0}.${Math.random() * 250 | 0}` } }); return `${BASE}/c/${(await r.json()).id}`; };
const [cb, wb, nb] = await Promise.all([chromium.launch({ channel: "chromium", args: ["--use-angle=metal"] }), webkit.launch(), chromium.launch({ channel: "chromium", args: ["--disable-gpu", "--disable-webgl", "--disable-3d-apis"] })]);
const page = async (b, o) => { const c = await b.newContext({ viewport: { width: 390, height: 664 }, ...o }); c.setDefaultTimeout(9000); const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p; };
const h = (p, n) => p.getByRole("heading", { name: n }).waitFor(), tap = (p, n) => p.getByRole("button", { name: n }).click();
const IG = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0.0";
const TT = "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0 Mobile Safari/537.36 musical_ly_2023 BytedanceWebview/d8a21c6";
const throughAsApp = async (b, ua, who) => { const p = await page(b, { userAgent: ua, viewport: { width: 390, height: 600 } });
  await p.addInitScript(() => { for (const k of ["share", "canShare", "clipboard"]) Object.defineProperty(Navigator.prototype, k, { value: undefined, configurable: true }); });
  await p.goto(await make()); await h(p, /sent you/); await tap(p, /or tap here/); await tap(p, "tap to flip"); await p.waitForTimeout(1000); await tap(p, /slide it out/); await tap(p, /for the postcard/); await tap(p, "tap to read it"); await tap(p, "save image"); await p.locator(".pics img").nth(2).waitFor();
  assert.equal(await p.locator(".pics a").count(), 0); assert.match(await p.locator(".pics img").first().getAttribute("src"), /^data:image\/png/); await p.screenshot({ path: `${OUT}/x-${who}.png` }); ok(`${who}: opens, saves by press and hold, no dead buttons`); };
await Promise.all([
  throughAsApp(wb, IG, "instagram"), throughAsApp(cb, TT, "tiktok"),
  (async () => { const p = await page(cb, { reducedMotion: "reduce" }); await p.goto(await make()); await h(p, /sent you/); assert.equal(await p.getByRole("button", { name: "reduce motion" }).getAttribute("aria-pressed"), "true");
    const key = async (n) => { const b = p.getByRole("button", { name: n }); await b.waitFor(); for (let i = 0; i < 14 && !(await b.evaluate((e) => e === document.activeElement)); i++) await p.keyboard.press("Tab"); assert(await b.evaluate((e) => e === document.activeElement), `tab reaches ${n}`); await p.keyboard.press("Enter"); };
    await key(/or tap here/); await key("tap to flip"); await key(/slide it out/); await key(/for the postcard/); await key("tap to read it"); await p.getByText(/the note says: 안녕! hi/).waitFor({ state: "attached" }); await p.screenshot({ path: `${OUT}/x-calm.png` }); ok("reduced motion + keyboard only, korean text"); })(),
  (async () => { const p = await page(wb), u = await make(); await p.goto(u); await h(p, /sent you/); await tap(p, "mute sounds"); await tap(p, "report"); await tap(p, "i don't want this photo used"); await p.getByText(/hidden from everyone/).waitFor(); await tap(p, "okay"); await h(p, /left the building/); assert.equal(await p.evaluate(() => JSON.parse(localStorage["ymb-prefs"]).sound), false); ok("report hides the card, mute is remembered"); })(),
  (async () => { for (const [w, hh] of [[320, 568], [1280, 800]]) { const p = await page(cb, { viewport: { width: w, height: hh } }); await p.goto(BASE); await p.waitForTimeout(1500); assert(await p.evaluate(() => { const b = document.querySelector(".pfoot .btn").getBoundingClientRect(); return document.documentElement.scrollWidth <= innerWidth && b.bottom < innerHeight && b.left > 0; })); await p.screenshot({ path: `${OUT}/x-${w}.png` }); } ok("320 and 1280 wide"); })(),
  (async () => { const p = await page(nb); await p.goto(await make()); await p.locator(".plain-cards img").nth(1).waitFor(); await p.screenshot({ path: `${OUT}/x-flat.png` }); ok("no 3d: still shows the card"); })(),
]);
await Promise.all([cb.close(), wb.close(), nb.close()]); assert.deepEqual(errs.filter((e) => !/WebGL/i.test(e)), []); console.log("EXTRAS PASSED");

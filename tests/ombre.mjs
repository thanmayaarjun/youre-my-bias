// the background must move, freeze on request, and stay dark enough for the small grey text. needs the site running.
import { chromium } from "playwright"; import sharp from "sharp"; import assert from "node:assert/strict";
const BASE = process.env.BASE ?? "http://localhost:3111", MUTE = [182, 175, 204];
const lin = (v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), L = (r, g, b) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=metal"] });
const run = async (width, height) => {
  const p = await b.newPage({ viewport: { width, height } }); await p.goto(BASE); await p.waitForTimeout(900);
  const fps = await p.evaluate(() => new Promise((r) => { let n = 0; const t = performance.now(), f = () => (++n, performance.now() - t > 1500 ? r(n / 1.5) : requestAnimationFrame(f)); f(); }));
  const at = async (s) => { await p.evaluate((s) => document.getAnimations().forEach((a) => { if (/drift/.test(a.animationName)) { a.pause(); a.currentTime = s * 1000; } }), s); await p.waitForTimeout(120); return p.screenshot(); };
  const looks = []; for (const s of [0, 9, 18, 31, 47]) looks.push(await at(s));
  const hide = await p.addStyleTag({ content: ".stage,.panel,.bar,.desk i{visibility:hidden!important}" });
  let worst = 99, last, moved = 0;
  for (let s = 0; s < 70; s += 5) {
    const d = await sharp(await at(s)).resize(24, 40, { fit: "fill" }).removeAlpha().raw().toBuffer();
    for (let i = 0; i < d.length; i += 3) worst = Math.min(worst, (L(...MUTE) + .05) / (L(d[i], d[i + 1], d[i + 2]) + .05));
    if (last) moved = Math.max(moved, d.reduce((a, v, i) => a + Math.abs(v - last[i]), 0) / d.length); last = d;
  }
  assert(moved > 2, `background barely moves (${moved})`); assert(worst >= 4.5, `grey text contrast drops to ${worst.toFixed(2)}`);
  await p.close(); console.log(`  ok ${width}px: grey text contrast never below ${worst.toFixed(1)}, ${fps.toFixed(0)} fps`); return looks;
};
const [m] = await Promise.all([run(390, 844), run(1280, 800)]);
const p = await b.newPage(); await p.goto(BASE); await p.waitForTimeout(500);
const running = () => p.evaluate(() => document.getAnimations().filter((a) => /drift|twinkle/.test(a.animationName) && a.playState === "running").length);
assert(await running() > 0); await p.getByRole("button", { name: "reduce motion" }).click(); await p.waitForTimeout(100); assert.equal(await running(), 0); console.log("  ok the motion button freezes it");
await b.close();
await sharp({ create: { width: 390 * 5, height: 844, channels: 3, background: "#000" } }).composite(m.map((input, i) => ({ input, left: i * 390, top: 0 }))).png().toFile("tests/out/ombre.png");
console.log("OMBRE PASSED");

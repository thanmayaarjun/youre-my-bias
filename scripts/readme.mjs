// makes the pictures in docs/ for the readme. needs the site running (tests/serve.sh). faces are a drawn sample, nobody real.
import { chromium } from "playwright"; import sharp from "sharp"; import { person } from "../tests/person.mjs"; import fs from "node:fs";
const BASE = process.env.BASE ?? "http://localhost:3111", ip = () => `10.6.${Math.random() * 250 | 0}.${Math.random() * 250 | 0}`;
const base = await sharp(await person(1200, 1600)).resize(647, 1000).jpeg().toBuffer();
const five = await Promise.all([[0, 1], [0, .45], [18, 1.15], [340, .9], [0, .75]].map(([hue, saturation]) => sharp(base).modulate({ hue, saturation }).jpeg().toBuffer()));
const gift = async (back) => { const f = new FormData(); five.forEach((x) => f.append("photo", new Blob([x]), "p.jpg"));
  f.set("card", JSON.stringify({ mode: "pack", from: "mina", to: "jisoo", position: "main yapper", finish: "rainbow", back, edition: "013/250", note: "you're the reason i open the group chat. never stop yapping.", signature: { typed: true }, post: { photo: 0, line: "wish you were here", paper: "pink", stamp: "heart", ink: "pink" }, stickers: [{ k: "foil-butterfly", x: 2.5, y: 4.1, s: 1.2, r: -.3 }, { k: "foil-planet", x: -2.6, y: -3.9, s: 1, r: .2 }, { k: "gem-heart", x: -2.8, y: 3.9, s: 1, r: 0 }, { k: "star-holo", x: 2.8, y: -4, s: .8, r: .2 }] }));
  return `${BASE}/c/${(await (await fetch(`${BASE}/api/cards`, { method: "POST", body: f, headers: { "x-real-ip": ip() } })).json()).id}`; };
const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=metal"] });
const ready = async (p) => { await p.getByRole("heading", { name: /sent you/ }).waitFor(); await p.waitForTimeout(700); };
const banner = async () => {
  const p = await b.newPage({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: 1.5 }); await p.goto(await gift("star")); await ready(p);
  // five clear cut-outs straight from the 3d engine
  const cut = await p.evaluate(() => { const e = window.__engine, out = []; e.shadow.visible = false; for (const d of [0, 1, 2, 3]) { e.backMat.uniforms.design.value = d; out.push(e.snapshot(640, 940, "back", false, 20, 20).toDataURL()); } return out; });
  await p.getByRole("button", { name: /or tap here/ }).click(); for (let i = 1; i <= 5; i++) { await p.getByRole("button", { name: "tap to flip" }).click(); const n = p.getByRole("button", { name: /flick it|slide it out/ }); await n.waitFor(); if (i < 5) await n.click(); } await p.waitForTimeout(1200);
  cut.push(await p.evaluate(() => { const e = window.__engine; e.shadow.visible = false; return e.snapshot(640, 940, "front", true, 10, 10).toDataURL(); }));
  await p.goto(BASE); await p.waitForTimeout(800);
  await p.evaluate((c) => { document.querySelectorAll(".panel,.bar,.stage").forEach((x) => { x.style.display = "none"; }); const m = document.querySelector("main"), d = document.createElement("div"); m.append(d); d.style.cssText = "position:absolute;inset:0;z-index:9";
    const at = [[0, 150, 70, 270, -13], [1, 330, 40, 290, -6], [2, 660, 40, 290, 6], [3, 850, 70, 270, 13], [4, 470, -6, 340, 0]];
    d.innerHTML = at.map(([i, x, y, w, r]) => `<img src="${c[i]}" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;transform:rotate(${r}deg);filter:drop-shadow(0 14px 30px rgb(0 0 0/.6)) drop-shadow(0 0 26px rgb(170 90 255/.35))">`).join("") + `<div style="position:absolute;inset:auto 0 34px;text-align:center"><div style="font:600 54px/1.2 var(--tech);letter-spacing:-.05em;background:var(--holo);-webkit-background-clip:text;color:transparent;padding:0 0 6px">you’re my bias</div><div style="font:400 19px/1.4 var(--body);color:#cfc8e4">five holo photocards of you, sealed in a mailer, sent as a link.</div></div>`; }, cut);
  await p.waitForTimeout(400); await p.screenshot({ path: "docs/banner.png" }); await p.close(); await sharp("docs/banner.png").webp({ quality: 88 }).toFile("docs/banner.webp"); fs.rmSync("docs/banner.png"); };
const clip = async () => {
  const p = await b.newPage({ viewport: { width: 390, height: 780 } }), frames = [], delay = []; await p.goto(await gift("moon")); await ready(p); await p.addStyleTag({ content: ".textbtn{visibility:hidden}" });
  let on = true, t = performance.now(); const film = (async () => { while (on) { const s = await p.screenshot({ type: "jpeg", quality: 92 }), n = performance.now(); frames.push(s); delay.push(Math.round(n - t)); t = n; } })();
  const w = (ms) => p.waitForTimeout(ms), tap = (n) => p.getByRole("button", { name: n }).click();
  const s = await p.evaluate(() => { const e = window.__engine, v = e.cam.position.clone(); return [-3.6, 1].map((x) => { v.set(x, 4.62, .5).project(e.cam); return [(v.x / 2 + .5) * innerWidth, (.5 - v.y / 2) * innerHeight]; }); });
  await w(500); await p.mouse.move(...s[0]); await p.mouse.down(); await p.mouse.move(...s[1], { steps: 14 }); await p.mouse.up(); await w(2900);
  for (let i = 1; i < 5; i++) { await tap("tap to flip"); await w(i === 1 ? 1700 : 1050); await tap(/flick it/); await p.getByRole("button", { name: "tap to flip" }).waitFor(); await w(150); }
  await w(700); await tap("tap to flip"); await w(2600); await tap(/slide it out/); await w(1300); await tap(/for the postcard/); await w(1900); await tap("tap to read it"); await w(2200); on = false; await film; await p.close();
  const small = await Promise.all(frames.map((f) => sharp(f).resize(330).png().toBuffer())); await sharp(small, { join: { animated: true } }).webp({ quality: 62, effort: 4, delay, loop: 0 }).toFile("docs/opening.webp"); console.log(frames.length, "frames,", delay.reduce((a, x) => a + x, 0) / 1000 | 0, "s"); };
const strip = async (out, names) => { const w = 390, h = 844, g = 26, mask = Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="36"/></svg>`);
  const im = await Promise.all(names.map((n) => sharp(`tests/out/${n}.png`).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer()));
  await sharp({ create: { width: names.length * (w + g) - g, height: h, channels: 4, background: "#0000" } }).composite(im.map((input, i) => ({ input, left: i * (w + g), top: 0 }))).webp({ quality: 86 }).toFile(`docs/${out}.webp`); };
await Promise.all([banner(), clip(), strip("make", ["rm-photorare", "rm-shoo", "rm-stick", "rm-style"]), strip("open", ["ro-sealed", "ro-down1", "ro-front5", "ro-read"])]);
await b.close();

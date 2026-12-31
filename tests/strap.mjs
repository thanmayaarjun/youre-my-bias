// can a person actually pull the strap? tries it on phones and wide windows, with short pulls and slow ones
import { chromium, webkit } from "playwright"; import assert from "node:assert/strict"; import { person } from "./person.mjs";
const BASE = process.env.BASE ?? "http://localhost:3111";
const jpg = await person(647, 1000), f = new FormData();
f.set("photo", new Blob([jpg]), "p.jpg"); f.set("card", JSON.stringify({ name: "strap", mode: "single", to: "strap", from: "strap", position: "", note: "", edition: "1/1", finish: "glossy", signature: null, stickers: [] }));
const { id, token } = await (await fetch(`${BASE}/api/cards`, { method: "POST", body: f, headers: { "x-real-ip": "10.7.7.7" } })).json();
const [c, w] = await Promise.all([chromium.launch({ channel: "chromium", args: ["--use-angle=metal"] }), webkit.launch()]);
const go = async (b, W, H, name) => { const p = await (await b.newContext({ viewport: { width: W, height: H } })).newPage(); await p.goto(`${BASE}/c/${id}`); await p.getByRole("heading", { name: /sent you/ }).waitFor(); await p.waitForTimeout(700);
  // the ends of the strap as drawn on screen
  const s = await p.evaluate(() => { const e = window.__engine, v = e.cam.position.clone(), q = (x) => { v.set(x, 4.62, .5).project(e.cam); const r = e.canvas.getBoundingClientRect(); return [r.left + (v.x / 2 + .5) * r.width, r.top + (.5 - v.y / 2) * r.height]; }; return [q(-4), q(4)]; });
  const at = (t) => [s[0][0] + (s[1][0] - s[0][0]) * t, s[0][1]], prog = () => p.evaluate(() => window.__engine.mailer.progress), opened = async () => { await p.waitForTimeout(500); return !(await p.getByRole("button", { name: /or tap here/ }).count()); };
  const pull = async (a, b, steps = 10) => { await p.mouse.move(...at(a)); await p.mouse.down(); await p.mouse.move(...at(b), { steps }); const n = await prog(); await p.mouse.up(); return [n, await opened()]; };
  const again = async () => { await p.reload(); await p.getByRole("heading", { name: /sent you/ }).waitFor(); await p.waitForTimeout(600); };
  const tiny = await pull(.05, .1); assert.equal(tiny[1], false, `${name}: a small twitch must not open it`);
  await again(); const third = await pull(.05, .38); assert(Math.abs(third[0] - .33) < .09, `${name}: strap follows the finger (${third[0]})`); assert(third[1], `${name}: a third of the way finishes by itself`);
  await again(); assert((await pull(.05, .95))[1], `${name}: end to end`); await again(); assert((await pull(.9, .3))[1], `${name}: pulled the other way`);
  await again(); await p.mouse.click(...at(.5)); assert(await opened(), `${name}: tapped`); console.log("  ok strap:", name); };
await Promise.all([go(w, 390, 664, "iphone"), go(c, 390, 844, "android"), go(c, 820, 700, "app pane"), go(c, 1280, 800, "laptop")]);
await Promise.all([c.close(), w.close()]); await fetch(`${BASE}/api/cards/${id}`, { method: "DELETE", headers: { "x-delete-token": token } });
console.log("STRAP PASSED");

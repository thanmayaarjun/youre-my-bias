// one real pack through a live site: BASE=https://... node tests/live.mjs. makes a gift, opens it on a phone-sized screen, deletes it.
import { webkit } from "playwright"; import sharp from "sharp"; import { person } from "./person.mjs"; import assert from "node:assert/strict";
const BASE = process.env.BASE, ok = (m) => console.log("  ok", m), none = `${BASE}/api/cards/${"a".repeat(22)}`;
let s; for (let i = 0; i < 40; i++) { s = (await fetch(none)).status; if (s === 404) break; await new Promise((r) => setTimeout(r, 3000)); }
assert.equal(s, 404, `storage not ready (${s})`); ok("storage is connected");
const jpg = await sharp(await person(1200, 1600)).resize(647, 1000).jpeg().toBuffer(), f = new FormData(); for (let i = 0; i < 5; i++) f.append("photo", new Blob([jpg]), "p.jpg");
f.set("card", JSON.stringify({ mode: "pack", from: "test", to: "test", position: "visual", note: "testing", edition: "1/1", finish: "rainbow", back: "moon", signature: { typed: true }, stickers: [], post: {} }));
let t = Date.now(); const r = await fetch(`${BASE}/api/cards`, { method: "POST", body: f }), j = await r.json(); assert.equal(r.status, 201, JSON.stringify(j)); ok(`saved a pack in ${Date.now() - t} ms`);
const del = () => fetch(`${BASE}/api/cards/${j.id}`, { method: "DELETE", headers: { "x-delete-token": j.token } });
try {
  const b = await webkit.launch(), p = await b.newPage({ viewport: { width: 390, height: 664 } }), btn = (n) => p.getByRole("button", { name: n }); p.setDefaultTimeout(20000); t = Date.now();
  await p.goto(`${BASE}/c/${j.id}`); await p.getByRole("heading", { name: "test sent you five photocards." }).waitFor(); ok(`opens in ${Date.now() - t} ms`); await btn(/or tap here/).click();
  for (let i = 1; i <= 5; i++) { await btn("tap to flip").click(); await btn(i < 5 ? /flick it/ : /slide it out/).click(); } await btn(/for the postcard/).click(); await btn("tap to read it").click(); await btn("make mine").waitFor(); ok("all five cards and the postcard"); await b.close();
} finally { assert.equal((await del()).status, 200); ok("deleted"); }
const gone = await Promise.all([fetch(`${BASE}/api/cards/${j.id}`), fetch(`${BASE}/api/cards/${j.id}/photo?n=4`)]); assert.deepEqual(gone.map((x) => x.status), [404, 404]); ok("nothing left behind"); console.log("LIVE PASSED");

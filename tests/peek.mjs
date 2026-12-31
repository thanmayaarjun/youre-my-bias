// quick look at a page at phone size: node tests/peek.mjs <path> <out.png> [w] [h] [js to run first]
import { chromium } from "playwright";
const [, , url, out, w = 390, h = 844, js] = process.argv;
const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=metal"] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2 });
p.on("console", (m) => m.type() === "error" && console.log("console:", m.text().slice(0, 600))); p.on("pageerror", (e) => console.log("page:", e.message));
await p.goto((process.env.BASE ?? "http://localhost:3000") + url); await p.waitForTimeout(2500);
if (js) { console.log(await p.evaluate(js)); await p.waitForTimeout(900); }
await p.screenshot({ path: out }); await b.close();

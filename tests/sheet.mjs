// joins test screenshots into one image: node tests/sheet.mjs out.png a b c
import sharp from "sharp"; const [, , out, ...n] = process.argv, h = 844;
const im = await Promise.all(n.map((x) => sharp(`tests/out/${x}.png`).resize({ height: h, width: 390, fit: "contain", background: "#777" }).toBuffer()));
await sharp({ create: { width: n.length * 400, height: h, channels: 3, background: "#777" } }).composite(im.map((input, i) => ({ input, left: i * 400, top: 0 }))).png().toFile(out);

import type { Engine, Shot } from "./engine/engine";
import { BIG, TECH, canvas } from "./engine/print";

/** a 1080 x 1920 story-sized png: the card on the same dark ombre as the site */
export function exportStill(engine: Engine, what: Shot, inLoader = false) {
  const w = 1080, h = 1920, [c, g] = canvas(w, h);
  g.fillStyle = "#05020f"; g.fillRect(0, 0, w, h);
  for (const [x, y, r, k] of [[0.1, 0.12, 1300, "88,34,214"], [0.95, 0.8, 1150, "190,22,132"], [0.98, 0.1, 1050, "6,112,160"], [0, 0.95, 1000, "40,30,190"]] as const) {
    const q = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r);
    q.addColorStop(0, `rgba(${k},.25)`); q.addColorStop(0.28, `rgba(${k},.165)`); q.addColorStop(0.62, `rgba(${k},.055)`); q.addColorStop(1, `rgba(${k},0)`);
    g.fillStyle = q; g.fillRect(0, 0, w, h);
  }
  g.drawImage(engine.snapshot(w, h, what, inLoader, 110, 220), 0, 0);
  const ink = g.createLinearGradient(100, 0, w - 100, 0);
  ink.addColorStop(0, "#8fe6ff"); ink.addColorStop(0.5, "#c3adff"); ink.addColorStop(1, "#ff92e2");
  g.fillStyle = ink; g.textBaseline = "alphabetic";
  g.font = `600 38px ${TECH}`; g.fillText("you're my bias", 104, h - 118);
  g.textAlign = "right"; g.font = `500 28px ${BIG}`; g.fillText("made by @thany.exe", w - 104, h - 118);
  return c.toDataURL("image/png");
}

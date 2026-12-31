import { getPrefs } from "./prefs";

// all sounds are made on the spot, there are no audio files. nothing plays before a touch.
let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function ac() {
  if (!getPrefs().sound) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    if (!noise) {
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return ctx;
  } catch { return null; }
}
function hiss(dur: number, f0: number, f1: number, vol: number, q = 1.2, at = 0) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noise; s.loop = true; s.loopStart = Math.random() * 0.5;
  f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(c.destination); s.start(t); s.stop(t + dur + 0.02);
}
function tone(f0: number, f1: number, dur: number, vol: number, at = 0, type: OscillatorType = "sine") {
  const c = ac(); if (!c) return;
  const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  tap: () => tone(620, 480, 0.06, 0.07),
  stick: () => { tone(240, 620, 0.09, 0.16); hiss(0.05, 1800, 900, 0.08); },
  peel: () => { hiss(0.2, 900, 4200, 0.16, 2.5); tone(520, 980, 0.12, 0.05, 0.12); },
  tear: () => hiss(0.07, 2200 + Math.random() * 1200, 3400, 0.13, 1.6),
  flip: () => { hiss(0.22, 500, 1700, 0.12, 0.8); tone(170, 110, 0.08, 0.14, 0.32); },
  slide: () => { hiss(0.6, 700, 2100, 0.12, 0.7); tone(150, 90, 0.1, 0.12, 0.62); },
  shine: () => [1318, 1568, 1976, 2637, 3136].forEach((f, i) => tone(f, f * 1.003, 0.6, 0.045, i * 0.07)),
  sent: () => [784, 988, 1318].forEach((f, i) => tone(f, f, 0.32, 0.08, i * 0.1, "triangle")),
};

"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LIMITS, LOADER_H, LOADER_W, type Sticker, type StickerKind } from "@/lib/card";
import type { Engine } from "@/lib/engine/engine";
import { STICKERS } from "@/lib/engine/geo";
import { sfx } from "@/lib/sound";
import { surprise } from "@/lib/surprise";

const kinds = Object.keys(STICKERS) as StickerKind[];
const TABS = {
  holo: kinds.filter((k) => k.startsWith("foil")),
  puffy: kinds.filter((k) => !/^(foil|bow|gem|bead|pearl)/.test(k)),
  bows: kinds.filter((k) => k.startsWith("bow")),
  gems: kinds.filter((k) => /^(gem|pearl)/.test(k)),
  letters: [] as StickerKind[],
};
type Tab = keyof typeof TABS;
const ABC = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789♡&!?"];
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const newId = () => Math.random().toString(36).slice(2, 10);
const nameOf = (s: Sticker) => (s.l ? `letter ${s.l === "♡" ? "heart" : s.l}` : STICKERS[s.k].label);

export function Decorator({ engine, stickers, name, onChange, say }: {
  engine: Engine; stickers: Sticker[]; name: string; onChange: (s: Sticker[]) => void; say: (m: string) => void;
}) {
  const [tab, setTab] = useState<Tab>("holo");
  const [bead, setBead] = useState<"bead" | "bead-round">("bead");
  const [sel, setSel] = useState<string | null>(null);
  const [past, setPast] = useState<Sticker[][]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const lastSet = useRef(-1);
  const pad = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null);
  const list = useRef(stickers); list.current = stickers;
  const cur = stickers.find((s) => s.id === sel) ?? null;

  useEffect(() => {
    const items = kinds.filter((k) => !k.startsWith("bead"));
    const all = [...items.map((k) => ({ k })), { k: "bead" as const, l: "A" }, { k: "bead-round" as const, l: "A" }];
    const t = setTimeout(() => { const u = engine.thumbs(all); setThumbs(Object.fromEntries(all.map((a, i) => [a.k, u[i]]))); }, 60);
    return () => clearTimeout(t);
  }, [engine]);

  const commit = (next: Sticker[]) => { setPast((p) => [...p.slice(-59), list.current]); onChange(next); };
  const undo = () => {
    const p = past[past.length - 1];
    if (!p) return;
    sfx.peel(); setPast(past.slice(0, -1)); onChange(p); setSel(null); say("undone");
  };
  const add = (k: StickerKind, l?: string) => {
    if (stickers.length >= LIMITS.stickers) { say("that's all the stickers it can hold!"); return; }
    // land somewhere free, so tapping a few in a row spreads them out
    const spots = Array.from({ length: 14 }, () => { const x = (Math.random() - 0.5) * 5.2, y = (Math.random() - 0.5) * 7.6; return { x, y, d: Math.min(9, ...stickers.map((s) => Math.hypot(s.x - x, s.y - y))) }; });
    let { x, y } = spots.reduce((a, b) => (b.d > a.d ? b : a));
    if (l) { // letters line up along the bottom, ready to spell something
      const row = stickers.filter((s) => s.l && Math.abs(s.y + 4.45) < 0.4), end = Math.max(-3.15, ...row.map((s) => s.x));
      x = row.length ? end + 0.86 : -2.6; y = -4.45;
      if (x > 3) { x = (Math.random() - 0.5) * 4; y = -3.4; }
    }
    const s: Sticker = { id: newId(), k, x, y, s: 1, r: (Math.random() - 0.5) * 0.3, ...(l ? { l } : {}) };
    sfx.stick(); commit([...stickers, s]); setSel(s.id); say(`${nameOf(s)} added`);
  };
  const peel = (id: string) => {
    const s = list.current.find((q) => q.id === id);
    if (!s) return;
    sfx.peel(); commit(list.current.filter((q) => q.id !== id)); setSel(null); say(`${nameOf(s)} peeled off`);
  };
  const tweak = (p: Partial<Sticker>) => { if (cur) commit(stickers.map((s) => (s.id === cur.id ? { ...s, ...p } : s))); };

  // keep the selection ring glued to the sticker while the 3d view moves
  const live = useRef<Sticker | null>(null);
  useEffect(() => {
    engine.onFrame = () => {
      const el = box.current, s = live.current ?? list.current.find((q) => q.id === sel);
      if (!el || !s) return;
      const p = engine.project(s), r = Math.max(26, p.r + 10);
      const o = pad.current!; // the touch layer doesn't start at the top of the canvas
      el.style.transform = `translate(${p.x - o.offsetLeft}px,${p.y - o.offsetTop}px) rotate(${-s.r}rad)`;
      el.style.setProperty("--r", `${r}px`);
      el.classList.toggle("off", outside(s));
    };
    return () => { engine.onFrame = undefined; };
  }, [engine, sel]);
  const outside = (s: Sticker) => Math.abs(s.x) > LOADER_W / 2 + 0.25 || Math.abs(s.y) > LOADER_H / 2 + 0.25;

  // ----- fingers -----
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const g = useRef<{ start: Sticker; ax: number; ay: number; ang: number; dist: number; handle: boolean; moved: boolean } | null>(null);
  const begin = (s: Sticker, handle = false) => {
    const p = [...pts.current.values()];
    const a = engine.toLoader(p[0].x, p[0].y);
    if (!a) return;
    const b = handle ? { x: s.x, y: s.y } : p[1] ? engine.toLoader(p[1].x, p[1].y) : null;
    g.current = {
      start: s, handle, moved: g.current?.moved ?? false,
      ax: b && !handle ? (a.x + b.x) / 2 : a.x, ay: b && !handle ? (a.y + b.y) / 2 : a.y,
      ang: b ? Math.atan2(a.y - b.y, a.x - b.x) : 0, dist: b ? Math.max(0.05, Math.hypot(a.x - b.x, a.y - b.y)) : 1,
    };
    live.current = s;
  };
  const down = (e: React.PointerEvent, handle = false) => {
    e.stopPropagation();
    if (pts.current.size >= 2) return;
    try { pad.current!.setPointerCapture(e.pointerId); } catch {}
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (handle && cur) { begin(cur, true); return; }
    if (pts.current.size === 2) { const s = live.current ?? cur; if (s) begin(s); return; }
    const hit = engine.pick(e.clientX, e.clientY, stickers);
    setSel(hit?.id ?? null);
    if (hit) { g.current = null; begin(hit); }
  };
  const move = (e: React.PointerEvent) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const q = g.current;
    if (!q) return;
    const p = [...pts.current.values()], a = engine.toLoader(p[0].x, p[0].y);
    if (!a) return;
    const s = { ...q.start };
    if (q.handle || p[1]) {
      const b = q.handle ? { x: s.x, y: s.y } : engine.toLoader(p[1].x, p[1].y);
      if (!b) return;
      s.s = clamp((q.start.s * Math.hypot(a.x - b.x, a.y - b.y)) / q.dist, 0.4, 3);
      s.r = q.start.r + Math.atan2(a.y - b.y, a.x - b.x) - q.ang;
      if (!q.handle) { s.x += (a.x + b.x) / 2 - q.ax; s.y += (a.y + b.y) / 2 - q.ay; }
    } else { s.x += a.x - q.ax; s.y += a.y - q.ay; }
    if (Math.hypot(s.x - q.start.x, s.y - q.start.y) > 0.04 || s.s !== q.start.s) q.moved = true;
    if (!q.moved) return;
    live.current = s;
    engine.nudge(s.id, s);
  };
  const up = (e: React.PointerEvent) => {
    if (!pts.current.delete(e.pointerId)) return;
    const s = live.current;
    if (pts.current.size && s) { begin(s); return; } // one finger left: carry on dragging from here
    const moved = g.current?.moved;
    g.current = null; live.current = null;
    if (!s || !moved) return;
    if (outside(s)) { peel(s.id); return; }
    commit([...list.current.filter((q) => q.id !== s.id), s]); // the last one touched sits on top
    sfx.stick();
  };
  const key = (e: React.KeyboardEvent) => {
    if (!stickers.length) return;
    const i = stickers.findIndex((s) => s.id === sel);
    if (e.key === "n" || e.key === "p") {
      const s = stickers[(i + (e.key === "n" ? 1 : -1) + stickers.length) % stickers.length];
      setSel(s.id); say(`${nameOf(s)} picked up`); return;
    }
    if (!cur) return;
    const d = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, 0.2], ArrowDown: [0, -0.2] }[e.key];
    if (d) { e.preventDefault(); tweak({ x: clamp(cur.x + d[0], -LOADER_W / 2, LOADER_W / 2), y: clamp(cur.y + d[1], -LOADER_H / 2, LOADER_H / 2) }); }
    else if (e.key === "+" || e.key === "=") tweak({ s: clamp(cur.s * 1.1, 0.4, 3) });
    else if (e.key === "-") tweak({ s: clamp(cur.s / 1.1, 0.4, 3) });
    else if (e.key === "[") tweak({ r: cur.r + 0.15 });
    else if (e.key === "]") tweak({ r: cur.r - 0.15 });
    else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); peel(cur.id); }
    else if (e.key === "Escape") setSel(null);
  };

  return (
    <>
      {createPortal(<div ref={pad} className="deco" tabIndex={0} role="application"
        aria-label={`toploader with ${stickers.length} stickers. n and p pick a sticker, arrows move it, plus and minus resize, square brackets rotate, delete peels it off.`}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
        {cur && (
          <div ref={box} className="ring">
            <button className="ring-x" aria-label={`peel off ${nameOf(cur)}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => peel(cur.id)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" /></svg></button>
            <span className="ring-h" aria-hidden="true" onPointerDown={(e) => down(e, true)}><svg viewBox="0 0 24 24"><path d="M8 4.5A8.5 8.5 0 0 1 19.5 16M19.5 16l2-4M19.5 16l-4-1.5" /></svg></span>
          </div>
        )}
      </div>, document.body)}
      <div className="tray-box">
        <div className="tools">
          <button className="textbtn" onClick={undo} disabled={!past.length}>undo</button>
          <button className="surprise" onClick={() => { const r = surprise(name, lastSet.current); lastSet.current = r.set; sfx.shine(); commit(r.stickers); setSel(null); say("ta-da!"); }}>surprise me</button>
          <button className="textbtn" onClick={() => { sfx.peel(); commit([]); setSel(null); say("all peeled off"); }} disabled={!stickers.length}>clear</button>
        </div>
        <div className="words small" role="group" aria-label="sticker type">
          {(Object.keys(TABS) as Tab[]).map((t) => <button key={t} aria-pressed={tab === t} onClick={() => { sfx.tap(); setTab(t); }}>{t}</button>)}
        </div>
        {tab !== "letters" ? (
          <div className="tray" key={tab}>{TABS[tab].map((k) => <button key={k} aria-label={`add ${STICKERS[k].label}`} onClick={() => add(k)}>{thumbs[k] && <img src={thumbs[k]} alt="" draggable={false} />}</button>)}</div>
        ) : (
          <div className="tray letters">
            {(["bead", "bead-round"] as const).map((b) => <button key={b} className="kind" aria-pressed={bead === b} aria-label={b === "bead" ? "square beads" : "round beads"} onClick={() => setBead(b)}>{thumbs[b] && <img src={thumbs[b]} alt="" draggable={false} />}</button>)}
            {ABC.map((l) => <button key={l} className={`abc ${bead}`} aria-label={`add ${l === "♡" ? "heart" : l} bead`} onClick={() => add(bead, l)}>{l}</button>)}
          </div>
        )}
      </div>
    </>
  );
}

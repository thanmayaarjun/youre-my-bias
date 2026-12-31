"use client";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { FILTERS, PHOTO_H, PHOTO_W, clampCrop, renderPhoto, type Crop, type FilterId } from "@/lib/photo";
import { sfx } from "@/lib/sound";

export type Edit = { crop: Crop; filter: FilterId };
export const FRESH: Edit = { crop: { x: 0, y: 0, zoom: 1 }, filter: "none" };

export function CropPad({ source, start = FRESH, onDone, onBack, panel, heading }: {
  source: HTMLCanvasElement; start?: Edit; onDone: (c: HTMLCanvasElement, e: Edit) => void; onBack: () => void; panel: RefObject<HTMLElement | null>; heading: RefObject<HTMLHeadingElement | null>;
}) {
  const view = useRef<HTMLCanvasElement>(null);
  const [crop, setCrop] = useState<Crop>(start.crop);
  const [filter, setFilter] = useState<FilterId>(start.filter);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const set = useCallback((f: (c: Crop) => Crop) => setCrop((c) => clampCrop(f(c), source.width, source.height)), [source]);

  useEffect(() => {
    const c = document.createElement("canvas");
    c.width = 110; c.height = 170;
    setThumbs(FILTERS.map((f) => { renderPhoto(c, source, { x: 0, y: 0, zoom: 1 }, f.id); return c.toDataURL("image/jpeg", 0.8); }));
  }, [source]);
  useEffect(() => {
    const id = requestAnimationFrame(() => { if (view.current) renderPhoto(view.current, source, crop, filter); });
    return () => cancelAnimationFrame(id);
  }, [source, crop, filter]);

  // wheel needs a non-passive listener to stop the page zooming
  useEffect(() => {
    const el = view.current;
    if (!el) return;
    const w = (e: WheelEvent) => { e.preventDefault(); set((c) => ({ ...c, zoom: c.zoom * Math.exp(-e.deltaY * 0.0022) })); };
    el.addEventListener("wheel", w, { passive: false });
    return () => el.removeEventListener("wheel", w);
  }, [set]);

  const move = (e: React.PointerEvent) => {
    const t = touches.current, was = t.get(e.pointerId);
    if (!was) return;
    const box = view.current!.getBoundingClientRect(), now = { x: e.clientX, y: e.clientY };
    const other = [...t].find(([id]) => id !== e.pointerId)?.[1];
    t.set(e.pointerId, now);
    if (!other) { set((c) => ({ ...c, x: c.x + (now.x - was.x) / box.width, y: c.y + (now.y - was.y) / box.width })); return; }
    // pinch around the point between the fingers
    const k = Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(was.x - other.x, was.y - other.y));
    const mid = (p: { x: number; y: number }) => ({ x: ((p.x + other.x) / 2 - box.left - box.width / 2) / box.width, y: ((p.y + other.y) / 2 - box.top - box.height / 2) / box.width });
    const a = mid(was), b = mid(now);
    set((c) => { const z = Math.min(5, Math.max(1, c.zoom * k)), q = z / c.zoom; return { zoom: z, x: b.x + (c.x - a.x) * q, y: b.y + (c.y - a.y) * q }; });
  };
  const drop = (e: React.PointerEvent) => touches.current.delete(e.pointerId);
  const key = (e: React.KeyboardEvent) => {
    const d = { ArrowLeft: [-0.03, 0], ArrowRight: [0.03, 0], ArrowUp: [0, -0.03], ArrowDown: [0, 0.03] }[e.key];
    if (d) { e.preventDefault(); set((c) => ({ ...c, x: c.x + d[0], y: c.y + d[1] })); }
    if (e.key === "+" || e.key === "=") set((c) => ({ ...c, zoom: c.zoom * 1.08 }));
    if (e.key === "-") set((c) => ({ ...c, zoom: c.zoom / 1.08 }));
  };
  const done = () => {
    const c = document.createElement("canvas");
    c.width = PHOTO_W; c.height = PHOTO_H;
    renderPhoto(c, source, crop, filter);
    onDone(c, { crop, filter });
  };

  return (
    <>
      <div className="crop-area">
        <div className="crop-frame">
          <canvas ref={view} width={PHOTO_W} height={PHOTO_H} tabIndex={0} role="application" aria-label="photo crop. arrow keys move the photo, plus and minus zoom."
            onPointerDown={(e) => { touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { e.currentTarget.setPointerCapture(e.pointerId); } catch {} }}
            onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onKeyDown={key} />
        </div>
      </div>
      <section className="panel crop" ref={panel}>
        <h1 ref={heading} tabIndex={-1}>drag and pinch to fit.</h1>
        <label className="slider"><span className="sr">zoom</span><input type="range" min={1} max={5} step={0.01} value={crop.zoom} onChange={(e) => { const z = +e.target.value; set((c) => ({ zoom: z, x: (c.x * z) / c.zoom, y: (c.y * z) / c.zoom })); }} /></label>
        <div className="filters" role="group" aria-label="filter">
          {FILTERS.map((f, i) => <button key={f.id} aria-pressed={filter === f.id} onClick={() => { sfx.tap(); setFilter(f.id); }}>{thumbs[i] ? <img src={thumbs[i]} alt="" /> : <i />}<span>{f.label}</span></button>)}
        </div>
        <div className="pfoot"><button className="backbtn" onClick={onBack}>back</button><button className="btn" onClick={done}>that&rsquo;s the one</button></div>
      </section>
    </>
  );
}

"use client";
import { useEffect, useRef } from "react";
import { LIMITS, SIGN_H, SIGN_W, type Signature } from "@/lib/card";
import { drawStrokes } from "@/lib/engine/print";
import { sfx } from "@/lib/sound";

export function SignPad({ value, from, onChange }: { value: Signature; from: string; onChange: (s: Signature) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef<{ id: number; pts: number[] } | null>(null);
  const strokes = value && "strokes" in value ? value.strokes : [];
  const typed = !!value && "typed" in value;

  const paint = () => {
    const c = ref.current, g = c?.getContext("2d");
    if (!c || !g) return;
    g.clearRect(0, 0, c.width, c.height);
    g.strokeStyle = "#f3efff";
    drawStrokes(g, live.current ? [...strokes, live.current.pts] : strokes, 0, 0, 1);
  };
  useEffect(paint);

  const at = (e: { clientX: number; clientY: number }) => {
    const b = ref.current!.getBoundingClientRect();
    return [Math.round(Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)) * SIGN_W), Math.round(Math.min(1, Math.max(0, (e.clientY - b.top) / b.height)) * SIGN_H)];
  };
  const total = strokes.reduce((n, s) => n + s.length / 2, 0);
  const up = (e: React.PointerEvent) => {
    if (live.current?.id !== e.pointerId) return;
    const pts = live.current.pts;
    live.current = null;
    onChange({ strokes: [...strokes, pts] });
  };
  return (
    <div className="sign">
      <div className="sign-top"><span>sign it with your finger</span>
        <div>
          {strokes.length > 0 && <button type="button" className="textbtn" onClick={() => { sfx.tap(); onChange(strokes.length > 1 ? { strokes: strokes.slice(0, -1) } : null); }}>undo</button>}
          {value && <button type="button" className="textbtn" onClick={() => { sfx.tap(); onChange(null); }}>clear</button>}
          {!strokes.length && !typed && <button type="button" className="textbtn" onClick={() => { sfx.tap(); onChange({ typed: true }); }}>sign it for me</button>}
        </div>
      </div>
      <div className="sign-pad">
        <canvas ref={ref} width={SIGN_W} height={SIGN_H} role="img" aria-label={value ? "signature added" : "signature pad, empty. use the sign it for me button if you can't draw."}
          onPointerDown={(e) => {
            if (live.current || strokes.length >= LIMITS.strokes || total >= LIMITS.points) return;
            try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
            live.current = { id: e.pointerId, pts: at(e) }; paint();
          }}
          onPointerMove={(e) => {
            const l = live.current;
            if (!l || l.id !== e.pointerId) return;
            const evs = e.nativeEvent.getCoalescedEvents?.() ?? [];
            for (const q of evs.length ? evs : [e.nativeEvent]) {
              const [x, y] = at(q), n = l.pts.length;
              if (Math.hypot(x - l.pts[n - 2], y - l.pts[n - 1]) >= 6 && total + n / 2 < LIMITS.points) l.pts.push(x, y);
            }
            paint();
          }}
          onPointerUp={up} onPointerCancel={up} />
        {typed && <span className="typed" aria-hidden="true">{from || "you"}</span>}
      </div>
    </div>
  );
}

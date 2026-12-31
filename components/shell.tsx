"use client";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Engine } from "@/lib/engine/engine";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { sfx } from "@/lib/sound";

/** a dark ombre that slowly drifts, under a faint grid and a few far-off glints. purely decoration. */
export function Desk() {
  const { calm } = usePrefs();
  return <div className={`desk ${calm ? "still" : ""}`} aria-hidden="true"><b /><b /><b /><b /><u />{[[7, 17, 15], [92, 14, 22], [95, 37, 11], [5, 40, 20], [70, 8, 9], [90, 27, 9], [10, 29, 9]].map(([x, y, s], i) => <i key={i} style={{ left: `${x}%`, top: `${y}%`, width: s, height: s * 1.4, animationDelay: `${-i * 0.9}s` }} />)}</div>;
}
export function Brand() {
  return <div className="brand"><a href="/" aria-label="you're my bias, start again">you&rsquo;re my bias</a><small>made by @thany.exe</small></div>;
}

export function Toggles() {
  const { sound, calm } = usePrefs();
  return (
    <div className="toggles">
      <button className="icon" aria-pressed={!sound} aria-label="mute sounds" onClick={() => { setPrefs({ sound: !sound }); if (!sound) sfx.tap(); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
          {sound ? <path d="M15 9c1.6 1.6 1.6 4.4 0 6M17.5 6.5c3 3 3 8 0 11" /> : <path d="m15.5 9.5 5 5m0-5-5 5" />}</svg>
      </button>
      <button className="icon" aria-pressed={calm} aria-label="reduce motion" onClick={() => { setPrefs({ calm: !calm }); sfx.tap(); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{calm ? <path d="M9 6v12M15 6v12" strokeWidth="2.6" /> : <><path d="M3 9c3-4 6 4 9 0s6 4 9 0" /><path d="M3 16c3-4 6 4 9 0s6 4 9 0" /></>}</svg>
      </button>
    </div>
  );
}

/** mounts the 3d stage once and keeps the object framed between the top bar and the panel */
export function useStage(panel: RefObject<HTMLElement | null>, top = 56) {
  const host = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<Engine | null>(null);
  const [failed, setFailed] = useState(false);
  const { calm } = usePrefs();
  const calmRef = useRef(calm);
  calmRef.current = calm;

  useEffect(() => {
    if (!host.current) return;
    let e: Engine;
    try { e = new Engine(host.current, calmRef.current); } catch { setFailed(true); return; }
    setEngine(e);
    // for screenshots and tests on your own machine
    if (location.hostname === "localhost") (window as unknown as { __engine: Engine }).__engine = e;
    return () => { setEngine(null); e.dispose(); };
  }, []);
  useEffect(() => { if (engine) engine.reduced = calm; }, [engine, calm]);
  // every step has its own panel element, so check after each render whether it was swapped
  const seen = useRef<{ el: HTMLElement; e: Engine | null; ro: ResizeObserver } | null>(null);
  useEffect(() => {
    const el = panel.current;
    if (!el || (seen.current?.el === el && seen.current.e === engine)) return;
    seen.current?.ro.disconnect();
    const fit = () => {
      if (!el.offsetHeight) return;
      const beside = el.getBoundingClientRect().left > window.innerWidth * 0.35; // wide screens
      const head = el.parentElement?.querySelector<HTMLElement>(".ohead"); // long names wrap: start below the title
      engine?.setPad(head ? head.offsetTop + head.offsetHeight + 12 : top, beside ? 40 : Math.min(el.offsetHeight + 6, window.innerHeight * 0.7));
      el.parentElement?.style.setProperty("--panel", `${el.offsetHeight}px`);
      document.documentElement.style.setProperty("--panel-px", `${el.offsetHeight}px`);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el); ro.observe(document.documentElement);
    const head = el.parentElement?.querySelector(".ohead");
    if (head) ro.observe(head);
    seen.current = { el, e: engine, ro };
  });
  useEffect(() => () => { seen.current?.ro.disconnect(); seen.current = null; }, []);
  return { host, engine, failed };
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      {open && <div className="sheet-in"><header><h2>{title}</h2><button className="icon" aria-label="close" onClick={onClose}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button></header>{children}</div>}
    </dialog>
  );
}

export async function copyText(t: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(t); return true; } catch {}
  // older in-app browsers
  const a = document.createElement("textarea");
  a.value = t; a.style.cssText = "position:fixed;top:0;opacity:0;font-size:16px"; a.readOnly = true;
  document.body.appendChild(a); a.select(); a.setSelectionRange(0, t.length);
  let ok = false;
  try { ok = document.execCommand("copy"); } catch {}
  a.remove();
  return ok;
}

"use client";
import { useState } from "react";
import { INKS, LIMITS, PAPERS, STAMPS, newEdition, type CardData, type Post } from "@/lib/card";
import { sfx } from "@/lib/sound";
import { SignPad } from "./sign-pad";

const ICON: Record<Post["stamp"], string> = {
  star: "M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.500l6.400-.8z",
  moon: "M19.500 14.800A8.300 8.300 0 1 1 10 4a6.700 6.700 0 0 0 9.500 10.800z",
  heart: "M12 20.300C3.500 14.200 2.300 9.700 4.300 6.900c2-2.800 5.900-2.200 7.700 1 1.800-3.200 5.700-3.800 7.700-1 2 2.800.8 7.300-7.700 13.400z",
  bow: "M12 12C9 7 4 5.500 3.500 9s3 5.500 8.500 3zm0 0c3-5 8-6.500 8.500-3s-3 5.500-8.500 3zm0 0-4 7.500L10.500 18l1.500 2 1.500-2 2.500 1.500z",
};
export type Side = "front" | "back";

/** the last step: write it, sign it, dress it up */
export function PostcardDesk({ card, thumbs, patch, turn }: { card: CardData; thumbs: string[]; patch: (p: Partial<CardData>) => void; turn: (s: Side) => void }) {
  const [tab, setTab] = useState<"write" | "sign" | "style">("write");
  const { post } = card, set = (p: Partial<Post>, side: Side) => { sfx.tap(); patch({ post: { ...post, ...p } }); turn(side); };
  return (
    <>
      <div className="words small tabs" role="group" aria-label="postcard">
        {(["write", "sign", "style"] as const).map((t) => <button key={t} aria-pressed={tab === t} onClick={() => { sfx.tap(); setTab(t); turn("back"); }}>{t}</button>)}
      </div>
      {tab === "write" && <>
        <label className="note"><span className="sr">your note, up to 120 characters</span><textarea rows={3} value={card.note} placeholder="write them a little note" onChange={(e) => { patch({ note: [...e.target.value].slice(0, LIMITS.note).join("") }); turn("back"); }} /><em>{[...card.note].length} / {LIMITS.note}</em></label>
        <div className="minis"><label><span>edition</span><input value={card.edition} maxLength={LIMITS.edition} autoComplete="off" onChange={(e) => patch({ edition: e.target.value })} /></label><button className="textbtn" onClick={() => { sfx.tap(); patch({ edition: newEdition() }); }}>new number</button></div>
      </>}
      {tab === "sign" && <SignPad value={card.signature} from={card.from} onChange={(signature) => { patch({ signature }); turn("back"); }} />}
      {tab === "style" && <div className="styles">
        <div role="group" aria-label="paper"><span>paper</span>{PAPERS.map((p) => <button key={p} className={`dot paper-${p}`} aria-label={`${p} paper`} aria-pressed={post.paper === p} onClick={() => set({ paper: p }, "back")} />)}</div>
        <div role="group" aria-label="ink"><span>ink</span>{INKS.map((k) => <button key={k} className={`dot ink-${k} on-${post.paper}`} aria-label={`${k} ink`} aria-pressed={post.ink === k} onClick={() => set({ ink: k }, "back")} />)}</div>
        <div role="group" aria-label="stamp"><span>stamp</span>{STAMPS.map((k) => <button key={k} className="dot stamp" aria-label={`${k} stamp`} aria-pressed={post.stamp === k} onClick={() => set({ stamp: k }, "back")}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICON[k]} /></svg></button>)}</div>
        {thumbs.length > 1 && <div role="group" aria-label="picture"><span>picture</span>{thumbs.map((t, i) => <button key={i} className="pic" aria-label={`photo ${i + 1}`} aria-pressed={post.photo === i} onClick={() => set({ photo: i }, "front")}><img src={t} alt="" /></button>)}</div>}
        <label><span>caption</span><input value={post.line} maxLength={LIMITS.line} placeholder="wish you were here" autoComplete="off" autoCapitalize="off" enterKeyHint="done" onFocus={() => turn("front")} onChange={(e) => patch({ post: { ...post, line: e.target.value } })} /></label>
      </div>}
    </>
  );
}

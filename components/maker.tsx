"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { BACKS, DEFAULT_POST, FINISHES, LIMITS, PACK, POSITIONS, SHARE_TEXT, countOf, idolOf, newEdition, type Back, type CardData, type Finish, type Mode } from "@/lib/card";
import { FILTERS, PHOTO_H, PHOTO_W, fromUrl, openPhoto, renderPhoto, tiny, toJpeg } from "@/lib/photo";
import { loadFonts } from "@/lib/engine/print";
import { sfx } from "@/lib/sound";
import { CropPad, FRESH, type Edit } from "./crop-pad";
import { Decorator } from "./decorator";
import { Opener } from "./opener";
import { PostcardDesk, type Side } from "./postcard-desk";
import { Brand, Desk, Toggles, copyText, useStage } from "./shell";

// five steps. "crop" is a detour inside step 2, "sent" is the end.
type Step = "who" | "photo" | "crop" | "look" | "stick" | "back" | "sent";
const NUMBER: Record<Step, number> = { who: 1, photo: 2, crop: 2, look: 3, stick: 4, back: 5, sent: 5 };

const EMPTY: CardData = { mode: "pack", from: "", to: "", position: "main yapper", note: "", edition: "", finish: "rainbow", back: "star", signature: null, stickers: [], post: DEFAULT_POST };
const FINISH_LABEL: Record<Finish, string> = { glossy: "glossy", rainbow: "rainbow holo", glitter: "glitter", hearts: "hearts holo" };
const BACK_LABEL: Record<Back, string> = { star: "silver star", constellation: "constellation", moon: "moon", shooting: "shooting stars" };
type Sent = { id: string; token: string; expiresAt: number };
/** one photo: the original (this tab only), how it was cropped, and the finished picture */
type Pic = { out: HTMLCanvasElement; src: HTMLCanvasElement; edit: Edit; url: string; thumb: string };
const develop = (src: HTMLCanvasElement, edit: Edit, ready?: HTMLCanvasElement): Pic => {
  let out = ready;
  if (!out) { out = document.createElement("canvas"); out.width = PHOTO_W; out.height = PHOTO_H; renderPhoto(out, src, edit.crop, edit.filter); }
  return { out, src, edit, url: out.toDataURL("image/jpeg", 0.85), thumb: tiny(out) };
};
const NONE: (Pic | null)[] = Array(PACK).fill(null);

export function Maker() {
  const panel = useRef<HTMLElement>(null), heading = useRef<HTMLHeadingElement>(null), nameBox = useRef<HTMLInputElement>(null), fromBox = useRef<HTMLInputElement>(null);
  const { host, engine, failed } = useStage(panel, 74);
  const [step, setStep] = useState<Step>("who");
  const [card, setCard] = useState<CardData>(EMPTY);
  const [pics, setPics] = useState(NONE);
  const [slot, setSlot] = useState(0); // which of the five is being looked at
  const [source, setSource] = useState<{ src: HTMLCanvasElement; edit: Edit } | null>(null);
  const [backs, setBacks] = useState<string[]>([]);
  const [say, setSay] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<Sent | null>(null);
  const [preview, setPreview] = useState(false);
  const [origin, setOrigin] = useState("");
  const [canShare, setCanShare] = useState(false);
  const [ready, setReady] = useState(false);
  const moved = useRef(false);
  const sealed = useRef<{ card: CardData; pics: (Pic | null)[] } | null>(null); // what the current link holds
  const patch = useCallback((p: Partial<CardData>) => { setCard((c) => ({ ...c, ...p })); setErr(""); }, []);
  const count = countOf(card), pack = card.mode === "pack", mine = pics.slice(0, count), have = mine.filter(Boolean).length, idol = idolOf(card);

  // ----- first load: bring back a draft, or the swapped names after "make mine" -----
  useEffect(() => {
    setOrigin(location.origin); setCanShare(!!navigator.share);
    void loadFonts().then(() => setReady(true));
    let next = { ...EMPTY, edition: newEdition() };
    try {
      const d = JSON.parse(sessionStorage.getItem("ymb-draft-3") || "null");
      if (d?.card) {
        next = { ...next, ...d.card };
        void Promise.all(((d.pics ?? []) as (string | null)[]).map((u) => (u ? fromUrl(u).then((c) => develop(c, FRESH, c), () => null) : null)))
          .then((got) => setPics((now) => NONE.map((_, i) => now[i] ?? got[i] ?? null)));
      }
      const back = JSON.parse(sessionStorage.getItem("ymb-reply") || "null");
      if (back) { sessionStorage.removeItem("ymb-reply"); next = { ...next, to: String(back.to ?? ""), from: String(back.from ?? "") }; }
    } catch {}
    setCard(next);
    // keep next.js's own marker in the entry, otherwise pressing back reloads the page
    history.replaceState({ ...history.state, step: "who" }, "", "/");
    const pop = (e: PopStateEvent) => { moved.current = true; setErr(""); setPreview(false); const s = (e.state?.step as Step) ?? "who"; setStep(s === "sent" && !sealed.current ? "back" : s); };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  // keep the draft for this tab only, in case an in-app browser reloads the page
  useEffect(() => {
    if (!card.edition || step === "sent") return;
    const t = setTimeout(() => { try { sessionStorage.setItem("ymb-draft-3", JSON.stringify({ card, pics: pics.map((p) => p?.url ?? null) })); } catch {} }, 500);
    return () => clearTimeout(t);
  }, [card, pics, step]);

  const go = (s: Step) => { setErr(""); setSay(""); sfx.tap(); moved.current = true; history.pushState({ ...history.state, step: s }, ""); setStep(s); };
  const back = () => { sfx.tap(); history.back(); };
  useEffect(() => { if (moved.current) heading.current?.focus({ preventScroll: true }); }, [step]);

  // ----- the object follows whatever is being typed -----
  const { mode, from, to, position, note, edition, finish, back: design, signature, stickers, post } = card;
  const shown = step === "photo" || step === "crop" ? Math.min(slot, count - 1) : step === "stick" ? count - 1 : 0; // stickers go on the last one's toploader
  const face = pics[shown]?.out ?? null, postFace = pics[Math.min(post.photo, count - 1)]?.out ?? null;
  useEffect(() => {
    if (!engine || !ready) return;
    const t = setTimeout(() => void loadFonts(from + to + position + edition).then(() => engine.setCard({ ...EMPTY, mode, from, to, position, edition, finish, back: design }, face, shown)), 50);
    return () => clearTimeout(t);
  }, [engine, ready, face, shown, mode, from, to, position, edition, finish, design]);
  useEffect(() => {
    if (!engine || !ready || step !== "back") return;
    const t = setTimeout(() => void loadFonts(from + to + note + post.line + edition).then(() => engine.setPost({ ...EMPTY, mode, from, to, note, edition, signature, post }, postFace)), 50);
    return () => clearTimeout(t);
  }, [engine, ready, step, postFace, mode, from, to, note, edition, signature, post]);
  useEffect(() => { if (ready) engine?.setStickers(stickers, step === "stick"); }, [engine, ready, stickers, step]);
  useEffect(() => { // pictures of the four backs, once
    if (!engine || !ready || step !== "look" || backs.length) return;
    const t = setTimeout(() => setBacks(engine.backThumbs()), 250);
    return () => clearTimeout(t);
  }, [engine, ready, step, backs]);
  useEffect(() => {
    if (!engine) return;
    const what = step === "who" || step === "stick" ? "loader" : step === "back" ? "post" : "card";
    engine.present(what);
    engine.setMailer(step === "sent", from, to, mode === "pack");
    engine.sway = step === "who" ? 0.5 : 0.09;
    void engine.frameTo(step === "sent" ? "mailer" : what, 600);
    engine.mode = step === "sent" ? "mailer" : step === "stick" ? "edit" : "orbit"; // sealed: go on, pull the strap
    engine.onTap = step === "photo" || step === "look" || step === "back" ? () => { sfx.flip(); void engine.flip(); } : undefined;
    engine.onTear = step === "sent" ? () => sfx.tear() : undefined;
    engine.onTorn = step === "sent" ? () => setPreview(true) : undefined;
    if (step !== "sent") void engine.show(step === "back" ? "back" : "front", 750);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, step]);
  const turn = (s: Side) => { if (engine && engine.side !== s) { sfx.flip(); void engine.show(s, 700); } };

  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>, at: number) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    if (!files.length) return;
    setBusy(true); setErr("");
    let bad = "", first = -1;
    const next = [...pics];
    // start where they tapped, then fill the empty places after it
    const spots = [at, ...NONE.map((_, i) => i).filter((i) => i !== at && i < count && !pics[i])];
    for (const f of files.slice(0, count)) {
      const i = spots[0];
      if (i === undefined) break;
      try { next[i] = develop(await openPhoto(f), FRESH); spots.shift(); if (first < 0) first = i; } catch (x) { bad = (x as Error).message; }
    }
    setBusy(false);
    if (first < 0) { setErr(bad); return; }
    setPics(next); setSlot(first); sfx.stick();
    if (files.length === 1) { setSource({ src: next[first]!.src, edit: FRESH }); go("crop"); } else if (bad) setErr(`one didn't work: ${bad}`);
    else setSay("tap a photo to see it");
  };
  const fill = () => { // reuse what's there, each with a different look
    const got = mine.filter(Boolean) as Pic[], looks = FILTERS.filter((f) => f.id !== "none");
    let k = 0;
    setPics(pics.map((p, i) => { if (p || i >= count) return p; const q = got[k % got.length], f = looks[k % looks.length].id; k++; return develop(q.src, { crop: q.edit.crop, filter: f }); }));
    sfx.shine(); setErr(""); setSay("same photos, new looks");
  };
  const drop = () => { sfx.peel(); setPics(pics.map((p, i) => (i === slot ? null : p))); };

  const seal = async () => {
    if (have < count) { go("photo"); return; }
    if (sent && sealed.current?.card === card && sealed.current.pics === pics) { go("sent"); return; } // nothing changed: same link
    setBusy(true); setErr("");
    try {
      const body = new FormData();
      for (const b of await Promise.all(mine.map((p) => toJpeg(p!.out)))) body.append("photo", b, "photo.jpg");
      body.set("card", JSON.stringify(card));
      const r = await fetch("/api/cards", { method: "POST", body }), j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "that didn't go through. try again.");
      sealed.current = { card, pics }; setSent(j); go("sent"); sfx.sent();
    } catch (e) {
      setErr(e instanceof TypeError ? "no signal. check your connection and try again." : (e as Error).message);
    } finally { setBusy(false); }
  };
  const next = () => {
    if (step === "who") {
      const a = pack ? from : to, b = pack ? to : from;
      if (!a.trim()) { setErr(pack ? "add your name first." : "add their name first."); nameBox.current?.focus(); return; }
      if (!b.trim()) { setErr(pack ? "and who is it for?" : "and who is it from?"); fromBox.current?.focus(); return; }
      go("photo");
    } else if (step === "photo") {
      if (have < count) { setErr(!pack ? "add their photo first." : have ? `${count - have} more to go, or let me fill the rest.` : "add your photos first."); return; }
      go("look");
    } else if (step === "look") go("stick");
    else if (step === "stick") go("back");
    else void seal();
  };
  const setMode = (m: Mode) => { sfx.tap(); patch({ mode: m }); setSlot(0); };

  const link = sent ? `${origin}/c/${sent.id}` : "", kill = sent ? `${origin}/d/${sent.id}#${sent.token}` : "";
  const copy = async (t: string, msg: string) => { const ok = await copyText(t); sfx.tap(); setSay(ok ? msg : "press and hold the link to copy it."); };
  const share = async () => {
    try { await navigator.share({ text: SHARE_TEXT, url: link }); }
    catch (e) { if ((e as Error).name !== "AbortError") void copy(link, "link copied. paste it to them!"); }
  };
  const another = () => {
    try { sessionStorage.removeItem("ymb-draft-3"); } catch {}
    setCard({ ...EMPTY, mode, from, edition: newEdition() }); setPics(NONE); setSlot(0); setSource(null); setSent(null); sealed.current = null; go("who");
  };
  const closePreview = () => { setPreview(false); if (engine) { engine.setMailer(true, from, to, pack); engine.mode = "mailer"; } };

  const n = NUMBER[step], cur = pics[slot] ?? null;
  const title = { who: pack ? "you\u2019re the idol now." : "your friend is the idol now.", photo: pack ? "five looks. serve." : "pick their best angle.", crop: "", look: "pick your foil.", stick: "cover it in stickers.", back: "write the postcard.", sent: "all wrapped." }[step];
  const sub = {
    who: pack ? "five cards of you. the last one is gold." : "one photocard of them, with their name on it.",
    photo: pack ? "they open in this order. number five is the rare one." : "you can crop it and add a filter.", crop: "",
    look: "the shine up front, the carving on the back.",
    stick: pack ? "this toploader protects the rare one." : "tap to stick. drag to move. drag off to peel.",
    back: pack ? "it slides out after the last card." : "it slides out after the card.", sent: "",
  }[step];
  const label = step === "sent" ? "your gift, sealed in a holographic bubble mailer" : step === "back" ? "your postcard" : `your photocard${idol ? ` of ${idol}` : ""}${step === "stick" || step === "who" ? ` in a toploader with ${stickers.length} stickers` : pack && step === "photo" ? `, number ${slot + 1} of 5` : ""}`;
  const addLabel = busy ? "opening\u2026" : !have ? (pack ? "choose 5 photos" : "choose a photo") : have < count ? `add ${count - have} more` : "change this one";
  const addAt = have < count ? mine.findIndex((p) => !p) : slot;
  const input = (at: number, many: boolean) => <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/*" multiple={many} onChange={(e) => pickPhoto(e, at)} disabled={busy} />;

  return (<>
    <main className={`app maker at-${step}`} inert={preview}>
      <Desk />
      <div ref={host} className="stage" role="img" aria-label={label} style={{ visibility: step === "crop" ? "hidden" : "visible" }} />
      <header className="bar"><Brand /><Toggles /></header>

      {step === "crop" && source ? <CropPad source={source.src} start={source.edit} panel={panel} heading={heading} onBack={back}
        onDone={(c, edit) => { setPics(pics.map((p, i) => (i === slot ? develop(source.src, edit, c) : p))); back(); }} /> : step !== "sent" ? (
        <section className={`panel ${step === "stick" ? "sticking" : ""}`} ref={panel} aria-label="make a gift">
          <div className="ptop"><div className="bars" aria-hidden="true">{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= n ? "on" : ""} />)}</div><span>{n} of 5</span></div>
          <h1 ref={heading} tabIndex={-1}>{title}</h1>
          <p className="sub">{sub}</p>
          <div className="pbody" key={step}>
            {step === "who" && <>
              <div className="modes" role="group" aria-label="what to make">
                <button aria-pressed={pack} onClick={() => setMode("pack")}>a pack of me</button>
                <button aria-pressed={!pack} onClick={() => setMode("single")}>a card of them</button>
              </div>
              <label className="namebox"><span>{pack ? "i\u2019m" : "for"}</span><input ref={nameBox} value={pack ? from : to} maxLength={LIMITS.from} placeholder={pack ? "your name" : "their name"} aria-label={pack ? "your stage name" : "their stage name"} autoComplete="off" autoCapitalize="off" enterKeyHint="next"
                onKeyDown={(e) => { if (e.key === "Enter") fromBox.current?.focus(); }} onChange={(e) => patch(pack ? { from: e.target.value } : { to: e.target.value })} /></label>
              <div className="minis">
                <label><span>{pack ? "for" : "from"}</span><input ref={fromBox} value={pack ? to : from} maxLength={LIMITS.from} placeholder={pack ? "a friend" : "you"} autoComplete="off" autoCapitalize="off" enterKeyHint="done" onChange={(e) => patch(pack ? { to: e.target.value } : { from: e.target.value })} /></label>
                <label><span>position</span><input value={position} maxLength={LIMITS.position} placeholder="visual" autoComplete="off" autoCapitalize="off" enterKeyHint="done" onChange={(e) => patch({ position: e.target.value })} /></label>
              </div>
              <div className="words" role="group" aria-label="position ideas">{POSITIONS.map((p) => <button key={p} aria-pressed={position === p} onClick={() => { sfx.tap(); patch({ position: p }); }}>{p}</button>)}</div>
            </>}
            {step === "photo" && <>
              {pack && <div className="slots" role="group" aria-label="your five photos">{mine.map((p, i) => p
                ? <button key={i} className={i === PACK - 1 ? "rare" : ""} aria-label={`photo ${i + 1}${i === PACK - 1 ? ", the gold one" : ""}`} aria-pressed={slot === i} onClick={() => { sfx.tap(); setSlot(i); void engine?.show("front", 500); if (i === PACK - 1) void engine?.sweep(); }}><img src={p.thumb} alt="" /><em>{i === PACK - 1 ? "rare" : i + 1}</em></button>
                : <label key={i} className={i === PACK - 1 ? "rare" : ""}><b aria-hidden="true">+</b><em>{i === PACK - 1 ? "rare" : i + 1}</em><span className="sr">add photo {i + 1}</span>{input(i, true)}</label>)}</div>}
              <div className="own">
                <label><span>{addLabel}</span>{input(Math.max(0, addAt), pack && have < count)}</label>
                {cur ? <button onClick={() => { setSource({ src: cur.src, edit: cur.edit }); go("crop"); }}>crop &amp; filter</button> : !have && <label><span>take one</span><input type="file" accept="image/*" capture={pack ? "user" : "environment"} onChange={(e) => pickPhoto(e, 0)} disabled={busy} /></label>}
              </div>
              {pack && have > 0 && <div className="after">{have < count && <button className="textbtn" onClick={fill}>fill the rest for me</button>}{cur && <button className="textbtn faint" onClick={drop}>remove this one</button>}</div>}
              <p className="fine">only use photos {pack ? "you" : "your friend"} would be happy with. location is removed, and {pack ? "they\u2019re" : "it\u2019s"} deleted after 30 days.</p>
            </>}
            {step === "look" && <>
              <div className="foils" role="group" aria-label="finish">{FINISHES.map((f) => <button key={f} className={f} aria-label={FINISH_LABEL[f]} aria-pressed={finish === f} onClick={() => { patch({ finish: f }); sfx.shine(); void engine?.show("front", 500); void engine?.sweep(); }} />)}</div>
              <p className="foilname" aria-hidden="true">{FINISH_LABEL[finish]}</p>
              <div className="backs" role="group" aria-label="back of the cards">{BACKS.map((b, i) => <button key={b} aria-label={BACK_LABEL[b]} aria-pressed={design === b} onClick={() => { patch({ back: b }); sfx.shine(); turn("back"); }}>{backs[i] ? <img src={backs[i]} alt="" /> : <i />}</button>)}</div>
              <p className="foilname" aria-hidden="true">{BACK_LABEL[design]}</p>
            </>}
            {step === "stick" && engine && <Decorator engine={engine} stickers={stickers} name={idol} onChange={(stickers) => patch({ stickers })} say={setSay} />}
            {step === "back" && <PostcardDesk card={card} thumbs={mine.map((p) => p?.thumb ?? "")} patch={patch} turn={turn} />}
          </div>
          <p className="err" role="alert">{failed ? "this browser can't draw 3d. open the site in safari or chrome." : err}</p>
          <div className="pfoot">{n > 1 && <button className="backbtn" onClick={back}>back</button>}<button className="btn" onClick={next} disabled={busy}>{step === "back" ? (busy ? "sealing it up\u2026" : pack ? "seal the pack" : "seal the card") : "next"}</button></div>
        </section>
      ) : (
        <section className="panel wrapped" ref={panel}>
          <h1 ref={heading} tabIndex={-1} className="sr">{title}</h1>
          <button className="hint" onClick={() => { sfx.tear(); setPreview(true); }}>pull the strap to try it first</button>
          {canShare && <button className="btn" onClick={share}>send to {to}</button>}
          <button className={`btn ${canShare ? "quiet" : ""}`} onClick={() => copy(link, "link copied. paste it to them!")}>copy link</button>
          <input className="link" readOnly value={link} aria-label="card link" onFocus={(e) => e.target.select()} />
          <div className="after"><button className="textbtn" onClick={another}>make another</button>
            <details><summary>delete it</summary><div className="kill"><p>this private link erases the gift for good. it&rsquo;s only shown here, so keep it for yourself.</p>
              <input className="link" readOnly value={kill} aria-label="private delete link" onFocus={(e) => e.target.select()} /><button className="textbtn" onClick={() => copy(kill, "delete link copied. keep it safe.")}>copy delete link</button></div></details></div>
        </section>
      )}
      <p className={`toast ${say ? "up" : ""}`} role="status" key={say} onAnimationEnd={() => setSay("")}>{say}</p>
    </main>
    {preview && <Opener local={{ card, photos: mine.map((p) => p!.out) }} onClose={closePreview} />}
  </>);
}

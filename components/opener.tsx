"use client";
import { useEffect, useRef, useState } from "react";
import { countOf, idolOf, isRare, type CardData } from "@/lib/card";
import { fromUrl, tiny } from "@/lib/photo";
import { H, PH, PW, W, canvas, drawFront, drawPostBack, loadFonts } from "@/lib/engine/print";
import { exportStill } from "@/lib/export";
import { inApp } from "@/lib/prefs";
import { sfx } from "@/lib/sound";
import { Brand, Desk, Sheet, Toggles, useStage } from "./shell";

// sealed -> opening -> (facedown -> front) for every card -> out (last one, without its toploader) -> post -> read
type Phase = "loading" | "gone" | "sealed" | "opening" | "facedown" | "front" | "moving" | "out" | "post" | "read";
type Gift = { card: CardData; photos: HTMLCanvasElement[] };
type Pic = { src: string; name: string };

/** local = the maker trying out their own gift before sending it */
export function Opener({ id, local, onClose }: { id?: string; local?: Gift; onClose?: () => void }) {
  const panel = useRef<HTMLElement>(null), heading = useRef<HTMLHeadingElement>(null);
  const { host, engine, failed } = useStage(panel, 176);
  const [gift, setGift] = useState<Gift | null>(local ?? null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [i, setI] = useState(0); // which card is on the table
  const [side, setSide] = useState<"front" | "back">("back");
  const [again, setAgain] = useState<number | null>(null); // looking back at a card after the end
  const [tilt, setTilt] = useState<"ask" | "on" | "no">("ask");
  const [say, setSay] = useState("");
  const [hush, setHush] = useState(""); // spoken by screen readers only, never drawn over the card
  const [offline, setOffline] = useState(false);
  const [save, setSave] = useState<Pic[] | null>(null);
  const [saving, setSaving] = useState(0);
  const [report, setReport] = useState<"closed" | "open" | "done" | "error">("closed");
  const [plain, setPlain] = useState<string[] | null>(null);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const busy = useRef(false), started = useRef(false), wish = useRef<number | null>(null);
  const card = gift?.card ?? null, photos = gift?.photos ?? [];
  const count = card ? countOf(card) : 1, last = i === count - 1, rare = !!card && isRare(card, i), idol = card ? idolOf(card) : "", pack = count > 1;

  const load = async () => {
    setOffline(false);
    try {
      const r = await fetch(`/api/cards/${id}`, { cache: "no-store" });
      if (r.status === 404) { setPhase("gone"); return; }
      if (!r.ok) throw new Error();
      const { card } = (await r.json()) as { card: CardData };
      const [p] = await Promise.all([
        Promise.all(Array.from({ length: countOf(card) }, (_, n) => fromUrl(`/api/cards/${id}/photo?n=${n}`))),
        loadFonts(card.from + card.to + card.position + card.note + card.edition + card.post.line),
      ]);
      setGift({ card, photos: p });
    } catch { setOffline(true); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (id) void load(); }, [id]);

  useEffect(() => {
    if (!card) return;
    if (failed) { // no 3d here: still show them everything
      const out = photos.map((p, n) => { const [c] = canvas(W, H); drawFront(c, p, card, n, true); return c.toDataURL("image/jpeg", 0.88); });
      const [b] = canvas(PW, PH); drawPostBack(b, card);
      setPlain([...out, b.toDataURL("image/jpeg", 0.9)]);
      return;
    }
    if (!engine || started.current) return;
    started.current = true;
    setThumbs(photos.map((p) => tiny(p)));
    engine.setStickers(card.stickers, false); engine.setPost(card, photos[card.post.photo] ?? photos[0]);
    seal();
    if (local) { engine.setTear(0.55); void open(); } // they already pulled it once, in the maker
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, failed, gift]);
  useEffect(() => { started.current = false; }, [engine]);

  /** put card n on the table. the last one always comes in its toploader. */
  const place = (n: number) => {
    engine!.setCard(card!, photos[n], n); engine!.present(n === count - 1 ? "loader" : "card"); engine!.setPile(Math.max(0, count - 2 - n)); setI(n);
  };
  const seal = () => {
    if (!engine || !card) return;
    place(0); engine.setMailer(true, card.from, card.to, pack); void engine.frameTo("mailer", 0);
    engine.mode = "mailer"; busy.current = false;
    setSide("back"); setAgain(null); setPhase("sealed");
  };
  /** run one move at a time, ignoring touches until it's over */
  const act = async (f: () => Promise<unknown>) => {
    if (!engine || !card || busy.current) return;
    busy.current = true;
    try { await f(); } finally { busy.current = false; const w = wish.current; wish.current = null; if (w !== null) setTimeout(() => latest.current(w), 0); }
  };

  const open = () => act(async () => {
    engine!.mode = "still"; sfx.tear(); setPhase("opening");
    setTimeout(sfx.slide, engine!.reduced ? 0 : 900);
    await engine!.openMailer();
    engine!.mode = "orbit"; setPhase("facedown"); setHush(pack ? "five photocards, face down." : "a photocard, face down.");
  });
  const flip = () => act(async () => {
    sfx.flip();
    const first = phase === "facedown", to = engine!.side === "front" ? "back" : "front";
    if (first) {
      setTimeout(() => { sfx.shine(); if (rare) sfx.sent(); engine!.burst(); void engine!.sweep(); }, engine!.reduced ? 0 : 430);
      setPhase("front");
    }
    setSide(to);
    await engine!.flip();
    if (phase === "post") setPhase("read");
    else setHush(to === "front" ? `front: ${idol}, ${card!.position}${rare ? ". this is the rare gold one" : ""}.` : "back of the card.");
  });
  const next = (dir = 1) => {
    if (phase !== "front" && phase !== "out") return;
    if (busy.current) { wish.current = dir; return; } // tapped mid-flip: do it as soon as the card lands
    void onward(dir);
  };
  const latest = useRef(next); latest.current = next;
  const onward = (dir: number) => act(async () => {
    sfx.slide(); setPhase("moving");
    if (!last) {
      await engine!.toss(dir);
      place(i + 1); void engine!.show("back"); setSide("back");
      if (i + 1 === count - 1) { void engine!.frameTo("loader", 700); sfx.shine(); await engine!.arrive(true); } else await engine!.arrive();
      setPhase("facedown"); setHush(i + 1 === count - 1 ? "the last card, and it's gold. face down." : `card ${i + 2} of ${count}, face down.`);
    } else if (phase === "front") {
      if (engine!.side === "back") { setSide("front"); await engine!.show("front", 500); }
      await engine!.slideOut();
      setPhase("out"); setHush("the card is out of its toploader.");
    } else {
      await engine!.toss(dir);
      engine!.present("post"); void engine!.show("front"); void engine!.frameTo("post", 700); setSide("front");
      await engine!.arrive(true);
      setPhase("post"); setHush("a postcard. flip it to read the note.");
    }
  });
  const look = (n: number | null) => act(async () => { // after the end: bring any card back, or the postcard
    sfx.flip(); setAgain(n); setSide(n === null ? "back" : "front");
    if (n === null) engine!.present("post"); else { place(n); engine!.setPile(0); }
    void engine!.frameTo(n === null ? "post" : n === count - 1 ? "loader" : "card", 400);
    await engine!.show(n === null ? "back" : "front"); if (n !== null) void engine!.sweep(900);
  });
  useEffect(() => {
    if (!engine) return;
    let heard = 0;
    engine.onTear = (p) => { if (p - heard > 0.045) { heard = p; sfx.tear(); } };
    engine.onTorn = () => void open();
    const flips = phase === "facedown" || phase === "front" || phase === "out" || phase === "post" || phase === "read";
    engine.onTap = flips ? () => void flip() : undefined;
    engine.onSwipeUp = phase === "front" || phase === "out" ? () => void next() : undefined;
    engine.onFlick = (phase === "front" && !last) || phase === "out" ? (d) => void next(d) : undefined;
  });
  useEffect(() => { if (phase === "facedown" || phase === "out" || phase === "post" || phase === "read") heading.current?.focus({ preventScroll: true }); }, [phase, i]);

  const askTilt = async () => {
    const ok = await engine!.enableTilt();
    setTilt(ok ? "on" : "no"); setSay(ok ? "tilt your phone to move the shine." : "no tilt here, but you can drag the card.");
  };
  const picture = () => act(async () => {
    const out: Pic[] = [];
    try {
      for (let n = 0; n < count; n++) {
        setSaving(n + 1); await new Promise((r) => setTimeout(r, 40));
        engine!.setCard(card!, photos[n], n);
        out.push({ src: exportStill(engine!, "front", n === count - 1), name: pack ? (isRare(card!, n) ? "rare" : `card-${n + 1}`) : "front" });
        if (n === 0) { engine!.setCard(card!, photos[0], 0); out.push({ src: exportStill(engine!, "back"), name: "back" }); }
      }
      out.push({ src: exportStill(engine!, "post"), name: "postcard" });
      setSave(out);
    } catch { setSay("that didn't work. try a screenshot!"); }
    engine!.setCard(card!, photos[again ?? count - 1], again ?? count - 1);
    setSaving(0);
  });
  const makeMine = () => {
    try { sessionStorage.setItem("ymb-reply", JSON.stringify({ to: card?.from, from: card?.to })); sessionStorage.removeItem("ymb-draft-3"); } catch {}
    location.href = "/";
  };
  const sendReport = async (reason: string) => {
    const r = await fetch(`/api/cards/${id}/report`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reason }) }).catch(() => null);
    setReport(r && (r.ok || r.status === 404) ? "done" : "error");
  };

  if (phase === "gone") return (
    <main className="app"><Desk /><header className="bar"><Brand /></header>
      <section className="mid"><h1>this card has left the building.</h1><p>it was deleted, or its 30 days are up. photocards are like that sometimes.</p><a className="btn" href="/">make a new one</a></section></main>
  );

  const arrived = pack ? "five photocards" : "a photocard", at = again ?? i;
  const label = !card ? "" : phase === "sealed" || phase === "opening" ? `a holographic bubble mailer, addressed to ${card.to}, from ${card.from}`
    : phase === "post" || (phase === "read" && again === null) ? `a postcard from ${card.from}, ${side === "front" ? "picture" : "message"} side`
    : side === "front" ? `photocard of ${idol}, ${card.position}${isRare(card, at) ? ", the rare gold one" : ""}` : "back of the photocard";
  const [title, sub] = !card ? [offline ? "the mail got stuck." : "you\u2019ve got mail\u2026", offline ? "we couldn\u2019t load your card." : ""]
    : phase === "sealed" || phase === "opening" ? [`${card.from} sent you ${arrived}.`, "pull the pink strap"]
    : phase === "moving" && last ? ["one more thing\u2026", ""]
    : phase === "facedown" || phase === "moving" ? (rare ? ["wait. it\u2019s gold.", "the rare one"] : pack ? [`card ${i + 1} of ${count}.`, "ready?"] : ["it\u2019s face down.", "ready?"])
    : phase === "front" ? [rare ? "you pulled the rare one!" : `it\u2019s ${idol}!`, card.position]
    : phase === "out" ? [rare ? "hold it to the light." : `it\u2019s ${idol}!`, "and there\u2019s one more thing\u2026"]
    : phase === "post" ? ["a postcard, too.", "the note is on the other side"]
    : again !== null ? [isRare(card, again) ? "the rare one." : pack ? `card ${again + 1} of ${count}.` : `it\u2019s ${idol}!`, card.position]
    : ["you\u2019re my bias.", `love, ${card.from}`];

  return (
    <main className={`app friend at-${phase} ${rare && again === null && !["sealed", "opening", "post", "read"].includes(phase) ? "golden" : ""} ${local ? "over" : ""}`}>
      <Desk />
      <div ref={host} className="stage" role="img" aria-label={label} style={{ visibility: phase === "loading" || saving ? "hidden" : "visible" }} />
      <header className="bar"><Brand /><Toggles /></header>
      {!plain && <div className="ohead"><h1 ref={heading} tabIndex={-1} key={title}>{title}</h1><p>{sub}</p></div>}

      {plain && card ? (
        <section className="mid plain">
          <h1>{card.from} sent you {arrived}.</h1>
          <div className={`plain-cards ${pack ? "many" : ""}`}>{plain.map((p, n) => <img key={n} src={p} alt={n < count ? `photocard of ${idol}, ${card.position}` : `a postcard. note: ${card.note}`} />)}</div>
          <button className="btn" onClick={local ? onClose : makeMine}>{local ? "back to sending" : "make mine"}</button>
        </section>
      ) : (
        <section className="ofoot" ref={panel}>
          {phase === "loading" && offline && <button className="btn" onClick={load}>try again</button>}
          {phase === "sealed" && <button className="hint" onClick={open}>or tap here to open it</button>}
          {phase === "facedown" && <button className="hint" onClick={flip}>tap to flip</button>}
          {phase === "front" && <><button className="hint" onClick={() => next()}>{last ? "swipe up to slide it out" : "flick it away for the next one"}</button>
            {tilt === "ask" && <button className="textbtn" onClick={askTilt}>tilt to shine</button>}</>}
          {phase === "out" && <button className="hint" onClick={() => next()}>swipe up for the postcard</button>}
          {phase === "post" && <button className="hint" onClick={flip}>tap to read it</button>}
          {phase === "read" && card && (saving ? <p className="hint" role="status">printing {saving} of {count}&hellip;</p> : <>
            <div className="again" role="group" aria-label="look again">
              {thumbs.map((t, n) => <button key={n} className={isRare(card, n) ? "rare" : ""} aria-pressed={again === n} aria-label={isRare(card, n) ? "the rare card" : `card ${n + 1}`} onClick={() => look(n)}><img src={t} alt="" /></button>)}
              <button className={`mini-post paper-${card.post.paper}`} aria-pressed={again === null} aria-label="the postcard" onClick={() => look(null)}><i /></button>
            </div>
            <button className="btn" onClick={local ? onClose : makeMine}>{local ? "back to sending" : "make mine"}</button>
            <div className="after"><button className="textbtn" onClick={picture}>save {pack ? "images" : "image"}</button><button className="textbtn" onClick={() => { sfx.tap(); seal(); }}>open again</button>{!local && <button className="textbtn faint" onClick={() => setReport("open")}>report</button>}</div>
          </>)}
          {phase === "read" && card && <p className="sr">{card.note ? `the note says: ${card.note}. ` : "there's no note. "}{card.signature ? "it's signed. " : ""}love, {card.from}. edition {card.edition}.</p>}
          {local && phase !== "read" && phase !== "loading" && <button className="textbtn faint" onClick={onClose}>back to sending</button>}
          {!local && (phase === "sealed" || phase === "facedown" || phase === "front") && <button className="textbtn faint" onClick={() => setReport("open")}>report</button>}
        </section>
      )}

      <Sheet open={!!save} onClose={() => setSave(null)} title="keep them forever">
        {save && <SaveBody pics={save} name={idol || "card"} />}
      </Sheet>
      <Sheet open={report !== "closed"} onClose={() => { if (report === "done") location.reload(); else setReport("closed"); }} title="report this card">
        {report === "done" ? <><p className="body">thank you. the card is hidden from everyone now, and it will be deleted.</p><button className="btn" onClick={() => location.reload()}>okay</button></> : <>
          <p className="body">this hides the card straight away, for everyone with the link.</p>
          {report === "error" && <p className="err" role="alert">that didn&rsquo;t send. try again in a minute.</p>}
          {["i don't want this photo used", "it's mean or harmful", "something else"].map((r) => <button key={r} className="btn quiet" onClick={() => sendReport(r)}>{r}</button>)}
        </>}
      </Sheet>
      <p className="sr" role="status">{hush}</p>
      <p className={`toast ${say ? "up" : ""}`} role="status" key={say} onAnimationEnd={() => setSay("")}>{say}</p>
    </main>
  );
}

function SaveBody({ pics, name }: { pics: Pic[]; name: string }) {
  const [files, setFiles] = useState<File[]>([]);
  const [app, setApp] = useState(false);
  useEffect(() => {
    setApp(inApp());
    const f = pics.map((p) => {
      const bin = atob(p.src.split(",")[1]), a = new Uint8Array(bin.length);
      for (let k = 0; k < bin.length; k++) a[k] = bin.charCodeAt(k);
      return new File([a], `youre-my-bias-${p.name}.png`, { type: "image/png" });
    });
    try { if (navigator.canShare?.({ files: f })) setFiles(f); } catch {}
  }, [pics]);
  return (
    <>
      <p className="body"><strong>press and hold</strong> a picture to save it{app ? "." : ", or use the buttons."}</p>
      <div className="pics">
        {pics.map((p) => <figure key={p.name}><img src={p.src} alt={`${name}, ${p.name.replace("-", " ")}`} />
          {!app && <a className="btn quiet small" href={p.src} download={`youre-my-bias-${p.name}.png`}>save {p.name.replace("-", " ")}</a>}</figure>)}
      </div>
      {files.length > 0 && <button className="btn" onClick={() => navigator.share({ files }).catch(() => {})}>save or share them all</button>}
    </>
  );
}

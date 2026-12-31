"use client";
import { useEffect, useState } from "react";
import { Brand, Desk } from "./shell";

export function Deleter({ id }: { id: string }) {
  const [state, setState] = useState<"ask" | "busy" | "done" | "bad">("ask");
  const [msg, setMsg] = useState("");
  const [token, setToken] = useState("");
  useEffect(() => {
    // the secret sits after the # so it never reaches server logs
    setToken(location.hash.slice(1));
    if (location.hash.length < 10) { setState("bad"); setMsg("this delete link is missing its second half. copy the whole thing and try again."); }
  }, []);
  const go = async () => {
    setState("busy");
    const r = await fetch(`/api/cards/${id}`, { method: "DELETE", headers: { "x-delete-token": token } }).catch(() => null);
    if (r?.ok) { setState("done"); return; }
    setState("bad"); setMsg((await r?.json().catch(() => null))?.error ?? "no signal. check your connection and try again.");
  };
  return (
    <main className="app"><Desk />
      <header className="bar"><Brand /></header>
      <section className="mid">
        {state === "done" ? <><h1>it&rsquo;s gone.</h1><p  role="status">the photo, the note, all of it. the link won&rsquo;t open for anyone.</p><a className="btn" href="/">make another</a></>
          : state === "bad" ? <><h1>hmm.</h1><p  role="alert">{msg}</p><a className="btn quiet" href="/">go home</a></>
          : <><h1>delete this photocard?</h1><p >the photo and the note are erased for good. there&rsquo;s no undo.</p><button className="btn" onClick={go} disabled={state === "busy"}>{state === "busy" ? "deleting…" : "delete it"}</button><a className="textbtn" href="/">keep it</a></>}
      </section>
    </main>
  );
}

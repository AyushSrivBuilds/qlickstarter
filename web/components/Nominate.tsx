"use client";
import { useState } from "react";
import { api } from "@/lib/api";

/** Nominate a CXO conversation guest or a startup. Nominees are asked for consent before anything is published. */
export default function Nominate() {
  const [f, setF] = useState({ kind: "cxo_podcast", nominee_name: "", nominee_org: "", nominee_contact: "", reason: "" });
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  return (
    <form id="nominate" className="panel" onSubmit={async e => { e.preventDefault(); setErr(""); try { setMsg((await api("/nominations", { method: "POST", body: { ...f, nominee_contact: f.nominee_contact || null } })).message); } catch (x: any) { setErr(x.message); } }}>
      <h3>Nominate a CXO Conversations guest or a startup</h3>
      {msg ? <div className="ok">{msg}</div> : <>
        <label htmlFor="nk">Nomination</label><select id="nk" value={f.kind} onChange={set("kind")}><option value="cxo_podcast">CXO Conversations guest</option><option value="startup">Startup showcase</option></select>
        <label htmlFor="nn">Name</label><input id="nn" required minLength={2} value={f.nominee_name} onChange={set("nominee_name")} />
        <label htmlFor="no">Organisation and role</label><input id="no" required minLength={2} value={f.nominee_org} onChange={set("nominee_org")} />
        <label htmlFor="nc">Their work email, if you have it (only administrators see it)</label><input id="nc" type="email" value={f.nominee_contact} onChange={set("nominee_contact")} />
        <label htmlFor="nr">Why this nomination</label><textarea id="nr" required minLength={20} value={f.reason} onChange={set("reason")} />
        <button style={{ marginTop: 12 }}>Send nomination</button>{err && <div className="err">{err}</div>}</>}
    </form>
  );
}


"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

const TL: [string, string][] = [["2 May 1963", "IIFT established"], ["2002", "Deemed-university status"], ["12 Sep 2025", "58th Convocation: 709 graduates, New Delhi"],
  ["Planned", "Diamond Jubilee curtain raiser alongside the 59th Convocation (date to be confirmed)"], ["Through 2027", "Class of 2026 welcome, AI Campus bootcamps, CXO Conversations and an industry thank-you"], ["2027", "60th Convocation: Diamond Jubilee celebration (to be confirmed)"]];

export default function Jubilee() {
  const [c, setC] = useState<any>(null);
  const [f, setF] = useState({ name: "", email: "", source: "convocation-qr", consent: false });
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  useEffect(() => {
    const src = new URLSearchParams(window.location.search).get("src");
    if (src) setF(x => ({ ...x, source: src.slice(0, 60) }));
    api("/campaigns/diamond-jubilee").then(setC).catch(() => {});
  }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    try { setMsg((await api("/campaigns/diamond-jubilee/signups", { method: "POST", body: f })).message); } catch (x: any) { setErr(x.message); }
  };
  return (<>
    <section className="jub"><div className="wrap band">
      <div><p className="eyebrow"><span className="jubtag">◆ Diamond Jubilee campaign</span></p>
        <h1>Toward the 60th Convocation: graduates who took India to the world</h1>
        <p>{c?.story || "Welcome the Class of 2026, thank industry partners and co-create the alumni and industry ecosystem."}</p>
        <p style={{ fontSize: 14 }}>QlickStarter supports the alumni and industry community's plans; dates and details are published once confirmed with the institute.</p></div>
      <div id="signup" className="panel" style={{ color: "var(--ink)" }}>
        {msg ? <div className="ok">{msg}</div> : (
          <form onSubmit={submit}>
            <h3>Get Jubilee updates</h3>
            <label htmlFor="n">Name</label><input id="n" required minLength={2} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
            <label htmlFor="em">Email</label><input id="em" type="email" required value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
            <label className="check"><input type="checkbox" required checked={f.consent} onChange={e => setF({ ...f, consent: e.target.checked })} /> Send me campaign updates. I can unsubscribe any time.</label>
            <button style={{ marginTop: 12 }}>Sign up</button>{err && <div className="err">{err}</div>}
          </form>)}
      </div>
    </div></section>
    <section className="wrap band" style={{ maxWidth: 820 }}>
      <h2 style={{ marginBottom: 18 }}>The road to the 60th</h2>
      <div className="tl">{TL.map(([d, t]) => <div key={d}><b>{d}</b><span>{t}</span></div>)}</div>
      {c?.events?.length > 0 && <><h2 style={{ margin: "32px 0 12px" }}>Campaign events</h2><div className="rows">{c.events.map((e: any) => (
        <div key={e.id} className="ev"><div className="d">{new Date(e.starts_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}<small>{e.kind}</small></div><div><h3>{e.title}</h3><div className="meta">{e.format} {e.location}</div></div><div><a className="btn" href="/events/">Details</a></div></div>))}</div></>}
      {c?.updates?.length > 0 && <><h2 style={{ margin: "32px 0 12px" }}>Updates</h2><div className="rows">{c.updates.slice().reverse().map((u: any) => <div key={u.at} className="panel">{u.text}</div>)}</div></>}
    </section>
  </>);
}

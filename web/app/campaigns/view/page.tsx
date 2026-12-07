"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, fmtDate } from "@/lib/api";

/** Public page for any live campaign an admin creates: story, sign-up with attribution, linked events, updates. */
function Campaign() {
  const sp = useSearchParams();
  const slug = sp.get("slug") || "";
  const [c, setC] = useState<any>(null); const [nf, setNf] = useState(false);
  const [f, setF] = useState({ name: "", email: "", source: (sp.get("src") || "direct").slice(0, 60), consent: false });
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  useEffect(() => { if (slug) api(`/campaigns/${slug}`).then(setC).catch(() => setNf(true)); }, [slug]);
  if (nf) return <section className="wrap band"><div className="lock">This campaign isn't open.</div></section>;
  if (!c) return <section className="wrap band"><p className="meta">Loading…</p></section>;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    try { setMsg((await api(`/campaigns/${slug}/signups`, { method: "POST", body: f })).message); } catch (x: any) { setErr(x.message); }
  };
  return (<>
    <section className="hero"><div className="wrap band hg">
      <div><p className="k">Campaign</p><h1>{c.title}</h1><p>{c.story}</p><p style={{ fontSize: 14 }}>{c.signups} sign-ups so far.</p></div>
      <div className="panel" style={{ color: "var(--ink)" }}>
        {msg ? <div className="ok">{msg}</div> : c.status !== "live" ? <p>Sign-ups for this campaign are closed.</p> : (
          <form onSubmit={submit}>
            <h3>{c.cta || "Get updates"}</h3>
            <label htmlFor="n">Name</label><input id="n" required minLength={2} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
            <label htmlFor="em">Email</label><input id="em" type="email" required value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
            <label className="check"><input type="checkbox" required checked={f.consent} onChange={e => setF({ ...f, consent: e.target.checked })} /> Send me campaign updates. I can unsubscribe any time.</label>
            <button style={{ marginTop: 12 }}>Sign up</button>{err && <div className="err">{err}</div>}
          </form>)}
      </div>
    </div></section>
    <section className="wrap band" style={{ maxWidth: 820 }}>
      {c.events?.length > 0 && <><h2 style={{ marginBottom: 12 }}>Campaign events</h2><div className="rows">{c.events.map((e: any) => (
        <div key={e.id} className="ev"><div className="d">{fmtDate(e.starts_at)}<small>{e.kind}</small></div><div><h3>{e.title}</h3><div className="meta">{e.format} {e.location}</div></div><div><a className="btn" href="/events/">Register</a></div></div>))}</div></>}
      {c.updates?.length > 0 && <><h2 style={{ margin: "32px 0 12px" }}>Updates</h2><div className="rows">{c.updates.slice().reverse().map((u: any) => <div key={u.at} className="panel">{u.text}</div>)}</div></>}
    </section>
  </>);
}
export default function Page() { return <Suspense><Campaign /></Suspense>; }

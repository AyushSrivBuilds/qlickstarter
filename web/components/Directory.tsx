"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

const ini = (n: string) => n.split(" ").map(w => w[0]).slice(0, 2).join("");

/** The member directory. Sub-pages preset a role; hidden profiles and private fields are filtered by the API. */
export default function Directory({ affiliation = "", mentors = false, q = "" }: { affiliation?: string; mentors?: boolean; q?: string }) {
  const [f, setF] = useState({ q, affiliation, geography: "", industry: "", batch: "", mentors });
  const [res, setRes] = useState<any>(null);
  const [msg, setMsg] = useState<Record<number, string>>({});
  useEffect(() => {
    const p = new URLSearchParams(Object.entries(f).filter(([, v]) => v).map(([k, v]) => [k, String(v)]));
    api(`/members?${p}`).then(setRes).catch(() => setRes({ items: [], total: 0, error: true }));
  }, [f]);
  const intro = async (id: number) => {
    try { await api(`/members/${id}/introductions`, { method: "POST", body: { message: "Hello, I found you on QlickStarter and would like to connect." } }); setMsg({ ...msg, [id]: "Introduction requested" }); }
    catch (e: any) { setMsg({ ...msg, [id]: e.message }); }
  };
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  return (<>
    <div className="tools">
      <input className="q" value={f.q} onChange={set("q")} placeholder="Name, organisation or skill" aria-label="Search people" />
      {!affiliation && <select value={f.affiliation} onChange={set("affiliation")} aria-label="Role"><option value="">Any role</option>{["Alumni", "Student", "Faculty", "Founder", "Investor", "Industry"].map(x => <option key={x}>{x}</option>)}</select>}
      <input value={f.geography} onChange={set("geography")} placeholder="City or country" aria-label="Geography" />
      <input value={f.industry} onChange={set("industry")} placeholder="Industry" aria-label="Industry" />
      <input value={f.batch} onChange={set("batch")} placeholder="Batch" aria-label="Batch" />
      {!mentors && <label className="check" style={{ margin: 0, alignSelf: "center", flex: "0 1 auto" }}><input type="checkbox" checked={f.mentors} onChange={set("mentors")} /> Mentors only</label>}
    </div>
    {!res ? <p className="meta">Loading…</p> : res.error ? <div className="err">The directory couldn't load. Please try again.</div> : <>
      <p className="meta">{res.total} member{res.total === 1 ? "" : "s"}</p>
      <div className="grid">{res.items.map((p: any) => (
        <article key={p.id} className="card">
          <div className="who"><div className="av" aria-hidden="true">{ini(p.name)}</div><div><h3>{p.name}</h3><div className="meta">{[p.batch, p.geography].filter(Boolean).join(" · ")}</div></div></div>
          <p>{[p.headline, p.organisation].filter(Boolean).join(", ")}</p>{p.connected && <span className="chip">Connected</span>}
          <div>{p.open_to_mentoring && <span className="chip g">Open to mentoring</span>}{(p.skills || []).map((s: string) => <span key={s} className="chip">{s}</span>)}</div>
          <div className="act">{msg[p.id] ? <span className="chip n">{msg[p.id]}</span> : <button className="small ghost" onClick={() => intro(p.id)}>Request introduction</button>}</div>
        </article>))}</div>
      {!res.items.length && <div className="empty">No members match these filters yet.</div>}
    </>}
  </>);
}

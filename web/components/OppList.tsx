"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import OppCard from "./OppCard";

const STAGES = ["concept", "planning", "pre-seed", "seed", "growth", "active"];

/** Filterable listing over the one Opportunity store, so Discover and Innovate never keep competing databases. */
export default function OppList({ types, typeFilter = false, empty }: { types: string; typeFilter?: boolean; empty: React.ReactNode }) {
  const { me } = useSession();
  const [f, setF] = useState({ q: "", type: types, industry: "", stage: "", need: "" });
  const [res, setRes] = useState<any>(null);
  const [page, setPage] = useState(0);
  const per = 12;
  useEffect(() => {
    const p = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
    p.set("limit", String(per)); p.set("offset", String(page * per));
    api(`/opportunities?${p}`).then(setRes).catch(() => setRes({ items: [], total: 0, error: true }));
  }, [f, me, page, types]);
  const set = (k: string) => (e: any) => { setPage(0); setF({ ...f, [k]: e.target.value }); };
  return (<>
    <div className="tools">
      <input className="q" value={f.q} onChange={set("q")} placeholder="Search by keyword" aria-label="Search" />
      {typeFilter && <select value={f.type} onChange={set("type")} aria-label="Type"><option value={types}>All types</option><option value="idea">Ideas</option><option value="project">Projects</option><option value="startup">Startups</option><option value="enterprise">Enterprise initiatives</option></select>}
      <input value={f.industry} onChange={set("industry")} placeholder="Industry" aria-label="Industry" />
      <select value={f.stage} onChange={set("stage")} aria-label="Stage"><option value="">Any stage</option>{STAGES.map(s => <option key={s}>{s}</option>)}</select>
      <input value={f.need} onChange={set("need")} placeholder="Help needed, e.g. tech lead" aria-label="Resource need" />
    </div>
    {!res ? <p className="meta">Loading…</p> : res.error ? <div className="err">This list couldn't load. Please try again.</div> : <>
      <p className="meta">{res.total} result{res.total === 1 ? "" : "s"}{!me && " · Sign in to see records shared with members only"}</p>
      <div className="grid">{res.items.map((o: any) => <OppCard key={o.id} o={o} />)}</div>
      {!res.items.length && <div className="empty">{empty}</div>}
      {res.total > per && <div style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 20 }}>
        <button className="ghost small" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
        <span className="meta" style={{ alignSelf: "center" }}>Page {page + 1} of {Math.ceil(res.total / per)}</span>
        <button className="ghost small" disabled={(page + 1) * per >= res.total} onClick={() => setPage(page + 1)}>Next</button></div>}
    </>}
  </>);
}

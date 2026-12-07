"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import ProgramCard from "./ProgramCard";

/** AI Campus catalogue with filters. Pillar pages preset a pillar or audience. */
export default function Catalogue({ pillar = "", role = "", filters = true }: { pillar?: string; role?: string; filters?: boolean }) {
  const [f, setF] = useState({ q: "", pillar, role, level: "", fee: "", kind: "" });
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => { setF(x => ({ ...x, pillar, role })); }, [pillar, role]);
  useEffect(() => {
    const p = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
    api(`/programs?${p}`).then(setRows).catch(() => setRows([]));
  }, [f]);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  return (<>
    {filters && <div className="tools">
      <input className="q" value={f.q} onChange={set("q")} placeholder="Search programmes" aria-label="Search programmes" />
      <select value={f.pillar} onChange={set("pillar")} aria-label="Pillar"><option value="">All pillars</option><option value="literacy">AI Literacy</option><option value="business">AI for Business</option><option value="agents">AI Agent Building</option><option value="entrepreneurship">AI Entrepreneurship</option></select>
      <select value={f.role} onChange={set("role")} aria-label="Audience"><option value="">Any audience</option><option value="everyone">Everyone</option><option value="leaders">Business leaders</option><option value="professionals">Professionals</option><option value="entrepreneurs">Entrepreneurs</option><option value="students">Students</option><option value="developers">Developers</option></select>
      <select value={f.level} onChange={set("level")} aria-label="Level"><option value="">Any level</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select>
      <select value={f.kind} onChange={set("kind")} aria-label="Format"><option value="">Any format</option><option value="workshop">Workshops</option><option value="bootcamp">Bootcamps</option><option value="hackathon">Hackathons</option></select>
      <select value={f.fee} onChange={set("fee")} aria-label="Fee"><option value="">Free or paid</option><option value="free">Free</option><option value="paid">Paid</option></select>
    </div>}
    {!rows ? <p className="meta">Loading…</p> : <>
      <div className="grid">{rows.map(p => <ProgramCard key={p.id} p={p} />)}</div>
      {!rows.length && <div className="empty">No programmes match these filters.</div>}
    </>}
  </>);
}

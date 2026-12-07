"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { useSession, isMember } from "@/lib/session";

const GROUPS: [string, string][] = [["program", "Workshops & programmes"], ["venture", "Ventures & companies"], ["project", "Ideas & projects"], ["person", "People"], ["event", "Events"]];
const href = (r: any) => r.kind === "program" ? `/ai-campus/program?slug=${r.slug}` : r.kind === "opportunity" ? `/innovate/view?id=${r.id}` : r.kind === "event" ? "/events" : `/community/alumni?q=${encodeURIComponent(r.title)}`;
const group = (r: any) => r.kind === "opportunity" ? (["startup", "enterprise"].includes(r.type) ? "venture" : "project") : r.kind;

function Search() {
  const sp = useSearchParams(); const router = useRouter();
  const { me } = useSession();
  const q0 = sp.get("q") || "";
  const [q, setQ] = useState(q0);
  const [res, setRes] = useState<any>(null); const [err, setErr] = useState("");
  useEffect(() => {
    setQ(q0); setErr("");
    if (!q0.trim()) { setRes(null); return; }
    api(`/search?q=${encodeURIComponent(q0)}`).then(setRes).catch(() => setErr("Search is unavailable right now. Please try again."));
  }, [q0, me]);
  const by: Record<string, any[]> = {};
  for (const r of res?.items || []) (by[group(r)] ||= []).push(r);
  return (
    <section className="wrap section tight">
      <h1>Search</h1>
      <form className="tools" style={{ marginTop: 18 }} onSubmit={e => { e.preventDefault(); router.push(`/search?q=${encodeURIComponent(q.trim())}`); }} role="search">
        <input className="q" value={q} onChange={e => setQ(e.target.value)} placeholder="Search people, ventures, workshops, events" aria-label="Search" autoFocus />
        <button>Search</button>
      </form>
      {!isMember(me) && <p className="meta">People results are shown to verified members only, and only for profiles their owners have made visible.</p>}
      {err && <div className="err">{err}</div>}
      {res && (res.total ? <>
        <p className="meta">{res.total} result{res.total === 1 ? "" : "s"} for “{res.query}”</p>
        {GROUPS.filter(([k]) => by[k]?.length).map(([k, label]) => (
          <div key={k} style={{ marginTop: 26 }}><h2 style={{ fontSize: 22, marginBottom: 6 }}>{label}</h2>
            {by[k].map(r => <div key={r.kind + r.id} className="list-row"><div><b>{r.title}</b><div className="meta">{r.subtitle}</div></div><Link className="btn ghost small-btn" href={href(r)}>Open</Link></div>)}</div>))}
      </> : <div className="empty" style={{ marginTop: 18 }}>{res.note || "No results."} You can also browse <Link href="/ai-campus/workshops">workshops</Link>, <Link href="/innovate/projects">the Innovation Warehouse</Link> or <Link href="/events">events</Link>.</div>)}
      {!res && !err && <div className="empty" style={{ marginTop: 18 }}>Search across workshops, ventures, ideas, people and events.</div>}
    </section>
  );
}
export default function Page() { return <Suspense><Search /></Suspense>; }

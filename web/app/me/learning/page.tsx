"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fmtDate, fmtIST } from "@/lib/api";
import { useSession } from "@/lib/session";
import PageHero from "@/components/PageHero";

export default function MyLearning() {
  const { me, loading } = useSession();
  const [d, setD] = useState<any>(null); const [msg, setMsg] = useState("");
  const load = () => api("/me/learning").then(setD).catch(() => {});
  useEffect(() => { if (me) load(); }, [me]);
  if (loading) return <section className="wrap section"><p className="meta">Loading…</p></section>;
  if (!me) return <section className="wrap section"><div className="lock"><Link href="/login">Sign in</Link> or <Link href="/join">join</Link> to see your learning.</div></section>;
  const cancel = async (id: number) => { try { await api(`/events/${id}/register`, { method: "DELETE" }); setMsg("Registration cancelled."); load(); } catch (x: any) { setMsg(x.message); } };
  const now = new Date();
  return (<>
    <PageHero eyebrow="My space" title="My events & learning" lede="Your registrations, waiting lists, materials and certificates, and the next step for what you've built." crumbs={[["/me", "My space"]]} />
    <section className="wrap section tight">
      {msg && <div className="ok" style={{ marginBottom: 14 }}>{msg}</div>}
      {!d ? <p className="meta">Loading…</p> : <div className="cols" style={{ alignItems: "start" }}>
        <div>
          <h2 style={{ fontSize: 24, marginBottom: 10 }}>Registrations</h2>
          {d.registrations.map((r: any) => { const past = new Date(r.starts_at) < now; return (
            <div key={r.event_id} className="panel" style={{ marginBottom: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}><b>{r.program ? <Link href={`/ai-campus/program?slug=${r.program.slug}`}>{r.title}</Link> : r.title}</b>
                <span className={`state ${r.status === "confirmed" ? (past ? "done" : "open") : "full"}`}>{r.status === "waitlisted" ? "Waiting list" : past ? "Completed" : "Registered"}</span></div>
              <div className="meta">{fmtIST(r.starts_at)} · {r.format} {r.location}</div>
              {r.meeting_url && !past && <div className="meta">Join link: <a href={r.meeting_url} target="_blank" rel="noopener">{r.meeting_url}</a></div>}
              {r.resources?.length > 0 && <div className="meta">Materials: {r.resources.map((x: any) => <a key={x.url} href={x.url} target="_blank" rel="noopener" style={{ marginRight: 10 }}>{x.title}</a>)}</div>}
              {!past && <button className="small ghost" style={{ marginTop: 8 }} onClick={() => cancel(r.event_id)}>{r.status === "waitlisted" ? "Leave the waiting list" : "Cancel registration"}</button>}
            </div>); })}
          {!d.registrations.length && <div className="empty">No registrations yet. <Link href="/ai-campus/workshops">Find a workshop</Link> or <Link href="/events">browse events</Link>.</div>}
          {d.interests.length > 0 && <><h2 style={{ fontSize: 24, margin: "28px 0 10px" }}>Waiting to hear about</h2><div className="rows">{d.interests.map((n: any) => <div key={n.topic} className="meta">{n.topic.startsWith("program:") ? n.topic.slice(8).replace(/-/g, " ") : n.topic.replace(/-/g, " ")} · since {fmtDate(n.at)}</div>)}</div></>}
        </div>
        <div>
          <h2 style={{ fontSize: 24, marginBottom: 10 }}>Certificates</h2>
          {d.certificates.map((c: any) => (
            <div key={c.code} className="panel cert" style={{ marginBottom: 12 }}><span className="eyebrow">Completion certificate</span><h3>{c.program}</h3><p className="meta">Issued {fmtDate(c.issued_at)} · Code <span className="voucher">{c.code}</span> · <Link href={`/ai-campus/certificate?code=${c.code}`}>Verification page</Link></p>
              {c.showcased ? <p className="meta">Your project from this programme is in the Innovation Warehouse. <Link href="/me/#submissions">See its status</Link>.</p>
                : <div className="why" style={{ marginTop: 8 }}><b>Showcase what you built.</b> We'll start a draft in the Innovation Warehouse from this programme; you review it and choose who can see it. <Link href={`/innovate/submit?program=${c.slug}`}>Start my showcase →</Link></div>}
            </div>))}
          {!d.certificates.length && <div className="empty">Certificates appear here after you attend an AI Campus programme.</div>}
        </div>
      </div>}
    </section>
  </>);
}

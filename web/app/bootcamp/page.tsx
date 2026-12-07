"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fmtDate } from "@/lib/api";
import { RewardCard, useWallet } from "@/components/Rewards";
import { STAGES, type Stage } from "@/lib/bootcamp";
import PageHero from "@/components/PageHero";
import ProgramCard from "@/components/ProgramCard";
import SubNav from "@/components/SubNav";

export default function Bootcamp() {
  const [stage, setStage] = useState<Stage>("start");
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [events, setEvents] = useState<any[]>([]); const [rewards, setRewards] = useState<any[]>([]); const [progs, setProgs] = useState<any[]>([]);
  const { w, reload } = useWallet();
  const loadRewards = () => api("/rewards?kind=bootcamp,perk").then(setRewards).catch(() => {});
  useEffect(() => {
    try { setChecks(JSON.parse(localStorage.getItem("qs_bootcamp") || "{}")); } catch {}
    api("/events").then(r => setEvents(r.filter((e: any) => ["bootcamp", "workshop"].includes(e.kind) && e.status === "open" && new Date(e.starts_at) > new Date()))).catch(() => {});
    loadRewards();
    api("/programs?kind=bootcamp,hackathon").then(setProgs).catch(() => {});
  }, []);
  const tick = (k: string) => { const c = { ...checks, [k]: !checks[k] }; setChecks(c); try { localStorage.setItem("qs_bootcamp", JSON.stringify(c)); } catch {} };
  const S = STAGES[stage];
  const done = S.risks.filter(r => checks[`${stage}:${r}`]).length;
  return (<>
    <PageHero eyebrow="AI Campus · Q Bootcamp" title="Workshops and bootcamps that get you building." lede="Q Bootcamp runs AI Campus sessions and founder workshops: registration, waiting lists, attendance and certificates. Pick your stage, check your venture's risks, and book seats with Q Points." ctas={[{ href: "/ai-campus/workshops", label: "AI Campus catalogue" }, { href: "/me/learning", label: "My learning" }]} crumbs={[["/ai-campus", "AI Campus"]]} />
    <section className="wrap band">
      <SubNav section="AI Campus" />
      <div className="section-h"><div><h2>AI bootcamps and hackathons</h2><p>Multi-day programmes delivered through Q Bootcamp.</p></div><Link className="btn ghost" href="/ai-campus/workshops">All programmes</Link></div>
      <div className="stack3" style={{ marginBottom: 36 }}>{progs.map(p => <ProgramCard key={p.id} p={p} />)}</div>
      <h2 style={{ marginBottom: 14 }}>Founder track: Start, Scale, Sustain</h2>
      <div className="stage" role="tablist">{(Object.keys(STAGES) as Stage[]).map(k => (
        <button key={k} role="tab" aria-selected={stage === k} className={stage === k ? "on" : ""} onClick={() => setStage(k)}><b>{STAGES[k].title}</b><span>{STAGES[k].line}</span></button>))}</div>
      <div className="cols">
        <div className="panel risk"><h3>{S.title}: risk check</h3><p className="meta">{done} of {S.risks.length} covered. Saved on this device only.</p>
          <div className="meter" style={{ maxWidth: "none" }}><i style={{ width: `${done / S.risks.length * 100}%` }} /></div>
          {S.risks.map(r => <label key={r} className="check"><input type="checkbox" checked={!!checks[`${stage}:${r}`]} onChange={() => tick(`${stage}:${r}`)} /> {r}</label>)}
          {done < S.risks.length && <p className="meta" style={{ marginTop: 12 }}>Gaps here are good topics for a <Link href="/mentors">mentor call</Link>.</p>}
        </div>
        <div className="panel"><h3>Official resources</h3><div className="rows" style={{ marginTop: 8 }}>{S.links.map(([t, u, d]) => <div key={u + t}><a href={u} target="_blank" rel="noopener"><b>{t}</b></a><div className="meta">{d}</div></div>)}</div>
          <p className="note">Government websites, linked for convenience. Check the latest rules on each site.</p></div>
      </div>
      <div className="head" style={{ marginTop: 32 }}><div><h2>Upcoming workshops</h2><p>Scheduled sessions. Attending earns Q Points, and AI Campus programmes add a completion certificate.</p></div><Link className="btn ghost" href="/events">All events</Link></div>
      <div className="rows">{events.map(e => <div key={e.id} className="ev"><div className="d">{fmtDate(e.starts_at)}<small>bootcamp</small></div><div><h3>{e.title}</h3><div className="meta">{e.format} {e.location}</div></div><div><Link className="btn" href="/events">Register</Link></div></div>)}
        {!events.length && <div className="empty">The next workshops are being scheduled. Seats you book with points are confirmed by the hub team.</div>}</div>
      <div className="head" style={{ marginTop: 32 }}><div><h2>Book with Q Points</h2><p>{w ? `You have ${w.balance} points.` : "Members earn points by contributing."}</p></div></div>
      <div className="grid">{rewards.filter(r => r.stage === stage || r.stage === "all").map(r => <RewardCard key={r.id} r={r} balance={w?.balance ?? null} onDone={() => { reload(); loadRewards(); }} />)}</div>
    </section>
  </>);
}

"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import OppCard from "@/components/OppCard";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";

const STEPS: [string, string][] = [["Submit", "Describe the problem, your idea and the help you need. Save a draft any time."], ["Review", "A moderator checks it and publishes it, or asks for changes."],
  ["Collaborate", "Members offer to help. You accept the right people; contact details are shared only then."], ["Deliver", "Confirm milestones as they land. Collaborators earn Q Points, and your project earns a showcase."]];

export default function Innovate() {
  const [rows, setRows] = useState<any[]>([]); const [needs, setNeeds] = useState<any>(null);
  useEffect(() => { api("/opportunities?limit=6").then(r => setRows(r.items)).catch(() => {}); api("/needs?limit=5").then(setNeeds).catch(() => {}); }, []);
  return (<>
    <PageHero eyebrow="Innovate · Flagship" title="Turn ideas into projects, ventures and collaborations." lede="The Innovation Warehouse is where members bring ideas and find the people to build them: co-founders, mentors, pilot customers and partners." ctas={[{ href: "/innovate/submit", label: "Submit an idea" }, { href: "/innovate/projects", label: "Explore the warehouse" }]} />
    <section className="wrap section tight">
      <SubNav section="Innovate" />
      <div className="how" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", marginTop: 12 }}>{STEPS.map(([t, d], i) => <div key={t}><b>{i + 1}. {t}</b><p>{d}</p></div>)}</div>
      <div className="section-h" style={{ marginTop: 44 }}><div><h2>Latest in the warehouse</h2><p>Published ideas, projects and ventures.</p></div><Link className="btn ghost" href="/innovate/projects">See all</Link></div>
      <div className="grid">{rows.map(o => <OppCard key={o.id} o={o} />)}</div>
      {!rows.length && <div className="empty">The warehouse is open for its first ideas. <Link href="/innovate/submit">Submit yours</Link>.</div>}
      <div className="cols" style={{ marginTop: 44, alignItems: "start" }}>
        <div className="panel"><h3>Open requests for help</h3>
          <div className="rows" style={{ marginTop: 8 }}>{needs?.items.map((x: any) => <div key={x.need.id}><b>{x.need.label}</b> <span className="meta">for <Link href={`/innovate/view?id=${x.opportunity.id}`}>{x.opportunity.title}</Link></span></div>)}</div>
          {needs && !needs.items.length && <p className="meta">No open requests yet.</p>}
          <Link className="btn ghost small-btn" style={{ marginTop: 12 }} href="/innovate/collaborate">Find collaborators</Link></div>
        <div className="panel"><h3>Built something in AI Campus?</h3><p className="meta">After a workshop you can showcase what you built here. We pre-fill a draft from your programme; you choose what to share and who can see it.</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}><Link className="btn small-btn" href="/me/learning">My learning</Link><Link className="btn ghost small-btn" href="/innovate/challenges">Innovation challenges</Link></div></div>
      </div>
    </section>
  </>);
}

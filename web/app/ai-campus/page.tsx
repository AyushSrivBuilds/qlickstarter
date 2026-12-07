"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { CAMPUS_FAQ, PATHWAYS, PILLARS } from "@/lib/campus";
import PageHero from "@/components/PageHero";
import ProgramCard, { programHref, StateBadge } from "@/components/ProgramCard";
import SubNav from "@/components/SubNav";

export default function AICampus() {
  const [progs, setProgs] = useState<any[]>([]); const [trainers, setTrainers] = useState<any[]>([]);
  useEffect(() => { api("/programs").then(setProgs).catch(() => {}); api("/trainers").then(setTrainers).catch(() => {}); }, []);
  const bySlug = Object.fromEntries(progs.map(p => [p.slug, p]));
  const scheduled = progs.filter(p => ["open", "full", "upcoming"].includes(p.state.key));
  const showcase = scheduled.length ? scheduled.slice(0, 3) : progs.filter(p => p.featured);
  const agent = bySlug["build-your-first-ai-agent"];
  return (<>
    <PageHero eyebrow="AI Campus · Flagship" title="Learn AI. Build agents. Transform the way you work." lede="Practical AI learning for business leaders, professionals, entrepreneurs and students. Start with the fundamentals and progress to building real AI-powered solutions." ctas={[{ href: "/ai-campus/workshops", label: "Explore workshops" }, { href: "/ai-campus/corporate", label: "Corporate training enquiry" }]} />
    <section className="wrap section tight">
      <SubNav section="AI Campus" />
      <div className="section-h" style={{ marginTop: 16 }}><div><h2>{scheduled.length ? "Upcoming workshops" : "Start here"}</h2><p>{scheduled.length ? "Batches open for registration. Times are in India time." : "Batches are being scheduled. Register your interest and we'll email you once when registration opens."}</p></div><Link className="btn ghost" href="/ai-campus/workshops">Full catalogue</Link></div>
      <div className="stack3">{showcase.map(p => <ProgramCard key={p.id} p={p} />)}</div>
    </section>
    <section className="alt"><div className="wrap section">
      <div className="section-h"><div><span className="eyebrow">Learning pillars</span><h2>Four ways to grow with AI</h2></div></div>
      <div className="journeys">{PILLARS.map((p, i) => <Link key={p.key} href={p.href} className="journey"><span className="n">0{i + 1}</span><h3>{p.title}</h3><p>{p.line}</p><span className="go">Explore →</span></Link>)}</div>
    </div></section>
    <section className="wrap section">
      <div className="section-h"><div><span className="eyebrow">Role-based pathways</span><h2>Start with what you'd build at work</h2><p>Each pathway pairs a first project with the programmes that get you there.</p></div></div>
      <div className="grid">{PATHWAYS.map(r => (
        <article key={r.role} className="card"><span className="chip">{r.role}</span><h3 style={{ fontSize: 17 }}>{r.build}</h3>
          <div className="rows" style={{ gap: 4, marginTop: 4 }}>{r.programs.filter(s => bySlug[s]).map(s => <Link key={s} href={programHref(s)} style={{ fontWeight: 650 }}>{bySlug[s].title} →</Link>)}</div></article>))}</div>
    </section>
    {agent && <section className="gold-band"><div className="wrap section split">
      <div><span className="eyebrow">Featured workshop</span><h2 style={{ color: "#fff" }}>{agent.title}</h2><p className="lede" style={{ color: "var(--on-navy)" }}>{agent.summary}</p>
        <p style={{ marginTop: 10 }}>{agent.duration} · {agent.level} · {agent.fee}</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 18 }}><Link className="btn goldbtn" href={programHref(agent.slug)}>See the workshop</Link><StateBadge s={agent.state} /></div></div>
      <ol className="agenda">{["Agents and chatbots: what's different", "Choose a business problem", "Tools, knowledge and memory", "Build a no-code agent", "Connect tools with sample data", "Evaluate, secure and add human approval", "Demo your agent"].map(a => <li key={a}>{a}</li>)}</ol>
    </div></section>}
    <section className="wrap section">
      <div className="section-h"><div><span className="eyebrow">How it works</span><h2>Learn → Build → Showcase → Collaborate</h2></div></div>
      <div className="how" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))" }}>
        <div><b>Learn</b><p>Live, hands-on sessions with sandbox tools and synthetic data.</p></div>
        <div><b>Build</b><p>Leave with a working prototype, a completion certificate and Q Points.</p></div>
        <div><b>Showcase</b><p>Publish what you built in the Innovation Warehouse, in one click from My learning.</p></div>
        <div><b>Collaborate</b><p>Mentors and industry members can offer to help take it further.</p></div>
      </div>
    </section>
    <section className="alt"><div className="wrap section">
      <div className="section-h"><div><span className="eyebrow">Trainers</span><h2>Learn from practitioners</h2><p>Trainers are named on each batch once they have confirmed.</p></div></div>
      <div className="grid">{trainers.map(t => <article key={t.id} className="card"><h3>{t.name}</h3><div className="meta">{t.headline}</div><p>{t.bio}</p><div>{t.expertise.map((x: string) => <span key={x} className="chip">{x}</span>)}</div></article>)}</div>
      {!trainers.length && <div className="empty">Trainer profiles will appear here as each batch is confirmed. Practitioner interested in teaching? <Link href="/contact">Get in touch</Link>.</div>}
    </div></section>
    <section className="wrap section">
      <div className="split" style={{ alignItems: "start" }}>
        <div><span className="eyebrow">Corporate AI Training</span><h2>Enable your whole team</h2><p className="lede">Private batches of any programme, tailored to your industry and tools, online or on site.</p><Link className="btn" style={{ marginTop: 16 }} href="/ai-campus/corporate">Make an enquiry</Link></div>
        <div><h2 style={{ fontSize: 24, marginBottom: 12 }}>Questions</h2>{CAMPUS_FAQ.map(([q, a]) => <details key={q} className="faq"><summary>{q}</summary><p>{a}</p></details>)}</div>
      </div>
    </section>
    <section className="wrap section" style={{ paddingTop: 0 }}><div className="closing"><h2 style={{ color: "#fff" }}>Your first agent is four hours away.</h2><p>Start with AI literacy or jump straight into building. Every programme earns Q Points.</p><Link className="btn" href="/ai-campus/workshops">Explore workshops</Link></div></section>
  </>);
}

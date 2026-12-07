"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, fmtIST } from "@/lib/api";
import NotifyForm from "@/components/NotifyForm";
import PageHero from "@/components/PageHero";
import ProgramCard from "@/components/ProgramCard";
import SubNav from "@/components/SubNav";

function Body() {
  const ai = useSearchParams().get("topic") === "ai";
  const [events, setEvents] = useState<any[]>([]); const [progs, setProgs] = useState<any[]>([]); const [quiz, setQuiz] = useState<any>(null);
  useEffect(() => {
    api("/events").then(r => setEvents(r.filter((e: any) => ["hackathon", "competition", "challenge"].includes(e.kind) && e.status !== "cancelled"))).catch(() => {});
    api("/programs?kind=hackathon,bootcamp").then(setProgs).catch(() => {});
    api("/quiz").then(setQuiz).catch(() => {});
  }, []);
  const live = (quiz?.challenges || []).filter((c: any) => c.phase !== "closed");
  return (<>
    <h2 style={{ marginBottom: 12 }}>{ai ? "AI challenges and hackathons" : "Challenges and hackathons"}</h2>
    <div className="rows">{events.map(e => <div key={e.id} className="list-row"><div><b>{e.title}</b><div className="meta">{fmtIST(e.starts_at)} · {e.format} {e.location}</div></div><Link className="btn small-btn" href="/events">Register</Link></div>)}</div>
    {!events.length && <div className="empty">No challenges are scheduled right now. Hackathons and innovation challenges are announced here and in Events first.</div>}
    <h2 style={{ margin: "36px 0 12px" }}>Build-focused programmes</h2>
    <div className="stack3">{progs.map(p => <ProgramCard key={p.id} p={p} />)}</div>
    {live.length > 0 && <><h2 style={{ margin: "36px 0 12px" }}>Q Quiz challenges</h2><div className="rows">{live.map((c: any) => <div key={c.id} className="list-row"><div><b>{c.title}</b><div className="meta">{c.category_label} · {c.phase === "live" ? `ends ${fmtIST(c.ends_at)}` : `opens ${fmtIST(c.starts_at)}`}</div></div><Link className="btn small-btn" href="/community/quiz">Take part</Link></div>)}</div></>}
    <div className="panel" style={{ marginTop: 32, maxWidth: 720 }}><h3>Hear about the next challenge</h3><NotifyForm path="/notify/innovation-challenges" what="the next innovation challenge" /></div>
  </>);
}
export default function Page() {
  return (<>
    <PageHero eyebrow="Innovate" title="Innovation Challenges" lede="Hackathons, open challenges and timed quizzes where students, alumni and industry build together. Taking part earns Q Points." crumbs={[["/innovate", "Innovate"]]} />
    <section className="wrap section tight"><SubNav section="Innovate" /><Suspense><Body /></Suspense></section>
  </>);
}

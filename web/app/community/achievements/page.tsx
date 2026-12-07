"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import Gate from "@/components/Gate";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";

const GROUP: Record<string, string> = { quiz: "Q Quiz", learn: "AI Campus", build: "Innovation", collab: "Collaboration", points: "Q Points" };

function Badges() {
  const [d, setD] = useState<any>(null);
  useEffect(() => { api("/me/achievements").then(setD).catch(() => {}); }, []);
  if (!d) return <p className="meta">Loading…</p>;
  return (<>
    <p className="lede" style={{ marginBottom: 20 }}>You've earned <b>{d.earned}</b> of {d.total} achievements.</p>
    <div className="grid">{d.items.map((a: any) => (
      <article key={a.key} className={`card badge-card ${a.earned ? "got" : ""}`}><span className="badge-i" aria-hidden="true">{a.earned ? "◆" : "◇"}</span><span className="chip n">{GROUP[a.group]}</span><h3>{a.title}</h3><p>{a.description}</p>{a.earned ? <span className="state open">Earned</span> : <span className="state interest">Not yet</span>}</article>))}</div>
    <p className="meta" style={{ marginTop: 16 }}>Achievements come from verified activity only. <Link href="/me/#wallet">See your Q Points</Link>.</p>
  </>);
}
export default function Page() {
  return (<>
    <PageHero eyebrow="Community · Games & Challenges" title="Achievements" lede="Badges for learning, building, collaborating and playing, earned through activity someone else has confirmed." crumbs={[["/community", "Community"]]} />
    <section className="wrap section tight"><SubNav section="Community" /><Gate what="earn achievements"><Badges /></Gate></section>
  </>);
}

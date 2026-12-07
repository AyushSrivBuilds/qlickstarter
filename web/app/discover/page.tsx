"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import OppCard from "@/components/OppCard";
import PageHero from "@/components/PageHero";
import ProgramCard from "@/components/ProgramCard";
import SubNav from "@/components/SubNav";

function Discover() {
  const sp = useSearchParams(); const router = useRouter();
  const [v, setV] = useState<any[]>([]); const [i, setI] = useState<any[]>([]); const [c, setC] = useState<any[]>([]); const [p, setP] = useState<any[]>([]);
  useEffect(() => {
    const q = sp.get("q"); if (q) { router.replace(`/search?q=${encodeURIComponent(q)}`); return; } // old /discover?q= links
    api("/opportunities?type=startup&limit=3").then(r => setV(r.items)).catch(() => {});
    api("/opportunities?type=idea,project&limit=3").then(r => setI(r.items)).catch(() => {});
    api("/opportunities?type=enterprise&limit=3").then(r => setC(r.items)).catch(() => {});
    api("/programs?featured=true").then(setP).catch(() => {});
  }, [sp, router]);
  const block = (title: string, lede: string, href: string, rows: any[], empty: React.ReactNode) => (
    <div style={{ marginTop: 40 }}><div className="section-h"><div><h2>{title}</h2><p>{lede}</p></div><Link className="btn ghost" href={href}>See all</Link></div>
      <div className="grid">{rows.map(o => <OppCard key={o.id} o={o} />)}</div>{!rows.length && <div className="empty">{empty}</div>}</div>);
  return (<>
    <PageHero eyebrow="Discover" title="Ventures, ideas and companies worth knowing." lede="Highlights from across the QlickStarter network. Every listing is reviewed before it is published." ctas={[{ href: "/innovate/submit?type=startup", label: "Showcase your startup" }, { href: "/search", label: "Search everything" }]} />
    <section className="wrap section tight">
      <SubNav section="Discover" />
      {block("Startups & Ventures", "Founders building what's next, and the help they need.", "/discover/ventures", v, <>No ventures are published yet. <Link href="/innovate/submit?type=startup">Showcase yours</Link>.</>)}
      {block("Ideas & Projects", "Early ideas and projects looking for collaborators.", "/innovate/projects", i, <>No ideas are published yet. <Link href="/innovate/submit">Submit one</Link>.</>)}
      {block("Industry Showcase", "Enterprise initiatives from companies in the network.", "/discover/companies", c, <>Companies can showcase initiatives here. <Link href="/innovate/submit?type=enterprise">Add yours</Link>.</>)}
      <div style={{ marginTop: 40 }}><div className="section-h"><div><h2>Learn with AI Campus</h2><p>Featured programmes from our flagship learning experience.</p></div><Link className="btn ghost" href="/ai-campus">AI Campus</Link></div>
        <div className="stack3">{p.map(x => <ProgramCard key={x.id} p={x} />)}</div></div>
    </section>
  </>);
}
export default function Page() { return <Suspense><Discover /></Suspense>; }

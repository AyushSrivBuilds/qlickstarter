"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";

const HREF: Record<string, string> = { "diamond-jubilee": "/campaigns/diamond-jubilee", "everyone-2027": "/enterprise-2027" };

export default function Campaigns() {
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => { api("/campaigns").then(setRows).catch(() => setRows([])); }, []);
  return (<>
    <PageHero eyebrow="Events" title="Campaigns" lede="Community-wide initiatives with a goal, a timeline and a way for everyone to take part." crumbs={[["/events", "Events"]]} />
    <section className="wrap section tight"><SubNav section="Events" />
      {!rows ? <p className="meta">Loading…</p> : <div className="grid">{rows.map(c => (
        <Link key={c.slug} href={HREF[c.slug] || `/campaigns/view?slug=${c.slug}`} className={`journey ${c.slug === "diamond-jubilee" ? "jubilee-card" : ""}`}><span className="n">{c.slug === "diamond-jubilee" ? "◆ Diamond Jubilee" : "Campaign"}</span><h3>{c.title}</h3><p>{c.story}</p><span className="go">Take part →</span></Link>))}
        {!rows.length && <div className="empty">No campaigns are running right now.</div>}</div>}
    </section>
  </>);
}

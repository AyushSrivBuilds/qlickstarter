"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";

export default function Collaborate() {
  const { me } = useSession();
  const [q, setQ] = useState(""); const [res, setRes] = useState<any>(null);
  useEffect(() => { const t = setTimeout(() => api(`/needs?q=${encodeURIComponent(q)}`).then(setRes).catch(() => setRes({ items: [], total: 0, error: true })), 200); return () => clearTimeout(t); }, [q, me]);
  return (<>
    <PageHero eyebrow="Innovate" title="Find Collaborators" lede="Every open request for help across the Innovation Warehouse: skills, mentors, pilots and partners. Offer to help with a short note; the owner decides." crumbs={[["/innovate", "Innovate"]]} />
    <section className="wrap section tight"><SubNav section="Innovate" />
      <div className="tools"><input className="q" value={q} onChange={e => setQ(e.target.value)} placeholder="Search needs, e.g. tech lead, pilot, mentor" aria-label="Search needs" /></div>
      {!res ? <p className="meta">Loading…</p> : res.error ? <div className="err">This list couldn't load. Please try again.</div> : <>
        <p className="meta">{res.total} open request{res.total === 1 ? "" : "s"}</p>
        <div className="rows">{res.items.map((x: any) => (
          <div key={x.need.id} className="list-row"><div><b>{x.need.label}</b><div className="meta">for <Link href={`/innovate/view?id=${x.opportunity.id}`}>{x.opportunity.title}</Link> · {x.opportunity.type}{x.opportunity.industry && ` · ${x.opportunity.industry}`} · {x.opportunity.stage} · {x.opportunity.owner}</div></div>
            <Link className="btn small-btn" href={`/innovate/view?id=${x.opportunity.id}`}>Offer to help</Link></div>))}</div>
        {!res.items.length && <div className="empty">No open requests match. <Link href="/innovate/submit">Post what you need</Link>.</div>}
      </>}
      <div className="panel" style={{ marginTop: 28 }}><h3>How collaboration earns Q Points</h3><p className="meta">When an owner accepts your offer you earn Q Points, and more when they confirm you delivered a milestone. Contact details are shared only after acceptance.</p></div>
    </section>
  </>);
}

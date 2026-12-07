"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, currentHub } from "@/lib/api";

const KIND: Record<string, string> = { university: "University", "alumni-chapter": "Alumni chapter", company: "Company", incubator: "Incubator", other: "Community" };

export default function Hubs() {
  const [hubs, setHubs] = useState<any[]>([]);
  const [cur, setCur] = useState("");
  useEffect(() => { setCur(currentHub()); api("/hubs").then(setHubs).catch(() => {}); }, []);
  return (<>
    <section className="hero"><div className="wrap band">
      <p className="k">Partner hubs</p>
      <h1>One network, many communities</h1>
      <p style={{ maxWidth: 680 }}>Each partner runs its own hub on QlickStarter with its own verified members, mentors, ventures and events. One account works across every hub you join.</p>
    </div></section>
    <section className="wrap band">
      <div className="grid">{hubs.map(h => (
        <article key={h.slug} className="card">
          <div className="tags"><span className="chip">{KIND[h.kind] || "Community"}</span>{h.status === "coming-soon" && <span className="chip g">Coming soon</span>}{h.slug === cur && <span className="chip">You're browsing</span>}</div>
          <h3>{h.short_name}</h3>
          <p>{h.tagline || h.name}</p>
          <div className="meta">{h.region}{h.members ? ` · ${h.members} verified members` : ""}</div>
          <div className="act"><Link className="btn" href={`/hubs/view?slug=${h.slug}`}>Visit hub</Link></div>
        </article>))}
        <article className="card" style={{ borderStyle: "dashed" }}>
          <h3>Your institution next?</h3><p>Universities, alumni chapters, incubators and companies can launch a hub.</p>
          <div className="act"><Link className="btn ghost" href="/institutions">Talk to us</Link></div>
        </article>
      </div>
    </section>
  </>);
}

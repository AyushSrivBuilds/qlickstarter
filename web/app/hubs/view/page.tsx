"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, currentHub, setHub } from "@/lib/api";
import { useSession } from "@/lib/session";

function Hub() {
  const slug = useSearchParams().get("slug") || "";
  const { me } = useSession();
  const [h, setH] = useState<any>(null);
  const [err, setErr] = useState("");
  const [mine, setMine] = useState<Record<string, string>>({});
  const [f, setF] = useState({ affiliation: "Alumni", batch: "" });
  const [msg, setMsg] = useState("");
  useEffect(() => {
    if (!slug) return;
    api(`/hubs/${slug}`).then(setH).catch(x => setErr(x.message));
  }, [slug]);
  useEffect(() => { if (me) api("/me/hubs").then(r => setMine(Object.fromEntries(r.map((x: any) => [x.slug, x.status])))).catch(() => {}); }, [me]);
  if (err) return <section className="wrap band"><div className="lock">{err}. <Link href="/hubs">All hubs</Link></div></section>;
  if (!h) return <section className="wrap band"><p className="meta">Loading…</p></section>;
  const browsing = currentHub() === h.slug;
  const enter = () => { setHub(h.slug); window.location.href = "/community/"; };
  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    try { setMsg((await api(`/hubs/${h.slug}/join`, { method: "POST", body: { affiliation: f.affiliation, batch: f.batch || null } })).message); }
    catch (x: any) { setMsg(x.message); }
  };
  const status = mine[h.slug];
  return (<>
    <section className="hero"><div className="wrap band">
      <p className="k"><Link href="/hubs" style={{ color: "inherit" }}>Partner hubs</Link> / {h.short_name}</p>
      <h1>{h.name}</h1>
      <p style={{ maxWidth: 720 }}>{h.tagline}</p>
      <div className="cta">
        {h.status === "live" && <button className="gold" onClick={enter}>{browsing ? "Open directory" : "Browse this hub"}</button>}
        {h.website && <a className="btn ghost" style={{ color: "#fff", borderColor: "#5C7194" }} href={h.website} target="_blank" rel="noopener">Partner website</a>}
      </div>
    </div>
    <div className="facts"><div><strong>{h.members}</strong>verified members</div><div><strong>{h.mentors}</strong>mentors</div><div><strong>{h.ventures}</strong>published ventures</div><div><strong>{h.upcoming_events}</strong>upcoming events</div></div>
    </section>
    <section className="wrap band cols">
      <div><h2>About this hub</h2><p style={{ whiteSpace: "pre-line" }}>{h.about || "Details coming soon."}</p>{h.region && <p className="meta">{h.region}</p>}</div>
      <div className="panel">
        {h.status !== "live" ? <p>This hub opens soon. <Link href="/institutions">Ask about partnering</Link>.</p>
          : status ? <p>Your membership here is <b>{status}</b>.{status === "approved" && <> <button className="small" onClick={enter}>Go to the hub</button></>}</p>
          : !me ? <p><Link href="/join">Join QlickStarter</Link> or <Link href="/login">sign in</Link> to become a member of this hub.</p>
          : msg ? <div className="ok">{msg}</div>
          : <form onSubmit={join}><h3>Join this hub</h3>
              <label htmlFor="ha">I am</label><select id="ha" value={f.affiliation} onChange={e => setF({ ...f, affiliation: e.target.value })}>{["Alumni", "Student", "Faculty", "Founder", "Investor", "Industry"].map(x => <option key={x}>{x}</option>)}</select>
              <label htmlFor="hb">Programme and year (if alumni or student)</label><input id="hb" value={f.batch} onChange={e => setF({ ...f, batch: e.target.value })} />
              <button style={{ marginTop: 12 }}>Request membership</button><p className="meta">The hub's admins verify every member.</p></form>}
      </div>
    </section>
  </>);
}
export default function Page() { return <Suspense><Hub /></Suspense>; }

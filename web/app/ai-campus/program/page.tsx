"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, fmtIST } from "@/lib/api";
import { useSession } from "@/lib/session";
import NotifyForm from "@/components/NotifyForm";
import PageHero from "@/components/PageHero";
import { StateBadge } from "@/components/ProgramCard";

const REASON_POINTS: Record<string, string> = { ai_literacy_attended: "AI literacy workshop attendance", agent_bootcamp_completed: "Agent bootcamp completion", workshop_attended: "Workshop attendance", hackathon: "Hackathon participation" };

function Program() {
  const slug = useSearchParams().get("slug") || "";
  const { me } = useSession();
  const [p, setP] = useState<any>(null); const [err, setErr] = useState(""); const [msg, setMsg] = useState("");
  const [rules, setRules] = useState<any[]>([]);
  const load = () => api(`/programs/${slug}`).then(setP).catch(x => setErr(x.status === 404 ? "This programme isn't available." : "This programme couldn't load. Please try again."));
  useEffect(() => { if (slug) load(); api("/points/rules").then(setRules).catch(() => {}); }, [slug, me]); // eslint-disable-line react-hooks/exhaustive-deps
  const act = async (s: any, on: boolean) => {
    setMsg("");
    try { const r = await api(`/events/${s.id}/register`, { method: on ? "POST" : "DELETE" });
      setMsg(!on ? "Your registration is cancelled. If someone is waiting, they get your seat." : r.my_registration === "waitlisted" ? "This batch is full, so you're on the waiting list. We'll email you if a seat opens." : "You're registered. A confirmation is on its way to your inbox.");
      load(); } catch (x: any) { setMsg(x.message); }
  };
  if (err) return <section className="wrap section"><div className="empty">{err} <Link href="/ai-campus/workshops">See all programmes</Link>.</div></section>;
  if (!p) return <section className="wrap section"><p className="meta">Loading…</p></section>;
  const pts = rules.find(r => r.reason === p.points_reason)?.points;
  const anyOpen = p.sessions.some((s: any) => s.status === "open");
  return (<>
    <PageHero eyebrow={`AI Campus · ${p.pillar_label}`} title={p.title} lede={p.summary} crumbs={[["/ai-campus", "AI Campus"], ["/ai-campus/workshops", "Workshops"]]}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginTop: 18 }}><StateBadge s={p.state} /><span className="chip n" style={{ color: "#fff", borderColor: "#5C7194" }}>{p.duration}</span><span className="chip n" style={{ color: "#fff", borderColor: "#5C7194" }}>{p.level}</span><span className="chip n" style={{ color: "#fff", borderColor: "#5C7194" }}>{p.format}</span><span className="chip n" style={{ color: "#fff", borderColor: "#5C7194" }}>{p.fee}</span></div>
    </PageHero>
    <section className="wrap section tight">
      <div className="feature" style={{ gridTemplateColumns: "minmax(0,7fr) minmax(0,5fr)" }}>
        <div>
          {p.description && <p className="lede" style={{ maxWidth: "none" }}>{p.description}</p>}
          {p.outcomes.length > 0 && <><h2 style={{ fontSize: 24, margin: "28px 0 10px" }}>What you'll be able to do</h2><ul className="ticks">{p.outcomes.map((o: string) => <li key={o}><b>{o}</b></li>)}</ul></>}
          <h2 style={{ fontSize: 24, margin: "28px 0 10px" }}>Agenda</h2>
          {p.agenda.length ? <ol className="agenda" style={{ color: "var(--fg)" }}>{p.agenda.map((a: string) => <li key={a}>{a}</li>)}</ol> : <p className="meta">The detailed agenda is published with the first batch.</p>}
          <div className="cols" style={{ marginTop: 28 }}>
            <div><h3>Who it's for</h3><p className="meta">{p.audience}</p></div>
            <div><h3>Before you join</h3><p className="meta">{p.prerequisites || "No prerequisites."}</p></div>
            <div><h3>Tools</h3><p className="meta">{p.tools.length ? p.tools.join(", ") : "Chosen by the trainer for each batch. Exercises use sandbox accounts and sample data."}</p></div>
            <div><h3>Certificate and Q Points</h3><p className="meta">{p.certificate ? "A QlickStarter completion certificate with a verification code when you attend. It is not an accredited qualification." : "No certificate for this programme."}{pts ? ` Attending earns +${pts} Q Points (${REASON_POINTS[p.points_reason] || "attendance"}).` : ""}</p></div>
          </div>
          <h2 style={{ fontSize: 24, margin: "28px 0 10px" }}>Trainer</h2>
          {p.trainers.length ? p.trainers.map((t: any) => <div key={t.id} className="panel"><b>{t.name}</b><div className="meta">{t.headline}</div><p className="meta">{t.bio}</p></div>) : <p className="meta">The trainer is announced with each batch.</p>}
          {p.faqs.length > 0 && <><h2 style={{ fontSize: 24, margin: "28px 0 10px" }}>Questions</h2>{p.faqs.map((f: any) => <details key={f.q} className="faq"><summary>{f.q}</summary><p>{f.a}</p></details>)}</>}
          {p.showcase.length > 0 && <><h2 style={{ fontSize: 24, margin: "28px 0 10px" }}>Built by participants</h2><div className="rows">{p.showcase.map((o: any) => <Link key={o.id} href={`/innovate/view?id=${o.id}`} className="panel" style={{ textDecoration: "none", color: "inherit" }}><b>{o.title}</b><div className="meta">{o.owner}</div><p className="meta">{o.description}</p></Link>)}</div></>}
        </div>
        <aside style={{ position: "sticky", top: 96, alignSelf: "start" }}>
          <div className="panel" style={{ boxShadow: "var(--shadow)" }}>
            <h3>Batches</h3>
            {p.sessions.map((s: any) => (
              <div key={s.id} className="list-row"><div><b>{fmtIST(s.starts_at)}</b><div className="meta">{s.format} {s.location}{s.seats_left !== null && ` · ${s.seats_left} seat${s.seats_left === 1 ? "" : "s"} left`}{s.trainer && ` · with ${s.trainer.name}`}</div>
                {s.meeting_url && <div className="meta">Join link: <a href={s.meeting_url} target="_blank" rel="noopener">{s.meeting_url}</a></div>}</div>
                <div>{s.status !== "open" ? <span className="state soon">Upcoming</span>
                  : s.my_registration === "confirmed" ? <button className="small ghost" onClick={() => act(s, false)}>Registered · Cancel</button>
                  : s.my_registration === "waitlisted" ? <button className="small ghost" onClick={() => act(s, false)}>Waiting list · Leave</button>
                  : p.fee_type === "paid" && !p.paid_checkout ? <span className="state interest">Paid registration opens soon</span>
                  : !me ? <Link className="btn small-btn" href="/login">Sign in to register</Link>
                  : !me.email_verified ? <span className="chip n">Verify your email</span>
                  : <button className="small" onClick={() => act(s, true)}>{s.seats_left === 0 ? "Join waiting list" : "Register"}</button>}</div></div>))}
            {!p.sessions.length && <p className="meta">No batch is scheduled yet.</p>}
            {msg && <div className="ok" role="status">{msg}</div>}
            {(!anyOpen || (p.fee_type === "paid" && !p.paid_checkout)) && <div style={{ marginTop: 14 }}><h3 style={{ fontSize: 17 }}>Register your interest</h3><NotifyForm path={`/programs/${p.slug}/notify`} cta="Notify me" what={`a batch of ${p.title}`} /></div>}
            <p className="mini" style={{ marginTop: 14 }}>Times are India time (IST). You can cancel from My learning before the session; your seat then goes to the next person waiting. Joining links are shown only to registered participants.</p>
          </div>
          {p.registered && <div className="panel" style={{ marginTop: 14 }}><h3>Your materials</h3>{p.resources.length ? p.resources.map((r: any) => <div key={r.url}><a href={r.url} target="_blank" rel="noopener">{r.title}</a></div>) : <p className="meta">Materials are shared here before the session.</p>}</div>}
          <div className="panel" style={{ marginTop: 14 }}><h3>Training a team?</h3><p className="meta">Book a private batch for your organisation.</p><Link className="btn ghost small-btn" href="/ai-campus/corporate">Corporate enquiry</Link></div>
        </aside>
      </div>
    </section>
  </>);
}
export default function Page() { return <Suspense><Program /></Suspense>; }

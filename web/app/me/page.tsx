"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fmtDate, list } from "@/lib/api";
import { useSession, isMember } from "@/lib/session";
import { WalletPanel } from "@/components/Rewards";
import Nominate from "@/components/Nominate";

const STATUS: Record<string, string> = { draft: "Draft", submitted: "In review", published: "Published", changes_requested: "Changes requested", rejected: "Not approved", archived: "Archived" };

const FIELDS: [string, string][] = [["organisation", "Organisation"], ["designation", "Designation"], ["geography", "Location"], ["batch", "Batch"], ["industry", "Industry"], ["skills", "Skills"], ["bio", "Biography"], ["website", "Website"], ["email", "Email address"]];

function Profile() {
  const { me, refresh } = useSession();
  const u = me!.user;
  const [f, setF] = useState<any>({ ...u, skills: u.skills.join(", "), interests: u.interests.join(", "), mentor_topics: (u.mentor_topics || []).join(", ") });
  const [fv, setFv] = useState<Record<string, string>>(u.field_visibility || {});
  const [preview, setPreview] = useState("");
  const [msg, setMsg] = useState("");
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const body: any = {}; for (const k of ["name", "headline", "bio", "organisation", "designation", "geography", "industry", "website", "visibility", "open_to_mentoring", "ai_consent", "digest_opt_in"]) body[k] = f[k];
    body.skills = list(f.skills); body.interests = list(f.interests); body.mentor_topics = list(f.mentor_topics).slice(0, 8);
    body.mentor_monthly_slots = Number(f.mentor_monthly_slots) || 0; body.field_visibility = fv; if (!body.website) delete body.website;
    try { await api("/me/profile", { method: "PATCH", body }); setMsg("Profile saved"); refresh(); } catch (x: any) { setMsg(x.message); }
  };
  return (
    <details className="panel"><summary style={{ cursor: "pointer", fontWeight: 700 }}>Edit profile and privacy</summary>
      <form onSubmit={save}>
        <label htmlFor="pn">Name</label><input id="pn" value={f.name} onChange={set("name")} />
        <label htmlFor="ph">Headline</label><input id="ph" maxLength={140} value={f.headline} onChange={set("headline")} />
        <div className="cols" style={{ gap: 12 }}>
          <div><label htmlFor="po">Organisation</label><input id="po" value={f.organisation} onChange={set("organisation")} /></div>
          <div><label htmlFor="pd">Designation</label><input id="pd" value={f.designation} onChange={set("designation")} /></div>
          <div><label htmlFor="pg">Geography</label><input id="pg" value={f.geography} onChange={set("geography")} /></div>
          <div><label htmlFor="pi2">Industry</label><input id="pi2" value={f.industry} onChange={set("industry")} /></div>
        </div>
        <label htmlFor="pk">Skills (comma separated)</label><input id="pk" value={f.skills} onChange={set("skills")} />
        <label htmlFor="pi">Interests (comma separated)</label><input id="pi" value={f.interests} onChange={set("interests")} />
        <label htmlFor="pb">Biography</label><textarea id="pb" maxLength={2000} value={f.bio} onChange={set("bio")} />
        <label htmlFor="pw">Website</label><input id="pw" type="url" pattern="https://.*" value={f.website} onChange={set("website")} placeholder="https://" />
        <label htmlFor="pv">Who can see my profile</label>
        <select id="pv" value={f.visibility} onChange={set("visibility")}><option value="members">Verified members</option><option value="connections">Only people I accept</option><option value="hidden">Hidden from the directory</option></select>
        <h3 style={{ marginTop: 20 }}>Field privacy</h3>
        <p className="meta">Choose who sees each detail. Connections are people you have an accepted introduction or mentoring call with.</p>
        <div className="scroll"><table className="stack"><tbody>{FIELDS.map(([k, l]) => (
          <tr key={k}><td>{l}</td><td><select aria-label={`Who can see ${l}`} value={fv[k] || ""} onChange={e => setFv({ ...fv, [k]: e.target.value })}>
            {k !== "email" && <option value="members">All verified members</option>}<option value="connections">Connections only</option><option value="private">Only me</option></select></td></tr>))}</tbody></table></div>
        <h3 style={{ marginTop: 20 }}>Mentoring</h3>
        <label className="check"><input type="checkbox" checked={f.open_to_mentoring} onChange={set("open_to_mentoring")} /> Open to mentoring calls</label>
        {f.open_to_mentoring && <div className="cols" style={{ gap: 12 }}>
          <div><label htmlFor="mt">Topics I can help with (comma separated, up to 8)</label><input id="mt" value={f.mentor_topics} onChange={set("mentor_topics")} placeholder="Fundraising, Export markets, Logistics" /></div>
          <div><label htmlFor="ms">Calls I can take each month</label><input id="ms" type="number" min={0} max={20} value={f.mentor_monthly_slots} onChange={set("mentor_monthly_slots")} /></div></div>}
        <h3 style={{ marginTop: 20 }}>Email</h3>
        <label className="check"><input type="checkbox" checked={f.digest_opt_in} onChange={set("digest_opt_in")} /> Weekly digest of new ventures, openings and events matched to my interests</label>
        <button type="button" className="ghost small" onClick={() => api("/me/digest-preview").then(r => setPreview(r.body)).catch(x => setPreview(x.message))}>Preview this week's digest</button>
        {preview && <pre className="panel" style={{ whiteSpace: "pre-wrap", fontSize: 14, marginTop: 10 }}>{preview}</pre>}
        <label className="check"><input type="checkbox" checked={f.ai_consent} onChange={set("ai_consent")} /> Allow AI suggestions from my profile</label>
        <button style={{ marginTop: 14 }}>Save profile</button>{msg && <div className="ok">{msg}</div>}
      </form>
    </details>
  );
}

function Referral() {
  const [r, setR] = useState<any>(null); const [copied, setCopied] = useState(false);
  useEffect(() => { api("/me/referral").then(setR).catch(() => {}); }, []);
  if (!r) return null;
  const link = `${typeof window !== "undefined" ? window.location.origin : ""}/join?ref=${r.code}`;
  return (<div id="refer" className="panel"><span className="eyebrow">Refer a colleague</span><h3>Invite someone who belongs here</h3>
    <p className="meta">You earn Q Points when someone you invite becomes a verified member. {r.verified > 0 && `${r.verified} verified so far.`}</p>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}><span className="voucher">{r.code}</span><button className="small ghost" onClick={() => { navigator.clipboard?.writeText(link); setCopied(true); }}>{copied ? "Link copied" : "Copy invite link"}</button></div></div>);
}

export default function Me() {
  const { me, loading } = useSession();
  const [data, setData] = useState<any>({ opps: [], ints: { sent: [], received: [] }, notes: [], matches: [] });
  const [reply, setReply] = useState<Record<number, string>>({});
  const load = async () => {
    if (!me) return;
    const [opps, ints, notes] = await Promise.all([api("/me/opportunities"), api("/me/interests"), api("/me/notifications")]);
    const matches = isMember(me) ? await api("/me/matches").catch(() => []) : [];
    setData({ opps, ints, notes, matches });
  };
  useEffect(() => { load().catch(() => {}); }, [me]); // eslint-disable-line react-hooks/exhaustive-deps
  if (loading) return <section className="wrap band"><p className="meta">Loading…</p></section>;
  if (!me) return <section className="wrap band"><div className="lock"><Link href="/login">Sign in</Link> or <Link href="/join">join</Link> to see your space.</div></section>;
  const respond = async (id: number, action: string) => { await api(`/interests/${id}/respond`, { method: "POST", body: { action, message: reply[id] || "" } }).catch(e => alert(e.message)); load(); };
  const answer = async (id: number) => { await api(`/interests/${id}/reply`, { method: "POST", body: { message: reply[id] || "" } }).catch(() => {}); load(); };
  const st = me.membership.status;
  return (
    <section className="wrap band">
      <div className="head"><div><h1 style={{ fontSize: "clamp(28px,4vw,40px)" }}>{me.user.name}</h1><div className="meta">{[me.user.headline, me.user.organisation, me.user.geography].filter(Boolean).join(" · ")}</div></div>
        <span className={`chip ${st === "approved" ? "" : "w"}`}>{!me.email_verified ? "Verify your email" : st === "approved" ? "Verified member" : st === "pending" ? "Pending verification" : "Not approved"}</span></div>
      {!me.email_verified && <VerifyNudge email={me.user.email} />}
      <Profile />
      <WalletPanel />
      <div className="cols" style={{ marginTop: 16 }}>
        <Link href="/me/learning" className="journey"><span className="n">AI Campus</span><h3 style={{ fontSize: 19 }}>My events & learning</h3><p>Registrations, waiting lists, materials and certificates.</p><span className="go">Open →</span></Link>
        {isMember(me) && <Referral />}
      </div>
      <div className="cols" style={{ marginTop: 24 }}>
        <div>
          <h2 style={{ fontSize: 24, marginBottom: 10 }}>Recommended for you</h2>
          <div className="rows">{data.matches.map((m: any) => (
            <div key={m.opportunity.id} className="panel"><b>{m.opportunity.title}</b><div className="why" style={{ margin: "8px 0" }}>Why: matches your {m.reasons.join(", ")}</div>
              <div style={{ display: "flex", gap: 8 }}><Link className="btn" href={`/innovate/view?id=${m.opportunity.id}`}>View</Link><button className="small ghost" onClick={async () => { await api(`/me/matches/${m.opportunity.id}/dismiss`, { method: "POST" }); load(); }}>Dismiss</button></div></div>))}
            {!data.matches.length && <div className="empty">{isMember(me) ? "Add skills and interests to your profile to get suggestions." : "Suggestions start once your membership is verified."}</div>}</div>
          <h2 id="submissions" style={{ fontSize: 24, margin: "28px 0 10px" }}>My ideas & ventures</h2>
          <div className="rows">{data.opps.map((o: any) => (
            <div key={o.id} className="panel"><div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}><b>{o.title}</b><span className="chip g">{STATUS[o.status]}</span></div>
              {o.moderation_reason && <p className="meta">Moderator: {o.moderation_reason}</p>}
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}><Link className="btn ghost" href={`/innovate/view?id=${o.id}`}>Open</Link>{["draft", "changes_requested", "published"].includes(o.status) && <Link className="btn ghost" href={`/innovate/new?id=${o.id}`}>Edit</Link>}</div></div>))}
            <Link className="btn ghost" href="/innovate/new">Submit something new</Link></div>
        </div>
        <div>
          <h2 id="collaborations" style={{ fontSize: 24, marginBottom: 10 }}>Collaboration requests on my work</h2>
          <div className="rows">{data.ints.received.map((i: any) => (
            <div key={i.id} id={`interest-${i.id}`} className="panel"><b>{i.requester.name}</b> on <i>{i.opportunity.title}</i>{i.need && <div className="meta">Need: {i.need}</div>}
              <p style={{ whiteSpace: "pre-wrap" }}>{i.message}</p>
              {i.status === "pending" ? <>
                <textarea placeholder="Optional message, or your question" value={reply[i.id] || ""} onChange={e => setReply({ ...reply, [i.id]: e.target.value })} style={{ minHeight: 60 }} />
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}><button className="small" onClick={() => respond(i.id, "accept")}>Accept</button><button className="small ghost" onClick={() => respond(i.id, "clarify")}>Ask a question</button><button className="small ghost" onClick={() => respond(i.id, "decline")}>Decline</button></div></>
                : <><span className="chip n">{i.status === "clarify" ? "Waiting for their answer" : i.status}</span>{i.contact && <p className="meta">Contact: {i.contact.name}, {i.contact.email}</p>}
                  {i.milestone_at && <p className="meta">Milestone confirmed: {i.milestone_note}</p>}
                  {i.can_confirm_milestone && <div style={{ marginTop: 8 }}><input placeholder="What did they deliver?" value={reply[i.id] || ""} onChange={e => setReply({ ...reply, [i.id]: e.target.value })} aria-label="Milestone delivered" />
                    <button className="small" style={{ marginTop: 6 }} onClick={async () => { try { await api(`/interests/${i.id}/milestone`, { method: "POST", body: { note: reply[i.id] || "" } }); } catch (x: any) { alert(x.message); } load(); }}>Confirm a milestone</button>
                    <div className="mini">Confirming rewards your collaborator with Q Points, once per collaboration.</div></div>}</>}
            </div>))}{!data.ints.received.length && <div className="empty">No interest yet.</div>}</div>
          <h2 style={{ fontSize: 24, margin: "28px 0 10px" }}>My requests</h2>
          <div className="rows">{data.ints.sent.map((i: any) => (
            <div key={i.id} className="panel"><b>{i.opportunity.title}</b>{i.need && <div className="meta">{i.need}</div>}<span className="chip n">{i.status}</span>
              {i.response && <p className="meta">Owner: {i.response}</p>}
              {i.status === "clarify" && <><textarea placeholder="Your answer" value={reply[i.id] || ""} onChange={e => setReply({ ...reply, [i.id]: e.target.value })} style={{ minHeight: 60 }} /><button className="small" onClick={() => answer(i.id)}>Send answer</button></>}
              {i.contact && <p className="meta">Contact: {i.contact.name}, {i.contact.email}</p>}</div>))}
            {!data.ints.sent.length && <div className="empty">None yet.</div>}</div>
          <h2 style={{ fontSize: 24, margin: "28px 0 10px" }}>Notifications</h2>
          <div className="rows">{data.notes.slice(0, 10).map((n: any) => <div key={n.id} className="panel" style={{ padding: "12px 16px" }}>{n.text}<div className="meta">{fmtDate(n.at)}</div></div>)}
            {!data.notes.length && <div className="empty">Nothing new.</div>}</div>
          <div style={{ marginTop: 28 }}>{me.email_verified ? <Nominate /> : null}</div>
        </div>
      </div>
    </section>
  );
}

function VerifyNudge({ email }: { email: string }) {
  const [msg, setMsg] = useState("");
  return <div className="panel" style={{ marginTop: 12 }}><b>Confirm your email to finish joining.</b> We sent a link to {email}. Your membership can be approved once you click it. Check your spam folder too.
    <div style={{ marginTop: 8 }}><button className="small" onClick={async () => { try { await api("/auth/resend-verification", { method: "POST" }); setMsg("A new link is on its way."); } catch (x: any) { setMsg(x.message); } }}>Send a new link</button>{msg && <span className="meta" style={{ marginLeft: 8 }}>{msg}</span>}</div></div>;
}

"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { API, api, currentHub, fmtDate, getToken } from "@/lib/api";
import { useSession } from "@/lib/session";
import { AdminCampus, AdminQuiz, AdminRules } from "@/components/AdminExtra";

const TABS = [["overview", "Overview"], ["members", "Memberships"], ["moderation", "Moderation"], ["campaigns", "Campaigns"], ["events", "Events"], ["campus", "AI Campus"], ["rewards", "Rewards"], ["rules", "Q Points rules"], ["quiz", "Q Quiz"], ["noms", "Nominations"], ["enquiries", "Partner enquiries"], ["audit", "Audit log"]];

async function download(path: string, name: string) {
  const r = await fetch(API + path, { headers: { Authorization: `Bearer ${getToken()}`, "X-Tenant": currentHub() } });
  if (!r.ok) return alert("Export failed");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(await r.blob()); a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

function Overview() {
  const [d, setD] = useState<any>(null);
  useEffect(() => { api("/admin/overview").then(setD).catch(() => {}); }, []);
  if (!d) return null;
  return <div className="kpi">{[["pending_memberships", "memberships to verify"], ["approved_members", "verified members"], ["in_review", "submissions in review"], ["published", "published records"], ["open_nominations", "nominations open"]].map(([k, l]) => <div key={k}><strong>{d[k]}</strong>{l}</div>)}</div>;
}

function Members() {
  const [status, setStatus] = useState("pending");
  const [rows, setRows] = useState<any[]>([]);
  const load = () => api(`/admin/memberships?status=${status}`).then(setRows).catch(() => {});
  useEffect(() => { load(); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleAdmin = async (m: any) => {
    const has = (m.roles || []).includes("institution_admin");
    if (!confirm(has ? `Remove admin rights from ${m.name}?` : `Make ${m.name} an administrator of this hub? They will set up an authenticator app at their next sign-in.`)) return;
    const roles = has ? m.roles.filter((r: string) => r !== "institution_admin") : [...(m.roles || []), "institution_admin"];
    try { await api(`/admin/memberships/${m.id}/roles`, { method: "PUT", body: { roles } }); } catch (e: any) { alert(e.message); } load();
  };
  const decide = async (id: number, decision: string) => { try { await api(`/admin/memberships/${id}/decide`, { method: "POST", body: { decision } }); } catch (e: any) { alert(e.message); } load(); };
  const [mail, setMail] = useState<{ configured: boolean; unsent: number } | null>(null); const [note, setNote] = useState("");
  useEffect(() => { api("/admin/email-status").then(setMail).catch(() => {}); }, [rows]);
  const resend = async (m: any) => { try { await api(`/admin/memberships/${m.id}/resend-verification`, { method: "POST" }); setNote(`A new verification link is on its way to ${m.email}.`); } catch (e: any) { setNote(e.message); } };
  const confirmApprove = async (m: any) => {
    const reason = prompt(`Approve ${m.name} without email verification?\n\nOnly do this if you have confirmed ${m.email} belongs to them (for example by phone or from a known address). Say how you confirmed it; this is kept in the audit log.`);
    if (!reason) return; if (reason.trim().length < 5) { alert("Please say how you confirmed the address."); return; }
    try { await api(`/admin/memberships/${m.id}/decide`, { method: "POST", body: { decision: "approved", confirm_email: true, reason } }); setNote(`${m.name} approved.`); } catch (e: any) { alert(e.message); } load();
  };
  return (<>
    {mail && !mail.configured && <div className="err">Outgoing email is not set up, so applicants never receive their verification link and cannot be approved the usual way. Add BREVO_API_KEY (and MAIL_FROM_EMAIL) on the server; until then you can confirm an address yourself with “Confirm email and approve”.</div>}
    {mail && mail.configured && mail.unsent > 20 && <div className="err">{mail.unsent} emails are waiting to be sent. Check the email provider settings and daily limit.</div>}
    <p className="meta">Approve is available once the applicant has clicked the link in their verification email. Members who haven't verified can be sent a new link.</p>
    {note && <div className="ok">{note}</div>}
    <div className="tabs">{["pending", "approved", "rejected"].map(s => <button key={s} className={status === s ? "on" : ""} onClick={() => setStatus(s)}>{s}</button>)}</div>
    <div className="scroll"><table className="stack"><thead><tr><th>Name</th><th>Email</th><th>Affiliation</th><th>Batch</th><th>Source</th><th>Action</th></tr></thead><tbody>
      {rows.map(m => <tr key={m.id}><td>{m.name}</td><td>{m.email}{!m.email_verified && <> <span className="chip w">Unverified</span></>}</td><td>{m.affiliation}</td><td>{m.batch}</td><td>{m.source}</td>
        <td>{m.status === "pending" ? <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{m.email_verified
          ? <button className="small" onClick={() => decide(m.id, "approved")}>Approve</button>
          : <><button className="small" onClick={() => resend(m)}>Resend verification email</button><button className="small ghost" onClick={() => confirmApprove(m)}>Confirm email and approve</button></>}
          <button className="small ghost" onClick={() => decide(m.id, "rejected")}>Reject</button></div> : m.status === "approved" ? <button className="small ghost" onClick={() => toggleAdmin(m)}>{(m.roles || []).includes("institution_admin") ? "Remove admin" : "Make admin"}</button> : m.status}</td></tr>)}
    </tbody></table></div>{!rows.length && <div className="empty">Nothing here.</div>}
  </>);
}

function Moderation() {
  const [rows, setRows] = useState<any[]>([]);
  const [reason, setReason] = useState<Record<number, string>>({});
  const load = () => api("/admin/moderation").then(setRows).catch(() => {});
  useEffect(() => { load(); }, []);
  const toggleAdmin = async (m: any) => {
    const has = (m.roles || []).includes("institution_admin");
    if (!confirm(has ? `Remove admin rights from ${m.name}?` : `Make ${m.name} an administrator of this hub? They will set up an authenticator app at their next sign-in.`)) return;
    const roles = has ? m.roles.filter((r: string) => r !== "institution_admin") : [...(m.roles || []), "institution_admin"];
    try { await api(`/admin/memberships/${m.id}/roles`, { method: "PUT", body: { roles } }); } catch (e: any) { alert(e.message); } load();
  };
  const decide = async (id: number, decision: string) => { try { await api(`/admin/opportunities/${id}/decide`, { method: "POST", body: { decision, reason: reason[id] || "" } }); load(); } catch (e: any) { alert(e.message); } };
  if (!rows.length) return <div className="empty">The moderation queue is empty.</div>;
  return <div className="rows">{rows.map(o => (
    <div key={o.id} className="panel"><b>{o.title}</b> <span className="chip g">{o.type}</span><div className="meta">By {o.owner.name} · {o.industry}</div><p>{o.description}</p>
      {o.problem && <p className="meta">Problem: {o.problem}</p>}<div className="meta">Needs: {o.needs.map((n: any) => n.label).join(", ")}</div>
      {o.history.length > 0 && <div className="meta">History: {o.history.map((h: any) => `${h.to}${h.reason ? ` (${h.reason})` : ""}`).join(" → ")}</div>}
      <label htmlFor={`r${o.id}`}>Reason (required for changes or rejection)</label><input id={`r${o.id}`} value={reason[o.id] || ""} onChange={e => setReason({ ...reason, [o.id]: e.target.value })} />
      <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}><button className="small" onClick={() => decide(o.id, "publish")}>Publish</button><button className="small ghost" onClick={() => decide(o.id, "changes")}>Request changes</button><button className="small ghost" onClick={() => decide(o.id, "reject")}>Reject</button></div>
    </div>))}</div>;
}

function Campaigns() {
  const [rows, setRows] = useState<any[]>([]);
  const [upd, setUpd] = useState<Record<number, string>>({});
  const [f, setF] = useState({ slug: "", title: "", story: "" });
  const [msg, setMsg] = useState("");
  const load = () => api("/admin/campaigns").then(setRows).catch(() => {});
  useEffect(() => { load(); }, []);
  const status = async (id: number, s: string) => { try { await api(`/admin/campaigns/${id}/status`, { method: "POST", body: { status: s, update: upd[id] || null } }); setUpd({ ...upd, [id]: "" }); setMsg(`Campaign ${s}`); load(); } catch (e: any) { setMsg(e.message); } };
  return (<>
    <div className="rows">{rows.map(c => (
      <div key={c.id} className="panel"><b>{c.title}</b> <span className="chip">{c.status}</span><p className="meta">/{c.slug} · {c.signups} sign-ups</p>
        <label htmlFor={`cu${c.id}`}>Post an update (optional)</label><textarea id={`cu${c.id}`} value={upd[c.id] || ""} onChange={e => setUpd({ ...upd, [c.id]: e.target.value })} style={{ minHeight: 60 }} />
        <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}><button className="small" onClick={() => status(c.id, "live")}>{c.status === "live" ? "Post update" : "Publish"}</button>{c.status === "live" && <button className="small ghost" onClick={() => status(c.id, "closed")}>Close</button>}
          {c.status !== "draft" && <a className="btn small ghost" href={c.slug === "diamond-jubilee" ? "/jubilee/" : c.slug === "everyone-2027" ? "/enterprise-2027/" : `/campaigns/view/?slug=${c.slug}`} target="_blank" rel="noopener">View page</a>}
          <button className="small ghost" onClick={() => download(`/admin/campaigns/${c.id}/signups.csv`, `${c.slug}-signups.csv`)}>Export sign-ups (CSV)</button></div></div>))}</div>
    <form className="panel" style={{ marginTop: 16 }} onSubmit={async e => { e.preventDefault(); try { const r = await api("/admin/campaigns", { method: "POST", body: f }); setMsg(`Created ${r.slug} as a draft`); load(); } catch (x: any) { setMsg(x.message); } }}>
      <h3>New campaign</h3>
      <label htmlFor="cs">Link name (lowercase, dashes)</label><input id="cs" required pattern="[a-z0-9-]{3,60}" value={f.slug} onChange={e => setF({ ...f, slug: e.target.value })} />
      <label htmlFor="ct">Title</label><input id="ct" required value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
      <label htmlFor="cy">Story</label><textarea id="cy" value={f.story} onChange={e => setF({ ...f, story: e.target.value })} />
      <button style={{ marginTop: 10 }}>Create draft</button>
    </form>
    {msg && <div className="ok">{msg}</div>}
  </>);
}

function Events() {
  const [rows, setRows] = useState<any[]>([]);
  const [f, setF] = useState({ title: "", description: "", kind: "event", starts_at: "", format: "Virtual", location: "", meeting_url: "", capacity: "" });
  const [msg, setMsg] = useState("");
  const load = () => api("/events").then(setRows).catch(() => {});
  useEffect(() => { load(); }, []);
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api("/admin/events", { method: "POST", body: { ...f, starts_at: new Date(f.starts_at).toISOString(), capacity: f.capacity ? Number(f.capacity) : null, campaign_id: (f as any).campaign_id ? Number((f as any).campaign_id) : null, program_id: (f as any).program_id ? Number((f as any).program_id) : null, trainer_id: (f as any).trainer_id ? Number((f as any).trainer_id) : null } }).then((r: any) => setMsg(r.notified ? `Event published; ${r.notified} people on the interest list were emailed` : "Event published")); load(); } catch (x: any) { setMsg(x.message); }
  };
  const cancel = async (id: number) => { if (!confirm("Cancel this event and notify everyone registered?")) return; const r = await api(`/admin/events/${id}/cancel`, { method: "POST" }); setMsg(`Cancelled; ${r.notified} people notified`); load(); };
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const [camps, setCamps] = useState<any[]>([]);
  const [att, setAtt] = useState<any>(null);
  const [progs, setProgs] = useState<any[]>([]); const [trs, setTrs] = useState<any[]>([]);
  useEffect(() => { api("/admin/campaigns").then(setCamps).catch(() => {}); api("/admin/programs").then(setProgs).catch(() => {}); api("/admin/trainers").then(setTrs).catch(() => {}); }, []);
  return (<>
    <div className="scroll"><table className="stack"><thead><tr><th>Event</th><th>When</th><th className="n">Registered</th><th>Status</th><th>Action</th></tr></thead><tbody>
      {rows.map(e => <tr key={e.id}><td>{e.title}</td><td style={{ whiteSpace: "nowrap" }}>{fmtDate(e.starts_at)}</td><td className="n">{e.registered}{e.capacity ? ` / ${e.capacity}` : ""}</td><td>{e.status}</td>
        <td>{e.status === "open" && <button className="small ghost" onClick={() => cancel(e.id)}>Cancel</button>} <button className="small ghost" onClick={() => download(`/admin/events/${e.id}/registrations.csv`, `event-${e.id}.csv`)}>Export</button> {new Date(e.starts_at) <= new Date() && <button className="small ghost" onClick={() => setAtt(e)}>Attendance</button>}</td></tr>)}
    </tbody></table></div>
    {att && <Attendance e={att} onClose={() => setAtt(null)} />}
    <form className="panel" style={{ marginTop: 16 }} onSubmit={create}>
      <h3>New event</h3>
      <label htmlFor="et">Title</label><input id="et" required value={f.title} onChange={set("title")} />
      <label htmlFor="ed">Description</label><textarea id="ed" value={f.description} onChange={set("description")} />
      <div className="cols" style={{ gap: 12 }}>
        <div><label htmlFor="ek">Kind</label><select id="ek" value={f.kind} onChange={set("kind")}>{["event", "workshop", "bootcamp", "hackathon", "podcast", "competition", "campaign"].map(x => <option key={x}>{x}</option>)}</select></div>
        <div><label htmlFor="es">Starts</label><input id="es" type="datetime-local" required value={f.starts_at} onChange={set("starts_at")} /></div>
        <div><label htmlFor="ef">Format</label><input id="ef" value={f.format} onChange={set("format")} /></div>
        <div><label htmlFor="el">Location</label><input id="el" value={f.location} onChange={set("location")} /></div>
        <div><label htmlFor="eu">Zoom or Teams link</label><input id="eu" type="url" pattern="https://.*" value={f.meeting_url} onChange={set("meeting_url")} /></div>
        <div><label htmlFor="eca">Part of campaign</label><select id="eca" value={(f as any).campaign_id ?? ""} onChange={set("campaign_id")}><option value="">None</option>{camps.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></div>
        <div><label htmlFor="epg">AI Campus programme (makes this a batch)</label><select id="epg" value={(f as any).program_id ?? ""} onChange={set("program_id")}><option value="">None</option>{progs.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
        <div><label htmlFor="etr">Trainer (published, confirmed)</label><select id="etr" value={(f as any).trainer_id ?? ""} onChange={set("trainer_id")}><option value="">Not named yet</option>{trs.filter(t => t.published).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
        <div><label htmlFor="ec">Capacity</label><input id="ec" type="number" min={1} value={f.capacity} onChange={set("capacity")} /></div>
      </div>
      <button style={{ marginTop: 12 }}>Publish event</button>
    </form>
    {msg && <div className="ok">{msg}</div>}
  </>);
}

function Noms() {
  const [rows, setRows] = useState<any[]>([]);
  const load = () => api("/admin/nominations").then(setRows).catch(() => {});
  useEffect(() => { load(); }, []);
  const post = async (path: string, body: any) => { try { await api(path, { method: "POST", body }); } catch (e: any) { alert(e.message); } load(); };
  return <div className="rows">{rows.map(n => (
    <div key={n.id} className="panel"><b>{n.nominee_name}</b> <span className="chip g">{n.kind === "startup" ? "Startup" : "CXO podcast"}</span><div className="meta">{n.nominee_org}{n.nominee_contact && ` · ${n.nominee_contact}`}</div><p>{n.reason}</p>
      <div className="meta">Consent: {n.consent_status} · Status: {n.status}</div>
      <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
        {n.consent_status === "awaiting" && <><button className="small ghost" onClick={() => post(`/admin/nominations/${n.id}/consent`, { consent: "confirmed" })}>Consent received</button><button className="small ghost" onClick={() => post(`/admin/nominations/${n.id}/consent`, { consent: "declined" })}>Nominee declined</button></>}
        {n.status === "pending" && <><button className="small" disabled={n.consent_status !== "confirmed"} onClick={() => post(`/admin/nominations/${n.id}/decide`, { decision: "approved" })}>Approve</button><button className="small ghost" onClick={() => post(`/admin/nominations/${n.id}/decide`, { decision: "declined" })}>Decline</button></>}
      </div></div>))}{!rows.length && <div className="empty">No nominations yet.</div>}</div>;
}

function Audit() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { api("/admin/audit").then(setRows).catch(() => {}); }, []);
  return <div className="scroll"><table className="stack"><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Record</th></tr></thead><tbody>
    {rows.map((a, i) => <tr key={i}><td style={{ whiteSpace: "nowrap" }}>{new Date(a.at).toLocaleString("en-IN")}</td><td>{a.actor_id ?? "system"}</td><td>{a.action}</td><td>{a.entity} {a.entity_id}</td></tr>)}
  </tbody></table></div>;
}

/** Mark who attended; each confirmed registrant earns attendance points once. */
function Attendance({ e, onClose }: { e: any; onClose: () => void }) {
  const [rows, setRows] = useState<any[]>([]); const [sel, setSel] = useState<Record<number, boolean>>({}); const [msg, setMsg] = useState("");
  const load = () => api(`/admin/events/${e.id}/registrations`).then(setRows).catch(x => setMsg(x.message));
  useEffect(() => { load(); }, [e.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    try { const r = await api(`/admin/events/${e.id}/attendance`, { method: "POST", body: { user_ids: Object.keys(sel).filter(k => sel[+k]).map(Number) } }); setMsg(`${r.marked} marked as attended`); setSel({}); load(); }
    catch (x: any) { setMsg(x.message); }
  };
  return (<div className="panel" style={{ marginTop: 16 }}>
    <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><h3>Attendance: {e.title}</h3><button className="small ghost" onClick={onClose}>Close</button></div>
    <p className="meta">Ticking someone gives them attendance points once. This can't be undone, so tick only people who were there.</p>
    {rows.map(r => <label key={r.user_id} className="check"><input type="checkbox" disabled={r.attended} checked={r.attended || !!sel[r.user_id]} onChange={x => setSel({ ...sel, [r.user_id]: x.target.checked })} /> {r.name} <span className="meta">{r.email}</span></label>)}
    {!rows.length && <div className="empty">No confirmed registrations.</div>}
    {rows.some(r => !r.attended) && <button className="small" style={{ marginTop: 10 }} onClick={save}>Save attendance</button>}{msg && <div className="ok">{msg}</div>}
  </div>);
}

function Rewards() {
  const [rows, setRows] = useState<any[]>([]); const [reds, setReds] = useState<any[]>([]); const [rs, setRs] = useState("issued");
  const [members, setMembers] = useState<any[]>([]); const [msg, setMsg] = useState("");
  const [nf, setNf] = useState({ kind: "voucher", title: "", description: "", stage: "all", cost: "300", stock: "", giftable: false, partner: "", status: "pending-partner" });
  const [adj, setAdj] = useState({ user_id: "", delta: "", note: "" });
  const load = () => { api("/admin/rewards").then(setRows).catch(() => {}); api(`/admin/redemptions?status=${rs}`).then(setReds).catch(() => {}); };
  useEffect(() => { load(); }, [rs]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { api("/admin/memberships?status=approved").then(setMembers).catch(() => {}); }, []);
  const patch = async (r: any, body: any) => { try { await api(`/admin/rewards/${r.id}`, { method: "PATCH", body }); setMsg(`Updated ${r.title}`); load(); } catch (x: any) { setMsg(x.message); } };
  const setRed = async (id: number, status: string) => { if (status === "cancelled" && !confirm("Cancel and refund the points?")) return; try { await api(`/admin/redemptions/${id}/status`, { method: "POST", body: { status } }); load(); } catch (x: any) { setMsg(x.message); } };
  return (<>
    <h3>Catalogue</h3>
    <p className="meta">Switch an item to live only once its supplier or partner is confirmed. Members see "Partner offer pending" until then.</p>
    <div className="scroll"><table className="stack"><thead><tr><th>Reward</th><th className="n">Cost</th><th className="n">Redeemed</th><th>Partner</th><th>Status</th></tr></thead><tbody>
      {rows.map(r => <tr key={r.id}><td data-l="Reward">{r.title}<div className="meta">{r.kind} · {r.stage}{r.giftable ? " · giftable" : ""}</div></td>
        <td data-l="Cost" className="n"><input aria-label={`Cost of ${r.title}`} type="number" min={10} defaultValue={r.cost} style={{ width: 90 }} onBlur={e => +e.target.value !== r.cost && patch(r, { cost: +e.target.value })} /></td>
        <td data-l="Redeemed" className="n">{r.redeemed}{r.stock !== null ? ` / ${r.stock}` : ""}</td>
        <td data-l="Partner"><input aria-label={`Partner for ${r.title}`} defaultValue={r.partner} placeholder="Signed partner" onBlur={e => e.target.value !== r.partner && patch(r, { partner: e.target.value })} /></td>
        <td data-l="Status"><select aria-label={`Status of ${r.title}`} value={r.status} onChange={e => patch(r, { status: e.target.value })}><option value="live">Live</option><option value="pending-partner">Partner pending</option><option value="paused">Hidden</option></select></td></tr>)}
    </tbody></table></div>
    <form className="panel" style={{ marginTop: 16 }} onSubmit={async e => { e.preventDefault(); try { await api("/admin/rewards", { method: "POST", body: { ...nf, cost: +nf.cost, stock: nf.stock ? +nf.stock : null } }); setMsg("Reward added"); load(); } catch (x: any) { setMsg(x.message); } }}>
      <h3>Add a reward</h3>
      <div className="cols" style={{ gap: 12 }}>
        <div><label htmlFor="rk">Type</label><select id="rk" value={nf.kind} onChange={e => setNf({ ...nf, kind: e.target.value })}><option value="bootcamp">Q Bootcamp</option><option value="merch">Q Cart merch</option><option value="voucher">Partner voucher</option><option value="perk">Perk</option></select></div>
        <div><label htmlFor="rs">Stage</label><select id="rs" value={nf.stage} onChange={e => setNf({ ...nf, stage: e.target.value })}><option value="all">Any</option><option value="start">Start</option><option value="scale">Scale</option><option value="sustain">Sustain</option></select></div>
        <div><label htmlFor="rc">Cost in points</label><input id="rc" type="number" min={10} required value={nf.cost} onChange={e => setNf({ ...nf, cost: e.target.value })} /></div>
        <div><label htmlFor="rq">Stock (blank for unlimited)</label><input id="rq" type="number" min={0} value={nf.stock} onChange={e => setNf({ ...nf, stock: e.target.value })} /></div>
      </div>
      <label htmlFor="rt">Title</label><input id="rt" required minLength={3} value={nf.title} onChange={e => setNf({ ...nf, title: e.target.value })} />
      <label htmlFor="rd">Description</label><textarea id="rd" value={nf.description} onChange={e => setNf({ ...nf, description: e.target.value })} />
      <label htmlFor="rp">Partner (only once signed)</label><input id="rp" value={nf.partner} onChange={e => setNf({ ...nf, partner: e.target.value })} />
      <label className="check"><input type="checkbox" checked={nf.giftable} onChange={e => setNf({ ...nf, giftable: e.target.checked })} /> Members can gift it to another member</label>
      <button style={{ marginTop: 10 }}>Add as partner pending</button>
    </form>
    <h3 style={{ marginTop: 24 }}>Redemptions</h3>
    <div className="tabs">{["issued", "fulfilled", "cancelled"].map(s => <button key={s} className={rs === s ? "on" : ""} onClick={() => setRs(s)}>{s}</button>)}</div>
    <div className="scroll"><table className="stack"><thead><tr><th>Code</th><th>Reward</th><th>Member</th><th>For</th><th>Action</th></tr></thead><tbody>
      {reds.map(r => <tr key={r.id}><td data-l="Code"><span className="voucher">{r.code}</span></td><td data-l="Reward">{r.reward}</td><td data-l="Member">{r.member}<div className="meta">{r.email}</div></td><td data-l="For">{r.recipient}{r.message && <div className="meta">"{r.message}"</div>}</td>
        <td data-l="Action">{r.status === "issued" ? <><button className="small" onClick={() => setRed(r.id, "fulfilled")}>Delivered</button> <button className="small ghost" onClick={() => setRed(r.id, "cancelled")}>Cancel and refund</button></> : r.status}</td></tr>)}
    </tbody></table></div>{!reds.length && <div className="empty">Nothing here.</div>}
    <form className="panel" style={{ marginTop: 16 }} onSubmit={async e => { e.preventDefault(); try { const r = await api("/admin/points", { method: "POST", body: { user_id: +adj.user_id, delta: +adj.delta, note: adj.note } }); setMsg(`Done. New balance ${r.balance}`); setAdj({ user_id: "", delta: "", note: "" }); } catch (x: any) { setMsg(x.message); } }}>
      <h3>Adjust points</h3><p className="meta">For offline contributions or corrections. Every adjustment is logged with its reason and the member is told.</p>
      <div className="cols" style={{ gap: 12 }}>
        <div><label htmlFor="am">Member</label><select id="am" required value={adj.user_id} onChange={e => setAdj({ ...adj, user_id: e.target.value })}><option value="">Choose…</option>{members.map(m => <option key={m.id} value={m.user_id}>{m.name} ({m.email})</option>)}</select></div>
        <div><label htmlFor="ad">Points (negative to deduct)</label><input id="ad" type="number" required value={adj.delta} onChange={e => setAdj({ ...adj, delta: e.target.value })} /></div>
      </div>
      <label htmlFor="an">Reason</label><input id="an" required minLength={5} value={adj.note} onChange={e => setAdj({ ...adj, note: e.target.value })} placeholder="Hosted the Dubai chapter meetup" />
      <button style={{ marginTop: 10 }}>Apply</button>
    </form>
    {msg && <div className="ok">{msg}</div>}
  </>);
}

function Enquiries() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { api("/admin/partner-enquiries").then(setRows).catch(() => {}); }, []);
  return <div className="scroll"><table className="stack"><thead><tr><th>Received</th><th>Organisation</th><th>Type</th><th>Contact</th><th>Message</th></tr></thead><tbody>
    {rows.map(r => <tr key={r.id}><td style={{ whiteSpace: "nowrap" }}>{new Date(r.at).toLocaleDateString("en-IN")}</td><td>{r.org}</td><td>{r.kind}</td><td>{r.name}<br /><a href={`mailto:${r.email}`}>{r.email}</a></td><td>{r.message}</td></tr>)}
  </tbody></table>{!rows.length && <div className="empty">No enquiries yet.</div>}</div>;
}

/** New administrators enrol an authenticator app here before they can use administration. */
function MfaSetup() {
  const { signOut } = useSession();
  const [secret, setSecret] = useState(""); const [err, setErr] = useState("");
  const enrol = async () => { try { setSecret((await api("/auth/mfa/setup", { method: "POST" })).secret); } catch (x: any) { setErr(x.message); } };
  return (
    <section className="wrap band" style={{ maxWidth: 680 }}>
      <h1>Secure your admin account</h1>
      <p>Administration needs a 6-digit code from an authenticator app (Google Authenticator, Microsoft Authenticator or similar) as well as your password.</p>
      {!secret ? <>
        <p>If you already set one up, sign out and sign in again with the code. Otherwise, set one up now.</p>
        <div className="act"><button onClick={enrol}>Set up authenticator</button><button className="ghost" onClick={signOut}>Sign out</button></div>
        {err && <div className="err">{err}</div>}
      </> : <div className="panel">
        <p>In your authenticator app, choose <b>Add account</b>, then <b>Enter a setup key</b>, and enter this key (time based):</p>
        <p style={{ fontFamily: "monospace", fontSize: 20, letterSpacing: 2, wordBreak: "break-all" }}>{secret}</p>
        <p className="meta">This key is shown once. Don't share it.</p>
        <button onClick={signOut}>Done. Sign out and sign in with the code</button>
      </div>}
    </section>
  );
}

export default function Admin() {
  const { me, loading } = useSession();
  const [tab, setTab] = useState("overview");
  const [forgot, setForgot] = useState(false);
  const forget = async () => { try { await api("/auth/forget-device", { method: "POST" }); setForgot(true); } catch {} };
  if (loading) return <section className="wrap band"><p className="meta">Loading…</p></section>;
  if (!me?.is_admin) return <section className="wrap band"><div className="lock">Administrator access only. <Link href="/login">Sign in</Link>.</div></section>;
  const twoFactorOff = me.admin_2fa_required === false;
  if (!me.mfa && !twoFactorOff) return <MfaSetup />;
  const C: Record<string, () => React.ReactElement | null> = { overview: Overview, members: Members, moderation: Moderation, campaigns: Campaigns, events: Events, campus: AdminCampus, rewards: Rewards, rules: AdminRules, quiz: AdminQuiz, noms: Noms, enquiries: Enquiries, audit: Audit };
  const Body = C[tab];
  return (
    <section className="wrap band">
      <div className="head"><div><h1>Administration</h1><p>Signed in as {me.user.name}{me.mfa ? " with two-factor authentication" : ""}. {me.mfa && <button className="ghost" style={{ padding: "2px 8px", fontSize: 14 }} onClick={forget}>Stop trusting this device</button>}</p></div></div>
      {forgot && <div className="ok">This device is no longer trusted. Your next sign-in here will ask for the code.</div>}
      {twoFactorOff && !me.mfa && <div className="err" role="alert"><b>Two-factor sign-in is turned off.</b> Anyone with an admin password can get in here. Turn it back on by deleting the <code>ADMIN_2FA_REQUIRED</code> setting in Render (or setting it to <code>true</code>).</div>}
      <div className="admin"><aside>{TABS.map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</aside><div><Body /></div></div>
    </section>
  );
}

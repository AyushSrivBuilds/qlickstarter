"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fmtIST } from "@/lib/api";
import { useSession } from "@/lib/session";

const KINDS: [string, string][] = [["", "All types"], ["workshop", "Workshops"], ["bootcamp", "Bootcamps"], ["podcast", "CXO conversations"], ["campaign", "Campaign events"], ["hackathon", "Hackathons"], ["event", "Community events"]];

/** The shared events list: upcoming or past, optionally one kind. Registration, capacity and the waiting list are server-side. */
export default function EventList({ when = "upcoming", kind = "", filters = true, empty }: { when?: "upcoming" | "past"; kind?: string; filters?: boolean; empty?: React.ReactNode }) {
  const { me } = useSession();
  const [rows, setRows] = useState<any[] | null>(null);
  const [k, setK] = useState(kind); const [fmt, setFmt] = useState("");
  const [msg, setMsg] = useState("");
  const load = () => api("/events").then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, [me]);
  const act = async (e: any, on: boolean) => {
    setMsg("");
    try { const r = await api(`/events/${e.id}/register`, { method: on ? "POST" : "DELETE" });
      setMsg(!on ? "Registration cancelled." : r.my_registration === "waitlisted" ? `${e.title} is full, so you're on the waiting list.` : `Registered for ${e.title}. A confirmation is on its way.`); load(); }
    catch (x: any) { setMsg(x.message); }
  };
  const now = new Date();
  const shown = (rows || []).filter(e => (when === "past" ? new Date(e.starts_at) < now : new Date(e.starts_at) >= now || e.status === "open" && new Date(e.starts_at) >= new Date(now.getTime() - 3 * 3600e3)))
    .filter(e => !k || e.kind === k).filter(e => !fmt || (e.format || "").toLowerCase().includes(fmt))
    .sort((a, b) => when === "past" ? +new Date(b.starts_at) - +new Date(a.starts_at) : +new Date(a.starts_at) - +new Date(b.starts_at));
  return (<>
    {filters && <div className="tools">
      <select value={k} onChange={e => setK(e.target.value)} aria-label="Type">{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      <select value={fmt} onChange={e => setFmt(e.target.value)} aria-label="Format"><option value="">Any format</option><option value="virtual">Online</option><option value="online">Live online</option><option value="person">In person</option></select>
    </div>}
    {msg && <div className="ok" style={{ marginBottom: 14 }} role="status">{msg}</div>}
    {!rows ? <p className="meta">Loading…</p> : <div className="rows">{shown.map(e => {
      const pct = e.capacity ? Math.min(100, Math.round(e.registered / e.capacity * 100)) : 0;
      return (
        <div key={e.id} className={`ev ${e.status === "cancelled" ? "cancel" : ""}`}>
          <div className="d">{new Date(e.starts_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}<small>{new Date(e.starts_at).getFullYear()} · {e.kind}</small></div>
          <div><h3>{e.title}</h3><div className="meta">{fmtIST(e.starts_at)} · {e.format} {e.location}</div>{e.description && <p className="meta" style={{ margin: "4px 0 0" }}>{e.description}</p>}
            {e.capacity && when === "upcoming" && <><div className="meter"><i style={{ width: `${pct}%` }} /></div><div className="meta">{e.registered} of {e.capacity} places</div></>}
            {e.meeting_url && <div className="meta">Join link: <a href={e.meeting_url} target="_blank" rel="noopener">{e.meeting_url}</a></div>}
            {e.program_id && <div className="meta">Part of <Link href="/ai-campus/workshops">AI Campus</Link></div>}</div>
          <div>{when === "past" ? <span className="state done">Completed</span> : e.status === "cancelled" ? <span className="chip w">Cancelled</span> : e.status !== "open" ? <span className="state soon">Upcoming</span>
            : e.my_registration === "confirmed" ? <button className="small ghost" onClick={() => act(e, false)}>Registered · Cancel</button>
            : e.my_registration === "waitlisted" ? <button className="small ghost" onClick={() => act(e, false)}>Waiting list · Leave</button>
            : !me ? <Link className="btn small-btn" href="/login">Sign in to register</Link>
            : !me.email_verified ? <span className="chip n">Verify your email to register</span>
            : e.capacity && e.registered >= e.capacity && !e.program_id ? <span className="state full">Sold Out</span>
            : <button className="small" onClick={() => act(e, true)}>{e.capacity && e.registered >= e.capacity ? "Join waiting list" : "Register"}</button>}</div>
        </div>);
    })}{!shown.length && <div className="empty">{empty || (when === "past" ? "Past events will be listed here." : "No events are scheduled right now. New events are announced here first.")}</div>}</div>}
  </>);
}

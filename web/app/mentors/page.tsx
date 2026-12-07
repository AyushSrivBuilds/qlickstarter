"use client";
import { useEffect, useState } from "react";
import { api, fmtDate } from "@/lib/api";
import Gate from "@/components/Gate";
import { useSession, isMember } from "@/lib/session";

const ini = (n: string) => n.split(" ").map(x => x[0]).slice(0, 2).join("");
const STATUS: Record<string, string> = { pending: "Waiting for reply", accepted: "Accepted", declined: "Declined", cancelled: "Cancelled", completed: "Done" };

function Ask({ m, onDone }: { m: any; onDone: () => void }) {
  const [f, setF] = useState({ topic: m.topics[0] || "", duration_min: 30, message: "" });
  const [err, setErr] = useState("");
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    try { await api(`/mentors/${m.id}/requests`, { method: "POST", body: f }); onDone(); } catch (x: any) { setErr(x.message); }
  };
  return (
    <form onSubmit={send} style={{ marginTop: 10 }}>
      <label htmlFor={`t${m.id}`}>Topic</label><select id={`t${m.id}`} value={f.topic} onChange={e => setF({ ...f, topic: e.target.value })}>{m.topics.map((t: string) => <option key={t}>{t}</option>)}</select>
      <label htmlFor={`d${m.id}`}>Length</label><select id={`d${m.id}`} value={f.duration_min} onChange={e => setF({ ...f, duration_min: Number(e.target.value) })}>{[15, 30, 45].map(d => <option key={d} value={d}>{d} minutes</option>)}</select>
      <label htmlFor={`m${m.id}`}>What would you like to discuss?</label><textarea id={`m${m.id}`} required minLength={20} maxLength={1000} value={f.message} onChange={e => setF({ ...f, message: e.target.value })} placeholder="A line on who you are, your question, and what a good outcome looks like." />
      <button style={{ marginTop: 10 }}>Send request</button>{err && <div className="err">{err}</div>}
    </form>
  );
}

function MyCalls({ rows, reload }: { rows: any[]; reload: () => void }) {
  const [note, setNote] = useState<Record<number, { note: string; link: string }>>({});
  const act = async (path: string, body: any = {}) => { try { await api(path, { method: "POST", body }); } catch (x: any) { alert(x.message); } reload(); };
  if (!rows.length) return <div className="empty">No mentoring calls yet.</div>;
  return <div className="rows">{rows.map(r => {
    const n = note[r.id] || { note: "", link: "" };
    return (
      <div key={r.id} className="panel">
        <div className="tags"><span className="chip">{r.role === "mentor" ? "You're mentoring" : "You asked"}</span><span className="chip g">{STATUS[r.status]}</span></div>
        <h3>{r.topic} with {r.with.name}</h3>
        <div className="meta">{r.duration_min} minutes · {fmtDate(r.created_at)}</div>
        <p>{r.message}</p>
        {r.response_note && <p><b>Note:</b> {r.response_note}</p>}
        {r.contact_email && <p>Contact: <a href={`mailto:${r.contact_email}`}>{r.contact_email}</a>{r.meeting_link && <> · <a href={r.meeting_link} target="_blank" rel="noopener">Meeting link</a></>}</p>}
        {r.role === "mentor" && r.status === "pending" && <div>
          <label htmlFor={`n${r.id}`}>Note (optional): suggest times or say why not</label><input id={`n${r.id}`} value={n.note} onChange={e => setNote({ ...note, [r.id]: { ...n, note: e.target.value } })} />
          <label htmlFor={`l${r.id}`}>Meeting link (optional)</label><input id={`l${r.id}`} type="url" placeholder="https://" value={n.link} onChange={e => setNote({ ...note, [r.id]: { ...n, link: e.target.value } })} />
          <div className="act"><button className="small" onClick={() => act(`/mentor-requests/${r.id}/respond`, { action: "accept", note: n.note, meeting_link: n.link })}>Accept</button><button className="small ghost" onClick={() => act(`/mentor-requests/${r.id}/respond`, { action: "decline", note: n.note })}>Decline</button></div></div>}
        {r.status === "accepted" && <div className="act">
          {r.role === "mentee" ? [1, 2, 3, 4, 5].map(s => <button key={s} className="small ghost" title={`Rate ${s} of 5`} onClick={() => act(`/mentor-requests/${r.id}/complete`, { rating: s })}>{"★".repeat(s)}</button>)
            : <button className="small" onClick={() => act(`/mentor-requests/${r.id}/complete`)}>Mark as done</button>}
          <button className="small ghost" onClick={() => act(`/mentor-requests/${r.id}/cancel`)}>Cancel</button></div>}
        {r.status === "pending" && r.role === "mentee" && <div className="act"><button className="small ghost" onClick={() => act(`/mentor-requests/${r.id}/cancel`)}>Withdraw</button></div>}
      </div>);
  })}</div>;
}

export default function Mentors() {
  const { me } = useSession();
  const [d, setD] = useState<any>({ topics: [], items: [] });
  const [topic, setTopic] = useState(""); const [q, setQ] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const [mine, setMine] = useState<any[]>([]); const [ok, setOk] = useState("");
  const load = () => {
    if (!isMember(me)) return;
    api(`/mentors?topic=${encodeURIComponent(topic)}&q=${encodeURIComponent(q)}`).then(setD).catch(() => {});
    api("/me/mentoring").then(setMine).catch(() => {});
  };
  useEffect(load, [me, topic]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="wrap band">
      <div className="head"><div><h1>Mentors</h1><p>Ask an experienced member for a short call on one topic. They accept or decline, and contact details are shared only when they accept.</p></div></div>
      <Gate what="request mentoring calls">
        <form className="tools" onSubmit={e => { e.preventDefault(); load(); }}><input className="q" value={q} onChange={e => setQ(e.target.value)} placeholder="Search mentors by name or topic" aria-label="Search mentors" /><button>Search</button></form>
        <div className="tools" style={{ flexWrap: "wrap" }}>
          <button type="button" className={`small ${topic ? "ghost" : ""}`} style={{ flex: "0 1 auto" }} onClick={() => setTopic("")}>All topics</button>
          {d.topics.map((t: string) => <button key={t} type="button" className={`small ${topic === t ? "" : "ghost"}`} style={{ flex: "0 1 auto" }} onClick={() => setTopic(t)}>{t}</button>)}
        </div>
        {ok && <div className="ok">{ok}</div>}
        <div className="grid">{d.items.map((m: any) => (
          <article key={m.id} className="card">
            <div className="who"><div className="av" aria-hidden="true">{ini(m.name)}</div><div><h3>{m.name}</h3><div className="meta">{m.affiliation}</div></div></div>
            <p>{m.headline}</p>
            <div className="tags">{m.topics.map((t: string) => <span key={t} className="chip">{t}</span>)}</div>
            <div className="meta">{m.slots_left ? `${m.slots_left} call${m.slots_left > 1 ? "s" : ""} free this month` : "Fully booked this month"}</div>
            {m.slots_left > 0 && (open === m.id ? <Ask m={m} onDone={() => { setOpen(null); setOk(`Request sent to ${m.name}. You'll hear back by email.`); load(); }} />
              : <div className="act"><button className="small" onClick={() => setOpen(m.id)}>Request a call</button></div>)}
          </article>))}
          {!d.items.length && <div className="empty">No mentors match yet. Members can offer mentoring from My space.</div>}
        </div>
        <h2 style={{ marginTop: 36 }}>My mentoring calls</h2>
        <MyCalls rows={mine} reload={load} />
      </Gate>
    </section>
  );
}

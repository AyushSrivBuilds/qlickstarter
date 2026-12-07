"use client";
import { useEffect, useState } from "react";
import { api, fmtDate, fmtIST } from "@/lib/api";

const lines = (s: string) => s.split("\n").map(x => x.trim()).filter(Boolean);

/** AI Campus administration: programme status, fees, trainers, interest lists and corporate enquiries. */
export function AdminCampus() {
  const [progs, setProgs] = useState<any[]>([]); const [trainers, setTrainers] = useState<any[]>([]);
  const [corp, setCorp] = useState<any[]>([]); const [interest, setInterest] = useState<any[] | null>(null); const [topic, setTopic] = useState("");
  const [edit, setEdit] = useState<any>(null); const [msg, setMsg] = useState("");
  const [tf, setTf] = useState({ name: "", headline: "", bio: "", expertise: "", website: "", published: false });
  const load = () => { api("/admin/programs").then(setProgs).catch(() => {}); api("/admin/trainers").then(setTrainers).catch(() => {}); api("/admin/corporate-enquiries").then(setCorp).catch(() => {}); };
  useEffect(load, []);
  const patch = async (id: number, body: any) => { try { await api(`/admin/programs/${id}`, { method: "PATCH", body }); setMsg("Saved"); load(); } catch (x: any) { setMsg(x.message); } };
  const showInterest = async (t: string) => { setTopic(t); setInterest(await api(`/admin/notify-requests?topic=${encodeURIComponent(t)}`).catch(() => [])); };
  return (<>
    <p className="meta">Programmes start as "Register your interest". To open registration, schedule a batch in <b>Events</b> and pick the programme; people on its interest list are emailed once. Fees stay "to be announced" until you set an approved price; paid checkout stays off until a payment provider is connected.</p>
    {msg && <div className="ok">{msg}</div>}
    <div className="scroll"><table className="stack"><thead><tr><th>Programme</th><th>State</th><th>Fee</th><th className="n">Interested</th><th>Status</th><th>Action</th></tr></thead><tbody>
      {progs.map(p => <tr key={p.id}><td data-l="Programme">{p.title}<div className="meta">{p.pillar_label} · {p.duration}{p.featured ? " · featured" : ""}</div></td><td data-l="State">{p.state.label}</td>
        <td data-l="Fee"><select aria-label={`Fee type for ${p.title}`} value={p.fee_type} onChange={e => patch(p.id, { fee_type: e.target.value })}><option value="tbc">To be announced</option><option value="free">Free</option><option value="paid">Paid</option></select>
          {p.fee_type === "paid" && <input aria-label="Approved price in rupees" type="number" min={0} defaultValue={p.price_inr ?? ""} style={{ width: 110, marginTop: 4 }} onBlur={e => +e.target.value !== p.price_inr && patch(p.id, { price_inr: +e.target.value })} />}</td>
        <td data-l="Interested" className="n">{p.interested > 0 ? <button className="small ghost" onClick={() => showInterest(`program:${p.slug}`)}>{p.interested}</button> : 0}</td>
        <td data-l="Status"><select aria-label={`Status of ${p.title}`} value={p.status} onChange={e => patch(p.id, { status: e.target.value })}><option value="interest">Register interest</option><option value="soon">Coming soon</option><option value="open">Open</option><option value="completed">Completed</option><option value="draft">Hidden</option></select></td>
        <td data-l="Action"><button className="small ghost" onClick={() => setEdit({ ...p, outcomes_t: "", agenda_t: "", resources_t: (p.resources || []).map((r: any) => `${r.title} | ${r.url}`).join("\n") })}>Edit</button></td></tr>)}
    </tbody></table></div>
    {edit && <form className="panel" style={{ marginTop: 16 }} onSubmit={async e => { e.preventDefault();
      const body: any = { summary: edit.summary, trainer_ids: edit.trainer_ids, featured: edit.featured,
        resources: lines(edit.resources_t).map(l => { const [title, url] = l.split("|").map((x: string) => x.trim()); return { title, url }; }) };
      if (edit.outcomes_t.trim()) body.outcomes = lines(edit.outcomes_t);
      if (edit.agenda_t.trim()) body.agenda = lines(edit.agenda_t);
      await patch(edit.id, body); setEdit(null); }}>
      <h3>Edit {edit.title}</h3>
      <label htmlFor="ps">Summary</label><textarea id="ps" maxLength={400} value={edit.summary} onChange={e => setEdit({ ...edit, summary: e.target.value })} />
      <label htmlFor="po">Replace outcomes (one per line, leave blank to keep)</label><textarea id="po" value={edit.outcomes_t} onChange={e => setEdit({ ...edit, outcomes_t: e.target.value })} />
      <label htmlFor="pa">Replace agenda (one per line, leave blank to keep)</label><textarea id="pa" value={edit.agenda_t} onChange={e => setEdit({ ...edit, agenda_t: e.target.value })} />
      <label htmlFor="pr">Participant materials (one per line: Title | https://link). Shown only to registered participants.</label><textarea id="pr" value={edit.resources_t} onChange={e => setEdit({ ...edit, resources_t: e.target.value })} />
      <label>Trainers</label>{trainers.filter(t => t.published).map(t => <label key={t.id} className="check"><input type="checkbox" checked={edit.trainer_ids.includes(t.id)} onChange={e => setEdit({ ...edit, trainer_ids: e.target.checked ? [...edit.trainer_ids, t.id] : edit.trainer_ids.filter((x: number) => x !== t.id) })} /> {t.name}</label>)}
      {!trainers.some(t => t.published) && <p className="meta">No published trainers yet.</p>}
      <label className="check"><input type="checkbox" checked={edit.featured} onChange={e => setEdit({ ...edit, featured: e.target.checked })} /> Feature on the home page</label>
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}><button>Save</button><button type="button" className="ghost" onClick={() => setEdit(null)}>Close</button></div>
    </form>}
    {interest && <div className="panel" style={{ marginTop: 16 }}><h3>Interest list: {topic}</h3>{interest.map(n => <div key={n.id} className="meta">{n.name} · {n.email} · {fmtDate(n.at)}{n.notified_at && " · notified"}</div>)}<button className="small ghost" style={{ marginTop: 8 }} onClick={() => setInterest(null)}>Close</button></div>}
    <div className="tabs" style={{ marginTop: 20 }}>{["jobs", "internships", "back-to-class", "q-cart", "innovation-challenges", "cxo-conversations", "stories", "industry-showcase"].map(t => <button key={t} onClick={() => showInterest(t)}>{t}</button>)}</div>
    <h3 style={{ marginTop: 24 }}>Trainers</h3>
    <p className="meta">Add a trainer only after they have agreed to be listed. Unpublished trainers are never shown.</p>
    <div className="rows">{trainers.map(t => <div key={t.id} className="list-row"><div><b>{t.name}</b><div className="meta">{t.headline}</div></div><button className="small ghost" onClick={async () => { await api(`/admin/trainers/${t.id}`, { method: "PATCH", body: { ...t, published: !t.published } }); load(); }}>{t.published ? "Unpublish" : "Publish"}</button></div>)}</div>
    <form className="panel" style={{ marginTop: 12 }} onSubmit={async e => { e.preventDefault(); try { await api("/admin/trainers", { method: "POST", body: { ...tf, expertise: tf.expertise.split(",").map(x => x.trim()).filter(Boolean) } }); setTf({ name: "", headline: "", bio: "", expertise: "", website: "", published: false }); load(); } catch (x: any) { setMsg(x.message); } }}>
      <h3>Add a trainer</h3>
      <div className="cols" style={{ gap: 12 }}><div><label htmlFor="tn">Name</label><input id="tn" required minLength={2} value={tf.name} onChange={e => setTf({ ...tf, name: e.target.value })} /></div>
        <div><label htmlFor="th">Headline</label><input id="th" value={tf.headline} onChange={e => setTf({ ...tf, headline: e.target.value })} /></div></div>
      <label htmlFor="tb">Bio</label><textarea id="tb" value={tf.bio} onChange={e => setTf({ ...tf, bio: e.target.value })} />
      <label htmlFor="te">Expertise (comma separated)</label><input id="te" value={tf.expertise} onChange={e => setTf({ ...tf, expertise: e.target.value })} />
      <label className="check"><input type="checkbox" checked={tf.published} onChange={e => setTf({ ...tf, published: e.target.checked })} /> The trainer agreed to be listed publicly</label>
      <button style={{ marginTop: 10 }}>Add trainer</button>
    </form>
    <h3 style={{ marginTop: 24 }}>Corporate training enquiries</h3>
    <div className="scroll"><table className="stack"><thead><tr><th>Received</th><th>Company</th><th>Contact</th><th>Needs</th><th>Status</th></tr></thead><tbody>
      {corp.map(c => <tr key={c.id}><td data-l="Received">{fmtDate(c.at)}</td><td data-l="Company">{c.company}<div className="meta">{c.team_size} · {c.format}</div></td><td data-l="Contact">{c.name}, {c.role}<br /><a href={`mailto:${c.email}`}>{c.email}</a></td><td data-l="Needs">{c.goals}</td>
        <td data-l="Status"><select aria-label="Enquiry status" value={c.status} onChange={async e => { await api(`/admin/corporate-enquiries/${c.id}/status`, { method: "POST", body: { status: e.target.value } }); load(); }}><option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option></select></td></tr>)}
    </tbody></table>{!corp.length && <div className="empty">No enquiries yet.</div>}</div>
  </>);
}

/** Q Points earning rules, limits and the ledger with one-click reversals. Every change is audited. */
export function AdminRules() {
  const [rules, setRules] = useState<any[]>([]); const [ledger, setLedger] = useState<any[]>([]); const [msg, setMsg] = useState("");
  const load = () => { api("/admin/reward-rules").then(setRules).catch(() => {}); api("/admin/points/ledger?limit=100").then(setLedger).catch(() => {}); };
  useEffect(load, []);
  const save = async (r: any, body: any) => { try { await api(`/admin/reward-rules/${r.reason}`, { method: "PUT", body: { points: r.points, daily_limit: r.daily_limit, lifetime_limit: r.lifetime_limit, active: r.active, ...body } }); setMsg(`Saved: ${r.label}`); load(); } catch (x: any) { setMsg(x.message); } };
  const num = (v: string) => v === "" ? null : +v;
  return (<>
    <p className="meta">Points are awarded only on verified completion, once per action. Changes apply to new awards; past awards are never recalculated. Q Points have no cash value.</p>
    {msg && <div className="ok">{msg}</div>}
    <div className="scroll"><table className="stack"><thead><tr><th>Activity</th><th className="n">Points</th><th className="n">Per day</th><th className="n">Ever</th><th>Active</th></tr></thead><tbody>
      {rules.map(r => <tr key={r.reason}><td data-l="Activity">{r.label}<div className="meta">{r.reason}{r.custom ? ` · default ${r.default_points}` : ""}</div></td>
        <td data-l="Points" className="n"><input aria-label={`Points for ${r.label}`} type="number" min={0} defaultValue={r.points} style={{ width: 80 }} onBlur={e => +e.target.value !== r.points && save(r, { points: +e.target.value })} /></td>
        <td data-l="Per day" className="n"><input aria-label={`Daily limit for ${r.label}`} type="number" min={0} defaultValue={r.daily_limit ?? ""} placeholder="–" style={{ width: 70 }} onBlur={e => num(e.target.value) !== r.daily_limit && save(r, { daily_limit: num(e.target.value) })} /></td>
        <td data-l="Ever" className="n"><input aria-label={`Lifetime limit for ${r.label}`} type="number" min={0} defaultValue={r.lifetime_limit ?? ""} placeholder="–" style={{ width: 70 }} onBlur={e => num(e.target.value) !== r.lifetime_limit && save(r, { lifetime_limit: num(e.target.value) })} /></td>
        <td data-l="Active"><input aria-label={`${r.label} active`} type="checkbox" checked={r.active} onChange={e => save(r, { active: e.target.checked })} style={{ width: 20, minHeight: 20 }} />{r.custom && <button className="small ghost" style={{ marginLeft: 6 }} onClick={async () => { await api(`/admin/reward-rules/${r.reason}`, { method: "DELETE" }); load(); }}>Reset</button>}</td></tr>)}
    </tbody></table></div>
    <h3 style={{ marginTop: 24 }}>Recent ledger</h3>
    <div className="scroll"><table className="stack"><thead><tr><th>When</th><th>Member</th><th>Activity</th><th className="n">Points</th><th>Action</th></tr></thead><tbody>
      {ledger.map(e => <tr key={e.id}><td data-l="When">{fmtDate(e.at)}</td><td data-l="Member">{e.name}</td><td data-l="Activity">{e.note}<div className="meta">{e.reason}</div></td><td data-l="Points" className="n">{e.delta > 0 ? "+" : ""}{e.delta}</td>
        <td data-l="Action">{e.delta > 0 && !["redeemed", "reversal", "refund"].includes(e.reason) && !e.reversed && <button className="small ghost" onClick={async () => { const note = prompt("Reason for reversing this award (shown to the member):"); if (!note || note.length < 5) return; try { await api(`/admin/points/${e.id}/reverse`, { method: "POST", body: { note } }); setMsg("Reversed"); load(); } catch (x: any) { setMsg(x.message); } }}>Reverse</button>}{e.reversed && <span className="chip n">Reversed</span>}</td></tr>)}
    </tbody></table></div>
  </>);
}

/** Q Quiz challenges: time-bound, same questions for everyone, winner paid on close. */
export function AdminQuiz() {
  const [rows, setRows] = useState<any[]>([]); const [cats, setCats] = useState<any[]>([]); const [msg, setMsg] = useState("");
  const [f, setF] = useState({ title: "", category: "ai", starts_at: "", ends_at: "" });
  const load = () => { api("/admin/quiz-challenges").then(setRows).catch(() => {}); api("/quiz").then(r => setCats(r.categories)).catch(() => {}); };
  useEffect(load, []);
  return (<>
    {msg && <div className="ok">{msg}</div>}
    <div className="scroll"><table className="stack"><thead><tr><th>Challenge</th><th>Window (IST)</th><th className="n">Players</th><th>Phase</th><th>Action</th></tr></thead><tbody>
      {rows.map(c => <tr key={c.id}><td data-l="Challenge">{c.title}<div className="meta">{c.category_label}</div></td><td data-l="Window">{fmtIST(c.starts_at)} → {fmtIST(c.ends_at)}</td><td data-l="Players" className="n">{c.players}</td><td data-l="Phase">{c.phase}</td>
        <td data-l="Action">{c.phase !== "closed" || !c.winners ? <button className="small ghost" onClick={async () => { if (!confirm("Close the challenge and award the winner?")) return; try { const r = await api(`/admin/quiz-challenges/${c.id}/close`, { method: "POST" }); setMsg(r.winner_ids.length ? "Closed; winner awarded" : "Closed; no winner"); load(); } catch (x: any) { setMsg(x.message); } }}>Close and award</button> : "Done"}</td></tr>)}
    </tbody></table>{!rows.length && <div className="empty">No challenges yet.</div>}</div>
    <form className="panel" style={{ marginTop: 16 }} onSubmit={async e => { e.preventDefault(); try { await api("/admin/quiz-challenges", { method: "POST", body: { ...f, starts_at: new Date(f.starts_at).toISOString(), ends_at: new Date(f.ends_at).toISOString() } }); setMsg("Challenge created"); load(); } catch (x: any) { setMsg(x.message); } }}>
      <h3>New challenge</h3>
      <label htmlFor="qt">Title</label><input id="qt" required minLength={3} value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder="AI Week challenge" />
      <div className="cols" style={{ gap: 12 }}>
        <div><label htmlFor="qc">Category</label><select id="qc" value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>{cats.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}</select></div>
        <div><label htmlFor="qs">Starts</label><input id="qs" type="datetime-local" required value={f.starts_at} onChange={e => setF({ ...f, starts_at: e.target.value })} /></div>
        <div><label htmlFor="qe">Ends</label><input id="qe" type="datetime-local" required value={f.ends_at} onChange={e => setF({ ...f, ends_at: e.target.value })} /></div>
      </div>
      <button style={{ marginTop: 10 }}>Create challenge</button>
    </form>
  </>);
}

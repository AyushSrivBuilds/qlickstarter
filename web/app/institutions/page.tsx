"use client";
import { useState } from "react";
import { api } from "@/lib/api";

const KINDS: [string, string][] = [["university", "University or business school"], ["alumni-chapter", "Alumni association or chapter"], ["incubator", "Incubator or accelerator"], ["company", "Company"], ["other", "Other"]];

export default function Institutions() {
  const [f, setF] = useState({ org: "", kind: "university", name: "", email: "", message: "" });
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    try { setMsg((await api("/partner-enquiries", { method: "POST", body: f })).message); } catch (x: any) { setErr(x.message); }
  };
  return (<>
    <section className="hero"><div className="wrap band">
      <p className="k">For institutions and companies</p>
      <h1>Launch an innovation community for your network</h1>
      <p style={{ maxWidth: 680 }}>QlickStarter gives universities, alumni chapters, incubators and corporates a ready platform to connect alumni, students, founders and industry. Each community gets its own members, admins, moderation and campaigns, with data kept separate from every other community.</p>
    </div></section>
    <section className="wrap band">
      <div className="trust">
        <div><b>Your members, verified</b><p>Your admins approve who joins and assign roles such as mentor, investor or recruiter.</p></div>
        <div><b>Campaigns that convert</b><p>Launch pages for reunions, jubilees or demo days, with QR attribution and CSV exports.</p></div>
        <div><b>An innovation warehouse</b><p>Moderated ventures and projects, with consent-based introductions and match reasons.</p></div>
        <div><b>Governance built in</b><p>Two-factor admin sign-in, an audit log of every decision, and privacy controls for members.</p></div>
      </div>
    </section>
    <section className="wrap band" style={{ maxWidth: 720, paddingTop: 0 }}>
      <div className="panel">
        {msg ? <div className="ok">{msg}</div> : (
          <form className="form" onSubmit={submit}>
            <h2 style={{ fontSize: 26 }}>Talk to us</h2>
            <label htmlFor="o">Organisation</label><input id="o" required minLength={2} value={f.org} onChange={e => setF({ ...f, org: e.target.value })} />
            <label htmlFor="k">Type</label><select id="k" value={f.kind} onChange={e => setF({ ...f, kind: e.target.value })}>{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            <label htmlFor="n">Your name</label><input id="n" required minLength={2} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
            <label htmlFor="e">Work email</label><input id="e" type="email" required value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
            <label htmlFor="m">What would you like to run? (optional)</label><textarea id="m" maxLength={1500} rows={4} value={f.message} onChange={e => setF({ ...f, message: e.target.value })} />
            <button style={{ marginTop: 12 }}>Send enquiry</button>{err && <div className="err">{err}</div>}
          </form>)}
      </div>
    </section>
  </>);
}

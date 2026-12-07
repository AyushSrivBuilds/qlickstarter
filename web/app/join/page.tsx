"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

const STEPS = ["Account", "Affiliation", "Interests", "Consent"];
const ROLES = [["mentor", "Mentor"], ["founder", "Founder"], ["hiring", "Hiring"], ["investor", "Investor (interest only)"], ["researcher", "Researcher"]];
const INTERESTS = ["AI", "AI agents", "Trade", "MSME", "Sustainability", "Fintech", "Logistics", "Mentoring", "Jobs", "Learning"];

export default function Join() {
  const [step, setStep] = useState(0);
  const [f, setF] = useState<any>({ name: "", email: "", password: "", affiliation: "Alumni", batch: "", roles: [], interests: [], source: "direct", accept_terms: false, show_in_directory: true, ai_consent: false, weekly_digest: true });
  const [done, setDone] = useState(""); const [err, setErr] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ref = q.get("ref"); const src = q.get("src");
    if (ref) setF((x: any) => ({ ...x, referral: ref.slice(0, 16), source: "referral" }));
    else if (src) setF((x: any) => ({ ...x, source: src.slice(0, 60) }));
  }, []);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const toggle = (k: string, v: string) => setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x: string) => x !== v) : [...f[k], v] });
  const next = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    if (step < 3) { setStep(step + 1); return; }
    try { setDone((await api("/auth/register", { method: "POST", body: { ...f, batch: f.batch || null, referral: f.referral || null } })).message); } catch (x: any) { setErr(x.message); }
  };
  if (done) return <section className="wrap band form"><div className="panel"><h1>Check your inbox</h1><p>{done}</p><p className="meta">After you verify your email, an administrator confirms your affiliation. You can <Link href="/login">sign in</Link> in the meantime.</p></div></section>;
  return (
    <section className="wrap band" style={{ maxWidth: 760 }}>
      <h1>Join QlickStarter</h1><p className="meta">Four short steps. You can update everything later.</p>
      <div className="steps">{STEPS.map((s, i) => <span key={s} className={i <= step ? "on" : ""}>{i + 1}. {s}</span>)}</div>
      <form className="panel" onSubmit={next}>
        {step === 0 && <>
          <label htmlFor="n">Full name</label><input id="n" required minLength={2} maxLength={120} autoComplete="name" value={f.name} onChange={set("name")} />
          <label htmlFor="e">Email</label><input id="e" type="email" required autoComplete="email" value={f.email} onChange={set("email")} />
          <label htmlFor="p">Password (at least 10 characters)</label><input id="p" type="password" required minLength={10} autoComplete="new-password" value={f.password} onChange={set("password")} />
        </>}
        {step === 1 && <>
          <label htmlFor="a">Affiliation</label><select id="a" value={f.affiliation} onChange={set("affiliation")}>{["Alumni", "Student", "Faculty", "Founder", "Investor", "Industry"].map(x => <option key={x}>{x}</option>)}</select>
          <label htmlFor="b">Batch or programme (where relevant)</label><input id="b" maxLength={60} value={f.batch} onChange={set("batch")} placeholder="e.g. MBA (IB) 2014" />
          <label>Roles</label>{ROLES.map(([v, l]) => <label key={v} className="check"><input type="checkbox" checked={f.roles.includes(v)} onChange={() => toggle("roles", v)} /> {l}</label>)}
        </>}
        {step === 2 && <>
          <label>What do you want from the community?</label>{INTERESTS.map(v => <label key={v} className="check"><input type="checkbox" checked={f.interests.includes(v)} onChange={() => toggle("interests", v)} /> {v}</label>)}
          <label htmlFor="s">Where did you hear about us?</label><select id="s" value={f.source} onChange={set("source")}><option value="convocation-qr">Convocation QR</option><option value="email">Email</option><option value="linkedin">LinkedIn</option><option value="referral">A friend or colleague</option><option value="direct">Other</option></select>
        </>}
        {step === 3 && <>
          <label className="check"><input type="checkbox" required checked={f.accept_terms} onChange={set("accept_terms")} /> I agree to the terms of use and privacy notice.</label>
          <label className="check"><input type="checkbox" checked={f.show_in_directory} onChange={set("show_in_directory")} /> Show my profile to verified members.</label>
          <label className="check"><input type="checkbox" checked={f.ai_consent} onChange={set("ai_consent")} /> Allow AI suggestions from my profile. I review every suggestion before it is saved.</label>
          <label className="check"><input type="checkbox" checked={f.weekly_digest} onChange={set("weekly_digest")} /> Email me a weekly digest of new ventures, openings and events that match my interests. One-click unsubscribe.</label>
        </>}
        <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
          <button type="button" className="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
          <button>{step === 3 ? "Create account" : "Next"}</button>
        </div>
        {err && <div className="err">{err}</div>}
      </form>
    </section>
  );
}

"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";

export default function Corporate() {
  const [f, setF] = useState({ company: "", name: "", email: "", role: "", team_size: "", goals: "", format: "", consent: false });
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  return (<>
    <PageHero eyebrow="AI Campus" title="Corporate AI Training" lede="Private batches of any AI Campus programme for your team, tailored to your industry, tools and data policies. Online, on site or hybrid." crumbs={[["/ai-campus", "AI Campus"]]} />
    <section className="wrap section tight"><SubNav section="AI Campus" />
      <div className="split" style={{ alignItems: "start" }}>
        <div><h2>What we can do together</h2><ul className="ticks">
          <li><b>AI literacy for everyone</b> · a safe, shared baseline across the organisation</li>
          <li><b>Leadership sessions</b> · use-case prioritisation, governance and a 90-day plan</li>
          <li><b>Agent-building workshops</b> · teams build prototypes on sandbox data</li>
          <li><b>Function tracks</b> · sales, finance, trade, operations and HR</li></ul>
          <p className="meta" style={{ marginTop: 16 }}>We reply within five working days. Your details are used only to answer this enquiry.</p></div>
        <div className="panel">{msg ? <div className="ok" role="status">{msg}</div> : (
          <form onSubmit={async e => { e.preventDefault(); setErr(""); try { setMsg((await api("/corporate-enquiries", { method: "POST", body: f })).message); } catch (x: any) { setErr(x.message); } }}>
            <h3>Make an enquiry</h3>
            <label htmlFor="co">Company</label><input id="co" required minLength={2} value={f.company} onChange={set("company")} />
            <div className="notify-row"><div><label htmlFor="nm">Your name</label><input id="nm" required minLength={2} value={f.name} onChange={set("name")} /></div>
              <div><label htmlFor="em">Business email</label><input id="em" type="email" required value={f.email} onChange={set("email")} /></div></div>
            <div className="notify-row"><div><label htmlFor="rl">Role</label><input id="rl" value={f.role} onChange={set("role")} /></div>
              <div><label htmlFor="ts">Team size</label><select id="ts" value={f.team_size} onChange={set("team_size")}><option value="">Select</option>{["1-10", "11-50", "51-200", "201-1000", "1000+"].map(x => <option key={x}>{x}</option>)}</select></div></div>
            <label htmlFor="fm">Preferred format</label><select id="fm" value={f.format} onChange={set("format")}><option value="">Select</option>{["Online", "On site", "Hybrid"].map(x => <option key={x}>{x}</option>)}</select>
            <label htmlFor="gl">Learning goals</label><textarea id="gl" maxLength={2000} value={f.goals} onChange={set("goals")} placeholder="Who should attend, and what should they be able to do afterwards?" />
            <label className="check"><input type="checkbox" required checked={f.consent} onChange={set("consent")} /> Contact me about this enquiry. This doesn't subscribe me to marketing.</label>
            <button style={{ marginTop: 12 }}>Send enquiry</button>{err && <div className="err">{err}</div>}
          </form>)}</div>
      </div>
    </section>
  </>);
}

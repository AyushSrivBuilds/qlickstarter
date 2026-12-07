"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import PageHero from "@/components/PageHero";

export default function Contact() {
  const [f, setF] = useState({ org: "", kind: "other", name: "", email: "", message: "" });
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  return (<>
    <PageHero eyebrow="QlickStarter" title="Contact us" lede="Questions, feedback or partnership ideas. We reply within five working days." />
    <section className="wrap section tight split" style={{ alignItems: "start" }}>
      <div className="rows">
        <div className="panel"><h3>Members</h3><p className="meta">Most answers are in <Link href="/help">Help</Link>. For your account, sign in and check <Link href="/me">My space</Link>.</p></div>
        <div className="panel"><h3>Companies and institutions</h3><p className="meta">To run a community or partner with us, see <Link href="/institutions">Partner with us</Link>. For team AI training, use the <Link href="/ai-campus/corporate">corporate enquiry</Link>.</p></div>
        <div className="panel"><h3>Report a concern</h3><p className="meta">See <Link href="/trust">Trust and safety</Link> and our <Link href="/guidelines">Community guidelines</Link>.</p></div>
      </div>
      <div className="panel">{msg ? <div className="ok" role="status">{msg}</div> : (
        <form onSubmit={async e => { e.preventDefault(); setErr(""); try { setMsg((await api("/partner-enquiries", { method: "POST", body: { ...f, org: f.org || "Individual" } })).message); } catch (x: any) { setErr(x.message); } }}>
          <h3>Send a message</h3>
          <div className="notify-row"><div><label htmlFor="cn">Name</label><input id="cn" required minLength={2} value={f.name} onChange={set("name")} /></div>
            <div><label htmlFor="ce">Email</label><input id="ce" type="email" required value={f.email} onChange={set("email")} /></div></div>
          <label htmlFor="co">Organisation (optional)</label><input id="co" value={f.org} onChange={set("org")} />
          <label htmlFor="cm">Message</label><textarea id="cm" required maxLength={1500} value={f.message} onChange={set("message")} />
          <button style={{ marginTop: 12 }}>Send</button>{err && <div className="err">{err}</div>}
        </form>)}</div>
    </section>
  </>);
}

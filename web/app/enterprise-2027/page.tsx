"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";

const SLUG = "everyone-2027";
const WAYS: [string, string, string][] = [
  ["Start", "Turn an idea into a registered venture. Post it in the innovation warehouse, find a co-founder and take the Start workshop.", "/bootcamp"],
  ["Scale", "Get a mentor's eyes on your pitch, open export markets with alumni chapters abroad, and meet partners.", "/mentors"],
  ["Sustain", "Build governance and resilience, and back the artisan clusters and makers who keep traditions in business.", "/play/artisan"],
];

export default function Enterprise2027() {
  const { me } = useSession();
  const [c, setC] = useState<any>(null);
  const [f, setF] = useState({ name: "", email: "", source: "direct", consent: false });
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  useEffect(() => {
    const src = new URLSearchParams(window.location.search).get("src");
    if (src) setF(x => ({ ...x, source: src.slice(0, 60) }));
    api(`/campaigns/${SLUG}`).then(setC).catch(() => {});
  }, []);
  useEffect(() => { if (me) setF(x => ({ ...x, name: x.name || me.user.name, email: x.email || me.user.email })); }, [me]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    try { setMsg((await api(`/campaigns/${SLUG}/signups`, { method: "POST", body: f })).message); } catch (x: any) { setErr(x.message); }
  };
  return (<>
    <section className="ent"><div className="wrap band">
      <span className="yr" aria-hidden="true">2027</span>
      <div><span className="tag">A QlickStarter movement</span>
        <h1 style={{ marginTop: 14 }}>Everyone is an Enterprise</h1>
        <p style={{ fontSize: 18, maxWidth: 34 + "em" }}>{c?.story || "A year-long movement to help every member start, scale or sustain an enterprise, with workshops, mentors, makers and partners."}</p>
        {c && <p style={{ fontSize: 14 }}>{c.signups} pledges so far · 1 January to 31 December 2027</p>}</div>
      <div className="panel" style={{ color: "var(--ink)" }}>
        {msg ? <div className="ok">{msg} {me ? "Verified members get 20 Q Points for backing a campaign." : ""}</div> : (
          <form onSubmit={submit}>
            <h3>Take the pledge</h3>
            <p className="meta">I'll start, scale or sustain one enterprise in 2027, or help someone else do it.</p>
            <label htmlFor="n">Name</label><input id="n" required minLength={2} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
            <label htmlFor="em">Email</label><input id="em" type="email" required value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
            <label className="check"><input type="checkbox" required checked={f.consent} onChange={e => setF({ ...f, consent: e.target.checked })} /> Send me campaign updates. I can unsubscribe any time.</label>
            <button style={{ marginTop: 12 }}>Pledge</button>{err && <div className="err">{err}</div>}
          </form>)}
      </div>
    </div></section>
    <section className="wrap band">
      <div className="head"><div><h2>Three ways in</h2><p>Wherever you are, there's a next step, and Q Points for taking it.</p></div></div>
      <div className="path3">{WAYS.map(([t, d, href]) => <div key={t}><h3>{t}</h3><p className="meta">{d}</p><Link href={href}>Go to {t.toLowerCase()} →</Link></div>)}</div>
    </section>
    <section className="alt"><div className="wrap band">
      <div className="head"><div><h2>Earn as you build</h2><p>Every real contribution earns Q Points. Spend them on Q Bootcamp seats, Q Cart gifts and partner offers, with codes in the EVERYONE-2027 series.</p></div><Link className="btn" href="/play">Rewards and Play</Link></div>
      <div className="trust">
        <div><b>+100</b><p>When a moderator publishes your idea or venture</p></div>
        <div><b>+80</b><p>For each mentor call your mentee confirms</p></div>
        <div><b>+40</b><p>For each event or workshop you attend</p></div>
        <div><b>+10 a day</b><p>For each right answer in the World Tour quiz</p></div>
      </div>
    </div></section>
    <section className="wrap band">
      <div className="head"><div><h2>CSR and ecosystem partners</h2><p>Companies, foundations and institutions can fund workshops, sponsor artisan clusters or offer vouchers to members. Partners are listed here once agreements are signed.</p></div><Link className="btn ghost" href="/institutions">Become a partner</Link></div>
      <div className="csr">{["Workshop partner", "Artisan cluster sponsor", "Learning partner", "Co-working partner", "Export and logistics partner"].map(x => <div key={x}>{x}<br /><span className="mini">Open</span></div>)}</div>
      {c?.events?.length > 0 && <><h2 style={{ margin: "32px 0 12px" }}>Campaign events</h2><div className="rows">{c.events.map((e: any) => (
        <div key={e.id} className="ev"><div className="d">{new Date(e.starts_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}<small>{e.kind}</small></div><div><h3>{e.title}</h3><div className="meta">{e.format} {e.location}</div></div><div><Link className="btn" href="/events">Register</Link></div></div>))}</div></>}
      {c?.updates?.length > 0 && <><h2 style={{ margin: "32px 0 12px" }}>Updates</h2><div className="rows">{c.updates.slice().reverse().map((u: any) => <div key={u.at} className="panel">{u.text}</div>)}</div></>}
    </section>
  </>);
}

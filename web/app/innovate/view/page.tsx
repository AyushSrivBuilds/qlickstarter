"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import Gate from "@/components/Gate";

const STATUS: Record<string, string> = { draft: "Draft", submitted: "In review", published: "Published", changes_requested: "Changes requested", rejected: "Not approved", archived: "Archived" };

function Detail() {
  const id = useSearchParams().get("id") || "";
  const { me } = useSession();
  const [o, setO] = useState<any>(null);
  const [err, setErr] = useState("");
  const [need, setNeed] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState("");
  const [errBox, setErrBox] = useState("");
  const load = () => api(`/opportunities/${id}`).then(x => { setO(x); setNeed(x.needs[0]?.id ?? null); }).catch(e => setErr(e.status === 404 ? "This record does not exist or is not visible to you." : e.message));
  useEffect(() => { load(); }, [id, me]); // eslint-disable-line react-hooks/exhaustive-deps
  if (err) return <section className="wrap band"><div className="empty">{err}</div></section>;
  if (!o) return <section className="wrap band"><p className="meta">Loading…</p></section>;
  const mine = me && me.user.id === o.owner.id;
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setErrBox("");
    try { await api(`/opportunities/${id}/interests`, { method: "POST", body: { need_id: need, message: msg } }); setDone("Sent. The owner can accept, decline or ask you a question. Track it in My space."); }
    catch (e: any) { setDone(""); setErrBox(e.message); }
  };
  return (
    <section className="wrap band" style={{ maxWidth: 900 }}>
      <span className="chip g">{o.type}</span><span className="chip n">{o.stage}</span>{(mine || me?.is_admin) && <span className="chip">{STATUS[o.status]}</span>}
      <h1 style={{ margin: "10px 0 4px" }}>{o.title}</h1>
      <div className="meta">By {o.owner.name}{o.industry ? ` · ${o.industry}` : ""}{o.website ? <> · <a href={o.website} target="_blank" rel="noopener">{o.website.replace("https://", "")}</a></> : null}</div>
      <p style={{ fontSize: 18 }}>{o.description}</p>
      {o.moderation_reason && <div className="lock">Moderator note: {o.moderation_reason}</div>}
      <div className="cols" style={{ marginTop: 20 }}>
        <div>
          {o.problem && <><h3>Problem</h3><p>{o.problem}</p></>}
          {o.objectives && <><h3>Objectives</h3><p>{o.objectives}</p></>}
          <p className="meta">{[o.collaboration && `Collaboration: ${o.collaboration}`, o.timeline && `Timeline: ${o.timeline}`, o.founders && `Founders: ${o.founders}`].filter(Boolean).join(" · ")}</p>
          <div>{o.tags.map((t: string) => <span key={t} className="chip">{t}</span>)}</div>
        </div>
        <div className="panel">
          <h3>Resource needs</h3>
          <div style={{ margin: "8px 0" }}>{o.needs.map((n: any) => <span key={n.id} className="chip g">{n.label}</span>)}</div>
          {mine ? (<><p className="meta">This is your submission.</p><Link className="btn" href={`/innovate/new?id=${o.id}`}>Edit</Link></>) :
            o.status !== "published" ? null :
            <Gate what="express interest">
              {done ? <div className="ok">{done}</div> : (
                <form onSubmit={send}>
                  <label>Which need can you help with?</label>
                  {o.needs.map((n: any) => <label key={n.id} className="check"><input type="radio" name="need" checked={need === n.id} onChange={() => setNeed(n.id)} /> {n.label}</label>)}
                  <label htmlFor="msg">Message to the owner</label>
                  <textarea id="msg" required minLength={10} maxLength={1500} value={msg} onChange={e => setMsg(e.target.value)} placeholder="What you bring and how you would like to help" />
                  <button style={{ marginTop: 12 }}>Express interest</button>
                  {errBox && <div className="err">{errBox}</div>}
                </form>)}
            </Gate>}
        </div>
      </div>
    </section>
  );
}

export default function Page() { return <Suspense><Detail /></Suspense>; }

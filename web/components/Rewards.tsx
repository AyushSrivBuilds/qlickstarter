"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useSession, isMember } from "@/lib/session";
import { addToCart, useCart } from "@/lib/cart";

export const KIND: Record<string, string> = { bootcamp: "Q Bootcamp", merch: "Q Cart merch", voucher: "Partner voucher", perk: "Perk" };
export const STAGE: Record<string, string> = { start: "Start", scale: "Scale", sustain: "Sustain", all: "Any stage" };

/** The member's Q Points balance, kept fresh after games and redemptions. */
export function useWallet() {
  const { me } = useSession();
  const [w, setW] = useState<any>(null);
  const load = () => (me ? api("/me/wallet").then(setW).catch(() => setW(null)) : Promise.resolve(setW(null)));
  useEffect(() => { load(); }, [me]); // eslint-disable-line react-hooks/exhaustive-deps
  return { w, reload: load };
}

export function PointsPill({ n }: { n: number }) {
  return <Link className="pts" href="/me/#wallet" aria-label={`${n} Q Points`}><i>Q</i>{n.toLocaleString("en-IN")}</Link>;
}

function GiftPicker({ onPick }: { onPick: (m: any | null) => void }) {
  const [q, setQ] = useState(""); const [rows, setRows] = useState<any[]>([]); const [sel, setSel] = useState<any>(null);
  useEffect(() => {
    if (q.trim().length < 2) { setRows([]); return; }
    const t = setTimeout(() => api(`/members?q=${encodeURIComponent(q)}&limit=6`).then(r => setRows(r.items)).catch(() => setRows([])), 250);
    return () => clearTimeout(t);
  }, [q]);
  if (sel) return <div className="meta">Gift to <b>{sel.name}</b> <button type="button" className="small ghost" onClick={() => { setSel(null); onPick(null); }}>Change</button></div>;
  return (<div>
    <label>Gift to a member (optional)</label>
    <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search the directory by name" aria-label="Search members to gift" />
    {rows.length > 0 && <div className="rows" style={{ marginTop: 6 }}>{rows.map(m => <button type="button" key={m.id} className="small ghost" style={{ textAlign: "left" }} onClick={() => { setSel(m); onPick(m); }}>{m.name}<span className="meta"> · {m.headline}</span></button>)}</div>}
  </div>);
}

export function RewardCard({ r, balance, onDone }: { r: any; balance: number | null; onDone: () => void }) {
  const { me } = useSession();
  const cart = useCart();
  const inCart = cart.some(l => l.id === r.id);
  const [open, setOpen] = useState(false); const [gift, setGift] = useState<any>(null); const [note, setNote] = useState("");
  const [res, setRes] = useState<any>(null); const [err, setErr] = useState("");
  const short = balance !== null ? r.cost - balance : 0;
  const redeem = async () => {
    setErr("");
    try { setRes(await api(`/rewards/${r.id}/redeem`, { method: "POST", body: { gift_to: gift?.id || null, message: note } })); onDone(); }
    catch (x: any) { setErr(x.message); }
  };
  return (
    <article className="card">
      <div><span className="chip">{KIND[r.kind] || r.kind}</span>{r.stage !== "all" && <span className="chip g">{STAGE[r.stage]}</span>}</div>
      <h3>{r.title}</h3>
      <p>{r.description}</p>
      {r.partner && <p className="meta">With {r.partner}</p>}
      <div className="act" style={{ alignItems: "center" }}>
        <span className="pts" style={{ pointerEvents: "none" }}><i>Q</i>{r.cost}</span>
        {r.left !== null && r.status === "live" && <span className="meta">{r.left} left</span>}
        <span style={{ flex: 1 }} />
        {r.status !== "live" ? <span className="state soon">Coming Soon</span>
          : !me ? <Link className="btn ghost" href="/join">Join to earn</Link>
          : !isMember(me) ? <span className="chip n">Opens once you're verified</span>
          : r.left === 0 ? <span className="state full">Sold Out</span>
          : short > 0 ? <span className="chip n">{short} more points</span>
          : !open ? <>{<button className="small ghost" disabled={inCart} onClick={() => addToCart({ id: r.id, title: r.title, cost: r.cost })}>{inCart ? "In cart" : "Add to cart"}</button>}<button className="small" onClick={() => setOpen(true)}>{r.giftable ? "Redeem or gift" : "Redeem now"}</button></> : null}
      </div>
      {open && !res && <div className="panel" style={{ padding: 14 }}>
        {r.giftable && <><GiftPicker onPick={setGift} />{gift && <><label htmlFor={`gm${r.id}`}>Message</label><input id={`gm${r.id}`} maxLength={300} value={note} onChange={e => setNote(e.target.value)} placeholder="Thanks for the introduction!" /></>}</>}
        <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}><button className="small" onClick={redeem}>Spend {r.cost} points{gift ? ` on a gift for ${gift.name.split(" ")[0]}` : ""}</button><button className="small ghost" onClick={() => setOpen(false)}>Cancel</button></div>
        {err && <div className="err">{err}</div>}
      </div>}
      {res && <div className="ok">Done. Your code is <span className="voucher">{res.code}</span>. We've emailed it{res.gift_to ? ` and told ${res.gift_to}` : ""}. The hub team will be in touch about delivery.</div>}
    </article>
  );
}

export function WalletPanel() {
  const { w } = useWallet();
  if (!w) return null;
  return (
    <div id="wallet" className="panel" style={{ marginTop: 24 }}>
      <div className="wallet">
        <div className="bal">{w.balance.toLocaleString("en-IN")}<small>Q Points · {w.earned.toLocaleString("en-IN")} earned in total</small></div>
        <div><h3>Your wallet</h3><p className="meta">Earn points for real contributions and spend them in <Link href="/bootcamp">Q Bootcamp</Link> and <Link href="/cart">Q Cart</Link>. Points are kept by QlickStarter's servers and every change is logged.</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><Link className="btn" href="/play">Play today's games</Link><Link className="btn ghost" href="/cart">Spend points</Link></div></div>
      </div>
      <div className="cols" style={{ marginTop: 20 }}>
        <div><h3 style={{ marginBottom: 8 }}>How to earn</h3><div className="earn">{w.rules.map((r: any) => <Link key={r.reason} href={r.link} className={r.done ? "done" : ""}>{r.label}<b>{r.done ? "Done" : `+${r.points}`}</b></Link>)}</div></div>
        <div><h3 style={{ marginBottom: 8 }}>Recent activity</h3>
          <div className="ledger">{w.entries.map((e: any, i: number) => <div key={i}><span>{e.note}</span><b className={e.delta > 0 ? "plus" : "minus"}>{e.delta > 0 ? "+" : ""}{e.delta}</b></div>)}</div>
          {!w.entries.length && <div className="empty">No points yet. {w.can_redeem ? "Play today's World Tour to start." : "Points start once your membership is verified."}</div>}
          {w.redemptions.length > 0 && <><h3 style={{ margin: "18px 0 8px" }}>Rewards and gifts</h3><div className="ledger">{w.redemptions.map((r: any) => <div key={r.id}><span>{r.reward}{r.gift_to && ` · gift to ${r.gift_to}`}{r.gift_from && ` · gift from ${r.gift_from}`}<br /><span className="voucher">{r.code}</span> <span className="chip n">{r.status}</span></span><b className="minus">{r.gift_from ? "" : `-${r.cost}`}</b></div>)}</div></>}
        </div>
      </div>
    </div>
  );
}

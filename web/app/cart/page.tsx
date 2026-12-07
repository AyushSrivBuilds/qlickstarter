"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { clearCart, removeFromCart, useCart } from "@/lib/cart";
import { useSession, isMember } from "@/lib/session";
import NotifyForm from "@/components/NotifyForm";
import PageHero from "@/components/PageHero";
import { RewardCard, useWallet } from "@/components/Rewards";

const TABS: [string, string, string][] = [["bootcamp,perk", "Workshop seats & perks", "Q Bootcamp seats, mentor reviews and member perks."],
  ["merch", "Merchandise & gifts", "Craft from Indian artisan clusters and QlickStarter merchandise, giftable to other members."],
  ["voucher", "Learning & partner vouchers", "Courses, co-working and offers from partners."]];

function Basket({ balance, onDone }: { balance: number | null; onDone: () => void }) {
  const lines = useCart();
  const { me } = useSession();
  const [busy, setBusy] = useState(false); const [out, setOut] = useState<string[]>([]);
  const total = lines.reduce((s, l) => s + l.cost, 0);
  if (!lines.length && !out.length) return null;
  const checkout = async () => {
    setBusy(true); const notes: string[] = [];
    for (const l of lines) {
      try { const r = await api(`/rewards/${l.id}/redeem`, { method: "POST", body: {} }); notes.push(`✓ ${l.title}: code ${r.code}`); removeFromCart(l.id); }
      catch (x: any) { notes.push(`✗ ${l.title}: ${x.message}`); }
    }
    setOut(notes); setBusy(false); onDone();
  };
  return (
    <div className="panel basket" id="basket">
      <h3>Your cart</h3>
      {lines.map(l => <div key={l.id} className="list-row"><span>{l.title}</span><span style={{ display: "flex", gap: 10, alignItems: "center" }}><span className="pts" style={{ pointerEvents: "none" }}><i>Q</i>{l.cost}</span><button className="small ghost" onClick={() => removeFromCart(l.id)} aria-label={`Remove ${l.title}`}>Remove</button></span></div>)}
      {lines.length > 0 && <div className="list-row" style={{ borderBottom: 0 }}><b>Total</b><b>{total.toLocaleString("en-IN")} Q Points</b></div>}
      {lines.length > 0 && (!isMember(me) ? <p className="meta">Redeeming opens once your membership is verified.</p>
        : <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button disabled={busy || (balance !== null && balance < total)} onClick={checkout}>{balance !== null && balance < total ? `You need ${total - balance} more points` : busy ? "Redeeming…" : `Redeem ${lines.length} item${lines.length === 1 ? "" : "s"}`}</button><button className="ghost" onClick={clearCart}>Empty cart</button></div>)}
      {out.length > 0 && <div className="ok" role="status">{out.map(n => <div key={n}>{n}</div>)}<div className="meta">Codes are also in your email and your <Link href="/me/#wallet">wallet</Link>.</div></div>}
      <p className="mini" style={{ marginTop: 8 }}>Balances, prices and stock are checked when you redeem. Q Points have no cash value.</p>
    </div>
  );
}

export default function Cart() {
  const [rows, setRows] = useState<any[] | null>(null); const [tab, setTab] = useState(TABS[0][0]);
  const { w, reload } = useWallet();
  const load = () => api("/rewards").then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, []);
  const shown = (rows || []).filter(r => tab.split(",").includes(r.kind));
  const t = TABS.find(x => x[0] === tab)!;
  return (<>
    <PageHero eyebrow="Q Cart" title="Gifts with a story, rewards that matter." lede="Redeem Q Points for workshop seats, perks and, as makers and partners sign on, craft from Indian artisan clusters. Gift to other members as a thank-you." ctas={[{ href: "/me/#wallet", label: "My Q Points" }, { href: "/play/artisan", label: "Spin the artisan wheel" }]} />
    <section className="wrap section tight">
      <div className="cart-top">
        <div>
          <div className="tabs">{TABS.map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</div>
          <p className="meta" style={{ marginBottom: 14 }}>{t[2]}{w && <> You have <b>{w.balance.toLocaleString("en-IN")}</b> Q Points.</>}</p>
          {!rows ? <p className="meta">Loading…</p> : <div className="grid">{shown.map(r => <RewardCard key={r.id} r={r} balance={w?.balance ?? null} onDone={() => { reload(); load(); }} />)}</div>}
          {rows && !shown.length && <div className="empty">Nothing here yet.</div>}
        </div>
        <Basket balance={w?.balance ?? null} onDone={() => { reload(); load(); }} />
      </div>
      <div className="cols" style={{ marginTop: 32, alignItems: "start" }}>
        <div className="panel"><h3>How Q Cart works</h3>
          <p className="meta">Items marked Coming Soon open as soon as a maker or partner is confirmed; we never list stock we don't have. When you redeem, you get a code like EVERYONE-2027-ABC234 by email and the hub team arranges delivery or your seat. Gifts go only to verified members. If a reward can't be delivered, your points are refunded in full.</p>
          <p className="meta">Want your products here? <Link href="/institutions">Talk to us about partnering</Link>, or <Link href="/innovate/submit?type=enterprise">list your enterprise</Link>.</p></div>
        <div className="panel"><h3>Hear when new items arrive</h3><NotifyForm path="/notify/q-cart" what="new Q Cart items" /></div>
      </div>
    </section>
  </>);
}

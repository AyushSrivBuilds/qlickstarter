"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, fmtDate } from "@/lib/api";
import { useCart } from "@/lib/cart";
import { NAV, RIBBON, type NavItem } from "@/lib/nav";
import { useSession, isMember } from "@/lib/session";
import Logo from "./Logo";
import { BellIcon, CartIcon, Chevron, CloseIcon, MenuIcon, SearchIcon } from "./Icons";
import { PointsPill, useWallet } from "./Rewards";

/** Which primary section a path belongs to. Shared pages (mentors, warehouse) belong to their home section. */
function section(path: string): string {
  const p = path.replace(/\/$/, "") || "/";
  const pre: [string, string][] = [["/discover", "Discover"], ["/community", "Community"], ["/mentors", "Community"], ["/hubs", "Community"], ["/play", "Community"],
    ["/innovate", "Innovate"], ["/opportunities", "Opportunities"], ["/ai-campus", "AI Campus"], ["/bootcamp", "AI Campus"], ["/events", "Events"],
    ["/campaigns", "Events"], ["/jubilee", "Events"], ["/enterprise-2027", "Events"]];
  return pre.find(([k]) => p === k || p.startsWith(k + "/"))?.[1] || "";
}

function useDismiss(open: boolean, close: () => void, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    const onDown = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    document.addEventListener("keydown", onKey); document.addEventListener("pointerdown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onDown); };
  }, [open, close, ref]);
}

function Mega({ item, open, onToggle, onClose, active }: { item: NavItem; open: boolean; onToggle: () => void; onClose: () => void; active: boolean }) {
  const btn = useRef<HTMLButtonElement>(null);
  const id = `mega-${item.label.replace(/\W/g, "").toLowerCase()}`;
  const onKey = (e: React.KeyboardEvent) => { if (e.key === "Escape") { onClose(); btn.current?.focus(); } };
  return (
    <li className={`nav-i ${active ? "on" : ""}`} onKeyDown={onKey}>
      <Link href={item.href} className="nav-l" aria-current={active ? "page" : undefined}>{item.label}</Link>
      <button ref={btn} type="button" className="nav-b" aria-expanded={open} aria-controls={id} aria-label={`${item.label} menu`} onClick={onToggle}><Chevron /></button>
      {open && (
        <div id={id} className="mega" role="region" aria-label={item.label}>
          <div className="mega-in">
            <div className="mega-intro"><b>{item.label}</b><p>{item.intro}</p><Link href={item.href} className="btn ghost small-btn" onClick={onClose}>Explore {item.label}</Link></div>
            {item.groups.map((g, i) => (
              <div key={i} className="mega-g">{g.title && <h4>{g.title}</h4>}
                <ul>{g.links.map(l => <li key={l.href + l.label}><Link href={l.href} onClick={onClose}><span>{l.label}</span>{l.blurb && <small>{l.blurb}</small>}</Link></li>)}</ul></div>))}
          </div>
        </div>)}
    </li>
  );
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<any[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  const load = () => api("/me/notifications").then(setRows).catch(() => {});
  useEffect(() => { load(); const t = setInterval(load, 120000); return () => clearInterval(t); }, []);
  const close = () => setOpen(false);
  useDismiss(open, close, ref);
  const unread = rows.filter(n => !n.read).length;
  const toggle = () => { setOpen(!open); if (!open && unread) api("/me/notifications/read", { method: "POST" }).then(load).catch(() => {}); };
  return (
    <div className="util-w" ref={ref}>
      <button type="button" className="util" aria-expanded={open} aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} onClick={toggle}><BellIcon />{unread > 0 && <span className="badge">{unread > 9 ? "9+" : unread}</span>}</button>
      {open && <div className="pop" role="region" aria-label="Notifications"><b>Notifications</b>
        {rows.slice(0, 8).map(n => <Link key={n.id} href={n.link || "/me"} onClick={close} className={n.read ? "" : "new"}>{n.text}<small>{fmtDate(n.at)}</small></Link>)}
        {!rows.length && <p className="meta">You're all caught up.</p>}
        <Link href="/me" onClick={close} className="more">Open My space</Link></div>}
    </div>
  );
}

function Account() {
  const { me, signOut } = useSession();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);
  useDismiss(open, close, ref);
  if (!me) return null;
  const ini = me.user.name.split(" ").map((w: string) => w[0]).slice(0, 2).join("");
  const links: [string, string][] = [["/me", "My profile"], ["/me/#wallet", "Q Points wallet"], ["/me/learning", "My events & learning"], ["/me/#submissions", "My ideas & ventures"], ["/me/#collaborations", "My collaborations"], ["/community/achievements", "Achievements"]];
  return (
    <div className="util-w" ref={ref}>
      <button type="button" className="avatar-b" aria-expanded={open} aria-label="Account menu" onClick={() => setOpen(!open)}>{ini}</button>
      {open && <div className="pop" role="menu" aria-label="Account">
        <div className="who-s"><b>{me.user.name}</b><small>{me.user.email}</small></div>
        {links.map(([h, l]) => <Link key={h} role="menuitem" href={h} onClick={close}>{l}</Link>)}
        {me.is_admin && <Link role="menuitem" href="/admin" onClick={close}>Administration</Link>}
        <button type="button" role="menuitem" className="linkish" onClick={() => { close(); signOut(); }}>Sign out</button>
      </div>}
    </div>
  );
}

function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  const router = useRouter();
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} className="search-d" onClose={onClose} onClick={e => { if (e.target === ref.current) onClose(); }} aria-label="Search QlickStarter">
      <form className="search-f" onSubmit={e => { e.preventDefault(); if (q.trim()) { onClose(); router.push(`/search?q=${encodeURIComponent(q.trim())}`); } }}>
        <SearchIcon /><input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search people, ventures, workshops, events" aria-label="Search" />
        <button type="button" className="util" aria-label="Close search" onClick={onClose}><CloseIcon /></button>
      </form>
      <div className="search-h"><span className="meta">Try</span>{["AI agents", "Logistics", "Export markets", "Fintech"].map(s => <button key={s} type="button" className="chip-b" onClick={() => { onClose(); router.push(`/search?q=${encodeURIComponent(s)}`); }}>{s}</button>)}</div>
    </dialog>
  );
}

export default function Header() {
  const path = usePathname();
  const { me } = useSession();
  const { w } = useWallet();
  const cart = useCart();
  const [open, setOpen] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const navRef = useRef<HTMLUListElement>(null);
  const current = section(path);
  useEffect(() => { setOpen(null); setDrawer(false); }, [path]);
  useDismiss(!!open, () => setOpen(null), navRef);
  useEffect(() => { document.body.style.overflow = drawer ? "hidden" : ""; }, [drawer]);
  const cartLink = <Link href="/cart" className="util" aria-label={`Q Cart, ${cart.length} item${cart.length === 1 ? "" : "s"}`}><CartIcon />{cart.length > 0 && <span className="badge">{cart.length}</span>}</Link>;
  return (
    <>
      {RIBBON.text && <div className="ribbon"><div className="wrap"><span>◆ {RIBBON.text}</span><Link href={RIBBON.href}>{RIBBON.cta} →</Link></div></div>}
      <header className="top">
        <div className="wrap bar">
          <Link className="brand" href="/" aria-label="QlickStarter home"><Logo /><span>Qlick<b>Starter</b></span></Link>
          <nav aria-label="Main" className="mainnav">
            <ul ref={navRef}>{NAV.map(item => <Mega key={item.label} item={item} active={current === item.label} open={open === item.label}
              onToggle={() => setOpen(open === item.label ? null : item.label)} onClose={() => setOpen(null)} />)}</ul>
          </nav>
          <span className="sp" />
          <div className="utils">
            <button type="button" className="util" aria-label="Search" onClick={() => setSearch(true)}><SearchIcon /></button>
            {cartLink}
            {me ? (<>
              {w && isMember(me) && <PointsPill n={w.balance} />}
              <Notifications />
              <Account />
            </>) : (<>
              <Link href="/login" className="signin">Sign in</Link>
              <Link className="btn join" href="/join">Join now</Link>
            </>)}
            <button type="button" className="util burger" aria-label="Open menu" aria-expanded={drawer} aria-controls="drawer" onClick={() => setDrawer(true)}><MenuIcon /></button>
          </div>
        </div>
      </header>
      {drawer && (
        <div className="drawer-bg" onClick={() => setDrawer(false)}>
          <div id="drawer" className="drawer" role="dialog" aria-modal="true" aria-label="Menu" onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === "Escape") setDrawer(false); }}>
            <div className="drawer-h"><Link className="brand" href="/"><Logo size={28} /><span>Qlick<b>Starter</b></span></Link><button type="button" className="util" aria-label="Close menu" autoFocus onClick={() => setDrawer(false)}><CloseIcon /></button></div>
            <button type="button" className="drawer-s" onClick={() => { setDrawer(false); setSearch(true); }}><SearchIcon /> Search</button>
            {NAV.map(item => (
              <details key={item.label} open={current === item.label}>
                <summary>{item.label}</summary>
                <Link href={item.href} className="drawer-top">{item.label} overview</Link>
                {item.groups.map((g, i) => <div key={i}>{g.title && <h4>{g.title}</h4>}{g.links.map(l => <Link key={l.href + l.label} href={l.href}>{l.label}</Link>)}</div>)}
              </details>))}
            <div className="drawer-f">
              {me ? <><Link href="/me" className="btn ghost">My space</Link><Link href="/cart" className="btn ghost">Q Cart ({cart.length})</Link></>
                : <><Link className="btn" href="/join">Join now</Link><Link className="btn ghost" href="/login">Sign in</Link></>}
            </div>
          </div>
        </div>)}
      <SearchDialog open={search} onClose={() => setSearch(false)} />
    </>
  );
}

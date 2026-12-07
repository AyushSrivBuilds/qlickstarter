"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";

/** "Notify me" / "Register your interest" for things that aren't open yet. One email when it opens; not a newsletter. */
export default function NotifyForm({ path, cta = "Notify me", what, consent }: { path: string; cta?: string; what: string; consent?: string }) {
  const { me } = useSession();
  const [f, setF] = useState({ name: "", email: "", consent: false });
  const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { if (me) setF(x => ({ ...x, name: x.name || me.user.name, email: x.email || me.user.email })); }, [me]);
  if (msg) return <div className="ok" role="status">{msg}</div>;
  const id = path.replace(/\W/g, "");
  return (
    <form className="notify" onSubmit={async e => { e.preventDefault(); setErr(""); setBusy(true); try { setMsg((await api(path, { method: "POST", body: f })).message); } catch (x: any) { setErr(x.message); } finally { setBusy(false); } }}>
      <div className="notify-row">
        <div><label htmlFor={`n${id}`}>Name</label><input id={`n${id}`} required minLength={2} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div>
        <div><label htmlFor={`e${id}`}>Email</label><input id={`e${id}`} type="email" required value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></div>
      </div>
      <label className="check"><input type="checkbox" required checked={f.consent} onChange={e => setF({ ...f, consent: e.target.checked })} /> {consent || `Email me once when ${what} opens. This doesn't sign me up to a newsletter.`}</label>
      <button disabled={busy} style={{ marginTop: 10 }}>{cta}</button>{err && <div className="err">{err}</div>}
    </form>
  );
}

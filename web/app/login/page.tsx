"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";

export default function Login() {
  const [f, setF] = useState({ email: "", password: "", totp: "", remember_device: false });
  const [err, setErr] = useState("");
  const { signIn } = useSession();
  const router = useRouter();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    try { const r = await api("/auth/login", { method: "POST", body: { ...f, totp: f.totp || null } }); await signIn(r.access_token); router.push(r.mfa || r.admin_2fa_required === false ? "/admin" : "/me"); }
    catch (x: any) { setErr(x.message); }
  };
  return (
    <section className="wrap band form">
      <h1>Sign in</h1>
      <form className="panel" onSubmit={submit}>
        <label htmlFor="e">Email</label><input id="e" type="email" required autoComplete="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
        <label htmlFor="p">Password</label><input id="p" type="password" required autoComplete="current-password" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} />
        <label htmlFor="t">Authenticator code (administrators only)</label><input id="t" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" value={f.totp} onChange={e => setF({ ...f, totp: e.target.value })} />
        {f.totp && <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 400 }}><input type="checkbox" style={{ width: "auto" }} checked={f.remember_device} onChange={e => setF({ ...f, remember_device: e.target.checked })} />Trust this device for 30 days (skip the code here). Don't tick this on a shared computer.</label>}
        <button style={{ marginTop: 16 }}>Sign in</button>
        {err && <div className="err">{err}</div>}
        <p className="meta"><Link href="/forgot">Forgot your password?</Link> · <Link href="/join">Create an account</Link></p>
      </form>
    </section>
  );
}

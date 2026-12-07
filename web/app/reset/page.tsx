"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
function Reset() {
  const token = useSearchParams().get("token") || "";
  const [pw, setPw] = useState(""); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  if (msg) return <div className="ok">{msg} <Link href="/login">Sign in</Link></div>;
  return (
    <form className="panel" onSubmit={async e => { e.preventDefault(); setErr(""); try { setMsg((await api("/auth/reset-password", { method: "POST", body: { token, password: pw } })).message); } catch (x: any) { setErr(x.message); } }}>
      <label htmlFor="p">New password (at least 10 characters)</label><input id="p" type="password" required minLength={10} autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} />
      <button style={{ marginTop: 16 }}>Update password</button>{err && <div className="err">{err}</div>}
    </form>
  );
}
export default function Page() { return <section className="wrap band form"><h1>Choose a new password</h1><Suspense><Reset /></Suspense></section>; }

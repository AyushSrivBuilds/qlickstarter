"use client";
import { useState } from "react";
import { api } from "@/lib/api";
export default function Forgot() {
  const [email, setEmail] = useState(""); const [msg, setMsg] = useState("");
  return (
    <section className="wrap band form"><h1>Reset your password</h1>
      <form className="panel" onSubmit={async e => { e.preventDefault(); try { setMsg((await api("/auth/forgot-password", { method: "POST", body: { email } })).message); } catch (x: any) { setMsg(x.message); } }}>
        <label htmlFor="e">Email</label><input id="e" type="email" required value={email} onChange={e => setEmail(e.target.value)} />
        <button style={{ marginTop: 16 }}>Send reset link</button>{msg && <div className="ok">{msg}</div>}
      </form></section>
  );
}

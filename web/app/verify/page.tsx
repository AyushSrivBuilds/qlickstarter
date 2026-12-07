"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";

function Verify() {
  const token = useSearchParams().get("token");
  const { refresh } = useSession();
  const [msg, setMsg] = useState("Verifying…"); const [ok, setOk] = useState(false);
  useEffect(() => {
    if (!token) { setMsg("This link is missing its token."); return; }
    api("/auth/verify-email", { method: "POST", body: { token } }).then(r => { setOk(true); setMsg(r.message); refresh(); }).catch(e => setMsg(e.message));
  }, [token, refresh]);
  return <div className={ok ? "ok" : "lock"}>{msg} {ok && <Link href="/login">Sign in</Link>}</div>;
}
export default function Page() { return <section className="wrap band form"><h1>Verify your email</h1><Suspense><Verify /></Suspense></section>; }

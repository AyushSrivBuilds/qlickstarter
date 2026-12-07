"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";

function Unsub() {
  const token = useSearchParams().get("token") || "";
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  // A button, not an automatic call, so email link scanners can't unsubscribe people by accident.
  const go = async () => { try { setMsg((await api("/digest/unsubscribe", { method: "POST", body: { token } })).message); } catch (x: any) { setErr(x.message); } };
  return (
    <section className="wrap band" style={{ maxWidth: 620 }}>
      <h1>Weekly digest</h1>
      {msg ? <div className="ok">{msg}</div> : <><p>Stop receiving the weekly QlickStarter digest?</p><button onClick={go} disabled={!token}>Unsubscribe</button>{err && <div className="err">{err}</div>}</>}
    </section>
  );
}
export default function Page() { return <Suspense><Unsub /></Suspense>; }

"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, fmtDate } from "@/lib/api";
import PageHero from "@/components/PageHero";

function Verify() {
  const sp = useSearchParams(); const router = useRouter();
  const code = sp.get("code") || "";
  const [c, setC] = useState(code); const [res, setRes] = useState<any>(null); const [err, setErr] = useState("");
  useEffect(() => { setRes(null); setErr(""); if (code) api(`/certificates/${encodeURIComponent(code)}`).then(setRes).catch(() => setErr("No valid certificate has this code.")); }, [code]);
  return (<>
    <form className="tools" style={{ maxWidth: 560 }} onSubmit={e => { e.preventDefault(); router.push(`/ai-campus/certificate?code=${encodeURIComponent(c.trim())}`); }}>
      <input className="q" value={c} onChange={e => setC(e.target.value)} placeholder="QS-XXXXXXXXXX" aria-label="Certificate code" /><button>Verify</button></form>
    {res && <div className="panel cert"><span className="eyebrow">Verified · {res.kind}</span><h2>{res.name}</h2><p className="lede">attended <b>{res.program}</b></p><p className="meta">Issued {fmtDate(res.issued_at)} · Code {res.code}</p><p className="mini">{res.note}</p></div>}
    {err && <div className="err">{err}</div>}
  </>);
}
export default function Page() {
  return (<>
    <PageHero eyebrow="AI Campus" title="Verify a certificate" lede="Enter the code printed on a QlickStarter completion certificate." crumbs={[["/ai-campus", "AI Campus"]]} />
    <section className="wrap section tight"><Suspense><Verify /></Suspense></section>
  </>);
}

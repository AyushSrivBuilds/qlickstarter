"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useSession, isMember } from "@/lib/session";
import Gate from "@/components/Gate";
import { PointsPill, useWallet } from "@/components/Rewards";

function WorldTour({ onScore }: { onScore: () => void }) {
  const [s, setS] = useState<any>(null); const [ans, setAns] = useState<Record<number, string>>({});
  const [res, setRes] = useState<any>(null); const [err, setErr] = useState("");
  const start = async () => { setErr(""); try { const r = await api("/play/world-tour/start", { method: "POST" }); r.finished ? setRes(r) : setS(r); } catch (x: any) { setErr(x.message); } };
  const finish = async () => { setErr(""); try { setRes(await api("/play/world-tour/finish", { method: "POST", body: { answers: ans } })); onScore(); } catch (x: any) { setErr(x.message); } };
  if (res) return (
    <div className="panel quiz">
      <h3>{res.points !== undefined ? `You scored ${res.score} of 5 and earned ${res.points} points` : `Today's tour is done: ${res.score} of 5`}</h3>
      <p className="meta">A new tour opens at midnight India time.</p>
      {res.results.map((r: any) => <div key={r.id} className="res"><span style={{ fontSize: 22 }}>{r.flag}</span><div style={{ flex: 1 }}>{r.prompt}<div className="meta">{r.correct ? <span className="y">✓ {r.answer}</span> : <><span className="n">✗ {r.given || "No answer"}</span> · {r.answer}</>}</div></div></div>)}
    </div>);
  if (!s) return (
    <div className="panel"><h3>World Tour quiz</h3><p className="meta">Five questions on capitals, currencies, languages and food across 16 countries where our members live and trade. 10 points for each right answer, one tour a day.</p>
      <button onClick={start}>Start today's tour</button>{err && <div className="err">{err}</div>}</div>);
  const all = s.questions.every((q: any) => ans[q.id]);
  return (
    <div className="panel quiz">
      <h3>Today's World Tour</h3>
      {s.questions.map((q: any, n: number) => (
        <div key={q.id} className="q"><div style={{ display: "flex", gap: 10, alignItems: "center" }}><span className="f">{q.flag}</span><b>{n + 1}. {q.prompt}</b></div>
          <div className="opt" role="radiogroup" aria-label={q.prompt}>{q.options.map((o: string) => <button key={o} type="button" role="radio" aria-checked={ans[q.id] === o} className={ans[q.id] === o ? "on" : ""} onClick={() => setAns({ ...ans, [q.id]: o })}>{o}</button>)}</div></div>))}
      <button style={{ marginTop: 16 }} disabled={!all} onClick={finish}>{all ? "Submit answers" : "Answer all five to submit"}</button>{err && <div className="err">{err}</div>}
    </div>);
}

function Leaderboard({ tick }: { tick: number }) {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { api("/play/leaderboard").then(setRows).catch(() => {}); }, [tick]);
  return (<div className="panel"><h3>Top contributors</h3><p className="meta">Points earned in this hub. Spending doesn't lower your rank. Hidden profiles aren't listed.</p>
    <div className="lb">{rows.map(r => <div key={r.id} className={r.me ? "me" : ""}><span>{r.rank}</span><span>{r.name}{r.me && " (you)"}</span><b>{r.points}</b></div>)}</div>
    {!rows.length && <div className="empty">Be the first on the board.</div>}</div>);
}

export default function Play() {
  const { me } = useSession();
  const { w, reload } = useWallet();
  const [tick, setTick] = useState(0);
  const [today, setToday] = useState<any>(null);
  useEffect(() => { if (isMember(me)) api("/play/today").then(setToday).catch(() => {}); }, [me, tick]);
  const scored = () => { reload(); setTick(t => t + 1); };
  return (<>
    <section className="hero"><div className="wrap band">
      <p className="k">Rewards and Play</p>
      <h1>Play a little, build a lot</h1>
      <p>Daily games that take two minutes, and Q Points for the things that really move the network: publishing ideas, mentoring, showing up. Spend them on Q Bootcamp seats and Q Cart rewards.</p>
      <div className="cta">{w && <PointsPill n={w.balance} />}<Link className="btn ghost" style={{ color: "#fff", borderColor: "#5C7194" }} href="/enterprise-2027">Everyone is an Enterprise 2027</Link></div>
    </div></section>
    <section className="wrap band">
      <Gate what="play and earn Q Points">
        <div className="cols" style={{ alignItems: "start" }}>
          <div><WorldTour onScore={scored} /></div>
          <div className="rows" style={{ alignContent: "start" }}>
            <div className="panel"><h3>Artisan cluster wheel</h3><p className="meta">Spin to discover one of 16 Indian craft clusters with a Geographical Indication, and find gift ideas from its makers. 15 points for your first spin each day.</p>
              <Link className="btn" href="/play/artisan">{today?.artisan_wheel?.played ? "See today's cluster" : "Spin the wheel"}</Link></div>
            <Leaderboard tick={tick} />
          </div>
        </div>
      </Gate>
      <div className="panel" style={{ marginTop: 24 }}><h3>Where points come from</h3>
        <p className="meta">Games are capped at one play a day. Most points come from contributions that someone else confirms: a moderator publishing your idea, an admin marking your attendance, or a mentee confirming your call. That keeps the leaderboard honest. <Link href="/me/#wallet">See your wallet</Link>.</p></div>
    </section>
  </>);
}

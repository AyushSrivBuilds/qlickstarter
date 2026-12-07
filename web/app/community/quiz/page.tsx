"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fmtIST } from "@/lib/api";
import { useSession, isMember } from "@/lib/session";
import Gate from "@/components/Gate";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
import { useWallet } from "@/components/Rewards";

/** One quiz run: categories and challenges share it. The server holds the answers and scores each play. */
function Run({ start, finish, title, onDone, onClose }: { start: string; finish: string; title: string; onDone: () => void; onClose: () => void }) {
  const [s, setS] = useState<any>(null); const [ans, setAns] = useState<Record<number, string>>({});
  const [res, setRes] = useState<any>(null); const [err, setErr] = useState("");
  useEffect(() => { api(start, { method: "POST" }).then(r => r.finished ? setRes(r) : setS(r)).catch(x => setErr(x.message)); }, [start]);
  const submit = async () => { setErr(""); try { setRes(await api(finish, { method: "POST", body: { answers: ans } })); onDone(); } catch (x: any) { setErr(x.message); } };
  if (err) return <div className="panel"><div className="err">{err}</div><button className="ghost small" style={{ marginTop: 10 }} onClick={onClose}>Back</button></div>;
  if (res) return (
    <div className="panel quiz" aria-live="polite">
      <h3>{res.points !== undefined ? `${res.score} of ${res.of || 5} correct${res.points ? ` · +${res.points} Q Points` : ""}` : `Already played: ${res.score} correct`}</h3>
      {res.points === 0 && res.score > 0 && <p className="meta">No points this time: today's quiz points limit has been reached. Your score still counts on the leaderboard.</p>}
      {res.ms !== undefined && <p className="meta">Time: {Math.round(res.ms / 1000)} seconds</p>}
      {res.results.map((r: any) => <div key={r.id} className="res"><span className={r.correct ? "y" : "n"}>{r.correct ? "✓" : "✗"}</span><div style={{ flex: 1 }}><b>{r.prompt}</b>
        <div className="meta">{r.correct ? r.answer : <>You said {r.given || "nothing"} · Answer: {r.answer}</>}</div>{r.explain && <div className="meta">{r.explain}</div>}</div></div>)}
      {res.next && <div className="why" style={{ marginTop: 14 }}><b>{res.next.label}</b><br />{res.next.text} <Link href={res.next.href}>Open →</Link></div>}
      <button className="ghost small" style={{ marginTop: 14 }} onClick={onClose}>Back to Q Quiz</button>
    </div>);
  if (!s) return <p className="meta">Loading…</p>;
  const all = s.questions.every((q: any) => ans[q.id]);
  return (
    <div className="panel quiz"><h3>{title}</h3>
      {s.questions.map((q: any, n: number) => (
        <div key={q.id} className="q"><b>{n + 1}. {q.prompt}</b>
          <div className="opt" role="radiogroup" aria-label={q.prompt}>{q.options.map((o: string) => <button key={o} type="button" role="radio" aria-checked={ans[q.id] === o} className={ans[q.id] === o ? "on" : ""} onClick={() => setAns({ ...ans, [q.id]: o })}>{o}</button>)}</div></div>))}
      <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}><button disabled={!all} onClick={submit}>{all ? "Submit answers" : `Answer all ${s.questions.length} to submit`}</button><button className="ghost" onClick={onClose}>Cancel</button></div>
    </div>);
}

export default function QQuiz() {
  const { me } = useSession();
  const { reload } = useWallet();
  const [ov, setOv] = useState<any>(null);
  const [run, setRun] = useState<{ start: string; finish: string; title: string } | null>(null);
  const [hist, setHist] = useState<any[]>([]);
  const load = () => { api("/quiz").then(setOv).catch(() => {}); if (isMember(me)) api("/quiz/history").then(setHist).catch(() => {}); };
  useEffect(load, [me]); // eslint-disable-line react-hooks/exhaustive-deps
  const done = () => { reload(); load(); };
  const feat = ov?.categories.find((c: any) => c.key === ov.featured);
  return (<>
    <PageHero eyebrow="Community · Games & Challenges" title="Q Quiz" lede="Five questions, an explanation for every answer, and something new each day. Earn Q Points for finished quizzes, climb the leaderboard and take on timed challenges." crumbs={[["/community", "Community"]]} />
    <section className="wrap section tight">
      <SubNav section="Community" />
      <Gate what="play Q Quiz and earn Q Points">
        {run ? <Run key={run.start} {...run} onDone={done} onClose={() => { setRun(null); load(); }} /> : ov && <>
          {feat && <div className="points-band" style={{ marginBottom: 28 }}><div><span className="eyebrow">Today's featured quiz</span><h2>{feat.label}</h2>
            <p className="meta">{feat.ai ? "AI quizzes connect to AI Campus: finish one and we'll suggest a workshop to go deeper." : "A new featured category every day."}</p></div>
            <div><button disabled={feat.played_today} onClick={() => setRun({ start: `/quiz/${feat.key}/start`, finish: `/quiz/${feat.key}/finish`, title: feat.label })}>{feat.played_today ? `Played today: ${feat.score}/${ov.quiz_length}` : "Play the featured quiz"}</button></div></div>}
          {ov.challenges.length > 0 && <><h2 style={{ marginBottom: 12 }}>Challenges</h2><div className="rows" style={{ marginBottom: 28 }}>{ov.challenges.map((c: any) => (
            <div key={c.id} className="list-row"><div><b>{c.title}</b> <span className={`state ${c.phase === "live" ? "open" : c.phase === "upcoming" ? "soon" : "done"}`}>{c.phase === "live" ? "Live" : c.phase === "upcoming" ? "Upcoming" : "Completed"}</span>
              <div className="meta">{c.category_label} · {c.phase === "upcoming" ? `opens ${fmtIST(c.starts_at)}` : `ends ${fmtIST(c.ends_at)}`} · same questions for everyone, ties go to the fastest</div></div>
              {c.phase === "live" ? <button className="small" onClick={() => setRun({ start: `/quiz/challenges/${c.id}/start`, finish: `/quiz/challenges/${c.id}/finish`, title: c.title })}>Take the challenge</button>
                : c.phase === "closed" ? <Link className="btn ghost small-btn" href={`/community/leaderboards?challenge=${c.id}`}>Results</Link> : null}</div>))}</div></>}
          <h2 style={{ marginBottom: 12 }}>Categories</h2>
          <div className="grid">{ov.categories.map((c: any) => (
            <article key={c.key} className="card"><div>{c.ai && <span className="chip">AI Campus</span>}{c.played_today && <span className="chip n">Played today: {c.score}/{ov.quiz_length}</span>}</div><h3>{c.label}</h3><p>{c.questions} questions in the bank, 5 per quiz.</p>
              <div className="act"><button className="small" disabled={c.played_today} onClick={() => setRun({ start: `/quiz/${c.key}/start`, finish: `/quiz/${c.key}/finish`, title: c.label })}>{c.played_today ? "Back tomorrow" : "Play"}</button></div></article>))}
            <article className="card"><div><span className="chip g">Daily game</span>{ov.world_tour.played_today && <span className="chip n">Played today</span>}</div><h3>World Tour</h3><p>Capitals, currencies and food of 16 countries where members live and trade.</p><div className="act"><Link className="btn small-btn" href="/play">Play</Link></div></article>
          </div>
          {hist.length > 0 && <><h2 style={{ margin: "32px 0 12px" }}>Your quiz history</h2><div className="ledger">{hist.slice(0, 12).map((h, i) => <div key={i}><span>{h.label} · {h.day === "challenge" ? "Challenge" : h.day}</span><b>{h.score}/{h.of}</b></div>)}</div></>}
        </>}
      </Gate>
      <div className="panel" style={{ marginTop: 28 }}><h3>Fair play</h3><p className="meta">Each category can be played once a day and resets at midnight India time. Quiz points are capped each day, and answers are checked on our servers, so refreshing or replaying never earns twice. <Link href="/community/achievements">See achievements</Link>.</p></div>
    </section>
  </>);
}

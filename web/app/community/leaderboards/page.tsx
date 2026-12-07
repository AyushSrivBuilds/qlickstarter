"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import Gate from "@/components/Gate";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";

function Boards() {
  const ch = useSearchParams().get("challenge");
  const [pts, setPts] = useState<any[]>([]); const [quiz, setQuiz] = useState<any[]>([]); const [c, setC] = useState<any>(null);
  useEffect(() => {
    api("/play/leaderboard").then(setPts).catch(() => {});
    api("/quiz/leaderboard?days=7").then(setQuiz).catch(() => {});
    if (ch) api(`/quiz/challenges/${ch}/leaderboard`).then(setC).catch(() => {});
  }, [ch]);
  return (<>
    {c && <div className="panel" style={{ marginBottom: 24 }}><h3>{c.challenge.title}</h3><div className="lb">{c.rows.map((r: any) => <div key={r.rank} className={r.me ? "me" : ""}><span>{r.rank}</span><span>{r.name}{r.winner && " ◆ winner"}</span><b>{r.score} · {r.seconds}s</b></div>)}</div>{!c.rows.length && <div className="empty">No entries.</div>}</div>}
    <div className="cols" style={{ alignItems: "start" }}>
      <div className="panel"><h3>Top contributors</h3><p className="meta">Q Points earned in this hub. Spending points doesn't lower your rank.</p>
        <div className="lb">{pts.map(r => <div key={r.id} className={r.me ? "me" : ""}><span>{r.rank}</span><span>{r.name}{r.me && " (you)"}</span><b>{r.points}</b></div>)}</div>{!pts.length && <div className="empty">Be the first on the board.</div>}</div>
      <div className="panel"><h3>Quiz champions this week</h3><p className="meta">Correct answers in Q Quiz and World Tour over the last seven days.</p>
        <div className="lb">{quiz.map(r => <div key={r.id} className={r.me ? "me" : ""}><span>{r.rank}</span><span>{r.name}{r.me && " (you)"}</span><b>{r.correct}</b></div>)}</div>{!quiz.length && <div className="empty">No quizzes played this week yet.</div>}</div>
    </div>
    <p className="meta" style={{ marginTop: 14 }}>Members who hide their profile aren't listed by name.</p>
  </>);
}
export default function Page() {
  return (<>
    <PageHero eyebrow="Community · Games & Challenges" title="Leaderboards" lede="Recognition for the members who contribute, learn and play the most." crumbs={[["/community", "Community"]]} />
    <section className="wrap section tight"><SubNav section="Community" /><Gate what="see the leaderboards"><Suspense><Boards /></Suspense></Gate></section>
  </>);
}

"use client";
import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Directory from "@/components/Directory";
import Gate from "@/components/Gate";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";

const PEOPLE: [string, string, string][] = [["Alumni Network", "Find alumni by batch, sector and city.", "/community/alumni"], ["Founders & Entrepreneurs", "People building companies.", "/community/founders"],
  ["Industry Leaders", "Leaders who hire, partner and invest.", "/community/leaders"], ["Mentors & Experts", "Book a 15 to 45 minute call on one topic.", "/community/mentors"],
  ["Students", "Fresh talent for projects and ventures.", "/community/students"], ["Groups & Chapters", "Partner hubs and chapters worldwide.", "/community/groups"]];
const GAMES: [string, string, string][] = [["Q Quiz", "Daily quizzes on AI, trade, business and heritage, plus timed challenges.", "/community/quiz"],
  ["Leaderboards", "Top contributors and quiz champions in your hub.", "/community/leaderboards"], ["Achievements", "Badges for learning, building and collaborating.", "/community/achievements"]];

function Search() {
  const q = useSearchParams().get("q");
  if (!q) return null; // keeps old /community?q= links working
  return <div style={{ marginTop: 32 }}><h2 style={{ marginBottom: 12 }}>Directory results</h2><Gate what="browse the member directory"><Directory q={q} /></Gate></div>;
}

export default function Community() {
  return (<>
    <PageHero eyebrow="Community" title="The right connection changes everything." lede="Alumni, founders, industry leaders, mentors and students. Verified members, private by default, with introductions only when the other side says yes." ctas={[{ href: "/join", label: "Join the community" }, { href: "/community/mentors", label: "Find a mentor" }]} />
    <section className="wrap section tight">
      <SubNav section="Community" />
      <Suspense><Search /></Suspense>
      <h2 style={{ margin: "28px 0 16px" }}>People</h2>
      <div className="stack3">{PEOPLE.map(([t, d, h]) => <Link key={h} href={h} className="journey"><h3 style={{ fontSize: 19 }}>{t}</h3><p>{d}</p><span className="go">Open →</span></Link>)}</div>
      <h2 style={{ margin: "44px 0 16px" }}>Games & Challenges</h2>
      <div className="stack3">{GAMES.map(([t, d, h]) => <Link key={h} href={h} className="journey"><h3 style={{ fontSize: 19 }}>{t}</h3><p>{d}</p><span className="go">Open →</span></Link>)}</div>
      <div className="panel" style={{ marginTop: 32 }}><h3>How introductions work</h3><p className="meta">Send a short note through QlickStarter. Contact details are shared only if the other person accepts. Hidden profiles never appear, and each member decides who sees each field. <Link href="/guidelines">Community guidelines</Link>.</p></div>
    </section>
  </>);
}

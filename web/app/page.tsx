"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fmtIST } from "@/lib/api";
import OppCard from "@/components/OppCard";
import ProgramCard from "@/components/ProgramCard";

const JOURNEYS = [
  { n: "Learn", t: "Learn AI", d: "Hands-on workshops, from AI literacy to building your first agent.", href: "/ai-campus", go: "Explore AI Campus" },
  { n: "Discover", t: "Discover ventures", d: "Meet founders and the ideas they are turning into companies.", href: "/discover/ventures", go: "See ventures" },
  { n: "Build", t: "Build together", d: "Find expertise and collaborators for the project you care about.", href: "/innovate", go: "Start building" },
  { n: "Connect", t: "Grow your network", d: "Alumni, industry leaders and mentors who open the right doors.", href: "/community", go: "Explore the community" },
];
const LOOP = ["Join", "Learn", "Build", "Showcase", "Collaborate", "Earn Q Points", "Redeem", "Return"];

export default function Home() {
  const [progs, setProgs] = useState<any[]>([]);
  const [ventures, setVentures] = useState<any[]>([]);
  const [ideas, setIdeas] = useState<any[]>([]);
  const [needs, setNeeds] = useState(0);
  const [events, setEvents] = useState<any[]>([]);
  const [quiz, setQuiz] = useState<any>(null);
  const [rules, setRules] = useState<any[]>([]);
  const [cart, setCart] = useState<any[]>([]);
  useEffect(() => {
    api("/programs?featured=true").then(setProgs).catch(() => {});
    api("/opportunities?type=startup,enterprise&limit=4").then(r => setVentures(r.items)).catch(() => {});
    api("/opportunities?type=idea,project&limit=3").then(r => setIdeas(r.items)).catch(() => {});
    api("/needs?limit=1").then(r => setNeeds(r.total)).catch(() => {});
    api("/events").then(r => setEvents(r.filter((e: any) => e.status === "open" && new Date(e.starts_at) > new Date()).slice(0, 3))).catch(() => {});
    api("/quiz").then(setQuiz).catch(() => {});
    api("/points/rules").then(setRules).catch(() => {});
    api("/rewards?kind=merch,voucher").then(r => setCart(r.filter((x: any) => x.status === "live").slice(0, 3))).catch(() => {});
  }, []);
  const pick = (k: string) => rules.find(r => r.reason === k)?.points;
  const featured = quiz?.categories.find((c: any) => c.key === quiz.featured);
  const live = quiz?.challenges.filter((c: any) => c.phase === "live") || [];
  return (
    <>
      {/* 1. Hero and ecosystem positioning */}
      <section className="home-hero">
        <div className="wrap">
          <div>
            <span className="eyebrow">A global alumni–industry innovation ecosystem</span>
            <h1>Great connections. Greater possibilities.</h1>
            <p className="lede">Discover people, ideas and opportunities. Learn practical AI skills, collaborate across industries and build solutions that make a difference.</p>
            <div className="cta"><Link className="btn light" href="/join">Join the ecosystem</Link><Link className="btn outline" href="/discover">Explore opportunities</Link></div>
            <div className="pillars"><span>Connect</span><span>Learn</span><span>Innovate</span><span>Collaborate</span><span>Grow</span></div>
          </div>
          <div className="collage" aria-hidden="true">
            <div><i>◎</i><b>AI Campus</b><small>Learn AI. Build agents.</small></div>
            <div><i>◇</i><b>Innovation Warehouse</b><small>Ideas looking for builders</small></div>
            <div><i>⟡</i><b>Community</b><small>Alumni, founders, industry</small></div>
            <div><i>Q</i><b>Q Points</b><small>Earned for real contributions</small></div>
          </div>
        </div>
      </section>
      <section className="wrap section tight">
        <div className="section-h"><div><span className="eyebrow">Where ambition meets opportunity</span><h2>Four ways in</h2></div></div>
        <div className="journeys">{JOURNEYS.map(j => (
          <Link key={j.href} href={j.href} className="journey"><span className="n">{j.n}</span><h3>{j.t}</h3><p>{j.d}</p><span className="go">{j.go} →</span></Link>))}</div>
      </section>

      {/* 2. Diamond Jubilee campaign */}
      <section className="gold-band">
        <div className="wrap section split">
          <div>
            <span className="eyebrow">◆ IIFT Diamond Jubilee 2026–27</span>
            <h2 style={{ color: "#fff" }}>Generations of impact, one growing network.</h2>
            <p className="lede" style={{ color: "var(--on-navy)" }}>QlickStarter's first partner community is preparing a Diamond Jubilee programme with alumni and industry: welcoming the Class of 2026, thanking the companies that hire and mentor, and building toward the 60th Convocation.</p>
            <div className="cta" style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 18 }}><Link className="btn goldbtn" href="/campaigns/diamond-jubilee">Explore the initiative</Link><Link className="btn outline" href="/campaigns/diamond-jubilee#signup">Welcome the Class of 2026</Link></div>
          </div>
          <div className="rows">
            {["Welcome the Class of 2026 into the alumni network", "Thank industry partners who hire, mentor and teach", "Nominate CXOs for conversations with members", "Student AI Campus challenge and business bootcamps"].map(t => <div key={t} className="panel" style={{ background: "#ffffff0d", borderColor: "#ffffff26", color: "#fff" }}>◆ {t}</div>)}
            <p className="meta" style={{ color: "var(--on-navy)" }}>Dates and details are published here once they are confirmed with the institute.</p>
          </div>
        </div>
      </section>

      {/* 3. AI Campus and featured Q Bootcamps */}
      <section className="wrap section">
        <div className="feature">
          <div>
            <span className="eyebrow">AI Campus · Flagship</span>
            <h2>Learn AI. Build something real.</h2>
            <p className="lede">From AI literacy to your first working agent, develop practical skills for your profession. No coding background is needed for beginner workshops.</p>
            <ul className="ticks">
              <li><b>AI Literacy</b> · fundamentals, prompting and responsible use</li>
              <li><b>AI for Business</b> · strategy, use cases and governance</li>
              <li><b>AI Agent Building</b> · tools, knowledge and human approval</li>
              <li><b>AI Entrepreneurship</b> · validate and prototype AI ventures</li>
            </ul>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 18 }}><Link className="btn" href="/ai-campus">Explore AI Campus</Link><Link className="btn ghost" href="/ai-campus/bootcamp">Q Bootcamp</Link></div>
          </div>
          <div className="rows">{progs.map(p => <ProgramCard key={p.id} p={p} />)}
            {!progs.length && <div className="empty">Programmes are loading.</div>}</div>
        </div>
      </section>

      {/* 4. Featured startups and ventures */}
      <section className="alt"><div className="wrap section">
        <div className="section-h"><div><span className="eyebrow">Startups & Ventures</span><h2>Ideas shaping tomorrow.</h2><p>Ventures from the network, with the stage they're at and the help they need.</p></div><Link className="btn ghost" href="/discover/ventures">See all ventures</Link></div>
        <div className="grid">{ventures.map(o => <OppCard key={o.id} o={o} />)}</div>
        {!ventures.length && <div className="empty">Be one of the first ventures featured here. <Link href="/innovate/submit?type=startup">Showcase your startup</Link>; every listing is reviewed before it goes live.</div>}
      </div></section>

      {/* 5. Innovation Warehouse */}
      <section className="wrap section">
        <div className="section-h"><div><span className="eyebrow">Innovation Warehouse · Flagship</span><h2>Bring an idea. Find the people to build it.</h2><p>Ideas and projects that need skills, mentors, pilots or partners.{needs > 0 && ` ${needs} open request${needs === 1 ? "" : "s"} for help right now.`}</p></div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><Link className="btn" href="/innovate/submit">Submit an idea</Link><Link className="btn ghost" href="/innovate/projects">Explore the warehouse</Link></div></div>
        <div className="grid">{ideas.map(o => <OppCard key={o.id} o={o} />)}</div>
        {!ideas.length && <div className="empty">The warehouse is open for its first ideas. <Link href="/innovate/submit">Submit yours</Link> and find collaborators.</div>}
      </section>

      {/* 6. Community and industry connections */}
      <section className="alt"><div className="wrap section">
        <div className="section-h"><div><span className="eyebrow">Community</span><h2>The right connection changes everything.</h2><p>Verified members, private by default. Introductions happen only when the other side says yes.</p></div><Link className="btn ghost" href="/community">Explore the community</Link></div>
        <div className="stack3">
          {[["Alumni Network", "Find alumni by batch, sector and city.", "/community/alumni"], ["Mentors & Experts", "Book a short call on a topic that matters to you.", "/community/mentors"],
            ["Industry Leaders", "Connect with leaders who hire, partner and invest.", "/community/leaders"], ["Founders & Entrepreneurs", "Meet people building companies.", "/community/founders"],
            ["Students", "Bring fresh talent into projects and ventures.", "/community/students"], ["Groups & Chapters", "Partner hubs and chapters around the world.", "/community/groups"]].map(([t, d, h]) => (
            <Link key={h} href={h} className="journey"><h3 style={{ fontSize: 19 }}>{t}</h3><p>{d}</p><span className="go">Open →</span></Link>))}
        </div>
      </div></section>

      {/* 7. Upcoming events and CXO conversations */}
      <section className="wrap section">
        <div className="section-h"><div><span className="eyebrow">Events</span><h2>Conversations that inspire action.</h2><p>Workshops, campaigns, CXO conversations and community events.</p></div><Link className="btn ghost" href="/events">View all events</Link></div>
        <div className="cols" style={{ alignItems: "start" }}>
          <div className="rows">{events.map(e => (
            <Link key={e.id} href={e.program_id ? "/ai-campus/workshops" : "/events"} className="ev" style={{ textDecoration: "none", color: "inherit" }}><div className="d">{new Date(e.starts_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}<small>{e.kind}</small></div><div><h3>{e.title}</h3><div className="meta">{fmtIST(e.starts_at)} · {e.format} {e.location}</div></div><span className="state open">Registration Open</span></Link>))}
            {!events.length && <div className="empty">New events are announced here first. <Link href="/events">See the events calendar</Link>.</div>}</div>
          <div className="panel" style={{ padding: 26 }}><span className="eyebrow">CXO Conversations</span><h3>Leaders on what's next</h3><p className="meta">Candid conversations with leaders across trade, technology and industry. Guests are invited or nominated by members, and every nominee agrees before anything is published.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}><Link className="btn" href="/events/nominate">Nominate a speaker</Link><Link className="btn ghost" href="/events/cxo-conversations">CXO Conversations</Link></div></div>
        </div>
      </section>

      {/* 8. Q Quiz and community challenges */}
      <section className="alt"><div className="wrap section split">
        <div><span className="eyebrow">Q Quiz · Games & Challenges</span><h2>Five questions. Two minutes. Something new.</h2>
          <p className="lede">Daily quizzes across AI, trade, business, entrepreneurship and IIFT heritage, with explanations for every answer, timed challenges and leaderboards.</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 18 }}><Link className="btn" href="/community/quiz">Play Q Quiz</Link><Link className="btn ghost" href="/community/leaderboards">Leaderboards</Link></div></div>
        <div className="rows">
          {featured && <Link href="/community/quiz" className="journey"><span className="n">Today's featured quiz</span><h3>{featured.label}</h3><p>{featured.ai ? "Finish it and we'll suggest an AI Campus workshop to go deeper." : "Five questions with explanations, once a day."}</p><span className="go">Play →</span></Link>}
          {live.map((c: any) => <Link key={c.id} href="/community/quiz" className="journey"><span className="n">Live challenge</span><h3>{c.title}</h3><p>{c.category_label} · ends {fmtIST(c.ends_at)}</p><span className="go">Take the challenge →</span></Link>)}
          <Link href="/play" className="journey"><span className="n">Daily game</span><h3>World Tour</h3><p>Capitals, currencies and food of 16 countries where members live and trade.</p><span className="go">Play →</span></Link>
        </div>
      </div></section>

      {/* 9. Q Points and participation benefits */}
      <section className="wrap section">
        <div className="points-band">
          <div><span className="eyebrow">Q Points</span><h2>Contribute more. Earn more. Get more.</h2>
            <p className="lede">Q Points reward the things that make the network stronger, confirmed by someone else: finishing a workshop, getting a project approved, a collaboration accepted, a mentoring call completed.</p>
            <div className="loop" aria-label="How QlickStarter works">{LOOP.map((s, i) => <span key={s}>{s}{i < LOOP.length - 1 && <i aria-hidden="true"> →</i>}</span>)}</div></div>
          <div className="earn">{[["agent_bootcamp_completed", "Complete an agent bootcamp"], ["idea_published", "Approved project showcase"], ["collab_milestone", "Collaboration milestone"], ["mentor_call", "Verified mentorship"], ["welcome", "Alumni verification"], ["quiz_complete", "Finish a Q Quiz"]].map(([k, l]) => (
            <Link key={k} href="/me/#wallet">{l}<b>{pick(k) !== undefined ? `+${pick(k)}` : ""}</b></Link>))}</div>
        </div>
      </section>

      {/* 10. Q Cart featured products, where available */}
      <section className="wrap section" style={{ paddingTop: 0 }}>
        <div className="section-h"><div><span className="eyebrow">Q Cart</span><h2>Gifts with a story.</h2><p>Redeem Q Points for workshop seats, perks and, as partners sign on, craft from Indian artisan clusters.</p></div><Link className="btn ghost" href="/cart">Visit Q Cart</Link></div>
        {cart.length > 0 ? <div className="stack3">{cart.map(r => <Link key={r.id} href="/cart" className="journey"><span className="n">{r.kind === "voucher" ? "Partner offer" : "Merch"}</span><h3 style={{ fontSize: 19 }}>{r.title}</h3><p>{r.description}</p><span className="go"><span className="pts" style={{ pointerEvents: "none" }}><i>Q</i>{r.cost}</span></span></Link>)}</div>
          : <div className="empty">Maker and partner products open as suppliers are confirmed. Workshop seats and perks are <Link href="/ai-campus/bootcamp">available in Q Bootcamp</Link> now.</div>}
      </section>

      {/* 11. Join the ecosystem */}
      <section className="wrap section" style={{ paddingTop: 0 }}>
        <div className="closing"><h2 style={{ color: "#fff" }}>Your next opportunity starts with a connection.</h2>
          <p>Join a community of people who want to learn, contribute and build together.</p>
          <Link className="btn" href="/join">Join QlickStarter</Link></div>
      </section>
    </>
  );
}

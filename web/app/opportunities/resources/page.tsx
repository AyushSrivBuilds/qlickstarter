import Link from "next/link";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
import { STAGES, type Stage } from "@/lib/bootcamp";
export const metadata = { title: "Funding & Resources" };
export default function Page() {
  return (<>
    <PageHero eyebrow="Opportunities" title="Funding & Resources" lede="Official schemes, registrations and support for founders at every stage, plus help from the network." crumbs={[["/opportunities", "Opportunities"]]} />
    <section className="wrap section tight"><SubNav section="Opportunities" />
      <div className="stack3">{(Object.keys(STAGES) as Stage[]).map(k => (
        <div key={k} className="panel"><span className="eyebrow">{STAGES[k].title}</span><p className="meta">{STAGES[k].line}</p>
          <div className="rows" style={{ marginTop: 10 }}>{STAGES[k].links.map(([t, u, d]) => <div key={u + t}><a href={u} target="_blank" rel="noopener"><b>{t}</b></a><div className="meta">{d}</div></div>)}</div></div>))}</div>
      <p className="note">Government websites, linked for convenience. QlickStarter does not offer or guarantee funding; check the latest rules on each site.</p>
      <div className="stack3" style={{ marginTop: 28 }}>
        <Link href="/ai-campus/bootcamp" className="journey"><h3 style={{ fontSize: 19 }}>Q Bootcamp</h3><p>Stage-by-stage risk checks, workshops and mentor reviews.</p><span className="go">Open →</span></Link>
        <Link href="/community/mentors" className="journey"><h3 style={{ fontSize: 19 }}>Mentorship</h3><p>Book a short call with a mentor on fundraising, exports or operations.</p><span className="go">Find a mentor →</span></Link>
        <Link href="/innovate/submit?type=startup" className="journey"><h3 style={{ fontSize: 19 }}>Showcase your startup</h3><p>Tell the network what you need: investors, pilots or a co-founder.</p><span className="go">Showcase →</span></Link>
      </div>
    </section>
  </>);
}

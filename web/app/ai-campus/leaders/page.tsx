import Catalogue from "@/components/Catalogue";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
export const metadata = { title: "AI for Business Leaders" };
const TOPICS = ['Adoption strategy and use-case prioritisation', 'Workflows, ROI and change management', 'Governance, risk and regulation', 'Domain applications: trade, finance, sales, operations'];
export default function Page() {
  return (<>
    <PageHero eyebrow="AI Campus" title="AI for Business Leaders" lede="Prioritise AI opportunities and risks, set governance and lead adoption across your organisation." ctas={[{ href: "/ai-campus/workshops", label: "Full catalogue" }, { href: "/ai-campus/corporate", label: "Train your team" }]} crumbs={[["/ai-campus", "AI Campus"]]} />
    <section className="wrap section tight"><SubNav section="AI Campus" />
      <ul className="ticks" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", display: "grid", marginBottom: 28 }}>{TOPICS.map(t => <li key={t}><b>{t}</b></li>)}</ul>
      <Catalogue pillar="business" role="" filters={false} />
    </section>
  </>);
}

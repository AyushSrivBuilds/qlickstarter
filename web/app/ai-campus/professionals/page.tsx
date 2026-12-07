import Catalogue from "@/components/Catalogue";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
export const metadata = { title: "AI for Professionals" };
const TOPICS = ['Prompt workflows for everyday tasks', 'Function-specific programmes: sales, finance, trade, operations', 'Personal assistants and workflow automation', 'Checking and improving AI output'];
export default function Page() {
  return (<>
    <PageHero eyebrow="AI Campus" title="AI for Professionals" lede="Practical AI for your function: research, writing, analysis and automation you can use on Monday." ctas={[{ href: "/ai-campus/workshops", label: "Full catalogue" }, { href: "/ai-campus/corporate", label: "Train your team" }]} crumbs={[["/ai-campus", "AI Campus"]]} />
    <section className="wrap section tight"><SubNav section="AI Campus" />
      <ul className="ticks" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", display: "grid", marginBottom: 28 }}>{TOPICS.map(t => <li key={t}><b>{t}</b></li>)}</ul>
      <Catalogue pillar="" role="professionals" filters={false} />
    </section>
  </>);
}

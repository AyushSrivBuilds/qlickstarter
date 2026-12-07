import Catalogue from "@/components/Catalogue";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
export const metadata = { title: "Build AI Agents" };
const TOPICS = ['Agents versus chatbots', 'Tools, retrieval and workflow orchestration', 'No-code and low-code building; developer tracks separately', 'Testing, permissions and human approval'];
export default function Page() {
  return (<>
    <PageHero eyebrow="AI Campus" title="Build AI Agents" lede="From your first no-code agent to engineered agent systems with tools, retrieval and guardrails." ctas={[{ href: "/ai-campus/workshops", label: "Full catalogue" }, { href: "/ai-campus/corporate", label: "Train your team" }]} crumbs={[["/ai-campus", "AI Campus"]]} />
    <section className="wrap section tight"><SubNav section="AI Campus" />
      <ul className="ticks" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", display: "grid", marginBottom: 28 }}>{TOPICS.map(t => <li key={t}><b>{t}</b></li>)}</ul>
      <Catalogue pillar="agents" role="" filters={false} />
    </section>
  </>);
}

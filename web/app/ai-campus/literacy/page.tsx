import Catalogue from "@/components/Catalogue";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
export const metadata = { title: "AI Literacy" };
const TOPICS = ['What AI, machine learning and generative AI are', 'Large language models and good prompting', 'Limits: hallucinations, bias and outdated knowledge', 'Privacy, confidentiality and responsible use'];
export default function Page() {
  return (<>
    <PageHero eyebrow="AI Campus" title="AI Literacy" lede="Understand AI, use it safely and get real value from it. No coding background needed." ctas={[{ href: "/ai-campus/workshops", label: "Full catalogue" }, { href: "/ai-campus/corporate", label: "Train your team" }]} crumbs={[["/ai-campus", "AI Campus"]]} />
    <section className="wrap section tight"><SubNav section="AI Campus" />
      <ul className="ticks" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", display: "grid", marginBottom: 28 }}>{TOPICS.map(t => <li key={t}><b>{t}</b></li>)}</ul>
      <Catalogue pillar="literacy" role="" filters={false} />
    </section>
  </>);
}

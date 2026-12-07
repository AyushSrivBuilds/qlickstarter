import Link from "next/link";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
export const metadata = { title: "Knowledge Hub" };
const GLOSSARY: [string, string][] = [
  ["Large language model (LLM)", "A model trained on large amounts of text to predict and generate language."],
  ["Prompt", "The instructions and context you give a model."],
  ["Hallucination", "Confident output that is false or unsupported. Always check facts and figures."],
  ["Retrieval-augmented generation (RAG)", "Giving a model relevant documents at answer time so it grounds its answer in your sources."],
  ["AI agent", "A system that plans steps and uses tools, such as search or email, to reach a goal."],
  ["Human in the loop", "A person approves consequential actions before an agent takes them."],
  ["Prompt injection", "Hidden instructions in content an AI reads, trying to make it ignore its rules."],
  ["Token", "The small unit of text models read and write; limits and pricing are counted in tokens."],
];
const LINKS: [string, string, string][] = [
  ["IndiaAI", "https://indiaai.gov.in/", "The Government of India's portal for AI news, programmes and resources."],
  ["NIST AI Risk Management Framework", "https://www.nist.gov/itl/ai-risk-management-framework", "A widely used framework for managing AI risks."],
  ["OECD AI Principles", "https://oecd.ai/en/ai-principles", "Principles for trustworthy AI adopted by OECD members and partners."],
  ["UNESCO Recommendation on the Ethics of AI", "https://www.unesco.org/en/artificial-intelligence/recommendation-ethics", "The global standard on AI ethics adopted by UNESCO member states."],
];
export default function Page() {
  return (<>
    <PageHero eyebrow="AI Campus" title="Knowledge Hub" lede="Plain-language explanations, trusted public frameworks, and the materials from your programmes." crumbs={[["/ai-campus", "AI Campus"]]} />
    <section className="wrap section tight"><SubNav section="AI Campus" />
      <div className="cols" style={{ alignItems: "start" }}>
        <div><h2 style={{ marginBottom: 12 }}>AI in plain words</h2>{GLOSSARY.map(([t, d]) => <div key={t} className="list-row" style={{ gridTemplateColumns: "1fr" }}><div><b>{t}</b><div className="meta">{d}</div></div></div>)}</div>
        <div>
          <h2 style={{ marginBottom: 12 }}>Trusted frameworks</h2>
          <div className="rows">{LINKS.map(([t, u, d]) => <div key={u} className="panel"><a href={u} target="_blank" rel="noopener"><b>{t}</b></a><div className="meta">{d}</div></div>)}</div>
          <p className="note">External sites, linked for convenience.</p>
          <div className="panel" style={{ marginTop: 20 }}><h3>Your programme materials</h3><p className="meta">Workbooks, templates and recordings for programmes you've registered for are in <Link href="/me/learning">My learning</Link>.</p></div>
          <div className="panel" style={{ marginTop: 12 }}><h3>Test yourself</h3><p className="meta">Try the AI, Generative AI and AI Agents categories in <Link href="/community/quiz">Q Quiz</Link>.</p></div>
        </div>
      </div>
    </section>
  </>);
}

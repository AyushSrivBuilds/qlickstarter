import Link from "next/link";
import { fmtIST } from "@/lib/api";

export const PILLAR_HREF: Record<string, string> = { literacy: "/ai-campus/literacy", business: "/ai-campus/leaders", agents: "/ai-campus/agents", entrepreneurship: "/ai-campus/workshops?pillar=entrepreneurship" };
const STATE_CLASS: Record<string, string> = { open: "open", full: "full", soon: "soon", upcoming: "soon", interest: "interest", completed: "done" };

export function StateBadge({ s }: { s: { key: string; label: string } }) {
  return <span className={`state ${STATE_CLASS[s.key] || "interest"}`}>{s.label}</span>;
}

export const programHref = (slug: string) => `/ai-campus/program?slug=${slug}`;

export default function ProgramCard({ p }: { p: any }) {
  const cta = p.state.key === "open" ? "Register" : p.state.key === "full" ? "Join the waiting list" : p.state.key === "completed" ? "See programme" : "Register your interest";
  return (
    <article className="prog">
      <div className="row"><StateBadge s={p.state} /><span className="chip n">{p.pillar_label}</span></div>
      <h3>{p.title}</h3>
      <p>{p.summary}</p>
      <div className="meta">{[p.audience, p.duration, p.level && p.level[0].toUpperCase() + p.level.slice(1), p.fee].filter(Boolean).join(" · ")}</div>
      {p.next_session && <div className="meta"><b>Next batch:</b> {fmtIST(p.next_session)}</div>}
      <div className="act"><Link className="btn small-btn" href={programHref(p.slug)}>{cta}</Link></div>
    </article>
  );
}

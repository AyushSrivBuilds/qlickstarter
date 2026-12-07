import Link from "next/link";
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export default function OppCard({ o }: { o: any }) {
  return (
    <article className="card">
      <div><span className="chip g">{cap(o.type)}</span><span className="chip n">{o.stage}</span></div>
      <h3>{o.title}</h3>
      <p>{o.description}</p>
      <div className="meta">{o.owner.name}{o.industry ? ` · ${o.industry}` : ""}</div>
      {o.needs.length > 0 && <div className="meta"><b>Needs:</b> {o.needs.map((n: any) => n.label).join(", ")}</div>}
      <div className="act"><Link className="btn" href={`/innovate/view?id=${o.id}`}>View and collaborate</Link></div>
    </article>
  );
}

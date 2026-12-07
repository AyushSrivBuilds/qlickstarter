import Link from "next/link";

type Cta = { href: string; label: string; kind?: "light" | "outline" };
export default function PageHero({ eyebrow, title, lede, ctas = [], crumbs, children, tone = "navy" }:
  { eyebrow?: string; title: string; lede?: string; ctas?: Cta[]; crumbs?: [string, string][]; children?: React.ReactNode; tone?: "navy" | "gold" }) {
  return (
    <section className={tone === "gold" ? "page-hero gold-band" : "page-hero"}>
      <div className="wrap">
        {crumbs && <nav className="crumbs" aria-label="Breadcrumb">{crumbs.map(([h, l], i) => <span key={h}>{i > 0 && " / "}<Link href={h}>{l}</Link></span>)}</nav>}
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {lede && <p>{lede}</p>}
        {ctas.length > 0 && <div className="cta">{ctas.map((c, i) => <Link key={c.href} className={`btn ${c.kind || (i === 0 ? "light" : "outline")}`} href={c.href}>{c.label}</Link>)}</div>}
        {children}
      </div>
    </section>
  );
}

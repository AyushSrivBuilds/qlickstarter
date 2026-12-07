import Link from "next/link";
import OppList from "@/components/OppList";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
export const metadata = { title: "Business Partnerships" };
export default function Page() {
  return (<>
    <PageHero eyebrow="Opportunities" title="Business Partnerships" lede="Pilots, distribution, sourcing and co-development with ventures and companies in the network." ctas={[{ href: "/innovate/submit?type=enterprise", label: "Post a partnership opportunity" }, { href: "/institutions", label: "Partner with QlickStarter" }]} crumbs={[["/opportunities", "Opportunities"]]} />
    <section className="wrap section tight"><SubNav section="Opportunities" />
      <p className="lede" style={{ marginBottom: 18 }}>Startups and enterprise initiatives that are looking for partners. Express interest on any listing; the owner decides whether to share contact details.</p>
      <OppList types="startup,enterprise" empty={<>No partnership opportunities are published yet. <Link href="/innovate/submit?type=enterprise">Post one</Link>.</>} />
    </section>
  </>);
}

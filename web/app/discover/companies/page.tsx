import Link from "next/link";
import NotifyForm from "@/components/NotifyForm";
import OppList from "@/components/OppList";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
export const metadata = { title: "Industry Showcase" };
export default function Page() {
  return (<>
    <PageHero eyebrow="Discover" title="Industry Showcase" lede="Enterprise initiatives from companies in the network: pilots, partnerships and problems they want help with." ctas={[{ href: "/innovate/submit?type=enterprise", label: "Showcase an initiative" }, { href: "/institutions", label: "Partner with us" }]} crumbs={[["/discover", "Discover"]]} />
    <section className="wrap section tight"><SubNav section="Discover" />
      <OppList types="enterprise" empty={<>No company initiatives are published yet. <Link href="/innovate/submit?type=enterprise">Add one</Link>, or <Link href="/institutions">talk to us about partnering</Link>.</>} />
      <div className="panel" style={{ marginTop: 32, maxWidth: 720 }}><h3>Company profiles are on the way</h3><p className="meta">Dedicated company pages open once companies confirm what they'd like to show. Leave your details to hear when they launch.</p><NotifyForm path="/notify/industry-showcase" what="company profiles" /></div>
    </section>
  </>);
}

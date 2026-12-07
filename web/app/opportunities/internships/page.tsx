import Link from "next/link";
import NotifyForm from "@/components/NotifyForm";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
export const metadata = { title: "Internships" };
export default function Page() {
  return (<>
    <PageHero eyebrow="Opportunities" title="Internships" lede="Internships with companies and ventures in the network, for students and recent graduates." crumbs={[["/opportunities", "Opportunities"]]} />
    <section className="wrap section tight"><SubNav section="Opportunities" />
      <div className="split" style={{ alignItems: "start" }}>
        <div><span className="state soon">Coming Soon</span><h2 style={{ margin: "12px 0" }}>Opening with the first employers</h2><p className="lede">Companies and founders will post internships here, including project internships with ventures in the Innovation Warehouse. Listings go live once employers confirm them.</p>
          <p className="meta" style={{ marginTop: 12 }}>Hiring? <Link href="/institutions">Partner with us</Link> to post roles. Looking for collaborators instead? See <Link href="/innovate/collaborate">open requests for help</Link>.</p></div>
        <div className="panel"><h3>Register your interest</h3><p className="meta">We'll email you once when internships opens.</p><NotifyForm path="/notify/internships" cta="Register your interest" what="internships" /></div>
      </div>
    </section>
  </>);
}

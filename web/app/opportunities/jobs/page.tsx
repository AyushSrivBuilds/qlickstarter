import Link from "next/link";
import NotifyForm from "@/components/NotifyForm";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
export const metadata = { title: "JobsAhead" };
export default function Page() {
  return (<>
    <PageHero eyebrow="Opportunities" title="JobsAhead" lede="Jobs and referrals from alumni-linked employers. Members will be able to see roles, ask an alum at the company for a referral and apply." crumbs={[["/opportunities", "Opportunities"]]} />
    <section className="wrap section tight"><SubNav section="Opportunities" />
      <div className="split" style={{ alignItems: "start" }}>
        <div><span className="state soon">Coming Soon</span><h2 style={{ margin: "12px 0" }}>Opening with the first employers</h2><p className="lede">Employers in the network will post roles here, and members will be able to ask alumni at a company for a referral. We're onboarding the first employers now; we only list roles that employers have confirmed.</p>
          <p className="meta" style={{ marginTop: 12 }}>Hiring? <Link href="/institutions">Partner with us</Link> to post roles. Looking for collaborators instead? See <Link href="/innovate/collaborate">open requests for help</Link>.</p></div>
        <div className="panel"><h3>Register your interest</h3><p className="meta">We'll email you once when JobsAhead opens.</p><NotifyForm path="/notify/jobs" cta="Register your interest" what="JobsAhead" /></div>
      </div>
    </section>
  </>);
}

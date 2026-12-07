import Link from "next/link";
import NotifyForm from "@/components/NotifyForm";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
export const metadata = { title: "Back to Class" };
export default function Page() {
  return (<>
    <PageHero eyebrow="AI Campus" title="Back to Class" lede="Short programmes for alumni and corporate teams who want to refresh their skills, delivered with learning partners and AI Campus trainers." crumbs={[["/ai-campus", "AI Campus"]]} />
    <section className="wrap section tight"><SubNav section="AI Campus" />
      <div className="split" style={{ alignItems: "start" }}>
        <div><span className="state soon">Coming Soon</span><h2 style={{ margin: "12px 0" }}>Learning for life, with your network</h2>
          <p className="lede">Back to Class brings alumni together for focused programmes on AI, trade and leadership. The first programmes are being designed with learning partners; we'll publish them here once partners and dates are confirmed.</p>
          <p className="meta" style={{ marginTop: 12 }}>Want to start now? Every <Link href="/ai-campus/workshops">AI Campus workshop</Link> is open to alumni.</p></div>
        <div className="panel"><h3>Register your interest</h3><NotifyForm path="/notify/back-to-class" cta="Register your interest" what="Back to Class" /></div>
      </div>
    </section>
  </>);
}

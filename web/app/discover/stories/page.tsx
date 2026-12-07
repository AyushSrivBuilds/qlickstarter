import Link from "next/link";
import NotifyForm from "@/components/NotifyForm";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
export const metadata = { title: "Success Stories" };
export default function Page() {
  return (<>
    <PageHero eyebrow="Discover" title="Success Stories" lede="What members build together: ventures launched, pilots won, careers changed. We publish stories only with the consent of everyone named in them." crumbs={[["/discover", "Discover"]]} />
    <section className="wrap section tight"><SubNav section="Discover" />
      <div className="split" style={{ alignItems: "start" }}>
        <div className="empty" style={{ textAlign: "left" }}><h3 style={{ color: "var(--fg)" }}>The first stories are being written</h3><p>As collaborations from the <Link href="/innovate/projects">Innovation Warehouse</Link> and <Link href="/ai-campus">AI Campus</Link> reach milestones, their stories will appear here.</p></div>
        <div className="panel"><h3>Have a story to share?</h3><p className="meta">Tell us about a venture, hire or collaboration that started on QlickStarter. We'll get in touch to check the details with everyone involved.</p><NotifyForm path="/notify/stories" cta="Share my story" what="story sharing" consent="Contact me by email about sharing my story." /></div>
      </div>
    </section>
  </>);
}

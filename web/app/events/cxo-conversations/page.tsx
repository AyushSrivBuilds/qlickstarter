import Link from "next/link";
import EventList from "@/components/EventList";
import NotifyForm from "@/components/NotifyForm";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
export const metadata = { title: "CXO Conversations" };
export default function Page() {
  return (<>
    <PageHero eyebrow="Events" title="CXO Conversations" lede="Candid conversations with leaders across trade, technology and industry about what's next and how they got there. Guests are invited or nominated by members, and every nominee agrees before anything is published." ctas={[{ href: "/events/nominate", label: "Nominate a speaker" }]} crumbs={[["/events", "Events"]]} />
    <section className="wrap section tight"><SubNav section="Events" />
      <EventList kind="podcast" filters={false} empty={<>The first conversations are being scheduled. <Link href="/events/nominate">Nominate a leader</Link> you'd like to hear from.</>} />
      <div className="panel" style={{ marginTop: 28, maxWidth: 720 }}><h3>Hear when the next conversation is announced</h3><NotifyForm path="/notify/cxo-conversations" what="the next CXO Conversation" /></div>
    </section>
  </>);
}

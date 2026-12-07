import EventList from "@/components/EventList";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
export const metadata = { title: "Events" };
export default function Events() {
  return (<>
    <PageHero eyebrow="Events" title="Conversations that inspire action." lede="Workshops, campaigns, CXO conversations and community events. Register once and get a confirmation by email; joining links are shown only to registered participants." ctas={[{ href: "/events/nominate", label: "Nominate a speaker" }, { href: "/campaigns", label: "Campaigns" }]} />
    <section className="wrap section tight"><SubNav section="Events" /><EventList /></section>
  </>);
}

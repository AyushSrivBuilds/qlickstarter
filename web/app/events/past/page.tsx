import EventList from "@/components/EventList";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
export const metadata = { title: "Past Events" };
export default function Page() {
  return (<>
    <PageHero eyebrow="Events" title="Past Events" lede="What the community has been up to." crumbs={[["/events", "Events"]]} />
    <section className="wrap section tight"><SubNav section="Events" /><EventList when="past" /></section>
  </>);
}

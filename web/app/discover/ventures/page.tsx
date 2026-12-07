import Link from "next/link";
import OppList from "@/components/OppList";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
export const metadata = { title: "Startups & Ventures" };
export default function Page() {
  return (<>
    <PageHero eyebrow="Discover" title="Startups & Ventures" lede="Ventures from alumni, students and industry. Filter by industry, stage and the help they're looking for." ctas={[{ href: "/innovate/submit?type=startup", label: "Showcase your startup" }]} crumbs={[["/discover", "Discover"]]} />
    <section className="wrap section tight"><SubNav section="Discover" />
      <OppList types="startup" empty={<>No ventures match. <Link href="/innovate/submit?type=startup">Showcase yours</Link>; listings are reviewed before publishing.</>} /></section>
  </>);
}

import Link from "next/link";
import OppList from "@/components/OppList";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
export const metadata = { title: "Innovation Warehouse" };
export default function Page() {
  return (<>
    <PageHero eyebrow="Innovate · Flagship" title="Innovation Warehouse" lede="Ideas, projects, startups and enterprise initiatives, with exactly what each one needs. Only reviewed and published records appear here." ctas={[{ href: "/innovate/submit", label: "Submit an idea" }, { href: "/innovate/collaborate", label: "Find collaborators" }]} crumbs={[["/innovate", "Innovate"]]} />
    <section className="wrap section tight"><SubNav section="Innovate" />
      <OppList types="idea,project,startup,enterprise" typeFilter empty={<>Nothing published matches yet. <Link href="/innovate/submit">Submit yours</Link>.</>} /></section>
  </>);
}

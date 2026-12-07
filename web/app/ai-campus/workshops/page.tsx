"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Catalogue from "@/components/Catalogue";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";

function List() { return <Catalogue pillar={useSearchParams().get("pillar") || ""} />; }
export default function Page() {
  return (<>
    <PageHero eyebrow="AI Campus" title="Hands-on Workshops" lede="The full AI Campus catalogue: workshops, bootcamps and hackathons. Filter by pillar, audience, level, format and fee. Session times are shown in India time." crumbs={[["/ai-campus", "AI Campus"]]} />
    <section className="wrap section tight"><SubNav section="AI Campus" /><Suspense><List /></Suspense></section>
  </>);
}

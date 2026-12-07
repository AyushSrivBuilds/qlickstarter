"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Directory from "@/components/Directory";
import Gate from "@/components/Gate";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";

function List() { return <Directory affiliation="Founder" q={useSearchParams().get("q") || ""} />; }
export default function Page() {
  return (<>
    <PageHero eyebrow="Community" title="Founders & Entrepreneurs" lede="People building companies in the network. See their ventures in Discover, or ask for an introduction." crumbs={[["/community", "Community"]]} />
    <section className="wrap section tight"><SubNav section="Community" />
      <Gate what="browse the member directory"><Suspense><List /></Suspense></Gate></section>
  </>);
}

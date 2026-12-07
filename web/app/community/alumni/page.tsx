"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Directory from "@/components/Directory";
import Gate from "@/components/Gate";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";

function List() { return <Directory affiliation="Alumni" q={useSearchParams().get("q") || ""} />; }
export default function Page() {
  return (<>
    <PageHero eyebrow="Community" title="Alumni Network" lede="Find alumni by batch, sector and city, and ask for an introduction. Members choose what the directory shows about them." crumbs={[["/community", "Community"]]} />
    <section className="wrap section tight"><SubNav section="Community" />
      <Gate what="browse the member directory"><Suspense><List /></Suspense></Gate></section>
  </>);
}

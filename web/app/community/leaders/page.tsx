"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Directory from "@/components/Directory";
import Gate from "@/components/Gate";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";

function List() { return <Directory affiliation="Industry" q={useSearchParams().get("q") || ""} />; }
export default function Page() {
  return (<>
    <PageHero eyebrow="Community" title="Industry Leaders" lede="Leaders and professionals from companies in the network, open to partnering, hiring and mentoring." crumbs={[["/community", "Community"]]} />
    <section className="wrap section tight"><SubNav section="Community" />
      <Gate what="browse the member directory"><Suspense><List /></Suspense></Gate></section>
  </>);
}

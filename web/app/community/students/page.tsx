"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Directory from "@/components/Directory";
import Gate from "@/components/Gate";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";

function List() { return <Directory affiliation="Student" q={useSearchParams().get("q") || ""} />; }
export default function Page() {
  return (<>
    <PageHero eyebrow="Community" title="Students" lede="Students looking for projects, mentors and their first roles." crumbs={[["/community", "Community"]]} />
    <section className="wrap section tight"><SubNav section="Community" />
      <Gate what="browse the member directory"><Suspense><List /></Suspense></Gate></section>
  </>);
}

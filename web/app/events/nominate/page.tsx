"use client";
import Link from "next/link";
import { useSession } from "@/lib/session";
import Nominate from "@/components/Nominate";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";

export default function Page() {
  const { me, loading } = useSession();
  return (<>
    <PageHero eyebrow="Events" title="Speaker Nominations" lede="Know a leader members should hear from, or a startup that deserves a stage? Nominate them. We contact every nominee for consent before anything is published." crumbs={[["/events", "Events"]]} />
    <section className="wrap section tight" style={{ maxWidth: 900 }}><SubNav section="Events" />
      {loading ? <p className="meta">Loading…</p> : !me ? <div className="lock"><Link href="/login">Sign in</Link> or <Link href="/join">join</Link> to send a nomination.</div>
        : !me.email_verified ? <div className="lock">Verify your email to send a nomination. Check your inbox for the link.</div> : <Nominate />}
    </section>
  </>);
}

import Link from "next/link";
import PageHero from "@/components/PageHero";
export const metadata = { title: "Community Guidelines" };
export default function Page() {
  return (<>
    <PageHero eyebrow="QlickStarter" title="Community Guidelines" lede="QlickStarter works because members trust each other. These guidelines keep it that way." />
    <section className="wrap section tight prose" style={{ maxWidth: 820 }}>
      <h2>Be who you say you are</h2><p>Use your real name and accurate details about your batch, role and organisation. Don't claim endorsements, partnerships or credentials you don't have.</p>
      <h2>Respect consent</h2><p>Introductions and contact details are shared only when the other person agrees. Don't scrape, export or reuse member information outside QlickStarter, and don't send unsolicited marketing.</p>
      <h2>Share honestly</h2><p>Describe ideas, ventures and opportunities accurately. Don't post jobs or funding offers you can't stand behind, and label anything illustrative.</p>
      <h2>Play fair</h2><p>Q Points reward real contributions. Don't create duplicate accounts, trade answers or game the rules; points earned that way are reversed.</p>
      <h2>Be kind and professional</h2><p>No harassment, discrimination or abuse, in messages, events or anywhere else on the platform.</p>
      <h2>Protect what's shared with you</h2><p>Treat other members' ideas, documents and data as confidential unless they say otherwise. Keep confidential company data out of public AI tools.</p>
      <h2>Reporting</h2><p>If something isn't right, tell us through <Link href="/contact">Contact</Link>. Moderators review reports and every admin action is logged. See <Link href="/trust">Trust and safety</Link>.</p>
    </section>
  </>);
}

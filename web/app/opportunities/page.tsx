import Link from "next/link";
import PageHero from "@/components/PageHero";
import SubNav from "@/components/SubNav";
export const metadata = { title: "Opportunities" };
const CARDS: [string, string, string, string][] = [
  ["JobsAhead", "Jobs and alumni referrals from employers in the network.", "/opportunities/jobs", "Coming Soon"],
  ["Internships", "Internships with companies and ventures.", "/opportunities/internships", "Coming Soon"],
  ["Business Partnerships", "Pilots, distribution and co-development.", "/opportunities/partnerships", ""],
  ["Mentorship", "Short calls with mentors on the topics that matter to you.", "/community/mentors", ""],
  ["Funding & Resources", "Official schemes and support by stage.", "/opportunities/resources", ""],
  ["Find Collaborators", "Open requests for skills, pilots and partners.", "/innovate/collaborate", ""],
];
export default function Opportunities() {
  return (<>
    <PageHero eyebrow="Opportunities" title="Jobs, partnerships and support, from people who want you to succeed." lede="Find your next role, partner or mentor through the network. We list only opportunities that their owners have confirmed." />
    <section className="wrap section tight"><SubNav section="Opportunities" />
      <div className="stack3">{CARDS.map(([t, d, h, s]) => <Link key={h} href={h} className="journey">{s ? <span className="state soon" style={{ alignSelf: "flex-start" }}>{s}</span> : null}<h3 style={{ fontSize: 20 }}>{t}</h3><p>{d}</p><span className="go">Open →</span></Link>)}</div>
    </section>
  </>);
}

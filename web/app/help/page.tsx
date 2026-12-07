import Link from "next/link";
import PageHero from "@/components/PageHero";
export const metadata = { title: "Help" };
const QA: [string, React.ReactNode][] = [
  ["How do I join?", <>Create an account on <Link href="/join">Join now</Link>, confirm your email, and a community admin verifies your membership, usually within two working days. You can browse public pages before that.</>],
  ["Why can't I see the directory?", <>The member directory is for verified members only, and every member chooses what it shows about them.</>],
  ["How do Q Points work?", <>You earn Q Points for verified contributions, such as attending a workshop, getting a project approved or completing a mentoring call, and for daily games within limits. Spend them in <Link href="/cart">Q Cart</Link> and <Link href="/ai-campus/bootcamp">Q Bootcamp</Link>. Points have no cash value.</>],
  ["How do I register for a workshop?", <>Open the programme in <Link href="/ai-campus/workshops">AI Campus</Link> and choose a batch. If it's full you can join the waiting list; if none is scheduled, register your interest.</>],
  ["How do I cancel a registration?", <>Go to <Link href="/me/learning">My events & learning</Link> and cancel. Your seat goes to the next person on the waiting list.</>],
  ["How do I verify a certificate?", <>Use the <Link href="/ai-campus/certificate">certificate verification page</Link> with the code on the certificate.</>],
  ["How do I submit an idea or venture?", <>Use <Link href="/innovate/submit">Submit an idea</Link>. A moderator reviews it before it's published.</>],
  ["How do I control my privacy?", <>In <Link href="/me">My space</Link>, edit your profile to choose who sees each field, or hide your profile from the directory.</>],
];
export default function Page() {
  return (<>
    <PageHero eyebrow="QlickStarter" title="Help" lede="Answers to common questions. Can't find yours? Contact us." ctas={[{ href: "/contact", label: "Contact us" }]} />
    <section className="wrap section tight" style={{ maxWidth: 860 }}>{QA.map(([q, a]) => <details key={q} className="faq"><summary>{q}</summary><p>{a}</p></details>)}</section>
  </>);
}

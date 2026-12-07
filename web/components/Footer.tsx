import Link from "next/link";
import { FOOTER } from "@/lib/nav";
import Logo from "./Logo";

export default function Footer() {
  return (
    <footer>
      <div className="wrap foot">
        <div>
          <div className="foot-brand"><Logo size={28} /><b>QlickStarter</b></div>
          <p className="foot-tag">Connect. Learn. Innovate. Collaborate. Grow.</p>
          <p>QlickStarter connects alumni, entrepreneurs, industry professionals and emerging talent to discover opportunities, build AI skills and turn ideas into outcomes.</p>
          <p className="foot-small">QlickStarter is an independent platform. Its first partner community is the IIFT alumni network; QlickStarter is not operated or endorsed by IIFT.</p>
        </div>
        {FOOTER.map(([title, links]) => (
          <div key={title}><b>{title}</b><ul>{links.map(l => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}</ul></div>
        ))}
      </div>
      <div className="wrap foot-base"><span>© {new Date().getFullYear()} QlickStarter</span><span><Link href="/join">Join now</Link> · <Link href="/login">Sign in</Link></span></div>
    </footer>
  );
}

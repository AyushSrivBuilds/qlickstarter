"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV } from "@/lib/nav";

/** Pill links for the current primary section, so every sub-page is one tap from its siblings. */
export default function SubNav({ section }: { section: string }) {
  const path = (usePathname() || "/").replace(/\/$/, "");
  const item = NAV.find(n => n.label === section);
  if (!item) return null;
  const links = [{ label: "Overview", href: item.href }, ...item.groups.flatMap(g => g.links).filter(l => l.href !== item.href)];
  return (
    <nav className="subnav" aria-label={`${section} pages`}>
      {links.map(l => { const p = l.href.split("?")[0]; return <Link key={l.href + l.label} href={l.href} className={path === p && !l.href.includes("?") ? "on" : ""}>{l.label}</Link>; })}
    </nav>
  );
}

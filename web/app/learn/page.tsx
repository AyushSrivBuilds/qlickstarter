"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Learn has become AI Campus. Old links land here and move on. */
export default function Learn() {
  const router = useRouter();
  useEffect(() => { router.replace("/ai-campus"); }, [router]);
  return <section className="wrap section"><p className="meta">Learn is now <Link href="/ai-campus">AI Campus</Link>. Taking you there…</p></section>;
}

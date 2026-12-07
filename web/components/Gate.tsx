"use client";
import Link from "next/link";
import { useSession, isMember } from "@/lib/session";

/** Shows children only to approved members; otherwise explains what is needed next. */
export default function Gate({ what, children }: { what: string; children: React.ReactNode }) {
  const { me, loading } = useSession();
  if (loading) return <p className="meta">Loading…</p>;
  if (isMember(me)) return <>{children}</>;
  if (!me) return <div className="lock">Join and verify your membership to {what}. <Link href="/join">Join now</Link> or <Link href="/login">sign in</Link>.</div>;
  if (!me.email_verified) return <div className="lock">Verify your email to continue. Check your inbox for the link.</div>;
  return <div className="lock">Your membership is pending verification, so you can browse but not {what} yet. An administrator reviews new members, usually within two working days.</div>;
}

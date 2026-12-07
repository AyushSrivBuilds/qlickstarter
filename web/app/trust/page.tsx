export const metadata = { title: "Trust and safety" };
const S: [string, string][] = [
  ["Verified membership", "Every account confirms its email, and a community admin reviews each membership before the member can publish ventures, request introductions or appear in the directory."],
  ["Private by default", "Members choose whether their profile is visible to members only or hidden. Email addresses and phone numbers are never shown in the directory."],
  ["Consent-first introductions", "A member asks for an introduction with a short note. Contact details are shared only if the other person accepts, and either side can withdraw."],
  ["Moderated content", "New ventures and projects are reviewed before they are published. Admins can request changes, reject or archive, and every decision records a reason."],
  ["Secure administration", "Admins sign in with a password and an authenticator code. Every admin action is written to an audit log that cannot be edited from the app."],
  ["AI that suggests, never decides", "Tag and match suggestions explain why they were made and are never saved without the member's review. Members can dismiss any match."],
  ["Report a concern", "If something looks wrong, tell your community admin through the Institutions page or reply to any QlickStarter email. We act on reports within two working days."],
];
export default function Trust() {
  return (
    <section className="wrap band" style={{ maxWidth: 860 }}>
      <h1>Trust and safety</h1>
      <p>QlickStarter is built for professional communities. These are the standards every member and every community gets.</p>
      <div className="tl" style={{ marginTop: 24 }}>{S.map(([h, t]) => <div key={h}><b>{h}</b><span>{t}</span></div>)}</div>
    </section>
  );
}

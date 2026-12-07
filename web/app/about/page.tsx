const F: [string, string, string][] = [
  ["IIFT established 2 May 1963; works under the Ministry of Commerce and Industry; deemed university since 2002", "Wikipedia", "https://en.wikipedia.org/wiki/Indian_Institute_of_Foreign_Trade"],
  ["Alumni network of more than 20,000, with chapters in six Indian cities, Canada, Singapore, Dubai, the UK and the USA", "iift.ac.in/alumni", "https://iift.ac.in/alumni"],
  ["Campuses in New Delhi, Kolkata, Kakinada and GIFT City", "Business Today, Oct 2026", "https://www.businesstoday.in/magazine/deep-dive/story/iift-remains-uniquely-placed-in-an-evolving-global-order-560343-2026-10-08"],
  ["58th Convocation on 12 Sep 2025, 709 graduates", "Careers360", "https://news.careers360.com/iift-holds-58th-convocation-ceremony-confers-degrees-709-students"],
];
export default function About() {
  return (
    <section className="wrap band" style={{ maxWidth: 900 }}>
      <h1>About QlickStarter</h1>
      <p>QlickStarter brings alumni, students, faculty, founders and industry together to discover ideas, back ventures, hire, mentor and learn. It launches with the IIFT alumni community and the Diamond Jubilee year.</p>
      <p>QlickStarter is an independent platform. It is not operated or endorsed by IIFT and does not use IIFT logos, photographs or alumni records.</p>
      <h2 style={{ fontSize: 24, margin: "28px 0 10px" }}>About IIFT</h2>
      <div className="scroll"><table className="stack"><thead><tr><th>Fact</th><th>Source</th></tr></thead><tbody>
        {F.map(([f, s, u]) => <tr key={u}><td>{f}</td><td><a href={u} target="_blank" rel="noopener">{s}</a></td></tr>)}</tbody></table></div>
      <h2 style={{ fontSize: 24, margin: "28px 0 10px" }}>Your data</h2>
      <p>You choose who sees your profile. AI suggestions are only made with your consent and never saved without your review. Contact details are shared only when both members agree.</p>
    </section>
  );
}

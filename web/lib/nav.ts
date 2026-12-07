// One navigation configuration drives the header, the mobile drawer, the footer and the sitemap.
export type NavLink = { label: string; href: string; blurb?: string };
export type NavGroup = { title?: string; links: NavLink[] };
export type NavItem = { label: string; href: string; intro: string; groups: NavGroup[] };

export const NAV: NavItem[] = [
  {
    label: "Discover", href: "/discover", intro: "Ventures, ideas and companies worth knowing about.",
    groups: [{ links: [
      { label: "Featured", href: "/discover", blurb: "Highlights from across the network" },
      { label: "Startups & Ventures", href: "/discover/ventures", blurb: "Founders building what's next" },
      { label: "Ideas & Projects", href: "/innovate/projects", blurb: "Early ideas looking for help" },
      { label: "Industry Showcase", href: "/discover/companies", blurb: "Enterprises and industry initiatives" },
      { label: "Success Stories", href: "/discover/stories", blurb: "What members built together" },
    ] }],
  },
  {
    label: "Community", href: "/community", intro: "Alumni, founders, leaders, mentors and students.",
    groups: [
      { title: "People", links: [
        { label: "Alumni Network", href: "/community/alumni" },
        { label: "Founders & Entrepreneurs", href: "/community/founders" },
        { label: "Industry Leaders", href: "/community/leaders" },
        { label: "Mentors & Experts", href: "/community/mentors" },
        { label: "Students", href: "/community/students" },
        { label: "Groups & Chapters", href: "/community/groups" },
      ] },
      { title: "Games & Challenges", links: [
        { label: "Q Quiz", href: "/community/quiz", blurb: "Daily quizzes and timed challenges" },
        { label: "Leaderboards", href: "/community/leaderboards" },
        { label: "Achievements", href: "/community/achievements" },
      ] },
    ],
  },
  {
    label: "Innovate", href: "/innovate", intro: "Turn ideas into projects, ventures and collaborations.",
    groups: [{ links: [
      { label: "Innovation Warehouse", href: "/innovate/projects", blurb: "Browse every published idea and venture" },
      { label: "Submit an Idea", href: "/innovate/submit" },
      { label: "Showcase Your Startup", href: "/innovate/submit?type=startup" },
      { label: "Find Collaborators", href: "/innovate/collaborate", blurb: "Open needs you can help with" },
      { label: "Innovation Challenges", href: "/innovate/challenges" },
    ] }],
  },
  {
    label: "Opportunities", href: "/opportunities", intro: "Jobs, internships, partnerships and support.",
    groups: [{ links: [
      { label: "JobsAhead", href: "/opportunities/jobs" },
      { label: "Internships", href: "/opportunities/internships" },
      { label: "Business Partnerships", href: "/opportunities/partnerships" },
      { label: "Mentorship", href: "/community/mentors" },
      { label: "Funding & Resources", href: "/opportunities/resources" },
    ] }],
  },
  {
    label: "AI Campus", href: "/ai-campus", intro: "Learn AI, build agents and transform the way you work.",
    groups: [
      { title: "Learn", links: [
        { label: "AI Literacy", href: "/ai-campus/literacy" },
        { label: "AI for Business Leaders", href: "/ai-campus/leaders" },
        { label: "AI for Professionals", href: "/ai-campus/professionals" },
        { label: "Build AI Agents", href: "/ai-campus/agents" },
        { label: "Hands-on Workshops", href: "/ai-campus/workshops" },
      ] },
      { title: "Programmes", links: [
        { label: "Q Bootcamp", href: "/ai-campus/bootcamp" },
        { label: "Back to Class", href: "/ai-campus/back-to-class" },
        { label: "AI Challenges", href: "/innovate/challenges?topic=ai" },
        { label: "Knowledge Hub", href: "/ai-campus/resources" },
        { label: "Corporate AI Training", href: "/ai-campus/corporate" },
      ] },
    ],
  },
  {
    label: "Events", href: "/events", intro: "Workshops, campaigns and conversations.",
    groups: [{ links: [
      { label: "Upcoming Events", href: "/events" },
      { label: "Campaigns", href: "/campaigns" },
      { label: "Diamond Jubilee", href: "/campaigns/diamond-jubilee" },
      { label: "CXO Conversations", href: "/events/cxo-conversations" },
      { label: "Past Events", href: "/events/past" },
      { label: "Speaker Nominations", href: "/events/nominate" },
    ] },
    ],
  },
];

export const FOOTER: [string, NavLink[]][] = [
  ["Explore", [
    { label: "AI Campus", href: "/ai-campus" }, { label: "Innovation Warehouse", href: "/innovate/projects" },
    { label: "Q Bootcamp", href: "/ai-campus/bootcamp" }, { label: "Q Quiz", href: "/community/quiz" },
    { label: "Q Cart", href: "/cart" }, { label: "Events", href: "/events" },
  ]],
  ["QlickStarter", [
    { label: "About QlickStarter", href: "/about" }, { label: "Partner with us", href: "/institutions" },
    { label: "Partner hubs", href: "/hubs" }, { label: "Contact", href: "/contact" }, { label: "Help", href: "/help" },
  ]],
  ["Policies", [
    { label: "Community Guidelines", href: "/guidelines" }, { label: "Trust and safety", href: "/trust" },
    { label: "Privacy", href: "/privacy" }, { label: "Terms", href: "/terms" },
  ]],
];

/** Optional campaign ribbon. Configured at build time so the brand chrome never hard-codes a partner. */
export const RIBBON = {
  text: process.env.NEXT_PUBLIC_RIBBON_TEXT ?? "IIFT Diamond Jubilee 2026–27",
  cta: process.env.NEXT_PUBLIC_RIBBON_CTA ?? "Explore the initiative",
  href: process.env.NEXT_PUBLIC_RIBBON_HREF ?? "/campaigns/diamond-jubilee",
};

export const isActive = (path: string, item: NavItem) => {
  if (path === item.href || path.startsWith(item.href + "/")) return true;
  return item.groups.some(g => g.links.some(l => { const p = l.href.split("?")[0]; return p !== "/" && (path === p || path === p + "/"); }));
};

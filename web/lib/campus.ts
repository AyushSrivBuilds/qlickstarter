// AI Campus content that isn't data: pillars and role-based pathways. Programmes themselves come from the API.
export const PILLARS = [
  { key: "literacy", title: "AI Literacy", href: "/ai-campus/literacy", line: "AI, machine learning and generative AI basics, prompting, limits, hallucinations, privacy and responsible use. No coding needed." },
  { key: "business", title: "AI for Business", href: "/ai-campus/leaders", line: "Adoption strategy, use-case prioritisation, workflows, ROI and governance, applied to your function and industry." },
  { key: "agents", title: "AI Agent Building", href: "/ai-campus/agents", line: "Agents versus chatbots, tools, retrieval, orchestration, testing, permissions and human approval. No-code first; developer tracks separately." },
  { key: "entrepreneurship", title: "AI Entrepreneurship", href: "/ai-campus/workshops?pillar=entrepreneurship", line: "Find an AI opportunity, validate it, prototype the product and take it to market." },
];

/** Role-based pathways: what to build first, and which programmes get you there. */
export const PATHWAYS: { role: string; build: string; programs: string[] }[] = [
  { role: "Sales", build: "A prospecting agent that researches accounts and drafts outreach for your review", programs: ["ai-for-sales-and-marketing", "build-your-first-ai-agent"] },
  { role: "Marketing", build: "A campaign assistant for research, briefs and first drafts", programs: ["ai-for-sales-and-marketing", "prompt-engineering-masterclass"] },
  { role: "HR", build: "A recruitment assistant with human review and fairness safeguards", programs: ["ai-literacy-for-everyone", "build-your-personal-ai-assistant"] },
  { role: "Finance", build: "A document analysis assistant that shows its working", programs: ["ai-for-finance-professionals", "ai-workflow-automation"] },
  { role: "International Trade", build: "An export intelligence agent for markets, rules and buyers", programs: ["ai-for-international-trade", "build-your-first-ai-agent"] },
  { role: "Supply Chain", build: "A supplier risk assistant that flags issues early", programs: ["ai-workflow-automation", "build-your-first-ai-agent"] },
  { role: "CXOs", build: "An executive briefing agent for your markets and competitors", programs: ["ai-for-cxos", "build-your-personal-ai-assistant"] },
  { role: "Entrepreneurs", build: "A competitive research agent for your venture", programs: ["build-an-ai-powered-business", "build-your-first-ai-agent"] },
  { role: "Students", build: "A research assistant that cites its sources", programs: ["generative-ai-fundamentals", "ai-innovation-hackathon"] },
  { role: "Consultants", build: "A proposal research assistant for faster, better-sourced pitches", programs: ["prompt-engineering-masterclass", "build-your-personal-ai-assistant"] },
];

export const CAMPUS_FAQ: [string, string][] = [
  ["Do I need to know how to code?", "No. Beginner workshops use no-code or low-code tools. Developer tracks such as Agentic AI Engineering say so clearly."],
  ["How do I register?", "Open a programme and pick a batch. If no batch is scheduled yet, register your interest and we'll email you once when one opens."],
  ["What does it cost?", "Each programme shows its fee once it is confirmed. Free sessions can be booked straight away; paid registration opens when online payment is available."],
  ["Do I get a certificate?", "Participants who attend receive a QlickStarter completion certificate with a unique code anyone can verify. It is not an accredited qualification."],
  ["Will I build something real?", "Yes, a working prototype using sample data. You can then showcase it in the Innovation Warehouse and find collaborators to take it further."],
  ["Can my company book a private batch?", "Yes. Send a corporate training enquiry and our team will reply within five working days."],
];

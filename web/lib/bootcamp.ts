// Q Bootcamp stages: risk checks and official resources. Shared by Q Bootcamp and Funding & Resources.
export type Stage = "start" | "scale" | "sustain";
export const STAGES: Record<Stage, { title: string; line: string; risks: string[]; links: [string, string, string][] }> = {
  start: {
    title: "Start", line: "From idea to a registered business with first customers.",
    risks: ["I've spoken to at least ten potential customers about the problem", "I know who pays, and roughly how much", "I've chosen a legal structure and registered it",
      "I have a GST plan (registered, or know my threshold)", "Co-founder roles, equity and vesting are written down"],
    links: [["Startup India recognition (DPIIT)", "https://www.startupindia.gov.in/", "Recognition for tax and compliance benefits"],
      ["Company incorporation (MCA)", "https://www.mca.gov.in/", "Register a company or LLP"],
      ["Udyam registration (MSME)", "https://udyamregistration.gov.in/", "Free MSME registration"],
      ["GST portal", "https://www.gst.gov.in/", "Registration and returns"]],
  },
  scale: {
    title: "Scale", line: "Repeatable sales, funding and new markets, including exports.",
    risks: ["Customer acquisition cost and payback are measured", "I have 12 months of runway or a funding plan", "Export markets are chosen on data, not anecdote",
      "I have an Importer Exporter Code before shipping", "Key contracts have been reviewed by a lawyer"],
    links: [["Startup India Seed Fund Scheme", "https://seedfund.startupindia.gov.in/", "Early-stage grants and debt via incubators"],
      ["Importer Exporter Code (DGFT)", "https://www.dgft.gov.in/", "Needed for most exports and imports"],
      ["Export credit insurance (ECGC)", "https://www.ecgc.in/", "Cover against buyer non-payment"]],
  },
  sustain: {
    title: "Sustain", line: "Governance, cash discipline and resilience for a business that lasts.",
    risks: ["Statutory filings have a calendar and an owner", "Receivables over 45 days are tracked weekly", "There is a board or advisory group that meets",
      "Key-person and cyber risks have a plan", "I report on environmental and social impact, even informally"],
    links: [["MSME Samadhaan", "https://samadhaan.msme.gov.in/", "File a case for delayed payments to MSMEs"],
      ["MCA filings", "https://www.mca.gov.in/", "Annual returns and company compliance"]],
  },
};


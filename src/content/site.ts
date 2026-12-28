/** Everything the site says about RYUKA. Keep it factual: list only real projects and real links. */

export const site = {
  name: "RYUKA",
  tagline: "Where Technology Takes Form.",
  description: "RYUKA designs and builds systems, applications, AI automation and bots.",
  /** Used for canonical and social links. Set NEXT_PUBLIC_SITE_URL once the site has a domain; Vercel supplies its own address. */
  url: process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  email: "ryuka811124@gmail.com",
  github: "https://github.com/ryuka811124",
};

export const nav = [
  { href: "/#philosophy", label: "Philosophy" },
  { href: "/#expertise", label: "Expertise" },
  { href: "/#work", label: "Work" },
  { href: "/#contact", label: "Contact" },
];

export const hero = {
  lines: ["Where Technology", "Takes Form."],
  text: "Systems, applications, automation and bots, designed and built as one body.",
  action: "See the work",
};

export const philosophy = {
  title: "Fluid enough to fit the problem. Strong enough to hold.",
  text: "RYUKA is the practice of one engineer. I take a system from its data model to the last detail of its interface, and I borrow from two things that never lose themselves in motion: water and the dragon.",
};

export const expertise = { title: "Four disciplines, one\u00a0body" };

export const contact = {
  title: "Bring the problem. We’ll find its form.",
  text: "Write a few lines about what you need, who will use it and when. A rough idea is enough to start.",
  action: "Write an email",
  subject: "A project for RYUKA",
};

export const principles = [
  { element: "Water", title: "Fit the problem", text: "I start from how people already work and let that decide the shape of the software. Tools are chosen last." },
  { element: "Dragon", title: "Keep a spine", text: "The rules live in one place, covered by tests. Screens and features can change around them without breaking what matters." },
  { element: "Technology", title: "Prove it works", text: "Tests, logs and plain error messages are part of the product. If something failed or was skipped, the software says so." },
];

export interface Discipline {
  id: "systems" | "applications" | "ai" | "bots";
  shot: "spine" | "scale" | "eye" | "whisker";
  anatomy: string;
  title: string;
  text: string;
  builds: string[];
  project: string;
}

export const disciplines: Discipline[] = [
  {
    id: "systems", shot: "spine", anatomy: "The spine", title: "System Development",
    text: "The structure that carries everything else. Records, rules and money connected in one model, so a change in one place is correct everywhere.",
    builds: ["Business management systems", "Data models and validation", "Reporting and audit trails"], project: "hinata",
  },
  {
    id: "applications", shot: "scale", anatomy: "The scales", title: "Application Development",
    text: "The surface people touch. Hundreds of small parts that move as one: fast, legible, and calm when something goes wrong.",
    builds: ["Web applications", "Browser extensions", "Desktop tools"], project: "github-repo-scan",
  },
  {
    id: "ai", shot: "eye", anatomy: "The eye", title: "AI & Automation",
    text: "Seeing what is coming. Data gathered on schedule, checked, and turned into forecasts and summaries that people can question.",
    builds: ["Data pipelines", "Forecasting", "Assistants built on language models"], project: "sakiyomi",
  },
  {
    id: "bots", shot: "whisker", anatomy: "The whiskers", title: "Bots & Integrations",
    text: "Sensing and connecting. Services that listen where a team already talks, and act on what they hear.",
    builds: ["Slack and chat bots", "API integrations", "Alerts and scheduled reports"], project: "work-hours-bot",
  },
];

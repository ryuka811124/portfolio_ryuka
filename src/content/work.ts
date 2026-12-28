import type { FigureName } from "@/components/Figure";

export interface CaseStudy {
  slug: string;
  title: string;
  kind: string;
  discipline: string;
  year: string;
  status: string;
  /** One or two sentences, shown in the list and at the top of the page. */
  summary: string;
  figure: FigureName;
  figureCaption: string;
  stack: string[];
  links: { label: string; href: string }[];
  problem: string[];
  approach: string[];
  decisions: { title: string; text: string }[];
  proof: string[];
  image?: { src: string; width: number; height: number; alt: string; caption: string };
}

/** Facts below come from each project's own code and README. Update them together. */
export const work: CaseStudy[] = [
  {
    slug: "hinata", title: "Hinata", kind: "Customer, reservation and finance management", discipline: "System Development",
    year: "2026", status: "Complete",
    summary: "One connected record for appointment-based businesses. Every booking knows its customer, every invoice knows its booking, and every payment reaches the report.",
    figure: "record", figureCaption: "One record runs from customer to report.",
    stack: ["Next.js", "React", "TypeScript", "Tailwind CSS", "Zod", "Vitest", "Playwright", "GitHub Actions"],
    links: [{ label: "Source on GitHub", href: "https://github.com/ryuka811124/hinata" }],
    problem: [
      "Salons, studios and clinics often keep customers, bookings and money in separate tools. The same visit is typed several times, and the numbers stop agreeing.",
      "Hinata puts all three in one system, in English and Japanese, on a desk or on a phone.",
    ],
    approach: [
      "The business rules are plain TypeScript with no interface code in them: conflicts, free slots, tax, balances and monthly reports. Every change passes through a single store that validates it, applies it, saves it and can undo it.",
      "The interface talks only to the store, and the store only to a small repository. The demo keeps data in the visitor's browser. Moving to a server database means writing one adapter with three methods.",
    ],
    decisions: [
      { title: "Refuse the double booking, then help", text: "A clash for the same staff member or customer is refused and the clashing booking is named. The form then suggests free start times." },
      { title: "Let finished work write the invoice", text: "Completing a paid booking drafts its invoice. Once sent, an invoice is locked and accepts partial or full payment, never more than is owed." },
      { title: "Count money in whole yen", text: "Amounts are integers. Consumption tax is calculated per invoice and rounded down, so totals always add up." },
    ],
    proof: ["52 unit and component tests", "10 end-to-end tests, on desktop and phone", "Every push runs type checks, tests and the build"],
    image: { src: "/work/hinata.png", width: 1440, height: 900, alt: "Hinata's dashboard, showing today's bookings and the month's finances", caption: "The dashboard, with fictional sample data." },
  },
  {
    slug: "github-repo-scan", title: "GitHub Repo Scan", kind: "Repository facts and malware check", discipline: "Application Development",
    year: "2026", status: "Live",
    summary: "Paste a link to a public repository and see whether to trust it before you clone it: age, activity, contributors, and a malware check of its files.",
    figure: "scan", figureCaption: "Every file is read. Nothing is run.",
    stack: ["Next.js", "React", "TypeScript", "GitHub API", "OpenSSF malicious packages", "VirusTotal"],
    links: [
      { label: "Open the app", href: "https://github-reposcan.vercel.app" },
      { label: "Source on GitHub", href: "https://github.com/ryuka811124/GitHub-RepoScan" },
    ],
    problem: [
      "Cloning an unfamiliar repository means trusting whoever wrote it. The signs that matter are spread across commit history, install scripts and dependency lists, and few people check them all.",
      "GitHub Repo Scan reads them in one pass and explains what it found.",
    ],
    approach: [
      "The app reads every file on the default branch and looks for remote shells, hidden or encoded code, password theft, harmful install scripts and disguised programs. Nothing from the repository is run or saved.",
      "Dependencies from npm, PyPI, crates.io and RubyGems are compared with the OpenSSF malicious-packages database. Programs and archives can also be looked up on VirusTotal by fingerprint, without uploading the file.",
    ],
    decisions: [
      { title: "Say what was not read", text: "The result says “No malware found” only when everything was read. Anything skipped is listed." },
      { title: "Never claim safety", text: "No scan can prove that code is safe. The app says so beside the result, and names what it does not cover." },
      { title: "Few requests", text: "One analysis uses about eight GitHub requests, so it works within ordinary rate limits." },
    ],
    proof: ["15 automated tests for link parsing and the scanner", "Runs on Vercel"],
  },
  {
    slug: "sakiyomi", title: "Sakiyomi", kind: "Sales pipeline and forecasting", discipline: "AI & Automation",
    year: "2026", status: "In development",
    summary: "A data pipeline that collects a wholesaler's orders, models them in a warehouse and prepares them for monthly sales forecasts by product.",
    figure: "pipeline", figureCaption: "From source system to forecast.",
    stack: ["Python", "FastAPI", "PostgreSQL", "dbt", "pandas"],
    links: [],
    problem: [
      "A forecast is only as good as the data under it. Orders arrive late, get cancelled days later, and products launch and disappear.",
      "Sakiyomi, Japanese for “reading ahead”, is being built to handle that mess first and forecast second. Its data is synthetic: a fictional wholesaler selling across Japan's eight regions.",
    ],
    approach: [
      "Orders are loaded incrementally. Only records changed since the last run are requested, page by page, and each page is saved together with its position. An interrupted run resumes where it stopped, and running again never duplicates a row.",
      "dbt then turns the raw tables into tested models: customers, products with their life-cycle stage, regions, dates and sales.",
    ],
    decisions: [
      { title: "Repeatable data", text: "Each day of sample data comes from its own seed. Running the pipeline tomorrow adds a day and changes nothing before it." },
      { title: "Ranges, not single numbers", text: "The forecast tables hold 80 % and 95 % ranges beside every estimate, so a plan can account for doubt." },
      { title: "Keep the error with the model", text: "The error of each candidate model is stored with the forecast, so the choice can be checked later." },
    ],
    proof: ["Extraction and warehouse models are in place", "The forecasting job and dashboard come next"],
  },
  {
    slug: "work-hours-bot", title: "Work-Hours Bot", kind: "Time tracking inside Slack", discipline: "Bots & Integrations",
    year: "2026", status: "In use by a private team",
    summary: "Start, break, resume and stop from a panel pinned in Slack. The bot keeps each person's time, posts the daily record and draws the team's day.",
    figure: "day", figureCaption: "A shift that crosses midnight belongs to both days.",
    stack: ["Node.js", "Slack Bolt", "Socket Mode", "SQLite", "SVG"],
    links: [],
    problem: [
      "A small remote team wanted honest working hours without opening another tool. They already spent the day in Slack.",
      "So the timesheet moved there: one pinned panel with a handful of buttons.",
    ],
    approach: [
      "Each press is recorded with the time Slack stamps on the click, so a slow network or a reconnect does not shift it. Sequences that make no sense, such as starting twice, are refused with a clear message, and the database enforces the same rule.",
      "The bot redraws a picture of the team's day after every press: work, breaks and the current time on a bar from 00:00 to 24:00. A web dashboard holds the charts.",
    ],
    decisions: [
      { title: "Split the day at midnight", text: "Work from 22:00 to 02:00 gives two hours to each day. Breaks are split the same way, so every daily total is true." },
      { title: "Corrections leave a trace", text: "People can fix a forgotten button themselves. Every change goes to an audit log, and corrected days are marked as edited." },
      { title: "Late is worse than silent", text: "A break notice missed while the bot was off is skipped, never posted at the wrong time." },
    ],
    proof: ["35 automated tests for the timer and the Slack messages"],
  },
];

export const findWork = (slug: string) => work.find((w) => w.slug === slug);

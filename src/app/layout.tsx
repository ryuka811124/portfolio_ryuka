import type { Metadata, Viewport } from "next";
import { Marcellus, Zalando_Sans } from "next/font/google";
import { Experience } from "@/components/Experience";
import { Header } from "@/components/Header";
import { MotionToggle } from "@/components/Controls";
import { TransitionProvider } from "@/components/Transition";
import { site } from "@/content/site";
import "./globals.css";

const display = Marcellus({ weight: "400", subsets: ["latin"], variable: "--font-display", display: "swap" });
const text = Zalando_Sans({ subsets: ["latin"], variable: "--font-text", display: "swap", adjustFontFallback: false });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name}. ${site.tagline}`, template: `%s | ${site.name}` },
  description: site.description,
  openGraph: { type: "website", siteName: site.name, title: `${site.name}. ${site.tagline}`, description: site.description, images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "The RYUKA dragon coiled through the letters RYUKA" }] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#05070a", colorScheme: "dark" };

/** Runs before paint, so the loading screen and calm mode never flash. If the scripts never arrive, the plain page shows. */
const boot = `(function(d){d.classList.add("js");var s;try{s=localStorage.getItem("ryuka-motion")}catch(e){}d.dataset.motion=s||(matchMedia("(prefers-reduced-motion: reduce)").matches?"still":"moving");setTimeout(function(){"live"in d.dataset||d.classList.remove("js")},15000)})(document.documentElement)`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
        <a className="skip" href="#content">Skip to content</a>
        <Experience displayFont={display.style.fontFamily} />
        <TransitionProvider>
          <Header />
          <main id="content" tabIndex={-1}>{children}</main>
          <footer className="footer" data-solid>
            <p>© {new Date().getFullYear()} {site.name}</p>
            <MotionToggle />
            <a href={site.github} rel="me noopener">GitHub</a>
          </footer>
        </TransitionProvider>
      </body>
    </html>
  );
}

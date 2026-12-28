import type { Metadata, Viewport } from "next";
import { Marcellus, Zalando_Sans } from "next/font/google";
import { Experience } from "@/components/Experience";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { TransitionProvider } from "@/components/Transition";
import { siteMetadata } from "@/lib/seo";
import "./globals.css";

const display = Marcellus({ weight: "400", subsets: ["latin"], variable: "--font-marcellus", display: "swap" });
const text = Zalando_Sans({ subsets: ["latin"], variable: "--font-zalando", display: "swap", adjustFontFallback: false });

export const metadata: Metadata = siteMetadata;
export const viewport: Viewport = { themeColor: "#05070a", colorScheme: "dark" };

/** Runs before paint, so the loading screen and calm mode never flash. If the scripts never arrive, the plain page shows. */
const boot = `(function(d){d.classList.add("js");var s;try{s=localStorage.getItem("ryuka-motion")}catch(e){}d.dataset.motion=s||(matchMedia("(prefers-reduced-motion: reduce)").matches?"still":"moving");setTimeout(function(){"live"in d.dataset||d.classList.remove("js")},15000)})(document.documentElement)`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
        <a className="fixed top-3 left-3 z-60 -translate-y-[200%] bg-white px-[1.1rem] py-[.7rem] text-void underline focus:translate-y-0" href="#content">Skip to content</a>
        <Experience displayFont={display.style.fontFamily} />
        <TransitionProvider>
          <Header />
          <main id="content" data-page tabIndex={-1}>{children}</main>
          <Footer />
        </TransitionProvider>
      </body>
    </html>
  );
}

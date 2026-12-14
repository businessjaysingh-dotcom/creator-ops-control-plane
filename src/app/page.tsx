import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import IntegrationMark from "@/components/IntegrationMark";
import BeforeAfter from "@/components/landing/BeforeAfter";
import Faq, { questions } from "@/components/landing/Faq";
import Reveal from "@/components/landing/Reveal";
import { description, headline, themeColor, title } from "@/components/landing/metadata";
import Features from "@/components/landing/Features";
import HowItWorks from "@/components/landing/HowItWorks";
import LandingHeroShowcase from "@/components/LandingHeroShowcase";
import LandingMenu, { LandingHeader } from "@/components/LandingMenu";
import { buttonStyle } from "@/components/Ui";
import s from "./landing.module.css";

export const metadata: Metadata = {
  icons: { icon: { url: "/cadence.svg", type: "image/svg+xml", sizes: "any" } },
  title,
  description,
  metadataBase: new URL("https://creator-ops-control-plane.vercel.app"),
  alternates: { canonical: "/" },
  openGraph: { title, description, url: "/", siteName: "Cadence Ops", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: questions.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
};

// TODO: Replace with a scheduling URL when Jay has one.
const walkthrough = "mailto:businessjaysingh@gmail.com?subject=Cadence%20Ops%2015-Min%20Walkthrough";

export const viewport = { themeColor, colorScheme: "dark" };

const integrations = [
  ["cloudflare", "Cloudflare R2"],
  ["discord", "Discord"],
  ["airtable", "Airtable"],
  ["wise", "Wise"],
  ["dots", "Dots"],
] as const;

function SectionLinks() {
  return (
    <>
      <a href="#how">How it works</a>
      <a href="#features">Features</a>
      <a href="#faq">FAQ</a>
    </>
  );
}

function Actions() {
  return (
    <div className={s.actions}>
      <Link href="/signup" className={buttonStyle()}>Create agency workspace <ArrowRight size={18} aria-hidden /></Link>
      <a href={walkthrough} className={buttonStyle("secondary")} title="Request a time by email">Book a 15-min walkthrough</a>
    </div>
  );
}

export default function LandingPage() {
  return (
    <Reveal className={s.page}>
      <link rel="preload" as="image" href="/demo/sample.jpg" fetchPriority="high" />
      <a className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-black focus:p-4" href="#main">Skip to content</a>
      <LandingHeader className={s.header}>
        <div className={s.wrap}>
          <Link href="/" className={s.brand} translate="no">
            <Image src="/cadence.svg" alt="" width={28} height={28} />
            Cadence Ops
          </Link>
          <nav aria-label="Main" className="hidden gap-8 lg:flex">
            <SectionLinks />
          </nav>
          <div className="flex items-center gap-2 sm:gap-6">
            <Link href="/login">Sign in</Link>
            <div className="hidden sm:block"><Link href="/signup" className={buttonStyle()}>Create workspace</Link></div>
            <LandingMenu><SectionLinks /></LandingMenu>
          </div>
        </div>
      </LandingHeader>
      <main id="main">
        <div className={`${s.wrap} ${s.hero}`}>
          <div className={s.heroCopy}>
            <p className={s.audience}>For UGC, creator and TikTok Shop agencies</p>
            <h1>{headline}</h1>
            <p className={s.intro}>
              One private place for creator uploads, clip review and the Friday payout close.
              Keep Discord and Airtable. Export a Wise or Dots CSV when you are ready to pay.
            </p>
            <Actions />
            <p className={s.setup}>Sample data loads in one click.</p>
          </div>
          <LandingHeroShowcase />
        </div>
        <div id="stack" className={`${s.wrap} ${s.integrations}`}>
          <p id="tools-label">Works with the tools you already use</p>
          <ul aria-labelledby="tools-label">
            {integrations.map(([mark, name]) => (
              <li key={mark}><IntegrationMark name={mark} />{name}</li>
            ))}
          </ul>
        </div>
        <BeforeAfter className={s.wrap} />
        <HowItWorks className={s.wrap} />
        <Features className={s.wrap} />
        <Faq className={s.wrap} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c") }} />
        <section id="book-walkthrough" className={`${s.wrap} ${s.end}`}>
          <h2>Run your next Friday close in Cadence Ops</h2>
          <p className={s.intro}>Set up your workspace, load the sample data and walk one clip from upload to CSV.</p>
          <Actions />
        </section>
      </main>
      <footer className={s.wrap}>
        <div>Cadence Ops<span>Built by Jay Singh</span></div>
        <nav aria-label="Footer">
          <SectionLinks />
          <Link href="/submit">Submit a clip</Link>
          <Link href="/portal">Creator portal</Link>
          <Link href="/login">Sign in</Link>
        </nav>
      </footer>
    </Reveal>
  );
}

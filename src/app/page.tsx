import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import IntegrationMark from "@/components/IntegrationMark";
import AmbientLayer from "@/components/landing/AmbientLayer";
import ambient from "@/components/landing/AmbientLayer.module.css";
import BeforeAfter from "@/components/landing/BeforeAfter";
import Faq, { questions } from "@/components/landing/Faq";
import Reveal from "@/components/landing/Reveal";
import { description, themeColor, title } from "@/components/landing/metadata";
import Statement from "@/components/landing/Statement";
import FinalBatchPreview from "@/components/landing/FinalBatchPreview";
import MotionStory from "@/components/landing/MotionStory";
import ProofStage from "@/components/landing/ProofStage";
import Features from "@/components/landing/Features";
import HowItWorks from "@/components/landing/HowItWorks";
import LandingNav from "@/components/landing/LandingNav";
import LandingMenu from "@/components/LandingMenu";
import { buttonStyle } from "@/components/Ui";
import s from "./landing.module.css";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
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

const integrations = ["cloudflare", "discord", "airtable", "wise", "dots"] as const;

function Brand() {
  return (
    <Link href="/" className={s.brand} translate="no">
      <Image src="/cadence.svg" alt="" width={24} height={24} />
      Cadence Ops
    </Link>
  );
}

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
      <a className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-black focus:p-4" href="#main">Skip to content</a>
      <LandingNav>
        <div className={s.wrap}>
          <Brand />
          <nav aria-label="Main" className={s.desktopLinks}>
            <SectionLinks />
          </nav>
          <div className={s.account}>
            <Link href="/login">Sign in</Link>
            <div className={s.workspace}><Link href="/signup" className={buttonStyle()}>Create workspace</Link></div>
            <LandingMenu><SectionLinks /></LandingMenu>
          </div>
        </div>
      </LandingNav>
      <main id="main">
        <div className={`${s.wrap} ${s.hero} ${ambient.scope}`}>
          <AmbientLayer scene="studio" />
          <p className={s.audience}>For UGC, creator and TikTok Shop agencies</p>
          <h1>Every Friday payout, backed by proof.</h1>
          <p className={s.intro}>
            Cadence Ops checks each clip, holds anyone not ready to be paid and hands you the Wise or Dots payout file. Keep Discord and Airtable.
          </p>
          <Actions />
          <p className={s.setup}>Sample data loads in one click.</p>
        </div>
        <div id="proof-stage-slot"><ProofStage /></div>
        <MotionStory />
        <div id="stack" className={`${s.wrap} ${s.integrations}`}>
          <p id="tools-label">Works with Cloudflare R2, Discord, Airtable, Wise and Dots</p>
          <ul aria-hidden="true">
            {integrations.map(mark => (
              <li key={mark}><IntegrationMark name={mark} /></li>
            ))}
          </ul>
        </div>
        <Statement />
        <HowItWorks className={s.wrap} />
        <Features className={s.wrap} />
        <BeforeAfter className={s.wrap} />
        <Faq className={s.wrap} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c") }} />
        <section id="book-walkthrough" className={`${s.wrap} ${s.end} ${ambient.scope}`}>
          <AmbientLayer scene="studio" />
          <h2>Run your next Friday close in Cadence Ops</h2>
          <p className={s.intro}>Set up your workspace, load the sample data and walk one clip from upload to CSV.</p>
          <Actions />
          <div className={ambient.foreground} data-skip-reveal><FinalBatchPreview /></div>
        </section>
      </main>
      <footer className={s.wrap}>
        <div className={s.footerBrand}>
          <Brand />
          <p>© 2026 Cadence Ops</p>
        </div>
        <nav aria-label="Product">
          <strong>Product</strong>
          <SectionLinks />
        </nav>
        <nav aria-label="Creators">
          <strong>Creators</strong>
          <Link href="/submit">Submit a clip</Link>
          <Link href="/portal">Creator portal</Link>
        </nav>
        <nav aria-label="Account">
          <strong>Account</strong>
          <Link href="/login">Sign in</Link>
          <Link href="/signup">Create workspace</Link>
        </nav>
        <nav aria-label="Legal">
          <strong>Legal</strong>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </nav>
      </footer>
    </Reveal>
  );
}

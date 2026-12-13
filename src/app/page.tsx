import Link from "next/link";
import { ArrowRightIcon, ChevronDownIcon } from "@/components/Icons";
import LandingHeroShowcase from "@/components/LandingHeroShowcase";
import LandingMenu from "@/components/LandingMenu";
import { buttonStyle } from "@/components/Ui";
import s from "./landing.module.css";

export const metadata = {
  title: "Cadence Ops | Creator review and Friday payouts by Jay Singh",
  description: "Review UGC and TikTok Shop clips, check payout holds and export eligible creator payments for Wise or Dots.",
};

const walkthrough = "mailto:businessjaysingh@gmail.com?subject=Cadence%20Ops%2015-Min%20Walkthrough";

const steps = [
  ["Collect clips in one place", "Share your agency’s intake link. Creators can upload a video or send a Drive link. Duplicate file checks catch repeat uploads."],
  ["Review each submission", "Watch the clip, check compliance flags and confirm the creator and campaign. Approve it or request a fix."],
  ["Close Friday’s batch", "Review the totals and holds before posting earnings to the creator portal. Export eligible payees for Wise or Dots. You send the payments separately."],
];

const integrations = [
  ["Discord", "Send review decisions and revision notes to your team’s channel."],
  ["Airtable", "Log reviewed submissions in your existing base."],
  ["Wise and Dots", "Download a CSV for each provider after batch approval."],
];

function Actions() {
  return (
    <div className={s.actions}>
      <Link href="/signup" className={buttonStyle()}>Create agency workspace <ArrowRightIcon /></Link>
      <a href={walkthrough} className={buttonStyle("secondary")} title="Request a time by email">Book 15-min walkthrough</a>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className={s.page}>
      <a className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-white focus:p-4" href="#main">Skip to content</a>
      <header className={s.header}>
        <div className={s.wrap}>
          <Link href="/" className={s.brand} translate="no">
            <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
              <rect width="32" height="32" rx="9" fill="var(--accent)" />
              <path d="M9 14v8m7-14v16m7-14v8" stroke="white" strokeWidth="3.5" strokeLinecap="round" />
            </svg>
            Cadence Ops
          </Link>
          <nav aria-label="Main" className="hidden gap-8 lg:flex">
            <a href="#chapters">How it works</a>
            <a href="#stack">Integrations</a>
          </nav>
          <div className="flex items-center gap-4 sm:gap-6">
            <Link href="/login" className="py-3">Sign in</Link>
            <div className="hidden lg:block"><Link href="/app" className={buttonStyle()}>Open workspace <ArrowRightIcon /></Link></div>
            <LandingMenu />
          </div>
        </div>
      </header>
      <main id="main">
        <div className={`${s.wrap} ${s.hero}`}>
          <div>
            <p className="mb-4 text-sm font-semibold text-blue-700">For UGC and TikTok Shop agencies</p>
            <h1>Review creator clips.<br />Know who to pay<br />on Friday.</h1>
            <p className={s.intro}>
              Replace creator intake forms in Google Forms, Tally or Typeform and your Friday payout spreadsheets.
              Connect Discord and Airtable, then export CSVs for Wise or Dots.
            </p>
            <Actions />
            <div className={s.byline}>
              <a href="#demo">Try the interactive demo <ChevronDownIcon /></a>
              <span>Built by Jay Singh</span>
            </div>
          </div>
          <LandingHeroShowcase />
        </div>
        <section id="chapters" className={s.workflow}>
          <div className={`${s.wrap} ${s.section}`}>
            <div>
              <h2>From first upload to Friday payout</h2>
              <p className={s.note}>A missing W-9 keeps the creator’s entire payout out of the export, even if their clips are approved.</p>
            </div>
            <ol>
              {steps.map(([title, text], i) => (
                <li key={title}>
                  <span>0{i + 1}</span>
                  <div><h3>{title}</h3><p>{text}</p></div>
                </li>
              ))}
            </ol>
          </div>
        </section>
        <section id="stack" className={`${s.wrap} ${s.section}`}>
          <h2>Integrations and exports</h2>
          <dl>
            {integrations.map(([name, text]) => (
              <div key={name}><dt>{name}</dt><dd>{text}</dd></div>
            ))}
          </dl>
        </section>
        <section id="book-walkthrough" className={`${s.wrap} ${s.end}`}>
          <h2>Review your next clip in Cadence Ops</h2>
          <Actions />
        </section>
      </main>
      <footer className={s.wrap}>
        <span>Cadence Ops by Jay Singh</span>
        <Link href="/submit">Submit clip</Link>
        <Link href="/portal">Creator portal</Link>
        <Link href="/login">Sign in</Link>
      </footer>
    </div>
  );
}

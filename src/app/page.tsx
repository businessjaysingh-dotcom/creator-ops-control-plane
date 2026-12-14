import { Geist_Mono } from "next/font/google";
import Link from "next/link";
import { ArrowRightIcon, ChevronDownIcon, CheckIcon, AlertIcon, LockIcon } from "@/components/Icons";
import LandingHeroShowcase from "@/components/LandingHeroShowcase";
import LandingMenu from "@/components/LandingMenu";
import { buttonStyle } from "@/components/Ui";
import s from "./landing.module.css";

export const metadata = {
  title: "Cadence Ops | Creator review and Friday payouts by Jay Singh",
  description: "Review UGC and TikTok Shop clips, check payout holds and export eligible creator payments for Wise or Dots.",
};

const walkthrough = "mailto:businessjaysingh@gmail.com?subject=Cadence%20Ops%2015-Min%20Walkthrough";

const mono = Geist_Mono({ subsets: ["latin"], variable: "--control-mono" });
export const viewport = { themeColor: "#0B0D10", colorScheme: "dark" };

// Monochrome masks from Simple Icons and the Dots site favicon.
const integrations = [
  ["cloudflare", "Cloudflare R2", "Private video storage"],
  ["discord", "Discord", "Creator feedback"],
  ["airtable", "Airtable", "Review records"],
  ["wise", "Wise", "Payout CSV"],
  ["dots", "Dots", "Payout CSV"],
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
    <div className={`${s.page} ${mono.variable}`}>
      <a className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-black focus:p-4" href="#main">Skip to content</a>
      <header className={s.header}>
        <div className={s.wrap}>
          <Link href="/" className={s.brand} translate="no">
            <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
              <rect width="32" height="32" rx="9" fill="var(--accent)" />
              <path d="M9 14v8m7-14v16m7-14v8" stroke="var(--canvas)" strokeWidth="3.5" strokeLinecap="round" />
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
            <p className={s.audience}>For UGC and TikTok Shop agencies</p>
            <h1>Review creator clips.<br />Know who to pay <span>on Friday.</span></h1>
            <p className={s.intro}>
              Replace Google Forms, Tally or Typeform intake and Friday spreadsheets.
              Keep Discord and Airtable. Export payout CSVs for Wise or Dots.
            </p>
            <Actions />
            <div className={s.byline}>
              <a href="#demo">Try the demo <ChevronDownIcon /></a>
              <span>Built by Jay Singh</span>
            </div>
          </div>
          <LandingHeroShowcase />
        </div>
        <section id="stack" className={`${s.wrap} ${s.integrations}`}>
          <h2>Integrations and exports</h2>
          <ul>
            {integrations.map(([mark, name, purpose]) => (
              <li key={mark}>
                <span aria-hidden="true" style={{maskImage: `url(/marks/${mark}.svg)`}} />
                <div><strong>{name}</strong><p>{purpose}</p></div>
              </li>
            ))}
          </ul>
        </section>
        <section id="chapters" className={`${s.wrap} ${s.workflow}`}>
          <h2>What makes the Friday file?</h2>
          <p>Follow a clip from submission to the payout export.</p>
          <div className={s.cards}>
            <article>
              <div className={s.visual}>
                <div className={s.file}>
                  <LockIcon className="size-5" />
                  <div>Morning routine.mp4<small>Private upload</small></div>
                  <CheckIcon className="size-5" />
                </div>
                <div className={s.file}>
                  <AlertIcon className="size-5" />
                  <div>Renamed clip.mp4<small>Matching SHA-256</small></div>
                  <span>Blocked</span>
                </div>
              </div>
              <h3>Catch repeat uploads</h3>
              <p>Collect videos or Drive links through one agency form. Uploading the same file under a different name still triggers the duplicate check.</p>
            </article>
            <article>
              <div className={s.visual}>
                <div className={s.checks}>
                  <div>Clip review <span><CheckIcon /> Approved</span></div>
                  <div>Tax documents <span><AlertIcon /> Missing W-9</span></div>
                  <div>CSV export <span><LockIcon /> Payee held</span></div>
                </div>
              </div>
              <h3>Keep held payees out of the CSV</h3>
              <p>Even with an approved clip, a missing W-9 keeps the creator’s entire payout out of the export. Review holds before you approve the batch.</p>
            </article>
          </div>
          <div className={s.finish}>
            <div>
              <h3>You decide when to send money</h3>
              <p>Approving a batch posts earnings to the creator portal. Download the eligible payees and send payments separately through Wise or Dots.</p>
            </div>
            <div className={s.exports}>
              <span>Friday batch</span><ArrowRightIcon />
              <div><span>Wise.csv</span><span>Dots.csv</span></div>
            </div>
          </div>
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

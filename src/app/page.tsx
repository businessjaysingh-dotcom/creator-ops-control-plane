import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Check, TriangleAlert, LockKeyhole } from "lucide-react";
import IntegrationMark from "@/components/IntegrationMark";
import SamplePlayer from "@/components/SamplePlayer";
import LandingMenu, { LandingHeader } from "@/components/LandingMenu";
import { buttonStyle } from "@/components/Ui";
import s from "./landing.module.css";

export const metadata = {
  icons: { icon: { url: "/cadence.svg", type: "image/svg+xml", sizes: "any" } },
  title: "Cadence Ops | Creator review and Friday payouts by Jay Singh",
  description: "Review UGC and TikTok Shop clips, check payout holds and export eligible creator payments for Wise or Dots.",
};

// TODO: Replace with a scheduling URL when Jay has one.
const walkthrough = "mailto:businessjaysingh@gmail.com?subject=Cadence%20Ops%2015-Min%20Walkthrough";

export const viewport = { themeColor: "#0B0D10", colorScheme: "dark" };

const integrations = [
  ["cloudflare", "Cloudflare R2", "Private video storage"],
  ["discord", "Discord", "Creator feedback"],
  ["airtable", "Airtable", "Review records"],
  ["wise", "Wise", "Payout CSV"],
  ["dots", "Dots", "Payout CSV"],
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
    <div className={s.page}>
      <link rel="preload" as="image" href="/demo/morning.jpg" fetchPriority="high" />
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
            <div className="hidden sm:block"><Link href="/login">Sign in</Link></div>
            <Link href="/signup" className={buttonStyle()}>Create workspace</Link>
            <LandingMenu><SectionLinks /></LandingMenu>
          </div>
        </div>
      </LandingHeader>
      <main id="main">
        <div className={`${s.wrap} ${s.hero}`}>
          <div className={s.heroCopy}>
            <p className={s.audience}>For UGC, creator and TikTok Shop agencies</p>
            <h1>Review every clip. Pay the right creators on Friday.</h1>
            <p className={s.intro}>
              One private place for creator uploads, clip review and the Friday payout close.
              Keep Discord and Airtable. Export a Wise or Dots CSV when you are ready to pay.
            </p>
            <Actions />
            <p className={s.setup}>Free to set up. Sample data loads in one click.</p>
          </div>
          <SamplePlayer className={s.player} />
        </div>
        <section id="stack" className={`${s.wrap} ${s.integrations}`}>
          <h2>Integrations and exports</h2>
          <ul>
            {integrations.map(([mark, name, purpose]) => (
              <li key={mark}>
                <span><IntegrationMark name={mark} /></span>
                <div><strong>{name}</strong><p>{purpose}</p></div>
              </li>
            ))}
          </ul>
        </section>
        <section id="chapters" className={`${s.wrap} ${s.workflow}`}>
          {/* Temporary nav targets until the dedicated sections are in place. */}
          <h2 id="how">Which payouts make Friday’s CSV?</h2>
          <p>Follow a clip from submission to the payout export.</p>
          <div id="features" className={s.cards}>
            <article>
              <div className={s.visual}>
                <div className={s.file}>
                  <LockKeyhole size={18} aria-hidden />
                  <div>Morning routine.mp4<small>Private upload</small></div>
                  <Check size={18} aria-hidden />
                </div>
                <div className={s.file}>
                  <TriangleAlert size={18} aria-hidden />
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
                  <div>Clip review <span><Check size={18} aria-hidden /> Approved</span></div>
                  <div>Tax documents <span><TriangleAlert size={18} aria-hidden /> Missing W-9</span></div>
                  <div>CSV export <span><LockKeyhole size={18} aria-hidden /> Payee held</span></div>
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
              <span>Friday batch</span><ArrowRight size={18} aria-hidden />
              <div><span>Wise.csv</span><span>Dots.csv</span></div>
            </div>
          </div>
        </section>
        <section id="book-walkthrough" className={`${s.wrap} ${s.end}`}>
          <h2 id="faq">Review your next clip in Cadence Ops</h2>
          <Actions />
        </section>
      </main>
      <footer className={s.wrap}>
        <span>Built by Jay Singh</span>
        <Link href="/submit">Submit clip</Link>
        <Link href="/portal">Creator portal</Link>
        <Link href="/login">Sign in</Link>
      </footer>
    </div>
  );
}

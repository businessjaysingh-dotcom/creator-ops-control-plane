import DuplicateBlock from "./diagrams/DuplicateBlock";
import BatchToCsv from "./diagrams/BatchToCsv";
import W9Hold from "./diagrams/W9Hold";
import SyncTick from "./diagrams/SyncTick";
import SparkRadar from "./diagrams/SparkRadar";
import Watchlist from "./diagrams/Watchlist";
import Margin from "./diagrams/Margin";
import PortalStreak from "./diagrams/PortalStreak";
import s from "./Features.module.css";

const features = [
  {
    title: "Private archive and duplicate block",
    benefit: "Clips never expire, and repeats never get paid twice.",
    proof: "Uploads go straight to a private Cloudflare R2 bucket, up to 250 MB. A file with the same SHA-256 fingerprint is rejected, even renamed.",
    Diagram: DuplicateBlock,
  },
  {
    title: "Friday Payout Close",
    benefit: "Know exactly who gets paid before you open Wise.",
    proof: "Approving a batch posts every line to the ledger in one step. Export one CSV row per eligible creator for Wise or Dots.",
    Diagram: BatchToCsv,
  },
  {
    title: "W-9 gate",
    benefit: "No W-9, no payout line.",
    proof: "A creator without a verified W-9 stays out of the CSV for the whole batch, even with approved clips.",
    Diagram: W9Hold,
  },
  {
    title: "Daily QA with Discord and Airtable sync",
    benefit: "Review where the video is, not in a chat thread.",
    proof: "Approve or request a fix beside the player. Each decision posts to Discord and updates Airtable, and a failed send can be retried.",
    Diagram: SyncTick,
  },
  {
    title: "Spark code expiry radar",
    benefit: "See Spark Ads codes before they expire.",
    proof: "Codes are listed by expiry date, with anything due in the next 7 days counted on your dashboard.",
    Diagram: SparkRadar,
  },
  {
    title: "Watchlist and view milestone holds",
    benefit: "Bonuses wait until the proof is in.",
    proof: "Posts missing a live link or proof stay on the watchlist, and view milestone payouts hold until they are checked.",
    Diagram: Watchlist,
  },
  {
    title: "Client retainer margin",
    benefit: "See what each client retainer leaves after creator costs.",
    proof: "Each campaign compares its monthly retainer with the creator ledger costs recorded this month.",
    Diagram: Margin,
  },
  {
    title: "Realtime creator portal",
    benefit: "Creators check their own status instead of messaging you.",
    proof: "Creators sign in with a confirmed email to see clips, posted earnings, proof links and a 21-day posting streak. Earnings refresh live after a batch posts.",
    Diagram: PortalStreak,
  },
];

export default function Features({ className }: { className: string }) {
  return (
    <section id="features" className={`${className} ${s.features}`} aria-labelledby="features-title">
      <p className={s.eyebrow}>What&apos;s built</p>
      <h2 id="features-title">Everything between the upload and the payout</h2>
      <div className={s.grid} data-reveal-list>
        {features.map(({ title, benefit, proof, Diagram }) => (
          <article key={title}>
            <div className={s.visual} data-diagram aria-hidden="true">
              <span className={s.sample}>Sample data</span>
              <Diagram />
            </div>
            <h3>{title}</h3>
            <p className={s.benefit}>{benefit}</p>
            <p className={s.proof}>{proof}</p>
          </article>
        ))}
      </div>
      <p className={s.trust}>Each agency&apos;s data is separated with row level security. Accounts need a confirmed email.</p>
    </section>
  );
}

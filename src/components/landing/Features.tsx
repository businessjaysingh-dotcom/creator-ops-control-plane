import { ChartNoAxesCombined, CircleUserRound, Clock3, MessageCircle, ScanEye } from "lucide-react";
import { workspaceTrust } from "./metadata";
import FeatureGallery from "./FeatureGallery";
import DuplicateBlock from "./diagrams/DuplicateBlock";
import BatchToCsv from "./diagrams/BatchToCsv";
import W9Hold from "./diagrams/W9Hold";
import s from "./Features.module.css";

const primary = [
  {
    title: "Friday Payout Close",
    benefit: "Know exactly who gets paid before you open Wise.",
    proof: "Approving a batch posts every line to the ledger in one step. Export one CSV row per eligible creator for Wise or Dots.",
    Diagram: BatchToCsv,
  },
  {
    title: "Private archive and duplicate block",
    benefit: "Clips never expire, and repeats never get paid twice.",
    proof: "Uploads go straight to a private Cloudflare R2 bucket, up to 250 MB. A file with the same SHA-256 fingerprint is rejected, even renamed.",
    Diagram: DuplicateBlock,
  },
  {
    title: "W-9 gate",
    benefit: "No W-9, no payout line.",
    proof: "A creator without a verified W-9 stays out of the CSV for the whole batch, even with approved clips.",
    Diagram: W9Hold,
  },
];

const compact = [
  [MessageCircle, "Daily QA with Discord and Airtable sync", "Review where the video is, not in a chat thread."],
  [Clock3, "Spark code expiry radar", "See Spark Ads codes before they expire."],
  [ScanEye, "Watchlist and view milestone holds", "Bonuses wait until the proof is in."],
  [ChartNoAxesCombined, "Client retainer margin", "See what each client retainer leaves after creator costs."],
  [CircleUserRound, "Realtime creator portal", "Creators check their own status instead of messaging you."],
] as const;

export default function Features({ className }: { className: string }) {
  return (
    <section id="features" className={`${className} ${s.features}`} aria-labelledby="features-title">
      <p className={s.eyebrow}>What&apos;s built</p>
      <h2 id="features-title">Everything between the upload and the payout</h2>
      <div className={s.grid} data-reveal-list>
        {primary.map(({ title, benefit, proof, Diagram }) => (
          <article key={title}>
            <div>
              <h3>{title}</h3>
              <p className={s.benefit}>{benefit}</p>
              <p className={s.proof}>{proof}</p>
            </div>
            <div className={s.visual} data-diagram aria-hidden="true"><Diagram /></div>
          </article>
        ))}
      </div>
      <FeatureGallery titles={compact.map(([, title]) => title)}>
        {compact.map(([Icon, title, description]) => (
          <article key={title}>
            <Icon size={20} aria-hidden />
            <h3>{title}</h3>
            <p>{description}</p>
          </article>
        ))}
      </FeatureGallery>
      <p className={s.sample}>Product visuals use sample data.</p>
      <p className={s.trust}>{workspaceTrust}</p>
    </section>
  );
}

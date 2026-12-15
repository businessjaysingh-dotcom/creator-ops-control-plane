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
    title: "Payout holds",
    benefit: "No W-9, no payout line.",
    proof: "A creator without a verified W-9 stays out of the CSV for the whole batch, even with approved clips.",
    Diagram: W9Hold,
  },
];

export default function Features({ className }: { className: string }) {
  return (
    <section id="features" className={`${className} ${s.features}`} aria-labelledby="features-title">
      <p className={s.eyebrow}>What&apos;s built</p>
      <h2 id="features-title">Everything between the upload and the payout</h2>
      <p className={s.sample}>Sample data</p>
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
      <FeatureGallery />
      <p className={s.support}><strong>Also built in:</strong> Daily QA with Discord and Airtable sync, plus Watchlist and view milestone holds.</p>
      <p className={s.trust}>{workspaceTrust}</p>
    </section>
  );
}

import { workspaceTrust } from "./metadata";
import FeatureGallery from "./FeatureGallery";
import DuplicateBlock from "./diagrams/DuplicateBlock";
import { BonusHold, DecisionUpdates, HeldLines } from "./diagrams/PayoutChecks";
import s from "./Features.module.css";

const outcomes = [
  {
    title: "Pay only what is ready.",
    detail: "Held lines stay out of the Wise or Dots file, with the reason next to each one.",
    Diagram: HeldLines,
  },
  {
    title: "Never pay twice for one clip.",
    detail: "A repeat upload is stopped before anyone reviews it.",
    Diagram: DuplicateBlock,
  },
  {
    title: "Your team hears it where they already work.",
    detail: "Send approvals and fix requests to Slack, Discord and Airtable. Mark the batch paid and creators see it in their portal.",
    Diagram: DecisionUpdates,
  },
  {
    title: "Bonuses wait for proof.",
    detail: "A sudden view spike holds the milestone payout until you check it.",
    Diagram: BonusHold,
  },
];

export default function Features({ className }: { className: string }) {
  return (
    <section id="features" className={`${className} ${s.features}`} aria-labelledby="features-title">
      <div className={s.eyebrow}>What&apos;s built <span>Sample data</span></div>
      <h2 id="features-title">Nothing goes in the payout file until it&apos;s checked.</h2>
      <p className={s.trust}>{workspaceTrust}</p>
      <div className={s.grid} data-skip-reveal>
        {outcomes.map(({ title, detail, Diagram }) => (
          <article key={title}>
            <div className={s.visual}><Diagram /></div>
            <div className={s.caption}><h3>{title}</h3>{" "}<p>{detail}</p></div>
          </article>
        ))}
      </div>
      <FeatureGallery />
    </section>
  );
}

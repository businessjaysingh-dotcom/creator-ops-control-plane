import s from "./HowItWorks.module.css";

const steps = [
  {
    title: "Collect",
    body: "Share one intake link. Creators upload the video file or paste a Drive link. Repeat files are blocked before anyone reviews them.",
  },
  {
    title: "Review",
    body: "Watch the clip in Daily QA, jump to flagged moments, then approve or request a fix. Discord and Airtable update on their own.",
  },
  {
    title: "Close Friday",
    body: "Approve the batch. Earnings post to each creator's portal, held creators stay out, and you download the Wise or Dots CSV.",
  },
];

export default function HowItWorks({ className }: { className: string }) {
  return (
    <section id="how" className={`${className} ${s.section}`} aria-labelledby="how-title">
      <p className={s.eyebrow}>How it works</p>
      <h2 id="how-title">From upload to payout file in three steps</h2>
      <p className={s.lead}>Follow one clip from the creator&apos;s phone to Friday&apos;s CSV.</p>
      {/* Temporary nav target until Features has its own section. */}
      <ol id="features" className={s.steps}>
        {steps.map(({ title, body }, index) => (
          <li key={title}>
            <span className={s.number} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            <h3>{title}</h3>
            <p>{body}</p>
          </li>
        ))}
      </ol>
      <p className={s.note}>Cadence never moves money. You send payments in Wise or Dots.</p>
    </section>
  );
}

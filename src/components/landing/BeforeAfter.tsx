import { status } from "./samplePayouts";
import s from "./BeforeAfter.module.css";

const comparisons = [
  ["Checking every clip by hand the night before payday", "Only approved, cleared lines make the Wise or Dots file.", status.ready],
  ["The same clip sent again and paid twice", "Exact repeat uploads are refused before anyone reviews them.", status.blocked],
  ['"Was it approved?" DMs and rejections with no reason', "Each review decision posts to Discord and updates Airtable.", status.approved],
  [`"Where's my money?" texts every other day`, "Creators check clip status and pending pay in their portal.", status.pending],
  ["No idea what you kept, or who to hold", "Monthly margin per client. Missing W-9s stay out of the file.", status.held],
] as const;

export default function BeforeAfter({ className }: { className: string }) {
  return (
    <section id="before-after" aria-labelledby="comparison-title" className={`${className} ${s.section}`}>
      <p className={s.eyebrow}>Why agencies switch</p>
      <h2 id="comparison-title">Close Friday without chasing anyone</h2>
      <p className={s.lead}>Every clip moves from upload to review to a checked payout line. Creators can see where their clips stand.</p>
      <div className={s.split}>
        <div className={s.head} aria-hidden>
          <strong>Friday today</strong>
          <strong>With Cadence Ops</strong>
        </div>
        <dl>
          {comparisons.map(([before, after, label]) => (
            <div className={s.pair} key={label}>
              <dt><span>Friday today</span>{before}</dt>
              <dd>
                <span>With Cadence Ops</span>
                <p>{after}</p>
                <strong className={s.pill} data-status={label}>{label}</strong>
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <p className={s.note}>Cadence Ops exports the file; your agency sends the money.</p>
    </section>
  );
}

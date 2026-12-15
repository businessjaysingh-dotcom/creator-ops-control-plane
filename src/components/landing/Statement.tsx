import AmbientLayer from "./AmbientLayer";
import ambient from "./AmbientLayer.module.css";
import s from "./Statement.module.css";

const facts = [
  ["Duplicate files blocked", "Each upload gets a SHA-256 fingerprint. The same file under a new name is rejected."],
  ["No W-9, no payout line", "A creator without a verified W-9 stays out of the CSV for the whole batch."],
  ["One file for Wise or Dots", "One CSV row per eligible creator. Cadence never moves money."],
];

export default function Statement() {
  return (
    <section id="statement" className={`${s.band} ${ambient.scope}`} aria-labelledby="statement-title">
      <AmbientLayer scene="edit" />
      <p className={s.eyebrow}>Why agencies switch</p>
      <h2 id="statement-title">Every line has a reason.</h2>
      <p className={s.lead}>Before anyone is paid, Cadence Ops checks the clip, the post and the paperwork. You see the result on every line.</p>
      <ul data-reveal-list data-stagger-interval="0.1">
        {facts.map(([title, body]) => <li key={title}><h3>{title}</h3><p>{body}</p></li>)}
      </ul>
    </section>
  );
}

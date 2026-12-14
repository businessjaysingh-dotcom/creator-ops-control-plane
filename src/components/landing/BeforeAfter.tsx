import { Check, Minus } from "lucide-react";
import s from "./BeforeAfter.module.css";

const comparisons = [
  {
    today: "Creators send clips through Google Forms or Typeform, and someone matches files to names by hand.",
    cadence: "Creators upload to one link. Each clip lands in your workspace tied to the creator and campaign.",
  },
  {
    today: "Drive links expire or lose access, so the clip is gone when the client asks for it.",
    cadence: "Clips go straight to private Cloudflare R2 storage, up to 250 MB each, with a Drive or URL fallback.",
  },
  {
    today: "The same clip comes back under a new name and gets paid twice.",
    cadence: "Every file gets a SHA-256 fingerprint. The same file under a new name is blocked.",
  },
  {
    today: "Feedback is buried in Discord threads and nobody is sure which version was approved.",
    cadence: "Approve or request a fix next to the video. The result posts to Discord and updates Airtable.",
  },
  {
    today: "Friday means a spreadsheet, a calculator and hoping nobody is missing a W-9.",
    cadence: "Friday Payout Close holds anyone without a verified W-9 and exports a Wise or Dots CSV.",
  },
];

export default function BeforeAfter({ className }: { className: string }) {
  return (
    <section id="before-after" className={className}>
      <p className={s.eyebrow}>Why agencies switch</p>
      <h2 id="comparison-title">Friday should not depend on a spreadsheet</h2>
      <table className={s.comparison} aria-labelledby="comparison-title">
        <thead className="sr-only md:not-sr-only">
          <tr>
            <th scope="col">Today</th>
            <th scope="col">With Cadence Ops</th>
          </tr>
        </thead>
        <tbody>
          {comparisons.map(({ today, cadence }) => (
            <tr key={today}>
              <td>
                <span aria-hidden="true" className="md:hidden">Today</span>
                <p><Minus size={16} aria-hidden />{today}</p>
              </td>
              <td>
                <span aria-hidden="true" className="md:hidden">With Cadence Ops</span>
                <p><Check size={16} aria-hidden />{cadence}</p>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

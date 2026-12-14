import { ChevronDown } from "lucide-react";
import s from "./Faq.module.css";

export const questions = [
  {
    question: "What is Cadence Ops?",
    answer: "Cadence Ops is an intake, review and payout tool for UGC, creator and TikTok Shop agencies. Creators upload clips to one link, your team approves them or asks for fixes, and on Friday you export a payout file for Wise or Dots.",
  },
  {
    question: "Do I have to stop using Discord and Airtable?",
    answer: "No. When you approve a clip or request a fix, Cadence posts the result to your Discord channel and updates your Airtable table. If a send fails, you can retry it from Connections.",
  },
  {
    question: "Where are creator videos stored, and who can see them?",
    answer: "Videos upload from the creator's browser straight to a private Cloudflare R2 bucket and play only for signed-in members of your agency workspace. Each agency's data is kept separate with row level security, and every account needs a confirmed email.",
  },
  {
    question: "Does Cadence send creator payments?",
    answer: "No. Cadence works out who is eligible and exports a CSV, and you send the money in Wise or Dots. Approving a batch posts earnings to each creator's portal, and anyone without a verified W-9 is held out of the file.",
  },
  {
    question: "How does Cadence stop duplicate clips?",
    answer: "Every uploaded file gets a SHA-256 fingerprint. If the same file comes in again, even under a new name, Cadence blocks it so it cannot be approved and paid twice.",
  },
];

export default function Faq({ className }: { className: string }) {
  return (
    <section id="faq" className={`${className} ${s.section}`} aria-labelledby="faq-heading">
      <p className={s.eyebrow}>FAQ</p>
      <h2 id="faq-heading">Questions agency founders ask</h2>
      <div className={s.list}>
        {questions.map(({ question, answer }) => (
          <details key={question}>
            <summary>{question}<ChevronDown aria-hidden size={18} /></summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

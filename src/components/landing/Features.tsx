import { FileVideo, Fingerprint, LockKeyhole } from "lucide-react";
import ClipLoop from "./ClipLoop";
import IntegrationFlow from "./IntegrationFlow";
import { creator, hook, portal, renamed, status } from "./samplePayouts";
import { hookHash } from "./clipHashes";
import s from "./Features.module.css";

export default function Features({ className }: { className: string }) {
  return (
    <section id="features" className={className} aria-labelledby="features-title">
      <div className={s.eyebrow}>What&apos;s built <span>Sample data</span></div>
      <h2 id="features-title">Nothing goes in the payout file until it&apos;s checked.</h2>
      <div className={s.grid}>
        <article>
          <div className={s.rows}>
            <div>{hook.handle}<span>{status.verified}</span><b>{status.ready}</b></div>
            <div>{creator.devon}<span>{status.missing}</span><b className={s.hold}>{status.held}</b></div>
          </div>
          <h3>Pay only what is ready.</h3>
          <p>Held lines stay out of the Wise or Dots file.</p>
        </article>
        <article>
          <div className={s.match}>
            <div className={s.pair}>
              <ClipLoop clip="hook" />
              <ClipLoop clip="renamed" />
            </div>
            <div className={s.files}>
              <span><FileVideo size={16} aria-hidden />{hook.file}</span>
              <span><FileVideo size={16} aria-hidden />{renamed}</span>
              <code><Fingerprint size={16} aria-label="SHA-256" />{hookHash}</code>
              <b>{status.blocked}</b>
            </div>
          </div>
          <h3>Never pay twice for one clip.</h3>
          <p>A repeat upload is stopped before anyone reviews it.</p>
        </article>
        <article>
          <IntegrationFlow />
          <h3>Your team hears it where they already work.</h3>
          <p>Send reviews to Slack, Discord and Airtable. Export cleared payouts to Wise or Dots.</p>
        </article>
        <article>
          <div className={s.portal}>
            <div><LockKeyhole size={15} /> Creator portal <span>{hook.handle}</span></div>
            <div>Pending <b>{portal.pending}</b></div>
            <div>Bonus <span className={s.hold}>{status.held}</span></div>
          </div>
          <h3>Bonuses wait for proof.</h3>
          <p>Creators see pending earnings while you check a view spike.</p>
        </article>
      </div>
    </section>
  );
}

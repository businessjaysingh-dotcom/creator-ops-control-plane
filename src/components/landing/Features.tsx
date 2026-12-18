import { Check, LockKeyhole } from "lucide-react";
import IntegrationMark from "../IntegrationMark";
import { creator, hook, portal, status } from "./samplePayouts";
import ClipLoop from "./ClipLoop";
import AmbientLayer from "./AmbientLayer";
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
          <div className={s.clips}>
            <ClipLoop clip="hook" /><ClipLoop clip="packing" /><ClipLoop clip="phoneshoot" />
            <div><ClipLoop clip="renamed" /><span>Blocked</span></div>
          </div>
          <h3>Never pay twice for one clip.</h3>
          <p>A repeat upload is stopped before anyone reviews it.</p>
        </article>
        <article>
          <div className={s.tools}>
            {(["discord", "airtable", "wise", "dots"] as const).map(name => (
              <span key={name}><IntegrationMark name={name} />{name[0].toUpperCase() + name.slice(1)}</span>
            ))}
          </div>
          <h3>Your team hears it where they already work.</h3>
          <p>Send reviews to Discord and Airtable. Export cleared payouts to Wise or Dots.</p>
        </article>
        <article>
          <div className={s.portal}>
            <AmbientLayer scene="edit" />
            <div><span><LockKeyhole size={14} /> Creator portal</span>
              <span><Check size={14} />{status.approved}</span>
              <span>Pending <b>{portal.pending}</b></span>
            </div>
          </div>
          <h3>Bonuses wait for proof.</h3>
          <p>Creators see pending earnings while you check a view spike.</p>
        </article>
      </div>
    </section>
  );
}

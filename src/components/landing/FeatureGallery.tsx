import { ChartNoAxesCombined, CircleUserRound, Radar } from "lucide-react";
import Margin from "./diagrams/Margin";
import PortalStreak from "./diagrams/PortalStreak";
import SparkRadar from "./diagrams/SparkRadar";
import s from "./Features.module.css";

const previews = [
  ["Creator portal", CircleUserRound, PortalStreak],
  ["Client retainer margin", ChartNoAxesCombined, Margin],
  ["Spark code expiry", Radar, SparkRadar],
] as const;

export default function FeatureGallery() {
  return (
    <div id="gallery" className={s.gallery} role="region" aria-label="More workspace previews" tabIndex={0} data-skip-reveal>
      {previews.map(([title, Icon, Diagram]) => (
        <article key={title}>
          <h3><Icon size={18} aria-hidden />{title}</h3>
          <div data-diagram><Diagram /></div>
        </article>
      ))}
    </div>
  );
}

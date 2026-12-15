import { ChartNoAxesCombined, CircleUserRound, Radar } from "lucide-react";
import Margin from "./diagrams/Margin";
import PortalStreak from "./diagrams/PortalStreak";
import SparkRadar from "./diagrams/SparkRadar";
import s from "./Features.module.css";

const previews = [
  ["Realtime creator portal", CircleUserRound, PortalStreak],
  ["Client retainer margin", ChartNoAxesCombined, Margin],
  ["Spark code expiry radar", Radar, SparkRadar],
] as const;

export default function FeatureGallery() {
  return (
    <div id="gallery" className={s.gallery} data-reveal-list>
      {previews.map(([title, Icon, Diagram]) => (
        <article key={title}>
          <div className={s.miniHeader}><Icon size={18} aria-hidden />Sample data</div>
          <h3>{title}</h3>
          <div className={s.preview} data-diagram><Diagram /></div>
        </article>
      ))}
    </div>
  );
}

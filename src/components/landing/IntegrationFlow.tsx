import { Fragment } from "react";
import IntegrationMark from "../IntegrationMark";
import s from "./IntegrationFlow.module.css";

const reviewTools = ["slack", "discord", "airtable"] as const;
const allTools = [...reviewTools, "wise", "dots"] as const;

export default function IntegrationFlow({ reviewOnly = false }: { reviewOnly?: boolean }) {
  return (
    <div className={s.flow}>
      {(reviewOnly ? reviewTools : allTools).map((name, i) => (
        <Fragment key={name}>
          {i > 0 && <span className={s.line} data-pulse="" aria-hidden />}
          <span className={s.tool}><IntegrationMark name={name} />{name[0].toUpperCase() + name.slice(1)}</span>
        </Fragment>
      ))}
    </div>
  );
}

"use client";

import dynamic from "next/dynamic";
import type { ViewTrendPoint } from "./ViewsTrendChart";

const ViewsTrendChart = dynamic(() => import("./ViewsTrendChart"), {
  ssr: false,
  loading: () => (
    <div
      role="status"
      aria-label="Loading view trend chart"
      className="h-full w-full rounded-lg bg-[var(--surface-2)] motion-safe:animate-pulse"
    />
  ),
});

export default function ViewsTrendLoader({ points }: { points: ViewTrendPoint[] }) {
  return (
    <section className="cr-card bg-[var(--surface)] p-5" aria-labelledby="views-trend-heading">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="views-trend-heading" className="text-sm font-semibold text-[var(--text)]">
          Tracked views trend (last 30 days)
        </h2>
        <p className="text-xs tabular-nums text-[var(--text-2)]">
          {points.length > 0 ? `${points.length} ${points.length === 1 ? "day" : "days"} captured` : "Waiting for first sync"}
        </p>
      </div>
      {!points.length ? (
        <div className="flex h-[200px] items-center justify-center rounded-lg border border-dashed border-[var(--border)] bg-[var(--bg)] px-4 text-center sm:h-[240px]">
          <p className="max-w-md text-sm text-[var(--text-2)]">
            No view history yet. Views appear after the first sync.
          </p>
        </div>
      ) : (
        <div className="h-[200px] w-full sm:h-[240px]">
          <ViewsTrendChart points={points} />
        </div>
      )}
    </section>
  );
}

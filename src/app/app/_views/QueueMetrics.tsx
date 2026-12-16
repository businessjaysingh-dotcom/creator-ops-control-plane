import { filters, statusLabels, type Filter } from "@/lib/qa-queue";

export default function QueueMetrics({ counts, active, select, busy }: {
  counts: Record<Filter, number>; active: Filter; select: (filter: Filter) => void; busy: boolean;
}) {
  return (
    <div className="qa-filters" role="group" aria-label="Clip filters">
      {filters.map(value => (
        <button key={value} disabled={busy} aria-pressed={active === value} onClick={() => select(value)}>
          {value === "all" ? "All" : statusLabels[value]} <span>{counts[value]}</span>
        </button>
      ))}
    </div>
  );
}

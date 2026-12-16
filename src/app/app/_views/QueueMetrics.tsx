"use client";

import Link from "next/link";
import type { Filter } from "@/lib/qa-queue";
import WorkspaceNav from "./WorkspaceNav";

export default function QueueMetrics({ pending, approved, fixes, spark, active, select, busy }: {
  pending: number; approved: number; fixes: number; spark: number;
  active?: Filter; select?: (filter: Filter) => void; busy?: boolean;
}) {
  const metrics = [
    ["Needs review", pending, "pending_qa"], ["Approved clips", approved, "approved"],
    ["Fix requested", fixes, "revision_requested"], ["Spark codes ≤ 7d", spark, "spark"],
  ] as const;
  return (
    <div className="mb-3 space-y-3">
      <div className="grid grid-cols-4 gap-1.5 sm:gap-3">
        {metrics.map(([label, count, key]) => {
          const content = <>
            <span className="text-[11px] font-medium text-[var(--text-2)] sm:text-xs">{label}</span>
            <span className={"mt-1 font-mono text-xl tabular-nums " + (key === "approved" ? "text-[var(--success)]" : "")}>{count}</span>
          </>;
          const cls = "cr-card flex flex-col justify-between p-2 text-left hover:border-[var(--border-control)] sm:px-4 sm:py-3 aria-pressed:border-[#7B8CFF]";
          if (key !== "spark" && select) return (
            <button key={key} className={cls} aria-pressed={active === key} disabled={busy} onClick={() => select(key)}>
              {content}
            </button>
          );
          return <Link key={key} href={key === "spark" ? "/app?view=spark" : "/app?view=qa&status=" + key} className={cls}>{content}</Link>;
        })}
      </div>
      <WorkspaceNav tabs counts={{ qa: pending, spark }} />
    </div>
  );
}

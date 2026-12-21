import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";

export function KpiStrip({ className, ...props }: ComponentProps<"dl">) {
  return <dl className={cn("cr-card grid divide-y divide-[var(--border)] sm:grid-flow-col sm:auto-cols-fr sm:divide-x sm:divide-y-0", className)} {...props} />;
}

type Props = ComponentProps<"div"> & { label: ReactNode; value: ReactNode; hint?: ReactNode };

export function KpiCard({ label, value, hint, className, ...props }: Props) {
  return (
    <div className={cn("min-w-0 px-4 py-3", className)} {...props}>
      <dt className="text-[13px] font-medium text-[var(--text-2)]">{label}</dt>
      <dd className="cr-money text-2xl tabular-nums">{value}</dd>
      {hint != null && <dd className="mt-1 text-xs text-[var(--text-2)]">{hint}</dd>}
    </div>
  );
}

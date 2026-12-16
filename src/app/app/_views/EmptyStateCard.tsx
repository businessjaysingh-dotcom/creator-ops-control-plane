import Link from "next/link";
import { ArrowRightIcon, LedgerIcon } from "@/components/Icons";
import { loadSampleData } from "../actions";

import { setupCounts } from "./counts";

export async function SampleLoader() {
  const { campaigns, creators, submissions } = await setupCounts();
  if (campaigns !== 0 || creators !== 0 || submissions !== 0) return null;
  return (
    <form action={loadSampleData}>
      <button type="submit" className="cr-btn-secondary text-sm">Load sample data</button>
    </form>
  );
}

export default function EmptyStateCard({
  title,
  description,
  primaryHref,
  primaryLabel,
}: {
  title: string;
  description: string;
  primaryHref?: string;
  primaryLabel?: string;
}) {
  return (
    <div className="cr-card p-6 text-center">
      <div className="mx-auto max-w-[460px]">
        <LedgerIcon className="mx-auto mb-3 size-6 text-[var(--text-2)]" />
        <h2 className="text-lg font-semibold">
          {title}
        </h2>
        <p className="mt-2 text-[15px] text-[var(--text-2)]">
          {description}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {primaryHref && primaryLabel && (
            <Link
              href={primaryHref}
              className="cr-btn text-sm"
            >
              <span>{primaryLabel}</span>
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
          )}

          <SampleLoader />
        </div>
      </div>
    </div>
  );
}

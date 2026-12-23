"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Tabs } from "@/components/ui/Radix";
import { money } from "@/components/WorkspaceHeader";

export interface PayoutClipRow {
  videoId: string;
  clipTitle: string;
  views: number;
  baseCents: number;
  milestoneCents: number;
  isPerformance: boolean;
  lockStatus?: string | null;
}

export interface PayoutCreatorRow {
  creatorId: string;
  handle: string;
  status: string;
  readyToPayCents: number;
  heldCents: number;
  videos: PayoutClipRow[];
}

export interface PaidRow {
  id: string;
  label: string;
  sublabel: string;
  cents: number;
}

interface Props {
  periodLabel: string;
  creators: PayoutCreatorRow[];
  paidRows: PaidRow[];
}

export default function PayoutCreatorTabs({ periodLabel, creators, paidRows }: Props) {
  const ready = useMemo(() => creators.filter(c => c.status === "READY"), [creators]);
  const held = useMemo(() => creators.filter(c => c.status !== "READY"), [creators]);
  const initialTab = ready.length > 0 ? "ready" : held.length > 0 ? "held" : "ready";
  const [tab, setTab] = useState<"ready" | "held" | "paid">(initialTab);
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();

  const filterCreators = (list: PayoutCreatorRow[]) =>
    needle ? list.filter(c => c.handle.toLowerCase().includes(needle)) : list;

  const filterPaid = (list: PaidRow[]) =>
    needle ? list.filter(p => p.label.toLowerCase().includes(needle) || p.sublabel.toLowerCase().includes(needle)) : list;

  const visibleReady = useMemo(() => filterCreators(ready), [ready, needle]);
  const visibleHeld = useMemo(() => filterCreators(held), [held, needle]);
  const visiblePaid = useMemo(() => filterPaid(paidRows), [paidRows, needle]);

  const renderCreatorList = (list: PayoutCreatorRow[], emptyText: string) => {
    if (!list.length) {
      return (
        <div className="px-5 py-6 text-[13px] text-[var(--text-2)]">
          {needle ? `No creators match "${query.trim()}".` : emptyText}
        </div>
      );
    }
    return (
      <div className="divide-y divide-[var(--border)]">
        {list.map((c) => (
          <div key={c.creatorId} className="px-5 py-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-medium text-[var(--text)]" title={c.handle}>{c.handle}</span>
                  {c.status === "READY" ? <span className="cr-pill-ok">Ready</span> : <span className="cr-pill-held">Held</span>}
                </div>
                {c.heldCents > 0 && (
                  <p className="mt-1 text-xs tabular-nums text-[var(--text-2)]">{money(c.heldCents)} held</p>
                )}
              </div>
              {c.readyToPayCents === 0 && c.status !== "READY" ? (
                <span className="shrink-0 text-sm font-medium tabular-nums text-[var(--text-muted)]">
                  {c.heldCents > 0 ? money(c.heldCents) : "Held"}
                </span>
              ) : (
                <div className="shrink-0 text-right tabular-nums">
                  <div className="font-semibold text-[var(--text)]">{money(c.readyToPayCents)}</div>
                  <div className="text-xs text-[var(--text-2)]">ready</div>
                </div>
              )}
            </div>

            {c.videos.length > 0 && (
              <div className="mt-2.5 divide-y divide-[var(--border)] border-t border-[var(--border)]">
                {c.videos.map((v) => (
                  <div
                    key={v.videoId}
                    className="grid gap-x-4 gap-y-1 py-2 text-xs text-[var(--text-2)] last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                  >
                    <span className="min-w-0 truncate text-[var(--text)]" title={v.clipTitle}>{v.clipTitle}</span>
                    <span className="tabular-nums text-[var(--text-2)] sm:text-right">
                      {v.views > 0 && `${v.views.toLocaleString("en-US")} views · `}
                      {money(v.baseCents)} base
                      {v.milestoneCents > 0 && ` · ${money(v.milestoneCents)} ${v.isPerformance ? "performance" : "milestone"}`}
                      {v.lockStatus === "missing_or_privated" && " · Post unavailable"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <Tabs.Root value={tab} onValueChange={(value) => setTab(value as "ready" | "held" | "paid")}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-5 pt-2">
        <Tabs.List aria-label="Creator payout status" className="min-w-0 max-w-full border-b-0">
          <Tabs.Trigger value="ready" className="min-h-11 tabular-nums">
            Ready ({ready.length})
          </Tabs.Trigger>
          <Tabs.Trigger value="held" className="min-h-11 tabular-nums">
            Held ({held.length})
          </Tabs.Trigger>
          <Tabs.Trigger value="paid" className="min-h-11 tabular-nums">
            Paid ({paidRows.length})
          </Tabs.Trigger>
        </Tabs.List>
        <label className="relative mb-2 block w-full min-w-0 sm:w-60">
          <span className="sr-only">Search by creator handle</span>
          <Search aria-hidden size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search creator handle"
            className="cr-input block w-full py-1.5 pr-3 pl-8 text-sm"
          />
        </label>
      </div>

      <Tabs.Content value="ready">
        {renderCreatorList(
          visibleReady,
          creators.length
            ? `No creators are ready to pay yet for ${periodLabel}.`
            : `No linked creator approvals yet for ${periodLabel}.`
        )}
      </Tabs.Content>

      <Tabs.Content value="held">
        {renderCreatorList(
          visibleHeld,
          `No creators are held for review in ${periodLabel}.`
        )}
      </Tabs.Content>

      <Tabs.Content value="paid">
        {!visiblePaid.length ? (
          <div className="px-5 py-6 text-[13px] text-[var(--text-2)]">
            {needle
              ? `No paid payouts match "${query.trim()}".`
              : "No payouts marked paid yet. Approve a saved batch below and mark it paid to track paid history here."}
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {visiblePaid.map((row) => (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-medium text-[var(--text)]" title={row.label}>{row.label}</span>
                    <span className="cr-pill-ok">Paid</span>
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--text-2)]">{row.sublabel}</p>
                </div>
                <span className="shrink-0 font-semibold tabular-nums text-[var(--text)]">{money(row.cents)}</span>
              </div>
            ))}
          </div>
        )}
      </Tabs.Content>
    </Tabs.Root>
  );
}

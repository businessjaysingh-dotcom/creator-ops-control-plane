"use client";

import { ChartNoAxesCombined, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { ChartBarIcon, LedgerIcon, PlayFrameIcon, PlugIcon } from "@/components/Icons";
import { viewKey, viewMeta, type ViewKey } from "./meta";

const countEvent = "cadence:pending-reviews";

export function syncPendingCount(count: number | null) {
  if (typeof count === "number") window.dispatchEvent(new CustomEvent(countEvent, { detail: count }));
}

const sidebar = [
  ["qa", "Daily QA", PlayFrameIcon],
  ["roster", "Roster", Users],
  ["clients", "Clients", ChartBarIcon],
  ["payouts", "Payouts", LedgerIcon],
  ["watch", "Posts & Views", ChartNoAxesCombined],
  ["connections", "Connections", PlugIcon],
] as const;

export default function WorkspaceNav({ counts, tabs }: {
  counts: Partial<Record<ViewKey, number>>;
  tabs?: boolean;
}) {
  // Older queue and summary views still request the retired secondary tabs.
  return tabs ? null : <SidebarLinks counts={counts} />;
}

function SidebarLinks({ counts }: { counts: Partial<Record<ViewKey, number>> }) {
  const router = useRouter();
  const query = useSearchParams();
  const detail = usePathname().startsWith("/app/creators/");
  const [active, select] = useOptimistic(detail ? "roster" : viewKey(query.get("view")));
  const [pending, startTransition] = useTransition();
  const [qa, setQa] = useState(counts.qa);
  useEffect(() => setQa(counts.qa), [counts.qa]);
  useEffect(() => {
    const update = (event: Event) => setQa((event as CustomEvent<number>).detail);
    window.addEventListener(countEvent, update);
    return () => window.removeEventListener(countEvent, update);
  }, []);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const bar = nav.current;
    const link = bar?.querySelector<HTMLElement>('[aria-current="page"]');
    if (bar && link && bar.scrollWidth > bar.clientWidth) {
      bar.scrollLeft += link.getBoundingClientRect().left - bar.getBoundingClientRect().left - 12;
    }
  }, [active]);
  return (
    <nav ref={nav} aria-label="Workspace navigation" aria-busy={pending} className="workspace-nav">
      {sidebar.map(([key, label, Icon]) => {
        const href = "/app?view=" + key;
        const count = (key === "qa" ? qa : counts[key]) ?? 0;
        return (
          <Link key={key} href={href} prefetch={null}
            className="workspace-link" data-view={key}
            aria-current={viewMeta[active].group === key ? "page" : undefined}
            onNavigate={(event) => {
              event.preventDefault();
              startTransition(() => {
                select(key);
                router.push(href, { scroll: false });
              });
            }}>
            <span className="inline-flex items-center gap-2">
              <Icon className="size-4" aria-hidden />{label}
            </span>
            {(count > 0 || (key === "qa" && qa === 0)) && <span className="shrink-0 whitespace-nowrap text-xs tabular-nums text-[var(--text-2)]">{count}{key === "connections" && " err"}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export function ViewHeader({ path }: { path: string }) {
  const view = viewKey(useSearchParams().get("view"));
  if (usePathname().startsWith("/app/creators/")) return null;
  const meta = viewMeta[view];
  return (
    <header data-view={view} className="mx-auto flex max-w-[1120px] items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3 sm:p-6">
      <div>
        <h1 className="text-[19px] font-bold tracking-tight">{meta.title}</h1>
        {view !== "qa" && <p className="mt-0.5 hidden text-[13px] text-[var(--text-2)] sm:block">{meta.subtitle}</p>}
      </div>
      <Link href={path} className="cr-btn-secondary shrink-0 text-sm lg:hidden">Intake link</Link>
    </header>
  );
}

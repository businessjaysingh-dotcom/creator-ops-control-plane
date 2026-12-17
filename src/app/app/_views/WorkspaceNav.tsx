"use client";

import { Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useOptimistic, useRef, useTransition } from "react";
import { ChartBarIcon, LedgerIcon, PlayFrameIcon, PlugIcon } from "@/components/Icons";
import { viewKey, viewMeta, type ViewKey } from "./meta";

const sidebar = [
  ["qa", "Daily QA", PlayFrameIcon],
  ["roster", "Roster", Users],
  ["payouts", "Friday Payout Close", LedgerIcon],
  ["clients", "Client Margin", ChartBarIcon],
  ["connections", "Connections", PlugIcon],
] as const;
const sections = [
  ["qa", "Daily QA", null], ["spark", "Spark Expiry Radar", null], ["watch", "Watchlist", null],
] as const;

export default function WorkspaceNav({ counts, tabs = false }: {
  counts: Partial<Record<ViewKey, number>>;
  tabs?: boolean;
}) {
  const router = useRouter();
  const query = useSearchParams();
  const detail = usePathname().startsWith("/app/creators/");
  const [active, select] = useOptimistic(detail ? "roster" : viewKey(query.get("view")));
  const [pending, startTransition] = useTransition();
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const bar = nav.current;
    const link = bar?.querySelector<HTMLElement>('[aria-current="page"]');
    if (bar && link && bar.scrollWidth > bar.clientWidth) {
      bar.scrollLeft += link.getBoundingClientRect().left - bar.getBoundingClientRect().left - 12;
    }
  }, [active]);
  return (
    <nav ref={nav} aria-label={tabs ? "Daily QA" : "Workspace navigation"} aria-busy={pending}
      className={tabs ? "workspace-tabs" : "workspace-nav"}>
      {(tabs ? sections : sidebar).map(([key, label, Icon]) => {
        const href = "/app?view=" + key;
        const count = counts[key] ?? 0;
        return (
          <Link key={key} href={href} prefetch={null}
            className="workspace-link"
            aria-current={(tabs ? active : viewMeta[active].group) === key ? "page" : undefined}
            onNavigate={(event) => {
              event.preventDefault();
              startTransition(() => {
                select(key);
                router.push(href, { scroll: false });
              });
            }}>
            <span className="inline-flex items-center gap-2">
              {Icon && <Icon className="size-4" />}{label}
            </span>
            {count > 0 && <span className="shrink-0 whitespace-nowrap text-xs tabular-nums text-[var(--text-2)]">{count}{key === "connections" && " err"}</span>}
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
      <Link href={path} className="cr-btn shrink-0 text-sm lg:hidden">Intake link</Link>
    </header>
  );
}

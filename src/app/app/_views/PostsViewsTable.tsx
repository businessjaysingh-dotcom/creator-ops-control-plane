"use client";

import { useMemo, useState } from "react";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, ExternalLink } from "lucide-react";
import { InstagramIcon, TikTokIcon, YouTubeIcon } from "@/components/Icons";
import RefreshPostViews from "@/components/RefreshPostViews";
import { StatusPill } from "@/components/ui/Badge";

export interface TrackedPostRow {
  id: string;
  handle: string;
  platform: string;
  campaign: string;
  status: string;
  latestViews: number | null;
  lockedViews: number | null;
  lastSyncedAt: string | null;
  postUrl: string | null;
  isLocked: boolean;
  configured: boolean;
}

const syncFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
});

function formatSynced(iso: string | null) {
  if (!iso) return "Not synced";
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "Not synced";
  return `${syncFmt.format(ms)} UTC`;
}

function PlatformBadge({ platform }: { platform: string }) {
  const key = platform.toLowerCase();
  const label = key === "tiktok" ? "TikTok" : key === "instagram" ? "Instagram" : key === "youtube" ? "YouTube" : platform || "Other";
  const Icon = key === "tiktok" ? TikTokIcon : key === "instagram" ? InstagramIcon : key === "youtube" ? YouTubeIcon : null;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text)]">
      {Icon && <Icon className="size-3.5 shrink-0 text-[var(--text-2)]" />}
      <span>{label}</span>
    </span>
  );
}

function statusVariant(status: string): "ok" | "held" | "danger" | "neutral" {
  if (status === "locked_verified" || status === "live_tracking") return "ok";
  if (status === "hold_for_audit") return "held";
  if (status === "missing_or_privated") return "danger";
  return "neutral";
}

function statusLabel(status: string) {
  if (status === "locked_verified") return "Locked";
  if (status === "live_tracking") return "Live tracking";
  if (status === "hold_for_audit") return "Held for audit";
  if (status === "missing_or_privated") return "Unavailable";
  if (status === "approved_to_post") return "Approved to post";
  return status.replaceAll("_", " ");
}

const col = createColumnHelper<TrackedPostRow>();

export default function PostsViewsTable({ rows }: { rows: TrackedPostRow[] }) {
  const [sorting, setSorting] = useState<SortingState>([{ id: "latestViews", desc: true }]);

  const columns = useMemo(
    () => [
      col.accessor("handle", {
        header: "Handle",
        cell: (info) => (
          <span className="block truncate font-medium text-[var(--text)]" title={info.getValue()}>
            {info.getValue()}
          </span>
        ),
      }),
      col.accessor("platform", {
        header: "Platform",
        cell: (info) => <PlatformBadge platform={info.getValue()} />,
      }),
      col.accessor("campaign", {
        header: "Campaign",
        cell: (info) => (
          <span className="block truncate text-[var(--text-2)]" title={info.getValue()}>
            {info.getValue()}
          </span>
        ),
      }),
      col.accessor("status", {
        header: "Status",
        cell: (info) => <StatusPill variant={statusVariant(info.getValue())}>{statusLabel(info.getValue())}</StatusPill>,
      }),
      col.accessor((row) => row.latestViews ?? -1, {
        id: "latestViews",
        header: "Latest views",
        cell: (info) => {
          const val = info.row.original.latestViews;
          return (
            <span className="tabular-nums font-medium text-[var(--text)]">
              {val === null ? "No data" : val.toLocaleString("en-US")}
            </span>
          );
        },
      }),
      col.accessor((row) => row.lockedViews ?? -1, {
        id: "lockedViews",
        header: "Views at lock",
        cell: (info) => {
          const { isLocked, lockedViews } = info.row.original;
          if (!isLocked) return <span className="text-[var(--text-muted)]">Open</span>;
          return (
            <span className="tabular-nums text-[var(--text)]">
              {lockedViews === null ? "Locked" : lockedViews.toLocaleString("en-US")}
            </span>
          );
        },
      }),
      col.accessor((row) => (row.lastSyncedAt ? Date.parse(row.lastSyncedAt) : 0), {
        id: "lastSyncedAt",
        header: "Last synced",
        cell: (info) => (
          <span className="whitespace-nowrap text-xs tabular-nums text-[var(--text-2)]">
            {formatSynced(info.row.original.lastSyncedAt)}
          </span>
        ),
      }),
      col.display({
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: (info) => {
          const post = info.row.original;
          const validUrl = post.postUrl?.startsWith("https://");
          if (!validUrl) return <span className="text-xs text-[var(--text-muted)]">No link</span>;
          return (
            <div className="flex flex-wrap items-center gap-2 lg:justify-end">
              {!post.isLocked && (
                <RefreshPostViews livePostId={post.id} configured={post.configured} />
              )}
              <a
                href={post.postUrl!}
                target="_blank"
                rel="noreferrer"
                className="cr-btn-secondary inline-flex min-h-11 items-center gap-1.5 text-sm whitespace-nowrap"
              >
                Open post
                <ExternalLink size={14} aria-hidden />
              </a>
            </div>
          );
        },
      }),
    ],
    []
  );

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <section className="cr-card overflow-hidden bg-[var(--surface)]" aria-labelledby="tracked-posts-heading">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-5 py-3">
        <h2 id="tracked-posts-heading" className="text-sm font-semibold text-[var(--text)]">
          Tracked posts <span className="ml-1 font-normal tabular-nums text-[var(--text-2)]">{rows.length}</span>
        </h2>
        <p className="text-xs text-[var(--text-2)]">Locked posts keep their payout snapshot and hide Refresh now.</p>
      </div>

      {/* Desktop semantic table */}
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full border-collapse text-left text-[13px] tabular-nums">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id} className="border-b border-[var(--border)] bg-[var(--surface)] text-xs text-[var(--text-2)]">
                {headerGroup.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const canSort = header.column.getCanSort();
                  const ariaSort = !canSort
                    ? undefined
                    : sorted === "asc"
                      ? "ascending"
                      : sorted === "desc"
                        ? "descending"
                        : "none";
                  const isNumeric = header.id === "latestViews" || header.id === "lockedViews" || header.id === "actions";
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={ariaSort}
                      className={`px-4 py-2.5 font-medium ${isNumeric ? "text-right" : "text-left"}`}
                    >
                      {canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className={`inline-flex min-h-8 items-center gap-1 font-medium text-[var(--text-2)] pointer-fine:hover:text-[var(--text)] ${isNumeric ? "ml-auto" : ""}`}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {sorted === "asc" ? (
                            <ArrowUp size={13} aria-hidden className="text-[var(--focus)]" />
                          ) : sorted === "desc" ? (
                            <ArrowDown size={13} aria-hidden className="text-[var(--focus)]" />
                          ) : (
                            <ArrowUpDown size={13} aria-hidden className="opacity-60" />
                          )}
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="pointer-fine:hover:bg-[var(--surface-2)]">
                {row.getVisibleCells().map((cell) => {
                  const isNumeric = cell.column.id === "latestViews" || cell.column.id === "lockedViews" || cell.column.id === "actions";
                  return (
                    <td
                      key={cell.id}
                      className={`max-w-[240px] px-4 py-3 align-middle ${isNumeric ? "text-right" : "text-left"}`}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile stacked cards (<1024px) */}
      <div className="divide-y divide-[var(--border)] lg:hidden">
        {table.getRowModel().rows.map((row) => {
          const post = row.original;
          const validUrl = post.postUrl?.startsWith("https://");
          return (
            <article key={post.id} className="space-y-3 p-4 text-sm tabular-nums">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[var(--text)]" title={post.handle}>{post.handle}</p>
                  <p className="mt-0.5 truncate text-xs text-[var(--text-2)]" title={post.campaign}>{post.campaign}</p>
                </div>
                <StatusPill variant={statusVariant(post.status)}>{statusLabel(post.status)}</StatusPill>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-[var(--text-muted)]">Platform</p>
                  <div className="mt-0.5"><PlatformBadge platform={post.platform} /></div>
                </div>
                <div>
                  <p className="text-[var(--text-muted)]">Latest views</p>
                  <p className="mt-0.5 font-medium text-[var(--text)]">
                    {post.latestViews === null ? "No data" : post.latestViews.toLocaleString("en-US")}
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-muted)]">Views at lock</p>
                  <p className="mt-0.5 text-[var(--text)]">
                    {!post.isLocked ? "Open" : post.lockedViews === null ? "Locked" : post.lockedViews.toLocaleString("en-US")}
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-muted)]">Last synced</p>
                  <p className="mt-0.5 text-[var(--text-2)]">{formatSynced(post.lastSyncedAt)}</p>
                </div>
              </div>
              {validUrl && (
                <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                  {!post.isLocked && (
                    <RefreshPostViews livePostId={post.id} configured={post.configured} />
                  )}
                  <a
                    href={post.postUrl!}
                    target="_blank"
                    rel="noreferrer"
                    className="cr-btn-secondary inline-flex min-h-11 items-center gap-1.5 text-sm"
                  >
                    Open post
                    <ExternalLink size={14} aria-hidden />
                  </a>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

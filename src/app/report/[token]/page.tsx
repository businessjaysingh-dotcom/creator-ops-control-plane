import { ArrowUpRight, Film } from "lucide-react";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { loadReport, verifyReportToken, weekLabel } from "@/lib/client-report";

export const dynamic = "force-dynamic";
export const metadata = { title: "Weekly client report", robots: { index: false, follow: false } };

function Unavailable() {
  return (
    <main className="cr cr-safe-x flex items-center justify-center">
      <div className="max-w-md py-20">
        <h1 className="text-2xl font-semibold">This report link is invalid or expired</h1>
        <p className="mt-3 text-[var(--text-2)]">Ask your agency for a new link to the weekly report.</p>
      </div>
    </main>
  );
}

export default async function ClientReport({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const scope = verifyReportToken(token);
  if (!scope) return <Unavailable />;
  const db = getSupabaseAdmin();
  const report = db && await loadReport(db, scope).catch(() => null);
  if (!report) return <Unavailable />;
  const { agency, client, clips } = report;
  const creators = new Set(clips.flatMap(clip => clip.handle ? [clip.handle.toLowerCase()] : []));
  const totals = [
    ["Approved clips", clips.length], ["Live posts", clips.filter(c => c.post).length], ["Creators", creators.size],
  ] as const;
  return (
    <div className="cr cr-safe-x cr-safe-bottom [overflow-wrap:anywhere]">
      <a className="sr-only focus-visible:not-sr-only" href="#clips">Skip to approved clips</a>
      <main className="mx-auto max-w-[1100px] pb-14">
        <header>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] py-5 text-sm">
            <strong translate="no" className="font-semibold">{agency}</strong>
            <time dateTime={scope.weekStart} className="text-[var(--text-2)]">{weekLabel(scope.weekStart)}</time>
          </div>
          <h1 translate="no" className="my-6 text-balance text-3xl font-semibold tracking-tight sm:my-9 sm:text-4xl">{client}</h1>
          <dl className="grid grid-cols-3 divide-x divide-[var(--border)] border-y border-[var(--border)] py-4">
            {totals.map(([label, total]) => (
              <div key={label} className="flex flex-col gap-1 pl-3 first:pl-0 sm:pl-6">
                <dt className="text-xs text-[var(--text-2)] sm:text-sm">{label}</dt>
                <dd className="text-2xl font-semibold tabular-nums">{total}</dd>
              </div>
            ))}
          </dl>
        </header>
        <section id="clips" aria-label="Approved clips" className="mt-7 grid grid-cols-1 gap-x-5 gap-y-9 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {!clips.length && <p className="col-span-full text-[var(--text-2)]">No clips were approved this week.</p>}
          {clips.map(clip => {
            const media = "/api/report/" + token + "/video/" + clip.id;
            return (
              <article key={clip.id} className="min-w-0">
                {clip.playable ? (
                  <video aria-label={clip.title} controls playsInline preload={clip.poster ? "none" : "metadata"}
                    className="aspect-[9/16] w-full rounded-xl bg-black object-contain"
                    src={media} poster={clip.poster ? media + "?poster=1" : undefined} />
                ) : (
                  <div className="flex aspect-[9/16] flex-col items-center justify-center gap-3 rounded-xl bg-[var(--surface)] px-5 text-center text-sm text-[var(--text-2)]">
                    <Film size={24} aria-hidden />Preview unavailable for this clip
                  </div>
                )}
                <h2 className="mt-3 text-pretty font-semibold">{clip.title}</h2>
                {clip.handle && <p translate="no" className="mt-1 text-sm text-[var(--text-muted)]">{clip.handle}</p>}
                {clip.post && <a className="cr-btn-secondary mt-3 w-full text-sm" href={clip.post}
                  rel="noreferrer noopener" target="_blank">View live post <ArrowUpRight size={16} aria-hidden /></a>}
              </article>
            );
          })}
        </section>
      </main>
    </div>
  );
}

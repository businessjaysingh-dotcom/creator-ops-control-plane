import RefreshPostViews from "@/components/RefreshPostViews";
import { providerConfigured } from "@/lib/view-sync/providers";
import EmptyStateCard from "./EmptyStateCard";
import { workspace } from "@/lib/session";
import { renewSpark } from "../actions";

export default async function PostsView({
  spark,
}: {
  spark: boolean;
}) {
  const { db, orgId } = await workspace();
  const query = db
    .from("live_posts")
    .select("*,social_accounts(handle,platform),campaigns(client_name)")
    .eq("org_id", orgId);

  const { data } = await (
    spark
      ? query.not("spark_code", "is", null).order("spark_expires_at")
      : query
          .in("status", [
            "live_tracking",
            "missing_or_privated",
            "hold_for_audit",
            "approved_to_post",
          ])
          .order("created_at")
  ).throwOnError();

  if (!data.length) {
    return (
      <EmptyStateCard
        title={spark ? "No Spark Ads codes tracked yet" : "No posts to monitor"}
        description={
          spark
            ? "Active paid Spark Ads authorization codes and their expiration dates appear here once live posts are linked."
            : "Approved drafts waiting to be published, held posts, and missing or privated videos will show up here automatically."
        }
        primaryHref="/app?view=qa"
        primaryLabel="Back to Daily QA"
      />
    );
  }

  return (
    <div className="space-y-3.5">
      {data.map((post) => (
        <article key={post.id} className="cr-card min-h-14 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <h2 className="text-[15px] font-semibold text-[var(--text)]">
                {post.social_accounts?.handle ? "@" + post.social_accounts.handle.replace(/^@/, "") : "Unassigned handle"} ·{" "}
                {post.campaigns?.client_name ?? "Unassigned campaign"}
              </h2>
              <p className="mt-2 flex flex-wrap items-center gap-2 font-mono text-xs text-[var(--text-muted)]">
                <span className={post.status === "hold_for_audit" ? "cr-pill-held" : post.status === "missing_or_privated" ? "cr-pill-danger" : ""}>
                  {post.status.replaceAll("_", " ")}
                </span>
                {spark && post.spark_expires_at && (
                  Date.parse(post.spark_expires_at) <= Date.now()
                    ? <span className="cr-pill-danger">Expired</span>
                    : Date.parse(post.spark_expires_at) <= Date.now() + 7 * 86400000
                      ? <span className="text-[var(--focus)]">Expires within 7 days</span>
                      : null
                )}
                Added {post.created_at.slice(0, 10)}
              </p>
            </div>
            {post.post_url?.startsWith("https://") && (
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                {!post.sync_locked_at && post.status !== "locked_verified" && (
                  <RefreshPostViews livePostId={post.id}
                    configured={providerConfigured(post.platform ?? post.social_accounts?.platform)} />
                )}
                <a href={post.post_url} target="_blank" rel="noreferrer" className="cr-btn-secondary text-sm">
                  Open post ↗
                </a>
              </div>
            )}
          </div>

          {spark && (
            <form
              className="mt-4 flex flex-wrap items-end gap-3 border-t border-[var(--border)] pt-4"
              action={renewSpark}
            >
              <input type="hidden" name="id" value={post.id} />
              <label className="block min-w-0 grow">
                <span className="block font-mono text-xs text-[var(--text-muted)]">Spark code</span>
                <input
                  name="code"
                  required
                  defaultValue={post.spark_code}
                  className="cr-input mt-1 block w-full font-mono tabular-nums"
                />
              </label>
              <label className="block min-w-0 grow">
                <span className="block font-mono text-xs text-[var(--text-muted)]">
                  Expires
                </span>
                <input
                  type="date"
                  name="expiry"
                  required
                  defaultValue={post.spark_expires_at?.slice(0, 10)}
                  className="cr-input mt-1 block w-full font-mono tabular-nums"
                />
              </label>
              <button
                type="submit"
                className="cr-btn text-sm"
              >
                Update code
              </button>
            </form>
          )}
        </article>
      ))}
    </div>
  );
}

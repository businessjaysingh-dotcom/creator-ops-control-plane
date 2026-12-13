import "../workspace.css";
import Link from "next/link";
import WorkspaceHeader, { money } from "@/components/WorkspaceHeader";
import OperatorAction from "@/components/OperatorAction";
import { workspace } from "@/lib/session";
import { weeklyAudit } from "@/lib/audit";
import {
  fetchLiveSubmissions,
  fetchLiveWebhookDeliveries,
} from "@/lib/submissions-store";
import { getIntegrationEnvStatus } from "@/lib/supabase-admin";
import { assignClip, renewSpark, updateCampaign } from "./actions";

const tabs = {
  qa: "Review queue",
  payouts: "Weekly payouts",
  clients: "Client margins",
  spark: "Spark radar",
  watch: "Watchlist",
  connections: "Connections & Rules",
};

async function Queue() {
  const { db, orgId, agency } = await workspace();
  const env = getIntegrationEnvStatus();
  const [queue, creators, clients] = await Promise.all([
    fetchLiveSubmissions(),
    db
      .from("creators")
      .select("id,handle")
      .eq("org_id", orgId)
      .order("handle")
      .throwOnError(),
    db
      .from("campaigns")
      .select("id,client_name")
      .eq("org_id", orgId)
      .order("client_name")
      .throwOnError(),
  ]);
  if (queue.error) return <article>Unable to load submissions.</article>;
  if (!queue.clips.length)
    return (
      <article>
        <h2>No drafts yet</h2>
        <p>New submissions will appear here.</p>
      </article>
    );
  return (
    <>
      <p>
        Latest 50 drafts · Reviews save here
        {agency && env.discordConfigured && " and send feedback to Discord"}
        {agency && env.airtableConfigured && " and sync to Airtable"}.
      </p>
      {queue.clips.map((c) => (
        <article key={c.id}>
          <div className="line">
            <h2 className="mr-auto">{c.clipTitle}</h2>
            <strong>{c.qaStatus.replaceAll("_", " ")}</strong>
          </div>
          <p>
            {c.creatorHandle} · {c.clientName} · {c.briefRef} ·{" "}
            {c.durationLabel}
          </p>
          <div className="line">
            {c.videoUrl?.startsWith("https://") && (
              <a href={c.videoUrl} target="_blank" rel="noreferrer">
                Open video ↗
              </a>
            )}
            {c.proof?.startsWith("https://") && (
              <a href={c.proof} target="_blank" rel="noreferrer">
                Analytics proof ↗
              </a>
            )}
            {c.isDuplicateHash && <strong>{c.duplicateMatchRef}</strong>}
          </div>
          <details>
            <summary>Transcript and QA checks</summary>
            <p>{c.transcriptSnippet}</p>
            {c.qaResult.checks.map((check) => (
              <p key={check.title}>
                {check.timestamp} · {check.status} · {check.detail}
              </p>
            ))}
          </details>
          <details>
            <summary>
              {c.creatorId && c.campaignId
                ? "Edit payout assignment"
                : "Assign creator and campaign"}
            </summary>
            {creators.data.length && clients.data.length ? (
              <form action={assignClip} className="line">
                <input type="hidden" name="clip" value={c.id} />
                <select
                  required
                  aria-label="Creator"
                  name="creator"
                  defaultValue={c.creatorId}
                >
                  <option value="">Creator</option>
                  {creators.data.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.handle}
                    </option>
                  ))}
                </select>
                <select
                  required
                  aria-label="Campaign"
                  name="campaign"
                  defaultValue={c.campaignId ?? ""}
                >
                  <option value="">Campaign</option>
                  {clients.data.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.client_name}
                    </option>
                  ))}
                </select>
                <button>Save assignment</button>
              </form>
            ) : (
              <p>Add a creator and campaign in Supabase to link this draft.</p>
            )}
          </details>
          <OperatorAction
            endpoint="qa/feedback"
            payload={{
              clipId: c.id,
              creatorHandle: c.creatorHandle,
              clipTitle: c.clipTitle,
            }}
          >
            <textarea
              required
              minLength={4}
              maxLength={1200}
              name="message"
              aria-label="Review feedback"
              placeholder="Write feedback for this decision"
              defaultValue={c.reviewNote ?? ""}
            />
            <button name="action" value="approve">
              Approve
            </button>
            <button className="secondary" name="action" value="request_fix">
              Request fix
            </button>
            <button
              className="secondary"
              name="action"
              value="reject_duplicate"
            >
              Reject duplicate
            </button>
          </OperatorAction>
        </article>
      ))}
    </>
  );
}

async function Payouts() {
  const { db, orgId } = await workspace();
  const { summary, conflictingRates, unlinked } = await weeklyAudit();
  const { data } = await db
    .from("payout_batches")
    .select("*")
    .eq("org_id", orgId)
    .order("created_at", { ascending: false })
    .throwOnError();
  return (
    <>
      <article>
        <h2>{summary.periodLabel} · UTC</h2>
        <p>
          {summary.approvedVideoCount} linked approvals · {unlinked} awaiting
          assignment
        </p>
        {summary.creators.map((c) => (
          <div className="row" key={c.creatorId}>
            <strong>
              {c.handle} · {money(c.readyToPayCents)} ready
            </strong>
            <p>{c.holdSummary}</p>
            {c.videos.map((v) => (
              <p key={v.videoId}>
                {v.clipTitle} · {v.views} views · {money(v.baseCents)} base ·{" "}
                {money(v.milestoneCents)} milestone
              </p>
            ))}
          </div>
        ))}
        <strong>
          {money(summary.verifiedReadyCents)} ready ·{" "}
          {money(summary.taxHeldCents + summary.fraudHeldCents)} held
        </strong>
        {conflictingRates && (
          <p role="alert">
            A creator has conflicting campaign streak rates. Resolve the rates
            before saving a draft.
          </p>
        )}
        {summary.creatorCount > 0 &&
          !conflictingRates &&
          !unlinked &&
          !data.some((b) => b.period_label === summary.periodLabel) && (
            <OperatorAction endpoint="payouts/audit" payload={{}}>
              <button>Save draft batch</button>
            </OperatorAction>
          )}
        <small>
          Drafts record estimated totals only. Ledger entries and transfers are
          separate.
        </small>
      </article>
      <article>
        <h2>Saved batches</h2>
        {!data.length && <p>No batches yet.</p>}
        {data.map((b) => (
          <p key={b.id}>
            {b.period_label} · {b.status} · {money(b.total_cents)}
          </p>
        ))}
      </article>
    </>
  );
}

async function Campaigns({ edit = false }) {
  const { db, orgId } = await workspace();
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  const clients = await db
    .from("campaigns")
    .select("*")
    .eq("org_id", orgId)
    .throwOnError();
  if (!clients.data.length) return <article>No campaigns yet.</article>;
  const costs = await db
    .from("ledger_entries")
    .select("amount_cents,video_submissions(campaign_id)", { count: "exact" })
    .eq("org_id", orgId)
    .gte("created_at", start.toISOString())
    .throwOnError();
  if (costs.count !== costs.data.length)
    return <article>Incomplete ledger. Margins unavailable.</article>;
  return clients.data.map((c) => {
    const cost = costs.data.reduce(
      (sum, l) =>
        sum +
        ((Array.isArray(l.video_submissions)
          ? l.video_submissions[0]
          : l.video_submissions
        )?.campaign_id === c.id
          ? l.amount_cents
          : 0),
      0,
    );
    return (
      <article key={c.id}>
        <h2>{c.client_name}</h2>
        {edit ? (
          <form action={updateCampaign} className="line">
            <input type="hidden" name="id" value={c.id} />
            <label>
              Monthly retainer ¢{" "}
              <input
                required
                type="number"
                min="0"
                name="retainer"
                defaultValue={c.monthly_retainer_cents}
              />
            </label>
            <label>
              Base rate ¢{" "}
              <input
                required
                type="number"
                min="0"
                name="base"
                defaultValue={c.base_rate_cents}
              />
            </label>
            <label>
              Streak bonus ¢{" "}
              <input
                required
                type="number"
                min="0"
                name="bonus"
                defaultValue={c.streak_bonus_cents}
              />
            </label>
            <button>Save rates</button>
          </form>
        ) : (
          <>
            <p>
              {money(c.monthly_retainer_cents)} retainer · {money(cost)} linked
              ledger costs
            </p>
            <strong>
              {money(c.monthly_retainer_cents - cost)} remaining this month
            </strong>
            <small>
              Based on campaign-linked entries recorded since{" "}
              {start.toISOString().slice(0, 10)} UTC.
            </small>
          </>
        )}
      </article>
    );
  });
}

async function Posts({ spark }: { spark: boolean }) {
  const { db, orgId } = await workspace();
  const query = db
    .from("live_posts")
    .select("*,social_accounts(handle),campaigns(client_name)")
    .eq("org_id", orgId);
  const { data } = await (
    spark
      ? query.not("spark_code", "is", null).order("spark_expires_at")
      : query
          .in("status", [
            "missing_or_privated",
            "hold_for_audit",
            "approved_to_post",
          ])
          .order("created_at")
  ).throwOnError();
  if (!data.length)
    return (
      <article>
        {spark
          ? "No Spark codes to track."
          : "No missing, held or unpublished posts."}
      </article>
    );
  return data.map((post) => (
    <article key={post.id}>
      <h2>
        {post.social_accounts?.handle} ·{" "}
        {post.campaigns?.client_name ?? "Unassigned"}
      </h2>
      <p>
        {post.status.replaceAll("_", " ")} · {post.created_at.slice(0, 10)}
      </p>
      {post.post_url?.startsWith("https://") && (
        <a href={post.post_url}>Open post ↗</a>
      )}
      {spark && (
        <form className="line" action={renewSpark}>
          <input type="hidden" name="id" value={post.id} />
          <label>
            Code <input name="code" required defaultValue={post.spark_code} />
          </label>
          <label>
            Expires (UTC){" "}
            <input
              type="date"
              name="expiry"
              required
              defaultValue={post.spark_expires_at?.slice(0, 10)}
            />
          </label>
          <button>Update code</button>
        </form>
      )}
    </article>
  ));
}

async function Connections() {
  const { agency } = await workspace();
  const { logs, error } = await fetchLiveWebhookDeliveries();
  const env = getIntegrationEnvStatus();
  const enabled = (provider: string) =>
    agency &&
    (provider === "discord"
      ? env.discordConfigured
      : provider === "airtable" && env.airtableConfigured);
  return (
    <>
      <article>
        <h2>Agency connections</h2>
        {["discord", "airtable"].map((provider) => (
          <div key={provider} className="row">
            <strong className="capitalize">{provider}</strong>
            {enabled(provider) ? (
              <OperatorAction
                endpoint="webhooks/simulate"
                payload={{ provider, action: "simulate" }}
              >
                <button>Send test event</button>
              </OperatorAction>
            ) : (
              <p>Not configured for this organization.</p>
            )}
          </div>
        ))}
      </article>
      <article>
        <h2>Delivery log</h2>
        {error ? (
          <p>Unable to load deliveries.</p>
        ) : (
          !logs.length && <p>No deliveries yet.</p>
        )}
        {logs.map((l) => (
          <div className="row" key={l.id}>
            <strong>
              {l.provider} · {l.eventType} · Attempt {l.attempt} · {l.status}
            </strong>
            <small>
              {l.timestampLabel} · HTTP {l.httpStatus} · {l.latencyMs} ms
            </small>
            <p>{l.summary}</p>
            {l.nextRetryLabel && (
              <p>Suggested manual retry at {l.nextRetryLabel}</p>
            )}
            {l.status === "failed" && enabled(l.provider) && (
              <OperatorAction
                endpoint="webhooks/simulate"
                payload={{
                  provider: l.provider,
                  action: "replay",
                  originalId: l.id,
                }}
              >
                <button>Retry</button>
              </OperatorAction>
            )}
          </div>
        ))}
      </article>
      <h2>Campaign rules</h2>
      <Campaigns edit />
    </>
  );
}

export default async function AppPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { org } = await workspace();
  const { view } = await searchParams;
  const active =
    view && Object.hasOwn(tabs, view) ? (view as keyof typeof tabs) : "qa";
  return (
    <div className="ops">
      <WorkspaceHeader name={org.name} />
      <main>
        <h1>{tabs[active]}</h1>
        <nav>
          {Object.entries(tabs).map(([id, title]) => (
            <Link
              key={id}
              href={"/app?view=" + id}
              aria-current={active === id ? "page" : undefined}
            >
              {title}
            </Link>
          ))}
        </nav>
        {active === "qa" && <Queue />}
        {active === "payouts" && <Payouts />}
        {active === "clients" && <Campaigns />}
        {(active === "spark" || active === "watch") && (
          <Posts spark={active === "spark"} />
        )}
        {active === "connections" && <Connections />}
      </main>
    </div>
  );
}

import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from "vitest";

const db = new PGlite();
const migration = "014_batch4_tracking_and_rules.sql";
const sql = (file: string) => readFileSync("supabase/migrations/" + file, "utf8")
  .replace("create extension if not exists pgcrypto;", "");

function workspace(owner = randomUUID()) {
  return {
    owner, org: randomUUID(), creator: randomUUID(), payee: randomUUID(),
    campaign: randomUUID(), submission: randomUUID(), account: randomUUID(), post: randomUUID(),
  };
}
const a = workspace();
const sibling = workspace(a.owner);
const b = workspace();

async function seed(w: typeof a) {
  await db.exec(`
    insert into organizations(id, owner_user_id, name, slug)
      values ('${w.org}', '${w.owner}', 'Studio', '${w.org}');
    insert into creators(id, org_id, owner_user_id, handle, display_name, email)
      values ('${w.creator}', '${w.org}', '${w.owner}', '@kai', 'Kai', 'kai@example.test');
    insert into legal_payees(id, org_id, legal_name, primary_handle)
      values ('${w.payee}', '${w.org}', 'Kai', '@kai');
    insert into campaigns(id, org_id, owner_user_id, client_name)
      values ('${w.campaign}', '${w.org}', '${w.owner}', 'Launch');
    insert into video_submissions(id, org_id, owner_user_id, creator_id, campaign_id, clip_title, video_url)
      values ('${w.submission}', '${w.org}', '${w.owner}', '${w.creator}', '${w.campaign}', 'Hook', 'https://example.test/clip');
  `);
}

// Same shape as loadSampleData, including a second post without a URL.
async function samplePosts(w: typeof a) {
  await db.exec(`
    insert into social_accounts(id, org_id, legal_payee_id, platform, handle)
      values ('${w.account}', '${w.org}', '${w.payee}', 'tiktok', '@kai');
    insert into live_posts(id, org_id, campaign_id, social_account_id, legal_payee_id, r2_object_key, video_sha256, post_url)
      values ('${w.post}', '${w.org}', '${w.campaign}', '${w.account}', '${w.payee}', 'one.mp4', 'one', 'https://example.test/post'),
             (gen_random_uuid(), '${w.org}', '${w.campaign}', '${w.account}', '${w.payee}', 'two.mp4', 'two', null);
  `);
}

beforeAll(async () => {
  await db.exec(`
    create role authenticated; create role anon; create role service_role bypassrls;
    create schema realtime;
    create table realtime.messages(extension text, topic text, event text, payload jsonb, private boolean);
    create function realtime.topic() returns text language sql as $$ select current_setting('app.topic') $$;
    create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$
      insert into realtime.messages values('broadcast',$3,$2,$1,$4) $$;
    create schema auth; grant usage on schema auth to authenticated;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql as $$ select current_setting('app.uid')::uuid $$;
  `);
  for (const file of readdirSync("supabase/migrations").filter(f => f.endsWith(".sql")).sort()) {
    if (file === migration) {
      await db.query("insert into auth.users(id) values ($1), ($2)", [a.owner, b.owner]);
      for (const w of [a, sibling, b]) await seed(w);
      await samplePosts(a);
      await db.query("insert into post_metric_snapshots(org_id, live_post_id, source) values ($1,$2,'viral_app')",
        [a.org, a.post]);
    }
    await db.exec(sql(file));
  }
  await db.query("insert into campaign_payout_rules(org_id, campaign_id) values ($1,$2)", [a.org, a.campaign]);
  await db.exec(sql(migration));
}, 30000);

beforeEach(async () => {
  await db.exec(`begin; set local role authenticated; set local app.uid = '${a.owner}';`);
});
afterEach(async () => { await db.exec("rollback"); });
afterAll(async () => { await db.close(); });

it("preserves legacy rows through replay and accepts unchanged sample inserts", async () => {
  await samplePosts(sibling);
  expect((await db.query("select creator_id, last_post_views, stall_flagged from social_accounts")).rows)
    .toEqual(Array(2).fill({ creator_id: null, last_post_views: null, stall_flagged: false }));
  expect((await db.query(`select submission_id, platform, next_sync_at, sync_locked_at,
    sync_error_count, last_sync_error from live_posts`)).rows).toEqual(Array(4).fill({
    submission_id: null, platform: null, next_sync_at: null, sync_locked_at: null,
    sync_error_count: 0, last_sync_error: null,
  }));
  expect((await db.query("select source, capture_status, is_lock_snapshot from post_metric_snapshots")).rows)
    .toEqual([{ source: "viral_app", capture_status: "ok", is_lock_snapshot: false }]);
  expect((await db.query(`select base_per_clip_cents, min_view_floor, cpm_cents_per_1k, cpm_cap_cents,
    milestones_json, payout_window_days from campaign_payout_rules`)).rows).toEqual([{
    base_per_clip_cents: 0, min_view_floor: 0, cpm_cents_per_1k: 0, cpm_cap_cents: null,
    milestones_json: [], payout_window_days: 14,
  }]);
});

it("allows same-org links and clears the references when their targets are removed", async () => {
  await db.query("update social_accounts set creator_id=$1", [a.creator]);
  await db.query("update live_posts set submission_id=$1, platform='youtube' where id=$2", [a.submission, a.post]);
  await db.query("delete from video_submissions where id=$1", [a.submission]);
  await db.query("delete from creators where id=$1", [a.creator]);
  expect((await db.query("select submission_id from live_posts where id=$1", [a.post])).rows).toEqual([{ submission_id: null }]);
  expect((await db.query("select creator_id from social_accounts")).rows).toEqual([{ creator_id: null }]);
});

it("rejects a second live post for the same submission", async () => {
  await expect(db.query("update live_posts set submission_id=$1", [a.submission]))
    .rejects.toMatchObject({ code: "23505", constraint: "live_posts_org_submission_key" });
});

for (const [label, target] of [["another owner", b], ["a sibling workspace", sibling]] as const) {
  it.each([
    ["social_accounts", "creator_id", target.creator],
    ["social_accounts", "legal_payee_id", target.payee],
    ["live_posts", "submission_id", target.submission],
    ["campaign_payout_rules", "campaign_id", target.campaign],
  ])("blocks linking %s.%s to " + label, async (table, field, id) => {
    await expect(db.query(`update ${table} set ${field}=$1 where org_id=$2`, [id, a.org]))
      .rejects.toMatchObject({ code: "42501" });
  });
}

it("hides all agency records from another owner", async () => {
  await db.exec(`set local app.uid = '${b.owner}'`);
  for (const table of ["social_accounts", "live_posts", "post_metric_snapshots", "campaign_payout_rules"]) {
    expect((await db.query(`select * from ${table} where org_id=$1`, [a.org])).rows).toEqual([]);
  }
});

it.each([
  "update social_accounts set last_post_views=-1",
  "update live_posts set platform='unknown'",
  "update live_posts set sync_error_count=-1",
  "update campaign_payout_rules set base_per_clip_cents=-1",
  "update campaign_payout_rules set min_view_floor=-1",
  "update campaign_payout_rules set cpm_cents_per_1k=-1",
  "update campaign_payout_rules set cpm_cap_cents=-1",
  "update campaign_payout_rules set payout_window_days=0",
  "update campaign_payout_rules set payout_window_days=91",
  "update campaign_payout_rules set milestones_json='{}'",
])("enforces the check on %s", async statement => {
  await expect(db.query(statement)).rejects.toMatchObject({ code: "23514" });
});

it("permits owner CRUD and only one rule per campaign", async () => {
  await db.query("delete from campaign_payout_rules where org_id=$1", [a.org]);
  const insert = () => db.query("insert into campaign_payout_rules(org_id,campaign_id) values ($1,$2)", [a.org, a.campaign]);
  await insert();
  expect((await db.query("update campaign_payout_rules set payout_window_days=90 returning payout_window_days")).rows)
    .toEqual([{ payout_window_days: 90 }]);
  await expect(insert()).rejects.toMatchObject({ code: "23505" });
});

const capture = (source: string, status: string, lock = false) => db.query(`
  insert into post_metric_snapshots(org_id,live_post_id,source,capture_status,is_lock_snapshot)
  values ($1,$2,$3,$4,$5)`, [a.org, a.post, source, status, lock]);

it("allows repeat server captures but only one lock per post", async () => {
  await db.exec("set local role service_role");
  await capture("shortimize", "ok");
  await capture("scrape_creators", "error");
  await capture("youtube_api", "unavailable");
  await capture("manual_audit", "ok", true);
  await expect(capture("youtube_api", "ok", true))
    .rejects.toMatchObject({ code: "23505", constraint: "post_metric_snapshots_one_lock" });
});

it.each([["other", "ok"], ["youtube_api", "unknown"]])("rejects invalid capture %s/%s", async (source, status) => {
  await db.exec("set local role service_role");
  await expect(capture(source, status)).rejects.toMatchObject({ code: "23514" });
});

it.each([
  "insert into post_metric_snapshots(org_id,live_post_id,source) select org_id,id,'manual_audit' from live_posts",
  "update post_metric_snapshots set views=100",
  "delete from post_metric_snapshots",
  "select * from sync_usage_daily",
  "insert into sync_usage_daily(org_id,usage_date,provider) select id,current_date,'youtube_api' from organizations",
])("blocks authenticated access to %s", async statement => {
  await expect(db.query(statement)).rejects.toMatchObject({ code: "42501" });
});

it.each(["campaign_payout_rules", "sync_usage_daily"])("denies anonymous access to %s", async table => {
  await db.exec("set local role anon");
  await expect(db.query(`select * from ${table}`)).rejects.toMatchObject({ code: "42501" });
});

const usage = (provider: string, calls: number) => db.query(
  "insert into sync_usage_daily(org_id,usage_date,provider,calls_used) values ($1,current_date,$2,$3)",
  [a.org, provider, calls],
);

it("lets the server maintain independent daily counters per provider", async () => {
  await db.exec("set local role service_role");
  await usage("youtube_api", 1);
  await usage("scrape_creators", 0);
  expect((await db.query(`update sync_usage_daily set calls_used=calls_used+1
    where provider='scrape_creators' returning calls_used`)).rows).toEqual([{ calls_used: 1 }]);
  await expect(usage("youtube_api", 2)).rejects.toMatchObject({ code: "23505" });
});

it.each([["unknown", 0], ["youtube_api", -1]] as const)("rejects invalid daily usage %s/%i", async (provider, calls) => {
  await db.exec("set local role service_role");
  await expect(usage(provider, calls)).rejects.toMatchObject({ code: "23514" });
});

import { computeLedgerIdempotencyKey } from "../payout-engine";
import { snapshot } from "../payout-close";
import { rosterRows, type Creator } from "../roster";
import { portalEarnings } from "../portal-earnings";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { beforeEach, afterEach, beforeAll, afterAll, expect, it } from "vitest";

const db = new PGlite();
const owner = randomUUID(),
  creator = randomUUID(),
  video = randomUUID(),
  campaign = randomUUID(),
  batch = randomUUID();
const line = {
  creator_id: creator,
  submission_id: video,
  campaign_id: campaign,
  entry_type: "base_video",
  amount_cents: 1000,
  status: "approved",
  email: "test@example.org",
  name: "Creator",
  rail: "wise",
};
const lines = [
  line,
  {
    ...line,
    entry_type: "view_milestone",
    amount_cents: 500,
    status: "hold_for_audit",
  },
];
let org: string;
const period = "Week of 2026-12-07";
beforeAll(async () => {
  await db.exec(`create role authenticated; create role anon; create role service_role bypassrls;
    create schema realtime;
    create table realtime.messages(extension text, topic text, event text, payload jsonb, private boolean);
    create function realtime.topic() returns text language sql as $$ select current_setting('app.topic') $$;
    create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$
      insert into realtime.messages values('broadcast',$3,$2,$1,$4) $$;
    create schema auth; grant usage on schema auth to authenticated;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql as $$ select current_setting('app.uid')::uuid $$;`);
  const files = readdirSync("supabase/migrations")
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const f of [
    ...files,
    "004_payout_close.sql",
    "005_portal_earnings_refresh.sql",
    "006_portal_review_note.sql",
    "007_org_connections.sql",
    "008_portal_qa_refresh.sql",
    "009_mark_batch_paid.sql",
    "010_weekly_clip_targets.sql",
    "011_clip_thumbnails.sql",
    "012_security_hardening.sql",
    "013_payout_chases.sql",
  ])
    await db.exec(
      readFileSync("supabase/migrations/" + f, "utf8").replace(
        "create extension if not exists pgcrypto;",
        "",
      ),
    );
  await db.query("insert into auth.users values($1,'test@example.org',now())", [
    owner,
  ]);
  org = (await db.query<{ id: string }>("select id from organizations")).rows[0]
    .id;
  await db.exec(`set role authenticated;set app.uid='${owner}';
    insert into creators(id,owner_user_id,org_id,handle,display_name,email,w9_status,payout_rail) values('${creator}','${owner}','${org}','@test','Creator','test@example.org','verified','wise');
    insert into campaigns(id,owner_user_id,org_id,client_name) values('${campaign}','${owner}','${org}','Test');
    insert into video_submissions(id,creator_id,campaign_id,org_id,owner_user_id,clip_title,video_url,qa_status,reviewed_at)
      values('${video}','${creator}','${campaign}','${org}','${owner}','Test','https://example.org','approved','2026-12-09');
    insert into payout_batches(id,org_id,owner_user_id,period_label,total_cents,ready_cents,held_cents,posting_lines)
      values('${batch}','${org}','${owner}','${period}',1500,1000,500,'${JSON.stringify(lines)}');`);
}, 30000);
beforeEach(async () => {
  await db.exec("begin; set role authenticated;");
});
afterEach(async () => {
  await db.exec("rollback");
});
it("denies all client access to both server tables after replaying 012", async () => {
  await db.exec("reset role");
  const policies = await db.query(`
    select tablename, permissive, cmd, roles, qual, with_check from pg_policies
    where schemaname = 'public' and tablename in ('cadence_intake_limits', 'org_connections')
      and not has_table_privilege('anon', tablename, 'SELECT, INSERT, UPDATE, DELETE')
      and not has_table_privilege('authenticated', tablename, 'SELECT, INSERT, UPDATE, DELETE')
    order by tablename`);
  const deny = { permissive: "RESTRICTIVE", cmd: "ALL", roles: ["anon", "authenticated"], qual: "false", with_check: "false" };
  expect(policies.rows).toEqual([{ tablename: "cadence_intake_limits", ...deny }, { tablename: "org_connections", ...deny }]);
});

afterAll(async () => {
  await db.close();
});
const post = (organization = org, items = lines) =>
  db.query("select cadence_post_batch($1,$2,$3,$4,$5) as result", [
    organization,
    owner,
    batch,
    period,
    JSON.stringify(items),
  ]);
it("requires the service RPC, rejects other orgs and rolls back every line when totals differ", async () => {
  await db.exec("savepoint attempt");
  await expect(post()).rejects.toThrow(/permission denied/);
  await db.exec("rollback to attempt; release savepoint attempt");
  await db.exec("savepoint attempt");
  await expect(
    db.exec("update payout_batches set status='approved'"),
  ).rejects.toThrow(/row-level security/);
  await db.exec("rollback to attempt; release savepoint attempt");
  await db.exec(
    "update payout_batches set total_cents=1499;set role service_role;",
  );
  await db.exec("savepoint attempt");
  await expect(post(randomUUID())).rejects.toThrow(/no rows/);
  await db.exec("rollback to attempt; release savepoint attempt");
  await db.exec("savepoint attempt");
  await expect(post(org, [line])).rejects.toThrow(/changed draft/);
  await db.exec("rollback to attempt; release savepoint attempt");
  await db.exec("savepoint attempt");
  await expect(post()).rejects.toThrow(/reconcile/);
  await db.exec("rollback to attempt; release savepoint attempt");
  await db.exec("set role authenticated");
  expect((await db.query("select * from ledger_entries")).rows).toHaveLength(0);
  expect((await db.query("select status from payout_batches")).rows).toEqual([
    { status: "draft" },
  ]);
  await db.exec("update payout_batches set total_cents=1500");
});
it("closes once, freezes approved batches and exposes approved and held entries via the real portal RPC", async () => {
  await db.exec("set role service_role");
  expect((await post()).rows).toEqual([{ result: "posted" }]);
  expect((await post()).rows).toEqual([{ result: "already_posted" }]);
  await db.exec(
    "set role authenticated;update payout_batches set status='draft';delete from payout_batches;",
  );
  expect(
    (
      await db.query(
        "select status,approved_at is not null as stamped from payout_batches",
      )
    ).rows,
  ).toEqual([{ status: "approved", stamped: true }]);
  expect(
    (
      await db.query(
        "select count(distinct idempotency_key)::int as n from ledger_entries",
      )
    ).rows,
  ).toEqual([{ n: 2 }]);
  const portal = await db.query<{ entries: unknown[] }>(
    "select p->'entries' as entries from cadence_portal() p",
  );
  await db.exec("reset role");
  expect(
    (
      await db.query(
        "select topic,event,payload,private from realtime.messages",
      )
    ).rows,
  ).toEqual([
    {
      topic: "cadence:earnings:" + owner,
      event: "posted",
      payload: {},
      private: true,
    },
  ]);
  expect(portal.rows[0].entries).toHaveLength(2);
  expect(portal.rows[0].entries).toContainEqual(
    expect.objectContaining({ status: "approved", amount: 1000 }),
  );
  expect(portal.rows[0].entries).toContainEqual(
    expect.objectContaining({ status: "hold_for_audit", amount: 500 }),
  );
});
it("posts combined milestone and CPM once and rejects a second milestone even after re-review", async () => {
  const amount = 1300;
  const performance = {
    views: 15400, milestone_cents: 700, cpm_cents: 600, unavailable: false,
    milestone_keys: [5000, 10000].map(tier => computeLedgerIdempotencyKey(["view_milestone", org, video, tier])),
  };
  const bonus = { ...line, entry_type: "view_milestone", amount_cents: amount, performance };
  const items = [line, bonus];
  expect(snapshot.parse(items)).toEqual(items);
  await db.query("update payout_batches set posting_lines=$1, total_cents=2300, ready_cents=2300, held_cents=0 where id=$2",
    [JSON.stringify(items), batch]);
  await db.exec("set role service_role");
  expect((await post(org, items)).rows).toEqual([{ result: "posted" }]);
  expect((await post(org, items)).rows).toEqual([{ result: "already_posted" }]);
  await db.exec("set role authenticated; update video_submissions set reviewed_at='2026-12-15'");
  const next = randomUUID();
  await db.query(`insert into payout_batches(id,org_id,owner_user_id,period_label,total_cents,ready_cents,held_cents,posting_lines)
    values($1,$2,$3,'Week of 2026-12-14',$4,$4,0,$5)`, [next, org, owner, amount, JSON.stringify([bonus])]);
  await db.exec("set role service_role; savepoint duplicate");
  await expect(db.query("select cadence_post_batch($1,$2,$3,$4,$5)", [
    org, owner, next, "Week of 2026-12-14", JSON.stringify([bonus]),
  ])).rejects.toMatchObject({ code: "23505" });
  await db.exec("rollback to duplicate; set role authenticated");
  expect((await db.query("select amount_cents from ledger_entries where entry_type='view_milestone'")).rows)
    .toEqual([{ amount_cents: amount }]);
});

it("blocks a second base payout on re-review in a later week", async () => {
  await db.exec("set role service_role");
  await post();
  const next = randomUUID();
  await db.exec(`set role authenticated;update video_submissions set reviewed_at='2026-12-15';
    insert into payout_batches(id,org_id,owner_user_id,period_label,total_cents,ready_cents,held_cents,posting_lines)
      values('${next}','${org}','${owner}','Week of 2026-12-14',1500,1000,500,'${JSON.stringify(lines)}');
    set role service_role;`);
  await db.exec("savepoint attempt");
  await expect(
    db.query("select cadence_post_batch($1,$2,$3,$4,$5)", [
      org,
      owner,
      next,
      "Week of 2026-12-14",
      JSON.stringify(lines),
    ]),
  ).rejects.toThrow(/duplicate key/);
  await db.exec("rollback to attempt; release savepoint attempt");
  await db.exec("set role authenticated");
  expect((await db.query("select * from ledger_entries")).rows).toHaveLength(2);
});
it("enforces a shared limit and denies clients direct counter access", async () => {
  await db.exec("set role service_role");
  const result = await db.query<{ retry: number }>(
    "select cadence_limit_intake('test',1) retry from generate_series(1,3)",
  );
  expect(result.rows[0].retry).toBe(0);
  expect(result.rows.some((r) => r.retry > 0)).toBe(true);
  await db.exec("set role authenticated");
  await db.exec("savepoint attempt");
  await expect(db.exec("select * from cadence_intake_limits")).rejects.toThrow(
    /permission denied/,
  );
  await db.exec("rollback to attempt; release savepoint attempt");
});

it("detects legacy manually posted earnings with a different key", async () => {
  await db.exec(`insert into ledger_entries(org_id,owner_user_id,creator_id,submission_id,entry_type,amount_cents,status,idempotency_key)
    values('${org}','${owner}','${creator}','${video}','base_video',1000,'paid','manual-key');
    set role service_role;`);
  await expect(post()).rejects.toThrow(/duplicate key for submission earnings/);
});

it("keeps reviewer notes private outside confirmed creator fix requests", async () => {
  const portal = () => db.query<{ note: string | null }>(
    "select p->'clips'->0->>'note' as note from public.cadence_portal() p",
  );
  for (const status of ["approved", "rejected_duplicate", "pending_qa", "revision_requested"]) {
    await db.query("update video_submissions set qa_status=$1, review_note='Review message' where id=$2", [status, video]);
    expect((await portal()).rows).toEqual([
      { note: status === "revision_requested" ? "Review message" : null },
    ]);
  }
  await db.exec("reset role; update auth.users set email_confirmed_at=null; set role authenticated");
  expect((await portal()).rows).toEqual([]);
  await db.exec("reset role; update auth.users set email_confirmed_at=now(), email='another@example.org'; set role authenticated");
  expect((await portal()).rows).toEqual([]);
  await db.exec("set role anon");
  await expect(portal()).rejects.toThrow(/permission denied/);
});

it("stores connections for service role only and accepts Slack delivery logs", async () => {
  await db.exec(`set role service_role;
    insert into org_connections(org_id,provider) values ('${org}','slack');
    set role authenticated;
    insert into webhook_deliveries(org_id,provider,event_type,idempotency_key,http_status,status,payload_summary)
      values ('${org}','slack','connection.test','test',200,'delivered','Test');`);
  for (const role of ["anon", "authenticated"]) {
    for (const statement of ["select * from org_connections", "update org_connections set enabled=false"]) {
      await db.exec(`set role ${role}; savepoint blocked`);
      await expect(db.exec(statement)).rejects.toThrow(/permission denied/);
      await db.exec("rollback to blocked; release savepoint blocked");
    }
  }
  await db.exec("reset role");
  const info = await db.query("select relrowsecurity from pg_class where oid='public.org_connections'::regclass");
  expect(info.rows).toEqual([{ relrowsecurity: true }]);
});

it("broadcasts only an empty private posted signal for changed QA status or notes", async () => {
  await db.exec(`update video_submissions set qa_status='revision_requested',review_note='Sensitive note';
    update video_submissions set review_note='Changed note';
    update video_submissions set review_note=review_note,qa_status=qa_status;
    update video_submissions set qa_status='approved';
    reset role`);
  expect((await db.query("select topic,event,payload,private from realtime.messages")).rows)
    .toEqual(Array(3).fill({ topic: "cadence:earnings:" + owner, event: "posted", payload: {}, private: true }));
  expect((await db.query("select has_function_privilege('authenticated','public.cadence_notify_portal_qa()', 'EXECUTE') as allowed")).rows)
    .toEqual([{ allowed: false }]);
});
it("skips unmatched, unconfirmed, cross-organization and unassigned portal recipients", async () => {
  const other = randomUUID();
  await db.exec(`reset role;
    update auth.users set email_confirmed_at=null;
    update video_submissions set review_note='one';
    update auth.users set email_confirmed_at=now(), email='other@example.org';
    update video_submissions set review_note='two';
    update auth.users set email='test@example.org';
    insert into organizations(id,owner_user_id,name,slug) values('${other}','${owner}','Other','other');
    update video_submissions set org_id='${other}', review_note='three';
    update video_submissions set creator_id=null, review_note='four';`);
  expect((await db.query("select * from realtime.messages")).rows).toEqual([]);
});
it("keeps the review committed within the transaction when broadcast is unavailable", async () => {
  await db.exec(`reset role; drop function realtime.send(jsonb,text,text,boolean);
    set role authenticated; update video_submissions set qa_status='revision_requested';`);
  expect((await db.query("select qa_status from video_submissions")).rows).toEqual([{ qa_status: "revision_requested" }]);
});

const pay = (organization = org, user = owner) =>
  db.query("select public.cadence_mark_batch_paid($1,$2,$3) as result", [batch, organization, user]);

it("restricts payment to service_role, the owning workspace and approved batches", async () => {
  for (const role of ["authenticated", "anon"]) {
    await db.exec(`set role ${role}; savepoint blocked`);
    await expect(pay()).rejects.toThrow(/permission denied/);
    await db.exec("rollback to blocked; release savepoint blocked");
  }
  await db.exec("set role service_role; savepoint draft");
  await expect(pay()).rejects.toThrow(/Cannot mark a draft/);
  await db.exec("rollback to draft; release savepoint draft");
  await post();
  for (const [organization, user] of [[randomUUID(), owner], [org, randomUUID()]] as const) {
    await db.exec("savepoint wrong_scope");
    await expect(pay(organization, user)).rejects.toThrow(/no rows/);
    await db.exec("rollback to wrong_scope; release savepoint wrong_scope");
  }
  await db.exec("set role authenticated");
  expect((await db.query("select status,disbursed_at from payout_batches")).rows)
    .toEqual([{ status: "approved", disbursed_at: null }]);
});

it("moves exactly the approved cents from unpaid to Paid once, preserving holds and refreshing the portal", async () => {
  async function balances() {
    await db.exec("set role authenticated");
    const portal = await db.query<{ entries: { amount: number; status: string }[] }>(
      "select p->'entries' as entries from cadence_portal() p");
    const ledger = await db.query<{ creator_id: string; amount_cents: number; status: string }>(
      "select creator_id,amount_cents,status from ledger_entries");
    const creators = await db.query<Creator>("select * from creators");
    const [row] = rosterRows(creators.rows, [], ledger.rows);
    return { ...portalEarnings(portal.rows[0].entries), unpaid: row.unpaid };
  }
  await db.exec("set role service_role");
  await post();
  await db.exec("set role authenticated");
  const holds = async () => (await db.query("select * from ledger_entries where status in ('missing_w9','hold_for_audit') order by id")).rows;
  const originalHolds = await holds();
  expect(originalHolds).toHaveLength(1);
  expect(await balances()).toEqual({ pendingTotal: 1000, paidTotal: 0, heldTotal: 500, unpaid: 1500 });
  await db.exec("set role service_role");
  expect((await pay()).rows).toEqual([{ result: "paid" }]);
  const state = async () => (await db.query("select status,disbursed_at,ctid::text from payout_batches")).rows;
  await db.exec("set role authenticated");
  const paid = await state();
  expect(paid[0]).toMatchObject({ status: "disbursed", disbursed_at: expect.any(Date) });
  await db.exec("set role service_role");
  expect((await pay()).rows).toEqual([{ result: "already_paid" }]);
  await db.exec("set role authenticated");
  expect(await state()).toEqual(paid);
  expect(await holds()).toEqual(originalHolds);
  expect(await balances()).toEqual({ pendingTotal: 0, paidTotal: 1000, heldTotal: 500, unpaid: 500 });
  await db.exec("reset role");
  expect((await db.query("select topic,event,payload,private from realtime.messages")).rows)
    .toEqual(Array(2).fill({ topic: "cadence:earnings:" + owner, event: "posted", payload: {}, private: true }));
});

it("never converts missing W-9 earnings to paid", async () => {
  const items = [{ ...line, status: "missing_w9" }];
  await db.exec(`update creators set w9_status='missing';
    update payout_batches set ready_cents=0, held_cents=1000, total_cents=1000,
      posting_lines='${JSON.stringify(items)}';
    set role service_role;`);
  await post(org, items);
  await pay();
  await db.exec("set role authenticated");
  expect((await db.query("select status, amount_cents, hold_reason from ledger_entries")).rows)
    .toEqual([{ status: "missing_w9", amount_cents: 1000, hold_reason: "Tax form verification required" }]);
});

it("010 bounds weekly targets, clears deleted defaults and preserves owner isolation", async () => {
  expect((await db.query("select weekly_clip_target from campaigns")).rows).toEqual([{ weekly_clip_target: 0 }]);
  expect((await db.query("select weekly_clip_target, default_campaign_id from creators")).rows)
    .toEqual([{ weekly_clip_target: null, default_campaign_id: null }]);
  for (const table of ["campaigns", "creators"]) {
    for (const value of [-1, 51]) {
      await db.exec("savepoint bad_target");
      await expect(db.query(`update ${table} set weekly_clip_target = $1`, [value]))
        .rejects.toMatchObject({ code: "23514" });
      await db.exec("rollback to bad_target; release savepoint bad_target");
    }
    await db.exec(`update ${table} set weekly_clip_target = 50; update ${table} set weekly_clip_target = 0`);
  }
  await db.exec("savepoint null_target");
  await expect(db.exec("update campaigns set weekly_clip_target = null")).rejects.toMatchObject({ code: "23502" });
  await db.exec("rollback to null_target; release savepoint null_target");
  const extra = randomUUID();
  await db.query("insert into campaigns(id, owner_user_id, org_id, client_name) values ($1,$2,$3,'Extra')",
    [extra, owner, org]);
  await db.query("update creators set weekly_clip_target = null, default_campaign_id = $1", [extra]);
  await db.exec(`set local app.uid='${randomUUID()}'`);
  for (const table of ["campaigns", "creators"]) {
    expect((await db.query(`select * from ${table}`)).rows).toEqual([]);
    expect((await db.query(`update ${table} set weekly_clip_target = 5 returning id`)).rows).toEqual([]);
  }
  await db.exec(`set local app.uid='${owner}'`);
  await db.query("delete from campaigns where id = $1", [extra]);
  expect((await db.query("select default_campaign_id from creators")).rows).toEqual([{ default_campaign_id: null }]);
});

it("011 leaves existing submissions without posters and preserves owner RLS", async () => {
  expect((await db.query("select poster_url from video_submissions")).rows).toEqual([{ poster_url: null }]);
  await db.query("update video_submissions set poster_url = $1", ["r2://" + org + "/posters/" + video + ".jpg"]);
  await db.exec(`set local app.uid='${randomUUID()}'`);
  expect((await db.query("select poster_url from video_submissions")).rows).toEqual([]);
  expect((await db.query("update video_submissions set poster_url = null returning id")).rows).toEqual([]);
});

it.each(["verified", "missing"])("keeps the original payout gate for a %s W-8BEN", async status => {
  await db.query(`insert into legal_payees(id,org_id,primary_handle,legal_name,tax_form_type,tax_form_status)
    values ($1,$2,'@test','Creator','w8ben',$3)`, [creator, org, status]);
  await db.query("update creators set w9_status=$1 where id=$2", [status, creator]);
  const verified = status === "verified";
  const items = [{ ...line, status: verified ? "approved" : "missing_w9" }];
  await db.query("update payout_batches set ready_cents=$1, held_cents=$2,total_cents=1000,posting_lines=$3",
    [verified ? 1000 : 0, verified ? 0 : 1000, JSON.stringify(items)]);
  await db.exec("set role service_role");
  await post(org, items);
  await db.exec("set role authenticated");
  expect((await db.query("select status from ledger_entries")).rows).toEqual([{ status: items[0].status }]);
});

it("upserts one chase per reason with an exact 48-hour snooze under the owner role", async () => {
  for (const channel of ["manual", "copy", "email"])
    await db.query("select cadence_record_chase($1,$2,'missing_w9',$3)", [org, creator, channel]);
  await db.query("select cadence_record_chase($1,$2,'hold_for_audit','manual')", [org, creator]);
  expect((await db.query(`select reason, attempt_count, last_channel,
    next_chase_at = last_chased_at + interval '48 hours' as snoozed
    from payout_chases order by reason`)).rows).toEqual([
    { reason: "hold_for_audit", attempt_count: 1, last_channel: "manual", snoozed: true },
    { reason: "missing_w9", attempt_count: 3, last_channel: "email", snoozed: true },
  ]);
});

it("denies reads, edits and RPC upserts from another agency", async () => {
  await db.query("select cadence_record_chase($1,$2,'missing_w9','manual')", [org, creator]);
  await db.exec(`set local app.uid='${randomUUID()}'`);
  expect((await db.query("select * from payout_chases")).rows).toEqual([]);
  expect((await db.query("update payout_chases set attempt_count=0 returning id")).rows).toEqual([]);
  await expect(db.query("select cadence_record_chase($1,$2,'missing_w9','copy')", [org, creator]))
    .rejects.toThrow(/row-level security/i);
});

it("rejects a creator from a different workspace even for the same owner", async () => {
  const other = randomUUID();
  await db.query("insert into organizations(id,owner_user_id,name,slug) values($1,$2,'Other','other')", [other, owner]);
  await expect(db.query("select cadence_record_chase($1,$2,'missing_w9','copy')", [other, creator]))
    .rejects.toThrow(/row-level security/i);
});

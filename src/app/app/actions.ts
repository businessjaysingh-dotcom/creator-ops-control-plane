"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { session, workspace } from "@/lib/session";
import { evaluateVideoBriefCompliance } from "@/lib/video-qa";
import { z } from "zod";

export async function signOut() {
  const { db } = await session();
  const { error } = await db.auth.signOut({ scope: "local" });
  if (error) throw new Error("Sign-out failed.");
  redirect("/login");
}

export async function assignClip(form: FormData) {
  const { db, orgId } = await workspace();
  const uuid = z.string().uuid();
  const creator_id = uuid.parse(form.get("creator"));
  const campaign_id = uuid.parse(form.get("campaign"));
  for (const [table, id] of [
    ["creators", creator_id],
    ["campaigns", campaign_id],
  ]) {
    await db
      .from(table)
      .select("id")
      .eq("org_id", orgId)
      .eq("id", id)
      .single()
      .throwOnError();
  }
  await db
    .from("video_submissions")
    .update({ creator_id, campaign_id })
    .eq("org_id", orgId)
    .eq("id", uuid.parse(form.get("clip")))
    .select("id")
    .single()
    .throwOnError();
  revalidatePath("/app");
}

export async function updateCampaign(form: FormData) {
  const { db, orgId } = await workspace();
  const cents = z.coerce.number().int().nonnegative().max(2147483647);
  await db
    .from("campaigns")
    .update({
      monthly_retainer_cents: cents.parse(form.get("retainer")),
      base_rate_cents: cents.parse(form.get("base")),
      streak_bonus_cents: cents.parse(form.get("bonus")),
    })
    .eq("org_id", orgId)
    .eq("id", z.string().uuid().parse(form.get("id")))
    .select("id")
    .single()
    .throwOnError();
  revalidatePath("/app");
}

export async function renewSpark(form: FormData) {
  const { db, orgId } = await workspace();
  await db
    .from("live_posts")
    .update({
      spark_code: z.string().trim().min(1).parse(form.get("code")),
      spark_expires_at:
        z.string().date().parse(form.get("expiry")) + "T00:00:00Z",
    })
    .eq("org_id", orgId)
    .eq("id", z.string().uuid().parse(form.get("id")))
    .select("id")
    .single()
    .throwOnError();
  revalidatePath("/app");
}

/**
 * Optional starter data loader for brand-new agencies.
 * Strictly org-scoped via authenticated workspace() and exits early if any records already exist.
 */
export async function loadSampleData() {
  const { db, user, orgId } = await workspace();

  const existingSubs = await db
    .from("video_submissions")
    .select("id", { count: "exact", head: true })
    .eq("org_id", orgId);

  if ((existingSubs.count ?? 0) > 0) {
    revalidatePath("/app");
    return;
  }

  // Reuse existing campaign if a prior partial run created one, otherwise create starter campaign
  let campaignId: string;
  const { data: existingCampaigns } = await db
    .from("campaigns")
    .select("id")
    .eq("org_id", orgId)
    .limit(1);

  if (existingCampaigns && existingCampaigns.length > 0) {
    campaignId = existingCampaigns[0].id;
  } else {
    const { data: campaign } = await db
      .from("campaigns")
      .insert({
        org_id: orgId,
        owner_user_id: user.id,
        client_name: "CalAI",
        monthly_retainer_cents: 1800000,
        base_rate_cents: 1000,
        streak_bonus_cents: 30000,
        min_views_threshold: 1000,
      })
      .select("id")
      .single()
      .throwOnError();
    campaignId = campaign.id;
  }

  // Reuse or create starter creators
  let creatorRows: { id: string; handle: string }[] = [];
  const { data: existingCreators } = await db
    .from("creators")
    .select("id,handle")
    .eq("org_id", orgId)
    .limit(10);

  if (existingCreators && existingCreators.length > 0) {
    creatorRows = existingCreators;
  } else {
    const { data: created } = await db
      .from("creators")
      .insert([
        {
          org_id: orgId,
          owner_user_id: user.id,
          handle: "@sofia.ugc",
          display_name: "Sofia Alvarez",
          email: "sofia.sample@example.com",
          w9_status: "verified",
          payout_rail: "dots",
          payout_last4: "4812",
          streak_days: 19,
          streak_target: 21,
        },
        {
          org_id: orgId,
          owner_user_id: user.id,
          handle: "@maya.creates",
          display_name: "Maya Brooks",
          email: "maya.sample@example.com",
          w9_status: "missing",
          payout_rail: "wise",
          payout_last4: "9031",
          streak_days: 12,
          streak_target: 21,
        },
      ])
      .select("id,handle")
      .throwOnError();
    creatorRows = created;
  }

  const sofia = creatorRows.find((c) => c.handle === "@sofia.ugc") ?? creatorRows[0];
  const maya = creatorRows.find((c) => c.handle === "@maya.creates") ?? creatorRows[0];

  const flaggedTranscript =
    "This app is clinically guaranteed to melt 10 lbs in two weeks if you scan every meal.";
  const cleanTranscript =
    "I started scanning breakfast in 3 seconds every morning so I stopped guessing protein macros.";

  const flaggedQa = evaluateVideoBriefCompliance({
    creatorHandle: sofia.handle,
    clientName: "CalAI",
    transcriptSnippet: flaggedTranscript,
    flaggedTimestamp: "0:14",
    flaggedSeconds: 14,
    hookLandedSeconds: null,
    appScreenVisibleSeconds: null,
    audioClear: true,
    transcriptOnly: true,
  });

  const cleanQa = evaluateVideoBriefCompliance({
    creatorHandle: maya.handle,
    clientName: "CalAI",
    transcriptSnippet: cleanTranscript,
    flaggedTimestamp: "0:08",
    flaggedSeconds: 8,
    hookLandedSeconds: null,
    appScreenVisibleSeconds: null,
    audioClear: true,
    transcriptOnly: true,
  });

  const nowIso = new Date().toISOString();

  // All objects in PostgREST bulk insert MUST carry identical keys
  await db
    .from("video_submissions")
    .insert([
      {
        org_id: orgId,
        owner_user_id: user.id,
        campaign_id: campaignId,
        creator_id: sofia.id,
        creator_handle: sofia.handle,
        social_handle: "@sofia.macros",
        client_name: "CalAI",
        brief_ref: "Brief #CA-412",
        clip_title: "CalAI · Hook Variant B (Sample)",
        video_url: "https://example.com/sample/sofia-hook-b",
        duration_seconds: 34,
        qa_status: "pending_qa",
        qa_flags_json: flaggedQa,
        transcript_snippet: flaggedTranscript,
        views: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        review_note: null,
        reviewed_at: null,
        video_sha256: `sample-a-${orgId.slice(0, 8)}`,
        idempotency_key: `sample-a-${orgId.slice(0, 8)}`,
      },
      {
        org_id: orgId,
        owner_user_id: user.id,
        campaign_id: campaignId,
        creator_id: maya.id,
        creator_handle: maya.handle,
        social_handle: "@maya.wellness",
        client_name: "CalAI",
        brief_ref: "Brief #CA-412",
        clip_title: "CalAI · Morning Macro Scan (Sample)",
        video_url: "https://example.com/sample/maya-macro-scan",
        duration_seconds: 28,
        qa_status: "approved",
        qa_flags_json: cleanQa,
        transcript_snippet: cleanTranscript,
        views: 54200,
        likes: 2140,
        comments: 84,
        shares: 61,
        review_note: "Clean hook and brief compliance. Approved for Friday batch.",
        reviewed_at: nowIso,
        video_sha256: `sample-b-${orgId.slice(0, 8)}`,
        idempotency_key: `sample-b-${orgId.slice(0, 8)}`,
      },
    ])
    .throwOnError();

  // Only create starter Spark/Watchlist live_posts if none exist yet
  const existingPosts = await db
    .from("live_posts")
    .select("id", { count: "exact", head: true })
    .eq("org_id", orgId);

  if ((existingPosts.count ?? 0) === 0) {
    const { data: payee } = await db
      .from("legal_payees")
      .insert({
        org_id: orgId,
        legal_name: "Sofia Alvarez LLC",
        primary_handle: sofia.handle,
        tax_form_type: "w9",
        tax_form_status: "verified",
        payout_rail: "dots",
        payout_last4: "4812",
      })
      .select("id")
      .single()
      .throwOnError();

    const { data: account } = await db
      .from("social_accounts")
      .insert({
        org_id: orgId,
        legal_payee_id: payee.id,
        platform: "tiktok",
        handle: `@sofia.macros.${orgId.slice(0, 4)}`,
        account_owner: "agency_farm",
        health_status: "active",
      })
      .select("id")
      .single()
      .throwOnError();

    const fourDaysOut = new Date(Date.now() + 4 * 86400 * 1000).toISOString();

    await db
      .from("live_posts")
      .insert([
        {
          org_id: orgId,
          campaign_id: campaignId,
          social_account_id: account.id,
          legal_payee_id: payee.id,
          r2_object_key: "sample/sofia_spark_01.mp4",
          video_sha256: `sample-spark-${orgId.slice(0, 8)}`,
          post_url: "https://www.tiktok.com/@sofia.macros",
          spark_code: "#7482910482910",
          spark_expires_at: fourDaysOut,
          status: "live_tracking",
        },
        {
          org_id: orgId,
          campaign_id: campaignId,
          social_account_id: account.id,
          legal_payee_id: payee.id,
          r2_object_key: "sample/sofia_awaiting_post.mp4",
          video_sha256: `sample-watch-${orgId.slice(0, 8)}`,
          post_url: null,
          spark_code: null,
          spark_expires_at: null,
          status: "approved_to_post",
        },
      ])
      .throwOnError();
  }

  revalidatePath("/app");
}

export async function renameAgency(form: FormData) {
  const { db, orgId, user } = await workspace();
  const name = z.string().trim().min(2).max(60).safeParse(form.get("name"));
  if (!name.success) return { error: "Use 2 to 60 characters for your agency name." };

  const { data, error } = await db.from("organizations")
    .update({ name: name.data })
    .eq("id", orgId)
    .eq("owner_user_id", user.id)
    .select("id")
    .single();
  if (error || !data) return { error: "Could not rename your agency. Try again." };
  revalidatePath("/app", "layout");
  return { error: null };
}

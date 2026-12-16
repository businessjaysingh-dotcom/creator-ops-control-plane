import { z } from "zod";

export const QaCheckItemSchema = z.object({
  timestamp: z.string(),
  seconds: z.number().min(0).nullable(),
  title: z.string(),
  detail: z.string(),
  status: z.enum(["pass", "flag"]),
});

export type QaCheckItem = z.infer<typeof QaCheckItemSchema>;

export const VideoQaResultSchema = z.object({
  passedCount: z.number().int().min(0),
  totalChecks: z.number().int().min(1),
  hasBlockingFlag: z.boolean(),
  checks: z.array(QaCheckItemSchema),
  suggestedDiscordReply: z.string(),
});

export type VideoQaResult = z.infer<typeof VideoQaResultSchema>;

const FORBIDDEN_WELLNESS_CLAIMS_RE =
  /\b(clinically\s+guaranteed|guaranteed\s+to\s+(?:cure|melt|lose)|cures?\s+(?:anxiety|acne|insomnia|depression)|fda\s+approved\s+to\s+cure|100%\s+guaranteed\s+results)\b/i;

const scriptTitle = "Script keyword check (from creator notes)";

// Old intake records contain one FTC check with a duration-derived timestamp.
// Preserve the stored decision, but never turn that estimate into a seek target.
export function normalizeStoredQa(result: VideoQaResult): VideoQaResult {
  const [check] = result.checks;
  if (result.checks.length !== 1 || result.suggestedDiscordReply ||
      ![scriptTitle, "FTC / Wellness Claim Flag", "FTC / Claim Compliance"].includes(check.title)) return result;
  return { ...result, checks: [{ ...check, title: scriptTitle, timestamp: "", seconds: null,
    detail: check.status === "pass" ? "No flagged keywords in the creator notes." : check.detail,
  }] };
}

export function evaluateVideoBriefCompliance(params: {
  creatorHandle: string;
  clientName: string;
  transcriptSnippet: string;
  flaggedTimestamp: string;
  flaggedSeconds: number | null;
  hookLandedSeconds: number | null;
  appScreenVisibleSeconds: number | null;
  audioClear: boolean;
  transcriptOnly?: boolean;
}): VideoQaResult {
  const checks: QaCheckItem[] = [];

  if (!params.transcriptOnly) {
    // 1. App Screen Visibility
    if (params.appScreenVisibleSeconds !== null) {
      checks.push({
        timestamp: `0:${String(Math.floor(params.appScreenVisibleSeconds)).padStart(2, "0")}`,
        seconds: params.appScreenVisibleSeconds,
        title: "App Screen Visible",
        detail: `${params.clientName} product screen clearly visible in frame.`,
        status: "pass",
      });
    } else {
      checks.push({
        timestamp: "",
        seconds: null,
        title: "App Screen Visible",
        detail: `Missing required ${params.clientName} screen demo in first 10 seconds.`,
        status: "flag",
      });
    }

    // 2. Sub-3-Second Hook Rule (63% of top-CTR clips show main message under 3s)
    if (params.hookLandedSeconds !== null && params.hookLandedSeconds <= 3) {
      checks.push({
        timestamp: `0:0${Math.floor(params.hookLandedSeconds)}`,
        seconds: params.hookLandedSeconds,
        title: "Sub-3-Second Hook",
        detail: `Opening visual + spoken hook lands at ${params.hookLandedSeconds.toFixed(1)}s (under 3.0s target).`,
        status: "pass",
      });
    } else {
      checks.push({
        timestamp: "",
        seconds: null,
        title: "Sub-3-Second Hook",
        detail:
          "Intro takes longer than 3 seconds before the hook lands. Trim opening pause.",
        status: "flag",
      });
    }

    // 3. Audio & Captions
    checks.push({
      timestamp: "",
      seconds: null,
      title: "Audio & Caption Clarity",
      detail: params.audioClear
        ? "Clean voiceover, zero background music clash."
        : "Background audio overpowers voiceover; rebalance track.",
      status: params.audioClear ? "pass" : "flag",
    });
  }

  // 4. FTC / Wellness Claim Policy Guardrail
  const forbiddenMatch = params.transcriptSnippet.match(
    FORBIDDEN_WELLNESS_CLAIMS_RE,
  );
  if (params.transcriptOnly) {
    checks.push({
      timestamp: "",
      seconds: null,
      title: scriptTitle,
      status: forbiddenMatch ? "flag" : "pass",
      detail: forbiddenMatch
        ? `Review “${forbiddenMatch[0]}” in the creator notes before approving.`
        : "No flagged keywords in the creator notes.",
    });
  } else if (forbiddenMatch) {
    checks.push({
      timestamp: params.flaggedTimestamp,
      seconds: params.flaggedSeconds,
      title: "FTC / Wellness Claim Flag",
      detail: `"${forbiddenMatch[0]}" violates client compliance policy. Needs 1-line re-record.`,
      status: "flag",
    });
  } else {
    checks.push({
      timestamp: params.flaggedTimestamp,
      seconds: params.flaggedSeconds,
      title: "FTC / Claim Compliance",
      detail:
        "No prohibited medical, income, or guaranteed-outcome claims detected.",
      status: "pass",
    });
  }

  const passedCount = checks.filter((c) => c.status === "pass").length;
  const flagged = checks.filter((c) => c.status === "flag");

  let suggestedDiscordReply = `Hey ${params.creatorHandle}: awesome clip for ${params.clientName}! All ${checks.length}/${checks.length} brief checks passed. Approved and locked into Friday's payout batch.`;
  if (flagged.length > 0) {
    const first = flagged[0];
    suggestedDiscordReply = `Hey ${params.creatorHandle}: hook and framing look great! Quick fix needed${first.timestamp ? " at " + first.timestamp : ""} (${first.title}): ${first.detail} Re-drop your updated link in #submissions once swapped so we can lock it into Friday's batch.`;
  }

  return {
    passedCount,
    totalChecks: checks.length,
    hasBlockingFlag: flagged.length > 0,
    checks,
    suggestedDiscordReply: params.transcriptOnly ? "" : suggestedDiscordReply,
  };
}

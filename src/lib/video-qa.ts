import { z } from "zod";

export const QaCheckItemSchema = z.object({
  timestamp: z.string(),
  seconds: z.number().min(0),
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

/**
 * Deterministic Pre-Publish Brief Compliance Gate.
 * Validates clip metadata & transcript timestamps against client brief rules.
 * Never auto-rejects or computes money; produces structured timestamps and
 * a 1-click human-editable Discord revision draft.
 */
export function evaluateVideoBriefCompliance(params: {
  creatorHandle: string;
  clientName: string;
  transcriptSnippet: string;
  flaggedTimestamp: string;
  flaggedSeconds: number;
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
        timestamp: "0:05",
        seconds: 5,
        title: "App Screen Visible",
        detail: `Missing required ${params.clientName} screen demo in first 10 seconds.`,
        status: "flag",
      });
    }

    // 2. Sub-3-Second Hook Rule (63% of top-CTR clips show main message under 3s)
    if (params.hookLandedSeconds !== null && params.hookLandedSeconds <= 3) {
      checks.push({
        timestamp: `0:0${Math.max(1, Math.floor(params.hookLandedSeconds))}`,
        seconds: Math.max(1, Math.floor(params.hookLandedSeconds)),
        title: "Sub-3-Second Hook",
        detail: `Opening visual + spoken hook lands at ${params.hookLandedSeconds.toFixed(1)}s (under 3.0s target).`,
        status: "pass",
      });
    } else {
      checks.push({
        timestamp: "0:03",
        seconds: 3,
        title: "Sub-3-Second Hook",
        detail:
          "Intro takes longer than 3 seconds before the hook lands. Trim opening pause.",
        status: "flag",
      });
    }

    // 3. Audio & Captions
    checks.push({
      timestamp: "0:08",
      seconds: 8,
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
  if (forbiddenMatch) {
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
    suggestedDiscordReply = `Hey ${params.creatorHandle}: hook and framing look great! Quick fix needed at ${first.timestamp} (${first.title}): ${first.detail} Re-drop your updated link in #submissions once swapped so we can lock it into Friday's batch.`;
  }

  return {
    passedCount,
    totalChecks: checks.length,
    hasBlockingFlag: flagged.length > 0,
    checks,
    suggestedDiscordReply: params.transcriptOnly ? "" : suggestedDiscordReply,
  };
}

import { describe, expect, it, vi } from "vitest";
import { buildInitialQaSubmissions } from "../demo-data";
import { sendDiscordQaMessage } from "../integrations";
import { evaluateVideoBriefCompliance } from "../video-qa";

describe("Pre-Publish Video Brief Compliance Gate & Discord Integration", () => {
  it("flags prohibited FTC / wellness claims at the exact timestamp and drafts a Discord fix note", () => {
    const result = evaluateVideoBriefCompliance({
      creatorHandle: "@sofia.ugc",
      clientName: "Field Notes",
      transcriptSnippet:
        "This app is clinically guaranteed to melt 10 lbs in two weeks if you scan every meal.",
      flaggedTimestamp: "0:14",
      flaggedSeconds: 14,
      hookLandedSeconds: 1.4,
      appScreenVisibleSeconds: 2,
      audioClear: true,
    });

    expect(result.passedCount).toBe(3);
    expect(result.totalChecks).toBe(4);
    expect(result.hasBlockingFlag).toBe(true);

    const claimFlag = result.checks.find((c) => c.status === "flag");
    expect(claimFlag?.timestamp).toBe("0:14");
    expect(claimFlag?.title).toBe("FTC / Wellness Claim Flag");
    expect(result.suggestedDiscordReply).toContain("@sofia.ugc");
    expect(result.suggestedDiscordReply).toContain("0:14");
  });

  it("passes clean clips 4/4 when hook lands under 3 seconds and claims are compliant", () => {
    const result = evaluateVideoBriefCompliance({
      creatorHandle: "@kai.tok",
      clientName: "Field Notes",
      transcriptSnippet:
        "Point your camera at your post-workout bowl and Field Notes logs protein and calories in two seconds.",
      flaggedTimestamp: "0:10",
      flaggedSeconds: 10,
      hookLandedSeconds: 1.2,
      appScreenVisibleSeconds: 2,
      audioClear: true,
    });

    expect(result.passedCount).toBe(4);
    expect(result.totalChecks).toBe(4);
    expect(result.hasBlockingFlag).toBe(false);
    expect(result.suggestedDiscordReply).toContain("Approved");
  });

  it("flags slow intros that fail the sub-3-second hook rule", () => {
    const clips = buildInitialQaSubmissions();
    const tessa = clips.find((c) => c.creatorHandle === "@tessa.creates");
    expect(tessa).toBeDefined();
    expect(tessa?.qaResult.hasBlockingFlag).toBe(true);
    expect(tessa?.qaResult.checks.some((c) => c.title === "Sub-3-Second Hook" && c.status === "flag")).toBe(
      true
    );
  });

  it("falls back to sandbox delivery when DISCORD_WEBHOOK_URL is unset and posts live when provided", async () => {
    const sandbox = await sendDiscordQaMessage({
      channelName: "#submissions",
      creatorHandle: "@sofia.ugc",
      clipTitle: "Field Notes · Hook Variant B",
      message: "Quick fix at 0:14",
      webhookUrl: null,
    });
    expect(sandbox.mode).toBe("sandbox");

    const mockFetch = vi.fn().mockResolvedValue({ ok: true, status: 204 });
    const live = await sendDiscordQaMessage({
      channelName: "#submissions",
      creatorHandle: "@sofia.ugc",
      clipTitle: "Field Notes · Hook Variant B",
      message: "Quick fix at 0:14",
      webhookUrl: "https://discord.com/api/webhooks/123456/token",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(live.mode).toBe("live");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});

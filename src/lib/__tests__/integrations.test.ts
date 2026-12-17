import { describe, expect, it } from "vitest";
import { logSubmissionToAirtable, sendDiscordQaMessage } from "../integrations";

describe("Outbound Discord & Airtable Integrations", () => {
  it("returns sandbox result when DISCORD_WEBHOOK_URL is unset", async () => {
    const res = await sendDiscordQaMessage({
      channelName: "#submissions",
      creatorHandle: "@sofia.ugc",
      clipTitle: "Field Notes · Hook B",
      message: "Approved for Friday batch.",
      webhookUrl: null,
    });
    expect(res.ok).toBe(true);
    expect(res.mode).toBe("sandbox");
    expect(res.httpStatus).toBe(200);
  });

  it("posts to real Discord webhook and captures HTTP 204 success", async () => {
    let capturedUrl = "";
    const fakeFetch: typeof fetch = async (input) => {
      capturedUrl = String(input);
      return new Response(null, { status: 204 });
    };

    const res = await sendDiscordQaMessage({
      channelName: "#submissions",
      creatorHandle: "@sofia.ugc",
      clipTitle: "Field Notes · Hook B",
      actionLabel: "APPROVED",
      message: "Looks clean.",
      webhookUrl: "https://discord.com/api/webhooks/123/abc",
      fetchImpl: fakeFetch,
    });

    expect(capturedUrl).toBe("https://discord.com/api/webhooks/123/abc");
    expect(res.ok).toBe(true);
    expect(res.mode).toBe("live");
    expect(res.httpStatus).toBe(204);
  });

  it("captures HTTP failure cleanly without throwing so webhook_deliveries can log and retry", async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ message: "Unknown Webhook" }), { status: 404 });

    const res = await sendDiscordQaMessage({
      channelName: "#submissions",
      creatorHandle: "@tessa.creates",
      clipTitle: "GlowTrack #1",
      message: "Please swap 0:14.",
      webhookUrl: "https://discord.com/api/webhooks/123/bad",
      fetchImpl: fakeFetch,
    });

    expect(res.ok).toBe(false);
    expect(res.httpStatus).toBe(404);
    expect(res.responseBody).toContain("Unknown Webhook");
  });

  it("logs new row to Airtable via POST and returns created record ID", async () => {
    let method = "";
    let endpoint = "";
    const fakeFetch: typeof fetch = async (input, init) => {
      endpoint = String(input);
      method = init?.method ?? "GET";
      return new Response(JSON.stringify({ id: "recTest12345" }), { status: 200 });
    };

    const res = await logSubmissionToAirtable(
      {
        submissionId: "sub-1",
        creatorHandle: "@sofia.ugc",
        socialHandle: "@sofia.macros",
        clientName: "Field Notes",
        clipTitle: "Field Notes · Hook B",
        briefRef: "Brief #FN-104",
        videoUrl: "https://drive.google.com/file/d/123/view",
        qaStatus: "approved",
        reviewNote: "Approved.",
        reviewedAt: "2026-12-11T20:00:00.000Z",
      },
      {
        config: { apiKey: "pat_test", baseId: "appBase123", tableName: "Submissions" },
        fetchImpl: fakeFetch,
      }
    );

    expect(method).toBe("POST");
    expect(endpoint).toBe("https://api.airtable.com/v0/appBase123/Submissions");
    expect(res.ok).toBe(true);
    expect(res.mode).toBe("live");
    expect(res.externalRecordId).toBe("recTest12345");
  });

  it("updates existing Airtable row via PATCH when airtableRecordId is present and captures 422 errors", async () => {
    let method = "";
    let endpoint = "";
    const fakeFetch: typeof fetch = async (input, init) => {
      endpoint = String(input);
      method = init?.method ?? "GET";
      return new Response(JSON.stringify({ error: { type: "UNKNOWN_FIELD_NAME" } }), {
        status: 422,
      });
    };

    const res = await logSubmissionToAirtable(
      {
        submissionId: "sub-1",
        creatorHandle: "@sofia.ugc",
        socialHandle: "@sofia.macros",
        clientName: "Field Notes",
        clipTitle: "Field Notes · Hook B",
        briefRef: "Brief #FN-104",
        videoUrl: "https://drive.google.com/file/d/123/view",
        qaStatus: "revision_requested",
        reviewNote: "Swap 0:14.",
        reviewedAt: "2026-12-11T20:05:00.000Z",
        airtableRecordId: "recTest12345",
      },
      {
        config: { apiKey: "pat_test", baseId: "appBase123", tableName: "Submissions" },
        fetchImpl: fakeFetch,
      }
    );

    expect(method).toBe("PATCH");
    expect(endpoint).toBe("https://api.airtable.com/v0/appBase123/Submissions/recTest12345");
    expect(res.ok).toBe(false);
    expect(res.httpStatus).toBe(422);
  });
});

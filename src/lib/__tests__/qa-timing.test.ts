import { expect, it, vi } from "vitest";
import { insertLiveSubmission, mapDbSubmissionToClip, type VideoSubmissionDbRow } from "../submissions-store";
import { VideoQaResultSchema } from "../video-qa";

const { insert } = vi.hoisted(() => ({ insert: vi.fn() }));
vi.mock("../session", () => ({}));
vi.mock("../r2", () => ({}));
const lookup: Record<string, { org_id: string; id: string; [key: string]: string }[]> = {
  creators: [
    { org_id: "agency", id: "kai", handle: "Kai", default_campaign_id: "default" },
    { org_id: "agency", id: "one", handle: "@Lee" },
    { org_id: "agency", id: "two", handle: "lee" },
    { org_id: "agency", id: "pat", handle: "@Pat", default_campaign_id: "foreign" },
    { org_id: "other", id: "foreign", handle: "@kai" },
  ],
  campaigns: [
    { org_id: "agency", id: "studio", client_name: "Studio" },
    { org_id: "agency", id: "default", client_name: "Default" },
    { org_id: "agency", id: "one", client_name: "Same" },
    { org_id: "agency", id: "two", client_name: "same" },
    { org_id: "other", id: "foreign", client_name: "Other" },
  ],
};
vi.mock("../intake", () => ({
  intakeContext: async () => ({
    org: { id: "agency" },
    supabase: { from: (table: string) => lookup[table] ? {
      select: () => ({ eq: (field: string, value: string) => ({ order: () => ({ range: () => {
        const data = lookup[table].filter(row => row[field] === value);
        return { data, count: data.length };
      } }) }) }),
    } : ({
      select: () => ({ eq: () => ({ eq: () => ({ limit: () => ({ data: [] }) }) }) }),
      insert,
    }) },
  }),
}));

it.each([
  [2, "A morning routine", "pass"],
  [120, "This is clinically guaranteed", "flag"],
] as const)("saves and returns untimed creator notes for a %is submission", async (durationSeconds, transcriptSnippet, status) => {
  insert.mockImplementationOnce(data => ({ select: () => ({ single: () => ({ data }) }) }));
  const result = await insertLiveSubmission({
    creatorHandle: "@kai", socialHandle: "", clientName: "Studio", briefRef: "",
    clipTitle: "Morning", videoUrl: "https://example.org/clip", durationSeconds, transcriptSnippet,
  });
  const saved = VideoQaResultSchema.parse(insert.mock.calls.at(-1)![0].qa_flags_json);
  expect(saved.checks).toEqual([expect.objectContaining({
    status, title: "Script keyword check (from creator notes)", seconds: null, timestamp: "",
  })]);
  expect(result.submission).toMatchObject({ flaggedSeconds: null, flaggedTimestamp: "", qaResult: saved });
});

it("suppresses legacy midpoint flags but keeps a real timed check including second zero", () => {
  function read(title: string, seconds: number, timestamp: string) {
    return mapDbSubmissionToClip({
      duration_seconds: 28, video_url: "https://example.org/clip",
      qa_flags_json: { checks: [{ title, seconds, timestamp, detail: "Review this line", status: "flag" }],
        totalChecks: 1, passedCount: 0, hasBlockingFlag: true, suggestedDiscordReply: "" },
    } as VideoSubmissionDbRow);
  }
  const legacy = read("FTC / Wellness Claim Flag", 14, "0:14");
  expect(legacy).toMatchObject({ flaggedSeconds: null, flaggedTimestamp: "" });
  expect(legacy.qaResult.checks[0]).toMatchObject({
    title: "Script keyword check (from creator notes)", seconds: null, timestamp: "", status: "flag",
  });
  expect(read("Opening hook", 0, "0:00")).toMatchObject({ flaggedSeconds: 0, flaggedTimestamp: "0:00" });
});

it("does not present the database default as a real duration when decoding failed", async () => {
  insert.mockImplementationOnce(row => ({
    select: () => ({ single: () => ({ data: { duration_seconds: 30, ...row } }) }),
  }));
  const result = await insertLiveSubmission({
    creatorHandle: "@kai", socialHandle: "", clientName: "Studio", briefRef: "",
    clipTitle: "Morning", videoUrl: "https://example.org/clip", transcriptSnippet: "Notes",
  });
  expect(result.submission).toMatchObject({ durationLabel: "", durationSeconds: null });
});

it.each([
  ["Kai", "Studio", "kai", "studio"],
  [" @KAI ", "  studio ", "kai", "studio"],
  ["pat", "STUDIO", "pat", "studio"],
  ["nobody", "unknown", null, null],
  ["@lee", "Studio", null, "studio"],
  ["@kai", "Same", "kai", null],
  ["kai", "unknown", "kai", "default"],
  ["pat", "Other", "pat", null],
])("links %s / %s only to unambiguous records in the intake agency", async (creatorHandle, clientName, creator_id, campaign_id) => {
  insert.mockImplementationOnce(data => ({ select: () => ({ single: () => ({ data }) }) }));
  await insertLiveSubmission({
    creatorHandle: creatorHandle!, socialHandle: "", clientName: clientName!, briefRef: "",
    clipTitle: "Morning", videoUrl: "https://example.org/clip", transcriptSnippet: "",
  });
  expect(insert.mock.calls.at(-1)![0]).toMatchObject({ creator_id, campaign_id, org_id: "agency" });
});

it("still saves an unlinked clip when a lookup fails", async () => {
  const failure = vi.spyOn(lookup.campaigns, "filter").mockImplementationOnce(() => { throw new Error("lookup failed"); });
  insert.mockImplementationOnce(data => ({ select: () => ({ single: () => ({ data }) }) }));
  try {
    await insertLiveSubmission({
      creatorHandle: "@kai", socialHandle: "", clientName: "Studio", briefRef: "",
      clipTitle: "Morning", videoUrl: "https://example.org/clip", transcriptSnippet: "",
    });
    expect(insert.mock.calls.at(-1)![0]).toMatchObject({ creator_id: null, campaign_id: null });
  } finally {
    failure.mockRestore();
  }
});

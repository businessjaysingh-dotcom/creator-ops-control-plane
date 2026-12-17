import { expect, it, vi } from "vitest";
import { insertLiveSubmission, mapDbSubmissionToClip, type VideoSubmissionDbRow } from "../submissions-store";
import { VideoQaResultSchema } from "../video-qa";

const { insert } = vi.hoisted(() => ({ insert: vi.fn() }));
vi.mock("../session", () => ({}));
vi.mock("../r2", () => ({}));
vi.mock("../intake", () => ({
  intakeContext: async () => ({
    org: { id: "agency" },
    supabase: { from: () => ({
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

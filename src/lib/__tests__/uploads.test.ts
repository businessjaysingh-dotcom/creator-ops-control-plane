import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { S3Client } from "@aws-sdk/client-s3";
import {
  archiveVideo,
  hashVideo,
  InvalidUpload,
  issueUpload,
  previewUrl,
  readReceipt,
} from "../r2";
import { intakeOrgId, intakePath } from "../intake";
import { maxVideoBytes } from "../video-upload";
import { POST as presign } from "@/app/api/submissions/presign/route";
import { POST as submit } from "@/app/api/submissions/route";
import { middleware } from "@/middleware";
import { NextRequest } from "next/server";

vi.mock("../intake-limit", () => ({ intakeLimit: async () => null }));
const { admin } = vi.hoisted(() => ({ admin: vi.fn() }));
vi.mock("../supabase-admin", () => ({
  getSupabaseAdmin: admin,
  getIntegrationEnvStatus: () => ({ supabaseConfigured: true }),
}));
const org = "bdbd9327-e064-401d-86cb-fa787d32fa82";
const other = "1129bffd-24fc-45df-9c66-41c6666cb35e";
const bytes = Buffer.from(
  "000000186674797069736f6d0000020069736f6d69736f32",
  "hex",
);
const digest = createHash("sha256").update(bytes).digest("hex");
const spec = { type: "video/mp4" as const, size: bytes.length };
const request = (data: unknown) =>
  new Request("https://example.org/api/submissions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data),
  });
const draft = {
  creatorHandle: "@creator",
  clientName: "Client",
  clipTitle: "Draft",
  transcriptSnippet: "First video",
};
const stream = () => Readable.from([bytes.subarray(0, 3), bytes.subarray(3)]);
beforeEach(() => {
  vi.stubEnv("R2_ACCOUNT_ID", "fixture");
  vi.stubEnv("R2_BUCKET_NAME", "test-bucket");
  vi.stubEnv("R2_ACCESS_KEY_ID", "fixture");
  vi.stubEnv("R2_SECRET_ACCESS_KEY", "fixture");
  vi.stubEnv("CADENCE_INTAKE_SECRET", "x".repeat(32));
  vi.stubEnv("CADENCE_AGENCY_ORG_ID", org);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  admin.mockReset();
});

describe("private video intake", () => {
  it("limits the public exception to upload POST", async () => {
    const path = "https://example.org/api/submissions/presign";
    expect(
      (await middleware(new NextRequest(path, { method: "POST" }))).status,
    ).toBe(200);
    expect((await middleware(new NextRequest(path))).status).toBe(303);
    expect(
      (
        await middleware(
          new NextRequest("https://example.org/api/videos/" + org),
        )
      ).status,
    ).toBe(303);
  });
  it("keeps the default agency and rejects modified share links", () => {
    const token = intakePath(other).split("=")[1];
    expect(intakeOrgId()).toBe(org);
    expect(intakeOrgId(token)).toBe(other);
    expect(intakeOrgId(token.replace(other, org))).toBeUndefined();
    expect(intakeOrgId("")).toBeUndefined();
  });
  it.each([
    { ...spec, size: 0 },
    { ...spec, size: maxVideoBytes + 1 },
    { ...spec, type: "text/html" },
    { ...spec, org_id: other },
    { ...spec, key: "manual" },
    { ...spec, posterSize: 256001 },
    { ...spec, posterSize: 0 },
    { ...spec, posterSize: 2.5 },
  ])("rejects malformed presigns", async (data) => {
    expect((await presign(request(data))).status).toBe(400);
    expect(admin).not.toHaveBeenCalled();
  });
  it("signs a constrained, short-lived PUT using the AWS SDK", async () => {
    const { url, receipt } = await issueUpload(org, spec);
    const signed = new URL(url);
    const ticket = readReceipt(org, receipt);
    expect(signed.pathname).toBe(
      "/test-bucket/incoming/" + org + "/" + ticket.id,
    );
    expect(signed.searchParams.get("X-Amz-Expires")).toBe("900");
    expect(signed.searchParams.get("X-Amz-SignedHeaders")?.split(";")).toEqual(
      expect.arrayContaining([
        "content-length",
        "content-type",
        "if-none-match",
        "host",
      ]),
    );
    expect(() => readReceipt(other, receipt)).toThrow(InvalidUpload);
    expect(() => readReceipt(org, receipt + "x")).toThrow(InvalidUpload);
    vi.spyOn(Date, "now").mockReturnValue(ticket.expires);
    expect(() => readReceipt(org, receipt)).toThrow(InvalidUpload);
  });
  it("hashes chunked file bytes and rejects truncated or mislabeled streams", async () => {
    expect(await hashVideo(stream(), spec)).toBe(digest);
    await expect(
      hashVideo(stream(), { ...spec, size: spec.size + 1 }),
    ).rejects.toThrow(InvalidUpload);
    await expect(
      hashVideo(stream(), { ...spec, type: "video/webm" }),
    ).rejects.toThrow(InvalidUpload);
  });
  it("signs only same-organization archive playback", async () => {
    const uri = "r2://videos/" + org + "/" + digest;
    expect(await previewUrl(other, uri)).toBeNull();
    expect(await previewUrl(org, uri + "/../other")).toBeNull();
    expect(new URL((await previewUrl(org, uri))!).pathname).toBe(
      "/test-bucket/videos/" + org + "/" + digest,
    );
  });
  it("rejects URL plus receipt, arbitrary object references and caller digests", async () => {
    for (const input of [
      { videoUrl: "https://example.org", receipt: "a" },
      { videoUrl: "r2://videos/test" },
      { videoUrl: "https://example.org", posterKey: "a.jpg" },
      { receipt: "a", video_sha256: digest },
    ])
      expect((await submit(request({ ...draft, ...input }))).status).toBe(400);
    expect(admin).not.toHaveBeenCalled();
  });
  it("disables signing when storage settings are absent", async () => {
    vi.stubEnv("R2_BUCKET_NAME", "");
    expect((await presign(request(spec))).status).toBe(503);
    expect(admin).not.toHaveBeenCalled();
  });
  it("fails closed on an expired or invalid agency link instead of using the default agency", async () => {
    expect(
      (await presign(request({ ...spec, agency: "unknown" }))).status,
    ).toBe(403);
  });
  it("binds private JPEG PUTs to the exact signed receipt, length and org", async () => {
    const result = await issueUpload(org, { ...spec, posterSize: 256000 });
    if (!("posterKey" in result)) throw new Error("No poster");
    const { receipt, posterKey, posterUrl } = result;
    const url = new URL(posterUrl);
    const ticket = readReceipt(org, receipt);
    expect(ticket.posterSize).toBe(256000);
    expect(posterKey).toBe(org + "/posters/" + ticket.id + ".jpg");
    expect(url.pathname).toBe("/test-bucket/" + posterKey);
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toContain("content-length;content-type");
    const send = vi.spyOn(S3Client.prototype, "send").mockRejectedValue(new Error("Unexpected storage read"));
    for (const key of [posterKey.replace(org, other), org + "/posters/../video", posterKey + "/x",
      org + "/posters/" + other + ".jpg", posterKey.replace(".jpg", ".mp4")]) {
      await expect(archiveVideo(org, receipt, key)).rejects.toThrow(InvalidUpload);
    }
    expect(send).not.toHaveBeenCalled();
  });
  it.each([null, "42703", "PGRST204"])("archives the video and handles poster column availability (%s)", async missing => {
    const keys = new Set<string>();
    const db = {
      from: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: [] }),
      single: vi
        .fn()
        .mockResolvedValue({ data: { id: org, owner_user_id: other } }),
      insert: vi.fn((row) => ({
        select: () => ({
          single: () => {
            if (missing && row.poster_url) return { error: { code: missing } };
            if (keys.has(row.idempotency_key))
              return { error: { code: "23505" } };
            keys.add(row.idempotency_key);
            return { data: { ...row, id: other } };
          },
        }),
      })),
    };
    admin.mockReturnValue(db);
    const s3 = vi
      .spyOn(S3Client.prototype, "send")
      .mockImplementation(async (command) => {
        if (command.constructor.name === "GetObjectCommand")
          return {
            Body: stream(),
            ETag: "version",
            ContentLength: bytes.length,
            ContentType: spec.type,
          };
        return {};
      });
    for (const [index, status] of [201, 409].entries()) {
      const response = await presign(request({ ...spec, posterSize: 100 }));
      expect(response.status).toBe(200);
      const { receipt, posterKey } = await response.json();
      const result = await submit(
        request({ ...draft, receipt, posterKey, clipTitle: "Version " + index }),
      );
      expect(result.status).toBe(status);
      expect(db.insert).toHaveBeenCalledWith(expect.objectContaining({ poster_url: "r2://" + posterKey }));
      if (missing) expect(db.insert.mock.calls.at(-1)![0]).not.toHaveProperty("poster_url");
    }
    expect(db.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        org_id: org,
        owner_user_id: other,
        video_sha256: digest,
        video_url: "r2://videos/" + org + "/" + digest,
        idempotency_key: "sha256:" + digest,
      }),
    );
    expect(s3.mock.calls[1][0].input).toMatchObject({
      CopySourceIfMatch: "version",
      Key: "videos/" + org + "/" + digest,
    });
  });
});

it.each([
  { videoUrl: "https://name:password@example.org/video" },
  { videoUrl: "https://example.org/" + "a".repeat(2050) },
  { videoUrl: "https://example.org/", durationSeconds: [10] },
  { videoUrl: "https://example.org/", clientName: "bad\0field" },
  { videoUrl: "https://example.org/", org_id: other },
])(
  "blocks invalid intake metadata before contacting storage",
  async (fields) => {
    expect((await submit(request({ ...draft, ...fields }))).status).toBe(400);
    expect(admin).not.toHaveBeenCalled();
  },
);

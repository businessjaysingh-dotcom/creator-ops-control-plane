import {
  CopyObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { canSign, signIntake, validSignature } from "./intake";
import { posterSize, videoSpec } from "./video-upload";

type Spec = z.infer<typeof videoSpec>;
const ticketSchema = videoSpec.extend({
  id: z.string().uuid(),
  org: z.string().uuid(),
  expires: z.number().int(),
  posterSize: posterSize.optional(),
});
export class InvalidUpload extends Error {}

export function uploadsEnabled() {
  return (
    canSign() &&
    Boolean(
      process.env.R2_ACCOUNT_ID &&
        process.env.R2_BUCKET_NAME &&
        process.env.R2_ACCESS_KEY_ID &&
        process.env.R2_SECRET_ACCESS_KEY,
    )
  );
}

function bucket() {
  if (!uploadsEnabled()) throw new Error("Storage unavailable");
  const client = new S3Client({
    endpoint:
      "https://" + process.env.R2_ACCOUNT_ID + ".r2.cloudflarestorage.com",
    region: "auto",
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  });
  return { client, Bucket: process.env.R2_BUCKET_NAME! };
}

export async function issueUpload(org: string, spec: Spec & { posterSize?: number }) {
  const { client, Bucket } = bucket();
  const ticket = ticketSchema.parse({
    ...spec,
    id: randomUUID(),
    org,
    expires: Date.now() + 3600000,
  });
  const body = Buffer.from(JSON.stringify(ticket)).toString("base64url");
  const put = new PutObjectCommand({
    Bucket,
    Key: "incoming/" + org + "/" + ticket.id,
    ContentType: ticket.type,
    ContentLength: ticket.size,
    IfNoneMatch: "*",
  });
  const options = {
    expiresIn: 900,
    signableHeaders: new Set(["content-type", "content-length", "if-none-match"]),
  };
  const url = await getSignedUrl(client, put, options);
  const upload = { url, receipt: body + "." + signIntake("upload:" + body) };
  if (!ticket.posterSize) return upload;
  const posterKey = org + "/posters/" + ticket.id + ".jpg";
  try {
    const posterUrl = await getSignedUrl(client, new PutObjectCommand({
      Bucket, Key: posterKey, ContentType: "image/jpeg", ContentLength: ticket.posterSize, IfNoneMatch: "*",
    }), options);
    return { ...upload, posterKey, posterUrl };
  } catch {
    return upload;
  }
}

export async function posterPreviewUrl(org: string, uri: string) {
  const prefix = "r2://" + org + "/posters/";
  if (!uri.startsWith(prefix) || !uri.endsWith(".jpg") ||
      !z.string().uuid().safeParse(uri.slice(prefix.length, -4)).success) return null;
  const { client, Bucket } = bucket();
  return getSignedUrl(client, new GetObjectCommand({
    Bucket, Key: uri.slice(5), ResponseCacheControl: "private, no-store", ResponseContentType: "image/jpeg",
  }), { expiresIn: 300 });
}

export function readReceipt(org: string, receipt: string) {
  const [body, sig, ...extra] = receipt.split(".");
  if (!sig || extra.length || !validSignature("upload:" + body, sig))
    throw new InvalidUpload();
  const ticket = ticketSchema.parse(
    JSON.parse(Buffer.from(body, "base64url").toString()),
  );
  if (ticket.org !== org || ticket.expires <= Date.now())
    throw new InvalidUpload();
  return ticket;
}

// Hash the complete stored bytes. Multipart ETags and client-provided digests are not trusted.
export async function hashVideo(stream: AsyncIterable<Uint8Array>, spec: Spec) {
  const hash = createHash("sha256");
  const header = Buffer.alloc(12);
  let count = 0;
  for await (const chunk of stream) {
    if (count < header.length)
      header.set(chunk.subarray(0, header.length - count), count);
    count += chunk.length;
    if (count > spec.size) throw new InvalidUpload();
    hash.update(chunk);
  }
  const validHeader =
    spec.type === "video/webm"
      ? header.readUInt32BE(0) === 0x1a45dfa3
      : header.toString("ascii", 4, 8) === "ftyp";
  if (count !== spec.size || count < 12 || !validHeader)
    throw new InvalidUpload();
  return hash.digest("hex");
}

export async function archiveVideo(org: string, receipt: string, posterKey?: string) {
  const ticket = readReceipt(org, receipt);
  if (posterKey !== undefined && (!ticket.posterSize || posterKey !== org + "/posters/" + ticket.id + ".jpg")) {
    throw new InvalidUpload();
  }
  const { client, Bucket } = bucket();
  const Key = "incoming/" + org + "/" + ticket.id;
  const file = await client.send(new GetObjectCommand({ Bucket, Key }));
  if (
    !file.Body ||
    !file.ETag ||
    file.ContentLength !== ticket.size ||
    file.ContentType !== ticket.type
  ) {
    if (file.Body && "destroy" in file.Body) file.Body.destroy();
    throw new InvalidUpload();
  }
  const sha256 = await hashVideo(
    file.Body as AsyncIterable<Uint8Array>,
    ticket,
  );
  const destination = "videos/" + org + "/" + sha256;
  // The staging prefix has a one-day lifecycle. Only validated objects enter the archive.
  await client.send(
    new CopyObjectCommand({
      Bucket,
      Key: destination,
      CopySource: Bucket + "/" + Key,
      CopySourceIfMatch: file.ETag,
      MetadataDirective: "REPLACE",
      ContentType: ticket.type,
      CacheControl: "private, no-store",
    }),
  );
  return { sha256, url: "r2://" + destination };
}

export async function previewUrl(org: string, uri: string, expiresIn = 900) {
  const prefix = "r2://videos/" + org + "/";
  if (
    !uri.startsWith(prefix) ||
    !/^[a-f0-9]{64}$/.test(uri.slice(prefix.length))
  )
    return null;
  const { client, Bucket } = bucket();
  return getSignedUrl(
    client,
    new GetObjectCommand({ Bucket, Key: uri.slice(5), ResponseCacheControl: "private, no-store" }),
    { expiresIn },
  );
}

import { z } from "zod";

export const socialPlatform = z.enum(["tiktok", "instagram", "youtube"]);
export type Platform = z.infer<typeof socialPlatform>;
export const platformNames = { tiktok: "TikTok", instagram: "Instagram", youtube: "YouTube" };
export const stallLabel = "Low views, check for shadowban";

export function normalizeHandle(platform: Platform, input: string): string | null {
  let handle = input.trim();
  if (!handle || /[\s\\\u0000-\u001f]/.test(handle)) return null;
  if (handle.includes("/")) {
    try {
      const url = new URL(/^https?:\/\//i.test(handle) ? handle : "https://" + handle);
      const host = url.hostname.replace(/^(www|m)\./, "");
      if (host !== platform + ".com" || url.username || url.password || url.port) return null;
      const profile = /^\/([^/]+)\/?$/.exec(url.pathname);
      if (!profile) return null;
      handle = decodeURIComponent(profile[1]);
      if (platform !== "instagram" && !handle.startsWith("@")) return null;
    } catch {
      return null;
    }
  }
  handle = handle.replace(/^@/, "").toLowerCase();
  return /^[\p{L}\p{N}._-]{1,79}$/u.test(handle) && /[\p{L}\p{N}]/u.test(handle) ? handle : null;
}

export function isStalled(views: number | null) {
  return views !== null && views >= 0 && views <= 200;
}

type Metrics = { last_post_views: number | null; stall_flagged: boolean };
export type SocialAccount = Metrics & { id: string; platform: Platform; handle: string };

export function showStall(account: Metrics) {
  return account.stall_flagged && isStalled(account.last_post_views);
}

export function summarizeHandles(rows: (Metrics & { creator_id: string | null; platform?: Platform })[]) {
  type Summary = { count: number; stalled: boolean; platforms?: Platform[] };
  const summaries: Record<string, Summary> = {};
  for (const row of rows) {
    if (!row.creator_id) continue;
    const summary: Summary = summaries[row.creator_id] ??= { count: 0, stalled: false };
    summary.count++;
    if (row.platform && !summary.platforms?.includes(row.platform)) {
      (summary.platforms ??= []).push(row.platform);
    }
    summary.stalled ||= showStall(row);
  }
  return summaries;
}

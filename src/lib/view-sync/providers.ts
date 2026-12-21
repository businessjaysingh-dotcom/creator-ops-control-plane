import "server-only";
import { normalizeHandle, type Platform } from "../social-accounts";

export type ProviderPost = {
  id: string; org_id: string; platform: Platform; post_url: string; handle: string;
};

type Stats = {
  postId: string; views: number | null; likes: number | null; comments: number | null;
  captureStatus: "ok" | "unavailable" | "error"; message?: string;
};

export type Provider = {
  configured: boolean;
  fetchStats(posts: ProviderPost[]): Promise<Stats[]>;
};

export const capReached = "Daily sync cap reached";
export const syncFailed = "View sync failed. Try again later.";

export function providerConfigured(platform: Platform) {
  if (platform === "youtube") return !!process.env.YOUTUBE_API_KEY?.trim();
  return (platform === "tiktok" || platform === "instagram") && !!process.env.SCRAPE_CREATORS_API_KEY?.trim();
}

function parseUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password && !url.port) return url;
  } catch {
    // The stored link is parsed locally, never requested.
  }
}

export function youtubeId(value: string) {
  const url = parseUrl(value);
  if (!url) return null;
  const host = url.hostname.replace(/^(www|m)\./, "");
  const id = host === "youtu.be" ? /^\/([^/]+)\/?$/.exec(url.pathname)?.[1]
    : host === "youtube.com" ? (url.pathname === "/watch" ? url.searchParams.get("v")
      : /^\/shorts\/([^/]+)\/?$/.exec(url.pathname)?.[1]) : null;
  return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
}

function clipId(post: ProviderPost, handle: string) {
  const url = parseUrl(post.post_url);
  if (!url || url.hostname.replace(/^(www|m)\./, "") !== post.platform + ".com") return null;
  if (post.platform === "instagram") return /^\/(?:reel|reels|p)\/([\w-]+)\/?$/.exec(url.pathname)?.[1];
  const match = /^\/@([^/]+)\/video\/(\d+)\/?$/.exec(url.pathname);
  return match && match[1].toLowerCase() === handle ? match[2] : null;
}

function empty(postId: string, message?: string): Stats {
  return { postId, captureStatus: message ? "error" : "unavailable", message, views: null, likes: null, comments: null };
}

function count(value: unknown) {
  const n = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
  return typeof n === "number" && Number.isSafeInteger(n) && n >= 0 ? n : null;
}

function capture(postId: string, views: unknown, likes: unknown, comments: unknown): Stats {
  const total = count(views);
  if (total === null) return empty(postId, "Provider returned no view count.");
  return { postId, captureStatus: "ok", views: total, likes: count(likes), comments: count(comments) };
}

async function request(url: URL, headers: Record<string, string>) {
  const response = await fetch(url, {
    headers, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(syncFailed);
  return response.json();
}

export function youtubeProvider(): Provider {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  return {
    configured: !!key,
    async fetchStats(posts) {
      if (!key) return [];
      const results: Stats[] = [];
      const groups = new Map<string, string[]>();
      for (const post of posts) {
        const id = youtubeId(post.post_url);
        if (!id) results.push(empty(post.id, "Invalid YouTube video URL."));
        else groups.set(id, [...(groups.get(id) ?? []), post.id]);
      }
      const ids = [...groups.keys()];
      for (let i = 0; i < ids.length; i += 50) {
        const batch = ids.slice(i, i + 50);
        const url = new URL("https://youtube.googleapis.com/youtube/v3/videos:batchGetStats");
        url.searchParams.set("part", "id,statistics");
        url.searchParams.set("id", batch.join(","));
        try {
          const body = await request(url, { "X-Goog-Api-Key": key });
          if (!Array.isArray(body.items)) throw new Error(syncFailed);
          const found = new Map<string, Record<string, unknown>>();
          for (const item of body.items) {
            if (typeof item?.id === "string") found.set(item.id, item.statistics ?? {});
          }
          for (const id of batch) {
            const stats = found.get(id);
            for (const postId of groups.get(id)!) {
              results.push(stats ? capture(postId, stats.viewCount, stats.likeCount, stats.commentCount) : empty(postId));
            }
          }
        } catch {
          for (const id of batch) for (const postId of groups.get(id)!) results.push(empty(postId, syncFailed));
        }
      }
      return results;
    },
  };
}

export function scrapeProvider(reserve: (orgId: string) => Promise<boolean>): Provider {
  const key = process.env.SCRAPE_CREATORS_API_KEY?.trim();
  return {
    configured: !!key,
    async fetchStats(posts) {
      if (!key) return [];
      const results: Stats[] = [];
      const groups = new Map<string, { handle: string; post: ProviderPost; id: string }[]>();
      for (const post of posts) {
        const handle = normalizeHandle(post.platform, post.handle);
        const id = handle && post.platform !== "youtube" && clipId(post, handle);
        if (!id || !handle) {
          results.push(empty(post.id, "Check the post URL and linked handle."));
          continue;
        }
        const group = [post.org_id, post.platform, handle].join(":");
        const rows = groups.get(group) ?? [];
        rows.push({ handle, post, id });
        groups.set(group, rows);
      }
      for (const rows of groups.values()) {
        const { handle, post } = rows[0];
        const tiktok = post.platform === "tiktok";
        const path = tiktok ? "/v3/tiktok/profile/videos" : "/v1/instagram/user/reels";
        const url = new URL(path, "https://api.scrapecreators.com");
        url.searchParams.set("handle", handle);
        try {
          if (!await reserve(post.org_id)) {
            for (const row of rows) results.push(empty(row.post.id, capReached));
            continue;
          }
          const body = await request(url, { "x-api-key": key });
          const items = tiktok ? body.aweme_list : body.items;
          if (body.success === false || !Array.isArray(items)) throw new Error(syncFailed);
          const found = new Map<string, Record<string, unknown>>();
          for (const item of items) {
            if (tiktok && item?.aweme_id) found.set(item.aweme_id, item.statistics ?? {});
            if (!tiktok && item?.media?.code) found.set(item.media.code, item.media);
          }
          for (const row of rows) {
            const stats = found.get(row.id);
            // Profile feeds are partial. Absence alone does not prove a post is private.
            results.push(stats ? capture(row.post.id, stats.play_count, tiktok ? stats.digg_count : stats.like_count, stats.comment_count)
              : empty(row.post.id, "Post not found in recent profile results."));
          }
        } catch {
          for (const row of rows) results.push(empty(row.post.id, syncFailed));
        }
      }
      return results;
    },
  };
}

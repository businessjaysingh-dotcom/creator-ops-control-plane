const hour = 3_600_000;

export type Schedule = {
  published_at: string | null;
  created_at: string;
  attribution_window_days: number | null;
  payout_window_days?: number | null;
  sync_locked_at: string | null;
  status: string;
};

export function nextSyncAt(post: Schedule, now: number, errors = 0): string | null {
  const age = now - Date.parse(post.published_at ?? post.created_at);
  const days = post.payout_window_days ?? post.attribution_window_days ?? 14;
  if (post.sync_locked_at || post.status === "locked_verified" || !Number.isFinite(age)
    || age > days * 24 * hour || errors >= 5) return null;

  const hours = errors ? 3 * 2 ** (errors - 1) : age <= 48 * hour ? 3 : 24;
  return new Date(now + hours * hour).toISOString();
}

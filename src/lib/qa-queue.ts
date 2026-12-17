import type { SubmissionClip } from "./submissions-store";

export const batchLockMessage = "This clip is already in a payout batch and cannot be reopened.";
export const feedbackHint = "Enter at least 4 characters, excluding spaces.";

export function validFeedback(action: string, message: string) {
  if (action === "approve") return true;
  if (action === "request_fix" || action === "reject_duplicate")
    return Array.from(message.replace(/\s/g, "")).length >= 4;
  return message.length >= 4;
}

export const statusLabels = {
  pending_qa: "Needs review", approved: "Approved", revision_requested: "Fix requested",
  rejected_duplicate: "Duplicate",
};
export type Filter = keyof typeof statusLabels | "all";
export const filters: Filter[] = ["pending_qa", "revision_requested", "approved", "rejected_duplicate", "all"];

export type ReviewClip = Pick<SubmissionClip, "id" | "creatorId" | "campaignId" | "creatorHandle" |
  "clientName" | "poster" | "proof" | "clipTitle" | "durationLabel" | "qaStatus" | "reviewNote" |
  "duplicateMatchRef" | "isDuplicateHash" | "qaResult" | "transcriptSnippet"> & {
  batched: boolean; submittedAt: string; playback: string | null; external: string | null;
};

type Row = Pick<ReviewClip, "id" | "qaStatus">;

export function filterQueue<T extends Row & Pick<ReviewClip, "creatorHandle" | "clipTitle" | "clientName">>(
  clips: T[], filter: Filter, query: string,
) {
  const needle = query.trim().toLowerCase();
  return clips.filter(clip => (filter === "all" || clip.qaStatus === filter) &&
    [clip.creatorHandle, clip.clipTitle, clip.clientName].some(field => field.toLowerCase().includes(needle)));
}

export function nextPending(clips: Row[], current: string) {
  const index = clips.findIndex(clip => clip.id === current);
  for (let i = 1; i <= clips.length; i++) {
    const clip = clips[(index + i) % clips.length];
    if (clip.id !== current && clip.qaStatus === "pending_qa") return clip.id;
  }
  return null;
}

export function queueShortcut(event: Pick<KeyboardEvent, "key" | "altKey" | "ctrlKey" | "metaKey" | "isComposing" | "defaultPrevented">,
  target: { tagName?: string; isContentEditable?: boolean } | null) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing || event.defaultPrevented ||
    target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/i.test(target?.tagName ?? "")) return null;
  const key = event.key.toLowerCase();
  return ["j", "k", "f", "/"].includes(key) ? key : null;
}

export function relativeTime(iso: string, now: number) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60000));
  if (!Number.isFinite(minutes)) return "";
  if (minutes < 1) return "Now";
  if (minutes < 60) return minutes + "m ago";
  if (minutes < 1440) return Math.floor(minutes / 60) + "h ago";
  return Math.floor(minutes / 1440) + "d ago";
}

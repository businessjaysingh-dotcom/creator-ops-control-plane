import { expect, it } from "vitest";
import { filterQueue, nextPending, queueShortcut, relativeTime } from "../qa-queue";

const clips = (["pending_qa", "approved", "revision_requested", "pending_qa", "rejected_duplicate"] as const)
  .map((qaStatus, index) => ({
    id: String(index), qaStatus, clipTitle: "Clip " + index, clientName: index ? "Studio" : "North",
    creatorHandle: index === 3 ? "@maya" : "@kai",
  }));
it("filters by status without losing rejected duplicates under All", () => {
  expect(filterQueue(clips, "pending_qa", "")).toEqual([clips[0], clips[3]]);
  expect(filterQueue(clips, "approved", "")).toEqual([clips[1]]);
  expect(filterQueue(clips, "revision_requested", "")).toEqual([clips[2]]);
  expect(filterQueue(clips, "rejected_duplicate", "")).toEqual([clips[4]]);
  expect(filterQueue(clips, "all", "")).toEqual(clips);
});
it("combines search and status across creator, title and campaign", () => {
  expect(filterQueue(clips, "pending_qa", " MAYA  ")).toEqual([clips[3]]);
  expect(filterQueue(clips, "all", "clip 4")).toEqual([clips[4]]);
  expect(filterQueue(clips, "approved", "North")).toEqual([]);
  expect(filterQueue(clips, "all", "noRth")).toEqual([clips[0]]);
});
it("advances to the next pending clip, wrapping once and skipping the current clip", () => {
  expect(nextPending(clips, "0")).toBe("3");
  expect(nextPending(clips, "3")).toBe("0");
  expect(nextPending(clips, "1")).toBe("3");
  expect(nextPending(filterQueue(clips, "all", "@kai"), "0")).toBeNull();
  expect(nextPending([], "0")).toBeNull();
});
const key = { key: "J", altKey: false, ctrlKey: false, metaKey: false, isComposing: false, defaultPrevented: false };
it.each(["INPUT", "textarea", "SELECT"])("ignores shortcuts in %s", tagName => {
  for (const k of ["j", "k", "f", "/"]) expect(queueShortcut({ ...key, key: k }, { tagName })).toBeNull();
});
it("limits shortcuts to navigation and focus without overriding editing or browser commands", () => {
  expect(queueShortcut(key, { isContentEditable: true })).toBeNull();
  for (const field of ["ctrlKey", "metaKey", "altKey", "isComposing", "defaultPrevented"]) {
    expect(queueShortcut({ ...key, [field]: true }, null)).toBeNull();
  }
  for (const k of ["J", "K", "F", "/"]) expect(queueShortcut({ ...key, key: k }, null)).toBe(k.toLowerCase());
  for (const k of ["Enter", "a", "r", "Delete", " "]) expect(queueShortcut({ ...key, key: k }, null)).toBeNull();
});
it("uses submission time and clamps minor clock drift", () => {
  expect(relativeTime(new Date(0).toISOString(), 3600000)).toBe("1h ago");
  expect(relativeTime(new Date(500).toISOString(), 0)).toBe("Now");
});

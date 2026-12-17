import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ReviewPlayer, { playbackSpace, ReviewTransport, seekTime } from "@/components/ReviewPlayer";
import { reviewDelivery } from "@/app/app/_views/ReviewWorkspace";
import { queueShortcut } from "../qa-queue";

vi.mock("@/app/app/actions", () => ({}));
beforeEach(() => { vi.stubGlobal("React", React); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("keeps the signed media routes and renders accessible transport controls", () => {
  const render = () => renderToStaticMarkup(React.createElement(ReviewPlayer, {
    player: { current: null }, src: "/api/videos/clip", title: "Draft", poster: "/api/videos/clip/poster",
  }));
  const html = render();
  expect(html).toContain('src="/api/videos/clip"');
  expect(html).toContain('poster="/api/videos/clip/poster"');
  expect(html).not.toMatch(/<video[^>]* controls/);
  for (const label of ["Play", "Seek video", "Mute", "Fullscreen"]) expect(html).toContain('aria-label="' + label + '"');
  expect(html).toContain('type="range"');
  const playing = renderToStaticMarkup(React.createElement(ReviewTransport, {
    playing: true, muted: true, fullscreen: true, duration: 12, time: 4,
    play: vi.fn(), mute: vi.fn(), expand: vi.fn(), seek: vi.fn(),
  }));
  expect(playing).toContain("0:04");
  expect(playing).toContain("/ 0:12");
  for (const label of ["Pause", "Unmute", "Exit fullscreen"]) expect(playing).toContain('aria-label="' + label + '"');
});

it("seeks by keyboard within the actual media duration", () => {
  expect(seekTime("ArrowRight", 3, 12)).toBe(4);
  expect(seekTime("ArrowRight", 11.8, 12)).toBe(12);
  expect(seekTime("ArrowLeft", 0.2, 12)).toBe(0);
  expect(seekTime("Home", 4, 12)).toBe(0);
  expect(seekTime("End", 4, 12)).toBe(12);
});

it("uses unmodified Space for playback and leaves all queue shortcuts alone", () => {
  const event = { key: " " } as KeyboardEvent;
  expect(playbackSpace(event)).toBe(true);
  for (const key of ["J", "K", "/", "F"]) {
    expect(playbackSpace({ ...event, key })).toBe(false);
    expect(seekTime(key, 4, 12)).toBeUndefined();
    expect(queueShortcut({ ...event, key }, null)).toBe(key.toLowerCase());
  }
  for (const tag of ["input", "textarea", "button", "select"]) {
    const target = { closest: (selector: string) => selector.split(", ").some(part => part.startsWith(tag)) };
    expect(playbackSpace({ key: " ", target } as unknown as KeyboardEvent)).toBe(false);
  }
  for (const field of ["ctrlKey", "metaKey", "altKey", "shiftKey", "isComposing", "defaultPrevented"])
    expect(playbackSpace({ ...event, [field]: true })).toBe(false);
});

it("reports only confirmed deliveries and separates failures from the saved decision", () => {
  expect(reviewDelivery()).toEqual({ suffix: "", warning: "" });
  expect(reviewDelivery([{ provider: "slack", status: "delivered" }, { provider: "discord", status: "delivered" },
    { provider: "airtable", status: "failed" }])).toEqual({
    suffix: " · Sent to Slack, Discord", warning: "Delivery failed for Airtable.",
  });
});

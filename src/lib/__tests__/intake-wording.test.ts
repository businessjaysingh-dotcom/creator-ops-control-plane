import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup as render } from "react-dom/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import CreatorSubmitForm from "@/components/CreatorSubmitForm";
import CopyIntakeLinkBar from "@/components/CopyIntakeLinkBar";
import BatchClose from "@/components/BatchClose";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({}) }));
vi.mock("@/app/app/actions", () => ({}));
beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

it("explains upload and keyword checks without internal configuration names", () => {
  const form = render(React.createElement(CreatorSubmitForm, { configured: true, uploads: true }));
  expect(form).toContain("Keep this tab open until your upload finishes.");
  expect(form).toContain("Script keyword check reviews your notes below for restricted claims before");
  const unavailable = render(React.createElement(CopyIntakeLinkBar, { intakePath: "/app?view=roster" }));
  expect(unavailable).toContain("The intake link is not available right now. Ask your agency.");
  expect(unavailable).not.toMatch(/CADENCE_|deployment/);
  const source = readFileSync("src/components/CreatorSubmitForm.tsx", "utf8");
  expect(source).toContain("Step 3/3 · Checking your file & saving…");
  expect(source).toContain(">Result: </span>");
  expect(source).not.toMatch(/SHA-256|Pre-QA/);
});

it("keeps the original posted instant for local formatting and removes visible zone labels", () => {
  const approved_at = "2026-12-15T03:15:00Z";
  const batch = { id: "b", period_label: "Week of 2026-12-14", status: "approved", ready_cents: 100, held_cents: 0, approved_at };
  const html = render(React.createElement(BatchClose, { batch }));
  expect(html).toContain('dateTime="' + approved_at + '"');
  expect(html).not.toContain("UTC");
  for (const [file, label] of [["PostsView", "Expires"], ["ClientsView", "Linked creator costs this month"],
    ["PayoutsView", "{summary.periodLabel}. Live estimates"]]) {
    const view = readFileSync("src/app/app/_views/" + file + ".tsx", "utf8");
    expect(view).toContain(label);
    expect(view).not.toMatch(/\(UTC\)|UTC\)/);
  }
});

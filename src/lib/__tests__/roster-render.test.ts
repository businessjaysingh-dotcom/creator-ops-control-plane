import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import RosterWorkspace from "@/app/app/_views/RosterWorkspace";
import { rosterRows } from "../roster";

vi.mock("@/app/app/roster-actions", () => ({
  importCreators: vi.fn(), saveRecord: vi.fn(), toggleW9: vi.fn(),
}));
beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

const creators = rosterRows(
  (["verified", "missing", "pending"] as const).map((w9_status, i) => ({
    id: String(i), handle: "@kai" + i, display_name: "Kai Lee",
    email: i ? "" : "kai@example.org", w9_status, payout_rail: "wise" as const,
  })),
  [{ creator_id: "0", qa_status: "approved" }],
  [{ creator_id: "0", status: "hold_for_audit", amount_cents: 1200 },
    { creator_id: "0", status: "paid", amount_cents: 3000 }],
);

function render(rows = creators) {
  return renderToStaticMarkup(React.createElement(RosterWorkspace, { creators: rows, campaigns: [] }));
}

it("leads with the creator, labels balances and shows each W-9 state once per person", () => {
  const html = render();
  expect(html).toMatch(/<thead.*Creator.*Pays via.*This week.*Unpaid.*W-9.*Portal email.*<\/thead>/);
  expect(html.match(/scope="row"/g)).toHaveLength(3);
  expect(html.match(/class="roster-paperwork"/g)).toHaveLength(3);
  expect(html).toMatch(/@kai0.*Wise.*1 approved.*\$12\.00 held.*Verified.*Mark missing.*Portal email saved.*kai@example.org.*Edit @kai0/);
  expect(html).toMatch(/@kai1.*Missing.*Verify W-9.*Email needed/);
  expect(html).toMatch(/@kai2.*Pending.*Verify W-9/);
  expect(html).toContain("This week starts Monday. Unpaid totals include held lines.");
  expect(html).not.toMatch(/Unpaid USD|Monday UTC|Email set|>Rail</);
});

it("keeps creator search, all filters and both creation paths available on an empty roster", () => {
  const html = render([]);
  for (const label of ["Search creators", "All creators", "Ready to pay", "Held", "Portal active", "Import CSV", "Add creator"]) {
    expect(html).toContain(label);
  }
  expect(html).toContain("Add a creator or import a CSV");
});

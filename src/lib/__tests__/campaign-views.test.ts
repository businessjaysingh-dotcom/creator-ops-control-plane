import React from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import ConnectionsView from "@/app/app/_views/ConnectionsView";
import ClientsView from "@/app/app/_views/ClientsView";
import PayoutsView from "@/app/app/_views/PayoutsView";
import Roster from "@/app/app/_views/Roster";
import RecordEditor from "@/components/RecordEditor";

vi.mock("../session", () => ({ workspace: async () => ({ db, orgId: "agency", org: { name: "Agency" } }) }));
vi.mock("../org-connections", () => ({ orgConnections: async () => ({ summaries: [], available: true }) }));
vi.mock("../submissions-store", () => ({ fetchLiveWebhookDeliveries: async () => ({ logs: [] }) }));
vi.mock("../audit", () => ({ weeklyAudit: async () => ({
  orgId: "agency", roster: [], approvals: [], conflictingRates: true, unlinked: 0,
  summary: { creatorCount: 1, creators: [], taxHeldCents: 0, fraudHeldCents: 0, verifiedReadyCents: 0 },
}) }));
vi.mock("../intake", () => ({ intakePath: () => "/submit", onboardPath: () => undefined, campaignAgency: () => undefined, canSign: () => false }));
vi.mock("@/app/app/actions", () => ({}));
vi.mock("@/app/app/_views/EmptyStateCard", () => ({ SampleLoader: () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

const campaign = { id: "c", client_name: "Agency client", monthly_retainer_cents: 10000,
  base_rate_cents: 200, streak_bonus_cents: 0 };
const creator = { id: "x", handle: "@alex", display_name: "Alex", email: "alex@example.org",
  w9_status: "verified", payout_rail: "wise" } as const;
let targetError = "42703";
const db = {
  from(table: string) {
    const data = table === "campaigns" ? [campaign] : table === "creators" ? [creator] : [];
    const page = { data, count: data.length, error: null };
    return {
      select(fields: string) {
        return {
          eq() { return this; }, not() { return this; }, neq() { return this; }, gte() { return this; }, lt() { return this; }, lte() { return this; }, order() { return this; },
          throwOnError: async () => page,
          range: async () => fields.includes("weekly_clip_target") ? { error: { code: targetError } } : page,
        };
      },
    };
  },
};

it("keeps delivery history in Connections and removes campaign editing", async () => {
  const html = render(await ConnectionsView());
  expect(html).toContain("Event delivery log");
  expect(html).not.toMatch(/Campaign payout rules|Save rates|Base clip rate/);
});
it("edits the campaign in Clients while payout conflicts still link to Roster", async () => {
  const html = render(await ClientsView());
  expect(html).toContain("Agency client");
  expect(html).toContain("Edit brief &amp; rates");
  expect(html).toContain("0 approved · 0 posted this week");
  expect(html).toContain("Monthly retainer $100.00");
  expect(html).not.toContain("Edit rates in Roster");
  const payout = render(await PayoutsView());
  expect(payout).toContain('href="/app?view=roster#campaigns"');
  expect(payout).toContain("Edit rates in Roster");
});
it("loads existing rates and creators before 010, without masking unrelated errors", async () => {
  targetError = "42703";
  const html = render(await Roster());
  expect(html).toContain("Link unavailable");
  expect(html).toContain("@alex");
  expect(html).toContain("No weekly target");
  expect(html).toContain("$2.00");
  targetError = "42501";
  expect(render(await Roster())).toContain("could not be loaded in full");
});
it("shows the assigned campaign, preserves explicit zero and distinguishes blank inheritance", () => {
  const props = { onClose: vi.fn(), animate: false, campaigns: [campaign] };
  const editor = render(React.createElement(RecordEditor, { ...props, kind: "creator",
    record: { ...creator, default_campaign_id: campaign.id, weekly_clip_target: 0 } }));
  expect(editor).toContain("Leave blank to use the campaign target.");
  expect(editor).toMatch(/selected=""[^>]*>Agency client/);
  expect(editor).toMatch(/name="weekly_clip_target"[^>]*value="0"/);
  const rates = render(React.createElement(RecordEditor, { ...props, kind: "campaign",
    record: { ...campaign, weekly_clip_target: 4 } }));
  expect(rates).toMatch(/name="weekly_clip_target"[^>]*value="4"/);
});

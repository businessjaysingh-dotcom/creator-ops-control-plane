import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import RecordEditor from "@/components/RecordEditor";
import { validateRuleDraft } from "@/components/PayoutRuleFields";

vi.mock("@/app/app/roster-actions", () => ({ saveRecord: vi.fn() }));
vi.mock("@/app/app/payout-rule-actions", () => ({ loadCampaignPayoutRule: vi.fn(), saveCampaignPayoutRule: vi.fn() }));
afterEach(() => vi.unstubAllGlobals());

it("keeps both panels in the form and names only the hidden cent inputs", () => {
  vi.stubGlobal("React", React);
  const html = renderToStaticMarkup(React.createElement(RecordEditor, {
    kind: "campaign", campaigns: [], animate: false, onClose: vi.fn(),
    record: {
      id: "sample", client_name: "Studio", monthly_retainer_cents: 300000, base_rate_cents: 7500,
      streak_bonus_cents: 30000, brief_rules_json: { hook: "First pour" },
    },
  }));
  expect(html.match(/role="tabpanel"/g)).toHaveLength(2);
  expect(html).toMatch(/data-state="inactive"[^>]*role="tabpanel"[^>]*hidden="".*First pour/);

  const inputs = html.match(/<input [^>]*>/g)!;
  for (const [name, cents, dollars] of [
    ["monthly_retainer_cents", "300000", "3000.00"],
    ["base_rate_cents", "7500", "75.00"],
    ["streak_bonus_cents", "30000", "300.00"],
  ]) {
    const named = inputs.filter(input => input.includes(`name="${name}"`));
    expect(named).toHaveLength(1);
    expect(named[0]).toContain('type="hidden"');
    expect(named[0]).toContain(`value="${cents}"`);
    const visible = inputs.find(input => input.includes(`data-amount="${name}"`));
    expect(visible).toContain(`value="${dollars}"`);
    expect(visible).toMatch(/inputMode="decimal"/i);
    expect(visible).not.toContain("name=");
  }
  const base = inputs.find(input => input.includes('name="base_rate_cents"'))!.match(/value="(\d+)"/)![1];
  const rule = validateRuleDraft({ floor: "0", cpm: "0", cap: "", days: "14", tiers: [] }, base);
  expect(rule.data?.base_per_clip_cents).toBe(7500);
});

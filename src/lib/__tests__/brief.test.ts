import { afterEach, expect, it, vi } from "vitest";
import { parseBrief, publicBriefs } from "../brief";
import { campaignAgency, intakeOrgId } from "../intake";

const rows = ["Field Notes", "Other brand"].map(client_name => ({
  client_name, id: "private", base_rate_cents: 500, brief_rules_json: {
    summary: " Intro ", hook: " ", email: "private@example.test", internal: "private",
  },
}));

afterEach(() => vi.unstubAllEnvs());

it("selects only a unique prefill on the server and allowlists public brief fields", () => {
  expect(publicBriefs(rows, " field NOTES ")).toEqual([{ name: "Field Notes", brief: { summary: "Intro" } }]);
  expect(publicBriefs(rows, "missing")).toEqual([]);
  expect(publicBriefs([...rows, rows[0]], "Field Notes")).toEqual([]);
  expect(publicBriefs(rows)).toHaveLength(2);
});

it("omits absent, malformed and empty briefs", () => {
  for (const value of [null, [], {}, { hook: "  " }, { avoid: 42 }, { summary: "x".repeat(401) }]) {
    expect(parseBrief(value)).toEqual({});
    expect(publicBriefs([{ client_name: "Client", brief_rules_json: value }])).toEqual([]);
  }
});

it("binds copied campaign links to their prefill", () => {
  vi.stubEnv("CADENCE_INTAKE_SECRET", "test".repeat(10));
  const org = "11111111-1111-4111-8111-111111111111";
  const agency = campaignAgency(org, "Field Notes");
  expect(intakeOrgId(agency, "Field Notes")).toBe(org);
  expect(intakeOrgId(agency)).toBeUndefined();
  expect(intakeOrgId(agency, "Other brand")).toBeUndefined();
});

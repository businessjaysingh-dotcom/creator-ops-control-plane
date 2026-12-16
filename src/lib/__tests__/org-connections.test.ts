import { beforeEach, expect, it, vi } from "vitest";
import { orgConnections, saveConnection } from "../org-connections";

const mock = vi.hoisted(() => ({
  orgId: "one", primary: false,
  query: {
    select: vi.fn().mockReturnThis(), eq: vi.fn(), upsert: vi.fn(),
  },
}));
vi.mock("server-only", () => ({}));
vi.mock("../session", () => ({ workspace: async () => ({ orgId: mock.orgId, agency: mock.primary }) }));
vi.mock("../supabase-admin", () => ({ getSupabaseAdmin: () => ({ from: () => mock.query }) }));
vi.mock("../integrations", () => ({
  getDiscordWebhookUrl: () => "https://discord.com/api/webhooks/123/legacyFixture",
  getAirtableConfig: () => ({ apiKey: "legacyFixture" }),
}));

const url = "https://hooks.slack.com/services/T123/B123/fixtureSecret";
const token = "patFixture.fixtureSecret";
const baseId = "app12345678901234";
const tableId = "tbl12345678901234";
const save = (provider: string, fields: Record<string, string>) => {
  const form = new FormData();
  for (const [key, value] of Object.entries({ provider, orgId: "other", intent: "save", ...fields })) form.set(key, value);
  return saveConnection(form);
};

beforeEach(() => {
  vi.clearAllMocks();
  mock.orgId = "one";
  mock.primary = false;
  mock.query.eq.mockResolvedValue({ data: [] });
  mock.query.upsert.mockResolvedValue({ error: null });
});

it.each([
  "http://hooks.slack.com/services/A/B/C", "https://localhost/services/A/B/C",
  "https://127.0.0.1/services/A/B/C", "https://[::1]/services/A/B/C",
  "https://hooks.slack.com@10.0.0.1/services/A/B/C", "https://hooks.slack.com.evil.test/services/A/B/C",
  "https://hooks.slack.com:8443/services/A/B/C", "https://hooks.slack.com/services/../B/C",
  url + "?redirect=localhost", url + "#fragment", url + "%2Fmore", url + "/extra",
  "https://discord.com/api/webhooks/123/a", "https://discordapp.com/api/webhooks/123/a",
])("rejects unsafe or wrong-provider Slack URL %s", async webhook => {
  expect((await save("slack", { webhook })).error).toBeTruthy();
  expect(mock.query.upsert).not.toHaveBeenCalled();
});
it.each(["discord.com", "discordapp.com"])("restricts Discord to %s webhook paths", async host => {
  const webhook = "https://" + host + "/api/webhooks/123/fixtureSecret";
  expect((await save("discord", { webhook })).error).toBeNull();
  expect((await save("discord", { webhook: webhook + "/../admin" })).error).toBeTruthy();
  expect((await save("discord", { webhook: url })).error).toBeTruthy();
});
it.each([{ token: "bad" }, { baseId: "app/path" }, { tableId: "../users" }])("rejects invalid Airtable field %o", async fields => {
  expect((await save("airtable", { token, baseId, tableId, ...fields })).error).toBeTruthy();
});
it("scopes writes and reads to workspace, never serializes tokens or database hints", async () => {
  const tableAction = await save("airtable", { token, baseId, tableId });
  const slackAction = await save("slack", { webhook: url });
  expect(JSON.stringify([tableAction, slackAction])).not.toMatch(/fixtureSecret|hooks.slack|patFixture/);
  const rows = mock.query.upsert.mock.calls.map(([row]) => ({ ...row, masked_hint: token }));
  expect(rows.map(row => row.org_id)).toEqual(["one", "one"]);
  mock.query.eq.mockImplementation((_field, id) => ({ data: rows.filter(row => row.org_id === id) }));
  const connections = await orgConnections();
  expect(mock.query.eq).toHaveBeenCalledWith("org_id", "one");
  expect(connections.summaries.filter(s => s.connected)).toHaveLength(2);
  expect(JSON.stringify(connections)).not.toMatch(/fixtureSecret|hooks.slack|patFixture|webhook_url|secret_token/);
  expect(connections.summaries[0].maskedHint).toBe("•••• cret");
  mock.orgId = "two";
  expect((await orgConnections()).summaries.some(s => s.connected)).toBe(false);
});
it("honors primary-only fallback, rejects read failures and clears credentials on disconnect", async () => {
  expect((await orgConnections()).discord).toBeNull();
  mock.primary = true;
  expect((await orgConnections()).discord).toBeTypeOf("function");
  mock.query.eq.mockResolvedValueOnce({ error: { code: "PGRST205" } });
  expect((await orgConnections()).airtable).toBeTypeOf("function");
  mock.query.eq.mockResolvedValueOnce({ error: { code: "42501" } });
  expect((await orgConnections()).discord).toBeNull();
  await save("discord", { intent: "disconnect" });
  const row = mock.query.upsert.mock.calls[0][0];
  expect(row).toMatchObject({ enabled: false, secret_token: null, webhook_url: null, config_json: {} });
  mock.query.eq.mockResolvedValue({ data: [row] });
  expect((await orgConnections()).discord).toBeNull();
});

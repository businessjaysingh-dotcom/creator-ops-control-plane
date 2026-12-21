import React from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import DeliveryLog from "@/app/app/_views/DeliveryLog";
import ConnectionCard from "@/app/app/_views/ConnectionCard";
import ConnectionsView from "@/app/app/_views/ConnectionsView";
import WorkspaceNav from "@/app/app/_views/WorkspaceNav";
import { viewKey, viewMeta } from "@/app/app/_views/meta";

vi.mock("../session", () => ({ workspace: async () => ({ org: { name: "Agency" } }) }));
vi.mock("../submissions-store", () => ({ fetchLiveWebhookDeliveries: async () => ({ logs: [] }) }));
vi.mock("../org-connections", () => ({ orgConnections: async () => ({ summaries: [], available: false }) }));
vi.mock("@/app/app/actions", () => ({}));
vi.mock("@/app/app/_views/EmptyStateCard", () => ({ SampleLoader: () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({}), usePathname: () => "/app", useSearchParams: () => new URLSearchParams("view=watch") }));
beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

const log = {
  id: "delivery", provider: "discord", eventType: "qa.request_fix.retry.retry", status: "failed",
  timestampLabel: "2026-12-15T17:30:00Z", nextRetryLabel: undefined, httpStatus: 404,
  latencyMs: 137, attempt: 3, summary: "Discord rejected the request with HTTP 404.",
} as const;

it("keeps failed delivery guidance and Retry visible with technical details collapsed", () => {
  const html = render(React.createElement(DeliveryLog, { log, connected: true }));
  expect(html).toMatch(/Discord · Fix requested.*Failed.*update its webhook URL.*Retry.*Details/);
  expect(html).toContain('aria-expanded="false"');
  expect(html).not.toMatch(/HTTP|Attempt|137 ms|UTC|qa\.request_fix|17:30:00Z<|disabled/);
  const disconnected = render(React.createElement(DeliveryLog, { log, connected: false }));
  expect(disconnected).toMatch(/Reconnect Discord.*disabled.*Retry/);
});

it("reveals diagnostics only on expanding Details", () => {
  let clicked = false;
  function Expand() {
    const row = DeliveryLog({ log, connected: true });
    if (!clicked) {
      clicked = true;
      const actions = row.props.children[0].props.children[1];
      actions.props.children[1].props.onClick();
    }
    return row;
  }
  expect(render(React.createElement(Expand))).toMatch(/aria-expanded="true".*HTTP 404.*Attempt 3.*137 ms/);
});

it.each([
  ["slack", "qa.approve", "Slack · Clip approved"],
  ["slack", "payout.approved", "Slack · Batch approved"],
  ["slack", "connection.test", "Slack · Test message"],
  ["airtable", "record.updated", "Airtable · Record updated"],
] as const)("labels %s %s without technical codes", (provider, eventType, expected) => {
  const html = render(React.createElement(DeliveryLog, { log: { ...log, provider, eventType, status: "delivered" }, connected: true }));
  expect(html).toContain(expected);
  expect(html).not.toMatch(/Retry|HTTP|Attempt|137 ms|UTC/);
});

it("keeps navigation, operator messages and the empty log in plain language", async () => {
  expect(viewMeta.connections.title).toBe("Connections");
  const html = render(await ConnectionsView());
  expect(html).toContain("Connections are temporarily unavailable. Try again later.");
  expect(html).toContain("Daily QA");
  expect(html).not.toMatch(/HTTP|watchlist|CSV export/);
  for (const file of ["app/app/_views/WorkspaceNav.tsx", "app/app/_views/ConnectionsView.tsx", "app/app/_views/meta.ts",
    "components/OperatorAction.tsx", "app/api/payouts/approve/route.ts", "app/api/webhooks/simulate/route.ts"]) {
    expect(readFileSync("src/" + file, "utf8")).not.toMatch(/Connections & Rules|migration 007|Daily QA & Radar/);
  }
});

it("exposes scoped connection actions and shows only a masked hint when connected", () => {
  const card = (connected: boolean) => render(React.createElement(ConnectionCard, { available: true,
    summary: { provider: "slack", connected, enabled: connected, updatedAt: null, maskedHint: "•••• test" },
  }));
  expect(card(true)).toMatch(/Connected.*•••• test.*>Test<.*>Update<.*>Disconnect</);
  expect(card(false)).toContain('aria-label="Connect Slack"');
  expect(card(false)).not.toMatch(/•••• test|>Test<|>Disconnect</);
});

it("keeps daily views in order, retains Connections and hides legacy QA tabs", () => {
  const html = render(React.createElement(WorkspaceNav, { counts: { roster: 5, clients: 2 } }));
  expect(html).toMatch(/Daily QA.*Roster.*>5<.*Clients.*>2<.*Payouts.*Posts &amp; Views.*Connections/);
  expect(html).toContain('data-view="watch" aria-current="page"');
  expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  expect(html).not.toMatch(/Client Margin|Spark Expiry Radar|Watchlist/);
  expect(viewMeta.clients.title).toBe("Clients");
  expect(render(React.createElement(WorkspaceNav, { counts: {}, tabs: true }))).toBe("");
  expect(viewMeta[viewKey("watch")]).toMatchObject({ title: "Posts & Views", group: "watch" });
  expect(viewMeta[viewKey("spark")].group).toBe("qa");
});

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import PortalPage from "@/app/portal/page";

const { rpc, admin, owned } = vi.hoisted(() => ({ rpc: vi.fn(), admin: vi.fn(), owned: vi.fn(() => ({ data: [] as string[] })) }));
vi.mock("@/lib/supabase-admin", () => ({ getSupabaseAdmin: admin }));
vi.mock("@/lib/session", () => ({
  session: async () => ({ db: { rpc, from: () => ({ select: () => ({ eq: () => ({ limit: owned }) }) }) }, user: { id: "creator", email: "creator@example.org" } }),
}));
vi.mock("@/components/WorkspaceHeader", () => ({
  default: ({ portalOnly }: { portalOnly: boolean }) => portalOnly ? null : "Workspace",
  money: (amount: number) => String(amount),
  Money: ({ cents }: { cents: number }) => String(cents),
}));
vi.mock("@/app/portal/EarningsRefresh", () => ({ default: () => null }));

beforeAll(() => { vi.stubGlobal("React", React); });
afterAll(() => { vi.unstubAllGlobals(); });

async function renderClip(status: string, note?: string | null) {
  rpc.mockResolvedValueOnce({
    data: [{
      id: "creator", agency: "Sample data", handle: "@example", tax: "verified",
      days: 1, target: 21, entries: [], clips: [{ id: "draft", title: "Draft", status, note }],
    }],
  });
  return renderToStaticMarkup(await PortalPage());
}

it.each(["FIX_REQUESTED", "revision_requested"])("renders plain text for %s", async status => {
  const html = await renderClip(status, "Please remove <script> from the title.");
  expect(html).toContain("Fix requested note");
  expect(html).toContain("Please remove &lt;script&gt; from the title.");
  expect(html).not.toContain("Please remove <script> from the title.");
});

it.each(["approved", "rejected_duplicate", "pending_qa", "APPROVED", "DUPLICATE", "unknown"])(
  "never renders reviewer notes for %s", async status => {
    const html = await renderClip(status, "Internal only");
    expect(html).not.toContain("Fix requested note");
    expect(html).not.toContain("Internal only");
  },
);

it.each([undefined, null, "", "  \n "])("omits missing or empty notes (%s)", async note => {
  expect(await renderClip("FIX_REQUESTED", note)).not.toContain("Fix requested note");
});

it("labels optional HTTPS links and distinguishes held earnings from ready ones", async () => {
  rpc.mockResolvedValueOnce({
    data: [{
      id: "creator", agency: "Sample data", handle: "@example", tax: "pending",
      days: 1, target: 21, clips: [{ id: "draft", title: "Draft", status: "approved" }],
      entries: ["missing_w9", "hold_for_audit", "ready"].map(status => ({
        id: status, type: "base_video", amount: 100, status,
      })),
    }],
  });
  const html = renderToStaticMarkup(await PortalPage());
  expect(html).toContain("Optional link to your live post or analytics clip (https://)");
  expect(html).toContain('placeholder="https://..."');
  expect(html).toContain('cr-pill-held">Held · Tax form needed');
  expect(html).toContain('cr-pill-held">Held · Under review');
  expect(html).toContain('cr-pill-ok">Ready');
});

it("names only the payee form for the confirmed portal creator and agency", async () => {
  const db = {
    from: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
    maybeSingle: async () => ({ data: { org_id: "agency" } }),
    limit: async () => ({ data: [{ id: "creator", tax_form_type: "w8ben" }] }),
  };
  admin.mockReturnValueOnce(db);
  const html = await renderClip("approved");
  expect(html).toContain("W-8BEN verified");
  expect(html).not.toContain("W-9");
  expect(db.eq.mock.calls).toEqual([["id", "creator"], ["handle", "@example"], ["email", "creator@example.org"],
    ["org_id", "agency"], ["primary_handle", "@example"]]);
});

it("scopes the portal brief to the verified creator’s agency and assignment", async () => {
  const db = {
    from: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValueOnce({ data: { org_id: "mine", default_campaign_id: "assigned" } })
      .mockResolvedValueOnce({ data: { client_name: "Field Notes", brief_rules_json: { hook: "Show the cover", rate: "private" } } }),
    limit: async () => ({ data: [] }),
  };
  admin.mockReturnValueOnce(db);
  expect(await renderClip("approved")).toMatch(/Field Notes.*Show the cover.*Submitted drafts/);
  expect(db.eq.mock.calls.slice(-2)).toEqual([["org_id", "mine"], ["id", "assigned"]]);
  expect(db.select).toHaveBeenLastCalledWith("client_name,brief_rules_json");
});

it("shows the switch for either kind of owned record, independent of the creator profile", async () => {
  expect(await renderClip("approved")).not.toContain("Workspace");
  owned.mockReturnValueOnce({ data: ["campaign"] });
  expect(await renderClip("approved")).toContain("Workspace");
  owned.mockReturnValueOnce({ data: [] }).mockReturnValueOnce({ data: ["creator"] });
  expect(await renderClip("approved")).toContain("Workspace");
});

it("shows money without an empty streak for new creators", async () => {
  rpc.mockResolvedValueOnce({ data: [{ id: "creator", days: 0, clips: [], entries: [] }] });
  const html = renderToStaticMarkup(await PortalPage());
  expect(html.match(/class="cr-money /g)).toHaveLength(2);
  expect(html).not.toMatch(/Posting streak|Day 0/);
  expect(await renderClip("approved")).toContain("Posting streak");
});

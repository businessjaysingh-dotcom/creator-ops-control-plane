import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import PortalPage from "@/app/portal/page";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/session", () => ({
  session: async () => ({ db: { rpc }, user: { id: "creator" } }),
}));
vi.mock("@/components/WorkspaceHeader", () => ({
  default: () => null,
  money: (amount: number) => String(amount),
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
  expect(html).toContain('cr-pill-held">Held · W-9 needed');
  expect(html).toContain('cr-pill-held">Held · Under review');
  expect(html).toContain('cr-pill-ok">Ready');
});

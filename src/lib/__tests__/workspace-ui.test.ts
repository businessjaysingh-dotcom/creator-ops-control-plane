import React, { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { Badge, StatusPill } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { KpiCard, KpiStrip } from "@/components/ui/Kpi";
import { Tabs } from "@/components/ui/Radix";
import { InstagramIcon, TikTokIcon, YouTubeIcon } from "@/components/Icons";

beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

it("keeps buttons non-submitting by default and allows explicit form and size overrides", () => {
  expect(render(h(Button))).toMatch(/type="button".*\bcr-btn"/);
  const submit = render(h(Button, { type: "submit", variant: "secondary", className: "text-xs" }));
  expect(submit).toMatch(/type="submit".*cr-btn-secondary.*text-xs/);
  expect(submit).not.toContain("text-sm");
  expect(render(h(Button, { variant: "quiet" }))).not.toContain("cr-btn");
});

it("uses the workspace status palette and exposes amounts as definition values", () => {
  expect(render(h(Badge))).toContain("cr-pill-neutral");
  for (const variant of ["ok", "held", "danger"] as const) {
    expect(render(h(StatusPill, { variant }))).toContain("cr-pill-" + variant);
  }
  const strip = render(h(KpiStrip, null, h(KpiCard, { label: "Clips", value: 0, hint: "This week" })));
  expect(strip).toMatch(/<dl.*<dt.*>Clips<\/dt><dd.*tabular-nums.*>0<\/dd>.*This week/);
});

it("retains Radix selection and tab panel semantics", () => {
  const markup = render(h(Tabs.Root, { defaultValue: "posts" },
    h(Tabs.List, { "aria-label": "Views" }, h(Tabs.Trigger, { value: "posts" }, "Posts")),
    h(Tabs.Content, { value: "posts" }, "Post list")));
  expect(markup).toMatch(/role="tablist".*role="tab".*aria-selected="true".*role="tabpanel"/);
});

it("keeps decorative platform icons out of accessible names", () => {
  for (const Icon of [InstagramIcon, TikTokIcon, YouTubeIcon]) {
    expect(render(h(Icon))).toContain('aria-hidden="true"');
  }
});

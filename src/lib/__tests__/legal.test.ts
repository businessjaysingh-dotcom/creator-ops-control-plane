import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import Privacy from "@/app/privacy/page";
import Terms from "@/app/terms/page";

beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

it.each([[Privacy, 7], [Terms, 10]] as const)("renders a dated, navigable public document", (Page, count) => {
  const html = renderToStaticMarkup(Page());
  expect(html.match(/<section /g)).toHaveLength(count);
  for (let i = 1; i <= count; i++) {
    expect(html).toContain('href="#section-' + i + '"');
    expect(html).toContain('id="section-' + i + '"');
  }
  expect(html.replace(/<[^>]*>/g, "")).toContain("Last updated: December 16, 2026");
  for (const text of ["Jasmeet (Jay) Singh", "Ontario, Canada", "mailto:businessjaysingh@gmail.com"]) expect(html).toContain(text);
  expect(html).not.toMatch(/Draft|TO FILL|warning-soft|\u2014/);
});

it("describes actual processors, agency responsibilities and the request window", () => {
  const html = renderToStaticMarkup(Privacy());
  for (const text of ["Vercel", "Cloudflare R2", "Supabase", "Transactional email", "Slack", "Discord", "Airtable",
    "within 30 days", "weekly pacing targets", "W-9 status", "tax forms", "portal emails", "thumbnails"]) {
    expect(html).toContain(text);
  }
});

it("clarifies payment responsibility, service limits and governing law", () => {
  const html = renderToStaticMarkup(Terms());
  expect(html).toContain("does not send money, hold funds or provide tax or legal advice");
  expect(html).toContain("direct, reasonably foreseeable losses");
  expect(html).toContain("laws of Ontario, Canada");
  expect(html).toContain("does not cancel an agency’s existing obligations");
});

import React from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import Changelog, { metadata } from "@/app/changelog/page";
import sitemap from "@/app/sitemap";
import { metadataBase } from "@/components/landing/metadata";
import { guides } from "../guides";

beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

it("lists the shipped updates from newest to oldest with the supplied commit references", () => {
  const html = render(React.createElement(Changelog));
  const dates = [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map(match => match[1]);
  expect(dates).toEqual(["December 17, 2026", "December 16, 2026", "December 15 to 16, 2026",
    "December 15, 2026", "December 13 to 14, 2026"]);
  expect(html.match(/<h3 /g)).toHaveLength(18);
  expect(html).toContain("3e2191f");
  expect(html).toContain("1b9423a to 42d638b");
  expect(html).toContain("Private video storage, duplicate blocking");
  expect(html).not.toContain("\u2014");
  expect(metadata.alternates?.canonical).toBe("/changelog");
  expect(metadata.openGraph?.title).toBe("Changelog · Cadence Ops");
});

it("preserves the original sitemap and adds every guide and the changelog once", () => {
  const paths = ["/", "/signup", "/privacy", "/terms", "/guides", "/changelog",
    ...guides.map(guide => "/guides/" + guide.slug)];
  expect(sitemap().map(entry => entry.url).sort()).toEqual(paths.map(path => new URL(path, metadataBase).href).sort());
});

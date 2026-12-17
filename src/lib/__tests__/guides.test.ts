import React from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import GuideIndex from "@/app/guides/page";
import GuidePage, { generateMetadata, generateStaticParams } from "@/app/guides/[slug]/page";
import { metadataBase } from "@/components/landing/metadata";
import { guides } from "../guides";

vi.mock("next/navigation", () => ({ notFound: () => { throw Error("404"); } }));
beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

const slugs = [
  "1099-nec-2026-creator-payouts",
  "weekly-ugc-creator-payouts",
  "ugc-creator-ghosting-weekly-pacing",
  "tiktok-spark-code-expiry-usage-rights",
];
const props = (slug: string) => ({ params: Promise.resolve({ slug }) });

it("indexes the four static guides in reading order", () => {
  expect(generateStaticParams()).toEqual(slugs.map(slug => ({ slug })));
  const html = render(React.createElement(GuideIndex));
  expect(html).not.toContain("—");
  for (const guide of guides) {
    expect(html).toContain(`href="/guides/${guide.slug}"`);
    expect(html).toContain(guide.title);
    expect(html).toContain(guide.description);
    expect(html).toContain(guide.category.replaceAll("&", "&amp;"));
  }
});

it.each(slugs)("renders the full article, primary sources and navigation for %s", async slug => {
  const guide = guides.find(g => g.slug === slug)!;
  const url = `/guides/${slug}`;
  const meta = await generateMetadata(props(slug));
  expect(meta.alternates?.canonical).toBe(url);
  expect(meta.openGraph).toMatchObject({ type: "article", title: guide.title, description: guide.description, url });
  const html = render(await GuidePage(props(slug)));
  expect(html).not.toContain("—");
  expect(html.match(/href="\/signup"/g)).toHaveLength(1);
  expect(html).toContain('href="/guides"');
  for (const related of slugs.filter(other => other !== slug)) expect(html).toContain(`href="/guides/${related}"`);
  const json = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)![1]);
  expect(json).toMatchObject({ "@type": "Article", headline: guide.title, url: new URL(url, metadataBase).href,
    description: guide.description, citation: guide.sources.map(s => s.url) });
  expect(guide.sources.length).toBe(slugs.indexOf(slug) < 2 ? 4 : 3);
  for (const source of guide.sources) {
    expect(new URL(source.url).protocol).toBe("https:");
    expect(html).toContain(`href="${source.url.replaceAll("&", "&amp;")}"`);
  }
  guide.sections.forEach((_, i) => {
    expect(html).toContain(`href="#section-${i + 1}"`);
    expect(html).toContain(`id="section-${i + 1}"`);
  });
});

it("rejects unknown slugs in both the page and metadata", async () => {
  await expect(GuidePage(props("unknown"))).rejects.toThrow("404");
  await expect(generateMetadata(props("unknown"))).rejects.toThrow("404");
});

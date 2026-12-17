import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import EditorialPage from "@/components/EditorialPage";
import { metadataBase } from "@/components/landing/metadata";
import { guides, type Block, type Guide, type Paragraph } from "@/lib/guides";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return guides.map(({ slug }) => ({ slug }));
}

async function getGuide({ params }: Props) {
  const { slug } = await params;
  return guides.find(guide => guide.slug === slug) ?? notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug, title, description } = await getGuide(props);
  const url = `/guides/${slug}`;
  return {
    title: { absolute: title }, description, alternates: { canonical: url },
    openGraph: { type: "article", title, description, url, siteName: "Cadence Ops" },
  };
}

function inline(phrases: Paragraph) {
  return phrases.map((phrase, i) => {
    if (typeof phrase === "string") return phrase;
    if ("strong" in phrase) return <strong key={i} className="font-semibold">{phrase.strong}</strong>;
    if ("em" in phrase) return <em key={i}>{phrase.em}</em>;
    return <code key={i} className="text-[0.92em]">{phrase.code}</code>;
  });
}

function Body({ blocks }: { blocks: Block[] }) {
  return blocks.map((block, i) => {
    if (Array.isArray(block)) return <p key={i} className="text-pretty">{inline(block)}</p>;
    const ordered = "steps" in block;
    const List = ordered ? "ol" : "ul";
    return (
      <List key={i} className={`space-y-3 pl-6 marker:text-[var(--focus)] ${ordered ? "list-decimal" : "list-disc"}`}>
        {(ordered ? block.steps : block.bullets).map((item, j) => <li className="pl-1" key={j}>{inline(item)}</li>)}
      </List>
    );
  });
}

const textLink = "inline-flex min-h-11 items-center gap-2 py-1.5 text-sm text-[var(--text-2)] underline-offset-4 pointer-fine:hover:text-white pointer-fine:hover:underline";
const heading = "text-xl font-semibold tracking-tight text-balance";

function Contents({ guide }: { guide: Guide }) {
  const links = (
    <ul>
      {guide.sections.map(({ heading }, i) => (
        <li key={heading}><a className={textLink} href={`#section-${i + 1}`}>{heading}</a></li>
      ))}
      <li><a className={textLink} href="#sources">Sources</a></li>
    </ul>
  );
  return (
    <nav aria-label="Table of contents" className="border-b border-[var(--border)] lg:sticky lg:top-5 lg:max-h-[90dvh] lg:overflow-y-auto lg:border-0 lg:p-1">
      <details className="lg:hidden">
        <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">In this guide</summary>
        {links}
      </details>
      <div className="hidden lg:block">
        <p className="mb-2 text-sm font-semibold">In this guide</p>
        {links}
      </div>
    </nav>
  );
}

export default async function GuidePage(props: Props) {
  const guide = await getGuide(props);
  const url = new URL(`/guides/${guide.slug}`, metadataBase).href;
  const article = {
    "@context": "https://schema.org", "@type": "Article", url, mainEntityOfPage: url,
    headline: guide.title, description: guide.description, articleSection: guide.category,
    author: { "@type": "Organization", name: "Cadence Ops", url: metadataBase.href },
    citation: guide.sources.map(source => source.url),
  };

  return (
    <EditorialPage title={guide.title} backToGuides>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(article).replace(/</g, "\\u003c") }} />
      <div className="grid items-start gap-6 lg:mt-10 lg:grid-cols-[268px_minmax(0,1fr)] lg:gap-16">
        <Contents guide={guide} />
        <article className="max-w-[70ch] min-w-0 space-y-10 text-base leading-[1.7]">
          <div className="space-y-4">
            {guide.disclaimer && <p className="text-sm leading-relaxed text-[var(--text-2)]"><em>{guide.disclaimer}</em></p>}
            <Body blocks={guide.introduction} />
          </div>
          {guide.sections.map((section, i) => (
            <section key={section.heading} id={`section-${i + 1}`} className="scroll-mt-8 space-y-4">
              <h2 className={heading}>{section.heading}</h2>
              <Body blocks={section.body} />
            </section>
          ))}
          <aside className="space-y-4 border-t border-[var(--border)] pt-6">
            <p className="text-pretty text-[var(--text-2)]"><em>{inline(guide.closing)}</em></p>
            <Link className="cr-btn text-sm" href="/signup">Create agency workspace <ArrowRight size={16} aria-hidden /></Link>
          </aside>
          <footer className="space-y-8">
            <section id="sources" className="scroll-mt-8">
              <h2 className={heading}>Sources</h2>
              <ul className="mt-2">{guide.sources.map(source => (
                <li key={source.url}>
                  <a href={source.url} className={textLink}>
                    {source.label} <ArrowUpRight size={16} className="shrink-0 text-[var(--focus)]" aria-hidden />
                  </a>
                </li>
              ))}</ul>
            </section>
            <nav aria-labelledby="related" className="border-t border-[var(--border)] pt-6">
              <h2 id="related" className={heading}>Related guides</h2>
              <ul className="mt-2">{guides.filter(g => g.slug !== guide.slug).map(g => (
                <li key={g.slug}>
                  <Link href={`/guides/${g.slug}`} className={textLink}>
                    {g.title} <ArrowRight size={16} className="shrink-0 text-[var(--focus)]" aria-hidden />
                  </Link>
                </li>
              ))}</ul>
            </nav>
          </footer>
        </article>
      </div>
    </EditorialPage>
  );
}

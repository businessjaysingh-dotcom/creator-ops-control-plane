import Link from "next/link";
import type { ReactNode } from "react";

type Props = {
  title: string;
  sections: readonly (readonly [string, ...ReactNode[]])[];
};

export function ContactEmail() {
  return (
    <a className="underline underline-offset-4 hover:text-[#7B8CFF]" href="mailto:businessjaysingh@gmail.com">
      businessjaysingh@gmail.com
    </a>
  );
}

export default function LegalPage({ title, sections }: Props) {
  return (
    <main className="cr cr-safe-x cr-safe-bottom">
      <div className="mx-auto max-w-[1080px] pt-4 pb-16 sm:px-6 sm:pt-8">
        <Link href="/" className="inline-flex min-h-11 items-center font-semibold hover:underline">Cadence Ops</Link>
        <header className="mt-6 border-b border-[var(--border)] pb-6 sm:mt-10 sm:pb-8">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-3 text-sm text-[var(--text-2)]">Last updated: <time dateTime="2026-12-16">December 16, 2026</time></p>
        </header>
        <div className="mt-6 grid items-start gap-8 lg:mt-10 lg:grid-cols-[268px_minmax(0,1fr)] lg:gap-16">
          <nav aria-label="Table of contents" className="border-b border-[var(--border)] pb-5 lg:sticky lg:top-5 lg:border-0 lg:max-h-[90dvh] lg:overflow-y-auto">
            <ol className="list-decimal pl-6 text-[var(--text-2)] marker:text-[var(--text-muted)]">
              {sections.map(([heading], i) => (
                <li key={heading}>
                  <a href={`#section-${i + 1}`} className="inline-flex min-h-11 items-center px-1 text-sm hover:text-[var(--text)] hover:underline focus-visible:-outline-offset-2">
                    {heading}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <article className="max-w-[70ch] space-y-10 text-base leading-[1.7] [overflow-wrap:anywhere]">
            {sections.map(([heading, ...paragraphs], i) => (
              <section key={heading} id={`section-${i + 1}`} className="scroll-mt-8">
                <h2 className="text-xl font-semibold tracking-tight">{heading}</h2>
                {paragraphs.map((paragraph, index) => <p className="mt-3 text-pretty" key={index}>{paragraph}</p>)}
              </section>
            ))}
          </article>
        </div>
      </div>
    </main>
  );
}

import Link from "next/link";

type Props = {
  title: string;
  sections: readonly (readonly [string, string])[];
};

export default function LegalPage({ title, sections }: Props) {
  return (
    <main className="cr cr-safe-x cr-safe-bottom">
      <div className="mx-auto max-w-[720px] py-8 text-base leading-[1.7] text-[var(--text-2)] sm:py-16">
        <Link href="/" className="inline-flex min-h-11 items-center font-semibold text-[var(--text)] hover:underline">Cadence Ops</Link>
        <div role="note" className="mt-4 rounded-xl bg-[var(--warning-soft)] p-4 text-[var(--warning)]">
          Draft. This page is not final and is not legal advice.
        </div>
        <h1 className="mt-8 text-4xl font-semibold tracking-tight text-[var(--text)]">{title}</h1>
        <div className="mt-3 font-mono text-sm">Last updated: [JAY TO FILL: date]</div>
        <nav aria-label="Table of contents" className="my-8 border-y border-[var(--border)] py-4">
          <ol className="list-decimal pl-6">
            {sections.map(([heading], i) => (
              <li key={heading}>
                <a href={`#section-${i + 1}`} className="inline-flex min-h-11 items-center hover:text-[var(--text)] hover:underline">
                  {heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        {sections.map(([heading, prompt], i) => (
          <section key={heading} id={`section-${i + 1}`} className="mt-8 scroll-mt-8">
            <h2 className="text-xl font-semibold text-[var(--text)]">{heading}</h2>
            <p className="mt-3 rounded-xl bg-[var(--warning-soft)] p-4 text-[var(--warning)]">
              [JAY TO FILL: {prompt}]
            </p>
          </section>
        ))}
      </div>
    </main>
  );
}

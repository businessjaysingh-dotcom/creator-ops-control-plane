import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

export default function EditorialPage({ title, description, backToGuides, children }: {
  title: string; description?: string; backToGuides?: boolean; children: ReactNode;
}) {
  return (
    <div className="cr cr-safe-x cr-safe-bottom">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:z-10 focus:bg-[var(--surface)] focus:p-4">
        Skip to content
      </a>
      <div className="mx-auto max-w-[1080px] pt-4 pb-16 sm:px-6 sm:pt-8">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" translate="no" className="inline-flex min-h-11 items-center font-semibold pointer-fine:hover:underline">
            Cadence Ops
          </Link>
          {backToGuides && (
            <Link href="/guides" className="inline-flex min-h-11 items-center gap-2 text-sm text-[var(--text-2)] pointer-fine:hover:text-white">
              <ArrowLeft aria-hidden size={16} /> Back to Guides
            </Link>
          )}
        </header>
        <main id="main" className="mt-6 [overflow-wrap:anywhere] sm:mt-10">
          <header className="border-b border-[var(--border)] pb-6 sm:pb-8">
            <h1 className="max-w-[40ch] text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{title}</h1>
            {description && <p className="mt-3 max-w-[70ch] leading-relaxed text-pretty text-[var(--text-2)]">{description}</p>}
          </header>
          {children}
        </main>
      </div>
    </div>
  );
}

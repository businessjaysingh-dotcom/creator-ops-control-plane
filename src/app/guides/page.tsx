import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import EditorialPage from "@/components/EditorialPage";
import { guides } from "@/lib/guides";

const title = "Guides for UGC agencies";
const description = "Plan weekly creator payouts, check tax forms, track clip targets and renew TikTok Spark codes.";

export const metadata: Metadata = {
  title, description, alternates: { canonical: "/guides" },
  openGraph: { title, description, type: "website", url: "/guides", siteName: "Cadence Ops" },
};

export default function GuideIndex() {
  return (
    <EditorialPage title={title} description={description}>
      <ul>
        {guides.map(guide => (
          <li key={guide.slug} className="border-b border-[var(--border)]">
            <Link href={`/guides/${guide.slug}`} aria-labelledby={guide.slug}
              className="group grid grid-cols-[1fr_auto] items-start gap-3 py-6 sm:py-8 lg:grid-cols-[232px_1fr_auto] lg:gap-8">
              <span className="w-fit rounded-full bg-[var(--surface)] px-3 py-1 text-[13px] font-medium text-[var(--focus)]">
                {guide.category}
              </span>
              <div className="col-span-2 min-w-0 lg:col-span-1">
                <h2 id={guide.slug} className="text-xl font-semibold tracking-tight text-balance underline-offset-4 pointer-fine:group-hover:underline">
                  {guide.title}
                </h2>
                <p className="mt-2 max-w-[70ch] leading-relaxed text-pretty text-[var(--text-2)]">{guide.description}</p>
              </div>
              <ArrowRight size={20} aria-hidden className="col-start-2 row-start-1 mt-1 text-[var(--focus)] motion-safe:transition-transform pointer-fine:motion-safe:group-hover:translate-x-1 lg:col-start-3" />
            </Link>
          </li>
        ))}
      </ul>
    </EditorialPage>
  );
}

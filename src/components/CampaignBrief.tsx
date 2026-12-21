import { ChevronDown, FileText } from "lucide-react";
import { briefFields, type PublicBrief } from "@/lib/brief";

export default function CampaignBrief({ name, brief }: PublicBrief) {
  return (
    <details className="group border-y border-[var(--border)] text-sm [overflow-wrap:anywhere]">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 py-2 text-[var(--text-2)] pointer-fine:hover:text-[var(--brief-hover,var(--color-white))] [&::-webkit-details-marker]:hidden">
        <FileText size={16} className="shrink-0" aria-hidden />
        <span className="flex flex-1 flex-wrap items-baseline gap-x-3">
          <strong className="font-semibold text-[var(--text)]">Campaign brief</strong>
          <span translate="no">{name}</span>
        </span>
        <ChevronDown size={16} className="shrink-0 group-open:rotate-180" aria-hidden />
      </summary>
      <dl className="grid gap-3 pb-5 pt-2">
        {briefFields.map(([key, label]) => brief[key] && (
          <div key={key} className="grid gap-1 sm:grid-cols-[8rem_minmax(0,1fr)]">
            <dt className="font-medium text-[var(--text-2)]">{label}</dt>
            <dd className="max-w-[65ch] whitespace-pre-wrap leading-relaxed">{brief[key]}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

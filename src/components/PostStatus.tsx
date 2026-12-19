import { ExternalLink } from "lucide-react";

export default function PostStatus({ href, title, count = 1 }: {
  href: string | null; title: string; count?: number;
}) {
  if (!href) return <span className="text-xs text-[var(--text-muted)]">Not posted yet</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer"
      aria-label={`Posted by ${title} · latest live post (opens in a new tab)`}
      className="inline-flex min-h-11 items-center rounded-lg pointer-fine:hover:underline">
      <span className="cr-pill-ok inline-flex items-center gap-1">
        {count > 1 ? count + " posted" : "Posted"} <ExternalLink size={13} aria-hidden />
      </span>
    </a>
  );
}

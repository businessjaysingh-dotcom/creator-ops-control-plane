"use client";

import { Film, Link2 } from "lucide-react";
import { useState } from "react";
import type { ReviewClip } from "@/lib/qa-queue";

export function ClipThumbnail({ clip }: { clip: Pick<ReviewClip, "poster" | "external" | "durationLabel"> }) {
  const [failed, setFailed] = useState(false);
  const Icon = clip.external ? Link2 : Film;
  return (
    <span className="qa-thumbnail">
      {clip.poster && !failed ? (
        <img src={clip.poster} width={40} height={72} alt="" loading="lazy" decoding="async"
          className="object-cover" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        <>
          <Icon aria-hidden size={16} />
          {clip.durationLabel && <span className="tabular-nums">{clip.durationLabel}</span>}
        </>
      )}
    </span>
  );
}

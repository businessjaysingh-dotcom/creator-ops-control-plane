"use client";

import { useEffect, useState } from "react";

export default function LocalTime({ iso }: { iso: string }) {
  const [formatter, setFormatter] = useState<Intl.DateTimeFormat>();
  useEffect(() => {
    setFormatter(new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }));
  }, []);
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return <span>Time unavailable</span>;
  return <time dateTime={iso} className="tabular-nums">{formatter?.format(time)}</time>;
}

"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);

  return (
    <main className="cr cr-safe-x grid place-items-center py-12">
      <div className="max-w-[480px] text-center">
        <h1 className="text-3xl font-semibold tracking-tight">Something went wrong</h1>
        <p className="mt-3 text-[var(--text-2)]">
          Your data is safe. Try again, and if it keeps happening, email us with the time it happened.
        </p>
        {error.digest && <p className="mt-4 break-all font-mono text-xs text-[var(--text-muted)]">Reference: {error.digest}</p>}
        <div className="mt-8 flex flex-wrap justify-center gap-3 text-sm">
          <button className="cr-btn" onClick={reset}>Try again</button>
          <a className="cr-btn-secondary" href="/">Go to the homepage</a>
        </div>
      </div>
    </main>
  );
}

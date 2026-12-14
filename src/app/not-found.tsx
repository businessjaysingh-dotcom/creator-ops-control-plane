import Link from "next/link";

export const metadata = { robots: { index: false } };

export default function NotFound() {
  return (
    <main className="cr cr-safe-x grid place-items-center py-12">
      <div className="w-full max-w-[480px] text-center">
        <p className="font-mono text-sm text-[var(--text-muted)]">404</p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">This page doesn&apos;t exist</h1>
        <p className="mt-3 text-[var(--text-2)]">The link may be old or mistyped.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3 text-sm">
          <Link className="cr-btn" href="/">Go to the homepage</Link>
          <Link className="cr-btn-secondary" href="/submit">Submit a clip</Link>
        </div>
      </div>
    </main>
  );
}

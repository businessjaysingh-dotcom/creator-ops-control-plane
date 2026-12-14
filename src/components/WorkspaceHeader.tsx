import { signOut } from "@/app/app/actions";
import Link from "next/link";

export function money(cents: number) {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}

export default function WorkspaceHeader({ name }: { name: string }) {
  return (
    <header className="bg-[color-mix(in_srgb,var(--bg)_88%,transparent)] sticky top-0 z-30 border-b border-[var(--border)] pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="cr-safe-x mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 py-2 text-sm">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 font-semibold tracking-tight" translate="no">
          <span className="grid size-8 place-items-center rounded-lg bg-[var(--btn-bg)] font-mono text-xs font-bold text-[var(--btn-text)]">
            CO
          </span>
          Cadence Ops
        </Link>
        {name && <span className="mr-auto hidden max-w-[32ch] truncate text-[var(--text-2)] md:block">{name}</span>}
        <nav className="order-last flex w-full gap-5 text-[var(--text-2)] sm:order-none sm:w-auto" aria-label="Account">
          <Link href="/app" className="inline-flex min-h-11 items-center hover:text-[var(--text)]">Workspace</Link>
          <Link href="/portal" className="inline-flex min-h-11 items-center hover:text-[var(--text)]">Creator portal</Link>
        </nav>
        <form action={signOut}>
          <button type="submit" className="cr-btn-secondary px-3 text-xs lg:pointer-fine:min-h-9">
            Sign out
          </button>
        </form>
      </div>
    </header>
  );
}

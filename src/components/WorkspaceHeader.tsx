import { signOut } from "@/app/app/actions";
import Link from "next/link";
import Image from "next/image";

export function money(cents: number) {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}

export function Money({ cents }: { cents: number }) {
  const amount = money(cents);
  return amount.endsWith(".00") ? <>{amount.slice(0, -3)}<span className="cents">.00</span></> : amount;
}

export default function WorkspaceHeader({ name, portalOnly, mobileOnly, themeToggle }: {
  name: string; portalOnly?: boolean; mobileOnly?: boolean; themeToggle?: React.ReactNode;
}) {
  return (
    <header className={`bg-[var(--bg)] sticky top-0 z-30 border-b border-[var(--border)] pt-[env(safe-area-inset-top)] ${mobileOnly ? "lg:hidden" : ""}`}>
      <div className="cr-safe-x mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 py-2 text-sm">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 font-semibold tracking-tight" translate="no">
          <Image src="/cadence.svg" alt="" width={24} height={24} />
          Cadence Ops
        </Link>
        {name && <span className="mr-auto hidden max-w-[32ch] truncate text-[var(--text-2)] md:block">{name}</span>}
        <nav className="order-last flex w-full gap-5 text-[var(--text-2)] sm:order-none sm:w-auto" aria-label="Account">
          {!portalOnly && <Link href="/app" className="inline-flex min-h-11 items-center pointer-fine:hover:text-[var(--text)]">Workspace</Link>}
          <Link href="/portal" className="inline-flex min-h-11 items-center pointer-fine:hover:text-[var(--text)]">Creator portal</Link>
        </nav>
        {mobileOnly && themeToggle}
        <form action={signOut}>
          <button type="submit" className="cr-btn-secondary min-h-11 px-3 text-xs">
            Sign out
          </button>
        </form>
      </div>
    </header>
  );
}

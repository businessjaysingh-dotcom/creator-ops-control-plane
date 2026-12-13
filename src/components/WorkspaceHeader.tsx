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
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1040px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <Link href="/" className="inline-flex items-center gap-2" translate="no">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1D4ED8] font-mono text-[11px] font-bold tracking-tight text-white">
              CO
            </span>
            <span className="text-[14px] font-bold tracking-[-0.02em] text-[#0F172A]">
              Cadence Ops
            </span>
          </Link>
          {name && (
            <span className="border-l border-[#E2E8F0] pl-2.5 text-[12px] font-medium text-[#475569]">
              {name}
            </span>
          )}
        </div>

        <div className="flex items-center gap-4 text-[13px] font-medium">
          <Link href="/app" className="text-[#475569] hover:text-[#0F172A]">
            Workspace
          </Link>
          <Link href="/portal" className="text-[#475569] hover:text-[#0F172A]">
            Creator portal
          </Link>
          <form action={signOut}>
            <button
              type="submit"
              className="press-btn rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#0F172A] hover:border-[#0F172A]"
            >
              Sign out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}

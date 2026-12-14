"use client";

import Link from "next/link";
import { useRef } from "react";
import { ChevronDown } from "lucide-react";

export default function LandingMenu() {
  const menu = useRef<HTMLDetailsElement>(null);
  return (
    <details ref={menu} className="relative lg:hidden"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden">
        Menu <ChevronDown size={18} aria-hidden />
      </summary>
      <nav aria-label="Mobile navigation" className="absolute right-0 top-full grid w-56 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-2 [&_a]:rounded-[var(--radius-control)] [&_a]:p-3 [&_a:hover]:bg-[var(--surface-2)]"
        onClick={() => { if (menu.current) menu.current.open = false; }}>
        <Link href="/signup">Create workspace</Link>
        <a href="#chapters">How it works</a>
        <a href="#stack">Integrations</a>
        <Link href="/submit">Submit clip</Link>
        <Link href="/portal">Creator portal</Link>
      </nav>
    </details>
  );
}

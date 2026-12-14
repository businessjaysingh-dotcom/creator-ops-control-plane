"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Menu } from "lucide-react";

export function LandingHeader({ className, children }: { className: string; children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return <header className={className} data-scrolled={scrolled}>{children}</header>;
}

export default function LandingMenu({ children }: { children: ReactNode }) {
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
      <summary className="flex size-11 cursor-pointer list-none items-center justify-center rounded-[var(--radius-control)] hover:bg-[var(--surface-2)] [&::-webkit-details-marker]:hidden">
        <Menu size={22} aria-hidden /><span className="sr-only">Menu</span>
      </summary>
      <nav aria-label="Mobile navigation" className="absolute right-0 top-full mt-3 grid w-56 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-2 [&_a]:rounded-[var(--radius-control)] [&_a]:p-3 [&_a:hover]:bg-[var(--surface-2)]"
        onClick={() => { if (menu.current) menu.current.open = false; }}>
        {children}
        <div className="grid sm:hidden"><Link href="/login">Sign in</Link></div>
        <Link href="/signup">Create workspace</Link>
        <Link href="/submit">Submit a clip</Link>
        <Link href="/portal">Creator portal</Link>
      </nav>
    </details>
  );
}

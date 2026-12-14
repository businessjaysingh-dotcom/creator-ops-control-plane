"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { buttonStyle } from "./Ui";
import s from "@/app/landing.module.css";

export default function LandingMenu({ children }: { children: ReactNode }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const wide = matchMedia("(min-width: 1024px)");
    const close = () => { if (wide.matches) sheet.current?.close(); };
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  return (
    <div className="lg:hidden">
      <button ref={trigger} className={s.menuButton} aria-label="Menu" aria-haspopup="dialog"
        onClick={() => sheet.current?.showModal()}>
        <Menu size={22} aria-hidden />
      </button>
      <dialog ref={sheet} className={s.sheet} aria-label="Navigation"
        onClose={() => trigger.current?.focus({ preventScroll: true })}>
        <button className={s.menuButton} aria-label="Close menu" onClick={() => sheet.current?.close()}>
          <X size={22} aria-hidden />
        </button>
        <nav aria-label="Mobile navigation" onClick={event => {
          if ((event.target as Element).closest("a")) sheet.current?.close();
        }}>
          {children}
          <Link href="/submit">Submit a clip</Link>
          <Link href="/portal">Creator portal</Link>
          <Link href="/signup" className={buttonStyle()}>Create workspace</Link>
        </nav>
      </dialog>
    </div>
  );
}

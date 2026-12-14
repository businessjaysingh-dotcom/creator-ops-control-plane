"use client";

import { useEffect, useRef, type ReactNode } from "react";
import s from "@/app/landing.module.css";

export default function LandingNav({ children }: { children: ReactNode }) {
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    const bar = header.current!;
    const links = Array.from(bar.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Main"] a'));
    const sections = links.map(link => document.querySelector(link.hash));
    const updateBorder = () => {
      bar.dataset.scrolled = String(window.scrollY > 8);
    };
    // A thin strip below the sticky header also catches direct anchor jumps.
    let observer: IntersectionObserver;
    function observeSections() {
      observer?.disconnect();
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          const link = links[sections.indexOf(entry.target)];
          if (entry.isIntersecting) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        }
      }, { rootMargin: `-96px 0px -${Math.max(0, window.innerHeight - 97)}px 0px` });
      sections.forEach(section => { if (section) observer.observe(section); });
    }
    updateBorder();
    observeSections();
    window.addEventListener("resize", observeSections);
    window.addEventListener("scroll", updateBorder, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", observeSections);
      window.removeEventListener("scroll", updateBorder);
    };
  }, []);

  return <header ref={header} className={s.header}>{children}</header>;
}

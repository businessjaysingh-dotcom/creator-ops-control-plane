"use client";

import { Moon, Sun } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";

function apply(root: HTMLElement, theme: "dark" | "light") {
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

export default function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const button = useRef<HTMLButtonElement>(null);
  const [light, setLight] = useState(false);

  useLayoutEffect(() => {
    const root = button.current?.closest<HTMLElement>(".cr[data-theme]");
    if (!root) return;

    // Client-side entry into /app skips the initial HTML parser script.
    try {
      apply(root, localStorage.getItem("cadence-theme") === "light" ? "light" : "dark");
    } catch { /* Storage is optional. */ }

    // Keep both accessible names current when resizing across the breakpoint.
    const sync = () => setLight(root.dataset.theme === "light");
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  const label = light ? "Switch to dark theme" : "Switch to light theme";
  return (
    <Button ref={button} variant="quiet" aria-label={label} title={label}
      className={compact ? "theme-toggle size-11 p-0" : "theme-toggle w-full justify-start text-[13px] font-normal"}
      onClick={event => {
        const root = event.currentTarget.closest<HTMLElement>(".cr[data-theme]");
        if (!root) return;
        const next = root.dataset.theme === "light" ? "dark" : "light";
        apply(root, next);
        try { localStorage.setItem("cadence-theme", next); } catch { /* Keep the in-page choice. */ }
      }}>
      <Sun className="theme-to-light" size={16} aria-hidden />
      <Moon className="theme-to-dark" size={16} aria-hidden />
      {!compact && <>
        <span className="theme-to-light">Light theme</span>
        <span className="theme-to-dark">Dark theme</span>
      </>}
    </Button>
  );
}

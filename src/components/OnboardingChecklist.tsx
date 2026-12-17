"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckIcon, ChevronDownIcon } from "@/components/Icons";
import CopyIntakeLinkBar from "@/components/CopyIntakeLinkBar";

interface OnboardingChecklistProps {
  orgId: string;
  hasCampaign: boolean;
  hasCreator: boolean;
  hasSubmission: boolean;
  hasConnection: boolean;
  intakePath: string;
}

export default function OnboardingChecklist({
  orgId,
  hasCampaign,
  hasCreator,
  hasSubmission,
  hasConnection,
  intakePath,
}: OnboardingChecklistProps) {
  const storageKey = `cadence_onboarding_dismissed_${orgId}`;
  const [dismissed, setDismissed] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const steps = [
    {
      num: 1,
      title: "Add a client campaign",
      detail: "Set retainer and per-clip payout rates for your first client.",
      done: hasCampaign,
      href: "/app?view=roster#campaigns",
      cta: hasCampaign ? "Manage campaigns" : "Add campaign",
    },
    {
      num: 2,
      title: "Add a creator",
      detail: "Save their handle, portal email, and tax form status.",
      done: hasCreator,
      href: "/app?view=roster#creators",
      cta: hasCreator ? "Manage roster" : "Add creator",
    },
    {
      num: 3,
      title: "Share submit link or test a clip",
      detail: "Send creators your intake URL or drop a test clip yourself.",
      done: hasSubmission,
      href: intakePath.startsWith("/submit") ? intakePath : "/app?view=roster",
      cta: hasSubmission ? "Submit another" : "Open intake form",
      isCopyStep: true,
    },
    {
      num: 4,
      title: "Connect a service",
      detail: "Set up Slack, Discord or Airtable and test the connection.",
      done: hasConnection,
      href: "/app?view=connections",
      cta: hasConnection ? "View delivery log" : "Check connections",
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const allDone = completedCount === steps.length;
  const [collapsed, setCollapsed] = useState(allDone);
  const nextStepIndex = steps.findIndex((s) => !s.done);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(storageKey) === "1") {
        setDismissed(true);
      }
    } catch {
      // ignore storage errors
    }
    setHydrated(true);
  }, [storageKey]);

  function handleDismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(storageKey, "1");
    } catch {
      // ignore storage errors
    }
  }

  // Hide cleanly if explicitly dismissed after completion
  if (hydrated && dismissed && allDone) return null;
  if (dismissed) return null;

  if (allDone && collapsed) {
    return (
      <section aria-label="Agency setup checklist"
        className="cr-card mb-3 flex items-center justify-between gap-2 px-3 py-1 text-xs sm:mb-4 sm:px-4 sm:text-sm">
        <h2 className="font-medium">Workspace setup complete <span className="text-[var(--text-2)]">· 4 of 4 done</span></h2>
        <div className="flex shrink-0 items-center gap-3">
          <button type="button" aria-expanded={false} onClick={() => setCollapsed(false)}>Show steps</button>
          <button type="button" className="min-w-11 text-[var(--text-2)]" onClick={handleDismiss}>Dismiss</button>
        </div>
      </section>
    );
  }

  const progressPct = Math.round((completedCount / steps.length) * 100);

  return (
    <section
      aria-label="Agency setup checklist"
      className="cr-card mb-6 overflow-hidden bg-[var(--surface)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface-2)] px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[14px] font-semibold text-[var(--text)]">
                {allDone ? "Workspace setup complete" : "Get your agency live in 4 steps"}
              </h2>
              <span
                className="rounded-full bg-[var(--surface)] px-2 py-1 font-mono text-xs text-[var(--text-2)]"
              >
                {completedCount} of {steps.length} done
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-48 max-w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
              <div
                className="h-full rounded-full bg-[var(--text)]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 text-[12px]">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="inline-flex min-h-11 items-center gap-1 font-medium text-[var(--text-2)] pointer-fine:hover:text-[var(--text)]"
          >
            <span>{collapsed ? "Show steps" : "Collapse"}</span>
            <ChevronDownIcon rotated={!collapsed} className="h-3.5 w-3.5" />
          </button>

          {allDone && (
            <button
              type="button"
              onClick={handleDismiss}
              className="cr-btn-secondary text-xs text-[var(--text)] pointer-fine:hover:border-[var(--border)]"
            >
              Dismiss
            </button>
          )}
        </div>
      </div>

      {!collapsed && (
        <div className="grid grid-cols-1 divide-y divide-[var(--border)] md:grid-cols-2 md:divide-y-0 xl:grid-cols-4 xl:divide-x">
          {steps.map((step, idx) => {
            const isNext = idx === nextStepIndex;
            return (
              <div
                key={step.num}
                className={`flex min-w-0 flex-col justify-between p-4 ${
                  isNext ? "bg-[var(--bg)]" : "bg-[var(--surface)]"
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                        step.done || isNext
                          ? "bg-[var(--btn-bg)] text-[var(--btn-text)]"
                          : "border border-[var(--border-control)] bg-[var(--surface-2)] text-[var(--text-2)]"
                      }`}
                    >
                      {step.done ? <CheckIcon className="h-3 w-3" /> : step.num}
                    </span>
                    <span
                      className={`text-[13px] font-semibold ${
                        step.done ? "text-[var(--text-2)] line-through" : "text-[var(--text)]"
                      }`}
                    >
                      {step.title}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[12px] leading-[1.45] text-[var(--text-2)]">
                    {step.detail}
                  </p>
                </div>

                <div className="mt-3.5">
                  {step.isCopyStep && intakePath.startsWith("/submit") ? (
                    <CopyIntakeLinkBar intakePath={intakePath} compact />
                  ) : (
                    <Link
                      href={step.href}
                      className={`inline-flex min-h-11 items-center gap-1 text-[12px] font-semibold ${
                        step.done
                          ? "text-[var(--text-2)] pointer-fine:hover:text-[var(--text)]"
                          : "text-[var(--text)] pointer-fine:hover:underline"
                      }`}
                    >
                      <span>{step.cta} →</span>
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

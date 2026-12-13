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
  const [collapsed, setCollapsed] = useState(false);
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
      detail: "Save their handle, portal email, and W-9 status.",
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
      title: "Check Discord & Airtable",
      detail: "Send a test event so approvals post and log automatically.",
      done: hasConnection,
      href: "/app?view=connections",
      cta: hasConnection ? "View delivery log" : "Check connections",
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const allDone = completedCount === steps.length;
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

  const progressPct = Math.round((completedCount / steps.length) * 100);

  return (
    <section
      aria-label="Agency setup checklist"
      className="editorial-panel mb-6 overflow-hidden bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[14px] font-semibold text-[#0F172A]">
                {allDone ? "Workspace setup complete" : "Get your agency live in 4 steps"}
              </h2>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                  allDone
                    ? "bg-[#F0FDF4] text-[#15803D]"
                    : "bg-[#EFF6FF] text-[#1D4ED8]"
                }`}
              >
                {completedCount} of {steps.length} done
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-48 overflow-hidden rounded-full bg-[#E2E8F0]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  allDone ? "bg-[#15803D]" : "bg-[#1D4ED8]"
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 text-[12px]">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="inline-flex items-center gap-1 font-medium text-[#475569] hover:text-[#0F172A]"
          >
            <span>{collapsed ? "Show steps" : "Collapse"}</span>
            <ChevronDownIcon rotated={!collapsed} className="h-3.5 w-3.5" />
          </button>

          {allDone && (
            <button
              type="button"
              onClick={handleDismiss}
              className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 font-semibold text-[#0F172A] hover:border-[#0F172A]"
            >
              Dismiss
            </button>
          )}
        </div>
      </div>

      {!collapsed && (
        <div className="grid grid-cols-1 divide-y divide-[#E2E8F0] md:grid-cols-2 md:divide-y-0 xl:grid-cols-4 xl:divide-x">
          {steps.map((step, idx) => {
            const isNext = idx === nextStepIndex;
            return (
              <div
                key={step.num}
                className={`flex flex-col justify-between p-4 ${
                  isNext ? "bg-[#EFF6FF]/45" : "bg-white"
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                        step.done
                          ? "bg-[#15803D] text-white"
                          : isNext
                          ? "bg-[#1D4ED8] text-white"
                          : "border border-[#CBD5E1] bg-[#F8FAFC] text-[#475569]"
                      }`}
                    >
                      {step.done ? <CheckIcon className="h-3 w-3" /> : step.num}
                    </span>
                    <span
                      className={`text-[13px] font-semibold ${
                        step.done ? "text-[#475569] line-through" : "text-[#0F172A]"
                      }`}
                    >
                      {step.title}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[12px] leading-[1.45] text-[#475569]">
                    {step.detail}
                  </p>
                </div>

                <div className="mt-3.5">
                  {step.isCopyStep && intakePath.startsWith("/submit") ? (
                    <CopyIntakeLinkBar intakePath={intakePath} compact />
                  ) : (
                    <Link
                      href={step.href}
                      className={`inline-flex items-center gap-1 text-[12px] font-semibold ${
                        step.done
                          ? "text-[#475569] hover:text-[#0F172A]"
                          : "text-[#1D4ED8] hover:underline"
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

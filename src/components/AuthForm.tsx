"use client";

import { useState } from "react";
import Link from "next/link";
import { browserClient } from "@/lib/browser";
import { AlertIcon, ArrowRightIcon, CheckIcon, LockIcon } from "@/components/Icons";

export default function AuthForm({ signup = false }: { signup?: boolean }) {
  const [notice, setNotice] = useState<{
    tone: "error" | "success";
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const heading = signup ? "Create your agency account" : "Sign in to Cadence Ops";
  const subtitle = signup
    ? "Set up an isolated workspace for draft QA, Friday payouts, and webhook logs."
    : "Enter your work email and password to open your agency queue.";
  const submitLabel = signup ? "Create account" : "Sign in";

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F8FAFC] px-4 py-10 text-[#0F172A]">
      <div className="mx-auto w-full max-w-[420px]">
        <div className="mb-8 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2.5" translate="no">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1D4ED8] font-mono text-[12px] font-bold tracking-tight text-white">
              CO
            </span>
            <span className="text-[15px] font-bold tracking-[-0.02em] text-[#0F172A]">
              Cadence Ops
            </span>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-[#475569]">
            <LockIcon className="h-3 w-3 text-[#15803D]" />
            <span>Workspace Auth</span>
          </span>
        </div>

        <main className="editorial-card bg-white p-6 sm:p-8">
          <h1 className="text-[24px] font-bold tracking-[-0.03em] text-[#0F172A]">
            {heading}
          </h1>
          <p className="mt-1.5 text-[14px] leading-[1.55] text-[#475569]">
            {subtitle}
          </p>

          <form
            className="mt-6 space-y-4"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const credentials = {
                email: String(form.get("email")).trim(),
                password: String(form.get("password")),
              };
              setBusy(true);
              setNotice(null);
              try {
                const { auth } = browserClient();
                const { data, error } = signup
                  ? await auth.signUp({
                      ...credentials,
                      options: {
                        emailRedirectTo: location.origin + "/auth/callback",
                      },
                    })
                  : await auth.signInWithPassword(credentials);
                if (error) {
                  setNotice({ tone: "error", text: error.message });
                } else if (!data.session) {
                  setNotice({
                    tone: "success",
                    text: "Check your email to confirm your account, then sign in.",
                  });
                } else {
                  location.assign("/app");
                }
              } catch {
                setNotice({
                  tone: "error",
                  text: "Sign-in is unavailable right now. Check your connection or verify your Supabase auth settings.",
                });
              } finally {
                setBusy(false);
              }
            }}
          >
            <label className="block">
              <span className="block text-[13px] font-semibold text-[#0F172A]">
                Work email
              </span>
              <input
                required
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8]"
                type="email"
                name="email"
                placeholder="ops@youragency.com"
                autoComplete="email"
              />
            </label>

            <label className="block">
              <span className="block text-[13px] font-semibold text-[#0F172A]">
                Password
              </span>
              <input
                required
                minLength={signup ? 8 : undefined}
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8]"
                type="password"
                name="password"
                placeholder={signup ? "Minimum 8 characters" : "Enter your password"}
                autoComplete={signup ? "new-password" : "current-password"}
              />
              {signup && (
                <span className="mt-1.5 block text-[12px] text-[#475569]">
                  A dedicated organization workspace is created automatically on signup.
                </span>
              )}
            </label>

            {notice && (
              <div
                role={notice.tone === "error" ? "alert" : "status"}
                className={`flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-[13px] leading-[1.45] ${
                  notice.tone === "error"
                    ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                    : "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
                }`}
              >
                {notice.tone === "error" ? (
                  <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{notice.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="press-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-[14px] font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
            >
              <span>{busy ? "Please wait…" : submitLabel}</span>
              {!busy && <ArrowRightIcon className="h-4 w-4" />}
            </button>
          </form>

          <div className="mt-6 border-t border-[#E2E8F0] pt-5 text-center text-[13px] text-[#475569]">
            {signup ? "Already have an account?" : "New to Cadence Ops?"}{" "}
            <Link
              className="font-semibold text-[#1D4ED8] hover:underline"
              href={signup ? "/login" : "/signup"}
            >
              {signup ? "Sign in" : "Create an account"}
            </Link>
          </div>
        </main>

        <div className="mt-5 flex items-center justify-between px-1 text-[12px] text-[#475569]">
          <Link href="/" className="hover:text-[#0F172A] hover:underline">
            Back to overview
          </Link>
          <Link href="/submit" className="hover:text-[#0F172A] hover:underline">
            Creator intake form
          </Link>
        </div>
      </div>

      <footer className="mt-10 text-center text-[12px] text-[#475569]">
        Row-level security isolates every agency organization by authenticated owner.
      </footer>
    </div>
  );
}

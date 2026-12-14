"use client";

import { useState } from "react";
import Link from "next/link";
import { browserClient } from "@/lib/browser";
import { AlertIcon, ArrowRightIcon, CheckIcon } from "@/components/Icons";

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
    <main className="cr cr-safe-x cr-safe-bottom pt-8 sm:pt-16">
      <div className="mx-auto max-w-[400px]">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 font-semibold tracking-tight" translate="no">
          <span className="grid size-8 place-items-center rounded-lg bg-[var(--btn-bg)] font-mono text-xs font-bold text-[var(--btn-text)]">
            CO
          </span>
          Cadence Ops
        </Link>

        <div className="cr-card mt-6 p-6 min-[400px]:p-8">
          <h1 className="text-2xl font-semibold tracking-tight">
            {heading}
          </h1>
          <p className="mt-1.5 text-[14px] leading-[1.55] text-[var(--text-2)]">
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
              <span className="block text-sm font-medium text-[var(--text-2)]">
                Work email
              </span>
              <input
                required
                className="cr-input mt-1.5 w-full"
                type="email"
                name="email"
                placeholder="ops@youragency.com"
                autoComplete="email"
              />
            </label>

            <label className="block">
              <span className="block text-sm font-medium text-[var(--text-2)]">
                Password
              </span>
              <input
                required
                minLength={signup ? 8 : undefined}
                className="cr-input mt-1.5 w-full"
                type="password"
                name="password"
                placeholder={signup ? "Minimum 8 characters" : "Enter your password"}
                autoComplete={signup ? "new-password" : "current-password"}
              />
              {signup && (
                <span className="mt-1.5 block text-[12px] text-[var(--text-2)]">
                  A dedicated organization workspace is created automatically on signup.
                </span>
              )}
            </label>

            {notice && (
              <div
                role={notice.tone === "error" ? "alert" : "status"}
                className={`flex items-start gap-2 rounded-lg px-3.5 py-2.5 text-[13px] leading-[1.45] ${
                  notice.tone === "error"
                    ? "cr-pill-danger"
                    : "cr-pill-ok"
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
              className="cr-btn w-full text-sm"
            >
              <span>{busy ? "Please wait…" : submitLabel}</span>
              {!busy && <ArrowRightIcon className="h-4 w-4" />}
            </button>
            {signup && (
              <p className="text-center text-[13px] text-[var(--text-2)]">
                By creating an account you agree to the{" "}
                <Link href="/terms" className="inline-flex min-h-11 min-w-11 items-center justify-center underline hover:text-[var(--text)]">Terms</Link> and{" "}
                <Link href="/privacy" className="inline-flex min-h-11 items-center underline hover:text-[var(--text)]">Privacy policy</Link>.
              </p>
            )}
          </form>

          <div className="mt-6 border-t border-[var(--border)] pt-3 text-center text-[13px] text-[var(--text-2)]">
            {signup ? "Already have an account?" : "New to Cadence Ops?"}{" "}
            <Link
              className="inline-flex min-h-11 min-w-11 items-center justify-center font-semibold text-[var(--text)] hover:underline"
              href={signup ? "/login" : "/signup"}
            >
              {signup ? "Sign in" : "Create an account"}
            </Link>
          </div>
        </div>

        <footer className="mt-4 text-xs text-[var(--text-muted)]">
          <div className="flex flex-wrap justify-between gap-x-3">
            <Link href="/" className="inline-flex min-h-11 items-center hover:text-[var(--text)] hover:underline">
              Back to overview
            </Link>
            <Link href="/submit" className="inline-flex min-h-11 items-center hover:text-[var(--text)] hover:underline">
              Creator intake form
            </Link>
          </div>
          <p className="mt-6 text-center">Each agency workspace is private to its members.</p>
        </footer>
      </div>
    </main>
  );
}

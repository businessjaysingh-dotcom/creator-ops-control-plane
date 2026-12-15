"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { browserClient } from "@/lib/browser";
import { AlertIcon, ArrowRightIcon, CheckIcon } from "@/components/Icons";
import { passwordError, updatePasswordPath } from "@/lib/password-recovery";

function AuthFrame({ heading, subtitle, children }: {
  heading: string;
  subtitle: string;
  children: ReactNode;
}) {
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

          {children}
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
    <AuthFrame heading={heading} subtitle={subtitle}>
      <form
        method="post"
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

        {!signup && (
          <div className="text-right">
            <Link href="/forgot-password" className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--text)] hover:underline">
              Forgot password?
            </Link>
          </div>
        )}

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
    </AuthFrame>
  );
}

const backLink = "mt-4 inline-flex min-h-11 w-full items-center justify-center text-sm font-medium text-[var(--text-2)] hover:text-[var(--text)] hover:underline";

export function PasswordRecovery({ mode }: { mode: "request" | "update" | "expired" }) {
  const [sent, setSent] = useState(false);
  const [expired, setExpired] = useState(mode === "expired");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = mode === "request";

  if (sent || expired) {
    return (
      <AuthFrame
        heading={sent ? "Check your email" : "Reset link expired"}
        subtitle={sent
          ? "If an account exists for that email, we sent a password reset link."
          : "This reset link is no longer valid. Request a new link and open it in the same browser."}
      >
        {expired && (
          <Link href="/forgot-password" className="cr-btn mt-6 w-full text-sm">
            Request a new link
          </Link>
        )}
        <Link className={backLink} href="/login">Back to sign in</Link>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      heading={request ? "Reset your password" : "Choose a new password"}
      subtitle={request
        ? "Enter your work email. Open the reset link in this browser to choose a new password."
        : "Use at least 8 characters."}
    >
      <form
        method="post"
        className="mt-6 space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          setError(null);
          setBusy(true);
          try {
            if (request) {
              const email = String(form.get("email")).trim();
              await browserClient().auth.resetPasswordForEmail(email, {
                redirectTo: `${window.location.origin}/auth/callback?next=${updatePasswordPath}`,
              });
              return;
            }

            const password = String(form.get("password"));
            const problem = passwordError(password, String(form.get("confirmation")));
            if (problem) {
              setError(problem);
              return;
            }
            const { error } = await browserClient().auth.updateUser({ password });
            if (!error) {
              window.location.replace("/app");
            } else if (error.status === 401 || error.status === 403 || error.name === "AuthSessionMissingError") {
              setExpired(true);
            } else {
              setError(error.message);
            }
          } catch {
            if (!request) setError("Could not update your password. Check your connection and try again.");
          } finally {
            // The request outcome must not disclose whether an email is registered.
            if (request) setSent(true);
            setBusy(false);
          }
        }}
      >
        {request ? (
          <label className="block text-sm font-medium text-[var(--text-2)]">
            Work email
            <input type="email" name="email" autoComplete="email" required
              placeholder="ops@youragency.com" className="cr-input mt-1.5 w-full" />
          </label>
        ) : (
          <>
            <label className="block text-sm font-medium text-[var(--text-2)]">
              New password
              <input type="password" name="password" autoComplete="new-password" required
                minLength={8} className="cr-input mt-1.5 w-full" />
            </label>
            <label className="block text-sm font-medium text-[var(--text-2)]">
              Confirm new password
              <input type="password" name="confirmation" autoComplete="new-password" required
                minLength={8} className="cr-input mt-1.5 w-full" />
            </label>
          </>
        )}
        {error && <p role="alert" className="cr-pill-danger rounded-lg px-3 py-2">{error}</p>}
        <button type="submit" disabled={busy} className="cr-btn w-full text-sm">
          {busy ? "Please wait…" : request ? "Send reset link" : "Update password"}
          {!busy && <ArrowRightIcon className="h-4 w-4" />}
        </button>
      </form>
      <Link className={backLink} href="/login">Back to sign in</Link>
    </AuthFrame>
  );
}

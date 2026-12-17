"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { browserClient } from "@/lib/browser";
import { FileVideo } from "lucide-react";
import { hook, intro, payoutRows, portal, status, totals } from "./landing/samplePayouts";
import { ArrowRightIcon } from "@/components/Icons";
import { passwordError, passwordHint, updatePasswordPath } from "@/lib/password-recovery";

function AuthFrame({ heading, subtitle, children }: {
  heading: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <main className="cr cr-safe-x cr-safe-bottom pt-8 sm:pt-16">
      <div className="mx-auto max-w-[400px]">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 font-semibold tracking-tight" translate="no">
          <Image src="/cadence.svg" alt="" width={24} height={24} />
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
            <Link href="/" className="inline-flex min-h-11 items-center pointer-fine:hover:text-[var(--text)] pointer-fine:hover:underline">
              Back to overview
            </Link>
            <Link href="/submit" className="inline-flex min-h-11 items-center pointer-fine:hover:text-[var(--text)] pointer-fine:hover:underline">
              Creator intake form
            </Link>
          </div>
          <p className="mt-6 text-center">Each agency workspace is private to its members.</p>
        </footer>
      </div>
    </main>
  );
}

function AuthPreview({ creator }: { creator: boolean }) {
  const balances = creator
    ? [["Pending pay", portal.pending], [status.paid, portal.paid]]
    : [[status.ready, totals.ready], [status.held, totals.held]];
  const clips = [
    { title: intro, state: status.pending },
    { title: hook.file, state: status.approved },
  ];
  return (
    <aside className="hidden min-w-0 place-items-center border-l border-[var(--border)] bg-[var(--surface)] px-10 lg:grid"
      aria-label="Product preview">
      <section className="w-full max-w-[496px] rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
        <header className="flex items-center justify-between gap-4 border-b border-[var(--border)] px-7 py-5">
          <h2 className="text-lg font-semibold tracking-tight">{creator ? "Your earnings" : "Friday Payout Close"}</h2>
          <span className="shrink-0 rounded-full bg-[var(--surface-2)] px-3 py-1 text-xs text-[var(--text-2)]">Sample data</span>
        </header>
        <dl className="grid grid-cols-2 divide-x divide-[var(--border)] py-7">
          {balances.map(([label, amount]) => (
            <div key={label} className="px-7">
              <dt className="text-sm text-[var(--text-2)]">{label}</dt>
              <dd className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{amount}</dd>
            </div>
          ))}
        </dl>
        <ul className="mx-7 divide-y divide-[var(--border)] border-t border-[var(--border)] pb-2 text-sm">
          {creator ? clips.map(({ title, state }) => (
            <li className="flex items-center gap-3 py-5" key={title}>
              <FileVideo size={18} aria-hidden className="text-[var(--text-muted)]" />
              <span className="mr-auto font-medium">{title}</span>
              <span className={state === status.approved ? "cr-pill-ok" : "rounded-full bg-[var(--surface-2)] px-3 py-1 text-[13px]"}>{state}</span>
            </li>
          )) : payoutRows.map(row => (
            <li className="flex items-center justify-between gap-3 py-4" key={row.handle}>
              <div>
                <p className="font-medium">{row.handle}</p>
                <p className="mt-1 text-[13px] text-[var(--text-2)]">
                  {row.status === status.ready ? row.reason : row.detail === status.audit ? "Bonus needs review" : row.detail}
                </p>
              </div>
              <span className={row.status === status.ready ? "cr-pill-ok" : "cr-pill-held"}>{row.status}</span>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}

export default function AuthForm({ signup = false, destination = "/app" }: {
  signup?: boolean; destination?: "/app" | "/portal";
}) {
  const [notice, setNotice] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const creator = destination === "/portal";
  const heading = creator
    ? signup ? "Create creator account" : "Creator portal"
    : signup ? "Create agency workspace" : "Sign in to Cadence Ops";
  const subtitle = creator
    ? signup ? "Use the email your agency has on file to check your clips and weekly pay." : "Sign in to check your clips and weekly pay."
    : signup ? "Review creator clips and prepare Friday payouts in your own workspace." : "Sign in to review clips and manage payouts.";
  const link = "inline-flex min-h-11 min-w-11 items-center justify-center font-medium text-[var(--text)] pointer-fine:hover:underline";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const credentials = {
      email: String(form.get("email")).trim(),
      password: String(form.get("password")),
    };
    if (signup) {
      const problem = passwordError(credentials.password);
      if (problem) {
        setNotice({ tone: "error", text: problem });
        return;
      }
    }
    setBusy(true);
    setNotice(null);
    try {
      const { auth } = browserClient();
      const { data, error } = signup
        ? await auth.signUp({ ...credentials, options: { emailRedirectTo: location.origin + (creator ? "/auth/callback?next=/portal" : "/auth/callback") } })
        : await auth.signInWithPassword(credentials);
      if (error) {
        const text = error.code === "email_not_confirmed" ? "Confirm your email, then sign in."
          : error.code === "invalid_credentials" ? "Check your email and password and try again."
          : error.code === "weak_password" ? "Choose a stronger password and try again."
          : signup ? "Could not create your account. Check your details and try again."
          : "Could not sign in. Try again in a moment.";
        setNotice({ tone: "error", text });
      } else if (!data.session) {
        setNotice({ tone: "success", text: "Check your email to confirm your account, then sign in." });
      } else {
        location.assign(destination);
      }
    } catch {
      setNotice({ tone: "error", text: "Could not connect. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="cr grid lg:grid-cols-2">
      <div className="cr-safe-x grid min-w-0 place-items-center py-8 sm:px-10">
        <div className="w-full max-w-[380px]">
          <Link href="/" className="mb-6 inline-flex min-h-11 items-center gap-2.5 font-semibold tracking-tight lg:mb-10" translate="no">
            <Image src="/cadence.svg" alt="" width={26} height={26} />
            Cadence Ops
          </Link>
          <section className="cr-card p-5 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none" aria-labelledby="auth-heading">
            <h1 id="auth-heading" className="text-2xl font-semibold tracking-tight lg:text-3xl">{heading}</h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-2)]">{subtitle}</p>
            <form method="post" className="mt-6" onSubmit={submit}>
              <label htmlFor="auth-email" className="block text-sm font-medium">{creator ? "Email" : "Work email"}</label>
              <input id="auth-email" name="email" type="email" autoComplete="email" spellCheck={false} required
                className="cr-input mt-2 block min-h-12 w-full" placeholder={creator ? "you@example.com" : "you@agency.com"} />
              <div className="mt-3 flex min-h-11 items-center justify-between gap-3 text-sm">
                <label htmlFor="auth-password" className="font-medium">Password</label>
                {!signup && <Link href="/forgot-password" className={link + " text-[13px]"}>Forgot password?</Link>}
              </div>
              <input id="auth-password" name="password" type="password" required minLength={signup ? 10 : undefined}
                aria-describedby={signup ? "password-hint" : undefined}
                autoComplete={signup ? "new-password" : "current-password"} className="cr-input block min-h-12 w-full" />
              {signup && <p id="password-hint" className="mt-2 text-[13px] text-[var(--text-2)]">{passwordHint}</p>}
              <div aria-live="polite">
                {notice && <p className={"mt-4 text-sm " + (notice.tone === "error" ? "text-[var(--danger)]" : "text-[var(--text)]")}>{notice.text}</p>}
              </div>
              <button type="submit" disabled={busy} aria-busy={busy}
                className="cr-btn mt-6 min-h-12 w-full text-sm">
                {busy ? "Please wait…" : signup ? creator ? "Create account" : "Create workspace" : "Sign in"}
                {!busy && <ArrowRightIcon className="size-4" />}
              </button>
              {signup && (
                <p className="mt-3 text-center text-[13px] text-[var(--text-2)]">
                  By signing up, you agree to our{" "}
                  <span className="inline-block">
                    <Link href="/terms" className={link + " underline"}>Terms</Link> and{" "}
                    <Link href="/privacy" className={link + " underline"}>Privacy policy</Link>.
                  </span>
                </p>
              )}
            </form>
            <div className="mt-5 border-t border-[var(--border)] pt-3 text-center text-[13px] text-[var(--text-2)]">
              {creator && !signup && <p>Use the email your agency has on file.</p>}
              {signup ? "Already have an account?" : creator ? "First time here?" : "New to Cadence Ops?"}{" "}
              <Link href={(signup ? "/login" : "/signup") + (creator ? "?for=creator" : "")} className={link}>
                {signup ? "Sign in" : creator ? "Create creator account" : "Create an account"}
              </Link>
            </div>
          </section>
        </div>
      </div>
      <AuthPreview creator={creator} />
    </main>
  );
}

const backLink = "mt-4 inline-flex min-h-11 w-full items-center justify-center text-sm font-medium text-[var(--text-2)] pointer-fine:hover:text-[var(--text)] pointer-fine:hover:underline";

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
        : passwordHint}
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
                minLength={10} className="cr-input mt-1.5 w-full" />
            </label>
            <label className="block text-sm font-medium text-[var(--text-2)]">
              Confirm new password
              <input type="password" name="confirmation" autoComplete="new-password" required
                minLength={10} className="cr-input mt-1.5 w-full" />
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

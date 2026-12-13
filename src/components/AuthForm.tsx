"use client";
import { useState } from "react";
import Link from "next/link";
import { browserClient } from "@/lib/browser";

export default function AuthForm({ signup = false }) {
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const title = signup ? "Create account" : "Sign in";
  return (
    <main className="mx-auto max-w-md px-6 py-24">
      <Link className="text-blue-700 font-semibold" href="/">
        Cadence Ops
      </Link>
      <h1 className="mt-8 text-3xl font-semibold">{title}</h1>
      <form
        className="my-6 grid gap-5"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const credentials = {
            email: String(form.get("email")).trim(),
            password: String(form.get("password")),
          };
          setBusy(true);
          setNotice("");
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
            if (error) setNotice(error.message);
            else if (!data.session)
              setNotice(
                "Check your email to confirm your account, then sign in.",
              );
            else location.assign("/app");
          } catch {
            setNotice(
              "Sign-in is unavailable. Check your connection or contact the agency.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Email
          <input
            required
            className="mt-1 w-full rounded-lg border border-slate-400 p-3"
            type="email"
            name="email"
            autoComplete="email"
          />
        </label>
        <label>
          Password
          <input
            required
            className="mt-1 w-full rounded-lg border border-slate-400 p-3"
            type="password"
            name="password"
            autoComplete={signup ? "new-password" : "current-password"}
          />
        </label>
        <button
          disabled={busy}
          className="rounded-lg bg-[#1D4ED8] p-3 text-white"
        >
          {busy ? "Please wait…" : title}
        </button>
        <p role="status">{notice}</p>
      </form>
      <Link
        className="text-blue-700 underline"
        href={signup ? "/login" : "/signup"}
      >
        {signup ? "Sign in instead" : "Create an account"}
      </Link>
    </main>
  );
}

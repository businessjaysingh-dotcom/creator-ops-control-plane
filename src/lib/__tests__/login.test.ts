import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import Login from "@/app/login/page";
import { PasswordRecovery } from "@/components/AuthForm";
import Signup from "@/app/signup/page";
import { loginDestination, session } from "../session";

vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => [] }) }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => { throw new Error(path); },
}));
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
}));

beforeAll(() => { vi.stubGlobal("React", React); });
afterAll(() => { vi.unstubAllGlobals(); });

it("keeps creator intent if a session expires after middleware", async () => {
  await expect(session("/portal")).rejects.toThrow(new Error("/login?for=creator"));
  await expect(session()).rejects.toThrow(new Error("/login"));
});

it.each(["https://evil.com", "//evil.com", "/portal/../app", "/portal?next=//evil.com", "/portal#x",
  "/auth/update-password", "/Portal", "%2Fportal", ["/portal", "//evil.com"]])("ignores unsafe or ambiguous next %j", next => {
  expect(loginDestination({ next })).toBe("/app");
  expect(loginDestination({ for: "creator", next })).toBe("/portal");
});

it("allows only the two sign-in destinations", () => {
  expect(loginDestination({})).toBe("/app");
  expect(loginDestination({ next: "/app" })).toBe("/app");
  expect(loginDestination({ next: "/portal" })).toBe("/portal");
  expect(loginDestination({ for: "creator", next: "/app" })).toBe("/portal");
  expect(loginDestination({ for: ["creator", "agency"] })).toBe("/app");
});

it("shows creator copy and earnings on portal sign-in", async () => {
  const page = await Login({ searchParams: Promise.resolve({ for: "creator" }) });
  expect(page.props.destination).toBe("/portal");
  const html = renderToStaticMarkup(page);
  for (const text of ["Creator portal", "Sign in to check your clips and weekly pay.", "Sample data",
    "Pending QA", "Approved", "Paid", "Forgot password?"]) expect(html).toContain(text);
  expect(html).not.toMatch(/open your agency queue|Friday Payout Close|Work email/i);
});

it("uses the workspace destination and a Friday preview on agency sign-in", async () => {
  const page = await Login({ searchParams: Promise.resolve({ next: "https://evil.com" }) });
  expect(page.props.destination).toBe("/app");
  const html = renderToStaticMarkup(page);
  expect(html).not.toContain("evil.com");
  expect(html).toContain("Friday Payout Close");
  expect(html).toContain("current-password");
  expect(html).not.toMatch(/minlength/i);
});

it("enforces the minimum on signup and both new password fields", () => {
  const signup = renderToStaticMarkup(Signup());
  const update = renderToStaticMarkup(React.createElement(PasswordRecovery, { mode: "update" }));
  for (const html of [signup, update]) expect(html).toContain("Use at least 10 characters with letters and numbers.");
  expect(signup.match(/minlength="10"/gi)).toHaveLength(1);
  expect(update.match(/minlength="10"/gi)).toHaveLength(2);
});

it("keeps agency signup plain and labels the sample payout preview", () => {
  const html = renderToStaticMarkup(Signup());
  expect(html).not.toMatch(/webhook logs|Supabase|open your agency queue/i);
  for (const text of ["Create agency workspace", "Sample data", "Ready", "Held", "Missing W-9", "new-password"]) {
    expect(html).toContain(text);
  }
});

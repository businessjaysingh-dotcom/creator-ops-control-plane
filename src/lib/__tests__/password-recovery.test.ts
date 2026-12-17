import { describe, expect, it, vi } from "vitest";
import { callbackDestination, passwordError } from "../password-recovery";
import { GET } from "@/app/auth/callback/route";

const exchange = vi.hoisted(() => vi.fn());
vi.mock("@/lib/session", () => ({
  serverClient: async () => ({ auth: { exchangeCodeForSession: exchange } }),
}));
vi.mock("next/navigation", () => ({
  redirect: (target: string) => { throw new Error(target); },
}));

describe("recovery redirect", () => {
  it("allows the exact recovery path", () => {
    expect(callbackDestination("/auth/update-password")).toBe("/auth/update-password");
  });

  it.each([null, "", "//evil.com", "https://evil.com", "/portal/", "/portal?next=//evil.com", "/auth/update-password/",
    "/auth/update-password?next=//evil.com", "/auth/update-password#fragment", "/AUTH/update-password",
  ])("defaults to the workspace for %s", (target) => {
    expect(callbackDestination(target)).toBe("/app");
  });

  const callback = (query: string) => GET(new Request("https://example.org/auth/callback?" + query));
  it.each([
    ["code=ok&next=%2Fauth%2Fupdate-password", "/auth/update-password"],
    ["code=ok&next=%2F%2Fevil.com", "/app"],
    ["code=ok&next=/auth/update-password&next=/portal", "/app"],
    ["code=ok&next=/portal", "/portal"],
    ["code=ok&next=https://evil.com", "/app"],
    ["code=ok&next=/app", "/app"],
    ["code=ok", "/app"],
  ])("exchanges the code before redirecting for %s", async (query, target) => {
    exchange.mockResolvedValueOnce({ data: { session: {} }, error: null });
    await expect(callback(query)).rejects.toThrow(new Error(target));
    expect(exchange).toHaveBeenCalledWith("ok");
  });

  it("returns to login for missing, expired or failed codes", async () => {
    exchange.mockClear();
    await expect(callback("next=/auth/update-password")).rejects.toThrow(new Error("/login"));
    expect(exchange).not.toHaveBeenCalled();
    exchange.mockResolvedValueOnce({ data: { session: null }, error: { message: "expired" } });
    await expect(callback("code=expired&next=/auth/update-password")).rejects.toThrow(new Error("/login"));
    exchange.mockRejectedValueOnce(new Error("offline"));
    await expect(callback("code=offline")).rejects.toThrow(new Error("/login"));
  });
});

describe("new password", () => {
  it.each(["abcdefgh1", "abcdefghij", "1234567890", "123456789!"])("rejects weak password %s", password => {
    expect(passwordError(password, password)).toBe("Use at least 10 characters with letters and numbers.");
  });
  it("accepts ten characters with letters and digits for signup and recovery", () => {
    expect(passwordError("abcdefghi1")).toBeNull();
    expect(passwordError("abcdefghi1", "abcdefghi1")).toBeNull();
  });
  it("requires an exact match, including whitespace", () => {
    expect(passwordError("abcdefghi1", "abcdefghi1 ")).toMatch(/match/);
    expect(passwordError("abcdefghi1", "")).toMatch(/match/);
  });
});

import { expect, it, vi } from "vitest";
import { renameAgency } from "@/app/app/actions";

const query = vi.hoisted(() => ({
  from: vi.fn().mockReturnThis(), update: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
  select: vi.fn().mockReturnThis(), single: vi.fn(),
}));
vi.mock("../session", () => ({ workspace: async () => ({ db: query, orgId: "owned", user: { id: "owner" } }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

function rename(name: string) {
  const form = new FormData();
  form.set("name", name);
  form.set("orgId", "untrusted");
  return renameAgency(form);
}

it.each([" ", " a ", "x".repeat(61)])("rejects invalid agency name %s", async name => {
  expect((await rename(name)).error).toBeTruthy();
  expect(query.update).not.toHaveBeenCalled();
});
it("trims the name and restricts the update to the authenticated owner and workspace", async () => {
  query.single.mockResolvedValueOnce({ data: { id: "owned" } });
  expect((await rename("  Northline Studio  ")).error).toBeNull();
  expect(query.from).toHaveBeenCalledWith("organizations");
  expect(query.update).toHaveBeenCalledWith({ name: "Northline Studio" });
  expect(query.eq.mock.calls).toEqual([["id", "owned"], ["owner_user_id", "owner"]]);
});
it("reports a denied or missing organization without returning database details", async () => {
  query.single.mockResolvedValueOnce({ data: null, error: "internal" });
  expect((await rename("Northline")).error).toMatch(/Could not rename/);
});

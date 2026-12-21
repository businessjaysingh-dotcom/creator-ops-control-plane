import { Building2 } from "lucide-react";
import CreatorOnboardForm from "@/components/CreatorOnboardForm";
import { onboardOrgId } from "@/lib/intake";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const metadata = {
  title: "Join the creator roster",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function OnboardPage({ searchParams }: {
  searchParams: Promise<{ agency?: string | string[] }>;
}) {
  const { agency } = await searchParams;
  const orgId = onboardOrgId(agency);
  const db = orgId && getSupabaseAdmin();
  const org = db ? (await db.from("organizations").select("name").eq("id", orgId).single()).data : null;

  return (
    <main className="cr cr-safe-x grid min-h-dvh place-items-center py-6 sm:py-12">
      <section className="w-full min-w-0 max-w-xl">
        {org && typeof agency === "string" ? <>
          <div className="mb-4 flex items-center gap-2 text-sm font-medium text-[var(--text-2)]">
            <Building2 size={16} className="shrink-0" aria-hidden />
            <span className="[overflow-wrap:anywhere]">{org.name}</span>
          </div>
          <div className="cr-card p-5 sm:p-8">
            <h1 className="text-2xl font-semibold tracking-tight">Join the creator roster</h1>
            <p className="mt-2 text-sm text-[var(--text-2)]">Your agency will check your details before verifying your tax form.</p>
            <CreatorOnboardForm agency={agency} />
          </div>
        </> : <h1 className="cr-card p-6 text-lg font-medium">This onboarding link is invalid. Ask your agency for a new link.</h1>}
      </section>
    </main>
  );
}

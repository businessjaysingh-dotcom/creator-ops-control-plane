import { intakeOrgId } from "@/lib/intake";
import { uploadsEnabled } from "@/lib/r2";
import CreatorSubmitForm from "@/components/CreatorSubmitForm";
import { getIntegrationEnvStatus } from "@/lib/supabase-admin";

export const metadata = {
  title: "Submit a clip | Cadence Ops",
  robots: { index: false },
};

export const dynamic = "force-dynamic";

export default async function SubmitClipPage({
  searchParams,
}: {
  searchParams: Promise<{ agency?: string }>;
}) {
  const { agency } = await searchParams;
  if (
    agency !== undefined &&
    (typeof agency !== "string" || !intakeOrgId(agency))
  )
    return (
      <main className="cr cr-safe-x py-16">
        <div className="cr-card mx-auto max-w-lg p-6">
          <h1 className="text-2xl font-semibold">This intake link has expired or is wrong</h1>
          <p className="mt-2 text-[var(--text-2)]">Ask your agency for a new link.</p>
        </div>
      </main>
    );
  return (
    <CreatorSubmitForm
      agency={agency}
      uploads={uploadsEnabled()}
      configured={
        getIntegrationEnvStatus().supabaseConfigured &&
        Boolean(intakeOrgId(agency))
      }
    />
  );
}

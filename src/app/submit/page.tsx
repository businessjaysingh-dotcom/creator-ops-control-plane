import { intakeOrgId } from "@/lib/intake";
import { uploadsEnabled } from "@/lib/r2";
import CreatorSubmitForm from "@/components/CreatorSubmitForm";
import { getIntegrationEnvStatus } from "@/lib/supabase-admin";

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
      <main className="mx-auto max-w-xl p-10">
        Invalid intake link. Ask the agency for a new link.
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

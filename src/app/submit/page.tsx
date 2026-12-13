import CreatorSubmitForm from "@/components/CreatorSubmitForm";
import { getIntegrationEnvStatus } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

export default function SubmitClipPage() {
  return (
    <CreatorSubmitForm
      configured={
        getIntegrationEnvStatus().supabaseConfigured &&
        Boolean(process.env.CADENCE_AGENCY_ORG_ID)
      }
    />
  );
}

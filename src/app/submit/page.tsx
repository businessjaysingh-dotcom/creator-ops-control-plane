import { publicBriefs } from "@/lib/brief";
import { readPages } from "@/lib/read-pages";
import { intakeOrgId } from "@/lib/intake";
import { uploadsEnabled } from "@/lib/r2";
import CreatorSubmitForm from "@/components/CreatorSubmitForm";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const metadata = {
  title: "Submit a clip",
  robots: { index: false },
};

export const dynamic = "force-dynamic";

export default async function SubmitClipPage({
  searchParams,
}: {
  searchParams: Promise<{ agency?: string; creator?: string; campaign?: string }>;
}) {
  const { agency, creator, campaign } = await searchParams;
  const prefill = typeof campaign === "string" ? campaign.trim() : undefined;
  const orgId = typeof agency === "string" || agency === undefined ? intakeOrgId(agency, prefill) : undefined;
  if ((agency !== undefined && !orgId) || (campaign !== undefined && (!prefill || prefill.length > 120)))
    return (
      <main className="cr cr-safe-x py-16">
        <div className="cr-card mx-auto max-w-lg p-6">
          <h1 className="text-2xl font-semibold">This intake link has expired or is wrong</h1>
          <p className="mt-2 text-[var(--text-2)]">Ask your agency for a new link.</p>
        </div>
      </main>
    );
  const admin = getSupabaseAdmin();
  const rows = admin && orgId ? await readPages((from, to) => admin.from("campaigns")
    .select("client_name,brief_rules_json", { count: "exact" }).eq("org_id", orgId)
    .order("client_name").order("id").range(from, to)).catch(() => null) : [];
  return (
    <CreatorSubmitForm
      briefs={rows ? publicBriefs(rows, prefill) : null}
      agency={agency}
      initialCreator={typeof creator === "string" ? creator.slice(0, 80) : ""}
      initialCampaign={prefill}
      uploads={uploadsEnabled()}
      configured={Boolean(admin && orgId)}
    />
  );
}

import Link from "next/link";
import { Suspense } from "react";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import OnboardingChecklist from "@/components/OnboardingChecklist";
import { intakePath } from "@/lib/intake";
import { workspace } from "@/lib/session";
import { getIntegrationEnvStatus } from "@/lib/supabase-admin";
import { pendingReviews, setupCounts } from "./_views/counts";
import WorkspaceNav, { ViewHeader } from "./_views/WorkspaceNav";
import "../workspace.css";

async function Sidebar() {
  const { db, orgId } = await workspace();
  const [qa, setup, failed] = await Promise.all([
    pendingReviews(), setupCounts(),
    db.from("webhook_deliveries").select("id", { count: "exact", head: true })
      .eq("org_id", orgId).eq("status", "failed"),
  ]);
  const clients = setup.campaigns ?? 0;
  return <WorkspaceNav counts={{ qa, clients, roster: clients + (setup.creators ?? 0), connections: failed.count ?? 0 }} />;
}

async function Setup() {
  const { db, orgId, agency } = await workspace();
  const env = getIntegrationEnvStatus();
  const [counts, deliveries] = await Promise.all([
    setupCounts(),
    db.from("webhook_deliveries").select("id", { count: "exact", head: true }).eq("org_id", orgId),
  ]);
  return <OnboardingChecklist orgId={orgId} intakePath={intakePath(orgId)}
    hasCampaign={!!counts.campaigns} hasCreator={!!counts.creators} hasSubmission={!!counts.submissions}
    hasConnection={(agency && (env.discordConfigured || env.airtableConfigured)) || !!deliveries.count} />;
}

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const { org, orgId, user } = await workspace();
  const path = intakePath(orgId);
  return (
    <div className="cr">
      <WorkspaceHeader name={org.name} />
      <div className="workspace-shell mx-auto max-w-[1440px] lg:flex">
        <aside className="min-w-0 border-b border-[var(--border)] lg:w-[252px] lg:shrink-0 lg:border-r lg:border-b-0">
          <div className="lg:sticky lg:top-20">
            <p className="hidden truncate px-5 py-4 text-xs text-[var(--text-muted)] lg:block">{user.email ?? "Agency workspace"}</p>
            <Suspense fallback={<WorkspaceNav counts={{}} />}><Sidebar /></Suspense>
            <Link href={path} className="cr-btn-secondary mx-3 mt-4 hidden text-sm lg:flex">Creator intake form</Link>
          </div>
        </aside>
        <main className="min-w-0 flex-1">
          <ViewHeader path={path} />
          <div className="cr-safe-x mx-auto max-w-[1120px] py-3 sm:p-6">
            <Suspense fallback={<div className="cr-card mb-4 h-14 motion-safe:animate-pulse" />}><Setup /></Suspense>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

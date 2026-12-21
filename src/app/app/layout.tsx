import Image from "next/image";
import { ArrowUpRight, FileInput, LogOut } from "lucide-react";
import { signOut } from "./actions";
import Link from "next/link";
import { Suspense } from "react";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import OnboardingChecklist from "@/components/OnboardingChecklist";
import { intakePath } from "@/lib/intake";
import { workspace } from "@/lib/session";
import { orgConnections } from "@/lib/org-connections";
import { pendingReviews, setupCounts } from "./_views/counts";
import WorkspaceNav, { ViewHeader } from "./_views/WorkspaceNav";
import ThemeToggle from "./_views/ThemeToggle";
import "../workspace.css";

// Apply the saved palette before the browser paints the workspace.
const themeScript = `(() => {
  const root = document.currentScript.parentElement;
  let theme = "dark";
  try { if (localStorage.getItem("cadence-theme") === "light") theme = "light"; } catch {}
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
})();`;

async function Sidebar() {
  const { db, orgId } = await workspace();
  const [qa, setup, failed] = await Promise.all([
    pendingReviews(), setupCounts(),
    db.from("webhook_deliveries").select("id", { count: "exact", head: true })
      .eq("org_id", orgId).eq("status", "failed"),
  ]);
  const clients = setup.campaigns ?? 0;
  return <WorkspaceNav counts={{ qa, clients, roster: setup.creators ?? 0, connections: failed.count ?? 0 }} />;
}

async function Setup() {
  const { orgId } = await workspace();
  const [counts, { summaries }] = await Promise.all([setupCounts(), orgConnections()]);
  return <OnboardingChecklist orgId={orgId} intakePath={intakePath(orgId)}
    hasCampaign={!!counts.campaigns} hasCreator={!!counts.creators} hasSubmission={!!counts.submissions}
    hasConnection={summaries.some(connection => connection.connected)} />;
}

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const { org, orgId, user } = await workspace();
  const path = intakePath(orgId);
  return (
    <div className="cr" data-theme="dark" suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      <a href="#workspace" className="sr-only focus-visible:not-sr-only">Skip to workspace</a>
      <WorkspaceHeader name={org.name} mobileOnly themeToggle={<ThemeToggle compact />} />
      <div className="workspace-shell lg:flex">
        <aside className="min-w-0 border-b border-[var(--border)] bg-[var(--rail)] lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-[240px] lg:shrink-0 lg:flex-col lg:overflow-y-auto lg:border-r lg:border-b-0">
          <Link href="/" className="mx-5 mt-5 mb-3 hidden shrink-0 items-center gap-3 lg:flex" translate="no">
            <Image src="/cadence.svg" width={26} height={26} alt="" />
            <div className="min-w-0 text-sm font-semibold tracking-tight">
              Cadence Ops
              <p className="mt-0.5 truncate text-xs font-normal tracking-normal text-[var(--text-2)]" title={org.name}>{org.name}</p>
            </div>
          </Link>
          <Suspense fallback={<WorkspaceNav counts={{}} />}><Sidebar /></Suspense>
          <footer className="workspace-footer hidden px-3 pb-3 text-[13px] text-[var(--text-2)] lg:block">
            <Link href={path}><FileInput size={16} />Creator intake form</Link>
            <Link href="/portal"><ArrowUpRight size={16} />Creator portal</Link>
            <p className="mt-2 truncate border-t border-[var(--border)] px-2.5 pt-4 text-xs" title={user.email}>
              {user.email ?? "Agency workspace"}
            </p>
            <ThemeToggle />
            <form action={signOut}>
              <button type="submit" className="cr-press"><LogOut size={15} />Sign out</button>
            </form>
          </footer>
        </aside>
        <main id="workspace" className="min-w-0 flex-1">
          <ViewHeader path={path} />
          <div className="cr-safe-x mx-auto max-w-[1120px] py-3 sm:p-6">
            <Suspense fallback={null}><Setup /></Suspense>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

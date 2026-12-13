import Link from "next/link";
import RecordEditor from "@/components/RecordEditor";
import { workspace } from "@/lib/session";
import { intakePath } from "@/lib/intake";

export default async function Roster() {
  const { db, orgId } = await workspace();
  const [creators, campaigns] = await Promise.all([
    db
      .from("creators")
      .select("id,display_name,handle,email,w9_status")
      .eq("org_id", orgId)
      .order("display_name"),
    db
      .from("campaigns")
      .select(
        "id,client_name,monthly_retainer_cents,base_rate_cents,streak_bonus_cents",
      )
      .eq("org_id", orgId)
      .order("client_name"),
  ]);
  const path = intakePath(orgId);
  const panel =
    "rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs";
  return (
    <div className="space-y-5">
      <section className={panel}>
        <h2 className="font-semibold text-slate-900">Agency intake link</h2>
        {path.startsWith("/submit") ? (
          <p className="mt-2 text-sm text-slate-600">
            Share this link with creators to route drafts here.{" "}
            <Link
              className="font-semibold text-[#1D4ED8] underline"
              href={path}
              target="_blank"
            >
              Open submission form ↗
            </Link>
          </p>
        ) : (
          <p className="text-sm text-slate-600">
            The deployment administrator needs to enable signed intake links.
          </p>
        )}
      </section>
      <section className={panel}>
        <h2 className="mb-3 font-semibold text-slate-900">Creators</h2>
        <RecordEditor kind="creator" />
        {creators.error ? (
          <p role="alert">Could not load creators.</p>
        ) : creators.data.length ? (
          creators.data.map((row) => (
            <RecordEditor key={row.id} kind="creator" record={row} />
          ))
        ) : (
          <p className="text-sm text-slate-600">
            Add your first creator to assign submitted clips.
          </p>
        )}
      </section>
      <section className={panel}>
        <h2 className="mb-3 font-semibold text-slate-900">Client campaigns</h2>
        <RecordEditor kind="campaign" />
        {campaigns.error ? (
          <p role="alert">Could not load campaigns.</p>
        ) : campaigns.data.length ? (
          campaigns.data.map((row) => (
            <RecordEditor key={row.id} kind="campaign" record={row} />
          ))
        ) : (
          <p className="text-sm text-slate-600">
            Add a campaign to set rates for a client.
          </p>
        )}
      </section>
    </div>
  );
}

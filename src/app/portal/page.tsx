import "../workspace.css";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import EarningsRefresh from "./EarningsRefresh";
import { session } from "@/lib/session";
import WorkspaceHeader, { money } from "@/components/WorkspaceHeader";

interface Profile {
  id: string;
  handle: string;
  agency: string;
  days: number;
  target: number;
  tax: string;
  clips: { id: string; title: string; status: string; proof: string | null }[];
  entries: {
    id: string;
    clip: string | null;
    amount: number;
    type: string;
    status: string;
    period: string | null;
  }[];
}

async function saveProof(form: FormData) {
  "use server";
  const { db } = await session();
  const { data, error } = await db.rpc("cadence_proof", {
    clip: z.string().uuid().parse(form.get("clip")),
    link: z
      .string()
      .url()
      .startsWith("https://")
      .max(2048)
      .parse(form.get("link")),
  });
  if (error || !data) throw new Error("Could not save proof.");
  revalidatePath("/portal");
}

export default async function PortalPage() {
  const { db, user } = await session();
  const { data, error } = await db.rpc("cadence_portal");
  const profiles: Profile[] = data ?? [];
  return (
    <div className="ops">
      <EarningsRefresh userId={user.id} />
      <WorkspaceHeader name={user.email ?? ""} />
      <main>
        <h1>Creator portal</h1>
        <p>To submit a draft, use the intake link your agency shared with you.</p>
        {error ? (
          <article>Could not load your portal. Try again later.</article>
        ) : (
          !profiles.length && (
            <article>
              No creator profile is linked. Confirm your email and check that
              your agency has the same address on file.
            </article>
          )
        )}
        {profiles.map((profile) => (
          <article key={profile.id}>
            <h2>
              {profile.handle} · {profile.agency}
            </h2>
            <p>
              Posting streak {profile.days} / {profile.target} days · Tax form{" "}
              {profile.tax}
            </p>
            <h2>Drafts</h2>
            {!profile.clips.length && <p>No linked drafts yet.</p>}
            {profile.clips.map((clip) => (
              <div key={clip.id} className="row">
                <strong>
                  {clip.title} · {clip.status.replaceAll("_", " ")}
                </strong>
                <form className="line" action={saveProof}>
                  <input type="hidden" name="clip" value={clip.id} />
                  <input
                    type="url"
                    name="link"
                    required
                    pattern="https://.*"
                    maxLength={2048}
                    defaultValue={clip.proof ?? ""}
                    aria-label="Analytics proof link"
                    placeholder="https://…"
                  />
                  <button>
                    {clip.proof ? "Update" : "Save"} analytics proof
                  </button>
                </form>
              </div>
            ))}
            <h2>Earnings</h2>
            {profile.entries.length>0 && <p>Approved earnings await payment. Held entries require agency review.</p>}
            {!profile.entries.length && <p>No ledger entries yet.</p>}
            {profile.entries.map((entry) => (
              <div className="line" key={entry.id}>
                <span className="mr-auto">
                  {entry.period}{" "}
                  {profile.clips.find((v) => v.id === entry.clip)?.title} ·{" "}
                  {entry.type.replaceAll("_", " ")}
                </span>
                {entry.status.replaceAll("_", " ")}{" "}
                <strong>{money(entry.amount)}</strong>
              </div>
            ))}
          </article>
        ))}
      </main>
    </div>
  );
}

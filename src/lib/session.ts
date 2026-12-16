import { type CookieOptions, createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

export async function serverClient() {
  const jar = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll(
          values: { name: string; value: string; options: CookieOptions }[],
        ) {
          try {
            values.forEach(({ name, value, options }) =>
              jar.set(name, value, options),
            );
          } catch {
            // Server components are read-only. Middleware persists refreshes.
          }
        },
      },
    },
  );
}

type Destination = "/app" | "/portal";

// Resolve once on the server. Never forward the supplied URL to the browser.
export function loginDestination(query: { for?: string | string[]; next?: string | string[] }): Destination {
  return query.for === "creator" || query.next === "/portal" ? "/portal" : "/app";
}

export const session = cache(async (destination: Destination = "/app") => {
  const db = await serverClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect(destination === "/portal" ? "/login?for=creator" : "/login");
  return { db, user };
});

export const workspace = cache(async () => {
  const { db, user } = await session();
  const { data, error } = await db
    .from("organizations")
    .select("id,name")
    .eq("owner_user_id", user.id)
    .order("created_at")
    .order("id");
  if (error) throw new Error("Unable to load your organization.");
  const org =
    data.find((o) => o.id === process.env.CADENCE_AGENCY_ORG_ID) ?? data[0];
  if (!org)
    throw new Error(
      "Ask your administrator to link an organization to your account.",
    );
  return {
    db,
    user,
    org,
    orgId: org.id as string,
    agency: org.id === process.env.CADENCE_AGENCY_ORG_ID,
  };
});

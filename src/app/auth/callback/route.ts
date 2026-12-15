import { redirect } from "next/navigation";
import { callbackDestination } from "@/lib/password-recovery";
import { serverClient } from "@/lib/session";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const code = params.get("code");
  if (!code) redirect("/login");

  let authenticated = false;
  try {
    const { auth } = await serverClient();
    const { data, error } = await auth.exchangeCodeForSession(code);
    authenticated = !error && !!data.session;
  } catch {
    // An unavailable provider must not send the visitor to a protected route.
  }
  if (!authenticated) redirect("/login");
  const next = params.getAll("next");
  redirect(callbackDestination(next.length === 1 ? next[0] : null));
}

import { serverClient } from "@/lib/session";
import { redirect } from "next/navigation";

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code");
  if (
    code &&
    !(await (await serverClient()).auth.exchangeCodeForSession(code)).error
  )
    redirect("/app");
  redirect("/login");
}

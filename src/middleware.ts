import { type CookieOptions, createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  // This exact endpoint authenticates the scheduler with a bearer secret.
  if (path === "/api/cron/view-sync" && (request.method === "GET" || request.method === "POST"))
    return NextResponse.next();
  // Only the report media handler authenticates with a report signature.
  if ((request.method === "GET" || request.method === "HEAD") &&
      /^\/api\/report\/[^/]+\/video\/[^/]+$/.test(path)) return NextResponse.next();
  if (
    (path === "/api/submissions" || path === "/api/submissions/presign") &&
    request.method === "POST"
  )
    return NextResponse.next();
  const loginPath = path === "/portal" || path.startsWith("/portal/")
    ? "/login?for=creator" : "/login";
  const login = () => NextResponse.redirect(new URL(loginPath, request.url), 303);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return login();
  let response = NextResponse.next({ request });
  const db = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(
        values: { name: string; value: string; options: CookieOptions }[],
      ) {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        values.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) {
    const redirect = login();
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/app/:path*", "/portal/:path*", "/api/:path*"],
};

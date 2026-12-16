import AuthForm from "@/components/AuthForm";
import { loginDestination } from "@/lib/session";

export const metadata = {
  title: "Sign in",
  robots: { index: false },
};

export default async function Page({ searchParams }: {
  searchParams: Promise<{ for?: string | string[]; next?: string | string[] }>;
}) {
  return <AuthForm destination={loginDestination(await searchParams)} />;
}

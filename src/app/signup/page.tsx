import AuthForm from "@/components/AuthForm";

type Props = { searchParams: Promise<{ for?: string | string[] }> };

export async function generateMetadata({ searchParams }: Props) {
  return { title: (await searchParams).for === "creator" ? "Create creator account" : "Create agency workspace" };
}

export default async function Page({ searchParams }: Props) {
  return <AuthForm signup destination={(await searchParams).for === "creator" ? "/portal" : "/app"} />;
}

import AuthForm from "@/components/AuthForm";

export const metadata = {
  title: "Sign in | Cadence Ops",
  robots: { index: false },
};

export default function Page() {
  return <AuthForm signup={false} />;
}

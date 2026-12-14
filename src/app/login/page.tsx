import AuthForm from "@/components/AuthForm";

export const metadata = {
  title: "Sign in",
  robots: { index: false },
};

export default function Page() {
  return <AuthForm signup={false} />;
}

import { PasswordRecovery } from "@/components/AuthForm";

export const metadata = {
  title: "Forgot password",
  robots: { index: false },
};

export default function ForgotPasswordPage() {
  return <PasswordRecovery mode="request" />;
}

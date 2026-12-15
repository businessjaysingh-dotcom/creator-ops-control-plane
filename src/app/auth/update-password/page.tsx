import { PasswordRecovery } from "@/components/AuthForm";
import { serverClient } from "@/lib/session";

export const metadata = {
  title: "Update password",
  robots: { index: false },
};

export default async function UpdatePasswordPage() {
  let active = false;
  try {
    const { auth } = await serverClient();
    const { data, error } = await auth.getUser();
    active = !error && !!data.user;
  } catch {
    // Keep the password fields inaccessible without a verified user.
  }
  return <PasswordRecovery mode={active ? "update" : "expired"} />;
}

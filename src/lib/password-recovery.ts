export const updatePasswordPath = "/auth/update-password";

export function callbackDestination(next: string | null) {
  return next === updatePasswordPath ? updatePasswordPath : "/app";
}

export function passwordError(password: string, confirmation: string) {
  if (password.length < 8) return "Use at least 8 characters for your new password.";
  if (password !== confirmation) return "The passwords do not match. Enter the same password in both fields.";
  return null;
}

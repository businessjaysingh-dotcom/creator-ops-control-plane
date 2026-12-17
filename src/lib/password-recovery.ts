export const updatePasswordPath = "/auth/update-password";

export function callbackDestination(next: string | null) {
  return next === updatePasswordPath || next === "/portal" ? next : "/app";
}

export const passwordHint = "Use at least 10 characters with letters and numbers.";

export function passwordError(password: string, confirmation = password) {
  if (password.length < 10 || !/[a-z]/i.test(password) || !/[0-9]/.test(password)) return passwordHint;
  if (password !== confirmation) return "The passwords do not match. Enter the same password in both fields.";
  return null;
}

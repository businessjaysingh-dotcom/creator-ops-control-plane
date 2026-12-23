// Match the integer column limit enforced by saveRecord.
const maxCents = 2147483647;

export function dollarsToCents(input: string): number | null {
  const value = input.trim();
  if (!/^\$?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?|\.\d{1,2})$/.test(value)) return null;
  const [whole, fraction = ""] = value.replace(/[$,]/g, "").split(".");
  const cents = Number(whole + fraction.padEnd(2, "0"));
  return cents <= maxCents ? cents : null;
}

export function centsToDollars(cents: number): string {
  const digits = String(cents).padStart(3, "0");
  return digits.slice(0, -2) + "." + digits.slice(-2);
}

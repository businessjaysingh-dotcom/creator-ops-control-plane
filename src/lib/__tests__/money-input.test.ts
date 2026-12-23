import { expect, it } from "vitest";
import { centsToDollars, dollarsToCents } from "../money-input";

it.each([
  ["3000", 300000], ["75", 7500], ["300", 30000], ["75.5", 7550],
  ["0.29", 29], ["$1,250.00", 125000], ["0", 0], [".01", 1],
  ["  $3,000  ", 300000], ["$21,474,836.47", 2147483647],
] as const)("converts %s to exact integer cents", (input, expected) => {
  expect(dollarsToCents(input)).toBe(expected);
});

it.each(["-1", "1.234", "", " ", "abc", "$", ".", "1e2", "1,2", "$12,34.50", "1,0000",
  "1.2.3", "21474836.48", "$21,474,837", "999999999999999999999"])("rejects %j", input => {
  expect(dollarsToCents(input)).toBeNull();
});

it.each([["0", "0.00"], ["0.29", "0.29"], ["75.5", "75.50"], ["$3,000", "3000.00"],
  ["21474836.47", "21474836.47"]])("round trips %s without rounding", (input, expected) => {
  const cents = dollarsToCents(input)!;
  expect(centsToDollars(cents)).toBe(expected);
  expect(dollarsToCents(centsToDollars(cents))).toBe(cents);
});

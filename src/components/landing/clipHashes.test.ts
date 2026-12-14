import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { serumHash } from "./clipHashes";

function digest(file: string) {
  return createHash("sha256").update(readFileSync(`public/demo/clips/${file}`)).digest("hex");
}

it("matches the displayed SHA-256 prefix and the renamed copies byte for byte", () => {
  expect(serumHash).toBe(digest("serum.mp4").slice(0, 12));
  for (const ext of ["mp4", "webm", "jpg"]) {
    expect(digest(`renamed.${ext}`)).toBe(digest(`serum.${ext}`));
  }
});

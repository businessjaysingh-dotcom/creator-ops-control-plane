import { z } from "zod";

export const briefFields = [
  ["summary", "Summary", 400],
  ["hook", "Opening hook", 200],
  ["keyPoints", "Key points", 600],
  ["avoid", "What to avoid", 400],
] as const;

function text([, label, limit]: typeof briefFields[number]) {
  return z.string().trim().max(limit, `Shorten “${label}” to ${limit} characters or fewer.`)
    .regex(/^[^\u0000]*$/, "Remove unsupported characters from the brief.").optional();
}

export const briefSchema = z.object({
  summary: text(briefFields[0]), hook: text(briefFields[1]),
  keyPoints: text(briefFields[2]), avoid: text(briefFields[3]),
}).transform(fields => Object.fromEntries(Object.entries(fields).filter(([, value]) => value)) as Brief);

export type Brief = Partial<Record<typeof briefFields[number][0], string>>;
export type PublicBrief = { name: string; brief: Brief };

export function parseBrief(value: unknown): Brief {
  const parsed = briefSchema.safeParse(value);
  return parsed.success ? parsed.data : {};
}

// Never pass a raw campaign row or unrecognized JSON keys to a public component.
export function publicBriefs(rows: { client_name: string; brief_rules_json: unknown }[], campaign?: string): PublicBrief[] {
  const matches = campaign === undefined ? rows :
    rows.filter(row => row.client_name.trim().toLowerCase() === campaign.trim().toLowerCase());
  if (campaign !== undefined && matches.length !== 1) return [];
  return matches.flatMap(row => {
    const brief = parseBrief(row.brief_rules_json);
    return Object.keys(brief).length ? [{ name: row.client_name, brief }] : [];
  });
}

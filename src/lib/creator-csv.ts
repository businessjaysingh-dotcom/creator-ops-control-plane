import { z } from "zod";
import { defaultTaxForm, taxFormTypes } from "./tax-forms";
import { creatorFields } from "./roster";

export const columns = ["handle", "display_name", "email", "payout_rail", "w9_status"];
const extended = [...columns, "tax_form_type"];
export const csvLimit = 200;
export const maxFileSize = 256 * 1024;
const csvCreator = creatorFields.extend({
  tax_form_type: taxFormTypes.default(defaultTaxForm),
  payout_rail: z.enum(["wise", "dots"], { errorMap: () => ({ message: "Choose Wise or Dots." }) }),
  w9_status: z.enum(["verified", "pending", "missing"], {
    errorMap: () => ({ message: "Choose verified, pending or missing." }),
  }),
});
type Preview = {
  line: number; cells: string[]; errors: string[]; creator?: z.infer<typeof csvCreator>;
};

// Read CSV fields with doubled quotes, embedded commas and quoted line breaks.
// Preserve physical line numbers so the preview points back to the source file.
export function previewCreators(input: string): Preview[] {
  const fail = (message: string) => [{ line: 1, cells: [], errors: [message] }];
  if (typeof input !== "string" || input.length > maxFileSize) return fail("Use a CSV under 256 KB.");
  const source = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n") + "\n";
  const rows: Preview[] = [];
  const handles = new Map<string, number>();
  let cells: string[] = [], field = "", quoted = false, closed = false;
  let line = 1, start = 1, error = "", first = true, order: string[] | undefined;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') { quoted = false; closed = true; }
      else { field += c; if (c === "\n") line++; }
      continue;
    }
    if (c === '"' && !field && !closed) { quoted = true; continue; }
    if (c !== "," && c !== "\n") {
      if (c === '"' || (closed && !/\s/.test(c))) error = "Check the quotation marks.";
      field += c;
      continue;
    }
    if (cells.length <= extended.length) cells.push(field.trim());
    field = "";
    closed = false;
    if (c === ",") continue;
    if (cells.length > 1 || cells[0]) {
      const lower = cells.map(cell => cell.toLowerCase());
      if (first && lower.includes("handle") && lower.some(key => columns.slice(1).includes(key))) {
        const expected = lower.includes("tax_form_type") ? extended : columns;
        if (error || cells.length !== expected.length || !expected.every(key => lower.includes(key))) return fail("Check the column headers.");
        order = lower;
      } else {
        if (rows.length >= csvLimit) return fail("Import at most 200 creators at a time.");
        const row: Preview = { line: start, cells, errors: [] };
        const fields = order ?? (cells.length === extended.length ? extended : columns);
        if (error || cells.length !== fields.length) row.errors.push(error || "Check the number of columns.");
        else {
          const values = Object.fromEntries(fields.map((key, index) => [key, cells[index]]));
          values.payout_rail = values.payout_rail.toLowerCase();
          values.w9_status = values.w9_status.toLowerCase();
          const form = values.tax_form_type?.toLowerCase() || defaultTaxForm;
          values.tax_form_type = /^w-(9|8ben(-e)?)$/.test(form) ? form.replaceAll("-", "") : form;
          const parsed = csvCreator.safeParse(values);
          if (!parsed.success) row.errors = parsed.error.issues.map(issue => issue.message);
          else {
            const prior = handles.get(parsed.data.handle);
            if (prior) row.errors.push("Handle already appears on line " + prior + ".");
            else {
              row.creator = parsed.data;
              handles.set(parsed.data.handle, start);
            }
          }
        }
        rows.push(row);
      }
      first = false;
    }
    cells = [];
    error = "";
    start = ++line;
  }
  if (quoted) rows.push({ line: start, cells, errors: ["Close the quoted field."] });
  return rows.length ? rows : fail("Add at least one creator.");
}

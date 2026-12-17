import { z } from "zod";

export const taxFormNames = { w9: "W-9", w8ben: "W-8BEN", w8bene: "W-8BEN-E" } as const;
export const taxFormTypes = z.enum(["w9", "w8ben", "w8bene"], {
  errorMap: () => ({ message: "Choose W-9, W-8BEN or W-8BEN-E." }),
});
export type TaxForm = z.infer<typeof taxFormTypes>;
export const defaultTaxForm: TaxForm = "w9";

export function taxFormName(type?: TaxForm | "none") {
  return type && type !== "none" ? taxFormNames[type] : "Tax form";
}

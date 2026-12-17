import type { workspace } from "./session";
import { readPages } from "./read-pages";
import { defaultTaxForm, type TaxForm } from "./tax-forms";

type Workspace = Awaited<ReturnType<typeof workspace>>;
type Payee = {
  id: string;
  primary_handle: string;
  legal_name: string;
  tax_form_type: TaxForm | "none";
};
type Identity = { id: string; handle: string };

// New payees share the creator UUID. Older payees have independent IDs and
// can only be matched by a unique primary handle within the same agency.
export async function payeeForms({ db, orgId }: Pick<Workspace, "db" | "orgId">) {
  const payees = await readPages<Payee>((from, to) => db.from("legal_payees")
    .select("id,primary_handle,legal_name,tax_form_type", { count: "exact" })
    .eq("org_id", orgId).order("id").range(from, to));
  const ids = new Map(payees.map(p => [p.id, p]));
  const handles = new Map<string, Payee | null>();
  for (const p of payees) handles.set(p.primary_handle, handles.has(p.primary_handle) ? null : p);
  function find(c: Identity) {
    return ids.get(c.id) ?? handles.get(c.handle);
  }
  function type(c: Identity) {
    const form = find(c)?.tax_form_type;
    return form && form !== "none" ? form : defaultTaxForm;
  }
  return { find, type };
}

type RecordToSave = Identity & {
  display_name: string;
  tax_form_type: TaxForm;
  w9_status: "missing" | "pending" | "verified";
  previousHandle?: string;
  alreadyVerified?: boolean;
};

export async function savePayeeForms(context: Workspace, forms: Awaited<ReturnType<typeof payeeForms>>, rows: RecordToSave[]) {
  const values = rows.map(row => {
    const existing = forms.find({ id: row.id, handle: row.previousHandle ?? row.handle });
    return {
      id: existing?.id ?? row.id,
      org_id: context.orgId,
      primary_handle: row.handle,
      legal_name: existing?.legal_name ?? row.display_name,
      tax_form_type: row.tax_form_type,
      tax_form_status: row.w9_status,
    };
  });
  const { error } = await context.db.from("legal_payees").upsert(values, { onConflict: "id" });
  if (error) return false;
  // A failed form write must never make a creator eligible for a payout.
  const verified = rows.filter(row => row.w9_status === "verified" && !row.alreadyVerified).map(row => row.id);
  if (!verified.length) return true;
  const result = await context.db.from("creators").update({ w9_status: "verified" })
    .eq("org_id", context.orgId).eq("owner_user_id", context.user.id)
    .eq("w9_status", "missing").in("id", verified).select("id");
  return !result.error && result.data?.length === verified.length;
}

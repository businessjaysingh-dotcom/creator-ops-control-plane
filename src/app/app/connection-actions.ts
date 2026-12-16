"use server";

import { revalidatePath } from "next/cache";
import { saveConnection } from "@/lib/org-connections";

export async function changeConnection(form: FormData) {
  const result = await saveConnection(form);
  if (!result.error) revalidatePath("/app", "layout");
  return result;
}

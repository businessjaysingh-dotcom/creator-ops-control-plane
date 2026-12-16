// PostgREST can cap a response below the requested size. Never display partial totals.
export async function readPages<T>(load: (from: number, to: number) => PromiseLike<{
  data: T[] | null; count: number | null; error: unknown;
}>) {
  const rows: T[] = [];
  let total: number | null = null;
  do {
    const page = await load(rows.length, rows.length + 499);
    if (page.error || !page.data || page.count === null || (total !== null && total !== page.count)) {
      throw new Error("Could not load a consistent workspace snapshot.", { cause: page.error });
    }
    total = page.count;
    if (!page.data.length && rows.length < total) throw new Error("Incomplete workspace data.");
    rows.push(...page.data);
  } while (rows.length < total);
  if (rows.length !== total) throw new Error("Unexpected workspace row count.");
  return rows;
}

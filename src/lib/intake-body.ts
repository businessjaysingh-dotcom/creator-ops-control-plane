// Video bytes go directly to R2. Both public routes accept only small JSON metadata.
export async function intakeBody(
  request: Request,
  maxBytes: number,
): Promise<{ data: unknown } | { error: Response }> {
  const reject = (status: number, error: string) => ({
    error: Response.json({ error }, { status }),
  });
  const type = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (type !== "application/json")
    return reject(415, "Send JSON metadata only.");
  const tooLarge = () => reject(413, "Submission metadata is too large.");
  if (Number(request.headers.get("content-length")) > maxBytes)
    return tooLarge();
  const reader = request.body?.getReader();
  if (!reader) return reject(400, "Missing request body.");
  const bytes = new Uint8Array(maxBytes);
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.byteLength > maxBytes) {
        void reader.cancel().catch(() => {});
        return tooLarge();
      }
      bytes.set(value, size);
      size += value.byteLength;
    }
    const data: unknown = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, size)),
    );
    return { data };
  } catch {
    return reject(400, "Invalid JSON metadata.");
  } finally {
    reader.releaseLock();
  }
}

// Shared request boundary for both public and authenticated Edge intake.
export const MAX_EDGE_BODY_BYTES = 8192;

export class EdgeIntakeError extends Error {
  constructor(public readonly code: "request_too_large" | "invalid_json" | "idempotency_conflict" | "interaction_recovery_required", public readonly status: number) {
    super(code);
  }
}

export async function readEdgeJson(request: Request): Promise<unknown> {
  const declared = request.headers.get("content-length");
  if (declared !== null && Number(declared) > MAX_EDGE_BODY_BYTES) {
    throw new EdgeIntakeError("request_too_large", 413);
  }
  const reader = request.body?.getReader();
  if (!reader) throw new EdgeIntakeError("invalid_json", 400);
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let text = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_EDGE_BODY_BYTES) {
        void reader.cancel().catch(() => undefined);
        throw new EdgeIntakeError("request_too_large", 413);
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    const result: unknown = JSON.parse(text);
    if (result === null || typeof result !== "object" || Array.isArray(result)) {
      throw new EdgeIntakeError("invalid_json", 400);
    }
    return result;
  } catch (error) {
    if (error instanceof EdgeIntakeError) throw error;
    void reader.cancel().catch(() => undefined);
    throw new EdgeIntakeError("invalid_json", 400);
  } finally {
    reader.releaseLock();
  }
}

export function normalizeEdgeOrigin(value: string): string {
  try {
    const url = new URL(value);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return "";
    if (url.pathname !== "/" || url.search || url.hash || url.username || url.password) return "";
    return url.origin;
  } catch { return ""; }
}

export function publicEdgeReceipt(reference: string, duplicate: boolean) {
  return { received: true, duplicate, reference, status: "received", message: "Your request was received by the business." };
}

// Shared request boundary for both public and authenticated Edge intake.
export const MAX_EDGE_BODY_BYTES = 8192;

export type EdgeIntakeErrorCode =
  | "request_too_large"
  | "invalid_json"
  | "idempotency_conflict"
  | "interaction_in_progress"
  | "interaction_recovery_required"
  | "installation_unavailable"
  | "forbidden"
  | "invalid_customer_intake";

export class EdgeIntakeError extends Error {
  constructor(public readonly code: EdgeIntakeErrorCode, public readonly status: number) {
    super(code);
  }
}

// SQLSTATEs raised by the public.edge_intake_* functions
// (supabase/migrations/20261207020000_edge_intake_processing_state.sql).
export function edgeIntakeErrorFromSqlState(sqlState: string | undefined): EdgeIntakeError | null {
  switch (sqlState) {
    case "QE409": return new EdgeIntakeError("idempotency_conflict", 409);
    case "QE410": return new EdgeIntakeError("installation_unavailable", 404);
    case "QE423": return new EdgeIntakeError("interaction_in_progress", 409);
    default: return null;
  }
}

// Fixed, non-disclosing messages for intake outcomes that are not a fresh receipt.
export const EDGE_INTAKE_ERROR_MESSAGES: Record<EdgeIntakeErrorCode, string> = {
  request_too_large: "Request is too large.",
  invalid_json: "Request body must be valid JSON.",
  idempotency_conflict: "This request identifier cannot be reused.",
  interaction_in_progress: "This request is still being processed. Retry shortly with the same request identifier.",
  interaction_recovery_required: "This request could not be processed and has been held for review.",
  installation_unavailable: "This Edge installation is unavailable.",
  forbidden: "You are not a member of this workspace.",
  invalid_customer_intake: "The customer request is invalid.",
};

/**
 * The only header trusted for the client network address.
 *
 * Hosted Supabase Edge Functions are reached through Cloudflare. Cloudflare sets
 * CF-Connecting-IP on traffic from its edge to the origin to the address that connected
 * to Cloudflare, as a single IP (https://developers.cloudflare.com/fundamentals/reference/http-headers/).
 * X-Forwarded-For is NOT trusted: Cloudflare appends to any client-supplied value, so its
 * left-most entry is attacker-controlled. Forwarded, X-Real-IP, True-Client-IP and
 * X-Forwarded-Host are likewise ignored. A missing or malformed value yields null and the
 * request is counted in one shared "unattributed" client bucket; the installation-wide
 * limit applies regardless. That the hosted gateway preserves this header for Edge
 * Functions is not verified from this repository (see docs/06_EDGE_ARCHITECTURE.md).
 */
export const TRUSTED_CLIENT_IP_HEADER = "cf-connecting-ip";

const IPV4 = /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

export function trustedClientAddress(headers: Headers): string | null {
  const value = headers.get(TRUSTED_CLIENT_IP_HEADER)?.trim() ?? "";
  if (IPV4.test(value)) return value;
  if (value.length > 2 && value.length <= 45 && value.includes(":") && /^[0-9a-f:.]+$/i.test(value)) {
    try {
      return new URL(`http://[${value}]/`).hostname;
    } catch {
      return null;
    }
  }
  return null;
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

// The browser-set Origin header is compared to the installation allowlist as a CORS and
// defense-in-depth control only. It is never derived from proxy headers (X-Forwarded-Host,
// Forwarded, Referer) and, because non-browser clients can send any value, it confers no
// authority on its own.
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

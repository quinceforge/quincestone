// Typed failure for Deal Graph commands. The SQLSTATE `code` comes from PostgREST's JSON
// error body and is what callers branch on; the message is for people.
export class DealCommandError extends Error {
  constructor(message: string, readonly status: number, readonly code: string | null) {
    super(message);
    this.name = "DealCommandError";
  }
}

export function parseCommandError(status: number, detail: string): DealCommandError {
  let code: string | null = null;
  let message = detail;
  try {
    const parsed = JSON.parse(detail) as { code?: unknown; message?: unknown };
    if (typeof parsed.code === "string") code = parsed.code;
    if (typeof parsed.message === "string") message = parsed.message;
  } catch {}
  return new DealCommandError(`Deal Graph write failed (${status})${message ? `: ${message.slice(0, 240)}` : "."}`, status, code);
}

// SQLSTATEs raised by the QDE commands (20261207030000_qde_negotiation_integrity.sql).
export function commandErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof DealCommandError) {
    if (error.code === "40001") return "This offer changed since you opened it. Refresh and review the latest version before acting.";
    if (error.code === "42501") return "You are not authorized to take this action on this deal.";
  }
  if (error instanceof DealCommandError && error.code === "55000") return "Review the latest deal and outstanding decisions before continuing.";
  return fallback;
}

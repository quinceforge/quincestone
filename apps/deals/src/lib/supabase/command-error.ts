// Never show upstream PostgREST messages, details, hints, or transport errors.
// SQLSTATE is useful for known decisions; accept only explicitly supported codes.
const knownCodes = new Set([
  "40001", "42501", "23505", "23514", "22003", "22023", "22P02",
  "55000", "42883", "PGRST202",
]);

function publicMessage(status: number, code: string | null): string {
  if (status === 401) return "Sign in again before taking this action.";
  if (code === "42501" || status === 403) return "You are not authorized to take this action on this deal.";
  if (code === "40001") return "This offer changed since you opened it. Refresh and review the latest version before acting.";
  if (code === "23505" || status === 409) return "This record changed or already exists. Refresh before trying again.";
  if (code === "55000") return "This deal is not in a state that permits this action.";
  if (code === "42883" || code === "PGRST202") return "This Deals command is not available.";
  if (code === "23514" || code === "22003" || code === "22023" || code === "22P02") return "The command contains invalid values. Review the form before trying again.";
  if (status === 429) return "Too many requests. Wait before trying again.";
  return "The Deals command could not be confirmed. Refresh and inspect the record before retrying.";
}

export class DealCommandError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(status: number, code: string | null = null) {
    const safeCode = code && knownCodes.has(code) ? code : null;
    super(publicMessage(status, safeCode));
    this.name = "DealCommandError";
    this.status = status;
    this.code = safeCode;
  }
}

export function parseCommandError(status: number, detail: string): DealCommandError {
  let code: string | null = null;
  // Only the allowlisted SQLSTATE is retained; never retain the provider body.
  if (detail.length <= 8192) {
    try {
      const value: unknown = JSON.parse(detail);
      if (value && typeof value === "object" && !Array.isArray(value) && "code" in value && typeof value.code === "string" && knownCodes.has(value.code)) code = value.code;
    } catch { /* malformed or non-JSON provider failures stay generic */ }
  }
  return new DealCommandError(status, code);
}

export function commandErrorMessage(error: unknown, fallback: string): string {
  return error instanceof DealCommandError ? publicMessage(error.status, error.code) : fallback;
}

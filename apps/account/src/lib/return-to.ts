import { QUINCESTONE_SURFACE_ORIGINS, isReturnSurface, resolveReturnDestination, safeRelativePath, type ReturnSurface } from "@quincestone/types/auth";

export type CallbackErrorCode = "missing_callback_code" | "callback_failed";

const CALLBACK_ERROR_MESSAGES: Record<CallbackErrorCode, string> = {
  missing_callback_code: "This sign-in or verification link is incomplete. Please request a new link and try again.",
  callback_failed: "This sign-in or verification link could not be completed. It may have expired; please try again.",
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined | null): string | null {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
}

export interface AuthReturn {
  returnTo: ReturnSurface | null;
  next: string | null;
}

/**
 * Reads the return intent Account accepts: a named surface (return_to) and a
 * same-origin path on that surface (next; legacy name continue). Anything that is
 * not allowlisted is dropped here, before it reaches a form or an email link.
 */
export function readAuthReturn(params: SearchParams | URLSearchParams): AuthReturn {
  const get = (name: string) => (params instanceof URLSearchParams ? params.get(name) : first(params[name]));
  const rawReturnTo = get("return_to");
  const returnTo = isReturnSurface(rawReturnTo) ? rawReturnTo : null;
  const origin = QUINCESTONE_SURFACE_ORIGINS[returnTo ?? "account"];
  const next = safeRelativePath(get("next") ?? get("continue"), origin);
  return { returnTo, next };
}

/**
 * Where to send a person after authentication. Account paths stay relative so
 * local and preview hosts work; other surfaces resolve to their canonical origin.
 */
export function accountRedirectTarget(input: { returnTo?: string | null; next?: string | null }): string {
  const resolved = resolveReturnDestination(input, { fallback: "account", allowLoopback: process.env.NODE_ENV !== "production" });
  if (resolved.surface !== "account") return resolved.url;
  const url = new URL(resolved.url);
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Query string that carries a validated return intent between Account pages and email links. */
export function authReturnQuery(intent: AuthReturn): string {
  const query = new URLSearchParams();
  if (intent.returnTo) query.set("return_to", intent.returnTo);
  if (intent.next) query.set("next", intent.next);
  const value = query.toString();
  return value ? `?${value}` : "";
}

export function callbackErrorMessage(value: string | null | undefined): string {
  if (value === "missing_callback_code" || value === "callback_failed") return CALLBACK_ERROR_MESSAGES[value];
  return "";
}

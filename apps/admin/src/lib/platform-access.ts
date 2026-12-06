// Pure platform-access decisions shared by the Admin proxy, pages, actions and API routes.
// The database (public.platform_session_authority) is the authority; this module only
// interprets its answer and fails closed on anything it does not recognise.

export type PlatformRole = "admin" | "operator";

export type SessionAuthority = {
  role: PlatformRole | null;
  aal: string;
  admin: boolean;
  operator: boolean;
};

export type PlatformAccess =
  | { status: "authorized"; role: PlatformRole }
  | { status: "unauthenticated" }
  | { status: "mfa_required"; role: PlatformRole }
  | { status: "forbidden" };

export type PlatformAuthorityCode = "Unauthenticated" | "MfaRequired" | "Forbidden";

export function parseSessionAuthority(value: unknown): SessionAuthority | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const role = record.role === "admin" || record.role === "operator" ? record.role : record.role === null ? null : undefined;
  if (role === undefined || typeof record.aal !== "string" || typeof record.admin !== "boolean" || typeof record.operator !== "boolean") return null;
  return { role, aal: record.aal, admin: record.admin, operator: record.operator };
}

export function decidePlatformAccess(input: { authenticated: boolean; authority: unknown }, required: PlatformRole): PlatformAccess {
  if (!input.authenticated) return { status: "unauthenticated" };
  const authority = parseSessionAuthority(input.authority);
  if (!authority || authority.role === null) return { status: "forbidden" };
  if (required === "admin" && authority.role !== "admin") return { status: "forbidden" };
  if (authority.aal !== "aal2") return { status: "mfa_required", role: authority.role };
  const granted = required === "admin" ? authority.admin : authority.operator;
  return granted ? { status: "authorized", role: authority.role } : { status: "forbidden" };
}

export function authorityCode(access: PlatformAccess): PlatformAuthorityCode | null {
  if (access.status === "authorized") return null;
  if (access.status === "unauthenticated") return "Unauthenticated";
  if (access.status === "mfa_required") return "MfaRequired";
  return "Forbidden";
}

export function authorityHttpError(code: string): { status: 401 | 403; error: "unauthenticated" | "mfa_required" | "forbidden" } {
  if (code === "Unauthenticated") return { status: 401, error: "unauthenticated" };
  if (code === "MfaRequired") return { status: 403, error: "mfa_required" };
  return { status: 403, error: "forbidden" };
}

const AUTH_FLOW_PATHS = ["/sign-in", "/mfa", "/sign-out"];

export function isAuthFlowPath(pathname: string) {
  return AUTH_FLOW_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

// Only same-origin Admin paths outside the authentication flow are valid destinations.
export function safeAdminPath(value: unknown, fallback = "/"): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 512) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 32 || code === 127) return fallback;
  }
  try {
    const base = "https://admin.invalid";
    const url = new URL(value, base);
    if (url.origin !== base || isAuthFlowPath(url.pathname)) return fallback;
    return `${url.pathname}${url.search}`;
  } catch {
    return fallback;
  }
}

export function withNext(base: "/sign-in" | "/mfa", next: string, extra: Record<string, string> = {}) {
  const params = new URLSearchParams(extra);
  const destination = safeAdminPath(next);
  if (destination !== "/") params.set("next", destination);
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

// Proxy routing: unauthenticated requests go to sign-in; a platform role holder in an
// aal1 session goes to MFA step-up. Everything else proceeds to server-side checks,
// which fail closed. API routes answer with status codes instead of redirects.
export function proxyRedirect(input: { pathname: string; search: string; authenticated: boolean; authority: unknown }): string | null {
  if (isAuthFlowPath(input.pathname) || input.pathname.startsWith("/api/")) return null;
  const next = `${input.pathname}${input.search}`;
  if (!input.authenticated) return withNext("/sign-in", next);
  const authority = parseSessionAuthority(input.authority);
  if (authority?.role && authority.aal !== "aal2") return withNext("/mfa", next);
  return null;
}

export function parseTotpCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.replace(/\s+/g, "");
  return /^[0-9]{6}$/.test(code) ? code : null;
}

const SIGN_IN_ERRORS: Record<string, string> = {
  invalid: "Those credentials were not accepted.",
  missing: "Enter your email and password.",
  unavailable: "Sign in is unavailable. Try again later.",
};

const MFA_ERRORS: Record<string, string> = {
  code: "That code was not accepted. Enter the current six-digit code from your authenticator app.",
  unavailable: "Multi-factor verification is unavailable. Try again later.",
};

function lookup(messages: Record<string, string>, value: unknown) {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(messages, value) ? messages[value] : null;
}

export function signInErrorMessage(value: unknown) {
  return lookup(SIGN_IN_ERRORS, value);
}

export function mfaErrorMessage(value: unknown) {
  return lookup(MFA_ERRORS, value);
}

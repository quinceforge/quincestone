/**
 * Shared Quincestone authentication contracts.
 *
 * Supabase Auth is the only identity provider. These contracts describe what every
 * surface may derive from an authenticated Supabase session and how surfaces hand a
 * person back to each other. None of them grants workspace, commercial or platform
 * authority: that is decided by the database (RLS and authority RPCs).
 *
 * Pure functions only, so the module is safe in server, edge and browser bundles.
 */

/** Authenticator assurance level carried in the Supabase access token `aal` claim. */
export type AuthenticatorAssuranceLevel = "aal1" | "aal2";

/** The identity facts a surface may rely on after server-side verification. */
export interface QuincestoneSession {
  userId: string;
  email: string | null;
  /** Supabase Auth confirmed the email address (auth.users.email_confirmed_at). */
  emailVerified: boolean;
  aal: AuthenticatorAssuranceLevel;
  /** Supabase Auth session id (`session_id` claim). Keys server-side session state. */
  sessionId: string | null;
  /** Access token expiry, epoch seconds. */
  expiresAt: number | null;
  /** Authentication methods recorded in the `amr` claim, e.g. password, otp, totp, recovery. */
  methods: string[];
}

/** Subset of a verified Supabase user (from auth.getUser()). */
export interface VerifiedAuthUser {
  id: string;
  email?: string | null;
  email_confirmed_at?: string | null;
}

/** Subset of verified access token claims (from auth.getClaims()). */
export interface AccessTokenClaims {
  sub?: unknown;
  aal?: unknown;
  session_id?: unknown;
  exp?: unknown;
  amr?: unknown;
}

export function parseAal(value: unknown): AuthenticatorAssuranceLevel {
  return value === "aal2" ? "aal2" : "aal1";
}

export function meetsAal(current: AuthenticatorAssuranceLevel, required: AuthenticatorAssuranceLevel): boolean {
  return required === "aal1" || current === "aal2";
}

function parseMethods(amr: unknown): string[] {
  if (!Array.isArray(amr)) return [];
  return amr.flatMap((entry) => {
    if (typeof entry === "string") return [entry];
    if (entry && typeof entry === "object" && typeof (entry as { method?: unknown }).method === "string") {
      return [(entry as { method: string }).method];
    }
    return [];
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Builds the session shape from a user verified by the Auth server and the claims
 * of the same access token. Claims for a different subject are ignored.
 */
export function toQuincestoneSession(user: VerifiedAuthUser, claims: AccessTokenClaims | null | undefined): QuincestoneSession {
  const sameSubject = claims?.sub === user.id;
  const sessionId = sameSubject && typeof claims?.session_id === "string" && UUID.test(claims.session_id) ? claims.session_id : null;
  const expiresAt = sameSubject && typeof claims?.exp === "number" && Number.isFinite(claims.exp) ? claims.exp : null;
  return {
    userId: user.id,
    email: user.email ? user.email.toLowerCase() : null,
    emailVerified: Boolean(user.email && user.email_confirmed_at),
    aal: sameSubject ? parseAal(claims?.aal) : "aal1",
    sessionId,
    expiresAt,
    methods: sameSubject ? parseMethods(claims?.amr) : [],
  };
}

/** A session established by a password-recovery link. */
export function isRecoverySession(session: Pick<QuincestoneSession, "methods">): boolean {
  return session.methods.includes("recovery");
}

export type WorkspaceAccessDenial = "unauthenticated" | "email_unverified" | "aal2_required";
export type WorkspaceAccessDecision = { allowed: true } | { allowed: false; reason: WorkspaceAccessDenial };

/**
 * Identity preconditions for any workspace action. Membership and role are decided
 * by the database; this only answers whether the session may ask.
 */
export function workspaceIdentityDecision(
  session: QuincestoneSession | null,
  policy: { mfaRequired?: boolean } = {},
): WorkspaceAccessDecision {
  if (!session) return { allowed: false, reason: "unauthenticated" };
  if (!session.emailVerified) return { allowed: false, reason: "email_unverified" };
  if (policy.mfaRequired && !meetsAal(session.aal, "aal2")) return { allowed: false, reason: "aal2_required" };
  return { allowed: true };
}

/* ------------------------------------------------------------------------ */
/* Return destinations                                                       */
/* ------------------------------------------------------------------------ */

/**
 * Canonical origins a person may be returned to after authentication. The Deals
 * origin follows the documented domain contract (QuincestoneDeal.app); its
 * attachment is not verified, so an unknown Deals host simply fails closed.
 */
export const QUINCESTONE_SURFACE_ORIGINS = {
  account: "https://account.quincestone.com",
  app: "https://app.quincestone.com",
  shop: "https://shop.quincestone.com",
  deals: "https://quincestonedeal.app",
} as const;

export type ReturnSurface = keyof typeof QUINCESTONE_SURFACE_ORIGINS;

export function isReturnSurface(value: unknown): value is ReturnSurface {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(QUINCESTONE_SURFACE_ORIGINS, value);
}

export interface ReturnDestinationOptions {
  /** Surface used when the request names nothing valid. */
  fallback: ReturnSurface;
  /** Surfaces this caller may return to. Defaults to every Quincestone surface. */
  allowedSurfaces?: readonly ReturnSurface[];
  /** Optional per-surface path rule, e.g. Business OS only returns into known areas. */
  allowPath?: (surface: ReturnSurface, pathname: string) => boolean;
  /**
   * Local development only: accept http://localhost and http://127.0.0.1 origins.
   * Never enable in production builds.
   */
  allowLoopback?: boolean;
}

export interface ResolvedReturnDestination {
  surface: ReturnSurface | "loopback";
  url: string;
}

// Control characters, whitespace and backslashes have no place in a return path
// and are how browsers are tricked into treating a path as an authority.
const UNSAFE_CHARACTERS = /[\u0000-\u0020\u007f-\u00a0\u1680\u2000-\u200f\u2028-\u202f\u205f-\u2060\u3000\ufeff\\]/;
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function surfaceForOrigin(origin: string, allowed: readonly ReturnSurface[]): ReturnSurface | null {
  for (const surface of allowed) {
    if (QUINCESTONE_SURFACE_ORIGINS[surface] === origin) return surface;
  }
  return null;
}

/**
 * Returns a same-origin path (pathname + search + hash) for `value`, or null when
 * the value is not a plain absolute path on `origin`.
 */
export function safeRelativePath(value: string | null | undefined, origin: string): string | null {
  if (typeof value !== "string" || value.length === 0 || value.length > 2048) return null;
  if (!value.startsWith("/") || value.startsWith("//") || UNSAFE_CHARACTERS.test(value)) return null;
  try {
    const parsed = new URL(value, origin);
    if (parsed.origin !== new URL(origin).origin) return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

function parseAbsolute(value: string, options: ReturnDestinationOptions, allowed: readonly ReturnSurface[]): ResolvedReturnDestination | null {
  if (UNSAFE_CHARACTERS.test(value) || value.length > 2048) return null;
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }
  if (parsed.username || parsed.password) return null;
  if (parsed.protocol === "https:") {
    const surface = surfaceForOrigin(parsed.origin, allowed);
    if (!surface) return null;
    if (options.allowPath && !options.allowPath(surface, parsed.pathname)) return null;
    return { surface, url: parsed.toString() };
  }
  if (options.allowLoopback && parsed.protocol === "http:" && LOOPBACK_HOSTS.has(parsed.hostname)) {
    return { surface: "loopback", url: parsed.toString() };
  }
  return null;
}

/**
 * The single return-destination validator for Account, Shop, Business OS and Deals.
 *
 * Accepts either a named surface (`returnTo=shop`) with an optional relative
 * continuation (`next=/bag`), or an absolute URL whose origin is exactly an
 * allowlisted Quincestone origin. Anything else resolves to the fallback surface's
 * root. It never returns a URL outside the allowlist.
 */
export function resolveReturnDestination(
  input: { returnTo?: string | null; next?: string | null },
  options: ReturnDestinationOptions,
): ResolvedReturnDestination {
  const allowed = options.allowedSurfaces ?? (Object.keys(QUINCESTONE_SURFACE_ORIGINS) as ReturnSurface[]);
  const fallbackSurface = allowed.includes(options.fallback) ? options.fallback : allowed[0];
  if (!fallbackSurface) throw new Error("resolveReturnDestination requires at least one allowed surface.");
  const fallback = { surface: fallbackSurface, url: `${QUINCESTONE_SURFACE_ORIGINS[fallbackSurface]}/` };

  const returnTo = typeof input.returnTo === "string" ? input.returnTo.trim() : "";
  const next = typeof input.next === "string" ? input.next : null;

  let surface: ReturnSurface = fallbackSurface;
  if (returnTo) {
    if (isReturnSurface(returnTo)) {
      if (!allowed.includes(returnTo)) return fallback;
      surface = returnTo;
    } else {
      return parseAbsolute(returnTo, options, allowed) ?? fallback;
    }
  } else if (next && !next.startsWith("/")) {
    return parseAbsolute(next, options, allowed) ?? fallback;
  }

  const origin = QUINCESTONE_SURFACE_ORIGINS[surface];
  const path = safeRelativePath(next, origin);
  if (!path) return { surface, url: `${origin}/` };
  const pathname = new URL(path, origin).pathname;
  if (options.allowPath && !options.allowPath(surface, pathname)) return { surface, url: `${origin}/` };
  return { surface, url: new URL(path, origin).toString() };
}

/** Builds an Account sign-in URL that returns to `surface` at `path`. */
export function accountSignInUrl(surface: ReturnSurface, path?: string | null, page: "sign-in" | "sign-up" = "sign-in"): string {
  const url = new URL(`/${page}`, QUINCESTONE_SURFACE_ORIGINS.account);
  url.searchParams.set("return_to", surface);
  const safePath = safeRelativePath(path, QUINCESTONE_SURFACE_ORIGINS[surface]);
  if (safePath && safePath !== "/") url.searchParams.set("next", safePath);
  return url.toString();
}

/* ------------------------------------------------------------------------ */
/* Cookies                                                                   */
/* ------------------------------------------------------------------------ */

/** Parent domain shared by account, app, shop and admin. Deals is a different site. */
export const QUINCESTONE_COOKIE_DOMAIN = ".quincestone.com";

export interface AuthCookieOptions {
  domain?: string;
  path: "/";
  secure: boolean;
  httpOnly: true;
  sameSite: "lax";
}

function hostnameOf(host: string | null | undefined): string {
  if (!host) return "";
  const value = host.trim().toLowerCase();
  if (value.startsWith("[")) return value.slice(0, value.indexOf("]") + 1);
  return value.split(":")[0] ?? "";
}

/**
 * Cookie options for Supabase Auth session cookies set by a server on `host`.
 *
 * On quincestone.com hosts the cookie is scoped to .quincestone.com so Account,
 * Business OS, Shop and Admin share one Supabase session. Everywhere else
 * (Deals, previews) it stays host-only. Always httpOnly and SameSite=Lax; Secure
 * except on plain-http loopback during local development.
 */
export function authCookieOptions(host: string | null | undefined): AuthCookieOptions {
  const hostname = hostnameOf(host);
  const loopback = LOOPBACK_HOSTS.has(hostname);
  const shared = hostname === "quincestone.com" || hostname.endsWith(".quincestone.com");
  return {
    ...(shared ? { domain: QUINCESTONE_COOKIE_DOMAIN } : {}),
    path: "/",
    secure: !loopback,
    httpOnly: true,
    sameSite: "lax",
  };
}

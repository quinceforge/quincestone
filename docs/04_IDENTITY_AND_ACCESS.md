# Quincestone: Identity and Access

Supabase Auth is the currently inspected identity provider. No alternative identity provider is a canonical migration target without a separate architecture decision and verified cutover plan. The reference study in [reference-engineering/identity.md](reference-engineering/identity.md) explains why Logto, ZITADEL, SuperTokens, Ory and OpenFGA are studied and not adopted.

All Quincestone surfaces use this single identity authority in the canonical `quincestone` project. Products may own distinct relationship experiences and authorization rules, but must not create competing person identities. One authenticated identity can be related to Shop, Deals, and one or more workspaces through canonical identifiers and separately authorized relationships.

## Identity is not authority

1. Authentication establishes the person.
2. Quincestone Account exposes that person's profile and relationship.
3. Business OS access requires a server-authoritative workspace-membership lookup.
4. Role and policy constrain actions within that workspace.
5. Quincestone Admin requires separate platform-operator authorization.

Safe return destinations may reconnect Account to Shop, Deals or Business OS. A return URL cannot elevate authority and must be allowlisted.

Browser-supplied workspace IDs, user IDs, roles and admin claims are selectors or untrusted input. Server authorization and RLS decide access.

## Shared contract

`@quincestone/types/auth` (`packages/types/src/auth.ts`) is the one implementation of the identity contract used by Account, Business OS, Shop and Deals. It is pure TypeScript with no credentials, so it is safe on both sides of the server/client boundary.

| Export | Purpose |
|---|---|
| `toQuincestoneSession`, `parseAal`, `meetsAal`, `isRecoverySession` | Normalized session built from a server-verified user (`auth.getUser()`) and access-token claims (`auth.getClaims()`). |
| `workspaceIdentityDecision` | Mirrors the database rule: a workspace needs an authenticated, email-verified identity, and aal2 when the workspace requires MFA. The database remains the authority. |
| `QUINCESTONE_SURFACE_ORIGINS`, `resolveReturnDestination`, `safeRelativePath`, `accountSignInUrl` | Return-destination allowlist. |
| `authCookieOptions`, `QUINCESTONE_COOKIE_DOMAIN` | Session cookie scope. |

## Cross-application continuity

```mermaid
sequenceDiagram
  participant P as Person
  participant S as Shop or Business OS
  participant A as Account
  participant G as Supabase Auth
  P->>S: Opens protected page
  S->>A: Redirect to /sign-in?return_to=app&next=/business/acme
  P->>A: Submits credentials (server action)
  A->>G: signInWithPassword
  G-->>A: Session
  A-->>P: Set-Cookie on .quincestone.com, redirect to allowlisted destination
  P->>S: Returns with the shared cookie
  S->>G: getUser verifies the session
```

- **Account owns authentication.** `account.quincestone.com` hosts sign-in, sign-up, email verification, recovery and session management. Business OS `/sign-in`, `/sign-up`, `/forgot-password` and `/update-password` are server redirects to Account. Shop links to Account with `return_to=shop` and the current path.
- **Cookies.** On hosts under `quincestone.com` the Supabase session cookie is scoped to `.quincestone.com`, so Account, Shop and Business OS share one session. Every other host (Deals, previews, local development) receives a host-only cookie. Cookies are always `httpOnly` and `SameSite=Lax`, and `Secure` except on plain-http loopback.
- **Server-only auth flows.** Because the session cookie is `httpOnly`, browser Supabase clients cannot read it. Every Account auth flow is a server action; the browser Supabase clients in Account and Business OS were removed.
- **Return destinations.** `return_to` names a surface (`account`, `app`, `shop`, `deals`) or is an absolute URL whose origin exactly matches one of them. `next` must be a same-origin relative path: protocol-relative URLs, backslashes, whitespace and control characters are rejected, as are absolute URLs carrying credentials. Business OS further limits `next` to `/account`, `/business/`, `/dashboard`, `/onboarding` and `/invitations/accept`. Anything else falls back to the surface root. Supabase Auth's redirect allowlist is a second, independent check on email links.
- **Deals is a separate site.** `quincestonedeal.app` cannot read a `.quincestone.com` cookie. Deals signs the same Supabase identity in on its own host (host-only cookie) and links to Account for sign-up and recovery. Cross-site SSO is DEFERRED. The `quincestonedeal.app` origin in the allowlist comes from the domain contract; its attachment is unverified.

## Sessions, refresh and revocation

- Each surface's `proxy.ts` runs the `@supabase/ssr` middleware pattern on every request: it refreshes the access token and calls `auth.getUser()`, which asks Supabase Auth to validate the session. A revoked session is rejected on the next request.
- **Sign out** (`scope: "local"`) ends the current session. **Sign out everywhere** (`scope: "global"`) revokes every session of the identity across devices and surfaces. Account's security page and the Business OS account menu expose it.
- **Password recovery.** The recovery email returns through Account `/callback`, which exchanges the one-time code for a recovery session. `/reset-password` accepts a new password only from a session whose `amr` includes `recovery`, then revokes every other session (`scope: "others"`). The `recovery` AMR value follows GoTrue behaviour and is not yet verified end to end on the hosted project.

## Email verification

Workspace authority requires a verified email. `private.caller_verified_email()` reads `auth.users.email_confirmed_at` for the caller. It gates workspace creation (`workspaces_insert_creator`), session selection (`select_workspace`, re-checked by `current_workspace`), role changes and invitation create/accept. The RLS membership helpers themselves enforce membership and MFA, not email verification. Unverified people keep their individual Account.

## Multi-factor authentication

- `workspaces.mfa_required` is a per-workspace policy. When it is true, `private.is_workspace_member`, `is_workspace_admin` and `is_workspace_owner` admit only sessions whose JWT `aal` claim is `aal2`, so every RLS policy built on them enforces MFA without being rewritten.
- Only an owner at aal2 may change the MFA policy (`workspaces_guard_mfa_policy`), so an owner cannot lock the workspace without having MFA themselves, and a compromised aal1 session cannot switch it off.
- **Enrolment UI: PLANNED.** Account's security page will use Supabase `auth.mfa.enroll` (TOTP), `challenge` and `verify`, then show factors and allow removal at aal2. Until it ships, enabling `mfa_required` locks out members without a factor.
- **Admin: PLANNED.** Quincestone Admin should adopt `authCookieOptions` and require aal2 for platform operators. Admin code is not changed here because several Admin PRs are open.

## Workspace selection

A session operates one workspace at a time. `public.select_workspace(uuid)` records the choice in `private.workspace_session_selections`, keyed by the JWT `session_id` claim; the table has no API grants. `public.current_workspace()` returns the selection only after re-checking membership, verified email and MFA on every read, so removing a member, raising the MFA policy or signing out makes a stored selection inert. A forged or stale selection never authorizes.

Business OS resolves the selection in `resolveWorkspaceSelection()` (`apps/app/src/lib/workspace-context.ts`). A person with exactly one membership is selected automatically; with several, they choose on `/account/businesses`, which calls `select_workspace` through a server action. Creating a workspace or accepting an invitation selects it.

## Invitations

- `public.create_workspace_invitation` (owners and admins; only owners may invite admins) issues a random token, stores only its SHA-256 hash, and returns the plaintext once. Validity is 1 hour to 30 days, with one pending invitation per email per workspace.
- `public.accept_workspace_invitation` locks the invitation row, requires the caller's verified email to equal the invited email, and records a single outcome. A token cannot be accepted twice, after revocation or after expiry.
- `public.revoke_workspace_invitation` ends a pending invitation.
- Business OS shows the one-time link on `/business/<slug>/members`. Email delivery through Resend is PLANNED; until then an owner shares the link directly. Opening the link never accepts by itself; the signed-in person confirms with a POST.
- The direct admin INSERT policy on `workspace_members` was dropped. Membership is created only by workspace creation or by accepting an invitation.

## Owner protection

`20261207050100_workspace_owner_protection.sql` supersedes the trigger body of `20261205091000_guard_workspace_owner_role.sql`. Every writer, including security definer RPCs, must leave at least one owner; membership identity is immutable; only owners grant, change or remove the owner role. `private.workspace_has_other_owner` locks the remaining owner rows, so two owners demoting each other concurrently cannot both commit. `public.leave_workspace` and `public.set_workspace_member_role` are the supported paths.

## Tenant scope for Deals

`20261207050400_deal_workspace_tenant_scope.sql` adds restrictive policies so a deal can be inserted or moved only into a workspace the caller belongs to.

## Account module consolidation

`apps/app/src/app/account/*` still renders individual Account pages inside Business OS. `apps/account` is the canonical Account surface. Consolidation is PLANNED: once `account.quincestone.com` is VERIFIED in production, Business OS `/account/*` pages redirect to Account, leaving `/account/businesses` as the Business OS workspace chooser.

## Evidence and known gaps

| Item | Status |
|---|---|
| Shared contract and unit tests (`packages/types/src/auth.test.ts`) | IMPLEMENTED |
| Workspace assurance, owner protection, session selection, invitations and deal tenant scope migrations | IMPLEMENTED; replayed by the `database` workflow |
| SQL suites `workspace_authority`, `workspace_tenant_isolation`, `account_customer_return_authority` and the two concurrency suites | IMPLEMENTED; run by the `database` workflow |
| Shared `.quincestone.com` cookie across deployed subdomains | BLOCKED: requires deployed Account, Shop and Business OS on production domains |
| Recovery AMR on hosted Supabase Auth | BLOCKED: requires the hosted project |
| Invitation email delivery (Resend) | PLANNED |
| MFA enrolment UI; Admin aal2 | PLANNED |
| Deals cross-site SSO | DEFERRED |

Findings recorded and not fixed here:

- The email CHECK regexes in `appointment_requests` (`20260812143125`) and `customers` (`20260821152942`) write `\\.` and `\\s` in standard strings. They demand a literal backslash, and the `customers` check rejects any email containing the letter `s`.
- The `deals_select` and `deal_participants` policies recurse (SQLSTATE 42P17). PR #161 addresses it.
- The `events` table has no SELECT grant for `authenticated`.
- At rollout, legacy host-only `sb-*` cookies on `app.quincestone.com` can coexist with the new `.quincestone.com` cookie. A person may need to sign out once.

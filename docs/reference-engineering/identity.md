# Reference engineering: identity, sessions and workspace authorization

This study reads five public identity and authorization systems to extract principles for Quincestone Account, Business OS workspaces, Shop and Deals. The references are studied, not adopted: Supabase Auth in the single `quincestone` Supabase project remains the only identity provider, and Postgres row level security (RLS) helpers remain the enforcement point for workspace authorization. Each section maps an observed principle to the current implementation, its gaps, the proposed correction and the acceptance tests that hold it in place.

Evidence gathered: 2026-12-06

## Logto

### Source and evidence

- https://docs.logto.io/organizations
- https://docs.logto.io/organizations/organization-management
- https://docs.logto.io/end-user-flows/organization-experience/invite-organization-members
- https://docs.logto.io/authorization/organization-template
- https://docs.logto.io/integrate-logto/application-data-structure
- License file: https://raw.githubusercontent.com/logto-io/logto/master/LICENSE

### Observed architecture or workflow

Logto models multi-tenancy as organizations (its generic term for a workspace, team or company), with one organization template that defines the roles and permissions every organization inherits. Invitations are created server-side with an assigned organization role, paired with a one-time token and sent through a configured email connector. An organization can be flagged as requiring MFA: Logto then refuses to issue organization-scoped tokens to members without a configured factor, while sign-in prompting is a separate tenant policy. Applications register redirect URIs, a request with an unregistered URI fails, and the docs describe wildcard patterns as non-standard and to be used with care.

### Transferable principle

- Workspace authority is a separate grant from identity: signing in never implies membership.
- An invitation is a server-issued, role-bound, single-use credential.
- A per-workspace MFA requirement is enforced where workspace access is granted, not only at sign-in.
- Return destinations come from a registered allowlist, preferring exact entries over wildcards.

### Quincestone current implementation

- `workspace_invitations`: token generated server-side, only its SHA-256 hash stored, expiry, single use (row lock plus `accepted_at`), bound to the invitee's confirmed email, accepted through the `accept_workspace_invitation` RPC. IMPLEMENTED.
- `workspaces.mfa_required` is enforced inside `private.is_workspace_member` and `private.is_workspace_admin` by requiring JWT `aal = aal2`, so it applies on every RLS-checked read and write rather than once at a token exchange. IMPLEMENTED.
- One return-destination validator in `@quincestone/types/auth` maps named surfaces (account, app, shop, deals) to fixed https origins, with no wildcard support. IMPLEMENTED.

### Gap

- Invitation email delivery is BLOCKED: Resend is not evidenced, so invitations can be created but not delivered by the product.
- MFA enrolment UI is PLANNED in documentation only, so a member of an `mfa_required` workspace has no in-product path to reach `aal2`.
- The owner, admin and member role set is not documented as a single template that the SQL helpers are tested against.

### Proposed correction

Logto is NOT adopted as infrastructure and no new service is added; Supabase Auth stays the only identity provider. Connect invitation delivery through the existing provider register only after Resend evidence exists, sending the raw token once in the link and never logging it. Build MFA enrolment in Account on Supabase Auth MFA so that `mfa_required` workspaces are usable (PLANNED). Keep one fixed role template for every workspace instead of per-workspace custom roles.

### Implementation evidence

- `packages/types/src/auth.ts` (return-destination validator, AAL helpers)
- `supabase/migrations/20261207050300_workspace_invitations.sql` (`workspace_invitations`, `accept_workspace_invitation`) and `supabase/migrations/20261207050000_workspace_identity_assurance.sql` (`workspaces.mfa_required`, `private.is_workspace_member`, `private.is_workspace_admin`)

### Acceptance tests

- A second acceptance of the same invitation fails; an expired invitation fails; acceptance by a user whose confirmed email differs from the invitee fails; the stored row holds only the hash.
- A member of an `mfa_required` workspace at `aal1` cannot read workspace rows; at `aal2` the same member can.
- The validator rejects unregistered origins, lookalike hosts and wildcard-shaped input.
- Status: tests IMPLEMENTED in `packages/types/src/auth.test.ts` and the SQL suite under `supabase/tests/`; the CI result is recorded in the pull request.

### Licensing and security constraints

The Logto repository LICENSE is MPL-2.0 (file-level copyleft). No Logto code, schema, email template or branding is copied or vendored; this section paraphrases public documentation only. Invitation tokens are bearer secrets, so only hashes are stored and raw tokens must not reach logs, analytics or error reports.

## ZITADEL

### Source and evidence

- https://zitadel.com/docs/concepts/structure/organizations
- https://zitadel.com/docs/concepts/structure/granted_projects
- https://zitadel.com/docs/guides/manage/console/default-settings
- https://zitadel.com/docs/guides/manage/console/applications
- https://zitadel.com/docs/guides/integrate/login-ui/session-validation
- https://zitadel.com/docs/concepts/eventstore/overview
- License files: https://raw.githubusercontent.com/zitadel/zitadel/main/LICENSE and https://raw.githubusercontent.com/zitadel/zitadel/main/LICENSING.md

### Observed architecture or workflow

An instance holds organizations (isolated tenants with their own users), organizations hold projects whose roles are shared by all applications, and project grants delegate selected roles to another organization for self-service assignment. The login policy is an instance default that each organization can override, and it can force MFA for all users or only for locally authenticated users, with separate lifetimes for re-checking each factor. Login V2 can be enabled per application or instance-wide and can be self-hosted at a custom base URL. The session API returns per-factor verification timestamps and an expiration date, and the docs leave it to the consumer to decide whether those factors are sufficient and recent. Redirect URIs must match exactly, with non-https and glob patterns allowed only in an explicit development mode, and all state changes are stored as immutable events in an append-only log that doubles as an audit trail.

### Transferable principle

- Policy has a safe default and a per-tenant override, and the stricter value is enforced at the server.
- Holding a session is not sufficient: the consumer checks assurance level, recency and expiry.
- Redirect targets match exactly in production; relaxations exist only behind an explicit development switch.
- Consequential identity and membership changes leave an append-only audit record.

### Quincestone current implementation

- The session shape in `@quincestone/types/auth` carries `userId`, `email`, `emailVerified`, `aal`, `sessionId` and `expiresAt`, and `meetsAal` compares assurance levels. IMPLEMENTED.
- The validator matches exact https origins per named surface and accepts loopback only when explicitly allowed for local development, which is the analogue of a development mode. IMPLEMENTED.
- `workspaces.mfa_required` is a per-workspace override of the default (no MFA requirement). IMPLEMENTED.
- Account is the single sign-in surface and Business OS sign-in pages delegate to it. IMPLEMENTED.

### Gap

- This study does not evidence whether the invitation, selection and owner-change RPCs write to the existing platform audit tables (`supabase/migrations/20260906232657_platform_audit_p18.sql`).
- Factor recency (time since last authentication) is not checked for sensitive account actions; only the assurance level is.
- Deals is on a separate registrable domain, so its session is separate from `.quincestone.com` (same Supabase identity); cross-site SSO is DEFERRED.

### Proposed correction

ZITADEL is NOT adopted as infrastructure and no new service is added; Supabase Auth stays the only identity provider. Write an append-only audit row from inside each consequential workspace RPC in the same transaction, reusing the existing platform audit model rather than introducing event sourcing (PLANNED). For Deals, keep a separate session and sign in through Account with an exact-origin allowlist entry and a server-side code exchange, never a shared cookie (DEFERRED).

### Implementation evidence

- `packages/types/src/auth.ts` (session shape, `meetsAal`, AAL claim parsing, validator)
- `apps/account` server actions and `apps/account/proxy.ts` (session refresh through `@supabase/ssr`)
- `supabase/migrations/20261207050000_workspace_identity_assurance.sql` (`workspaces.mfa_required`) and `supabase/migrations/20261207050100_workspace_owner_protection.sql` (workspace RPCs)

### Acceptance tests

- `meetsAal` returns false for `aal1` against an `aal2` requirement and for missing or unknown claim values.
- The validator rejects loopback unless the local-development option is passed, and rejects plain http for every production surface.
- PLANNED: each membership RPC writes exactly one audit row, and a rolled-back call writes none.
- Status: unit and SQL tests IMPLEMENTED; the CI result is recorded in the pull request.

### Licensing and security constraints

The main ZITADEL repository is AGPL-3.0-only, with `proto/` and the docs app under Apache-2.0 and the login app and client packages under MIT, per LICENSING.md. Because of the network copyleft, no ZITADEL code is copied, linked or vendored, including the more permissively licensed login app; this section paraphrases documentation only. No ZITADEL branding is used.

## SuperTokens

### Source and evidence

- https://supertokens.com/docs/post-authentication/session-management/share-session-across-sub-domains
- https://supertokens.com/docs/post-authentication/session-management/security
- https://supertokens.com/docs/post-authentication/session-management/session-invalidation
- https://supertokens.com/blog/session-hijacking-fixation
- License file: https://raw.githubusercontent.com/supertokens/supertokens-core/master/LICENSE.md

### Observed architecture or workflow

SuperTokens issues short-lived access tokens with rotating refresh tokens, and treats reuse of an already-rotated refresh token as a theft signal that revokes the session family. Sessions are shared across subdomains by scoping the session cookie to the parent domain with a leading dot (the current docs name the setting `sessionTokenFrontendDomain`, older docs `cookieDomain`), and the docs warn against public-suffix values and `.localhost`. The `cookieSameSite` setting is derived automatically, with `lax` limiting cookies to same-site requests and top-level navigations, and anti-CSRF runs in one of three modes (none, custom header or explicit token). Sign-out revokes only the current session, and revoking all of a user's sessions is a separate explicit backend call. In multi-tenant setups with a shared cookie, the session's tenant is the one used at sign-in, so the docs recommend carrying the tenants a user may access rather than trusting a single tenant claim.

### Transferable principle

- One deliberate cookie scope per registrable domain, never on a public suffix.
- `SameSite=Lax`, `Secure` and `HttpOnly` as the baseline, with mutations kept server-side.
- "Sign out" and "sign out everywhere" are distinct, explicit operations.
- The workspace context is not implied by where the session was created; it is selected explicitly and checked on the server.
- Refresh-token reuse is a revocation signal.

### Quincestone current implementation

- Shared auth cookie options in `@quincestone/types/auth`: domain `.quincestone.com`, path `/`, `secure`, `httpOnly`, `sameSite: lax`. IMPLEMENTED.
- Session refresh in `apps/account/proxy.ts` through `@supabase/ssr`. IMPLEMENTED.
- "Sign out everywhere" calls `supabase.auth.signOut({ scope: "global" })`. IMPLEMENTED.
- `workspace_session_selections` is keyed by the Supabase JWT `session_id` claim, so the selected workspace is stored server-side per session and re-checked against membership on every read (`select_workspace`, `current_workspace`). IMPLEMENTED.
- Refresh-token rotation and reuse detection are Supabase Auth project settings; their values in the hosted project are not evidenced here.

### Gap

- A real cross-subdomain browser test against deployed domains is BLOCKED (no access to the hosted projects), so cookie sharing between account, app and shop is IMPLEMENTED in code but not DEPLOYED-evidenced.
- The hosted Supabase Auth refresh-token settings are not recorded as CONFIGURED evidence.
- Deals cannot share the `.quincestone.com` cookie by design. Its host-only session and sign-in with the same Supabase identity are IMPLEMENTED; cross-site SSO is DEFERRED.

### Proposed correction

SuperTokens is NOT adopted as infrastructure and no new service is added; Supabase Auth stays the only identity provider and the only session issuer. Record the hosted Supabase Auth session settings (rotation, reuse interval, session timeouts) in the release record once project access exists. Add a browser test suite that runs against the preview and production domains for sign-in, refresh, sign-out and global sign-out across account, app and shop (PLANNED, BLOCKED on access).

### Implementation evidence

- `packages/types/src/auth.ts` (shared cookie options)
- `apps/account/proxy.ts` and Account sign-out server action (`scope: "global"`)
- `supabase/migrations/20261207050200_workspace_session_selection.sql` (`workspace_session_selections`, `select_workspace`, `current_workspace`)

### Acceptance tests

- Unit: the shared cookie options equal domain `.quincestone.com`, path `/`, secure, httpOnly and sameSite lax.
- SQL: a workspace selected in session A is not returned for session B of the same user; after the membership is removed, `current_workspace` returns nothing.
- PLANNED (BLOCKED): signing in at `account.quincestone.com` yields an authenticated request at `app.quincestone.com` and `shop.quincestone.com`, and global sign-out in one browser invalidates refresh in another.
- Status: unit and SQL tests IMPLEMENTED; the CI result is recorded in the pull request.

### Licensing and security constraints

supertokens-core is Apache-2.0 for content outside an `ee/` directory, which is under a separate license, per LICENSE.md. Nothing is copied or vendored and no SDK is installed. Cookie scope is a security boundary: widening it beyond `.quincestone.com`, or to Deals, requires an architecture decision record.

## Ory (Kratos and Keto)

### Source and evidence

- https://www.ory.com/docs/kratos/self-service
- https://www.ory.com/docs/kratos/concepts/browser-redirect-flow-completion
- https://www.ory.com/docs/concepts/redirects
- https://www.ory.com/docs/kratos/session-management/session-lifespan
- https://www.ory.com/docs/kratos/mfa/overview
- https://www.ory.com/docs/keto/concepts/relation-tuples
- https://www.ory.com/docs/keto/concepts/namespaces
- License files: https://raw.githubusercontent.com/ory/kratos/master/LICENSE and https://raw.githubusercontent.com/ory/keto/master/LICENSE

### Observed architecture or workflow

Kratos implements registration, login, logout, settings, recovery and verification as server-held flow objects protected by CSRF cookies, warns never to use API flows from browsers, and requires the identity service and UI to share a top-level domain. A `return_to` value is honoured only if it matches `selfservice.allowed_return_urls`; matching is segment by segment after resolving dot segments (including percent-encoded ones), an encoded slash does not split segments, and a scheme without `//` is rejected. Email, password and second-factor changes need a privileged session whose last authentication is younger than `privileged_session_max_age`. Sessions carry an authenticator assurance level (`aal1` or `aal2`) and the methods used, and two first factors never add up to `aal2`. Keto stores relationships between subjects and objects as facts inside namespaces, which also hold the rules a permission check evaluates.

### Transferable principle

- Authentication flows run on the server, so the browser never handles tokens.
- Return URLs are normalised before comparison and malformed forms are rejected outright.
- Sensitive settings require recent authentication, not just a valid session.
- The assurance level is a session property that policy compares against.
- Membership facts (who, which relation, which workspace) are kept apart from the rules that derive permissions.

### Quincestone current implementation

- Account performs sign-in, sign-up, email verification, recovery and reset as server actions because the auth cookies are httpOnly. IMPLEMENTED.
- The validator re-resolves relative paths against the target surface origin and compares origins; it rejects control characters and backslashes. Admin is not a named surface and so can never be a return destination. IMPLEMENTED.
- AAL is parsed from JWT claims, and the workspace helpers require `aal2` when `mfa_required` is set. IMPLEMENTED.
- A confirmed email (`auth.users.email_confirmed_at`) is required for workspace creation, selection and invitations. IMPLEMENTED.
- Membership rows are the facts and `private.is_workspace_member` / `private.is_workspace_admin` are the rules. IMPLEMENTED.

### Gap

- This branch does not evidence a recent-authentication requirement for email, password or factor changes in Account.
- MFA enrolment UI is PLANNED, so `aal2` is reachable only outside the product today.
- The allowlist is origin-level by design; a path-level restriction would be needed if any surface ever hosts content that must not be a return target.

### Proposed correction

Kratos and Keto are NOT adopted as infrastructure and no new service is added; Supabase Auth stays the only identity provider and Postgres stays the only permission store. Require recent authentication for email, password and MFA factor changes in Account, using Supabase Auth reauthentication and the authentication timestamps already present in the session claims (PLANNED). Extend validator tests with the normalisation cases Ory documents, keeping one validator as the single authority.

### Implementation evidence

- `packages/types/src/auth.ts` and `packages/types/src/auth.test.ts` (validator, AAL parsing)
- `apps/account` server actions (sign-in, sign-up, verification, recovery, reset)
- `supabase/migrations/20261207050000_workspace_identity_assurance.sql` (confirmed-email checks, AAL-aware helpers)

### Acceptance tests

- The validator rejects `https:account.quincestone.com`, protocol-relative `//` hosts, `/\` hosts, encoded control characters, `javascript:` URLs and unregistered origins; a relative path with `..` segments resolves and stays on the requested surface origin.
- An account with an unconfirmed email cannot create, select or invite into a workspace.
- PLANNED: an email or password change older than the recency window is refused until the user reauthenticates.
- Status: unit and SQL tests IMPLEMENTED; the CI result is recorded in the pull request.

### Licensing and security constraints

Both the Kratos and Keto repository LICENSE files are Apache-2.0. No Ory code, configuration schema or permission language is copied or vendored; this section paraphrases documentation. The same-top-level-domain constraint Ory documents matches Quincestone's own: Deals on a separate registrable domain cannot share the Account cookie.

## OpenFGA

### Source and evidence

- https://openfga.dev/docs/concepts
- https://openfga.dev/docs/interacting/contextual-tuples
- https://openfga.dev/docs/modeling/organization-context-authorization
- License file: https://raw.githubusercontent.com/openfga/openfga/main/LICENSE

### Observed architecture or workflow

OpenFGA is a relationship-based access control service inspired by Zanzibar. An authorization model is a set of type definitions whose relations can be direct (restricted to listed user types), implied by another relation, or combined by union and intersection. Relationship tuples (user, relation, object, optional condition) are stored per store; Check returns whether a relationship exists and ListObjects returns every object of a type that a user relates to. Contextual tuples travel with a single request, are never persisted and take precedence over stored ones, and conditions are boolean expressions over request context. The organization-context guide authorizes a user who belongs to several organizations only inside the organization they are currently acting in, so two browser windows in different contexts each get the right answer.

### Transferable principle

- Workspace relations are declared in one place: an owner is also an admin, and an admin is also a member.
- The current workspace is a per-session fact intersected with membership, never a global flag shared by every session of a user.
- "Which workspaces can this user act in" is a first-class query, alongside "can this user act in this workspace".
- Attribute requirements such as MFA are conditions on a relation, not separate code paths.

### Quincestone current implementation

- Postgres RLS helpers are the enforcement point: the role on the membership row plus `private.is_workspace_member` and `private.is_workspace_admin` encode owner, admin and member, with `mfa_required` acting as a condition. IMPLEMENTED.
- `workspace_session_selections` keyed by `session_id`, with membership re-checked on every read, is the per-session context intersection the guide describes. IMPLEMENTED.
- An owner protection trigger stops the last owner from leaving or being demoted, and locks rows so two owners demoting each other serialize; a real two-session concurrency test covers it. IMPLEMENTED.
- Tenant isolation SQL tests show that a member of workspace A cannot read or write workspace B through any table with a `workspace_id` column or any workspace RPC. IMPLEMENTED.

### Gap

- The relation hierarchy lives in SQL function bodies; there is no single declarative table of role, condition and outcome that the helpers are tested against.
- Ordinary workspace membership must never imply Admin platform-operator authority; this is an existing boundary, not something this branch adds.

### Proposed correction

OpenFGA is NOT adopted as infrastructure and no new service or tuple store is added; Supabase Auth stays the only identity provider and Postgres RLS helpers stay the enforcement point. Document the workspace model as a plain table (role, `mfa_required`, session AAL, confirmed email, expected member and admin outcome) and add a matrix test that runs every combination against the helpers (PLANNED). Keep workspace selection per session and never accept a workspace ID from the browser without the membership re-check.

### Implementation evidence

- `supabase/migrations/20261207050000_workspace_identity_assurance.sql` (helpers), `supabase/migrations/20261207050200_workspace_session_selection.sql` (`workspace_session_selections`) and `supabase/migrations/20261207050100_workspace_owner_protection.sql` (owner protection trigger)
- `supabase/tests/workspace_tenant_isolation.sql`, `supabase/tests/workspace_authority.sql` and `supabase/tests/concurrency/workspace_owner_mutual_demotion/` (tenant isolation, authority and the two-session owner concurrency test)

### Acceptance tests

- Two owners demoting each other in concurrent sessions: exactly one succeeds and at least one owner remains.
- A member of workspace A gets no rows and no successful writes for workspace B on every `workspace_id` table and every workspace RPC.
- Two sessions of one user select different workspaces and each `current_workspace` returns its own selection.
- PLANNED: the role, MFA and AAL matrix test matches the documented table for every combination.
- Status: isolation and concurrency tests IMPLEMENTED; the CI result is recorded in the pull request.

### Licensing and security constraints

The OpenFGA repository LICENSE is Apache-2.0. No OpenFGA model, modeling-language text, SDK or branding is copied or vendored, and the workspace model above is described in Quincestone's own terms. Moving enforcement out of Postgres would split the authorization authority and conflicts with the One Quincestone Backend boundary, so it is out of scope without an architecture decision record.

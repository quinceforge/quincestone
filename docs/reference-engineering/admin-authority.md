# Admin authority: privilege protection, transactional audit and MFA

Owner surface: Quincestone Admin (`apps/admin`) and the canonical `quincestone` Supabase backend.
Status words follow [the canonical architecture](../00_COMPANY_ARCHITECTURE.md). Nothing here is applied to, enabled in or DEPLOYED to a hosted project.

## Authority model

- Identity (Supabase Auth, owned by Quincestone Account) proves who someone is. It never confers platform authority.
- Platform authority is a row in `public.platform_admins` (`admin` or `operator`, `active`) **and** a multi-factor session: the verified request JWT must carry `aal = aal2`.
- `private.is_platform_admin(uid)` and `private.is_platform_operator(uid)` answer only for the caller (`uid = auth.uid()`) and only in an aal2 session (migration `20261207040000_platform_session_assurance.sql`). Every RLS policy and RPC that already calls them (commerce operations, assessment review, customer support, the caller-bound public wrappers from #159 and the open catalogue RPCs in #163 to #169) therefore fails closed for a password-only session without further change.
- `private.require_platform_session(role)` raises `42501` with a stable message: `platform_authentication_required`, `platform_authority_required` or `platform_mfa_required`.
- `public.platform_session_authority()` returns the caller's own `{role, aal, admin, operator}` so the Admin server can route a role holder in an aal1 session to MFA step-up. It reveals nothing about other identities.
- Roles change only through `public.grant_platform_role(user, role, reason)` and `public.revoke_platform_role(user, reason)`: active admin, aal2, reason of 8 to 500 characters. Operators cannot change roles. No API role (`anon`, `authenticated`, `service_role`) can write `platform_admins` (migration `20261207042000_platform_role_governance.sql`).
- The last active administrator cannot be deactivated, demoted or deleted by any path, including direct SQL and identity deletion. A transaction-scoped advisory lock serialises concurrent removals.
- Every insert, role change, activation change and delete of a platform role writes a `platform_audit_events` row from a trigger in the same transaction, with actor, `actor_aal`, `db_session_user`, before/after state, reason and channel (`rpc:grant_platform_role`, `rpc:revoke_platform_role`, `bootstrap:...` or `direct_sql`).
- `platform_audit_events` is append-only: no API role holds INSERT, UPDATE, DELETE or TRUNCATE, and triggers reject UPDATE, DELETE and TRUNCATE for every role including the owner (migration `20261207041000_platform_audit_append_only.sql`). The actor foreign key (`ON DELETE SET NULL`) is dropped so identity deletion neither rewrites evidence nor is blocked by it.
- Privileged RPCs write their audit row with `private.append_platform_audit` inside their own transaction; a failed audit write aborts the action. `public.decide_assessment_review` is superseded accordingly (migration `20261207043000_assessment_review_atomic_audit.sql`).

## Procedures

### MFA enrolment (Supabase TOTP)

1. Sign in at Admin `/sign-in` (password, aal1). Admin redirects to `/mfa`.
2. With no verified factor, `/mfa` offers **Set up authenticator app**: the server calls `auth.mfa.enroll({ factorType: 'totp' })` for the signed-in identity, shows the QR code and key once, then `auth.mfa.challengeAndVerify` with the six-digit code. Success upgrades the session to aal2.
3. Immediately add a second authenticator on a separate device at `/mfa?add=1` (available only in an aal2 session). This is the primary recovery path.
4. Supabase documents TOTP as enabled on all projects by default. Whether the canonical project still has it enabled is **BLOCKED** on project access; nothing in this change enables or configures it.

### Step-up on every session

The Admin proxy (`apps/admin/src/proxy.ts`) refreshes the session, asks `platform_session_authority()` and redirects: no identity to `/sign-in`, a role holder with `aal != aal2` to `/mfa`. Pages, server actions and API routes still call `requirePlatformRole`, which throws `Unauthenticated`, `MfaRequired` or `Forbidden`; API routes answer 401, 403 `mfa_required` or 403 `forbidden`. The database enforces the same rule independently.

### Recovery when an authenticator is lost

Supabase project users have no generally available recovery codes, so recovery is layered:

1. **Second factor.** Verify with the backup authenticator, then remove the lost factor and enrol a replacement from an aal2 session.
2. **Another administrator.** If every factor is lost, an active administrator (aal2) deactivates the affected role with `revoke_platform_role` and a reason. The person signs in, enrols a new factor at `/mfa`, and is re-granted with `grant_platform_role` after out-of-band identity confirmation. Both changes are audited.
3. **Sole administrator lost every factor (break-glass).** Two people are required: the requester and a database operator with direct access to the exact `quincestone` project. After out-of-band identity confirmation and a recorded approval, the operator deletes the lost TOTP factors with the Supabase Auth admin API (`auth.admin.mfa.deleteFactor`, secret key, run from a trusted machine, never a browser), then records the event:

   ```sql
   insert into public.platform_audit_events (action, resource_type, resource_id, metadata)
   values ('platform.mfa.recovery', 'auth_user', '<user id>',
           jsonb_build_object('reason', '<reason>', 'change_ref', '<approval id>', 'factors_removed', <n>));
   ```

   The person then enrols new factors at `/mfa`. The insert runs as the table owner; `db_session_user` records who ran it.

### Initial administrator bootstrap

Used once, when no active administrator exists. Not a migration; CI and deploys never run it.

1. Record an approval (who approves, who becomes administrator, why) and give it an id.
2. The future administrator signs in to Admin and enrols a TOTP factor at `/mfa`. Their email must be confirmed.
3. A database operator with direct access to the verified `quincestone` project runs:

   ```sh
   psql "$QUINCESTONE_DIRECT_DB_URL" -X -v ON_ERROR_STOP=1 \
     -v target_email='person@quincestone.com' \
     -v reason='Initial platform administrator approved by <approver>' \
     -v change_ref='<approval id>' \
     -f scripts/db/bootstrap-platform-admin.sql
   ```

   The script is one atomic statement. It refuses when an active administrator already exists, when the email does not match exactly one confirmed, non-anonymous, unbanned identity, when that identity has no verified TOTP factor, or when reason or change reference is missing. On success it prints the audit event (`platform.role.grant`, channel `bootstrap:scripts/db/bootstrap-platform-admin.sql`, reason with change reference, `db_session_user`).
4. Attach the printed audit event id to the approval record. Every later grant uses `grant_platform_role` from an aal2 administrator session; a second administrator should be granted promptly so the last-admin protection never blocks recovery.

### Audit review

`platform_audit_events` is readable by `service_role` and the table owner only. Filter `resource_type = 'platform_admin'` for role history; `channel = 'direct_sql'` or a `db_session_user` other than the API authenticator marks a change made outside the governed RPCs and should always have an approval record.

## Evidence

| Item | Status | Evidence |
| --- | --- | --- |
| aal2 requirement in authority helpers and RLS | IMPLEMENTED | `20261207040000`; tests `platform_mfa_assurance.sql`, `platform_authority_rpc_boundary.sql` |
| Role RPCs, no direct writes, last-admin guard | IMPLEMENTED | `20261207042000`; tests `platform_role_governance.sql`, `concurrency/platform_last_admin_race` |
| Append-only audit, same-transaction audit | IMPLEMENTED | `20261207041000`, `20261207043000`; test `platform_audit_transactional.sql` |
| Bootstrap script | IMPLEMENTED | `scripts/db/bootstrap-platform-admin.sql`; test `platform_admin_bootstrap.sql` |
| Admin sign-in, MFA step-up, fail-closed checks | IMPLEMENTED | `apps/admin/src/proxy.ts`, `/sign-in`, `/mfa`; `src/lib/platform-access.test.ts` |
| Local replay and SQL tests | VERIFIED locally | Supabase CLI 3.5.0, Postgres 17; CI run recorded on the PR |
| Hosted project migration ledger, TOTP setting, real enrolment | BLOCKED | No access to the canonical project; nothing applied or enabled |

## Reference: Supabase Auth MFA and AAL claims

### Source and evidence
- https://supabase.com/docs/guides/auth/auth-mfa
- https://supabase.com/docs/guides/auth/auth-mfa/totp
- https://supabase.com/docs/guides/auth/jwt-fields
- supabase-js auth types and admin API source: https://github.com/supabase/supabase-js (MIT); Supabase Auth server: https://github.com/supabase/auth (MIT).

### Observed architecture or workflow
Supabase issues `aal1` after a single factor and `aal2` after a verified second factor, carried in the `aal` JWT claim; a JWT without the claim is `aal1`. The `amr` claim lists methods with timestamps. The docs warn that MFA in the UI alone adds no security and show enforcement in the database with `auth.jwt()->>'aal' = 'aal2'` in restrictive RLS policies. TOTP enrolment is `enroll`, then `challenge` and `verify`; on success the session moves to aal2. TOTP is documented as enabled on all projects by default. An aal2 session survives factor removal until the next refresh. Project recovery codes are not generally available.

### Transferable principle
Authority must be decided where data lives, from the verified token's assurance level, and the UI only routes users to step-up.

### Quincestone current implementation
Before this change the platform helpers checked only the role row; any password session of an operator passed RLS and RPC checks. No Admin sign-in or MFA flow existed.

### Gap
No assurance level in authority decisions; no enrolment or step-up surface; no recovery path.

### Proposed correction
Fold `aal = aal2` into the existing helpers (so every existing policy and RPC inherits it), expose a caller-only status RPC for routing, add `/sign-in` and `/mfa` to Admin, and document layered recovery (backup factor, administrator re-grant, audited break-glass).

### Implementation evidence
`20261207040000_platform_session_assurance.sql`; `apps/admin/src/proxy.ts`; `apps/admin/src/app/mfa/*`; `apps/admin/src/lib/platform-access.ts`.

### Acceptance tests
`supabase/tests/platform_mfa_assurance.sql` (aal1, missing claim and aal2 for admin, operator and ordinary identities; RLS read of `commerce_orders`); `platform_authority_rpc_boundary.sql` (aal1 administrator denied, no audit); `apps/admin/src/lib/platform-access.test.ts` (aal1 routes to `/mfa`, malformed answers forbidden).

### Licensing and security constraints
Only public documentation and MIT-licensed client API names are used; no code copied. Hosted Auth settings are not changed. The stale-aal2-after-unenrol window is accepted and documented; recency checks on `amr` are PLANNED, not implemented.

## Reference: ZITADEL administrator roles and hardening

### Source and evidence
- https://zitadel.com/docs/guides/manage/console/administrators
- https://zitadel.com/docs/guides/manage/console/administrator-hardening
- Repository https://github.com/zitadel/zitadel (AGPL-3.0): read for concepts only.

### Observed architecture or workflow
Administrator roles (`IAM_OWNER`, `ORG_OWNER`, viewer and user-manager variants) are scoped by level and are separate from end-user roles. Hardening guidance keeps instance administrators in a dedicated organisation with enforced MFA and no self-registration, limits human owners, recommends multiple MFA methods and a second trusted administrator, and audits membership changes through events and periodic review.

### Transferable principle
Control-plane authority is a separate, minimal, MFA-enforced population whose membership changes are themselves audited, with at least two administrators for recovery.

### Quincestone current implementation
`platform_admins` already separated platform roles from workspace roles. Role rows had no governed write path, no audit of membership changes and no protection against removing the last administrator.

### Gap
Membership changes were unaudited and unconstrained; nothing prevented zero administrators.

### Proposed correction
Single administrator-only role RPCs with mandatory reasons, a trigger that audits every membership change regardless of path, a last-administrator guard, and guidance to grant a second administrator promptly.

### Implementation evidence
`20261207042000_platform_role_governance.sql`.

### Acceptance tests
`supabase/tests/platform_role_governance.sql`; `supabase/tests/concurrency/platform_last_admin_race` (8 sessions; removing the advisory lock makes it fail with zero administrators).

### Licensing and security constraints
AGPL code is not copied or linked; only role-separation and hardening concepts are transferred. No ZITADEL infrastructure is added.

## Reference: Logto role separation and Management API

### Source and evidence
- https://docs.logto.io/authorization/role-based-access-control
- https://docs.logto.io/integrate-logto/interact-with-management-api
- Repository https://github.com/logto-io/logto (MPL-2.0): concepts only.

### Observed architecture or workflow
User roles and machine-to-machine roles are distinct types that cannot be mixed; only machine-to-machine roles reach the Management API. The docs recommend least privilege, separation of duties with distinct roles for sensitive actions, and regular role audits.

### Transferable principle
The credential that can mutate authority is distinct from ordinary user credentials, and sensitive actions get their own role.

### Quincestone current implementation
`admin` and `operator` existed, but nothing stopped an operator path, or a service-role path, from writing roles.

### Gap
Role management was not separated from operational authority, and server credentials could write roles directly.

### Proposed correction
Only `admin` (aal2) can change roles; operators cannot. `service_role` loses write privileges on `platform_admins` and `platform_audit_events`; the only non-RPC path is the table owner via the documented bootstrap.

### Implementation evidence
`20261207042000_platform_role_governance.sql`; `20261207041000_platform_audit_append_only.sql`.

### Acceptance tests
`platform_role_governance.sql` sections 1 to 4 (service_role, ordinary identity and operator denied); `platform_audit_transactional.sql` section 1.

### Licensing and security constraints
MPL-2.0 code is not copied. No Logto component is introduced.

## Reference: Ory Kratos privileged sessions and required AAL

### Source and evidence
- https://www.ory.com/docs/kratos/session-management/session-lifespan
- https://www.ory.com/docs/kratos/self-hosted/mfa
- https://www.ory.com/docs/kratos/self-service/flows/user-settings
- Repository https://github.com/ory/kratos (Apache-2.0): concepts only.

### Observed architecture or workflow
Sensitive changes require a privileged session younger than `privileged_session_max_age`, comparable to sudo mode. `required_aal: highest_available` forces users who have a second factor to complete it before reaching protected flows; API flows answer 403 rather than redirecting. Account deletion is an administrative operation outside self-service.

### Transferable principle
Require the highest available assurance for privileged surfaces, route browsers to step-up and answer APIs with an explicit status.

### Quincestone current implementation
No step-up existed; API routes returned only 401 or 403 forbidden.

### Gap
No distinction between "not authorised" and "needs step-up"; no recency requirement.

### Proposed correction
Admin requires aal2 for every privileged surface (equivalent to `highest_available` for platform role holders), redirects browsers to `/mfa` and answers APIs with 403 `mfa_required`. A recency window on role changes using `amr` timestamps is PLANNED.

### Implementation evidence
`apps/admin/src/proxy.ts`; `apps/admin/src/lib/platform-access.ts` (`proxyRedirect`, `authorityHttpError`); `private.require_platform_session`.

### Acceptance tests
`apps/admin/src/lib/platform-access.test.ts`; `platform_role_governance.sql` section 4 (`platform_mfa_required`).

### Licensing and security constraints
Apache-2.0 code is not copied; no Kratos deployment is added.

## Reference: Google BeyondCorp access principles

### Source and evidence
- https://research.google/pubs/beyondcorp-a-new-approach-to-enterprise-security/
- https://www.usenix.org/system/files/login/articles/login_dec14_02_ward.pdf (Ward and Beyer, ;login: December 2014)

### Observed architecture or workflow
Access depends on user and device credentials, not network location; all access is authenticated, authorized and encrypted; an access control engine decides per request from user, group, device and trust level; reads may need less trust than writes; SSO validates primary and second-factor credentials and issues short-lived tokens.

### Transferable principle
Decide every privileged request on its own verified credentials and assurance, never on having reached an internal surface.

### Quincestone current implementation
Admin is an internal surface, but being able to load it or holding a session was treated as sufficient context by several pages; checks were per page, not per request at the data layer.

### Gap
Per-request assurance was not part of authorization.

### Proposed correction
Per-request database decisions on identity, role and `aal` for every policy and RPC that uses the platform helpers; the proxy is only routing. Device posture is out of scope and DEFERRED.

### Implementation evidence
`20261207040000_platform_session_assurance.sql`; `apps/admin/src/lib/platform-authority.ts`.

### Acceptance tests
`platform_mfa_assurance.sql` sections 2 and 3 (helpers answer only for the caller; RLS requires aal2).

### Licensing and security constraints
A published paper; principles only. No device inventory or access proxy infrastructure is added.

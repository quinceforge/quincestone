# Account retirement candidate — 2026-12-20

Owner confirmed the standalone Vercel Account project was deleted and authorized repository retirement. The connected Vercel project listing no longer returned quincestone-account. This is not proof that all historical URLs work or that the replacement is production-ready.

This candidate is based on PR #203, not canonical main. It removes the standalone apps/account workspace and its lockfile importer and legacy brand URL; remaps corporate header/footer and render assertions to app.quincestone.com; and leaves App Personal and Business, identity/authentication, data model, migrations and Shop links intact. The term Account remains valid for the personal relationship within App.

| Previous destination | Replacement |
| --- | --- |
| / | /account |
| /sign-in, /sign-up, /forgot-password | same App paths |
| /reset-password | /forgot-password (request a fresh App recovery link) |
| /callback | /sign-in with reissue guidance; new App links use /callback |
| /profile, /addresses, /notifications, /orders, /orders/:id, /orders/returns, /payments, /saved, /security, /settings, /support | /account plus corresponding path |

The candidate now includes a host-bound GET/HEAD-only redirect adapter in App. It strips all previous query parameters (including authentication codes, tokens and return destinations), sets an explicit harmless `#legacy-account` fragment to prevent browsers inheriting old auth fragments across hosts, rejects legacy writes, and maps known Personal pages to their corresponding App paths. Both unprefixed and known /account-prefixed Personal bookmarks are mapped; an old recovery verification or password-update URL must start a fresh recovery. A legacy bookmark to a valid order UUID is retained; unrecognized paths fall back to /account. Attach the old domain to App only after the exact candidate is deployed and verified; do not enable a blanket Vercel redirect that bypasses this adapter.

Historical architecture records describe the previous topology and must not be used to restore the removed deployment. QS-ALIGN-001 remains the transition authority. The source candidate is not an authorization to merge or deploy without independent acceptance.

## Release gate

- Verify the exact App candidate and canonical backend: sign in/up, verification, resend and recovery, safe return paths, every Personal route, sign-out, cross-tenant denial, data continuity, and existing Shop and Corporate links.
- Verify the retired domain’s DNS/redirect handling separately. Old links and origin-bound PKCE sessions may need reissue or reauthentication; do not forward arbitrary destinations or assert continuity across origins.
- Independently accept route and function parity, exact CI and rollback (Git history retains removed source). Do not merge or deploy until gate 8 is satisfied and dependency PR #203 is reconciled.
- No database, identity records, provider settings or DNS were changed in this candidate.

# Governance

Status: **PLANNED**.

## Ownership

| Area | Owner | Authority |
| --- | --- | --- |
| Brand (symbol, wordmark, palette) | Brand owner | Approves any change to the mark or core colours, and trademark filings |
| Tokens and foundations | Design system maintainers | Approve token changes; contrast evidence required |
| Components | Design system maintainers with the consuming surface team | Approve API and behaviour changes |
| Surface patterns | Each surface team (Web, Shop, Account, Business OS, Deals, Admin) | Own their pages within the system rules |
| Accessibility | Design system maintainers | Can block a release that fails WCAG 2.2 AA |

## Change process

1. **Propose** in a PR that names the problem and the surfaces affected. Show evidence from at least two surfaces for a new shared component; one-off needs stay in the surface.
2. **Design** in both themes and both densities, with all states from [states.md](states.md).
3. **Implement** in `packages/config` or `packages/ui`, add to the kitchen sink and boards, and regenerate outputs.
4. **Verify** with the checks in [testing.md](testing.md). Record results using the canonical status vocabulary.
5. **Release** with a changelog entry and the version bump below.

## Versioning

The system version is QVS N.M.

- **Major (QVS 4 to 5):** removes or renames a token or component, or changes a default (theme, density). Needs a migration note and an alias period.
- **Minor:** adds tokens or components, or changes values within the contrast rules.
- **Patch:** fixes that do not change any public name or value intent.

## Deprecation

- A deprecated token stays as an alias in the compatibility block of `tokens.css` and is listed in the changelog.
- It is removed only when `legacy-coverage` shows no app references it.
- Deprecated components log nothing at runtime; the deprecation is in types (`@deprecated`) and docs.

## Truth rules

- Docs use only the canonical statuses: IMPLEMENTED, CONFIGURED, DEPLOYED, CONNECTED, VERIFIED, PLANNED, DEFERRED, BLOCKED, SUPERSEDED.
- A preview or screenshot is never evidence of production. Evidence records the exact SHA it came from.
- Compositions and boards use labelled placeholder content only.

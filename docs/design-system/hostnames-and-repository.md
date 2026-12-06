# Deals hostname and repository identity

Status: evidence for an owner decision. Nothing in DNS, Vercel, the domain registrar or GitHub was changed. Probed on 2026-12-06 with `dig`, `curl`, `openssl s_client`, RDAP and the GitHub API from the review sandbox.

## Deals hostname

The repository disagrees with itself about the Deals domain.

| Source | Hostname |
| --- | --- |
| `docs/09_DEPLOYMENT_AND_ENVIRONMENTS.md:20` and `:30` | Both: `quincestonedeals.app` and `www.quincestonedeal.app`, described as "two distinct verified domain spellings" |
| `docs/22_QUINCESTONE_MASTER_ARCHITECTURE_AND_CORPORATE_AUTHORITY_SPEC.md:24` | `quincestonedeal.app` (singular) |
| `packages/config/src/brand.ts:13` (`dealsUrl`) | `https://quincestonedeals.app` (plural) |
| `docs/audit/2026-12-05-ecosystem-execution-register.md:25` | `quincestonedeals.app` (plural) |

What the network shows:

| Check | `quincestonedeals.app` | `quincestonedeal.app` |
| --- | --- | --- |
| DNS | A records in 216.150.1.0/24 (answers vary between queries); NS `ns1.vercel-dns.com`, `ns2.vercel-dns.com` | NXDOMAIN |
| HTTPS | 200, `server: Vercel`, `x-vercel-id` from `sfo1`, HSTS set | no answer |
| Certificate | CN `quincestonedeals.app`, valid 2026-11-15 to 2027-02-13 | none |
| Page | Title begins "Quincestone Deals"; meta description "A negotiated-commerce operating environment built around one living commercial record." | none |
| `www.` | 307 to `https://quincestonedeals.app/`, certificate `*.quincestonedeals.app` valid 2026-10-21 to 2027-01-19 | NXDOMAIN, no HTTPS answer |
| Registry (RDAP) | Registered 2026-09-14, expires 2027-09-14, `client transfer prohibited` | Not registered (RDAP 404) |

Reading of the evidence, without upgrading it:

- `quincestonedeals.app` is registered, delegated to Vercel DNS and serves a Quincestone Deals page over valid TLS. Its Vercel project and production attachment were not inspected (no Vercel access from this work), so it is evidence of a **DEPLOYED** page at that hostname, not of which project or SHA serves it.
- `quincestonedeal.app` is not registered, and `www.quincestonedeal.app` does not resolve. The singular spelling in docs 09 and 22 describes a domain that does not exist today, so the "verified" label on `www.quincestonedeal.app` in doc 09 does not hold on 2026-12-06.
- Registration ownership is not visible through RDAP (redacted). The owner should confirm that the registrant is Quincestone.

Recommendations for the owner:

1. Confirm `quincestonedeals.app` as the canonical Deals host. Then correct docs 09 and 22 (and `docs/09` line 30) in a separate documentation PR; this proposal does not edit them.
2. Consider registering `quincestonedeal.app` defensively and redirecting it to the canonical host, because the singular spelling already appears in Quincestone's own documents.
3. Keep Deals out of the design-system `EcosystemSwitcher` destinations (`source/pages/common.tsx`) until step 1 is done, as doc 09 line 30 requires today.

## Repository identity

| Check | Result |
| --- | --- |
| `gh api repos/quinceweb/quincestone` | Returns `quinceforge/quincestone`, id `1309872348`, node id `R_kgDOThMQ3A` |
| `https://github.com/quinceweb/quincestone` | 301 to `https://github.com/quinceforge/quincestone` |
| API path | Redirects to `/repositories/1309872348` |

`quinceweb/quincestone` is the former name of this repository, not a separate public repository. GitHub keeps the redirect after a transfer or rename. The earlier note in [trademark.md](trademark.md) that flagged it as a possible third party is resolved. Links and remotes should use `quinceforge/quincestone`; anything still pointing at `quinceweb` works only while GitHub keeps the redirect, which ends if someone creates a new repository at the old name.

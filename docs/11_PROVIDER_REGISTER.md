# Quincestone — Provider Register

Edge installation intake is a Quincestone Core capability, not an external provider. It prepares and routes work but does not execute consequential provider actions. Existing provider executors remain behind human authorization and `action_executions`.

## Canonical repository source

| Provider | Governed role | Source evidence |
|---|---|---|
| GitHub | Canonical repository and source ref | [`quinceforge/quincestone`](https://github.com/quinceforge/quincestone), remote `main` verified on 2026-11-26 at `4597086726f3afa0facc9042affaba8d4b3ca67a` for QS-AUDIT-002 and reconfirmed for T01. |

The source-ref check establishes the repository and commit. Provider configuration, authenticated connections, deployments and exact runtime journeys have their own dated evidence under the [release process](12_RELEASE_PROCESS.md#status-and-evidence).

## Historical provider snapshot

**Inspected:** 2026-09-15. The status claims in this table describe the original inspection. The Vercel inventory has since been superseded by the [2026-11-22 snapshot](09_DEPLOYMENT_AND_ENVIRONMENTS.md#vercel-inventory-observed-on-2026-11-22).

| Provider | Governed role | Status and evidence recorded on 2026-09-15 |
|---|---|---|
| GitHub | Source authority | **CONNECTED / VERIFIED**: former repository path `quinceweb/quincestone`; remote `main` inspected at the recorded SHA |
| Vercel | Project deployment and domain delivery | **CONNECTED / CONFIGURED**: five projects inspected; only Web was READY at current `main`; see [deployment evidence](09_DEPLOYMENT_AND_ENVIRONMENTS.md) |
| Supabase | One canonical backend: Auth, PostgreSQL, RLS, RPCs, Edge Functions, events and audit foundation | **CONNECTED / DEPLOYED**: exact project `quincestone` inspected; 55 deployed migrations reconciled to source on 2026-09-15; clean replay of repository-only pending migrations remains separate work |
| Stripe | PaymentProvider | **CONNECTED** in live mode: one active “Quincestone Edge Assessment” product and one USD 49 one-time price; no webhook endpoints returned. No successful production payment was inspected |
| Resend | Email delivery provider | **CONNECTED / CONFIGURED**: `send.quincestone.com` verified for sending; `shopmail.quincestone.com` failed verification; no templates or webhooks returned. Delivery is **NOT VERIFIED** |
| Shopify | CommerceProvider / downstream projection where used | Projection tables and RPC boundary **DEPLOYED** in Supabase; provider connection, catalog sync and order authority **NOT VERIFIED** |
| Google | CalendarProvider / business capability | Calendar Edge Functions **DEPLOYED**; provider configuration and successful execution **NOT VERIFIED** |
| Colibrì | Replaceable IntelligenceProvider below Edge | **PLANNED / NOT INSPECTED**; no product, policy or authority ownership |
| Ever Gauzy | Optional BusinessProvider below ActionExecution | **PLANNED / NOT INSPECTED**; no connection, deployment or production readiness claimed |
| Artemis | Independent verification plane | **PLANNED / DEFERRED**; never runtime product authority |

Provider capability never transfers Quincestone identity, policy, authorization, workflow or UX ownership. Account existence, configuration, connection, deployment, runtime verification and production readiness are separate states.

All provider results return through governed server adapters and are reconciled into the shared Quincestone backend. Stripe retains payment-provider authority; Resend retains delivery authority; Colibrì and Ever Gauzy remain replaceable capability providers. None owns Quincestone's canonical entity model. See [One Quincestone Backend](03_ONE_QUINCESTONE_BACKEND.md).

## Financial provider eligibility register

**Recorded:** 2026-12-07 for the approved [financial infrastructure strategy](23_FINANCIAL_INFRASTRUCTURE_AND_PROVIDER_STRATEGY.md). Public provider documentation describes what a provider offers; it is not evidence that Quincestone is eligible. Eligibility depends on Quincestone's verified legal entity and jurisdictions, which are not recorded anywhere in this repository ([legal trust](11_LEGAL_TRUST.md) lists them as unverified).

### Quincestone facts required before any financial activation

| Fact | Current evidence | Status | Owner input needed |
|---|---|---|---|
| Operating and contracting legal entity | Not recorded | **BLOCKED** | Registered name, registration number, entity type |
| Registered operating jurisdiction | Not recorded. Business OS has a draft Nigeria service intake (#139); that is product scope, not entity evidence | **BLOCKED** | Country of registration; any planned second entity |
| Canonical Stripe account | 2026-09-15: a live-mode account with one "Quincestone Edge Assessment" product was inspected (table above). 2026-12-05 and 2026-12-06: only an unrelated Neptlium live account is visible to the connected tooling ([execution register](audit/2026-12-05-ecosystem-execution-register.md)) | **BLOCKED** | Restore access to the Quincestone account; confirm its country, test-mode access and webhook endpoints |
| Merchant countries, currencies, payment methods | Shop source charges in USD | **BLOCKED** | Target selling countries and settlement currency |
| Tax registrations and obligations | Not recorded | **BLOCKED** | Professional tax advice per selling jurisdiction |
| Consumer-protection and data-protection obligations | Policies are operational text, not jurisdiction-specific ([legal trust](11_LEGAL_TRUST.md)) | **BLOCKED** | Counsel review per jurisdiction |
| Seller of record per transaction type | Quincestone retail is intended seller of record; marketplace model undecided | **PLANNED** | Decision with counsel before Connect design |
| Dispute and negative-balance responsibility | Follows seller of record and Connect charge type | **PLANNED** | Decided with the marketplace model |
| Regulated activities | None activated; Quincestone holds no banking, lending, issuing or payment licence evidence | **BLOCKED** for any regulated product | Separate approval and legal opinion |

Do not use another company's Stripe account, Supabase project or financial credentials to unblock these rows.

### Provider availability (documented, retrieved 2026-12-07)

| Provider | Documented availability relevant to Quincestone | Quincestone eligibility | Source |
|---|---|---|---|
| Stripe (direct) | Direct sign-up in the countries listed without a qualifier on Stripe's global page (for example United States, United Kingdom, EEA countries, Canada); India and Indonesia marked Preview | **BLOCKED** (entity country unknown) | [stripe.com/global](https://stripe.com/global) |
| Stripe Extended network | Côte d'Ivoire, Ghana, Kenya, Nigeria and South Africa are marked "Extended network"; Nigeria's entry routes to Paystack rather than Stripe's own registration. US Stripe capabilities (Connect, Billing, Agentic Commerce, Treasury, Issuing) must not be assumed for a Nigerian entity | **BLOCKED** | [stripe.com/global](https://stripe.com/global), [paystack.com/stripe/nigeria](https://paystack.com/stripe/nigeria) |
| Paystack (Stripe-owned) | Merchant accounts for businesses registered in Nigeria, Ghana, South Africa, Kenya and Côte d'Ivoire; local currencies including NGN | **Evaluate** as the Nigeria-first provider if the entity is Nigerian | [paystack.com/countries](https://paystack.com/countries), [Paystack support](https://support.paystack.com/en/articles/2130562) |
| Stripe Connect | Connected-account countries depend on the platform's country; self-serve cross-border payouts only among US, UK, EEA, Canada and Switzerland platforms | **BLOCKED** | [How Connect works](https://docs.stripe.com/connect/how-connect-works), [cross-border payouts](https://docs.stripe.com/connect/connect-cross-border-payouts) |
| Stripe-managed agent checkout (Agentic Commerce Suite) | US, Canada and listed European countries | **BLOCKED** | [Sell through agents](https://docs.stripe.com/agentic-commerce/for-sellers) |
| Stripe Managed Payments | Merchant of record for digital products only; eligibility by product, country and integration | **BLOCKED** | [Managed Payments](https://docs.stripe.com/payments/managed-payments) |
| Stripe Issuing / Treasury | Commercial Issuing: US, Canada, UK, supported EEA; consumer Issuing: US. Treasury financial accounts documented for the US | **DEFERRED** | [Issuing](https://docs.stripe.com/issuing), [Treasury](https://docs.stripe.com/treasury) |

Provider pricing and contractual responsibilities are read from the provider agreement for the verified account, not from public pages, and are recorded here when that account is accessible.

### Paystack evaluation (Nigeria-first)

If the operating entity is Nigerian, Stripe direct is not available and Paystack is the documented Stripe-family route. Before adoption, run the [build-versus-buy gate](23_FINANCIAL_INFRASTRUCTURE_AND_PROVIDER_STRATEGY.md#build-versus-buy-gate) with: supported payment channels and settlement currency, webhook signing and event model (mapped onto the same ledger and review kinds as Stripe, with `provider = 'paystack'`), refund and dispute APIs, split or subaccount support for a marketplace, pricing, and Nigerian regulatory responsibilities that remain Quincestone's. Status: **PLANNED**; no Paystack account, credential or integration exists.

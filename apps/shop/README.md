# Quincestone Shop

`apps/shop` is the standalone Next.js App Router application for `shop.quincestone.com`. It owns public discovery, collections, search, product detail, bag state and server-authoritative checkout initiation. Account owns identity and durable customer state; Stripe owns provider payment state.

Anonymous browsing remains available. New authentication transitions use the canonical App identity at `app.quincestone.com` with an allowlisted relative `next` continuation validated by App. The legacy Account application remains available only as a compatibility/rollback boundary until runtime certification closes. Browser price, inventory, publication, totals and payment state are never authoritative.

## Vercel handoff

| Setting | Value |
|---|---|
| Project | `Quincestone Shop` |
| Root | `apps/shop` |
| Framework | Next.js |
| Install | `cd ../.. && pnpm install --frozen-lockfile` |
| Build | `cd ../.. && pnpm --filter @quincestone/shop build` |
| Output | `.next` |
| Domain | `shop.quincestone.com` |

Variable names are in `.env.example`. Do not detach the current domain until the standalone preview and environment contract are verified.

New private product media is delivered through `/api/catalog-media/[id]`: the anonymous catalog policy must allow the media record before the server downloads the exact validated private object. Responses are non-cacheable; legacy public media URLs are unchanged. Configure and verify the canonical Supabase project, the publishable key and server-only service key before runtime acceptance. No private storage object is directly public.
### Canonical storefront departments

Drive, Home, Pet, Travel and Work use canonical URLs `/drive`, `/home`, `/pet`, `/travel`, `/work`. Older `/home-outdoor` and `/companion` links redirect to Home and Pet. While upgrading, Shop accepts legacy and canonical collection values without showing duplicate inventory. Empty departments remain honest; an unavailable catalogue is not treated as zero inventory.

Deploy compatible readers before changing persisted collection keys. The proposed canonical departments migration converts legacy keys without changing IDs, SKU or ownership, and normalizes old-client writes. Current publication triggers are not bypassed; resolve an invalid existing published record before considering the migration. Reconcile the pending Commerce OS migration tree and #163's private authoring API before enabling Work authoring. Test in an isolated Quincestone environment and obtain production migration authorization separately.

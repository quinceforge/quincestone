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

Shop uses the five canonical department routes `/drive`, `/home`, `/pet`, `/travel`, and `/work`. Verify legacy redirects, browse and search across both legacy and canonical catalogue keys before rolling out the database migration. The database backfill preserves the publication gates. Check the target ledger and existing published HOME and PET products before applying it.

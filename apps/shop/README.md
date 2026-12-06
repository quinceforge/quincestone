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

## Departments

Departments (Drive, Living, Travel, Work, Tech), Living aisles (Home, Pet, Personal Care), legacy key mapping and availability come from `@quincestone/types/catalogue-taxonomy`; the Shop only adds presentation copy (`src/lib/catalogue.ts`). Routes are `/drive`, `/living`, `/living/home`, `/living/pet`, `/living/personal-care`, `/travel`, `/work` and `/tech`; `/companion`, `/home-outdoor`, `/home` and `/pet` redirect in one hop. Products stored under legacy keys (`companion`, `home-outdoor`) and canonical keys render identically. A department or aisle links only when the public catalogue returns a published product for it; otherwise it shows "Soon" and is not a link. Database changes to the stored keys are a separate, owner-approved package in `supabase/migrations_pending/taxonomy` and are BLOCKED.

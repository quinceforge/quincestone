# Imagery

Status: **PLANNED**. Component: `MediaFrame`. No photography was produced or licensed for this proposal; every image area in the compositions is a labelled placeholder.

## Principles

- Show the real thing. Product imagery is the product as sold, photographed or rendered from verified media. No lifestyle composites that imply features, accessories or results the product does not have.
- Calm and material. Natural light, neutral stone and mineral backgrounds, true colour. No heavy filters, duotones or gradients over products.
- People appear only with documented consent and rights, and only where a person is needed to show scale or use.
- No AI-generated imagery of products, people or places presented as real.

## Rights and publication

Product media renders publicly only when the database says so: `commerce_product_media` rows with `rights_status = 'approved'`, `publication_permission = true`, `verification_status = 'verified'` and `publication_status = 'published'` (see `supabase/migrations/20260907235910_strengthen_product_launch_media_content_gates.sql`). The design system does not add a second rule; it renders what that boundary returns and shows a placeholder otherwise.

## Frames and ratios

`MediaFrame` ratios: `1:1` (thumbnails, avatars of objects), `4:5` (product cards, default), `3:2` (editorial), `16:9` (video, wide features), `21:9` (corporate hero bands), `2:3` (tall detail). Background tones while loading or absent: `stone`, `mineral`, `forest`, `charcoal`.

- Images fill the frame with `object-fit: cover`; crops keep the product whole.
- Every meaningful image has `alt` text that says what it shows. Decorative images use `alt=""`.
- Images load lazily below the fold and decode asynchronously. Hero images are preloaded.
- A missing image shows a placeholder with crop marks and a label ("Product image"), exposed as "Image placeholder" to assistive technology. It never shows a broken-image icon or a stock substitute.

## Illustration and graphics

- Diagrams use the icon stroke language: straight terminals, 45 degree cuts, 1.5 stroke, tokens for colour.
- The Set Stone symbol is not used as a pattern, texture or bullet.
- Data graphics follow [operational-interfaces.md](operational-interfaces.md).

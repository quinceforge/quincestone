# QS-BRAND-001 — institutional identity integration

Base: `cd13a8e74ee0955835eb79c5200cb0f8ef0acd73`. The approved Quincestone vector identity kit (SHA-256 `4c9601a69e741d7334ea85db7c285bb0e2fa4606ff6dd28759371d044739a6b4`) is the design source. The emblem, micro emblem and outlined title-case Inter Bold lettering are normalized to the existing shared geometry schema; application templates are not independent logo sources.

- Black #000000, titanium #242629, platinum #E5E4E2, utility white #FFFFFF. Identity tokens are separate from semantic product colors.
- Web and Deals: black; Shop: platinum, existing forest/product UI unchanged; Business App, Admin and legacy Account: titanium. The API remains visually neutral and unchanged in functionality.
- The generator retains stable public filenames, generates PNG/ICO and maskable variants, and distributes icons to all visual surfaces. No cinematic images, routes, data, auth or commerce logic are modified.
- The exact review branch `brand/qs-brand-001` has automatic Vercel Git deployments disabled in the root and app configurations, including the API, to respect the no-deployment authorization. Other branch behavior is unchanged. No hosted settings are modified.
- Local evidence: generation with Inkscape and ImageMagick, SVG XML/raster/JSON validation, and `node --test scripts/brand-assets.test.mjs` (3 passing contracts). Full monorepo check requires the complete workspace and locked dependencies; CI and independent Artemis evidence remain required. Trademark and human approval remain pending.

No merge, migration, deployment or production activation is authorized by this candidate.

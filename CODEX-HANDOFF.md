# QS-DESIGN-016 — Codex handoff

Repository `quinceforge/quincestone`, existing PR #205 / branch `codex/account-retirement`.

1. Reconcile the latest branch head with main. Do not overwrite accepted work.
2. Copy the four `.webp` files to `apps/web/public/experience/`.
3. Copy `page-backgrounds.css` to `apps/web/src/page-backgrounds.css` and import it from `apps/web/src/App.tsx` after existing marketing styles.
4. Verify selectors match the current Edge, Deal, Opportunities and Assessment hero components. Fix any specificity conflicts without changing approved canonical tokens.
5. Preserve the four images exactly: no regeneration, no color alteration. They are cropped from user-approved screenshots; request original full-resolution images before a high-density desktop release.
6. Do not use the rejected Commerce reference. Leave Commerce's existing background until a replacement is approved.
7. Verify responsive 390/430/768/1024/1440, readable overlay text, reduced-motion, accessible focus, CTA destinations and layout shifts.
8. Run web typecheck, lint, tests, build and independent CI. Do not merge or deploy without passing acceptance.
9. Document the exact source SHA, screenshots and independent verdict in PR #205.

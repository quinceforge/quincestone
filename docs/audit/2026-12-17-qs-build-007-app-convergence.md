# QS-BUILD-007.1–2 — App convergence candidate

Source baseline: main `490afc78a465afff89bcfa807f7dd740e0d81c22`; prior App candidate `4208cc4f429608e4f9a7ba3463b2010ee7088f2d`; QDS master `01431cb9bd899efa96a08d05a17c7035fc26a08d`.

- Preserve current main's governance, Artemis, API and runner changes. Integrate PR #203's Personal/Business/auth scope. Reconcile its signup browser checks with the current evidence manifest and verification script.
- Adopt owner-approved neutral primitives and opt-in App theme from QDS and PR #203. Retain PR #201 brand assets and legacy semantic roles. Copy QDS planning documents as historical creative direction. Do not import Corporate, Account compatibility, review-only logo assets, or Vercel routing changes from #192 in this release.
- Release gates: exact-head quality/security/controlled-width/Artemis, protected Dev preview from this SHA, confirmed signup/reset delivery, authenticated Personal customer row and order states, verified Business workspace creation and membership-bound access, unauthorized route denial, responsive navigation and contrast. Legacy Account is not retired. No production backend mutation or release before acceptance.
- Dev schema parity is outstanding: the observed Dev migration history contains only the workspace-navigation bootstrap, not the canonical commerce/account migration history. Do not claim live product acceptance from local fixtures alone.

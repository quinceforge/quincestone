# QDS reconciliation register

Status: PLANNED / IMPLEMENTED candidate changes, not VERIFIED.

- Canonical brand.css candidate palette and typography committed in d0fe4c0; shared primitive assertions updated in 4e75f81. Tests not executed.
- docs/03_DESIGN_SYSTEM.md describes QVS 2.0 while main brand.css identifies QVS 3.0. Reconcile documentation and QEU freeze in reviewed activation change; do not declare supersession prematurely.
- apps/web/src/marketing.css overrides qs-ivory, qs-carbon, qs-teal, qs-teal-bright, qs-graphite and qs-stone. Audit all consumers before removing overrides; verify both themes and corporate composition.
- Legacy teal and stone ramps remain for compatibility. Audit direct literals, aliases and all application styles before retiring them.
- Font family declarations do not establish font delivery. Verify existing loaders, licenses, locale coverage and performance; Instrument Serif must remain editorial only.
- Validate dark/light contrast, nested theme behavior, functional states and focus; test responsive typography at all required widths. Complete spacing/geometry in QDS-003.
- Inspect open PR overlap, run pnpm check and visual/functional accessibility tests in a coding executor. No production activation or independent acceptance yet.

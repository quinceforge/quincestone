# Contrast verification (computed)

WCAG 2.2 relative-luminance ratios computed from the token values by `tokens.py`. Translucent tokens are composited over their theme canvas first.

| Theme | Foreground | Background | Ratio | Required | Result | Use |
| --- | --- | --- | ---: | ---: | --- | --- |
| light | `text-primary` #18221E | `bg-canvas` #FBFAF6 | 15.63 | 4.5 | pass | Body text on canvas |
| light | `text-primary` #18221E | `bg-surface` #FFFFFF | 16.32 | 4.5 | pass | Body text on surface |
| light | `text-primary` #18221E | `bg-subtle` #F5F2E9 | 14.58 | 4.5 | pass | Body text on subtle |
| light | `text-primary` #18221E | `bg-sunken` #ECE9DF | 13.44 | 4.5 | pass | Body text on sunken |
| light | `text-primary` #18221E | `bg-raised` #FFFFFF | 16.32 | 4.5 | pass | Body text on raised |
| light | `text-secondary` #54554F | `bg-canvas` #FBFAF6 | 7.21 | 4.5 | pass | Secondary text |
| light | `text-secondary` #54554F | `bg-surface` #FFFFFF | 7.53 | 4.5 | pass | Secondary text on surface |
| light | `text-secondary` #54554F | `bg-subtle` #F5F2E9 | 6.73 | 4.5 | pass | Secondary text on subtle |
| light | `text-secondary` #54554F | `bg-sunken` #ECE9DF | 6.20 | 4.5 | pass | Secondary text on sunken |
| light | `text-tertiary` #6B6B65 | `bg-canvas` #FBFAF6 | 5.13 | 4.5 | pass | Tertiary text (metadata) |
| light | `text-tertiary` #6B6B65 | `bg-surface` #FFFFFF | 5.36 | 4.5 | pass | Tertiary text on surface |
| light | `text-tertiary` #6B6B65 | `bg-subtle` #F5F2E9 | 4.79 | 4.5 | pass | Tertiary text on subtle |
| light | `text-link` #105747 | `bg-canvas` #FBFAF6 | 8.12 | 4.5 | pass | Links |
| light | `text-link` #105747 | `bg-surface` #FFFFFF | 8.48 | 4.5 | pass | Links on surface |
| light | `text-brand` #146B5A | `bg-surface` #FFFFFF | 6.40 | 4.5 | pass | Brand text |
| light | `text-inverse` #F5F2E9 | `bg-inverse` #18221E | 14.58 | 4.5 | pass | Inverse text |
| light | `inverse-link` #83CBB2 | `bg-inverse` #18221E | 8.67 | 4.5 | pass | Action link in a toast |
| light | `inverse-success` #83CBB2 | `bg-inverse` #18221E | 8.67 | 3.0 | pass | Success icon in a toast |
| light | `inverse-error` #F2958C | `bg-inverse` #18221E | 7.35 | 3.0 | pass | Error icon in a toast |
| light | `action-primary-text` #FFFFFF | `action-primary` #146B5A | 6.40 | 4.5 | pass | Primary button label |
| light | `action-primary-text` #FFFFFF | `action-primary-hover` #105747 | 8.48 | 4.5 | pass | Primary button label, hover |
| light | `action-secondary-text` #18221E | `bg-surface` #FFFFFF | 16.32 | 4.5 | pass | Secondary button label |
| light | `text-on-brand` #FFFFFF | `bg-brand` #146B5A | 6.40 | 4.5 | pass | Text on brand fill |
| light | `text-primary` #18221E | `bg-selected` #EFF6F3 | 14.88 | 4.5 | pass | Selected row text |
| light | `text-brand` #146B5A | `bg-selected` #EFF6F3 | 5.84 | 4.5 | pass | Selected nav item |
| light | `success-text` #2C7038 | `success-bg` #EAF4EA | 5.35 | 4.5 | pass | Success message |
| light | `warning-text` #94500A | `warning-bg` #FBF0DE | 5.46 | 4.5 | pass | Warning message |
| light | `error-text` #B3261E | `error-bg` #FBEAE8 | 5.61 | 4.5 | pass | Error message |
| light | `info-text` #2457A6 | `info-bg` #E9EFF9 | 6.08 | 4.5 | pass | Info message |
| light | `success-text` #2C7038 | `bg-surface` #FFFFFF | 6.03 | 4.5 | pass | Success text inline |
| light | `warning-text` #94500A | `bg-surface` #FFFFFF | 6.16 | 4.5 | pass | Warning text inline |
| light | `error-text` #B3261E | `bg-surface` #FFFFFF | 6.54 | 4.5 | pass | Error text inline |
| light | `info-text` #2457A6 | `bg-surface` #FFFFFF | 7.03 | 4.5 | pass | Info text inline |
| light | `highlight-text` #4D370B | `highlight` #F8EDD3 | 9.67 | 4.5 | pass | Highlight chip |
| light | `border-control` #8D8C85 | `bg-surface` #FFFFFF | 3.37 | 3.0 | pass | Input border (non-text, 1.4.11) |
| light | `border-control` #8D8C85 | `bg-canvas` #FBFAF6 | 3.23 | 3.0 | pass | Input border on canvas (1.4.11) |
| light | `border-strong` #8D8C85 | `bg-surface` #FFFFFF | 3.37 | 3.0 | pass | Strong divider / checkbox (1.4.11) |
| light | `focus-color` #146B5A | `bg-canvas` #FBFAF6 | 6.13 | 3.0 | pass | Focus ring (2.4.13) |
| light | `focus-color` #146B5A | `bg-surface` #FFFFFF | 6.40 | 3.0 | pass | Focus ring on surface (2.4.13) |
| light | `symbol` #146B5A | `bg-canvas` #FBFAF6 | 6.13 | 3.0 | pass | Symbol (graphical object) |
| light | `accent` #146B5A | `bg-surface` #FFFFFF | 6.40 | 3.0 | pass | Accent indicators |
| light | `text-disabled` #8D8C85 | `bg-surface` #FFFFFF | 3.37 | - | exempt | Disabled text (exempt, reported) |
| dark | `text-primary` #F2F0E8 | `bg-canvas` #0E1512 | 16.22 | 4.5 | pass | Body text on canvas |
| dark | `text-primary` #F2F0E8 | `bg-surface` #141C18 | 15.22 | 4.5 | pass | Body text on surface |
| dark | `text-primary` #F2F0E8 | `bg-subtle` #141C18 | 15.22 | 4.5 | pass | Body text on subtle |
| dark | `text-primary` #F2F0E8 | `bg-sunken` #0A100D | 16.84 | 4.5 | pass | Body text on sunken |
| dark | `text-primary` #F2F0E8 | `bg-raised` #1F2723 | 13.41 | 4.5 | pass | Body text on raised |
| dark | `text-secondary` #B9BCB3 | `bg-canvas` #0E1512 | 9.61 | 4.5 | pass | Secondary text |
| dark | `text-secondary` #B9BCB3 | `bg-surface` #141C18 | 9.02 | 4.5 | pass | Secondary text on surface |
| dark | `text-secondary` #B9BCB3 | `bg-subtle` #141C18 | 9.02 | 4.5 | pass | Secondary text on subtle |
| dark | `text-secondary` #B9BCB3 | `bg-sunken` #0A100D | 9.98 | 4.5 | pass | Secondary text on sunken |
| dark | `text-tertiary` #90958D | `bg-canvas` #0E1512 | 6.05 | 4.5 | pass | Tertiary text (metadata) |
| dark | `text-tertiary` #90958D | `bg-surface` #141C18 | 5.68 | 4.5 | pass | Tertiary text on surface |
| dark | `text-tertiary` #90958D | `bg-subtle` #141C18 | 5.68 | 4.5 | pass | Tertiary text on subtle |
| dark | `text-link` #9DD8C3 | `bg-canvas` #0E1512 | 11.50 | 4.5 | pass | Links |
| dark | `text-link` #9DD8C3 | `bg-surface` #141C18 | 10.79 | 4.5 | pass | Links on surface |
| dark | `text-brand` #83CBB2 | `bg-surface` #141C18 | 9.22 | 4.5 | pass | Brand text |
| dark | `text-inverse` #18221E | `bg-inverse` #F5F2E9 | 14.58 | 4.5 | pass | Inverse text |
| dark | `inverse-link` #105747 | `bg-inverse` #F5F2E9 | 7.58 | 4.5 | pass | Action link in a toast |
| dark | `inverse-success` #146B5A | `bg-inverse` #F5F2E9 | 5.72 | 3.0 | pass | Success icon in a toast |
| dark | `inverse-error` #B3261E | `bg-inverse` #F5F2E9 | 5.84 | 3.0 | pass | Error icon in a toast |
| dark | `action-primary-text` #10231D | `action-primary` #83CBB2 | 8.71 | 4.5 | pass | Primary button label |
| dark | `action-primary-text` #10231D | `action-primary-hover` #9DD8C3 | 10.19 | 4.5 | pass | Primary button label, hover |
| dark | `action-secondary-text` #F2F0E8 | `bg-surface` #141C18 | 15.22 | 4.5 | pass | Secondary button label |
| dark | `text-on-brand` #10231D | `bg-brand` #83CBB2 | 8.71 | 4.5 | pass | Text on brand fill |
| dark | `text-primary` #F2F0E8 | `bg-selected` #1C2B25 | 12.95 | 4.5 | pass | Selected row text |
| dark | `text-brand` #83CBB2 | `bg-selected` #1C2B25 | 7.84 | 4.5 | pass | Selected nav item |
| dark | `success-text` #8FCF98 | `success-bg` #14261A | 8.73 | 4.5 | pass | Success message |
| dark | `warning-text` #F0B766 | `warning-bg` #2B1F0E | 8.94 | 4.5 | pass | Warning message |
| dark | `error-text` #F2958C | `error-bg` #2E1513 | 7.67 | 4.5 | pass | Error message |
| dark | `info-text` #A0BEF0 | `info-bg` #141E31 | 8.83 | 4.5 | pass | Info message |
| dark | `success-text` #8FCF98 | `bg-surface` #141C18 | 9.55 | 4.5 | pass | Success text inline |
| dark | `warning-text` #F0B766 | `bg-surface` #141C18 | 9.65 | 4.5 | pass | Warning text inline |
| dark | `error-text` #F2958C | `bg-surface` #141C18 | 7.82 | 4.5 | pass | Error text inline |
| dark | `info-text` #A0BEF0 | `bg-surface` #141C18 | 9.20 | 4.5 | pass | Info text inline |
| dark | `highlight-text` #E9C97E | `highlight` #2F2D1B | 8.68 | 4.5 | pass | Highlight chip |
| dark | `border-control` #6E7872 | `bg-surface` #141C18 | 3.80 | 3.0 | pass | Input border (non-text, 1.4.11) |
| dark | `border-control` #6E7872 | `bg-canvas` #0E1512 | 4.05 | 3.0 | pass | Input border on canvas (1.4.11) |
| dark | `border-strong` #66716B | `bg-surface` #141C18 | 3.42 | 3.0 | pass | Strong divider / checkbox (1.4.11) |
| dark | `focus-color` #83CBB2 | `bg-canvas` #0E1512 | 9.83 | 3.0 | pass | Focus ring (2.4.13) |
| dark | `focus-color` #83CBB2 | `bg-surface` #141C18 | 9.22 | 3.0 | pass | Focus ring on surface (2.4.13) |
| dark | `symbol` #F5F2E9 | `bg-canvas` #0E1512 | 16.53 | 3.0 | pass | Symbol (graphical object) |
| dark | `accent` #83CBB2 | `bg-surface` #141C18 | 9.22 | 3.0 | pass | Accent indicators |
| dark | `text-disabled` #5E655F | `bg-surface` #141C18 | 2.90 | - | exempt | Disabled text (exempt, reported) |
| brand | `#146B5A` #146B5A | `#F5F2E9` #F5F2E9 | 5.72 | 3.0 | pass | Forest symbol on Chalk |
| brand | `#146B5A` #146B5A | `#FFFFFF` #FFFFFF | 6.40 | 3.0 | pass | Forest symbol on White |
| brand | `#F5F2E9` #F5F2E9 | `#146B5A` #146B5A | 5.72 | 3.0 | pass | Chalk symbol on Forest (app icon) |
| brand | `#18221E` #18221E | `#F5F2E9` #F5F2E9 | 14.58 | 3.0 | pass | Charcoal wordmark on Chalk |
| brand | `#F5F2E9` #F5F2E9 | `#18221E` #18221E | 14.58 | 3.0 | pass | Chalk on Charcoal |
| brand | `#83CBB2` #83CBB2 | `#10231D` #10231D | 8.71 | 3.0 | pass | Mint on Deep Forest |
| brand | `#D9AA47` #D9AA47 | `#18221E` #18221E | 7.61 | 3.0 | pass | Quince accent on Charcoal |
| brand | `#D9AA47` #D9AA47 | `#146B5A` #146B5A | 2.98 | 3.0 | fails; prohibited by misuse rule | Quince on Forest: PROHIBITED pairing (retires the #171 Forest + Quince icon variant) |
| brand | `#D9AA47` #D9AA47 | `#F5F2E9` #F5F2E9 | 1.92 | 3.0 | fails; prohibited by misuse rule | Quince on Chalk: PROHIBITED pairing |

**93 pairings checked, 0 failures.**

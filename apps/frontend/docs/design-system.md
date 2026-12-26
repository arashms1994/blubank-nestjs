# Design system

The source values for the light and dark themes are in `design/tokens/tokens.computed.json`. Storybook's **Design System / Tokens / Gallery** shows the palette and Persian type scale. **Design System / Components / Gallery** documents the UI primitives and their main states in both themes.

## Foundations

- Vazirmatn is loaded from `public/fonts/Vazirmatn-Variable.woff2` with `font-display: swap`.
- Persian digits use the `ss01` OpenType feature. Apply `latin-digits` to usernames, referral codes, and the username on the status screen. Password-field Latin digits remain a student exercise.
- The default spacing step is 4px. The base radius is 10px; controls use `--control-radius` (14px) and sheets/dialogs use `--sheet-radius` (18px).
- The enrollment frame is limited to 390px, matching the mobile reference viewport. On wider screens it stays centered with desktop gutters. Bottom actions use `--safe-area-bottom` to account for the device safe area.
- Color values come from the computed token snapshot. Components use semantic classes such as `bg-primary`, `text-muted-foreground`, `border-border`, and `bg-scrim`.

## Components

| Component                         | Variants and states                                                        |
| --------------------------------- | -------------------------------------------------------------------------- |
| Button                            | solid, soft, outline, quiet, danger; lg, md, sm, fab; disabled and loading |
| PrimaryButton, NextButton         | reusable primary and forward actions                                       |
| Field                             | default, hint, error, disabled                                             |
| PasswordField, PasswordRules      | hidden/visible password and satisfied/unmet rules                          |
| OtpInput                          | controlled one-time code with LTR cells                                    |
| Switch                            | unchecked, checked, disabled                                               |
| ActionSheet, ConfirmDialog, Scrim | bottom sheet, alert dialog, and modal overlay                              |
| Skeleton, Separator               | loading placeholder and content divider                                    |
| AppHeader, SupportSheet           | RTL back/support actions and support information                           |
| StepList                          | complete, current, and upcoming steps                                      |
| DateWheels                        | Jalali day, month, and year selectors                                      |
| Icon, NationalIdIcon              | semantic Lucide mapping and custom identity icon                           |
| ThemeToggle                       | light/dark switch for the client theme provider                            |

## Rules

- Use CVA for component variants and reuse existing primitives before adding another component.
- Use logical RTL properties such as `ms-*`, `me-*`, `ps-*`, and `pe-*`.
- Use design tokens for color, radius, spacing, layout, and safe-area values. Avoid hex colors and arbitrary Tailwind values in component markup.
- Keep shared components and feature logic free of `next/*` imports. Storybook uses Vite so these components can move to a React/Vite host later.
- Keep visible copy in Persian. Put brand values in `src/config/brand.ts` and pass runtime environment values through the platform adapter.

## Token verification

Playwright read all 165 snapshot properties in each theme from the Storybook canvas (330 comparisons). All semantic and palette values matched. Fourteen raw string differences were limited to `--tw-*` animation internals: registered zero angles and lengths serialize as `0deg` and `0px`, and zero-blur defaults are not inherited by the panel. These values have no visual effect.

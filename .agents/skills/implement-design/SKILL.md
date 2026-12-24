---
name: implement-design
description: Implement or fix the requested frontend screen IDs against the design references, measure light and dark states, and verify the real browser flow. Use for design-to-code work.
---

# Implement design

Input: screen IDs (for example E03)

Work only on the requested screen IDs and every state listed for them in design/screen-map.json.

## Read

1. Read AGENTS.md, apps/frontend/AGENTS.md when present, apps/frontend/docs/design-system.md when present, and design/README.md. Read the relevant design report when present: design/REPORT.md for enrollment or design/REPORT.login.md for login. Ignore obsolete API details in reference reports.
2. For each ID, inspect every matching PNG in design/screens/light and design/screens/dark, its entries in design/screen-map.json, and the relevant report rows for behavior, fields, copy, and states. Use the map-level testData for fixture and end-to-end flows. An entry file identifies the frame; id, screen, and state identify the case; url, when present, provides the development route and ?fixture= state; mask lists selectors to exclude; knownDiff explains intentional differences. Do not invent a route when url is absent.
3. Inspect matching legacy code under design/reference when it exists. Treat it as context and port ideas rather than copying it blindly.
4. Inspect existing frontend components, features, and styles under apps/frontend/src. Reuse existing components and design tokens. Avoid hex colors and arbitrary values; add a token when the design needs a value the system does not have.

## Build and measure

1. Implement the requested route using the existing frontend and backend APIs. Do not edit apps/backend. Use a dev-only ?fixture=<state> only when the project already supports that development workflow; do not ship fixtures.
2. Run node scripts/diff-all.mjs <id> only when the requested screen-map entries have a url; it captures both themes and writes .design-diff/SCOREBOARD.md. The current map has no entry-level url, so this script skips all current states. For released screens, use pnpm --filter frontend exec playwright test e2e/design.spec.ts -g <id> when that spec exists and its required services are running. If neither measurement route exists, report that the state is not wired for measurement; do not create fixtures or rewrite the scripts.
3. Inspect .design-diff/<theme>/<state>/compare.png for every state that is not a close match. Fix the worst bands first and remeasure, up to six rounds per screen. If light matches and dark does not, fix the shared token before adding a theme-specific override. Treat knownDiff as intentional only when the current mismatch matches the explanation in screen-map.json.
4. Use the Playwright MCP tools for the real flow without fixtures at 390x844 in both themes: type, blur, submit, go back, switch theme, and use keyboard-only navigation. Check the browser console for errors.

## Finish

Run the design-reviewer skill as an independent reviewer with filesystem writes disabled when the harness can enforce that restriction. If it cannot, run the reviewer in a new read-only session. Apply must-fix findings in the implementation session, then rerun the measurements.

Run pnpm --filter frontend lint and pnpm --filter frontend typecheck. Run pnpm --filter frontend test:e2e when the project has the relevant tests and required services. Report the result for every requested screen state and identify any remaining mismatch or unavailable check.
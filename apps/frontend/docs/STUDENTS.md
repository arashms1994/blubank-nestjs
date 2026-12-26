# Student guide

This app is a client-rendered React teaching template. Next.js provides static files and route fallbacks; enrollment UI, state, validation, and service calls live outside Next-specific APIs so the React feature code can move to Vite later.

## Project map

- `src/app/` contains the static route shell, global styles, metadata, and environment adapter.
- `src/components/ui/` contains reusable primitives and Storybook stories.
- `src/features/enrollment/` contains the screen flow, fixtures, draft store, schemas, and service adapters.
- `design/screens/` contains light and dark reference frames; `design/screen-map.json` links each state to its route, fixture, test data, masks, and known differences.
- `e2e/` contains browser tests for the mock enrollment flow.

## Figma to measured UI

Export each Figma frame to `design/screens/light` or `design/screens/dark` with the same filename already listed in `screen-map.json`. Keep the 390×844 viewport, add the state to the screen map, and provide a deterministic `?fixture=<state>` route while that screen is under development. Run Storybook for component work, then run the screen through the browser and compare it with both reference themes. Fix the largest mismatch first and repeat until the scoreboard is close or the remaining difference is recorded as `knownDiff`.

```sh
pnpm --filter frontend storybook
node scripts/diff-all.mjs E03 E04
```

The enrollment screens use a mock service by default. The `http` adapter is intentionally disconnected until students wire it to the backend. The draft store persists user-entered enrollment fields for the current tab session; OTP and password values are never stored.

## Exercises

1. Implement `src/features/enrollment/api/http-enrollment-service.ts` against the new backend.
2. Add a resend-OTP countdown.
3. Apply Latin digits to the password field.
4. Add an abandon-enrollment action.
5. Add an LTR build and swap directional icons.
6. Add a toast component and use it for non-blocking feedback.

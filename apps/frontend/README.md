# Frontend teaching template

This app uses Next.js 16 as a static-export shell around client-rendered React UI. Shared components and enrollment logic stay independent of `next/*` so the UI can move to a Vite React project later.

## Component work

Start Storybook with `pnpm --filter frontend storybook` and open `http://localhost:6006`. Run the static Storybook build with `pnpm --filter frontend build-storybook`. Components and their examples live under `src/components/ui/`; the token and component galleries show light and dark themes together.

## App work

Run the development shell with `pnpm --filter frontend dev`. Build the static site with `pnpm --filter frontend build`; `pnpm --filter frontend start` serves the generated `out/` directory on port 3000.

Read `AGENTS.md`, `CLAUDE.md`, and `docs/design-system.md` before changing the frontend. Keep the enrollment service mockable, keep the UI client-side, and do not edit `apps/backend`.

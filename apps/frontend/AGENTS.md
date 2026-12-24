# Frontend agent guidance

- This app uses Next.js 16 only as a static-export shell. Keep rendered UI client-side, do not use SSR, server generation, Server Actions, API routes, or Cache Components.
- Keep portable React UI and enrollment logic under `src/components/` and `src/features/`. Only route, metadata, and build adapters under `src/app/` may import `next/*`.
- Use design tokens from `src/app/globals.css`, CVA variants, and logical RTL classes. Add a token when a required value does not exist; avoid hex colors and arbitrary Tailwind values in components.
- Read brand text through `src/config/brand.ts` and the platform adapter in `src/app/public-config.ts`.
- Build and document shared components in Storybook before composing enrollment screens. Stories must cover light and dark themes and the meaningful component states.
- Keep enrollment calls behind the mockable service boundary. Do not call a real API or access `apps/backend`.
- Give every screen-map state a deterministic fixture. Measure both themes with `node scripts/diff-all.mjs <ids>` when the entries have fixture URLs.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

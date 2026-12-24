# AGENTS.md

Guidance for AI coding sessions in this repository. See `README.md` for the human-facing overview.

## Rules

Only the project owner adds rules to this section. Don't invent new ones.

### Commits

- **One prompt → one review → one commit.** Each prompt results in exactly one commit. Never split a prompt's work into several commits.
- **The owner must personally review the changes before any commit.** Leave all changes uncommitted and stop until the project owner has reviewed them and explicitly asked for the commit.
- Commit messages follow Conventional Commits (enforced by commitlint).
- No `Co-Authored-By` trailer in commit messages.

### Code

- No `any`, no `@ts-ignore`, no deprecated APIs or flags, and no TODO placeholders.
- In `apps/backend`, write every human-readable message passed to `AppException` in Persian. Keep machine-readable error codes and technical identifiers in their established form; do not expose internal or sensitive details in the message.
- Never loosen strictness to silence an error. Fix the root cause.
- Every app has the same script names: `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `clean`. An app without tests must still exit successfully on `test`.
- The happy path of every method runs at its end. Conditions act only as guards: check the opposite case and exit early, instead of wrapping the main flow in an `if`.
- Don't create a shared UI package (`@repo/ui`). frontend and admin have different component sets.
- Write the app's setup configuration inline in `main.ts`. Don't create separate setup files such as `app.setup.ts` or `http.ts`.
- Each app's `.env.example` contains only what is needed to boot. Don't add env-validation code unless asked.
- Use the latest stable versions. Check them with `pnpm view <pkg> version` and CLI flags with `--help`, not from memory.

### Turborepo

- Follow the Turborepo skill in `.agents/skills/turborepo/`. It reads the docs bundled with the installed `turbo` (`node_modules/turbo/docs/README.md`). If the skill conflicts with a prompt, the skill wins, and the conflict must be reported.

### Design tooling permissions

- For design workflows, allow Playwright MCP tools and the commands `node scripts/design-diff.mjs ...` and `node scripts/diff-all.mjs ...` without repeated approval when the harness supports command rules.
- Do not edit files under `apps/backend/` during design-to-code work. Before any commit, check `git status --short -- apps/backend`.
- These instructions are not enforced by the current tool's permission system; they document the intended scope only.

### Definition of done

- `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` pass with zero errors and zero warnings, and running `pnpm build` a second time reports `FULL TURBO`.
- **Every task must be built and run before it is reported as done.** Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; run `pnpm build` a second time to verify `FULL TURBO`. Run `pnpm dev` and, after building, `pnpm start`; confirm every app boots without errors and answers on its port: frontend on 3000, admin on 5173 (dev) and 4173 (start), and backend on 4000 (`GET /health`). Stop the processes afterwards. If any check fails or any app fails to build or run, report the failure and do not call the task done.

### Architecture decisions (ADR)

- **Ask before writing an ADR.** Before starting a task, check whether it makes an architectural decision: a new framework, library or tool, a change in project structure, a new pattern, how the apps communicate, infrastructure, or replacing an earlier decision. If it does, stop and ask whether to write an ADR. Don't write one without a yes.
- If the answer is yes, write only the ADR in that prompt, then stop for review. Don't implement the decision until the ADR is approved.
- ADRs go at the end of `DECISIONS.md` and are written in Persian. Package names, code and file paths stay in English.
- Keep ADRs short and easy to read in Persian.
- Follow the existing format in `DECISIONS.md` exactly:
  - Heading `## ADR-NNN: <title>`, where `NNN` is the next number (three digits).
  - **وضعیت** and **تاریخ** (today, `YYYY-MM-DD`).
  - Three sections: `### دلیل`, `### راه‌حل`, `### هزینه`, each as short bullets.
  - A `---` separator before each new ADR.
- New ADRs start as `پیشنهادی`. Only the project owner changes the status to `پذیرفته‌شده` or `ردشده`.
- Never edit an accepted ADR. To change a decision, write a new ADR and set the old one's status to `جایگزین‌شده با ADR-NNN`.

## Repository facts

- pnpm 12 workspaces + Turborepo 2. The apps are `frontend` (Next.js 16, port 3000), `admin` (Vite 8 + React 19, port 5173) and `backend` (NestJS 12, port 4000). There is no `packages/` directory. Each app keeps its own tsconfig and `eslint.config.js`.
- Node 24 LTS (`.nvmrc`, `engines.node >=24.15`). The pnpm version is pinned through `packageManager` and `devEngines`.
- Shared dependency versions live in the `catalog:` section of `pnpm-workspace.yaml`.
- pnpm 12 reads its settings from `pnpm-workspace.yaml`, not `.npmrc`. A dependency with a build script must be listed under `allowBuilds`, or the install fails.
- Turborepo runs in strict env mode, so a variable a task reads must be declared in `turbo.json` (`env` or `passThroughEnv`). Each app's `.env*` files are part of its `build` and `test` hashes.
- Prettier uses the root `prettier.config.mjs` and `.prettierignore`, and is run from the root.
- `apps/frontend/AGENTS.md` is managed by `next dev`. The Next.js docs are in `apps/frontend/node_modules/next/dist/docs/`.
- The backend is ESM (`module: nodenext`), so relative imports use a `.js` suffix. Nest dependency injection relies on `emitDecoratorMetadata`, so an injected class must not be imported with `import type`. That is why the backend's tsconfig disables `verbatimModuleSyntax` and its ESLint config disables `consistent-type-imports`.
- The backend's tests use Vitest: `*.spec.ts` for unit tests, and `test/*.e2e-spec.ts` run with `pnpm --filter backend test:e2e`.

## Database (PostgreSQL + MikroORM)

- Postgres runs in Docker via docker compose. Never point local code at a shared or production database.
- MikroORM is the only way the app talks to Postgres. No raw pg client, no other ORM.
- Schema changes go only through migrations: change the entity → `db:migration:create` → read the generated SQL → `db:migration:up`.
- Never use schema:update or synchronize. Never edit a migration that has already run; write a new one.
- Entities:
  - One entity per file, `<name>.entity.ts`, inside its feature's `entities/` folder.
  - Class names are singular PascalCase (Enrollment).
  - Table names are plural snake_case, set explicitly: `@Entity({ tableName: 'enrollments' })`.
  - Fields are camelCase in code; MikroORM maps them to snake_case columns.
  - Add a field only when the feature that needs it is built. New columns on existing tables must be nullable or have a default.
  - Register entities with `MikroOrmModule.forFeature` in their own module. Never use another feature's entities or repositories directly; go through its exported service.
- Changes are saved only by `em.flush()`. Use one flush per use case, and `em.transactional()` when several changes must succeed or fail together.
- Outside an HTTP request (crons, scripts), never use the global EntityManager. Use `em.fork()` or `@CreateRequestContext()`.
- All primary keys must use PostgreSQL `bigint`.
- Every entity extends `BaseEntity`: `id`, `createdAt`, `updatedAt`, `createdBy`, `updatedBy`.
  - Never redefine these fields.
  - Never set them by hand; PostgreSQL generates the ID and MikroORM fills the inherited audit fields via `onCreate` and `onUpdate`.
- `createdBy` and `updatedBy` are nullable `bigint` columns with no foreign key. Leave both `null` until the auth module is added.
- All dates are UTC, stored in `timestamptz`. Convert to Tehran time only for display or in queries that depend on local time.
- `updatedAt` is nullable on creation and is set by `onUpdate` when the entity is first updated.
- Every migration has a working `down()`. Never edit a migration that has already been applied; add a new one.

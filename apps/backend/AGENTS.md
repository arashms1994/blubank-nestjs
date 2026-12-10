# AGENTS.md

Backend-specific guidance for AI coding sessions. The root `AGENTS.md` applies here too.

## Rules

Only the project owner adds rules to this section. Don't invent new ones.

### Errors

- The `message` of every `AppException` is written in Persian, never in English, because the app's users speak Persian.

### Module structure

- Each module has exactly one controller, `<module>.controller.ts`. New routes go into it; never add a second controller (such as `enrollment-steps.controller.ts`) to a module.
- Inside a module, files are grouped by kind into these folders only:
  - `entities/`: entities and their enums
  - `schemas/`: zod schemas
  - `services/`: services
  - `guards/`: guards and the decorators that go with them
- Only `<module>.module.ts` and `<module>.controller.ts` stay at the module's root. Each spec file sits next to its source.
- Don't create other folders inside a module (no per-feature folders such as `steps/`).

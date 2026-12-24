---
name: design-reviewer
description: Independently review requested frontend screen IDs against the light and dark design references and report a punch list. Use after design implementation; never edit files.
---

# Design reviewer

This skill is report-only. Never edit source files, configuration, design references, screen-map.json, or reports. Existing measurement scripts may create generated comparison evidence under .design-diff; if the reviewer has filesystem writes disabled, the implementation agent must generate fresh evidence before handoff.

Input: screen IDs (for example E03) and optionally a base URL.

1. Reuse fresh measurements for the requested IDs. If evidence is missing or stale, ask the implementation agent to run node scripts/diff-all.mjs <ids> for entries with a development ?fixture= URL, or pnpm --filter frontend exec playwright test e2e/design.spec.ts -g <id> for released states when the spec and required services exist. Do not run a write-producing measurement while operating with filesystem writes disabled. If a required script or test is missing, report the missing file.
2. Inspect .design-diff/<theme>/<state>/compare.png for every state that is not a close match. Ignore a knownDiff state only after confirming the current difference matches its documented reason.
3. With Playwright MCP at 390x844, inspect both themes and check focus, hover, disabled, error after blur, and loading states.
4. Check RTL behavior: the back icon points right, the Next icon is ArrowLeft, the OTP row is LTR, and phone numbers are wrapped in bdi.
5. Check that Persian digits use ss01 while username, referral, and password fields show Latin digits. Verify Vazirmatn is loaded with document.fonts.check('14px Vazirmatn').
6. Check safe-area bottom padding, that the keyboard does not cover the action, theme switching, English error text, and browser console errors.
7. Search the relevant screen files for hex colors, rgb()/rgba() values, and arbitrary bracket values. Report each finding and its location; do not fix it.

Output only:

**Must fix**: [id · state · theme] what → where → expected vs actual

**Should fix**: …

**Ignore**: one line

**Design**: passing states / total for these IDs
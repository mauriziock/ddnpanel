## Why

The panel now has a reproducible Node.js 22/pnpm environment, an automated Vitest suite, and a validated Docker-lock baseline, but its modern lint configuration still reports 100 errors and 68 warnings across 39 files. The remaining React Hooks, boundary typing, module-format, markup, and dead-code findings prevent lint from acting as a trustworthy verification gate and make further behavior-preserving work harder to review.

## What Changes

- Extend the existing pnpm/Vitest/Testing Library harness only where a lint-motivated runtime refactor needs additional behavioral protection; no new test dependency is expected by default.
- Apply a documented RED-GREEN-REFACTOR cycle to every production-code change: a targeted failing lint check is sufficient for purely static corrections, while runtime-affecting refactors require a failing behavioral test first.
- Eliminate the existing TypeScript, React Hooks, module-format, Next.js markup, and dead-code lint findings without intentionally changing user-visible behavior.
- Add stable type-check and zero-warning lint commands, then make CI run tests, lint, TypeScript, and the production build after a frozen pnpm install.
- Preserve the archived `fix-docker-container-lock` behavior and its 12 deterministic regression tests plus the opt-in three-scenario real-Docker acceptance test.
- Exclude dependency modernization, new panel features, and further macOS/x86 portability behavior from this change.

## Capabilities

### New Capabilities

- `verified-code-quality-baseline`: A reproducible, TDD-backed development baseline in which lint, tests, type checking, and the production build pass before changes are accepted.

### Modified Capabilities

None.

## Impact

- Affects TypeScript and React source files under `panel/app`, `panel/components`, and `panel/lib`, plus legacy scripts under `panel/scripts`.
- Reuses the exact-version Vitest, Testing Library, and jsdom toolchain already admitted by the pnpm supply-chain policy; any newly demonstrated dependency need still requires release-age, provenance, advisory, and necessity checks.
- Updates package scripts, test fixtures where needed, and CI verification, but does not intentionally change public APIs, persisted data, authorization behavior, Docker controls, or UI behavior.
- Starts from the committed and archived `fix-docker-container-lock` baseline; its overlapping dashboard, settings, and Docker route behavior must remain covered throughout cleanup.

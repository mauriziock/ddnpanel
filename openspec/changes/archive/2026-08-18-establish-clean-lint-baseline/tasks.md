## 1. Establish the Implementation Baseline

- [x] 1.1 Confirm the branch contains the archived `fix-docker-container-lock` baseline, run its 12 deterministic tests and three real-Docker acceptance scenarios where prerequisites are available, and record their results before touching overlapping source files.
- [x] 1.2 Under Node.js 22, run the frozen pnpm install, current tests, lint JSON report, `pnpm exec tsc --noEmit`, production build, peer check, and dependency audit; record every command and result in a change verification log.
- [x] 1.3 Regenerate the lint inventory by rule and file, reconcile it with the expected 100 errors and 68 warnings across 39 files, and adopt the reconciled report as this change's RED baseline.
- [x] 1.4 Record behavior-preservation smoke expectations for login, session, root redirect, dashboard, settings, files, and available Docker controls before source cleanup begins.

## 2. Complete the Existing Test and Verification Contract

- [x] 2.1 Review the existing Vitest, Testing Library, jsdom, route, component, and real-Docker test setup; map each upcoming runtime-sensitive refactor to the lowest adequate existing layer before considering any additional dependency.
- [x] 2.2 Add only the deterministic filesystem fixtures, complete external-boundary fixtures, and common setup demonstrated necessary by upcoming tests, without adding test-only APIs to production code.
- [x] 2.3 Add a stable `typecheck` package script, retain the existing `test` and `test:e2e:docker` commands, and make `lint` enforce `--max-warnings 0` without reducing rule scope or strength.
- [x] 2.4 Update CI to use the frozen pnpm install and run deterministic tests, zero-warning lint, type checking, and the production build on Node.js 22; keep the socket-dependent Docker acceptance command explicit and local rather than conditionally skipped in CI.

## 3. Correct Dashboard and Settings React Behavior with TDD

- [x] 3.1 Write focused behavioral tests for dashboard shortcut loading, authentication redirect, and operation state behavior affected by hook dependencies; run them to record the expected RED failures.
- [x] 3.2 Apply the minimum dashboard hook ordering, dependency, state-transition, and event-time ID changes that make the new tests pass; record targeted test and lint GREEN results.
- [x] 3.3 Write focused behavioral tests for settings initial loading, role-dependent Docker loading, and state synchronization affected by hook dependencies; run them to record the expected RED failures.
- [x] 3.4 Apply the minimum settings hook ordering and dependency corrections that make the new tests pass without altering the incorporated Docker-lock behavior; record targeted test and lint GREEN results.
- [x] 3.5 Replace dashboard and settings boundary `any` values, unsafe caught errors, and `@ts-ignore` directives with explicit types or `unknown` narrowing, using targeted lint failures as RED where runtime logic is unchanged.
- [x] 3.6 Remove unused dashboard/settings symbols and correct their markup findings in static RED-GREEN lint cycles.
- [x] 3.7 Run the complete accumulated test suite after dashboard/settings refactoring and confirm their API and UI outputs still match the recorded baseline.

## 4. Correct File Manager and Supporting React Components with TDD

- [x] 4.1 Write behavioral tests for file loading, selection, keyboard actions, bulk actions, and operation tracking affected by FileManager hook dependencies; run them to record expected RED failures.
- [x] 4.2 Apply the minimum FileManager data-flow, dependency, callback, and non-deterministic ID corrections that make the tests pass; record targeted test and lint GREEN results.
- [x] 4.3 Write behavioral tests for FileEditor loading and ContextMenu/SettingsContext state synchronization; run them to record the expected RED failures.
- [x] 4.4 Apply the minimum FileEditor, ContextMenu, and SettingsContext hook/state corrections that make the tests pass; record targeted test and lint GREEN results.
- [x] 4.5 Correct FileManagerSidebar declaration ordering and explicit types with targeted RED-GREEN checks, adding a behavioral test first if runtime logic must move.
- [x] 4.6 Replace unsafe icon/component registry values with precise React types and remove unused symbols in FileIcon, appIcons, media, profile, and supporting components using static RED-GREEN lint cycles.
- [x] 4.7 Replace affected raw images and internal anchors with equivalent Next.js primitives, escape JSX text, and verify rendering behavior with targeted tests or smoke checks.
- [x] 4.8 Run the complete accumulated suite after the component refactors and confirm file and UI behavior remains consistent with the baseline.

## 5. Type and Protect API Boundaries with TDD

- [x] 5.1 Write failing route/domain tests for valid and malformed file API inputs, filesystem error mapping, and response shapes before changing files API runtime logic.
- [x] 5.2 Introduce focused file request/response types and `unknown`/Node.js error narrowing, replace dynamic `require()` usage with ESM-compatible imports, and make the file API tests and targeted lint pass.
- [x] 5.3 Write failing route/domain tests for valid and malformed user, password, drive, wallpaper, shortcut, and folder request payloads before adding runtime narrowing.
- [x] 5.4 Introduce focused request/response types and guards for the user, drive, wallpaper, shortcut, and folder routes; make their tests and targeted lint pass without changing valid-request contracts.
- [x] 5.5 Write failing domain tests for system-stat response normalization and extend the existing daemon-independent Docker route tests only when the planned type cleanup would change an uncovered runtime decision.
- [x] 5.6 Replace Docker and system-information `any` values with package or local domain types and make the targeted tests and lint pass while preserving the incorporated Docker-lock semantics and existing real-Docker acceptance behavior.
- [x] 5.7 Run all route/domain tests together and verify authentication, authorization, status codes, valid response shapes, and external side effects remain consistent with the accepted baseline.

## 6. Complete Static Cleanup Without Weakening Rules

- [x] 6.1 Capture targeted RED lint output for remaining `no-require-imports`, `ban-ts-comment`, markup, explicit `any`, and unused-symbol findings not covered by earlier groups.
- [x] 6.2 Convert the password-reset script and any remaining CommonJS call sites to the correct module form, then record targeted lint GREEN and execute the script's non-destructive help/validation path.
- [x] 6.3 Remove remaining unused variables, imports, parameters, and dead branches in small file clusters, running targeted lint after each cluster.
- [x] 6.4 Replace every remaining explicit `any` and `@ts-ignore` with a precise type, `unknown` narrowing, or a narrowly justified typed adapter; confirm no blanket suppression was introduced.
- [x] 6.5 Run the full lint command and continue targeted RED-GREEN cycles until it reports zero errors and zero warnings.

## 7. Verify and Document the Accepted Baseline

- [x] 7.1 Review lint, TypeScript, and test configuration diffs and confirm no relevant rule was globally disabled, downgraded, or bypassed and no production file was removed from verification scope.
- [x] 7.2 Run `pnpm test` without a Docker socket dependency and confirm all deterministic behavioral, route, component, and domain tests pass with no unexpected warnings or skipped required assertions.
- [x] 7.3 Run `pnpm test:e2e:docker` under Node.js 22 with its documented local prerequisites, confirm all real-Docker scenarios pass, and verify its labeled disposable container and temporary configuration are removed.
- [x] 7.4 Run `pnpm lint`, `pnpm typecheck`, and `pnpm build` and confirm each exits successfully with zero lint warnings.
- [x] 7.5 Run `pnpm install --frozen-lockfile`, peer-dependency checks, and the full production dependency audit under the pinned Node.js and pnpm versions.
- [x] 7.6 Build the Docker image for the local ARM64 environment and confirm the same frozen install, tests where build-stage appropriate, and production build succeed in the container workflow.
- [x] 7.7 Start the production-equivalent panel on an available port with disposable/local test data and verify login, session, redirect, dashboard, settings, files, and applicable Docker smoke expectations.
- [x] 7.8 Update development documentation with the test-first workflow, deterministic versus real-Docker verification commands, test layout, dependency-selection policy, and guidance for adding future tests.
- [x] 7.9 Compare the completed verification log to every requirement scenario and mark the change ready for review only when all RED-GREEN evidence and final gates are present.

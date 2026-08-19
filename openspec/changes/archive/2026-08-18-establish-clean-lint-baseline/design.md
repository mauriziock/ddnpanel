## Context

The panel uses Next.js 16.2.11, React 19.2.3, TypeScript 5.9.3, ESLint 10 compatibility support, Node.js 22 LTS, and pnpm 11.1.3. Frozen installation, TypeScript, production build, runtime smoke, and dependency audit checks pass. The current lint inventory reports 100 errors and 68 warnings across 39 of 74 scanned files: 65 explicit `any` findings, 59 unused-symbol warnings, 29 React Hooks findings, 6 CommonJS import findings, 4 raw-image findings, and 5 remaining markup or TypeScript findings.

The repository already exposes `pnpm test` through Vitest 4.1.10 with Testing Library and jsdom. The deterministic suite contains 12 route and component tests; `pnpm test:e2e:docker` adds three opt-in acceptance scenarios against a disposable real container. Exact dependency versions, a thirty-day default release quarantine, trust checks, restricted build scripts, and a frozen pnpm lockfile are already enforced. CI currently performs the frozen install and production build, but it does not yet run tests, lint, or a stable `typecheck` script.

`fix-docker-container-lock` is archived and incorporated into the branch. Its Settings, Dashboard, and Docker route behavior is the accepted starting point, not concurrent work.

## Goals / Non-Goals

**Goals:**

- Reach and preserve zero lint errors and zero lint warnings without weakening the relevant rules.
- Extend the existing automated test baseline only as needed and apply strict RED-GREEN-REFACTOR evidence throughout the cleanup.
- Preserve public contracts and observable behavior while making React and TypeScript intent explicit.
- Make local and CI verification use the same pnpm commands.
- Leave a trustworthy baseline for later feature and portability work.

**Non-Goals:**

- Implement macOS/x86 portability behavior, storage-path changes, or Docker mount changes.
- Add panel features or redesign the UI.
- Perform broad dependency modernization.
- Reimplement or redesign the behavior already delivered by `fix-docker-container-lock`.
- Pursue an arbitrary coverage percentage; tests target behavior placed at risk by this cleanup.

## Decisions

### 1. Freeze the incorporated Docker-lock baseline before cleanup

Implementation starts from the committed and archived Docker-lock behavior. The first implementation step will rerun its 12 deterministic tests, the three real-Docker acceptance scenarios when the local socket is available, and the lint inventory under Node.js 22. The expected lint starting point is 100 errors and 68 warnings; any difference must be explained before source cleanup begins.

**Alternative considered:** reuse the pre-Docker inventory and original setup tasks unchanged. Rejected because they contain false assumptions about test availability, dependency selection, and concurrent file ownership.

### 2. Use two forms of RED, selected by behavioral risk

Each task will operate on a small rule/file cluster and record its targeted commands.

- For static-only corrections, the existing targeted ESLint failure is RED. Examples include an unused import, a precise replacement for `any`, ESM import syntax, escaped markup, or `next/link` usage when runtime logic is unchanged.
- For any change to runtime logic, RED is an automated behavioral test that fails for the expected behavior, not a configuration error. This includes hook dependencies, state synchronization, request validation, authorization, filesystem behavior, and Docker decisions.
- GREEN is the smallest source change that makes the targeted test and targeted lint command pass.
- REFACTOR is allowed only while the targeted checks and the accumulated suite remain green.

Passing characterization tests may be added before risky work to record behavior, but they are a safety net rather than a substitute for the required failing behavioral test. Tests will assert public outputs and effects; they will not assert that a mock was called unless that interaction is itself the contract.

**Alternative considered:** fix all lint findings first and add broad tests afterward. This was rejected because immediately passing tests would not prove that they can detect the regressions introduced by the refactors.

### 3. Extend the existing layered test harness

Vitest, Testing Library, and jsdom are already exact-pinned and configured for TypeScript/TSX and ESM. New tests will use the lowest practical layer:

1. Pure functions and domain decisions for parsing, validation, permissions, paths, and Docker protection.
2. Route-level tests for HTTP status, response shape, and side effects at explicit boundaries.
3. React component tests only where hook/state behavior cannot be proven at a lower layer.
4. Production-server smoke checks for login, session, redirect, and primary panel routes.
5. The existing real-Docker acceptance suite as a separate local gate for Docker integration behavior.

The default `pnpm test` suite must remain deterministic and daemon-independent so CI never conditionally skips required assertions. `pnpm test:e2e:docker` remains explicit because it requires a socket and compatible local image; it must keep ID-scoped cleanup and must not mutate project configuration. No additional test package will be installed unless a concrete behavior cannot be tested with the current harness or built-in Node.js facilities. Any such package must pass the existing quarantine, signature/provenance, advisory, exact-version, and necessity review before installation. Browser automation remains out of scope unless a required contract cannot be observed reliably at these layers.

**Alternatives considered:**

- Replacing the existing harness with Node's test runner would reduce direct packages but reintroduce TSX transformation and DOM infrastructure work without improving the current coverage.
- Jest adds a separate transform and ESM configuration surface that is unnecessary for this Next.js/ESM codebase.
- Full browser testing as the primary layer is slower and makes failure diagnosis harder; it remains a narrow fallback for real integration behavior.

### 4. Correct React findings by making data flow explicit

Functions referenced by effects will be declared before use and stabilized only when identity is semantically relevant. Dependency arrays will include every reactive value; code will not suppress `exhaustive-deps`. State that can be derived during render will be derived rather than copied through a synchronous effect. State transitions caused by user or network events will occur in their event/async completion paths. Non-deterministic operation IDs will be generated behind an event-time helper rather than through a render-visible impure closure.

The refactor will proceed by behavior cluster—dashboard, settings, file manager, then smaller components—so tests can describe each flow and failures remain local.

**Alternative considered:** wrap every function in `useCallback` or disable React compiler rules. This was rejected because indiscriminate memoization obscures data flow and rule suppression retains the underlying stale-closure or cascading-render risk.

### 5. Type external boundaries before internal values

Explicit `any` removal will start at untrusted or dynamic boundaries:

- Parsed request bodies and fetched JSON enter as `unknown` and are narrowed with focused type guards.
- Caught exceptions remain `unknown`; helpers extract safe messages and recognize Node.js error codes.
- Docker and system-information responses use package-provided types where accurate and narrow local domain types otherwise.
- Icon and component registries use React component/JSX types rather than open values.

No general-purpose validation dependency will be introduced solely to remove lint findings. Reusable guards will be extracted only when at least two real consumers need the same contract.

**Alternative considered:** replace `any` with broad assertions or `Record<string, unknown>` everywhere. This was rejected because assertions can conceal invalid input and undifferentiated records push unsafe access downstream.

### 6. Keep rule strength and make zero warnings enforceable

The lint command will use `--max-warnings 0`. Existing production paths will remain in scope. Global rule disables, severity reductions, blanket ignores, `@ts-ignore`, and unbounded ESLint disable comments are not acceptable completion mechanisms. A narrow exception is permitted only when the library or platform contract cannot be represented otherwise, and it must include a reason and a targeted test.

Legacy CommonJS scripts will either move to ESM consistently or receive a separately scoped configuration only if their runtime truly requires CommonJS. Next.js markup findings will use framework primitives when their runtime behavior is equivalent.

### 7. Share one verification contract between local development and CI

The package will expose at least these stable commands:

```text
pnpm test
pnpm lint
pnpm typecheck
pnpm build
```

CI will run a frozen pnpm install and all four deterministic gates on Node.js 22. The existing `pnpm test:e2e:docker` command is a documented local acceptance gate, not a hidden conditional branch inside `pnpm test`; Docker decisions required in CI remain covered through explicit route-boundary isolation. The final local verification will run the real-Docker acceptance suite when its prerequisites are present and use an available port plus disposable/local test data for the production smoke check.

## Risks / Trade-offs

- **[The recorded inventory drifts from the committed baseline]** → Regenerate the JSON inventory under Node.js 22 before cleanup and reconcile any difference from 100 errors and 68 warnings.
- **[A lint-motivated hook refactor changes behavior]** → Require a failing behavioral test, change one behavior cluster at a time, and rerun the accumulated suite after each GREEN step.
- **[Additional testing packages introduce supply-chain exposure]** → Reuse the existing harness by default; if a concrete gap is demonstrated, prefer built-ins and require a fresh preflight before adding an exact mature version.
- **[Tests overuse mocks and provide false confidence]** → Test pure domain decisions and real component/route outputs; mock only explicit external boundaries with complete representative structures.
- **[Zero-warning work expands into unrelated redesign]** → Maintain the behavior-preserving non-goal and split any discovered feature or bug beyond the approved contract into a separate OpenSpec change.
- **[The live-Docker acceptance suite is mistaken for a universal CI test]** → Keep it behind the explicit `test:e2e:docker` command and keep equivalent authorization decisions covered in the deterministic route suite.
- **[Large files produce difficult reviews]** → Work in ordered rule/file clusters with targeted RED/GREEN evidence and small commits rather than one mechanical rewrite.

## Migration Plan

1. Verify the incorporated Docker-lock behavior and regenerate the Node.js 22 lint inventory.
2. Record smoke expectations and extend the existing harness only for behavior placed at risk by the cleanup.
3. Add the stable `typecheck` and zero-warning lint scripts, then complete the deterministic CI gate sequence.
4. Correct runtime-sensitive React and boundary behavior through TDD microcycles.
5. Correct remaining type, module, dead-code, and markup findings in targeted static cycles.
6. Run deterministic tests, the local real-Docker acceptance suite, zero-warning lint, type check, production build, smoke checks, frozen install, peer checks, and dependency audit.
7. Commit the resulting baseline in reviewable units and archive the change after every task and scenario is verified.

Rollback is commit-based: each behavior cluster remains independently revertible. Verification-script and CI changes can be reverted separately; the existing test harness remains part of the accepted Docker-lock baseline and no persisted-data migration is involved.

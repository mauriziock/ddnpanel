## ADDED Requirements

### Requirement: Clean verification baseline
The project SHALL expose pnpm commands that run automated tests, lint, TypeScript type checking, and the production build, and every command SHALL exit successfully on the accepted baseline.

#### Scenario: Developer verifies the complete baseline
- **WHEN** a developer installs the frozen lockfile under the pinned Node.js and pnpm versions and runs the documented verification commands
- **THEN** tests, lint, type checking, and the production build all complete with exit code zero

#### Scenario: Lint reports the accepted source tree
- **WHEN** the lint command examines every tracked source and script file in its configured scope
- **THEN** it reports zero errors and zero warnings

#### Scenario: Default tests do not require a Docker daemon
- **WHEN** a developer or CI runs `pnpm test` without a Docker socket
- **THEN** all deterministic tests execute without conditionally skipping required assertions
- **THEN** Docker authorization decisions remain covered through explicit route-boundary isolation

### Requirement: Test-first production changes
Every production-code correction made by this change SHALL follow a recorded RED-GREEN-REFACTOR cycle. A targeted failing lint check MAY provide RED for a purely static correction, but a correction that changes runtime logic MUST begin with an automated behavioral test that fails for the expected reason.

#### Scenario: Purely static lint correction
- **WHEN** a task only removes dead code, adds a precise type, changes module syntax, or corrects markup without changing runtime logic
- **THEN** the implementer records the targeted lint failure, applies the minimum correction, and records the targeted lint success before refactoring further

#### Scenario: Runtime logic correction
- **WHEN** a task changes hook dependencies, state synchronization, request handling, authorization, filesystem behavior, or Docker behavior
- **THEN** an automated test first fails because the required behavior is absent or incorrect, and the minimum production change then makes that test pass

#### Scenario: Refactor remains protected
- **WHEN** implementation is refactored after its targeted checks turn green
- **THEN** the targeted tests and the complete existing test suite remain green without assertions that merely verify mock behavior

### Requirement: Behavior-preserving cleanup
The cleanup SHALL NOT intentionally alter public API contracts, persisted data, authorization decisions, file operations, Docker control semantics, or user-visible panel behavior.

#### Scenario: Existing panel flows are exercised after cleanup
- **WHEN** automated tests and smoke checks exercise authentication, dashboard loading, settings, files, and applicable Docker controls
- **THEN** the observed outputs and allowed actions match the behavior established before the cleanup, except for a separately approved change already incorporated into the baseline

#### Scenario: Docker-lock behavior remains incorporated
- **WHEN** dashboard, settings, or Docker route code is changed during cleanup
- **THEN** the archived container-lock regression suite remains green
- **THEN** non-admin and admin control semantics remain unchanged

### Requirement: Rules remain effective
The clean result SHALL be achieved by correcting source code rather than globally disabling relevant lint rules, lowering violations from errors to warnings, excluding affected production files, or adding blanket TypeScript suppressions.

#### Scenario: Verification configuration is reviewed
- **WHEN** the lint and TypeScript configurations are compared before and after the change
- **THEN** every relaxation is absent or is narrowly scoped, documented, and justified by a requirement that cannot be satisfied through a source correction

#### Scenario: Unsafe types are replaced
- **WHEN** a value crosses an API, filesystem, Docker, authentication, or component boundary
- **THEN** it has an explicit domain type or enters as `unknown` and is narrowed before use, without introducing new explicit `any` types or `@ts-ignore` directives

### Requirement: Conservative test dependencies
Any testing dependency added by the change MUST use an exact version, be installed through pnpm, and satisfy the repository's existing release-age and trust policies. The implementation SHALL prefer built-in Node.js capabilities when they adequately test the required behavior.

#### Scenario: Existing harness covers the required behavior
- **WHEN** Vitest, Testing Library, jsdom, or built-in Node.js facilities can adequately exercise behavior placed at risk by the cleanup
- **THEN** no additional testing dependency is added

#### Scenario: A new test dependency is necessary
- **WHEN** the required behavior cannot be tested adequately with the existing runtime and built-in Node.js tools
- **THEN** the selected package has a documented necessity and provenance review, is not newly released under the default quarantine window, and is locked to an exact version

### Requirement: Continuous verification
Continuous integration SHALL run the frozen pnpm installation followed by the same tests, lint, type checking, and production build used locally, and SHALL reject a change when any gate fails.

#### Scenario: A verification gate fails in CI
- **WHEN** a pull request introduces a failing test, lint finding, type error, or build failure
- **THEN** the CI job exits unsuccessfully and the change is not reported as passing

#### Scenario: Real Docker acceptance remains an explicit local gate
- **WHEN** a maintainer runs `pnpm test:e2e:docker` with a Docker socket and compatible local image
- **THEN** the suite verifies the protected-container behavior against a uniquely identified disposable container
- **THEN** cleanup is scoped to that container ID and temporary configuration, while existing containers and project configuration remain unchanged

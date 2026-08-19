# Verification Log

## Starting baseline — 2026-08-18

Environment:

- Branch contains commit `052b9c9` and the archived `2026-08-17-fix-docker-container-lock` change.
- Node.js `v22.22.2` through `fnm exec --using=22`.
- pnpm `11.1.3`.

Commands and results:

| Command | Result |
|---|---|
| `pnpm install --frozen-lockfile` | PASS — lockfile already up to date |
| `pnpm test` | PASS — 3 files, 12 tests |
| `pnpm test:e2e:docker` | PASS — 1 file, 3 real-Docker scenarios; no labeled container remained |
| `pnpm exec tsc --noEmit` | PASS |
| `pnpm exec eslint . --format json` | Expected RED — 100 errors, 68 warnings |
| `pnpm peers check` | PASS — no peer dependency issues |
| `pnpm build` | PASS — existing middleware-deprecation and files-route NFT trace warnings retained |
| `pnpm audit` | PASS — no known vulnerabilities |

## Lint RED inventory

ESLint scanned 74 files and reported findings in 39 files.

| Rule | Findings |
|---|---:|
| `@typescript-eslint/no-explicit-any` | 65 |
| `@typescript-eslint/no-unused-vars` | 59 |
| `react-hooks/immutability` | 18 |
| `@typescript-eslint/no-require-imports` | 6 |
| `react-hooks/set-state-in-effect` | 5 |
| `react-hooks/exhaustive-deps` | 5 |
| `@next/next/no-img-element` | 4 |
| `react/no-unescaped-entities` | 2 |
| `@typescript-eslint/ban-ts-comment` | 2 |
| `react-hooks/purity` | 1 |
| `@next/next/no-html-link-for-pages` | 1 |

| File | Errors | Warnings |
|---|---:|---:|
| `app/settings/SettingsClient.tsx` | 9 | 15 |
| `components/FileManager.tsx` | 15 | 7 |
| `app/api/files/route.ts` | 14 | 3 |
| `components/FileIcon.tsx` | 0 | 10 |
| `app/DashboardClient.tsx` | 7 | 3 |
| `components/FileManagerSidebar.tsx` | 6 | 1 |
| `app/api/users/route.ts` | 4 | 3 |
| `app/api/drives/route.ts` | 5 | 2 |
| `components/UserProfile.tsx` | 2 | 4 |
| `app/api/wallpapers/route.ts` | 6 | 0 |
| `lib/appIcons.tsx` | 4 | 1 |
| `app/api/users/[id]/route.ts` | 3 | 2 |
| `components/FileEditor.tsx` | 1 | 3 |
| `app/api/shortcuts/route.ts` | 4 | 0 |
| `scripts/reset-password.js` | 3 | 0 |
| `app/api/folders/check/route.ts` | 2 | 1 |
| `lib/profiles.ts` | 0 | 2 |
| `components/MediaPlayer.tsx` | 0 | 2 |
| `components/ImageViewer.tsx` | 0 | 2 |
| `app/api/folders/config/route.ts` | 2 | 0 |
| `app/api/docker/containers/route.ts` | 2 | 0 |
| `types/next-auth.d.ts` | 0 | 1 |
| `lib/docker.ts` | 1 | 0 |
| `components/SystemWidgets.tsx` | 0 | 1 |
| `components/SystemMenuBar.tsx` | 1 | 0 |
| `components/SettingsContext.tsx` | 1 | 0 |
| `components/MinimizedWindowsBar.tsx` | 0 | 1 |
| `components/ContextMenu.tsx` | 1 | 0 |
| `components/AppLauncher.tsx` | 0 | 1 |
| `app/settings/page.tsx` | 0 | 1 |
| `app/profile/page.tsx` | 0 | 1 |
| `app/page.tsx` | 0 | 1 |
| `app/files/page.tsx` | 1 | 0 |
| `app/api/users/[id]/password/route.ts` | 1 | 0 |
| `app/api/system/stats/route.ts` | 1 | 0 |
| `app/api/shortcuts/reorder/route.ts` | 1 | 0 |
| `app/api/folders/route.ts` | 1 | 0 |
| `app/api/docker/containers/[id]/stop/route.ts` | 1 | 0 |
| `app/api/docker/containers/[id]/start/route.ts` | 1 | 0 |

## Behavior-preservation smoke expectations

- Unauthenticated `GET /login` returns 200 and renders the credential form.
- Unauthenticated `GET /api/auth/session` returns 200 with no authenticated user.
- Unauthenticated `GET /` redirects to `/login`.
- An authenticated user can load the dashboard and see persisted shortcuts.
- An authenticated user can load Files and perform only the file operations allowed by the existing folder rules.
- An administrator can load Settings; a non-admin remains subject to the existing role restrictions.
- Docker container listing keeps its current response shape and authentication behavior.
- A non-admin cannot start or stop a protected container; an admin can; unprotected-container behavior remains unchanged.
- Settings Docker protection retains optimistic rollback, error feedback, authoritative re-fetch, and concurrent-toggle prevention.
- The real-Docker acceptance suite uses only its uniquely labeled disposable container and temporary configuration, then removes both.

## Test-layer map for cleanup

| Runtime-sensitive area | Lowest adequate layer |
|---|---|
| Dashboard shortcut loading, redirect, operation state, Docker badge preservation | Existing Dashboard component harness, extended with focused component scenarios |
| Settings initial loading, role-dependent Docker loading, state synchronization | Existing Settings component harness, extended with focused component scenarios |
| FileManager selection, keyboard, bulk actions, clipboard, operation IDs | Component tests around public UI effects; extract pure event-time decisions only when that reduces coupling |
| FileEditor loading and ContextMenu/SettingsContext synchronization | Focused component/provider tests |
| File, user, password, drive, wallpaper, shortcut, and folder request contracts | Real route handlers with filesystem/auth/system boundaries isolated explicitly |
| System-stat normalization | Pure normalization tests plus route response coverage |
| Docker protection typing | Existing six daemon-independent route scenarios; add a failing scenario only if an uncovered runtime branch must change |
| Explicit types, unused symbols, module syntax, escaped text, and equivalent framework markup | Targeted ESLint RED/GREEN unless runtime behavior must move |

The existing packages cover every planned layer. No additional test dependency is justified at baseline.

## RED-GREEN evidence

### Dashboard and Settings

- RED: 2 focused tests failed while the prior 6 component tests passed. Dashboard fetched `/api/shortcuts` for an unauthenticated visitor after scheduling the login redirect; Settings fetched users and folder configuration for a regular user.
- GREEN: Dashboard now redirects without loading private shortcut data; Settings only loads users/folders for admins while keeping wallpaper loading available to regular users.
- REFACTOR: initial async loads are scheduled from effects, icon filtering is derived with `useMemo`, user payloads are narrowed without passwords, and dead symbols/markup findings were removed.
- Verification: 8 focused component tests pass, full deterministic suite passes 14/14, targeted Dashboard/Settings ESLint reports zero findings, and `pnpm typecheck` passes.
- Fixtures: the existing complete response helpers and component boundary stubs were adequate; no shared setup or additional dependency was added.

### FileManager

- RED: 2 of 4 focused tests failed. The component loaded `/public` before resolving `/srv/site`, causing a duplicate unauthorized-path request, and equal random values produced duplicate React keys so closing one operation removed both.
- GREEN: the initial load now waits for the first authorized folder, navigation owns its fetch, sorting is derived with `useMemo`, keyboard handlers observe current state through an effect event, and operation IDs use a monotonic event-time sequence.
- Behavior coverage: loading, select-all/copy/paste keyboard flow, confirmed bulk deletion, and independent operation dismissal all pass.
- Verification: the 4 focused tests pass, targeted FileManager/test ESLint reports zero findings, and `pnpm typecheck` passes.

### FileEditor, ContextMenu, and SettingsContext

- RED: 3 of 4 focused tests failed. A late FileEditor response replaced the newly selected file, ContextMenu rendered one frame at stale coordinates after its anchor moved, and unsupported persisted language/theme values entered the settings context.
- GREEN: FileEditor cancels obsolete load completions, ContextMenu derives current coordinates until a measured adjustment is available, and SettingsContext restores only recognized values from an asynchronous post-mount synchronization.
- Verification: all 4 focused tests pass, targeted component/test ESLint reports zero findings, and `pnpm typecheck` passes.

### FileManagerSidebar

- RED: the baseline targeted lint reported 6 errors and 1 warning: two declaration-order findings, four explicit `any` boundaries, and one dead local.
- GREEN: the same folder, configuration, and drive requests now run through predeclared typed loaders with `unknown` guards; cancellation prevents post-unmount writes and the dead local was removed.
- Verification: targeted Sidebar ESLint reports zero findings and `pnpm typecheck` passes. No runtime decision moved, so the approved static RED-GREEN layer was sufficient.

### Remaining UI components

- RED: targeted component/page lint reported 8 errors and 27 warnings, including four open icon/user values, dead imports/parameters, three raw images, and one internal anchor.
- GREEN: Simple Icons now retains its package-provided types, component user values use narrow domain shapes, dead symbols were removed, file/wallpaper images use unoptimized Next Image with the same source URLs, and the Files return link uses Next Link.
- Verification: targeted UI ESLint reports zero findings, `pnpm typecheck` passes, and the complete deterministic suite passes 22/22 across 5 files.

### Files API

- RED: 3 of 5 route tests failed. Malformed JSON and a missing folder name returned 500, while an `EACCES` stat failure was incorrectly mapped to 404; the valid directory and read-file shapes already passed.
- GREEN: request JSON enters as `unknown` and is narrowed to a discriminated action union, multipart fields are checked, Node filesystem codes map to stable responses, configured-folder JSON is narrowed, Node streams use the typed Web-stream adapter, and archiver/AdmZip use ESM imports.
- Verification: all 5 route tests pass, targeted Files route/test ESLint reports zero findings, and `pnpm typecheck` passes.

### User, password, drive, wallpaper, shortcut, and folder boundaries

- RED: 6 of 11 focused scenarios failed. Unsupported roles, numeric passwords, malformed `lsblk` data, missing wallpaper IDs, incomplete shortcuts, and non-array folder configurations were accepted or surfaced as the wrong status; all five valid-contract scenarios passed.
- GREEN: shared `unknown` helpers support focused domain guards, safe-user serialization is explicit, `lsblk` output is normalized, and each mutable route rejects malformed shapes before invoking its side effect. Stored wallpaper, shortcut, and folder data is narrowed on read as well.
- Verification: all 11 boundary scenarios pass, targeted route/domain/test ESLint reports zero findings, and `pnpm typecheck` passes.

### System statistics and Docker

- RED: the zero-reading system scenario serialized non-finite CPU and memory percentages as `null`; the added Docker-list boundary scenario mapped a malformed successful daemon payload to 500 instead of a gateway error. Existing valid-stat and six start/stop authorization scenarios stayed green.
- GREEN: finite system readings are normalized explicitly, Docker transport data is `unknown`, container list/inspect payloads are narrowed to local domain shapes, and caught errors use safe messages. The real-Docker test narrows create/inspect payloads before use.
- Verification: 2 system-stat and 8 daemon-independent Docker scenarios pass; targeted ESLint and `pnpm typecheck` pass. The complete deterministic suite passes 42/42 across 8 files.

### Final static cleanup

- RED: after the behavior and boundary clusters, full lint had only 3 `no-require-imports` errors, all in `scripts/reset-password.js`; no explicit `any`, `@ts-ignore`, markup, or unused-symbol findings remained.
- GREEN: the script now imports Node.js and bcrypt through ESM. Running it without credentials printed its usage line and exited before reading or writing user data.
- Verification: `pnpm lint` exits successfully with zero errors and zero warnings. No rule disable, severity reduction, ignore, or suppression was added.

## Final verification

- Configuration review: only the stable `typecheck` script, zero-warning lint enforcement, and CI test/lint/typecheck steps were added. ESLint, TypeScript, Vitest include scope, and production paths were not weakened or excluded. A source scan found no ESLint disable, `@ts-ignore`, or `@ts-expect-error` suppression.
- Deterministic suite: `pnpm test` passes 42/42 tests across 8 files without a Docker socket.
- Static/build gates: `pnpm lint` passes with zero warnings, `pnpm typecheck` passes, and `pnpm build` passes outside the restricted sandbox. The existing middleware-deprecation and Files-route whole-project NFT trace warnings remain documented; neither is a lint finding or build failure.
- Real Docker: under Node.js 22, `pnpm test:e2e:docker` passes 3/3 scenarios. A label-filtered `docker ps -a` check returned no disposable acceptance containers after completion.
- Dependency reproducibility: Node.js 22 `pnpm install --frozen-lockfile` was already up to date, `pnpm peers check` found no issues, and `pnpm audit --prod` found no known vulnerabilities.
- ARM64 container build: `docker build --platform linux/arm64 -t ddnpanel:lint-baseline-arm64 panel` succeeded. The Docker builder performed the frozen pnpm install, 42 deterministic tests, zero-warning lint, typecheck, and production build before producing image `sha256:ce13415671523d1a23f6e417813204ff779bc06bb575122dd6b049d5aa0758cf`.
- Production smoke: the image ran on an ephemeral host port with temporary bind-mounted config/storage. Unauthenticated login returned 200, session returned `{ "user": null }`, and root redirected to login. Credentials `admin`/`admin` established the disposable session; dashboard, Settings, Files, shortcuts, folders, file listing, users, wallpapers, and Docker listing all returned 200 with expected shapes, and users omitted password data.
- Smoke cleanup: the `--rm` container was stopped, its label-filtered container check was empty, and `/private/tmp/ddnpanel-smoke.IGL210` was removed. The ARM64 image remains available locally for development verification.
- Documentation: `README.md` now records RED-GREEN-REFACTOR expectations, the static-lint RED exception, deterministic versus real-Docker commands, test layout, lowest-layer guidance, four CI-equivalent gates, and the exact-version/pnpm/quarantine/provenance/peer/audit dependency policy.

## Requirement scenario audit

| Requirement | Evidence | Result |
|---|---|---|
| Clean verification baseline | Frozen install, 42 deterministic tests, zero-warning lint, typecheck, local build, and ARM64 container build all pass; default tests use no Docker socket. | PASS |
| Test-first production changes | Runtime RED failures and GREEN results are recorded for Dashboard/Settings, FileManager, supporting state, Files API, request boundaries, system stats, and Docker list behavior; static clusters use recorded lint RED/GREEN. | PASS |
| Behavior-preserving cleanup | Production smoke covers authentication, redirects, dashboard, Settings, Files, API shapes, and Docker listing; 8 daemon-independent and 3 real-Docker scenarios preserve the incorporated lock semantics. | PASS |
| Rules remain effective | No configuration relaxation or source suppression was introduced; every boundary now has a domain type or `unknown` narrowing; full lint has zero findings. | PASS |
| Conservative test dependencies | Existing Vitest, Testing Library, jsdom, and Node.js facilities covered every new test; no package or lockfile dependency was added. | PASS |
| Continuous verification | CI now runs frozen install, deterministic tests, zero-warning lint, typecheck, and build on Node.js 22; real Docker remains an explicit local gate with ID-scoped cleanup. | PASS |

All 44 implementation tasks and every requirement scenario have evidence. The change is ready for review.

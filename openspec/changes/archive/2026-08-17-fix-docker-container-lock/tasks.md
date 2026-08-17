## 0. Establish TDD Regression Harness

- [x] 0.1 Add exact, audited development-only test dependencies and a Vitest/jsdom configuration without changing runtime dependencies
- [x] 0.2 Add backend, Settings, and Dashboard regression tests; observe the expected failures before implementing each fix, then verify the full suite passes

## 1. Harden Backend `isProtected`

- [x] 1.1 In `panel/app/api/docker/containers/[id]/stop/route.ts`, add a direct name/ID check before the Docker inspect call — if `config.protectedContainers.includes(id)` return `true` immediately
- [x] 1.2 Wrap the Docker inspect call in a try/catch; on failure, return `protectedContainers.includes(id)` as the fallback so a failing inspect never grants access
- [x] 1.3 Apply the same changes to `panel/app/api/docker/containers/[id]/start/route.ts`

## 2. Fix Settings `toggleProtected` Save Reliability

- [x] 2.1 In `panel/app/settings/SettingsClient.tsx`, capture the `Response` from `fetch('/api/docker/config', ...)` and check `res.ok`
- [x] 2.2 On `!res.ok`, revert `dockerContainers` state to the pre-toggle snapshot and set a `dockerSaveError` state string with the error message
- [x] 2.3 On success, call `fetchDockerContainers()` to re-sync UI with server state
- [x] 2.4 Add a `dockerSaveError` state (`string | null`) and render an inline error banner in the Docker tab (similar to the existing `dockerSaving` banner)
- [x] 2.5 Disable ALL lock/unlock buttons when `dockerSaving` is true (not just show the saving banner) to prevent overlapping requests

## 3. Dashboard Badge: Protected Awareness

- [x] 3.1 In `panel/app/DashboardClient.tsx`, add a `isProtected` boolean lookup: find the container in `dockerContainers` by `shortcut.dockerContainer` name and read its `protected` field
- [x] 3.2 Pass `isProtected` and `userRole` (from the `user` prop) as new props to `SortableShortcut`
- [x] 3.3 In `SortableShortcut`, update the badge button: when `isProtected && userRole !== 'admin'`, set `disabled={true}` and change the cursor to `cursor-not-allowed`
- [x] 3.4 Update the badge `title` tooltip for the disabled+protected state: e.g. `"Protected — only admins can control this container"`

## 4. Dashboard Badge: Lock Visual Indicator

- [x] 4.1 In the badge button inside `SortableShortcut`, add a `Lock` icon (from `lucide-react`) overlay when `isProtected` — shown as a small icon inside or next to the status dot
- [x] 4.2 For non-admin + protected: use a muted/grey badge background with the lock icon regardless of running state
- [x] 4.3 For admin + protected: keep the interactive green/grey dot with a small lock icon to indicate it's protected but still controllable
- [x] 4.4 Import `Lock` from `lucide-react` in `DashboardClient.tsx` if not already imported

## 5. Real Docker Acceptance Verification

- [x] 5.1 Add an opt-in Node-environment acceptance test that isolates config in a temporary directory and uses the real Docker socket with a uniquely named, unprivileged container
- [x] 5.2 Verify a protected container cannot be stopped or started by a non-admin, while an admin can control it, and assert the actual Docker state after every request
- [x] 5.3 Guarantee ID-scoped cleanup, run the acceptance test through the repository's Node 22 `.nvmrc` using fnm, and re-run all change validations

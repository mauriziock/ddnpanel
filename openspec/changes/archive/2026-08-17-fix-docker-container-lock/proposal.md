## Why

The Docker container lock feature (which lets admins protect containers from being started/stopped by regular users) is broken in two ways: changes saved in the Settings > Docker tab silently fail to persist when switching tabs or refreshing, and the protection is not enforced in the dashboard UI — non-admin users still see and can click the start/stop badge on locked containers. Only admins should be able to configure locks; the enforcement must be reliable end-to-end.

## What Changes

- Fix `toggleProtected` in `SettingsClient` to check the API response status and show an error if the save fails (currently ignores non-2xx responses, making failed saves appear successful)
- Re-fetch Docker containers after a successful save so the UI reflects the true server state, eliminating the "reverts on tab switch" appearance
- Propagate the `protected` flag from `dockerContainers` through to the dashboard badge in `DashboardClient` — disable the start/stop button for non-admin users on protected containers rather than letting them click and receive a backend 403 alert
- Harden the `isProtected` helper in the stop and start API routes: fall back to checking the raw container ID/name against the config without a secondary Docker inspect call, preventing false-`false` returns when Docker inspect is slow or fails
- Add a visual lock indicator on the dashboard badge for protected containers so users understand why the control is disabled

## Capabilities

### New Capabilities
- `docker-container-lock-enforcement`: Reliable enforcement of container protection — from save in Settings through to the dashboard badge disable — covering both the persistence fix and the UI enforcement for non-admin users

### Modified Capabilities
<!-- No existing specs to modify -->

## Impact

- `panel/app/settings/SettingsClient.tsx` — `toggleProtected` function and Docker tab section
- `panel/app/DashboardClient.tsx` — `fetchDockerStatuses`, `SortableShortcut` component, `handleDockerToggle`
- `panel/app/api/docker/containers/[id]/stop/route.ts` — `isProtected` function
- `panel/app/api/docker/containers/[id]/start/route.ts` — `isProtected` function
- `panel/tests/`, `panel/vitest.config.ts`, and `panel/vitest.e2e.config.ts` — regression coverage plus an opt-in acceptance test against a disposable real Docker container
- No new runtime dependencies, schema changes, or breaking API changes
- Exact, audited development-only test dependencies: Vitest, Testing Library, and jsdom; the pnpm override pins the patched `undici` release required by jsdom

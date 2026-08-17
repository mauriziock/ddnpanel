## Context

The Docker container lock feature uses a JSON file (`config/docker.json`) to store a list of protected container names. Admins configure this in Settings > Docker tab via the `toggleProtected` function in `SettingsClient.tsx`. The protection is enforced in two API routes (`/stop` and `/start`) via an `isProtected` helper. The dashboard (`DashboardClient.tsx`) shows a start/stop badge on shortcut icons linked to Docker containers.

Two bugs exist: (1) `toggleProtected` calls `fetch` without checking `res.ok`, so a failed POST to `/api/docker/config` is invisible — the UI stays optimistic and the next re-fetch from the server reveals the unchanged state, making it look like "changes don't apply". (2) The dashboard badge is rendered and clickable for all authenticated users regardless of container protection — non-admin users who click it trigger the API, receive a 403, and see a `window.alert`. The protected flag from `fetchDockerStatuses` is stored in `dockerContainers` but never wired to the badge renderer.

## Goals / Non-Goals

**Goals:**
- Persist container lock changes reliably: detect and surface API save failures
- Enforce protection in the dashboard UI: disable the toggle badge for non-admin users on protected containers
- Harden backend `isProtected` to avoid false-`false` returns from a failing secondary Docker inspect call
- Show a visual lock indicator on the badge for protected containers

**Non-Goals:**
- Changing the storage backend (stays as a flat JSON file)
- Adding per-user container access rules beyond admin/non-admin
- Audit logging of lock toggles

## Decisions

### Decision 1: Check `res.ok` in `toggleProtected` and revert on failure

**Choice**: After `await fetch('/api/docker/config', ...)`, check `if (!res.ok)` → revert state and show a toast/inline error message.

**Alternative considered**: Use optimistic UI with silent background sync and reconcile on next tab switch. Rejected — it is exactly what causes the current confusing behavior.

**Rationale**: Explicit failure feedback is the correct behavior for a destructive/security-sensitive setting. The optimistic update stays for perceived speed, but gets rolled back and the user is informed if the server rejects it.

### Decision 2: Re-fetch after successful save

**Choice**: After a successful POST, call `fetchDockerContainers()` to sync the UI with the authoritative server state.

**Rationale**: Ensures the UI and server are always in sync, removing the "switches tabs and appears to revert" confusion even if the optimistic update diverges from server reality.

### Decision 3: Propagate `isProtected` flag to dashboard badge

**Choice**: In `DashboardClient`, look up the linked container in `dockerContainers` by name to get `protected: boolean`, pass it to `SortableShortcut`, and disable (not hide) the badge button when `protected && user.role !== 'admin'`.

**Alternative considered**: Hide the badge entirely for non-admin users on protected containers. Rejected — hiding removes context; a locked (greyed-out) badge with tooltip communicates that the container exists but is admin-controlled.

**Alternative considered**: Add a separate `protectedStatuses` map alongside `dockerStatuses`. Rejected — `dockerContainers` already carries this info; a lookup is enough without adding state.

### Decision 4: Harden `isProtected` without a secondary Docker API call

**Choice**: In the stop/start routes, skip the Docker inspect and instead compare the `id` parameter directly against the `protectedContainers` list (which stores names). Since the dashboard stores container NAME as `dockerContainer`, the URL param IS the name. Add a short-circuit: `protectedContainers.includes(id)` before attempting the Docker inspect.

**Alternative considered**: Keep the inspect call but add a try/catch that defaults to `true` (fail-safe / deny on error). Rejected — overly restrictive, would block admins too if Docker inspect is flaky.

**Rationale**: The inspect call is only needed to resolve a full container ID to a name. Since the dashboard always stores names (not full IDs), the primary path doesn't need it. Keep the inspect as a fallback for full-ID lookups.

### Decision 5: Add an isolated TDD regression harness

**Choice**: Add Vitest, Testing Library, and jsdom as exact development-only dependencies, then exercise the real route handlers and UI components with mocks only at their external boundaries. Every behavior change is first demonstrated by a failing test and then made to pass.

**Rationale**: The project had no executable automated test harness. These security-sensitive regressions span route authorization and UI state reconciliation, so repeatable tests are part of the fix rather than relying on manual verification alone. Exact versions, pnpm's release-age policy, registry signatures/attestations, and a clean audit limit supply-chain exposure.

**Security exception**: jsdom resolves `undici`; pnpm explicitly overrides affected `undici` 7.x releases to the signed and attested patched `7.29.0` release because older versions have a high-severity advisory. This exception is narrow and documented in `panel/pnpm-workspace.yaml`.

### Decision 6: Verify route enforcement against a disposable real container

**Choice**: Add an opt-in Node-environment acceptance test that calls the real start/stop route handlers, real Docker socket, and real JSON config implementation. Only `auth()` is replaced at the session boundary so the test can exercise both user roles. The test uses a uniquely named container with no ports, mounts, privileges, or network access, stores configuration under a temporary working directory, and removes only those disposable resources in teardown.

**Rationale**: The regular regression suite deliberately mocks Docker for speed and determinism. A separate opt-in test closes the remaining integration gap without making every test run depend on a local daemon or modifying the developer's real configuration and containers.

**Node isolation**: Local verification runs through `fnm exec --using=22`, using the repository's `.nvmrc`. This does not replace or downgrade the system/global Node installation.

## Risks / Trade-offs

- [Race condition] Admin rapidly toggles multiple containers — each call rebuilds the full protectedContainers list from local state. If two calls overlap, the second one wins. → Mitigation: disable the toggle button during save (`dockerSaving` state already exists); extend it to disable all toggle buttons while any save is in flight.
- [Stale `dockerContainers` in Dashboard] The list is fetched on mount and polled every 10 seconds. A freshly locked container may show the badge as unlocked for up to 10 seconds for other users. → Acceptable: the API enforces the lock; the UI lag is cosmetic.
- [Protected container hidden from non-admin Dashboard] If a non-admin user's shortcut links to a protected container, they still see the badge but it's disabled. This is the right UX (they know the container exists). → No risk.
- [Test-only supply chain] Adding a runner expands development dependencies. → Mitigation: exact versions, pnpm lockfile, minimum-release-age policy, registry provenance checks, a narrow security override, and a zero-vulnerability audit at implementation time.
- [Docker acceptance test cleanup] An interrupted test could leave its uniquely named stopped container behind. → Mitigation: label and prefix the disposable container, use teardown with a force-delete scoped to the captured container ID, and never prune or enumerate-delete Docker resources.

## Migration Plan

No migration needed. The JSON config format is unchanged. All changes are frontend logic and backend guard hardening. Deploy atomically — no phased rollout required.

# docker-container-lock-enforcement Specification

## Purpose
TBD - created by archiving change fix-docker-container-lock. Update Purpose after archive.
## Requirements
### Requirement: Admin save failure is surfaced and reverted
When an admin toggles container protection in Settings > Docker and the server returns a non-2xx response, the UI SHALL revert to the previous protection state and display an error message. The settings SHALL NOT appear as saved when the server rejected the change.

#### Scenario: Server returns error on toggle
- **WHEN** admin clicks the lock/unlock button for a container
- **THEN** the UI shows an optimistic update immediately
- **WHEN** the POST to `/api/docker/config` returns a non-2xx status
- **THEN** the container's protection state is reverted to its pre-toggle value
- **THEN** an inline error message is displayed to the admin

#### Scenario: Server returns success on toggle
- **WHEN** admin clicks the lock/unlock button for a container
- **THEN** the UI shows the new state immediately (optimistic)
- **WHEN** the POST to `/api/docker/config` returns 200
- **THEN** `fetchDockerContainers` is called to re-sync with server state
- **THEN** the container's protection badge reflects the authoritative server state

#### Scenario: Multiple rapid toggles are prevented during save
- **WHEN** a save is in progress (`dockerSaving` is true)
- **THEN** all lock/unlock buttons in the Docker tab are disabled
- **THEN** no additional save requests can be initiated until the current one completes

### Requirement: Dashboard start/stop badge is disabled for non-admin users on protected containers
The dashboard badge that controls container start/stop SHALL be visually disabled and non-interactive for non-admin users when the linked container is protected. The badge SHALL remain visible to communicate the container's existence.

#### Scenario: Non-admin user sees protected container badge
- **WHEN** a non-admin user views a shortcut linked to a protected container
- **THEN** the start/stop badge is displayed in a locked/disabled visual state
- **THEN** clicking the badge has no effect (button is disabled)
- **THEN** a tooltip or aria-label explains the container is protected

#### Scenario: Admin user sees protected container badge
- **WHEN** an admin user views a shortcut linked to a protected container
- **THEN** the start/stop badge is fully interactive
- **THEN** the admin can start or stop the container normally

#### Scenario: Non-admin user sees unprotected container badge
- **WHEN** a non-admin user views a shortcut linked to an unprotected container
- **THEN** the start/stop badge is fully interactive
- **THEN** the non-admin can start or stop the container normally

### Requirement: Backend protection check is resilient to Docker inspect failures
The `isProtected` function in stop and start API routes SHALL return the correct protection status even if the secondary Docker inspect call fails. A failing inspect SHALL NOT cause a protected container to appear unprotected.

#### Scenario: Container name matches directly in protected list
- **WHEN** a start or stop request arrives with a container identifier that matches a name in `protectedContainers`
- **THEN** `isProtected` returns `true` without needing a Docker inspect call

#### Scenario: Docker inspect fails for a protected container
- **WHEN** a start or stop request arrives
- **AND** the Docker inspect call throws or returns no data
- **AND** the container identifier is in the `protectedContainers` list by name or ID
- **THEN** `isProtected` returns `true` (protection is upheld)

#### Scenario: Docker inspect fails for an unprotected container
- **WHEN** a start or stop request arrives
- **AND** the Docker inspect call throws or returns no data
- **AND** the container identifier is NOT in the `protectedContainers` list
- **THEN** `isProtected` returns `false` (container remains controllable)

### Requirement: Protected container badge shows a lock indicator
The dashboard badge for a protected container SHALL display a visual lock indicator so all users can distinguish protected containers from controllable ones at a glance.

#### Scenario: Protected container badge appearance
- **WHEN** a shortcut is linked to a protected container
- **THEN** the badge renders with a lock icon or distinct styling instead of the standard run/stop dot
- **THEN** the container state (running/stopped) color is still visible alongside the lock indicator

#### Scenario: Unprotected container badge appearance
- **WHEN** a shortcut is linked to an unprotected container
- **THEN** the badge renders with the standard green (running) or grey (stopped) dot
- **THEN** hover effects for start/stop control are shown

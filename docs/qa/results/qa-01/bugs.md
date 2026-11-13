# QA-01 Bugs and Blockers

## Confirmed or suspected application bugs

### BUG-001 - Same-origin login destination is not honored

- Status: Confirmed by live browser reproduction.
- Severity: Medium navigation defect; safe fallback was observed and no external redirect occurred.
- Case: AUTH-007.
- Evidence: LIVE-007 in [summary.md](./summary.md).
- Steps: In a signed-out private context, open `/login?next=/catalog`, submit valid fixture-A credentials, and wait for navigation.
- Expected: `/catalog` opens because the destination is same-origin and relative.
- Actual: The session was established but the browser ended at `/dashboard`.
- Security note: The tested external `https://example.com` and protocol-relative `//example.com` values were not followed.

### BUG-002 - Superadmin Audit Logs shows an error state

- Status: Confirmed by two live browser loads during the same run.
- Severity: High for the audit/administrative workflow; exact backend cause remains unverified.
- Case: AUTH-064.
- Evidence: LIVE-064 in [summary.md](./summary.md).
- Steps: With fixture E (`SUPERADMIN`), open `/audit-logs` and wait for content to settle.
- Expected: Audit Logs loads normally.
- Actual: The page shows `Something went wrong. Try again.` and `No audit events found`.
- Boundary: The route heading and filters render; this finding does not prove whether the failure is the frontend, the API response, or the deployed data/service.

## QA execution blockers

### QA-BLOCKER-001 - Required test fixtures are incomplete

- Severity: Blocker for QA execution.
- Evidence: ENV-005 and the blocked rows in [results.md](./results.md).
- Condition: The live staff-access inventory exposed several active accounts, but no verified fixture B forced-password-change account, C/D permission variants, or F notification dataset was established.
- Impact: Forced password-change, permission-boundary, profile, and notification cases cannot be completed without guessing account state.
- Resolution required: Provide approved test fixtures and a safe recovery/notification setup for the remaining cases.

### QA-BLOCKER-002 - Browser controls were insufficient for several manual checks

- Severity: Blocker for interaction-dependent cases.
- Evidence: ENV-006 in [summary.md](./summary.md); native Chrome returned unavailable geometry for page-button clicks and did not provide a reliable viewport/storage/network-control path.
- Condition: Direct URL navigation and form-field entry worked, but several button and responsive/network/storage checks could not be completed safely.
- Impact: Empty-submit, logout/profile, mobile drawer, notifications, storage, and controlled network/token-expiry cases remain BLOCKED.
- Resolution required: Provide a stable browser automation surface or a human-operated browser session with desktop/mobile viewport and network/storage inspection.

### QA-BLOCKER-003 - Local disposable backend unavailable

- Severity: Blocker for cases requiring controlled backend failures, expiry, permission changes, or alternative account state.
- Evidence: ENV-003 and ENV-004 in [summary.md](./summary.md).
- Condition: The admin frontend is local, but no local backend process was listening and Docker was unavailable.
- Impact: AUTH-012-AUTH-015, AUTH-020-AUTH-030, AUTH-053, AUTH-066-AUTH-070, AUTH-089, AUTH-091, and AUTH-105 cannot be rehearsed in a disposable environment.
- Resolution required: Bring up the documented disposable backend/database or provide approved backend controls for those scenarios.

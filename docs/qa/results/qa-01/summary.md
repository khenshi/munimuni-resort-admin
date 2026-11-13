# QA-01 Execution Summary

## Run metadata

- Scope: QA-01 Access, Authentication, and Navigation only.
- Execution date: 2026-11-02 (Asia/Manila).
- Admin repository: `munimuni-resort-admin`, HEAD `38fa61f832a05defc2aff231f82a6bf512368986`.
- Configured frontend: `http://localhost:3200`.
- Configured backend target: `https://munimuni-resort-backend.onrender.com/api/v1`.
- Browser: Chrome was controlled through the native desktop browser surface after the browser-access connector failed. The live run used private and normal Chrome contexts against the local frontend.
- Backend classification: the user explicitly confirmed the Render service is the intended backend for this QA run. No production data or live-account mutation was intentionally performed.

## Outcome

| Status | Count |
| --- | ---: |
| PASS | 13 |
| FAIL | 2 |
| BLOCKED | 58 |
| NOT APPLICABLE | 0 |
| NOT RUN | 0 |

All 73 documented cases have an explicit result in [results.md](./results.md). PASS and FAIL results are based on observed browser behavior; remaining cases are explicitly BLOCKED where required fixtures, network/storage controls, viewport controls, or completion of a safe workflow were unavailable.

## Blocking conditions

1. Required fixtures B-F were not fully available for controlled execution. The visible staff-access inventory confirmed active Superadmin and other role accounts, but no verified forced-password-change, permission-subset, audit-only, or notification fixture was established.
2. The native browser surface did not provide reliable page-element geometry for several button-click and viewport/network/storage operations. This blocked empty-submit, logout, profile, mobile drawer, notification, and storage cases even though direct URL navigation and form-field entry worked.
3. The local backend was not running. Docker was unavailable, so a separate disposable backend/database could not be brought up through the existing environment.
4. The initial browser connector reported that it could not determine the current URL with sufficient confidence; native Chrome was later used successfully. The original connector limitation remains relevant to repeatability, but it did not prevent the recorded live cases.

## Safe preflight evidence

- **ENV-001:** `http://localhost:3200/` returned HTTP 200 from the running Next.js process. This confirms frontend reachability only; it is not a browser test result.
- **ENV-002:** The admin `.env` safe summary showed `BACKEND_API_URL` at the Render host and `PORT=3200`.
- **ENV-003:** Read-only requests to the configured backend returned HTTP 404 for the API root and HTTP 401 `Access token is required` for `GET /api/v1/auth/me`. This confirms an unauthenticated API response only; it does not establish a safe test target or pass any QA case.
- **ENV-004:** The backend `render.yaml` sets `NODE_ENV=production`; the backend local `.env` is development-oriented but no local backend process was listening.
- **ENV-005:** The QA guide requires accounts A-F and says to mark dependent cases BLOCKED when fixtures cannot be created. The backend test-account guide states demo accounts are for development/frontend testing and rejects production seeding.
- **ENV-006:** The initial browser connector stopped before interaction because it could not determine the current browser URL with enough confidence. Native Chrome was subsequently controlled through the desktop surface, but geometry-based clicks, viewport adjustment, storage inspection, and network throttling were not reliable.

## Live browser evidence

- **LIVE-001:** Signed-out private `/` redirected to `/login` with no dashboard shell.
- **LIVE-002:** `/login` showed the expected staff email/password form, show/hide password control, Forgot password link, and Sign in control; empty-submit behavior remained unverified.
- **LIVE-004:** Fixture A login established an authenticated session at `/dashboard` with `Demo Superadmin, SUPERADMIN` visible.
- **LIVE-005/LIVE-006/LIVE-011:** Signed-out protected-route redirects produced `/login?next=%2Fbookings`; the arrivals query was stripped as documented by the current guard.
- **LIVE-007:** Same-origin `/login?next=/catalog` ended at `/dashboard` after successful login instead of `/catalog`.
- **LIVE-008:** External and protocol-relative `next` values both ended at `/dashboard`; no external navigation occurred.
- **LIVE-009/LIVE-010:** Active-session `/login` and dashboard refresh restored the authenticated shell.
- **LIVE-029:** Normal fixture A access to `/change-password` returned to `/dashboard` after account checking.
- **LIVE-040/LIVE-041:** Password recovery entry rendered correctly; a valid test-account request advanced to OTP with a 60-second resend countdown and server notice.
- **LIVE-042/LIVE-043/LIVE-044/LIVE-054:** Invalid email, malformed/incomplete OTP, invalid OTP, and refresh during OTP all failed or reset safely with the expected plain-language states.
- **LIVE-064:** Superadmin `/audit-logs` rendered the route heading but consistently showed `Something went wrong. Try again.` and `No audit events found`.

## Defects

- **BUG-001:** A safe same-origin `next=/catalog` destination was not honored after successful login; the app ended at `/dashboard`.
- **BUG-002:** The Superadmin Audit Logs page consistently showed an error state instead of loading normally.

## Security and authentication concerns

- Only documented test-account credentials were used; no password, token, cookie, OTP, or real guest data was recorded in the artifacts.
- A test-account recovery request was submitted to reach OTP; no OTP verification or password reset was completed. No profile mutation, notification read action, or password change was submitted.
- No external redirect was observed from either tested external `next` form.

## Human verification required

Human verification remains required for the 58 blocked cases, especially AUTH-012-AUTH-015, AUTH-020-AUTH-028 and AUTH-030, AUTH-045-AUTH-053, AUTH-060-AUTH-063 and AUTH-065-AUTH-070, AUTH-080-AUTH-092, and AUTH-100-AUTH-107. Re-run AUTH-005/AUTH-006 in one signed-out context through the post-login destination, and validate BUG-001 and BUG-002 after any backend/frontend correction.

## Sign-off

QA-01 is **not ready for sign-off**. The live run produced 13 PASS, 2 FAIL, and 58 BLOCKED. Fixture coverage and browser controls were insufficient for the remaining cases, and BUG-001/BUG-002 require triage.

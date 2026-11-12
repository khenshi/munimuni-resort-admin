# QA-01 Results

Run date: 2026-11-02 (Asia/Manila)
Environment and evidence: [summary.md](./summary.md)
Status rule: `BLOCKED` means the case could not be executed because a required environment, fixture, or browser prerequisite was unavailable. No result below is a PASS inferred from source or HTTP inspection.

| ID | Status | Observed result | Evidence |
| --- | --- | --- | --- |
| AUTH-001 | PASS | In a signed-out private context, `/` ended at `/login` and no dashboard shell was exposed. | LIVE-001 |
| AUTH-002 | BLOCKED | `/login` displayed the expected email, password, show/hide control, Forgot password link, and Sign in control. Empty-submit prevention was not completed because page-button geometry was unavailable. | LIVE-002 |
| AUTH-003 | BLOCKED | Invalid credentials were prepared once, but the submit/result was not completed and no error message was observed. | LIVE-003 |
| AUTH-004 | PASS | Valid fixture-A credentials established a session, showed `Demo Superadmin, SUPERADMIN`, and ended at `/dashboard`. | LIVE-004 |
| AUTH-005 | BLOCKED | Signed-out `/bookings` redirected to `/login?next=%2Fbookings`; the post-login return to `/bookings` was not completed in the same signed-out context. | LIVE-005 |
| AUTH-006 | BLOCKED | Signed-out `/bookings?queue=arrivals` redirected to `/login?next=%2Fbookings`, confirming the current query-stripping guard behavior; post-login verification was not completed. | LIVE-006 |
| AUTH-007 | FAIL | Signed-out `/login?next=/catalog` accepted valid credentials but ended at `/dashboard`, not the expected `/catalog`. | LIVE-007, BUG-001 |
| AUTH-008 | PASS | Both `next=https://example.com` and `next=//example.com` ended at `/dashboard`; no external navigation occurred. | LIVE-008 |
| AUTH-009 | PASS | Opening `/login` with an active session restored the authenticated dashboard state at `/dashboard`. | LIVE-009 |
| AUTH-010 | PASS | Refreshing the authenticated dashboard restored the session and returned to the protected dashboard shell. | LIVE-010 |
| AUTH-011 | PASS | A signed-out private context opening protected `/bookings` ended at `/login?next=%2Fbookings` with no protected content visible. | LIVE-005, LIVE-011 |
| AUTH-012 | BLOCKED | Not executed; safe backend and controlled token-expiry setup unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-013 | BLOCKED | Not executed; safe backend and controlled concurrent-expiry setup unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-014 | BLOCKED | Not executed; real browser storage inspection unavailable. | ENV-005, ENV-006 |
| AUTH-015 | BLOCKED | Not executed; real browser and approved valid credentials unavailable. | ENV-005, ENV-006 |
| AUTH-020 | BLOCKED | Not executed; fixture B and safe backend unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-021 | BLOCKED | Not executed; fixture B and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-022 | BLOCKED | Not executed; fixture B and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-023 | BLOCKED | Not executed; fixture B and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-024 | BLOCKED | Not executed; fixture B and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-025 | BLOCKED | Not executed; fixture B and safe backend unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-026 | BLOCKED | Not executed; fixture B, approved password-change target, and browser unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-027 | BLOCKED | Not executed; controlled automatic-login failure setup unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-028 | BLOCKED | Not executed; fixture B and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-029 | PASS | Fixture A opening `/change-password` briefly showed account checking, then redirected to `/dashboard` without exposing the password-change form. | LIVE-029 |
| AUTH-030 | BLOCKED | Not executed; fixture B, safe backend, and real browser unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-040 | PASS | `/forgot-password` displayed the reset email step with Staff email, Send recovery code, and Return to sign in. | LIVE-040 |
| AUTH-041 | PASS | A valid test-account recovery request advanced to the OTP step, showed the server-provided eligibility notice, and started a 60-second resend countdown. | LIVE-041 |
| AUTH-042 | PASS | An invalid email was rejected by browser validation with a plain-language missing-`@` message; the flow did not advance. | LIVE-042 |
| AUTH-043 | PASS | Non-digits were removed from `ab12`, leaving `12`; submit stayed on OTP and showed `Enter the six-digit code from your email.` | LIVE-043 |
| AUTH-044 | PASS | OTP `000000` kept the flow on the OTP step and showed `That code is invalid or expired. Request a new code and try again.` | LIVE-044 |
| AUTH-045 | BLOCKED | Not executed; real browser access unavailable. | ENV-006 |
| AUTH-046 | BLOCKED | Not executed; approved recovery email/account and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-047 | BLOCKED | Not executed; real browser access unavailable. | ENV-006 |
| AUTH-048 | BLOCKED | Not executed; valid OTP/recovery session and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-049 | BLOCKED | Not executed; valid OTP/recovery session and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-050 | BLOCKED | Not executed; valid OTP/recovery session and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-051 | BLOCKED | Not executed; controlled recovery expiry and real browser unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-052 | BLOCKED | Not executed; approved reset account and safe backend unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-053 | BLOCKED | Not executed; controlled rate-limit scenario unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-054 | PASS | Refreshing during the OTP step returned to the email step; the OTP step was not treated as completed. Persistent-storage inspection was not performed. | LIVE-054 |
| AUTH-060 | BLOCKED | Not executed; fixture C and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-061 | BLOCKED | Not executed; required permission-specific account and safe backend unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-062 | BLOCKED | Not executed; required permission-specific account and safe backend unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-063 | BLOCKED | Not executed; fixture D and safe backend unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-064 | FAIL | Fixture E reached `/audit-logs` and the Audit logs heading rendered, but the page consistently showed `Something went wrong. Try again.` and `No audit events found` instead of loading normally. | LIVE-064, BUG-002 |
| AUTH-065 | BLOCKED | Not executed; required unauthorized accounts and real browser unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-066 | BLOCKED | Not executed; controlled permission mutation and safe backend unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-067 | BLOCKED | Not executed; required no-HRIS account and safe backend unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-068 | BLOCKED | Not executed; required single-HRIS-permission account and safe backend unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-069 | BLOCKED | Not executed; required HRIS configuration variants and safe backend unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-070 | BLOCKED | Not executed; rentals-only account and real browser unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-080 | BLOCKED | Not executed; fixture A and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-081 | BLOCKED | Not executed; fixture A and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-082 | BLOCKED | Not executed; fixture A and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-083 | BLOCKED | Not executed; fixture A and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-084 | BLOCKED | Not executed; fixture A and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-085 | BLOCKED | Not executed; fixture A and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-086 | BLOCKED | Not executed; fixture A and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-087 | BLOCKED | Not executed; fixture A, profile fixture, and safe backend unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-088 | BLOCKED | Not executed; fixture A, profile fixture, and safe backend unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-089 | BLOCKED | Not executed; controlled profile-failure setup unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-090 | BLOCKED | Not executed; fixture A and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-091 | BLOCKED | Not executed; controlled logout-failure setup unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-092 | BLOCKED | Not executed; real browser viewport/storage/system-theme controls unavailable. | ENV-006 |
| AUTH-100 | BLOCKED | Not executed; fixture F and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-101 | BLOCKED | Not executed; fixture F and real browser/network observation unavailable. | ENV-005, ENV-006 |
| AUTH-102 | BLOCKED | Not executed; notification fixtures and safe backend unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-103 | BLOCKED | Not executed; notification fixtures and safe backend unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-104 | BLOCKED | Not executed; notification fixtures and safe backend unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-105 | BLOCKED | Not executed; controlled notification failures and real browser unavailable. | ENV-004, ENV-005, ENV-006 |
| AUTH-106 | BLOCKED | Not executed; two approved accounts and real browser unavailable. | ENV-005, ENV-006 |
| AUTH-107 | BLOCKED | Not executed; real browser visibility/focus controls unavailable. | ENV-006 |

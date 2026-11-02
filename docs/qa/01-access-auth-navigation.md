# QA-01: Access, Authentication, and Navigation

Status: ready for manual execution

Scope source: repository state as of 2026-11-02.

This subsystem covers how a person enters the application, obtains and loses a
session, changes or recovers a password, reaches authorized routes, and moves
around the authenticated shell. It does not verify the business behavior of
bookings, payments, inventory, HRIS, or other domain workflows.

## Test setup

### Required environment

- Run against the intended frontend build and a backend environment with the
  authentication and permission routes enabled.
- Use a separate browser profile or private window for signed-out cases.
- Use a desktop viewport of at least 1280 px wide and a mobile viewport such as
  390 x 820 for responsive navigation cases.
- Use a browser with JavaScript enabled, cookies enabled, and network tools
  available for diagnosing failed authentication.
- Use test accounts only. Do not use production credentials or real personal
  data.

### Required test accounts

Prepare these fixtures with the backend or the staff-access workflow. The
repository does not define which accounts exist in a deployed environment.

| Fixture | Required state |
| --- | --- |
| A | Active staff account with normal sign-in credentials and `mustChangePassword = false` |
| B | Active account with `mustChangePassword = true` |
| C | Active account with a small permission subset, useful for testing hidden navigation and access-denied states |
| D | Account with `audit:read` but a role other than `SUPERADMIN`, if the backend permits this combination |
| E | `SUPERADMIN` account with `audit:read` |
| F | Account with at least one unread notification and one notification for each testable resource type |

If a fixture cannot be created, mark the dependent cases `BLOCKED`; do not
replace the missing permission or account behavior with an assumption.

### Useful test data

- A valid and an invalid login email/password pair.
- A password that is exactly 11, 12, and 128 characters, plus one that is 129
  characters.
- A valid six-digit password-recovery OTP, an invalid OTP, and an expired OTP
  or recovery session.
- A profile with known first and last names for profile-editing checks.
- At least one unread and one already-read notification, if notifications are
  enabled in the environment.

## Expected global rules

These rules are the baseline for the cases below:

- Protected dashboard routes require an authenticated session.
- The access token is held in memory. The refresh flow uses the existing
  HTTP-only refresh-cookie mechanism; the token must not appear in
  `localStorage` or `sessionStorage`.
- Permission checks control visible navigation and UX. The backend remains the
  authorization boundary, so a direct URL must not grant access.
- The application uses the same-origin `/api/backend/*` proxy; testers should
  not expect the browser to call the backend origin directly.
- User-visible errors should be plain-language messages. If a request ID is
  shown, record it with the failure.
- Dates and times shown by the shell and notifications use Asia/Manila.

## Route and permission matrix

The following is the current route inventory relevant to access testing. A
permission name means the user must have that permission; `any of` means one
listed permission is sufficient. `Auth only` means the route is behind the
authenticated dashboard shell but has no outer route-level permission guard.

### Public and account routes

| Route | Access rule | Expected navigation |
| --- | --- | --- |
| `/` | Public entry | Redirects to `/login` |
| `/login` | Public | Shows staff sign-in |
| `/forgot-password` | Public | Shows email → OTP → new-password recovery flow |
| `/change-password` | Authenticated account with `mustChangePassword` | Shows required password change; a normal authenticated user is sent to `/dashboard` |
| `/catalog` | Public | Shows public catalog shell |
| `/catalog/packages/:slug` | Public | Shows public package detail for the slug, or the route’s unavailable/not-found state |
| `/catalog/payment-request` | Public | Shows public payment-request lookup |
| `/catalog/reservation` | Public | Shows public reservation follow-up |
| `/catalog/booking-management` | Public | Shows public booking-management flow |

### Authenticated dashboard routes

Every route in this table is also behind the authenticated dashboard shell.

| Route | Route-level access rule | Direct-URL result for an unauthorized signed-in user |
| --- | --- | --- |
| `/dashboard` | Auth only; individual dashboard cards are permission-aware | Dashboard shell loads; cards the user cannot read show their own unavailable/access state |
| `/my-hris` | Auth only; backend self-service access applies | Page loads or shows the account-not-linked/unavailable state returned by the page |
| `/bookings` | `reservations:read` | Access-denied card |
| `/booking-changes` | `reservations:review_requests` | Access-denied card |
| `/front-desk` | `reservations:read` | Access-denied card |
| `/guests` | `guests:read` | Access-denied card |
| `/payments` | `revenue:read` or `payments:read` | Access-denied card |
| `/payment-management` | `payments:review` | Access-denied card |
| `/accommodations` | `accommodations:read` | Access-denied card |
| `/accommodations/units` | `accommodations:read` through the accommodations layout | Access-denied card |
| `/accommodations/amenities` | `accommodations:read` through the accommodations layout | Access-denied card |
| `/packages` | `packages:read` | Access-denied card |
| `/booking-extras` | `booking-extras:read` | Access-denied card |
| `/equipment/types` | Equipment layout allows `equipment:read` or `rentals:read`; the Types section itself is for `equipment:read` | Verify both direct access and visible section tabs; do not treat the parent layout alone as authorization |
| `/equipment/assets` | Equipment layout allows `equipment:read` or `rentals:read`; the Assets section itself is for `equipment:read` | Verify both direct access and visible section tabs; do not treat the parent layout alone as authorization |
| `/equipment/rentals` | Equipment layout allows `equipment:read` or `rentals:read`; the Rentals section is for `rentals:read` | Verify both direct access and visible section tabs; do not treat the parent layout alone as authorization |
| `/inventory` | `housekeeping-inventory:read` | Access-denied card |
| `/inventory/materials` | `housekeeping-inventory:read` | Access-denied card |
| `/inventory/movements` | Compatibility route under the same inventory layout | Access-denied card if inventory read is absent |
| `/housekeeping` | `housekeeping:read` | Access-denied card |
| `/housekeeping/configuration` | `housekeeping:read`; configuration controls add more permission checks | Verify route access and the configuration-specific controls separately |
| `/hris` | Auth only; tabs are gated by HRIS/staff permissions inside the page | Page shows only permitted tabs or an access-denied state |
| `/hris/configuration` | Compatibility entry into the HRIS Configuration tab | Verify tab selection and the same permission behavior as `/hris` |
| `/staff-access` | `users:read` | Access-denied card |
| `/settings` | `settings:read` | Access-denied card |
| `/audit-logs` | `audit:read` and role exactly `SUPERADMIN` | Access-denied card when either condition is false |
| `/design-system` | Authenticated dashboard shell; development/reference route | Verify whether it is exposed in the target environment; it is not in the main navigation |

### Redirect aliases and deep links

| Entry route or URL | Expected result |
| --- | --- |
| `/amenities` | Redirects to `/accommodations/amenities` |
| `/equipment` | Redirects to `/equipment/types` |
| `/payments?view=proofs` | Redirects to `/payment-management?view=proofs` |
| `/payments?view=booking-requests` | Redirects to `/payment-management?view=booking-requests` |
| `/bookings?queue=arrivals` | Opens Bookings with the arrivals queue selected/used by the bookings page |
| `/bookings?queue=departures` | Opens Bookings with the departures queue selected/used by the bookings page |
| `/bookings?queue=incomplete-guests` | Opens Bookings with the incomplete-guests queue selected/used by the bookings page |
| `/bookings?queue=assignment` | Opens Bookings with the assignment queue selected/used by the bookings page |
| `/bookings?queue=balance` | Opens Bookings with the balance queue selected/used by the bookings page |
| `/bookings?action=search` | Opens Bookings with the search action requested |
| `/payments?view=ledger&action=record` | Opens the payment ledger and requests the record-payment action |
| `/payments?view=ledger&reservationId=<id>` | Opens the payment ledger focused on the requested reservation when the record exists |
| `/payment-management?view=proofs` | Opens payment-proof review |
| `/payment-management?view=booking-requests` | Opens booking-payment-request review |

### Route-local navigation

Test each section tab as well as the sidebar link. The current section links
are:

- Accommodations: `/accommodations`, `/accommodations/units`,
  `/accommodations/amenities`.
- Rental equipment: `/equipment/types`, `/equipment/assets`,
  `/equipment/rentals`; Types and Assets require `equipment:read`, Rentals
  requires `rentals:read` for the visible section tab.
- Inventory: `/inventory` (Movements), `/inventory/materials`, and the
  compatibility route `/inventory/movements`.
- Housekeeping: `/housekeeping` (Tasks) and
  `/housekeeping/configuration`.
- HRIS: tabs inside `/hris` are Staff profiles, Weekly schedule, Attendance,
  Leave, and Configuration; the visible workflow tabs depend on permissions.

## Test cases

### A. Entry, login, and session restoration

| ID | Steps | Expected result |
| --- | --- | --- |
| AUTH-001 | Open `/` while signed out. | The browser redirects to `/login`; no dashboard shell is shown. |
| AUTH-002 | Open `/login` while signed out. Inspect the page and form. | Staff login is shown with email, password, show/hide password control, Sign in, and Forgot password link. Required fields prevent an empty submit. |
| AUTH-003 | Submit a valid email with an invalid password. | Sign-in remains on the login page and shows `Invalid email or password, or this account has been suspended.` No dashboard data is exposed. |
| AUTH-004 | Submit valid credentials for fixture A. | The session is established and the browser opens `/dashboard` unless a valid safe `next` path was supplied. The shell displays the signed-in user. |
| AUTH-005 | While signed out, open `/bookings` directly. After the redirect, sign in with fixture A. | The browser first opens `/login` with a `next` value for the requested pathname. After successful login it returns to the requested path if the destination is accepted. |
| AUTH-006 | Repeat AUTH-005 with `/bookings?queue=arrivals`. | Record whether the queue query survives the sign-in redirect. The current guard derives `next` from the pathname, so the expected current result is `/bookings` without the original query. If query preservation is required, raise a product defect rather than silently changing the test expectation. |
| AUTH-007 | Open `/login?next=/catalog` while signed out, then sign in. | The user is sent to `/catalog`, proving a same-origin relative destination is accepted. |
| AUTH-008 | Open `/login?next=https://example.com` and sign in. Repeat with `next=//example.com`. | The user is sent to `/dashboard`; neither value is treated as an external redirect. |
| AUTH-009 | With fixture A signed in, open `/login`. | The login form detects the existing session and redirects to `/dashboard`. |
| AUTH-010 | With fixture A signed in, refresh the page or reopen the same application in a new tab while the refresh cookie is still valid. | The application briefly shows its session-restoration state, restores the session, and then shows the protected route without requiring a new login. |
| AUTH-011 | Open a protected route with no valid refresh session. | The application ends in the signed-out state and redirects to `/login` with the protected pathname as `next`. No protected content remains visible. |
| AUTH-012 | Expire or invalidate the access token while signed in, then perform a read-only action. | The first 401 triggers one refresh attempt and the original request is retried once. If refresh fails, the local session is cleared and the user is sent to sign in again. |
| AUTH-013 | Trigger two authenticated requests at the same time after access-token expiry. | The application uses one shared refresh attempt rather than starting competing refreshes; requests either retry after the refresh or fail consistently. |
| AUTH-014 | Sign in and inspect browser storage. | No access token is stored in `localStorage` or `sessionStorage`. The refresh credential remains an HTTP-only cookie and is not readable from page JavaScript. |
| AUTH-015 | Disable the network, submit login, then restore the network. | The user receives a connection/sign-in failure message; the form does not report a false successful login. After network recovery, retry succeeds if credentials are valid. |

### B. Required password change

| ID | Steps | Expected result |
| --- | --- | --- |
| AUTH-020 | Sign in with fixture B. | The user is redirected to `/change-password` and cannot enter the dashboard until the required change completes. |
| AUTH-021 | On `/change-password`, submit with an empty current password. | The form stays open and shows `Enter your current password.` |
| AUTH-022 | Enter a new password of 11 characters. | The form shows `Use at least 12 characters.` and does not submit. |
| AUTH-023 | Enter a new password of 12 characters and a confirmation that differs. | The form shows `The passwords do not match.` and does not submit. |
| AUTH-024 | Enter a new password of 129 characters. | The form shows `Use no more than 128 characters.` and does not submit. |
| AUTH-025 | Submit the wrong current password. | The password is not changed; the backend validation/error is shown in plain language and the entered values remain available for correction where the UI supports it. |
| AUTH-026 | Submit valid current and new passwords. | The password-change request succeeds, local auth state is cleared, automatic sign-in is attempted, and a successful automatic sign-in opens `/dashboard`. |
| AUTH-027 | Complete the password change but make the automatic sign-in fail. | The browser opens `/login?passwordChanged=true&automaticLoginFailed=true` and explains that the new password must be used to sign in. |
| AUTH-028 | While on the required password-change page, choose Sign out instead. | The local session is cleared and the browser returns to `/login`; no dashboard is shown. |
| AUTH-029 | With fixture A, open `/change-password` directly. | The page redirects the user to `/dashboard`; it does not allow an unnecessary password change. |
| AUTH-030 | Double-click Change password or press Enter repeatedly while the request is pending. | The control is disabled during submission and only one password-change attempt is sent. |

### C. Forgot-password recovery

| ID | Steps | Expected result |
| --- | --- | --- |
| AUTH-040 | Open `/forgot-password`. | The email step is shown with Staff email, Send recovery code, and Return to sign in. |
| AUTH-041 | Submit a valid recovery email. | The form advances to the six-digit OTP step, starts a 60-second resend countdown, and shows the server-provided recovery notice. |
| AUTH-042 | Submit an invalid email format or empty email. | Browser validation prevents the request or the server returns a plain-language error; the form does not advance to OTP. |
| AUTH-043 | Enter letters or more than six characters into the OTP field. | Non-digits are removed, the field is limited to six digits, and an incomplete submit shows `Enter the six-digit code from your email.` |
| AUTH-044 | Submit an invalid or expired six-digit OTP. | The form remains on the OTP step and shows `That code is invalid or expired. Request a new code and try again.` |
| AUTH-045 | Click Resend code before the countdown ends. | The control is disabled and no second request is sent. |
| AUTH-046 | Wait until the countdown reaches zero, then resend. | A new request is sent, the countdown resets to 60 seconds, and the entered OTP is cleared. |
| AUTH-047 | Choose Use another email from the OTP step. | The flow returns to the email step and clears the OTP, reset token, expiry, notices, and errors. |
| AUTH-048 | Verify a valid OTP. | The password step is shown only when the returned reset-token expiry is valid; the reset token is kept in page memory, not persistent browser storage. |
| AUTH-049 | Enter a new password shorter than 12 or longer than 128 characters. | The form stays on the password step and shows `Use a password between 12 and 128 characters.` |
| AUTH-050 | Enter mismatched new-password fields. | The form stays on the password step and shows `The passwords do not match.` |
| AUTH-051 | Allow the recovery session to expire before submitting the new password. | The flow resets to the email step and shows `This recovery session expired. Start again.` |
| AUTH-052 | Submit a valid new password. | The password is reset, local session state is cleared, and the browser opens `/login?passwordReset=true` with the new-password sign-in notice. |
| AUTH-053 | Submit a reset request after the backend reports too many attempts. | The form shows `Too many attempts. Wait and try again.` and does not claim success. |
| AUTH-054 | Refresh or close the browser during OTP/password steps. | The in-memory OTP flow is not treated as completed. The tester should record whether the flow restarts at email and confirm no reset token remains in persistent storage. |

### D. Permission visibility and direct URL protection

Run the cases below with fixture C, then repeat selected cases with fixture E.

| ID | Steps | Expected result |
| --- | --- | --- |
| AUTH-060 | Sign in with fixture C and inspect the sidebar. | Only navigation items allowed by the account’s permissions are visible. Hidden items do not leave empty navigation groups. |
| AUTH-061 | With a user who has `revenue:read` but not `payments:review`, inspect Finance. | Financial Reports is visible; Payment Review is hidden. Direct `/payment-management` still shows access denied. |
| AUTH-062 | With a user who has `payments:review` but neither `revenue:read` nor `payments:read`, inspect Finance. | Payment Review is visible; Financial Reports is hidden. Direct `/payments` shows access denied. |
| AUTH-063 | With a user who has `audit:read` but is not `SUPERADMIN`, open `/audit-logs`. | Access is denied. `audit:read` alone does not satisfy the role requirement. |
| AUTH-064 | With fixture E, open `/audit-logs`. | Audit Logs loads normally. |
| AUTH-065 | For each route in the protected route matrix, open the route directly using an account without its required permission. | The application does not expose the route’s business content or mutation controls. It shows the route’s access-denied state or the documented section-specific denial. |
| AUTH-066 | Remove a permission in another session or through the backend while the page is open, then attempt a protected action. | The backend remains authoritative. The action fails safely with a permission message, and the UI does not claim that the action succeeded. |
| AUTH-067 | Sign in with an account that has no HRIS workflow permission and open `/hris`. | The page does not expose Staff profiles, schedule, attendance, or leave content. It shows the page’s access-denied state. |
| AUTH-068 | Sign in with an account that has one HRIS workflow permission. | Only the corresponding workflow tab is available; selecting a different workflow cannot bypass its permission check. |
| AUTH-069 | Open `/hris/configuration` with and without the HRIS configuration conditions (`staff:manage` and an HR administrator role). | The compatibility route selects Configuration, but configuration controls remain unavailable unless both conditions are satisfied. |
| AUTH-070 | With an account having only `rentals:read`, open `/equipment` and `/equipment/rentals`, then inspect section tabs. | The parent equipment route redirects to `/equipment/types`; verify whether the resulting Types page correctly denies catalog content. Rentals is available only through the Rentals section when `rentals:read` exists. Record any mismatch as a permission-boundary defect. |

### E. Sidebar, shell, profile, and theme

| ID | Steps | Expected result |
| --- | --- | --- |
| AUTH-080 | Sign in and inspect the desktop shell. | Sidebar, top bar, notifications, theme toggle, current-user control, sign-out control, and the current date/location label are visible. The active route has `aria-current="page"` behavior. |
| AUTH-081 | Collapse the sidebar on desktop. | The sidebar becomes icon-only, its controls remain keyboard/focus accessible, and hovering or focusing an icon exposes its label. Click Expand to restore the full sidebar. |
| AUTH-082 | Collapse a labeled sidebar group. | The group items hide, the group exposes the changed expanded/collapsed state, and expanding it restores the items. The active group opens automatically when entering one of its routes. |
| AUTH-083 | At a mobile viewport, open navigation from the top-bar menu. | A drawer opens, the overlay is present, the close control is labeled, and selecting a route closes the drawer. |
| AUTH-084 | At a mobile viewport, click the overlay or Close navigation. | The drawer closes without changing the current route. |
| AUTH-085 | Open the current-user control. | A Your profile dialog opens with editable first/last name fields and a disabled email field explaining that email changes require an authorized administrator. |
| AUTH-086 | Submit the profile dialog without changing either name. | The dialog stays open and shows `No profile details were changed.` No update request is treated as successful. |
| AUTH-087 | Submit first/last names at the minimum and maximum lengths, then one value outside 1–100 characters. | Valid values can submit; browser/backend validation rejects out-of-range values with field-level feedback. |
| AUTH-088 | Save a valid profile change. | A success notice appears, the current-user display updates, and reopening the dialog shows the saved values. |
| AUTH-089 | Trigger a profile update failure, then close/reopen the dialog. | The failure is shown in plain language; unsaved input is not reported as saved. |
| AUTH-090 | Click Sign out in the top bar. | The session is cleared and the browser returns to `/login`. Reopening a protected route requires authentication or valid session restoration. |
| AUTH-091 | Make the logout request fail, then click Sign out. | The local session is still cleared and the browser returns to `/login`; the UI does not leave the user apparently signed in. |
| AUTH-092 | Toggle light/dark mode, refresh, close/reopen the browser, and test a system color preference with no saved theme. | The selected theme is applied immediately and persists through refresh using the `munimuni-theme` preference. With no saved preference, the initial theme follows the system preference. |

### F. Notifications and notification-driven navigation

Run with fixture F or mark these cases blocked if the environment has no
notifications capability.

| ID | Steps | Expected result |
| --- | --- | --- |
| AUTH-100 | Sign in with notifications enabled. | The bell appears; the unread badge reflects the unread count and caps its display at `99+` for larger counts. |
| AUTH-101 | Open the notification menu. | The menu loads at most the first 20 notifications, shows loading/empty/error states honestly, and does not expose notifications from another account. |
| AUTH-102 | Select an unread notification. | It is marked read, the menu closes, and navigation goes to the resource route for its type: booking change, booking, payment proof, booking request, rental, housekeeping task, or My schedule for roster/leave. |
| AUTH-103 | Select an already-read notification. | The target resource opens without creating a duplicate read action. |
| AUTH-104 | Choose Mark all read. | All visible/unread notifications are marked read, the unread count refreshes, and the control is disabled while the request is pending or when the count is zero. |
| AUTH-105 | Trigger notification load failure, 401/403, 429, and 503 conditions where safely possible. | The menu shows the corresponding plain-language error, clears account-specific data for 401/403, and does not display stale notifications as current. |
| AUTH-106 | Switch accounts in the same browser profile or sign out and sign in as another account. | The notification list, unread count, open state, and in-flight actions reset; the previous account’s notifications do not remain visible. |
| AUTH-107 | Leave the tab hidden, then return or refocus it. | Notification count refreshes on visible/focus return. Polling does not continue as an active visible refresh while the document is hidden. |

## Business scenarios and edge cases

Run these as business-state scenarios, not only as visual checks. The detailed
steps and expected results are in the referenced cases above.

| Scenario | Cases to run | Business result to verify |
| --- | --- | --- |
| Signed-out user follows a protected deep link | AUTH-005–AUTH-008, AUTH-011 | Authentication returns the user to a safe destination, never performs an external redirect, and never leaks protected content. |
| Access token expires during active work | AUTH-012–AUTH-015 | One refresh attempt is coordinated, the original request is retried safely, and a failed refresh clears the session without false success. |
| Forced password change interrupts normal access | AUTH-020–AUTH-030 | The user cannot bypass the required change, invalid values do not mutate the account, and duplicate submissions do not create duplicate changes. |
| Password recovery code expires or is abused | AUTH-041–AUTH-054 | Expired/invalid codes, resend timing, recovery-session expiry, rate limits, refresh, and reset-token storage all fail safely. |
| Permission changes while a page is open | AUTH-060–AUTH-070 | The backend remains authoritative after permissions change; hidden UI or stale screens cannot complete an unauthorized action. |
| Account identity changes in the same browser | AUTH-010, AUTH-090–AUTH-091, AUTH-106 | Session, profile, notifications, and in-flight account data do not cross over to the next user. |
| Notification state changes and duplicate actions | AUTH-100–AUTH-107 | Unread/read transitions, mark-all-read, account switching, rate/service errors, and visibility refresh preserve the correct account state. |

## Cross-cutting usability checks for this subsystem

Run these checks against login, password recovery, change password, profile,
sidebar, notifications, and permission-denied states:

- Every interactive control can be reached and operated with the keyboard.
- Focus is visible and does not disappear behind an overlay or dialog footer.
- Forms can be submitted with Enter and do not submit twice from repeated input.
- Error and success messages are perceivable by assistive technology through
  the rendered status/alert semantics.
- Text remains readable in both themes and at 200% browser zoom.
- Mobile navigation and dialogs fit within the viewport without horizontal
  scrolling.
- Reduced-motion preferences do not make authentication or navigation unusable.
- Back, forward, refresh, and opening a route in a new tab do not reveal
  protected content to a signed-out user.
- A failed request never creates a false success notice or silently discards a
  tester’s input when a retry is expected.

## Known implementation questions to resolve with product/backend owners

These are intentionally recorded rather than guessed:

1. The auth guard stores `usePathname()` in the login `next` parameter, so a
   signed-out deep link with query parameters may lose those parameters after
   login. Confirm whether query preservation is required.
2. `/equipment` redirects to `/equipment/types` even when the parent layout is
   satisfied only by `rentals:read`. Confirm the desired result for a rentals-
   only account.
3. `/hris` is mounted for authenticated users and gates workflows inside the
   page. Confirm whether a user with no HRIS permissions should see a generic
   access-denied page or an authenticated empty state.
4. `/design-system` is an authenticated reference route but is not in the main
   navigation. Confirm whether it should be reachable in production builds.

## Source references

- `src/app/page.tsx`
- `src/app/login/login-form.tsx`
- `src/app/forgot-password/password-recovery-form.tsx`
- `src/app/change-password/change-password-form.tsx`
- `src/lib/auth/auth-api.ts`
- `src/lib/auth/permissions.ts`
- `src/components/auth/auth-provider.tsx`
- `src/components/auth/auth-guard.tsx`
- `src/components/auth/permission-guard.tsx`
- `src/config/navigation.ts`
- `src/components/layout/app-shell.tsx`
- `src/components/layout/sidebar.tsx`
- `src/components/layout/topbar.tsx`
- `src/components/layout/notifications-menu.tsx`
- `src/components/layout/navigation-guard.tsx`
- `src/components/ui/theme-toggle.tsx`
- `src/app/(dashboard)/*/layout.tsx` and route `page.tsx` files
- `ROUTE_INTEGRATION_STATUS.md`

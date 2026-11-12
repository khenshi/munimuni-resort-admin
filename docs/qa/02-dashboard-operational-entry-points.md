# QA-02: Dashboard and Front Desk Operational Entry Points

Status: ready for manual execution

Scope source: repository state as of 2026-11-02.

This subsystem covers the authenticated operations overview at `/dashboard`,
the read-only assigned-housekeeping panel embedded there, and the reservation
queues at `/front-desk`. Authentication, permission fundamentals, and the
notification inbox are covered in [QA-01](./01-access-auth-navigation.md).
Booking detail actions, payment review actions, guest changes, and housekeeping
task mutations are covered by later subsystem documents.

## Test setup

### Required accounts

Use accounts with these permission combinations. Reuse the accounts from QA-01
where possible; the repository does not guarantee that these fixtures exist in
the deployed environment.

| Fixture | Permissions needed | Purpose |
| --- | --- | --- |
| O-A | `reservations:read` | Reservation cards, activity, and reservation queues |
| O-B | `payments:review` | Payment-proof attention card and review quick action |
| O-C | `payments:create` | Record-payment quick action |
| O-D | `guests:read` | Guest-directory quick action |
| O-E | `housekeeping:read` | Read-only assigned-task panel |
| O-F | O-A + O-B + O-C + O-D + O-E | Full operations overview |
| O-G | Authenticated account with none of the above | Honest empty workspace state |

For permission-isolation cases, use accounts with exactly the listed permission
where the backend permits it. Do not infer that a role grants a permission.

### Required records

Prepare or identify test records for:

- at least one confirmed reservation arriving today in Asia/Manila;
- at least one reservation with a stay ending today;
- at least one active stay and one backend-marked overdue stay;
- at least one reservation with incomplete occupant registration;
- at least one reservation with an outstanding balance and one with zero balance;
- at least one pending booking-payment request;
- at least one pending payment proof;
- at least one assigned housekeeping task in each useful status;
- an empty result state for at least one queue;
- enough records to exercise more than one page in Front Desk and My tasks.

Use backend-created records and record their references. The dashboard and Front
Desk do not create sample data or calculate authoritative business state in the
browser.

### Time and browser setup

- Confirm the test system date and the backend date are understood in
  Asia/Manila.
- Use a desktop viewport of at least 1280 px and a mobile viewport such as
  390 x 820.
- Keep browser network tools available for checking whether a failed panel
  retried the correct request.
- Use a clean page load before each permission-combination case so stale
  dashboard state is not mistaken for the current account’s state.

## Current data boundaries testers must know

These are implementation-backed boundaries, not assumptions about business
policy:

- Arrivals use the backend `/bookings` list with `source=RESERVATION`, today’s
  Manila date, and a display limit of 8. The displayed arrivals total comes
  from that response’s pagination total.
- Pending booking-payment requests load up to 100 items. Dashboard attention
  and assignment counts use at most the first 5 loaded items; they are not a
  global count.
- Recent booking activity loads up to 100 items and sorts those returned items
  by `createdAt` in the browser. Departures, outstanding balances, and the
  incomplete-guest queue are derived from that loaded snapshot.
- Incomplete-guest detection loads reservation details for reservation rows in
  the recent snapshot and checks the backend’s
  `occupantRegistration.complete` value.
- Payment-proof attention rows load 5 pending proofs, but the total displayed
  for payment proofs comes from backend pagination metadata.
- My housekeeping tasks request `mine=true`, display 5 rows per page, and are
  read-only on the dashboard. Task actions belong to the Housekeeping route.
- Front Desk sends queue filters to `/reservations`; overdue state and stay
  eligibility remain backend-owned. The browser must not recalculate the exact
  overdue boundary.

## Dashboard route and navigation inventory

| Entry point | Target | Expected behavior |
| --- | --- | --- |
| Sidebar Dashboard | `/dashboard` | Opens Operations overview |
| Refresh | Current dashboard | Reloads dashboard panels and requests assigned tasks again |
| Search by booking reference | `/bookings?action=search` | Opens Bookings with search focused/requested |
| Record payment | `/payments?view=ledger&action=record` | Opens the payment ledger and requests the record-payment action |
| Review payment proof | `/payment-management?view=proofs` | Opens payment-proof review |
| Review booking requests | `/bookings?queue=assignment` | Opens the pending booking-review queue |
| Open guest directory | `/guests` | Opens the guest directory |
| Arrivals card / queue | `/bookings?queue=arrivals` | Opens Bookings filtered to arrivals today |
| Reservation activity row | `/bookings?search=<encoded reference>` | Opens Bookings with that reference in search |
| Departures queue | `/bookings?queue=departures` | Opens Bookings filtered to departures today |
| Incomplete guest queue | `/bookings?queue=incomplete-guests` | Opens Bookings filtered to incomplete registrations |
| Outstanding balance queue | `/bookings?queue=balance` | Opens Bookings filtered to balances greater than zero |
| Payment proof attention row | `/payment-management?view=proofs` | Opens the review queue |
| Front Desk sidebar | `/front-desk` | Opens Arrivals by default |
| Front Desk action deep link | `/front-desk?action=check-out` | Opens Active stays |
| Front Desk walk-in deep link | `/front-desk?action=walk-in` | Opens Walk-ins |
| Front Desk Review | Current Front Desk page | Loads fresh reservation details and opens the shared reservation dialog in place |
| Front Desk Walk-ins CTA | `/bookings` | Opens Bookings to start the real walk-in flow |

## Dashboard expected states

| Permission state | Expected dashboard content |
| --- | --- |
| No reservation, payment-review, or housekeeping read permission | Shows `Your workspace is ready` and explains that operational queues appear after access is granted |
| `housekeeping:read` only | Shows the read-only Housekeeping tasks card; reservation/payment queues are not shown |
| `reservations:read` | Shows arrivals, reservation activity, reservation queues, and reservation-related quick actions |
| `payments:review` | Shows payment-proof attention data and payment-review quick action; verify any booking-review link against the account’s reservation access |
| `payments:create` without `payments:review` | Shows Record payment quick action but not payment-proof review |
| `guests:read` | Shows Open guest directory quick action |
| Full permissions | Shows all applicable cards, quick actions, queues, and assigned tasks |

## Test cases: Dashboard overview

| ID | Steps | Expected result |
| --- | --- | --- |
| DASH-001 | Sign in with O-F and open `/dashboard`. | The page title is `Operations overview`; the description identifies live operational queues and assigned housekeeping tasks. |
| DASH-002 | Load the dashboard with network throttling. | Loading states are visible while requests are pending; no zero count is presented as a confirmed empty result before loading completes. |
| DASH-003 | Load the dashboard with O-G. | The page shows `Your workspace is ready`; it does not show reservation, payment, guest, or housekeeping data. |
| DASH-004 | Load with O-E only. | The dashboard shows only the assigned housekeeping panel and the Refresh action; it does not show reservation or payment queue cards. |
| DASH-005 | Load with O-A only. | Arrivals today, Reservation activity, Reservation queues, reservation quick actions, and reservation-derived counts are available. Payment-proof review content is absent. |
| DASH-006 | Load with O-B only. | Payment-proof attention content and Review payment proof are available. Verify that any Review booking requests link does not expose booking data without the separate reservation permission. Record a permission mismatch if the link is shown but cannot be used. |
| DASH-007 | Load with O-C only. | Record payment is available; Review payment proof is not shown. |
| DASH-008 | Load with O-D only. | Open guest directory is available; reservation and payment queues are absent. |
| DASH-009 | Load with O-F and inspect the attention summary. | The summary shows `No urgent items` when its count is zero, otherwise shows the correct singular/plural item text and exposes the payment-proof and booking-review links on hover or keyboard focus. |
| DASH-010 | Create or identify more than 8 arrivals today. | The arrivals card displays up to 8 rows, while its heading total matches the backend pagination total for today’s reservation query. The page does not claim that the visible row count is the total. |
| DASH-011 | Use a day with no confirmed arrivals. | The card shows `No arrivals scheduled today` and its explanatory empty-state text. |
| DASH-012 | Identify recent records with different `createdAt` values. | Reservation activity is ordered newest-first within the loaded response and displays the booking reference, contact name, status label, and Manila date/time. |
| DASH-013 | Click a reservation activity row or its Details link for a reference containing spaces or reserved characters. | The target URL encodes the reference and Bookings receives the correct search value. |
| DASH-014 | Use records in each supported unified booking status. | Status labels render as Pending review, Rejected, Confirmed, Checked in, Checked out, or Cancelled according to the backend value; no unknown status is silently shown as a different status. |
| DASH-015 | Create a pending payment-proof queue with a known backend total greater than 5. | The payment-proof attention count uses the backend pagination total, while only the loaded proof rows are used for the displayed oldest-shown detail. |
| DASH-016 | Create more than 5 pending booking-payment requests. | The dashboard’s pending booking-review attention value is capped by the current first-five loaded snapshot. Record whether product policy requires a global total; do not report the visible count as a system total. |
| DASH-017 | Use recent reservations where some have incomplete occupants, outstanding balances, departures today, and no physical unit. | The corresponding queue counts reflect only the loaded recent reservation snapshot. Rows retain their booking references and show `No unit held` when no unit is present. |
| DASH-018 | Compare a reservation with complete occupants and one with incomplete occupants. | Incomplete-guest derivation follows the reservation detail’s `occupantRegistration.complete` value; a failed detail enrichment does not create a false incomplete record. |
| DASH-019 | Inspect Quick actions with O-F. | The menu contains Search by booking reference, Record payment, Review payment proof, Review booking requests, and Open guest directory. Each target matches the navigation inventory. |
| DASH-020 | Open Quick actions, click outside it, press Escape, and reopen it. | Outside pointer input and Escape close the menu; reopening shows the same permission-appropriate actions. |
| DASH-021 | Click Refresh while the dashboard is loaded. | The button becomes disabled during loading, dashboard data reloads, and the assigned-task panel receives a refresh request as well. |
| DASH-022 | Click Refresh repeatedly or double-click it. | The UI does not present duplicate success states or uncontrolled duplicate refreshes; controls remain disabled while the current refresh is pending. |
| DASH-023 | Make one reservation request fail while other dashboard requests succeed. | Successful panels remain visible, the failure is shown in the shared alert, and Retry is available. A failed panel is not presented as an empty queue. |
| DASH-024 | Return a 403 for a dashboard area. | The alert uses a permission message for that area; no fake data is shown. |
| DASH-025 | Return a 503 or connection failure for a dashboard area. | The area is reported as temporarily unavailable or failed to load, and Retry attempts the request again. |
| DASH-026 | Cause an older dashboard request to finish after a newer Refresh request where the environment allows controlled delay. | Newer data remains authoritative; an older response must not overwrite the latest dashboard state. |
| DASH-027 | Resize from desktop to mobile while the dashboard contains long guest names, package names, and references. | Text wraps or truncates without horizontal page overflow; links and quick actions remain usable. |
| DASH-028 | Navigate from the dashboard through every link in the dashboard navigation inventory. | Each link opens the expected route and preserves the intended query parameters. A target route still enforces its own permission guard. |

## Test cases: My housekeeping tasks panel

| ID | Steps | Expected result |
| --- | --- | --- |
| TASK-001 | Load the dashboard with O-E and assigned tasks. | The panel title is `Housekeeping tasks`; each row shows unit name/code, status, accommodation type, priority where applicable, source, and booking reference/notes when supplied. |
| TASK-002 | Inspect a completed or cancelled task. | Priority is displayed as `N/A` for completed/cancelled tasks; the task is not presented as actionable from the dashboard. |
| TASK-003 | Use the status selector. | Options are All statuses, Pending, In progress, Completed, and Cancelled. Changing the filter reloads with `mine=true` and the selected status. |
| TASK-004 | Move to page 2, then change the status filter. | The page resets to page 1 before loading the filtered result. |
| TASK-005 | Use a response with more than 5 assigned tasks. | The panel displays 5 rows per page and exposes Previous tasks/Next tasks with the current total and page count. Buttons disable at the first/last page. |
| TASK-006 | Use an empty response without a status filter. | The panel shows `No housekeeping tasks are assigned to you.` |
| TASK-007 | Use an empty response with a selected status. | The panel explains that no assigned tasks match that status. |
| TASK-008 | Cause the task request to fail with a request ID. | The panel shows an error alert, includes the request ID when provided, and offers Retry tasks. It does not show an empty state at the same time. |
| TASK-009 | Click Retry tasks after a failure. | The request is made again and a successful response replaces the error. |
| TASK-010 | Refresh the dashboard while an older task request is pending. | A stale task response cannot replace the newer refresh result. |
| TASK-011 | Load the dashboard without `housekeeping:read`. | The task panel is not rendered and no task request is sent. |
| TASK-012 | Inspect available controls in the task panel. | No Start, Complete, Assign, Issue, or other mutation action is exposed from the dashboard. |

## Test cases: Front Desk queues

| ID | Steps | Expected result |
| --- | --- | --- |
| FD-001 | Open `/front-desk` with O-A. | The page title is `Arrivals & departures`; Arrivals is selected by default and the description says the queues use saved Manila schedules. |
| FD-002 | Open `/front-desk?action=check-out`. | Active stays is selected on first load. |
| FD-003 | Open `/front-desk?action=walk-in`. | Walk-ins is selected on first load and no reservation list request is made for that view. |
| FD-004 | Open `/front-desk?action=unknown`. | The page safely defaults to Arrivals. |
| FD-005 | Select Arrivals. | The queue uses confirmed reservations whose saved check-in date is today in Asia/Manila. The schedule column shows the saved scheduled check-in time. |
| FD-006 | Select Active stays. | The queue uses the backend’s `overdue=false` filter. Verify returned membership against backend stay state; do not recalculate “active” in the browser. |
| FD-007 | Select Overdue stays. | The queue uses the backend’s `overdue=true` filter and displays the saved scheduled check-out time. |
| FD-008 | Test a reservation exactly at the scheduled departure minute, just before it, and just after it. | The row membership follows the backend’s returned overdue value and exact boundary policy. The browser must not shift the result because of the tester’s local timezone. |
| FD-009 | Select Walk-ins. | The page shows `Create a walk-in booking`, explains that the real flow is in Bookings, and provides Open bookings. No fake front-desk record is created. |
| FD-010 | Click Open bookings in Walk-ins. | The browser opens `/bookings`, where the real walk-in creation flow can be started by an authorized user. |
| FD-011 | Switch between Arrivals, Active stays, Overdue stays, and Walk-ins after visiting page 2. | Each tab resets pagination to page 1 and loads the selected view. |
| FD-012 | Use an empty Arrivals, Active stays, or Overdue stays response. | The card shows `No arrivals`, `No active stays`, or `No overdue stays` as appropriate, with no stale rows from the previous tab. |
| FD-013 | Use a populated queue and inspect each table row. | Columns show Reservation, Guest, Package, Schedule, Readiness summary, and Action. Guest count, registered/expected occupants, balance, and assigned unit codes match the backend response. |
| FD-014 | Use a row with no assigned units. | The readiness summary omits the Units line rather than inventing a unit. |
| FD-015 | Use a row with incomplete occupants. | The registered/expected guest count is visually marked as a problem and the exact counts remain readable. |
| FD-016 | Use a row with a non-zero balance. | The balance is shown as a decimal-safe amount from the backend; no client-side recalculation changes it. |
| FD-017 | Click Review, including for a booking reference containing spaces or punctuation. | Fresh details load by reservation ID in the shared dialog without leaving Front Desk. Confirm check-in/out when eligible; updates refresh the current queue. |
| FD-018 | Use more rows than the default page size. | Pagination shows the current range/total and supports the shared page-size choices. Previous/Next state is correct at page boundaries. |
| FD-019 | Change Front Desk page size. | The page resets to page 1 and reloads the active queue with the new limit. |
| FD-020 | Make the queue request return 403. | The alert says `You do not have permission to view reservation queues.` and does not show stale queue data as current. |
| FD-021 | Make the queue request return 503 or a connection failure. | The alert is plain language, the page remains usable, and Retry makes another request. |
| FD-022 | Switch tabs while a previous tab request is delayed. | The current tab’s response wins; a late response from another tab must not replace the selected tab’s rows. |
| FD-023 | Open `/front-desk` without `reservations:read` or through a direct URL. | The route-level permission guard prevents reservation queue content from loading. |
| FD-024 | Open Front Desk at a mobile viewport with long references and package names. | The table remains usable with the shared responsive table behavior; the sticky Action column does not hide the review control. |

## Business scenarios and edge cases

Run these scenarios with backend-created records whose business state is known.
The dashboard and Front Desk must reflect authoritative state; they must not
turn an unavailable or partially loaded operational result into a successful
business outcome.

| Scenario | Cases to run | Business result to verify |
| --- | --- | --- |
| Arrival/departure date boundary | FD-005–FD-008, DASH-010–DASH-011 | Today, arrival, departure, overdue, and exact-minute boundaries use Asia/Manila and backend state rather than the tester's local clock. |
| Operational queues contain incomplete or financially blocked stays | DASH-017–DASH-018, FD-013–FD-016 | Incomplete occupants, outstanding balance, missing units, and backend readiness values appear in the correct queue without client-side reinterpretation. |
| Attention counts exceed visible display limits | DASH-010, DASH-015–DASH-017 | Bounded rows and backend totals are not confused; the tester records whether a count represents a loaded snapshot or a global total. |
| Pending booking request or payment proof needs attention | DASH-015–DASH-016, DASH-019, FD-017 | The correct operational action opens the owning subsystem and does not expose a review action without the required permission. |
| One operational data source fails while others succeed | DASH-023–DASH-026, TASK-008–TASK-010, FD-020–FD-022 | Partial failure remains visible as failure, successful panels remain usable, Retry re-requests data, and stale responses cannot overwrite the current state. |
| Housekeeping task lifecycle is not actionable from the dashboard | TASK-001–TASK-012 | Pending, in-progress, completed, and cancelled task meaning is preserved; the dashboard does not invent mutation controls or treat completed work as pending. |
| Account lacks operational permission or changes account | DASH-003–DASH-008, TASK-011, FD-023 | Protected operational data is not exposed through stale state, direct URLs, or account switching. |
| Mobile/front-desk operator works with long or empty data | DASH-027–DASH-028, FD-012, FD-024 | Empty states, long references, queue controls, and review actions remain usable without hiding the business decision. |

## Cross-cutting checks for this subsystem

- Loading, empty, error, and retry states are distinguishable to a tester and a
  screen reader.
- Refresh and Retry controls do not create false success messages or discard
  the current account’s permission state.
- All dashboard and Front Desk links are keyboard reachable and show visible
  focus.
- Queue tabs and Quick actions announce their active/open state.
- Counts are not interpreted as global metrics when the current implementation
  derives them from bounded loaded snapshots.
- Dates, times, overdue membership, and “today” behavior are checked against
  Asia/Manila and the backend response, not the tester’s machine timezone.
- Long guest names, booking references, notes, package names, and zero values
  remain readable in light and dark themes.
- A signed-out user cannot see dashboard or Front Desk content after refresh,
  back/forward navigation, or opening a previously viewed URL in a new tab.

## Known implementation questions to resolve with product/backend owners

1. The dashboard’s pending booking-review count is based on the first five
   loaded booking-payment requests, while the payment-proof count uses backend
   pagination metadata. Confirm whether booking-review attention should also be
   a global total.
2. The dashboard’s departures, incomplete-guest, and balance counts are based
   on the loaded recent-booking snapshot. Confirm whether the product wants
   explicit “loaded snapshot” wording in the UI or global counts from dedicated
   backend totals.
3. The Review booking requests quick action is permission-gated by
   `payments:review`, but its target is the reservation-protected `/bookings`
   route. Confirm the intended permission combination for that link.
4. Front Desk Walk-ins correctly links to the real Bookings flow, while the
   unused `front-desk-dialog.tsx` contains a non-persistent preview form. Keep
   the preview component out of manual acceptance testing unless it is wired to
   a route in a future change.

## Source references

- `src/app/(dashboard)/dashboard/page.tsx`
- `src/app/(dashboard)/_components/dashboard-overview.tsx`
- `src/app/(dashboard)/_components/my-housekeeping-tasks.tsx`
- `src/app/(dashboard)/front-desk/page.tsx`
- `src/app/(dashboard)/front-desk/components/front-desk-view.tsx`
- `src/lib/bookings/bookings-api.ts`
- `src/lib/bookings/types.ts`
- `src/lib/reservations/reservations-api.ts`
- `src/lib/housekeeping/housekeeping-api.ts`
- `src/lib/payments/payment-submissions-api.ts`
- `ROUTE_INTEGRATION_STATUS.md`
- `docs/PROJECT_STATE.md`
- `docs/ARCHITECTURE.md`
